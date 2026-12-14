/* ParticleEngine3D – gemeinsame, leichte Canvas-3D-Point-Cloud-Engine (ohne Bibliothek).
 *
 * Pipeline je Frame:
 *   Weltpunkt − Blickpunkt → Rotation (Yaw um y, Pitch um x) → Perspektive (D / Tiefe)
 *   → Z-Bucket-Sortierung (O(n), hinten nach vorn) → vorgerenderte Leucht-Sprites per drawImage.
 * Tiefenunschärfe: Abstand zur Fokusebene macht Punkte größer, weicher und blasser.
 * Retina: Canvas in devicePixelRatio (max. 2). Im Frame keine Allokation (nur Typed Arrays).
 * Genutzt vom Athleten-Zwilling und vom Pact-Orbit – dieselbe Engine, andere Punktwolke.
 */
export const PAL = ['#F4F2EC', '#8FB399', '#D6BE8A', '#E6F1E8', '#F4E6C2'];
export const BODY = 0, SAGE = 1, GOLD = 2, SAGE_HI = 3, GOLD_HI = 4;
export const GA = Math.PI * (3 - Math.sqrt(5)); // goldener Winkel → gleichmäßige Spiral-Verteilung

/* deterministischer Zufall (gleiche Figur bei jedem Öffnen) */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCloud(cap) {
  return {
    n: 0, cap,
    x: new Float32Array(cap), y: new Float32Array(cap), z: new Float32Array(cap),
    bx: new Float32Array(cap), by: new Float32Array(cap), bz: new Float32Array(cap),
    size: new Float32Array(cap), alpha: new Float32Array(cap), ph: new Float32Array(cap), keep: new Float32Array(cap),
    col: new Uint8Array(cap), zone: new Uint8Array(cap),
  };
}
export function addPoint(c, x, y, z, col, size, alpha, zone, rnd) {
  if (c.n >= c.cap || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return -1;
  const i = c.n; c.n += 1;
  c.x[i] = c.bx[i] = x; c.y[i] = c.by[i] = y; c.z[i] = c.bz[i] = z;
  c.col[i] = col; c.size[i] = size; c.alpha[i] = alpha; c.zone[i] = zone;
  c.ph[i] = rnd() * 6.2832; c.keep[i] = rnd();
  return i;
}
export function makeLines(cap) { return { n: 0, cap, p: new Float32Array(cap * 6), g: new Uint8Array(cap) }; }
export function addLine(L, a, b, g) {
  if (L.n >= L.cap) return;
  const o = L.n * 6; L.p[o] = a[0]; L.p[o + 1] = a[1]; L.p[o + 2] = a[2]; L.p[o + 3] = b[0]; L.p[o + 4] = b[1]; L.p[o + 5] = b[2];
  L.g[L.n] = g; L.n += 1;
}

const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function sprite(hex, hard) {
  const S = hard ? 32 : 64; const m = S / 2;
  const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const g = cv.getContext('2d'); const [r, gg, b] = rgb(hex);
  const col = (a) => `rgba(${r},${gg},${b},${a})`;
  const hi = `rgba(${Math.round((r + 255) / 2)},${Math.round((gg + 255) / 2)},${Math.round((b + 255) / 2)},1)`;
  const gr = g.createRadialGradient(m, m, 0, m, m, m);
  if (hard) { gr.addColorStop(0, hi); gr.addColorStop(0.2, col(1)); gr.addColorStop(0.4, col(0.45)); gr.addColorStop(0.7, col(0.08)); gr.addColorStop(1, col(0)); }
  else { gr.addColorStop(0, col(0.5)); gr.addColorStop(0.34, col(0.24)); gr.addColorStop(0.7, col(0.06)); gr.addColorStop(1, col(0)); }
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return cv;
}

export function createEngine(canvas, { cloud, lines = null, lineStyle = [], bg = '#0B0C0D', glow = 'rgba(38,44,41,.75)', D = 760, dof = 150, depthR = 260, buckets = 32 }) {
  const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  const hard = PAL.map((h) => sprite(h, true)); const soft = PAL.map((h) => sprite(h, false));
  const N = cloud.cap;
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), ps = new Float32Array(N);
  const bk = new Uint8Array(N); const order = new Uint16Array(N); const cnt = new Uint32Array(buckets + 1);
  const P = { cy: 1, sy: 0, cp: 1, sp: 0, k: 1, ox: 0, oy: 0, lx: 0, ly: 0, lz: 0 };
  const A = { x: 0, y: 0, z: 0, s: 1 }, B = { x: 0, y: 0, z: 0, s: 1 };
  let W = 1, H = 1, dpr = 1, back = null;

  const resize = (w, h) => {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = Math.max(1, w); H = Math.max(1, h);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    /* Hintergrund einmal vorrendern: Obsidian + weicher Lichtkegel in der Mitte */
    back = document.createElement('canvas'); back.width = canvas.width; back.height = canvas.height;
    const g = back.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, back.width, back.height);
    const R = Math.max(back.width, back.height) * 0.62;
    const gr = g.createRadialGradient(back.width / 2, back.height * 0.44, 0, back.width / 2, back.height * 0.48, R);
    gr.addColorStop(0, glow); gr.addColorStop(1, 'rgba(11,12,13,0)');
    g.fillStyle = gr; g.fillRect(0, 0, back.width, back.height);
  };
  const setCam = (c) => {
    P.cy = Math.cos(c.yaw); P.sy = Math.sin(c.yaw); P.cp = Math.cos(c.pitch); P.sp = Math.sin(c.pitch);
    P.k = c.zoom * c.fit; P.ox = c.ox; P.oy = c.oy; P.lx = c.lx; P.ly = c.ly; P.lz = c.lz;
  };
  /* Welt → Bildschirm (CSS-px). z > 0 = näher an der Kamera. */
  const project = (x, y, z, o) => {
    const qx = x - P.lx, qy = y - P.ly, qz = z - P.lz;
    const x1 = qx * P.cy + qz * P.sy, z1 = qz * P.cy - qx * P.sy;
    const y1 = qy * P.cp - z1 * P.sp, z2 = qy * P.sp + z1 * P.cp;
    const s = (D / Math.max(80, D - z2)) * P.k;
    o.x = P.ox + x1 * s; o.y = P.oy + y1 * s; o.z = z2; o.s = s;
    return o;
  };

  const render = (cam, opt) => {
    setCam(cam);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    if (back) ctx.drawImage(back, 0, 0); else { ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    const c = cloud; const n = c.n; const dens = opt.dens; const bri = opt.bright;
    const { cy, sy, cp, sp, k, ox, oy, lx, ly, lz } = P;
    cnt.fill(0);
    for (let i = 0; i < n; i += 1) {
      if (c.keep[i] > dens[c.zone[i]]) { bk[i] = 255; continue; }
      const qx = c.x[i] - lx, qy = c.y[i] - ly, qz = c.z[i] - lz;
      const x1 = qx * cy + qz * sy, z1 = qz * cy - qx * sy;
      const y1 = qy * cp - z1 * sp, z2 = qy * sp + z1 * cp;
      const s = (D / Math.max(80, D - z2)) * k;
      const X = ox + x1 * s, Y = oy + y1 * s;
      if (X < -40 || X > W + 40 || Y < -40 || Y > H + 40) { bk[i] = 255; continue; }
      px[i] = X; py[i] = Y; pz[i] = z2; ps[i] = s;
      let b = (((z2 + depthR) / (2 * depthR)) * buckets) | 0;
      if (b < 0) b = 0; else if (b >= buckets) b = buckets - 1;
      bk[i] = b; cnt[b + 1] += 1;
    }
    for (let b = 1; b <= buckets; b += 1) cnt[b] += cnt[b - 1];
    let m = 0;
    for (let i = 0; i < n; i += 1) { const b = bk[i]; if (b !== 255) { order[cnt[b]] = i; cnt[b] += 1; m += 1; } }

    /* Faserlinien (je Gruppe ein Pfad → wenige Draw-Calls) */
    if (lines && lines.n) {
      const lp = lines.p; const lw = Math.min(1.7, 0.6 + cam.zoom * 0.28) * dpr;
      for (let g = 0; g < lineStyle.length; g += 1) {
        ctx.beginPath(); let any = false;
        for (let j = 0; j < lines.n; j += 1) {
          if (lines.g[j] !== g) continue;
          const o = j * 6; project(lp[o], lp[o + 1], lp[o + 2], A); project(lp[o + 3], lp[o + 4], lp[o + 5], B);
          ctx.moveTo(A.x * dpr, A.y * dpr); ctx.lineTo(B.x * dpr, B.y * dpr); any = true;
        }
        if (any) { ctx.globalAlpha = opt.lineAlpha == null ? 1 : opt.lineAlpha; ctx.strokeStyle = lineStyle[g]; ctx.lineWidth = lw; ctx.stroke(); }
      }
    }

    /* Punkte hinten → vorn; Tiefe steuert Helligkeit, Fokusabstand die Unschärfe */
    const fz = opt.focusZ || 0; const tw = opt.twinkle; const t = opt.t || 0; const inv = 1 / (2 * depthR);
    for (let j = 0; j < m; j += 1) {
      const i = order[j]; const z2 = pz[i];
      const blur = Math.min(1, Math.abs(z2 - fz) / dof);
      let a = c.alpha[i] * bri[c.zone[i]] * (0.36 + 0.64 * (z2 + depthR) * inv) / (1 + blur * 1.1);
      if (tw) a *= 0.8 + 0.2 * Math.sin(t * 1.6 + c.ph[i]);
      if (a < 0.012) continue;
      const sz = c.size[i]; const r = sz * ps[i] * (1 + blur * 1.25) * dpr;
      ctx.globalAlpha = a > 1 ? 1 : a;
      ctx.drawImage(sz > 5 || blur > 0.6 ? soft[c.col[i]] : hard[c.col[i]], px[i] * dpr - r, py[i] * dpr - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  };

  return { resize, render, project, ctx, get dpr() { return dpr; }, get W() { return W; }, get H() { return H; } };
}
