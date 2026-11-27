# Architecture

## Implemented system

```text
Browser
  └─ Next.js workspace (frontend/)
       └─ same-origin /api proxy ── FastAPI (backend/)
                                    ├─ SQLite + SQL migration
                                    ├─ local-folder / ZIP ingestion
                                    ├─ bounded static scanner
                                    └─ optional Ollama interpretation
```

### Frontend

Next.js 16 and React 19 provide the engineering workspace. The catch-all route under `frontend/app/api/` proxies requests to the configured backend and attaches `API_TOKEN` server-side; the token is not sent as a browser-visible environment variable. In production, `API_BASE_URL` must be a valid public HTTPS URL; missing, malformed, or local URLs return HTTP 503 rather than using a localhost fallback. `/design-lab` is isolated from the production workspace and uses labelled synthetic data to preview three design directions pending user selection.

### Backend

`backend/app/main.py` exposes repository, scan-job, file, graph, search, query, impact, Feature Lab, security, debug, and investigation routes. `ingestion.py` validates and extracts bounded ZIP archives. `scanner.py` indexes text files, extracts Python AST facts and common JavaScript/TypeScript patterns, resolves supported imports, and calculates impact. Impact results identify test files connected through resolved imports and keep filename-only candidates separate. Security findings include bounded source patterns and Python AST matches for dynamic evaluation, unsafe deserialization, and shell execution; these are review signals, not vulnerability proofs. `database.py` applies the versioned SQL migration and persists repositories, scans, jobs, and investigations. Architecture responses derive unique inbound/outbound file degrees, parent-directory groups, filename-based entry-point candidates, isolated-file counts, and strongly connected import-cycle groups from the scanner's stored files and edges.

### Persistence and analysis

SQLite is the default store. It and uploaded repositories live below `CARTOGRAPHER_DATA_DIR` (the Compose volume is `/data`). The scanner does not execute repository code. Python has AST-based extraction; JavaScript/TypeScript support uses static patterns and is not a full parser. Other known extensions may be indexed as text without equivalent symbol analysis. Graph nodes/edges are derived from indexed files and resolved imports rather than a graph database. Directory names are grouping metadata, entry-point names are heuristics, and graph degree counts unique neighboring files; none establishes runtime behavior.

Ollama is optional. When configured, only retrieved, redacted source excerpts are sent; returned citations must match supplied paths and lines. Without a configured model, answers use retrieval evidence.

## Runtime and trust boundaries

- Local folder scans are limited to `ALLOWED_REPO_ROOTS`; development defaults to the project root and production has no default allowed roots.
- ZIP uploads are size-, file-count-, expansion-, per-file-, and compression-ratio-bounded; path traversal and symlinks are rejected.
- Indexed source reads resolve paths again and redact common secret formats before returning content.
- Production requires `API_TOKEN`. Keep the backend behind a trusted network/reverse proxy and configure CORS for the actual frontend origin.
- Compose mounts the selected local repository read-only and persists application data in a named volume.

## Not implemented

Neo4j, PostgreSQL, Redis, vector search, GitHub/GitLab/Bitbucket ingestion, Git history, multi-user authentication, runtime call graphs, architecture snapshots/drift, isolated code execution, autonomous changes, test execution, and pull-request creation are not part of the current application.
