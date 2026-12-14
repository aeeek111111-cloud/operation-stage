// Spatial Physics: Echtzeit-Physik ohne Abhängigkeiten.
// Semi-implizites Euler, dt ≤ 32 ms (Substeps ≤ 8 ms), Auto-Sleep bei |v| < 0.001.
export const DT_MAX = 0.032;
export const REST = 0.001;
const H = 0.008;
const A = Math.abs;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const sub = (dt, f) => { dt = clamp(num(dt), 0, DT_MAX); let n = Math.ceil(dt / H) || 1; const h = dt / n; while (n--) f(h); };
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// rAF-Ticker: step(dt) === false beendet den Loop (0 % Last im Leerlauf)
export function runLoop(step) {
  let id = 0, last = 0, on = false;
  const f = (t) => { const dt = last ? Math.min((t - last) / 1000, DT_MAX) : 1 / 60; last = t; if (step(dt) === false) { on = false; id = 0; return; } id = requestAnimationFrame(f); };
  return { wake() { if (!on) { on = true; last = 0; id = requestAnimationFrame(f); } }, stop() { on = false; cancelAnimationFrame(id); }, get on() { return on; } };
}

// Feder-Masse-Körper in N Dimensionen: F = −k(x−t) − c·v, a = F/m
export class SpringBody {
  constructor(x = 0, o = {}) {
    const a = [].concat(x).map((v) => num(v));
    this.d = a.length; this.p = a; this.t = a.slice(); this.v = a.map(() => 0);
    this.k = o.k ?? 170; this.c = o.c ?? 26; this.m = o.m ?? 1; this.rest = o.rest ?? REST;
    this.held = false; this.awake = false;
  }
  to(...t) { t.forEach((v, i) => { this.t[i] = num(v, this.t[i]); }); this.awake = true; return this; }
  set(...x) { x.forEach((v, i) => { this.p[i] = this.t[i] = num(v, this.p[i]); this.v[i] = 0; }); this.awake = true; return this; }
  impulse(...j) { j.forEach((v, i) => { this.v[i] += num(v) / this.m; }); this.awake = true; return this; }
  grab() { this.held = true; this.awake = true; return this; }
  move(...x) { x.forEach((v, i) => { this.p[i] = num(v, this.p[i]); }); return this; }
  release(...v) { this.held = false; v.forEach((w, i) => { this.v[i] = num(w); }); this.awake = true; return this; }
  step(dt) {
    if (!this.awake || this.held) return this.awake;
    const { p, v, t, k, c, m, d, rest } = this;
    sub(dt, (h) => { for (let i = 0; i < d; i++) { v[i] += ((-k * (p[i] - t[i]) - c * v[i]) / m) * h; p[i] += v[i] * h; } });
    for (let i = 0; i < d; i++) if (A(v[i]) > rest || A(p[i] - t[i]) > rest) return true;
    for (let i = 0; i < d; i++) { p[i] = t[i]; v[i] = 0; }
    return (this.awake = false);
  }
}
export class Spring1D extends SpringBody {
  constructor(x = 0, o) { super([x], o); }
  get x() { return this.p[0]; }
  get vel() { return this.v[0]; }
}
export class Spring2D extends SpringBody {
  constructor(x = 0, y = 0, o) { super([x, y], o); }
  get x() { return this.p[0]; }
  get y() { return this.p[1]; }
}
export class Spring3D extends SpringBody {
  constructor(x = 0, y = 0, z = 0, o) { super([x, y, z], o); }
}

// Geschwindigkeit aus den letzten ~90 ms (Einheiten/s), echte Übergabe an Federn
export class VelocityTracker {
  constructor(win = 90) { this.w = win; this.s = []; }
  reset() { this.s.length = 0; return this; }
  add(t, ...x) { const s = this.s; s.push([t, ...x]); while (s.length > 2 && t - s[0][0] > this.w) s.shift(); return this; }
  get(i = 0, now) {
    const s = this.s, n = s.length; if (n < 2) return 0;
    const a = s[0], b = s[n - 1], dt = b[0] - a[0];
    if (dt <= 0 || (now != null && now - b[0] > 70)) return 0;
    return num(((b[i + 1] - a[i + 1]) / dt) * 1000);
  }
}

// Drehkörper: Trägheit I, viskose Reibung b, Magnet-Detents (n pro Umdrehung)
export class AngularBody {
  constructor(I = 1, o = {}) { this.I = I; this.a = 0; this.w = 0; this.b = o.b ?? I; this.n = o.n || 0; this.D = o.D || 0; this.held = false; }
  step(h, tau = 0) {
    if (this.held) return;
    const s = 1 / (1 + this.w * this.w / 4); // Detents greifen erst bei kleiner Drehzahl
    const td = this.n ? -this.D * s * Math.sin(this.n * this.a) : 0;
    this.w += ((tau + td - this.b * (1 + 4 * s * (this.n ? 1 : 0)) * this.w) / this.I) * h;
    this.a += this.w * h;
  }
}

// 3 gekoppelte Rotoren (außen 2.4 · Mitte 1.4 · Kern 0.7): τ = k(θ_parent − θ_child) + Dämpfung
export class CoupledGyroSystem {
  constructor(o = {}) {
    this.r = [2.4, 1.4, 0.7].map((I, i) => new AngularBody(I, i ? { b: I * 1.1 } : { b: I * 1.1, n: 12, D: o.D ?? 12 }));
    this.k = o.k ?? [60, 30]; this.c = o.c ?? [6, 3.2];
    this.onDetent = o.onDetent; this.last = 0; this.tick = 0; this.awake = false;
  }
  grab() { const o = this.r[0]; o.held = true; o.w = 0; this.awake = true; }
  drive(a) { this.r[0].a = num(a, this.r[0].a); this.awake = true; }
  release(w) { const o = this.r[0]; o.held = false; o.w = clamp(num(w), -22, 22); this.awake = true; }
  impulse(j) { const o = this.r[0]; o.w += num(j) / o.I; this.awake = true; }
  step(dt) {
    if (!this.awake) return false;
    const [o, m, c] = this.r, [k1, k2] = this.k, [c1, c2] = this.c;
    sub(dt, (h) => {
      const t1 = k1 * (o.a - m.a) + c1 * (o.w - m.w), t2 = k2 * (m.a - c.a) + c2 * (m.w - c.w);
      if (o.held) o.w = 0;
      o.step(h, -t1); m.step(h, t1 - t2); c.step(h, t2);
    });
    const idx = Math.round(o.a / (Math.PI / 6)), now = Date.now();
    if (idx !== this.last) { if (A(o.w) < 6 && now - this.tick > 70) { this.tick = now; this.onDetent?.(idx); } this.last = idx; }
    if (o.held) return true;
    const snap = idx * (Math.PI / 6);
    if (this.r.every((b) => A(b.w) < REST && A(b.a - snap) < REST)) { this.r.forEach((b) => { b.a = snap; b.w = 0; }); return (this.awake = false); }
    return true;
  }
}

// Kippbare Ebene: Drehmoment (τx, τy) aus Touch-Punkt relativ zur Mitte
export class TorquePlane {
  constructor(o = {}) { this.max = o.max ?? 7; const f = { k: 260, c: 15 }; this.rx = new Spring1D(0, f); this.ry = new Spring1D(0, f); this.z = new Spring1D(0, { k: 420, c: 32 }); this.gx = 50; this.gy = 50; this.on = false; }
  press(nx, ny) {
    nx = clamp(num(nx), -1, 1); ny = clamp(num(ny), -1, 1); this.on = true;
    this.rx.to(-ny * this.max); this.ry.to(nx * this.max); this.z.to(1); this.gx = (nx + 1) * 50; this.gy = (ny + 1) * 50;
  }
  release() { this.on = false; this.rx.to(0); this.ry.to(0); this.z.to(0); }
  step(dt) { const a = this.rx.step(dt), b = this.ry.step(dt), c = this.z.step(dt); return a || b || c; }
  get awake() { return this.rx.awake || this.ry.awake || this.z.awake; }
}

// Gedämpfte 1D-Wellengleichung über n Glasrippen: ü = c²∇²u − κu − γu̇
export class WaveField1D {
  constructor(n = 24, o = {}) { this.n = n; this.u = new Float32Array(n); this.v = new Float32Array(n); this.c2 = o.c2 ?? 700; this.g = o.g ?? 3; this.kap = o.kap ?? 8; this.awake = false; }
  inject(pos, amt, w = 1.4) {
    const c = num(pos) * (this.n - 1), a = clamp(num(amt), -40, 40);
    for (let i = 0; i < this.n; i++) { const d = (i - c) / w; this.v[i] += a * Math.exp(-d * d); }
    this.awake = true;
  }
  step(dt) {
    if (!this.awake) return false;
    const { u, v, n, c2, g, kap } = this;
    sub(dt, (h) => {
      for (let i = 0; i < n; i++) v[i] += (c2 * (u[i ? i - 1 : 0] - 2 * u[i] + u[i < n - 1 ? i + 1 : i]) - kap * u[i] - g * v[i]) * h;
      for (let i = 0; i < n; i++) u[i] += v[i] * h;
    });
    for (let i = 0; i < n; i++) if (A(v[i]) > REST || A(u[i]) > REST) return true;
    u.fill(0); v.fill(0);
    return (this.awake = false);
  }
}

// Scroll-Trägheit: Geschwindigkeit (px/s) → Kipp- und Tauch-Federn
export class ScrollInertia {
  constructor(o = {}) { this.vel = 0; this.last = null; this.tilt = new Spring1D(0, { k: 120, c: 13 }); this.dip = new Spring1D(0, { k: 90, c: 11 }); this.gt = o.tilt ?? 0.0005; this.gd = o.dip ?? 0.0004; this.awake = false; }
  feed(y, t) {
    const l = this.last;
    if (l && t > l[1] && t - l[1] < 120) this.vel += ((((y - l[0]) / (t - l[1])) * 1000) - this.vel) * Math.min(1, (t - l[1]) / 40);
    this.last = [y, t]; this.awake = true;
  }
  step(dt) {
    if (!this.awake) return false;
    this.vel = num(this.vel) * Math.exp(-clamp(num(dt), 0, DT_MAX) * 9);
    this.tilt.to(clamp(-this.vel * this.gt, -0.5, 0.5)); this.dip.to(-Math.min(A(this.vel) * this.gd, 0.6));
    const a = this.tilt.step(dt), b = this.dip.step(dt);
    if (A(this.vel) < 0.5 && !a && !b) { this.vel = 0; return (this.awake = false); }
    return true;
  }
}
