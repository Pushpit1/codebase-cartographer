# Decisions

## Reconstruct a bounded working core

The supplied folder lacked the original application source, so implementation proceeded from the product brief and existing documentation after the user explicitly authorized reconstruction. The scope was kept to a verifiable local-first core rather than claiming the full autonomous platform is complete.

## SQLite and a single backend

Use SQLite with a versioned SQL migration, FastAPI, and a Next.js frontend as the smallest useful persistent architecture. Neo4j, PostgreSQL, Redis, and vector search are deferred until concrete workload or deployment needs justify operating them.

## Treat repository content as untrusted

Uploaded code is indexed as data and never executed. ZIP extraction is bounded and rejects unsafe paths/symlinks. Source reads and model context redact common credential patterns; AI is optional and receives only retrieved excerpts.

## Keep analysis evidence-calibrated

Static import facts, inferred relationships, and model interpretations are distinguished. The graph only presents supported import links, and Feature Lab approval records a plan rather than authorizing nonexistent code execution.

## Do not guess release targets

No verified user-owned Git remote or matching Vercel project was identified. Do not initialize a remote, push to a similarly named public repository, or deploy to an unrelated project. Release work requires the correct target and production backend configuration.

## Keep production data and secrets server-side

The frontend proxy adds `API_TOKEN` on server requests. Production requires a token, persistent backend storage, an allowed local repository root only if local scanning is intentionally enabled, and a correctly restricted CORS origin.
