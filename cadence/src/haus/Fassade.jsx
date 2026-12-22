/* Das Haus als Bild: zwei Ebenen Leinwand (Haus steht, Lichter gehen an) und ein Rahmen für das gewählte Fenster. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useWidth } from '../core/basis.jsx';
import { Haptics } from '../core/fx.js';
import { useTabActive } from '../components/SpatialMotion.jsx';
import { fensterBei, fensterBox, grundriss, maleHaus, maleLichter, malScheine } from './fassade.ts';
import { fensterText } from './haus.ts';

const SCHRIFT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, system-ui, sans-serif'; const leise = (i) => { const x = Math.sin(i * 91.7) * 1000; return x - Math.floor(x); };
const leinwand = (k, p, dpr) => { if (k.width !== Math.round(p.b * dpr) || k.height !== Math.round(p.h * dpr)) { k.width = Math.round(p.b * dpr); k.height = Math.round(p.h * dpr); } const c = k.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, p.b, p.h); return c; };

export function Fassade({ name, stufen, club, meine, jetzt, live, wahl, onWahl, satz }) {
  const box = useRef(null); const haus = useRef(null); const licht = useRef(null); const an = useRef(new Float32Array(168)); const war = useRef(null); const lauf = useRef(0);
  const reduce = useReducedMotion(); const vorn = useTabActive(); const b = useWidth(box); const p = useMemo(() => (b > 0 ? grundriss(b) : null), [b]); const [dpr] = useState(() => Math.min(3, window.devicePixelRatio || 1)); const scheine = useMemo(() => malScheine(dpr), [dpr]);
  const [schrift, setSchrift] = useState(0); useEffect(() => { if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setSchrift(1)); }, []);
  useLayoutEffect(() => { if (p && haus.current) maleHaus(leinwand(haus.current, p, dpr), p, { name, stunde: jetzt % 24, tag: Math.floor(jetzt / 24), schrift: SCHRIFT }); }, [p, dpr, name, jetzt, schrift]);
  // Lichter: Beim ersten Blick gehen sie nacheinander an, später nur die, die sich ändern. Danach steht alles still.
  useEffect(() => {
    if (!p || !licht.current || !vorn) return undefined;
    const ist = (i) => (stufen[i] || club.has(i) || (i === jetzt && live) ? 1 : 0); const alt = war.current; const start = an.current.slice(); const erst = !alt;
    const male = () => maleLichter(leinwand(licht.current, p, dpr), p, { stufe: stufen, an: an.current, club, meine, jetzt, live }, scheine);
    war.current = true; if (reduce) { for (let i = 0; i < 168; i += 1) an.current[i] = ist(i); male(); return undefined; }
    const t0 = performance.now(); const dauer = erst ? 1500 : 500; const schritt = (t) => {
      const z = t - t0; let fertig = true;
      for (let i = 0; i < 168; i += 1) { const ziel = ist(i); const w = erst ? leise(i) * 1050 : 0; const k = Math.max(0, Math.min(1, (z - w) / 420)); an.current[i] = start[i] + (ziel - start[i]) * (1 - (1 - k) ** 3); if (k < 1 && start[i] !== ziel) fertig = false; }
      male(); if (!fertig && z < dauer + 400) lauf.current = requestAnimationFrame(schritt);
    };
    lauf.current = requestAnimationFrame(schritt); return () => cancelAnimationFrame(lauf.current);
  }, [p, dpr, stufen, club, meine, jetzt, live, scheine, reduce, vorn]);
  const tipp = (e) => { const r = box.current.getBoundingClientRect(); const w = fensterBei(p, (e.clientX - r.left) * (p.b / r.width), (e.clientY - r.top) * (p.h / r.height)); if (w == null || w === wahl) return; Haptics.tap(); onWahl(w); };
  const taste = (e) => { const d = { ArrowUp: 1, ArrowDown: -1, ArrowRight: 24, ArrowLeft: -24 }[e.key]; if (!d) return; e.preventDefault(); const h = wahl % 24 + (Math.abs(d) === 1 ? d : 0); onWahl(Math.abs(d) === 1 ? (h < 0 || h > 23 ? wahl : wahl + d) : (wahl + d + 168) % 168); };
  const f = p ? fensterBox(p, wahl) : null;
  return (
    <div ref={box} role="application" tabIndex={0} onKeyDown={taste} onClick={p ? tipp : undefined} aria-label={`Das Haus ${name} mit 168 Fenstern. Gewählt: ${fensterText(wahl)}. ${satz} Mit den Pfeiltasten wechselst du das Fenster.`}
      data-haus={live ? 'live' : 'ruhe'} className="relative w-full cursor-pointer select-none overflow-hidden rounded-[28px] outline-none focus-visible:ring-2 focus-visible:ring-gold" style={{ height: p ? p.h : 484, background: '#3D4148' }}>
      <canvas ref={haus} aria-hidden className="absolute inset-0 h-full w-full" /><canvas ref={licht} aria-hidden className="absolute inset-0 h-full w-full" />
      {f && <motion.span aria-hidden className="absolute left-0 top-0 rounded-[7px] border-2 border-champagner" initial={false} animate={{ x: f.x - 5, y: f.y - 5 }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 38 }} style={{ width: f.b + 10, height: f.h + 10, boxShadow: '0 0 0 2px rgba(22,22,24,.55), 0 0 18px rgba(234,223,200,.55)' }} />}
    </div>
  );
}
