/* Der Orca als beweglicher Körper: das echte Logo, aufgespannt auf ein Gitter entlang seines Rückgrats (WebGL2).
   Ein Weg kommt herein, der Körper folgt ihm. Am Ende des Wegs „Ring“ liegt er genau so da wie im Logo. */
import D from './orca.json';

export const LAENGE = D.laenge; const N = D.ruhe.length; const RUHE = D.ruhe; export const RING = [546, 578]; export const RING_BREITE = 1008;
const { PI, sin, cos, min, max, hypot, floor, atan2 } = Math; const klemm = (v, a = 0, b = 1) => min(b, max(a, v)); const mix = (a, b, t) => a + (b - a) * t;
const rahmen = (P) => P.map((p, i) => { const a = P[max(0, i - 1)]; const b = P[min(N - 1, i + 1)]; const x = a[0] - b[0]; const y = a[1] - b[1]; const l = hypot(x, y) || 1; return [p[0], p[1], x / l, y / l]; });
const RR = rahmen(RUHE);
const lage = (F, u) => { const f = klemm(u) * (N - 1); const i = min(N - 2, floor(f)); const t = f - i; const a = F[i]; const b = F[i + 1]; const tx = mix(a[2], b[2], t); const ty = mix(a[3], b[3], t); const l = hypot(tx, ty) || 1; return [mix(a[0], b[0], t), mix(a[1], b[1], t), tx / l, ty / l]; };
/** weg(S) gibt den Ort bei Wegstrecke S. h = Strecke des Kopfes. kraft = Schlag der Fluke. Ergebnis: 48 Stützstellen vom Kopf bis zur Fluke */
export function haltung(weg, h, kraft = 0, phase = 0) {
  const P = []; for (let i = 0; i < N; i += 1) P.push(weg(h - (i / (N - 1)) * LAENGE));
  if (kraft > 0.0005) { const F = rahmen(P); for (let i = 0; i < N; i += 1) { const u = i / (N - 1); const a = kraft * LAENGE * (0.012 + 0.018 * (1 - u) * (1 - u) + 0.105 * u * u); const w = a * (sin(phase - u * 5.4) + 0.12 * sin(2 * phase - u * 7)); P[i][0] += -F[i][3] * w; P[i][1] += F[i][2] * w; } }
  return rahmen(P);
}
/** Weg, der im Logo endet. davor: [[Länge, Krümmung am Ring, Krümmung hinten], …] rückwärts von der Fluke aus */
export function ringWeg(davor) {
  const ds = 10; const vor = []; let [x, y] = RUHE[N - 1]; const [bx, by] = RUHE[N - 2]; let th = atan2(by - y, bx - x); vor.push([x, y]);
  for (const [l, a, b] of davor) for (let s = 0; s < l; s += ds) { const k = mix(a, b, s / l); th -= (k * ds) / 2; x -= cos(th) * ds; y -= sin(th) * ds; th -= (k * ds) / 2; vor.push([x, y]); }
  const n = RUHE.length;
  return (S) => {
    if (S >= 0) { const f = (1 - min(S, LAENGE) / LAENGE) * (n - 1); const i = min(n - 2, floor(f)); const t = f - i; return [mix(RUHE[i][0], RUHE[i + 1][0], t), mix(RUHE[i][1], RUHE[i + 1][1], t)]; }
    const f = min(-S / ds, vor.length - 1.001); const i = floor(f); const t = f - i; return [mix(vor[i][0], vor[i + 1][0], t), mix(vor[i][1], vor[i + 1][1], t)];
  };
}
const VS = `layout(location=0) in vec3 q;layout(location=1) in vec2 v;uniform vec4 n[${N}];uniform vec3 cam;uniform vec2 gr;uniform vec4 dreh;out vec2 uv,sp;
void main(){float f=clamp(q.z,0.,1.)*${(N - 1).toFixed(1)};int i=int(min(f,${(N - 2).toFixed(1)}));float t=f-float(i);vec4 a=n[i],b=n[i+1];vec2 d=normalize(mix(a.zw,b.zw,t)),p=mix(a.xy,b.xy,t);
vec2 o=q.xy-dreh.zw;o=vec2(o.x*dreh.x-o.y*dreh.y,o.x*dreh.y+o.y*dreh.x)+dreh.zw;vec2 w=p+d*o.x+vec2(-d.y,d.x)*o.y;sp=(w-cam.xy)*cam.z+gr*.5;uv=v;vec2 c=sp/gr*2.-1.;gl_Position=vec4(c.x,-c.y,0.,1.);}`;
const FS = `uniform sampler2D T;uniform float pm,al,glz;in vec2 uv,sp;out vec4 o;
void main(){vec4 c=texture(T,uv);if(pm<.5)c.rgb*=c.a;if(c.a<.012)discard;float g=exp(-pow((sp.x+sp.y*.55-glz)/46.,2.));c.rgb+=c.a*g*vec3(.42,.44,.48);o=vec4(min(c.rgb,vec3(c.a)),c.a)*al;}`;

export class OrcaKoerper {
  /** bild = orca-atlas.webp, px = Kantenlänge der quadratischen Fläche */
  constructor(bild, px) {
    const c = document.createElement('canvas'); c.width = px; c.height = px; this.c = c; this.px = px; const gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: false }); if (!gl) throw new Error('webgl2'); this.gl = gl;
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, `#version 300 es\nprecision highp float;\n${s}`); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); this.p = p;
    this.u = {}; for (const n of ['n', 'cam', 'gr', 'dreh', 'T', 'pm', 'al', 'glz']) this.u[n] = gl.getUniformLocation(p, n);
    const [AW, AH] = D.gross; const roh = (b, T) => { const s = atob(b); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i += 1) a[i] = s.charCodeAt(i); return new T(a.buffer); };
    const uvVon = (l) => (x, y) => [(l.u[0] + ((x - l.r[0]) / (l.r[2] - l.r[0])) * l.u[2]) / AW, (l.u[1] + ((y - l.r[1]) / (l.r[3] - l.r[1])) * l.u[3]) / AH];
    const eigen = (x, y, u) => { const f = lage(RR, u); const dx = x - f[0]; const dy = y - f[1]; return [dx * f[2] + dy * f[3], -dx * f[3] + dy * f[2]]; };
    const gitter = (V, I, l) => {
      const uv = uvVon(l); const z = []; for (let i = 0; i < V.length / 3; i += 1) { const [x, y, u] = [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]]; const e = eigen(x, y, u); const t = uv(x, y); z.push(e[0], e[1], u, t[0], t[1]); }
      const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(z), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); gl.bindVertexArray(null); return { a, n: I.length };
    };
    const aus = ([v, i]) => { const q = roh(v, Int16Array); const f = new Float32Array(q.length); for (let k = 0; k < q.length; k += 1) f[k] = k % 3 === 2 ? q[k] / 10000 : q[k]; return [f, roh(i, Uint16Array)]; };
    const karte = (l, u) => { const r = l.r; return gitter([r[0], r[1], u, r[2], r[1], u, r[2], r[3], u, r[0], r[3], u], [0, 1, 2, 0, 2, 3], l); };
    this.G = { k: gitter(...aus(D.k), D.lage.k), n: karte(D.lage.n, 0.217), f: karte(D.lage.f, 0.2), e: karte(D.lage.e, 0.5) }; this.angel = { n: eigen(694, 458, 0.217), f: eigen(704, 556, 0.2) };
    const T = gl.createTexture(); this.T = T; gl.bindTexture(gl.TEXTURE_2D, T); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bild); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Manche Browser geben das Bild schon mit eingerechneter Deckkraft her: am Prüfpunkt unten rechts nachsehen
    this.pm = 1; const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T, 0); const z = new Uint8Array(4); gl.readPixels(AW - 5, AH - 5, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, z); if (z[0] > 200) this.pm = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
  }
  /** P = Haltung in Orca-Einheiten, k = Bildpunkte je Einheit, mitte = Weltpunkt in der Bildmitte. echt = 1 blendet das unveränderte Logo darüber */
  male(P, k, mitte, { flosse = 0, glanz = -9999, echt = 0 } = {}) {
    const { gl, u, px } = this; gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.T); gl.uniform1i(u.T, 0); gl.uniform1f(u.pm, this.pm); gl.uniform2f(u.gr, px, px); gl.uniform1f(u.glz, glanz); gl.uniform3f(u.cam, mitte[0], mitte[1], k);
    const setz = (F) => { const z = new Float32Array(N * 4); for (let i = 0; i < N; i += 1) z.set(F[i], i * 4); gl.uniform4fv(u.n, z); }; const teil = (g, w, a, al) => { gl.uniform4f(u.dreh, cos(w), sin(w), a[0], a[1]); gl.uniform1f(u.al, al); gl.bindVertexArray(g.a); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); };
    setz(P); teil(this.G.f, flosse * 0.75, this.angel.f, 1); teil(this.G.k, 0, [0, 0], 1); teil(this.G.n, flosse, this.angel.n, 1); void echt; gl.bindVertexArray(null);
  }
  weg() { const e = this.gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
}
export { PI, mix, klemm };
