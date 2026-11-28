"use client";

import React from "react";
import { ChevronDown, ChevronUp, Terminal, Trash2 } from "lucide-react";

export type JobLogEntry = {
  id: string;
  timestamp: string;
  kind: "scan" | "query" | "impact" | "inspect" | "error" | "info";
  message: string;
  detail?: string;
};

type Props = {
  entries: JobLogEntry[];
  isOpen: boolean;
  onToggle: () => void;
  onClear: () => void;
};

export function JobsDrawer({ entries, isOpen, onToggle, onClear }: Props) {
  return (
    <section className="jobs-drawer" aria-label="Jobs and telemetry logs">
      <div className="jobs-drawer-header">
        <button
          type="button"
          className="jobs-drawer-toggle"
          onClick={onToggle}
          aria-expanded={isOpen}
        >
          <Terminal size={13} />
          <span>JOBS &amp; LOGS</span>
          <span className="jobs-count-badge">{entries.length}</span>
          {isOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
        </button>

        <div className="jobs-drawer-actions">
          {entries.length > 0 && (
            <button
              type="button"
              className="jobs-clear-btn"
              onClick={onClear}
              title="Clear log entries"
            >
              <Trash2 size={12} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div className="jobs-log-list" role="log" aria-live="polite">
          {entries.length === 0 ? (
            <div className="jobs-log-empty">
              No workspace operations recorded yet. Scan a repository, inspect a file, or run an impact trace.
            </div>
          ) : (
            entries.map((entry) => (
              <div key={entry.id} className={`jobs-log-entry kind-${entry.kind}`}>
                <span className="jobs-log-time">[{entry.timestamp}]</span>
                <span className="jobs-log-kind">{entry.kind.toUpperCase()}</span>
                <span className="jobs-log-msg">{entry.message}</span>
                {entry.detail && <span className="jobs-log-detail">— {entry.detail}</span>}
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
