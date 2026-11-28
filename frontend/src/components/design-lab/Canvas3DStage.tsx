"use client";

import { useEffect, useRef } from "react";

export type Engine3DType =
  | "halftone-hud"
  | "wireframe-globe"
  | "orbital-gyroscope"
  | "isometric-voxels"
  | "dna-helix"
  | "torus-knot"
  | "terrain-mesh"
  | "particle-vortex"
  | "cube-tesseract"
  | "radar-sweep"
  | "matrix-rain-3d"
  | "liquid-orb";

type Props = {
  engine: Engine3DType;
  accent: string;
  accentSecondary: string;
  textColor: string;
  height?: number;
};

export function Canvas3DStage({
  engine,
  accent,
  accentSecondary,
  textColor,
  height = 240,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let t = 0;

    const spherePts = Array.from({ length: 42 }, (_, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 42);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      return {
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.sin(phi) * Math.sin(theta),
        z: Math.cos(phi),
      };
    });

    const render = () => {
      t += 0.016;
      const w = (canvas.width = canvas.clientWidth || 520);
      const h = (canvas.height = height);
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const rx = pointerRef.current.y * 0.55 + t * 0.32;
      const ry = pointerRef.current.x * 0.75 + t * 0.52;

      const project = (x: number, y: number, z: number, scale: number) => {
        const cosY = Math.cos(ry);
        const sinY = Math.sin(ry);
        const x1 = x * cosY - z * sinY;
        const z1 = z * cosY + x * sinY;
        const cosX = Math.cos(rx);
        const sinX = Math.sin(rx);
        const y2 = y * cosX - z1 * sinX;
        const z2 = z1 * cosX + y * sinX;
        const fov = 340 / (340 + z2 * scale);
        return { px: cx + x1 * scale * fov, py: cy + y2 * scale * fov, depth: z2, fov };
      };

      if (engine === "halftone-hud") {
        // ── Neuroform premium halftone dot-matrix sphere ──
        const radius = Math.min(w, h) * 0.37;
        const step = 11;
        const px = pointerRef.current.x;
        const py = pointerRef.current.y;

        // Radial glow behind sphere
        const glowGrad = ctx.createRadialGradient(cx + px * 20, cy + py * 20, 0, cx, cy, radius * 1.3);
        glowGrad.addColorStop(0, "rgba(140,20,20,0.55)");
        glowGrad.addColorStop(0.55, "rgba(100,10,10,0.25)");
        glowGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glowGrad;
        ctx.fillRect(0, 0, w, h);

        // Halftone dot grid on sphere surface
        for (let gy = -radius; gy <= radius; gy += step) {
          for (let gx = -radius; gx <= radius; gx += step) {
            const d = Math.hypot(gx, gy);
            if (d < radius) {
              const nz = Math.sqrt(Math.max(0, 1 - (d / radius) ** 2));
              // Breathing wave on the sphere surface
              const wave = Math.sin(gx * 0.045 + t * 2.4) * Math.cos(gy * 0.045 - t * 1.9);
              // Brighter center, fades at edge
              const brightness = 0.35 + nz * 0.65;
              const dotRadius = Math.max(0.8, nz * 4.2 + wave * 1.2);
              // Slight parallax toward pointer
              const sx = cx + gx + px * 18 * nz;
              const sy = cy + gy + py * 18 * nz;

              // Chromatic blue fringe (left)
              ctx.fillStyle = `rgba(56,189,248,${0.28 * brightness})`;
              ctx.beginPath();
              ctx.arc(sx - 2.5, sy + 0.5, dotRadius * 0.9, 0, Math.PI * 2);
              ctx.fill();
              // Chromatic red fringe (right)
              ctx.fillStyle = `rgba(239,68,68,${0.22 * brightness})`;
              ctx.beginPath();
              ctx.arc(sx + 2.5, sy - 0.5, dotRadius * 0.9, 0, Math.PI * 2);
              ctx.fill();
              // Core cream dot
              const alpha = Math.round(Math.min(255, 180 + brightness * 70)).toString(16).padStart(2, "0");
              ctx.fillStyle = `${textColor}${alpha}`;
              ctx.beginPath();
              ctx.arc(sx, sy, dotRadius * 0.72, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Full-width telemetry crosshairs
        ctx.strokeStyle = `${textColor}30`;
        ctx.lineWidth = 0.75;
        ctx.setLineDash([4, 8]);
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(w, cy);
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.stroke();
        ctx.setLineDash([]);

        // Reticle circle around sphere
        ctx.strokeStyle = `${textColor}22`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx + px * 12, cy + py * 12, radius * 1.06, 0, Math.PI * 2);
        ctx.stroke();

        // Corner tick marks
        const tk = 14;
        ctx.strokeStyle = `${textColor}55`;
        ctx.lineWidth = 1.2;
        [[0, 0], [w, 0], [0, h], [w, h]].forEach(([ex, ey]) => {
          const sx2 = ex === 0 ? ex + 10 : ex - 10;
          const sy2 = ey === 0 ? ey + 10 : ey - 10;
          ctx.beginPath();
          ctx.moveTo(ex === 0 ? ex + tk : ex - tk, sy2);
          ctx.lineTo(sx2, sy2);
          ctx.lineTo(sx2, ey === 0 ? ey + tk : ey - tk);
          ctx.stroke();
        });
      } else if (engine === "wireframe-globe") {
        const radius = Math.min(w, h) * 0.36;
        const projected = spherePts.map((n) => project(n.x, n.y, n.z, radius));
        ctx.lineWidth = 1;
        for (let i = 0; i < projected.length; i++) {
          for (let j = i + 1; j < projected.length; j++) {
            if (Math.hypot(projected[i].px - projected[j].px, projected[i].py - projected[j].py) < 74) {
              ctx.strokeStyle = i % 2 === 0 ? `${accent}55` : `${accentSecondary}44`;
              ctx.beginPath();
              ctx.moveTo(projected[i].px, projected[i].py);
              ctx.lineTo(projected[j].px, projected[j].py);
              ctx.stroke();
            }
          }
        }
        projected.forEach((p, idx) => {
          ctx.fillStyle = idx % 3 === 0 ? accentSecondary : accent;
          ctx.beginPath();
          ctx.arc(p.px, p.py, Math.max(1.8, 3.6 * p.fov), 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (engine === "isometric-voxels") {
        const cols = 4;
        const size = Math.min(w, h) * 0.12;
        for (let ix = -1; ix <= 2; ix++) {
          for (let iz = -1; iz <= 2; iz++) {
            const hBar = 0.4 + 0.5 * Math.abs(Math.sin(t * 2 + ix + iz));
            const pTop = project((ix - 0.5) * 0.55, -hBar, (iz - 0.5) * 0.55, size * 2.5);
            const pBot = project((ix - 0.5) * 0.55, 0.4, (iz - 0.5) * 0.55, size * 2.5);
            ctx.strokeStyle = (ix + iz) % 2 === 0 ? accent : accentSecondary;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(pBot.px, pBot.py);
            ctx.lineTo(pTop.px, pTop.py);
            ctx.stroke();
            ctx.fillStyle = textColor;
            ctx.beginPath();
            ctx.arc(pTop.px, pTop.py, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        void cols;
      } else if (engine === "dna-helix") {
        const scale = Math.min(w, h) * 0.34;
        for (let i = -10; i <= 10; i++) {
          const ang = i * 0.45 + t * 2;
          const y = i * 0.085;
          const p1 = project(Math.cos(ang) * 0.55, y, Math.sin(ang) * 0.55, scale);
          const p2 = project(Math.cos(ang + Math.PI) * 0.55, y, Math.sin(ang + Math.PI) * 0.55, scale);
          ctx.strokeStyle = `${textColor}33`;
          ctx.beginPath();
          ctx.moveTo(p1.px, p1.py);
          ctx.lineTo(p2.px, p2.py);
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(p1.px, p1.py, 3.2 * p1.fov, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = accentSecondary;
          ctx.beginPath();
          ctx.arc(p2.px, p2.py, 3.2 * p2.fov, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (engine === "torus-knot") {
        const scale = Math.min(w, h) * 0.22;
        ctx.beginPath();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.8;
        for (let i = 0; i <= 120; i++) {
          const a = (i / 120) * Math.PI * 2;
          const x = (Math.sin(a) + 2 * Math.sin(2 * a)) * 0.42;
          const y = (Math.cos(a) - 2 * Math.cos(2 * a)) * 0.42;
          const z = -Math.sin(3 * a) * 0.5;
          const p = project(x, y, z, scale);
          if (i === 0) ctx.moveTo(p.px, p.py);
          else ctx.lineTo(p.px, p.py);
        }
        ctx.stroke();
      } else if (engine === "particle-vortex") {
        const scale = Math.min(w, h) * 0.36;
        for (let i = 0; i < 65; i++) {
          const a = i * 0.35 + t * (1.2 + (i % 3) * 0.2);
          const r = (i / 65) * 1.1;
          const p = project(Math.cos(a) * r, (i % 5 - 2) * 0.08, Math.sin(a) * r, scale);
          ctx.fillStyle = i % 2 === 0 ? accent : accentSecondary;
          ctx.beginPath();
          ctx.arc(p.px, p.py, Math.max(1.2, 3 * p.fov), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (engine === "cube-tesseract") {
        const size = Math.min(w, h) * 0.24;
        const verts = [
          [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
          [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
        ];
        const edges = [
          [0, 1], [1, 2], [2, 3], [3, 0],
          [4, 5], [5, 6], [6, 7], [7, 4],
          [0, 4], [1, 5], [2, 6], [3, 7],
        ];
        const outer = verts.map(([x, y, z]) => project(x, y, z, size));
        const inner = verts.map(([x, y, z]) => project(x, y, z, size * 0.5));
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        edges.forEach(([a, b]) => {
          ctx.beginPath();
          ctx.moveTo(outer[a].px, outer[a].py);
          ctx.lineTo(outer[b].px, outer[b].py);
          ctx.stroke();
        });
        ctx.strokeStyle = accentSecondary;
        ctx.lineWidth = 1.1;
        edges.forEach(([a, b]) => {
          ctx.beginPath();
          ctx.moveTo(inner[a].px, inner[a].py);
          ctx.lineTo(inner[b].px, inner[b].py);
          ctx.stroke();
        });
        for (let i = 0; i < 8; i++) {
          ctx.strokeStyle = `${textColor}33`;
          ctx.beginPath();
          ctx.moveTo(outer[i].px, outer[i].py);
          ctx.lineTo(inner[i].px, inner[i].py);
          ctx.stroke();
        }
      } else if (engine === "radar-sweep") {
        const maxR = Math.min(w, h) * 0.38;
        [0.35, 0.68, 1].forEach((m) => {
          ctx.strokeStyle = `${accent}44`;
          ctx.beginPath();
          ctx.arc(cx, cy, maxR * m, 0, Math.PI * 2);
          ctx.stroke();
        });
        const ang = t * 1.8;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
        ctx.stroke();
        // Blips
        [0.4, 1.9, 3.8].forEach((b, idx) => {
          ctx.fillStyle = idx === 0 ? accentSecondary : accent;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(b) * maxR * 0.65, cy + Math.sin(b) * maxR * 0.65, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (engine === "terrain-mesh") {
        const cols = 16;
        const rows = 9;
        ctx.lineWidth = 1.1;
        for (let r = 0; r < rows; r++) {
          ctx.beginPath();
          ctx.strokeStyle = r % 2 === 0 ? `${accent}99` : `${accentSecondary}66`;
          for (let c = 0; c < cols; c++) {
            const nx = (c / (cols - 1) - 0.5) * 2.2;
            const nz = (r / (rows - 1) - 0.5) * 2.0;
            const ny = Math.sin(nx * 3 + t * 2) * Math.cos(nz * 3 + t) * 0.28;
            const p = project(nx, ny + 0.15, nz, Math.min(w, h) * 0.42);
            if (c === 0) ctx.moveTo(p.px, p.py);
            else ctx.lineTo(p.px, p.py);
          }
          ctx.stroke();
        }
      } else if (engine === "liquid-orb") {
        const baseR = Math.min(w, h) * 0.3;
        ctx.beginPath();
        ctx.strokeStyle = accent;
        ctx.fillStyle = `${accent}22`;
        ctx.lineWidth = 2;
        for (let a = 0; a <= 64; a++) {
          const ang = (a / 64) * Math.PI * 2;
          const wobble = Math.sin(ang * 4 + t * 3) * 8 + Math.cos(ang * 3 - t * 2) * 6;
          const px = cx + Math.cos(ang) * (baseR + wobble);
          const py = cy + Math.sin(ang) * (baseR + wobble);
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (engine === "orbital-gyroscope") {
        const rBase = Math.min(w, h) * 0.35;
        for (let ring = 0; ring < 3; ring++) {
          ctx.beginPath();
          ctx.strokeStyle = ring === 1 ? accentSecondary : accent;
          ctx.lineWidth = 1.5;
          for (let a = 0; a <= 48; a++) {
            const ang = (a / 48) * Math.PI * 2;
            const p = project(
              Math.cos(ang),
              Math.sin(ang) * (ring === 0 ? 0.35 : ring === 1 ? 0.85 : 0.6),
              Math.sin(ang + ring * 1.1) * 0.65,
              rBase
            );
            if (a === 0) ctx.moveTo(p.px, p.py);
            else ctx.lineTo(p.px, p.py);
          }
          ctx.stroke();
        }
      } else {
        // matrix-rain-3d
        const streams = 20;
        for (let i = 0; i < streams; i++) {
          const x = ((i + 0.5) / streams) * w;
          const yOffset = ((t * 90 + i * 47) % (h + 60)) - 30;
          const grad = ctx.createLinearGradient(x, yOffset - 50, x, yOffset + 12);
          grad.addColorStop(0, "transparent");
          grad.addColorStop(1, i % 3 === 0 ? accentSecondary : accent);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, yOffset - 50);
          ctx.lineTo(x, yOffset + 12);
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [engine, accent, accentSecondary, textColor, height]);

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: (e.clientX - rect.left) / rect.width - 0.5,
          y: (e.clientY - rect.top) / rect.height - 0.5,
        };
      }}
      onMouseLeave={() => {
        pointerRef.current = { x: 0, y: 0 };
      }}
      style={{ width: "100%", height, display: "block", cursor: "grab" }}
    />
  );
}
