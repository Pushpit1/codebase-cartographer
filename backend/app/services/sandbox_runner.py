"""Sandboxed test runner and isolated Git worktree execution for Feature Lab."""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import time
import uuid
from pathlib import Path

from git import InvalidGitRepositoryError, Repo

from app.indexing.scanner import UnsafeRepositoryPath, validate_repo_path
from app.services.engineering import plan_feature_lab
from app.services.persistence import persistence

WORKTREE_ROOT = Path(__file__).resolve().parents[2] / "data" / "worktrees"


def _sanitized_env() -> dict[str, str]:
    """Strip secret environment variables before running untrusted repo tests."""
    keep_keys = {
        "PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "HOME", "USERPROFILE", "LANG", "LC_ALL"
    }
    return {k: v for k, v in os.environ.items() if k.upper() in keep_keys}


def run_repo_tests(repo_path: str, target: str | None = None) -> dict:
    """Discover and run tests inside a validated repository with timeout and env isolation."""
    root = validate_repo_path(repo_path)
    cmd: list[str]
    runner: str
    cwd = root

    if (root / "pyproject.toml").exists() or (root / "backend" / "pyproject.toml").exists():
        cwd = root / "backend" if (root / "backend" / "pyproject.toml").exists() else root
        runner = "pytest"
        cmd = ["python", "-m", "pytest", "-q"]
        if target:
            safe_target = target.replace("..", "").lstrip("/\\")
            cmd.append(safe_target)
    elif (root / "package.json").exists() or (root / "frontend" / "package.json").exists():
        cwd = root / "frontend" if (root / "frontend" / "package.json").exists() else root
        runner = "npm-test"
        cmd = ["npm", "test", "--", "--run"]
    else:
        return {
            "runner": "none",
            "exit_code": 0,
            "passed": 0,
            "failed": 0,
            "duration_ms": 0,
            "output_excerpt": "No pytest or npm test runner detected.",
        }

    started = time.monotonic()
    try:
        proc = subprocess.run(  # noqa: S603
            cmd,
            cwd=str(cwd),
            env=_sanitized_env(),
            capture_output=True,
            text=True,
            timeout=45,
            check=False,
        )
        duration_ms = int((time.monotonic() - started) * 1000)
        output = (proc.stdout + "\n" + proc.stderr).strip()
        passed_m = re.search(r"(\d+)\s+passed", output)
        failed_m = re.search(r"(\d+)\s+failed", output)
        return {
            "runner": runner,
            "exit_code": proc.returncode,
            "passed": int(passed_m.group(1)) if passed_m else (1 if proc.returncode == 0 else 0),
            "failed": int(failed_m.group(1)) if failed_m else (0 if proc.returncode == 0 else 1),
            "duration_ms": duration_ms,
            "output_excerpt": output[-3000:],
        }
    except subprocess.TimeoutExpired:
        return {
            "runner": runner,
            "exit_code": 124,
            "passed": 0,
            "failed": 1,
            "duration_ms": 45000,
            "output_excerpt": "Test execution aborted after 45s sandbox timeout.",
        }


def execute_feature_lab_worktree(
    workspace_id: str,
    project_id: str,
    prompt: str,
    repo_path: str,
) -> dict:
    """Plan a feature, spin up an isolated Git worktree, and await approval."""
    root = validate_repo_path(repo_path)
    plan = plan_feature_lab(prompt, str(root))

    plan_uid = uuid.uuid4().hex[:8]
    branch_name = f"feat/cartographer-{plan_uid}"
    wt_dir = (WORKTREE_ROOT / workspace_id / plan_uid).resolve()
    wt_dir.parent.mkdir(parents=True, exist_ok=True)

    diff_text = ""
    worktree_created = False
    git_bin = shutil.which("git") or "git"
    try:
        repo = Repo(str(root), search_parent_directories=True)
        git_root = Path(repo.working_tree_dir or root).resolve()
        subprocess.run(  # noqa: S603
            [git_bin, "worktree", "add", "-b", branch_name, str(wt_dir)],
            cwd=str(git_root),
            capture_output=True,
            text=True,
            timeout=30,
            check=True,
        )
        worktree_created = True

        # Write a non-destructive design/implementation spec file inside the isolated worktree
        spec_file = wt_dir / f".cartographer-plan-{plan_uid}.md"
        affected_lines = "\n".join(
            f"- `{a['path']}` ({a['impact']}, score={a['relevance_score']})"
            for a in plan.get("affected_files", [])
        )
        spec_file.write_text(
            f"# Feature Lab Proposal ({plan_uid})\n\n"
            f"**Prompt:** {prompt}\n\n"
            f"## Affected Files\n{affected_lines or '- None detected'}\n\n"
            f"## Plan Steps\n"
            + "\n".join(f"1. {s}" for s in plan.get("plan_steps", []))
            + "\n",
            encoding="utf-8",
        )
        subprocess.run(  # noqa: S603
            [git_bin, "add", spec_file.name],
            cwd=str(wt_dir),
            capture_output=True,
            text=True,
            check=True,
        )
        diff_proc = subprocess.run(  # noqa: S603
            [git_bin, "diff", "--cached"],
            cwd=str(wt_dir),
            capture_output=True,
            text=True,
            check=False,
        )
        diff_text = diff_proc.stdout
    except (InvalidGitRepositoryError, subprocess.CalledProcessError) as exc:
        diff_text = (
            f"# Simulated Unified Diff (non-git directory or worktree unavailable: {exc})\n"
            f"--- a/FEATURE_PLAN.md\n+++ b/FEATURE_PLAN.md\n@@ -0,0 +1,4 @@\n"
            f"+# Feature: {prompt}\n"
            + "".join(f"+# Target: {a['path']}\n" for a in plan.get("affected_files", [])[:5])
        )

    saved = persistence.save_feature_plan(
        workspace_id=workspace_id,
        project_id=project_id,
        prompt=prompt,
        status="AWAITING_APPROVAL",
        plan_data=plan,
        worktree_path=str(wt_dir) if worktree_created else None,
        branch_name=branch_name if worktree_created else None,
        diff_text=diff_text,
    )
    persistence.record_audit_event(
        workspace_id=workspace_id,
        actor_id="feature-lab",
        action="feature_lab.worktree_created",
        resource_type="feature_plan",
        resource_id=saved["id"],
        metadata={"branch": branch_name, "worktree_created": worktree_created},
    )
    return {
        "plan_id": saved["id"],
        "status": saved["status"],
        "branch_name": saved["branch_name"],
        "worktree_path": saved["worktree_path"],
        "diff": diff_text,
        "plan": plan,
    }


def approve_or_rollback_plan(
    workspace_id: str,
    plan_id: str,
    action: str,
    repo_path: str | None = None,
) -> dict:
    """Explicitly approve or roll back an isolated Feature Lab worktree."""
    record = persistence.get_feature_plan(plan_id, workspace_id)
    if not record:
        raise UnsafeRepositoryPath("Feature plan not found in this workspace.")

    wt_path = record.get("worktree_path")
    branch = record.get("branch_name")

    if action == "rollback":
        git_bin = shutil.which("git") or "git"
        if wt_path and Path(wt_path).exists():
            if repo_path:
                try:
                    repo = Repo(repo_path, search_parent_directories=True)
                    git_root = Path(repo.working_tree_dir or repo_path).resolve()
                    subprocess.run(  # noqa: S603
                        [git_bin, "worktree", "remove", "--force", wt_path],
                        cwd=str(git_root),
                        capture_output=True,
                        check=False,
                    )
                    if branch:
                        subprocess.run(  # noqa: S603
                            [git_bin, "branch", "-D", branch],
                            cwd=str(git_root),
                            capture_output=True,
                            check=False,
                        )
                except Exception:
                    shutil.rmtree(wt_path, ignore_errors=True)
            else:
                shutil.rmtree(wt_path, ignore_errors=True)
        persistence.update_feature_plan_status(plan_id, workspace_id, "ROLLED_BACK")
        persistence.record_audit_event(
            workspace_id, "user", "feature_lab.rollback", "feature_plan", plan_id
        )
        return {"plan_id": plan_id, "status": "ROLLED_BACK"}

    if action == "approve":
        persistence.update_feature_plan_status(plan_id, workspace_id, "APPROVED")
        persistence.record_audit_event(
            workspace_id, "user", "feature_lab.approve", "feature_plan", plan_id
        )
        return {"plan_id": plan_id, "status": "APPROVED", "branch_name": branch}

    raise UnsafeRepositoryPath("Action must be 'approve' or 'rollback'.")
