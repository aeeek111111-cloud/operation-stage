/* Der Pact-Bogen als Murmelbahn, nur für die Einführung. Die Murmeln rollen herein, gleiten auf ihren Platz, liegen 3 Sekunden still, dann von vorn.
   Der ganze Ablauf wird einmal vorausgerechnet und als feste Bahn an den Grafikchip gegeben. Darum ruckelt er auch im Stromsparmodus nicht. */
import { useEffect, useMemo, useRef } from 'react';
import { clamp, ordnePerlen, reducedMotion } from '../../lib/springPhysics.js';
import { BOGEN, Bild, Kragen, KragenVorn, LAENGE, Perle, bogenPunkt, ortBei, richtung, winkelBei } from '../LiquidGlassDefs.jsx';
import { legeSchilder } from './PactBogen.jsx';

const R = 22.5; const START = 6; const TAKT = 0.42; const RUHE = 3; const WEG = 0.36; const BILD = 1 / 60;
/** Murmeln in einer Röhre: Schwung hinein, Reibung bremst, die Mulde am Ziel fängt sie. Stoßen zwei zusammen, geben sie den Schwung weiter. */
export function rolle(ziele) {
  const n = ziele.length; const reihe = ziele.map((z, i) => ({ z, i })).sort((a, b) => b.z - a.z).map((x) => x.i);   // wer am weitesten rollt, startet zuerst
  const s = Array(n).fill(START); const v = Array(n).fill(0); const los = Array(n).fill(false); const bahn = Array.from({ length: n }, () => []); const dt = 1 / 480; let t = 0; let still = 0;
  for (let k = 0; k < 6 * 480 && still < 0.12; k += 1) {
    reihe.forEach((i, r) => { if (!los[i] && t >= r * TAKT) { los[i] = true; v[i] = 260 + ziele[i] * 0.55; } if (!los[i]) return; v[i] += (11 * (ziele[i] - s[i]) - 5.9 * v[i]) * dt; s[i] = Math.max(START, s[i] + v[i] * dt); });
    for (let r = 1; r < n; r += 1) { const a = reihe[r - 1]; const b = reihe[r]; if (!los[b]) continue; const zu = 2 * R - (s[a] - s[b]); if (zu > 0) { s[b] -= zu; const d = v[b] - v[a]; if (d > 0) { v[a] += d * 0.6; v[b] -= d * 0.6; } } }
    if (k % 8 === 0) bahn.forEach((x, i) => x.push(los[i] ? s[i] : -1)); t += dt;
    still = los.every(Boolean) && ziele.every((z, i) => Math.abs(z - s[i]) < 0.25 && Math.abs(v[i]) < 1.5) ? still + dt : 0;
  }
  return bahn.map((x, i) => [...x, ziele[i]]);
}

export function Murmeln({ leute, ziel, wort, k = 1, W = 330, aktiv = true }) {
  const still = reducedMotion(); const mx = W * 0.44; const teile = useRef([]); const schild = useRef([]);
  const plan = useMemo(() => {
    const s = ordnePerlen(leute.map((x) => ortBei(x.n / ziel)), 2 * R + 1.5, 15, LAENGE - 14);
    const q = leute.map((x, i) => { const grad = winkelBei(s[i]); const [px, py] = bogenPunkt(grad); return { ...x, s: s[i], grad, x: px * k, y: py * k, b: x.sub ? 92 : 74 }; });
    const ort = legeSchilder(q, { W, mx, k, R: R * k }); return q.map((x, i) => ({ ...x, schild: ort[i] }));
  }, [leute, ziel, k, W, mx]);
  const setze = (s) => { const g = winkelBei(clamp(s, 4, LAENGE - 4)); const [x, y] = bogenPunkt(g); const r = richtung(g); const vorn = clamp((Math.abs(r.tief) - 0.16) / 0.26, 0, 1); return { ort: `translate3d(${(x * k).toFixed(2)}px,${(y * k).toFixed(2)}px,0) scale(${k})`, dreh: `rotate(${r.w.toFixed(2)}deg)`, hinten: 1 - vorn, oben: r.tief > 0 ? vorn : 0, unten: r.tief < 0 ? vorn : 0 }; };
  useEffect(() => {
    if (!aktiv || still) return undefined; const bahnen = rolle(plan.map((q) => q.s)); const roll = (bahnen[0].length - 1) * BILD; const ganz = roll + RUHE + WEG; const an = []; const o = { duration: ganz * 1000, iterations: Infinity, easing: 'linear' };
    plan.forEach((q, i) => {
      const e = teile.current[i]; if (!e) return; const l = bahnen[i]; const start = Math.max(0, l.findIndex((s) => s >= 0)); const b = l.map((s, j) => ({ ...setze(s < 0 ? START : s), offset: (j * BILD) / ganz })); const ende = (f) => [...b.map((x) => ({ offset: x.offset, ...f(x) })), { offset: 1, ...f(b[b.length - 1]) }];
      const [hi, mitte] = e.children; const vo = mitte.children[1];
      an.push(e.animate(ende((x) => ({ transform: x.ort })), o));
      an.push(e.animate([{ offset: 0, opacity: 0 }, { offset: (start * BILD) / ganz, opacity: 0 }, { offset: (start * BILD + 0.14) / ganz, opacity: 1 }, { offset: (roll + RUHE) / ganz, opacity: 1 }, { offset: 1, opacity: 0 }], o));
      an.push(hi.animate(ende((x) => ({ transform: x.dreh, opacity: x.hinten })), o)); an.push(vo.animate(ende((x) => ({ transform: x.dreh })), o));
      an.push(vo.children[0].animate(ende((x) => ({ opacity: x.oben })), o)); an.push(vo.children[1].animate(ende((x) => ({ opacity: x.unten })), o));
      const da = l.findIndex((s, j) => s >= 0 && l.slice(j).every((z) => Math.abs(z - q.s) < 7)) * BILD;
      an.push(schild.current[i].animate([{ offset: 0, opacity: 0 }, { offset: Math.max(0, da - 0.05) / ganz, opacity: 0 }, { offset: Math.min(da + 0.28, roll + 0.3) / ganz, opacity: 1 }, { offset: (roll + RUHE) / ganz, opacity: 1 }, { offset: 1, opacity: 0 }], o));
    });
    const t0 = document.timeline.currentTime; an.forEach((x) => { x.startTime = t0; }); return () => an.forEach((x) => x.cancel());
  }, [aktiv, plan, still]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div aria-hidden className="pointer-events-none relative" style={{ width: W, height: 300 * k }} data-murmeln="">
      <span className="absolute" style={{ left: mx, top: 150 * k }}>
        <span className="absolute left-0 top-0" style={{ transform: `scale(${k})`, transformOrigin: '0 0' }}><Bild {...BOGEN.schatten} /></span>
        <span className="absolute" style={{ left: (-BOGEN.b / 2) * k, top: (-BOGEN.h / 2) * k, width: BOGEN.b * k, height: BOGEN.h * k }}><Bild src={BOGEN.src} b="100%" h="100%" /></span>
        <span className="serif absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-f24 leading-none max-[340px]:hidden">{wort}</span>
        {plan.map((q, i) => { const z = setze(q.s); return (
          <span key={q.id} ref={(e) => { teile.current[i] = e; }} className="absolute left-0 top-0" style={{ transform: z.ort, willChange: 'transform' }}>
            <span className="absolute left-0 top-0" style={{ transform: z.dreh, opacity: z.hinten }}><Kragen r={R} /></span>
            <span className="absolute left-0 top-0"><span className="absolute left-0 top-0"><Perle r={R} /></span><span className="absolute left-0 top-0" style={{ transform: z.dreh }}><KragenVorn r={R} /></span></span>
          </span>); })}
        {plan.map((q, i) => (
          <span key={`s${q.id}`} ref={(e) => { schild.current[i] = e; }} className="absolute left-0 top-0 leading-[22px]" style={{ transform: `translate3d(${q.schild.x.toFixed(1)}px,${q.schild.y.toFixed(1)}px,0)` }}>
            <span className="flex items-baseline gap-[6px] whitespace-nowrap text-f14"><span className="font-semibold tracking-[-0.01em]">{q.name}</span><span className="tnum text-grau">{`${q.n}/${ziel}`}</span></span>
            {q.sub && <span className="block whitespace-nowrap text-f12 leading-[14px] text-grau">Zahlt gerade</span>}
          </span>
        ))}
      </span>
    </div>
  );
}
