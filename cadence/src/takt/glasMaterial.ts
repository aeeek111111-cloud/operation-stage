/* Liquid Glass für das A: Aus der Form wird einmal ein Abstandsfeld gerechnet. Der Shader liest daraus Dicke und Neigung der Glaskante
   und zeichnet Brechung, Lichtkanten und einen Hauch Prisma. Liegt als Fläche vor dem Hintergrund, der durchscheint. */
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
/** Weicher Schatten auf der weißen Wand, mit Lichtbündeln, wo das Glas das Licht sammelt */
export function wandschatten(d: string): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 492; c.height = 518; const g = c.getContext('2d')!; const p = new Path2D(d);
  const wurf = (dx: number, dy: number, weich: number, farbe: string) => { g.save(); g.shadowColor = farbe; g.shadowBlur = weich; g.shadowOffsetX = dx + 2000; g.shadowOffsetY = dy; g.translate(-FELD.x - 2000, -FELD.y); g.fill(p, 'evenodd'); g.restore(); };
  wurf(13, 17, 30, 'rgba(58,68,88,.34)'); wurf(5, 7, 9, 'rgba(40,48,64,.26)');
  g.globalCompositeOperation = 'destination-out'; wurf(24, 31, 14, 'rgba(0,0,0,.34)'); wurf(0, 0, .01, 'rgba(0,0,0,.72)');
  return new CanvasTexture(c);
}

const VERT = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
const FRAG = `precision highp float; varying vec2 vU; uniform sampler2D uFeld; uniform vec2 uLicht;
float D(vec2 u){ return texture2D(uFeld, u).r; }
float glocke(float x, float m, float b){ float q = (x - m) / b; return exp(-q * q); }
void main(){
  float d = D(vU); float px = max(fwidth(d), .001); float form = smoothstep(-px * .6, px * .6, d); if (form <= 0.) discard;
  vec2 e = vec2(1. / ${B}., 1. / ${H}.) * 1.1; vec2 gr = vec2(D(vU + vec2(e.x, 0.)) - D(vU - vec2(e.x, 0.)), D(vU + vec2(0., e.y)) - D(vU - vec2(0., e.y)));
  gr /= max(length(gr), .001); vec2 a = -gr;                       // zeigt nach außen
  float t = clamp(d / 14., 0., 1.); float s = 1. - t;             // s: 1 an der Kante, 0 auf der Fläche
  vec2 L = normalize(vec2(-.62, .78) + uLicht * 1.6); float zu = dot(a, L); float weg = max(-zu, 0.); float hin = max(zu, 0.);
  vec2 q = vU * vec2(${FELD.b}., ${FELD.h}) / 100. + a * s * s * .55;  // Brechung: an der Kante wandert das Bild
  float wolke = .5 + .5 * sin(q.x * 2.1 + q.y * 1.35 + 1.1 + uLicht.x * 2.) * sin(q.y * 1.7 - q.x * .8 + uLicht.y * 2.);
  float dunkel = .022 + .085 * pow(wolke, 3.);                                        // Studio, das durch das dicke Glas schimmert
  dunkel += .34 * glocke(t, .37, .085) * (.22 + .78 * weg) + .22 * glocke(t, .74, .08) * (.2 + .8 * hin);
  dunkel += .85 * glocke(d, .7, .8) * (.5 + .5 * abs(a.x)) + .13 * glocke(d, 0., 3.) * weg;
  float hell = 1.1 * glocke(t, .52, .06) * (.5 + .6 * hin) + 1. * glocke(t, .20, .05) * (.45 + .6 * weg);
  hell += .8 * pow(hin, 5.) * glocke(t, .62, .16) + .34 * smoothstep(.45, 1., wolke) * smoothstep(.7, 1., t);
  hell = clamp(hell, 0., 1.);
  float ph = dot(a, vec2(.7, -.5)) * .55 + q.x * .35 - q.y * .22 + t * .75; vec3 regen = .5 + .5 * cos(6.2832 * (ph + vec3(0., .33, .67)));
  float prisma = .42 * glocke(t, .28, .16) * smoothstep(.45, .95, .5 + .5 * sin(q.x * 3.1 - q.y * 2.3 + .6));
  vec3 tinte = mix(vec3(.30, .36, .45), regen * vec3(.72, .78, .95), prisma * 1.2); float al = clamp(dunkel + prisma * .28, 0., .92);
  vec3 farbe = mix(tinte, vec3(1.), hell); al = al + (1. - al) * hell * .94;
  gl_FragColor = vec4(farbe, al * form);
}`;
export const glas = (d: string) => new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uFeld: { value: abstandsfeld(d) }, uLicht: { value: { x: 0, y: 0 } } }, transparent: true, depthWrite: false, toneMapped: false });
