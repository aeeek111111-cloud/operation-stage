/**
 * Only if WebGL2 cannot start at all: the same curve, ray-lit by hand on a 2D canvas.
 * Depth-sorted glass segments with a light edge, a dark edge and a soft drop shadow.
 */
import * as THREE from 'three';
import { SCALE, frontFor, strandPoint, turnsFor, type CurveState } from './genomeGeometry';
import type { GenomeState } from './genomeTypes';

const v = new THREE.Vector3();

export function drawFallback(ctx: CanvasRenderingContext2D, w: number, h: number, s: GenomeState, time: number) {
  const week = Math.min(1, s.weekKm / Math.max(1, s.weekGoal));
  const c: CurveState = { front: frontFor(week), turns: turnsFor(week), phase: 0, breath: Math.sin(time * 0.63), time, pact: 0, lead: 1 };
  const rot = new THREE.Euler(-0.46 + Math.sin(time * 0.31) * 0.05, 0.4 + Math.sin(time * 0.23) * 0.1, -0.07);
  const m = new THREE.Matrix4().makeRotationFromEuler(rot);
  const k = Math.min(w, h) / (2 * 1.7 * SCALE);
  const seg: { x0: number; y0: number; x1: number; y1: number; z: number; s: number; u: number }[] = [];
  for (const strand of [0, 1] as const) {
    let px = 0;
    let py = 0;
    for (let i = 0; i <= 220; i++) {
      const u = i / 220;
      strandPoint(u, strand, c, v).applyMatrix4(m);
      const x = w / 2 + v.x * k;
      const y = h / 2 - v.y * k;
      if (i) seg.push({ x0: px, y0: py, x1: x, y1: y, z: v.z, s: strand, u });
      px = x;
      py = y;
    }
  }
  seg.sort((a, b) => a.z - b.z);
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = 'round';
  const pass = (dx: number, dy: number, width: number, color: (g: (typeof seg)[0]) => string) => {
    for (const g of seg) {
      ctx.strokeStyle = color(g);
      ctx.lineWidth = width * (g.s ? 0.62 : 1) * (1 + g.z / (SCALE * 6));
      ctx.beginPath();
      ctx.moveTo(g.x0 + dx, g.y0 + dy);
      ctx.lineTo(g.x1 + dx, g.y1 + dy);
      ctx.stroke();
    }
  };
  const t = Math.min(w, h) / 60;
  pass(t * 0.4, t * 1.6, t * 2.2, () => 'rgba(45,38,28,0.05)');
  pass(0, 0, t * 1.9, (g) => (g.u <= (g.s ? s.dayKm / s.dayGoal : week) ? 'rgba(45,106,79,0.9)' : 'rgba(104,185,132,0.45)'));
  pass(0, 0, t * 1.2, (g) => (g.u <= (g.s ? s.dayKm / s.dayGoal : week) ? 'rgba(104,185,132,0.95)' : 'rgba(236,245,238,0.9)'));
  pass(-t * 0.35, -t * 0.4, t * 0.38, () => 'rgba(255,255,255,0.85)');
}
