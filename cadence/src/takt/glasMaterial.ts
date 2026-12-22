/* Liquid Glass für das A: Aus der Form wird einmal ein Abstandsfeld gerechnet. Der Shader liest daraus Dicke und Neigung der Glaskante
   und zeichnet Brechung, Lichtkanten und einen Hauch Prisma. Liegt als Fläche vor dem Hintergrund, der durchscheint. */
import { PIVOT } from './formen';
import { CanvasTexture, DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, ShaderMaterial } from 'three';

const B = 224; const H = 236; const FELD = { x: 292, y: -14, b: 492, h: 518.4 };   // Ausschnitt in Wortmarken-Einheiten
export const GLAS_FELD = FELD;
const ringe = (d: string) => d.split('Z').filter(Boolean).map((r) => (r.match(/-?\d+(\.\d+)?/g) || []).map(Number));

/** Abstand zur Kante, innen positiv */
function abstandsfeld(d: string): DataTexture {
  const seg: number[] = []; ringe(d).forEach((r) => { for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; seg.push(r[i], r[i + 1], r[j], r[j + 1]); } });
  const aus = new Uint16Array(B * H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < B; x += 1) {
    const px = FELD.x + ((x + 0.5) / B) * FELD.b; const py = FELD.y + ((y + 0.5) / H) * FELD.h; let m = 1e9; let innen = false;
    for (let i = 0; i < seg.length; i += 4) {
      const ax = seg[i]; const ay = seg[i + 1]; const ex = seg[i + 2] - ax; const ey = seg[i + 3] - ay; const wx = px - ax; const wy = py - ay;
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))); const qx = wx - ex * t; const qy = wy - ey * t; const q = qx * qx + qy * qy; if (q < m) m = q;
      if (ay > py !== ay + ey > py && px < (ex * (py - ay)) / ey + ax) innen = !innen;
    }
    aus[(H - 1 - y) * B + x] = DataUtils.toHalfFloat(Math.sqrt(m) * (innen ? 1 : -1));
  }
  const t = new DataTexture(aus, B, H, RedFormat, HalfFloatType); t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t;
}
/** Schatten der schwarzen Nadel, derselbe Verlauf wie im Shader (60 × 264 Einheiten, Drehpunkt 33 über dem unteren Rand) */
export const NADEL_SCHATTEN = 0.21;
export function nadelSchatten(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 60; c.height = 264; const x = c.getContext('2d')!; const b = x.createImageData(60, 264); const st = (a: number, e: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (e - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < 264; j += 1) for (let i = 0; i < 60; i += 1) {
    const l = 263.5 - j - 33 + 13; const z = Math.max(0, Math.min(1, l / 224)); const q = (i - 29.5) / (13 - 6 * z); const w = NADEL_SCHATTEN * st(-14, 8, l) * (1 - st(190, 236, l)) * Math.exp(-q * q) * (1 - 0.45 * z);
    const o = (j * 60 + i) * 4; b.data[o + 1] = 10; b.data[o + 2] = 25; b.data[o + 3] = Math.round(w * 255);
  }
  x.putImageData(b, 0, 0); return new CanvasTexture(c);
}

const VERT = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
/* So rechnet echtes Glas: gewölbter Rand (Superellipse, wie bei Apple), Brechung nach Snellius mit n = 1,5, je Farbe ein wenig anders,
   Spiegelung nach Fresnel in einem Studio mit Licht von links oben und Gegenlicht von rechts unten. Zeichenmaß: Wortmarken-Einheiten. */
const FRAG = `precision highp float; varying vec2 vU; uniform sampler2D uFeld; uniform vec2 uLicht; uniform vec3 uNadel;
const vec2 M = vec2(${FELD.b}., ${FELD.h}); const float RAND = 17.; const float DICKE = 14.; const float LUFT = 12.;
float D(vec2 p){ return texture2D(uFeld, p / M).r; }
float g(float x, float b){ float q = x / b; return exp(-q * q); }
// Dunkelheit der weißen Wand: der Schatten der Glaskante und der Nadel
float wand(vec2 p){
  vec2 v = p - vec2(7., -12.); float s = D(v) - length(v - clamp(v, vec2(1.), M - 1.)); float w = .092 * smoothstep(-24., 5., s) * (1. - .78 * smoothstep(-2., 30., s));
  vec2 n = p - vec2(${PIVOT[0] - FELD.x}. + 9., ${(FELD.h - (PIVOT[1] - FELD.y)).toFixed(1)} - 13.); float l = dot(n, uNadel.xy); float q = dot(n, vec2(uNadel.y, -uNadel.x)); float z1 = clamp(l / 224., 0., 1.);
  w += uNadel.z * smoothstep(-14., 8., l) * smoothstep(236., 190., l) * g(q, mix(13., 7., z1)) * (1. - .45 * z1);
  return w;
}
// Durch das Glas gesehen ist die Wand zur Mitte hin eine Spur dunkler
float tiefe(vec2 p){ vec2 z = (p - vec2(250., 208.)) / vec2(246., 206.); return .040 * exp(-dot(z, z) * 2.4); }
vec3 studio(vec3 r){
  vec3 k = normalize(vec3(-.62 + uLicht.x * 1.6, .70 + uLicht.y * 1.6, .36)); vec3 e = normalize(vec3(.66 + uLicht.x * 1.6, -.66 + uLicht.y * 1.6, .36));
  float h = smoothstep(.56, .84, dot(r, k)) + smoothstep(.64, .90, dot(r, e)); float fl = smoothstep(-.05, .8, r.z);
  return mix(vec3(.31, .32, .38), vec3(.96), fl) + h * vec3(1.1);
}
vec3 bild(vec2 p, float px){
  float d = D(p); float form = smoothstep(-px * .5, px * .5, d); vec3 c = vec3(1.) - wand(p) * vec3(1., .96, .90); if (form <= 0.) return c;
  vec2 gr = vec2(D(p + vec2(2.6, 0.)) - D(p - vec2(2.6, 0.)), D(p + vec2(0., 2.6)) - D(p - vec2(0., 2.6))); vec2 a = -gr / max(length(gr), .001);
  float u = 1. - clamp((d + .2) / RAND, 0., 1.); float u3 = u * u * u; float innen = max(1. - u3 * u, 2e-3);
  vec3 n = normalize(vec3(a * u3 / pow(innen, .75) * DICKE / RAND, 1.)); float weg = DICKE * pow(innen, .25) + LUFT;
  vec3 q = refract(vec3(0., 0., -1.), n, 1. / 1.5); vec3 tir = studio(normalize(vec3(-q.xy * 1.9, .12))); vec3 t;
  for (int i = 0; i < 3; i++) {                                                     // Rot, Grün, Blau brechen verschieden stark
    float v = float(i) - 1.; vec3 b = refract(vec3(0., 0., -1.), n, 1. / (1.5 + v * .05)); vec2 o = p + b.xy / max(-b.z, .15) * weg; float w = 1. - (wand(o) + tiefe(o)) * (i == 0 ? 1. : i == 1 ? .96 : .90);
    float ui = u + v * .013; float k = .66 * smoothstep(.79, .915, ui) * (1. - smoothstep(.93, .99, ui)); if (i == 0) t.r = mix(w, tir.r, k); else if (i == 1) t.g = mix(w, tir.g, k); else t.b = mix(w, tir.b, k);
  }
  float f = .035 + .965 * pow(1. - n.z, 4.4); return mix(c, min(mix(t * vec3(.986, .987, .989), studio(reflect(vec3(0., 0., -1.), n)), f), vec3(1.)), form);
}
void main(){
  vec2 p = vU * M; vec2 x = dFdx(p); vec2 y = dFdy(p); float px = max(length(x), .001);
  vec3 c = .25 * (bild(p + x * .125 + y * .375, px) + bild(p - x * .125 - y * .375, px) + bild(p + x * .375 - y * .125, px) + bild(p - x * .375 + y * .125, px));
  // auf dem Papier der App: dunkler als Weiß wird zur Tönung, Weiß bleibt Licht
  float mi = min(c.r, min(c.g, c.b)); float al = max(1. - mi, smoothstep(0., 2.5, D(p)) * smoothstep(.95, 1., mi) * .9);
  al = clamp(al + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255. * step(.002, al), 0., 1.);   // Korn gegen Streifen im Schatten
  gl_FragColor = vec4(clamp((c - 1. + al) / max(al, .002), 0., 1.), al);
}`;
export const glas = (d: string) => new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uFeld: { value: abstandsfeld(d) }, uLicht: { value: { x: 0, y: 0 } }, uNadel: { value: { x: 0, y: 1, z: 0 } } }, transparent: true, depthWrite: false, toneMapped: false });

/** Die Nadel des Rivalen: dasselbe klare Glas, schmal und spitz. b und h in Weltmaß der Fläche. */
export const glasNadel = (b: number, h: number, breit: number, lang: number) => new ShaderMaterial({ vertexShader: VERT, transparent: true, depthWrite: false, toneMapped: false, uniforms: {}, fragmentShader: `precision highp float; varying vec2 vU;
void main(){
  vec2 p = (vU - vec2(.5, 0.)) * vec2(${b.toFixed(4)}, ${h.toFixed(4)}); float halb = ${(breit / 2).toFixed(4)} * (1. - clamp(p.y / ${lang.toFixed(4)}, 0., 1.)); float px = max(fwidth(p.x), 1e-5);
  float d = halb - abs(p.x); float form = smoothstep(-px, px, d) * step(p.y, ${lang.toFixed(4)}); if (form <= 0.) discard; float s = p.x / max(halb, 1e-4);
  float rand = 1. - smoothstep(px * .8, px * 2.6, d); float dunkel = mix(.10, mix(.34, .62, step(0., s)), rand); float licht = (1. - rand) * smoothstep(.75, .25, abs(s + .42)) * .85;
  gl_FragColor = vec4(mix(vec3(.18, .21, .28), vec3(1.), licht), (dunkel + (1. - dunkel) * licht * .8) * form);
}` });
