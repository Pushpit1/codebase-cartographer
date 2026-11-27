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
| Compose configuration | Passed | `docker compose config -q` |
| Docker image build | Blocked | Docker CLI could not connect to `dockerDesktopLinuxEngine`; images and runtime were not verified. |
| Browser smoke | Passed | Workspace rendered; API health returned 200; a safe temporary repository scanned through the UI. Feature Lab displayed a statically linked test with depth/import-line evidence, and Security displayed an AST finding with source origin/path/line. |
| Architecture graph UI | Passed | Scanned the backend workspace; graph showed 13 files/12 imports, degree insights and one filename candidate. Zoom, node selection, and one-hop focus worked; no horizontal overflow at 879 CSS pixels. |
| Phone/tablet visual check | Not run | No narrow phone viewport was verified. |
| GitHub Actions | Not run | Workflow is committed to the source tree only; no remote CI result is available. |
| Production deployment smoke test | Not attempted | No verified target project/backend URL or production credentials. |

The backend tests cover scanner facts and impact, secret redaction, Python AST security patterns, ZIP validation, and an API scan/graph/source/impact flow. They do not prove the unimplemented features listed in `FEATURE_STATUS.md`.
