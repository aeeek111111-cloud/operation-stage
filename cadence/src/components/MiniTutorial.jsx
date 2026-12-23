/* Vier Karten, einmal beim ersten Start. Wischen, tippen oder überspringen. Im Profil jederzeit wieder da. */
import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { Dumbbell, Footprints, MapPin, Swords, Watch, Zap } from 'lucide-react';
import { de } from '../core/basis.jsx';
import { Haptics } from '../core/fx.js';
import { PactBogen } from './stage/PactBogen.jsx';
import { Press, Switch } from '../ui/kit.jsx';
import { SprachWahl } from '../ui/SprachWahl.jsx';

const FEDER = { type: 'spring', stiffness: 260, damping: 30, mass: 0.9 };
const Pille = ({ children, className = '' }) => <span className={`flex aspect-square w-full min-w-0 max-w-[58px] items-center justify-center rounded-full ${className}`}>{children}</span>;

/* Zu jeder Karte ein stilles Bild statt noch mehr Text */
const Wer = () => <div className="flex w-full items-center justify-center gap-3" aria-hidden="true"><Pille className="soft"><Dumbbell size={23} /></Pille><Pille className="soft"><Footprints size={23} /></Pille><Pille className="ink"><Zap size={23} /></Pille><Pille className="soft"><Swords size={23} /></Pille><Pille className="soft"><Watch size={23} /></Pille></div>;
const Was = () => (
  <div className="flex items-end gap-5" aria-hidden="true">
    <p className="serif tnum text-f48 leading-none">{de(6.4)}<span className="text-f24 text-nebel"> / 10</span></p>
    <span className="ink mb-1 flex h-[38px] items-center gap-1.5 rounded-full px-3.5 text-f14 font-semibold"><MapPin size={16} /> HYROX</span>
  </div>
);
const BEISPIEL = { id: 'tour', einsatz: 'Matcha', ziel: 4, leute: [{ id: 'e', name: 'Eric', n: 3 }, { id: 'd', name: 'Du', ich: true, n: 2 }, { id: 'c', name: 'Ceylin', n: 1 }] };
/** Dieselbe Skulptur wie auf „Heute“, nur kleiner */
const Anders = ({ aktiv }) => <div className="pointer-events-none w-full max-w-[330px]" aria-hidden="true"><p className="serif text-center text-f28 font-medium leading-none">Matcha</p><PactBogen p={BEISPIEL} laeuft k={0.74} W={330} aktiv={aktiv} onAuf={() => {}} /></div>;
function Dating() {
  const [an, setAn] = useState(false);
  return <div className="card rim flex w-full max-w-[300px] items-center justify-between rounded-[24px] px-5 py-4"><span><span className="serif block text-f24 leading-none">Date</span><span className="mt-1 block text-f12 text-grau">{an ? 'an, wenn du willst' : 'aus'}</span></span><Switch on={an} onChange={(v) => { Haptics.tap(); setAn(v); }} label="Date ausprobieren" /></div>;
}
const KARTEN = [
  { bild: Wer, titel: 'Für alle, die wirklich durchziehen.', text: 'Gym, Laufen, HYROX, Tennis und mehr. Mit oder ohne Sportuhr.' },
  { bild: Was, titel: 'Misst genau. Bewertet ehrlich.', text: 'Tracking übers Handy, nach jeder Einheit eine strenge Note von 0 bis 10. Dazu echte Sport-Events weltweit auf deiner Karte.' },
  { bild: Anders, titel: 'Kein Feed. Kein leeres Swipen.', text: 'Pacts mit Freunden, ein anonymer 7-Tage-Rivale, Runden zu viert. Und Tap-In für echte Treffen.' },
  { bild: Dating, titel: 'Sport zuerst. Dating nur, wenn du willst.', text: 'Date bleibt aus, bis du es einschaltest. Dann gibt es echte Workout-Dates statt endloser „Hey“-Chats.' },
];

function Karte({ k, i, x, w, aktiv }) {
  const p = useTransform(x, (v) => (w ? i - v / w : 0)); const bildX = useTransform(p, [-1, 0, 1], [-40, 0, 40]); const op = useTransform(p, [-0.8, 0, 0.8], [0, 1, 0]); const Bild = k.bild;
  return (
    <section className="flex h-full w-full min-w-full shrink-0 snap-center snap-always flex-col justify-end overflow-hidden px-6" aria-hidden={!aktiv} inert={aktiv ? undefined : ''}>
      <motion.div className="flex min-h-0 w-full flex-1 items-center justify-center" style={{ x: bildX, opacity: op }}><Bild aktiv={aktiv} /></motion.div>
      <motion.div className="w-full" style={{ opacity: op }}><h2 className="serif min-h-[84px] text-f34 leading-[1.04] [overflow-wrap:break-word]">{k.titel}</h2><p className="mt-3 min-h-[92px] text-f16 leading-snug text-graphit">{k.text}</p></motion.div>
    </section>
  );
}
/* Gewischt wird mit dem Rollen des Browsers. Es rastet immer genau auf einer Karte ein, in jeder Sprache und Breite. */
export function MiniTutorial({ onZu }) {
  const [i, setI] = useState(0); const [w, setW] = useState(0); const box = useRef(null); const x = useMotionValue(0); const still = useReducedMotion(); const n = KARTEN.length; const jetzt = useRef(0); jetzt.current = i;
  useEffect(() => { const el = box.current; if (!el) return undefined; const mass = () => { setW(el.clientWidth); el.scrollLeft = jetzt.current * el.clientWidth; }; mass(); const ro = new ResizeObserver(mass); ro.observe(el); el.focus({ preventScroll: true }); return () => ro.disconnect(); }, []);
  const rollt = (e) => { const el = e.currentTarget; if (!el.clientWidth) return; x.set(el.scrollLeft); const k = Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / el.clientWidth))); if (k !== jetzt.current) { jetzt.current = k; Haptics.tap(); setI(k); } };
  const geh = (k) => { const el = box.current; const z = Math.max(0, Math.min(n - 1, k)); if (el) el.scrollTo({ left: z * el.clientWidth, behavior: still ? 'auto' : 'smooth' }); };
  return (
    <motion.div className="absolute inset-0 z-[1010] flex flex-col bg-papier outline-none" role="dialog" aria-modal="true" aria-label="Kurze Einführung" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.28 } }} style={{ paddingTop: 'calc(var(--top) + 8px)', paddingBottom: 'calc(var(--bot) + 14px)' }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') geh(i + 1); if (e.key === 'ArrowLeft') geh(i - 1); if (e.key === 'Escape') onZu(); }}>
      <div className="flex h-[44px] shrink-0 items-center justify-between px-5"><SprachWahl /><button type="button" onClick={onZu} className="tap h-[44px] pl-4 text-f14 font-medium text-grau">Überspringen</button></div>
      <div ref={box} tabIndex={-1} onScroll={rollt} className="noscroll flex min-h-0 w-full flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain outline-none" data-noswipe="">
        {KARTEN.map((k, j) => <Karte key={j} k={k} i={j} x={x} w={w} aktiv={j === i} />)}
      </div>
      <div className="shrink-0 px-6 pt-5">
        <div className="flex justify-center gap-2 pb-5" role="group" aria-label={`Karte ${i + 1} von ${n}`}>{KARTEN.map((_, j) => <button key={j} type="button" aria-label={`Karte ${j + 1}`} onClick={() => geh(j)} className="tap grid h-[20px] place-items-center"><motion.span className="block h-[6px] rounded-full" initial={false} animate={{ width: j === i ? 22 : 6, backgroundColor: j === i ? 'rgba(17,17,19,1)' : 'rgba(17,17,19,.2)' }} transition={FEDER} /></button>)}</div>
        <Press onClick={() => (i === n - 1 ? onZu() : geh(i + 1))} className="ink rauch flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{i === n - 1 ? 'Los geht’s' : 'Weiter'}</Press>
      </div>
    </motion.div>
  );
}
