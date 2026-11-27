import json

from app.scanner import impact_analysis, scan_repository, search_repository


def test_scan_builds_python_import_graph_and_finds_symbols(tmp_path):
    (tmp_path / "api.py").write_text(
        "from service import run\n\ndef endpoint():\n    return run()\n", encoding="utf-8"
    )
    (tmp_path / "service.py").write_text(
        "class Service:\n    def run(self):\n        return True\n", encoding="utf-8"
    )
    (tmp_path / "tests").mkdir()
    (tmp_path / "tests" / "test_api.py").write_text(
        "def test_endpoint():\n    pass\n", encoding="utf-8"
    )
    (tmp_path / "package.json").write_text(json.dumps({"dependencies": {"react": "19"}}))

    result = scan_repository(tmp_path)

    assert {file["path"] for file in result["files"]} == {
        "api.py",
        "service.py",
        "tests/test_api.py",
        "package.json",
    }
    assert {
        "source": "api.py",
        "target": "service.py",
        "type": "imports",
        "line": 1,
        "evidence": "static",
    } in result["edges"]
    assert any(symbol["name"] == "Service" for symbol in result["symbols"])
    assert result["summary"]["test_file_count"] == 1


def test_architecture_insights_detect_cycles_entry_points_and_isolated_files(tmp_path):
    (tmp_path / "main.py").write_text("import alpha\n", encoding="utf-8")
    (tmp_path / "alpha.py").write_text("import beta\n", encoding="utf-8")
    (tmp_path / "beta.py").write_text("import alpha\n", encoding="utf-8")
    (tmp_path / "unused.py").write_text("VALUE = 1\n", encoding="utf-8")

    result = scan_repository(tmp_path)
    architecture = result["architecture"]

    assert architecture["cycle_count"] == 1
    assert architecture["cycles"] == [["alpha.py", "beta.py"]]
    assert architecture["entry_points"] == ["main.py"]
    assert architecture["isolated_count"] == 1
    assert architecture["node_metrics"]["alpha.py"]["in_degree"] == 2
    assert architecture["node_metrics"]["alpha.py"]["out_degree"] == 1
    assert architecture["node_metrics"]["alpha.py"]["cycle_group"] == 1


def test_security_findings_redact_credentials(tmp_path):
    (tmp_path / "settings.py").write_text('API_KEY = "abcd1234secretvalue"\n', encoding="utf-8")

    result = scan_repository(tmp_path)

    assert result["findings"][0]["rule_id"] == "possible-hardcoded-secret"
    assert "abcd1234secretvalue" not in result["findings"][0]["evidence"]
    assert result["findings"][0]["line"] == 1


def test_python_security_patterns_are_ast_based_and_labelled(tmp_path):
    (tmp_path / "unsafe.py").write_text(
        "import pickle as serializer\n"
        "import yaml as y\n"
        "import subprocess\n"
        "from os import system as run_shell\n"
        "def inspect(user_data, command):\n"
        "    value = eval(user_data)\n"
        "    parsed = serializer.loads(user_data)\n"
        "    loaded = y.load(user_data)\n"
        "    run_shell(command)\n"
        "    subprocess.run(command, shell=True)\n"
        "    safe = y.load(user_data, Loader=y.SafeLoader)\n"
        "    # eval(user_data) and pickle.loads(user_data)\n"
        "    return value, parsed, loaded, safe\n",
        encoding="utf-8",
    )

    findings = scan_repository(tmp_path)["findings"]

    assert {finding["rule_id"] for finding in findings} == {
        "dynamic-code-evaluation",
        "unsafe-deserialization-pattern",
        "unsafe-yaml-load",
        "os-system-command",
        "shell-enabled-subprocess",
    }
    assert all(finding["origin"] == "static_ast_pattern" for finding in findings)
    assert "eval(user_data)" not in [
        finding["evidence"] for finding in findings if finding["line"] == 12
    ]


def test_search_and_impact_use_real_evidence(tmp_path):
    (tmp_path / "core.py").write_text(
        "def authenticate_user():\n    return True\n", encoding="utf-8"
    )
    (tmp_path / "api.py").write_text("from core import authenticate_user\n", encoding="utf-8")
    (tmp_path / "view.py").write_text("from api import handle\n", encoding="utf-8")
    analysis = scan_repository(tmp_path)

    results = search_repository(tmp_path, analysis, "authenticate_user")
    impact = impact_analysis(analysis, "core.py")

    assert results[0]["path"] == "core.py"
    assert results[0]["matches"][0]["line"] == 1
    assert [item["path"] for item in impact["direct"]] == ["api.py"]
    assert [item["path"] for item in impact["transitive"]] == ["view.py"]


def test_impact_maps_tests_by_import_evidence_not_filename_alone(tmp_path):
    (tmp_path / "core.py").write_text("def run():\n    return True\n", encoding="utf-8")
    (tmp_path / "tests").mkdir()
    (tmp_path / "tests" / "test_core.py").write_text(
        "from core import run\n\ndef test_run():\n    assert run()\n", encoding="utf-8"
    )
    (tmp_path / "tests" / "test_core_formatting.py").write_text(
        "def test_formatting():\n    assert True\n", encoding="utf-8"
    )
    analysis = scan_repository(tmp_path)

    impact = impact_analysis(analysis, "core.py")

    assert impact["tests"] == ["tests/test_core.py"]
    assert impact["test_evidence"] == [{"path": "tests/test_core.py", "depth": 1, "via_line": 1}]
    assert impact["test_candidates"] == ["tests/test_core_formatting.py"]
    assert "high >=12" in impact["risk_basis"]


def test_scan_skips_symlink_files(tmp_path):
    outside = tmp_path.parent / "outside.py"
    outside.write_text("def secret():\n    pass\n", encoding="utf-8")
    try:
        (tmp_path / "link.py").symlink_to(outside)
    except OSError:
        import pytest

        pytest.skip("Symlink creation is not permitted in this environment.")

    result = scan_repository(tmp_path)

    assert result["files"] == []
