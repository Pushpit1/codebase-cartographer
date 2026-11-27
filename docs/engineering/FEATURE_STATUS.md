# Feature status

Status reflects implementation and verification, not the broader product vision.

| Area | Status | Verified scope / limitation |
|---|---|---|
| Local repository onboarding | Implemented | Folder paths are restricted to configured allowlisted roots. |
| ZIP onboarding | Implemented | Bounded extraction with path traversal and symlink rejection; never executes uploaded code. |
| Scan jobs and persistence | Implemented | FastAPI job states and SQLite persistence; no distributed queue or durable worker. |
| Language detection | Partial | Python AST and common JavaScript/TypeScript patterns; other extensions are not equivalently parsed. |
| Architecture graph | Partial | File/import graph from resolved static imports; no runtime calls or service/data-flow graph. |
| Source browser and search | Implemented | Indexed source, keyword/symbol results, bounded source display, and evidence-backed paths/lines. |
| Repository Q&A | Partial | Retrieval-grounded responses with optional Ollama interpretation; model availability is external and citations are constrained to retrieved evidence. |
| Change impact | Partial | Direct/transitive reverse-import impact, filename-based test matching, explicit limitations. |
| Feature Lab | Partial | Persists inspectable plans and approval records; no source edits, worktree, test run, diff, or PR. |
| Security analysis | Limited | Narrow static patterns for common secret assignments, SQL interpolation, unsafe HTML, and shell use; not a vulnerability scanner or audit. |
| Debugging | Partial | Maps Python traceback file references to indexed files; no runtime tracing or verified root-cause analysis. |
| Frontend workspace | Implemented | Responsive Next.js workspace for onboarding and current analysis workflows; no dedicated full set of product-vision pages. |
| API authentication | Limited | Optional shared API token, required in production; no user accounts, roles, tenancy, or per-repository authorization. |
| Git intelligence/providers | Not implemented | No GitHub/GitLab/Bitbucket ingestion, history analysis, PR analysis, or Git mutation. |
| Tests/performance intelligence | Not implemented | No coverage analysis, test execution, profiling, or benchmark measurements. |
| Autonomous engineering | Not implemented | No source execution, code editing, isolated workspace, automatic PR, or deployment. |
| Deployment | Not released | Compose configuration validates; Docker image build was blocked because Docker Engine was unavailable. No verified GitHub remote or Vercel project. |
