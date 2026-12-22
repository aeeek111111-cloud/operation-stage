/**
 * Das Metronom: ein A aus Kristallglas mit mattschwarzem Kern, mattschwarze Nadel (du), silbernes Rauchglas (dein Rivale).
 *
 * Akku: Gerendert wird in 3D nur, solange wirklich etwas passiert (Finger, Ereignis, Wechsel des Takts).
 * Danach „backt“ der Motor Körper und Nadeln als fertige Bilder und lässt nur noch der Browser die
 * Nadel-Bilder drehen (Web Animations, transform). In Ruhe entstehen 0 3D-Bilder pro Sekunde,
 * und die Nadel schwingt trotzdem weiter.
 */
import {
  ACESFilmicToneMapping, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry,
  BackSide, FrontSide, PMREMGenerator, PointLight, Scene, Shape, Vector3, WebGLRenderer, type BufferGeometry, type Material, type Object3D,
} from 'three';
import { glas } from './glasMaterial';
import { A_KERN, A_MANTEL } from './formen';
import { rivalenLauf } from './pendel';
import type { Nadel } from './taktMath';

export interface TaktZustand {
  eigene: Nadel;
  /** eigenes Wort oder der stille Zweite; live = trainiert gerade wirklich */
  zweite: (Nadel & { live?: boolean }) | null;
  /** zwei Metronome auf einem Brett */
  paar?: boolean;
  /** weniger als 10 Minuten bis zur eigenen Stunde */
  bald?: boolean;
}
export type TaktEreignis = 'freundin' | 'nachricht' | 'stammplatz' | 'stunde' | 'rivale';
interface TaktRueckrufe {
  /** Finger an der Nadel */
  zug?: (an: boolean) => void;
  /** Nadel über den Klickpunkt gezogen */
  klick?: () => void;
  /** Loslassen nach dem Klick */
  versprochen?: () => void;
  gleichtakt?: () => void;
}

const TAU = Math.PI * 2;
const S = 1 / 130;
const PX = 592.75;
const PY = 199.75;
const tx = (x: number) => (x - 526) * S;
const ty = (y: number) => -(y - 218) * S;
const EASE = 'cubic-bezier(.37,0,.63,1)';
const KLICK = 0.5;
export const ruhigeBewegung = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function formen(d: string): Shape[] {
  const out: Shape[] = []; let s: Shape | null = null;
  for (const m of d.matchAll(/([MCLZ])([^MCLZ]*)/g)) {
    const n = (m[2].match(/-?\d+(\.\d+)?/g) || []).map(Number);
    if (m[1] === 'M') { s = new Shape(); s.moveTo(tx(n[0]), ty(n[1])); out.push(s); for (let i = 2; i < n.length; i += 2) s.lineTo(tx(n[i]), ty(n[i + 1])); }
    if (!s) continue;
    if (m[1] === 'L') for (let i = 0; i < n.length; i += 2) s.lineTo(tx(n[i]), ty(n[i + 1]));
    if (m[1] === 'C') for (let i = 0; i < n.length; i += 6) s.bezierCurveTo(tx(n[i]), ty(n[i + 1]), tx(n[i + 2]), ty(n[i + 3]), tx(n[i + 4]), ty(n[i + 5]));
  }
  return out;
}
/** Leicht gewölbte Vorderseite, damit das Studiolicht über die Fläche läuft */
function kuppel(g: BufferGeometry, cx: number, cy: number, kx: number, ky: number) {
  const n = g.attributes.normal; const q = g.attributes.position;
  for (let i = 0; i < n.count; i += 1) if (n.getZ(i) > 0.6) { const x = (q.getX(i) - cx) * kx; const y = (q.getY(i) - cy) * ky; const l = Math.hypot(x, y, 1); n.setXYZ(i, x / l, y / l, 1 / l); }
  return g;
}
/** Weicher Schatten mit Lichtbündel: Glas sammelt das Licht, statt es nur zu schlucken */
function kaustik() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 144; const g = c.getContext('2d')!; const oval = (x: number, y: number, rx: number, ry: number, stops: [number, string][]) => { g.save(); g.translate(x, y); g.scale(rx, ry); const v = g.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach(([o, f]) => v.addColorStop(o, f)); g.fillStyle = v; g.fillRect(-1, -1, 2, 2); g.restore(); };
  oval(256, 74, 250, 60, [[0, 'rgba(28,30,40,.30)'], [0.45, 'rgba(28,30,40,.13)'], [1, 'rgba(28,30,40,0)']]); oval(250, 60, 176, 15, [[0, 'rgba(17,17,22,.42)'], [0.6, 'rgba(17,17,22,.16)'], [1, 'rgba(17,17,22,0)']]);
  g.globalCompositeOperation = 'destination-out'; oval(330, 84, 104, 12, [[0, 'rgba(0,0,0,.95)'], [1, 'rgba(0,0,0,0)']]); oval(178, 88, 70, 8, [[0, 'rgba(0,0,0,.8)'], [1, 'rgba(0,0,0,0)']]);
  g.globalCompositeOperation = 'source-over'; oval(330, 84, 90, 7, [[0, 'rgba(255,255,255,.95)'], [1, 'rgba(255,255,255,0)']]); oval(392, 90, 44, 6, [[0, 'rgba(120,170,255,.16)'], [1, 'rgba(120,170,255,0)']]); oval(272, 92, 40, 5, [[0, 'rgba(255,170,120,.13)'], [1, 'rgba(255,170,120,0)']]);
  return new CanvasTexture(c);
}
function verlauf(stops: [number, string][]) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g2 = c.getContext('2d')!; const g = g2.createRadialGradient(64, 64, 2, 64, 64, 62);
  stops.forEach(([o, f]) => g.addColorStop(o, f)); g2.fillStyle = g; g2.fillRect(0, 0, 128, 128); return new CanvasTexture(c);
}

/* d = wie schnell der Ausschlag zu seinem Ziel findet (pro Sekunde): klein = schwingt lange nach */
interface Pendel { d: number; a: number; A: number; p: number; T: number; W: number; off: number; T0: number }
const pendel = (A: number, T: number, p: number): Pendel => ({ d: 3.2, a: 0, A, p, T, W: T, off: 0, T0: T });
interface Figur { g: Group; arm: Group; body: Group; schatten: Mesh; halo: Mesh; licht: PointLight }

export class TaktEngine {
  private R: WebGLRenderer; private scene = new Scene(); private cam = new PerspectiveCamera(26, 1, 0.1, 60);
  private gl: HTMLCanvasElement; private lay: HTMLCanvasElement[]; private eins: Figur; private zwei: Figur; private rauch: Group; private punkt: Mesh;
  private N: [Pendel, Pendel, Pendel] = [pendel(0.05, 2.9, Math.PI / 2), pendel(0, 2.4, 2), pendel(0, 1.75, 3.6)];
  private z: TaktZustand = { eigene: { ausschlag: 0.05, dauer: 2.9 }, zweite: null };
  private ziel = { glow: 0, pair: 0, off: 0, dot: 0 }; private ist = { glow: 0, pair: 0, off: 0, dot: 0, tx: 0, ty: 0 };
  private neig = { x: 0, y: 0 }; private drag: { from: number; base: number; to: number; th: number; pr: number; v: number; click: boolean; id: number } | null = null;
  private raf = 0; private last = 0; private until = 0; private anims: [Animation | null, Pendel][] = []; private sync = false; private weg = false; private sichtbar = true;
  private glaeser: ReturnType<typeof glas>[] = []; private rivale: ReturnType<typeof rivalenLauf> | null = null;
  private W = 1; private H = 1; private v = new Vector3(); private ro: ResizeObserver; private timer: ReturnType<typeof setTimeout>[] = []; private still = ruhigeBewegung(); private stundeH = -1;
  /** gezählte 3D-Bilder (für Tests und die Anzeige im Labor) */
  frames = 0;

  constructor(private stage: HTMLElement, nadel: string, private cb: TaktRueckrufe = {}, private greifbar = true) {
    this.R = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.R.setClearColor(0, 0); this.R.toneMapping = ACESFilmicToneMapping; this.R.toneMappingExposure = 1.05;
    this.studio();
    const ext = (d: string, depth: number, b: number, off = 0, seg = 5) => new ExtrudeGeometry(formen(d), { depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: off, bevelSegments: seg, curveSegments: 7 });
    const gB = kuppel(ext(A_MANTEL, 0.26, 0.075, -0.05, 9), -0.1, -0.2, 0.34, 0.26); const gK = kuppel(ext(A_KERN, 0.1, 0.016, -0.004, 3), -0.1, -0.2, 0.2, 0.16); gK.translate(0, 0, 0.08);
    const gN = kuppel(ext(nadel, 0.05, 0.026, -0.008), tx(PX), ty(PY), 0.16, 0.2);
    const kern = new MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.78, metalness: 0, envMapIntensity: 0.55 });
    const schwarz = new MeshPhysicalMaterial({ color: 0x101013, roughness: 0.5, metalness: 0.1, clearcoat: 0.35, clearcoatRoughness: 0.42, envMapIntensity: 0.95 });
    const silber = new MeshPhysicalMaterial({ color: 0xc9ccd3, metalness: 0.9, roughness: 0.26, envMapIntensity: 1.2 });
    const rauchglas = new MeshPhysicalMaterial({ color: 0x9da2ac, transparent: true, opacity: 0.74, roughness: 0.12, metalness: 0.72, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.25 });
    this.glaeser = [glas(BackSide, 0.55), glas(FrontSide, 1)];
    const shT = kaustik(); const haT = verlauf([[0, 'rgba(150,160,190,.6)'], [0.45, 'rgba(180,188,212,.26)'], [1, 'rgba(210,216,232,0)']]);
    const px = tx(PX); const py = ty(PY);
    const figur = (m: Material): Figur => {
      const g = new Group(); const b = new Group(); b.add(new Mesh(gK, kern), new Mesh(gB, this.glaeser[0]), new Mesh(gB, this.glaeser[1])); b.children.forEach((x, i) => { x.renderOrder = i; }); const arm = new Group(); const n = new Mesh(gN, m); n.position.set(-px, -py, 0); arm.position.set(px, py, 0.45); arm.add(n); n.renderOrder = 6;
      const schatten = new Mesh(new PlaneGeometry(5.2, 0.86), new MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false })); schatten.position.set(0.1, -1.64, -0.35); schatten.renderOrder = -1;
      const halo = new Mesh(new PlaneGeometry(4.4, 4.4), new MeshBasicMaterial({ map: haT, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); halo.position.set(-0.05, -0.35, -0.3);
      const licht = new PointLight(0xffffff, 0, 6, 1.4); licht.position.set(-0.05, -0.5, -0.5); g.add(schatten, b, arm, halo, licht); this.scene.add(g); return { g, arm, body: b, schatten, halo, licht };
    };
    this.eins = figur(schwarz); this.zwei = figur(silber);
    this.rauch = new Group(); const rn = new Mesh(gN, rauchglas); rn.position.set(-px, -py, 0); rn.renderOrder = 5; this.rauch.position.set(px, py, 0.4); this.rauch.add(rn); this.eins.g.add(this.rauch);
    this.punkt = new Mesh(new PlaneGeometry(0.5, 0.5), new MeshBasicMaterial({ map: haT, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false })); this.punkt.renderOrder = 9; this.eins.arm.add(this.punkt);
    this.gl = this.R.domElement; this.gl.setAttribute('aria-hidden', 'true'); this.gl.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:none'; stage.append(this.gl);
    // Ebenen in Ruhe: Körper, zweite Nadel, eigene Nadel, zweite Person
    this.lay = [1, 2, 3, 3].map((zi) => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = `position:absolute;inset:0;width:100%;height:100%;z-index:${zi};display:none;will-change:transform`; stage.append(c); return c; });
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(stage);
    document.addEventListener('visibilitychange', this.onVis);
    if (greifbar) { stage.addEventListener('pointerdown', this.down); stage.addEventListener('pointermove', this.move); stage.addEventListener('pointerup', this.up); stage.addEventListener('pointercancel', this.up); }
    this.fit(); this.wecke(1200);
  }

  /** Neutrales Studiolicht, abends etwas dunkler */
  private studio() {
    const h = new Date().getHours(); this.stundeH = h; const abend = h >= 18 || h < 6; const st = new Scene(); st.background = new Color(abend ? 0x6c6c72 : 0x8c8c92);
    const box = (w: number, hh: number, x: number, y: number, z: number, c: number, p: number) => { const m = new Mesh(new PlaneGeometry(w, hh), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(p), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m); };
    box(16, 9, -4, 15, 6, 0xffffff, 7); box(7, 5, -3.5, 5.5, 13, abend ? 0xf2f4ff : 0xffffff, 3.4); box(1.1, 9, 4.6, 1, 14, 0xffffff, 5); box(2, 17, -13, 3, 8, 0xffffff, 34);
    box(0.9, 12, 12.5, 1, 9, abend ? 0xf2f4ff : 0xffffff, 24); box(12, 3, 2, 5, 17, 0xffffff, 1.6); box(2.4, 18, -16, 2, 1, 0x101214, 1); box(2.6, 16, 15, 1, 2, 0x101214, 1); box(15, 10, 0, -13, 4, 0xe4e4ea, 0.7);
    const pm = new PMREMGenerator(this.R); const alt = this.scene.environment; this.scene.environment = pm.fromScene(st, 0.02).texture; pm.dispose(); if (alt) alt.dispose();
    st.traverse((o: Object3D) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as Material).dispose(); } });
  }

  /** Neuer Stand. Weckt den Motor nur, wenn sich wirklich etwas geändert hat. */
  set(z: TaktZustand) {
    const alt = this.z; this.z = z; const [n0, n1, n2] = this.N;
    const vor = [n0.A, n0.W, n1.A, n1.W, n2.A, this.ziel.pair, this.ziel.off].map((x) => x.toFixed(3)).join();
    n0.A = z.eigene.ausschlag; n0.W = z.eigene.dauer; n1.A = z.zweite ? (z.zweite.live ? 0.3 : z.zweite.ausschlag) : 0; n1.W = z.zweite ? (z.zweite.live ? 1.7 : z.zweite.dauer) : 2.4;
    n2.A = 0; this.ziel.pair = z.paar ? 1 : 0; this.ziel.off = 0;
    if (z.bald && !z.paar) { n0.A = 0.007; n0.W = 0.13; this.ziel.off = 0.24; } // steht unter Spannung
    if (z.paar) { n0.A = n2.A = 0.24; n1.A = 0; if (!alt.paar) { this.sync = false; n2.p = n0.p + 2.6; n2.T = 1.7; } } else if (alt.paar) { this.ziel.glow = 0; }
    if (z.zweite && z.zweite.live && !(alt.zweite && alt.zweite.live)) this.ereignis('rivale');
    if (vor !== [n0.A, n0.W, n1.A, n1.W, n2.A, this.ziel.pair, this.ziel.off].map((x) => x.toFixed(3)).join()) this.wecke(z.paar ? 2500 : 1500);
  }
  /** Echte Ereignisse. Vorgetäuschte gibt es nicht. */
  ereignis(e: TaktEreignis) {
    const spaeter = (ms: number, f: () => void) => { this.timer.push(setTimeout(() => { if (!this.weg) { f(); this.wecke(900); } }, ms)); };
    if (e === 'freundin') { this.ziel.glow = 1; spaeter(420, () => { this.ziel.glow = 0.45; }); spaeter(760, () => { this.ziel.glow = 1; }); spaeter(1700, () => { this.ziel.glow = 0; }); }
    if (e === 'stunde' || e === 'stammplatz') { this.ziel.glow = 0.95; if (this.raf === 0) this.zurueck(); this.N[0].a = Math.min(0.55, this.N[0].a + 0.22); spaeter(1500, () => { this.ziel.glow = 0; }); }
    if (e === 'nachricht') { this.ist.dot = 0.001; this.ziel.dot = 1; }
    this.wecke(e === 'nachricht' ? 1500 : 2200);
  }
  /** Neigung des Handys: Das Licht wandert. Kleine Zitterer wecken nichts. */
  neige(x: number, y: number) {
    const nx = Math.max(-1, Math.min(1, x)) * 0.5; const ny = Math.max(-1, Math.min(1, y)) * 0.3;
    if (Math.abs(nx - this.neig.x) + Math.abs(ny - this.neig.y) < 0.09) return; this.neig = { x: nx, y: ny }; this.wecke(500);
  }
  /** false: nichts mehr rechnen, auch die Bild-Drehung steht (anderer Tab, Sheet darüber) */
  zeige(an: boolean) { if (this.sichtbar === an) return; this.sichtbar = an; if (!an) { if (this.raf) { cancelAnimationFrame(this.raf); this.ruhe(); } this.anims.forEach(([k]) => k && k.pause()); } else { this.anims.forEach(([k]) => k && k.play()); if (new Date().getHours() !== this.stundeH) { this.studio(); this.wecke(300); } } }

  private pivot() { return this.ort(this.eins.arm); }
  private ort(o: Object3D) { o.getWorldPosition(this.v).project(this.cam); return { x: ((this.v.x + 1) / 2) * this.W, y: ((1 - this.v.y) / 2) * this.H }; }
  private winkel(e: PointerEvent) { const r = this.stage.getBoundingClientRect(); const c = this.pivot(); return Math.atan2(-(e.clientY - r.top - c.y), e.clientX - r.left - c.x); }
  private down = (e: PointerEvent) => {
    if (this.still || this.z.paar || this.drag) return; const r = this.stage.getBoundingClientRect(); if (Math.abs(e.clientX - r.left - r.width / 2) > Math.min(r.width / 2, r.height * 0.62)) return; // Rand bleibt fürs Wischen frei
    if (this.raf === 0) this.zurueck(); const n = this.N[0]; const th = n.a * Math.cos(n.p) + n.off;
    this.drag = { from: this.winkel(e), base: th, to: th, th, pr: th, v: 0, click: false, id: e.pointerId }; try { this.stage.setPointerCapture(e.pointerId); } catch { /* alt */ }
    if (this.cb.zug) this.cb.zug(true); this.until = 0; this.start();
  };
  private move = (e: PointerEvent) => {
    const d = this.drag; if (!d || e.pointerId !== d.id) return; let w = this.winkel(e) - d.from; w = ((w + Math.PI * 3) % TAU) - Math.PI; d.to = Math.max(-0.62, Math.min(0.62, d.base + w));
    if (Math.abs(d.to) > KLICK && !d.click) { d.click = true; this.ziel.glow = 0.8; if (this.cb.klick) this.cb.klick(); }
    const r = this.stage.getBoundingClientRect(); this.neig = { x: ((e.clientX - r.left) / r.width - 0.5) * 0.5, y: ((e.clientY - r.top) / r.height - 0.5) * 0.3 };
  };
  private up = (e: PointerEvent) => {
    const d = this.drag; if (!d || e.pointerId !== d.id) return; const n = this.N[0]; const w = TAU / n.T; const x = d.th - n.off; const y = (d.v || 0) / w;
    n.a = Math.min(0.72, Math.hypot(x, y)); n.p = Math.atan2(-y, x); n.d = 0.62; this.drag = null; this.neig = { x: 0, y: 0 }; if (this.cb.zug) this.cb.zug(false);
    if (d.click) { this.timer.push(setTimeout(() => { this.ziel.glow = 0; this.wecke(); }, 1400)); if (this.cb.versprochen) this.cb.versprochen(); } this.wecke(1200);
  };
  private onVis = () => { if (document.hidden) { if (this.raf) { cancelAnimationFrame(this.raf); this.ruhe(); } } else this.wecke(400); };

  /** Nadel-Bild vom Browser schwingen lassen */
  private schwing(el: HTMLElement, n: Pendel): Animation | null {
    if (this.still || typeof el.animate !== 'function') return null; const grad = (v: number) => `rotate(${((-(v + n.off) * 180) / Math.PI).toFixed(3)}deg)`;
    if (n === this.N[1]) {
      const l = rivalenLauf(n.a, n.T, n.p); this.rivale = l; const kk = el.animate(l.winkel.map((w) => ({ transform: grad(w) })), { duration: l.dauer * 1000, iterations: Infinity, easing: 'linear' }); if (!this.sichtbar) kk.pause(); return kk;
    }
    const k = el.animate([{ transform: grad(n.a) }, { transform: grad(-n.a) }], { duration: n.T * 500, iterations: Infinity, direction: 'alternate', easing: EASE });
    k.currentTime = ((((n.p % TAU) + TAU) % TAU) / TAU) * n.T * 1000; if (!this.sichtbar) k.pause(); return k;
  }
  private zurueck() { this.anims.forEach(([k, n]) => { if (k && n === this.N[1] && this.rivale) { const z = this.rivale.bei(Number(k.currentTime || 0) / 1000); n.a = z.a; n.p = z.p; k.cancel(); } else if (k) { n.p = ((Number(k.currentTime || 0) / (n.T0 * 1000)) % 1) * TAU; k.cancel(); } }); this.anims = []; }
  private ruhe() {
    this.raf = 0; if (this.weg) return; this.backe(); this.N.forEach((n, i) => { n.T0 = n.T; if (n.a > 0.002) this.anims.push([this.schwing(this.lay[i === 0 ? 2 : i === 1 ? 1 : 3], n), n]); }); this.zeigeGl(false);
  }
  wecke(ms = 1500) { this.until = Math.max(this.until, performance.now() + ms); this.start(); }
  private start() { if (this.raf || this.weg || document.hidden || !this.sichtbar) return; this.zurueck(); this.last = 0; this.raf = requestAnimationFrame(this.frame); }

  private frame = (t: number) => {
    if (this.weg) return; const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 0.016; this.last = t; this.frames += 1;
    const k = 1 - Math.exp(-dt * 3.2); const q = 1 - Math.exp(-dt * 7); const c = this.ist; const g = this.ziel; const N = this.N; const paar = !!this.z.paar;
    c.glow += (g.glow - c.glow) * k; c.pair += (g.pair - c.pair) * k; c.off += (g.off - c.off) * k; c.tx += (this.neig.x - c.tx) * q; c.ty += (this.neig.y - c.ty) * q;
    if (c.dot > 0) { c.dot += dt * 0.85; if (c.dot >= 1) { c.dot = 0; g.dot = 0; } }
    const diff = N[2].p - N[0].p; const K = paar && c.pair > 0.6 ? 1.15 : 0; // zwei Pendel auf einem Brett ziehen sich in denselben Takt
    N.forEach((n, i) => { if (i < 2 && (n.W > 0.5 || n.a < 0.02)) n.T = n.W; const w = TAU / n.T; n.a = this.still ? 0 : n.a + (n.A - n.a) * (1 - Math.exp(-dt * n.d)); if (Math.abs(n.a - n.A) < 0.012) n.d = 3.2; n.p += (w + (i === 0 ? K * Math.sin(diff) : i === 2 ? -K * Math.sin(diff) : 0)) * dt; });
    if (paar && K) { N[2].T += (N[0].T - N[2].T) * dt * 0.5; if (!this.sync && Math.abs(Math.sin(diff / 2)) < 0.05) { this.sync = true; g.glow = 1; if (this.cb.gleichtakt) this.cb.gleichtakt(); this.timer.push(setTimeout(() => { g.glow = 0.35; this.wecke(600); }, 900)); } }
    N[0].off = c.off; let th = N[0].a * Math.cos(N[0].p) + N[0].off; const d = this.drag;
    if (d) { for (let i = 0; i < 4; i += 1) { d.v += ((d.to - d.th) * 620 - d.v * 30) * (dt / 4); d.th += d.v * (dt / 4); } d.pr = d.th; th = d.th; }
    this.zeichne(th, N[1].a * Math.cos(N[1].p), N[2].a * Math.cos(N[2].p));
    const ruhig = !d && t > this.until && !c.dot && (this.still || N.every((n) => Math.abs(n.a - n.A) < 0.004)) && Math.abs(c.pair - g.pair) < 0.004 && Math.abs(c.glow - g.glow) < 0.01
      && Math.abs(c.tx - this.neig.x) + Math.abs(c.ty - this.neig.y) < 0.004 && Math.abs(c.off - g.off) < 0.002 && N[0].T === N[0].W && N[1].T === N[1].W && (!paar || (this.sync && Math.abs(Math.sin(diff / 2)) < 0.02));
    if (ruhig) { if (paar) N[2].T = N[0].T; this.ruhe(); } else this.raf = requestAnimationFrame(this.frame);
  };
  private platz() {
    const c = this.ist; const s = 1 - 0.4 * c.pair; const weit = Math.min(1.25, Math.max(0.8, (this.W / this.H) * 0.98));
    this.eins.g.scale.setScalar(s); this.zwei.g.scale.setScalar(0.6 * Math.max(0.001, c.pair)); this.eins.g.position.x = -c.pair * weit; this.zwei.g.position.x = weit + (1 - c.pair) * 2; this.zwei.g.visible = c.pair > 0.02;
    this.cam.position.set(c.tx * 2.2, 0.1 - c.ty * 1.6, 9.1); this.cam.lookAt(0, -0.02, 0);
  }
  private zeichne(a: number, b: number, c2: number) {
    const c = this.ist; this.platz(); this.eins.arm.rotation.z = a; this.rauch.rotation.z = b; this.rauch.visible = c.pair < 0.5 && this.N[1].a > 0.002; this.zwei.arm.rotation.z = c2;
    this.glaeser.forEach((m) => { m.uniforms.uLicht.value.x = c.tx * 0.9; m.uniforms.uLicht.value.y = -c.ty * 0.9; });
    [this.eins, this.zwei].forEach((o) => { (o.halo.material as MeshBasicMaterial).opacity = c.glow * 0.6; o.licht.intensity = c.glow * 9; });
    const p = c.dot; const m = this.punkt.material as MeshBasicMaterial; m.opacity = p ? Math.sin(p * Math.PI) : 0; if (p) this.punkt.position.set(-0.95 + 1.55 * p, -1.42 + 2.3 * p, 0.16); // Lichtpunkt läuft die Nadel entlang
    this.R.render(this.scene, this.cam); this.zeigeGl(true);
  }
  private zeigeGl(an: boolean) {
    this.gl.style.display = an ? 'block' : 'none'; const c = this.ist;
    this.lay.forEach((l, i) => { l.style.display = an || (i === 1 && (c.pair > 0.5 || this.N[1].a <= 0.002)) || (i === 3 && c.pair < 0.5) ? 'none' : 'block'; }); this.stage.dataset.takt = an ? '3d' : 'ruhe';
  }
  /** Körper und Nadeln einmal einzeln fotografieren */
  private backe() {
    this.platz(); const teile: Object3D[][] = [[this.eins.body, this.eins.schatten, this.eins.halo, this.zwei.body, this.zwei.schatten, this.zwei.halo], [this.rauch], [this.eins.arm], [this.zwei.arm]]; const alle = teile.flat();
    const rot = [this.eins.arm.rotation.z, this.rauch.rotation.z, this.zwei.arm.rotation.z]; this.eins.arm.rotation.z = this.rauch.rotation.z = this.zwei.arm.rotation.z = 0;
    teile.forEach((set, i) => {
      const war = alle.map((o) => o.visible); alle.forEach((o) => { o.visible = set.includes(o); }); this.R.render(this.scene, this.cam);
      const l = this.lay[i]; if (l.width !== this.gl.width || l.height !== this.gl.height) { l.width = this.gl.width; l.height = this.gl.height; } const g = l.getContext('2d')!; g.clearRect(0, 0, l.width, l.height); g.drawImage(this.gl, 0, 0);
      alle.forEach((o, j) => { o.visible = war[j]; }); if (i) { const p = this.ort(set[0]); l.style.transformOrigin = `${p.x}px ${p.y}px`; if (this.still) l.style.transform = ''; }
    });
    [this.eins.arm.rotation.z, this.rauch.rotation.z, this.zwei.arm.rotation.z] = rot;
  }
  private fit() {
    const w = this.stage.clientWidth; const h = this.stage.clientHeight; if (this.weg || w < 20 || h < 20 || (w === this.W && h === this.H)) return; this.W = w; this.H = h;
    this.R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 0.95 ? (26 * 0.95) / (w / h) : 26; this.cam.updateProjectionMatrix(); this.wecke(300);
  }
  destroy() {
    this.weg = true; cancelAnimationFrame(this.raf); this.timer.forEach(clearTimeout); this.anims.forEach(([k]) => k && k.cancel()); this.ro.disconnect(); document.removeEventListener('visibilitychange', this.onVis);
    if (this.greifbar) { this.stage.removeEventListener('pointerdown', this.down); this.stage.removeEventListener('pointermove', this.move); this.stage.removeEventListener('pointerup', this.up); this.stage.removeEventListener('pointercancel', this.up); }
    this.scene.traverse((o: Object3D) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); const mat = m.material as MeshBasicMaterial; if (mat.map) mat.map.dispose(); mat.dispose(); } });
    if (this.scene.environment) this.scene.environment.dispose(); this.R.dispose(); this.R.forceContextLoss(); this.gl.remove(); this.lay.forEach((l) => l.remove());
  }
}
