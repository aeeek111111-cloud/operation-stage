/* Die erste Stunde: gemeinsam einchecken, Handy weg, jeder für sich, gemeinsamer Rückblick. */
import { t } from '../lib/i18n.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarPlus, Check, Loader2, X } from 'lucide-react';
import { EASE, SPORTS, clockStr, countdown, sportOf, useNow } from '../core/basis.jsx';
import { Haptics, SoundEngine, fx } from '../core/fx.js';
import { Chip, IconBtn, LayerCtx, Press, useApp } from '../ui/kit.jsx';
import { OrcaBild } from '../orca/Orca.jsx';
import { Anstrengung } from '../stunde/LiveSheet.jsx';
import { phaseVon, wannDate } from './dates.ts';

const Punkt = ({ da, name }) => <span className={`flex items-center gap-2 text-f16 ${da ? 'text-papier' : 'text-nebel'}`}><span className={`grid h-[26px] w-[26px] place-items-center rounded-full ${da ? 'bg-silber text-obsidian' : 'border border-nebel'}`}>{da && <Check size={14} />}</span>{name}</span>;

export function ErsteStunde({ v, onClose }) {
  const { dates, stunden, profile, openChat, saveToCalendar } = useApp(); const layer = React.useContext(LayerCtx); const now = useNow(1000); const letzte = useRef(v); if (v) letzte.current = v; const x = v || letzte.current;
  const meine = (profile.sports || []).filter((s) => SPORTS[s]); const [sport, setSport] = useState(meine[0] || 'strength'); const [busy, setBusy] = useState(false); const [stop, setStop] = useState(false); const [effort, setEffort] = useState(null); const [weg, setWeg] = useState(false);
  useEffect(() => { if (v) { setStop(false); setEffort(null); setWeg(false); } }, [v && v.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const phase = x ? phaseVon(x, now) : 'vorher'; const warDa = useRef(false);
  useEffect(() => { if (x && x.ichDa && x.andereDa && !warDa.current) { warDa.current = true; SoundEngine.matchPulse(); Haptics.success(); } }, [x]);
  if (!layer) return null; const name = x ? x.mensch.name : ''; const tu = async (f) => { setBusy(true); await f(); setBusy(false); };
  const lauf = x && x.meine && x.meine.laeuft ? Math.max(0, now + stunden.versatz - x.meine.start) / 1000 : 0; const beide = x && x.ichDa && x.andereDa;
  const rolle = useRef(null); useEffect(() => { if (stop && rolle.current) rolle.current.scrollTo({ top: 9999, behavior: 'smooth' }); }, [stop]); // auf kleinen iPhones liegt der Knopf sonst unter dem Rand
  const fertig = () => tu(async () => { const r = await stunden.ende({ effort }); if (r && r.zaehlt) fx.sync(); setStop(false); await dates.lade(false); });
  const Kopf = { vorher: 'Euer Workout-Date', tuer: 'Gleich geht es los', da: beide ? 'Ihr seid beide da.' : 'Du bist da.', laeuft: 'Handy weg.', warten: 'Du bist fertig.', rueckblick: 'Ihr habt es beide durchgezogen.', vorbei: 'Eure Zeit ist vorbei.' }[phase];
  return createPortal(
    <AnimatePresence>
      {v && x && (
        <motion.div key="es" ref={rolle} role="dialog" aria-modal="true" aria-label={`Workout-Date mit ${name}`} className="pointer-events-auto absolute inset-0 z-[60] flex flex-col overflow-y-auto bg-obsidian text-papier" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} transition={{ duration: 0.4, ease: EASE }} style={{ paddingTop: 'calc(var(--top) + 8px)', paddingBottom: 'calc(var(--bot) + 18px)' }}>
          <div className="flex h-[40px] shrink-0 items-center justify-between px-5"><span className="text-f14 text-nebel">{wannDate(x.at)}</span>{phase !== 'laeuft' && <IconBtn label="Schließen" onClick={onClose} size={36} tone="soft" className="!bg-graphit !text-papier"><X size={17} /></IconBtn>}</div>
          <div className="mx-5 mt-2 shrink-0 overflow-hidden rounded-[30px]" style={{ background: 'radial-gradient(90% 80% at 50% 40%, #FBFBFC, #E4E4E9)' }}><div role="img" aria-label={t(`Zwei Orcas nebeneinander: du und ${name}`)} className="flex items-center justify-center" style={{ height: 'min(34vh, 290px)' }}><OrcaBild size={150} className="orca-wiegt" /><OrcaBild size={150} className="orca-wiegt zwei -ml-3" /></div></div>
          <div className="flex flex-1 flex-col px-5 pt-7 text-center">
            <h1 className="serif text-f34 leading-[1.02]">{Kopf}</h1>
            {phase === 'vorher' && <><p className="tnum mt-3 text-f18 font-semibold text-silber">{countdown(x.at - now)}</p><p className="mx-auto mt-3 max-w-[300px] text-f16 leading-snug text-nebel">Jeder in seinem Gym. Ab 30 Minuten vorher checkt ihr hier ein.</p></>}
            {phase === 'tuer' && <p className="mx-auto mt-3 max-w-[300px] text-f16 leading-snug text-nebel">{x.andereDa ? `${name} ist schon da und wartet auf dich.` : `Tippe, wenn du bereit zum Trainieren bist. ${name} macht dasselbe.`}</p>}
            {phase === 'da' && <><div className="mt-6 flex justify-center gap-8"><Punkt da name="Du" /><Punkt da={x.andereDa} name={name} /></div><p className="mx-auto mt-5 max-w-[300px] text-f16 leading-snug text-nebel">{beide ? 'Startet zusammen, dann Handy weg.' : `${name} ist noch unterwegs. Wenn es dauert, fang ruhig an.`}</p>{meine.length > 1 && <div className="mt-5 flex flex-wrap justify-center gap-2">{meine.map((s) => <Chip key={s} active={false} icon={SPORTS[s].icon} onClick={() => setSport(s)} className={sport === s ? '!bg-silber !text-obsidian' : '!bg-graphit !text-papier'}>{SPORTS[s].short}</Chip>)}</div>}</>}
            {phase === 'laeuft' && <><p className="tnum mt-3 text-f24 font-semibold tracking-[-0.03em] text-silber" aria-live="off">{clockStr(lauf)}</p><p className="mx-auto mt-3 max-w-[300px] text-f16 leading-snug text-nebel">{x.andere && x.andere.laeuft ? `${name} trainiert gerade auch.` : x.andere ? `${name} ist schon fertig.` : `${name} hat noch nicht angefangen.`} Die Uhr läuft auch im Dunkeln weiter.</p></>}
            {phase === 'warten' && <p className="mx-auto mt-3 max-w-[300px] text-f16 leading-snug text-nebel">{x.meine.minutes >= 5 ? `${x.meine.minutes} Minuten. ` : 'Das war zu kurz. '}{x.andere && x.andere.laeuft ? `${name} trainiert noch. Euer Rückblick kommt, sobald ihr beide fertig seid.` : `${name} hat diesmal nicht gestartet. Euer Chat öffnet sich trotzdem, spätestens ${wannDate(x.chatAb)}.`}</p>}
            {phase === 'rueckblick' && <div className="mt-6 grid grid-cols-2 gap-3">{[['Du', x.meine], [name, x.andere]].map(([wer, h]) => { const S = sportOf(h.sport); return <div key={wer} className="rounded-[24px] bg-graphit px-4 py-5"><p className="text-f14 text-silber">{wer}</p><p className="tnum mt-1 text-f24 font-bold tracking-[-0.03em]">{h.minutes} min</p><p className="mt-1 text-f14 text-nebel">{S.short}{h.effort ? ` · ${h.effort} von 10` : ''}</p></div>; })}</div>}
            {phase === 'vorbei' && <p className="mx-auto mt-3 max-w-[300px] text-f16 leading-snug text-nebel">{x.chat ? 'Euer Chat ist offen. Verabredet euch einfach neu.' : `Kein Drama. Euer Chat öffnet sich spätestens ${wannDate(x.chatAb)}, dann findet ihr eine neue Zeit.`}</p>}
            <div className="mt-auto pt-8">
              {phase === 'vorher' && <Press onClick={() => saveToCalendar({ id: x.id, title: t(`Workout-Date mit ${name}`), start: x.at, dur: 60, place: '' })} className="flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-papier text-f16 font-semibold text-obsidian"><CalendarPlus size={18} /> In den Kalender</Press>}
              {phase === 'tuer' && <Press disabled={busy} onClick={() => tu(() => dates.hier(x.id))} className="flex h-[58px] w-full items-center justify-center rounded-full bg-papier text-f16 font-semibold text-obsidian">{busy ? <Loader2 size={18} className="spin" /> : 'Ich bin da'}</Press>}
              {phase === 'da' && <Press disabled={busy} onClick={() => tu(async () => { SoundEngine.impact(); Haptics.impact(); await dates.los(x.id, sport); await stunden.lade(); })} className="flex h-[58px] w-full items-center justify-center rounded-full bg-papier text-f16 font-semibold text-obsidian">{busy ? <Loader2 size={18} className="spin" /> : beide ? 'Zusammen starten' : 'Trotzdem anfangen'}</Press>}
              {phase === 'laeuft' && (stop ? <div className="rounded-[26px] bg-papier p-4 text-left text-obsidian"><p className="text-f16 font-semibold">Wie hart war es?</p><div className="mt-3"><Anstrengung value={effort} onChange={setEffort} /></div><Press disabled={busy} onClick={fertig} className="ink rauch mt-4 flex h-[52px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : lauf < 300 ? 'Trotzdem beenden, zählt nicht' : 'Fertig'}</Press><button type="button" onClick={() => setStop(false)} className="tap mt-1 h-[44px] w-full text-f14 font-medium text-grau">Weiter trainieren</button></div>
                : <Press onClick={() => setStop(true)} className="h-[54px] w-full rounded-full bg-graphit text-f16 font-semibold text-papier">Ich bin fertig</Press>)}
              {(phase === 'rueckblick' || ((phase === 'vorbei' || phase === 'warten') && x.chat)) && <Press onClick={() => { dates.gesehenSetzen(x.id); onClose(); setTimeout(() => openChat(x.mensch.id), 420); }} className="h-[56px] w-full rounded-full bg-papier text-f16 font-semibold text-obsidian">{name} schreiben</Press>}
              {['vorher', 'tuer', 'da', 'vorbei'].includes(phase) && <button type="button" onClick={async () => { if (!weg) { setWeg(true); return; } await dates.beende(x.id); onClose(); }} className="tap mt-1 h-[48px] w-full text-f14 font-medium text-nebel">{weg ? 'Wirklich? Damit endet euer Kontakt' : 'Verabredung beenden'}</button>}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>, layer);
}
