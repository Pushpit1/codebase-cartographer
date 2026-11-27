# Test matrix

Latest local verification for the reconstructed application:

| Test | Result | Notes |
|---|---|---|
| Backend format | Passed | `uv run --extra test --with ruff ruff format app tests` |
| Backend lint | Passed | `uv run --extra test --with ruff ruff check app tests` |
| Backend tests | Passed | `uv run --extra test pytest -q`: 18 passed, 1 skipped. Includes static cycle/entry-point metrics, graph API degree metadata, impact/Feature Lab API linked-test evidence, and Python AST security-pattern evidence. FastAPI/Starlette deprecation warnings remain. |
| Frontend lint | Passed | `npm run lint` |
| Frontend typecheck | Passed | `npm run typecheck` |
| Frontend production build | Passed | `npm run build` using Next.js 16.4.6 and Turbopack. |
| Design preview route | Passed | `/design-lab` rendered in development and production; all three concepts, navigation, graph selection/filter controls, and Feature Lab sample form were exercised. |
| Keyboard palette | Passed | Ctrl/Cmd+K opens outside editable fields; arrows/Enter navigate; Escape closes; shortcut does not open while typing in the Feature Lab textarea. |
| Narrow responsive view | Passed | At a 251 CSS-pixel viewport, the document had no horizontal overflow; concept descriptions wrap. Tablet layout was not separately verified. |
| Production API proxy guard | Passed | Built production app returned 503 for missing, localhost, and malformed `API_BASE_URL` values; `/design-lab` returned 200. No backend URL was supplied. |
| Compose configuration | Passed | `docker compose config -q` |
| Docker image build | Blocked | Docker CLI could not connect to `dockerDesktopLinuxEngine`; images and runtime were not verified. |
| Browser smoke | Passed | Workspace rendered; API health returned 200; a safe temporary repository scanned through the UI. Feature Lab displayed a statically linked test with depth/import-line evidence, and Security displayed an AST finding with source origin/path/line. |
| Architecture graph UI | Passed | Scanned the backend workspace; graph showed 13 files/12 imports, degree insights and one filename candidate. Zoom, node selection, and one-hop focus worked; no horizontal overflow at 879 CSS pixels. |
| GitHub Actions | Passed for pushed baseline | Run [46034073441](https://github.com/Pushpit1/codebase-cartographer/actions/runs/46034073441), commit `11910f5`. New local changes need a separate run after push. |
| Production deployment smoke test | Passed, frontend-only | New Cartographer Vercel deployment is ready; `/` and `/design-lab` return 200. `/api/health` returns the expected 503 because no persistent backend URL/token are configured. |

The backend tests cover scanner facts and impact, secret redaction, Python AST security patterns, ZIP validation, and an API scan/graph/source/impact flow. They do not prove the unimplemented features listed in `FEATURE_STATUS.md`.
