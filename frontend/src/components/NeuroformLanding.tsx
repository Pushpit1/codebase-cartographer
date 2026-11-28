"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Box, Cpu, Layers, ShieldAlert, BookOpen } from "lucide-react";
import { Canvas3DStage, Engine3DType } from "./design-lab/Canvas3DStage";
import "../styles/neuroform.css";

const MODULES: Array<{
  id: string;
  tileLabel: string;
  title: string;
  range: string;
  engine: Engine3DType;
}> = [
  {
    id: "ast",
    tileLabel: "001 // GRAPH",
    title: "SYMBOL COVERAGE: 99.4%",
    range: "2.300   6.600",
    engine: "cube-tesseract",
  },
  {
    id: "diff",
    tileLabel: "002 // DIFF",
    title: "WORKTREE SANDBOX",
    range: "1.200   4.800",
    engine: "orbital-gyroscope",
  },
  {
    id: "sast",
    tileLabel: "003 // SAST",
    title: "ZERO-TRUST SCAN",
    range: "0.148   9.999",
    engine: "radar-sweep",
  },
];

const TUTOR_PREVIEWS = {
  beginner: {
    label: "BEGINNER",
    title: "Plain-Language Walkthrough",
    body: "Think of login like checking an ID badge at a building lobby: (1) The browser form sends credentials to POST /api/auth/login -> (2) auth.py verifies the PBKDF2 hash -> (3) persistence.py opens your isolated workspace.",
  },
  intermediate: {
    label: "INTERMEDIATE",
    title: "Framework & Request Lifecycle",
    body: "POST /api/auth/login validates LoginRequest via Pydantic, checks verify_password(), issues an HMAC-SHA256 token bound to workspace_id, and enforces tenant isolation in get_workspace_context().",
  },
  advanced: {
    label: "ADVANCED",
    title: "Architecture Tradeoffs & Security",
    body: "Stateless HMAC tokens avoid DB session lookups on hot paths while X-Workspace-Id mismatch checks prevent confused-deputy cross-tenant reads.",
  },
};

export function NeuroformLanding() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [tutorTab, setTutorTab] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const activeMod = MODULES[activeIdx];

  return (
    <div className="nf-root">
      {/* ── TOP HEADER ───────────────────────────────────────── */}
      <header className="nf-header">
        <div className="nf-brand">
          <span>CODEBASE CARTOGRAPHER</span>
        </div>

        <nav className="nf-nav-links" aria-label="Primary navigation">
          <a href="#editorial-index">ABOUT</a>
          <a href="#architecture-section">INDEX</a>
          <a href="#tutor-section">GET IN TOUCH</a>
        </nav>

        <Link href="/workbench" className="nf-cta-bar">
          <span>ENTER WORKBENCH</span>
          <ArrowUpRight size={14} />
        </Link>
      </header>

      {/* ── ASYMMETRIC SPLIT HERO (Image 1 Reference) ────────── */}
      <main className="nf-grid">
        {/* LEFT QUADRANT: Luminous Geodesic Astrolabe */}
        <section className="nf-left-pane">
          <div className="nf-micro-row">
            <span>EXTREME ALTITUDE</span>
            <span>ACTIVE ASSISTANCE</span>
            <span>ADAPTIVE AST SUPPORT</span>
          </div>

          <div className="nf-stage-wrap">
            <Canvas3DStage
              engine="halftone-hud"
              accent="#f3efe6"
              accentSecondary="#ff2a3c"
              textColor="#f3efe6"
              height={460}
            />
            <span className="nf-callout" style={{ top: "24%", left: "6%" }}>ZERO-TRUST SANDBOX</span>
            <span className="nf-callout" style={{ top: "18%", right: "8%" }}>AST PARSER // ACTIVE</span>
            <span className="nf-callout" style={{ bottom: "26%", left: "6%" }}>GRAPH INDEXING</span>
            <span className="nf-callout" style={{ bottom: "12%", left: "14%" }}>SOURCE-GROUNDED</span>
          </div>

          <div className="nf-micro-row">
            <span>DATA INGESTION STREAM</span>
            <span>ISOLATED GIT WORKTREE</span>
          </div>
        </section>

        {/* RIGHT QUADRANT: Swiss Grid + Cube + Monumental Lockup */}
        <section className="nf-right-pane">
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
                  title={MODULES[i].tileLabel}
                >
                  <Icon size={16} />
                  <span>{MODULES[i].tileLabel}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="nf-right-stage">
            <Canvas3DStage
              engine={activeMod.engine}
              accent="#f3efe6"
              accentSecondary="#ff2a3c"
              textColor="#f3efe6"
              height={240}
            />
          </div>

          <div>
            <div className="nf-range-bar">
              <span>{activeMod.title}</span>
              <span className="nf-range-badge">
                <Box size={14} />
              </span>
              <span>{activeMod.range}</span>
            </div>

            <div className="nf-display-block">
              <h1 className="nf-display-h1">
                YOUR CODEBASE /
                <br />
                FULLY UNDERSTOOD
              </h1>
              <div className="nf-system-row">
                <span className="nf-symbols-left" aria-hidden="true">♻ ⚠</span>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span className="nf-cream-circle" aria-hidden="true" />
                  <span className="nf-display-h1">SYSTEM</span>
                </div>
              </div>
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
      </section>
    </div>
  );
}
