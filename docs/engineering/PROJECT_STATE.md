# Project state

## Objective

Deliver Codebase Cartographer as a source-grounded, local-first repository-intelligence workspace. The current implementation is a functional core, not the full autonomous engineering platform described in the product brief.

## Current implementation

- `backend/` contains a FastAPI API, bounded local/ZIP ingestion, Python and JavaScript/TypeScript-oriented static scanning, SQLite persistence, source search, scanner-derived import graph insights (degrees, filename entry candidates, isolated files, cycles), import-evidence-backed test impact, limited security patterns, traceback lookup, and optional Ollama interpretation.
- `frontend/` contains a Next.js 16 / React 19 TypeScript workspace and same-origin API proxy.
- `/design-lab` is an isolated, preview-only route with three interactive visual concepts. Its repository, scan, and analysis content is synthetic and clearly labelled; the existing main workspace has not been redesigned.
- In production the API proxy requires a configured public HTTPS `API_BASE_URL` and returns HTTP 503 when it is absent or invalid instead of falling back to localhost.
- `docker-compose.yml` runs the backend and frontend with a persistent data volume and read-only repository mount.
- `.github/workflows/ci.yml` defines backend and frontend checks.
- `docs/engineering/` is the canonical engineering status and deployment documentation.

## Verified

- Backend: Ruff format/check clean; **18 tests passed, 1 skipped**. Includes AST-based Python security-pattern coverage and API-level import-evidence-backed test impact.
- Frontend: ESLint, TypeScript check, and Next.js production build passed. Browser verified architecture metrics, graph zoom/selection/focus, and no horizontal overflow at 879 CSS pixels. A safe temporary fixture confirmed Feature Lab shows linked-test depth/import-line evidence and Security shows AST finding origin/path/line; the source was not executed.
- Frontend design exploration: `/design-lab` rendered successfully in development and production. Browser interactions verified concept selection, navigation, graph views, Feature Lab's explicitly illustrative result, and command-palette keyboard navigation/open/close. At a 251 CSS-pixel viewport, the document had no horizontal overflow. Production `/api/health` returned the expected 503 without backend configuration.
- Docker Compose configuration parses successfully.
- Docker image build was attempted but could not connect to the Docker Desktop Linux engine; containers were not built or run.
- Frontend-only Vercel production deployment is ready at `https://codebase-cartographer-phi.vercel.app`; `/` and `/design-lab` return 200. No backend environment variables are configured, and `/api/health` intentionally returns 503.
- The `.env` file was not read or modified.

## Product boundaries

The application currently supports local allowlisted folders and bounded ZIP uploads. Static graph edges represent resolved imports, not runtime calls or service flows. Feature Lab stores and approves evidence-backed plans and displays statically linked tests separately from filename-only candidates; it does not modify code or run tests. Python security findings are bounded AST/pattern matches, not proof of exploitability. The design lab is not connected to a real scan. There is no Git provider integration, user/tenant authentication, isolated execution, full security scanner, or full-stack production deployment.

## Release status

The private GitHub repository is `https://github.com/Pushpit1/codebase-cartographer`, and local `main` preserves the existing history. Commit `e425c55bf6f27d4e044f7767b057308fd7ec439e` is pushed; GitHub Actions CI succeeded (run `46036829612`). A separate `codebase-cartographer` Vercel project is deployed to `https://codebase-cartographer-phi.vercel.app` from the `frontend/` directory. This is a frontend-only deployment: no backend environment variables or persistent API are configured, so `/api/health` returns 503. Existing unrelated Vercel projects were not changed.

## Next actions

1. The user must select a design concept before the main UI is redesigned; continue only independent work until then.
2. Deploy and configure a persistent backend/database before treating the Vercel frontend as a full-stack release.
3. Verify Compose builds and runtime health when Docker Engine is available.
4. Implement safe isolated Feature Lab changes only with a verified sandbox/runtime boundary; do not fall back to host execution.
5. Continue the incomplete areas listed in `FEATURE_STATUS.md`, prioritizing authentication/isolation and production persistence before a full public release.
