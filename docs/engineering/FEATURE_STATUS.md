# Feature Implementation Matrix

| Capability | Status | Backend Endpoint / Service | Frontend UI | Verification |
|---|---|---|---|---|
| Local Repository Scan & AST/Tree-sitter Indexing | VERIFIED | `POST /api/scan` (`scanner.py`) | `EmptyWorkspace`, `RepositoryExplorer` | `test_scanner.py`, `test_routes.py` |
| Interactive Dependency Graph & Cluster Scope | VERIFIED | `GET /api/graph` (`neo4j_store.py`) | `GraphPanel.tsx` | `GraphPanel.test.tsx` |
| File & Symbol Search + Command Palette (`⌘K`) | VERIFIED | `GET /api/search` | `CommandPalette.tsx` | `CommandPalette.test.tsx` |
| Change Impact Analysis | VERIFIED | `POST /api/impact` (`analysis.py`) | `Inspector.tsx`, `GraphPanel.tsx` | `test_analysis.py` |
| Evidence-Backed Repository Q&A | VERIFIED | `POST /api/query` (`analysis.py`, `llm.py`) | `AskPanel.tsx` | `AskPanel.test.tsx` |
| Feature Lab Change Planner (`APPROVAL_REQUIRED`) | VERIFIED | `POST /api/feature-lab/plan` (`engineering.py`) | `EngineeringPanels.tsx` | `test_engineering.py`, `EngineeringPanels.test.tsx` |
| Static Security & Redacted Secret Scan | VERIFIED | `POST /api/security/scan` (`engineering.py`) | `EngineeringPanels.tsx` | `test_engineering.py`, `EngineeringPanels.test.tsx` |
| Debugging Traceback & Frame Mapper | VERIFIED | `POST /api/debug/analyze` (`engineering.py`) | `EngineeringPanels.tsx` | `test_engineering.py` |
| Git Branch & Commit Intelligence | VERIFIED | `POST /api/git/summary` (`engineering.py`) | `EngineeringPanels.tsx` | `test_engineering.py` |
| Jobs & Logs Telemetry Drawer | VERIFIED | Client/API event stream | `JobsDrawer.tsx` | `JobsDrawer.test.tsx` |
| Design Lab (`/design-lab` 3 concepts) | VERIFIED | Static sample data | `DesignLabShell.tsx` | `DesignLabShell.test.tsx` |
| ZIP Ingestion, Multi-user Auth, Postgres/Alembic | NOT STARTED | — | — | Requires persistent DB/hosting decision |
| Isolated Git Worktree Execution & Test Runner | NOT STARTED | — | — | Planned next milestone |
