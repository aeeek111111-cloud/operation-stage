/* „Athletic Corpus“ – dein 2. sportliches Ich als 3D-Partikel-Skulptur + 5D-Pact-Orbit.
 *
 * Eine gemeinsame Canvas-Engine (./ParticleEngine3D.js), keine 3D-Bibliothek, kein Framer Motion.
 * Zwilling: ~2.650 Körperpartikel (parametrische Flächen mit Jitter), ~120 Faserlinien, Matcha-Herz,
 * 2 Gold-Orbit-Ringe (~450). Datenbindung: je höher die Säule, desto dichter & heller die Zone.
 * Semantic Zoom: 0,8–1,25× Skulptur · 1,25–1,85× Mono-Labels an projizierten 3D-Punkten · ab 1,85× Deep-Dive-Card.
 * Alle Werte kommen als Props – keine Marke, keine Fantasiewerte in dieser Datei.
 */
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { createEngine, makeCloud, addPoint, makeLines, addLine, seeded, GA, BODY, SAGE, GOLD, SAGE_HI, GOLD_HI } from './ParticleEngine3D.js';

const ZMIN = 0.8, ZMAX = 2.8, Z2 = 1.25, Z3 = 1.85;
const YAW0 = -0.95, PITCH0 = 0.1, L0 = [-14, -6, 0];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const n0 = (v) => (Number.isFinite(+v) ? +v : 0);
const de = (v, d = 1) => n0(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pace = (s) => (n0(s) > 0 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '–');
const pad2 = (v) => String(Math.round(n0(v))).padStart(2, '0');
const prefersReduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
const EASE = 'cubic-bezier(0.22,1,0.36,1)';

/* Zonen → Datenbindung */
const Z_HEAD = 0, Z_CHEST = 1, Z_LEGS = 2, Z_ARMS = 3, Z_RING = 4, Z_AMB = 5, Z_HEART = 6;
const LINE_STYLE = ['rgba(244,242,236,0.14)', 'rgba(143,179,153,0.26)', 'rgba(214,190,138,0.16)'];

/* ── Geometrie-Helfer ── */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rotXY = (c, x, y, z, a) => [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a), c[2] + z];

/* Ring-Punkt: Kreis in der x-z-Ebene, gekippt um x (tx) und z (tz) */
function ringPos(o, ctr, R, h, th, tx, tz) {
  const px = R * Math.cos(th), py = h, pz = R * Math.sin(th);
  const y1 = py * Math.cos(tx) - pz * Math.sin(tx), z1 = py * Math.sin(tx) + pz * Math.cos(tx);
  o[0] = ctr[0] + px * Math.cos(tz) - y1 * Math.sin(tz); o[1] = ctr[1] + px * Math.sin(tz) + y1 * Math.cos(tz); o[2] = ctr[2] + z1;
  return o;
}

/* Laufpose: x = vorn, y = unten, z = seitlich (−z = links). Einheiten ≈ px bei 1×. */
const LEAN = 0.12;
const J = {
  head: [15, -127, 0], neck0: [8, -97, 0], neck1: [12, -111, 0],
  chest: [6, -66, 0], abd: [2, -28, 0], pelvis: [0, -3, 0],
  shL: [7, -89, -29], shR: [7, -89, 29],
  elL: [-18, -52, -28], haL: [14, -29, -24], elR: [37, -54, 28], haR: [64, -77, 22],
  hipL: [1, 5, -13], hipR: [1, 5, 13],
  knL: [60, 47, -13], anL: [37, 112, -12], toL: [60, 119, -12],
  knR: [-25, 74, 13], anR: [-85, 108, 12], toR: [-97, 128, 12],
};
const HC = [17, -67, -6];

function buildAthlete(litA, litB) {
  const r = seeded(20261214);
  const c = makeCloud(3700); const L = makeLines(360);
  const pt = (p, col, size, alpha, zone) => addPoint(c, p[0], p[1], p[2], col, size, alpha, zone, r);
  const line = (a, b, g = 0) => addLine(L, a, b, g);
  const chain = (pts, g = 0) => { for (let i = 1; i < pts.length; i += 1) line(pts[i - 1], pts[i], g); };

  /* Ellipsoid (Fibonacci-Kugel, gestaucht) + etwas Volumen im Inneren */
  const ell = (ctr, rad, n, zone, rot = 0, size = 1.85, alpha = 0.9) => {
    const ca = Math.cos(rot), sa = Math.sin(rot);
    for (let i = 0; i < n; i += 1) {
      const yy = 1 - (2 * (i + 0.5)) / n; const rr = Math.sqrt(Math.max(0, 1 - yy * yy)); const th = i * GA;
      const inner = r() < 0.07; const j = inner ? 0.35 + r() * 0.5 : 1 + (r() - 0.5) * 0.07;
      const x = Math.cos(th) * rr * rad[0] * j, y = yy * rad[1] * j, z = Math.sin(th) * rr * rad[2] * j;
      pt([ctr[0] + x * ca - y * sa, ctr[1] + x * sa + y * ca, ctr[2] + z], BODY, size * (inner ? 0.8 : 0.82 + r() * 0.4), alpha * (inner ? 0.45 : 0.72 + r() * 0.28), zone);
    }
  };
  /* Glied als Muskel-Kapsel: Radius verjüngt sich, Bauch bei „peak“ */
  const limb = (a, b, r0, r1, n, zone, bulge = 0.14, peak = 0.4) => {
    const d = sub(b, a); const len = Math.hypot(d[0], d[1], d[2]) || 1; const dn = [d[0] / len, d[1] / len, d[2] / len];
    const u = unit(cross(dn, Math.abs(dn[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])); const v = cross(dn, u);
    const e = Math.log(0.5) / Math.log(peak);
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n; const th = i * GA; const inner = r() < 0.07;
      const rr = (r0 + (r1 - r0) * t) * (1 + bulge * Math.sin(Math.PI * Math.pow(t, e))) * (inner ? 0.35 + r() * 0.4 : 1 + (r() - 0.5) * 0.09);
      const cx = Math.cos(th) * rr, cz = Math.sin(th) * rr;
      pt([a[0] + dn[0] * len * t + u[0] * cx + v[0] * cz, a[1] + dn[1] * len * t + u[1] * cx + v[1] * cz, a[2] + dn[2] * len * t + u[2] * cx + v[2] * cz],
        BODY, 1.8 * (inner ? 0.8 : 0.82 + r() * 0.4), 0.9 * (inner ? 0.45 : 0.72 + r() * 0.28), zone);
    }
  };

  /* Körper (~2.550) */
  ell(J.head, [15, 18.5, 13.5], 260, Z_HEAD, 0.1);
  limb(J.neck0, J.neck1, 7.4, 6.2, 50, Z_HEAD, 0);
  limb(J.shL, J.shR, 7.6, 7.6, 56, Z_HEAD, 0.25, 0.5);
  ell(J.shL, [10, 10.5, 10], 50, Z_HEAD); ell(J.shR, [10, 10.5, 10], 50, Z_HEAD);
  ell(J.chest, [18, 31, 28], 440, Z_CHEST, LEAN);
  ell(J.abd, [14.5, 20, 21], 190, Z_CHEST, LEAN * 0.6);
  ell(J.pelvis, [16, 15, 23], 180, Z_LEGS);
  [[J.shL, J.elL, J.haL], [J.shR, J.elR, J.haR]].forEach(([s, e, h]) => {
    limb(s, e, 7.8, 5.9, 95, Z_ARMS, 0.18, 0.35); limb(e, h, 5.8, 4, 72, Z_ARMS, 0.16, 0.25); ell(h, [4.5, 5.5, 3.6], 22, Z_ARMS);
  });
  [[J.hipL, J.knL, J.anL, J.toL], [J.hipR, J.knR, J.anR, J.toR]].forEach(([h, k, a, t]) => {
    limb(h, k, 12.5, 7.4, 210, Z_LEGS, 0.12, 0.3); limb(k, a, 7.2, 4, 150, Z_LEGS, 0.22, 0.28); limb(a, t, 4.4, 3.4, 40, Z_LEGS, 0.1, 0.5);
  });

  /* Faserlinien (~120): Rippen, Wirbelsäule, Brustbein, Schlüsselbeine, Trapez, Glieder, Becken, Muskeln */
  for (let k = 0; k < 6; k += 1) {
    const yk = -21 + k * 8; const wy = Math.sqrt(Math.max(0.05, 1 - (yk / 31) ** 2)); const ax = 18.3 * wy, az = 28.4 * wy;
    [-1, 1].forEach((sg) => {
      const rib = [];
      for (let s = 0; s < 5; s += 1) {
        const ph = 0.32 + (s / 4) * (Math.PI - 0.64);
        const p = rotXY(J.chest, Math.cos(ph) * ax, yk + (1 - ph / Math.PI) * 5, sg * Math.sin(ph) * az, LEAN);
        pt(p, BODY, 1.35, 0.8, Z_CHEST); rib.push(p);
      }
      chain(rib);
    });
  }
  const spineCtl = [[J.neck1[0] - 6, J.neck1[1] + 2, 0], rotXY(J.chest, -15.5, -26, 0, LEAN), rotXY(J.chest, -17, 0, 0, LEAN), rotXY(J.chest, -14.5, 24, 0, LEAN), [J.abd[0] - 12, J.abd[1] + 4, 0], [J.pelvis[0] - 13, J.pelvis[1] + 2, 0]];
  const seg = []; let tot = 0; for (let i = 1; i < spineCtl.length; i += 1) { const l = Math.hypot(...sub(spineCtl[i], spineCtl[i - 1])); seg.push(l); tot += l; }
  const spine = [];
  for (let v = 0; v < 18; v += 1) {
    let dist = (v / 17) * tot; let i = 0; while (i < seg.length - 1 && dist > seg[i]) { dist -= seg[i]; i += 1; }
    const p = lerp3(spineCtl[i], spineCtl[i + 1], clamp(dist / seg[i], 0, 1)); pt(p, BODY, 1.9, 0.95, Z_CHEST); spine.push(p);
  }
  chain(spine);
  const st0 = rotXY(J.chest, 16.6, -24, 0, LEAN), st1 = rotXY(J.chest, 17.2, 12, 0, LEAN);
  const sternum = [0, 1, 2, 3, 4].map((i) => lerp3(st0, st1, i / 4)); sternum.forEach((p) => pt(p, BODY, 1.6, 0.9, Z_CHEST)); chain(sternum);
  [J.shL, J.shR].forEach((s) => {
    const tip = [s[0] + 3, s[1] - 3, s[2] * 0.9];
    chain([st0, plus(lerp3(st0, tip, 0.35), [1, 2, 0]), plus(lerp3(st0, tip, 0.7), [0, 1, 0]), tip]);
    chain([J.neck1, plus(lerp3(J.neck1, tip, 0.5), [-3, -2, 0]), tip]);
  });
  /* Oberflächen-Fasern der Glieder (vorn & hinten) – keine Mittellinien, keine Gliederpuppe */
  const fib = (a, b, r0, r1, ang, g, n = 4, wob = 0) => {
    const d = sub(b, a); const dn = unit(d); const u = unit(cross(dn, Math.abs(dn[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])); const v = cross(dn, u);
    const pts = [];
    for (let i = 0; i < n; i += 1) {
      const t = 0.08 + (i / (n - 1)) * 0.84; const rr = (r0 + (r1 - r0) * t) * 1.02; const aa = ang + (wob ? (r() - 0.5) * wob : 0);
      const cx = Math.cos(aa) * rr, cz = Math.sin(aa) * rr;
      pts.push([a[0] + d[0] * t + u[0] * cx + v[0] * cz, a[1] + d[1] * t + u[1] * cx + v[1] * cz, a[2] + d[2] * t + u[2] * cx + v[2] * cz]);
    }
    chain(pts, g); return pts;
  };
  const LIMBS = [[J.shL, J.elL, 7.8, 5.9, -1], [J.elL, J.haL, 5.8, 4, -1], [J.shR, J.elR, 7.8, 5.9, 1], [J.elR, J.haR, 5.8, 4, 1],
    [J.hipL, J.knL, 12.5, 7.4, -1], [J.knL, J.anL, 7.2, 4, -1], [J.hipR, J.knR, 12.5, 7.4, 1], [J.knR, J.anR, 7.2, 4, 1]];
  LIMBS.forEach(([a, b, r0, r1]) => { fib(a, b, r0, r1, 0.25, 0); fib(a, b, r0, r1, Math.PI - 0.25, 0); });
  chain([[-6, -12, -20], [8, -10, -14], [12, -8, 0], [8, -10, 14], [-6, -12, 20]]);

  /* Gefäße (Matcha) vom Herz in Hals, Arme und Beine – an der Innenseite, organisch versetzt */
  const vessel = (pts) => {
    for (let i = 1; i < pts.length; i += 1) {
      const m = plus(lerp3(pts[i - 1], pts[i], 0.5), [(r() - 0.5) * 3, (r() - 0.5) * 3, (r() - 0.5) * 3]);
      line(pts[i - 1], m, 1); line(m, pts[i], 1);
    }
  };
  const arch = [13, -86, -3]; const bif = [-3, 2, 0];
  vessel([HC, arch, [-5, -82, 0], [-7, -50, 0], [-6, -20, 0], bif]);
  vessel([arch, [11, -100, 4], [15, -118, 5]]);
  vessel([arch, [9, -88, -16], J.shL]); vessel([arch, [9, -88, 16], J.shR]);
  vessel([bif, [2, 8, -10], J.hipL]); vessel([bif, [2, 8, 10], J.hipR]);
  LIMBS.forEach(([a, b, r0, r1, sg]) => fib(a, b, r0 * 0.9, r1 * 0.9, -sg * Math.PI / 2, 1, 5, 0.5));

  /* Volumen-Dunst: wenige große, sehr weiche Partikel auf dem Körper → wirkt plastisch statt drahtig */
  const nb = c.n;
  for (let i = 0; i < 240; i += 1) { const j = Math.floor(r() * nb); pt([c.bx[j], c.by[j], c.bz[j]], BODY, 6 + r() * 3, 0.05 + r() * 0.03, c.zone[j]); }

  /* Herz-Kern (Matcha) + Leuchtkern */
  const h0 = c.n;
  for (let i = 0; i < 170; i += 1) {
    const tt = r() * Math.PI * 2; const sh = Math.sqrt(0.2 + 0.8 * r());
    const hx = 16 * Math.sin(tt) ** 3, hy = -(13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt));
    const sc = 0.62 * sh; const X = hx * sc, Y = hy * sc, Zd = (r() - 0.5) * 2 * 6.5 * sh; const a = 0.35;
    const z = -X * Math.cos(a) - Y * Math.sin(a), y = -X * Math.sin(a) + Y * Math.cos(a);
    pt([HC[0] + Zd, HC[1] + y, HC[2] + z], r() < 0.35 ? SAGE_HI : SAGE, 1.6, 0.95, Z_HEART);
  }
  const h1 = c.n; const g1 = pt(HC, SAGE, 22, 0.3, Z_HEART); const g2 = pt(HC, SAGE_HI, 9, 0.46, Z_HEART);

  /* Gold-Orbit-Ringe: A = Rang (Index), B = Kontinuität (aktive Wochen) */
  const RINGS = [
    { c: [-6, -50, 0], R: 98, tx: 0.3, tz: -0.3, w: 0.15, n: 230, lit: litA },
    { c: [-6, -4, 0], R: 86, tx: -0.22, tz: 0.26, w: -0.1, n: 220, lit: litB },
  ];
  const tmp = [0, 0, 0];
  RINGS.forEach((g) => {
    g.s = c.n; g.th = new Float32Array(g.n); g.dr = new Float32Array(g.n); g.dh = new Float32Array(g.n);
    for (let i = 0; i < g.n; i += 1) {
      const th = (i / g.n) * Math.PI * 2 + (r() - 0.5) * 0.02; const on = th / (Math.PI * 2) < g.lit;
      g.th[i] = th; g.dr[i] = (r() + r() + r() - 1.5) * 2.6; g.dh[i] = (r() + r() + r() - 1.5) * 1.4;
      ringPos(tmp, g.c, g.R + g.dr[i], g.dh[i], th, g.tx, g.tz);
      pt(tmp, on ? GOLD_HI : GOLD, on ? 1.55 : 1.2, on ? 0.95 : 0.36, Z_RING);
    }
    let prev = ringPos([0, 0, 0], g.c, g.R, 0, 0, g.tx, g.tz);
    for (let i = 1; i <= 64; i += 1) { const p = ringPos([0, 0, 0], g.c, g.R, 0, (i / 64) * Math.PI * 2, g.tx, g.tz); line(prev, p, 2); prev = p; }
  });
  const RA = RINGS[0]; const nodeTh = clamp(litA, 0, 1) * Math.PI * 2;
  ringPos(tmp, RA.c, RA.R, 0, nodeTh, RA.tx, RA.tz);
  const nGlow = pt(tmp, GOLD, 9, 0.45, Z_RING); const nCore = pt(tmp, GOLD_HI, 2.7, 1, Z_RING);

  /* Sternenstaub für Tiefe */
  for (let i = 0; i < 80; i += 1) {
    const yy = r() * 2 - 1; const th = r() * Math.PI * 2; const rr = Math.sqrt(1 - yy * yy); const R = 140 + r() * 130;
    pt([L0[0] + Math.cos(th) * rr * R, L0[1] + yy * R * 1.15, Math.sin(th) * rr * R], r() < 0.3 ? GOLD : BODY, 0.8 + r() * 1.6, 0.18 + r() * 0.3, Z_AMB);
  }

  const rank = [0, 0, 0];
  const update = (t) => {
    /* Herzschlag: Doppel-Puls ~63/min */
    const ph = (t * 1.05) % 1; const beat = Math.exp(-((ph - 0.08) ** 2) / 0.002) + 0.6 * Math.exp(-((ph - 0.27) ** 2) / 0.003);
    const k = 1 + 0.08 * beat;
    for (let i = h0; i < h1; i += 1) { c.x[i] = HC[0] + (c.bx[i] - HC[0]) * k; c.y[i] = HC[1] + (c.by[i] - HC[1]) * k; c.z[i] = HC[2] + (c.bz[i] - HC[2]) * k; }
    if (g1 >= 0) c.size[g1] = 22 * (1 + 0.2 * beat);
    if (g2 >= 0) c.size[g2] = 9 * (1 + 0.3 * beat);
    RINGS.forEach((g) => {
      const off = g.w * t;
      for (let i = 0; i < g.n; i += 1) { const j = g.s + i; ringPos(tmp, g.c, g.R + g.dr[i], g.dh[i], g.th[i] + off, g.tx, g.tz); c.x[j] = tmp[0]; c.y[j] = tmp[1]; c.z[j] = tmp[2]; }
    });
    ringPos(rank, RA.c, RA.R, 0, nodeTh + RA.w * t, RA.tx, RA.tz);
    [nGlow, nCore].forEach((j) => { if (j >= 0) { c.x[j] = rank[0]; c.y[j] = rank[1]; c.z[j] = rank[2]; } });
  };
  update(0);
  const fixed = { kon: [11, -98, 12], perf: HC, int: rotXY(J.chest, 17.5, -4, 7, LEAN), vol: plus(lerp3(J.hipL, J.knL, 0.5), [-4, -8, -4]) };
  /* RANG-Anker: Punkt des Rang-Rings, der gerade zur Kamera zeigt (leicht seitlich) → immer sichtbar */
  const e1 = sub(ringPos([0, 0, 0], RA.c, 1, 0, 0, RA.tx, RA.tz), RA.c), e2 = sub(ringPos([0, 0, 0], RA.c, 1, 0, Math.PI / 2, RA.tx, RA.tz), RA.c);
  const anchor = (id, o, yaw = 0, pitch = 0) => {
    if (id === 'rank') {
      const w = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
      const th = Math.atan2(w[0] * e2[0] + w[1] * e2[1] + w[2] * e2[2], w[0] * e1[0] + w[1] * e1[1] + w[2] * e1[2]) + 0.6;
      return ringPos(o, RA.c, RA.R, 0, th, RA.tx, RA.tz);
    }
    const p = fixed[id] || HC; o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; return o;
  };
  return { cloud: c, lines: L, update, anchor };
}

/* Datenbindung: Dichte (Anteil sichtbarer Punkte) und Leuchtkraft je Zone */
function zoneParams(kon, perf, int, vol, score) {
  const p = (v) => clamp(n0(v), 0, 100) / 100;
  const dens = new Float32Array(7).fill(1), bright = new Float32Array(7).fill(1);
  const set = (z, v) => { dens[z] = 0.72 + 0.28 * v; bright[z] = 0.62 + 0.55 * v; };
  set(Z_HEAD, p(kon)); set(Z_CHEST, (p(perf) + p(int)) / 2); set(Z_LEGS, p(vol)); set(Z_ARMS, p(score));
  bright[Z_RING] = 0.75 + 0.35 * p(score); bright[Z_HEART] = 0.7 + 0.45 * Math.max(p(perf), p(int));
  return { dens, bright };
}

const TAGS = [
  { id: 'kon', name: 'Konstanz', side: -1, dy: -22 },
  { id: 'perf', name: 'Leistung', side: -1, dy: 10 },
  { id: 'int', name: 'Intensität', side: 1, dy: -14 },
  { id: 'vol', name: 'Volumen', side: -1, dy: 14 },
  { id: 'rank', name: 'Rang', side: 1, dy: 20 },
];
function tagValue(id, d) {
  const P = d.pillars || {};
  if (id === 'kon') return String(Math.round(n0(P.consistency)));
  if (id === 'perf') return String(Math.round(n0(P.performance)));
  if (id === 'int') return String(Math.round(n0(P.intensity)));
  if (id === 'vol') return `${de(d.km30)} km`;
  return d.tierName || '–';
}
function cardStats(id, d) {
  const P = d.pillars || {};
  if (id === 'kon') return `Serie ${n0(d.streak)} T · ${n0(d.activeWeeks12)}/12 Wochen aktiv · ${n0(d.restDays7)} Ruhetage`;
  if (id === 'perf') return `Leistung ${Math.round(n0(P.performance))} · Ø ${pace(d.avgPace)} · Best ${pace(d.bestPace)} /km`;
  if (id === 'int') return `Intensität ${Math.round(n0(P.intensity))} · ${Math.round(n0(d.verifiedRatio) * 100)} % GPS-verifiziert`;
  if (id === 'vol') return `${de(d.weekKm)} km Woche · ${de(d.km30)} km 30 T · ${n0(d.gps30)} GPS`;
  return `${d.tierName || ''} · Index ${pad2(d.score)} · ${d.pact ? `Pact vs. ${d.pact.vs}` : 'kein Pact'}`;
}

const CSS = `
.ac{position:relative;width:100%;height:100%;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#0B0C0D;border-radius:inherit;color:#F4F2EC;font-family:inherit;-webkit-tap-highlight-color:transparent}
.ac *{box-sizing:border-box}
.ac canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ac-tags{position:absolute;inset:0;z-index:3;pointer-events:none;transition:opacity .35s ease}
.ac-tag{position:absolute;left:0;top:0;height:26px;display:flex;align-items:center;gap:5px;padding:0 9px;border-radius:8px;border:1px solid rgba(244,242,236,.18);background:rgba(16,17,18,.7);color:rgba(244,242,236,.78);font:500 10.5px/1 ${MONO};letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;cursor:pointer;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);will-change:transform;transition:opacity .3s,background .2s,color .2s}
.ac-tag b{font-weight:600;color:#F4F2EC}
.ac-tag[data-k="rank"]{border-color:rgba(214,190,138,.5);color:rgba(232,214,172,.8)}.ac-tag[data-k="rank"] b{color:#EBD9B0}
.ac-tag[data-on="1"]{background:rgba(244,242,236,.94);color:rgba(11,12,13,.6);border-color:transparent}.ac-tag[data-on="1"] b{color:#0B0C0D}
.ac-ctl{position:absolute;right:10px;bottom:10px;z-index:5;display:flex;flex-direction:column;border-radius:14px;overflow:hidden;border:1px solid rgba(244,242,236,.13);background:rgba(30,32,34,.5);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);transition:transform .45s ${EASE}}
.ac-ctl[data-up="1"]{transform:translate3d(0,calc(-1 * var(--ch,0px)),0)}
.ac-ctl button{width:38px;height:36px;border:0;padding:0;background:transparent;color:#F4F2EC;font:500 15px/1 ${MONO};cursor:pointer;-webkit-tap-highlight-color:transparent}
.ac-ctl button+button{border-top:1px solid rgba(244,242,236,.1)}
.ac-ctl .z{font-size:11px;letter-spacing:.02em}
.ac-ctl button:active{background:rgba(244,242,236,.1)}
.ac-pill{height:30px;padding:0 11px;border:1px solid rgba(244,242,236,.14);border-radius:10px;background:rgba(30,32,34,.55);color:#F4F2EC;font:500 10.5px/1 ${MONO};letter-spacing:.08em;text-transform:uppercase;cursor:pointer;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.ac-pill[aria-pressed="true"]{background:rgba(143,179,153,.9);color:#0B0C0D;border-color:transparent}
.ac-top{position:absolute;left:10px;right:10px;top:10px;z-index:5;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none}
.ac-top>*{pointer-events:auto}
.ac-card{position:absolute;left:10px;right:10px;bottom:10px;z-index:6;display:flex;gap:10px;align-items:center;padding:12px 10px 12px 14px;border-radius:18px;border:1px solid rgba(244,242,236,.13);background:rgba(20,22,23,.64);backdrop-filter:blur(18px) saturate(1.2);-webkit-backdrop-filter:blur(18px) saturate(1.2);animation:acin .5s ${EASE}}
.ac-card .tx{flex:1;min-width:0}
.ac-card .k{margin:0;font:500 10px/1.25 ${MONO};letter-spacing:.1em;text-transform:uppercase;color:rgba(244,242,236,.56)}
.ac-card .m{margin:4px 0 0;font-size:14px;font-weight:600;line-height:1.3;color:#F4F2EC;letter-spacing:-.005em}
.ac-card .s{margin:5px 0 0;font:500 10px/1.4 ${MONO};letter-spacing:.04em;text-transform:uppercase;color:rgba(214,190,138,.92)}
.ac-go{margin-top:8px;height:28px;padding:0 12px;border:0;border-radius:999px;background:#8FB399;color:#0B0C0D;font:600 12px/1 inherit;cursor:pointer}
.ac-chev{flex:none;width:34px;height:34px;border-radius:50%;border:1px solid rgba(244,242,236,.14);background:rgba(244,242,236,.06);color:#F4F2EC;font:400 20px/1 inherit;cursor:pointer;padding:0 0 2px 2px}
.ac-full{position:absolute;inset:0;z-index:1500;border-radius:0;pointer-events:auto}
.ac-full .ac-top{top:calc(env(safe-area-inset-top,0px) + 10px)}
.ac-full .ac-ctl,.ac-full .ac-card{bottom:calc(env(safe-area-inset-bottom,0px) + 12px)}
.ac-brand{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 52px);z-index:4;display:flex;flex-direction:column;align-items:center;gap:7px;pointer-events:none}
.ac-brand p{margin:0;font:500 9.5px/1 ${MONO};letter-spacing:.18em;text-transform:uppercase;color:rgba(244,242,236,.5)}
@keyframes acin{from{opacity:0;transform:translate3d(0,12px,0)}to{opacity:1;transform:none}}
.ac-rm *{animation:none!important;transition:none!important}
.po{position:relative;width:100%;height:100%;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;background:#0B0C0D;border-radius:inherit;cursor:grab;-webkit-tap-highlight-color:transparent}
.po canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.po-pill{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);max-width:calc(100% - 24px);height:30px;padding:0 14px;border-radius:10px;border:1px solid rgba(244,242,236,.14);background:rgba(22,24,25,.62);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font:500 10.5px/30px ${MONO};letter-spacing:.08em;text-transform:uppercase;color:#F4F2EC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
`;

export default function AthleticTwin5D({ data, portal = null, mark = null, claim = '', onStartRun, onOpenNode }) {
  const d = data || {};
  const P = d.pillars || {};
  const reduce = useMemo(prefersReduced, []);
  const litA = clamp(n0(d.score) / 100, 0, 1); const litB = clamp(n0(d.activeWeeks12) / 12, 0, 1);
  const model = useMemo(() => buildAthlete(litA, litB), [litA, litB]);
  const zp = useMemo(() => zoneParams(P.consistency, P.performance, P.intensity, P.vol, d.score), [P.consistency, P.performance, P.intensity, P.vol, d.score]);
  const zpRef = useRef(zp); zpRef.current = zp;
  const rootRef = useRef(null); const cvRef = useRef(null); const tagRefs = useRef({}); const cardRef = useRef(null);
  const st = useRef(null);
  if (!st.current) {
    st.current = { yaw: YAW0, pitch: PITCH0, zoom: 1, lx: L0[0], ly: L0[1], lz: L0[2], oyK: 0.5, fit: 1, cardH: 0,
      g: { yaw: YAW0, pitch: PITCH0, zoom: 1, lx: L0[0], ly: L0[1], lz: L0[2], oyK: 0.5 },
      vyaw: 0, ptr: new Map(), drag: null, pinch: null, lastInput: -1e9, lastTap: 0, tapAt: null, gyro: null, dirty: true, wDirty: true, lay: [] };
  }
  const [stage, setStage] = useState(1);
  const [zoomTxt, setZoomTxt] = useState('1');
  const [sel, setSel] = useState(null);
  const selRef = useRef(null); selRef.current = sel;
  const stageRef = useRef(1);
  const [full, setFull] = useState(false);
  const [gyroOn, setGyroOn] = useState(false);
  const gyroAvail = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && 'ontouchstart' in window && !reduce;

  const focus = useCallback((id) => {
    const s = st.current; selRef.current = id; setSel(id);
    s.g.zoom = clamp(Math.max(s.g.zoom, 2.2), ZMIN, ZMAX); s.vyaw = 0; s.lastInput = performance.now(); s.dirty = true;
    if (onOpenNode) onOpenNode(id);
  }, [onOpenNode]);
  const reset = useCallback(() => {
    const g = st.current.g; g.zoom = 1; g.lx = L0[0]; g.ly = L0[1]; g.lz = L0[2]; g.pitch = PITCH0;
    selRef.current = null; setSel(null); st.current.dirty = true;
  }, []);
  const zoomBy = useCallback((f) => { const s = st.current; s.g.zoom = clamp(s.g.zoom * f, ZMIN, ZMAX); s.lastInput = performance.now(); s.dirty = true; }, []);

  /* Engine + Render-Loop + Gesten */
  useEffect(() => {
    const root = rootRef.current; const cv = cvRef.current; if (!root || !cv) return undefined;
    const s = st.current; const M = model;
    const eng = createEngine(cv, { cloud: M.cloud, lines: M.lines, lineStyle: LINE_STYLE });
    const cam = { yaw: 0, pitch: 0, zoom: 1, fit: 1, ox: 0, oy: 0, lx: 0, ly: 0, lz: 0 };
    const A = { x: 0, y: 0, z: 0, s: 1 }; const aw = [0, 0, 0];
    const lay = TAGS.map((tg) => ({ id: tg.id, side: tg.side, dy: tg.dy, x: 0, y: 0, ax: 0, ay: 0, az: 0, w: 96, vis: false }));
    const sides = [lay.filter((l) => l.side < 0), lay.filter((l) => l.side > 0)]; const byY = lay.slice();
    s.lay = lay;
    const fitNow = () => {
      const w = root.clientWidth, h = root.clientHeight; eng.resize(w, h);
      s.fit = clamp(Math.min((h * 0.9) / 290, (w * 0.86) / 250), 0.55, 1.7); s.dirty = true; s.wDirty = true;
    };
    fitNow();
    let ro = null; try { ro = new ResizeObserver(fitNow); ro.observe(root); } catch { window.addEventListener('resize', fitNow); }
    const clampL = () => { const g = s.g; g.lx = clamp(g.lx, -100, 80); g.ly = clamp(g.ly, -140, 125); g.lz = clamp(g.lz, -60, 60); };
    const pan = (dx, dy) => { const g = s.g; const k = g.zoom * s.fit; g.lx -= (dx / k) * Math.cos(s.yaw); g.lz -= (dx / k) * Math.sin(s.yaw); g.ly -= dy / k; clampL(); };
    const zoomAt = (z, px, py) => {
      const g = s.g;
      if (!selRef.current) {
        const ko = g.zoom * s.fit, kn = z * s.fit; const fx = px - root.clientWidth / 2, fy = py - root.clientHeight * s.oyK; const m = 1 / ko - 1 / kn;
        g.lx += fx * m * Math.cos(s.yaw); g.lz += fx * m * Math.sin(s.yaw); g.ly += fy * m; clampL();
      }
      g.zoom = z; s.dirty = true;
    };

    let raf = 0; let last = performance.now(); let t = 0; let alive = true;
    const tick = (now) => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      if (document.hidden) return;
      const g = s.g; const busy = !!(s.drag || s.pinch);
      if (!reduce) {
        t += dt;
        if (!busy) {
          if (Math.abs(s.vyaw) > 0.00005) { g.yaw += s.vyaw * dt * 60; s.vyaw *= Math.pow(0.93, dt * 60); }
          else if (now - s.lastInput > 2600 && !s.gyro) g.yaw += (selRef.current ? 0.05 : 0.16) * dt;
        }
      }
      if (selRef.current) { M.anchor(selRef.current, aw, s.yaw, s.pitch); g.lx = aw[0]; g.ly = aw[1]; g.lz = aw[2]; }
      else if (!busy && g.zoom <= 1.02) { g.lx += (L0[0] - g.lx) * 0.06; g.ly += (L0[1] - g.ly) * 0.06; g.lz += (L0[2] - g.lz) * 0.06; }
      g.oyK = selRef.current ? 0.4 : 0.5;
      const k = reduce ? 1 : 1 - Math.pow(0.84, dt * 60); const kb = busy ? Math.min(1, k * 2.6) : k;
      const moving = Math.abs(g.yaw - s.yaw) > 1e-4 || Math.abs(g.pitch - s.pitch) > 1e-4 || Math.abs(g.zoom - s.zoom) > 1e-4
        || Math.abs(g.lx - s.lx) > 0.02 || Math.abs(g.ly - s.ly) > 0.02 || Math.abs(g.lz - s.lz) > 0.02 || Math.abs(g.oyK - s.oyK) > 1e-4;
      s.yaw += (g.yaw - s.yaw) * kb; s.pitch += (g.pitch - s.pitch) * kb; s.zoom += (g.zoom - s.zoom) * kb;
      s.lx += (g.lx - s.lx) * k; s.ly += (g.ly - s.ly) * k; s.lz += (g.lz - s.lz) * k; s.oyK += (g.oyK - s.oyK) * k;
      if (!reduce) M.update(t);
      const stg = s.zoom < Z2 ? 1 : s.zoom < Z3 ? 2 : 3;
      if (stg !== stageRef.current) {
        stageRef.current = stg; setStage(stg); s.wDirty = true; s.dirty = true;
        if (stg < 3 && selRef.current) { selRef.current = null; setSel(null); }
      }
      const zt = (Math.round(g.zoom * 10) / 10).toLocaleString('de-DE');
      if (zt !== s.zt) { s.zt = zt; setZoomTxt(zt); }
      if (reduce && !moving && !s.dirty) return;
      s.dirty = false;
      const gy = s.gyro;
      cam.yaw = s.yaw + (gy ? gy.yaw : 0); cam.pitch = s.pitch + (gy ? gy.pitch : 0); cam.zoom = s.zoom; cam.fit = s.fit;
      cam.ox = eng.W / 2; cam.oy = eng.H * s.oyK; cam.lx = s.lx; cam.ly = s.ly; cam.lz = s.lz;
      const z = zpRef.current;
      eng.render(cam, { dens: z.dens, bright: z.bright, t, twinkle: !reduce, focusZ: 0 });

      /* Semantic Zoom: Labels an projizierten 3D-Punkten, im Viewport geklemmt, Haarlinien im selben Frame */
      if (stageRef.current < 2) return;
      const W = eng.W, H = eng.H; const ctx = eng.ctx; const dpr = eng.dpr;
      if (s.wDirty) { lay.forEach((l) => { const el = tagRefs.current[l.id]; l.w = el ? el.offsetWidth || 96 : 96; }); s.wDirty = false; }
      const top = (full ? 112 : 46); const bot = H - (stageRef.current >= 3 && selRef.current ? s.cardH + 22 : 14) - 28;
      lay.forEach((l) => {
        M.anchor(l.id, aw, cam.yaw, cam.pitch); eng.project(aw[0], aw[1], aw[2], A);
        l.ax = A.x; l.ay = A.y; l.az = A.z; l.vis = A.x > 2 && A.x < W - 2 && A.y > 2 && A.y < H - 2;
        l.x = clamp(l.side < 0 ? A.x - 30 - l.w : A.x + 30, 8, W - l.w - 54); l.y = A.y + l.dy - 13;
      });
      sides.forEach((arr) => {
        arr.sort((a, b) => a.y - b.y);
        for (let i = 0; i < arr.length; i += 1) arr[i].y = Math.max(arr[i].y, top, i ? arr[i - 1].y + 31 : -1e9);
        for (let i = arr.length - 1; i >= 0; i -= 1) arr[i].y = Math.min(arr[i].y, i < arr.length - 1 ? arr[i + 1].y - 31 : bot);
      });
      byY.sort((a, b) => a.y - b.y); /* Labels beider Seiten dürfen sich nie berühren */
      for (let i = 1; i < byY.length; i += 1) {
        for (let j = 0; j < i; j += 1) {
          const a = byY[j], b = byY[i];
          if (a.vis && b.vis && a.x < b.x + b.w + 6 && b.x < a.x + a.w + 6 && b.y < a.y + 31) b.y = a.y + 31;
        }
      }
      const sl = selRef.current;
      ctx.lineWidth = 0.8 * dpr;
      lay.forEach((l) => {
        const el = tagRefs.current[l.id]; if (!el) return;
        const op = !l.vis ? 0 : sl && sl !== l.id ? 0.42 : l.az < -70 ? 0.62 : 1;
        el.style.opacity = String(op); el.style.pointerEvents = op > 0 ? 'auto' : 'none';
        el.style.transform = `translate3d(${Math.round(l.x)}px,${Math.round(l.y)}px,0)`;
        if (!op) return;
        const ex = l.side < 0 ? l.x + l.w : l.x; const ey = Math.round(l.y) + 13; const elbow = ex + (l.side < 0 ? 9 : -9);
        ctx.globalAlpha = 0.7 * op; ctx.strokeStyle = l.id === 'rank' ? '#D6BE8A' : '#F4F2EC';
        ctx.beginPath(); ctx.moveTo(ex * dpr, ey * dpr); ctx.lineTo(elbow * dpr, ey * dpr); ctx.lineTo(l.ax * dpr, l.ay * dpr); ctx.stroke();
        ctx.fillStyle = l.id === 'rank' ? '#F4E6C2' : '#F4F2EC'; ctx.globalAlpha = op;
        ctx.beginPath(); ctx.arc(l.ax * dpr, l.ay * dpr, 2.3 * dpr, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.45 * op; ctx.beginPath(); ctx.arc(l.ax * dpr, l.ay * dpr, 5.5 * dpr, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(tick);

    const rel = (e) => { const b = root.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const touch = () => { s.lastInput = performance.now(); s.dirty = true; };
    const onDown = (e) => {
      if (e.target.closest && e.target.closest('button')) return;
      touch(); try { root.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
      const p = rel(e); s.ptr.set(e.pointerId, p);
      if (s.ptr.size === 2) {
        const [a, b] = [...s.ptr.values()];
        s.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: s.g.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; s.drag = null;
      } else if (s.ptr.size === 1) {
        const now = performance.now();
        if (now - s.lastTap < 300 && s.tapAt && Math.hypot(p.x - s.tapAt.x, p.y - s.tapAt.y) < 30) { s.lastTap = 0; if (s.g.zoom > 1.3) reset(); else zoomAt(1.6, p.x, p.y); return; }
        s.lastTap = now; s.tapAt = p; s.vyaw = 0; s.drag = { x: p.x, y: p.y, t: now };
      }
    };
    const onMove = (e) => {
      if (!s.ptr.has(e.pointerId)) return;
      const p = rel(e); s.ptr.set(e.pointerId, p); touch();
      if (s.pinch && s.ptr.size >= 2) {
        const [a, b] = [...s.ptr.values()];
        const raw = s.pinch.z * ((Math.hypot(a.x - b.x, a.y - b.y) || 1) / s.pinch.d);
        const nz = raw < ZMIN ? ZMIN - (ZMIN - raw) * 0.3 : raw > ZMAX ? ZMAX + (raw - ZMAX) * 0.3 : raw; // Gummiband
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        zoomAt(nz, mx, my); if (!selRef.current) pan(mx - s.pinch.mx, my - s.pinch.my);
        s.pinch.mx = mx; s.pinch.my = my;
      } else if (s.drag) {
        const dx = p.x - s.drag.x, dy = p.y - s.drag.y; s.drag.x = p.x; s.drag.y = p.y; s.drag.t = performance.now();
        s.g.yaw += dx * 0.0095; s.vyaw = dx * 0.0095 * 0.85;
        if (s.g.zoom > 1.2 && !selRef.current) pan(0, dy); else s.g.pitch = clamp(s.g.pitch + dy * 0.006, -0.55, 0.55);
      }
    };
    const onUp = (e) => {
      s.ptr.delete(e.pointerId);
      if (s.ptr.size < 2 && s.pinch) { s.pinch = null; s.g.zoom = clamp(s.g.zoom, ZMIN, ZMAX); }
      if (s.ptr.size === 1) { const [p] = [...s.ptr.values()]; s.drag = { x: p.x, y: p.y, t: performance.now() }; }
      if (!s.ptr.size) { if (s.drag && performance.now() - s.drag.t > 90) s.vyaw = 0; s.drag = null; }
      touch();
    };
    const onWheel = (e) => { e.preventDefault(); touch(); const p = rel(e); zoomAt(clamp(s.g.zoom * Math.exp(-e.deltaY * 0.0016), ZMIN, ZMAX), p.x, p.y); };
    const stopTouch = (e) => { if (e.cancelable) e.preventDefault(); };
    const noScroll = () => { if (root.scrollTop || root.scrollLeft) { root.scrollTop = 0; root.scrollLeft = 0; } };
    const onVis = () => { s.dirty = true; last = performance.now(); };
    root.addEventListener('pointerdown', onDown); root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp); root.addEventListener('pointercancel', onUp);
    root.addEventListener('wheel', onWheel, { passive: false }); root.addEventListener('touchmove', stopTouch, { passive: false });
    root.addEventListener('scroll', noScroll); document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false; cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', fitNow);
      root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp); root.removeEventListener('pointercancel', onUp);
      root.removeEventListener('wheel', onWheel); root.removeEventListener('touchmove', stopTouch);
      root.removeEventListener('scroll', noScroll); document.removeEventListener('visibilitychange', onVis);
      s.ptr.clear(); s.pinch = null; s.drag = null;
    };
  }, [model, full, reduce, reset]);

  /* Deep-Dive per Zoom ohne Auswahl → Zone nahe der Bildmitte */
  useEffect(() => {
    if (stage !== 3 || sel) return;
    const root = rootRef.current; const s = st.current; if (!root || s.g.zoom < Z3) return;
    const cx = root.clientWidth / 2, cy = root.clientHeight / 2; let best = null; let bd = Infinity;
    s.lay.forEach((l) => { if (!l.vis) return; const dd = (l.ax - cx) ** 2 + (l.ay - cy) ** 2; if (dd < bd) { bd = dd; best = l.id; } });
    focus(best || 'perf');
  }, [stage, sel, focus]);
  useEffect(() => {
    const s = st.current; s.cardH = cardRef.current ? cardRef.current.offsetHeight : 0; s.dirty = true; s.wDirty = true;
    if (rootRef.current) rootRef.current.style.setProperty('--ch', `${s.cardH + 10}px`);
  }, [sel, full, d.nextLine]);

  /* Gyroskop (iOS: Freigabe nur per Tap) */
  useEffect(() => {
    if (!gyroOn) return undefined;
    const s = st.current; let base = null;
    const on = (e) => {
      if (e.beta == null || e.gamma == null) return;
      if (!base) base = { b: e.beta, g: e.gamma };
      s.gyro = { yaw: clamp((e.gamma - base.g) * 0.03, -0.9, 0.9), pitch: clamp((e.beta - base.b) * 0.012, -0.35, 0.35) }; s.dirty = true;
    };
    window.addEventListener('deviceorientation', on);
    return () => { window.removeEventListener('deviceorientation', on); s.gyro = null; s.dirty = true; };
  }, [gyroOn]);
  const toggleGyro = async () => {
    if (gyroOn) { setGyroOn(false); return; }
    try { const D = window.DeviceOrientationEvent; if (D && typeof D.requestPermission === 'function') { const res = await D.requestPermission(); if (res !== 'granted') return; } setGyroOn(true); } catch { /* abgelehnt */ }
  };
  useEffect(() => { if (!full) return undefined; const k = (e) => { if (e.key === 'Escape') setFull(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [full]);
  useEffect(() => { st.current.wDirty = true; st.current.dirty = true; }, [d.km30, d.tierName, P.consistency, P.performance, P.intensity]);

  const next = () => { const i = TAGS.findIndex((x) => x.id === sel); focus(TAGS[(i + 1) % TAGS.length].id); };
  const showGo = !!onStartRun && !!sel && (sel === 'vol' || sel === 'perf' || (sel === 'rank' && !!d.nextKm) || (sel === 'kon' && n0(d.streak) === 0));
  const tagName = sel ? (TAGS.find((x) => x.id === sel) || {}).name : '';

  const view = (
    <div ref={rootRef} className={`ac ${reduce ? 'ac-rm' : ''} ${full ? 'ac-full' : ''}`} data-nodrag="" role="application"
      aria-label={`Athleten-Zwilling: Index ${pad2(d.score)}, Rang ${d.tierName || ''}. Ziehen zum Drehen, mit zwei Fingern zoomen.`}>
      <style>{CSS}</style>
      <canvas ref={cvRef} aria-hidden="true" />
      {full && (mark || claim) && <div className="ac-brand" aria-hidden="true">{mark}{claim ? <p>{claim}</p> : null}</div>}

      <div className="ac-tags" style={{ opacity: stage >= 2 ? 1 : 0 }} aria-hidden={stage < 2}>
        {TAGS.map((tg) => (
          <button key={tg.id} ref={(el) => { tagRefs.current[tg.id] = el; }} type="button" className="ac-tag" data-k={tg.id} data-on={sel === tg.id ? '1' : '0'}
            tabIndex={stage >= 2 ? 0 : -1} onClick={() => focus(tg.id)} aria-label={`${tg.name} ${tagValue(tg.id, d)} – Details`}>
            {tg.name} · <b>{tagValue(tg.id, d)}</b>
          </button>
        ))}
      </div>

      <div className="ac-top">
        {gyroAvail ? <button type="button" className="ac-pill" aria-pressed={gyroOn} onClick={toggleGyro} aria-label="Neigen mit Bewegungssensor">Neigen</button> : <span />}
        {full && <button type="button" className="ac-pill" onClick={() => setFull(false)} aria-label="Vollbild beenden">Fertig</button>}
      </div>

      <div className="ac-ctl" data-up={sel ? '1' : '0'}>
        {portal && !full && <button type="button" onClick={() => setFull(true)} aria-label="Vollbild">⤢</button>}
        <button type="button" onClick={() => zoomBy(1.3)} aria-label="Hineinzoomen">+</button>
        <button type="button" className="z" onClick={reset} aria-label="Zoom zurücksetzen">{zoomTxt}×</button>
        <button type="button" onClick={() => zoomBy(1 / 1.3)} aria-label="Herauszoomen">−</button>
      </div>

      {sel && (
        <div ref={cardRef} className="ac-card" role="status">
          <div className="tx">
            <p className="k">Dein 2. sportliches Ich · {tagName}</p>
            <p className="m">{d.nextLine || 'Höchster Rang erreicht.'}</p>
            <p className="s">{cardStats(sel, d)}</p>
            {showGo && <button type="button" className="ac-go" onClick={() => { setFull(false); onStartRun(); }}>▶ GPS-Lauf starten</button>}
          </div>
          <button type="button" className="ac-chev" onClick={next} aria-label="Nächste Zone">›</button>
        </div>
      )}
    </div>
  );
  return full && portal ? createPortal(view, portal) : view;
}

/* ── 5D-Pact-Orbit: zwei ineinandergreifende Partikel-Ringe (Du = Salbei, Gegner:in = Gold) ── */
function buildPact(d) {
  const r = seeded(4242);
  const c = makeCloud(900); const L = makeLines(140);
  const pt = (p, col, size, alpha, zone) => addPoint(c, p[0], p[1], p[2], col, size, alpha, zone, r);
  const T = d ? Math.max(1e-6, n0(d.target)) : 1;
  const RINGS = [
    { c: [-14, -5, 0], R: 82, tx: 0.42, tz: 0.6, w: 0.3, lit: d ? clamp(n0(d.mine) / T, 0, 1) : 0, nodes: d ? Math.min(12, Math.round(n0(d.sesMine))) : 0, col: SAGE, hi: SAGE_HI, g: 0 },
    { c: [14, 5, 0], R: 82, tx: 0.42, tz: -0.6, w: -0.24, lit: d ? clamp(n0(d.theirs) / T, 0, 1) : 0, nodes: d ? Math.min(12, Math.round(n0(d.sesTheirs))) : 0, col: GOLD, hi: GOLD_HI, g: 1 },
  ];
  const tmp = [0, 0, 0]; const dim = d && !d.pending ? 0.9 : 1.15;
  RINGS.forEach((g) => {
    g.s = c.n; g.n = 300; g.th = new Float32Array(g.n); g.dr = new Float32Array(g.n); g.dh = new Float32Array(g.n);
    for (let i = 0; i < g.n; i += 1) {
      const th = (i / g.n) * Math.PI * 2 + (r() - 0.5) * 0.02; const on = th / (Math.PI * 2) < g.lit;
      g.th[i] = th; g.dr[i] = (r() + r() + r() - 1.5) * 3; g.dh[i] = (r() + r() + r() - 1.5) * 2;
      ringPos(tmp, g.c, g.R + g.dr[i], g.dh[i], th, g.tx, g.tz);
      pt(tmp, on ? g.hi : g.col, on ? 1.6 : 1.25, on ? 0.95 : 0.5 * dim, 0);
    }
    let prev = ringPos([0, 0, 0], g.c, g.R, 0, 0, g.tx, g.tz);
    for (let i = 1; i <= 64; i += 1) { const p = ringPos([0, 0, 0], g.c, g.R, 0, (i / 64) * Math.PI * 2, g.tx, g.tz); addLine(L, prev, p, g.g); prev = p; }
    /* jede absolvierte Session = leuchtender Orbit-Knoten */
    g.k0 = c.n; g.kth = [];
    const span = g.lit > 0.04 ? g.lit : 0.3;
    for (let k = 0; k < g.nodes; k += 1) {
      const th = ((k + 0.5) / g.nodes) * span * Math.PI * 2; g.kth.push(th);
      ringPos(tmp, g.c, g.R, 0, th, g.tx, g.tz);
      pt(tmp, g.col, k === g.nodes - 1 ? 11 : 7, k === g.nodes - 1 ? 0.5 : 0.34, 0); pt(tmp, g.hi, k === g.nodes - 1 ? 3 : 2.3, 1, 0);
    }
  });
  for (let i = 0; i < 70; i += 1) {
    const yy = r() * 2 - 1; const th = r() * Math.PI * 2; const rr = Math.sqrt(1 - yy * yy); const R = 105 + r() * 90;
    pt([Math.cos(th) * rr * R, yy * R * 0.8, Math.sin(th) * rr * R], r() < 0.5 ? GOLD : BODY, 0.8 + r() * 1.3, 0.15 + r() * 0.25, 0);
  }
  const lead = [[0, 0, 0], [0, 0, 0]];
  const update = (t) => {
    RINGS.forEach((g, gi) => {
      const off = g.w * t;
      for (let i = 0; i < g.n; i += 1) { const j = g.s + i; ringPos(tmp, g.c, g.R + g.dr[i], g.dh[i], g.th[i] + off, g.tx, g.tz); c.x[j] = tmp[0]; c.y[j] = tmp[1]; c.z[j] = tmp[2]; }
      g.kth.forEach((th, k) => {
        ringPos(tmp, g.c, g.R, 0, th + off, g.tx, g.tz);
        for (let q = 0; q < 2; q += 1) { const j = g.k0 + k * 2 + q; c.x[j] = tmp[0]; c.y[j] = tmp[1]; c.z[j] = tmp[2]; }
        if (k === g.kth.length - 1) { lead[gi][0] = tmp[0]; lead[gi][1] = tmp[1]; lead[gi][2] = tmp[2]; }
      });
    });
  };
  update(0);
  return { cloud: c, lines: L, update, lead, has: RINGS.map((g) => g.nodes > 0) };
}
const PACT_LINES = ['rgba(143,179,153,0.2)', 'rgba(214,190,138,0.2)'];
const fmtPact = (type, v) => (type === 'km' ? de(v) : type === 'steps' ? `${Math.round(n0(v) / 1000)}K` : String(Math.round(n0(v))));

export function PactOrbit5D({ data = null }) {
  const d = data;
  const reduce = useMemo(prefersReduced, []);
  const has = !!d; const pend = !!(d && d.pending); const mine = d ? n0(d.mine) : 0; const theirs = d ? n0(d.theirs) : 0;
  const target = d ? n0(d.target) : 0; const sesMine = d ? n0(d.sesMine) : 0; const sesTheirs = d ? n0(d.sesTheirs) : 0;
  const model = useMemo(() => buildPact(has ? { pending: pend, mine, theirs, target, sesMine, sesTheirs } : null), [has, pend, mine, theirs, target, sesMine, sesTheirs]);
  const rootRef = useRef(null); const cvRef = useRef(null);
  useEffect(() => {
    const root = rootRef.current; const cv = cvRef.current; if (!root || !cv) return undefined;
    const M = model; const eng = createEngine(cv, { cloud: M.cloud, lines: M.lines, lineStyle: PACT_LINES, glow: 'rgba(34,40,37,.8)', depthR: 160, dof: 130 });
    const s = { yaw: 0, gyaw: 0, pitch: 0.1, gpitch: 0.1, vyaw: 0, drag: null, last: -1e9, fit: 1, dirty: true };
    const cam = { yaw: 0, pitch: 0, zoom: 1, fit: 1, ox: 0, oy: 0, lx: 0, ly: 0, lz: 0 };
    const dens = new Float32Array([1]); const bright = new Float32Array([1]); const A = { x: 0, y: 0, z: 0, s: 1 };
    const fitNow = () => { const w = root.clientWidth, h = root.clientHeight; eng.resize(w, h); s.fit = clamp(Math.min(w / 250, (h - 44) / 205), 0.5, 1.5); s.dirty = true; };
    fitNow();
    let ro = null; try { ro = new ResizeObserver(fitNow); ro.observe(root); } catch { window.addEventListener('resize', fitNow); }
    let raf = 0; let last = performance.now(); let t = 0; let alive = true;
    const tick = (now) => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      if (document.hidden) return;
      if (!reduce) {
        t += dt;
        if (!s.drag) {
          if (Math.abs(s.vyaw) > 0.00005) { s.gyaw += s.vyaw * dt * 60; s.vyaw *= Math.pow(0.93, dt * 60); }
          else if (now - s.last > 2000) { const aim = 0.5 * Math.sin(t * 0.22); const tgt = aim + Math.PI * 2 * Math.round((s.gyaw - aim) / (Math.PI * 2)); s.gyaw += (tgt - s.gyaw) * Math.min(1, dt * 0.8); }
        }
      }
      const k = reduce ? 1 : 1 - Math.pow(0.82, dt * 60);
      const moving = Math.abs(s.gyaw - s.yaw) > 1e-4 || Math.abs(s.gpitch - s.pitch) > 1e-4;
      s.yaw += (s.gyaw - s.yaw) * k; s.pitch += (s.gpitch - s.pitch) * k;
      if (reduce && !moving && !s.dirty) return;
      s.dirty = false;
      if (!reduce) M.update(t);
      cam.yaw = s.yaw; cam.pitch = s.pitch; cam.fit = s.fit; cam.ox = eng.W / 2; cam.oy = (eng.H - 40) / 2 + 4;
      eng.render(cam, { dens, bright, t, twinkle: !reduce, focusZ: 0, lineAlpha: 1 });
      /* Halo um den jüngsten Session-Knoten je Ring */
      const ctx = eng.ctx; const dpr = eng.dpr; ctx.lineWidth = 0.9 * dpr;
      M.lead.forEach((p, i) => {
        if (!M.has[i]) return;
        eng.project(p[0], p[1], p[2], A);
        ctx.strokeStyle = i === 0 ? '#8FB399' : '#D6BE8A'; ctx.globalAlpha = 0.55 + 0.25 * (reduce ? 0 : Math.sin(t * 2.4));
        ctx.beginPath(); ctx.arc(A.x * dpr, A.y * dpr, 9 * A.s * dpr, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(tick);
    const onDown = (e) => { s.drag = { x: e.clientX, y: e.clientY, t: performance.now() }; s.vyaw = 0; s.last = performance.now(); try { root.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ } };
    const onMove = (e) => {
      if (!s.drag) return;
      const dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y; s.drag.x = e.clientX; s.drag.y = e.clientY; s.drag.t = performance.now();
      s.gyaw += dx * 0.011; s.vyaw = dx * 0.011 * 0.85; s.gpitch = clamp(s.gpitch + dy * 0.005, -0.2, 0.9); s.last = performance.now(); s.dirty = true;
    };
    const onUp = () => { if (s.drag && performance.now() - s.drag.t > 90) s.vyaw = 0; s.drag = null; s.last = performance.now(); };
    root.addEventListener('pointerdown', onDown); root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp); root.addEventListener('pointercancel', onUp);
    return () => {
      alive = false; cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', fitNow);
      root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp); root.removeEventListener('pointercancel', onUp);
    };
  }, [model, reduce]);
  const pill = !d ? 'Bereit für deinen ersten Pact'
    : d.pending ? `Du vs. ${d.vs} · wartet auf Zusage`
      : `Du vs. ${d.vs}${d.stake ? ` · ${d.stake}` : ''} · ${fmtPact(d.type, d.mine)}/${fmtPact(d.type, d.target)}${d.type === 'km' ? ' km' : ''}`;
  return (
    <div ref={rootRef} className={`po ${reduce ? 'ac-rm' : ''}`} data-nodrag="" role="img" aria-label={`Pact-Orbit: ${pill}`}>
      <style>{CSS}</style>
      <canvas ref={cvRef} aria-hidden="true" />
      <span className="po-pill">{pill}</span>
    </div>
  );
}
