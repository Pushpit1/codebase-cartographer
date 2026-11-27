import ast
import json
import os
import re
import tomllib
from collections import Counter
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path, PurePosixPath
from typing import Any

from app.config import MAX_FILE_BYTES, MAX_FILES, MAX_TOTAL_SCAN_BYTES

IGNORED_DIRS = {
    ".git",
    ".hg",
    ".svn",
    "node_modules",
    "vendor",
    "dist",
    "build",
    ".next",
    ".venv",
    "venv",
    "__pycache__",
    ".pytest_cache",
    ".mypy_cache",
    ".ruff_cache",
    "coverage",
    "target",
    "out",
    ".idea",
    ".vscode",
}
EXTENSIONS = {
    ".py": "Python",
    ".pyi": "Python",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".mjs": "JavaScript",
    ".cjs": "JavaScript",
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".go": "Go",
    ".rs": "Rust",
    ".java": "Java",
    ".c": "C",
    ".h": "C/C++",
    ".cpp": "C++",
    ".hpp": "C++",
    ".cs": "C#",
    ".php": "PHP",
    ".rb": "Ruby",
    ".sql": "SQL",
    ".html": "HTML",
    ".css": "CSS",
    ".scss": "SCSS",
}
TEXT_EXTENSIONS = set(EXTENSIONS) | {
    ".json",
    ".toml",
    ".yaml",
    ".yml",
    ".md",
    ".txt",
    ".xml",
    ".ini",
    ".cfg",
    ".sh",
    ".env.example",
    ".dockerfile",
}
TEXT_FILENAMES = {
    ".env.example",
    ".gitignore",
    ".dockerignore",
    "dockerfile",
    "makefile",
    "requirements.txt",
    "cargo.toml",
    "go.mod",
    "package.json",
}
ENTRY_POINT_NAMES = {
    "__main__.py",
    "app.py",
    "asgi.py",
    "index.js",
    "index.ts",
    "main.py",
    "main.js",
    "main.ts",
    "manage.py",
    "server.js",
    "server.ts",
    "wsgi.py",
}
JS_IMPORT = re.compile(r"""(?:import\s+(?:[^'"]+?\s+from\s+)?|require\s*\()\s*['"]([^'"]+)['"]""")
SOURCE_PATH_MENTION = re.compile(
    r"(?<![\w/])(?:[\w.-]+/)*[\w.-]+\.(?:py|pyi|js|jsx|mjs|cjs|ts|tsx|go|rs|java|c|h|cpp|hpp|cs|php|rb|sql)(?!\w)",
    re.IGNORECASE,
)
JS_SYMBOL = re.compile(
    r"\b(?:export\s+)?(?:async\s+)?(?:function|class)\s+([A-Za-z_$][\w$]*)"
    r"|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$]\w*)\s*=>"
)
SECRET_ASSIGN = re.compile(
    r"(?i)\b(api[_-]?(?:key|token)|secret|password|token|private[_-]?key)\b"
    r"\s*[:=]\s*(['\"]?)([^'\"\s,;]{6,})"
)
AWS_KEY = re.compile(r"\bAKIA[0-9A-Z]{16}\b")
URL_CREDENTIAL = re.compile(r"(://[^:/\s]+:)[^@\s]+(@)")
SQL_INTERPOLATION = re.compile(
    r"(?i)\b(?:execute|executemany|query)\s*\(\s*(?:f[\"']|[\"'][^\"']*%s)"
)
UNSAFE_HTML = re.compile(r"dangerouslySetInnerHTML")
STOP_WORDS = {
    "where",
    "what",
    "which",
    "with",
    "from",
    "this",
    "that",
    "does",
    "have",
    "will",
    "could",
    "would",
    "should",
    "into",
    "about",
    "when",
    "then",
    "than",
    "explain",
    "show",
    "find",
    "file",
    "files",
    "code",
    "repo",
    "repository",
    "how",
    "the",
    "and",
    "are",
    "for",
    "its",
    "our",
    "your",
    "can",
    "does",
}


def _redact(value: str) -> str:
    value = SECRET_ASSIGN.sub(lambda match: f"{match.group(1)}={match.group(2)}[REDACTED]", value)
    value = AWS_KEY.sub("[REDACTED_AWS_KEY]", value)
    return URL_CREDENTIAL.sub(r"\1[REDACTED]\2", value)[:240]


def redact_source(source: str) -> str:
    return "\n".join(_redact(line) for line in source.splitlines())


def _read_indexed_file(root: Path, relative_path: str) -> str:
    relative = PurePosixPath(relative_path)
    if (
        "\\" in relative_path
        or not relative.parts
        or ":" in relative.parts[0]
        or relative.is_absolute()
        or any(part in {"", ".", ".."} for part in relative.parts)
    ):
        raise OSError("Invalid indexed path.")
    candidate = root.joinpath(*relative.parts)
    resolved = candidate.resolve(strict=True)
    if root.resolve() not in resolved.parents or candidate.is_symlink() or not resolved.is_file():
        raise OSError("Indexed path is no longer a regular repository file.")
    if resolved.stat().st_size > MAX_FILE_BYTES:
        raise OSError("Indexed file exceeds the read limit.")
    return resolved.read_text(encoding="utf-8", errors="replace")


def _classify(path: Path) -> str:
    if path.name.lower() in {"dockerfile", "makefile"}:
        return "Infrastructure"
    return EXTENSIONS.get(path.suffix.lower(), "Configuration")


def _python_structure(source: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    symbols: list[dict[str, Any]] = []
    imports: list[dict[str, Any]] = []
    try:
        tree = ast.parse(source)
    except (SyntaxError, ValueError):
        return symbols, imports
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            symbols.append(
                {
                    "name": node.name,
                    "kind": "class" if isinstance(node, ast.ClassDef) else "function",
                    "line": node.lineno,
                    "end_line": getattr(node, "end_lineno", node.lineno),
                }
            )
        elif isinstance(node, ast.Import):
            imports.extend({"module": alias.name, "line": node.lineno} for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            module = "." * node.level + (node.module or "")
            if module:
                imports.append({"module": module, "line": node.lineno})
    return sorted(symbols, key=lambda symbol: symbol["line"]), imports


def _javascript_structure(source: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    symbols = []
    for match in JS_SYMBOL.finditer(source):
        name = match.group(1) or match.group(2)
        symbols.append(
            {
                "name": name,
                "kind": "class" if "class " in match.group(0) else "function",
                "line": source.count("\n", 0, match.start()) + 1,
            }
        )
    imports = [
        {"module": match.group(1), "line": source.count("\n", 0, match.start()) + 1}
        for match in JS_IMPORT.finditer(source)
    ]
    return symbols, imports


def _dependency_files(root: Path) -> tuple[list[str], list[str]]:
    dependencies: set[str] = set()
    frameworks: set[str] = set()
    package_json = root / "package.json"
    if package_json.is_file():
        try:
            package = json.loads(_read_indexed_file(root, "package.json"))
            for group in ("dependencies", "devDependencies"):
                dependencies.update(package.get(group, {}).keys())
            known = {
                "next": "Next.js",
                "react": "React",
                "vue": "Vue",
                "express": "Express",
                "fastapi": "FastAPI",
                "django": "Django",
            }
            frameworks.update(known[name] for name in dependencies if name in known)
        except (json.JSONDecodeError, OSError, RuntimeError):
            pass
    pyproject = root / "pyproject.toml"
    if pyproject.is_file():
        try:
            config = tomllib.loads(_read_indexed_file(root, "pyproject.toml"))
            deps = config.get("project", {}).get("dependencies", [])
            for dep in deps:
                name = re.split(r"[<=>~!;\[]", dep, maxsplit=1)[0].strip().lower()
                if name:
                    dependencies.add(name)
            known = {
                "fastapi": "FastAPI",
                "django": "Django",
                "flask": "Flask",
                "sqlalchemy": "SQLAlchemy",
                "pytest": "pytest",
            }
            frameworks.update(known[name] for name in dependencies if name in known)
        except (tomllib.TOMLDecodeError, OSError, RuntimeError):
            pass
    requirements = root / "requirements.txt"
    if requirements.is_file():
        try:
            for line in _read_indexed_file(root, "requirements.txt").splitlines():
                name = re.split(r"[<=>~!;\[]", line, maxsplit=1)[0].strip().lower()
                if name and not name.startswith("#"):
                    dependencies.add(name)
        except (OSError, RuntimeError):
            pass
    return sorted(dependencies)[:500], sorted(frameworks)


def _resolve_import(source_path: str, module: str, all_paths: set[str]) -> str | None:
    parent = Path(source_path).parent
    candidates: list[Path] = []
    if module.startswith("."):
        level = len(module) - len(module.lstrip("."))
        base = parent
        for _ in range(max(level - 1, 0)):
            base = base.parent
        suffix = module[level:].replace(".", "/")
        candidates.extend([base / suffix, base / f"{suffix}.py", base / suffix / "__init__.py"])
    elif module.startswith(("./", "../")):
        base = parent / module
        candidates.extend(
            [
                base,
                base.with_suffix(".js"),
                base.with_suffix(".ts"),
                base.with_suffix(".tsx"),
                base / "index.js",
                base / "index.ts",
            ]
        )
    else:
        suffix = module.replace(".", "/")
        candidates.extend(
            [
                Path(f"{suffix}.py"),
                Path(f"{suffix}/__init__.py"),
                Path(f"{suffix}.js"),
                Path(f"{suffix}.ts"),
                Path(f"{suffix}.tsx"),
                parent / f"{suffix}.js",
                parent / f"{suffix}.ts",
                parent / f"{suffix}.tsx",
                parent / f"{suffix}.py",
            ]
        )
    for candidate in candidates:
        normalized = candidate.as_posix().lstrip("./")
        if normalized in all_paths:
            return normalized
    return None


def architecture_insights(
    files: list[dict[str, Any]], edges: list[dict[str, Any]]
) -> dict[str, Any]:
    paths = sorted(item["path"] for item in files)
    adjacency = {path: set() for path in paths}
    reverse = {path: set() for path in paths}
    for edge in edges:
        source, target = edge["source"], edge["target"]
        if source in adjacency and target in adjacency:
            adjacency[source].add(target)
            reverse[target].add(source)

    visited: set[str] = set()
    finish_order = []
    for path in paths:
        if path in visited:
            continue
        visited.add(path)
        stack = [(path, iter(sorted(adjacency[path])))]
        while stack:
            current, children = stack[-1]
            child = next(children, None)
            if child is None:
                finish_order.append(current)
                stack.pop()
            elif child not in visited:
                visited.add(child)
                stack.append((child, iter(sorted(adjacency[child]))))

    visited.clear()
    cycles = []
    for path in reversed(finish_order):
        if path in visited:
            continue
        component = []
        stack = [path]
        visited.add(path)
        while stack:
            current = stack.pop()
            component.append(current)
            for parent in sorted(reverse[current], reverse=True):
                if parent not in visited:
                    visited.add(parent)
                    stack.append(parent)
        if len(component) > 1 or component[0] in adjacency[component[0]]:
            cycles.append(sorted(component))
    cycles.sort(key=lambda component: component[0])

    cycle_groups = {
        path: group for group, component in enumerate(cycles, start=1) for path in component
    }
    entry_points = [path for path in paths if PurePosixPath(path).name.lower() in ENTRY_POINT_NAMES]
    node_metrics = {}
    for path in paths:
        parent = PurePosixPath(path).parent.as_posix()
        node_metrics[path] = {
            "directory": parent if parent != "." else "root",
            "in_degree": len(reverse[path]),
            "out_degree": len(adjacency[path]),
            "is_entry_point": path in entry_points,
            "cycle_group": cycle_groups.get(path),
        }

    return {
        "origin": "static_import_analysis",
        "directory_count": len({item["directory"] for item in node_metrics.values()}),
        "entry_point_count": len(entry_points),
        "entry_points": entry_points,
        "cycle_count": len(cycles),
        "cycles": cycles[:25],
        "cycles_truncated": len(cycles) > 25,
        "isolated_count": sum(
            1
            for item in node_metrics.values()
            if item["in_degree"] == 0 and item["out_degree"] == 0
        ),
        "top_imported_files": sorted(
            (path for path, metrics in node_metrics.items() if metrics["in_degree"] > 0),
            key=lambda path: (-node_metrics[path]["in_degree"], path),
        )[:8],
        "node_metrics": node_metrics,
    }


def _python_security_findings(path: str, source: str) -> list[dict[str, Any]]:
    try:
        tree = ast.parse(source)
    except (SyntaxError, ValueError):
        return []

    module_aliases = {"os": {"os"}, "pickle": {"pickle"}, "yaml": {"yaml"}}
    direct_calls: dict[str, set[str]] = {
        "os.system": set(),
        "pickle.load": set(),
        "pickle.loads": set(),
        "yaml.load": set(),
    }
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".", 1)[0]
                if root in module_aliases:
                    module_aliases[root].add(alias.asname or root)
        elif isinstance(node, ast.ImportFrom) and node.module:
            root = node.module.split(".", 1)[0]
            for name in direct_calls:
                if name.startswith(f"{root}."):
                    imported_name = name.split(".", 1)[1]
                    if node.module == root and any(
                        alias.name == imported_name for alias in node.names
                    ):
                        matching = next(
                            alias for alias in node.names if alias.name == imported_name
                        )
                        direct_calls[name].add(matching.asname or matching.name)

    source_lines = source.splitlines()
    findings = []
    seen: set[tuple[str, int]] = set()
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call) or not hasattr(node, "lineno"):
            continue
        function = node.func
        module = None
        name = None
        if isinstance(function, ast.Attribute) and isinstance(function.value, ast.Name):
            name = function.attr
            module = next(
                (
                    candidate
                    for candidate, aliases in module_aliases.items()
                    if function.value.id in aliases
                ),
                None,
            )
        elif isinstance(function, ast.Name):
            name = function.id
            direct_api = next(
                (api for api, aliases in direct_calls.items() if name in aliases), None
            )
            if direct_api:
                module, name = direct_api.split(".", 1)

        rule = None
        severity = "medium"
        recommendation = ""
        if isinstance(function, ast.Name) and function.id in {"eval", "exec"}:
            rule = "dynamic-code-evaluation"
            recommendation = "Avoid evaluating dynamic source; validate data without executing it."
        elif module == "pickle" and name in {"load", "loads"}:
            rule = "unsafe-deserialization-pattern"
            recommendation = "Do not deserialize pickle data from untrusted sources."
        elif module == "yaml" and name == "load":
            loader = next((item.value for item in node.keywords if item.arg == "Loader"), None)
            safe_loader = (
                isinstance(loader, ast.Name) and loader.id in {"SafeLoader", "CSafeLoader"}
            ) or (
                isinstance(loader, ast.Attribute) and loader.attr in {"SafeLoader", "CSafeLoader"}
            )
            if not safe_loader:
                rule = "unsafe-yaml-load"
                recommendation = "Use yaml.safe_load or an explicitly safe YAML loader."
        elif module == "os" and name == "system":
            rule = "os-system-command"
            recommendation = "Use a validated argument list instead of a shell command string."

        shell_true = any(
            item.arg == "shell"
            and isinstance(item.value, ast.Constant)
            and item.value.value is True
            for item in node.keywords
        )
        if shell_true:
            rule = "shell-enabled-subprocess"
            recommendation = "Avoid shell execution; pass an argument list and validate inputs."

        if rule and (rule, node.lineno) not in seen:
            seen.add((rule, node.lineno))
            line = source_lines[node.lineno - 1] if node.lineno <= len(source_lines) else ""
            findings.append(
                _finding(
                    rule,
                    severity,
                    path,
                    node.lineno,
                    line,
                    recommendation,
                    origin="static_ast_pattern",
                )
            )
    return findings


def scan_repository(
    root: Path,
    progress: Callable[[int, str], None] | None = None,
) -> dict[str, Any]:
    root = root.resolve(strict=True)
    file_paths: list[Path] = []
    selected_bytes = 0
    limit_reached = False
    for directory, dirs, names in os.walk(root, followlinks=False):
        dirs[:] = [name for name in dirs if name not in IGNORED_DIRS]
        for name in names:
            path = Path(directory) / name
            if path.is_symlink() or (
                path.suffix.lower() not in TEXT_EXTENSIONS
                and path.name.lower() not in TEXT_FILENAMES
            ):
                continue
            try:
                size = path.stat().st_size
                if size > MAX_FILE_BYTES:
                    continue
                if selected_bytes + size > MAX_TOTAL_SCAN_BYTES:
                    limit_reached = True
                    break
                file_paths.append(path)
                selected_bytes += size
            except OSError:
                continue
            if len(file_paths) >= MAX_FILES:
                limit_reached = True
                break
        if limit_reached or len(file_paths) >= MAX_FILES:
            break
    file_paths.sort()

    files = []
    all_symbols = []
    unresolved_imports = []
    findings = []
    for index, path in enumerate(file_paths):
        relative = path.relative_to(root).as_posix()
        try:
            content = _read_indexed_file(root, relative)
        except (OSError, RuntimeError):
            continue
        language = _classify(path)
        if language == "Python":
            symbols, imports = _python_structure(content)
            findings.extend(_python_security_findings(relative, content))
        elif language in {"JavaScript", "TypeScript"}:
            symbols, imports = _javascript_structure(content)
        else:
            symbols, imports = [], []
        test_file = bool(re.search(r"(^|[/_.-])(test|tests|spec|specs)([/_.-]|$)", relative, re.I))
        record = {
            "path": relative,
            "language": language,
            "kind": "test"
            if test_file
            else ("source" if language in EXTENSIONS.values() else "config"),
            "size": path.stat().st_size,
            "lines": content.count("\n") + bool(content),
            "symbols": symbols,
            "imports": imports,
        }
        files.append(record)
        all_symbols.extend([{**symbol, "file": relative} for symbol in symbols])
        unresolved_imports.extend({"source": relative, **item} for item in imports)
        if progress and (index % 25 == 0 or index + 1 == len(file_paths)):
            progress(
                round((index + 1) / max(len(file_paths), 1) * 70),
                f"Parsed {index + 1} of {len(file_paths)} files",
            )

    paths = {item["path"] for item in files}
    edges = []
    for item in unresolved_imports:
        target = _resolve_import(item["source"], item["module"], paths)
        if target:
            edges.append(
                {
                    "source": item["source"],
                    "target": target,
                    "type": "imports",
                    "line": item["line"],
                    "evidence": "static",
                }
            )

    for item in files:
        try:
            lines = _read_indexed_file(root, item["path"]).splitlines()
        except (OSError, RuntimeError):
            continue
        for line_no, line in enumerate(lines, start=1):
            if SECRET_ASSIGN.search(line) or AWS_KEY.search(line):
                findings.append(
                    _finding(
                        "possible-hardcoded-secret",
                        "high",
                        item["path"],
                        line_no,
                        line,
                        "Move the credential to a secret manager or environment variable and "
                        "rotate it if real.",
                    )
                )
            if SQL_INTERPOLATION.search(line):
                findings.append(
                    _finding(
                        "sql-string-interpolation",
                        "high",
                        item["path"],
                        line_no,
                        line,
                        "Use parameterized queries instead of interpolating "
                        "user-controlled values.",
                    )
                )
            if UNSAFE_HTML.search(line):
                findings.append(
                    _finding(
                        "unsafe-html-rendering",
                        "medium",
                        item["path"],
                        line_no,
                        line,
                        "Sanitize untrusted HTML or avoid rendering raw markup.",
                    )
                )

    dependency_names, frameworks = _dependency_files(root)
    findings.sort(key=lambda item: (item["path"], item["line"], item["rule_id"]))
    languages = Counter(
        item["language"] for item in files if item["language"] in EXTENSIONS.values()
    )
    incoming = Counter(edge["target"] for edge in edges)
    outgoing = Counter(edge["source"] for edge in edges)
    top_files = sorted(
        files, key=lambda item: incoming[item["path"]] * 2 + outgoing[item["path"]], reverse=True
    )[:8]
    architecture = architecture_insights(files, edges)
    return {
        "files": files,
        "symbols": all_symbols,
        "edges": edges,
        "findings": findings,
        "architecture": architecture,
        "summary": {
            "file_count": len(files),
            "code_count": sum(1 for item in files if item["kind"] in {"source", "test"}),
            "symbol_count": len(all_symbols),
            "edge_count": len(edges),
            "test_file_count": sum(1 for item in files if item["kind"] == "test"),
            "languages": dict(languages.most_common()),
            "frameworks": frameworks,
            "dependencies": dependency_names,
            "findings_count": len(findings),
            "load_bearing_files": [item["path"] for item in top_files],
            "scanned_at": datetime.now(UTC).isoformat(),
            "limits": {
                "max_files": MAX_FILES,
                "max_file_bytes": MAX_FILE_BYTES,
                "max_total_bytes": MAX_TOTAL_SCAN_BYTES,
                "reached": limit_reached,
            },
        },
    }


def _finding(
    rule_id: str,
    severity: str,
    path: str,
    line: int,
    evidence: str,
    recommendation: str,
    origin: str = "static_pattern",
) -> dict[str, Any]:
    return {
        "id": f"{rule_id}:{path}:{line}",
        "rule_id": rule_id,
        "severity": severity,
        "path": path,
        "line": line,
        "evidence": _redact(evidence.strip()),
        "recommendation": recommendation,
        "origin": origin,
        "confidence": "review_required",
    }


def search_repository(
    root: Path, analysis: dict[str, Any], query: str, limit: int = 12
) -> list[dict[str, Any]]:
    terms = [
        term.lower()
        for term in re.findall(r"[A-Za-z_][\w.-]{1,}", query)
        if term.lower() not in STOP_WORDS
    ]
    results = []
    for item in analysis.get("files", []):
        score = sum(3 for term in terms if term in item["path"].lower())
        score += sum(
            2
            for symbol in item.get("symbols", [])
            for term in terms
            if term in symbol["name"].lower()
        )
        try:
            lines = _read_indexed_file(root, item["path"]).splitlines()
        except (OSError, RuntimeError):
            continue
        matches = []
        for number, line in enumerate(lines, start=1):
            matched = [term for term in terms if term in line.lower()]
            if matched:
                score += len(set(matched))
                matches.append({"line": number, "text": _redact(line.strip())[:280]})
                if len(matches) >= 3:
                    break
        if score:
            results.append(
                {
                    "path": item["path"],
                    "language": item["language"],
                    "score": score,
                    "matches": matches,
                    "symbols": item.get("symbols", [])[:8],
                }
            )
    results.sort(key=lambda result: (-result["score"], result["path"]))
    return results[:limit]


def impact_analysis(analysis: dict[str, Any], target: str) -> dict[str, Any]:
    files = {item["path"] for item in analysis.get("files", [])}
    if target not in files:
        raise ValueError("Target file is not part of this repository scan.")
    reverse: dict[str, list[dict[str, Any]]] = {}
    for edge in analysis.get("edges", []):
        reverse.setdefault(edge["target"], []).append(edge)
    visited: set[str] = set()
    queue = [(target, 0, None)]
    impacts = []
    while queue and len(impacts) < 200:
        current, depth, via = queue.pop(0)
        if current in visited:
            continue
        visited.add(current)
        if current != target:
            impacts.append({"path": current, "depth": depth, "via_line": via})
        for edge in reverse.get(current, []):
            if edge["source"] not in visited:
                queue.append((edge["source"], depth + 1, edge["line"]))
    direct = [item for item in impacts if item["depth"] == 1]
    transitive = [item for item in impacts if item["depth"] > 1]
    test_paths = {item["path"] for item in analysis.get("files", []) if item["kind"] == "test"}
    test_evidence = sorted(
        (item for item in impacts if item["path"] in test_paths),
        key=lambda item: (item["depth"], item["path"]),
    )
    tests = [item["path"] for item in test_evidence]
    test_candidates = sorted(
        path
        for path in test_paths - set(tests)
        if Path(path).stem.lower().replace("test_", "") in Path(target).stem.lower()
        or Path(target).stem.lower() in Path(path).stem.lower()
    )
    count = len(impacts)
    risk = "high" if count >= 12 else ("medium" if count >= 4 else "low")
    return {
        "target": target,
        "direct": direct,
        "transitive": transitive,
        "tests": tests,
        "test_evidence": test_evidence,
        "test_candidates": test_candidates,
        "risk": risk,
        "risk_basis": (f"{count} reverse import dependents; low <4, medium 4-11, high >=12"),
        "unknowns": [
            "Runtime reflection, dynamic imports, configuration-driven loading, "
            "and external callers are not represented.",
            "Only tests connected by a resolved import are listed as evidence; filename matches "
            "are separate candidates and absence does not prove missing coverage.",
        ],
        "origin": "static_import_graph",
    }


def feature_plan(
    root: Path, analysis: dict[str, Any], request: str, target: str | None
) -> dict[str, Any]:
    relevant = search_repository(root, analysis, request, limit=8)
    impact = None
    if target:
        impact = impact_analysis(analysis, target)
        impacted_files = [*impact["direct"], *impact["transitive"]]
        for item in impacted_files:
            path = item["path"]
            line = item["via_line"]
            try:
                source_lines = _read_indexed_file(root, path).splitlines()
                text = (
                    source_lines[line - 1].strip()[:280] if 1 <= line <= len(source_lines) else ""
                )
            except OSError:
                text = ""
            if text and not any(existing["path"] == path for existing in relevant):
                relevant.append(
                    {
                        "path": path,
                        "language": next(
                            (
                                file["language"]
                                for file in analysis["files"]
                                if file["path"] == path
                            ),
                            "Unknown",
                        ),
                        "score": item["depth"],
                        "matches": [{"line": line, "text": text}],
                    }
                )
        if target not in {item["path"] for item in relevant}:
            target_file = next((file for file in analysis["files"] if file["path"] == target), None)
            if target_file:
                relevant.insert(
                    0,
                    {
                        "path": target,
                        "language": target_file["language"],
                        "score": 1,
                        "matches": [],
                    },
                )
        relevant = [item for item in relevant if item["path"] == target] + [
            item for item in relevant if item["path"] != target
        ]
    steps = [
        "Review the cited files and confirm the intended behavior and compatibility requirements.",
        "Implement the change in the smallest affected module; update API or schema "
        "contracts only where evidence requires it.",
        "Add or update focused tests for the changed behavior and its failure cases.",
        "Run the relevant checks and inspect the resulting diff before considering "
        "implementation complete.",
    ]
    if not relevant:
        steps[0] = (
            "Clarify the target module or entry point; repository search found no "
            "matching source evidence."
        )
    return {
        "request": request,
        "affected_files": relevant,
        "impact": impact,
        "plan": steps,
        "risks": [
            "This plan is retrieval-supported but not a full semantic dependency "
            "or runtime analysis.",
            "No code has been modified or tests executed by creating this plan.",
        ],
        "unknowns": [
            "Confirm API compatibility, data migrations, deployment requirements, "
            "and security boundaries."
        ],
        "execution_available": False,
        "execution_note": (
            "Isolated code execution is not configured; this workflow produces "
            "an inspectable plan only."
        ),
    }
