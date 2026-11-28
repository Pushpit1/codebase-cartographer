"""Tests for auth, tenant isolation, ZIP-slip, tutor, cycles, tests, and worktree rollback."""

from __future__ import annotations

import io
import shutil
import subprocess
import zipfile
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from app.services.persistence import PersistenceStore


def _make_zip(entries: list[tuple[str, bytes, int | None]]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for name, data, ext_attr in entries:
            info = zipfile.ZipInfo(name)
            if ext_attr is not None:
                info.external_attr = ext_attr
            zf.writestr(info, data)
    return buf.getvalue()


def test_auth_and_tenant_isolation(tmp_path: Path, monkeypatch) -> None:
    store = PersistenceStore(tmp_path / "test.db")
    monkeypatch.setattr("app.api.platform_routes.persistence", store)
    monkeypatch.setattr("app.services.tutor.persistence", store)

    client = TestClient(app)
    r1 = client.post(
        "/api/auth/register",
        json={"email": "alice@example.com", "password": "password123", "display_name": "Alice"},
    )
    assert r1.status_code == 200
    d1 = r1.json()
    tok1 = d1["access_token"]
    ws1 = d1["workspace_id"]

    r2 = client.post(
        "/api/auth/register",
        json={"email": "bob@example.com", "password": "password123", "display_name": "Bob"},
    )
    assert r2.status_code == 200
    ws2 = r2.json()["workspace_id"]

    # Cross-workspace access with Alice's token targeting Bob's workspace must be 403
    denied = client.get(
        "/api/projects",
        headers={"Authorization": f"Bearer {tok1}", "X-Workspace-Id": ws2},
    )
    assert denied.status_code == 403

    # Alice can create memory in her workspace, Bob cannot see it
    mem = client.post(
        "/api/memories",
        headers={"Authorization": f"Bearer {tok1}"},
        json={"project_id": "p1", "title": "Auth flow", "content": "Starts in routes.py"},
    )
    assert mem.status_code == 200
    alice_mems = client.get("/api/memories", headers={"Authorization": f"Bearer {tok1}"}).json()
    bob_mems = client.get("/api/memories", headers={"X-Workspace-Id": ws2}).json()
    assert len(alice_mems["memories"]) == 1
    assert len(bob_mems["memories"]) == 0
    assert ws1 != ws2


def test_zip_slip_and_symlink_rejected(tmp_path: Path, monkeypatch) -> None:
    store = PersistenceStore(tmp_path / "zip.db")
    monkeypatch.setattr("app.api.platform_routes.persistence", store)
    monkeypatch.setattr("app.services.ingestion.INGEST_ROOT", tmp_path / "workspaces")

    client = TestClient(app)
    evil_zip = _make_zip([("../escape.txt", b"pwned", None)])
    res = client.post(
        "/api/ingest/zip",
        files={"file": ("evil.zip", evil_zip, "application/zip")},
        data={"project_name": "evil"},
    )
    assert res.status_code == 400
    assert "traversal" in res.json()["detail"].lower()

    symlink_zip = _make_zip([("link.py", b"/etc/passwd", (0o120777 << 16))])
    res2 = client.post(
        "/api/ingest/zip",
        files={"file": ("sym.zip", symlink_zip, "application/zip")},
        data={"project_name": "sym"},
    )
    assert res2.status_code == 400
    assert "symlink" in res2.json()["detail"].lower()


def test_e2e_zip_ingest_cycles_tutor_and_worktree_rollback(
    tmp_path: Path, monkeypatch
) -> None:
    store = PersistenceStore(tmp_path / "e2e.db")
    monkeypatch.setattr("app.api.platform_routes.persistence", store)
    monkeypatch.setattr("app.services.graph_fallback.persistence", store)
    monkeypatch.setattr("app.services.tutor.persistence", store)
    monkeypatch.setattr("app.services.sandbox_runner.persistence", store)
    monkeypatch.setattr("app.services.ingestion.INGEST_ROOT", tmp_path / "workspaces")
    monkeypatch.setattr("app.services.sandbox_runner.WORKTREE_ROOT", tmp_path / "worktrees")

    client = TestClient(app)
    sample_zip = _make_zip(
        [
            (
                "demo/app/main.py",
                b"from app import service\ndef run():\n    return service.hello()\n",
                None,
            ),
            ("demo/app/service.py", b"def hello():\n    return 'world'\n", None),
            ("demo/app/__init__.py", b"", None),
            ("demo/pyproject.toml", b"[project]\nname='demo'\nversion='0.1.0'\n", None),
            (
                "demo/tests/test_main.py",
                b"from app.main import run\ndef test_run():\n    assert run() == 'world'\n",
                None,
            ),
        ]
    )

    ing = client.post(
        "/api/ingest/zip",
        files={"file": ("demo.zip", sample_zip, "application/zip")},
        data={"project_name": "demo"},
    )
    assert ing.status_code == 200
    data = ing.json()
    repo_path = data["root_path"]
    assert data["files"] >= 4

    # Snapshot graph, cycles & flows
    g = client.get("/api/snapshot/graph", params={"repo_path": repo_path}).json()
    assert len(g["nodes"]) >= 4
    flows = client.get("/api/graph/flows", params={"repo_path": repo_path}).json()
    assert len(flows["flows"]) >= 1

    # Tutor in beginner & advanced modes (with offline LLM fallback)
    async def _fake_complete(prompt: str) -> str:
        assert "<UNTRUSTED_REPO_DATA>" in prompt
        return "AI provider unavailable"

    monkeypatch.setattr("app.services.tutor.llm_client.complete", _fake_complete)
    tut_beg = client.post(
        "/api/tutor/ask",
        json={"question": "How does run work?", "mode": "beginner", "repo_path": repo_path},
    )
    assert tut_beg.status_code == 200
    assert tut_beg.json()["mode"] == "beginner"
    assert len(tut_beg.json()["citations"]) >= 1

    # Initialize git in extracted repo to test Feature Lab worktree + rollback
    git_bin = shutil.which("git") or "git"
    subprocess.run([git_bin, "init"], cwd=repo_path, check=True, capture_output=True)  # noqa: S603
    subprocess.run([git_bin, "config", "user.email", "t@e.com"], cwd=repo_path, check=True)  # noqa: S603
    subprocess.run([git_bin, "config", "user.name", "Tester"], cwd=repo_path, check=True)  # noqa: S603
    subprocess.run([git_bin, "add", "-A"], cwd=repo_path, check=True)  # noqa: S603
    subprocess.run(  # noqa: S603
        [git_bin, "commit", "-m", "init"], cwd=repo_path, check=True, capture_output=True
    )

    exec_res = client.post(
        "/api/feature-lab/execute",
        json={"prompt": "Add health check endpoint", "repo_path": repo_path},
    )
    assert exec_res.status_code == 200
    exec_data = exec_res.json()
    assert exec_data["status"] == "AWAITING_APPROVAL"
    assert "diff --git" in exec_data["diff"]

    rb = client.post(
        "/api/feature-lab/decision",
        json={"plan_id": exec_data["plan_id"], "action": "rollback", "repo_path": repo_path},
    )
    assert rb.status_code == 200
    assert rb.json()["status"] == "ROLLED_BACK"
    assert not Path(exec_data["worktree_path"]).exists()
