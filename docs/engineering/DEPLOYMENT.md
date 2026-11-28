# Deployment Guide — Codebase Cartographer

## Frontend (Vercel)

- **Project**: `pushpits-projects-cb6e0128/codebase-cartographer`
- **Production URL**: `https://codebase-cartographer-phi.vercel.app`
- **Root Directory**: `frontend/`
- **Environment Variables**:
  - `API_BASE_URL` (server-side rewrite target for `/api/:path*` in `next.config.ts`)
  - `NEXT_PUBLIC_API_BASE` (optional client-side API base URL; must point to HTTPS backend in production, never `localhost`)
  - `NEXT_PUBLIC_API_TOKEN` (optional, if `API_TOKEN` is enabled on the FastAPI backend)

> **Important**: Vercel hosts only the Next.js frontend. It does **not** host the FastAPI backend or Neo4j graph database.

---

## Full-Stack Local / Self-Hosted (Docker Compose)

1. Copy `.env.example` to `.env` and set `NEO4J_PASSWORD`.
2. Run:
   ```bash
   docker compose up --build
   ```
3. Services bind to `127.0.0.1` by default (`HOST_BIND=127.0.0.1`):
   - Frontend: `http://127.0.0.1:5173`
   - Backend API: `http://127.0.0.1:8000/api/health`
   - Neo4j Browser: `http://127.0.0.1:7474`

---

## Backend Production Requirements

To enable live repository scanning, graph queries, Feature Lab, Security, and Debugging on the hosted Vercel frontend:
1. Deploy `backend/` (via `backend/Dockerfile`) to a persistent container host (Cloud Run, Fly.io, Railway, or VM).
2. Provision Neo4j 5 (AuraDB or self-hosted).
3. Configure `CORS_ORIGINS=https://codebase-cartographer-phi.vercel.app`, `NEO4J_URI`, `NEO4J_PASSWORD`, and `API_TOKEN`.
4. Set `API_BASE_URL` / `NEXT_PUBLIC_API_BASE` in Vercel to your deployed backend URL.
