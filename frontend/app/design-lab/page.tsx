"use client";

import {
  Activity, ArrowRight, ArrowUpRight, Boxes, Braces, Check, ChevronDown, ChevronRight,
  CircleDot, Clock3, Command, Database, FileCode2, GitBranch, GitFork, Layers, Network,
  PanelRightOpen, Search, Shield, Sparkles, X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import styles from "./design-lab.module.css";

type ConceptId = "command" | "studio" | "terminal";
type ViewId = "overview" | "architecture" | "feature-lab" | "activity";

const concepts: {
  id: ConceptId;
  letter: string;
  name: string;
  description: string;
  signal: string;
}[] = [
  {
    id: "command",
    letter: "A",
    name: "Cartographer Command",
    description: "Precise, keyboard-first, and calm.",
    signal: "Recommended",
  },
  {
    id: "studio",
    letter: "B",
    name: "Cartographer Studio",
    description: "A spacious canvas for architecture work.",
    signal: "Visual",
  },
  {
    id: "terminal",
    letter: "C",
    name: "Cartographer Terminal",
    description: "Dense, technical, and inspection-led.",
    signal: "Technical",
  },
];

const views: { id: ViewId; label: string; icon: typeof Boxes; shortcut: string }[] = [
  { id: "overview", label: "Overview", icon: Boxes, shortcut: "G O" },
  { id: "architecture", label: "Architecture", icon: Network, shortcut: "G A" },
  { id: "feature-lab", label: "Feature Lab", icon: Sparkles, shortcut: "G F" },
  { id: "activity", label: "Activity", icon: Activity, shortcut: "G L" },
];

const sampleNodes = [
  { id: "web", label: "Web client", path: "apps/web/src/api.ts", kind: "TypeScript", x: 70, y: 145, inbound: 0, outbound: 2 },
  { id: "api", label: "Payments API", path: "services/api/routes/payments.py", kind: "Python", x: 220, y: 145, inbound: 1, outbound: 3 },
  { id: "identity", label: "Identity", path: "services/auth/session.py", kind: "Python", x: 385, y: 58, inbound: 2, outbound: 1 },
  { id: "ledger", label: "Ledger service", path: "services/ledger/service.py", kind: "Python", x: 385, y: 158, inbound: 2, outbound: 2 },
  { id: "postgres", label: "PostgreSQL", path: "packages/db/ledger.sql", kind: "SQL", x: 550, y: 158, inbound: 2, outbound: 0 },
  { id: "worker", label: "Reconcile worker", path: "services/jobs/reconcile.py", kind: "Python", x: 550, y: 245, inbound: 1, outbound: 1 },
] as const;

const sampleEdges = [
  { id: "web-api", from: "web", to: "api", path: "M115 145 C150 145 155 145 185 145" },
  { id: "api-identity", from: "api", to: "identity", path: "M263 130 C300 95 330 75 350 66" },
  { id: "api-ledger", from: "api", to: "ledger", path: "M263 150 C300 153 325 157 350 158" },
  { id: "ledger-db", from: "ledger", to: "postgres", path: "M422 158 C460 158 475 158 514 158" },
  { id: "ledger-worker", from: "ledger", to: "worker", path: "M415 178 C450 208 475 228 516 241" },
  { id: "worker-db", from: "worker", to: "postgres", path: "M535 222 C535 204 535 190 535 180" },
] as const;

const sampleCommands = [
  { view: "overview" as const, label: "Open repository overview", hint: "Repository snapshot" },
  { view: "architecture" as const, label: "Explore architecture", hint: "Imports and relationships" },
  { view: "feature-lab" as const, label: "Open Feature Lab", hint: "Plan a change" },
  { view: "activity" as const, label: "Review activity", hint: "Sample analysis history" },
];

function DependencyMap({
  concept,
  selectedNode,
  onSelect,
  filter,
  compact = false,
}: {
  concept: ConceptId;
  selectedNode: string;
  onSelect: (nodeId: string) => void;
  filter: string;
  compact?: boolean;
}) {
  const visibleNodes = sampleNodes.filter((node) =>
    `${node.label} ${node.path}`.toLowerCase().includes(filter.toLowerCase()),
  );
  const visibleNodeIds = new Set(visibleNodes.map((node) => node.id));

  return (
    <div
      className={`${styles.graphCanvas} ${compact ? styles.graphCompact : ""}`}
      role="group"
      aria-label="Sample repository dependency graph"
    >
      <svg className={styles.graphSvg} viewBox="0 0 640 300" role="img"
        aria-label="Demo import relationships between the web client, API, services, worker, and database">
        <defs>
          <pattern id={`grid-${concept}`} width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M 22 0 L 0 0 0 22" fill="none" className={styles.graphGrid} />
          </pattern>
          <marker id={`arrow-${concept}`} viewBox="0 0 8 8" refX="7" refY="4"
            markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L8 4 L0 8" className={styles.graphArrow} />
          </marker>
        </defs>
        <rect width="640" height="300" fill={`url(#grid-${concept})`} />
        {sampleEdges.filter((edge) => visibleNodeIds.has(edge.from) && visibleNodeIds.has(edge.to))
          .map((edge) => (
            <path key={edge.id} d={edge.path}
              className={`${styles.graphEdge} ${edge.from === selectedNode || edge.to === selectedNode ? styles.edgeActive : ""}`}
              markerEnd={`url(#arrow-${concept})`} />
          ))}
      </svg>
      {visibleNodes.map((node) => (
        <button
          key={node.id}
          type="button"
          className={`${styles.graphNode} ${selectedNode === node.id ? styles.graphNodeSelected : ""}`}
          style={{ left: `${node.x / 6.4}%`, top: `${node.y / 3}%` }}
          aria-pressed={selectedNode === node.id}
          onClick={() => onSelect(node.id)}
        >
          <span className={styles.nodeIcon}><Braces size={13} /></span>
          <span className={styles.nodeCopy}><b>{node.label}</b><small>{node.kind}</small></span>
          <CircleDot size={11} className={styles.nodeDot} />
        </button>
      ))}
      {!visibleNodes.length && <div className={styles.graphEmpty}>No sample nodes match this filter.</div>}
    </div>
  );
}

function PanelHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
  return (
    <div className={styles.panelHeading}>
      <div><span className={styles.eyebrow}>{eyebrow}</span><h3>{title}</h3></div>
      {action}
    </div>
  );
}

export default function DesignLabPage() {
  const [concept, setConcept] = useState<ConceptId>("command");
  const [view, setView] = useState<ViewId>("overview");
  const [selectedNode, setSelectedNode] = useState("api");
  const [graphFilter, setGraphFilter] = useState("");
  const [featureRequest, setFeatureRequest] = useState("Add idempotency keys to payment creation.");
  const [previewReady, setPreviewReady] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [selectedCommand, setSelectedCommand] = useState(0);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const paletteInput = useRef<HTMLInputElement>(null);

  const activeConcept = concepts.find((item) => item.id === concept) ?? concepts[0];
  const activeView = views.find((item) => item.id === view) ?? views[0];
  const currentNode = sampleNodes.find((item) => item.id === selectedNode) ?? sampleNodes[1];
  const commands = useMemo(() => sampleCommands.filter((command) =>
    `${command.label} ${command.hint}`.toLowerCase().includes(commandQuery.toLowerCase()),
  ), [commandQuery]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        const target = event.target;
        if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) return;
        event.preventDefault();
        setPaletteOpen((open) => !open);
        setCommandQuery("");
        setSelectedCommand(0);
        return;
      }
      if (!paletteOpen) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setPaletteOpen(false);
      } else if (event.key === "ArrowDown" && commands.length) {
        event.preventDefault();
        setSelectedCommand((index) => (index + 1) % commands.length);
      } else if (event.key === "ArrowUp" && commands.length) {
        event.preventDefault();
        setSelectedCommand((index) => (index - 1 + commands.length) % commands.length);
      } else if (event.key === "Enter" && commands.length) {
        event.preventDefault();
        setView(commands[selectedCommand]?.view ?? commands[0].view);
        setPaletteOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commands, paletteOpen, selectedCommand]);

  useEffect(() => {
    if (paletteOpen) paletteInput.current?.focus();
  }, [paletteOpen]);

  function showView(nextView: ViewId) {
    setView(nextView);
    setPreviewReady(false);
  }

  function generatePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (featureRequest.trim().length >= 8) setPreviewReady(true);
  }

  return (
    <main className={styles.designLab}>
      <header className={styles.labHeader}>
        <Link className={styles.backLink} href="/" aria-label="Return to the current workspace">
          <ChevronLeftIcon /> <span>Current workspace</span>
        </Link>
        <div className={styles.labIntro}>
          <span className={styles.eyebrow}>PRODUCT DESIGN EXPLORATION</span>
          <h1>Choose how Cartographer should feel.</h1>
          <p>Compare three working interface directions before the main workspace changes.</p>
        </div>
        <span className={styles.previewOnly}><CircleDot size={11} /> PREVIEW ONLY</span>
      </header>

      <div className={styles.conceptPicker} role="group" aria-label="Choose a design concept">
        {concepts.map((item) => (
          <button key={item.id} type="button"
            className={`${styles.conceptOption} ${concept === item.id ? styles.conceptActive : ""}`}
            aria-pressed={concept === item.id} onClick={() => setConcept(item.id)}>
            <span className={styles.conceptLetter}>{item.letter}</span>
            <span className={styles.conceptCopy}><b>{item.name}</b><small>{item.description}</small></span>
            <span className={styles.conceptSignal}>{item.signal}</span>
          </button>
        ))}
      </div>

      <section className={`${styles.preview} ${styles[`theme-${concept}`]}`}
        aria-label={`${activeConcept.name} interface preview`} data-concept={concept}>
        <div className={styles.demoBanner}>
          <span><CircleDot size={12} /> DEMO REPOSITORY · SYNTHETIC SAMPLE DATA</span>
          <span>Not connected to a real scan or account</span>
        </div>
        <div className={styles.appShell}>
          <aside className={styles.sidebar}>
            <Link className={styles.brand} href="/" aria-label="Codebase Cartographer">
              <span className={styles.brandMark}><Network size={17} /></span>
              <span><b>cartographer</b><small>ENGINEERING WORKSPACE</small></span>
            </Link>
            <button type="button" className={styles.repoSelect} onClick={() => showView("overview")}>
              <span className={styles.repoAvatar}><Layers size={14} /></span>
              <span><small>SAMPLE WORKSPACE</small><b>acme / payments-api</b></span>
              <ChevronDown size={14} />
            </button>
            <nav className={styles.sideNav} aria-label="Preview navigation">
              <span className={styles.navCaption}>WORKSPACE</span>
              {views.map(({ id, label, icon: Icon, shortcut }) => (
                <button key={id} type="button" className={`${styles.navItem} ${view === id ? styles.navActive : ""}`}
                  aria-current={view === id ? "page" : undefined} onClick={() => showView(id)}>
                  <Icon size={15} /><span>{label}</span><kbd>{shortcut}</kbd>
                </button>
              ))}
            </nav>
            <div className={styles.sidebarBottom}>
              <div className={styles.scanState}><span /><span>Sample scan</span><b>DEMO</b></div>
              <div className={styles.profile}><span>AC</span><div><b>Alex Chen</b><small>Preview identity</small></div><ChevronDown size={13} /></div>
            </div>
          </aside>

          <div className={styles.mainPane}>
            <header className={styles.topbar}>
              <div className={styles.breadcrumb}><span>payments-api</span><ChevronRight size={13} /><b>{activeView.label}</b></div>
              <button type="button" className={styles.commandButton} onClick={() => {
                setCommandQuery(""); setSelectedCommand(0); setPaletteOpen(true);
              }}>
                <Search size={14} /><span>Search or jump to…</span><kbd>⌘ K</kbd>
              </button>
              <button type="button" className={styles.topIcon} aria-label="Open command palette"
                onClick={() => { setCommandQuery(""); setSelectedCommand(0); setPaletteOpen(true); }}>
                <Command size={15} />
              </button>
              <button type="button" className={styles.inspectorToggle}
                aria-expanded={inspectorOpen} onClick={() => setInspectorOpen((open) => !open)}>
                <PanelRightOpen size={13} /><span>Context</span>
              </button>
            </header>

            <div className={styles.content}>
              {view === "overview" && (
                <>
                  <div className={styles.pageTitle}>
                    <div><span className={styles.eyebrow}><span className={styles.statusDot} /> REPOSITORY SNAPSHOT · DEMO</span>
                      <h2>Payments API</h2><p>A sample engineering workspace to compare information hierarchy and interaction.</p></div>
                    <button type="button" className={styles.primaryButton} onClick={() => showView("architecture")}>
                      <Network size={14} /> Explore architecture
                    </button>
                  </div>
                  <div className={styles.metrics} aria-label="Synthetic sample metrics">
                    <div className={styles.metric}><span>INDEXED FILES <FileCode2 size={13} /></span><b>128</b><small>sample snapshot</small></div>
                    <div className={styles.metric}><span>IMPORT LINKS <GitFork size={13} /></span><b>386</b><small>static relationships</small></div>
                    <div className={styles.metric}><span>TEST FILES <Check size={13} /></span><b>12</b><small>sample repository</small></div>
                    <div className={styles.metric}><span>REVIEW SIGNALS <Shield size={13} /></span><b>04</b><small>not audit results</small></div>
                  </div>
                  <div className={styles.overviewGrid}>
                    <section className={`${styles.panel} ${styles.mapPanel}`}>
                      <PanelHeading eyebrow="SAMPLE IMPORT MAP" title="Architecture at a glance"
                        action={<button type="button" className={styles.textAction} onClick={() => showView("architecture")}>Open map <ArrowUpRight size={13} /></button>} />
                      <DependencyMap concept={concept} selectedNode={selectedNode} onSelect={setSelectedNode}
                        filter="" compact />
                      <p className={styles.mapNote}>Edges are illustrative demo data, not extracted facts.</p>
                    </section>
                    <section className={styles.panel}>
                      <PanelHeading eyebrow="DEMO SNAPSHOT" title="Areas to inspect" />
                      <div className={styles.inspectList}>
                        {[
                          { id: "api", title: "Payment request path", detail: "API → ledger → database", icon: GitBranch },
                          { id: "identity", title: "Session validation", detail: "Identity module · 2 dependents", icon: Shield },
                          { id: "worker", title: "Reconciliation worker", detail: "Background processing path", icon: Activity },
                        ].map(({ id, title, detail, icon: Icon }) => (
                          <button key={id} type="button" onClick={() => { setSelectedNode(id); showView("architecture"); }}>
                            <span className={styles.listIcon}><Icon size={14} /></span>
                            <span><b>{title}</b><small>{detail}</small></span><ArrowRight size={13} />
                          </button>
                        ))}
                      </div>
                      <div className={styles.noteCard}><Clock3 size={14} /><span>All counts and signals in this preview are synthetic.</span></div>
                    </section>
                  </div>
                </>
              )}

              {view === "architecture" && (
                <>
                  <div className={styles.pageTitle}>
                    <div><span className={styles.eyebrow}>DEPENDENCY EXPLORER · DEMO GRAPH</span>
                      <h2>Architecture map</h2><p>Choose a node to inspect its sample relationships.</p></div>
                    <button type="button" className={styles.secondaryButton} onClick={() => {
                      setGraphFilter(""); setSelectedNode("api");
                    }}>Reset map</button>
                  </div>
                  <section className={`${styles.panel} ${styles.architecturePanel}`}>
                    <PanelHeading eyebrow="SYNTHETIC IMPORT RELATIONSHIPS" title="Payments service map"
                      action={<label className={styles.graphSearch}><Search size={13} />
                        <input aria-label="Filter sample graph nodes" value={graphFilter}
                          onChange={(event) => setGraphFilter(event.target.value)} placeholder="Filter nodes…" />
                      </label>} />
                    <DependencyMap concept={concept} selectedNode={selectedNode} onSelect={setSelectedNode}
                      filter={graphFilter} />
                    <div className={styles.graphLegend}>
                      <span><i className={styles.legendEdge} /> Sample import</span>
                      <span><i className={styles.legendSelected} /> Selected node</span>
                      <span>Dynamic/runtime links unknown</span>
                    </div>
                  </section>
                  <section className={`${styles.panel} ${styles.relationshipPanel}`}>
                    <PanelHeading eyebrow="SAMPLE SOURCE EVIDENCE" title="Relationship details" />
                    <div className={styles.relationshipRow}>
                      <code>services/api/routes/payments.py:42</code><ArrowRight size={13} />
                      <code>services/ledger/service.py:18</code><span>static import · illustrative</span>
                    </div>
                  </section>
                </>
              )}

              {view === "feature-lab" && (
                <>
                  <div className={styles.pageTitle}>
                    <div><span className={styles.eyebrow}>CHANGE PLANNING · DEMO WORKFLOW</span>
                      <h2>Feature Lab</h2><p>Preview how a request and its evidence could be presented.</p></div>
                    <span className={styles.previewPill}><Sparkles size={12} /> NO CHANGES APPLIED</span>
                  </div>
                  <div className={styles.featureLayout}>
                    <form className={`${styles.panel} ${styles.featureForm}`} onSubmit={generatePreview}>
                      <PanelHeading eyebrow="SAMPLE REQUEST" title="What are you proposing to change?" />
                      <textarea aria-label="Sample feature request" value={featureRequest}
                        onChange={(event) => { setFeatureRequest(event.target.value); setPreviewReady(false); }}
                        minLength={8} maxLength={500} required />
                      <div className={styles.formFooter}><small>{featureRequest.length}/500 · demo only</small>
                        <button className={styles.primaryButton} type="submit"><Sparkles size={14} /> Preview impact</button>
                      </div>
                    </form>
                    <section className={`${styles.panel} ${styles.samplePlan}`}>
                      <PanelHeading eyebrow={previewReady ? "SAMPLE RESULT · NOT A REAL ANALYSIS" : "PLAN PREVIEW"}
                        title={previewReady ? "Illustrative change plan" : "Evidence-first workflow"} />
                      {previewReady ? (
                        <>
                          <div className={styles.planStatus}><Check size={14} /> Preview generated from sample data only</div>
                          <ol>
                            <li>Review <code>services/api/routes/payments.py</code> and request validation.</li>
                            <li>Inspect the ledger write path and transaction boundary.</li>
                            <li>Update API and service tests before proposing a patch.</li>
                          </ol>
                          <div className={styles.planFoot}>No repository scan, code edit, or test run occurred.</div>
                        </>
                      ) : (
                        <div className={styles.workflowSteps}>
                          <div><span>01</span><b>Find source evidence</b><small>Show files and line references.</small></div>
                          <div><span>02</span><b>Map impact</b><small>Separate facts from unknowns.</small></div>
                          <div><span>03</span><b>Review before action</b><small>Approval precedes isolated changes.</small></div>
                        </div>
                      )}
                    </section>
                  </div>
                  <section className={`${styles.panel} ${styles.impactPreview}`}>
                    <PanelHeading eyebrow="SAMPLE BLAST RADIUS" title="Illustrative touchpoints" />
                    <div className={styles.touchpointList}>
                      <span><FileCode2 size={13} /> payments.py <small>API route</small></span>
                      <span><Layers size={13} /> ledger/service.py <small>dependent service</small></span>
                      <span><Check size={13} /> test_payments.py <small>filename suggestion · not proof</small></span>
                    </div>
                  </section>
                </>
              )}

              {view === "activity" && (
                <>
                  <div className={styles.pageTitle}>
                    <div><span className={styles.eyebrow}>SAMPLE EVENT LOG</span>
                      <h2>Analysis activity</h2><p>A preview of how durable work history could appear.</p></div>
                    <span className={styles.previewPill}><Activity size={12} /> DEMO EVENTS</span>
                  </div>
                  <section className={`${styles.panel} ${styles.activityPanel}`}>
                    <PanelHeading eyebrow="ILLUSTRATIVE ONLY" title="Recent workspace events" />
                    {[
                      ["Scan completed", "128 files indexed · sample data", "Today · 10:42"],
                      ["Impact plan reviewed", "Payment idempotency · preview", "Today · 10:38"],
                      ["Architecture map opened", "6 sample modules · 6 demo edges", "Yesterday · 16:15"],
                    ].map(([title, detail, time]) => (
                      <div className={styles.activityRow} key={title}>
                        <span className={styles.activityDot}><Activity size={13} /></span>
                        <span><b>{title}</b><small>{detail}</small></span><time>{time}</time>
                      </div>
                    ))}
                  </section>
                </>
              )}
            </div>
          </div>

          <aside className={`${styles.inspector} ${inspectorOpen ? styles.inspectorOpen : ""}`}>
            <div className={styles.inspectorHeader}>
              <div><span className={styles.inspectorIcon}><Layers size={14} /></span>
                <span><b>Context inspector</b><small>Selected sample node</small></span></div>
              <button type="button" className={styles.inspectorClose} aria-label="Close context inspector"
                onClick={() => setInspectorOpen(false)}><X size={14} /></button>
            </div>
            <div className={styles.inspectorBody}>
              <span className={styles.eyebrow}>DEMO MODULE</span>
              <h3>{currentNode.label}</h3>
              <code className={styles.nodePath}>{currentNode.path}</code>
              <div className={styles.nodeFacts}>
                <div><span>Language</span><b>{currentNode.kind}</b></div>
                <div><span>Inbound</span><b>{currentNode.inbound} sample links</b></div>
                <div><span>Outbound</span><b>{currentNode.outbound} sample links</b></div>
              </div>
              <div className={styles.inspectorDivider} />
              <span className={styles.eyebrow}>ILLUSTRATIVE RELATIONSHIP</span>
              <div className={styles.evidenceCard}>
                <span className={styles.evidenceBadge}><GitFork size={11} /> STATIC IMPORT · DEMO</span>
                <code>payments.py:42</code><ArrowRight size={12} /><code>ledger/service.py:18</code>
                <small>Representative sample only; not extracted from a repository.</small>
              </div>
              <div className={styles.unknownNote}><CircleDot size={12} />
                <span>Runtime behavior and external callers are unknown in this preview.</span>
              </div>
            </div>
            <div className={styles.inspectorFooter}>
              <span><Database size={12} /> Sample workspace</span><span>Local preview</span>
            </div>
          </aside>
        </div>
      </section>

      <p className={styles.disclaimer}>
        Demo content is isolated to this route. The existing workspace remains unchanged until a design is selected.
      </p>

      {paletteOpen && (
        <div className={styles.paletteScrim} role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setPaletteOpen(false);
        }}>
          <section className={styles.palette} role="dialog" aria-modal="true" aria-label="Command palette">
            <div className={styles.paletteSearch}><Search size={16} />
              <input ref={paletteInput} value={commandQuery} onChange={(event) => {
                setCommandQuery(event.target.value); setSelectedCommand(0);
              }} placeholder="Search a destination or action…" aria-label="Search commands" />
              <kbd>ESC</kbd>
            </div>
            <div className={styles.paletteList} role="listbox" aria-label="Preview commands">
              {commands.length ? commands.map((command, index) => (
                <button key={command.view} type="button" role="option"
                  aria-selected={selectedCommand === index}
                  className={selectedCommand === index ? styles.commandActive : ""}
                  onMouseEnter={() => setSelectedCommand(index)}
                  onClick={() => { setView(command.view); setPaletteOpen(false); }}>
                  <span className={styles.commandGlyph}><Command size={14} /></span>
                  <span><b>{command.label}</b><small>{command.hint}</small></span>
                  <ArrowUpRight size={13} />
                </button>
              )) : <p className={styles.noCommands}>No matching preview actions.</p>}
            </div>
            <div className={styles.paletteFooter}><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
              <span><kbd>↵</kbd> open</span><span><kbd>ESC</kbd> close</span></div>
          </section>
        </div>
      )}
    </main>
  );
}

function ChevronLeftIcon() {
  return <ChevronRight className={styles.backChevron} size={14} />;
}
