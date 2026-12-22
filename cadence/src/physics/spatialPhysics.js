// Spatial Physics: Echtzeit-Physik ohne Abhängigkeiten.
// Semi-implizites Euler, dt ≤ 32 ms (Substeps ≤ 8 ms), Auto-Sleep bei |v| < 0.001.
const DT_MAX = 0.032;
const REST = 0.001;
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
class SpringBody {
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
