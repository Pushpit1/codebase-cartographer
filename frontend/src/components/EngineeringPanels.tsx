"use client";

import React, { useState } from "react";
import { Bug, FlaskConical, GitCommit, Play, ShieldAlert } from "lucide-react";
import {
  analyzeTraceback,
  DebugAnalyzeResult,
  FeatureLabPlanResult,
  getGitSummary,
  GitSummaryResult,
  planFeatureLab,
  runSecurityScan,
  SecurityScanResult,
} from "../lib/api";

export type WorkspaceMode = "architecture" | "feature-lab" | "security" | "debugging" | "git";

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

  return (
    <div className="eng-panel-container">
      {error && <div className="eng-error-banner">{error}</div>}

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
          </form>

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
