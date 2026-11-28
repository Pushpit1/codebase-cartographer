"use client";

import { useEffect, useMemo, useState, CSSProperties } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Command,
  Cpu,
  FlaskConical,
  GitBranch,
  LayoutGrid,
  Menu,
  Network,
  Search,
  ShieldAlert,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { ArchitectureGraphPreview } from "./ArchitectureGraphPreview";
import { Canvas3DStage } from "./Canvas3DStage";
import { PublicLandingStage } from "./PublicLandingStage";
import { DESIGN_PRESETS_30, DesignPreset, PresetCategory } from "./presets30";
import {
  SAMPLE_FEATURE_LAB,
  SAMPLE_FINDINGS,
  SAMPLE_JOBS,
  SAMPLE_NODES,
  SAMPLE_REPO,
  SampleNode,
} from "./sampleData";
import "./design-lab.css";

type NavSection = "overview" | "architecture" | "feature-lab" | "security" | "jobs";
type LabViewMode = "gallery" | "preview";
type PreviewStage = "landing" | "worklab";

const CATEGORIES: Array<"All 30" | PresetCategory> = [
  "All 30",
  "3D Spatial",
  "Command",
  "Terminal HUD",
  "Editorial",
  "Aurora Motion",
  "Bento & Grid",
];

function presetCssVars(p: DesignPreset): CSSProperties {
  return {
    "--dl-bg": p.bg,
    "--dl-bg-elevated": p.bgElevated,
    "--dl-bg-card": p.bgCard,
    "--dl-border": p.border,
    "--dl-border-strong": p.borderStrong,
    "--dl-text": p.text,
    "--dl-text-muted": p.textMuted,
    "--dl-accent": p.accent,
    "--dl-accent-soft": `${p.accent}24`,
    "--dl-accent2-soft": `${p.accentSecondary}24`,
    "--dl-radius": p.radius,
  } as CSSProperties;
}

export function DesignLabShell() {
  const [viewMode, setViewMode] = useState<LabViewMode>("gallery");
  const [previewStage, setPreviewStage] = useState<PreviewStage>("landing");
  const [selectedCategory, setSelectedCategory] = useState<"All 30" | PresetCategory>("All 30");
  const [searchTerm, setSearchTerm] = useState("");
  const [activePreset, setActivePreset] = useState<DesignPreset>(DESIGN_PRESETS_30[0]);

  const [section, setSection] = useState<NavSection>("overview");
  const [selectedNode, setSelectedNode] = useState<SampleNode>(SAMPLE_NODES[2]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedApproach, setSelectedApproach] = useState(0);
  const [worktreeApproved, setWorktreeApproved] = useState(false);

  const filteredPresets = useMemo(() => {
    return DESIGN_PRESETS_30.filter((p) => {
      const catOk = selectedCategory === "All 30" || p.category === selectedCategory;
      const q = searchTerm.trim().toLowerCase();
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.landingLayout.toLowerCase().includes(q) ||
        p.inspiration.toLowerCase().includes(q) ||
        p.engine3d.toLowerCase().includes(q) ||
        p.num.includes(q);
      return catOk && qOk;
    });
  }, [selectedCategory, searchTerm]);

  const paletteItems = useMemo(() => {
    const navActions = [
      { id: "nav-overview", label: "Go to Overview", hint: "G O", run: () => setSection("overview") },
      { id: "nav-arch", label: "Go to 3D Architecture", hint: "G A", run: () => setSection("architecture") },
      { id: "nav-lab", label: "Open Feature Lab", hint: "G F", run: () => setSection("feature-lab") },
      { id: "nav-sec", label: "Inspect Security & Quality", hint: "G S", run: () => setSection("security") },
      { id: "nav-jobs", label: "View Jobs & Logs", hint: "G J", run: () => setSection("jobs") },
    ];
    const nodeActions = SAMPLE_NODES.map((n) => ({
      id: `node-${n.id}`,
      label: `Inspect ${n.path}`,
      hint: `risk ${n.riskScore}`,
      run: () => {
        setSelectedNode(n);
        setSection("architecture");
      },
    }));
    const all = [...navActions, ...nodeActions];
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter((item) => item.label.toLowerCase().includes(q));
  }, [paletteQuery]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        setPaletteIndex(0);
        return;
      }
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setMobileNavOpen(false);
        return;
      }
      if (paletteOpen) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setPaletteIndex((i) => (paletteItems.length ? (i + 1) % paletteItems.length : 0));
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setPaletteIndex((i) =>
            paletteItems.length ? (i - 1 + paletteItems.length) % paletteItems.length : 0
          );
        } else if (e.key === "Enter" && paletteItems[paletteIndex]) {
          e.preventDefault();
          paletteItems[paletteIndex].run();
          setPaletteOpen(false);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paletteOpen, paletteItems, paletteIndex]);

  const openPresetPreview = (preset: DesignPreset) => {
    setActivePreset(preset);
    setPreviewStage("landing");
    setViewMode("preview");
  };

  return (
    <div className="dl-root">
      {/* Top Bar */}
      <header className="dl-switcher-bar">
        <div className="dl-switcher-left">
          <Link
            href="/"
            className="dl-concept-btn"
            style={{ textDecoration: "none" }}
            title="Return to main production app"
          >
            <ArrowLeft size={13} />
            <span>Main App</span>
          </Link>
          <span className="dl-demo-pill">30 Interactive 3D &amp; Animated Previews</span>
          <span style={{ fontSize: 12, color: "#a1a1aa" }}>
            Active:{" "}
            <strong style={{ color: "#fafafa" }}>
              {activePreset.num} · {activePreset.name}
            </strong>{" "}
            ({activePreset.inspiration} · {activePreset.engine3d})
          </span>
        </div>

        <div className="dl-concept-tabs">
          <button
            type="button"
            className={`dl-concept-btn ${viewMode === "gallery" ? "active" : ""}`}
            onClick={() => setViewMode("gallery")}
          >
            <LayoutGrid size={13} />
            <span>All 30 Gallery</span>
          </button>
          <button
            type="button"
            className={`dl-concept-btn ${viewMode === "preview" ? "active" : ""}`}
            onClick={() => setViewMode("preview")}
          >
            <Sparkles size={13} />
            <span>Live 3D Preview ({activePreset.num})</span>
          </button>
        </div>
      </header>

      {/* GALLERY MODE: 30 Live 3D Canvas Cards */}
      {viewMode === "gallery" && (
        <div className="dl-gallery-wrap">
          <div className="dl-gallery-toolbar">
            <div className="dl-filter-pills" role="tablist" aria-label="Design categories">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === cat}
                  className={`dl-concept-btn ${selectedCategory === cat ? "active" : ""}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <input
              type="search"
              placeholder="Filter 30 websites, 3D engines, layouts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: "1px solid rgba(255,255,255,0.14)",
                background: "#11131a",
                color: "#fafafa",
                fontSize: 12.5,
                minWidth: 250,
              }}
            />
          </div>

          <div className="dl-gallery-grid">
            {filteredPresets.map((preset) => {
              const isSelected = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`dl-preset-card ${isSelected ? "selected" : ""}`}
                  onClick={() => openPresetPreview(preset)}
                >
                  <div
                    className="dl-mini-stage"
                    style={{
                      background: preset.bg,
                      color: preset.text,
                      padding: 0,
                      height: 152,
                    }}
                  >
                    <Canvas3DStage
                      engine={preset.engine3d}
                      accent={preset.accent}
                      accentSecondary={preset.accentSecondary}
                      textColor={preset.text}
                      height={152}
                    />
                    <div
                      style={{
                        position: "absolute",
                        top: 10,
                        left: 10,
                        right: 10,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: 10,
                        fontFamily: "monospace",
                        pointerEvents: "none",
                      }}
                    >
                      <span
                        style={{
                          padding: "2px 6px",
                          borderRadius: 4,
                          background: "rgba(0,0,0,0.55)",
                          color: preset.accent,
                          fontWeight: 700,
                        }}
                      >
                        #{preset.num} · {preset.inspiration}
                      </span>
                      {preset.recommended && (
                        <span
                          style={{
                            padding: "2px 6px",
                            borderRadius: 4,
                            background: `${preset.accent}28`,
                            border: `1px solid ${preset.accent}`,
                            color: preset.accent,
                            fontSize: 9.5,
                          }}
                        >
                          TOP PICK
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="dl-preset-meta">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        color: "#fafafa",
                        fontWeight: 600,
                        fontSize: 13.5,
                      }}
                    >
                      <span>{preset.name}</span>
                      <span style={{ fontSize: 11, color: preset.accent }}>Launch 3D →</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "#a1a1aa", lineHeight: 1.4 }}>
                      {preset.tagline}
                    </div>
                    <div
                      style={{
                        fontSize: 10.5,
                        fontFamily: "monospace",
                        color: "#71717a",
                        marginTop: 2,
                      }}
                    >
                      3D: {preset.engine3d} · {preset.category}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* LIVE 3D PREVIEW MODE: Stage 1 (Public 3D Website) -> Stage 2 (Worklab) */}
      {viewMode === "preview" && previewStage === "landing" && (
        <div
          className={`dl-shell dl-fx-${activePreset.fx}`}
          style={presetCssVars(activePreset)}
        >
          <PublicLandingStage
            preset={activePreset}
            onBackToGallery={() => setViewMode("gallery")}
            onLaunchWorklab={(initialSection) => {
              if (initialSection) setSection(initialSection);
              setPreviewStage("worklab");
            }}
          />
        </div>
      )}

      {viewMode === "preview" && previewStage === "worklab" && (
        <div
          className={`dl-shell dl-fx-${activePreset.fx}`}
          style={presetCssVars(activePreset)}
        >
          {/* Concept Topbar */}
          <div className="dl-topbar">
            <div className="dl-topbar-group">
              <button
                type="button"
                className="dl-badge dl-mobile-nav-btn"
                onClick={() => setMobileNavOpen((o) => !o)}
                aria-label="Toggle navigation"
              >
                <Menu size={14} />
              </button>
              <div className="dl-brand">
                <Sparkles size={15} style={{ color: activePreset.accent }} />
                <span>{activePreset.name}</span>
              </div>
              <div className="dl-repo-pill">
                <GitBranch size={12} />
                <span>{SAMPLE_REPO.name}</span>
                <span style={{ color: "var(--dl-text-muted)" }}>@{SAMPLE_REPO.branch}</span>
              </div>
            </div>

            <button
              type="button"
              className="dl-cmd-trigger"
              onClick={() => {
                setPaletteOpen(true);
                setPaletteIndex(0);
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Search size={13} />
                <span>Search files, symbols, or run command...</span>
              </span>
              <span className="dl-kbd">⌘K</span>
            </button>

            <div className="dl-topbar-group">
              <button
                type="button"
                className="dl-badge"
                style={{ cursor: "pointer" }}
                onClick={() => setPreviewStage("landing")}
              >
                ← Public Website
              </button>
              <button
                type="button"
                className="dl-badge dl-badge-accent"
                style={{ cursor: "pointer" }}
                onClick={() => setViewMode("gallery")}
              >
                All 30 ({activePreset.num}/30)
              </button>
            </div>
          </div>

          {/* 3-Pane Workspace */}
          <div className="dl-body">
            <aside className={`dl-sidebar ${mobileNavOpen ? "open" : ""}`}>
              <div className="dl-nav-section-title">Workspace</div>
              {(
                [
                  { id: "overview", label: "Overview", icon: Cpu },
                  { id: "architecture", label: "3D Architecture", icon: Network },
                  { id: "feature-lab", label: "Feature Lab", icon: FlaskConical },
                  { id: "security", label: "Security & Quality", icon: ShieldAlert },
                  { id: "jobs", label: "Jobs & Logs", icon: Activity },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`dl-nav-btn ${section === item.id ? "active" : ""}`}
                    onClick={() => {
                      setSection(item.id);
                      setMobileNavOpen(false);
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Icon size={14} />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}

              <div className="dl-nav-section-title" style={{ marginTop: 12 }}>
                Key Modules
              </div>
              {SAMPLE_NODES.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  className={`dl-nav-btn ${selectedNode.id === node.id ? "active" : ""}`}
                  onClick={() => {
                    setSelectedNode(node);
                    setMobileNavOpen(false);
                  }}
                >
                  <span
                    style={{
                      fontFamily: "monospace",
                      fontSize: 11.5,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {node.label}
                  </span>
                  <span className="dl-badge">{node.riskScore}</span>
                </button>
              ))}
            </aside>

            <main className="dl-main">
              {section === "overview" && (
                <>
                  {/* Distinct Hero / 3D Canvas by Layout Archetype */}
                  <div
                    className="dl-card dl-card-3d"
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        activePreset.landingLayout === "split-hud" ||
                        activePreset.landingLayout === "editorial-brutalist"
                          ? "1.1fr 1fr"
                          : "1fr",
                      gap: 14,
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div className="dl-badge dl-badge-accent" style={{ display: "inline-block", marginBottom: 8 }}>
                        {activePreset.inspiration.toUpperCase()} · {activePreset.engine3d.toUpperCase()}
                      </div>
                      <h2 style={{ margin: "0 0 6px", fontSize: 20, letterSpacing: "-0.02em" }}>
                        Understand any codebase in 3D space.
                      </h2>
                      <p style={{ margin: 0, fontSize: 12.5, color: "var(--dl-text-muted)" }}>
                        {activePreset.tagline}. Drag or hover the live 3D engine to explore repository topology.
                      </p>
                    </div>
                    <div
                      style={{
                        borderRadius: "var(--dl-radius)",
                        border: "1px solid var(--dl-border)",
                        background: "var(--dl-bg)",
                        overflow: "hidden",
                      }}
                    >
                      <Canvas3DStage
                        engine={activePreset.engine3d}
                        accent={activePreset.accent}
                        accentSecondary={activePreset.accentSecondary}
                        textColor={activePreset.text}
                        height={180}
                      />
                    </div>
                  </div>

                  <div className="dl-metrics-grid">
                    <div className="dl-card dl-card-3d">
                      <div className="dl-metric-label">Indexed Files</div>
                      <div className="dl-metric-value">{SAMPLE_REPO.filesCount}</div>
                    </div>
                    <div className="dl-card dl-card-3d">
                      <div className="dl-metric-label">AST Symbols</div>
                      <div className="dl-metric-value">{SAMPLE_REPO.symbolsCount}</div>
                    </div>
                    <div className="dl-card dl-card-3d">
                      <div className="dl-metric-label">Avg Risk Score</div>
                      <div className="dl-metric-value">{SAMPLE_REPO.avgRiskScore}</div>
                    </div>
                    <div className="dl-card dl-card-3d">
                      <div className="dl-metric-label">Test Coverage</div>
                      <div className="dl-metric-value">{SAMPLE_REPO.testCoverage}</div>
                    </div>
                  </div>

                  <ArchitectureGraphPreview
                    preset={activePreset}
                    selectedNodeId={selectedNode.id}
                    onSelectNode={setSelectedNode}
                  />
                </>
              )}

              {section === "architecture" && (
                <ArchitectureGraphPreview
                  preset={activePreset}
                  selectedNodeId={selectedNode.id}
                  onSelectNode={setSelectedNode}
                />
              )}

              {section === "feature-lab" && (
                <div className="dl-card" style={{ display: "grid", gap: 14 }}>
                  <div className="dl-section-header" style={{ marginBottom: 0 }}>
                    <div className="dl-section-title">
                      <FlaskConical size={15} />
                      <span>Feature Lab — Change Planner</span>
                    </div>
                    <span className="dl-badge dl-badge-accent">{SAMPLE_FEATURE_LAB.confidence}</span>
                  </div>

                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "var(--dl-radius)",
                      border: "1px solid var(--dl-border)",
                      background: "var(--dl-bg)",
                      fontFamily: "monospace",
                      fontSize: 12.5,
                    }}
                  >
                    Prompt: &ldquo;{SAMPLE_FEATURE_LAB.prompt}&rdquo;
                  </div>

                  <div style={{ display: "grid", gap: 8 }}>
                    {SAMPLE_FEATURE_LAB.approaches.map((app, idx) => (
                      <button
                        key={app.name}
                        type="button"
                        onClick={() => setSelectedApproach(idx)}
                        className="dl-card"
                        style={{
                          textAlign: "left",
                          cursor: "pointer",
                          borderColor:
                            selectedApproach === idx
                              ? "var(--dl-border-strong)"
                              : "var(--dl-border)",
                          background:
                            selectedApproach === idx ? "var(--dl-accent-soft)" : "var(--dl-bg)",
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: 12.5, marginBottom: 4 }}>
                          {app.name}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--dl-text-muted)" }}>
                          + {app.pros} | - {app.cons}
                        </div>
                      </button>
                    ))}
                  </div>

                  <pre
                    style={{
                      margin: 0,
                      padding: 12,
                      borderRadius: "var(--dl-radius)",
                      border: "1px solid var(--dl-border)",
                      background: "#050608",
                      fontFamily: "monospace",
                      fontSize: 11.5,
                      overflowX: "auto",
                      color: "#cbd5e1",
                    }}
                  >
                    {SAMPLE_FEATURE_LAB.sampleDiff}
                  </pre>

                  <button
                    type="button"
                    className="dl-concept-btn active"
                    onClick={() => setWorktreeApproved((v) => !v)}
                  >
                    <CheckCircle2 size={14} />
                    <span>
                      {worktreeApproved
                        ? "Worktree Created (feat/stripe-breaker)"
                        : "Approve & Stage in Isolated Worktree"}
                    </span>
                  </button>
                </div>
              )}

              {section === "security" && (
                <div className="dl-card" style={{ display: "grid", gap: 10 }}>
                  <div className="dl-section-header" style={{ marginBottom: 0 }}>
                    <span className="dl-section-title">Security &amp; Quality Findings</span>
                    <span className="dl-badge">3 verified · 0 raw secrets exposed</span>
                  </div>
                  {SAMPLE_FINDINGS.map((f) => (
                    <div
                      key={f.id}
                      style={{
                        padding: 12,
                        borderRadius: "var(--dl-radius)",
                        border: "1px solid var(--dl-border)",
                        background: "var(--dl-bg)",
                        display: "grid",
                        gap: 4,
                      }}
                    >
                      <strong style={{ fontSize: 12.5 }}>
                        [{f.severity}] {f.title}
                      </strong>
                      <div style={{ fontFamily: "monospace", fontSize: 11.5, color: "var(--dl-accent)" }}>
                        {f.file}:{f.line} ({f.category})
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--dl-text-muted)" }}>
                        Remediation: {f.remediation}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {section === "jobs" && (
                <div className="dl-card" style={{ display: "grid", gap: 8 }}>
                  <div className="dl-section-header" style={{ marginBottom: 0 }}>
                    <span className="dl-section-title">Pipeline Jobs &amp; Telemetry</span>
                    <span className="dl-badge">Sample Run</span>
                  </div>
                  {SAMPLE_JOBS.map((job) => (
                    <div
                      key={job.id}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "var(--dl-radius)",
                        border: "1px solid var(--dl-border)",
                        background: "var(--dl-bg)",
                        fontFamily: "monospace",
                        fontSize: 11.5,
                      }}
                    >
                      <div>
                        [{job.status.toUpperCase()}] {job.name} ({job.duration})
                      </div>
                      <div style={{ color: "var(--dl-text-muted)" }}>{job.detail}</div>
                    </div>
                  ))}
                </div>
              )}
            </main>

            <aside className="dl-inspector">
              <div className="dl-section-header" style={{ marginBottom: 0 }}>
                <span className="dl-section-title">Contextual Inspector</span>
                <span className="dl-badge dl-badge-accent">{selectedNode.layer.toUpperCase()}</span>
              </div>
              <div className="dl-card" style={{ background: "var(--dl-bg)" }}>
                <div style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 600 }}>
                  {selectedNode.path}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--dl-text-muted)", marginTop: 6 }}>
                  {selectedNode.notes}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div className="dl-card" style={{ background: "var(--dl-bg)", padding: 10 }}>
                  <div className="dl-metric-label">Risk Score</div>
                  <div className="dl-metric-value" style={{ fontSize: 16 }}>
                    {selectedNode.riskScore}/100
                  </div>
                </div>
                <div className="dl-card" style={{ background: "var(--dl-bg)", padding: 10 }}>
                  <div className="dl-metric-label">Fan-In / Out</div>
                  <div className="dl-metric-value" style={{ fontSize: 16 }}>
                    {selectedNode.fanIn} / {selectedNode.fanOut}
                  </div>
                </div>
              </div>
            </aside>
          </div>

          <div className="dl-bottom-drawer">
            <div style={{ color: activePreset.accent, display: "flex", alignItems: "center", gap: 6 }}>
              <Terminal size={12} />
              <span>
                Preset #{activePreset.num} ({activePreset.name}) · Say &ldquo;Use #{activePreset.num} {activePreset.name}&rdquo; to apply this to the main website.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Command Palette */}
      {paletteOpen && (
        <div className="dl-modal-backdrop" onClick={() => setPaletteOpen(false)}>
          <div
            className="dl-modal"
            style={presetCssVars(activePreset)}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", paddingRight: 12 }}>
              <input
                autoFocus
                className="dl-modal-input"
                placeholder="Type a command or file path..."
                value={paletteQuery}
                onChange={(e) => {
                  setPaletteQuery(e.target.value);
                  setPaletteIndex(0);
                }}
              />
              <button
                type="button"
                className="dl-badge"
                onClick={() => setPaletteOpen(false)}
                style={{ cursor: "pointer" }}
              >
                <X size={12} />
              </button>
            </div>
            <div style={{ maxHeight: 300, overflowY: "auto", padding: 8, display: "grid", gap: 4 }}>
              {paletteItems.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.run();
                    setPaletteOpen(false);
                  }}
                  className={`dl-nav-btn ${idx === paletteIndex ? "active" : ""}`}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <Command size={13} />
                    <span>{item.label}</span>
                  </span>
                  <span className="dl-kbd">{item.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
