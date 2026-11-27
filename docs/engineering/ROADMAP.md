# Roadmap

Status reflects verified implementation, not planned filenames.

## Working core

- Local allowlisted and ZIP repository onboarding.
- Bounded scans with progress and SQLite persistence.
- Python AST structure and common JavaScript/TypeScript import/symbol extraction.
- Static import graph, source browser, keyword/symbol retrieval, and path/line citations.
- Reverse-dependency impact analysis and persisted, approvable Feature Lab plans.
- Narrow static security patterns and Python traceback path mapping.
- Optional Ollama interpretation with source redaction and citation checks.
- Next.js workspace, responsive layouts, API proxy, Compose, and CI checks.

## Next engineering priorities

1. Add scanner fixtures for multiple package layouts, JS/TS resolution, and large/invalid archives; harden scan cancellation and stale-scan handling.
2. Add frontend component and browser-level journey tests, including phone/tablet widths and upload/error states.
3. Add source-to-test mapping and import-cycle analysis with evidence.
4. Add credentialed Git provider ingestion and commit-based history only after an authentication design exists.
5. Evaluate Postgres/Neo4j or a real graph backend when multi-user deployments or graph workloads justify them.
6. Design isolated, permission-aware code execution and Git worktrees before enabling Feature Lab implementation.
7. Deploy the backend to a persistent host and configure the intended Vercel project only when project linkage, API URL, storage, and production secrets are available.

## Explicitly not represented as done

GitLab/Bitbucket/GitHub ingestion, autonomous code changes, worktree execution, PR creation, full OWASP scanning, dependency vulnerability checks, test coverage analysis, performance benchmarks, architecture drift, multi-user authentication, and production deployment.
