/* Der Wackel-Modus: aus den drei Skulpturen werden drei Kacheln aus Glas. Greifen, ziehen, die anderen weichen aus. Links steht, was „Heute“ zuerst zeigt. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';
import { Haptics } from '../../core/fx.js';
import { FEDERN, clamp, feder, reducedMotion, runLoop, waageZiel } from '../../lib/springPhysics.js';
import { Press } from '../../ui/kit.jsx';
import { BOGEN, Bild, Perle, WAAGE, bogenPunkt, ortBei, winkelBei } from '../LiquidGlassDefs.jsx';
import { TISCH, auf, profil } from './glasBand.js';
import { zeitText } from './GlasWelle.jsx';

const NAME = { pact: 'Pact', rivale: 'Rivale', woche: 'Tag & Woche' };
function MiniPact({ p }) {
  const k = 0.27; const l = p ? p.leute.slice(0, 6) : [];
  return <span className="absolute" style={{ left: '50%', top: 49, transform: `scale(${k})` }}><Bild src={BOGEN.src} x={-BOGEN.b / 2} y={-BOGEN.h / 2} b={BOGEN.b} h={BOGEN.h} />{l.map((x, i) => { const [a, b] = bogenPunkt(winkelBei(ortBei(x.n / p.ziel) + i * 3)); return <span key={i} className="absolute" style={{ left: a, top: b }}><Perle r={26} /></span>; })}</span>;
}
function MiniWaage({ r }) {
  const t = r ? waageZiel(r.ich.units / r.ich.word, r.andere.units / r.andere.word) : 0;
  return <span className="absolute" style={{ left: '50%', top: 58, transform: 'scale(.27)' }}><Bild src={WAAGE.titan} x={-24} y={-8} b={48} h={60} style={{ clipPath: 'inset(15.6px 0 0 0)' }} /><span className="absolute left-0 top-0" style={{ transform: `rotate(${-t}deg)` }}><Bild {...WAAGE.balken} />{[-1, 1].map((s) => <span key={s} className="absolute" style={{ left: s * WAAGE.arm, top: -44, transform: `rotate(${t}deg) scale(1.25)` }}><Perle r={WAAGE.ball} hell={s > 0} /></span>)}</span></span>;
}
function MiniWelle({ b, W }) {
  const f = useMemo(() => {
    const B = W + 8; const X = b.tage.map((t, i) => ({ x: (10 + (i + 0.5) * (B / 7)) / 0.75, h: t.min > 0 ? t.hoehe * 0.27 : 0, t })); const z = profil(X); const vor = []; const hin = []; for (let x = -6; x < B / 0.75 + 8; x += 1.6) { const h = z(x) - TISCH * x; const a = auf(x, 0, h); const c = auf(x, 13, h); vor.push(`${a[0].toFixed(1)},${(68 + a[1]).toFixed(1)}`); hin.push(`${c[0].toFixed(1)},${(68 + c[1]).toFixed(1)}`); }
    return { vor: `M${vor.join('L')}`, hin: `M${hin.join('L')}`, fl: `M${vor.join('L')}L${[...hin].reverse().join('L')}Z`, p: X.filter((q) => q.h > 0).map((q) => { const c = auf(q.x, 6, q.h + 6.5 - TISCH * q.x); return [c[0], 68 + c[1]]; }) };
  }, [b, W]);
  return <span className="absolute inset-x-0 top-0 h-[88px] overflow-hidden rounded-t-[26px]"><svg width={W} height="88" className="absolute left-0 top-0"><path d={f.fl} fill="rgba(110,120,140,.12)" /><path d={f.hin} fill="none" stroke="rgba(90,96,110,.35)" strokeWidth=".8" /><path d={f.vor} fill="none" stroke="rgba(96,103,118,.5)" strokeWidth="2.6" /><path d={f.vor} fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="1.1" /></svg>{f.p.map(([x, y], i) => <span key={i} className="absolute" style={{ left: x, top: y }}><Perle r={6} /></span>)}</span>;
}

export const Kacheln = forwardRef(function Kacheln({ reihung, hoehe, W, stand, onFertig }, ref) {
  const [reihe, setReihe] = useState(reihung.alle); const [aus, setAus] = useState(reihung.aus); const n = reihe.length; const G = 12; const B = Math.min(124, (W - 32 - (n - 1) * G) / n); const H = 146; const x0 = (W - n * B - (n - 1) * G) / 2; const y0 = Math.max(50, (hoehe - H) / 2 - 22); const platz = (i) => x0 + i * (B + G);
  const box = useRef(null); const el = useRef({}); const S = useRef(null); const still = reducedMotion(); if (!S.current) { S.current = { f: {}, griff: null, reihe: reihung.alle, lauf: null }; reihung.alle.forEach((a, i) => { S.current.f[a] = { x: feder(platz(i), FEDERN.kachel), y: feder(y0, FEDERN.kachel), s: feder(1, FEDERN.gross) }; }); }
  const st = S.current;
  const male = () => st.reihe.forEach((a) => { const e = el.current[a]; const f = st.f[a]; if (!e || !f) return; const h = clamp((f.s.x - 1) / 0.06, 0, 1.3); e.style.transform = `translate3d(${f.x.x.toFixed(2)}px,${f.y.x.toFixed(2)}px,0) scale(${f.s.x.toFixed(4)})`; e.style.zIndex = h > 0.05 ? 5 : 1; e.firstChild.firstChild.style.opacity = clamp(h, 0, 1).toFixed(2); });
  if (!st.lauf) st.lauf = runLoop((dt) => { let w = false; st.reihe.forEach((a) => { const f = st.f[a]; w = f.x.step(dt) || w; w = f.y.step(dt) || w; w = f.s.step(dt) || w; }); male(); return w; });
  const ordne = (r) => { st.reihe = r; r.forEach((a, i) => { if (st.griff && st.griff.a === a) return; const f = st.f[a]; if (still) { f.x.set(platz(i)); f.y.set(y0); } else { f.x.to(platz(i)); f.y.to(y0); } }); st.lauf.wake(); setReihe(r); };
  useEffect(() => { male(); return () => st.lauf.stop(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const greif = (a, x, y) => { if (st.griff || !st.f[a]) return; const f = st.f[a]; st.griff = { a, x, y, fx: f.x.x, fy: f.y.x, weit: false }; f.x.grab(); f.y.grab(); f.s.to(1.06); if (el.current[a]) el.current[a].classList.add('gegriffen'); st.lauf.wake(); };
  const zieh = (x, y) => {
    const g = st.griff; if (!g) return; const f = st.f[g.a]; f.x.move(g.fx + x - g.x); f.y.move(g.fy + y - g.y); if (Math.hypot(x - g.x, y - g.y) > 6) g.weit = true; const i = clamp(Math.round((f.x.x - x0) / (B + G)), 0, n - 1); const alt = st.reihe.indexOf(g.a);
    if (i !== alt) { const r = st.reihe.filter((b) => b !== g.a); r.splice(i, 0, g.a); Haptics.micro(); ordne(r); } st.lauf.wake(); male();
  };
  const lass = () => { const g = st.griff; if (!g) return false; st.griff = null; const f = st.f[g.a]; const i = st.reihe.indexOf(g.a); f.x.release(0); f.y.release(0); f.x.to(platz(i)); f.y.to(y0); f.s.to(1); if (el.current[g.a]) el.current[g.a].classList.remove('gegriffen'); st.lauf.wake(); return g.weit; };
  useImperativeHandle(ref, () => ({ fuehre(a, e) { if (!st.griff) { if (Math.hypot(e.dx, e.dy) < 9) return; const r = box.current.getBoundingClientRect(); const f = st.f[a]; if (!f) return; f.x.set(e.x - r.left - B / 2); f.y.set(e.y - r.top - H / 2); greif(a, e.x, e.y); } zieh(e.x, e.y); }, lass }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const schieb = (a, r) => { const i = st.reihe.indexOf(a); const j = clamp(i + r, 0, n - 1); if (i === j) return; const q = st.reihe.filter((b) => b !== a); q.splice(j, 0, a); Haptics.micro(); ordne(q); };
  const fertig = () => onFertig(st.reihe, aus.filter((a) => a !== 'woche')); const zustand = { pact: stand.pact ? `${Math.min(...[stand.pact.leute.find((x) => x.ich) || stand.pact.leute[0]].map((x) => x.n), stand.pact.ziel)}/${stand.pact.ziel}` : 'offen', rivale: stand.rivale ? `${stand.rivale.ich.units} zu ${stand.rivale.andere.units}` : 'offen', woche: stand.woche.n ? zeitText(stand.woche.min) : 'noch leer' };
  const P = (e) => ({ x: e.clientX, y: e.clientY });
  return (
    <motion.div ref={box} className="absolute inset-0" onClick={(e) => { if (e.target === e.currentTarget) fertig(); }} initial={{ opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1, transition: { duration: 0.2 } }} transition={{ type: 'spring', stiffness: 320, damping: 25 }}>
      <p className="pointer-events-none absolute inset-x-0 px-8 text-center text-f14 text-grau" style={{ top: Math.max(8, y0 - 40) }}>Links steht, was du zuerst siehst.</p>
      {reihe.map((a, i) => { const weg = aus.includes(a); return (
        <div key={a} ref={(e) => { el.current[a] = e; }} className="kachel absolute left-0 top-0" style={{ width: B, height: H, transform: `translate3d(${platz(i)}px,${y0}px,0)` }}>
          <div className="wackelt relative h-full w-full" role="button" tabIndex={0} aria-label={`${NAME[a]}, Platz ${i + 1} von ${n}. Mit den Pfeiltasten verschieben`} onKeyDown={(e) => { if (e.key === 'ArrowLeft') schieb(a, -1); else if (e.key === 'ArrowRight') schieb(a, 1); else if (e.key === 'Enter' || e.key === 'Escape') fertig(); }}
            onPointerDown={(e) => { if (e.button > 0 || e.target.closest('[data-badge]')) return; const p = P(e); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* alte Browser */ } greif(a, p.x, p.y); Haptics.micro(); }} onPointerMove={(e) => { if (st.griff && st.griff.a === a) zieh(e.clientX, e.clientY); }} onPointerUp={lass} onPointerCancel={lass}>
            <span aria-hidden className="absolute inset-0 rounded-[26px]" style={{ opacity: 0, boxShadow: '0 22px 44px -8px rgba(17,17,19,.3)' }} />
            <span className={`glaskarte absolute inset-0 overflow-hidden rounded-[26px] transition-opacity duration-300 ${weg ? 'opacity-40' : ''}`}>
              {a === 'pact' ? <MiniPact p={stand.pact} /> : a === 'rivale' ? <MiniWaage r={stand.rivale} /> : <MiniWelle b={stand.woche} W={B} />}
              <span className="absolute inset-x-0 bottom-[13px] px-1.5 text-center"><span className="block truncate text-f14 font-semibold leading-tight">{NAME[a]}</span><span className="tnum mt-0.5 block truncate text-f12 leading-tight text-grau">{weg ? 'ausgeblendet' : zustand[a]}</span></span>
            </span>
            {a !== 'woche' && <button type="button" data-badge="" aria-label={weg ? `${NAME[a]} einblenden` : `${NAME[a]} ausblenden`} onClick={() => { Haptics.micro(); setAus((l) => (l.includes(a) ? l.filter((b) => b !== a) : [...l, a])); }} className="pfx absolute -left-[10px] -top-[10px] grid h-[44px] w-[44px] place-items-center"><span className="soft grid h-[26px] w-[26px] place-items-center rounded-full" style={{ background: 'rgba(250,250,252,.96)' }}>{weg ? <Plus size={14} /> : <Minus size={14} />}</span></button>}
          </div>
        </div>
      ); })}
      <div className="absolute inset-x-0 flex justify-center" style={{ top: y0 + H + 30 }}><Press onClick={fertig} className="soft klar flex h-[48px] items-center rounded-full px-8 text-f16 font-semibold">Fertig</Press></div>
    </motion.div>
  );
});
