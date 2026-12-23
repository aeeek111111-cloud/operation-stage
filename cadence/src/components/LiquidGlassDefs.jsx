/* Das Glas der drei Objekte auf „Heute“. Keine gemalten Verläufe: Bogen, Balken und Perlen sind Strahl für Strahl gerechnetes, massives Glas
   (Blender Cycles, Brechung 1,47 bis 1,5, Studiolicht wie in den Vorbildern) und danach freigestellt. Vier Schichten bleiben beweglich:
   Schatten · Glaskörper · Fensterlicht, das mit dem Finger wandert · Lichtwelle. Bewegt wird nur mit transform und opacity. */
import band from '../design/glas/band.webp';
import balken from '../design/glas/balken.webp';
import bogen from '../design/glas/bogen.webp';
import kragen from '../design/glas/kragen.webp';
import kragenVorn from '../design/glas/kragen-vorn.webp';
import perle from '../design/glas/perle.webp';
import licht from '../design/glas/perle-licht.webp';
import matt from '../design/glas/perle-matt.webp';
import schattenB from '../design/glas/schatten-bogen.webp';
import schattenL from '../design/glas/schatten-l.webp';
import schattenR from '../design/glas/schatten-r.webp';
import titan from '../design/glas/titan.webp';
import wPerle from '../design/glas/welle-perle.webp';
import wLicht from '../design/glas/welle-perle-licht.webp';

export const TEXTUR = { band, perle: wPerle, licht: wLicht, matt };
/** Ein Glasbild an fester Stelle. x, y, b, h in Punkten, bezogen auf den Ursprung des Elternteils */
export const Bild = ({ src, x = 0, y = 0, b, h, style, className = '', ...rest }) => <img src={src} alt="" draggable={false} decoding="sync" className={`pointer-events-none absolute max-w-none select-none ${className}`} style={{ left: x, top: y, width: b, height: h, ...style }} {...rest} />;

/** Dunkle Rauchglas-Perle, Mitte im Ursprung. Das Fensterlicht ist eine eigene Schicht: Es dreht sich mit --n (Finger) und atmet in Ruhe. */
export function Perle({ r, hell = false }) {
  const g = r * 1.04; const m = { x: -g, y: -g, b: g * 2, h: g * 2 };
  return hell ? <Bild src={matt} {...m} /> : <><Bild src={perle} {...m} /><span aria-hidden className="perlenlicht pointer-events-none absolute" style={{ left: -g, top: -g, width: g * 2, height: g * 2 }}><Bild src={licht} b="100%" h="100%" /></span></>;
}
/** Wo der Stab in die Perle geht: ein dunkler Ring, an beiden Seiten. winkel = Richtung des Stabs */
export function Kragen({ r }) {
  const q = 22.5 / r; const b = 1.24 * r * q; const h = 0.6 * r; const y = -(1.22 - (1 - Math.min(1, 1 / q)) * 0.25) * r;
  return <><Bild src={kragen} x={-b / 2} y={y} b={b} h={h} data-kragen="a" /><Bild src={kragen} x={-b / 2} y={-y - h} b={b} h={h} style={{ transform: 'scaleY(-1)' }} data-kragen="b" /></>;
}

/* ── Der Bogen: ein Kreis aus Glas, 43,3° gedreht und leicht von oben gesehen ─ */
export const RING = 127; const BX = 0.7277; const BY = 0.9867; const BZ = -0.0486; const VON = 180; const BIS = -107;
/** Winkel (0 rechts, 90 unten, 180 links) → Punkt um die Mitte, y nach unten */
export const bogenPunkt = (grad) => { const f = (grad * Math.PI) / 180; return [RING * BX * Math.cos(f), RING * (BY * Math.sin(f) - BZ * Math.cos(f))]; };
const N = VON - BIS; const WEG = new Float32Array(N + 1); for (let i = 1; i <= N; i += 1) { const a = bogenPunkt(VON - i + 1); const b = bogenPunkt(VON - i); WEG[i] = WEG[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]); }
export const LAENGE = WEG[N];
const weg = (grad) => { const u = VON - grad; const i = Math.min(N - 1, Math.max(0, Math.floor(u))); return WEG[i] + (WEG[i + 1] - WEG[i]) * (u - i); };
/** Weg entlang des Glases (in Punkten) → Winkel */
export function winkelBei(s) { let a = 0; let b = N; const x = Math.min(LAENGE, Math.max(0, s)); while (b - a > 1) { const m = (a + b) >> 1; if (WEG[m] <= x) a = m; else b = m; } return VON - a - (x - WEG[a]) / Math.max(1e-6, WEG[b] - WEG[a]); }
/** Fortschritt 0 bis 1 → Ort auf dem Bogen, an denselben Stellen wie im Vorbild: ein Viertel unten rechts, die Hälfte rechts, drei Viertel oben. Dazwischen monoton geglättet. */
const PX = [0, 0.25, 0.5, 0.75, 1]; const PY = [172, 55, 0, -63, -98].map(weg);
export function ortBei(p) {
  const x = Math.min(1, Math.max(0, p)); let i = 0; while (i < 3 && x > PX[i + 1]) i += 1; const d = PX.slice(1).map((v, k) => (PY[k + 1] - PY[k]) / (v - PX[k]));
  const m = PX.map((_, k) => (k === 0 ? d[0] : k === 4 ? d[3] : (2 * d[k - 1] * d[k]) / (d[k - 1] + d[k]))); const h = PX[i + 1] - PX[i]; const t = (x - PX[i]) / h; const t2 = t * t; const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * PY[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * PY[i + 1] + (t3 - t2) * h * m[i + 1];
}
/** Richtung des Stabs auf dem Bild und wie weit er sich nach hinten neigt (−1 bis 1) */
export function richtung(grad) { const [x0, y0] = bogenPunkt(grad + 1); const [x1, y1] = bogenPunkt(grad - 1); return { w: (Math.atan2(x1 - x0, y0 - y1) * 180) / Math.PI, tief: Math.sin((grad * Math.PI) / 180) * 0.6858 }; }
/** Kommt der Stab dem Betrachter entgegen, liegt er vor der Perle: rauchiger Ring mit heller Fuge */
export const KragenVorn = ({ r }) => <><Bild src={kragenVorn} x={-0.67 * r} y={-1.06 * r} b={1.34 * r} h={0.72 * r} /><Bild src={kragenVorn} x={-0.67 * r} y={0.34 * r} b={1.34 * r} h={0.72 * r} style={{ transform: 'scaleY(-1)' }} /></>;
export const BOGEN = { src: bogen, b: 1.8067 * RING, h: 2.3582 * RING, schatten: { src: schattenB, x: -169, y: 134, b: 369, h: 52.8 } };
/* ── Die Waage: Maße des Vorbilds in Punkten, Ursprung auf dem Drehpunkt ──── */
const boden = { x: -196, y: 28.7, b: 391.6, h: 41.1 };
export const WAAGE = { balken: { src: balken, x: -168, y: -24, b: 336, h: 34 }, titan, links: { src: schattenL, ...boden }, rechts: { src: schattenR, ...boden }, ball: 27.5, arm: 118 };

export const GLAS_OBJEKTE_CSS = `
.perlenlicht{transform:rotate(calc(var(--n,0)*16deg));will-change:transform}
.perlenlicht>img{animation:perlenlicht 7s ease-in-out infinite alternate}
@keyframes perlenlicht{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}
.schwebt{animation:schwebt 6.5s ease-in-out infinite alternate}
@keyframes schwebt{from{transform:translate3d(0,-1.6px,0)}to{transform:translate3d(0,1.8px,0)}}
.lichtwelle{-webkit-mask:url(${bogen}) center/100% 100% no-repeat;mask:url(${bogen}) center/100% 100% no-repeat;overflow:hidden;pointer-events:none}
.lichtwelle i{position:absolute;left:-46px;top:-46px;width:92px;height:92px;border-radius:50%;opacity:0;background:radial-gradient(circle,rgba(255,255,255,1) 0,rgba(255,255,255,.95) 26%,rgba(118,126,146,.5) 47%,rgba(118,126,146,0) 70%);will-change:transform,opacity}
.perlpunkt{background:url(${perle}) center/108% 108% no-repeat}
.buehne{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:pan-y}
.buehne [data-objekt]{touch-action:none}
.kachel{will-change:transform;touch-action:none}
.kachel>.wackelt{animation:wackelt .26s ease-in-out infinite alternate;transform-origin:50% 46%}
.kachel:nth-child(2)>.wackelt{animation-duration:.29s;animation-delay:-.13s}
.kachel:nth-child(3)>.wackelt{animation-duration:.24s;animation-delay:-.07s}
.kachel.gegriffen>.wackelt{animation-play-state:paused}
@keyframes wackelt{from{transform:rotate(-1.4deg) translate3d(0,-.4px,0)}to{transform:rotate(1.4deg) translate3d(0,.6px,0)}}
.ruht .perlenlicht>img,.ruht .schwebt{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){.perlenlicht>img,.schwebt,.kachel>.wackelt{animation:none}}
`;
