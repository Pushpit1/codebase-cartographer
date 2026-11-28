"""Deterministic engineering intelligence services: Security, Debugging, Feature Lab, Git."""

from __future__ import annotations

import re
from pathlib import Path

from git import InvalidGitRepositoryError, Repo

from app.indexing.discovery import source_files
from app.indexing.scanner import validate_repo_path

_SECRET_PATTERNS: list[tuple[str, re.Pattern[str], str]] = [
    (
        "AWS Access Key",
        re.compile(r"AKIA[0-9A-Z]{16}"),
        "Rotate the exposed AWS access key and move credentials to env vars or a secret manager.",
    ),
    (
        "Private Key Material",
        re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
        "Remove private key material from source control and rotate the keypair immediately.",
    ),
    (
        "Hardcoded Secret Assignment",
        re.compile(
            r"""(?i)\b(?:api_key|secret_key|password|auth_token|access_token)\s*=\s*['"][^'"\s]{8,}['"]"""
        ),
        "Load sensitive tokens from environment variables (.env) instead of literal strings.",
    ),
]

_CODE_RISK_PATTERNS: list[tuple[str, str, str, re.Pattern[str], str]] = [
    (
        "HIGH",
        "Command Injection",
        "Subprocess invocation with shell=True",
        re.compile(r"\bsubprocess\.(?:run|Popen|call|check_output)\([^)]*shell\s*=\s*True"),
        "Pass an argument list with shell=False to prevent shell metacharacter injection.",
    ),
    (
        "HIGH",
        "Code Execution",
        "Dynamic eval() or exec() call",
        re.compile(r"\b(?:eval|exec)\s*\("),
        "Replace eval/exec with safe parsing (ast.literal_eval/JSON) or explicit dispatch.",
    ),
    (
        "HIGH",
        "Unsafe Deserialization",
        "Unsafe pickle.loads() or yaml.load() without SafeLoader",
        re.compile(r"\bpickle\.loads?\s*\(|\byaml\.load\s*\([^)]*(?!SafeLoader)"),
        "Use json or yaml.safe_load() for untrusted input.",
    ),
    (
        "MEDIUM",
        "XSS Risk",
        "Direct dangerouslySetInnerHTML usage",
        re.compile(r"dangerouslySetInnerHTML"),
        "Sanitize HTML with DOMPurify or render structured React elements instead.",
    ),
    (
        "MEDIUM",
        "SQL Injection Risk",
        "String-formatted SQL query",
        re.compile(r"""(?i)(?:SELECT|INSERT|UPDATE|DELETE)\s+.+\{[^}]+\}"""),
        "Use parameterized queries / prepared statements instead of string interpolation.",
    ),
    (
        "LOW",
        "Insecure Configuration",
        "Wildcard CORS origin or debug mode enabled",
        re.compile(r"""allow_origins\s*=\s*\[\s*['"]\*['"]\s*\]|\bDEBUG\s*=\s*True\b"""),
        "Restrict CORS origins to explicit domains and disable DEBUG in production.",
    ),
]


def _redact_line(line: str) -> str:
    """Redact potential secret literals while preserving structural evidence."""
    redacted = re.sub(r"(['\"])[^'\"]{6,}(['\"])", r"\1[REDACTED]\2", line.strip())
    return redacted[:180]


def run_security_scan(repo_path: str) -> dict:
    """Run deterministic SAST and secret-detection checks on a validated repository."""
    root = validate_repo_path(repo_path)
    files = source_files(root)
    findings: list[dict] = []
    idx = 1

    for file_path in files[:500]:
        rel = file_path.relative_to(root).as_posix()
        try:
            text = file_path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue

        for line_no, line in enumerate(text.splitlines(), start=1):
            for title, pattern, remediation in _SECRET_PATTERNS:
                if pattern.search(line):
                    findings.append(
                        {
                            "id": f"SEC-{idx:03d}",
                            "severity": "HIGH",
                            "category": "Secrets",
                            "file": rel,
                            "line": line_no,
                            "title": title,
                            "evidence": _redact_line(line),
                            "remediation": remediation,
                            "confidence": "90% (Pattern match, redacted)",
                        }
                    )
                    idx += 1

            for severity, category, title, pattern, remediation in _CODE_RISK_PATTERNS:
                if pattern.search(line):
                    findings.append(
                        {
                            "id": f"SEC-{idx:03d}",
                            "severity": severity,
                            "category": category,
                            "file": rel,
                            "line": line_no,
                            "title": title,
                            "evidence": line.strip()[:180],
                            "remediation": remediation,
                            "confidence": "85% (Static pattern)",
                        }
                    )
                    idx += 1

    counts = {
        "HIGH": sum(1 for f in findings if f["severity"] == "HIGH"),
        "MEDIUM": sum(1 for f in findings if f["severity"] == "MEDIUM"),
        "LOW": sum(1 for f in findings if f["severity"] == "LOW"),
    }
    return {
        "repo_path": str(root),
        "scanned_files": min(len(files), 500),
        "total_findings": len(findings),
        "counts": counts,
        "findings": findings[:100],
        "coverage_note": (
            "Deterministic static pattern scan (secrets, injection, unsafe deserialization, "
            "config). Does not replace full DAST/SCA."
        ),
    }


_PY_FRAME_RE = re.compile(r'File "([^"]+)", line (\d+)(?:, in (\S+))?')
_JS_FRAME_RE = re.compile(r"at\s+(?:(\S+)\s+)?\(?([^\s()]+):(\d+):(\d+)\)?")


def analyze_traceback(traceback_text: str, repo_path: str | None = None) -> dict:
    """Parse Python/JS stack traces and map frames to repository source files."""
    root: Path | None = None
    repo_files_map: dict[str, Path] = {}
    if repo_path:
        root = validate_repo_path(repo_path)
        for f in source_files(root):
            rel = f.relative_to(root).as_posix()
            repo_files_map[rel] = f
            repo_files_map[f.name] = f

    frames: list[dict] = []
    lines = [ln.rstrip() for ln in traceback_text.splitlines() if ln.strip()]

    for ln in lines:
        py_m = _PY_FRAME_RE.search(ln)
        if py_m:
            raw_file, line_str, func = py_m.groups()
            line_num = int(line_str)
            matched_rel, snippet = _resolve_frame_context(root, repo_files_map, raw_file, line_num)
            frames.append(
                {
                    "runtime": "python",
                    "raw_file": raw_file,
                    "repo_file": matched_rel,
                    "line": line_num,
                    "function": func or "<module>",
                    "snippet": snippet,
                }
            )
            continue

        js_m = _JS_FRAME_RE.search(ln)
        if js_m:
            func, raw_file, line_str, col_str = js_m.groups()
            line_num = int(line_str)
            matched_rel, snippet = _resolve_frame_context(root, repo_files_map, raw_file, line_num)
            frames.append(
                {
                    "runtime": "javascript",
                    "raw_file": raw_file,
                    "repo_file": matched_rel,
                    "line": line_num,
                    "column": int(col_str),
                    "function": func or "<anonymous>",
                    "snippet": snippet,
                }
            )

    error_line = lines[-1] if lines else ""
    hypotheses = _build_debug_hypotheses(error_line, frames)
    mapped_count = sum(1 for f in frames if f["repo_file"])
    return {
        "error_summary": error_line[:240],
        "frame_count": len(frames),
        "frames": frames,
        "confirmed_evidence": [
            f"Mapped {mapped_count} of {len(frames)} stack frames to repository files."
        ],
        "hypotheses": hypotheses,
        "suggested_next_steps": [
            "Inspect the deepest in-repo stack frame and verify input boundary assumptions.",
            "Add a targeted regression test reproducing the failing input before applying a fix.",
        ],
    }


def _resolve_frame_context(
    root: Path | None,
    repo_files_map: dict[str, Path],
    raw_file: str,
    line_num: int,
) -> tuple[str | None, str | None]:
    if not root:
        return None, None
    normalized = raw_file.replace("\\", "/")
    candidate: Path | None = None
    for rel, path_obj in repo_files_map.items():
        if normalized.endswith(rel) or normalized.split("/")[-1] == rel:
            candidate = path_obj
            break
    if not candidate:
        return None, None
    try:
        file_lines = candidate.read_text(encoding="utf-8", errors="ignore").splitlines()
        start = max(0, line_num - 3)
        end = min(len(file_lines), line_num + 2)
        snippet = "\n".join(f"{i + 1}: {file_lines[i]}" for i in range(start, end))
        return candidate.relative_to(root).as_posix(), snippet
    except OSError:
        return candidate.relative_to(root).as_posix(), None


def _build_debug_hypotheses(error_line: str, frames: list[dict]) -> list[str]:
    lower = error_line.lower()
    hypotheses: list[str] = []
    if "keyerror" in lower or "attributeerror" in lower or "undefined" in lower:
        hypotheses.append(
            "Null/missing key or uninitialized object property reached downstream logic."
        )
    if "connection" in lower or "timeout" in lower or "econnrefused" in lower:
        hypotheses.append(
            "Upstream service (database, Neo4j, or HTTP dependency) unreachable or timed out."
        )
    if "permission" in lower or "unauthorized" in lower or "403" in lower or "401" in lower:
        hypotheses.append(
            "Missing/invalid auth credentials or insufficient filesystem/API permissions."
        )
    if not hypotheses:
        hypotheses.append(
            "Exception originated at deepest in-repo frame; inspect types and error handling."
        )
    if not frames:
        hypotheses.append(
            "No structured Python/JS stack frames detected; treating input as unstructured log."
        )
    return hypotheses


def plan_feature_lab(prompt: str, repo_path: str) -> dict:
    """Generate a repository-grounded Feature Lab plan without modifying any files."""
    root = validate_repo_path(repo_path)
    files = source_files(root)
    keywords = [
        w.lower()
        for w in re.findall(r"[a-zA-Z0-9_]{3,}", prompt)
        if w.lower() not in {"add", "the", "for", "with", "into", "from", "that", "this", "and"}
    ]

    scored: list[tuple[int, str]] = []
    test_candidates: list[str] = []
    for f in files[:600]:
        rel = f.relative_to(root).as_posix()
        rel_lower = rel.lower()
        if "test" in rel_lower or "spec" in rel_lower:
            test_candidates.append(rel)
        score = sum(2 for kw in keywords if kw in rel_lower)
        if score == 0 and keywords:
            try:
                head = f.read_text(encoding="utf-8", errors="ignore")[:2000].lower()
                score = sum(1 for kw in keywords if kw in head)
            except OSError:
                score = 0
        if score > 0:
            scored.append((score, rel))

    scored.sort(key=lambda item: (-item[0], item[1]))
    affected = [
        {
            "path": rel,
            "relevance_score": score,
            "impact": "Direct candidate" if idx < 3 else "Secondary / context",
        }
        for idx, (score, rel) in enumerate(scored[:8])
    ]

    return {
        "prompt": prompt,
        "repo_path": str(root),
        "autonomy_mode": "APPROVAL_REQUIRED",
        "affected_files": affected,
        "related_tests": test_candidates[:6],
        "approaches": [
            {
                "name": "Approach A: Minimal Incremental Extension (Recommended)",
                "pros": (
                    "Preserves existing service boundaries, minimizes blast radius, "
                    "and keeps existing tests green."
                ),
                "cons": "May defer broader refactoring if underlying module coupling is high.",
            },
            {
                "name": "Approach B: Dedicated Service Extraction",
                "pros": "Isolates new capability behind a clean interface and dedicated tests.",
                "cons": "Touches more import edges and requires updating callers.",
            },
        ],
        "plan_steps": [
            (
                "Inspect primary candidate files ("
                f"{', '.join(a['path'] for a in affected[:3]) or 'repo root'}"
                ") and confirm interfaces."
            ),
            "Create an isolated Git worktree/branch before editing any source files.",
            "Implement the approved change with typed contracts and input validation.",
            "Run existing and new regression tests in the isolated workspace and review diffs.",
        ],
        "safety_note": "Read-only planning complete. No files or primary branches were modified.",
    }


def get_git_summary(repo_path: str, limit: int = 15) -> dict:
    """Return real Git branch, working-tree status, and recent commits."""
    root = validate_repo_path(repo_path)
    try:
        repo = Repo(str(root), search_parent_directories=True)
    except InvalidGitRepositoryError:
        return {
            "is_git_repo": False,
            "repo_path": str(root),
            "branch": None,
            "is_dirty": False,
            "commits": [],
        }

    branch_name = None
    try:
        branch_name = repo.active_branch.name
    except TypeError:
        branch_name = "HEAD (detached)"

    commits = []
    for commit in repo.iter_commits(max_count=max(1, min(limit, 50))):
        commits.append(
            {
                "sha": commit.hexsha[:8],
                "author": commit.author.name if commit.author else "unknown",
                "date": commit.committed_datetime.isoformat(),
                "message": commit.message.strip().splitlines()[0][:140],
                "files_changed": len(commit.stats.files),
            }
        )

    return {
        "is_git_repo": True,
        "repo_path": str(root),
        "branch": branch_name,
        "is_dirty": repo.is_dirty(untracked_files=True),
        "commits": commits,
    }
