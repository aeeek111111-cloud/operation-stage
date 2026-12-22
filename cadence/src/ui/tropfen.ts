/* Der Tropfen: Fasst man eine Auswahl an (Leiste, Segmente, Schalter, Regler), hebt sie sich als klares Glas ab, wird größer als ihre Bahn,
   vergrößert, was darunter liegt, und verbiegt es am Rand. Beim Loslassen legt sie sich wieder flach hin. Genau so macht es Apple.
   Weil Safari den Hintergrund nicht verbiegen darf, malt sich der Tropfen die Bahn selbst ab (Text, Symbole, Farbe) und rechnet das Bild im
   Grafikchip. Eine einzige kleine Fläche für die ganze App, und sie rechnet nur, solange sich etwas bewegt. */
import { Spring1D, reducedMotion, runLoop } from '../physics/spatialPhysics.js';

export const LUFT = 30;                                                                     // Platz um die Bahn, damit der Tropfen überstehen kann
type G2 = CanvasRenderingContext2D; export type Maler = (g: G2, b: number, h: number) => void;
export interface Auftrag { bahn: HTMLElement; pille: HTMLElement; grund: Maler; motiv?: Maler; live?: boolean; plus?: [number, number] }
export interface Griff { los: () => void; weg: () => void }

const VERT = 'attribute vec2 p;varying vec2 v;uniform vec2 G;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5)*G;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D q;uniform vec2 G;uniform vec4 L;uniform float R,hub,px;
vec4 bild(vec2 p,float t){p=clamp(p,vec2(1.),G-1.);return texture2D(q,vec2(p.x/G.x,(p.y/G.y+t)*.5));}
float kante(vec2 p,out vec2 a){vec2 m=p-L.xy;vec2 s=vec2(m.x<0.?-1.:1.,m.y<0.?-1.:1.);vec2 w=abs(m)-(L.zw-R);if(w.x>0.&&w.y>0.){float l=max(length(w),.001);a=w/l*s;return R-l;}if(w.x>w.y){a=vec2(s.x,0.);return R-w.x;}a=vec2(0.,s.y);return R-w.y;}
vec4 punkt(vec2 v){
  vec2 a;vec2 b;float d=kante(v,a);float form=smoothstep(-.35*px,.35*px,d);float sch=max(-kante(v-vec2(0.,5.*hub),b),0.);float nah=max(-d,0.);
  vec2 e=min(v,G-v);float ende=smoothstep(0.,14.,min(e.x,e.y));float schatten=(1.-form)*ende*(hub*(.055*exp(-sch*sch/190.)+.05*exp(-nah*nah/9.))+.03*(1.-hub)*exp(-nah*nah/20.));
  if(form<=0.)return vec4(0.,0.,0.,schatten);
  float rand=min(L.w*.9,18.);float dicke=rand*.95*hub;float u=1.-clamp((d+.1)/rand,0.,1.);float u3=u*u*u;float innen=max(1.-u3*u,2e-3);
  vec3 n=normalize(vec3(a*u3/pow(innen,.75)*dicke/rand,1.));float weg=dicke*pow(innen,.25)+7.*hub;vec4 g=vec4(0.);vec4 m=vec4(0.);
  for(int i=0;i<3;i++){float k=float(i)-1.;vec3 r=refract(vec3(0.,0.,-1.),n,1./(1.5+k*.1));vec2 z=L.xy+(v+r.xy/max(-r.z,.15)*weg-L.xy)/(1.+.14*hub);vec4 x=bild(z,0.);vec4 y=bild(z,1.);
    if(i==0){g.r=x.r;m.r=y.r;}else if(i==1){g.g=x.g;g.a=x.a;m.g=y.g;m.a=y.a;}else{g.b=x.b;m.b=y.b;}}
  float weiss=.86*(1.-hub);vec4 c=g*(1.-weiss)+vec4(weiss);c=m+c*(1.-m.a);
  vec2 T=normalize(vec2(-.55,-.83));float z=dot(a,T);float lit=max(smoothstep(.05,.95,z),smoothstep(.2,.98,-z));
  float haar=1.-smoothstep(.5,.5+px,d);float licht=hub*(exp(-pow((d-1.35)/.85,2.))*mix(.2,.96,lit)+.36*lit*exp(-d*d/52.));
  c+=(1.-c)*clamp(licht,0.,1.)*(1.-haar);float dunkel=haar*mix(.05,mix(.46,.13,lit),hub);c=vec4(c.rgb*(1.-dunkel),c.a+(1.-c.a)*dunkel);
  return c*form+vec4(0.,0.,0.,schatten)*(1.-form);
}
void main(){gl_FragColor=(punkt(v+vec2(.125,.375)*px)+punkt(v+vec2(-.375,.125)*px)+punkt(v+vec2(-.125,-.375)*px)+punkt(v+vec2(.375,-.125)*px))*.25;
}`;

interface Werk { c: HTMLCanvasElement; gl: WebGLRenderingContext; ort: Record<string, WebGLUniformLocation | null>; q: HTMLCanvasElement; g: G2 }
let werk: Werk | null = null; let geht = true; let laeuft: { weg: () => void } | null = null;
function hol(): Werk | null {
  if (werk || !geht || typeof document === 'undefined') return werk;
  try {
    const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;pointer-events:none;z-index:6;display:none';
    const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) throw new Error('kein WebGL');
    const pr = gl.createProgram()!; ([[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as [number, string][]).forEach(([t, s]) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) || 'Shader'); gl.attachShader(pr, x); });
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('Programm'); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const o = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); ([[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as [number, number][]).forEach(([k, w]) => gl.texParameteri(gl.TEXTURE_2D, k, w)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const ort: Werk['ort'] = {}; ['G', 'L', 'R', 'hub', 'px'].forEach((k) => { ort[k] = gl.getUniformLocation(pr, k); }); const q = document.createElement('canvas'); const g = q.getContext('2d')!;
    c.addEventListener('webglcontextlost', () => { werk = null; laeuft?.weg(); }); werk = { c, gl, ort, q, g };
  } catch (e) { geht = false; console.warn('Tropfen ohne Glas:', (e as Error).message); }
  return werk;
}
/** Schon beim Start einmal leer durchrechnen, damit die erste Berührung nicht ruckelt */
export function bereite() {
  if (reducedMotion() || laeuft) return; const w = hol(); if (!w) return; const { c, gl, ort, q, g } = w; const d = Math.min(window.devicePixelRatio || 1, 3); c.width = 420 * d; c.height = 124 * d; q.width = 588 * d; q.height = 348 * d;
  leiste(g, 360, 64); g.font = '600 12px Inter, sans-serif'; g.fillText('Aa', 20, 20); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.viewport(0, 0, c.width, c.height); gl.uniform2f(ort.G, 420, 124); gl.uniform4f(ort.L, 90, 62, 50, 36); gl.uniform1f(ort.R, 36); gl.uniform1f(ort.px, 1 / d); gl.uniform1f(ort.hub, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/** Anfassen: Die Pille wird zum Tropfen und folgt ihrer eigenen Bewegung. Gibt null zurück, wenn das Gerät es nicht kann. */
export function fass({ bahn, pille, grund, motiv, live = false, plus = [16, 14] }: Auftrag): Griff | null {
  if (reducedMotion()) return null; const w = hol(); if (!w) return null; laeuft?.weg(); const { c, gl, ort, q, g } = w;
  const b = bahn.offsetWidth; const h = bahn.offsetHeight; if (b < 10 || h < 10) return null; const B = b + LUFT * 2; const H = h + LUFT * 2; const dpr = Math.min(window.devicePixelRatio || 1, 3); const pb = Math.round(B * dpr); const ph = Math.round(H * dpr);
  const fein = live ? dpr : Math.min(dpr * 1.4, 4000 / B); const qb = Math.round(B * fein); const qh = Math.round(H * fein);             // feiner malen, weil der Tropfen vergrößert
  if (c.width !== pb || c.height !== ph) { c.width = pb; c.height = ph; } if (q.width !== qb || q.height !== qh * 2) { q.width = qb; q.height = qh * 2; } c.style.left = c.style.top = `${-LUFT}px`; c.style.width = `${B}px`; c.style.height = `${H}px`;
  const male = () => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, q.width, q.height);
    [grund, motiv].forEach((f, i) => { if (!f) return; g.save(); g.beginPath(); g.rect(0, qh * i, qb, qh); g.clip(); g.setTransform(fein, 0, 0, fein, LUFT * fein, LUFT * fein + qh * i); f(g, b, h); g.restore(); });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q);
  };
  try { male(); } catch { return null; }
  gl.viewport(0, 0, pb, ph); gl.uniform2f(ort.G, B, H); gl.uniform1f(ort.px, 1 / dpr); const hub = new Spring1D(0, { k: 360, c: 25 }); hub.to(1); let los = false; let still = 0; let seit = 0; let alt = [0, 0]; let aus = false; let weiter = false;
  const weg = () => { if (aus) return; aus = true; lauf.stop(); pille.classList.remove('fliesst'); c.style.display = 'none'; c.remove(); if (laeuft === griff) laeuft = null; };
  const lauf = runLoop((dt: number) => {
    if (!bahn.isConnected || !pille.isConnected) { weg(); return false; }
    const r = bahn.getBoundingClientRect(); const s = r.width / b || 1; const p = pille.getBoundingClientRect(); const x = (p.left - r.left) / s; const y = (p.top - r.top) / s; const pw = p.width / s; const phh = p.height / s;
    hub.step(dt); const k = Math.max(0, hub.x); if (live) male(); const lb = (pw + plus[0] * k) / 2; const lh = (phh + plus[1] * k) / 2;
    gl.uniform4f(ort.L, x + pw / 2 + LUFT, y + phh / 2 + LUFT, lb, lh); gl.uniform1f(ort.R, Math.min(lb, lh)); gl.uniform1f(ort.hub, Math.min(1.15, k)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (c.style.display) c.style.display = ''; else if (!weiter) { weiter = true; pille.classList.add('fliesst'); }   // erst liegt der Tropfen darüber, dann geht die Pille: kein Flackern
    still = Math.abs(x - alt[0]) + Math.abs(pw - alt[1]) < 0.25 ? still + dt : 0; alt = [x, pw]; if (los) seit += dt;
    hub.to(los && still > 0.03 && seit > 0.09 ? 0 : 1);                                // gleitet er noch, bleibt er Glas
    if (hub.t[0] === 0 && k < 0.012 && still > 0.05) { weg(); return false; } return true;
  });
  bahn.append(c); c.style.display = 'none'; const griff: Griff = { los: () => { los = true; }, weg }; laeuft = griff; lauf.wake(); return griff;
}

/* ── Maler: die Bahn nachzeichnen ───────────────────────────────────────────── */
export function kapsel(g: G2, x: number, y: number, b: number, h: number, r = h / 2) { const q = Math.min(r, b / 2, h / 2); g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + b, y, x + b, y + h, q); g.arcTo(x + b, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + b, y, q); g.closePath(); }
/** Flache Bahn auf weißem Grund (Segmente, Schalter) */
export const flach = (farbe: string): Maler => (g, b, h) => { g.fillStyle = '#fff'; g.fillRect(-LUFT, -LUFT, b + LUFT * 2, h + LUFT * 2); g.fillStyle = farbe; kapsel(g, 0, 0, b, h); g.fill(); };
/** Die gläserne Leiste, mit denselben gemessenen Werten wie in glas.ts */
export const leiste: Maler = (g, b, h) => {
  g.save(); kapsel(g, 0, 0, b, h); g.clip(); g.fillStyle = '#fff'; g.fillRect(0, 0, b, h); const v = g.createLinearGradient(0, 0, 0, h);
  ([[2, 0], [3, 0.018], [5.5, 0.034], [9.5, 0.05], [12, 0.055], [17, 0.054], [h * 0.52, 0.039], [h - 15, 0.031], [h - 10.5, 0.018], [h - 7, 0]] as [number, number][]).forEach(([p, a]) => v.addColorStop(Math.max(0, Math.min(1, p / h)), `rgba(0,0,0,${a})`)); g.fillStyle = v; g.fillRect(0, 0, b, h);
  g.restore(); g.strokeStyle = 'rgba(0,0,0,.24)'; g.lineWidth = 0.5; kapsel(g, 0.25, 0.25, b - 0.5, h - 0.5); g.stroke();
};
/** Text und Symbole der Bahn, so wie sie gerade dastehen, in einer Farbe */
export const motivVon = (bahn: HTMLElement, farbe = '#111113'): Maler => (g) => {
  const r0 = bahn.getBoundingClientRect(); const s = r0.width / bahn.offsetWidth || 1; const lauf = document.createTreeWalker(bahn, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); g.fillStyle = g.strokeStyle = farbe;
  for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
    if (n.nodeType === 3) {
      const t = (n.nodeValue || '').trim(); const el = n.parentElement; if (!t || !el) continue; const f = document.createRange(); f.selectNodeContents(n); const r = f.getBoundingClientRect(); if (!r.width) continue; const cs = getComputedStyle(el);
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.textBaseline = 'alphabetic'; g.textAlign = 'center'; const m = g.measureText(t); const gr = parseFloat(cs.fontSize); const auf = m.fontBoundingBoxAscent || gr * 0.95; const ab = m.fontBoundingBoxDescent || gr * 0.25;
      const mitte = (r.top + r.height / 2 - r0.top) / s; const x = (r.left + r.width / 2 - r0.left) / s; const soll = r.width / s; const ist = m.width || soll; g.save(); g.translate(x, mitte + (auf - ab) / 2); g.scale(soll / ist, 1); g.fillText(t, 0, 0); g.restore();
    } else if (n instanceof SVGSVGElement) {
      const r = n.getBoundingClientRect(); const vb = n.viewBox.baseVal; const k = vb && vb.width ? r.width / s / vb.width : 1; g.save(); g.translate((r.left - r0.left) / s, (r.top - r0.top) / s); g.scale(k, k); if (vb) g.translate(-vb.x, -vb.y);
      n.querySelectorAll('path,circle,rect,line,polyline,polygon,ellipse').forEach((z) => {
        const cs = getComputedStyle(z); const p = new Path2D(z.tagName === 'path' ? z.getAttribute('d') || '' : undefined); const a = (q: string) => parseFloat(z.getAttribute(q) || '0'); const tg = z.tagName;
        if (tg === 'circle') p.arc(a('cx'), a('cy'), a('r'), 0, 7); else if (tg === 'ellipse') p.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, 7); else if (tg === 'line') { p.moveTo(a('x1'), a('y1')); p.lineTo(a('x2'), a('y2')); } else if (tg === 'rect') p.rect(a('x'), a('y'), a('width'), a('height')); else if (tg !== 'path') { const l = (z.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); for (let i = 0; i + 1 < l.length; i += 2) if (i) p.lineTo(l[i], l[i + 1]); else p.moveTo(l[i], l[i + 1]); if (tg === 'polygon') p.closePath(); }
        const eltern = z.parentElement as unknown as SVGGraphicsElement; g.save(); if (eltern !== (n as unknown as SVGGraphicsElement) && eltern.transform && eltern.transform.baseVal.numberOfItems) { const m = eltern.transform.baseVal.consolidate(); if (m) g.transform(m.matrix.a, m.matrix.b, m.matrix.c, m.matrix.d, m.matrix.e, m.matrix.f); }
        if (cs.fill !== 'none') g.fill(p, cs.fillRule === 'evenodd' ? 'evenodd' : 'nonzero'); if (cs.stroke !== 'none') { g.lineWidth = parseFloat(cs.strokeWidth) || 1; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p); } g.restore();
      }); g.restore();
    } else if (n instanceof HTMLElement && n.dataset.punkt !== undefined) { const r = n.getBoundingClientRect(); g.save(); g.fillStyle = getComputedStyle(n).backgroundColor; g.beginPath(); g.arc((r.left + r.width / 2 - r0.left) / s, (r.top + r.height / 2 - r0.top) / s, r.width / s / 2, 0, 7); g.fill(); g.restore(); }
  }
};
