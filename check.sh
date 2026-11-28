#!/usr/bin/env bash
set -euo pipefail

PYTHON_BIN="${PYTHON_BIN:-python}"

echo "==> Backend: Ruff lint"
(cd backend && uv run ruff check .)

echo "==> Backend: Pytest"
(cd backend && uv run pytest)

echo "==> Frontend: TypeScript check"
(cd frontend && npx tsc --noEmit)

echo "==> Frontend: Vitest"
(cd frontend && npm test)

echo "==> Frontend: Production build"
(cd frontend && npm run build)
