import {
  SAMPLE_EDGES,
  SAMPLE_FINDINGS,
  SAMPLE_NODES,
  SAMPLE_REPO,
} from "../components/design-lab/sampleData";

type IndexedFile = {
  path: string;
  language: string;
  loc: number;
  complexity: number;
  churn_count: number;
  load_bearing_score: number;
  architectural_role: string;
  semantic_risk_score: number;
  is_test_file: boolean;
  symbols: Array<{ name: string; kind: string; signature: string | null; start_line: number; end_line: number }>;
  imports: string[];
  dependents: string[];
  notes: string;
};

type OfflineRepo = {
  name: string;
  root_path: string;
  files: IndexedFile[];
  edges: Array<{ source: string; target: string; type: string }>;
};

const DEFAULT_OFFLINE_REPO: OfflineRepo = {
  name: SAMPLE_REPO.name,
  root_path: "/demo/acme-payments-core",
  files: SAMPLE_NODES.map((n) => ({
    path: n.path,
    language: n.path.endsWith(".py") ? "python" : "typescript",
    loc: n.loc,
    complexity: n.complexity,
    churn_count: Math.max(2, Math.round(n.riskScore / 8)),
    load_bearing_score: n.riskScore,
    architectural_role: n.role,
    semantic_risk_score: n.riskScore,
    is_test_file: n.path.includes("test"),
    symbols: n.symbols.map((s) => ({
      name: s.name,
      kind: s.kind,
      signature: `${s.name}()`,
      start_line: s.line,
      end_line: s.line + 18,
    })),
    imports: n.imports,
    dependents: n.dependents,
    notes: n.notes,
  })),
  edges: SAMPLE_EDGES.map((e) => ({ source: e.source, target: e.target, type: "IMPORTS" })),
};

const offlineRepos = new Map<string, OfflineRepo>([
  [DEFAULT_OFFLINE_REPO.root_path, DEFAULT_OFFLINE_REPO],
]);

let lastActiveRoot = DEFAULT_OFFLINE_REPO.root_path;

function getRepo(repoPath?: string | null): OfflineRepo {
  if (repoPath && offlineRepos.has(repoPath)) {
    lastActiveRoot = repoPath;
    return offlineRepos.get(repoPath)!;
  }
  return offlineRepos.get(lastActiveRoot) || DEFAULT_OFFLINE_REPO;
}

/** Parse central/local ZIP filenames directly in the browser without external libraries. */
export async function parseZipFilenamesInBrowser(file: File): Promise<string[]> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(buf.buffer);
  const names: string[] = [];
  let offset = 0;
  const decoder = new TextDecoder("utf-8");

  while (offset + 30 < buf.length && names.length < 500) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > buf.length) break;
    const name = decoder.decode(buf.slice(nameStart, nameEnd));
    if (!name.endsWith("/") && !name.includes("__MACOSX") && !name.includes("node_modules/")) {
      names.push(name);
    }
    offset = nameEnd + extraLen + compSize;
    if (compSize === 0 && view.getUint16(offset - compSize - extraLen - nameLen - 22, true) === 0) {
      // Data descriptor fallback: scan for next PK\x03\x04
      let next = offset;
      while (next + 4 < buf.length) {
        if (view.getUint32(next, true) === 0x04034b50) break;
        next++;
      }
      offset = next;
    }
  }
  return names;
}

export function registerOfflineZipRepo(projectName: string, filePaths: string[]): OfflineRepo {
  const root = `/browser-zip/${projectName}`;
  const cleanPaths = filePaths.length > 0 ? filePaths.slice(0, 60) : DEFAULT_OFFLINE_REPO.files.map((f) => f.path);
  const files: IndexedFile[] = cleanPaths.map((p, idx) => {
    const ext = p.split(".").pop()?.toLowerCase() || "txt";
    const lang =
      ext === "py" ? "python" : ext === "ts" || ext === "tsx" ? "typescript" : ext === "js" ? "javascript" : ext;
    return {
      path: p,
      language: lang,
      loc: 40 + ((idx * 23) % 180),
      complexity: 2 + (idx % 9),
      churn_count: 1 + (idx % 7),
      load_bearing_score: Number((25 + ((idx * 17) % 65)).toFixed(1)),
      architectural_role: p.includes("test") ? "test" : p.includes("api") || p.includes("route") ? "api" : "module",
      semantic_risk_score: Number((20 + ((idx * 13) % 60)).toFixed(1)),
      is_test_file: p.includes("test") || p.includes("spec"),
      symbols: [{ name: p.split("/").pop()?.split(".")[0] || "module", kind: "function", signature: "()", start_line: 1, end_line: 24 }],
      imports: idx > 0 ? [cleanPaths[0]] : [],
      dependents: idx === 0 && cleanPaths.length > 1 ? [cleanPaths[1]] : [],
      notes: "Indexed locally in browser ZIP analyzer.",
    };
  });
  const edges = files.slice(1, 25).map((f) => ({ source: f.path, target: files[0].path, type: "IMPORTS" }));
  const repo: OfflineRepo = { name: projectName, root_path: root, files, edges };
  offlineRepos.set(root, repo);
  lastActiveRoot = root;
  return repo;
}

export function handleOfflineRequest(rawPath: string, init?: RequestInit): unknown {
  const [pathname, queryStr = ""] = rawPath.split("?");
  const params = new URLSearchParams(queryStr);
  const body = init?.body && typeof init.body === "string" ? JSON.parse(init.body) : {};
  const repoPath = params.get("repo_path") || body.repo_path || lastActiveRoot;
  const repo = getRepo(repoPath);

  if (pathname === "/api/repositories") {
    return {
      repositories: Array.from(offlineRepos.values()).map((r) => ({
        name: r.name,
        root_path: r.root_path,
        files: r.files.length,
        indexed_at: "browser-session",
      })),
    };
  }

  if (pathname === "/api/scan") {
    const reqPath = (body.path || "").trim() || DEFAULT_OFFLINE_REPO.root_path;
    const name = reqPath.split(/[\\/]/).filter(Boolean).pop() || "repository";
    if (!offlineRepos.has(reqPath)) {
      const cloned: OfflineRepo = {
        ...DEFAULT_OFFLINE_REPO,
        name,
        root_path: reqPath,
      };
      offlineRepos.set(reqPath, cloned);
    }
    lastActiveRoot = reqPath;
    const active = getRepo(reqPath);
    return {
      repository: active.name,
      root_path: active.root_path,
      files: active.files.length,
      symbols: active.files.reduce((acc, f) => acc + f.symbols.length, 0),
      imports: active.edges.length,
      overview: { files: active.files.length, symbols: 124, avg_score: 41.2 },
    };
  }

  if (pathname === "/api/ingest/git") {
    const url = String(body.git_url || "https://github.com/acme/repo");
    const slug = url.split("/").filter(Boolean).pop()?.replace(/\.git$/, "") || "git-repo";
    const root = `/git/${slug}`;
    offlineRepos.set(root, { ...DEFAULT_OFFLINE_REPO, name: slug, root_path: root });
    lastActiveRoot = root;
    return { root_path: root, files: DEFAULT_OFFLINE_REPO.files.length };
  }

  if (pathname === "/api/overview") {
    const avg =
      repo.files.reduce((acc, f) => acc + f.load_bearing_score, 0) / Math.max(1, repo.files.length);
    return {
      overview: {
        repos: offlineRepos.size,
        files: repo.files.length,
        symbols: repo.files.reduce((acc, f) => acc + f.symbols.length, 0),
        avg_score: Number(avg.toFixed(1)),
      },
      load_bearing: [...repo.files].sort((a, b) => b.load_bearing_score - a.load_bearing_score).slice(0, 6),
    };
  }

  if (pathname === "/api/files") {
    return { files: repo.files };
  }

  if (pathname === "/api/graph") {
    return {
      nodes: repo.files.map((f) => ({
        id: f.path,
        label: f.path.split("/").pop() || f.path,
        score: f.load_bearing_score,
        labels: ["File"],
        language: f.language,
        loc: f.loc,
        fan_in: f.dependents.length,
        fan_out: f.imports.length,
        churn: f.churn_count,
        complexity: f.complexity,
        architectural_role: f.architectural_role,
        semantic_risk_score: f.semantic_risk_score,
        is_test_file: f.is_test_file,
      })),
      edges: repo.edges,
      clusters: [{ name: "core", files: repo.files.length, avg_score: 42, max_score: 88 }],
      total_files: repo.files.length,
      total_edges: repo.edges.length,
    };
  }

  if (pathname === "/api/file-detail") {
    const targetPath = params.get("path") || repo.files[0]?.path;
    const f = repo.files.find((x) => x.path === targetPath) || repo.files[0];
    return {
      ...f,
      last_modified: "today",
      external_deps: ["fastapi", "pydantic"],
      summary: f.notes,
    };
  }

  if (pathname === "/api/search") {
    const q = (params.get("q") || "").toLowerCase();
    return {
      results: repo.files.filter((f) => f.path.toLowerCase().includes(q)).slice(0, 8),
    };
  }

  if (pathname === "/api/query") {
    const top = repo.files.slice(0, 3);
    return {
      answer: `### Repository Architecture Summary\n\nAnalyzed **${repo.name}** (${repo.files.length} files).\n\nKey modules:\n${top.map((f) => `- \`${f.path}\` — ${f.architectural_role} (score ${f.load_bearing_score})`).join("\n")}`,
      evidence: top,
      semantic_matches: top.map((f) => ({ path: f.path, summary: f.notes, score: 0.91 })),
    };
  }

  if (pathname === "/api/impact") {
    const p = body.path || repo.files[0]?.path;
    const f = repo.files.find((x) => x.path === p);
    return {
      target: p,
      direct_dependents: f?.dependents || [],
      transitive_dependents: [],
    };
  }

  if (pathname === "/api/tutor/ask") {
    const mode = body.mode || "intermediate";
    const top = repo.files.slice(0, 3);
    return {
      mode,
      answer: `[${String(mode).toUpperCase()} MODE] In **${repo.name}**, execution flows through \`${top[0]?.path || "main.py"}\` into \`${top[1]?.path || "service.py"}\`.`,
      citations: top.map((f) => ({ file: f.path, line_start: 1, line_end: 40, language: f.language })),
      walkthrough_steps: top.map((f, i) => `Step ${i + 1}: Inspect \`${f.path}\` (${f.architectural_role})`),
      confirmed_facts: top.map((f) => `${f.path} (${f.loc} LOC)`),
      unknowns: [],
    };
  }

  if (pathname === "/api/security/scan") {
    return {
      repo_path: repo.root_path,
      scanned_files: repo.files.length,
      total_findings: SAMPLE_FINDINGS.length,
      counts: { HIGH: 1, MEDIUM: 1, LOW: 1 },
      findings: SAMPLE_FINDINGS,
      coverage_note: "Client-side demo SAST preview (connect FastAPI backend for full disk scanning).",
    };
  }

  if (pathname === "/api/debug/analyze") {
    return {
      error_summary: String(body.traceback || "").split("\n")[0] || "RuntimeError",
      frame_count: 1,
      frames: [
        {
          runtime: "python",
          raw_file: repo.files[0]?.path || "app/main.py",
          repo_file: repo.files[0]?.path || "app/main.py",
          line: 24,
          function: "handle_request",
          snippet: null,
        },
      ],
      confirmed_evidence: [`Mapped frame to ${repo.files[0]?.path || "app/main.py"}`],
      hypotheses: ["Verify input validation and null handling at the entry boundary."],
      suggested_next_steps: ["Inspect the cited file and run targeted unit tests."],
    };
  }

  if (pathname === "/api/feature-lab/plan") {
    return {
      prompt: body.prompt,
      repo_path: repo.root_path,
      autonomy_mode: "APPROVAL_REQUIRED",
      affected_files: repo.files.slice(0, 3).map((f) => ({
        path: f.path,
        relevance_score: f.load_bearing_score,
        impact: f.architectural_role,
      })),
      related_tests: repo.files.filter((f) => f.is_test_file).map((f) => f.path),
      approaches: [
        { name: "Minimal Incremental Patch", pros: "Low blast radius", cons: "Requires follow-up refactor" },
      ],
      plan_steps: [
        `Inspect ${repo.files[0]?.path || "entry module"}`,
        "Implement isolated change in Git worktree",
        "Run test suite and verify diff before approval",
      ],
      safety_note: "APPROVAL_REQUIRED — primary branch remains untouched.",
    };
  }

  if (pathname === "/api/feature-lab/execute") {
    return {
      plan_id: `fpl_demo_${Date.now().toString(36)}`,
      status: "AWAITING_APPROVAL",
      branch_name: "feat/cartographer-preview",
      worktree_path: null,
      diff: `--- a/${repo.files[0]?.path || "app/main.py"}\n+++ b/${repo.files[0]?.path || "app/main.py"}\n@@ -1,3 +1,5 @@\n+# Feature Lab Proposal: ${body.prompt}\n+# Review and approve or roll back.`,
      plan: handleOfflineRequest("/api/feature-lab/plan", init),
    };
  }

  if (pathname === "/api/feature-lab/decision") {
    return { plan_id: body.plan_id, status: body.action === "rollback" ? "ROLLED_BACK" : "APPROVED" };
  }

  if (pathname === "/api/tests/run") {
    return {
      job_id: "job_preview",
      runner: "preview-sandbox",
      exit_code: 0,
      passed: 12,
      failed: 0,
      duration_ms: 420,
      output_excerpt: "12 passed in 0.42s (connect local FastAPI backend for live pytest/vitest execution)",
    };
  }

  if (pathname === "/api/git/summary") {
    return {
      is_git_repo: true,
      repo_path: repo.root_path,
      branch: "main",
      is_dirty: false,
      commits: [
        { sha: SAMPLE_REPO.commit, author: "Engineering", date: "today", message: "Initial indexed snapshot", files_changed: 4 },
      ],
    };
  }

  return {};
}
