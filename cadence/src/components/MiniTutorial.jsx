/* Fünf Karten beim ersten Start: Jede zeigt eine Sache, die Orcaloo besonders macht, und zwar in Bewegung statt in Text. Im Profil jederzeit wieder da. */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { de } from '../core/basis.jsx';
import { Haptics } from '../core/fx.js';
import { Schloss } from '../date/Schloss.jsx';
import { OrcaBild, OrcaWort } from '../orca/Orca.jsx';
import { Murmeln } from './stage/Murmeln.jsx';
import { RivalenWaage } from './stage/RivalenWaage.jsx';
import { Macher } from '../ui/Macher.jsx';
import { Press } from '../ui/kit.jsx';
import { SprachWahl } from '../ui/SprachWahl.jsx';

const FEDER = { type: 'spring', stiffness: 260, damping: 30, mass: 0.9 };
/** Spielt kleine Schritte ab, solange die Karte zu sehen ist. Danach wieder von vorn. */
function useSchritte(aktiv, zeiten) {
  const still = useReducedMotion(); const [s, setS] = useState(0); const letzter = zeiten.length;
  useEffect(() => { if (!aktiv) { setS(0); return undefined; } if (still) { setS(letzter); return undefined; } const t = setTimeout(() => setS(s >= letzter ? 0 : s + 1), s >= letzter ? 3200 : zeiten[s]); return () => clearTimeout(t); }, [aktiv, s, still]); // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}

const Orca = () => <div className="flex flex-col items-center"><OrcaBild size={148} /><OrcaWort x={24} className="mt-5" /></div>;

const LEUTE = [{ id: 'd', name: 'Du', n: 4 }, { id: 'e', name: 'Eric', n: 3 }, { id: 'm', name: 'Mia', n: 1, sub: true }];
const Pact = ({ aktiv }) => <Murmeln leute={LEUTE} ziel={4} wort="Matcha" k={0.74} W={330} aktiv={aktiv} />;
const NOTEN = [[0, 'Nur rumgelegen'], [5.2, 'Locker gelaufen'], [9.1, 'Alles gegeben']];
function Note({ aktiv }) {
  const s = useSchritte(aktiv, [1500, 1700]); const [n, wort] = NOTEN[s];
  return (
    <div className="relative h-[150px] w-full" aria-hidden="true"><AnimatePresence initial={false}>
      <motion.div key={s} className="absolute inset-0 flex flex-col items-center justify-center" initial={{ opacity: 0, y: 26, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -26, scale: 0.92 }} transition={FEDER}>
        <p className="serif tnum text-f72 leading-none">{n ? de(n) : '0'}</p><p className="mt-3 text-f18 text-grau">{wort}</p>
      </motion.div>
    </AnimatePresence></div>
  );
}
/** Sieben Tage im Schnelllauf, dann fällt die Maske */
const WOCHE = [[1, 0, 1], [3, 1, 2], [5, 2, 3], [7, 4, 4]];
function Rivale({ aktiv }) {
  const s = useSchritte(aktiv, [1000, 900, 900, 900]); const [tag, ich, er] = WOCHE[Math.min(s, 3)]; const auf = s > 3;
  return (
    <div className="pointer-events-none flex w-full max-w-[330px] flex-col items-center" aria-hidden="true">
      <p className="tnum text-f14 text-grau">{auf ? 'Enthüllt!' : `Tag ${tag} von 7`}</p>
      <RivalenWaage ich={{ units: ich, word: 4 }} er={{ units: er, word: 4 }} nameEr={auf ? 'Lena' : '???'} k={0.95} W={330} aktiv={aktiv} onAuf={() => {}} />
      <motion.span className="ink rauch mt-1 flex h-[40px] items-center rounded-full px-5 text-f14 font-semibold" initial={false} animate={{ opacity: auf ? 1 : 0, y: auf ? 0 : 8, scale: auf ? 1 : 0.94 }} transition={FEDER}>Verbinden</motion.span>
    </div>
  );
}
function Date1({ aktiv }) { const s = useSchritte(aktiv, [1200]); return <div className="pt-6"><Schloss stufe={s} className="w-[124px]" /></div>; }

const KARTEN = [
  { bild: Orca, titel: 'Keiner trainiert allein.', text: 'Andere Apps zählen Kilometer. Hier zählen Menschen.', macher: true },
  { bild: Pact, titel: 'Trainieren oder zahlen.', text: 'Mach mit Freunden einen Pact. Wer es nicht schafft, gibt den Matcha aus.' },
  { bild: Note, titel: 'Eine ehrliche Note.', text: 'Nach jedem Workout. Null gibt es wirklich.' },
  { bild: Rivale, titel: 'Dein geheimer Gegner.', text: 'Zieht ihr beide 7 Tage durch, wird er enthüllt. Und wenn ihr Lust habt, verbindet ihr euch.' },
  { bild: Date1, titel: 'Erst Sport, dann Date.', text: 'Ein Workout öffnet das Schloss. Aber nur, wenn du willst.' },
];

function Karte({ k, i, x, w, aktiv }) {
  const p = useTransform(x, (v) => (w ? i - v / w : 0)); const bildX = useTransform(p, [-1, 0, 1], [-40, 0, 40]); const op = useTransform(p, [-0.8, 0, 0.8], [0, 1, 0]); const Bild = k.bild;
  return (
    <section className="flex h-full w-full min-w-full shrink-0 snap-center snap-always flex-col justify-end overflow-hidden px-6" aria-hidden={!aktiv} inert={aktiv ? undefined : ''}>
      <motion.div className="flex min-h-0 w-full flex-1 items-center justify-center" style={{ x: bildX, opacity: op }}><Bild aktiv={aktiv} /></motion.div>
      <motion.div className="w-full" style={{ opacity: op }}><h2 className="serif text-center text-f34 leading-[1.04] [overflow-wrap:break-word]">{k.titel}</h2><p className="mx-auto mt-3 min-h-[66px] max-w-[310px] text-center text-f16 leading-snug text-grau">{k.text}</p><div className="flex h-[44px] items-center justify-center">{k.macher && <Macher />}</div></motion.div>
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
    <motion.div className="absolute inset-0 z-[1010] flex flex-col bg-papier outline-none" role="dialog" aria-modal="true" aria-label="Kurze Einführung" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={still ? { opacity: 0, transition: { duration: 0.2 } } : { x: '-100%', transition: { duration: 0.42, ease: [0.32, 0.72, 0, 1] } }} style={{ paddingTop: 'calc(var(--top) + 8px)', paddingBottom: 'calc(var(--bot) + 14px)' }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') geh(i + 1); if (e.key === 'ArrowLeft') geh(i - 1); if (e.key === 'Escape') onZu(); }}>
      <div className="flex h-[44px] shrink-0 items-center justify-between px-5"><SprachWahl /><button type="button" onClick={onZu} className="tap h-[44px] pl-4 text-f14 font-medium text-grau">Überspringen</button></div>
      <div ref={box} tabIndex={-1} onScroll={rollt} className="noscroll flex min-h-0 w-full flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain outline-none" data-noswipe="">
        {KARTEN.map((k, j) => <Karte key={j} k={k} i={j} x={x} w={w} aktiv={j === i} />)}
      </div>
      <div className="shrink-0 px-5 pt-3">
        <div className="flex justify-center gap-2 pb-5" role="group" aria-label={`Karte ${i + 1} von ${n}`}>{KARTEN.map((_, j) => <button key={j} type="button" aria-label={`Karte ${j + 1}`} onClick={() => geh(j)} className="tap grid h-[20px] place-items-center"><motion.span className="block h-[6px] rounded-full" initial={false} animate={{ width: j === i ? 22 : 6, backgroundColor: j === i ? 'rgba(17,17,19,1)' : 'rgba(17,17,19,.2)' }} transition={FEDER} /></button>)}</div>
        <Press onClick={() => (i === n - 1 ? onZu() : geh(i + 1))} className="ink rauch flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{i === n - 1 ? 'Los geht’s' : 'Weiter'}</Press>
      </div>
    </motion.div>
  );
}
