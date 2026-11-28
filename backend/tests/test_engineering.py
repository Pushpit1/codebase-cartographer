"""Tests for deterministic engineering services and API routes."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services.engineering import (
    analyze_traceback,
    get_git_summary,
    plan_feature_lab,
    run_security_scan,
)

client = TestClient(app)


def test_security_scan_redacts_secrets_and_flags_eval(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "allowed_repo_roots_raw", "")
    sample = tmp_path / "risky.py"
    sample.write_text(
        'API_KEY = "supersecretvalue123"\nresult = eval(user_input)\n',
        encoding="utf-8",
    )

    result = run_security_scan(str(tmp_path))

    assert result["scanned_files"] == 1
    assert result["total_findings"] >= 2
    serialized = str(result["findings"])
    assert "supersecretvalue123" not in serialized
    assert "[REDACTED]" in serialized


def test_analyze_traceback_maps_repo_frames(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(settings, "allowed_repo_roots_raw", "")
    src = tmp_path / "service.py"
    src.write_text("def run():\n    return data['missing']\n", encoding="utf-8")

    tb = (
        "Traceback (most recent call last):\n"
        f'  File "{src}", line 2, in run\n'
        "    return data['missing']\n"
        "KeyError: 'missing'\n"
    )
    res = analyze_traceback(tb, repo_path=str(tmp_path))

    assert res["frame_count"] == 1
    assert res["frames"][0]["repo_file"] == "service.py"
    assert "KeyError" in res["error_summary"]
    assert res["hypotheses"]


def test_plan_feature_lab_returns_approval_required(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(settings, "allowed_repo_roots_raw", "")
    (tmp_path / "stripe_adapter.py").write_text("class StripeAdapter: pass\n", encoding="utf-8")
    (tmp_path / "test_stripe.py").write_text("def test_ok(): pass\n", encoding="utf-8")

    plan = plan_feature_lab("Add circuit breaker to stripe adapter", str(tmp_path))

    assert plan["autonomy_mode"] == "APPROVAL_REQUIRED"
    assert any(a["path"] == "stripe_adapter.py" for a in plan["affected_files"])
    assert len(plan["approaches"]) == 2


def test_get_git_summary_handles_non_git_dir(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(settings, "allowed_repo_roots_raw", "")
    res = get_git_summary(str(tmp_path))
    assert res["is_git_repo"] is False
    assert res["commits"] == []


def test_engineering_api_routes(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(settings, "allowed_repo_roots_raw", "")
    monkeypatch.setattr(settings, "api_token", None)
    (tmp_path / "app.py").write_text("x = 1\n", encoding="utf-8")

    cap = client.get("/api/capabilities")
    assert cap.status_code == 200
    assert "/api/security/scan" in cap.json()["endpoints"]

    sec = client.post("/api/security/scan", json={"repo_path": str(tmp_path)})
    assert sec.status_code == 200
    assert sec.json()["scanned_files"] == 1

    dbg = client.post(
        "/api/debug/analyze",
        json={"traceback": "ValueError: bad input", "repo_path": str(tmp_path)},
    )
    assert dbg.status_code == 200
    assert dbg.json()["error_summary"] == "ValueError: bad input"

    lab = client.post(
        "/api/feature-lab/plan",
        json={"prompt": "Add health endpoint", "repo_path": str(tmp_path)},
    )
    assert lab.status_code == 200
    assert lab.json()["autonomy_mode"] == "APPROVAL_REQUIRED"

    git_res = client.post("/api/git/summary", json={"repo_path": str(tmp_path)})
    assert git_res.status_code == 200
