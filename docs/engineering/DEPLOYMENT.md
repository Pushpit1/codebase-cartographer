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

The Codebase Cartographer frontend is deployed to a separate Vercel project, rooted at the `frontend/` directory. Its production alias is [`https://codebase-cartographer-phi.vercel.app`](https://codebase-cartographer-phi.vercel.app). The project uses the Next.js preset and the deployment is ready. Existing `frontend` and `api-gateway` Vercel projects are unrelated and were not modified.

The deployment was uploaded from a clean local tree at commit `e425c55bf6f27d4e044f7767b057308fd7ec439e` after its GitHub CI passed. It is a CLI deployment, not connected to automatic GitHub deployments. No backend environment variables are configured. API requests require `API_BASE_URL` pointing to an independently hosted persistent backend and `API_TOKEN` configured as a server-only Vercel environment variable. In production, the frontend proxy rejects missing, malformed, localhost, and non-HTTPS API URLs with HTTP 503 rather than silently targeting localhost. The live `/` and `/design-lab` routes return 200; `/api/health` returns the explicit 503 backend-unavailable response. This frontend-only deployment is not a full-stack release.

The backend must use persistent storage and a host that can run FastAPI; Vercel is not the SQLite/worker host.

Serverless request size and duration limits may prevent large ZIP uploads or long-running scans through the frontend proxy. Use a persistent authenticated API or object-storage upload flow for production-scale ingestion.

There is no public backend or safe full-stack production configuration to verify. The private GitHub repository is `https://github.com/Pushpit1/codebase-cartographer`; current pushed commit `e425c55` passed CI (run `46036829612`).

## Health and verification

- Backend: `GET /api/health` (token-free, contains service status only).
- Frontend: `GET /`.
- Compose service health checks run these endpoints.
- Validate the Compose file with `docker compose config -q`, then build/start with `docker compose up --build`.

Never copy `.env` into images, publish database credentials, bind Neo4j/admin ports, or point a production frontend at localhost.
