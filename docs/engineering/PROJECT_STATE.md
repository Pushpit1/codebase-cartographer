# Project State — Codebase Cartographer

**Last Updated:** 2026-11-28  
**Workspace:** `c:\Users\pushp\OneDrive\Documents\AZURE_AI_PROJECT_FINAL\codebase-cartographer-main`

---

## 1. Verified Architecture & Capabilities

- **Frontend (`frontend/`)**:
  - Next.js 16, React 19, TypeScript 5.8, ReactFlow 11, Dagre, Lucide icons, `react-resizable-panels`, `react-markdown`, Vitest + Testing Library.
  - **Concept A — Cartographer Command** applied across `/` (`CartographerApp.tsx`, `WorkspaceTopbar.tsx`, `GraphPanel.tsx`, `JobsDrawer.tsx`, `EngineeringPanels.tsx`, `app.css`).
  - **Concept B Architecture Scope**: Interactive cluster scope filtering + edge legend in `GraphPanel.tsx`.
  - **Concept C Jobs & Logs Drawer**: Collapsible monospace telemetry drawer (`JobsDrawer.tsx`) recording live scan, query, impact, inspect, and error events.
  - **Design Lab (`/design-lab`)**: Preserved with Concept A (Command), Concept B (Studio), and Concept C (Terminal) interactive prototypes using clearly labelled sample data.
- **Backend (`backend/`)**:
  - FastAPI, Python 3.12 (`uv`), Pydantic v2, Neo4j 5 driver, Tree-sitter, GitPython, `typesafe-sdk` (Jev), `google-genai` (Gemini), Ollama fallback.
  - Deterministic engineering services in `backend/app/services/engineering.py`:
    - `POST /api/security/scan` (redacted secret detection, command/SQL injection, unsafe deserialization, config checks)
    - `POST /api/debug/analyze` (Python/JS traceback parsing, repo frame mapping, root-cause hypotheses)
    - `POST /api/feature-lab/plan` (affected file discovery, approach comparison, `APPROVAL_REQUIRED` plan)
    - `POST /api/git/summary` (branch, dirty status, recent commits via GitPython)
    - `GET /api/capabilities` (active endpoints & provider status)

---

## 2. Verification Results

- **Backend Lint (`uv run ruff check .`)**: All checks passed.
- **Backend Tests (`uv run pytest`)**: `129 passed, 5 skipped` (`test_symlink_containment.py` skips on Windows without `WinError 1314` symlink privilege).
- **Frontend TypeScript (`npx tsc --noEmit`)**: 0 errors.
- **Frontend Tests (`npm test`)**: `27 test files, 49 passed`.
- **Frontend Production Build (`npm run build`)**: Compiled cleanly (`/` and `/design-lab`).

---

## 3. GitHub & Deployment State

- **GitHub**: No `.git` repository initialized locally and `gh` CLI is not installed. Remote push requires user Git initialization/credentials.
- **Vercel**: Linked to existing project `pushpits-projects-cb6e0128/codebase-cartographer` (`https://codebase-cartographer-phi.vercel.app`). Frontend-only deployment; FastAPI backend and Neo4j require separate persistent hosting (Docker / Cloud Run / VM).
