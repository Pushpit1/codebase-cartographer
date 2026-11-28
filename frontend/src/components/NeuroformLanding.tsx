"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowUpRight, Box, Cpu, Layers, ShieldAlert, Circle, GitBranch, Terminal, BookOpen } from "lucide-react";
import { Canvas3DStage, Engine3DType } from "./design-lab/Canvas3DStage";
import "../styles/neuroform.css";

const MODULES: Array<{
  id: string;
  tileLabel: string;
  short: string;
  title: string;
  range: string;
  engine: Engine3DType;
  subtitle: string;
}> = [
  {
    id: "ast",
    tileLabel: "001 // GRAPH",
    short: "GRAPH",
    title: "SYMBOL COVERAGE: 99.4%",
    range: "2,300 / 6,600",
    engine: "cube-tesseract",
    subtitle: "MAPPED IN REAL-TIME FROM SOURCE REPO — Tree-sitter AST dependency graph & cycle detection.",
  },
  {
    id: "diff",
    tileLabel: "002 // DIFF",
    short: "DIFF",
    title: "WORKTREE SANDBOX: ISOLATED",
    range: "1,200 / 4,800",
    engine: "orbital-gyroscope",
    subtitle: "FEATURE ENGINEERING LAB — Approval-gated Git worktree patches, test runs & instant rollback.",
  },
  {
    id: "sast",
    tileLabel: "003 // SAST",
    short: "SAST",
    title: "ZERO-TRUST SCAN: ARMED",
    range: "0,148 / 9,999",
    engine: "radar-sweep",
    subtitle: "SECOPS ENGINE — Redacted secret detection, injection checks, ZIP-slip guard & traceback mapping.",
  },
];

const TUTOR_PREVIEWS = {
  beginner: {
    label: "BEGINNER",
    title: "Plain-Language Walkthrough",
    body: "Think of login like checking an ID badge at a building lobby: (1) The browser form sends your email & password to POST /api/auth/login -> (2) auth.py verifies the PBKDF2 hash -> (3) persistence.py fetches your isolated workspace -> (4) A signed session token is returned.",
  },
  intermediate: {
    label: "INTERMEDIATE",
    title: "Framework & Request Lifecycle",
    body: "POST /api/auth/login validates LoginRequest via Pydantic, calls verify_password() (120k PBKDF2-SHA256 iterations), issues an HMAC-SHA256 token bound to workspace_id, and enforces tenant isolation in get_workspace_context().",
  },
  advanced: {
    label: "ADVANCED",
    title: "Architecture Tradeoffs & Security",
    body: "Stateless HMAC tokens avoid DB session lookups on hot paths while X-Workspace-Id mismatch checks prevent confused-deputy cross-tenant reads. Tradeoff: token revocation requires short TTLs or a revocations table.",
  },
};

const STATUS_ITEMS = [
  "AST ENGINE // v2.4 ONLINE",
  "ISOLATED GIT WORKTREE // READY",
  "ZERO-TRUST EXECUTION // ARMED",
  "3-MODE AI TUTOR // GROUNDED",
  "MULTI-FILE CONTEXT GRAPH // ACTIVE",
];

export function NeuroformLanding() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [coords, setCoords] = useState({ x: 124, y: 312 });
  const [statusIdx, setStatusIdx] = useState(0);
  const [tutorTab, setTutorTab] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const activeMod = MODULES[activeIdx];

  useEffect(() => {
    const id = setInterval(() => setStatusIdx((i) => (i + 1) % STATUS_ITEMS.length), 2800);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="nf-root">
      {/* ── TOP HEADER (56px, 1px hairline border) ───────────── */}
      <header className="nf-header">
        <div className="nf-brand">
          <span>CODEBASE CARTOGRAPHER</span>
          <span className="nf-brand-sup">ABOUT // I</span>
        </div>

        <nav className="nf-nav-links" aria-label="Primary navigation">
          <a href="#editorial-index">INDEX // III</a>
          <a href="#architecture-section">ARCHITECTURE</a>
          <a href="#tutor-section">AI TUTOR</a>
          <Link href="/design-lab">DESIGN LAB</Link>
        </nav>

        <Link href="/workbench" className="nf-cta-bar">
          <span>ENTER WORKBENCH</span>
          <ArrowUpRight size={14} />
        </Link>
      </header>

      {/* ── ASYMMETRIC SPLIT HERO (58% / 42%) ─────────────────── */}
      <main className="nf-grid">
        {/* LEFT QUADRANT (58% Crimson-to-Obsidian Radial Field) */}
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
            <span>AST ENGINE // v2.4</span>
            <span>MULTI-FILE CONTEXT GRAPH</span>
            <span>ZERO-TRUST EXECUTION</span>
          </div>

          <div className="nf-stage-wrap">
            <Canvas3DStage
              engine="halftone-hud"
              accent="#f3efe6"
              accentSecondary="#ff2a3c"
              textColor="#f3efe6"
              height={420}
            />
            <span className="nf-coord nf-coord-left">x {coords.x} / {coords.y} y · 0046.ast</span>
            <span className="nf-coord nf-coord-right">0082.ast · SOURCE-GROUNDED</span>
          </div>

          <div className="nf-micro-row">
            <span>ISOLATED GIT WORKTREE</span>
            <span>AST PARSER // ACTIVE</span>
            <span>DATA INGESTION STREAM</span>
          </div>
        </section>

        {/* RIGHT QUADRANT (42% Subdivided Swiss Architectural Grid) */}
        <section className="nf-right-pane">
          <div className="nf-right-top">
            <div className="nf-manifesto">
              UPLOAD ANY CODEBASE.
              <br />
              UNDERSTAND EVERYTHING.
            </div>

            {/* Vertical / Compact 3-tile module switcher */}
            <div className="nf-module-tabs" role="tablist" aria-label="Platform modules">
              {([Cpu, Layers, ShieldAlert] as const).map((Icon, i) => (
                <button
                  key={MODULES[i].id}
                  type="button"
                  role="tab"
                  aria-selected={activeIdx === i}
                  className={`nf-module-tab${activeIdx === i ? " active" : ""}`}
                  onClick={() => setActiveIdx(i)}
                  title={MODULES[i].tileLabel}
                >
                  <Icon size={15} />
                  <span>{MODULES[i].tileLabel}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 1-bit Wireframe Preview inside Crosshair Frame */}
          <div className="nf-right-stage">
            <Canvas3DStage
              engine={activeMod.engine}
              accent="#f3efe6"
              accentSecondary="#ff2a3c"
              textColor="#f3efe6"
              height={210}
            />
          </div>

          {/* Middle Telemetry Strip + Monumental Display Lockup */}
          <div>
            <div className="nf-progress-track" aria-hidden="true">
              <div className="nf-progress-fill" style={{ width: "99.4%" }} />
            </div>
            <div className="nf-range-bar">
              <span>{activeMod.title}</span>
              <span className="nf-range-badge">
                <Box size={14} />
              </span>
              <span>{activeMod.range}</span>
            </div>

            <div className="nf-display-block">
              <h1 className="nf-display-h1 glitch">
                YOUR CODEBASE /
                <br />
                FULLY UNDERSTOOD
              </h1>
              <div className="nf-system-row">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="nf-cream-circle" aria-hidden="true" />
                  <span className="nf-display-h1">SYSTEM</span>
                </div>
                <Link href="/workbench" className="nf-enter-btn">
                  <span>ENTER WORKBENCH</span>
                  <ArrowUpRight size={13} />
                </Link>
              </div>

              <p className="nf-module-subtitle">{activeMod.subtitle}</p>
            </div>
          </div>
        </section>
      </main>

      {/* ── BELOW-THE-FOLD EDITORIAL SECTIONS ────────────────── */}
      <section id="editorial-index" className="nf-editorial-grid">
        <article className="nf-ed-card">
          <span className="nf-ed-idx">01 // UNIVERSAL INGESTION</span>
          <h2>ZIP, Git URL &amp; Multi-Format Docs</h2>
          <p>
            Upload a ZIP archive (with ZIP-slip &amp; symlink containment), clone any HTTPS Git
            repository, or attach OpenAPI, SQL, PDF, and Markdown specs into an isolated workspace.
          </p>
          <Link href="/workbench" className="nf-ed-link">Open Ingestion Workbench →</Link>
        </article>

        <article id="architecture-section" className="nf-ed-card">
          <span className="nf-ed-idx">02 // AST ARCHITECTURE MAPPING</span>
          <h2>Confirmed Dependency &amp; Cycle Graphs</h2>
          <p>
            Tree-sitter and Python AST parsers extract files, symbols, call relationships, circular
            imports, and execution entry flows with explicit confirmed vs. inferred evidence.
          </p>
          <Link href="/workbench" className="nf-ed-link">Explore Live Graph →</Link>
        </article>

        <article id="tutor-section" className="nf-ed-card nf-ed-card-wide">
          <div className="nf-ed-top-row">
            <div>
              <span className="nf-ed-idx">03 // 3-MODE AI ENGINEERING TUTOR</span>
              <h2>From First-Year CS Student to Staff Architect</h2>
            </div>
            <div className="nf-tutor-toggle" role="tablist" aria-label="Tutor preview mode">
              {(["beginner", "intermediate", "advanced"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={tutorTab === m}
                  className={`nf-tutor-btn ${tutorTab === m ? "active" : ""}`}
                  onClick={() => setTutorTab(m)}
                >
                  <BookOpen size={12} />
                  <span>{TUTOR_PREVIEWS[m].label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="nf-tutor-preview-box">
            <strong>{TUTOR_PREVIEWS[tutorTab].title}</strong>
            <p>{TUTOR_PREVIEWS[tutorTab].body}</p>
          </div>
          <Link href="/workbench" className="nf-ed-link">Launch AI Tutor in Workbench →</Link>
        </article>

        <article className="nf-ed-card">
          <span className="nf-ed-idx">04 // DEBUG, TEST &amp; SAST</span>
          <h2>Autonomous Diagnostics &amp; Sandbox</h2>
          <p>
            Parse Python/JS stack traces to exact repo frames, run pytest/vitest inside a 45s
            sanitized sandbox, and detect hardcoded secrets or injection risks with automatic redaction.
          </p>
          <Link href="/workbench" className="nf-ed-link"><Terminal size={13} /> Run Security &amp; Tests →</Link>
        </article>

        <article className="nf-ed-card">
          <span className="nf-ed-idx">05 // FEATURE ENGINEERING LAB</span>
          <h2>Isolated Git Worktree &amp; Diff Review</h2>
          <p>
            Generate architecture-aware implementation plans, spin up an isolated Git worktree branch,
            inspect real unified diffs, and approve or roll back with zero risk to main.
          </p>
          <Link href="/workbench" className="nf-ed-link"><GitBranch size={13} /> Open Feature Lab →</Link>
        </article>

        <article className="nf-ed-card">
          <span className="nf-ed-idx">06 // GIT &amp; DOCUMENT INTELLIGENCE</span>
          <h2>Commits, Specs &amp; Durable Jobs</h2>
          <p>
            Inspect commit history, persistent project memories, and durable background job logs—all
            protected with strict prompt-injection delimiters and workspace isolation.
          </p>
          <Link href="/workbench" className="nf-ed-link">Enter Full Spatial Workspace →</Link>
        </article>
      </section>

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
            INFINITE GARDEN WORKBENCH
          </span>
          <span>v2.4.0</span>
        </div>
      </div>
    </div>
  );
}
