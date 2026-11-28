# Project State — Codebase Cartographer

**Last Updated:** 2026-11-28 (Phase 0 Audit)  
**Repository:** `https://github.com/Pushpit1/codebase-cartographer.git` (`main` @ `6d3e02a`)  
**Vercel Production:** `https://codebase-cartographer-phi.vercel.app` (Frontend-only)

---

## 1. Discovered Stack & Baseline Verification

- **Frontend (`frontend/`)**: Next.js 16.4.6 (Turbopack), React 19, TypeScript 5.8, ReactFlow 11, Dagre, Lucide icons, `react-resizable-panels`, `react-markdown`, Vitest + Testing Library.
  - `npx tsc --noEmit`: 0 errors
  - `npm test`: 28 files, 50 passed
  - `npm run build`: 4 routes (`/`, `/_not-found`, `/design-lab`, `/workbench`)
- **Backend (`backend/`)**: FastAPI, Python 3.12 (`uv`), Pydantic v2, Neo4j 5 driver, Tree-sitter + `tree-sitter-language-pack`, GitPython, `google-genai`, Ollama fallback, `typesafe-sdk` (Jev).
  - `uv run ruff check .`: All checks passed
  - `uv run pytest`: 129 passed, 5 skipped (`test_symlink_containment.py` on Windows)
- **Persistence**: Neo4j 5 graph store (`neo4j_store.py`). No relational/SQLite persistence, migrations, or multi-tenant workspace isolation yet.

---

## 2. Phase 0 Feature Status Matrix

| Capability | Status | File Paths | Gap / Notes |
|---|---|---|---|
| Public Frontpage (`/`) | Partial | `frontend/src/components/NeuroformLanding.tsx`, `neuroform.css` | Needs geodesic astrolabe centerpiece, 001/002/003 Bayer switcher, `YOUR CODEBASE / FULLY UNDERSTOOD ● SYSTEM`, 6 editorial sections |
| Spatial Workbench (`/workbench`) | Partial | `frontend/src/app/CartographerApp.tsx`, `GraphPanel.tsx`, `app.css` | Needs `#09090B` dot-grid spatial canvas, `SPLIT-IDE` toggle, minimap, ZIP/Git upload modal, code viewer/editor |
| Auth & Tenant Isolation | Missing | `backend/app/api/routes.py` | Only single `API_TOKEN`; no user/workspace/project tenant isolation |
| Relational DB & Jobs Queue | Missing | — | No SQLite/Postgres persistence for Users, Workspaces, Projects, Jobs, Memories, AuditEvents |
| Universal Ingestion (ZIP/Git/Docs) | Missing | `backend/app/indexing/scanner.py` | Local path scan only; no ZIP upload (with ZIP-slip guard), Git URL clone, or PDF/OpenAPI/SQL ingestion |
| AST Intelligence & Call Graph | Fully Implemented | `backend/app/indexing/python_parser.py`, `js_parser.py`, `scanner.py` | Tree-sitter & AST extraction verified; needs cycle detection & execution-flow overlays |
| Hybrid Retrieval & Context Bounds | Partial | `backend/app/services/analysis.py` | Has Neo4j search + embedding similarity; needs prompt-injection delimiters & secret filtering |
| 3-Mode AI Tutor | Missing | `backend/app/services/analysis.py` | No Beginner/Intermediate/Advanced modes, quizzes, or ProjectMemories |
| Debugging & Traceback Mapper | Fully Implemented | `backend/app/services/engineering.py`, `EngineeringPanels.tsx` | Deterministic traceback parser & repo frame mapping |
| Sandboxed Test Runner | Missing | — | No `/api/tests/run` endpoint or sandboxed test runner |
| SAST & Secret Scan | Fully Implemented | `backend/app/services/engineering.py` | Deterministic secret/injection scan with redaction |
| Feature Lab (Worktree & Diff) | Partial | `backend/app/services/engineering.py` | Planning (`APPROVAL_REQUIRED`) works; no isolated Git worktree execution, real diff, or rollback |
| Git & Document Intelligence | Partial | `backend/app/services/engineering.py` | Git summary works; no document library or version diffing |
| Design Lab (`/design-lab`) | Fully Implemented | `frontend/src/components/design-lab/DesignLabShell.tsx` | 30 presets + 12 3D engines preserved |

---

## 3. Critical Findings & Blockers

1. **No Relational Persistence or Durable Jobs:** Neo4j only; no workspace/project/job/memory/audit tables.
2. **No ZIP / Git URL / Document Ingestion:** Users cannot upload a `.zip` or paste a GitHub URL from the web UI.
3. **No Sandbox Test Runner or Git Worktree Execution:** Feature Lab plans changes but cannot execute patches in an isolated Git worktree with diff + rollback.
4. **No Production Backend Host:** Vercel hosts frontend only (`API_BASE_URL` defaults to `localhost:8000`).
