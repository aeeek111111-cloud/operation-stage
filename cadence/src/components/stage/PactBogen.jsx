/* Skulptur 1 · Der Pact-Bogen: ein Kreis aus massivem Glas, jede Person eine Perle. Sie sitzt genau dort, wo ihr geprüfter Fortschritt auf der Kurve liegt. */
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import { FEDERN, clamp, feder, ordnePerlen, reducedMotion, rubberBand, runLoop } from '../../lib/springPhysics.js';
import { sprache } from '../../lib/i18n.js';
import { BOGEN, Bild, Kragen, KragenVorn, LAENGE, Perle, bogenPunkt, ortBei, richtung, winkelBei } from '../LiquidGlassDefs.jsx';

let messer = null; const breite = (s, fett = 450, px = 14) => { try { if (!messer) messer = document.createElement('canvas').getContext('2d'); messer.font = `${fett} ${px}px -apple-system, BlinkMacSystemFont, Inter, sans-serif`; return messer.measureText(s).width; } catch { return s.length * px * 0.55; } };
const ueber = (a, b, l = 0) => a.x < b.x + b.b + l && a.x + a.b + l > b.x && a.y < b.y + b.h + l && a.y + a.h + l > b.y;
/** Schilder so setzen, dass sie weder Perlen, Glas, Rand noch einander berühren. mx = Mitte des Bogens in der Bühne (Breite W), hoch und tief = wie weit sie über den Bogen hinausdürfen, ohne in Titel oder Punkte zu laufen */
export function legeSchilder(perlen, { W, mx, k, R, hoch = 1e3, tief = 1e3 }) {
  const rohr = []; for (let g = 178; g > -106; g -= 7) rohr.push(bogenPunkt(g).map((v) => v * k));
  // Wer zuerst dran ist, nimmt sich den besten Platz. Darum drei Reihenfolgen probieren und die nehmen, bei der am wenigsten im Weg ist.
  const alle = perlen.map((_, i) => i); const lege = (folge) => { const da = []; const ort = []; let summe = 0; folge.forEach((nr) => {
    const p0 = perlen[nr];
    const p = { ...p0, b: Math.min(p0.b, W * 0.34) }; // sehr lange Namen werden gekürzt, statt über das Glas zu laufen
    const h = p.sub ? 38 : 22; const links = -mx + 14; const rechts = W - mx - 14; const lage = [];
    const r = { art: 'r', x: p.x + R + 9, y: p.y - 11, b: Math.min(p.b, Math.max(56, rechts - (p.x + R + 9))), h }; const o = { art: 'o', x: clamp(p.x - p.b / 2, links, rechts - p.b), y: p.y - R - 7 - h, b: p.b, h }; const l = { art: 'l', x: p.x - R - 9 - p.b, y: p.y - 11, b: p.b, h }; const u = { art: 'u', x: clamp(p.x - p.b / 2, links, rechts - p.b), y: p.y + R + 6, b: p.b, h };
    (p.grad < 66 ? [r, o, l, u] : p.grad < 116 ? [o, u, r, l] : [r, l, o, u]).forEach((s, i) => [0, -18, 18, -34, 34].forEach((dy, j) => (s.art === 'r' ? [0, 14, 28] : [0]).forEach((dx, m) => lage.push({ ...s, x: s.x + dx, b: dx ? Math.max(56, Math.min(s.b, rechts - s.x - dx)) : s.b, y: s.y + dy, preis: i * 14 + j * 9 + m * 5 }))));
    if (p.b > 96) [...lage].forEach((z) => { if (z.art === 'l') [0, 18].forEach((dx) => lage.push({ ...z, x: z.x + z.b - 92 + dx, b: 92, preis: z.preis + 12 })); else if (z.b > 92) (z.art === 'r' ? [0] : [0, z.b - 92]).forEach((dx) => lage.push({ ...z, x: z.x + dx, b: 92, preis: z.preis + 12 })); }); // enger gekürzt, wenn es sonst über Glas oder andere Namen liefe
    let best = null; lage.forEach((s) => { let c = s.preis; perlen.forEach((q) => { const nx = clamp(q.x, s.x, s.x + s.b); const ny = clamp(q.y, s.y, s.y + s.h); const d = Math.hypot(nx - q.x, ny - q.y); if (d < R + 3) c += 60 + (R - d); }); rohr.forEach(([x, y]) => { const d = Math.hypot(clamp(x, s.x, s.x + s.b) - x, clamp(y, s.y, s.y + s.h) - y); if (d < 13.5 * k) c += 16; }); da.forEach((q) => { if (ueber(s, q, 3)) c += 220; }); if (s.x < links - 1 || s.x + s.b > rechts + 1) c += 90; if (s.y < -150 * k - hoch || s.y + s.h > 150 * k + tief) c += 300; if (!best || c < best.c) best = { ...s, c }; });
    da.push(best); ort[nr] = best; summe += best.c;
  }); return { ort, summe }; };
  return [alle, [...alle].reverse(), [...alle].sort((a, b) => perlen[a].y - perlen[b].y)].map(lege).reduce((a, b) => (b.summe < a.summe - 1 ? b : a)).ort;
}

export const PactBogen = forwardRef(function PactBogen({ p, laeuft, vorbei = false, k = 1, W = 393, hoch, tief, aktiv = true, onAuf }, ref) {
  const still = reducedMotion(); const n = p.leute.length; const R = n > 4 ? 19.5 : 22.5; const mx = W * 0.44; const lang = sprache();
  // Feste Plätze: Fortschritt auf der Kurve, Gleichstand rückt genau eine Perle weiter. Du liegst bei Gleichstand vorn.
  const plan = useMemo(() => {
    const l = [...p.leute].map((x, i) => ({ ...x, i })).sort((a, b) => (a.ich ? 1 : 0) - (b.ich ? 1 : 0)); const s = ordnePerlen(l.map((x) => ortBei(x.n / p.ziel)), 2 * R + 1.5, 15, LAENGE - 14); const min = Math.min(...l.map((x) => x.n)); const gleich = l.every((x) => x.n === min);
    const q = l.map((x, i) => { const grad = winkelBei(s[i]); const [px, py] = bogenPunkt(grad); const name = x.ich ? (lang === 'en' ? 'You' : lang === 'fr' ? 'Toi' : 'Du') : x.name; const stand = `${Math.min(x.n, p.ziel)}/${p.ziel}`; const zahlt = vorbei ? x.n < p.ziel && l.some((y) => y.n >= p.ziel) : laeuft && !gleich && x.n === min && x.n < p.ziel; return { id: x.id || `p${i}`, ich: x.ich, name, stand, s: s[i], grad, x: px * k, y: py * k, sub: zahlt, b: Math.max(breite(name, 500) + 7 + breite(stand), zahlt ? breite('Paying right now', 400, 12) : 0) + 2 }; });
    const ort = legeSchilder(q, { W, mx, k, R: R * k, hoch, tief }); return q.map((x, i) => ({ ...x, schild: ort[i] }));
  }, [p, laeuft, vorbei, k, W, R, mx, hoch, tief, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const el = useRef([]); const schild = useRef([]); const glas = useRef(null); const blob = useRef([null, null]); const S = useRef(null);
  if (!S.current) S.current = { o: [], e: [], wart: [], griff: null, welle: null, neu: true, lauf: null };
  const st = S.current;
  const male = () => plan.forEach((q, i) => {
    const e = el.current[i]; if (!e) return; const ein = st.e[i] ? st.e[i].x : 1; const s = clamp(15 + (q.s - 15) * ein + (st.o[i] ? st.o[i].x : 0), 4, LAENGE - 4); const g = winkelBei(s); const [x, y] = bogenPunkt(g); const r = richtung(g);
    e.style.transform = `translate3d(${(x * k).toFixed(2)}px,${(y * k).toFixed(2)}px,0) scale(${k})`; const dreh = `rotate(${r.w.toFixed(2)}deg)`; const vorn = clamp((Math.abs(r.tief) - 0.16) / 0.26, 0, 1); const [hi, vo] = [e.children[0], e.children[1].children[1]]; hi.style.transform = dreh; vo.style.transform = dreh; hi.style.opacity = (1 - vorn).toFixed(2); vo.children[0].style.opacity = r.tief > 0 ? vorn.toFixed(2) : 0; vo.children[1].style.opacity = r.tief < 0 ? vorn.toFixed(2) : 0;
    const l = schild.current[i]; if (l) { const [x0, y0] = [q.x, q.y]; l.style.transform = `translate3d(${(q.schild.x + (x * k - x0) * 0.7).toFixed(2)}px,${(q.schild.y + (y * k - y0) * 0.7).toFixed(2)}px,0)`; l.style.opacity = clamp((ein - 0.55) * 2.6, 0, 1).toFixed(2); }
  });
  const schritt = (dt) => {
    let w = false; plan.forEach((q, i) => { if (st.wart[i] > 0) { st.wart[i] -= dt; w = true; return; } if (st.e[i] && st.e[i].step(dt)) w = true; if (st.o[i] && st.o[i].step(dt)) w = true; });
    // Perlen schieben einander an, statt sich zu durchdringen
    if (st.griff != null) { const z = st.griff; const ab = 2 * R + 0.5; const pos = (i) => plan[i].s + st.o[i].x; plan.forEach((q, i) => { if (i === z) return; const d = pos(i) - pos(z); const v = q.s >= plan[z].s ? 1 : -1; if (d * v < ab) { st.o[i].set(pos(z) + v * ab - q.s); st.o[i].to(0); w = true; } }); }
    if (st.welle) { const u = st.welle; u.t += dt; const f = u.t / 0.95; blob.current.forEach((b, j) => { if (!b) return; const s = u.s + (j ? 1 : -1) * u.v * u.t; const da = s > -30 && s < LAENGE + 30 && f < 1; const [x, y] = bogenPunkt(winkelBei(s)); b.style.transform = `translate3d(${(x + BOGEN.b / 2).toFixed(1)}px,${(y + BOGEN.h / 2).toFixed(1)}px,0) scale(${(0.8 + f * 0.5).toFixed(2)})`; b.style.opacity = da ? (Math.sin(Math.PI * clamp(f * 1.02, 0, 1)) * u.a).toFixed(3) : 0; }); if (f >= 1) { st.welle = null; blob.current.forEach((b) => { if (b) b.style.opacity = 0; }); } w = true; }
    male(); return w || st.griff != null;
  };
  const jetzt = useRef(schritt); jetzt.current = schritt; if (!st.lauf) st.lauf = runLoop((dt) => jetzt.current(dt));
  const welle = (s, a = 1) => { if (still) return; st.welle = { s, t: 0, v: 300, a }; st.lauf.wake(); };
  useLayoutEffect(() => {
    plan.forEach((q, i) => { st.o[i] = st.o[i] || feder(0, FEDERN.perle); if (!st.e[i]) { st.e[i] = feder(still ? 1 : 0, FEDERN.einlauf); st.wart[i] = still ? 0 : 0.18 + i * 0.1; } st.e[i].to(1); }); male(); if (aktiv) st.lauf.wake();
  }, [plan]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!aktiv) return undefined; if (glas.current && st.neu && !still) { st.neu = false; glas.current.animate([{ opacity: 0, transform: 'scale(.965) rotate(-5deg)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.22,1,.36,1)' }); } st.lauf.wake(); const t = setTimeout(() => welle(20, 0.8), st.gesehen ? 0 : 820); st.gesehen = true; return () => clearTimeout(t); }, [aktiv]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => st.lauf.stop(), [st]);
  useImperativeHandle(ref, () => ({
    ab() {},
    zieh(i) { const z = plan.findIndex((q) => q.id === i.was); if (z < 0) return; st.griff = z; const r = (richtung(plan[z].grad).w * Math.PI) / 180; const d = (i.dx * Math.sin(r) - i.dy * Math.cos(r)) / k; const o = st.o[z]; o.held = false; o.set(rubberBand(d, 62)); o.awake = true; o.t[0] = o.p[0]; const quer = (i.dx * Math.cos(r) + i.dy * Math.sin(r)) / k; if (el.current[z]) el.current[z].lastChild.style.transform = `translate3d(${(rubberBand(quer, 14) * Math.cos(r)).toFixed(2)}px,${(rubberBand(quer, 14) * Math.sin(r)).toFixed(2)}px,0) scale(1.05)`; st.lauf.wake(); },
    lass(i) { const z = st.griff; st.griff = null; if (z == null) return; const r = (richtung(plan[z].grad).w * Math.PI) / 180; const v = (i.vx * Math.sin(r) - i.vy * Math.cos(r)) / k; st.o.forEach((o) => { if (o) o.to(0); }); st.o[z].release(clamp(v * 0.45, -900, 900)); if (el.current[z]) el.current[z].lastChild.style.transform = ''; welle(plan[z].s + st.o[z].x, 1); },
  }), [plan, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const sagt = plan.map((q) => `${q.name} ${q.stand}`).join(', ');
  return (
    <button type="button" onClick={onAuf} className="pfx relative block w-full text-left" style={{ height: 300 * k }} aria-label={`Pact öffnen. ${sagt}`}>
      <span aria-hidden className="absolute" style={{ left: mx, top: 150 * k }}>
        <span className="absolute left-0 top-0" style={{ transform: `scale(${k})`, transformOrigin: '0 0' }}><Bild {...BOGEN.schatten} /></span>
        <span className="schwebt absolute left-0 top-0">
          <span ref={glas} className="absolute" style={{ left: (-BOGEN.b / 2) * k, top: (-BOGEN.h / 2) * k, width: BOGEN.b * k, height: BOGEN.h * k }}>
            <Bild src={BOGEN.src} b="100%" h="100%" />
            <span className="lichtwelle absolute left-0 top-0" style={{ width: BOGEN.b, height: BOGEN.h, transform: `scale(${k})`, transformOrigin: '0 0' }}><i ref={(e) => { blob.current[0] = e; }} /><i ref={(e) => { blob.current[1] = e; }} /></span>
          </span>
          {plan.map((q, i) => (
            <span key={q.id} ref={(e) => { el.current[i] = e; }} className="absolute left-0 top-0" style={{ willChange: 'transform' }}>
              <span className="absolute left-0 top-0"><Kragen r={R} /></span>
              <span className="absolute left-0 top-0" style={{ transition: 'transform .35s var(--feder)' }}><span className="absolute left-0 top-0"><Perle r={R} /></span><span className="absolute left-0 top-0"><KragenVorn r={R} /></span><span data-objekt={q.id} className="absolute rounded-full" style={{ left: -R - 5, top: -R - 5, width: 2 * R + 10, height: 2 * R + 10 }} /></span>
            </span>
          ))}
          {plan.map((q, i) => (
            <span key={`s${q.id}`} ref={(e) => { schild.current[i] = e; }} className="absolute left-0 top-0 leading-[22px]" style={{ width: q.schild.b }}>
              <span className="flex items-baseline gap-[6px] text-f14"><span className="truncate font-semibold tracking-[-0.01em]" translate="no">{q.name}</span><span className="tnum shrink-0 text-grau">{q.stand}</span></span>
              {q.sub && <span className={`block whitespace-nowrap text-f12 leading-[14px] ${vorbei ? 'text-grau' : 'text-terra'}`}>{vorbei ? 'Lädt ein' : 'Zahlt gerade'}</span>}
            </span>
          ))}
        </span>
      </span>
    </button>
  );
});
