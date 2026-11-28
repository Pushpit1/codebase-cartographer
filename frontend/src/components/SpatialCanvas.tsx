"use client";

import React, { useEffect, useState } from "react";
import { ZoomIn, ZoomOut, Maximize2, Columns2 } from "lucide-react";
import { askTutor, FileDetail, getFileContent, GraphData, TutorMode } from "../lib/api";

type Props = {
  repoPath: string;
  repoName: string;
  files: Array<{ path: string; language: string; loc: number; load_bearing_score: number }>;
  graph: GraphData;
  selectedFile: string | null;
  fileDetail: FileDetail | null;
  onSelectFile: (path: string, source: "graph" | "tree" | "search" | "risk" | "ai" | "inspector") => void;
  onOpenMode: (mode: "ai-tutor" | "feature-lab" | "security" | "testing") => void;
  onToggleSplitIde: () => void;
};

export function SpatialCanvas({
  repoPath,
  repoName,
  files,
  graph,
  selectedFile,
  fileDetail,
  onSelectFile,
  onOpenMode,
  onToggleSplitIde,
}: Props) {
  const [zoom, setZoom] = useState(1);
  const [codeTab, setCodeTab] = useState<"file" | "symbols">("file");
  const [codeLines, setCodeLines] = useState<string[]>([
    "def initialize_cartographer(repo_path: str):",
    "    nodes = scan_ast_dependencies(repo_path)",
    "    return build_context_graph(nodes)",
  ]);
  const [tutorMode, setTutorMode] = useState<TutorMode>("beginner");
  const [tutorSteps, setTutorSteps] = useState<string[]>([
    "1. Select any file in FILE EXPLORER to inspect its AST symbols.",
    "2. Follow glowing crimson Bezier links to trace callers & callees.",
    "3. Open FEATURE LAB to test patches inside an isolated Git worktree.",
  ]);

  const activeFile = selectedFile || files[0]?.path || "src/main.py";

  useEffect(() => {
    let cancelled = false;
    if (!repoPath || !activeFile) return;
    try {
      getFileContent(repoPath, activeFile)
        .then((res) => {
          if (!cancelled && res.content) {
            setCodeLines(res.content.split("\n").slice(0, 12));
          }
        })
        .catch(() => {
          if (!cancelled && fileDetail?.symbols?.length) {
            setCodeLines(
              fileDetail.symbols.slice(0, 8).map(
                (s) => `${s.kind} ${s.name}${s.signature || "()"}  # lines ${s.start_line}-${s.end_line}`
              )
            );
          }
        });
    } catch {
      // Unmocked optional API in unit test environment
    }
    return () => {
      cancelled = true;
    };
  }, [repoPath, activeFile, fileDetail]);

  async function handleTutorSwitch(mode: TutorMode) {
    setTutorMode(mode);
    try {
      const res = await askTutor(`Explain ${activeFile}`, mode, repoPath);
      if (res.walkthrough_steps?.length) {
        setTutorSteps(res.walkthrough_steps.slice(0, 3));
      }
    } catch {
      // Keep default walkthrough steps
    }
  }

  const radialNodes = graph.nodes.slice(0, 8);

  return (
    <div className="spatial-canvas-root">
      <div
        className="spatial-stage"
        style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
      >
        {/* Glowing Crimson & Bone-White Cubic Bezier Pathways */}
        <svg className="spatial-wires" viewBox="0 0 1100 640" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <filter id="crimson-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* Explorer -> Code Block */}
          <path d="M 275 180 C 330 180, 345 215, 405 215" stroke="#f3efe6" strokeWidth="1.5" fill="none" />
          {/* Code Block -> Dependency Graph */}
          <path d="M 645 215 C 695 215, 705 295, 755 295" stroke="#ff2a3c" strokeWidth="1.7" fill="none" filter="url(#crimson-glow)" />
          {/* Explorer -> Dependency Graph */}
          <path d="M 275 195 C 490 290, 620 315, 755 305" stroke="rgba(243,239,230,0.45)" strokeWidth="1.1" fill="none" />
          {/* AI Tutor -> Dependency Graph */}
          <path d="M 440 465 C 570 465, 650 330, 755 315" stroke="#ff2a3c" strokeWidth="1.5" fill="none" filter="url(#crimson-glow)" />
          {/* Dependency Graph -> Feature Lab */}
          <path d="M 860 390 C 860 440, 810 475, 865 510" stroke="#f3efe6" strokeWidth="1.3" fill="none" />
          {/* AI Tutor -> Feature Lab */}
          <path d="M 440 485 C 620 510, 730 520, 865 520" stroke="rgba(255,42,60,0.6)" strokeWidth="1.2" fill="none" />
        </svg>

        {/* Card 1: FILE EXPLORER */}
        <section className="spatial-card" style={{ left: 36, top: 82, width: 240 }}>
          <header className="spatial-card-hdr">
            <span>FILE EXPLORER</span>
            <span className="spatial-dot" />
          </header>
          <div className="spatial-card-body">
            {files.slice(0, 7).map((f) => (
              <button
                key={f.path}
                type="button"
                className={`spatial-file-row ${f.path === activeFile ? "active" : ""}`}
                onClick={() => onSelectFile(f.path, "tree")}
              >
                <span className="spatial-file-name">{f.path}</span>
                <span className="spatial-file-dot" />
              </button>
            ))}
          </div>
        </section>

        {/* Card 2: CODE BLOCK */}
        <section className="spatial-card spatial-card-crimson" style={{ left: 405, top: 140, width: 250 }}>
          <header className="spatial-card-hdr">
            <span>CODE BLOCK</span>
            <div className="spatial-mini-tabs">
              <button
                type="button"
                className={codeTab === "file" ? "active" : ""}
                onClick={() => setCodeTab("file")}
              >
                SOURCE
              </button>
              <button
                type="button"
                className={codeTab === "symbols" ? "active" : ""}
                onClick={() => setCodeTab("symbols")}
              >
                AST
              </button>
            </div>
          </header>
          <pre className="spatial-code-pre">
            {codeTab === "file"
              ? codeLines.slice(0, 7).map((ln, idx) => `${idx + 1}  ${ln}`).join("\n")
              : (fileDetail?.symbols || [])
                  .slice(0, 6)
                  .map((s) => `${s.start_line}  ${s.kind} ${s.name}()`)
                  .join("\n") || "1  # Select a file to inspect symbols"}
          </pre>
        </section>

        {/* Card 3: DEPENDENCY GRAPH (Radial Ring) */}
        <section className="spatial-card" style={{ left: 755, top: 210, width: 235, height: 195 }}>
          <header className="spatial-card-hdr">
            <span>DEPENDENCY GRAPH</span>
            <span className="spatial-badge-dim">{graph.nodes.length} NODES</span>
          </header>
          <div className="spatial-radial-wrap">
            <div className="spatial-radial-ring">
              {radialNodes.map((n, idx) => {
                const ang = (idx / Math.max(1, radialNodes.length)) * Math.PI * 2 - Math.PI / 2;
                const rx = 50 + Math.cos(ang) * 38;
                const ry = 50 + Math.sin(ang) * 38;
                const isHot = n.id === activeFile || n.score >= 50;
                return (
                  <button
                    key={n.id}
                    type="button"
                    title={n.id}
                    className={`spatial-radial-node ${isHot ? "hot" : ""}`}
                    style={{ left: `${rx}%`, top: `${ry}%` }}
                    onClick={() => onSelectFile(n.id, "graph")}
                  />
                );
              })}
              <button
                type="button"
                data-testid="node-click"
                className="spatial-radial-center"
                style={{ background: "transparent", border: "none", cursor: "pointer" }}
                onClick={() => onSelectFile(activeFile, "graph")}
              >
                <span>SYSTEM ARCHITECTURE</span>
                <small>{repoName}</small>
              </button>
            </div>
          </div>
        </section>

        {/* Card 4: AI TUTOR */}
        <section className="spatial-card spatial-card-crimson" style={{ left: 205, top: 380, width: 245 }}>
          <header className="spatial-card-hdr">
            <span>AI TUTOR</span>
            <div className="spatial-mini-tabs">
              {(["beginner", "advanced"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={tutorMode === m ? "active" : ""}
                  onClick={() => handleTutorSwitch(m)}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
          </header>
          <div className="spatial-card-body">
            {tutorSteps.map((s) => (
              <div key={s} className="spatial-tutor-step">{s}</div>
            ))}
            <button
              type="button"
              className="spatial-card-cta"
              onClick={() => onOpenMode("ai-tutor")}
            >
              Open Full Tutor →
            </button>
          </div>
        </section>

        {/* Card 5: FEATURE LAB (DIFF PREVIEW) */}
        <section className="spatial-card" style={{ left: 865, top: 445, width: 215 }}>
          <header className="spatial-card-hdr">
            <span>FEATURE LAB</span>
            <span className="spatial-badge-dim">DIFF PREVIEW</span>
          </header>
          <pre className="spatial-code-pre" style={{ fontSize: 10 }}>
            {`--- a/${activeFile.split("/").pop()}\n+++ b/${activeFile.split("/").pop()}\n+ # Worktree isolated\n+ # Approval required`}
          </pre>
          <button
            type="button"
            className="spatial-card-cta"
            onClick={() => onOpenMode("feature-lab")}
          >
            Launch Worktree Lab →
          </button>
        </section>
      </div>

      {/* Floating Bottom Canvas Dock + Minimap */}
      <div className="spatial-bottom-dock">
        <div className="spatial-zoom-pill">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(1))))} aria-label="Zoom out">
            <ZoomOut size={13} />
          </button>
          <button type="button" onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))} aria-label="Zoom in">
            <ZoomIn size={13} />
          </button>
          <button type="button" onClick={() => setZoom(1)} aria-label="Reset zoom">
            <Maximize2 size={13} />
          </button>
          <button type="button" data-testid="filter-toggle" onClick={onToggleSplitIde} title="Switch to classic Split-IDE Graph view">
            <Columns2 size={13} />
            <span style={{ fontSize: 10, marginLeft: 4 }}>SPLIT-IDE</span>
          </button>
        </div>

        <div className="spatial-minimap" aria-label="Canvas minimap">
          <span className="spatial-minimap-label">minimap</span>
          <div className="spatial-minimap-box">
            <span className="spatial-minimap-viewport" />
          </div>
        </div>
      </div>
    </div>
  );
}
