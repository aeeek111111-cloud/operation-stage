/* Physik der Glas-Objekte auf „Heute“: Federn, Gummiband, Schwung, eine Waage mit Drehmoment, eine Saite für das Glasband, Perlen auf einer Schnur.
   Überall semi-implizites Euler mit festem kleinem Schritt, damit 60 und 120 Hz gleich aussehen. Grundbausteine: src/physics/spatialPhysics.js. */
import { Spring1D, VelocityTracker, clamp, num, reducedMotion, runLoop } from '../physics/spatialPhysics.js';

export { VelocityTracker, clamp, reducedMotion, runLoop };
const SCHRITT = 1 / 240;
const rechne = (dt, f) => { const z = clamp(num(dt), 0, 0.04); const n = Math.max(1, Math.ceil(z / SCHRITT)); for (let i = 0; i < n; i += 1) f(z / n); };

/** Feder mit den gewohnten Größen: Härte, Dämpfung, Masse */
export const feder = (x = 0, { stiffness = 170, damping = 26, mass = 1, rest = 0.001 } = {}) => new Spring1D(x, { k: stiffness, c: damping, m: mass, rest });
export const FEDERN = {
  seite: { stiffness: 260, damping: 29, rest: 0.05 }, perle: { stiffness: 300, damping: 11.5, rest: 0.02 }, einlauf: { stiffness: 74, damping: 12.5, rest: 0.0006 },
  licht: { stiffness: 60, damping: 11, rest: 0.01 }, kachel: { stiffness: 380, damping: 27, rest: 0.05 }, gross: { stiffness: 420, damping: 19 }, huegel: { stiffness: 62, damping: 10.5, rest: 0.0008 },
};

/** Apples Gummiband: folgt erst mit, dann immer schwerer, nie weiter als dim */
export function rubberBand(offset, dim, c = 0.55) { const o = num(offset); const d = Math.max(1, num(dim, 1)); const a = Math.abs(o); return Math.sign(o) * ((a * d * c) / (d + c * a)); }
/** Wohin würde es mit diesem Schwung (px/s) noch gleiten? */
export const project = (v, decel = 0.998) => ((num(v) / 1000) * decel) / (1 - decel);
/** Welche Seite nach dem Loslassen: Ein Schnippen zählt immer, sonst der halbe Weg */
export function zielSeite({ seite, weg, v = 0, breite, n }) {
  const w = num(weg); const schnipp = Math.abs(num(v)) > 280; const r = schnipp ? (Math.sign(w) === Math.sign(v) || !w ? -Math.sign(v) : 0) : Math.abs(w + project(v, 0.99)) > breite * 0.5 ? -Math.sign(w) : 0;
  return clamp(seite + r, 0, Math.max(0, n - 1));
}

/* ── Waage: τ = −k·(θ − θ₀) − c·ω. Gleichstand 0°, nie mehr als 11° ────── */
export const NEIGUNG = 11;
/** Anteile am eigenen Ziel (0 bis 1). Plus heißt: deine Seite liegt tiefer, du führst. */
export const waageZiel = (ich, er) => clamp((num(ich) - num(er)) * 38, -NEIGUNG, NEIGUNG);
export class Waage {
  constructor({ k = 42, c = 4.7, traegheit = 1 } = {}) { this.k = k; this.c = c; this.i = traegheit; this.t = 0; this.w = 0; this.ziel = 0; this.wach = false; }
  auf(ziel) { this.ziel = num(ziel); this.wach = true; return this; }
  setze(t) { this.t = this.ziel = num(t); this.w = 0; this.wach = true; return this; }
  /** Druck auf eine Seite: Drehimpuls in Grad pro Sekunde */
  stoss(m) { this.w += num(m) / this.i; this.wach = true; return this; }
  step(dt) {
    if (!this.wach) return false;
    rechne(dt, (h) => {
      const tau = -this.k * (this.t - this.ziel) - this.c * this.w; this.w += (tau / this.i) * h; this.t += this.w * h;
      const ende = NEIGUNG + 3.5; if (Math.abs(this.t) > ende) { this.t = Math.sign(this.t) * ende; this.w *= -0.3; } // der Balken stößt auf den Tisch
    });
    if (Math.abs(this.w) < 0.02 && Math.abs(this.t - this.ziel) < 0.01) { this.t = this.ziel; this.w = 0; this.wach = false; }
    return true;
  }
}

/* ── Saite: das Glasband gibt unter dem Finger nach, die Welle läuft nach beiden Seiten weg ─ */
export class Saite {
  constructor(n = 96, { tempo = 150, daempfung = 4.4, zurueck = 190 } = {}) { this.n = n; this.u = new Float32Array(n); this.v = new Float32Array(n); this.c2 = tempo * tempo; this.d = daempfung; this.z = zurueck; this.finger = null; this.wach = false; }
  /** ort 0 bis 1, tiefe in Punkten (minus drückt nach unten), breite als Anteil der Länge */
  druck(ort, tiefe, breite = 0.045) { this.finger = { ort: num(ort) * (this.n - 1), tiefe: num(tiefe), b: Math.max(1, breite * this.n) }; this.wach = true; }
  los() { this.finger = null; }
  stoss(ort, kraft, breite = 0.04) { const o = num(ort) * (this.n - 1); const b = Math.max(1, breite * this.n); for (let i = 0; i < this.n; i += 1) this.v[i] += num(kraft) * Math.exp(-(((i - o) / b) ** 2)); this.wach = true; }
  step(dt) {
    if (!this.wach) return false; const { n, u, v } = this;
    rechne(dt, (h) => {
      const f = this.finger;
      for (let i = 1; i < n - 1; i += 1) {
        const rand = Math.min(i, n - 1 - i); let a = this.c2 * (u[i - 1] - 2 * u[i] + u[i + 1]) - (this.d + (rand < 8 ? (8 - rand) * 5 : 0)) * v[i] - this.z * u[i];
        if (f) { const w = Math.exp(-(((i - f.ort) / f.b) ** 2)); a += w * (2600 * (f.tiefe * w - u[i]) - 46 * v[i]); }
        v[i] += a * h;
      }
      for (let i = 1; i < n - 1; i += 1) u[i] += v[i] * h;
    });
    let e = 0; for (let i = 0; i < n; i += 1) e = Math.max(e, Math.abs(u[i]), Math.abs(v[i]) * 0.05);
    if (!this.finger && e < 0.02) { u.fill(0); v.fill(0); this.wach = false; }
    return true;
  }
  /** Weicher Verlauf zwischen den Knoten (Catmull-Rom), damit das Glas keine Facetten bekommt */
  hoehe(ort) {
    const x = clamp(num(ort), 0, 1) * (this.n - 1); const i = Math.min(this.n - 2, Math.floor(x)); const t = x - i; const g = (k) => this.u[clamp(k, 0, this.n - 1)]; const a = g(i - 1); const b = g(i); const c = g(i + 1); const d = g(i + 2);
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  }
}

/** Perlen auf einer Schnur: jede so nah wie möglich an ihrem Platz, keine überlappt (kleinste Quadrate, Pool-Adjacent-Violators).
    ziele in Punkten entlang der Schnur, gleiche Reihenfolge zurück. Bei Gleichstand liegt, wer zuerst kommt, weiter hinten. */
export function ordnePerlen(ziele, abstand, min = 0, max = Infinity) {
  const n = ziele.length; const r = ziele.map((z, i) => ({ z: num(z), i })).sort((a, b) => a.z - b.z || a.i - b.i); const bl = [];
  r.forEach((x, k) => { bl.push({ s: x.z - k * abstand, n: 1 }); while (bl.length > 1 && bl[bl.length - 2].s / bl[bl.length - 2].n > bl[bl.length - 1].s / bl[bl.length - 1].n) { const b = bl.pop(); const a = bl[bl.length - 1]; a.s += b.s; a.n += b.n; } });
  const x = []; bl.forEach((b) => { for (let k = 0; k < b.n; k += 1) x.push(b.s / b.n + x.length * abstand); });
  for (let k = 0; k < n; k += 1) x[k] = Math.max(x[k], k ? x[k - 1] + abstand : min);
  for (let k = n - 1; k >= 0; k -= 1) x[k] = Math.min(x[k], k < n - 1 ? x[k + 1] - abstand : max);
  const aus = Array(n); r.forEach((q, k) => { aus[q.i] = x[k]; }); return aus;
}
