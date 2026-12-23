/* Skulptur 2 · Die Rivalen-Waage: ein Balken aus klarem Glas auf einem Drehpunkt aus Titan. Wer führt, liegt tiefer. */
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { FEDERN, Waage, clamp, feder, reducedMotion, runLoop, waageZiel } from '../../lib/springPhysics.js';
import { Bild, Perle, WAAGE } from '../LiquidGlassDefs.jsx';

const H = 42.3; // so hoch sitzt die Kugelmitte über dem Drehpunkt
export const RivalenWaage = forwardRef(function RivalenWaage({ ich, er, k = 1, W = 393, aktiv = true, leer = false, onAuf, nameIch = 'Du', nameEr = 'Rivale' }, ref) {
  const still = reducedMotion(); const M = Math.min(k, (W - 26) / 338); const balken = useRef(null); const kugel = useRef([null, null]); const text = useRef([null, null]); const sch = useRef([null, null]); const schnitt = useRef([null, null]); const box = useRef(null); const S = useRef(null);
  const ziel = leer ? 0 : waageZiel(ich.units / ich.word, er.units / er.word);
  if (!S.current) S.current = { w: new Waage(), r: [feder(0, { stiffness: 90, damping: 9 }), feder(0, { stiffness: 90, damping: 9 })], ein: feder(still ? 1 : 0, FEDERN.einlauf), warte: 0, da: false };
  const st = S.current;
  const male = () => {
    const t = st.w.t; const a = (t * Math.PI) / 180; const e = st.ein.x; if (balken.current) { balken.current.style.transform = `rotate(${(-t).toFixed(3)}deg)`; } if (schnitt.current[0]) { schnitt.current[0].style.transform = `rotate(${(-t).toFixed(3)}deg)`; schnitt.current[1].style.transform = `rotate(${t.toFixed(3)}deg)`; }
    [-1, 1].forEach((s, i) => {
      const roll = st.r[i].x; const q = s * WAAGE.arm + roll; const x = q * Math.cos(a) - H * Math.sin(a); const y = -q * Math.sin(a) - H * Math.cos(a); const fall = (1 - e) * -34;
      const b = kugel.current[i]; if (b) { b.style.transform = `translate3d(${x.toFixed(2)}px,${(y + fall).toFixed(2)}px,0)`; b.style.opacity = clamp(e * 1.8, 0, 1).toFixed(2); }
      const l = text.current[i]; if (l) { l.style.transform = `translate3d(calc(${(x * M).toFixed(2)}px - 50%),${((y + fall * 0.6 - WAAGE.ball - 13) * M - 22).toFixed(2)}px,0)`; l.style.opacity = clamp((e - 0.5) * 2.4, 0, 1).toFixed(2); }
    });
    const f = clamp(t / 11, -1, 1); if (sch.current[0]) { sch.current[0].style.opacity = (0.5 + 0.5 * f).toFixed(3); sch.current[1].style.opacity = (0.5 - 0.5 * f).toFixed(3); }
  };
  const jetzt = useRef(null); jetzt.current = (dt) => {
    if (st.warte > 0) { st.warte -= dt; male(); return true; }
    let w = st.w.step(dt); const zug = -Math.sin((st.w.t * Math.PI) / 180) * 22 - st.w.w * 0.1; st.r.forEach((r) => { r.to(zug * 0.5); w = r.step(dt) || w; }); w = st.ein.step(dt) || w; male(); return w; // die Kugeln geben auf dem Balken ein wenig nach
  };
  const lauf = useRef(null); if (!lauf.current) lauf.current = runLoop((dt) => jetzt.current(dt));
  useEffect(() => { if (!aktiv) return; if (still) { st.w.setze(ziel); st.ein.set(1); male(); return; } if (!st.da) { st.da = true; st.w.setze(0); st.warte = 0.16; st.ein.to(1); } st.w.auf(ziel); lauf.current.wake(); }, [ziel, aktiv]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { male(); const l = lauf.current; return () => l.stop(); }, [k, W]); // eslint-disable-line react-hooks/exhaustive-deps
  const druck = (x, stark) => { const r = box.current && box.current.getBoundingClientRect(); if (!r || still) return; const hebel = clamp((x - (r.left + r.width / 2)) / (WAAGE.arm * M), -1.25, 1.25); st.w.stoss(-hebel * stark); lauf.current.wake(); };
  useImperativeHandle(ref, () => ({ ab(i) { druck(i.x, 34); }, zieh() {}, lass() {} }), [M]); // eslint-disable-line react-hooks/exhaustive-deps
  const zahl = (s) => `${Math.min(s.units, 99)}/${s.word}`; const pos = { transform: `scale(${M})`, transformOrigin: '0 0' };
  return (
    <button ref={box} type="button" onClick={onAuf} className="pfx relative block w-full text-left" style={{ height: 190 * M }} aria-label={leer ? 'Rivalen finden' : `Rivale öffnen. ${nameIch} ${zahl(ich)}, ${nameEr} ${zahl(er)}`}>
      <span aria-hidden className="absolute" style={{ left: '50%', top: 124 * M }}>
        <span className="absolute left-0 top-0" style={pos}>
          <span ref={(e) => { sch.current[0] = e; }} className="absolute left-0 top-0"><Bild {...WAAGE.links} /></span>
          <span ref={(e) => { sch.current[1] = e; }} className="absolute left-0 top-0" style={{ opacity: 0 }}><Bild {...WAAGE.rechts} /></span>
          {/* Der Drehpunkt endet genau an der Unterkante des Balkens, in jeder Neigung: ein Ausschnitt dreht mit, sein Inhalt zurück */}
          <span ref={(e) => { schnitt.current[0] = e; }} className="absolute overflow-hidden" style={{ left: -30, top: 7.6, width: 60, height: 58, transformOrigin: '30px -7.6px' }}><span ref={(e) => { schnitt.current[1] = e; }} className="absolute h-0 w-0" style={{ left: 30, top: -7.6, transformOrigin: '0 0' }}><Bild src={WAAGE.titan} x={-24} y={-8} b={48} h={60} /></span></span>
          <span ref={balken} className="absolute left-0 top-0" style={{ willChange: 'transform' }}><Bild {...WAAGE.balken} /></span>
          {[0, 1].map((i) => <span key={i} ref={(e) => { kugel.current[i] = e; }} className="absolute left-0 top-0" style={{ willChange: 'transform', opacity: 0 }}><span className="absolute" style={{ left: -24, top: WAAGE.ball - 5, width: 48, height: 9, background: 'radial-gradient(closest-side,rgba(17,17,19,.3),rgba(17,17,19,0))' }} /><Perle r={WAAGE.ball} hell={i === 1} /></span>)}
        </span>
        {!leer && [[nameIch, ich], [nameEr, er]].map(([n, s], i) => <span key={i} ref={(e) => { text.current[i] = e; }} className="absolute left-0 top-0 flex h-[22px] items-center whitespace-nowrap text-f14 tracking-[-0.01em]" style={{ opacity: 0 }}><span className="max-w-[128px] truncate" translate={i && n !== 'Rivale' ? 'no' : undefined}>{n}</span><span className="px-[5px]">·</span><span className="tnum">{zahl(s)}</span></span>)}
      </span>
    </button>
  );
});
