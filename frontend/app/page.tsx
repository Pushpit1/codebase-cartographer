"use client";

import {
  Activity, AlertTriangle, ArrowRight, ArrowUpRight, Boxes, Braces, Bug, Check,
  ChevronDown, ChevronRight, Code2, Command, FileCode2, FolderGit2, GitBranch, GitFork,
  LoaderCircle, LockKeyhole, Network, PanelRightClose, PanelRightOpen, Plus, Search,
  Send, Shield, Sparkles, Upload, X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";

type Summary = {
  file_count: number;
  code_count: number;
  symbol_count: number;
  edge_count: number;
  test_file_count: number;
  languages: Record<string, number>;
  frameworks: string[];
  dependencies: string[];
  findings_count: number;
  load_bearing_files: string[];
};
type Repository = {
  id: string;
  name: string;
  source_type: string;
  scan_status: string;
  summary: Summary | null;
};
type CodeFile = {
  path: string;
  language: string;
  kind: string;
  lines: number;
  size: number;
  symbols: { name: string; kind: string; line: number }[];
};
type GraphNode = {
  id: string;
  label: string;
  path: string;
  language: string;
  kind: string;
  symbol_count: number;
  directory: string;
  in_degree: number;
  out_degree: number;
  is_entry_point: boolean;
  cycle_group: number | null;
};
type GraphEdge = { source: string; target: string; line: number; type: string; evidence: string };
type GraphInsights = {
  origin: string;
  directory_count: number;
  entry_point_count: number;
  entry_points: string[];
  entry_points_truncated: boolean;
  cycle_count: number;
  cycles: string[][];
  cycles_truncated: boolean;
  isolated_count: number;
  top_imported_files: string[];
};
type GraphData = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  insights: GraphInsights;
  total_nodes: number;
  total_edges: number;
};
const EMPTY_GRAPH: GraphData = {
  nodes: [],
  edges: [],
  total_nodes: 0,
  total_edges: 0,
  insights: {
    origin: "static_import_analysis",
    directory_count: 0,
    entry_point_count: 0,
    entry_points: [],
    entry_points_truncated: false,
    cycle_count: 0,
    cycles: [],
    cycles_truncated: false,
    isolated_count: 0,
    top_imported_files: [],
  },
};
type Evidence = { path: string; score: number; matches: { line: number; text: string }[] };
type Interpretation = {
  text: string;
  citations: { path: string; line: number }[];
  unknowns: string[];
};
type Finding = {
  id: string;
  rule_id: string;
  severity: string;
  path: string;
  line: number;
  evidence: string;
  recommendation: string;
  origin: string;
};
type Investigation = {
  id: string;
  status: string;
  result: {
    affected_files: Evidence[];
    impact?: {
      risk: string;
      risk_basis: string;
      direct: { path: string; depth: number; via_line: number }[];
      transitive: { path: string; depth: number; via_line: number }[];
      test_evidence?: { path: string; depth: number; via_line: number }[];
      test_candidates?: string[];
    } | null;
    plan: string[];
    risks: string[];
    unknowns: string[];
    execution_available: boolean;
    execution_note: string;
  };
};
type Job = { id: string; status: string; stage: string; progress: number; message: string };
type Section = "overview" | "files" | "architecture" | "feature-lab" | "security" | "debugging";

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, { ...init, cache: "no-store" });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.detail ?? `Request failed (${response.status})`);
  return body as T;
}

function LogoMark() {
  return (
    <svg aria-hidden="true" className="logo-mark" viewBox="0 0 32 32" fill="none">
      <path d="M16 3 28 10v12L16 29 4 22V10L16 3Z" stroke="currentColor" strokeWidth="1.5" />
      <path d="m10 13 6-4 6 4v7l-6 3-6-3v-7Z" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="16" cy="16.5" r="2" fill="currentColor" />
    </svg>
  );
}

function EmptyPanel({ icon: Icon, title, detail, action }: {
  icon: typeof FolderGit2; title: string; detail: string; action?: React.ReactNode;
}) {
  return (
    <div className="empty-panel">
      <span className="empty-icon"><Icon size={20} /></span>
      <h3>{title}</h3>
      <p>{detail}</p>
      {action}
    </div>
  );
}

function GraphView({ nodes, edges, totalEdges, onSelect }: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  totalEdges: number;
  onSelect: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedPath, setSelectedPath] = useState("");
  const [focusSelection, setFocusSelection] = useState(false);
  const [zoom, setZoom] = useState(1);
  const width = 900;
  const height = 510;
  const matchingNodes = nodes
    .filter((node) => `${node.path} ${node.language}`.toLowerCase().includes(query.toLowerCase()))
    .sort((left, right) => left.directory.localeCompare(right.directory) || left.path.localeCompare(right.path));
  const related = new Set<string>(selectedPath ? [selectedPath] : []);
  if (selectedPath) {
    edges.forEach((edge) => {
      if (edge.source === selectedPath) related.add(edge.target);
      if (edge.target === selectedPath) related.add(edge.source);
    });
  }
  const displayedNodes = matchingNodes.filter((node) =>
    !focusSelection || !selectedPath || related.has(node.path)
  );
  const displayedPaths = new Set(displayedNodes.map((node) => node.path));
  const displayedEdges = edges.filter((edge) =>
    displayedPaths.has(edge.source) && displayedPaths.has(edge.target)
  );
  const columns = Math.max(1, Math.ceil(Math.sqrt(displayedNodes.length)));
  const rows = Math.max(1, Math.ceil(displayedNodes.length / columns));
  const positions = new Map(displayedNodes.map((node, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    return [node.id, {
      x: 70 + (column + 0.5) * ((width - 140) / columns),
      y: 58 + (row + 0.5) * ((height - 116) / rows),
    }];
  }));
  const selectedNode = nodes.find((node) => node.path === selectedPath);
  const viewWidth = width / zoom;
  const viewHeight = height / zoom;
  const viewBox = `${(width - viewWidth) / 2} ${(height - viewHeight) / 2} ${viewWidth} ${viewHeight}`;
  const openSelected = () => selectedNode && onSelect(selectedNode.path);
  return (
    <div className="graph-frame">
      <div className="graph-tools">
        <label className="graph-search">
          <Search size={13} aria-hidden="true" />
          <input aria-label="Filter graph files" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter files or languages" />
          {query && <button aria-label="Clear graph filter" onClick={() => setQuery("")}><X size={12} /></button>}
        </label>
        <span><span className="legend-dot" /> indexed file</span>
        <span><span className="legend-line" /> static import</span>
        <span><span className="legend-cycle" /> cycle member</span>
        <div className="graph-controls">
          <button aria-label="Zoom out" disabled={zoom <= 0.6} onClick={() => setZoom((value) => Math.max(0.6, value - 0.2))}>−</button>
          <span>{Math.round(zoom * 100)}%</span>
          <button aria-label="Zoom in" disabled={zoom >= 2.2} onClick={() => setZoom((value) => Math.min(2.2, value + 0.2))}>+</button>
          <button aria-label="Reset zoom" onClick={() => setZoom(1)}>Reset</button>
        </div>
        <button className={`graph-focus ${focusSelection ? "active" : ""}`}
          disabled={!selectedPath} onClick={() => setFocusSelection((value) => !value)}>
          {focusSelection ? "Show all" : "Focus selection"}
        </button>
        <span className="graph-count">{displayedNodes.length}/{nodes.length} loaded · {displayedEdges.length}/{totalEdges} edges</span>
      </div>
      <svg viewBox={viewBox} role="img" aria-label="Repository import dependency graph">
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" fill="none" stroke="rgba(147,167,184,.07)" strokeWidth="1" />
          </pattern>
          <marker id="graph-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7"
            orient="auto-start-reverse">
            <path d="M0 0 8 4 0 8Z" fill="#668278" />
          </marker>
        </defs>
        <rect width={width} height={height} fill="url(#grid)" />
        {displayedEdges.map((edge, index) => {
          const source = positions.get(edge.source);
          const target = positions.get(edge.target);
          if (!source || !target) return null;
          const highlighted = !selectedPath || related.has(edge.source) && related.has(edge.target);
          return edge.source === edge.target ? (
            <path key={`${edge.source}-${edge.target}-${index}`}
              d={`M${source.x - 4} ${source.y - 5} C${source.x - 35} ${source.y - 34}, ${source.x + 35} ${source.y - 34}, ${source.x + 4} ${source.y - 5}`}
              className={`graph-edge ${highlighted ? "" : "muted"}`} markerEnd="url(#graph-arrow)" />
          ) : (
            <line key={`${edge.source}-${edge.target}-${index}`} x1={source.x} y1={source.y}
              x2={target.x} y2={target.y} className={`graph-edge ${highlighted ? "" : "muted"}`}
              markerEnd="url(#graph-arrow)" />
          );
        })}
        {displayedNodes.map((node) => {
          const point = positions.get(node.id);
          if (!point) return null;
          const highlighted = !selectedPath || related.has(node.path);
          const radius = Math.min(10, 5 + Math.sqrt(node.in_degree + node.out_degree));
          const className = [
            "graph-node",
            node.path === selectedPath ? "selected" : "",
            node.cycle_group ? "cycle" : "",
            node.is_entry_point ? "entry" : "",
            highlighted ? "" : "muted",
          ].filter(Boolean).join(" ");
          return (
            <g key={node.id} className={className} role="button" tabIndex={0}
              aria-label={`${node.path}, ${node.language}, ${node.in_degree} dependents, ${node.out_degree} imports`}
              aria-pressed={node.path === selectedPath}
              onClick={() => setSelectedPath(node.path)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelectedPath(node.path);
                }
              }}>
              <circle cx={point.x} cy={point.y} r={radius} />
              <text x={point.x + radius + 5} y={point.y + 4}>{node.label.slice(0, 27)}</text>
              <title>{node.path} · {node.language} · {node.directory} · {node.in_degree} dependents · {node.out_degree} imports</title>
            </g>
          );
        })}
      </svg>
      {displayedNodes.length === 0 && (
        <div className="graph-empty">No files match this filter. Try another path or language.</div>
      )}
      {selectedNode && <div className="graph-selection">
        <div><strong>{selectedNode.path}</strong><span>{selectedNode.language} · {selectedNode.directory}</span></div>
        <span>{selectedNode.in_degree} dependents · {selectedNode.out_degree} imports · {selectedNode.symbol_count} symbols</span>
        {selectedNode.cycle_group && <span className="cycle-label">Cycle group {selectedNode.cycle_group}</span>}
        {selectedNode.is_entry_point && <span className="entry-label">Filename entry-point heuristic</span>}
        <button className="button secondary" onClick={openSelected}>Open source</button>
      </div>}
    </div>
  );
}

export default function Home() {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [section, setSection] = useState<Section>("overview");
  const [health, setHealth] = useState<"checking" | "online" | "offline">("checking");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [files, setFiles] = useState<CodeFile[]>([]);
  const [fileQuery, setFileQuery] = useState("");
  const [selectedFile, setSelectedFile] = useState<{ file: CodeFile; content: string } | null>(null);
  const [graph, setGraph] = useState<GraphData>(EMPTY_GRAPH);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [askText, setAskText] = useState("");
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [answer, setAnswer] = useState("");
  const [interpretation, setInterpretation] = useState<Interpretation | null>(null);
  const [featureText, setFeatureText] = useState("");
  const [investigation, setInvestigation] = useState<Investigation | null>(null);
  const [debugText, setDebugText] = useState("");
  const [debugMatches, setDebugMatches] = useState<Evidence[]>([]);
  const [showContext, setShowContext] = useState(true);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showLocalModal, setShowLocalModal] = useState(false);
  const [localPath, setLocalPath] = useState("");
  const uploadRef = useRef<HTMLInputElement>(null);
  const selectedRepo = repositories.find((repo) => repo.id === selectedId) ?? null;

  const refreshRepositories = useCallback(async () => {
    try {
      const result = await api<{ repositories: Repository[] }>("/repositories");
      setRepositories(result.repositories);
      setHealth("online");
      setError("");
      setSelectedId((current) => current || result.repositories[0]?.id || "");
    } catch (reason) {
      setHealth("offline");
      setError(reason instanceof Error ? reason.message : "API is unavailable.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    api<{ repositories: Repository[] }>("/repositories")
      .then((result) => {
        if (!active) return;
        setRepositories(result.repositories);
        setHealth("online");
        setSelectedId((current) => current || result.repositories[0]?.id || "");
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setHealth("offline");
        setError(reason instanceof Error ? reason.message : "API is unavailable.");
      });
    return () => { active = false; };
  }, []);

  const loadWorkspace = useCallback(async (repositoryId: string) => {
    if (!repositoryId) return;
    try {
      const [fileResult, graphResult, securityResult] = await Promise.all([
        api<{ files: CodeFile[] }>(`/repositories/${repositoryId}/files?limit=500`),
        api<GraphData>(`/repositories/${repositoryId}/graph?limit=350`),
        api<{ findings: Finding[] }>(`/repositories/${repositoryId}/security`),
      ]);
      setFiles(fileResult.files);
      setGraph(graphResult);
      setFindings(securityResult.findings);
    } catch (reason) {
      if (reason instanceof Error && !reason.message.includes("Scan this repository")) {
        setError(reason.message);
      }
      setFiles([]);
      setGraph(EMPTY_GRAPH);
      setFindings([]);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    Promise.all([
      api<{ files: CodeFile[] }>(`/repositories/${selectedId}/files?limit=500`),
      api<GraphData>(`/repositories/${selectedId}/graph?limit=350`),
      api<{ findings: Finding[] }>(`/repositories/${selectedId}/security`),
    ]).then(([fileResult, graphResult, securityResult]) => {
      if (!active) return;
      setFiles(fileResult.files);
      setGraph(graphResult);
      setFindings(securityResult.findings);
    }).catch((reason: unknown) => {
      if (!active) return;
      if (!(reason instanceof Error) || !reason.message.includes("Scan this repository")) {
        setError(reason instanceof Error ? reason.message : "Repository data could not be loaded.");
      }
      setFiles([]);
      setGraph(EMPTY_GRAPH);
      setFindings([]);
    });
    return () => { active = false; };
  }, [selectedId]);

  function switchRepository(repositoryId: string) {
    setSelectedFile(null);
    setEvidence([]);
    setAnswer("");
    setInterpretation(null);
    setInvestigation(null);
    setSelectedId(repositoryId);
  }

  async function selectFile(repositoryId: string, path: string, currentFiles = files) {
    try {
      const result = await api<{ file: CodeFile; content: string }>(
        `/repositories/${repositoryId}/file?path=${encodeURIComponent(path)}`,
      );
      const metadata = currentFiles.find((file) => file.path === path) ?? result.file;
      setSelectedFile({ file: metadata, content: result.content });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to open source file.");
    }
  }

  async function runScan() {
    if (!selectedRepo) return;
    setBusy(true);
    setError("");
    setJob(null);
    try {
      const result = await api<{ job: Job }>(`/repositories/${selectedRepo.id}/scan`, { method: "POST" });
      setJob(result.job);
      const poll = window.setInterval(async () => {
        try {
          const status = await api<{ job: Job }>(`/jobs/${result.job.id}`);
          setJob(status.job);
          if (status.job.status === "completed" || status.job.status === "failed") {
            window.clearInterval(poll);
            setBusy(false);
            await refreshRepositories();
            await loadWorkspace(selectedRepo.id);
            if (status.job.status === "failed") setError(status.job.message);
          }
        } catch (reason) {
          window.clearInterval(poll);
          setBusy(false);
          setError(reason instanceof Error ? reason.message : "Scan status could not be loaded.");
        }
      }, 900);
    } catch (reason) {
      setBusy(false);
      setError(reason instanceof Error ? reason.message : "Could not start scan.");
    }
  }

  async function uploadFile(file: File) {
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      const result = await api<{ repository: Repository }>("/repositories/upload", { method: "POST", body });
      setRepositories((current) => [result.repository, ...current]);
      switchRepository(result.repository.id);
      setShowAddMenu(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (uploadRef.current) uploadRef.current.value = "";
    }
  }

  async function addLocalRepository(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api<{ repository: Repository }>("/repositories/local", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ path: localPath }),
      });
      setRepositories((current) => [result.repository, ...current]);
      switchRepository(result.repository.id);
      setLocalPath("");
      setShowLocalModal(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add that local path.");
    } finally {
      setBusy(false);
    }
  }

  async function askQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runQuestion();
  }

  async function runQuestion() {
    if (!selectedRepo || !askText.trim()) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ answer: string; evidence: Evidence[]; interpretation: Interpretation | null }>(
        `/repositories/${selectedRepo.id}/query`,
        { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ question: askText }) },
      );
      setAnswer(result.answer);
      setEvidence(result.evidence);
      setInterpretation(result.interpretation);
      setSection("overview");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Question could not be answered.");
    } finally {
      setBusy(false);
    }
  }

  async function createFeaturePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRepo || !featureText.trim()) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ investigation: Investigation }>(
        `/repositories/${selectedRepo.id}/feature-lab`,
        { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ request: featureText, target: selectedFile?.file.path ?? null }) },
      );
      setInvestigation(result.investigation);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impact analysis failed.");
    } finally {
      setBusy(false);
    }
  }

  async function approvePlan() {
    if (!investigation) return;
    setBusy(true);
    try {
      const result = await api<{ investigation: Investigation }>(
        `/investigations/${investigation.id}/approve`, { method: "POST" },
      );
      setInvestigation(result.investigation);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Plan approval could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function debugStack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRepo || !debugText.trim()) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ matches: Evidence[] }>(
        `/repositories/${selectedRepo.id}/debug?q=${encodeURIComponent(debugText)}`,
      );
      setDebugMatches(result.matches);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Stack trace analysis failed.");
    } finally {
      setBusy(false);
    }
  }

  const visibleFiles = useMemo(() => files.filter((file) =>
    file.path.toLowerCase().includes(fileQuery.toLowerCase())
    || file.symbols.some((symbol) => symbol.name.toLowerCase().includes(fileQuery.toLowerCase()))
  ), [files, fileQuery]);
  const summary = selectedRepo?.summary;
  const sections: { id: Section; label: string; icon: typeof Boxes; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: Boxes },
    { id: "files", label: "Repository explorer", icon: FileCode2 },
    { id: "architecture", label: "Architecture map", icon: Network },
    { id: "feature-lab", label: "Feature Lab", icon: Sparkles },
    { id: "debugging", label: "Debugging", icon: Bug },
    { id: "security", label: "Security", icon: Shield, badge: findings.length || undefined },
  ];

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <LogoMark />
          <div><strong>cartographer</strong><span>REPOSITORY INTELLIGENCE</span></div>
        </div>
        <div className="repo-switcher">
          <span className="switcher-label">WORKSPACE</span>
          <button className="repo-select" onClick={() => setShowAddMenu((value) => !value)}>
            <span className="repo-avatar"><FolderGit2 size={15} /></span>
            <span className="repo-name">{selectedRepo?.name ?? "No repository"}</span>
            <ChevronDown size={14} />
          </button>
          {showAddMenu && (
            <div className="repo-menu">
              {repositories.map((repository) => (
                <button key={repository.id} onClick={() => { switchRepository(repository.id); setShowAddMenu(false); }}>
                  <FolderGit2 size={14} />{repository.name}
                </button>
              ))}
              <button onClick={() => { setShowAddMenu(false); uploadRef.current?.click(); }}><Plus size={14} /> Import ZIP</button>
              <button onClick={() => { setShowAddMenu(false); setShowLocalModal(true); }}><FolderGit2 size={14} /> Add local path</button>
            </div>
          )}
        </div>
        <nav className="side-nav" aria-label="Workspace navigation">
          <span className="nav-label">WORKSPACE</span>
          {sections.map(({ id, label, icon: Icon, badge }) => (
            <button key={id} className={`nav-item ${section === id ? "active" : ""}`}
              onClick={() => setSection(id)}>
              <Icon size={16} strokeWidth={1.8} /><span>{label}</span>
              {badge ? <small>{badge}</small> : null}
              {section === id && <span className="nav-active-mark" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className={`service-state ${health}`}>
            <span className="pulse-dot" />
            <span>Analysis engine</span>
            <b>{health === "online" ? "READY" : health === "offline" ? "OFFLINE" : "CHECKING"}</b>
          </div>
          <button className="user-button" onClick={() => setShowContext((value) => !value)}>
            <span className="user-avatar">CC</span><span><b>Local workspace</b><small>Single-user mode</small></span>
            <ChevronDown size={14} />
          </button>
        </div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Workspace</span><ChevronRight size={13} />
            <strong>{selectedRepo?.name ?? "Getting started"}</strong>
            {section !== "overview" && <><ChevronRight size={13} /><strong className="crumb-current">
              {sections.find((item) => item.id === section)?.label}
            </strong></>}
          </div>
          <form className="global-search" onSubmit={(event) => {
            event.preventDefault();
            void runQuestion();
          }}>
            <Search size={15} />
            <input aria-label="Ask or search this repository" placeholder="Ask or search this repository…" value={askText}
              onChange={(event) => setAskText(event.target.value)} />
            <kbd>Enter</kbd>
          </form>
          <div className="top-actions">
            <span className={`api-indicator ${health}`}><i />{health === "online" ? "API connected" : health === "offline" ? "API unavailable" : "Connecting"}</span>
            <button className="icon-button context-toggle" aria-label={showContext ? "Hide context panel" : "Show context panel"}
              onClick={() => setShowContext((value) => !value)}>
              {showContext ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}
            </button>
          </div>
        </header>

        <div className="content-scroll">
          {error && <div className="notice error-notice"><AlertTriangle size={16} /><span>{error}</span>
            <button aria-label="Dismiss error" onClick={() => setError("")}><X size={15} /></button></div>}

          {!selectedRepo ? (
            <section className="welcome-view">
              <div className="eyebrow"><span className="eyebrow-line" />REPOSITORY INTELLIGENCE, GROUNDED IN SOURCE</div>
              <h1>Understand what<br />you&apos;re about to change.</h1>
              <p className="welcome-copy">Map dependencies, inspect real source evidence, and assess change impact before work begins.</p>
              <div className="welcome-actions">
                <button className="button primary" onClick={() => uploadRef.current?.click()}><Upload size={16} /> Import a ZIP</button>
                <button className="button secondary" onClick={() => setShowLocalModal(true)}><FolderGit2 size={16} /> Add local path</button>
              </div>
              <div className="welcome-grid">
                <div><Network size={17} /><b>Structure, not screenshots</b><span>Dependencies are extracted from source imports.</span></div>
                <div><Code2 size={17} /><b>Evidence, not guesses</b><span>Search results point to real file paths and lines.</span></div>
                <div><LockKeyhole size={17} /><b>Source stays unexecuted</b>
                  <span>Uploaded files are indexed by the configured API, never run.</span></div>
              </div>
              {health === "offline" && <div className="inline-warning"><AlertTriangle size={16} />
                <span>Start the FastAPI service to connect this workspace. The API status above will update automatically when you reload.</span></div>}
            </section>
          ) : (
            <>
              {section === "overview" && (
                <section className="overview-view">
                  <div className="page-heading">
                    <div><div className="eyebrow"><span className="status-dot" />REPOSITORY / {selectedRepo.source_type.toUpperCase()}</div>
                      <h1>{selectedRepo.name}</h1>
                      <p className="subheading">Source-derived structure and risk signals for this indexed workspace.</p></div>
                    <button className="button primary scan-button" onClick={() => void runScan()} disabled={busy}>
                      {busy ? <LoaderCircle className="spin" size={16} /> : <Activity size={16} />}
                      {busy ? "Scanning…" : summary ? "Rescan repository" : "Start first scan"}
                    </button>
                  </div>
                  {job && <div className={`job-banner ${job.status}`}>
                    <div className="job-copy"><span><LoaderCircle className={job.status === "running" ? "spin" : ""} size={15} />
                      {job.message}</span><b>{job.progress}%</b></div>
                    <div className="progress-track"><span style={{ width: `${job.progress}%` }} /></div>
                  </div>}
                  {!summary ? (
                    <EmptyPanel icon={Activity} title="This repository hasn’t been scanned"
                      detail="Start a real source scan to build the file index, import graph, and static findings." />
                  ) : (
                    <>
                      <div className="metric-grid">
                        <Metric label="INDEXED FILES" value={summary.file_count} icon={FileCode2} hint="Text source and configuration" />
                        <Metric label="SYMBOLS" value={summary.symbol_count} icon={Braces} hint="Functions and classes" />
                        <Metric label="IMPORT LINKS" value={summary.edge_count} icon={GitFork} hint="Resolved static imports" />
                        <Metric label="REVIEW FINDINGS" value={summary.findings_count} icon={Shield} hint="Pattern matches; verify each" />
                      </div>
                      <div className="overview-grid">
                        <section className="panel language-panel">
                          <PanelTitle title="Language profile" eyebrow="DETECTED IN SOURCE" />
                          {Object.entries(summary.languages).length ? Object.entries(summary.languages).map(([name, count]) => {
                            const percent = Math.max(3, Math.round(count / Math.max(summary.code_count, 1) * 100));
                            return <div className="language-row" key={name}><span className="language-swatch" />
                              <span className="language-name">{name}</span><span className="language-count">{count} files</span>
                              <div className="language-track"><i style={{ width: `${percent}%` }} /></div></div>;
                          }) : <p className="muted-copy">No recognized source languages were found.</p>}
                          <div className="panel-divider" />
                          <div className="fact-row"><span>Frameworks detected</span><b>{summary.frameworks.join(", ") || "None identified"}</b></div>
                          <div className="fact-row"><span>Test files</span><b>{summary.test_file_count}</b></div>
                        </section>
                        <section className="panel load-panel">
                          <PanelTitle title="Load-bearing modules" eyebrow="STATIC IMPORT CENTRALITY" />
                          <p className="panel-description">Files with the most inbound and outbound import links. This is a structural signal, not a bug score.</p>
                          {summary.load_bearing_files.length ? summary.load_bearing_files.map((path, index) => (
                            <button className="module-row" key={path} onClick={() => {
                              setSection("files"); void selectFile(selectedRepo.id, path);
                            }}><span className="rank">{String(index + 1).padStart(2, "0")}</span>
                              <Code2 size={15} /><span>{path}</span><ArrowUpRight size={14} /></button>
                          )) : <p className="muted-copy">No internal import relationships found.</p>}
                        </section>
                      </div>
                      {answer && <section className="panel answer-panel">
                        <PanelTitle title="Repository search" eyebrow="RETRIEVAL ONLY · NO MODEL CLAIM" />
                        <p>{answer}</p>
                        <EvidenceList items={evidence} onOpen={(path) => { setSection("files"); void selectFile(selectedRepo.id, path); }} />
                        {interpretation && <div className="model-interpretation">
                          <span>LOCAL MODEL INTERPRETATION · CITATIONS VERIFIED</span>
                          <p>{interpretation.text}</p>
                          <CitationList citations={interpretation.citations} onOpen={(path) => {
                            setSection("files"); void selectFile(selectedRepo.id, path);
                          }} />
                          {interpretation.unknowns.map((unknown) => <small key={unknown}>Unknown: {unknown}</small>)}
                        </div>}
                      </section>}
                    </>
                  )}
                  <div className="footer-note"><LockKeyhole size={13} />Repository files are read-only during analysis. No source code is executed.</div>
                </section>
              )}

              {section === "files" && (
                <section className="explorer-view">
                  <div className="page-heading compact-heading"><div><div className="eyebrow">SOURCE NAVIGATION</div><h1>Repository explorer</h1>
                    <p className="subheading">{files.length} indexed files · select a file to inspect its source.</p></div>
                    <button className="button secondary" onClick={() => void runScan()} disabled={busy}><Activity size={15} />Rescan</button>
                  </div>
                  {files.length ? <div className="file-browser">
                    <div className="file-list">
                      <div className="file-search"><Search size={14} /><input placeholder="Filter files and symbols" value={fileQuery}
                        onChange={(event) => setFileQuery(event.target.value)} /></div>
                      <div className="file-list-count">{visibleFiles.length} FILES</div>
                      {visibleFiles.map((file) => <button key={file.path}
                        className={`file-item ${selectedFile?.file.path === file.path ? "selected" : ""}`}
                        onClick={() => void selectFile(selectedRepo.id, file.path)}>
                        <FileTypeIcon language={file.language} /><span className="file-path">{file.path}</span>
                        <span className="file-lines">{file.lines}</span>
                      </button>)}
                      {!visibleFiles.length && <div className="list-empty">No matching paths or symbols.</div>}
                    </div>
                    <div className="code-pane">
                      {selectedFile ? <><div className="code-toolbar"><span><FileTypeIcon language={selectedFile.file.language} />
                        {selectedFile.file.path}</span><span>{selectedFile.file.language} · {selectedFile.file.lines} lines</span></div>
                        <div className="code-content">{selectedFile.content.split(/\r?\n/).slice(0, 1500).map((line, index) =>
                          <div className="code-line" key={index}><span>{index + 1}</span><code>{line || " "}</code></div>)}</div>
                        {selectedFile.content.split(/\r?\n/).length > 1500 && <div className="code-truncated">Preview limited to first 1,500 lines.</div>}
                      </> : <EmptyPanel icon={FileCode2} title="Select a source file" detail="Choose a file in the index to inspect its content and detected symbols." />}
                    </div>
                  </div> : <EmptyPanel icon={FileCode2} title="No indexed files" detail="Scan this repository before browsing source." />}
                </section>
              )}

              {section === "architecture" && (
                <section className="architecture-view">
                  <div className="page-heading compact-heading"><div><div className="eyebrow">STATIC IMPORT TOPOLOGY</div><h1>Architecture map</h1>
                    <p className="subheading">Static import relationships and naming heuristics from this scan; dynamic behavior is unknown.</p></div>
                    <span className="source-badge"><span />STATIC ANALYSIS</span>
                  </div>
                  {graph.nodes.length ? <>
                    <div className="metric-grid architecture-metrics">
                      <Metric label="DIRECTORIES" value={graph.insights.directory_count} icon={FolderGit2} hint="Parent folders in the indexed graph" />
                      <Metric label="ENTRY CANDIDATES" value={graph.insights.entry_point_count} icon={ArrowRight} hint="Filename heuristic, not runtime proof" />
                      <Metric label="CYCLE GROUPS" value={graph.insights.cycle_count} icon={GitFork} hint="Strongly connected import components" />
                      <Metric label="ISOLATED FILES" value={graph.insights.isolated_count} icon={FileCode2} hint="No resolved inbound or outbound imports" />
                    </div>
                    <GraphView nodes={graph.nodes} edges={graph.edges} totalEdges={graph.total_edges}
                      onSelect={(path) => { setSection("files"); void selectFile(selectedId, path); }} />
                    <div className="architecture-insights">
                      <section className="panel">
                        <PanelTitle title="Entry-point candidates" eyebrow="FILENAME HEURISTIC" />
                        {graph.insights.entry_points.length ? <div className="architecture-paths">
                          {graph.insights.entry_points.slice(0, 6).map((path) =>
                            <button key={path} onClick={() => { setSection("files"); void selectFile(selectedId, path); }}>
                              <ArrowRight size={13} /><span>{path}</span>
                            </button>)}
                          {graph.insights.entry_points_truncated && <small>Additional candidates are available in the graph.</small>}
                        </div> : <p className="muted-copy">No filenames matched the entry-point heuristic.</p>}
                      </section>
                      <section className="panel">
                        <PanelTitle title="Most imported files" eyebrow="STATIC IN-DEGREE" />
                        {graph.insights.top_imported_files.length ? <div className="architecture-paths">
                          {graph.insights.top_imported_files.slice(0, 6).map((path, index) =>
                            <button key={path} onClick={() => { setSection("files"); void selectFile(selectedId, path); }}>
                              <span className="rank">{String(index + 1).padStart(2, "0")}</span><span>{path}</span>
                            </button>)}
                        </div> : <p className="muted-copy">No resolved import relationships were found.</p>}
                      </section>
                    </div>
                    {graph.insights.cycle_count > 0 && <section className="panel cycle-panel">
                      <PanelTitle title="Circular import groups" eyebrow="STATIC STRONGLY CONNECTED COMPONENTS" />
                      <div className="architecture-paths">
                        {graph.insights.cycles.map((cycle, index) =>
                          <button key={index} onClick={() => { setSection("files"); void selectFile(selectedId, cycle[0]); }}>
                            <GitFork size={13} /><span>{cycle.join("  ↔  ")}</span>
                          </button>)}
                        {graph.insights.cycles_truncated && <small>More cycle groups exist; totals are based on the full scan.</small>}
                      </div>
                    </section>}
                  </>
                    : <EmptyPanel icon={Network} title="No dependency graph yet" detail="Scan source files with resolvable imports to populate this map." />}
                  <div className="architecture-foot"><span><GitBranch size={14} /> Import direction: importer → imported module</span>
                    <span>Showing {graph.nodes.length} of {graph.total_nodes} files and {graph.edges.length} of {graph.total_edges} import statements.</span></div>
                </section>
              )}

              {section === "feature-lab" && (
                <section className="feature-view">
                  <div className="page-heading compact-heading"><div><div className="eyebrow">CHANGE PLANNING / EVIDENCE FIRST</div>
                    <h1>Feature Lab</h1><p className="subheading">Trace likely source touchpoints before you commit to an implementation.</p></div>
                    <span className="source-badge"><Sparkles size={13} />ANALYSIS ONLY</span>
                  </div>
                  <form className="feature-form panel" onSubmit={(event) => void createFeaturePlan(event)}>
                    <label htmlFor="feature-request">What are you proposing to change?</label>
                    <textarea id="feature-request" value={featureText} onChange={(event) => setFeatureText(event.target.value)}
                      placeholder="Example: Add request-level caching to the repository search endpoint." minLength={8} maxLength={4000} required />
                    <div className="feature-form-bottom"><span>{selectedFile ? <>Context: <b>{selectedFile.file.path}</b></> : "No file context selected"}
                      <small>{featureText.length}/4,000</small></span>
                      <button className="button primary" disabled={busy || !summary}><Sparkles size={15} />Analyze impact</button>
                    </div>
                  </form>
                  {investigation ? <div className="investigation-results">
                    <div className="result-status"><span><Check size={14} /> ANALYSIS SAVED</span><small>{investigation.status.replaceAll("_", " ")}</small></div>
                    {investigation.result.impact && <div className="impact-summary">
                      <span className={`risk-indicator ${investigation.result.impact.risk}`}>
                        {investigation.result.impact.risk} structural risk</span>
                      <span>{investigation.result.impact.risk_basis}</span>
                      <span>{investigation.result.impact.direct.length} direct · {investigation.result.impact.transitive.length} transitive dependents</span>
                    </div>}
                    {investigation.result.impact && <section className="panel test-mapping">
                      <PanelTitle title="Test files connected by imports" eyebrow="STATIC TEST EVIDENCE" />
                      {investigation.result.impact.test_evidence?.length ? <div className="architecture-paths">
                        {investigation.result.impact.test_evidence.map((test) =>
                          <button key={test.path} onClick={() => {
                            setSection("files"); void selectFile(selectedId, test.path);
                          }}>
                            <Check size={13} /><span>{test.path}</span><small>depth {test.depth} · import line {test.via_line}</small>
                          </button>)}
                      </div> : <p className="muted-copy">No test file is connected by a resolved import. Dynamic imports are not represented.</p>}
                      {investigation.result.impact.test_candidates?.length ? <>
                        <div className="eyebrow test-candidate-label">FILENAME CANDIDATES · NOT LINK PROOF</div>
                        <div className="architecture-paths">
                          {investigation.result.impact.test_candidates.map((path) =>
                            <button key={path} onClick={() => {
                              setSection("files"); void selectFile(selectedId, path);
                            }}><Search size={13} /><span>{path}</span></button>)}
                        </div>
                      </> : null}
                    </section>}
                    <section className="panel"><PanelTitle title="Likely affected files" eyebrow="RETRIEVAL EVIDENCE" />
                      <EvidenceList items={investigation.result.affected_files} onOpen={(path) => {
                        setSection("files"); void selectFile(selectedRepo.id, path);
                      }} />
                      {!investigation.result.affected_files.length && <p className="muted-copy">No matching source evidence. Confirm the target module before planning.</p>}
                    </section>
                    <section className="panel plan-panel"><PanelTitle title="Implementation checklist" eyebrow="DRAFT PLAN · NOT EXECUTED" />
                      {investigation.result.plan.map((step, index) => <div className="plan-step" key={step}>
                        <span>{String(index + 1).padStart(2, "0")}</span><p>{step}</p></div>)}
                    </section>
                    <div className="notice warning-notice"><AlertTriangle size={16} /><span>{investigation.result.execution_note} No source changes have been made.</span></div>
                    <button className="button secondary" onClick={() => void approvePlan()} disabled={busy || investigation.status !== "analysis_complete"}>
                      {investigation.status === "plan_approved" ? <Check size={15} /> : <Check size={15} />}
                      {investigation.status === "plan_approved" ? "Plan approval recorded" : "Approve analysis plan"}
                    </button>
                    <p className="muted-copy">Approval records your decision; isolated implementation is not enabled in this deployment.</p>
                  </div> : <EmptyPanel icon={GitFork} title="Impact before implementation"
                    detail="A plan is grounded in indexed file matches, with execution limits and unknowns shown explicitly." />}
                </section>
              )}

              {section === "security" && (
                <section className="security-view"><div className="page-heading compact-heading">
                  <div><div className="eyebrow">STATIC PATTERN REVIEW</div><h1>Security findings</h1>
                    <p className="subheading">Deterministic patterns surfaced from source; every result needs human review.</p></div>
                  <span className="source-badge"><Shield size={13} />NOT A FULL AUDIT</span></div>
                  <div className="security-summary">
                    <div><span className="severity-mark high" /><b>{findings.filter((item) => item.severity === "high").length}</b><small>HIGH REVIEW</small></div>
                    <div><span className="severity-mark medium" /><b>{findings.filter((item) => item.severity === "medium").length}</b><small>MEDIUM REVIEW</small></div>
                    <div><LockKeyhole size={16} /><b>{findings.length}</b><small>TOTAL MATCHES</small></div>
                  </div>
                  {findings.length ? <div className="finding-list">{findings.map((finding) =>
                    <article className="finding panel" key={finding.id}>
                      <div className="finding-head"><span className={`severity-pill ${finding.severity}`}>{finding.severity}</span>
                        <code>{finding.rule_id}</code><span className="finding-origin">{finding.origin.replaceAll("_", " ")}</span></div>
                      <button className="finding-path" onClick={() => { setSection("files"); void selectFile(selectedRepo.id, finding.path); }}>
                        {finding.path}<span>:{finding.line}</span><ArrowUpRight size={14} /></button>
                      <pre>{finding.evidence}</pre><p>{finding.recommendation}</p>
                    </article>)}</div> : <EmptyPanel icon={Shield} title="No matching patterns found"
                      detail="This scan checks a small set of deterministic patterns. No match is not proof of security." />}
                </section>
              )}

              {section === "debugging" && (
                <section className="debug-view"><div className="page-heading compact-heading"><div><div className="eyebrow">STACK TRACE MAPPING</div>
                  <h1>Debugging workspace</h1><p className="subheading">Map stack-trace file references to the indexed repository. No root cause is inferred.</p></div></div>
                  <form className="panel debug-form" onSubmit={(event) => void debugStack(event)}>
                    <label htmlFor="stacktrace">Stack trace or error context</label>
                    <textarea id="stacktrace" value={debugText} onChange={(event) => setDebugText(event.target.value)}
                      placeholder={'Traceback (most recent call last):\\n  File "src/service.py", line 42, in handler'}
                      minLength={2} maxLength={2000} required />
                    <div className="feature-form-bottom"><span>File path matching and keyword retrieval only.</span>
                      <button className="button primary" disabled={busy}><Bug size={15} />Find source</button></div>
                  </form>
                  {debugMatches.length > 0 && <section className="panel debug-results"><PanelTitle title="Source references" eyebrow="MATCHED IN INDEX" />
                    <EvidenceList items={debugMatches} onOpen={(path) => { setSection("files"); void selectFile(selectedRepo.id, path); }} /></section>}
                </section>
              )}
            </>
          )}
        </div>
      </section>

      {showContext && <aside className="context-panel">
        <div className="context-header"><div><span className="context-icon"><Sparkles size={15} /></span>
          <div><b>Repository assistant</b><small>Evidence retrieval · no execution</small></div></div>
          <button className="icon-button" aria-label="Close assistant panel" onClick={() => setShowContext(false)}><X size={16} /></button>
        </div>
        <div className="assistant-body">
          <div className="assistant-intro"><div className="assistant-emblem"><LogoMark /></div>
            <h3>Ask the repository.</h3>
            <p>Answers show source matches and line references. Runtime behavior is not inferred.</p></div>
          {answer && <div className="assistant-answer"><span className="answer-label">RETRIEVAL RESULT</span>
            <p>{answer}</p><EvidenceList items={evidence} onOpen={(path) => { setSection("files"); void selectFile(selectedRepo?.id ?? "", path); }} />
            {interpretation && <div className="model-interpretation"><span>LOCAL MODEL · CITATIONS VERIFIED</span>
              <p>{interpretation.text}</p><CitationList citations={interpretation.citations} onOpen={(path) => {
                setSection("files"); void selectFile(selectedRepo?.id ?? "", path);
              }} /></div>}</div>}
          {!selectedRepo && <p className="muted-copy">Add a repository to enable source search.</p>}
        </div>
        <form className="assistant-input" onSubmit={(event) => void askQuestion(event)}>
          <textarea aria-label="Ask a repository question" value={askText} onChange={(event) => setAskText(event.target.value)}
            placeholder="Ask about a symbol, file, or dependency…" disabled={!selectedRepo} />
          <div><span><Command size={13} /> Source-only retrieval</span>
            <button className="send-button" type="submit" disabled={!selectedRepo || busy || askText.trim().length < 2}
              aria-label="Search repository"><Send size={15} /></button></div>
        </form>
        <div className="context-footer"><span><LockKeyhole size={13} />Indexed source</span>
          <button onClick={() => setSection("feature-lab")}>Open Feature Lab <ArrowRight size={13} /></button></div>
      </aside>}
      <input ref={uploadRef} type="file" accept=".zip,application/zip" className="visually-hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void uploadFile(file);
        }} />
      {showLocalModal && <div className="modal-backdrop" onClick={() => setShowLocalModal(false)}>
        <div className="add-modal" onClick={(event) => event.stopPropagation()}>
          <div className="modal-head"><div><h2>Add local repository</h2><p>Choose a server path inside the configured allowlist.</p></div>
            <button className="icon-button" onClick={() => setShowLocalModal(false)} aria-label="Close"><X size={16} /></button></div>
          <form onSubmit={(event) => void addLocalRepository(event)}>
            <label htmlFor="local-path">Absolute folder path</label>
            <input id="local-path" value={localPath} onChange={(event) => setLocalPath(event.target.value)}
              placeholder="C:\\code\\my-project" required />
            <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setShowLocalModal(false)}>Cancel</button>
              <button className="button primary" disabled={busy}>Add repository</button></div>
          </form>
          <div className="modal-hint"><LockKeyhole size={13} />Paths outside ALLOWED_REPO_ROOTS are rejected by the API.</div>
        </div>
      </div>}
    </main>
  );
}

function Metric({ label, value, icon: Icon, hint }: { label: string; value: number; icon: typeof Boxes; hint: string }) {
  return <div className="metric-card"><div className="metric-label"><span>{label}</span><Icon size={15} /></div>
    <strong>{value.toLocaleString()}</strong><small>{hint}</small></div>;
}

function PanelTitle({ title, eyebrow }: { title: string; eyebrow: string }) {
  return <div className="panel-title"><span>{eyebrow}</span><h2>{title}</h2></div>;
}

function EvidenceList({ items, onOpen }: { items: Evidence[]; onOpen: (path: string) => void }) {
  if (!items.length) return <p className="muted-copy">No source evidence matched this request.</p>;
  return <div className="evidence-list">{items.slice(0, 8).map((item) => (
    <div className="evidence-item" key={item.path}>
      <button onClick={() => onOpen(item.path)}><FileCode2 size={14} /><span>{item.path}</span><ArrowUpRight size={13} /></button>
      {item.matches.slice(0, 2).map((match) => <div className="evidence-line" key={`${item.path}:${match.line}`}>
        <span>L{match.line}</span><code>{match.text}</code></div>)}
    </div>
  ))}</div>;
}

function CitationList({ citations, onOpen }: {
  citations: { path: string; line: number }[];
  onOpen: (path: string) => void;
}) {
  return <div className="citation-list">{citations.map((citation) => (
    <button key={`${citation.path}:${citation.line}`} onClick={() => onOpen(citation.path)}>
      <FileCode2 size={12} />{citation.path}<span>:L{citation.line}</span>
    </button>
  ))}</div>;
}

function FileTypeIcon({ language }: { language: string }) {
  const color = language === "Python" ? "py" : language.includes("Script") || language === "TypeScript" ? "js" : "generic";
  return <span className={`file-type ${color}`}><Code2 size={13} /></span>;
}
