"use client";

import { useState } from "react";
import { SAMPLE_EDGES, SAMPLE_NODES, SampleNode } from "./sampleData";
import type { DesignPreset } from "./presets30";

type Props = {
  preset: DesignPreset;
  selectedNodeId: string;
  onSelectNode: (node: SampleNode) => void;
};

type GraphProjection = "3d-iso" | "orbital" | "flat";

export function ArchitectureGraphPreview({ preset, selectedNodeId, onSelectNode }: Props) {
  const [layerFilter, setLayerFilter] = useState<string>("all");
  const [projection, setProjection] = useState<GraphProjection>(
    preset.fx === "orbital" ? "orbital" : preset.fx === "isometric" || preset.fx === "grid3d" ? "3d-iso" : "3d-iso"
  );
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1);

  const visibleNodes =
    layerFilter === "all"
      ? SAMPLE_NODES
      : SAMPLE_NODES.filter((n) => n.layer === layerFilter);
  const visibleIds = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = SAMPLE_EDGES.filter(
    (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
  );
  const nodeMap = new Map(SAMPLE_NODES.map((n) => [n.id, n]));

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (projection === "flat") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: +(ny * -10).toFixed(2), y: +(nx * 12).toFixed(2) });
  };

  const stageTransform =
    projection === "flat"
      ? "none"
      : projection === "3d-iso"
        ? `rotateX(${14 + tilt.x}deg) rotateY(${tilt.y}deg) scale(${zoom})`
        : `rotateX(${6 + tilt.x}deg) rotateY(${tilt.y}deg) scale(${zoom})`;

  return (
    <div className="dl-card dl-card-3d" style={{ padding: 12 }}>
      <div className="dl-section-header" style={{ flexWrap: "wrap" }}>
        <div className="dl-section-title">
          <span>3D Architecture &amp; Dependency Canvas</span>
          <span className="dl-badge">
            {visibleNodes.length} nodes · {visibleEdges.length} edges
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {(
            [
              { id: "3d-iso", label: "3D Iso" },
              { id: "orbital", label: "Orbital" },
              { id: "flat", label: "2D Flat" },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setProjection(mode.id)}
              className={`dl-badge ${projection === mode.id ? "dl-badge-accent" : ""}`}
              style={{ cursor: "pointer", minHeight: 24 }}
            >
              {mode.label}
            </button>
          ))}

          <span style={{ opacity: 0.3 }}>|</span>

          {(["all", "api", "domain", "infra", "data"] as const).map((layer) => (
            <button
              key={layer}
              type="button"
              onClick={() => setLayerFilter(layer)}
              className={`dl-badge ${layerFilter === layer ? "dl-badge-accent" : ""}`}
              style={{ cursor: "pointer", minHeight: 24 }}
            >
              {layer.toUpperCase()}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.25, +(z + 0.1).toFixed(2)))}
            className="dl-badge"
            style={{ cursor: "pointer", minHeight: 24 }}
            title="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.1).toFixed(2)))}
            className="dl-badge"
            style={{ cursor: "pointer", minHeight: 24 }}
            title="Zoom out"
          >
            -
          </button>
        </div>
      </div>

      <div
        className="dl-graph-canvas"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      >
        <div className="dl-graph-3d-stage" style={{ transform: stageTransform }}>
          <svg
            className="dl-graph-svg"
            viewBox="0 0 680 350"
            role="img"
            aria-label="Interactive 3D architecture dependency graph"
          >
            <defs>
              <marker
                id={`arrow-${preset.id}`}
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L0,6 L7,3 z" fill={preset.accent} />
              </marker>
            </defs>

            {/* Orbital 3D Rings */}
            {projection === "orbital" && (
              <g className="dl-orbit-ring" opacity="0.28">
                <circle
                  cx="340"
                  cy="175"
                  r="145"
                  fill="none"
                  stroke={preset.accent}
                  strokeDasharray="6 6"
                  strokeWidth="1"
                />
                <circle
                  cx="340"
                  cy="175"
                  r="95"
                  fill="none"
                  stroke={preset.accentSecondary}
                  strokeWidth="1"
                />
              </g>
            )}

            {visibleEdges.map((edge) => {
              const src = nodeMap.get(edge.source);
              const tgt = nodeMap.get(edge.target);
              if (!src || !tgt) return null;
              const isHighlighted =
                src.id === selectedNodeId || tgt.id === selectedNodeId;
              return (
                <g key={`${edge.source}-${edge.target}`}>
                  <line
                    x1={src.x + 68}
                    y1={src.y + 22}
                    x2={tgt.x + 68}
                    y2={tgt.y + 22}
                    className={isHighlighted ? "dl-edge-flow" : ""}
                    stroke={
                      isHighlighted
                        ? preset.accent
                        : preset.isLight
                          ? "rgba(15,23,42,0.22)"
                          : "rgba(255,255,255,0.2)"
                    }
                    strokeWidth={isHighlighted ? 2.2 : 1.25}
                    strokeDasharray={edge.kind === "inferred" ? "5 4" : undefined}
                    markerEnd={`url(#arrow-${preset.id})`}
                  />
                  <text
                    x={(src.x + tgt.x) / 2 + 68}
                    y={(src.y + tgt.y) / 2 + 16}
                    fill={preset.textMuted}
                    fontSize="9"
                    textAnchor="middle"
                    fontFamily="monospace"
                  >
                    {edge.label}
                  </text>
                </g>
              );
            })}

            {visibleNodes.map((node) => {
              const selected = node.id === selectedNodeId;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={() => onSelectNode(node)}
                  style={{ cursor: "pointer" }}
                >
                  {/* 3D Depth Shadow Plate */}
                  {projection !== "flat" && (
                    <rect
                      x="4"
                      y="5"
                      width="136"
                      height="44"
                      rx={parseInt(preset.radius, 10) || 6}
                      fill={selected ? preset.accent : "rgba(0,0,0,0.45)"}
                      opacity={selected ? 0.22 : 0.6}
                    />
                  )}
                  <rect
                    width="136"
                    height="44"
                    rx={parseInt(preset.radius, 10) || 6}
                    fill={preset.isLight ? "#ffffff" : "rgba(15,17,24,0.95)"}
                    stroke={selected ? preset.accent : preset.borderStrong}
                    strokeWidth={selected ? 2 : 1}
                  />
                  <text
                    x="10"
                    y="18"
                    fill={preset.text}
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="monospace"
                  >
                    {node.label}
                  </text>
                  <text
                    x="10"
                    y="33"
                    fill={node.riskScore >= 70 ? "#f43f5e" : preset.textMuted}
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {node.layer.toUpperCase()} · risk {node.riskScore}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 8,
          fontSize: 11,
          color: "var(--dl-text-muted)",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <span>Move pointer over canvas for live 3D parallax · Animated edges = active flow</span>
        <span>Click any node to update Contextual Inspector</span>
      </div>
    </div>
  );
}
