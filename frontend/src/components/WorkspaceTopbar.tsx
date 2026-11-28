import React from "react";
import Link from "next/link";
import { Home, Palette, Terminal } from "lucide-react";
import type { WorkspaceMode } from "./EngineeringPanels";

type Props = {
  repoName: string;
  branch?: string;
  onOpenCommandPalette: () => void;
  onHome?: () => void;
  jobsCount?: number;
  jobsOpen?: boolean;
  onToggleJobs?: () => void;
  workspaceMode?: WorkspaceMode;
  onModeChange?: (mode: WorkspaceMode) => void;
};

const MODES: Array<{ id: WorkspaceMode; label: string }> = [
  { id: "architecture", label: "Graph" },
  { id: "ai-tutor", label: "AI Tutor" },
  { id: "feature-lab", label: "Feature Lab" },
  { id: "testing", label: "Tests" },
  { id: "security", label: "Security" },
  { id: "debugging", label: "Debug" },
  { id: "git", label: "Git" },
];

export function WorkspaceTopbar({
  repoName,
  branch,
  onOpenCommandPalette,
  onHome,
  jobsCount = 0,
  jobsOpen = false,
  onToggleJobs,
  workspaceMode = "architecture",
  onModeChange,
}: Props) {
  return (
    <header className="workspace-topbar">
      <div className="topbar-left">
        {onHome && (
          <button
            className="home-button"
            onClick={onHome}
            aria-label="Home"
            style={{
              background: "none",
              border: "none",
              color: "inherit",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              padding: "0 8px",
            }}
          >
            <Home size={18} />
          </button>
        )}
        <span className="brand">Cartographer</span>
        <span className="divider">/</span>
        <span className="repo-name">{repoName || "No repository selected"}</span>
        {branch && <span className="branch-name">{branch}</span>}
      </div>

      <div className="topbar-center">
        <button className="command-palette-trigger" onClick={onOpenCommandPalette}>
          <span className="icon">⌕</span>
          <span className="text">Search files, symbols, or ask Cartographer...</span>
          <span className="shortcut">⌘K</span>
        </button>
      </div>

      <div className="topbar-right">
        {onModeChange && (
          <nav className="mode-tabs" aria-label="Workspace tools">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`topbar-pill-btn ${workspaceMode === m.id ? "active" : ""}`}
                onClick={() => onModeChange(m.id)}
              >
                {m.label}
              </button>
            ))}
          </nav>
        )}
        {onToggleJobs && (
          <button
            type="button"
            className={`topbar-pill-btn ${jobsOpen ? "active" : ""}`}
            onClick={onToggleJobs}
            aria-pressed={jobsOpen}
            title="Toggle Jobs & Logs drawer"
          >
            <Terminal size={13} />
            <span>Jobs</span>
            {jobsCount > 0 && <span className="topbar-pill-count">{jobsCount}</span>}
          </button>
        )}
        <Link href="/" className="topbar-pill-btn" title="Return to Opening Page">
          <Home size={13} />
          <span>Opening</span>
        </Link>
        <Link href="/design-lab" className="topbar-pill-btn" title="Open Design Lab previews">
          <Palette size={13} />
          <span>Design Lab</span>
        </Link>
      </div>
    </header>
  );
}
