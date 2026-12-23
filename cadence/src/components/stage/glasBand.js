/* Das Glasband der Woche. Form und Bewegung rechnet das Handy live, das Glas selbst ist vorher Strahl für Strahl simuliert:
   band.webp hält für jeden Neigungswinkel fest, wie die Kante eines gebogenen Glasstreifens Licht bricht (drei Reihen: Tal, gerade, Gipfel; darunter die Hinterkante).
   So kostet echtes Glas pro Bildpunkt nur zwei Blicke in eine Tabelle. Kamera wie im Vorbild: 41,4° gedreht, 18,8° von oben. */
import { FEDERN, Saite, clamp, feder, reducedMotion, runLoop } from '../../lib/springPhysics.js';

const C = Math.cos(0.72257); const S = Math.sin(0.72257); const CP = Math.cos(0.32812); const SP = Math.sin(0.32812);
export const TIEFE = 42; export const DICKE = 8.2; export const RAND = 46;        // Tiefe und Dicke des Streifens, Überstand links und rechts
const GEWAEHLT = 1.17;                                                                             // so viel größer ist die Perle des gewählten Tags
const ALPHA = 1.1; const MAX = 1100; const FELD = 8;      // steilster Hang 63°
/* Die Grundlinie liegt auf dem Bild waagerecht. TISCH hebt die Drehung der Kamera genau auf. SIMULIERT ist die Neigung, mit der das Glas vorgerechnet wurde:
   Winkel zählen ab der Grundlinie, sonst sähe ein freier Tag aus wie ein Hang. */
export const TISCH = (S * SP) / CP; const SIMULIERT = 0.0413;
const TUPFER = 72; const ZEILEN = 116; const UB = 1.396;                                           // Zeilen der Tabelle, Winkel ±80°

const VERT = 'attribute vec4 a;attribute vec4 b;varying vec4 p;varying vec2 q;uniform vec2 G;void main(){p=vec4(a.zw,b.xy);q=b.zw;gl_Position=vec4(a.x/G.x*2.-1.,1.-a.y/G.y*2.,0.,1.);}';
/* Art (p.w): 0 Vorderkante · 1 Hinterkante · 2 Fläche · 3 Schatten-Tupfer · 4 Lichtlinie · 5 Fleck unter der Perle · 6 Lichtfleck */
const FRAG = `precision highp float;varying vec4 p;varying vec2 q;uniform sampler2D t;uniform vec2 E;
vec4 l(float r,float v){return texture2D(t,vec2(p.x,(r+.5+v)/${ZEILEN}.));}
void main(){vec4 c;float w=p.w;
if(w<.5){float v=clamp(p.y,0.,1.)*31.;vec4 g=l(32.,v);vec4 r=p.z<0.?l(0.,v):l(64.,v);c=mix(g,r,min(1.,abs(p.z)))*q.x;float i=smoothstep(.36,.22,abs(p.y-.5));c=mix(c,vec4(.30,.255,.205,1.)*.62,q.y*i);}
else if(w<1.5)c=l(96.,clamp(p.y,0.,1.)*19.)*q.x;
else if(w<2.5){float r=min(p.y,1.-p.y);c=vec4(.42,.43,.445,1.)*q.x*(1.+.35*exp(-r*9.));}
else if(w<3.5){float d=dot(p.xy,p.xy);c=vec4(.17,.175,.20,1.)*q.x*exp(-d*3.2)*smoothstep(1.,.5,d);}
else if(w<4.5){float z=exp(-p.y*p.y*7.);c=vec4(1.,.995-.05*p.y,.985-.16*max(p.y,0.),1.)*q.x*z;}
else{float d=dot(p.xy,p.xy);float z=exp(-d*2.6)*smoothstep(1.,.7,d);c=(w<5.5?vec4(.10,.095,.09,1.):vec4(1.))*q.x*z;}
gl_FragColor=c*smoothstep(0.,${RAND}.,min(gl_FragCoord.x/E.y,E.x-gl_FragCoord.x/E.y));}`;
const VERT2 = 'attribute vec2 a;varying vec2 u;uniform vec2 G;uniform vec4 k;uniform float d;void main(){u=a*.5+.5;float c=cos(d);float s=sin(d);vec2 r=vec2(a.x*c-a.y*s,a.x*s+a.y*c)*k.z+k.xy;gl_Position=vec4(r.x/G.x*2.-1.,1.-r.y/G.y*2.,0.,1.);}';
/* s: 0 = warm angestrahlt (gewählter Tag), 1 = kühles Rauchglas wie die übrigen Perlen im Vorbild */
const FRAG2 = 'precision mediump float;varying vec2 u;uniform sampler2D t;uniform float o;uniform float s;void main(){vec4 c=texture2D(t,u);float l=dot(c.rgb,vec3(.3,.59,.11));gl_FragColor=mix(c,vec4(vec3(l*.97,l*.98,l),c.a),s*.55)*o;}';

const lade = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
const ECKEN = [[-1, -1], [1, -1], [-1, 1], [1, -1], [-1, 1], [1, 1]];
/** Punkt im Raum → Punkt auf dem Bild (y nach unten). x entlang des Bandes, y in die Tiefe, z hoch */
export const auf = (x, y, z) => [x * C - y * S, -((x * S + y * C) * SP + z * CP)];

/** Profil eines Bergs: Bogen, gerader Hang, Bogen. h = Höhe über dem Tal, r = Rundung. Gibt halbe Breite und Hangwinkel */
function hang(h, r) { const voll = 2 * r * (1 - Math.cos(ALPHA)); if (h <= voll) { const a = Math.acos(clamp(1 - h / (2 * r), -1, 1)); return { a, b: 2 * r * Math.sin(a), l: 0 }; } const l = (h - voll) / Math.sin(ALPHA); return { a: ALPHA, b: 2 * r * Math.sin(ALPHA) + l * Math.cos(ALPHA), l }; }
/** Höhe im Abstand d vom Gipfel */
function hoeheBei(d, h, r, H) { if (d >= H.b) return 0; const s = Math.sin(H.a) * r; if (d <= s) return h - (r - Math.sqrt(Math.max(0, r * r - d * d))); const e = H.b - d; if (e <= s) return r - Math.sqrt(Math.max(0, r * r - e * e)); return h - r * (1 - Math.cos(H.a)) - (d - s) * Math.tan(H.a); }
/** Alle Gipfel → Höhenfunktion. gipfel: [{ x, h }] aufsteigend. Stehen zwei eng, wird die Rundung kleiner und das Tal dazwischen flacher. */
export function profil(gipfel) {
  const g = gipfel.filter((x) => x.h > 0.4); const n = g.length; const seite = g.map((p, i) => [i ? p.x - g[i - 1].x : Infinity, i < n - 1 ? g[i + 1].x - p.x : Infinity]);
  const r = g.map((p, i) => clamp(Math.min(seite[i][0], seite[i][1]) * 0.235, 9, 28)); const tal = [];
  for (let i = 0; i < n - 1; i += 1) { const s = g[i + 1].x - g[i].x; const passt = (v) => hang(g[i].h - v, r[i]).b + hang(g[i + 1].h - v, r[i + 1]).b <= s; let lo = 0; let hi = Math.min(g[i].h, g[i + 1].h) - 0.5; if (passt(0)) hi = 0; else for (let k = 0; k < 18; k += 1) { const m = (lo + hi) / 2; if (passt(m)) hi = m; else lo = m; } tal.push(Math.max(0, hi)); }
  const L = g.map((p, i) => (i ? hang(p.h - tal[i - 1], r[i]) : hang(p.h, r[i]))); const R = g.map((p, i) => (i < n - 1 ? hang(p.h - tal[i], r[i]) : hang(p.h, r[i])));
  return (x) => {
    for (let i = 0; i < n; i += 1) {
      const p = g[i]; const d = x - p.x;
      if (d <= 0) { if (-d <= L[i].b) return (i ? tal[i - 1] : 0) + hoeheBei(-d, p.h - (i ? tal[i - 1] : 0), r[i], L[i]); if (i && x > g[i - 1].x + R[i - 1].b) return tal[i - 1]; if (!i) return 0; }
      else if (d <= R[i].b) return (i < n - 1 ? tal[i] : 0) + hoeheBei(d, p.h - (i < n - 1 ? tal[i] : 0), r[i], R[i]);
      else if (i < n - 1 && x < g[i + 1].x - L[i + 1].b) return tal[i];
    }
    return 0;
  };
}

export class GlasBand {
  constructor(c, bilder, onBild) {
    this.c = c; this.onBild = onBild; this.k = 1; this.W = 393; this.H = 260; this.y0 = 200; this.tage = []; this.p = []; this.wahl = -1; this.zeit = 0; this.lebt = true; this.takt = 0; this.licht = feder(0, FEDERN.licht); this.saite = new Saite(); this.finger = null; this.tot = false; this.ruhig = reducedMotion(); this.schub = 0; this.breit = 0; this.fein = 1; this.sicht = 1; this.d = new Float32Array(MAX * 8 * FELD + (TUPFER + 14) * 6 * FELD); this.lauf = runLoop((dt) => this.schritt(dt)); this.bereit = false;
    try { this.gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false, powerPreference: 'low-power' }); if (this.gl) this.start(bilder); } catch (e) { this.gl = null; console.warn('Glasband ohne WebGL', e && e.message); }
    if (!this.gl) { this.g2 = c.getContext('2d'); this.bereit = true; }
    this.verloren = (e) => { e.preventDefault(); this.bereit = false; }; this.wieder = () => { this.start(bilder); }; c.addEventListener('webglcontextlost', this.verloren); c.addEventListener('webglcontextrestored', this.wieder);
  }
  start(bilder) {
    const { gl } = this; const bau = (v, f) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }); gl.linkProgram(p); return p; };
    this.pb = bau(VERT, FRAG); this.ps = bau(VERT2, FRAG2); this.oa = gl.getAttribLocation(this.pb, 'a'); this.ob = gl.getAttribLocation(this.pb, 'b'); this.sa = gl.getAttribLocation(this.ps, 'a'); this.u = {}; ['G', 'E', 't'].forEach((n) => { this.u[n] = gl.getUniformLocation(this.pb, n); }); this.v = {}; ['G', 'k', 'd', 't', 'o', 's'].forEach((n) => { this.v[n] = gl.getUniformLocation(this.ps, n); });
    this.vb = gl.createBuffer(); this.qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); this.tex = {};
    Promise.all(Object.entries(bilder).map(async ([n, url]) => { const i = await lade(url); if (this.tot || gl.isContextLost()) return; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, w]) => gl.texParameteri(gl.TEXTURE_2D, k, w)); this.tex[n] = t; }))
      .then(() => { if (!this.tot) { this.bereit = true; this.wecke(); } }).catch(() => { /* dann bleibt es leer, Zahlen und Text stehen trotzdem da */ });
  }
  /** Breite und Höhe der Bühne in Punkten, k = Maßstab des Glases */
  groesse(W, H, k) { const dpr = Math.min(window.devicePixelRatio || 1, 3); this.W = W; this.H = H; this.k = k; this.dpr = dpr; const w = Math.round((W + 2 * RAND) * dpr); const h = Math.round(H * dpr); if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } this.setze(); this.wecke(); }
  /** tage: [{ min, hoehe, heute }], plaetze 0 bis 1 */
  daten(tage, plaetze, neu) {
    const alt = this.p; this.tage = tage; this.plaetze = plaetze;
    this.p = tage.map((t, i) => { const o = alt[i]; const h = feder(o ? o.h.x : 0, FEDERN.huegel); const r = feder(o ? o.r.x : 1, FEDERN.gross); h.to(t.min > 0 ? t.hoehe : 0); r.to(i === this.wahl ? GEWAEHLT : 1); return { h, r, wart: neu && !this.ruhig ? 0.12 + i * 0.09 : 0, min: t.min, heute: t.heute, x: 0, y: 0, R: 0 }; });
    if (this.ruhig) this.p.forEach((q) => q.h.set(q.h.t[0])); this.setze(); this.wecke();
  }
  setze() {
    const { W, k } = this; this.m = TISCH; this.y0 = this.H - 74 * k; // darunter bleibt Platz für den Schatten
    (this.plaetze || []).forEach((q, i) => { if (this.p[i]) this.p[i].X = (10 + q * (W - 20) + 0.5 * TIEFE * k * S) / C; }); this.gross = this.p.filter((q) => q.min > 0).length > 5 ? 15.8 : 17.2;
    // Die Grundlinie liegt immer gleich tief, egal wie hoch die Berge sind. So springt nichts, wenn das erste Workout dazukommt.
    const luft = this.H - (74 + 232) * k; this.y0 -= clamp(luft * 0.4, 0, 72 * k);
  }
  waehle(i) { if (this.wahl === i) return; this.wahl = i; this.p.forEach((q, j) => q.r.to(j === i ? GEWAEHLT : 1)); this.wecke(); }
  /** Bildschirm-x → Ort auf der Saite */
  ort(x) { const a = -RAND / C; const e = (this.W + RAND + TIEFE * this.k * S) / C; return ((x + 0.5 * TIEFE * this.k * S) / C - a) / (e - a); }
  druecke(x, v = 0) { this.finger = x; if (!this.ruhig) this.saite.druck(this.ort(x), -9 * this.k - Math.min(7, Math.abs(v) * 0.006)); this.neige((x / this.W) * 2 - 1); this.wecke(); }
  los() { this.finger = null; this.saite.los(); this.neige(0); this.wecke(); }
  tippe(x) { if (!this.ruhig) this.saite.stoss(this.ort(x), -150 * this.k); this.wecke(); }
  neige(n) { this.licht.to(clamp(n, -1, 1) * 0.3); this.wecke(); }
  zeige(an) { this.an = an; if (an) this.wecke(); }
  wecke() { if (this.an !== false && !this.tot) this.lauf.wake(); }
  weg() { this.tot = true; this.lauf.stop(); this.c.removeEventListener('webglcontextlost', this.verloren); this.c.removeEventListener('webglcontextrestored', this.wieder); const e = this.gl && this.gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
  schritt(dt) {
    if (this.tot || this.an === false) return false; let w = this.saite.step(dt); w = this.licht.step(dt) || w;
    this.p.forEach((q) => { if (q.wart > 0) { q.wart -= dt; w = true; return; } w = q.h.step(dt) || w; w = q.r.step(dt) || w; });
    const atmet = this.lebt && !this.ruhig; if (atmet) this.zeit += dt; this.takt += 1;
    if (!this.bereit) return true; if (w || this.finger != null || !atmet || this.takt % 2) this.male(); // in Ruhe reicht jedes zweite Bild
    return w || atmet || this.finger != null;
  }
  /** Nur die Physik, ohne zu malen. Für den Film, der seine Zeit selbst zählt */
  schritt2(dt) { this.saite.step(dt); this.licht.step(dt); this.p.forEach((q) => { q.h.step(dt); q.r.step(dt); }); this.zeit += dt; }
  /** Form rechnen: Punkte entlang des Bandes mit Winkel und Krümmung */
  form() {
    const { k, W, m, zeit } = this; const gip = this.p.map((q) => ({ x: q.X, h: Math.max(0, q.h.x) * k, q })); const z = profil(gip); const a = -RAND / C; const e = (W + RAND + TIEFE * k * S) / C; const X = []; const Z = []; const zu = this.breit ? (this.schub + this.breit + RAND + TIEFE * k * S) / C : e; let x = this.breit ? (this.schub - RAND) / C : a;
    const hoch = (u) => z(u) + 0.55 * k * Math.sin(u * 0.021 - zeit * 0.5) + this.saite.hoehe((u - a) / (e - a)) - m * u;
    let zz = hoch(x); const grob = 2.4 * this.fein; while (x <= zu && X.length < MAX - 1) { X.push(x); Z.push(zz); let d = grob; let n = hoch(x + d); const steil = Math.abs(n - zz) / d; if (steil > 0.6) { d = grob / Math.sqrt(1 + steil * steil) + 0.25 * this.fein; n = hoch(x + d); } x += d; zz = n; }
    return { X, Z, hoch, z, n: X.length };
  }
  /** Freie Tage: von wo bis wo ist es daneben flach? Nur dort passt ihr Schild hin, ohne in einen Hang zu ragen. */
  strecken(f, D) {
    const key = this.p.map((q) => Math.round(q.h.x)).join() + this.W; if (this.flach === key) return; this.flach = key; const ende = (this.W + RAND) / C;
    this.p.forEach((q) => { if (q.min > 0) return; let l = q.X; let r = q.X; while (l > -RAND && f.z(l) < 18 * this.k) l -= 3; while (r < ende && f.z(r) < 9 * this.k) r += 3; q.ab = l * C; q.zu = r * C - D * S; });
  }
  male() {
    const { k, W, H, m, y0 } = this; const f = this.form(); this.f = f; const { X, Z, n } = f; const D = TIEFE * k; const T = DICKE * k; const w = new Float32Array(n); const kr = new Float32Array(n);
    for (let i = 0; i < n; i += 1) { const a = Math.max(0, i - 1); const b = Math.min(n - 1, i + 1); const d = X[b] - X[a]; w[i] = Math.atan2(Z[b] - Z[a] + (m - SIMULIERT) * d, d); }
    for (let i = 0; i < n; i += 1) { const a = Math.max(0, i - 2); const b = Math.min(n - 1, i + 2); kr[i] = -(w[b] - w[a]) / Math.max(1, Math.hypot(X[b] - X[a], Z[b] - Z[a])) * 21 * k; }
    this.p.forEach((q) => { const h = f.hoch(q.X); q.R = (q.min > 0 ? this.gross : q.heute ? 11.5 : 0) * k * q.r.x * clamp(0.55 + 0.45 * (q.min > 0 ? q.h.x / Math.max(1, q.h.t[0]) : 1), 0, 1.1); const c = auf(q.X, D / 2, h + T / 2 + q.R); q.x = c[0]; q.y = y0 + c[1]; const o = auf(q.X, D, h + T / 2); q.ox = o[0]; q.oy = y0 + o[1]; });
    this.strecken(f, D);
    if (this.g2) { this.male2d(f, D, T); if (this.onBild) this.onBild(this.p); return; }
    const { gl, d } = this; let o = 0; const pt = (x, y, u, v, kk, art, al, ko) => { d[o] = x + RAND - this.schub; d[o + 1] = y; d[o + 2] = u; d[o + 3] = v; d[o + 4] = kk; d[o + 5] = art; d[o + 6] = al; d[o + 7] = ko; o += FELD; };
    const u = (i) => clamp((w[i] + UB) / (2 * UB), 0.004, 0.996); const teile = []; const merke = (fn) => { const a = o / FELD; for (let i = 0; i < n; i += 1) fn(i); teile.push([a, o / FELD - a]); };
    // Schatten auf dem Tisch: weiche Tupfer entlang des Bandes. Das Licht kommt von links hinten, darum rutscht der Schatten eines Bergs nach rechts und wird mit der Höhe weicher.
    const glatt = (g, mal) => { let q = new Float32Array(n); for (let i = 0; i < n; i += 1) q[i] = Z[i] + m * X[i]; for (let l = 0; l < mal; l += 1) { const aus = new Float32Array(n); let sum = 0; for (let i = -g; i <= g; i += 1) sum += q[clamp(i, 0, n - 1)]; for (let i = 0; i < n; i += 1) { aus[i] = sum / (2 * g + 1); sum += q[Math.min(n - 1, i + g + 1)] - q[Math.max(0, i - g)]; } q = aus; } return q; };
    const zg = glatt(Math.round(6 / this.fein), 1); const zl = glatt(Math.round(15 / this.fein), 2); const ort6 = (x, y, bx, by, art, al) => { for (const [a, b] of ECKEN) pt(x + a * bx, y + b * by, a, b, 0, art, al, 0); }; const boden = (i, z, dx, dy) => { const b = auf(X[i], D / 2, -m * X[i]); return [b[0] + dx * k + 0.95 * z, y0 + b[1] + dy * k - 0.06 * z]; };
    const tupfer = o / FELD; const ab = (X[n - 1] - X[0]) / (TUPFER - 1); let vx = null; for (let q = 0; q < TUPFER; q += 1) { const i = Math.round((q / (TUPFER - 1)) * (n - 1)); const z = Math.max(0, zg[i]); const [x, y] = boden(i, z, 14, 17); const dicht = vx == null ? 1 : clamp(Math.abs(x - vx) / (ab * C), 0.25, 1.15); vx = x; ort6(x, y, (36 + 0.34 * z) * (0.5 + 0.5 * k), (15 + 0.2 * z) * (0.5 + 0.5 * k), 3, (0.036 * dicht) / (1 + 0.004 * z)); } teile.push([tupfer, o / FELD - tupfer]);
    merke((i) => { const z = zl[i]; const [x, y] = boden(i, z, 8, 20); const h = Math.min(n - 1, i + 1); const offen = clamp(((boden(h, zl[h], 8, 20)[0] - x) / Math.max(0.1, (X[h] - X[i]) * C) - 0.45) / 0.4, 0, 1); const al = offen * clamp(z / (24 * k), 0, 1) * clamp(-0.1 + 1.3 * Math.sin(X[i] * 0.0215 + 0.6 + z * 0.02), 0, 1); /* nur gewölbtes Glas bündelt Licht */ const br = 1.7 + 0.045 * z; pt(x, y - br, 0, -1, 0, 4, al, 0); pt(x, y + br, 0, 1, 0, 4, al, 0); });
    const kante = (yy, br, art, halb) => (i) => { const nx = -Math.sin(w[i]); const nz = Math.cos(w[i]); let ko = 0; if (!art) for (const q of this.p) if (q.min > 0) { const dd = (X[i] - q.X - 4 * k) / (6.5 * k); if (Math.abs(dd) < 3) ko = Math.max(ko, Math.exp(-dd * dd) * 0.75); } const g = this.finger == null ? 1 : 1 + 0.3 * Math.exp(-(((auf(X[i], D / 2, 0)[0] - this.finger) / 52) ** 2)); for (const s of [-1, 1]) { const [x, y] = auf(X[i] + nx * br * s, yy, Z[i] + nz * br * s); pt(x, y0 + y, u(i), s < 0 ? 0 : 1, clamp(kr[i], -1, 1), art, halb * Math.min(1.12, g) * (art ? 1 - 0.5 * clamp((-w[i] - 0.15) / 0.6, 0, 1) : 1), ko); } }; // hinter dem Hang nach unten schimmert die Rückkante nur noch durch
    merke(kante(D, T * 0.62, 1, 0.9));
    // Fläche: Hänge kühl und grau, an Gipfel und Tal liegt das Fensterlicht
    merke((i) => { const g = (w[i] * 180) / Math.PI; const stark = clamp(Math.abs(kr[i]) * 1.4, 0, 1); const licht = Math.exp(-(((g - 33) / 15) ** 2)) * (0.35 + 0.6 * stark) + 0.5 * Math.exp(-(((g + 62) / 9) ** 2)) * stark; const al = 1.34 * (g > 45 ? 0.105 : g > -27 ? 0.128 : 0.098) * (1 - licht) + (g > -8 && g < 14 ? 0.022 : 0); const a = auf(X[i], 0, Z[i]); const b = auf(X[i], D, Z[i]); pt(a[0], y0 + a[1], 0, 0, 0, 2, al, 0); pt(b[0], y0 + b[1], 0, 1, 0, 2, al, 0); });
    const fleck = o / FELD; this.p.forEach((q) => { if (q.R < 2 || q.min <= 0) return; const [x, y] = [q.x, q.y + q.R * 0.97]; ort6(x, y, q.R * 1.02, q.R * 0.42, 5, 0.34); ort6(x, y + q.R * 0.1, q.R * 0.62, q.R * 0.2, 6, 0.8); }); const flecke = o / FELD - fleck;
    merke(kante(0, T * 0.7, 0, 1));
    const cw = this.c.width; const ch = this.c.height; gl.viewport(0, 0, cw, ch); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.pb); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, o), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.oa); gl.enableVertexAttribArray(this.ob); gl.vertexAttribPointer(this.oa, 4, gl.FLOAT, false, FELD * 4, 0); gl.vertexAttribPointer(this.ob, 4, gl.FLOAT, false, FELD * 4, 16); const B = (this.breit || W) + 2 * RAND; gl.uniform2f(this.u.G, B, H); gl.uniform2f(this.u.E, B * this.sicht, this.dpr); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.band); gl.uniform1i(this.u.t, 0);
    gl.drawArrays(gl.TRIANGLES, teile[0][0], teile[0][1]); teile.slice(1, 4).forEach(([a, z]) => gl.drawArrays(gl.TRIANGLE_STRIP, a, z)); if (flecke) gl.drawArrays(gl.TRIANGLES, fleck, flecke); gl.drawArrays(gl.TRIANGLE_STRIP, teile[4][0], teile[4][1]);
    gl.disableVertexAttribArray(this.ob); gl.useProgram(this.ps); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.enableVertexAttribArray(this.sa); gl.vertexAttribPointer(this.sa, 2, gl.FLOAT, false, 0, 0); gl.uniform2f(this.v.G, B, H); gl.uniform1i(this.v.t, 0);
    const bild = (tex, q, dreh, op) => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1f(this.v.s, clamp(1 - (q.r.x - 1) / (GEWAEHLT - 1), 0, 1)); gl.uniform4f(this.v.k, q.x + RAND - this.schub, q.y, q.R * 1.04, 0); gl.uniform1f(this.v.d, dreh); gl.uniform1f(this.v.o, op); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    this.p.forEach((q) => { if (q.R < 2) return; if (q.min > 0) { const op = clamp((q.h.x / Math.max(1, q.h.t[0])) * 3, 0, 1); bild(this.tex.perle, q, 0, op); bild(this.tex.licht, q, this.licht.x + 0.05 * Math.sin(this.zeit * 0.5 + q.X * 0.01), op); } else bild(this.tex.matt, q, 0, 1); });
    if (this.onBild) this.onBild(this.p);
  }
  /** Ohne WebGL: dieselbe Form als einfache Zeichnung */
  male2d(f, D, T) {
    const g = this.g2; const { X, Z, n } = f; const { y0, dpr } = this; g.setTransform(dpr, 0, 0, dpr, RAND * dpr, 0); g.clearRect(-RAND, 0, this.W + 2 * RAND, this.H); const zug = (y, i0, s) => { for (let i = i0; i >= 0 && i < n; i += s) { const p = auf(X[i], y, Z[i]); g.lineTo(p[0], y0 + p[1]); } }; g.lineJoin = 'round';
    g.beginPath(); zug(0, 0, 1); zug(D, n - 1, -1); g.fillStyle = 'rgba(120,130,150,.12)'; g.fill(); const st = (y, b, c) => { g.beginPath(); zug(y, 0, 1); g.lineWidth = b; g.strokeStyle = c; g.stroke(); }; st(D, 1.4, 'rgba(90,96,110,.4)'); st(0, T, 'rgba(110,118,134,.42)'); st(0, T - 1.8, 'rgba(236,238,243,.9)'); st(0, 1, 'rgba(90,96,110,.4)');
    this.p.forEach((q) => { if (q.R < 2) return; const v = g.createRadialGradient(q.x - q.R * 0.4, q.y - q.R * 0.5, q.R * 0.1, q.x, q.y, q.R); if (q.min > 0) { v.addColorStop(0, 'rgba(190,186,180,1)'); v.addColorStop(0.3, 'rgba(92,85,77,1)'); v.addColorStop(1, 'rgba(58,54,50,1)'); } else { v.addColorStop(0, 'rgba(250,250,252,1)'); v.addColorStop(1, 'rgba(206,208,214,1)'); } g.fillStyle = v; g.beginPath(); g.arc(q.x, q.y, q.R, 0, 7); g.fill(); });
  }
}
