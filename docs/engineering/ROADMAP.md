# Roadmap

Status reflects verified implementation, not planned filenames.

## Working core

- Local allowlisted and ZIP repository onboarding.
- Bounded scans with progress and SQLite persistence.
- Python AST structure and common JavaScript/TypeScript import/symbol extraction.
- Static import graph, source browser, keyword/symbol retrieval, and path/line citations.
- Reverse-dependency impact analysis and persisted, approvable Feature Lab plans.
- Import-linked test evidence, scanner-derived cycles/entry candidates, and bounded Python AST security patterns.
- Narrow static security patterns and Python traceback path mapping.
- Optional Ollama interpretation with source redaction and citation checks.
- Next.js workspace, responsive layouts, API proxy, Compose, and CI checks.
- Isolated `/design-lab` concept previews; the main workspace remains unchanged pending user selection.
- Frontend-only Vercel deployment; API functionality awaits persistent backend hosting.

## Next engineering priorities

1. Extend scanner fixtures across package layouts, JS/TS resolution, and large/invalid archives; harden scan cancellation and stale-scan handling.
2. Add repeatable frontend component/browser journey tests and verify tablet widths, upload failures, and backend-unavailable states.
3. Implement authentication, authorization, tenant isolation, and durable production persistence before hosted multi-user use.
4. Design isolated, permission-aware code execution and Git worktrees before enabling Feature Lab implementation.
5. Add credentialed Git-provider ingestion and commit-based history only after an authentication design exists.
6. The user must select a design concept before the main UI redesign proceeds.
7. Deploy a persistent backend first; a frontend-only Vercel deployment is not a full-stack release.

## Explicitly not represented as done

GitLab/Bitbucket/GitHub repository ingestion, autonomous code changes, worktree execution, PR creation, full OWASP scanning, dependency vulnerability checks, test coverage analysis, performance benchmarks, architecture drift, multi-user authentication, and a production deployment.
