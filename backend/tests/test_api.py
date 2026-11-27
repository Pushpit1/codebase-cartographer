from fastapi.testclient import TestClient

import app.database as database
import app.ingestion as ingestion
import app.main as main


def test_local_scan_flow_returns_real_graph_and_impact(tmp_path, monkeypatch):
    source = tmp_path / "repo"
    source.mkdir()
    (source / "core.py").write_text(
        'API_TOKEN = "this-is-a-secret-value"\ndef authenticate():\n    return True\n',
        encoding="utf-8",
    )
    (source / "api.py").write_text("from core import authenticate\n", encoding="utf-8")
    monkeypatch.setattr(database, "DATABASE_PATH", tmp_path / "state.sqlite3")
    monkeypatch.setattr(main, "allowed_repository_roots", lambda: (tmp_path,))

    with TestClient(main.app) as client:
        created = client.post("/api/repositories/local", json={"path": str(source)})
        assert created.status_code == 201
        repository_id = created.json()["repository"]["id"]
        scanned = client.post(f"/api/repositories/{repository_id}/scan")
        assert scanned.status_code == 202
        job = client.get(f"/api/jobs/{scanned.json()['job']['id']}")
        assert job.json()["job"]["status"] == "completed"
        graph = client.get(f"/api/repositories/{repository_id}/graph").json()
        assert {node["path"] for node in graph["nodes"]} == {"api.py", "core.py"}
        graph_nodes = {node["path"]: node for node in graph["nodes"]}
        assert graph_nodes["api.py"]["out_degree"] == 1
        assert graph_nodes["core.py"]["in_degree"] == 1
        assert graph["insights"]["origin"] == "static_import_analysis"
        assert graph["insights"]["isolated_count"] == 0
        source_response = client.get(f"/api/repositories/{repository_id}/file?path=core.py")
        assert "this-is-a-secret-value" not in source_response.json()["content"]
        assert "[REDACTED]" in source_response.json()["content"]
        impact = client.post(
            f"/api/repositories/{repository_id}/impact",
            json={"target": "core.py"},
        ).json()
        assert impact["direct"][0]["path"] == "api.py"
        answer = client.post(
            f"/api/repositories/{repository_id}/query",
            json={"question": "Where is authenticate defined?"},
        ).json()
        assert answer["answer_type"] == "retrieval_only"
        assert answer["citations"][0]["path"] == "core.py"
        plan = client.post(
            f"/api/repositories/{repository_id}/feature-lab",
            json={"request": "Change authentication behavior", "target": "core.py"},
        ).json()["investigation"]
        assert plan["result"]["impact"]["direct"][0]["path"] == "api.py"
        approved = client.post(f"/api/investigations/{plan['id']}/approve").json()
        assert approved["investigation"]["status"] == "plan_approved"


def test_impact_and_feature_lab_api_return_linked_test_evidence(tmp_path, monkeypatch):
    source = tmp_path / "repo"
    tests = source / "tests"
    tests.mkdir(parents=True)
    (source / "core.py").write_text("def calculate():\n    return 2\n", encoding="utf-8")
    (tests / "test_core.py").write_text(
        "from core import calculate\n\ndef test_calculate():\n    assert calculate() == 2\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(database, "DATABASE_PATH", tmp_path / "state.sqlite3")
    monkeypatch.setattr(main, "allowed_repository_roots", lambda: (tmp_path,))

    with TestClient(main.app) as client:
        created = client.post("/api/repositories/local", json={"path": str(source)})
        repository_id = created.json()["repository"]["id"]
        scanned = client.post(f"/api/repositories/{repository_id}/scan")
        client.get(f"/api/jobs/{scanned.json()['job']['id']}")

        impact = client.post(
            f"/api/repositories/{repository_id}/impact",
            json={"target": "core.py"},
        ).json()
        plan = client.post(
            f"/api/repositories/{repository_id}/feature-lab",
            json={"request": "Change the calculation behavior", "target": "core.py"},
        ).json()["investigation"]

    expected = [{"path": "tests/test_core.py", "depth": 1, "via_line": 1}]
    assert impact["test_evidence"] == expected
    assert plan["result"]["impact"]["test_evidence"] == expected


def test_local_path_outside_allowlist_is_rejected(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DATABASE_PATH", tmp_path / "state.sqlite3")
    monkeypatch.setattr(main, "allowed_repository_roots", lambda: (tmp_path / "allowed",))
    (tmp_path / "outside").mkdir()

    with TestClient(main.app) as client:
        response = client.post("/api/repositories/local", json={"path": str(tmp_path / "outside")})

    assert response.status_code == 403


def test_repository_api_does_not_expose_host_path(tmp_path, monkeypatch):
    source = tmp_path / "repo"
    source.mkdir()
    monkeypatch.setattr(database, "DATABASE_PATH", tmp_path / "state.sqlite3")
    monkeypatch.setattr(main, "allowed_repository_roots", lambda: (tmp_path,))

    with TestClient(main.app) as client:
        client.post("/api/repositories/local", json={"path": str(source)})
        response = client.get("/api/repositories")

    assert response.status_code == 200
    assert "root_path" not in response.json()["repositories"][0]


def test_remote_model_is_not_called_without_explicit_opt_in(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "OLLAMA_BASE_URL", "https://models.example.invalid")
    monkeypatch.setattr(main, "OLLAMA_MODEL", "test-model")
    monkeypatch.setattr(main, "OLLAMA_ALLOW_REMOTE", False)

    answer = main._ask_ollama(
        tmp_path, "where is auth?", [{"path": "app.py", "matches": [{"line": 1}]}]
    )

    assert answer is None


def test_zip_upload_persists_extracted_source_without_exposing_host_path(tmp_path, monkeypatch):
    import io
    import zipfile

    data_dir = tmp_path / "data"
    monkeypatch.setattr(database, "DATABASE_PATH", tmp_path / "state.sqlite3")
    monkeypatch.setattr(main, "DATA_DIR", data_dir)
    monkeypatch.setattr(ingestion, "DATA_DIR", data_dir)
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w") as zipped:
        zipped.writestr("sample/main.py", "def main():\n    return True\n")

    with TestClient(main.app) as client:
        response = client.post(
            "/api/repositories/upload",
            files={"file": ("sample.zip", archive.getvalue(), "application/zip")},
        )

    assert response.status_code == 201
    repository = response.json()["repository"]
    assert repository["name"] == "sample"
    assert "root_path" not in repository
