/* Regler wie in iOS 26: In Ruhe eine weiße Kapsel, unter dem Finger ein Tropfen aus klarem Glas. Er hängt an einer Feder, dehnt sich mit dem Tempo und gibt an den Enden nach. */
import { useEffect, useRef } from 'react';
import { Haptics } from '../core/fx.js';
import { Spring1D, clamp, reducedMotion, runLoop } from '../physics/spatialPhysics.js';
import { LUFT, fass, kapsel } from './tropfen.ts';

const KNOPF = 38; // Breite der Kapsel. Wie bei Apple bleibt sie ganz auf der Bahn: Ihre Mitte läuft von 19 bis Breite − 19.
/** leer = noch nichts gewählt: Die Bahn bleibt grau, damit die Startstellung nicht wie ein Wert aussieht */
export function Slider({ value, min, max, step = 1, onChange, label, valueText, leer = false }) {
  const box = useRef(null); const fuell = useRef(null); const linse = useRef(null); const api = useRef(null); const akt = useRef({}); akt.current = { value, min, max, step, onChange };
  const teil = (v) => clamp((v - min) / Math.max(1e-6, max - min), 0, 1); // ein Wert außerhalb der Bahn steht am Rand, nie daneben
  useEffect(() => {
    const red = reducedMotion(); const x = new Spring1D(teil(akt.current.value), { k: 620, c: 34 }); const dehn = new Spring1D(0, { k: 420, c: 15 }); let w = box.current.clientWidth || 300;
    const male = () => {
      if (!linse.current || !fuell.current) return; // schon geschlossen, ein Bild läuft noch nach
      const p = x.x; const s = clamp(dehn.x, -0.25, 0.6); 
      linse.current.style.transform = `translate3d(${(p * (w - KNOPF)).toFixed(2)}px,0,0) scale(${(1 + s).toFixed(4)},${(1 / Math.sqrt(1 + s)).toFixed(4)})`; fuell.current.style.transform = `scaleX(${((KNOPF / 2 + clamp(p, 0, 1) * (w - KNOPF)) / w).toFixed(4)})`;
    };
    const loop = runLoop((dt) => { const a = x.step(dt); dehn.to(Math.min(0.55, Math.abs(x.vel) * 0.07)); const b = dehn.step(dt); male(); return a || b; });
    api.current = { geh: (p) => { if (red) { x.set(p); x.awake = false; male(); } else { x.to(p); loop.wake(); } }, griff: null, druck: (v) => {
      if (!v) { api.current.griff?.los(); return; }
      // Der Tropfen sieht: weißer Grund, die Bahn und wie weit sie gefüllt ist
      api.current.griff = fass({ bahn: box.current, pille: linse.current, live: true, plus: [20, 14], grund: (g, b, h) => { g.fillStyle = '#FFFFFF'; g.fillRect(-LUFT, -LUFT, b + LUFT * 2, h + LUFT * 2); g.fillStyle = 'rgba(118,118,128,.2)'; kapsel(g, 0, 19, b, 6); g.fill(); g.save(); kapsel(g, 0, 19, b, 6); g.clip(); g.fillStyle = '#111113'; g.fillRect(0, 19, KNOPF / 2 + clamp(x.x, 0, 1) * (b - KNOPF), 6); g.restore(); } });
    } };
    const ro = new ResizeObserver(() => { if (box.current) { w = box.current.clientWidth || w; male(); } }); ro.observe(box.current); male();
    return () => { ro.disconnect(); loop.stop(); api.current?.griff?.weg(); api.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const zieht = useRef(null);
  useEffect(() => { if (zieht.current == null && api.current) api.current.geh(teil(value)); }, [value, min, max]); // eslint-disable-line react-hooks/exhaustive-deps
  const setze = (v) => { const a = akt.current; const r = clamp(a.min + Math.round((v - a.min) / a.step) * a.step, a.min, a.max); if (r !== a.value) { a.value = r; Haptics.micro(); a.onChange(r); } return r; };
  const zu = (e) => { const r = box.current.getBoundingClientRect(); const roh = (e.clientX - r.left - KNOPF / 2) / Math.max(1, r.width - KNOPF); const a = akt.current; setze(a.min + clamp(roh, 0, 1) * (a.max - a.min)); api.current.geh(roh < 0 ? roh * 0.16 : roh > 1 ? 1 + (roh - 1) * 0.16 : roh); };
  const los = () => { if (zieht.current == null) return; zieht.current = null; api.current.druck(0); api.current.geh(teil(akt.current.value)); };
  const taste = (e) => { const a = akt.current; const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]; if (d) { e.preventDefault(); setze(a.value + d * a.step); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setze(e.key === 'Home' ? a.min : a.max); } };
  return (
    <div data-noswipe="">
      <div ref={box} className="regler" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={valueText} data-nodrag="" onKeyDown={taste}
        onPointerDown={(e) => { if (e.button > 0) return; zieht.current = e.pointerId; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ } api.current.druck(1); zu(e); }}
        onPointerMove={(e) => { if (zieht.current === e.pointerId) zu(e); }} onPointerUp={los} onPointerCancel={los}>
        <span className="bahn"><i ref={fuell} style={{ opacity: leer ? 0 : 1 }} /></span><span ref={linse} className="linse" />
      </div>
    </div>
  );
}
