# Codebase Cartographer

**Understand any codebase. See how everything connects. Discover problems. Predict changes. Build features. Verify software.**

Codebase Cartographer is a Raycast-inspired AI software engineering workspace combining a Next.js 16 frontend, a FastAPI structural forensics backend, and a Neo4j 5 knowledge graph.

## Key Capabilities

- **Repository Intelligence**: AST (Python) and Tree-sitter (JS/TS) indexing, incremental scanning, load-bearing risk scoring, and Git churn mining.
- **Interactive Architecture Graph**: ReactFlow + Dagre dependency map with cluster scope filtering and impact tracing.
- **Feature Lab**: Repository-grounded change planning (`APPROVAL_REQUIRED`), affected file discovery, and approach trade-offs.
- **Security Intelligence**: Deterministic static scan for redacted secrets, command/SQL injection, unsafe deserialization, and insecure config.
- **Debugging Intelligence**: Python & JS/TS traceback parsing, in-repo frame mapping, and root-cause hypotheses.
- **Git Intelligence**: Active branch, working tree status, and commit history.
- **Command Palette (`⌘K` / `Ctrl+K`) & Jobs Drawer**: Keyboard-first navigation and live operation telemetry.
- **Design Lab (`/design-lab`)**: Compare Concept A (Command), Concept B (Studio), and Concept C (Terminal).

## Quick Start

```bash
# 1. Backend
cd backend
uv sync --all-groups
uv run uvicorn app.main:app --reload --port 8000

# 2. Frontend
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` (or `http://localhost:5173/design-lab` for the Design Lab).

## Verification

Run `./check.sh` or run per-package checks:
- Backend: `uv run ruff check .` and `uv run pytest`
- Frontend: `npx tsc --noEmit`, `npm test`, and `npm run build`
