/* Tempo über die Strecke. Beim Ziehen ändern sich nur Stile und ein Text, React zeichnet dabei nicht neu. */
import { useEffect, useMemo, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { clamp, de, paceStr } from '../../core/basis.jsx';

/** schnitt = Durchschnitt des ganzen Workouts in km/h, dieselbe Zahl wie oben */
export function Verlauf({ curve, bike, schnitt = 0 }) {
  const reduce = useReducedMotion();
  const line = useRef(null); const dot = useRef(null); const lab = useRef(null); const svg = useRef(null); const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const W = 320, H = 96;
  const geo = useMemo(() => {
    const pts = (Array.isArray(curve) ? curve : []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (pts.length < 4) return null;
    const vs = pts.map((p) => p[1]); const lo = Math.min(...vs), hi = Math.max(...vs); const span = Math.max(0.5, hi - lo);
    const xy = pts.map((p, i) => [(i / (pts.length - 1)) * W, H - 10 - ((p[1] - lo) / span) * (H - 24)]);
    const d = xy.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
    return { pts, xy, d, area: `${d} L${W} ${H} L0 ${H} Z`, avg: vs.reduce((s, v) => s + v, 0) / vs.length };
  }, [curve]);
  if (!geo) return null;
  const fmt = (v) => (bike ? `${de(v)} km/h` : v > 0.6 && 3600 / v < 1800 ? `${paceStr(3600 / v)} /km` : '–:–');
  const idle = `Ø ${fmt(schnitt || geo.avg)} · ziehen zum Erkunden`;
  const at = (clientX) => {
    const el = svg.current; if (!el) return;
    const r = el.getBoundingClientRect(); const f = clamp((clientX - r.left) / Math.max(1, r.width), 0, 1);
    const i = clamp(Math.round(f * (geo.pts.length - 1)), 0, geo.pts.length - 1); const [x, y] = geo.xy[i]; const p = geo.pts[i];
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      if (line.current) { line.current.style.transform = `translateX(${x.toFixed(1)}px)`; line.current.style.opacity = '1'; }
      if (dot.current) { dot.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; dot.current.style.opacity = '1'; }
      if (lab.current) lab.current.textContent = `${de(p[0], 2)} km · ${fmt(p[1])}`;
    });
  };
  const leave = () => {
    cancelAnimationFrame(raf.current);
    if (line.current) line.current.style.opacity = '0'; if (dot.current) dot.current.style.opacity = '0';
    if (lab.current) lab.current.textContent = idle;
  };
  return (
    <div data-nodrag="">
      <p ref={lab} className="tnum truncate text-f14 text-grau" aria-live="polite">{idle}</p>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="mt-2 block h-[96px] w-full select-none" style={{ touchAction: 'pan-y' }} role="img" aria-label={`${bike ? 'Tempo' : 'Pace'}-Verlauf über die Strecke`}
        onPointerDown={(e) => at(e.clientX)} onPointerMove={(e) => at(e.clientX)} onPointerLeave={leave} onPointerCancel={leave}>
        <path d={geo.area} fill="rgba(17,17,19,.06)" />
        <path d={geo.d} fill="none" stroke="#111113" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" pathLength="1" className={reduce ? '' : 'scrub-draw'} />
        <line ref={line} x1="0" x2="0" y1="4" y2={H} stroke="rgba(17,17,19,.35)" strokeWidth="1" style={{ opacity: 0 }} />
        <circle ref={dot} cx="0" cy="0" r="4.5" fill="#111113" stroke="#FBFBFC" strokeWidth="2" style={{ opacity: 0 }} />
      </svg>
      <div className="mt-1 flex justify-between text-f12 text-grau"><span>Start</span><span>{de(geo.pts[geo.pts.length - 1][0], 1)} km</span></div>
    </div>
  );
}
