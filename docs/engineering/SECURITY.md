# Security model and limitations

## Implemented controls

- Local folder scans are restricted to `ALLOWED_REPO_ROOTS`. Development defaults to the project root; production defaults to no local path roots.
- ZIP uploads are bounded by compressed size, file count, total expanded bytes, per-file size, and compression ratio.
- ZIP entry paths reject traversal, Windows-style backslashes/drive paths, and symlinks. Dependency, VCS, cache, and build folders are excluded.
- Repositories are scanned as text. No uploaded or indexed program is executed.
- Indexed file reads re-check resolved paths and reject symlinks/path escapes. Public repository API responses do not disclose the host root path.
- API access can require `API_TOKEN`; production refuses to start without it. The Next.js proxy keeps that token server-side.
- SQLite data and uploads persist outside the application source. Docker mounts the selected local repository read-only and runs containers without privilege escalation.
- Static findings and source previews redact common assignment-style secrets and AWS access-key patterns.
- Security checks include narrow secret, SQL interpolation, and unsafe HTML patterns, plus Python AST checks for `eval`/`exec`, pickle loading, unsafe YAML loading, `os.system`, and subprocess calls with `shell=True`. Findings include source location, rule ID, and origin; they are signals for human review, not confirmed vulnerabilities.
- Ollama is opt-in. Non-local Ollama hosts are refused unless `OLLAMA_ALLOW_REMOTE=true`; source text is redacted before generation. Model-provided citations must match retrieved source paths and lines.
- Model prompts treat repository text as untrusted data and have no tool-execution capability.

## Known gaps

- There is no user/tenant authentication, roles, per-repository authorization, rate limiting, or multi-user isolation. Keep this as a single-user local service or put it behind an authenticated reverse proxy.
- Secret redaction uses patterns and cannot detect every secret format. Treat indexed repositories and the SQLite volume as sensitive.
- Static checks are narrow pattern/AST matches, not a comprehensive vulnerability scanner or dependency audit. They can miss indirect or dynamically constructed calls and can flag code that is safe in its actual context.
- Reads of files may observe a repository changing during a scan; repeat scans to refresh the snapshot.
- SQLite is not a horizontally scaled or high-concurrency database. The job limit is process-local/database-coordinated but there is no distributed queue or worker isolation.
- Remote model use can transmit source to the configured endpoint and must be explicitly opted in. Verify the destination and its retention policy first.
- The application has no autonomous code execution, sandbox, Git integration, or production deployment automation.
