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
        // ── Luminous Geodesic Cartographic Astrolabe (Image 1 Reference) ──
        const radius = Math.min(w, h) * 0.32;
        const px = pointerRef.current.x;
        const py = pointerRef.current.y;
        const ox = cx + px * 10;
        const oy = cy + py * 10;

        // Deep crimson-to-phosphor glow
        const glowGrad = ctx.createRadialGradient(ox, oy, 0, ox, oy, radius * 1.45);
        glowGrad.addColorStop(0, "rgba(243,239,230,0.22)");
        glowGrad.addColorStop(0.35, "rgba(255,42,60,0.20)");
        glowGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glowGrad;
        ctx.fillRect(0, 0, w, h);

        // Multi-axis tilted concentric orbital rings
        const rings = [
          { r: 1.24, tilt: 0.22, squash: 0.92, speed: 0.12, alpha: 0.35 },
          { r: 1.04, tilt: -0.34, squash: 0.48, speed: -0.18, alpha: 0.72 },
          { r: 1.04, tilt: 0.42, squash: 0.44, speed: 0.15, alpha: 0.68 },
          { r: 0.88, tilt: 0.08, squash: 0.88, speed: -0.1, alpha: 0.82 },
          { r: 0.70, tilt: -0.18, squash: 0.38, speed: 0.22, alpha: 0.65 },
          { r: 0.50, tilt: 0.25, squash: 0.95, speed: -0.2, alpha: 0.78 },
        ];
        rings.forEach((ring, idx) => {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(ring.tilt + t * ring.speed);
          ctx.scale(1, ring.squash);
          ctx.strokeStyle = `rgba(243,239,230,${ring.alpha})`;
          ctx.lineWidth = idx === 3 ? 1.4 : 0.9;
          ctx.beginPath();
          ctx.arc(0, 0, radius * ring.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // Inner geodesic sphere lattice
        const projected = spherePts.map((n) => project(n.x, n.y, n.z, radius * 0.82));
        ctx.lineWidth = 0.75;
        for (let i = 0; i < projected.length; i++) {
          for (let j = i + 1; j < projected.length; j++) {
            const dist = Math.hypot(projected[i].px - projected[j].px, projected[i].py - projected[j].py);
            if (dist < radius * 0.52) {
              ctx.strokeStyle = (i + j) % 7 === 0 ? "rgba(255,42,60,0.48)" : "rgba(243,239,230,0.28)";
              ctx.beginPath();
              ctx.moveTo(projected[i].px, projected[i].py);
              ctx.lineTo(projected[j].px, projected[j].py);
              ctx.stroke();
            }
          }
        }

        // Core isometric hex-cube inside astrolabe
        const coreR = radius * 0.24;
        ctx.strokeStyle = "rgba(243,239,230,0.88)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3 + t * 0.25;
          const vx = ox + Math.cos(ang) * coreR;
          const vy = oy + Math.sin(ang) * coreR;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
        for (let k = 0; k < 6; k += 2) {
          const ang = (k * Math.PI) / 3 + t * 0.25;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + Math.cos(ang) * coreR, oy + Math.sin(ang) * coreR);
          ctx.stroke();
        }

        // Orbital telemetry coordinate markers
        const markers = [
          { ang: -1.15, dist: 1.24, label: "3.3879" },
          { ang: -0.78, dist: 1.24, label: "7.909" },
          { ang: -0.15, dist: 1.28, label: "4.2608" },
          { ang: 0.22, dist: 1.28, label: "1.3322" },
          { ang: 1.65, dist: 1.26, label: "3637" },
          { ang: 2.75, dist: 1.26, label: "5.889" },
          { ang: -2.45, dist: 1.22, label: "3201" },
        ];
        ctx.font = "9px ui-monospace, SFMono-Regular, Menlo, monospace";
        markers.forEach((m) => {
          const mx = ox + Math.cos(m.ang + t * 0.05) * radius * m.dist;
          const my = oy + Math.sin(m.ang + t * 0.05) * radius * m.dist * 0.92;
          ctx.fillStyle = "rgba(243,239,230,0.9)";
          ctx.beginPath();
          ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(243,239,230,0.68)";
          ctx.fillText(m.label, mx + 6, my + 3);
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
