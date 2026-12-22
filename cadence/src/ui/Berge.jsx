/* Berge hinter dem A. Bei jedem Öffnen der App stehen sie etwas anders, auch wenn du nur kurz weg warst. */
import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useTabActive } from '../components/SpatialMotion.jsx';
import { male } from './berge.ts';

let saat = (Math.random() * 2 ** 31) | 0; const hoerer = new Set(); let weg = 0;
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (document.hidden) { weg = Date.now(); return; }
  if (weg && Date.now() - weg > 4000) { saat = (Math.random() * 2 ** 31) | 0; hoerer.forEach((f) => f(true)); }
});

/** rolle: der Bereich, der darüber scrollt. Beim Scrollen löst sich die Landschaft auf, damit Text lesbar bleibt. */
export function Berge({ basis = 0.7, rolle = null }) {
  const ort = useRef(null); const vorn = useTabActive(); const still = useReducedMotion();
  useEffect(() => {
    const o = ort.current; if (!o) return undefined; let mass = '';
    const zeichne = (neu) => {
      const b = o.clientWidth; const h = o.clientHeight; if (!b || !h) return; const m = `${b}x${h}`; if (!neu && m === mass) return; mass = m;
      const s = Math.min(2, window.devicePixelRatio || 1); const c = document.createElement('canvas'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; male(c, { breite: Math.round(b * s), hoehe: Math.round(h * s), basis: h < 600 ? basis + 0.07 : basis, saat });
      const alt = [...o.children]; o.append(c); const fertig = () => alt.forEach((x) => x.remove());
      if (neu && !still && c.animate) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1100, easing: 'ease-out' }).finished.then(fertig, fertig); else fertig();
    };
    zeichne(false); hoerer.add(zeichne); const ro = new ResizeObserver(() => zeichne(false)); ro.observe(o);
    return () => { hoerer.delete(zeichne); ro.disconnect(); };
  }, [basis, still]);
  useEffect(() => {
    const r = rolle && rolle.current; const o = ort.current; if (!r || !o) return undefined; const app = o.closest('.cad'); const rand = o.parentElement.querySelector('.rand-unten');
    const f = () => { const weite = Math.max(1, Math.min(260, r.scrollHeight - r.clientHeight)); const da = Math.max(0, 1 - Math.max(0, r.scrollTop) / weite); o.style.opacity = String(da); if (rand) rand.style.opacity = String(1 - da); if (app) app.style.setProperty('--berg', vorn ? da.toFixed(2) : '0'); };
    f(); r.addEventListener('scroll', f, { passive: true }); return () => { r.removeEventListener('scroll', f); if (rand) rand.style.opacity = ''; if (app) app.style.setProperty('--berg', '0'); };
  }, [rolle, vorn]);
  return <div ref={ort} aria-hidden="true" data-berge="" className="berge pointer-events-none absolute inset-0 overflow-hidden" />;
}
