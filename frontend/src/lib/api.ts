import {
  handleOfflineRequest,
  parseZipFilenamesInBrowser,
  registerOfflineZipRepo,
} from "./localFallback";

export type Overview = {
  overview: {
    repos?: number;
    files?: number;
    symbols?: number;
    avg_score?: number;
  };
  load_bearing: LoadBearingFile[];
};

export type RepositoryInfo = {
  name: string;
  root_path: string;
  files: number;
  indexed_at?: string;
};

export type LoadBearingFile = {
  path: string;
  language: string;
  loc: number;
  complexity: number;
  churn_count: number;
  load_bearing_score: number;
  architectural_role?: string;
  semantic_risk_score?: number;
  is_test_file?: boolean;
};

export type GraphData = {
  nodes: Array<{ 
    id: string; 
    label: string; 
    score: number; 
    labels: string[]; 
    language?: string; 
    loc?: number; 
    fan_in?: number; 
    fan_out?: number; 
    churn?: number; 
    complexity?: number;
    architectural_role?: string;
    semantic_risk_score?: number;
    is_test_file?: boolean;
    framework?: string;
    is_dead_code?: boolean;
  }>;
  edges: Array<{ source: string; target: string; type: string }>;
  clusters?: Array<{ name: string; files: number; avg_score: number; max_score: number; cohesion?: number; coupling?: number; extraction_readiness?: string }>;
  total_files?: number;
  total_edges?: number;
  truncated?: boolean;
  node_limit?: number;
  edge_limit?: number;
};

export type SemanticMatch = {
  path: string;
  summary: string;
  score: number;
};

export type AskResponse = {
  answer: string;
  evidence: Array<Record<string, unknown>>;
  semantic_matches: SemanticMatch[];
};

export type FileDetail = {
  path: string;
  language: string;
  loc: number;
  complexity: number;
  churn_count: number;
  last_modified: string | null;
  load_bearing_score: number;
  architectural_role?: string;
  is_test_file?: boolean;
  test_category?: string;
  framework?: string;
  architecture_layer?: string;
  semantic_risk_score?: number;
  risk_category?: string;
  is_dead_code?: boolean;
  dead_code_category?: string;
  needs_summary?: boolean;
  symbols: Array<{
    name: string;
    kind: string;
    signature: string | null;
    start_line: number;
    end_line: number;
  }>;
  imports: string[];
  dependents: string[];
  external_deps: string[];
  summary?: string;
  risk_components?: {
    fan_in: number;
    fan_out: number;
    complexity: number;
    churn_count: number;
    fan_in_normalized: number;
    complexity_normalized: number;
    churn_normalized: number;
    fan_out_normalized: number;
  };
};

export async function scanRepo(path: string, summarize = false, incremental = true) {
  return request("/api/scan", {
    method: "POST",
    body: JSON.stringify({ path, summarize, incremental })
  });
}

export async function getRepositories(): Promise<{ repositories: RepositoryInfo[] }> {
  return request("/api/repositories");
}

export async function getFiles(repoPath?: string): Promise<{ files: Array<{ path: string; language: string; loc: number; complexity: number; churn_count: number; load_bearing_score: number; architectural_role?: string; semantic_risk_score?: number; is_test_file?: boolean; }> }> {
  return request(withRepoPath("/api/files", repoPath));
}

export async function getOverview(repoPath?: string): Promise<Overview> {
  return request(withRepoPath("/api/overview", repoPath));
}

export async function getGraph(repoPath?: string, limit = 80, pathPrefix?: string): Promise<GraphData> {
  return request(withQuery("/api/graph", { repo_path: repoPath, limit, path_prefix: pathPrefix }));
}

export async function askQuestion(question: string, repoPath?: string): Promise<AskResponse> {
  return request("/api/query", {
    method: "POST",
    body: JSON.stringify({ question, repo_path: repoPath })
  });
}

export async function searchFiles(query: string, repoPath?: string): Promise<{ results: any[] }> {
  return request(withQuery("/api/search", { q: query, repo_path: repoPath }));
}

export async function analyzeImpact(path: string, depth = 3, repoPath?: string) {
  return request("/api/impact", {
    method: "POST",
    body: JSON.stringify({ path, depth, repo_path: repoPath })
  });
}

export async function getFileDetail(
  path: string,
  repoPath?: string
): Promise<FileDetail> {
  const params = new URLSearchParams({ path });
  if (repoPath) params.set("repo_path", repoPath);
  return request(`/api/file-detail?${params.toString()}`);
}

export async function generateSummaries(repoPath: string, maxFiles?: number) {
  return request("/api/summaries", {
    method: "POST",
    body: JSON.stringify({ repo_path: repoPath, max_files: maxFiles })
  });
}

export type SecurityScanResult = {
  repo_path: string;
  scanned_files: number;
  total_findings: number;
  counts: { HIGH: number; MEDIUM: number; LOW: number };
  findings: Array<{
    id: string;
    severity: "HIGH" | "MEDIUM" | "LOW";
    category: string;
    file: string;
    line: number;
    title: string;
    evidence: string;
    remediation: string;
    confidence: string;
  }>;
  coverage_note: string;
};

export type DebugAnalyzeResult = {
  error_summary: string;
  frame_count: number;
  frames: Array<{
    runtime: string;
    raw_file: string;
    repo_file: string | null;
    line: number;
    function: string;
    snippet: string | null;
  }>;
  confirmed_evidence: string[];
  hypotheses: string[];
  suggested_next_steps: string[];
};

export type FeatureLabPlanResult = {
  prompt: string;
  repo_path: string;
  autonomy_mode: string;
  affected_files: Array<{ path: string; relevance_score: number; impact: string }>;
  related_tests: string[];
  approaches: Array<{ name: string; pros: string; cons: string }>;
  plan_steps: string[];
  safety_note: string;
};

export type GitSummaryResult = {
  is_git_repo: boolean;
  repo_path: string;
  branch: string | null;
  is_dirty: boolean;
  commits: Array<{
    sha: string;
    author: string;
    date: string;
    message: string;
    files_changed: number;
  }>;
};

export async function runSecurityScan(repoPath: string): Promise<SecurityScanResult> {
  return request("/api/security/scan", {
    method: "POST",
    body: JSON.stringify({ repo_path: repoPath }),
  });
}

export async function analyzeTraceback(
  traceback: string,
  repoPath?: string
): Promise<DebugAnalyzeResult> {
  return request("/api/debug/analyze", {
    method: "POST",
    body: JSON.stringify({ traceback, repo_path: repoPath }),
  });
}

export async function planFeatureLab(
  prompt: string,
  repoPath: string
): Promise<FeatureLabPlanResult> {
  return request("/api/feature-lab/plan", {
    method: "POST",
    body: JSON.stringify({ prompt, repo_path: repoPath }),
  });
}

export async function getGitSummary(repoPath: string, limit = 15): Promise<GitSummaryResult> {
  return request("/api/git/summary", {
    method: "POST",
    body: JSON.stringify({ repo_path: repoPath, limit }),
  });
}

export type TutorMode = "beginner" | "intermediate" | "advanced";

export type TutorResponse = {
  mode: TutorMode;
  answer: string;
  citations: Array<{ file: string; line_start: number; line_end: number; language: string }>;
  walkthrough_steps: string[];
  confirmed_facts: string[];
  unknowns: string[];
};

export type TestRunResult = {
  job_id: string;
  runner: string;
  exit_code: number;
  passed: number;
  failed: number;
  duration_ms: number;
  output_excerpt: string;
};

export type FeatureWorktreeResult = {
  plan_id: string;
  status: string;
  branch_name: string | null;
  worktree_path: string | null;
  diff: string;
  plan: FeatureLabPlanResult;
};

export async function ingestZipRepo(file: File, projectName?: string) {
  const base = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";
  const form = new FormData();
  form.append("file", file);
  const name = projectName || file.name.replace(/\.zip$/i, "");
  form.append("project_name", name);
  try {
    const res = await fetch(`${base}/api/ingest/zip`, { method: "POST", body: form });
    if (!res.ok) throw new Error((await res.text()) || res.statusText);
    return res.json();
  } catch (err) {
    if (typeof window !== "undefined" && !process.env.VITEST) {
      const names = await parseZipFilenamesInBrowser(file);
      const repo = registerOfflineZipRepo(name, names);
      return { root_path: repo.root_path, files: repo.files.length };
    }
    throw err;
  }
}

export async function ingestGitRepo(gitUrl: string) {
  return request("/api/ingest/git", {
    method: "POST",
    body: JSON.stringify({ git_url: gitUrl }),
  });
}

export async function askTutor(
  question: string,
  mode: TutorMode,
  repoPath?: string
): Promise<TutorResponse> {
  return request("/api/tutor/ask", {
    method: "POST",
    body: JSON.stringify({ question, mode, repo_path: repoPath }),
  });
}

export async function runSandboxTests(repoPath: string, target?: string): Promise<TestRunResult> {
  return request("/api/tests/run", {
    method: "POST",
    body: JSON.stringify({ repo_path: repoPath, target }),
  });
}

export async function executeFeatureWorktree(
  prompt: string,
  repoPath: string
): Promise<FeatureWorktreeResult> {
  return request("/api/feature-lab/execute", {
    method: "POST",
    body: JSON.stringify({ prompt, repo_path: repoPath }),
  });
}

export async function decideFeaturePlan(
  planId: string,
  action: "approve" | "rollback",
  repoPath?: string
) {
  return request("/api/feature-lab/decision", {
    method: "POST",
    body: JSON.stringify({ plan_id: planId, action, repo_path: repoPath }),
  });
}

export async function getFileContent(repoPath: string, filePath: string): Promise<{ file_path: string; content: string }> {
  return request(withQuery("/api/file-content", { repo_path: repoPath, file_path: filePath }));
}

export async function saveFileContent(repoPath: string, filePath: string, content: string) {
  return request("/api/file-content", {
    method: "PUT",
    body: JSON.stringify({ repo_path: repoPath, file_path: filePath, content }),
  });
}

export async function getGraphCycles(repoPath?: string): Promise<{ cycles: string[][] }> {
  return request(withRepoPath("/api/graph/cycles", repoPath));
}

export async function getGraphFlows(repoPath?: string): Promise<{ flows: Array<{ entry: string; steps: string[]; depth: number }> }> {
  return request(withRepoPath("/api/graph/flows", repoPath));
}

export function withRepoPath(path: string, repoPath?: string) {
  return withQuery(path, { repo_path: repoPath });
}

export function withQuery(
  path: string,
  params: Record<string, string | number | undefined>
) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

async function request(path: string, init?: RequestInit) {
  const base = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";
  const apiToken = process.env.NEXT_PUBLIC_API_TOKEN;
  try {
    const response = await fetch(`${base}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(apiToken ? { "X-API-Key": apiToken } : {}),
        ...(init?.headers ?? {})
      }
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || response.statusText);
    }
    return response.json();
  } catch (err) {
    // When running in the browser without a reachable FastAPI backend (e.g. Vercel frontend),
    // seamlessly fall back to the built-in interactive workspace dataset & browser ZIP parser.
    if (typeof window !== "undefined" && !process.env.VITEST && err instanceof TypeError) {
      return handleOfflineRequest(path, init);
    }
    throw err;
  }
}
