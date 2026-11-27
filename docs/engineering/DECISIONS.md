# Decisions

## Reconstruct a bounded working core

The supplied folder lacked the original application source, so implementation proceeded from the product brief and existing documentation after the user explicitly authorized reconstruction. The scope was kept to a verifiable local-first core rather than claiming the full autonomous platform is complete.

## SQLite and a single backend

Use SQLite with a versioned SQL migration, FastAPI, and a Next.js frontend as the smallest useful persistent architecture. Neo4j, PostgreSQL, Redis, and vector search are deferred until concrete workload or deployment needs justify operating them.

## Treat repository content as untrusted

Uploaded code is indexed as data and never executed. ZIP extraction is bounded and rejects unsafe paths/symlinks. Source reads and model context redact common credential patterns; AI is optional and receives only retrieved excerpts.

## Keep analysis evidence-calibrated

Static import facts, inferred relationships, and model interpretations are distinguished. The graph only presents supported import links, and Feature Lab approval records a plan rather than authorizing nonexistent code execution.

## Preserve the main workspace during design selection

The user must select one of the `/design-lab` concepts before the main workspace is redesigned. The preview route remains visually separate and uses clearly labelled synthetic data; those samples must never be shown as production repository results.

## Use only verified release targets

The private GitHub repository `Pushpit1/codebase-cartographer` is the authorized remote, and existing history is preserved. The Vercel account contains unrelated `frontend` and `api-gateway` projects; do not modify or reuse them. The separate Cartographer project is deployed frontend-only at `https://codebase-cartographer-phi.vercel.app`; until a persistent backend is configured, its API remains unavailable and the deployment must not be described as a full-stack release.

## Keep production data and secrets server-side

The frontend proxy adds `API_TOKEN` on server requests. Production requires a token, persistent backend storage, an allowed local repository root only if local scanning is intentionally enabled, and a correctly restricted CORS origin.
