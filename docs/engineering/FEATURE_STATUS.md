# Product requirement audit

Status reflects code currently present and verified, not the original product vision.

| Requirement area | Status | Current evidence / gap |
|---|---|---|
| Local repository onboarding | **Implemented** | Folder paths are restricted to `ALLOWED_REPO_ROOTS`. |
| ZIP onboarding | **Implemented** | Bounded extraction, traversal/symlink rejection, cleanup, and upload flow; archives are never executed. |
| GitHub/GitLab/Bitbucket ingestion | **Missing** | No provider auth, repository picker, or remote archive ingestion. |
| Repository scanning and persistence | **Partial** | Bounded full scans persist in SQLite; no incremental scans, cache invalidation, durable worker queue, or cancellation. |
| Language/framework/dependency detection | **Partial** | Python AST and JS/TS regex extraction; other extensions are classified/indexed, not equivalently parsed. Dependency/framework detection covers a limited set of manifest formats. |
| Code navigation and Q&A | **Partial** | Keyword/symbol search and source path/line evidence work. Optional Ollama adds interpretation; no embeddings, hybrid retrieval, call-site/definition navigation, or saved investigations UI. |
| Architecture graph | **Partial** | File-level resolved imports with unique in/out degree, directory grouping, filename-based entry-point candidates, isolated-file counts, and strongly connected import cycles. UI supports filter, zoom, neighbor focus, selection, and source navigation. No package/service/API/database/data-flow modeling, runtime calls, architecture snapshots, or drift analysis. |
| Change-impact analysis | **Partial** | Direct/transitive reverse-import impact, tests linked by resolved static imports, and separately labelled filename-only test candidates. Dynamic imports and runtime effects are unknown. |
| Feature Lab planning | **Partial** | Persists evidence-backed plans and approval records; approval does not execute changes. |
| Feature Lab code changes | **Missing** | No isolated worktree/container, patch application, actual diff, test execution, rollback, or PR creation. |
| AI engineering agent | **Missing** | No tool-enabled agent or permission modes; Ollama is interpretation-only and repository text is treated as untrusted. |
| Debugging | **Partial** | Maps Python traceback file references to indexed files; no runtime trace, reproduction, confirmed root cause, or regression-test execution. |
| Security intelligence | **Partial** | Narrow source matches for common secret assignments, SQL interpolation, unsafe HTML, plus Python AST patterns for dynamic evaluation, pickle/YAML deserialization, and shell execution. Findings include source path/line and rule origin; human review is required. No comprehensive OWASP/Semgrep/dependency audit or authorization model. |
| Refactoring intelligence | **Missing** | No duplicate/dead-code, complexity, or approved refactoring workflow. |
| Testing intelligence | **Partial** | Test-file discovery/count, statically import-linked test evidence, and separately labelled filename-based candidates. No coverage, test execution, test generation, or flaky-test history. |
| Performance intelligence | **Missing** | No profiling, benchmark, bundle analysis, or evidence-backed performance findings. |
| Git/PR intelligence | **Missing** | No Git history, branch/PR analysis, release notes, or Git provider integration. |
| Database/API intelligence | **Missing** | No schema, ORM, migration, API endpoint, or frontend-to-backend route analysis. |
| Authentication/authorization | **Partial** | Optional shared API token, required in production. No user identity, roles, tenancy, per-repository ACLs, or cross-user isolation. |
| Rate limiting/abuse controls | **Missing** | No request rate limiting or distributed quotas; upload and scan size bounds are present. |
| PostgreSQL / production persistence | **Missing** | SQLite only; no PostgreSQL adapter, migration chain, backup/restore validation, or multi-instance coordination. |
| Premium engineering workspace | **Partial** | Responsive Next.js workspace covers overview, files, architecture, Feature Lab analysis, debugging lookup, and security findings. Other product-vision workspaces and configurable panels are absent. |
| Design direction preview | **Preview only** | `/design-lab` contains three interactive, clearly synthetic design concepts and does not change the main workspace. Selection is required before main UI redesign. |
| Production API proxy configuration | **Implemented** | Production requires a configured public HTTPS `API_BASE_URL`; missing, malformed, or local URLs fail closed with HTTP 503 rather than silently targeting localhost. A real backend still must be deployed and configured. |
| Metrics and execution state | **Partial** | Displayed scan/file/import/finding counts derive from scanner/API data. No autonomous execution timeline, test metrics, coverage, or performance metrics. |
| CI | **Implemented for pushed baseline** | GitHub Actions run [46034073441](https://github.com/Pushpit1/codebase-cartographer/actions/runs/46034073441) succeeded for commit `11910f5`; later local changes require their own push/CI run. |
| Docker deployment | **Blocked** | Compose configuration validates; image/runtime build could not be verified because the local Docker Engine was unavailable. |
| GitHub release | **Partial** | Existing history and design-preview/API-guard milestone are pushed to the private `Pushpit1/codebase-cartographer` repository at `e425c55`; CI run [46036829612](https://github.com/Pushpit1/codebase-cartographer/actions/runs/46036829612) passed. |
| Vercel/backend production release | **Partial (frontend only)** | `https://codebase-cartographer-phi.vercel.app` is ready. No backend URL/token or persistent database is configured; `/api/health` returns 503. Existing unrelated account projects were not changed. |

### Evidence-calibration rules

Static import edges and scanner matches are source-derived facts within parser limits. Directory grouping and naming-based entry points are heuristics. Ollama text is an inference constrained to retrieved evidence. Runtime behavior, dynamic loading, external callers, and unsupported language semantics remain unknown rather than verified absent.
