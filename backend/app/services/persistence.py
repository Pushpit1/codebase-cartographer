"""Relational SQLite persistence with WAL mode, migrations, and tenant isolation."""

from __future__ import annotations

import json
import sqlite3
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.core.config import settings

DEFAULT_DB_PATH = Path(__file__).resolve().parents[2] / "data" / "cartographer.db"

_SCHEMA_SQL = """
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    name TEXT NOT NULL,
    source_type TEXT NOT NULL,
    source_uri TEXT,
    root_path TEXT NOT NULL,
    content_fingerprint TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS repo_versions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    commit_sha TEXT,
    branch TEXT,
    file_count INTEGER DEFAULT 0,
    symbol_count INTEGER DEFAULT 0,
    edge_count INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    doc_type TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    extracted_text TEXT NOT NULL,
    linked_files_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'intermediate',
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    citations_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS project_memories (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'note',
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    file_path TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS analysis_runs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    run_type TEXT NOT NULL,
    status TEXT NOT NULL,
    summary_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS test_executions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    runner TEXT NOT NULL,
    target TEXT,
    exit_code INTEGER NOT NULL,
    passed INTEGER DEFAULT 0,
    failed INTEGER DEFAULT 0,
    duration_ms INTEGER DEFAULT 0,
    output_excerpt TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS security_scans (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    total_findings INTEGER NOT NULL,
    counts_json TEXT NOT NULL,
    findings_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS feature_plans (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    prompt TEXT NOT NULL,
    status TEXT NOT NULL,
    worktree_path TEXT,
    branch_name TEXT,
    diff_text TEXT,
    plan_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    project_id TEXT,
    job_type TEXT NOT NULL,
    status TEXT NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0,
    correlation_id TEXT NOT NULL,
    result_json TEXT,
    error_text TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS job_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    level TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS saved_layouts (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    name TEXT NOT NULL,
    layout_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS graph_snapshots (
    repo_path TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    name TEXT NOT NULL,
    graph_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
"""


def _now() -> str:
    return datetime.now(UTC).isoformat()


class PersistenceStore:
    """Thread-safe SQLite persistence for workspaces, projects, jobs, memories, and graph cache."""

    def __init__(self, db_path: Path | str | None = None) -> None:
        env_path = getattr(settings, "sqlite_db_path", None)
        self.db_path = Path(db_path or env_path or DEFAULT_DB_PATH)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @contextmanager
    def connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path, timeout=30.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _init_schema(self) -> None:
        with self.connect() as conn:
            conn.executescript(_SCHEMA_SQL)
            row = conn.execute("SELECT 1 FROM schema_migrations WHERE version = 1").fetchone()
            if not row:
                conn.execute(
                    "INSERT INTO schema_migrations (version, applied_at) VALUES (1, ?)",
                    (_now(),),
                )
            # Ensure default local user + workspace exist for zero-friction local mode
            conn.execute(
                """
                INSERT OR IGNORE INTO users (id, email, password_hash, display_name, created_at)
                VALUES ('local-user', 'local@cartographer.dev', 'disabled', 'Local Engineer', ?)
                """,
                (_now(),),
            )
            conn.execute(
                """
                INSERT OR IGNORE INTO workspaces (id, owner_user_id, name, created_at)
                VALUES ('default', 'local-user', 'Default Workspace', ?)
                """,
                (_now(),),
            )

    # ── Users & Workspaces ───────────────────────────────────────
    def create_user_and_workspace(
        self, email: str, password_hash: str, display_name: str
    ) -> dict[str, str]:
        user_id = f"usr_{uuid.uuid4().hex[:12]}"
        ws_id = f"ws_{uuid.uuid4().hex[:12]}"
        now = _now()
        with self.connect() as conn:
            conn.execute(
                "INSERT INTO users (id, email, password_hash, display_name, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (user_id, email.lower().strip(), password_hash, display_name, now),
            )
            conn.execute(
                "INSERT INTO workspaces (id, owner_user_id, name, created_at) VALUES (?, ?, ?, ?)",
                (ws_id, user_id, f"{display_name}'s Workspace", now),
            )
        return {"user_id": user_id, "workspace_id": ws_id, "email": email.lower().strip()}

    def get_user_by_email(self, email: str) -> dict[str, Any] | None:
        with self.connect() as conn:
            row = conn.execute(
                """
                SELECT u.*, w.id AS workspace_id
                FROM users u
                LEFT JOIN workspaces w ON w.owner_user_id = u.id
                WHERE u.email = ?
                """,
                (email.lower().strip(),),
            ).fetchone()
            return dict(row) if row else None

    def ensure_workspace(self, workspace_id: str) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT OR IGNORE INTO workspaces (id, owner_user_id, name, created_at)
                VALUES (?, 'local-user', ?, ?)
                """,
                (workspace_id, f"Workspace {workspace_id}", _now()),
            )

    # ── Projects & Versions ──────────────────────────────────────
    def upsert_project(
        self,
        workspace_id: str,
        name: str,
        source_type: str,
        root_path: str,
        source_uri: str | None = None,
        fingerprint: str | None = None,
    ) -> dict[str, Any]:
        self.ensure_workspace(workspace_id)
        now = _now()
        with self.connect() as conn:
            existing = conn.execute(
                "SELECT * FROM projects WHERE workspace_id = ? AND root_path = ?",
                (workspace_id, root_path),
            ).fetchone()
            if existing:
                conn.execute(
                    """
                    UPDATE projects
                    SET name = ?, source_type = ?, source_uri = ?, content_fingerprint = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (name, source_type, source_uri, fingerprint, now, existing["id"]),
                )
                row = conn.execute(
                    "SELECT * FROM projects WHERE id = ?", (existing["id"],)
                ).fetchone()
                return dict(row)
            pid = f"prj_{uuid.uuid4().hex[:12]}"
            conn.execute(
                """
                INSERT INTO projects
                (id, workspace_id, name, source_type, source_uri, root_path,
                 content_fingerprint, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    pid, workspace_id, name, source_type, source_uri,
                    root_path, fingerprint, now, now,
                ),
            )
            row = conn.execute("SELECT * FROM projects WHERE id = ?", (pid,)).fetchone()
            return dict(row)

    def list_projects(self, workspace_id: str) -> list[dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM projects WHERE workspace_id = ? ORDER BY updated_at DESC",
                (workspace_id,),
            ).fetchall()
            return [dict(r) for r in rows]

    # ── Jobs & Logs ──────────────────────────────────────────────
    def create_job(
        self,
        workspace_id: str,
        job_type: str,
        project_id: str | None = None,
        correlation_id: str | None = None,
    ) -> dict[str, Any]:
        self.ensure_workspace(workspace_id)
        jid = f"job_{uuid.uuid4().hex[:12]}"
        cid = correlation_id or uuid.uuid4().hex[:10]
        now = _now()
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO jobs
                (id, workspace_id, project_id, job_type, status, progress, correlation_id,
                 created_at, updated_at)
                VALUES (?, ?, ?, ?, 'RUNNING', 0, ?, ?, ?)
                """,
                (jid, workspace_id, project_id, job_type, cid, now, now),
            )
            row = conn.execute("SELECT * FROM jobs WHERE id = ?", (jid,)).fetchone()
            return dict(row)

    def update_job(
        self,
        job_id: str,
        workspace_id: str,
        status: str,
        progress: int,
        result: dict[str, Any] | None = None,
        error_text: str | None = None,
    ) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                UPDATE jobs
                SET status = ?, progress = ?, result_json = ?, error_text = ?, updated_at = ?
                WHERE id = ? AND workspace_id = ?
                """,
                (
                    status,
                    progress,
                    json.dumps(result) if result is not None else None,
                    error_text,
                    _now(),
                    job_id,
                    workspace_id,
                ),
            )

    def append_job_log(
        self, job_id: str, workspace_id: str, level: str, message: str
    ) -> None:
        with self.connect() as conn:
            conn.execute(
                "INSERT INTO job_logs (job_id, workspace_id, level, message, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (job_id, workspace_id, level, message[:2000], _now()),
            )

    def list_jobs(self, workspace_id: str, limit: int = 30) -> list[dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM jobs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?",
                (workspace_id, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    def get_job_with_logs(self, job_id: str, workspace_id: str) -> dict[str, Any] | None:
        with self.connect() as conn:
            job = conn.execute(
                "SELECT * FROM jobs WHERE id = ? AND workspace_id = ?",
                (job_id, workspace_id),
            ).fetchone()
            if not job:
                return None
            logs = conn.execute(
                "SELECT level, message, created_at FROM job_logs "
                "WHERE job_id = ? AND workspace_id = ? ORDER BY id ASC",
                (job_id, workspace_id),
            ).fetchall()
            data = dict(job)
            data["logs"] = [dict(row) for row in logs]
            return data

    # ── Documents & Project Memories ─────────────────────────────
    def save_document(
        self,
        workspace_id: str,
        project_id: str,
        filename: str,
        doc_type: str,
        mime_type: str,
        size_bytes: int,
        extracted_text: str,
        linked_files: list[str] | None = None,
    ) -> dict[str, Any]:
        did = f"doc_{uuid.uuid4().hex[:12]}"
        now = _now()
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO documents
                (id, project_id, workspace_id, filename, doc_type, mime_type,
                 size_bytes, extracted_text, linked_files_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    did,
                    project_id,
                    workspace_id,
                    filename,
                    doc_type,
                    mime_type,
                    size_bytes,
                    extracted_text[:200_000],
                    json.dumps(linked_files or []),
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM documents WHERE id = ?", (did,)).fetchone()
            return dict(row)

    def list_documents(
        self, workspace_id: str, project_id: str | None = None
    ) -> list[dict[str, Any]]:
        with self.connect() as conn:
            if project_id:
                rows = conn.execute(
                    "SELECT id, project_id, filename, doc_type, mime_type, size_bytes, "
                    "linked_files_json, substr(extracted_text, 1, 300) AS preview, created_at "
                    "FROM documents WHERE workspace_id = ? AND project_id = ? "
                    "ORDER BY created_at DESC",
                    (workspace_id, project_id),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT id, project_id, filename, doc_type, mime_type, size_bytes, "
                    "linked_files_json, substr(extracted_text, 1, 300) AS preview, created_at "
                    "FROM documents WHERE workspace_id = ? ORDER BY created_at DESC",
                    (workspace_id,),
                ).fetchall()
            return [dict(r) for r in rows]

    def save_memory(
        self,
        workspace_id: str,
        project_id: str,
        title: str,
        content: str,
        category: str = "note",
        file_path: str | None = None,
    ) -> dict[str, Any]:
        self.ensure_workspace(workspace_id)
        mid = f"mem_{uuid.uuid4().hex[:12]}"
        now = _now()
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO project_memories
                (id, project_id, workspace_id, category, title, content, file_path, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (mid, project_id, workspace_id, category, title, content, file_path, now),
            )
            row = conn.execute("SELECT * FROM project_memories WHERE id = ?", (mid,)).fetchone()
            return dict(row)

    def list_memories(
        self, workspace_id: str, project_id: str | None = None
    ) -> list[dict[str, Any]]:
        with self.connect() as conn:
            if project_id:
                rows = conn.execute(
                    "SELECT * FROM project_memories WHERE workspace_id = ? AND project_id = ? "
                    "ORDER BY created_at DESC",
                    (workspace_id, project_id),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM project_memories WHERE workspace_id = ? "
                    "ORDER BY created_at DESC",
                    (workspace_id,),
                ).fetchall()
            return [dict(r) for r in rows]

    # ── Feature Plans & Audit Events ─────────────────────────────
    def save_feature_plan(
        self,
        workspace_id: str,
        project_id: str,
        prompt: str,
        status: str,
        plan_data: dict[str, Any],
        worktree_path: str | None = None,
        branch_name: str | None = None,
        diff_text: str | None = None,
    ) -> dict[str, Any]:
        fid = f"fpl_{uuid.uuid4().hex[:12]}"
        now = _now()
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO feature_plans
                (id, project_id, workspace_id, prompt, status, worktree_path, branch_name,
                 diff_text, plan_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    fid,
                    project_id,
                    workspace_id,
                    prompt,
                    status,
                    worktree_path,
                    branch_name,
                    diff_text,
                    json.dumps(plan_data),
                    now,
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM feature_plans WHERE id = ?", (fid,)).fetchone()
            return dict(row)

    def get_feature_plan(self, plan_id: str, workspace_id: str) -> dict[str, Any] | None:
        with self.connect() as conn:
            row = conn.execute(
                "SELECT * FROM feature_plans WHERE id = ? AND workspace_id = ?",
                (plan_id, workspace_id),
            ).fetchone()
            return dict(row) if row else None

    def update_feature_plan_status(
        self, plan_id: str, workspace_id: str, status: str
    ) -> None:
        with self.connect() as conn:
            conn.execute(
                "UPDATE feature_plans SET status = ?, updated_at = ? "
                "WHERE id = ? AND workspace_id = ?",
                (status, _now(), plan_id, workspace_id),
            )

    def record_audit_event(
        self,
        workspace_id: str,
        actor_id: str,
        action: str,
        resource_type: str,
        resource_id: str,
        metadata: dict[str, Any] | None = None,
    ) -> None:
        self.ensure_workspace(workspace_id)
        eid = f"aud_{uuid.uuid4().hex[:12]}"
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO audit_events
                (id, workspace_id, actor_id, action, resource_type, resource_id,
                 metadata_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    eid,
                    workspace_id,
                    actor_id,
                    action,
                    resource_type,
                    resource_id,
                    json.dumps(metadata or {}),
                    _now(),
                ),
            )

    # ── Graph Snapshot Cache (Fallback when Neo4j is offline) ────
    def save_graph_snapshot(
        self, workspace_id: str, repo_path: str, name: str, graph_data: dict[str, Any]
    ) -> None:
        self.ensure_workspace(workspace_id)
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO graph_snapshots (repo_path, workspace_id, name, graph_json, updated_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(repo_path) DO UPDATE SET
                    workspace_id = excluded.workspace_id,
                    name = excluded.name,
                    graph_json = excluded.graph_json,
                    updated_at = excluded.updated_at
                """,
                (repo_path, workspace_id, name, json.dumps(graph_data), _now()),
            )

    def get_graph_snapshot(
        self, workspace_id: str, repo_path: str | None = None
    ) -> dict[str, Any] | None:
        with self.connect() as conn:
            if repo_path:
                row = conn.execute(
                    "SELECT * FROM graph_snapshots WHERE repo_path = ? AND workspace_id = ?",
                    (repo_path, workspace_id),
                ).fetchone()
            else:
                row = conn.execute(
                    "SELECT * FROM graph_snapshots WHERE workspace_id = ? "
                    "ORDER BY updated_at DESC LIMIT 1",
                    (workspace_id,),
                ).fetchone()
            if not row:
                return None
            return json.loads(row["graph_json"])

    def list_graph_snapshots(self, workspace_id: str) -> list[dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT repo_path, name, updated_at, graph_json FROM graph_snapshots "
                "WHERE workspace_id = ? ORDER BY updated_at DESC",
                (workspace_id,),
            ).fetchall()
            out = []
            for r in rows:
                g = json.loads(r["graph_json"])
                out.append(
                    {
                        "name": r["name"],
                        "root_path": r["repo_path"],
                        "files": len(g.get("files", [])),
                        "indexed_at": r["updated_at"],
                    }
                )
            return out


persistence = PersistenceStore()
