"use client";

import React, { useState } from "react";
import { BookOpen, Bug, CheckCircle2, FlaskConical, GitCommit, Play, RotateCcw, ShieldAlert, TestTube2 } from "lucide-react";
import {
  analyzeTraceback,
  askTutor,
  DebugAnalyzeResult,
  decideFeaturePlan,
  executeFeatureWorktree,
  FeatureLabPlanResult,
  FeatureWorktreeResult,
  getGitSummary,
  GitSummaryResult,
  planFeatureLab,
  runSandboxTests,
  runSecurityScan,
  SecurityScanResult,
  TestRunResult,
  TutorMode,
  TutorResponse,
} from "../lib/api";

export type WorkspaceMode =
  | "architecture"
  | "ai-tutor"
  | "feature-lab"
  | "testing"
  | "security"
  | "debugging"
  | "git";

type Props = {
  mode: Exclude<WorkspaceMode, "architecture">;
  activeRepoPath: string;
  onSelectFile: (path: string, source: "graph" | "tree" | "search" | "risk" | "ai" | "inspector") => void;
  onLog: (kind: "scan" | "query" | "impact" | "inspect" | "error" | "info", message: string, detail?: string) => void;
};

export function EngineeringPanels({ mode, activeRepoPath, onSelectFile, onLog }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Feature Lab
  const [featurePrompt, setFeaturePrompt] = useState("");
  const [featurePlan, setFeaturePlan] = useState<FeatureLabPlanResult | null>(null);
  const [worktreeResult, setWorktreeResult] = useState<FeatureWorktreeResult | null>(null);

  // AI Tutor
  const [tutorMode, setTutorMode] = useState<TutorMode>("beginner");
  const [tutorQuestion, setTutorQuestion] = useState("");
  const [tutorResult, setTutorResult] = useState<TutorResponse | null>(null);

  // Sandboxed Tests
  const [testTarget, setTestTarget] = useState("");
  const [testResult, setTestResult] = useState<TestRunResult | null>(null);

  // Security
  const [securityResult, setSecurityResult] = useState<SecurityScanResult | null>(null);

  // Debugging
  const [traceback, setTraceback] = useState("");
  const [debugResult, setDebugResult] = useState<DebugAnalyzeResult | null>(null);

  // Git
  const [gitResult, setGitResult] = useState<GitSummaryResult | null>(null);

  async function handleFeaturePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!featurePrompt.trim() || !activeRepoPath) return;
    setLoading(true);
    setError(null);
    onLog("info", "POST /api/feature-lab/plan", featurePrompt.trim());
    try {
      const res = await planFeatureLab(featurePrompt.trim(), activeRepoPath);
      setFeaturePlan(res);
      onLog("info", "Feature Lab plan ready", `${res.affected_files.length} candidate files`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Feature Lab planning failed";
      setError(msg);
      onLog("error", "Feature Lab planning failed", msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleSecurityScan() {
    if (!activeRepoPath) return;
    setLoading(true);
    setError(null);
    onLog("scan", "POST /api/security/scan", activeRepoPath);
    try {
      const res = await runSecurityScan(activeRepoPath);
      setSecurityResult(res);
      onLog("scan", "Security scan complete", `${res.total_findings} findings`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Security scan failed";
      setError(msg);
      onLog("error", "Security scan failed", msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleDebugAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!traceback.trim()) return;
    setLoading(true);
    setError(null);
    onLog("info", "POST /api/debug/analyze", `${traceback.trim().split("\n").length} lines`);
    try {
      const res = await analyzeTraceback(traceback.trim(), activeRepoPath || undefined);
      setDebugResult(res);
      onLog("info", "Traceback analyzed", `${res.frame_count} frames`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Traceback analysis failed";
      setError(msg);
      onLog("error", "Traceback analysis failed", msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleGitSummary() {
    if (!activeRepoPath) return;
    setLoading(true);
    setError(null);
    onLog("info", "POST /api/git/summary", activeRepoPath);
    try {
      const res = await getGitSummary(activeRepoPath);
      setGitResult(res);
      onLog("info", "Git history loaded", `${res.commits.length} commits`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Git summary failed";
      setError(msg);
      onLog("error", "Git summary failed", msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleFeatureWorktree() {
    if (!featurePrompt.trim() || !activeRepoPath) return;
    setLoading(true);
    setError(null);
    onLog("info", "POST /api/feature-lab/execute", featurePrompt.trim());
    try {
      const res = await executeFeatureWorktree(featurePrompt.trim(), activeRepoPath);
      setWorktreeResult(res);
      setFeaturePlan(res.plan);
      onLog("info", "Isolated worktree ready", res.branch_name || res.plan_id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Worktree execution failed";
      setError(msg);
      onLog("error", "Worktree execution failed", msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleFeatureDecision(action: "approve" | "rollback") {
    if (!worktreeResult) return;
    setLoading(true);
    try {
      const res = await decideFeaturePlan(worktreeResult.plan_id, action, activeRepoPath);
      setWorktreeResult({ ...worktreeResult, status: res.status });
      onLog("info", `Feature plan ${res.status}`, worktreeResult.plan_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleTutorAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!tutorQuestion.trim()) return;
    setLoading(true);
    setError(null);
    onLog("query", `POST /api/tutor/ask (${tutorMode})`, tutorQuestion.trim());
    try {
      const res = await askTutor(tutorQuestion.trim(), tutorMode, activeRepoPath);
      setTutorResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Tutor query failed";
      setError(msg);
      onLog("error", "Tutor query failed", msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleRunTests(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRepoPath) return;
    setLoading(true);
    setError(null);
    onLog("info", "POST /api/tests/run", testTarget.trim() || activeRepoPath);
    try {
      const res = await runSandboxTests(activeRepoPath, testTarget.trim() || undefined);
      setTestResult(res);
      onLog("info", `Tests finished (${res.runner})`, `${res.passed} passed, ${res.failed} failed`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Test execution failed";
      setError(msg);
      onLog("error", "Test execution failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="eng-panel-container">
      {error && <div className="eng-error-banner">{error}</div>}

      {mode === "ai-tutor" && (
        <div className="eng-panel-card">
          <div className="eng-panel-header">
            <div className="eng-panel-title">
              <BookOpen size={16} />
              <span>AI Engineering Tutor</span>
            </div>
            <span className="eng-badge">{tutorMode.toUpperCase()} MODE</span>
          </div>
          <div className="tutor-mode-pills" role="tablist" aria-label="Tutor depth">
            {(["beginner", "intermediate", "advanced"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={`tutor-mode-pill ${tutorMode === m ? "active" : ""}`}
                onClick={() => setTutorMode(m)}
              >
                {m}
              </button>
            ))}
          </div>
          <form onSubmit={handleTutorAsk} className="eng-form">
            <input
              type="text"
              className="eng-input"
              value={tutorQuestion}
              onChange={(e) => setTutorQuestion(e.target.value)}
              placeholder="Ask how any flow works (e.g. What happens when a user scans a repo?)..."
              disabled={loading}
            />
            <button type="submit" className="eng-btn-primary" disabled={loading || !tutorQuestion.trim()}>
              <Play size={13} />
              <span>{loading ? "Explaining..." : "Ask Tutor"}</span>
            </button>
          </form>
          {tutorResult && (
            <div className="eng-results">
              <div className="eng-card-subtle" style={{ whiteSpace: "pre-wrap" }}>{tutorResult.answer}</div>
              {tutorResult.walkthrough_steps.length > 0 && (
                <>
                  <div className="eng-subhead">Execution Walkthrough</div>
                  <ol className="eng-ol">
                    {tutorResult.walkthrough_steps.map((s) => <li key={s}>{s}</li>)}
                  </ol>
                </>
              )}
              {tutorResult.citations.length > 0 && (
                <>
                  <div className="eng-subhead">Source Citations</div>
                  <div className="eng-list">
                    {tutorResult.citations.map((c) => (
                      <button
                        key={`${c.file}:${c.line_start}`}
                        type="button"
                        className="eng-list-item"
                        onClick={() => onSelectFile(c.file, "ai")}
                      >
                        <span className="eng-mono">{c.file}:{c.line_start}-{c.line_end}</span>
                        <span className="eng-muted">{c.language}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {mode === "testing" && (
        <div className="eng-panel-card">
          <div className="eng-panel-header">
            <div className="eng-panel-title">
              <TestTube2 size={16} />
              <span>Sandboxed Test Runner</span>
            </div>
            <span className="eng-badge">45s TIMEOUT CAP</span>
          </div>
          <form onSubmit={handleRunTests} className="eng-form">
            <input
              type="text"
              className="eng-input"
              value={testTarget}
              onChange={(e) => setTestTarget(e.target.value)}
              placeholder="Optional target path (e.g. tests/test_routes.py)..."
              disabled={loading}
            />
            <button type="submit" className="eng-btn-primary" disabled={loading}>
              <Play size={13} />
              <span>{loading ? "Running..." : "Run Tests"}</span>
            </button>
          </form>
          {testResult && (
            <div className="eng-results">
              <div className="eng-subhead">
                Runner: {testResult.runner} · Exit {testResult.exit_code} · {testResult.passed} passed / {testResult.failed} failed ({testResult.duration_ms}ms)
              </div>
              <pre className="diff-viewer-box">{testResult.output_excerpt}</pre>
            </div>
          )}
        </div>
      )}

      {mode === "feature-lab" && (
        <div className="eng-panel-card">
          <div className="eng-panel-header">
            <div className="eng-panel-title">
              <FlaskConical size={16} />
              <span>Feature Lab — Change Planner</span>
            </div>
            <span className="eng-badge">APPROVAL_REQUIRED</span>
          </div>

          <form onSubmit={handleFeaturePlan} className="eng-form">
            <input
              type="text"
              className="eng-input"
              value={featurePrompt}
              onChange={(e) => setFeaturePrompt(e.target.value)}
              placeholder="Describe a feature or refactor (e.g. Add rate limiting to /api/scan)..."
              disabled={loading}
            />
            <button type="submit" className="eng-btn-primary" disabled={loading || !featurePrompt.trim()}>
              <Play size={13} />
              <span>{loading ? "Planning..." : "Generate Plan"}</span>
            </button>
            <button
              type="button"
              className="eng-btn-primary"
              style={{ background: "#ff2a3c", borderColor: "#ff2a3c" }}
              onClick={handleFeatureWorktree}
              disabled={loading || !featurePrompt.trim()}
            >
              <FlaskConical size={13} />
              <span>Execute in Worktree</span>
            </button>
          </form>

          {worktreeResult && (
            <div className="eng-results" style={{ marginBottom: 14 }}>
              <div className="eng-subhead">
                Worktree Branch: {worktreeResult.branch_name || "sandbox"} · Status: {worktreeResult.status}
              </div>
              <pre className="diff-viewer-box">{worktreeResult.diff}</pre>
              {worktreeResult.status === "AWAITING_APPROVAL" && (
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button type="button" className="eng-btn-primary" onClick={() => handleFeatureDecision("approve")}>
                    <CheckCircle2 size={13} />
                    <span>Approve Patch</span>
                  </button>
                  <button type="button" className="eng-btn-primary" onClick={() => handleFeatureDecision("rollback")}>
                    <RotateCcw size={13} />
                    <span>Rollback Worktree</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {featurePlan ? (
            <div className="eng-results">
              <div className="eng-subhead">Affected Candidate Files ({featurePlan.affected_files.length})</div>
              <div className="eng-list">
                {featurePlan.affected_files.map((f) => (
                  <button
                    key={f.path}
                    type="button"
                    className="eng-list-item"
                    onClick={() => onSelectFile(f.path, "inspector")}
                  >
                    <span className="eng-mono">{f.path}</span>
                    <span className="eng-muted">{f.impact}</span>
                  </button>
                ))}
                {featurePlan.affected_files.length === 0 && (
                  <div className="eng-muted">No direct filename/content keyword matches found.</div>
                )}
              </div>

              <div className="eng-subhead">Implementation Approaches</div>
              <div className="eng-list">
                {featurePlan.approaches.map((a) => (
                  <div key={a.name} className="eng-card-subtle">
                    <strong>{a.name}</strong>
                    <div className="eng-muted">+ {a.pros}</div>
                    <div className="eng-muted">- {a.cons}</div>
                  </div>
                ))}
              </div>

              <div className="eng-subhead">Execution Plan</div>
              <ol className="eng-ol">
                {featurePlan.plan_steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <div className="eng-muted">{featurePlan.safety_note}</div>
            </div>
          ) : (
            <div className="eng-empty">
              Enter a change request above to identify affected files, compare approaches, and build an approval-gated plan.
            </div>
          )}
        </div>
      )}

      {mode === "security" && (
        <div className="eng-panel-card">
          <div className="eng-panel-header">
            <div className="eng-panel-title">
              <ShieldAlert size={16} />
              <span>Security Intelligence — Static Scan</span>
            </div>
            <button type="button" className="eng-btn-primary" onClick={handleSecurityScan} disabled={loading}>
              <Play size={13} />
              <span>{loading ? "Scanning..." : "Run Security Scan"}</span>
            </button>
          </div>

          {securityResult ? (
            <div className="eng-results">
              <div className="eng-metrics-strip">
                <span>Scanned: {securityResult.scanned_files} files</span>
                <span>HIGH: {securityResult.counts.HIGH}</span>
                <span>MEDIUM: {securityResult.counts.MEDIUM}</span>
                <span>LOW: {securityResult.counts.LOW}</span>
              </div>
              <div className="eng-list">
                {securityResult.findings.map((f) => (
                  <div key={f.id} className="eng-card-subtle">
                    <div className="eng-finding-top">
                      <strong>[{f.severity}] {f.title}</strong>
                      <span className="eng-badge">{f.confidence}</span>
                    </div>
                    <button
                      type="button"
                      className="eng-link-mono"
                      onClick={() => onSelectFile(f.file, "inspector")}
                    >
                      {f.file}:{f.line} ({f.category})
                    </button>
                    <div className="eng-mono-muted">{f.evidence}</div>
                    <div className="eng-muted">Remediation: {f.remediation}</div>
                  </div>
                ))}
                {securityResult.findings.length === 0 && (
                  <div className="eng-muted">No static findings detected across {securityResult.scanned_files} files.</div>
                )}
              </div>
              <div className="eng-muted">{securityResult.coverage_note}</div>
            </div>
          ) : (
            <div className="eng-empty">
              Run a deterministic static scan for redacted secrets, command/SQL injection risks, and unsafe configuration.
            </div>
          )}
        </div>
      )}

      {mode === "debugging" && (
        <div className="eng-panel-card">
          <div className="eng-panel-header">
            <div className="eng-panel-title">
              <Bug size={16} />
              <span>Debugging Intelligence — Traceback Analyzer</span>
            </div>
          </div>

          <form onSubmit={handleDebugAnalyze} className="eng-form-col">
            <textarea
              className="eng-textarea"
              rows={5}
              value={traceback}
              onChange={(e) => setTraceback(e.target.value)}
              placeholder="Paste a Python or JavaScript/TypeScript stack trace or error log..."
              disabled={loading}
            />
            <button type="submit" className="eng-btn-primary" disabled={loading || !traceback.trim()}>
              <Play size={13} />
              <span>{loading ? "Analyzing..." : "Analyze Traceback"}</span>
            </button>
          </form>

          {debugResult && (
            <div className="eng-results">
              <div className="eng-card-subtle">
                <strong>Error:</strong> <span className="eng-mono">{debugResult.error_summary}</span>
              </div>
              <div className="eng-subhead">Root-Cause Hypotheses</div>
              <ul className="eng-ol">
                {debugResult.hypotheses.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              {debugResult.frames.length > 0 && (
                <>
                  <div className="eng-subhead">Mapped Stack Frames ({debugResult.frame_count})</div>
                  <div className="eng-list">
                    {debugResult.frames.map((fr, i) => (
                      <div key={i} className="eng-card-subtle">
                        <div className="eng-mono">
                          {fr.repo_file || fr.raw_file}:{fr.line} in {fr.function}
                        </div>
                        {fr.snippet && <pre className="eng-pre">{fr.snippet}</pre>}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {mode === "git" && (
        <div className="eng-panel-card">
          <div className="eng-panel-header">
            <div className="eng-panel-title">
              <GitCommit size={16} />
              <span>Git Intelligence</span>
            </div>
            <button type="button" className="eng-btn-primary" onClick={handleGitSummary} disabled={loading}>
              <Play size={13} />
              <span>{loading ? "Loading..." : "Load Git History"}</span>
            </button>
          </div>

          {gitResult ? (
            gitResult.is_git_repo ? (
              <div className="eng-results">
                <div className="eng-metrics-strip">
                  <span>Branch: {gitResult.branch}</span>
                  <span>Working tree: {gitResult.is_dirty ? "Modified" : "Clean"}</span>
                  <span>Commits loaded: {gitResult.commits.length}</span>
                </div>
                <div className="eng-list">
                  {gitResult.commits.map((c) => (
                    <div key={c.sha} className="eng-list-item">
                      <span className="eng-mono">{c.sha}</span>
                      <span>{c.message}</span>
                      <span className="eng-muted">{c.author} · {c.files_changed} files</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="eng-empty">This directory is not a Git repository.</div>
            )
          ) : (
            <div className="eng-empty">Load real commit history, active branch, and working tree status.</div>
          )}
        </div>
      )}
    </div>
  );
}
