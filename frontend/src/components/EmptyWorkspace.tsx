import React, { useState } from "react";
import { FolderGit2, Map, Scan, Loader2, Database, Upload, Globe } from "lucide-react";
import { ingestGitRepo, ingestZipRepo, RepositoryInfo } from "../lib/api";

type Props = {
  defaultRepoPath: string;
  onScan: (path: string, summarize: boolean) => void;
  loading: boolean;
  repositories?: RepositoryInfo[];
  onSelectRepo?: (path: string) => void;
};

export function EmptyWorkspace({ defaultRepoPath, onScan, loading, repositories = [], onSelectRepo }: Props) {
  const [ingestTab, setIngestTab] = useState<"local" | "zip" | "git">("local");
  const [path, setPath] = useState(defaultRepoPath || "");
  const [gitUrl, setGitUrl] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [ingesting, setIngesting] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [summarize, setSummarize] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (path.trim()) {
      onScan(path.trim(), summarize);
    }
  };

  const handleZipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zipFile) return;
    setIngesting(true);
    setIngestError(null);
    try {
      const res = await ingestZipRepo(zipFile);
      if (res?.root_path && onSelectRepo) {
        onSelectRepo(res.root_path);
      }
    } catch (err) {
      setIngestError(err instanceof Error ? err.message : "ZIP upload failed");
    } finally {
      setIngesting(false);
    }
  };

  const handleGitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gitUrl.trim()) return;
    setIngesting(true);
    setIngestError(null);
    try {
      const res = await ingestGitRepo(gitUrl.trim());
      if (res?.root_path && onSelectRepo) {
        onSelectRepo(res.root_path);
      }
    } catch (err) {
      setIngestError(err instanceof Error ? err.message : "Git clone failed");
    } finally {
      setIngesting(false);
    }
  };

  return (
    <div className="empty-workspace">
      <div className="empty-content">
        <div className="empty-icon">
          <Map size={48} />
        </div>
        <h1>Map your codebase</h1>
        <p className="subtitle">
          Turn a local repository, ZIP archive, or Git URL into an interactive architecture map.
        </p>

        <div className="ingest-mode-tabs" role="tablist" aria-label="Ingestion source">
          <button
            type="button"
            role="tab"
            aria-selected={ingestTab === "local"}
            className={`ingest-tab-btn ${ingestTab === "local" ? "active" : ""}`}
            onClick={() => setIngestTab("local")}
          >
            Local Folder
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={ingestTab === "zip"}
            className={`ingest-tab-btn ${ingestTab === "zip" ? "active" : ""}`}
            onClick={() => setIngestTab("zip")}
          >
            Upload ZIP
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={ingestTab === "git"}
            className={`ingest-tab-btn ${ingestTab === "git" ? "active" : ""}`}
            onClick={() => setIngestTab("git")}
          >
            Git URL
          </button>
        </div>

        {ingestError && <div className="eng-error" style={{ marginBottom: 10 }}>{ingestError}</div>}

        {ingestTab === "local" && (
          <form onSubmit={handleSubmit} className="scan-form">
            <div className="input-group">
              <FolderGit2 className="input-icon" size={18} />
              <input
                type="text"
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="/Users/you/projects/my-app"
                disabled={loading}
                className="path-input"
              />
            </div>

            <div className="options-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={summarize}
                  onChange={(e) => setSummarize(e.target.checked)}
                  disabled={loading}
                />
                Generate AI summaries after scan
              </label>
            </div>

            <button type="submit" className="scan-submit-btn" disabled={loading || !path.trim()}>
              {loading ? (
                <>
                  <Loader2 size={16} className="spin" /> Scanning repository...
                </>
              ) : (
                <>
                  <Scan size={16} /> Analyze repository
                </>
              )}
            </button>
          </form>
        )}

        {ingestTab === "zip" && (
          <form onSubmit={handleZipSubmit} className="scan-form">
            <div className="input-group">
              <Upload className="input-icon" size={18} />
              <input
                type="file"
                accept=".zip"
                onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                disabled={ingesting}
                className="path-input"
              />
            </div>
            <button type="submit" className="scan-submit-btn" disabled={ingesting || !zipFile}>
              {ingesting ? "Uploading & indexing ZIP..." : "Upload & Analyze ZIP"}
            </button>
          </form>
        )}

        {ingestTab === "git" && (
          <form onSubmit={handleGitSubmit} className="scan-form">
            <div className="input-group">
              <Globe className="input-icon" size={18} />
              <input
                type="url"
                value={gitUrl}
                onChange={(e) => setGitUrl(e.target.value)}
                placeholder="https://github.com/owner/repo.git"
                disabled={ingesting}
                className="path-input"
              />
            </div>
            <button type="submit" className="scan-submit-btn" disabled={ingesting || !gitUrl.trim()}>
              {ingesting ? "Cloning & indexing..." : "Clone & Analyze Repo"}
            </button>
          </form>
        )}

        <div className="features-list">
          <span>Local-first indexing</span> • <span>dependency graph</span> • <span>risk analysis</span> • <span>AI explanations</span>
        </div>

        {repositories.length > 0 && onSelectRepo && (
          <div className="recent-repos">
            <h3>Previously Scanned Repositories</h3>
            <ul className="repo-list">
              {repositories.map(repo => (
                <li key={repo.root_path} className="repo-list-item" onClick={() => onSelectRepo(repo.root_path)}>
                  <Database size={16} className="repo-icon" />
                  <div className="repo-info">
                    <span className="repo-name">{repo.name}</span>
                    <span className="repo-path">{repo.root_path}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
