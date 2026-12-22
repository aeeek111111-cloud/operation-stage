/* Die ersten Minuten: Du tippst an, wann du trainiert hast, und das Metronom schlägt sofort in deinem Takt. Noch ohne Konto. */
import { wahl } from '../lib/i18n.js';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import { EASE, WD, tagNr, mitTag } from '../core/basis.jsx';
import { SoundEngine, fx } from '../core/fx.js';
import { Berge } from '../ui/Berge.jsx';
import { IconBtn, Press, Wordmark } from '../ui/kit.jsx';
import { Metronom } from './Metronom.tsx';
import { WortWahl } from './TaktTab.jsx';
import { vorabAus } from './einheiten.ts';
import { nadelVon, taktAus, wortNadel } from './taktMath.ts';

const TEXTE = ['Noch steht es still. Tippe an, wann du zuletzt trainiert hast.', 'Ein Workout. Es beginnt zu schlagen.', 'Zwei. Siehst du den Unterschied?', 'Drei. Das ist ein Rhythmus.', 'Vier. Das ist ein starker Takt.', 'Fünf. Kräftiger Takt.', 'Sechs. Vergiss die Pausen nicht.', 'Sieben von sieben. Auch Ruhe gehört dazu.'];

export function TaktStart({ onDone, onLogin }) {
  const [akt, setAkt] = useState(0); const [tage, setTage] = useState([]); const [wort, setWort] = useState(3);
  const vorab = useMemo(() => vorabAus(tage), [tage]); const takt = useMemo(() => taktAus(vorab), [vorab]);
  const zustand = useMemo(() => ({ eigene: tage.length ? nadelVon(takt.stunden7, takt.proWoche) : { ausschlag: 0.02, dauer: 2.9 }, zweite: akt ? wortNadel(wort) : null }), [takt, tage.length, akt, wort]);
  const heute = new Date();
  const tippe = (vor) => { SoundEngine.unlock(); fx.tick(); setTage((t) => (t.includes(vor) ? t.filter((x) => x !== vor) : [...t, vor])); };
  const weiter = () => { SoundEngine.unlock(); if (!akt) { setAkt(1); setWort((w) => Math.max(w, Math.min(7, tage.length || 3))); return; } onDone({ vorab, wort }); };
  return (
    <div className="auf-bergen ambient absolute inset-0 flex flex-col overflow-hidden" style={{ paddingTop: 'calc(var(--top) + 6px)', paddingBottom: 'calc(var(--bot) + 14px)' }}>
      <Berge basis={0.83} />
      <div className="relative flex h-[40px] shrink-0 items-center px-5">
        {akt ? <IconBtn label="Zurück" onClick={() => setAkt(0)} size={36} tone="card"><ChevronLeft size={19} /></IconBtn> : <Wordmark height={14} />}
        <button type="button" onClick={onLogin} className="tap ml-auto h-[40px] pl-3 text-f14 font-medium text-grau">Ich habe schon ein Konto</button>
      </div>
      <div className="min-h-0 flex-1"><Metronom zustand={zustand} hoehe="100%" label={tage.length ? `Metronom im Takt von ${tage.length} Workouts in 7 Tagen` : 'Metronom, steht still'} /></div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={akt} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: EASE }} className="relative shrink-0 px-5">
          <h1 className="serif text-f40 leading-[1.02]">{akt ? 'Wie oft willst du wirklich?' : 'Wann hast du zuletzt trainiert?'}</h1>
          <p className="mt-2 min-h-[42px] text-f16 leading-snug text-grau" aria-live="polite">{akt ? 'Workouts pro Woche. Jederzeit änderbar.' : TEXTE[tage.length]}</p>
          <div className="mt-4">
            {akt ? <WortWahl value={wort} onChange={setWort} /> : (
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
          <Press onClick={weiter} className="ink mt-5 flex h-[56px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{akt ? 'Das ist mein Ziel' : tage.length ? 'Weiter' : 'Ich fange neu an'} <ArrowRight size={18} /></Press>
          <p className="mt-3 text-center text-f12 text-white">{akt ? 'Jeder Sport zählt, ab 20 Minuten.' : 'Das bleibt auf deinem Handy. Nur du siehst es.'}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
