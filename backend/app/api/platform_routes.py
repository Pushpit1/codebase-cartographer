"""Platform API routes: Auth, Workspaces, Ingestion, Tutor, Jobs, Tests & Worktree Lab."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field

from app.core.auth import (
    WorkspaceContext,
    create_session_token,
    get_workspace_context,
    hash_password,
    verify_password,
)
from app.indexing.scanner import UnsafeRepositoryPath, scan_repository, validate_repo_path
from app.services.graph_fallback import (
    find_cycles,
    save_snapshot,
    snapshot_file_detail,
    snapshot_overview,
    snapshot_to_graph_response,
    trace_execution_flows,
)
from app.services.ingestion import (
    clone_git_url_safely,
    extract_document_text,
    extract_zip_safely,
)
from app.services.persistence import persistence
from app.services.sandbox_runner import (
    approve_or_rollback_plan,
    execute_feature_lab_worktree,
    run_repo_tests,
)
from app.services.tutor import TutorMode, answer_tutor_question

platform_router = APIRouter()


class RegisterRequest(BaseModel):
    email: str = Field(min_length=4, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    display_name: str = Field(min_length=2, max_length=80)


class LoginRequest(BaseModel):
    email: str
    password: str


class GitIngestRequest(BaseModel):
    git_url: str = Field(min_length=8, max_length=400)


class TutorRequest(BaseModel):
    question: str = Field(min_length=2, max_length=2000)
    mode: TutorMode = "intermediate"
    repo_path: str | None = None


class MemoryRequest(BaseModel):
    project_id: str = "default"
    title: str = Field(min_length=2, max_length=140)
    content: str = Field(min_length=2, max_length=5000)
    category: str = "note"
    file_path: str | None = None


class FileWriteRequest(BaseModel):
    repo_path: str
    file_path: str
    content: str


class TestRunRequest(BaseModel):
    repo_path: str
    target: str | None = None


class FeatureExecuteRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=4000)
    repo_path: str
    project_id: str = "default"


class FeatureDecisionRequest(BaseModel):
    plan_id: str
    action: str
    repo_path: str | None = None


# ── Auth & Workspaces ────────────────────────────────────────────
@platform_router.post("/auth/register")
def register(request: RegisterRequest) -> dict:
    if persistence.get_user_by_email(request.email):
        raise HTTPException(status_code=409, detail="Email already registered.")
    created = persistence.create_user_and_workspace(
        email=request.email,
        password_hash=hash_password(request.password),
        display_name=request.display_name,
    )
    token = create_session_token(created["user_id"], created["workspace_id"])
    return {**created, "access_token": token, "token_type": "bearer"}


@platform_router.post("/auth/login")
def login(request: LoginRequest) -> dict:
    user = persistence.get_user_by_email(request.email)
    if not user or not verify_password(request.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    ws_id = user.get("workspace_id") or "default"
    token = create_session_token(user["id"], ws_id)
    return {
        "user_id": user["id"],
        "workspace_id": ws_id,
        "email": user["email"],
        "display_name": user["display_name"],
        "access_token": token,
        "token_type": "bearer",
    }


@platform_router.get("/projects")
def list_projects(ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)]) -> dict:
    return {
        "workspace_id": ctx.workspace_id,
        "projects": persistence.list_projects(ctx.workspace_id),
        "snapshots": persistence.list_graph_snapshots(ctx.workspace_id),
    }


# ── Universal Ingestion (ZIP, Git URL, Documents) ────────────────
@platform_router.post("/ingest/zip")
async def ingest_zip(
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
    file: Annotated[UploadFile, File(...)],
    project_name: Annotated[str, Form()] = "uploaded-repo",
) -> dict:
    job = persistence.create_job(ctx.workspace_id, "ingest_zip")
    persistence.append_job_log(
        job["id"], ctx.workspace_id, "INFO", f"Receiving ZIP: {file.filename}"
    )
    try:
        raw = await file.read()
        repo_dir, fingerprint, extracted = extract_zip_safely(raw, ctx.workspace_id, project_name)
        persistence.append_job_log(
            job["id"],
            ctx.workspace_id,
            "INFO",
            f"Extracted {extracted} files to isolated workspace",
        )
        graph = await scan_repository(str(repo_dir))
        save_snapshot(ctx.workspace_id, graph)
        proj = persistence.upsert_project(
            ctx.workspace_id,
            name=graph.name,
            source_type="zip",
            root_path=graph.root_path,
            fingerprint=fingerprint,
        )
        result = {
            "job_id": job["id"],
            "project": proj,
            "root_path": graph.root_path,
            "files": len(graph.files),
            "symbols": len(graph.symbols),
            "imports": len(graph.imports),
        }
        persistence.update_job(job["id"], ctx.workspace_id, "SUCCEEDED", 100, result=result)
        persistence.record_audit_event(
            ctx.workspace_id, ctx.user_id, "ingest.zip", "project", proj["id"]
        )
        return result
    except UnsafeRepositoryPath as exc:
        persistence.update_job(job["id"], ctx.workspace_id, "FAILED", 100, error_text=str(exc))
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@platform_router.post("/ingest/git")
async def ingest_git(
    request: GitIngestRequest,
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
) -> dict:
    job = persistence.create_job(ctx.workspace_id, "ingest_git")
    persistence.append_job_log(job["id"], ctx.workspace_id, "INFO", f"Cloning {request.git_url}")
    try:
        repo_dir, slug = clone_git_url_safely(request.git_url, ctx.workspace_id)
        graph = await scan_repository(str(repo_dir))
        save_snapshot(ctx.workspace_id, graph)
        proj = persistence.upsert_project(
            ctx.workspace_id,
            name=slug,
            source_type="git_url",
            source_uri=request.git_url,
            root_path=graph.root_path,
        )
        result = {
            "job_id": job["id"],
            "project": proj,
            "root_path": graph.root_path,
            "files": len(graph.files),
            "symbols": len(graph.symbols),
            "imports": len(graph.imports),
        }
        persistence.update_job(job["id"], ctx.workspace_id, "SUCCEEDED", 100, result=result)
        return result
    except UnsafeRepositoryPath as exc:
        persistence.update_job(job["id"], ctx.workspace_id, "FAILED", 100, error_text=str(exc))
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@platform_router.post("/ingest/document")
async def ingest_document(
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
    file: Annotated[UploadFile, File(...)],
    project_id: Annotated[str, Form()] = "default",
) -> dict:
    raw = await file.read()
    doc_type, text = extract_document_text(file.filename or "doc.txt", raw)
    doc = persistence.save_document(
        workspace_id=ctx.workspace_id,
        project_id=project_id,
        filename=file.filename or "doc.txt",
        doc_type=doc_type,
        mime_type=file.content_type or "application/octet-stream",
        size_bytes=len(raw),
        extracted_text=text,
    )
    return {"document": doc}


@platform_router.get("/documents")
def get_documents(
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
    project_id: str | None = None,
) -> dict:
    return {"documents": persistence.list_documents(ctx.workspace_id, project_id=project_id)}


# ── Snapshot Fallback & Graph Intelligence (Cycles / Flows) ─────
@platform_router.get("/snapshot/graph")
def snapshot_graph(
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
    repo_path: str | None = None,
    limit: int = Query(default=80, ge=1, le=300),
    path_prefix: str | None = None,
) -> dict:
    snap = persistence.get_graph_snapshot(ctx.workspace_id, repo_path=repo_path)
    if not snap:
        return {"nodes": [], "edges": [], "clusters": [], "total_files": 0, "total_edges": 0}
    return snapshot_to_graph_response(snap, limit=limit, path_prefix=path_prefix)


@platform_router.get("/snapshot/overview")
def get_snapshot_overview(
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
    repo_path: str | None = None,
) -> dict:
    snap = persistence.get_graph_snapshot(ctx.workspace_id, repo_path=repo_path)
    if not snap:
        return {
            "overview": {"repos": 0, "files": 0, "symbols": 0, "avg_score": 0},
            "load_bearing": [],
        }
    return snapshot_overview(snap)


@platform_router.get("/snapshot/file-detail")
def get_snapshot_file_detail(
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
    path: str,
    repo_path: str | None = None,
) -> dict:
    snap = persistence.get_graph_snapshot(ctx.workspace_id, repo_path=repo_path)
    if not snap:
        raise HTTPException(status_code=404, detail="No indexed snapshot in workspace.")
    detail = snapshot_file_detail(snap, path)
    if not detail:
        raise HTTPException(status_code=404, detail="File not found in snapshot.")
    return detail


@platform_router.get("/graph/cycles")
def graph_cycles(
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
    repo_path: str | None = None,
) -> dict:
    snap = persistence.get_graph_snapshot(ctx.workspace_id, repo_path=repo_path)
    return {"cycles": find_cycles(snap) if snap else []}


@platform_router.get("/graph/flows")
def graph_flows(
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
    repo_path: str | None = None,
) -> dict:
    snap = persistence.get_graph_snapshot(ctx.workspace_id, repo_path=repo_path)
    return {"flows": trace_execution_flows(snap) if snap else []}


# ── Code Explorer / Editor (Safe Read/Write) ─────────────────────
@platform_router.get("/file-content")
def read_file_content(repo_path: str, file_path: str) -> dict:
    try:
        root = validate_repo_path(repo_path)
    except UnsafeRepositoryPath as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    target = (root / file_path).resolve()
    if root not in target.parents or not target.is_file():
        raise HTTPException(status_code=404, detail="File not found inside repository.")
    return {
        "file_path": file_path,
        "content": target.read_text(encoding="utf-8", errors="replace")[:250_000],
    }


@platform_router.put("/file-content")
def write_file_content(
    request: FileWriteRequest,
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
) -> dict:
    try:
        root = validate_repo_path(request.repo_path)
    except UnsafeRepositoryPath as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    target = (root / request.file_path).resolve()
    if root not in target.parents:
        raise HTTPException(status_code=400, detail="Path escape blocked.")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(request.content, encoding="utf-8")
    persistence.record_audit_event(
        ctx.workspace_id, ctx.user_id, "file.write", "file", request.file_path
    )
    return {"saved": request.file_path, "bytes": len(request.content.encode("utf-8"))}


# ── 3-Mode AI Engineering Tutor & Memories ───────────────────────
@platform_router.post("/tutor/ask")
async def tutor_ask(
    request: TutorRequest,
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
) -> dict:
    return await answer_tutor_question(
        workspace_id=ctx.workspace_id,
        question=request.question,
        mode=request.mode,
        repo_path=request.repo_path,
    )


@platform_router.get("/memories")
def get_memories(
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
    project_id: str | None = None,
) -> dict:
    return {"memories": persistence.list_memories(ctx.workspace_id, project_id=project_id)}


@platform_router.post("/memories")
def create_memory(
    request: MemoryRequest,
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
) -> dict:
    mem = persistence.save_memory(
        workspace_id=ctx.workspace_id,
        project_id=request.project_id,
        title=request.title,
        content=request.content,
        category=request.category,
        file_path=request.file_path,
    )
    return {"memory": mem}


# ── Jobs, Sandbox Tests & Worktree Feature Lab ───────────────────
@platform_router.get("/jobs")
def get_jobs(ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)]) -> dict:
    return {"jobs": persistence.list_jobs(ctx.workspace_id)}


@platform_router.get("/jobs/{job_id}")
def get_job(
    job_id: str,
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
) -> dict:
    job = persistence.get_job_with_logs(job_id, ctx.workspace_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found in workspace.")
    return job


@platform_router.post("/tests/run")
def run_tests(
    request: TestRunRequest,
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
) -> dict:
    job = persistence.create_job(ctx.workspace_id, "test_run")
    try:
        res = run_repo_tests(request.repo_path, target=request.target)
        persistence.update_job(job["id"], ctx.workspace_id, "SUCCEEDED", 100, result=res)
        return {"job_id": job["id"], **res}
    except UnsafeRepositoryPath as exc:
        persistence.update_job(job["id"], ctx.workspace_id, "FAILED", 100, error_text=str(exc))
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@platform_router.post("/feature-lab/execute")
def feature_lab_execute(
    request: FeatureExecuteRequest,
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
) -> dict:
    try:
        return execute_feature_lab_worktree(
            workspace_id=ctx.workspace_id,
            project_id=request.project_id,
            prompt=request.prompt,
            repo_path=request.repo_path,
        )
    except UnsafeRepositoryPath as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@platform_router.post("/feature-lab/decision")
def feature_lab_decision(
    request: FeatureDecisionRequest,
    ctx: Annotated[WorkspaceContext, Depends(get_workspace_context)],
) -> dict:
    try:
        return approve_or_rollback_plan(
            workspace_id=ctx.workspace_id,
            plan_id=request.plan_id,
            action=request.action,
            repo_path=request.repo_path,
        )
    except UnsafeRepositoryPath as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
