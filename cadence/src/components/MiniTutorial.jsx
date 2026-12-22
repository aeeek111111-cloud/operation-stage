/* Vier Karten, einmal beim ersten Start. Wischen, tippen oder überspringen. Im Profil jederzeit wieder da. */
import { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { Dumbbell, Footprints, MapPin, Swords, Watch, Zap } from 'lucide-react';
import { de } from '../core/basis.jsx';
import { Haptics } from '../core/fx.js';
import { A_BODY_PATHS, A_BOX, A_NEEDLE, A_PIVOT, Press, Switch } from '../ui/kit.jsx';
import { SprachWahl } from '../ui/SprachWahl.jsx';

const FEDER = { type: 'spring', stiffness: 260, damping: 30, mass: 0.9 };
const Pille = ({ children, className = '' }) => <span className={`flex h-[58px] w-[58px] items-center justify-center rounded-full ${className}`}>{children}</span>;

/* Zu jeder Karte ein stilles Bild statt noch mehr Text */
const Wer = () => <div className="flex items-center gap-3" aria-hidden="true"><Pille className="soft"><Dumbbell size={23} /></Pille><Pille className="soft"><Footprints size={23} /></Pille><Pille className="ink"><Zap size={23} /></Pille><Pille className="soft"><Swords size={23} /></Pille><Pille className="soft"><Watch size={23} /></Pille></div>;
const Was = () => (
  <div className="flex items-end gap-5" aria-hidden="true">
    <p className="serif tnum text-f56 leading-none">{de(6.4)}<span className="text-f28 text-nebel"> / 10</span></p>
    <span className="ink mb-1 flex h-[38px] items-center gap-1.5 rounded-full px-3.5 text-f14 font-semibold"><MapPin size={16} /> HYROX</span>
  </div>
);
function Anders() {
  const still = useReducedMotion(); const pfade = Array.isArray(A_BODY_PATHS) ? A_BODY_PATHS : [A_BODY_PATHS]; const [px, py] = A_PIVOT; // Ruhelage der Nadel im Logo: 37° nach rechts
  const nadel = (o, von, bis, dauer) => <motion.g style={{ transformBox: 'view-box', transformOrigin: `${px}px ${py}px`, opacity: o }} initial={{ rotate: von }} animate={still ? { rotate: 0 } : { rotate: [von, bis] }} transition={{ duration: dauer, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}><path d={A_NEEDLE} fill="currentColor" /></motion.g>;
  return <svg viewBox={`${A_BOX.x - 60} ${A_BOX.y - 30} ${A_BOX.w + 120} ${A_BOX.h + 40}`} height="150" aria-hidden="true" className="text-obsidian">{pfade.map((d, i) => <path key={i} d={d} fill="currentColor" opacity=".16" />)}{nadel(0.28, -22, -52, 0.94)}{nadel(1, -54, -20, 0.8)}</svg>;
}
function Dating() {
  const [an, setAn] = useState(false);
  return <div className="card rim flex w-full max-w-[300px] items-center justify-between rounded-[24px] px-5 py-4"><span><span className="serif block text-f28 leading-none">Date</span><span className="mt-1 block text-f12 text-grau">{an ? 'an, wenn du willst' : 'aus'}</span></span><Switch on={an} onChange={(v) => { Haptics.tap(); setAn(v); }} label="Date ausprobieren" /></div>;
}
const KARTEN = [
  { bild: Wer, titel: 'Für alle, die wirklich durchziehen.', text: 'Gym, Laufen, HYROX, Tennis und mehr. Mit oder ohne Sportuhr.' },
  { bild: Was, titel: 'Misst genau. Bewertet ehrlich.', text: 'Tracking übers Handy, nach jeder Einheit eine strenge Note von 1 bis 10. Dazu echte Sport-Events weltweit auf deiner Karte.' },
  { bild: Anders, titel: 'Kein Feed. Kein leeres Swipen.', text: 'Dein anonymer 7-Tage-Rivale im Metronom, Runden zu viert, dazu Tap-In und Bürgen für echte Treffen.' },
  { bild: Dating, titel: 'Sport zuerst. Dating nur, wenn du willst.', text: 'Date bleibt aus, bis du es einschaltest. Dann gibt es echte Workout-Dates statt endloser „Hey“-Chats.' },
];

function Karte({ k, i, x, w, aktiv }) {
  const t = useTransform(x, (v) => (w ? (v + i * w) / w : 0)); const bildX = useTransform(t, [-1, 0, 1], [70, 0, -70]); const op = useTransform(t, [-0.8, 0, 0.8], [0, 1, 0]); const Bild = k.bild;
  return (
    <section className="flex h-full shrink-0 flex-col justify-end px-6" style={{ width: w || '100%' }} aria-hidden={!aktiv} inert={aktiv ? undefined : ''}>
      <motion.div className="flex min-h-0 flex-1 items-center justify-center" style={{ x: bildX, opacity: op }}><Bild /></motion.div>
      <motion.div style={{ opacity: op }}><h2 className="serif min-h-[84px] text-f40 leading-[1.04]">{k.titel}</h2><p className="mt-3 min-h-[92px] text-f16 leading-snug text-graphit">{k.text}</p></motion.div>
    </section>
  );
}
export function MiniTutorial({ onZu }) {
  const [i, setI] = useState(0); const [w, setW] = useState(0); const box = useRef(null); const x = useMotionValue(0); const still = useReducedMotion(); const n = KARTEN.length;
  useEffect(() => { const el = box.current; if (!el) return undefined; const mass = () => setW(el.clientWidth); mass(); const ro = new ResizeObserver(mass); ro.observe(el); el.focus({ preventScroll: true }); return () => ro.disconnect(); }, []);
  useEffect(() => { if (!w) return undefined; const a = animate(x, -i * w, still ? { duration: 0 } : FEDER); return () => a.stop(); }, [i, w, x, still]);
  const geh = (k) => { const z = Math.max(0, Math.min(n - 1, k)); if (z !== i) Haptics.tap(); setI(z); if (z === i) animate(x, -z * w, FEDER); };
  const ende = (e, d) => geh(Math.abs(d.offset.x) > w * 0.22 || Math.abs(d.velocity.x) > 380 ? i - Math.sign(d.offset.x || d.velocity.x) : i);
  return (
    <motion.div className="absolute inset-0 z-[1010] flex flex-col bg-papier outline-none" role="dialog" aria-modal="true" aria-label="Kurze Einführung" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.28 } }} style={{ paddingTop: 'calc(var(--top) + 8px)', paddingBottom: 'calc(var(--bot) + 14px)' }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') geh(i + 1); if (e.key === 'ArrowLeft') geh(i - 1); if (e.key === 'Escape') onZu(); }}>
      <div className="flex h-[44px] shrink-0 items-center justify-between px-5"><SprachWahl /><button type="button" onClick={onZu} className="tap h-[44px] pl-4 text-f14 font-medium text-grau">Überspringen</button></div>
      <div ref={box} tabIndex={-1} className="min-h-0 flex-1 overflow-hidden outline-none" data-noswipe="">
        <motion.div className="flex h-full cursor-grab touch-pan-y active:cursor-grabbing" style={{ x, width: w ? w * n : '100%' }} drag="x" dragConstraints={{ left: -(n - 1) * w, right: 0 }} dragElastic={0.16} dragMomentum={false} onDragEnd={ende}>
          {KARTEN.map((k, j) => <Karte key={j} k={k} i={j} x={x} w={w} aktiv={j === i} />)}
        </motion.div>
      </div>
      <div className="shrink-0 px-6 pt-5">
        <div className="flex justify-center gap-2 pb-5" role="group" aria-label={`Karte ${i + 1} von ${n}`}>{KARTEN.map((_, j) => <button key={j} type="button" aria-label={`Karte ${j + 1}`} onClick={() => geh(j)} className="tap grid h-[20px] place-items-center"><motion.span className="block h-[6px] rounded-full" initial={false} animate={{ width: j === i ? 22 : 6, backgroundColor: j === i ? 'rgba(17,17,19,1)' : 'rgba(17,17,19,.2)' }} transition={FEDER} /></button>)}</div>
        <Press onClick={() => (i === n - 1 ? onZu() : geh(i + 1))} className="ink flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{i === n - 1 ? 'Los geht’s' : 'Weiter'}</Press>
      </div>
    </motion.div>
  );
}
