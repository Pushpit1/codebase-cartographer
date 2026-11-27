import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

from app.config import DATABASE_PATH, MAX_CONCURRENT_SCAN_JOBS


def now() -> str:
    return datetime.now(UTC).isoformat()


def connect() -> sqlite3.Connection:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DATABASE_PATH, timeout=15)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA journal_mode=WAL")
    db.execute("PRAGMA foreign_keys=ON")
    return db


def initialize() -> None:
    with connect() as db:
        db.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations "
            "(version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
        )
        migration_dir = Path(__file__).parent / "migrations"
        for migration in sorted(migration_dir.glob("*.sql")):
            if db.execute(
                "SELECT 1 FROM schema_migrations WHERE version = ?", (migration.stem,)
            ).fetchone():
                continue
            db.executescript(migration.read_text(encoding="utf-8"))
            db.execute(
                "INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)",
                (migration.stem, now()),
            )


def create_repository(name: str, source_type: str, root_path: Path) -> dict[str, Any]:
    record = {
        "id": uuid4().hex,
        "name": name[:160],
        "source_type": source_type,
        "root_path": str(root_path),
        "created_at": now(),
        "scan_status": "not_scanned",
        "analysis": None,
    }
    with connect() as db:
        db.execute(
            """INSERT INTO repositories
               (id, name, source_type, root_path, created_at, scan_status)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (
                record["id"],
                record["name"],
                record["source_type"],
                record["root_path"],
                record["created_at"],
                record["scan_status"],
            ),
        )
    return record


def get_repository(repository_id: str) -> dict[str, Any] | None:
    with connect() as db:
        row = db.execute("SELECT * FROM repositories WHERE id = ?", (repository_id,)).fetchone()
    if row is None:
        return None
    record = dict(row)
    record["analysis"] = json.loads(record.pop("analysis_json") or "null")
    return record


def list_repositories() -> list[dict[str, Any]]:
    with connect() as db:
        rows = db.execute(
            "SELECT id, name, source_type, root_path, created_at, scan_status, analysis_json "
            "FROM repositories ORDER BY created_at DESC"
        ).fetchall()
    result = []
    for row in rows:
        record = dict(row)
        analysis = json.loads(record.pop("analysis_json") or "null")
        record["analysis"] = analysis
        result.append(record)
    return result


def create_job(repository_id: str) -> dict[str, Any] | None:
    job = {
        "id": uuid4().hex,
        "repository_id": repository_id,
        "status": "queued",
        "stage": "queued",
        "progress": 0,
        "message": "Waiting to scan",
        "started_at": now(),
        "finished_at": None,
        "error": None,
    }
    with connect() as db:
        db.execute("BEGIN IMMEDIATE")
        active = db.execute(
            "SELECT count(*) FROM jobs WHERE status IN ('queued', 'running')"
        ).fetchone()[0]
        if active >= MAX_CONCURRENT_SCAN_JOBS:
            return None
        db.execute(
            """INSERT INTO jobs
               (id, repository_id, status, stage, progress, message, started_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                job["id"],
                repository_id,
                job["status"],
                job["stage"],
                job["progress"],
                job["message"],
                job["started_at"],
            ),
        )
        db.execute("UPDATE repositories SET scan_status = 'queued' WHERE id = ?", (repository_id,))
    return job


def get_job(job_id: str) -> dict[str, Any] | None:
    with connect() as db:
        row = db.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
    return dict(row) if row else None


def update_job(job_id: str, **values: Any) -> None:
    allowed = {"status", "stage", "progress", "message", "finished_at", "error"}
    updates = {key: value for key, value in values.items() if key in allowed}
    if not updates:
        return
    columns = ", ".join(f"{key} = ?" for key in updates)
    with connect() as db:
        db.execute(
            f"UPDATE jobs SET {columns} WHERE id = ?",
            (*updates.values(), job_id),
        )


def save_analysis(repository_id: str, analysis: dict[str, Any]) -> None:
    with connect() as db:
        db.execute(
            "UPDATE repositories SET analysis_json = ?, scan_status = 'complete' WHERE id = ?",
            (json.dumps(analysis, separators=(",", ":")), repository_id),
        )


def create_investigation(
    repository_id: str,
    kind: str,
    title: str,
    request: dict[str, Any],
    result: dict[str, Any],
) -> dict[str, Any]:
    record = {
        "id": uuid4().hex,
        "repository_id": repository_id,
        "kind": kind,
        "title": title[:200],
        "status": "analysis_complete",
        "request": request,
        "result": result,
        "created_at": now(),
        "approved_at": None,
    }
    with connect() as db:
        db.execute(
            """INSERT INTO investigations
               (id, repository_id, kind, title, status, request_json, result_json, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                record["id"],
                repository_id,
                kind,
                record["title"],
                record["status"],
                json.dumps(request),
                json.dumps(result),
                record["created_at"],
            ),
        )
    return record


def get_investigation(investigation_id: str) -> dict[str, Any] | None:
    with connect() as db:
        row = db.execute(
            "SELECT * FROM investigations WHERE id = ?", (investigation_id,)
        ).fetchone()
    if row is None:
        return None
    record = dict(row)
    record["request"] = json.loads(record.pop("request_json"))
    record["result"] = json.loads(record.pop("result_json"))
    return record


def approve_investigation(investigation_id: str) -> dict[str, Any] | None:
    with connect() as db:
        db.execute(
            "UPDATE investigations SET status = 'plan_approved', approved_at = ? "
            "WHERE id = ? AND status = 'analysis_complete'",
            (now(), investigation_id),
        )
    return get_investigation(investigation_id)
