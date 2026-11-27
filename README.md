# Codebase Cartographer

Codebase Cartographer is a local-first repository intelligence workspace. It indexes source files, extracts Python and JavaScript/TypeScript symbols and imports, and presents source-grounded search, dependency maps, change-impact plans, and static security-pattern findings.

The repository is the source of truth: file relationships come from parsed imports; search results cite real paths and line numbers; model interpretation is optional and available only through an explicitly configured Ollama endpoint. Uploaded repositories are scanned as data and are never executed.

## Current capabilities

- Add an allowlisted local folder or upload a bounded ZIP archive.
- Track actual scan-job status and progress.
- Discover text source/configuration files with size, count, and directory exclusions.
- Parse Python AST imports/functions/classes; detect common JS/TS import and symbol patterns.
- Resolve internal import links and display a selectable file-dependency map.
- Browse indexed source, search paths/symbols/content, and inspect cited line matches.
- Run reverse-import impact analysis and save/approve an evidence-backed Feature Lab plan.
- Identify a small set of potential secret, SQL interpolation, unsafe HTML, and shell-execution patterns. Findings are redacted and require review.
- Map Python traceback file references to indexed source files.
- Persist repositories, scan results, jobs, and investigations in SQLite.
- Compare three isolated, synthetic design previews at `/design-lab`; the production workspace is not changed until a concept is selected.

## Architecture

- `frontend/`: Next.js 16 / React 19 TypeScript workspace and same-origin API proxy.
- `backend/`: FastAPI service, bounded ZIP ingestion, static scanner, and versioned SQLite schema.
- `data/`: SQLite database and extracted ZIP repositories at runtime; ignored by Git.
- `docs/engineering/`: state, architecture, status, test, decision, security, deployment, and roadmap records.

SQLite is the default persistence layer for a small, single-user deployment. Neo4j, PostgreSQL, vector search, Git-provider integrations, and autonomous code execution are not currently implemented. Do not treat them as available features.

## Run locally

Prerequisites: Python 3.12+, `uv`, Node.js 24+, and npm.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
Set-Location backend
uv sync --extra test
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

In another PowerShell terminal:

```powershell
Set-Location frontend
$env:API_BASE_URL = "http://127.0.0.1:8001"
npm ci
npm run dev
```

Open `http://localhost:5173`. In development, local path scanning is restricted to the project root unless `ALLOWED_REPO_ROOTS` is configured. Use a ZIP upload to analyze another repository without granting arbitrary filesystem access. Open `/design-lab` to compare preview-only interface concepts; all content there is synthetic.

## Docker Compose

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up --build
```

Open `http://localhost:5173`; the frontend proxies API requests to the backend. The backend persists SQLite data in a named volume and sees only the configured, read-only `REPOSITORY_ROOT` mount. Both services bind to loopback by default. Before exposing the app through a network or reverse proxy, set a strong `API_TOKEN`, `APP_ENV=production`, and the correct `CORS_ORIGINS`; production startup refuses to run without an API token.

## Configuration

See `.env.example`. The important settings are:

| Variable | Purpose |
|---|---|
| `APP_ENV` | `development` enables project-root local scanning; production requires `API_TOKEN`. |
| `CARTOGRAPHER_DATA_DIR` | Persistent database and upload location. |
| `ALLOWED_REPO_ROOTS` | OS-path-separated allowlist for local folder scans. |
| `API_TOKEN` | Optional shared API secret; proxied server-side by Next.js. |
| `API_BASE_URL` | Backend origin used by the Next.js proxy; required in production and must be public HTTPS. Without a valid production URL, API requests return 503 rather than falling back to localhost. |
| `CORS_ORIGINS` | Allowed browser origins for direct API access. |
| `MAX_UPLOAD_BYTES` | ZIP upload cap (default 50 MiB). |
| `SCAN_MAX_FILES` | Maximum indexed text files per scan (default 10,000). |
| `SCAN_MAX_FILE_BYTES` | Maximum size of one indexed file (default 2 MiB). |
| `SCAN_MAX_TOTAL_BYTES` | Maximum total indexed file bytes (default 500 MiB). |
| `MAX_CONCURRENT_SCAN_JOBS` | Maximum simultaneously running scans. |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Optional Ollama model for repository-grounded interpretation. Model citations are checked against retrieved source lines. |
| `OLLAMA_ALLOW_REMOTE` | Must be explicitly set to `true` before source is sent to a non-local Ollama host. |

Never commit `.env`. ZIP extraction rejects traversal, symbolic links, excessive expansion, oversized archives, and dependency/build directories.

## API

All endpoints are under `/api`:

- `GET /health`
- `GET /repositories`
- `POST /repositories/local`
- `POST /repositories/upload`
- `POST /repositories/{id}/scan`
- `GET /jobs/{id}`
- `GET /repositories/{id}/files`
- `GET /repositories/{id}/file?path=...`
- `GET /repositories/{id}/graph`
- `GET /repositories/{id}/search?q=...`
- `POST /repositories/{id}/query`
- `POST /repositories/{id}/impact`
- `POST /repositories/{id}/feature-lab`
- `GET /repositories/{id}/security`
- `GET /repositories/{id}/debug?q=...`
- `GET /investigations/{id}` and `POST /investigations/{id}/approve`

API documentation is available at `/docs` on the FastAPI service. Repository root paths are not returned by public API responses.

## Verification

```powershell
Set-Location backend
uv run --extra test pytest -q
uv run --extra test ruff check app tests

Set-Location ..\frontend
npm run lint
npm run typecheck
npm run build
```

The test matrix and deployment limitations are maintained in [`docs/engineering/`](docs/engineering/PROJECT_STATE.md).

## Known limitations

- Static structure is strongest for Python and JS/TS. Other recognized extensions are indexed as files but do not receive language-specific AST analysis.
- The architecture map shows resolved imports, not runtime calls, data flows, or service communication.
- Static security patterns are deliberately narrow and are not a vulnerability scanner or security audit.
- Feature Lab creates and approves an analysis plan; it does not edit source, create an isolated worktree, execute tests, or open a pull request.
- Ollama is optional. Without a configured and reachable model, Q&A is retrieval-only.
- There is no user/tenant authentication, Git-provider ingestion, persistent production backend, Redis job queue, or automatic code execution.
- The `/design-lab` page is a design preview, not a scan or analysis workflow. The frontend is deployed at [codebase-cartographer-phi.vercel.app](https://codebase-cartographer-phi.vercel.app); its backend is not configured, so `/api/*` requests return HTTP 503. Existing unrelated Vercel projects were not changed.
- ZIP uploads through a serverless Next.js/Vercel proxy are subject to platform request-size and execution limits; use a direct, authenticated upload-capable backend for larger archives.
