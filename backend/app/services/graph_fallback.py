"""Graph snapshot helpers: Neo4j-offline fallback, cycle detection, flows, hybrid retrieval."""

from __future__ import annotations

import re
from collections import defaultdict
from pathlib import Path
from typing import Any

from app.models.graph import RepositoryGraph
from app.services.persistence import persistence


def serialize_graph(graph: RepositoryGraph) -> dict[str, Any]:
    """Convert a RepositoryGraph into a compact JSON-serializable snapshot."""
    return {
        "root_path": str(graph.root_path),
        "name": str(graph.name),
        "files": [f.model_dump() for f in graph.files if hasattr(f, "model_dump")],
        "symbols": [s.model_dump() for s in graph.symbols if hasattr(s, "model_dump")],
        "imports": [e.model_dump() for e in graph.imports if hasattr(e, "model_dump")],
    }


def save_snapshot(workspace_id: str, graph: RepositoryGraph) -> None:
    if not isinstance(getattr(graph, "root_path", None), str):
        return
    persistence.save_graph_snapshot(
        workspace_id=workspace_id,
        repo_path=graph.root_path,
        name=str(graph.name),
        graph_data=serialize_graph(graph),
    )


def snapshot_to_graph_response(
    snap: dict[str, Any],
    limit: int = 80,
    edge_limit: int = 250,
    path_prefix: str | None = None,
) -> dict[str, Any]:
    files = snap.get("files", [])
    imports = snap.get("imports", [])
    if path_prefix:
        files = [f for f in files if f["path"].startswith(path_prefix)]

    fan_in: dict[str, int] = defaultdict(int)
    fan_out: dict[str, int] = defaultdict(int)
    for imp in imports:
        src = imp.get("source_path")
        tgt = imp.get("target_path")
        if src and tgt and src != tgt:
            fan_out[src] += 1
            fan_in[tgt] += 1

    sorted_files = sorted(
        files,
        key=lambda f: (f.get("load_bearing_score", 0), fan_in[f["path"]] + f.get("loc", 0)),
        reverse=True,
    )[:limit]
    included = {f["path"] for f in sorted_files}

    nodes = [
        {
            "id": f["path"],
            "label": Path(f["path"]).name,
            "score": f.get("load_bearing_score", 0),
            "labels": ["File"],
            "language": f.get("language"),
            "loc": f.get("loc", 0),
            "fan_in": fan_in[f["path"]],
            "fan_out": fan_out[f["path"]],
            "churn": f.get("churn_count", 0),
            "complexity": f.get("complexity", 0),
            "architectural_role": f.get("architectural_role"),
            "semantic_risk_score": f.get("semantic_risk_score"),
            "is_test_file": f.get("is_test_file", False),
            "framework": f.get("framework"),
            "is_dead_code": f.get("is_dead_code", False),
        }
        for f in sorted_files
    ]

    edges = []
    for imp in imports:
        src = imp.get("source_path")
        tgt = imp.get("target_path")
        if src in included and tgt in included and src != tgt:
            edges.append({"source": src, "target": tgt, "type": "IMPORTS"})
            if len(edges) >= edge_limit:
                break

    clusters_map: dict[str, list[dict]] = defaultdict(list)
    for f in snap.get("files", []):
        top_dir = f["path"].split("/")[0] if "/" in f["path"] else "root"
        clusters_map[top_dir].append(f)

    clusters = [
        {
            "name": k,
            "files": len(v),
            "avg_score": round(sum(x.get("load_bearing_score", 0) for x in v) / max(1, len(v)), 2),
            "max_score": round(max((x.get("load_bearing_score", 0) for x in v), default=0), 2),
        }
        for k, v in sorted(clusters_map.items(), key=lambda kv: len(kv[1]), reverse=True)[:12]
    ]

    return {
        "nodes": nodes,
        "edges": edges,
        "clusters": clusters,
        "total_files": len(snap.get("files", [])),
        "total_edges": len(imports),
        "truncated": len(snap.get("files", [])) > len(nodes),
        "node_limit": limit,
        "edge_limit": edge_limit,
    }


def snapshot_overview(snap: dict[str, Any]) -> dict[str, Any]:
    files = snap.get("files", [])
    symbols = snap.get("symbols", [])
    avg = round(
        sum(f.get("load_bearing_score", 0) for f in files) / max(1, len(files)), 2
    )
    load_bearing = sorted(
        files, key=lambda f: f.get("load_bearing_score", 0), reverse=True
    )[:10]
    return {
        "overview": {
            "repos": 1,
            "files": len(files),
            "symbols": len(symbols),
            "avg_score": avg,
        },
        "load_bearing": load_bearing,
    }


def snapshot_file_detail(snap: dict[str, Any], path: str) -> dict[str, Any] | None:
    files = {f["path"]: f for f in snap.get("files", [])}
    f = files.get(path)
    if not f:
        return None
    symbols = [
        {
            "name": s["name"],
            "kind": s["kind"],
            "signature": s.get("signature"),
            "start_line": s["start_line"],
            "end_line": s["end_line"],
        }
        for s in snap.get("symbols", [])
        if s["file_path"] == path
    ]
    imports = sorted(
        {
            i["target_path"]
            for i in snap.get("imports", [])
            if i["source_path"] == path and i.get("target_path")
        }
    )
    dependents = sorted(
        {i["source_path"] for i in snap.get("imports", []) if i.get("target_path") == path}
    )
    external = sorted(
        {
            i["target"]
            for i in snap.get("imports", [])
            if i["source_path"] == path and not i.get("target_path")
        }
    )
    return {
        **f,
        "symbols": symbols,
        "imports": imports,
        "dependents": dependents,
        "external_deps": external,
    }


def find_cycles(snap: dict[str, Any], max_cycles: int = 12) -> list[list[str]]:
    """Detect circular import cycles in the resolved file dependency graph."""
    adj: dict[str, list[str]] = defaultdict(list)
    for imp in snap.get("imports", []):
        src = imp.get("source_path")
        tgt = imp.get("target_path")
        if src and tgt and src != tgt:
            adj[src].append(tgt)

    visited: set[str] = set()
    stack: list[str] = []
    on_stack: set[str] = set()
    cycles: list[list[str]] = []

    def dfs(node: str) -> None:
        if len(cycles) >= max_cycles:
            return
        visited.add(node)
        stack.append(node)
        on_stack.add(node)
        for nxt in adj.get(node, []):
            if nxt not in visited:
                dfs(nxt)
            elif nxt in on_stack:
                idx = stack.index(nxt)
                cycles.append(stack[idx:] + [nxt])
                if len(cycles) >= max_cycles:
                    break
        stack.pop()
        on_stack.remove(node)

    for node in list(adj.keys()):
        if node not in visited:
            dfs(node)
            if len(cycles) >= max_cycles:
                break
    return cycles


def trace_execution_flows(snap: dict[str, Any], max_flows: int = 8) -> list[dict[str, Any]]:
    """Identify likely entry points and trace multi-hop import/execution chains."""
    files = snap.get("files", [])
    adj: dict[str, list[str]] = defaultdict(list)
    in_deg: dict[str, int] = defaultdict(int)
    for imp in snap.get("imports", []):
        src = imp.get("source_path")
        tgt = imp.get("target_path")
        if src and tgt and src != tgt:
            if tgt not in adj[src]:
                adj[src].append(tgt)
            in_deg[tgt] += 1

    entry_candidates = [
        f["path"]
        for f in files
        if not f.get("is_test_file")
        and (
            in_deg[f["path"]] == 0
            or any(
                tok in f["path"].lower()
                for tok in ("main.", "app.", "page.", "route", "index.", "cli.", "server.")
            )
        )
    ]

    flows: list[dict[str, Any]] = []
    for entry in entry_candidates[:max_flows]:
        chain = [entry]
        cur = entry
        seen = {entry}
        for _ in range(5):
            nxts = [n for n in adj.get(cur, []) if n not in seen]
            if not nxts:
                break
            cur = nxts[0]
            seen.add(cur)
            chain.append(cur)
        flows.append({"entry": entry, "steps": chain, "depth": len(chain)})
    return flows


def hybrid_retrieve(
    snap: dict[str, Any],
    question: str,
    max_files: int = 6,
) -> list[dict[str, Any]]:
    """Bounded, deduplicated retrieval combining filename/symbol match + dependency expansion."""
    tokens = [t.lower() for t in re.findall(r"[a-zA-Z0-9_]{3,}", question)]
    files = snap.get("files", [])
    symbols_by_file: dict[str, list[dict]] = defaultdict(list)
    for sym in snap.get("symbols", []):
        symbols_by_file[sym["file_path"]].append(sym)

    scored: list[tuple[float, dict[str, Any]]] = []
    for f in files:
        p = f["path"].lower()
        syms = symbols_by_file.get(f["path"], [])
        sym_names = " ".join(s["name"].lower() for s in syms)
        score = 0.0
        matched: list[str] = []
        for tok in tokens:
            if tok in p:
                score += 3.0
                matched.append(tok)
            if tok in sym_names:
                score += 2.0
                matched.append(tok)
        score += min(2.0, f.get("load_bearing_score", 0) * 0.1)
        if score > 0 or not tokens:
            scored.append(
                (score, {**f, "matched_words": sorted(set(matched)), "symbols": syms[:8]})
            )

    scored.sort(key=lambda x: x[0], reverse=True)
    selected = [item for _, item in scored[:max_files]]

    # Read bounded, secret-redacted snippet from disk if repo exists locally
    root = Path(snap.get("root_path", ""))
    for item in selected:
        fpath = root / item["path"]
        snippet = ""
        if fpath.exists() and fpath.is_file():
            try:
                raw_lines = fpath.read_text(encoding="utf-8", errors="ignore").splitlines()[:45]
                pat = r"((?:api_key|secret|password|token)\s*=\s*['\"])[^'\"]+"
                redacted = [
                    re.sub(pat, r"\1[REDACTED]", ln, flags=re.I)
                    for ln in raw_lines
                ]
                snippet = "\n".join(f"{i+1}: {ln}" for i, ln in enumerate(redacted))
            except OSError:
                snippet = ""
        item["snippet"] = snippet
    return selected
