/* Die ersten Minuten: Du tippst an, wann du trainiert hast, und deine Woche füllt sich. Noch ohne Konto. */
import { wahl } from '../lib/i18n.js';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ChevronLeft, Swords, UserPlus, Users } from 'lucide-react';
import { EASE, WD, tagNr, mitTag } from '../core/basis.jsx';
import { SoundEngine, fx } from '../core/fx.js';
import { schritt } from '../core/melder.js';
import { IconBtn, Press, Wordmark } from '../ui/kit.jsx';
import { WortWahl } from '../ui/WortWahl.jsx';
import { cleanUsername } from '../profil/Einstellungen.jsx';
import { vorabAus } from './einheiten.ts';

const TEXTE = ['Tippe die Tage an, an denen du trainiert hast.', 'Ein Workout. Ein Anfang.', 'Zwei. Da entsteht ein Muster.', 'Drei. Das ist ein Rhythmus.', 'Vier. Das ist ein starker Takt.', 'Fünf. Kräftiger Takt.', 'Sechs. Vergiss die Pausen nicht.', 'Sieben von sieben. Auch Ruhe gehört dazu.'];

/** Sieben Röhren für sieben Tage */
function Woche({ voll }) {
  const still = useReducedMotion();
  return <div className="grid h-full max-h-[300px] w-full grid-cols-7 gap-1.5" aria-hidden="true">{voll.map((an, i) => <div key={i} className="roehre steh"><motion.i className="ich" initial={false} animate={{ height: an ? '100%' : '0%' }} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 130, damping: 14, delay: an ? i * 0.012 : 0 }} /></div>)}</div>;
}
/** Wer über einen Link kommt (Freund, Duell, Club), liest hier schon, worum es geht. Geöffnet wird die Einladung gleich nach dem Anmelden. */
function wartet() {
  try {
    const sp = new URLSearchParams(location.search); const wer = cleanUsername(sp.get('add') || '');
    if (wer) return { I: UserPlus, text: `@${wer} möchte dein Freund sein` };
    if (sp.get('duel') || localStorage.getItem('cadence.v2.duel')) return { I: Swords, text: 'Du wurdest herausgefordert' };
    if (sp.get('club')) return { I: Users, text: 'Du bist in einen Club eingeladen' };
  } catch { /* ohne Speicher */ } return null;
}
export function TaktStart({ onDone, onLogin }) {
  const [einladung] = useState(wartet);
  const [akt, setAkt] = useState(0); const [tage, setTage] = useState([]); const [wort, setWort] = useState(3);
  useEffect(() => schritt('start'), []); const vorab = useMemo(() => vorabAus(tage), [tage]);
  const heute = new Date();
  const tippe = (vor) => { SoundEngine.unlock(); fx.tick(); setTage((t) => (t.includes(vor) ? t.filter((x) => x !== vor) : [...t, vor])); };
  const weiter = () => { SoundEngine.unlock(); if (!akt) { schritt('probe'); setAkt(1); setWort((w) => Math.max(w, Math.min(7, tage.length || 3))); return; } schritt('ziel'); onDone({ vorab, wort }); };
  return (
    <div className="ambient absolute inset-0 flex flex-col overflow-hidden" style={{ paddingTop: 'calc(var(--top) + 6px)', paddingBottom: 'calc(var(--bot) + 14px)' }}>
      <div className="flex h-[40px] shrink-0 items-center px-5">
        {akt ? <IconBtn label="Zurück" onClick={() => setAkt(0)} size={36} tone="card"><ChevronLeft size={19} /></IconBtn> : <Wordmark height={14} ziel />}
        <button type="button" onClick={onLogin} className="tap ml-auto h-[40px] pl-3 text-f14 font-medium text-grau">Ich habe schon ein Konto</button>
      </div>
      {einladung && <div className="soft mx-5 mt-3 flex shrink-0 items-center gap-3 rounded-[22px] px-4 py-3" data-einladung=""><einladung.I size={20} className="shrink-0" /><span className="min-w-0"><span className="block truncate text-f16 font-semibold">{einladung.text}</span><span className="block text-f14 text-grau">Leg kurz dein Konto an, dann geht es weiter.</span></span></div>}
      <div className="flex min-h-0 flex-1 items-end px-5 pb-6 pt-6"><Woche voll={[6, 5, 4, 3, 2, 1, 0].map((v, i) => (akt ? i < wort : tage.includes(v)))} /></div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={akt} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: EASE }} className="shrink-0 px-5">
          <h1 className="serif max-w-[300px] text-f34 leading-[1.02]">{akt ? 'Wie oft willst du wirklich?' : 'Wann hast du zuletzt trainiert?'}</h1>
          <p className="mt-2 min-h-[42px] text-f16 leading-snug text-grau" aria-live="polite">{akt ? 'Workouts pro Woche. Jederzeit änderbar.' : TEXTE[tage.length]}</p>
          <div className="mt-4 flex min-h-[64px] flex-col justify-center">
            {akt ? <WortWahl ab={2} value={wort} onChange={setWort} /> : (
              <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Tage mit Training">
                {[6, 5, 4, 3, 2, 1, 0].map((vor) => {
                  const d = new Date(heute); d.setDate(d.getDate() - vor); const an = tage.includes(vor);
                  return (
                    <Press key={vor} aria-pressed={an} aria-label={mitTag(d, tagNr(d))} onClick={() => tippe(vor)} className={`flex h-[64px] flex-col items-center justify-center rounded-[18px] ${an ? 'ink' : 'soft'}`}>
                      <span className={`text-f12 ${an ? 'text-silber' : 'text-grau'}`}>{vor ? WD[d.getDay()] : wahl('Heute', 'Today', 'auj.')}</span><span className="tnum text-f16 font-semibold">{d.getDate()}</span>
                    </Press>
                  );
                })}
              </div>
            )}
          </div>
          <Press onClick={weiter} className="ink rauch mt-5 flex h-[56px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{akt ? 'Das ist mein Ziel' : tage.length ? 'Weiter' : 'Ich fange neu an'} <ArrowRight size={18} /></Press>
          <p className="mt-3 text-center text-f12 text-grau">{akt ? 'Jeder Sport zählt.' : 'Das bleibt auf deinem Handy. Nur du siehst es.'}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
