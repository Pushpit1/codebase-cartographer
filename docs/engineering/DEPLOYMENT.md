# Deployment

## Local Compose deployment

Docker Compose runs the FastAPI backend and Next.js frontend together. SQLite and uploaded ZIP repositories persist in the `cartographer_data` volume. The backend mounts `REPOSITORY_ROOT` read-only as `/workspace`; ZIP uploads are extracted under `/data/repositories` and are never executed.

The default published ports bind to loopback (`127.0.0.1:8001` for the API, `127.0.0.1:5173` for the web app). Keep this default for local use. Before exposing the app through a trusted reverse proxy:

1. Set a high-entropy `API_TOKEN` for both Compose services.
2. Set `APP_ENV=production`; the backend refuses to start without an API token.
3. Configure `CORS_ORIGINS` to the actual frontend origin.
4. Persist `/data` and back it up.
5. Restrict network ingress to the proxy and configure TLS there.

The Next.js server-side `/api/*` proxy adds the API token without putting it in the browser bundle. Do not expose the backend outside a trusted network if the token is empty.

`docker compose config -q` has passed. Image building was attempted but is not yet verified: the local Docker CLI could not connect to the Docker Desktop Linux engine. Do not interpret the Compose configuration check as a successful container build or runtime test.

## Vercel

There is no Codebase Cartographer Vercel project or production backend URL in this workspace. The authenticated Vercel account contains unrelated projects, including `frontend` and `api-gateway`; do not link, reconfigure, or deploy this repository to them. The frontend production build passes locally and is compatible with a new Vercel project rooted at `frontend/`.

API requests require `API_BASE_URL` pointing to an independently hosted persistent backend and `API_TOKEN` configured as a server-only Vercel environment variable. In production, the frontend proxy rejects missing, malformed, localhost, and non-HTTPS API URLs with HTTP 503 rather than silently targeting localhost. This behavior was verified against a local production build. Until a persistent FastAPI backend and database are configured, a frontend-only deployment is not a full-stack release and the existing workspace API will be unavailable.

The backend must use persistent storage and a host that can run FastAPI; Vercel is not the SQLite/worker host.

Serverless request size and duration limits may prevent large ZIP uploads or long-running scans through the frontend proxy. Use a persistent authenticated API or object-storage upload flow for production-scale ingestion.

No preview or production deployment has been performed. There is no Cartographer project linkage, public backend, or safe full-stack production configuration to verify. The private GitHub repository is `https://github.com/Pushpit1/codebase-cartographer`; pushed `main` at `11910f5` passed CI (run `46034073441`). Current local changes remain unpushed.

## Health and verification

- Backend: `GET /api/health` (token-free, contains service status only).
- Frontend: `GET /`.
- Compose service health checks run these endpoints.
- Validate the Compose file with `docker compose config -q`, then build/start with `docker compose up --build`.

Never copy `.env` into images, publish database credentials, bind Neo4j/admin ports, or point a production frontend at localhost.
