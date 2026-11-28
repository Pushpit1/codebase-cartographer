"use client";

import { useState } from "react";
import { ArrowUpRight, Cpu, Layers, ShieldAlert, Sparkles, Terminal } from "lucide-react";
import { Canvas3DStage } from "./Canvas3DStage";
import type { DesignPreset } from "./presets30";

type Props = {
  preset: DesignPreset;
  onBackToGallery: () => void;
  onLaunchWorklab: (initialSection?: "overview" | "architecture") => void;
};

export function PublicLandingStage({ preset, onBackToGallery, onLaunchWorklab }: Props) {
  const [hudModule, setHudModule] = useState(0);
  const hudModules = ["AST GRAPH CORE", "IMPACT SIMULATOR", "SECOPS SCANNER"];

  const topNav = (
    <nav className="dl-landing-nav">
      <div className="dl-brand">
        <Sparkles size={16} style={{ color: preset.accent }} />
        <span style={{ letterSpacing: "0.04em", fontWeight: 700 }}>
          CARTOGRAPHER // {preset.name.toUpperCase()}
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="dl-badge">Ref: {preset.inspiration}</span>
        <button
          type="button"
          className="dl-badge"
          style={{ cursor: "pointer" }}
          onClick={onBackToGallery}
        >
          ← All 30 Websites
        </button>
        <button
          type="button"
          className="dl-cta-primary"
          style={{
            padding: "7px 14px",
            fontSize: 12,
            color: preset.isLight ? "#ffffff" : "#09090b",
          }}
          onClick={() => onLaunchWorklab("overview")}
        >
          Launch Worklab →
        </button>
      </div>
    </nav>
  );

  // 1. NEUROFORM-INSPIRED SPLIT HUD (50/50 Split, Crosshairs, Coordinates, Selector Icons, Condensed Headline)
  if (preset.landingLayout === "split-hud") {
    return (
      <div className="dl-landing-scroll">
        {topNav}
        <div className="dl-split-hud-grid">
          {/* Left 50%: Full-height 3D Halftone/Radar Stage with Corner Crosshairs & X/Y Telemetry */}
          <div className="dl-split-hud-left">
            <div className="dl-hud-meta-row">
              <span>EXTREME CODEBASE TELEMETRY</span>
              <span>ADAPTIVE AST INTELLIGENCE</span>
            </div>
            <div style={{ position: "relative", flex: 1, display: "flex", alignItems: "center" }}>
              <Canvas3DStage
                engine={preset.engine3d}
                accent={preset.accent}
                accentSecondary={preset.accentSecondary}
                textColor={preset.text}
                height={390}
              />
              <span className="dl-coord-left">446 Y</span>
              <span className="dl-coord-right">X 466</span>
            </div>
            <div className="dl-hud-meta-row">
              <span>LAYERED DEPENDENCY SHELL</span>
              <span>ENGINE: {preset.engine3d.toUpperCase()}</span>
            </div>
          </div>

          {/* Right 50%: Interactive Module Selector + Giant Condensed Headline + Launch Worklab */}
          <div className="dl-split-hud-right">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div style={{ fontSize: 11, fontFamily: "monospace", opacity: 0.85, maxWidth: 220 }}>
                BUILT IN SOLITUDE.
                <br />
                ENGINEERED FOR PRECISION.
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                {[Cpu, Layers, ShieldAlert].map((Icon, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setHudModule(i)}
                    className="dl-badge"
                    style={{
                      cursor: "pointer",
                      padding: 8,
                      background: hudModule === i ? preset.text : "transparent",
                      color: hudModule === i ? preset.bg : preset.text,
                      borderColor: preset.borderStrong,
                    }}
                    title={hudModules[i]}
                  >
                    <Icon size={16} />
                  </button>
                ))}
              </div>
            </div>

            <div style={{ margin: "24px 0" }}>
              <div className="dl-badge dl-badge-accent" style={{ display: "inline-block", marginBottom: 10 }}>
                ACTIVE MODULE: {hudModules[hudModule]}
              </div>
              <h1 className="dl-condensed-h1">
                CODEBASE LAYERED INTELLIGENCE / SYSTEM
              </h1>
              <p style={{ fontSize: 13.5, color: "var(--dl-text-muted)", margin: "12px 0 20px" }}>
                {preset.tagline}.
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="dl-cta-primary"
                  style={{ color: preset.isLight ? "#ffffff" : "#09090b" }}
                  onClick={() => onLaunchWorklab("overview")}
                >
                  <span>LAUNCH WORKLAB</span>
                  <ArrowUpRight size={16} />
                </button>
                <button
                  type="button"
                  className="dl-concept-btn"
                  style={{ color: preset.text, borderColor: preset.borderStrong }}
                  onClick={() => onLaunchWorklab("architecture")}
                >
                  INSPECT 3D GRAPH
                </button>
              </div>
            </div>

            <div className="dl-hud-meta-row" style={{ borderTop: `1px solid ${preset.border}`, paddingTop: 10 }}>
              <span>PRESET #{preset.num}</span>
              <span>RANGE: 2,500 — 6,500 SYMBOLS</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. EDITORIAL BRUTALIST (Oversized 72px stacked type, floating 3D object, stark borders)
  if (preset.landingLayout === "editorial-brutalist") {
    return (
      <div className="dl-landing-scroll">
        {topNav}
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "36px 28px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "monospace", fontSize: 11, color: "var(--dl-text-muted)", marginBottom: 16 }}>
            <span>INDEX // {preset.num}</span>
            <span>INSPIRATION: {preset.inspiration.toUpperCase()}</span>
          </div>
          <h1 style={{ fontSize: "clamp(38px, 6vw, 76px)", lineHeight: 0.94, letterSpacing: "-0.04em", margin: "0 0 24px", fontWeight: 800 }}>
            SEE EVERY FILE.
            <br />
            PREDICT EVERY CHANGE.
          </h1>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: 24, alignItems: "stretch" }}>
            <div className="dl-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 22 }}>
              <p style={{ fontSize: 15, lineHeight: 1.6, color: "var(--dl-text-muted)", margin: 0 }}>
                {preset.tagline}. Built with deterministic AST parsing, isolated Feature Lab worktrees, and live security forensics.
              </p>
              <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
                <button
                  type="button"
                  className="dl-cta-primary"
                  style={{ color: preset.isLight ? "#ffffff" : "#09090b" }}
                  onClick={() => onLaunchWorklab("overview")}
                >
                  Enter Worklab →
                </button>
              </div>
            </div>
            <div className="dl-landing-3d-frame">
              <Canvas3DStage
                engine={preset.engine3d}
                accent={preset.accent}
                accentSecondary={preset.accentSecondary}
                textColor={preset.text}
                height={290}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. TERMINAL DOSSIER (Mainframe / Netrunner classified dossier + live 3D + ticker)
  if (preset.landingLayout === "terminal-dossier") {
    return (
      <div className="dl-landing-scroll">
        {topNav}
        <div style={{ maxWidth: 1160, margin: "0 auto", padding: "28px 24px", fontFamily: "monospace" }}>
          <div className="dl-card" style={{ padding: 20, marginBottom: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: preset.accent, marginBottom: 10 }}>
              <span>[SYS.BOOT // PRESET_{preset.num}]</span>
              <span>REF: {preset.inspiration}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 20, alignItems: "center" }}>
              <div>
                <h1 style={{ margin: "0 0 10px", fontSize: 32, lineHeight: 1.1 }}>
                  &gt;_ CARTOGRAPHER.SYS
                </h1>
                <p style={{ color: "var(--dl-text-muted)", fontSize: 13, lineHeight: 1.6, margin: "0 0 18px" }}>
                  {preset.tagline}. Zero fabricated telemetry. Deterministic AST + Tree-sitter + Git forensics.
                </p>
                <button
                  type="button"
                  className="dl-cta-primary"
                  style={{ color: preset.isLight ? "#ffffff" : "#09090b" }}
                  onClick={() => onLaunchWorklab("overview")}
                >
                  <Terminal size={14} />
                  <span>EXECUTE WORKLAB_SHELL →</span>
                </button>
              </div>
              <div className="dl-landing-3d-frame">
                <Canvas3DStage
                  engine={preset.engine3d}
                  accent={preset.accent}
                  accentSecondary={preset.accentSecondary}
                  textColor={preset.text}
                  height={270}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. BENTO SHOWCASE / 5. DIAGONAL KINETIC / 6. CINEMATIC CENTER
  return (
    <div className="dl-landing-scroll">
      {topNav}
      <section className="dl-landing-hero" style={preset.landingLayout === "cinematic-center" ? { gridTemplateColumns: "1fr", textAlign: "center" } : undefined}>
        <div style={preset.landingLayout === "cinematic-center" ? { maxWidth: 720, margin: "0 auto" } : undefined}>
          <span className="dl-badge dl-badge-accent">
            #{preset.num} · {preset.inspiration} · {preset.engine3d}
          </span>
          <h1 className="dl-landing-h1">
            Map any codebase in interactive 3D space.
          </h1>
          <p className="dl-landing-sub" style={preset.landingLayout === "cinematic-center" ? { margin: "0 auto 24px" } : undefined}>
            {preset.tagline}. Explore live AST dependency graphs, simulate change impact, plan features in isolated worktrees, and inspect security findings.
          </p>
          <div className="dl-landing-cta-row" style={preset.landingLayout === "cinematic-center" ? { justifyContent: "center" } : undefined}>
            <button
              type="button"
              className="dl-cta-primary"
              style={{ color: preset.isLight ? "#ffffff" : "#09090b" }}
              onClick={() => onLaunchWorklab("overview")}
            >
              <Sparkles size={15} />
              <span>Launch Worklab →</span>
            </button>
            <button
              type="button"
              className="dl-concept-btn"
              style={{
                background: "var(--dl-bg-card)",
                color: "var(--dl-text)",
                borderColor: "var(--dl-border)",
              }}
              onClick={() => onLaunchWorklab("architecture")}
            >
              Explore 3D Architecture
            </button>
          </div>
        </div>

        <div className="dl-landing-3d-frame">
          <Canvas3DStage
            engine={preset.engine3d}
            accent={preset.accent}
            accentSecondary={preset.accentSecondary}
            textColor={preset.text}
            height={preset.landingLayout === "cinematic-center" ? 310 : 340}
          />
        </div>
      </section>

      <section className="dl-landing-bento">
        <div className="dl-card dl-card-3d">
          <div className="dl-badge dl-badge-accent" style={{ display: "inline-block", marginBottom: 8 }}>
            01 · ARCHITECTURE
          </div>
          <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>Confirmed Dependency Graph</h3>
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--dl-text-muted)" }}>
            AST &amp; Tree-sitter parsing distinguishes confirmed imports from inferred relationships.
          </p>
        </div>
        <div className="dl-card dl-card-3d">
          <div className="dl-badge dl-badge-accent" style={{ display: "inline-block", marginBottom: 8 }}>
            02 · FEATURE LAB
          </div>
          <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>Approval-Gated Planning</h3>
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--dl-text-muted)" }}>
            Compare implementation approaches, inspect blast radius, and stage diffs safely.
          </p>
        </div>
        <div className="dl-card dl-card-3d">
          <div className="dl-badge dl-badge-accent" style={{ display: "inline-block", marginBottom: 8 }}>
            03 · SECURITY &amp; DEBUG
          </div>
          <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>Evidence-Backed Forensics</h3>
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--dl-text-muted)" }}>
            Redacted secret scanning, traceback frame mapping, and live telemetry logs.
          </p>
        </div>
      </section>
    </div>
  );
}
