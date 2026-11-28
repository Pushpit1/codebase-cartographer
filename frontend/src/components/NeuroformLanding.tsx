"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowUpRight, Box, Cpu, Layers, ShieldAlert, Circle } from "lucide-react";
import { Canvas3DStage, Engine3DType } from "./design-lab/Canvas3DStage";
import "../styles/neuroform.css";

const MODULES: Array<{
  id: string;
  short: string;
  title: string;
  range: string;
  engine: Engine3DType;
  subtitle: string;
}> = [
  {
    id: "ast",
    short: "AST",
    title: "STRUCTURAL GRAPH",
    range: "2 500   6 500",
    engine: "cube-tesseract",
    subtitle:
      "AST & Tree-sitter dependency mapping with confirmed import edges. Navigate every module relationship in your codebase.",
  },
  {
    id: "lab",
    short: "LAB",
    title: "FEATURE LAB",
    range: "1 200   4 800",
    engine: "orbital-gyroscope",
    subtitle:
      "Approval-gated change planning, blast radius analysis & isolated worktrees. Know what breaks before you ship.",
  },
  {
    id: "sec",
    short: "SEC",
    title: "SECOPS SCAN",
    range: "0 148   9 999",
    engine: "radar-sweep",
    subtitle:
      "Redacted secret detection, injection checks & traceback mapping. Surface vulnerabilities before they reach production.",
  },
];

const STATUS_ITEMS = [
  "AST ENGINE · ONLINE",
  "TREE-SITTER · v0.22",
  "NEO4J GRAPH · READY",
  "GEMINI LLM · ACTIVE",
  "SECOPS · ARMED",
];

export function NeuroformLanding() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [coords, setCoords] = useState({ x: 466, y: 446 });
  const [statusIdx, setStatusIdx] = useState(0);
  const activeMod = MODULES[activeIdx];

  /* Rotate status ticker every 2.8 s */
  useEffect(() => {
    const id = setInterval(
      () => setStatusIdx((i) => (i + 1) % STATUS_ITEMS.length),
      2800
    );
    return () => clearInterval(id);
  }, []);

  return (
    <div className="nf-root">
      {/* ── TOP HEADER ───────────────────────────────────────── */}
      <header className="nf-header">
        <div className="nf-brand">
          CARTOGRAPHER
          <span className="nf-brand-sup">®</span>
        </div>

        <nav className="nf-nav-links" aria-label="Primary navigation">
          <Link href="/workbench">WORKBENCH</Link>
          <Link href="/design-lab">DESIGN LAB</Link>
        </nav>

        <Link href="/workbench" className="nf-cta-bar">
          <span>LAUNCH WORKBENCH</span>
          <ArrowUpRight size={14} />
        </Link>
      </header>

      {/* ── MAIN 2-COLUMN SPLIT ──────────────────────────────── */}
      <main className="nf-grid">

        {/* LEFT — primary halftone 3D HUD */}
        <section
          className="nf-left-pane"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = Math.round(((e.clientX - rect.left) / rect.width) * 900);
            const ny = Math.round(((e.clientY - rect.top) / rect.height) * 900);
            setCoords({ x: nx, y: ny });
          }}
        >
          <div className="nf-micro-row">
            <span>EXTREME COMPLEXITY</span>
            <span>ADAPTIVE AST INTELLIGENCE</span>
          </div>

          <div className="nf-stage-wrap">
            <Canvas3DStage
              engine="halftone-hud"
              accent="#f3ebd8"
              accentSecondary="#38bdf8"
              textColor="#f3ebd8"
              height={420}
            />
            <span className="nf-coord nf-coord-left">{coords.y} Y</span>
            <span className="nf-coord nf-coord-right">X {coords.x}</span>
          </div>

          <div className="nf-micro-row">
            <span>DEPENDENCY SHELL</span>
            <span>STRUCTURAL FORENSICS</span>
          </div>
        </section>

        {/* RIGHT — module selector + secondary 3D + display block */}
        <section className="nf-right-pane">

          {/* Top row: manifesto + module tabs */}
          <div className="nf-right-top">
            <div className="nf-manifesto">
              BUILT IN SOLITUDE
              <br />
              FORGED FOR YOUR CODEBASE
            </div>

            <div className="nf-module-tabs" role="tablist" aria-label="Platform modules">
              {([Cpu, Layers, ShieldAlert] as const).map((Icon, i) => (
                <button
                  key={MODULES[i].id}
                  type="button"
                  role="tab"
                  aria-selected={activeIdx === i}
                  className={`nf-module-tab${activeIdx === i ? " active" : ""}`}
                  onClick={() => setActiveIdx(i)}
                  title={MODULES[i].title}
                >
                  <Icon size={16} />
                  <span>{MODULES[i].short}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Secondary 3D canvas */}
          <div className="nf-right-stage">
            <Canvas3DStage
              engine={activeMod.engine}
              accent="#f3ebd8"
              accentSecondary="#38bdf8"
              textColor="#f3ebd8"
              height={220}
            />
          </div>

          {/* Bottom display block */}
          <div>
            <div className="nf-range-bar">
              <span>{activeMod.title}</span>
              <span className="nf-range-badge">
                <Box size={14} />
              </span>
              <span>{activeMod.range}</span>
            </div>

            <div className="nf-display-block">
              <h1 className="nf-display-h1 glitch">
                CODEBASE LAYERED
                <br />
                INTELLIGENCE /
              </h1>
              <div className="nf-system-row">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="nf-cream-circle" aria-hidden="true" />
                  <span className="nf-display-h1">SYSTEM</span>
                </div>
                <Link href="/workbench" className="nf-enter-btn">
                  <span>OPEN WORKBENCH</span>
                  <ArrowUpRight size={13} />
                </Link>
              </div>

              <p className="nf-module-subtitle">{activeMod.subtitle}</p>
            </div>
          </div>
        </section>
      </main>

      {/* ── FIXED BOTTOM STATUS BAR ──────────────────────────── */}
      <div className="nf-status-bar" role="status" aria-live="polite">
        <div className="nf-status-items">
          <span>
            <span className="nf-status-dot" />
            {STATUS_ITEMS[statusIdx]}
          </span>
        </div>
        <div className="nf-status-items">
          <span>
            <Circle size={8} style={{ opacity: 0.5, marginRight: 6, display: "inline-block", verticalAlign: "middle" }} />
            WEARABLE INTELLIGENCE
          </span>
          <span style={{ opacity: 0.45 }}>♻ △</span>
          <span>v2.0.0</span>
        </div>
      </div>
    </div>
  );
}
