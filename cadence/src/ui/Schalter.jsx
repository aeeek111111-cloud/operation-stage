/* Schalter in den Maßen von iOS 26: Bahn 63 × 28, darin eine weiße Kapsel 38 × 24. Unter dem Finger wird sie zum Tropfen und lässt sich schieben. */
import { useEffect, useRef } from 'react';
import { Haptics } from '../core/fx.js';
import { Spring1D, clamp, reducedMotion, runLoop } from '../physics/spatialPhysics.js';
import { fass, flach } from './tropfen.ts';

const WEG = 21;
export function Switch({ on, onChange, label, disabled = false }) {
  const bahn = useRef(null); const knauf = useRef(null); const geh = useRef(null); const zug = useRef(null); const eben = useRef(0);
  useEffect(() => {
    const red = reducedMotion(); const x = new Spring1D(on ? 1 : 0, { k: 460, c: 31 });
    const male = () => { if (knauf.current) knauf.current.style.transform = `translate3d(${(x.x * WEG).toFixed(2)}px,0,0)`; };
    const lauf = runLoop((dt) => { const a = x.step(dt); male(); return a; });
    geh.current = (p) => { if (red) { x.set(p); x.awake = false; male(); } else { x.to(p); lauf.wake(); } }; male();
    return () => { lauf.stop(); geh.current = null; zug.current?.griff?.weg(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { geh.current?.(on ? 1 : 0); }, [on]);
  const los = (e, gilt) => {
    const z = zug.current; if (!z) return; zug.current = null; z.griff?.los(); if (!z.an) return; eben.current = Date.now();
    const neu = gilt ? z.p > 0.5 : on; geh.current?.(neu ? 1 : 0); if (neu !== on) { Haptics.tap(); onChange(neu); }
  };
  return (
    <button ref={bahn} type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} data-noswipe="" style={{ touchAction: 'pan-y' }}
      onClick={() => { if (Date.now() - eben.current > 350) onChange(!on); }}
      onPointerDown={(e) => { if (e.button > 0 || disabled) return; const b = bahn.current; zug.current = { x: e.clientX, id: e.pointerId, p: on ? 1 : 0, an: false, griff: fass({ bahn: b, pille: knauf.current, live: true, plus: [17, 13], grund: (g, w, h) => flach(getComputedStyle(b).backgroundColor)(g, w, h) }) }; }}
      onPointerMove={(e) => {
        const z = zug.current; if (!z || z.id !== e.pointerId) return; const d = e.clientX - z.x; if (!z.an) { if (Math.abs(d) < 5) return; z.an = true; try { bahn.current.setPointerCapture(z.id); } catch { /* ältere Browser */ } }
        const p = (on ? 1 : 0) + d / WEG; const q = p > 0.5; if (q !== z.p > 0.5) Haptics.micro(); z.p = p; geh.current?.(clamp(p, -0.08, 1.08));
      }}
      onPointerUp={(e) => los(e, true)} onPointerCancel={(e) => los(e, false)}
      className={`schalter relative h-[28px] w-[63px] shrink-0 rounded-full transition-colors duration-300 ${on ? 'an bg-obsidian' : 'bg-[rgba(118,118,128,.16)]'} ${disabled ? 'opacity-50' : ''}`}>
      <span ref={knauf} className="absolute left-[2px] top-[2px] block h-[24px] w-[38px] rounded-full bg-white will-change-transform" />
    </button>
  );
}
