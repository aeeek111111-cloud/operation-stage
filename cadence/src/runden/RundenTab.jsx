/* Ansicht 2 · Events und Clubs. Runden mit festen Terminen gibt es nicht mehr. Wer für ein Event Leute sucht, bekommt eine Gruppe, die steht hier oben. */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ChevronRight, Map as MapIcon } from 'lucide-react';
import { useNow } from '../core/basis.jsx';
import { Kopf } from '../ui/Kopf.jsx';
import { IconBtn, Segmented, useApp } from '../ui/kit.jsx';
import { ClubHub } from '../karte/Clubs.jsx';
import { EventListRow } from '../karte/Einheiten.jsx';
import { KarteSeite } from '../karte/KarteSeite.jsx';
import { useNahe } from '../karte/Nahe.jsx';
import { RundeSheet } from './RundeSheet.jsx';
import { standText, tagText, uhrVon, wannRunde } from './runden.ts';
import { EventsTeil } from '../events/EventsTeil.jsx';
import { EventImport } from '../events/EventImport.jsx';
import { SportEventSheet } from '../events/SportEventSheet.jsx';
import { useSportEvents } from '../events/useSportEvents.js';

/** Eine Zeile für eine Runde, in der du sitzt. Auch auf „Heute“. */
export function MeineRunde({ r, onClick }) {
  const wahl = r.stand === 'vorbei';
  return (
    <button type="button" onClick={onClick} className="tap card flex w-full items-center gap-4 rounded-[28px] p-5 text-left" aria-label={`${wannRunde(r)}: ${r.title}`}>
      <span className="min-w-0 flex-1"><span className="serif tnum block truncate text-f24 leading-tight">{wahl ? 'Wen willst du wiedersehen?' : <>{tagText(r.start)} <span className="text-grau">{uhrVon(r)}</span></>}</span><span className="mt-0.5 block truncate text-f14 text-grau">{r.fragen ? <span className="font-medium text-obsidian">Kommst du? Bitte bestätigen</span> : wahl ? `${r.title}, ${tagText(r.start)}` : !r.dabei ? 'Platz verfallen, nicht bestätigt' : `${r.title} · ${r.stand === 'offen' && r.n ? `${r.n} von 4` : standText(r)}`}</span></span>
      {r.fragen ? <span className="h-[10px] w-[10px] rounded-full bg-obsidian" /> : <ChevronRight size={18} className="shrink-0 text-nebel" />}
    </button>
  );
}
/** Was gerade zählt: kommende Plätze und Runden, nach denen du noch wählen kannst */
export const wichtig = (l, now = Date.now()) => l.filter((r) => (r.stand === 'vorbei' ? r.dabei && r.leute.some((p) => !p.ich && !p.gast) : now < r.start + r.dur * 60000));

export function RundenTab({ active }) {
  const { runden, openEvent, openRunde, eventZiel, setEventZiel } = useApp(); const now = useNow(60000); const [karte, setKarte] = useState(null); const ev = useSportEvents(active); const [offen, setOffen] = useState(null); const [imp, setImp] = useState(false); const { nah } = useNahe(active); const meine = wichtig(runden.meine, now);
  const [teil, setTeil] = useState('events'); const wo = useRef('nah'); const rolle = useRef(null); const zeig = (v) => { setTeil(v); if (rolle.current) rolle.current.scrollTop = 0; };
  // Aus einer Einladung im Chat: das Event direkt öffnen, sobald die Liste da ist
  useEffect(() => { if (!eventZiel || !active || !ev.bereit) return; setTeil('events'); if (ev.alle.some((x) => x.id === eventZiel)) setOffen(eventZiel); setEventZiel(null); }, [eventZiel, active, ev.bereit]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="absolute inset-0">
      <div ref={rolle} className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 124px)' }} aria-hidden={!!karte}>
        <Kopf titel="Events"><IconBtn label="Karte öffnen" onClick={() => setKarte(teil === 'events' ? { bereich: wo.current } : {})}><MapIcon size={19} /></IconBtn></Kopf>
        <div className="px-5 pt-3"><Segmented value={teil} onChange={zeig} label="Bereich" options={[{ value: 'events', label: 'Events' }, { value: 'clubs', label: 'Clubs' }]} /></div>
        {teil === 'events' && <>
          {meine.length > 0 && <section className="mt-4 flex flex-col gap-3 px-5" aria-label="Deine Gruppen">{meine.map((r) => <MeineRunde key={r.id} r={r} onClick={() => openRunde(r.id)} />)}</section>}
          <EventsTeil ev={ev} onOpen={(e) => setOffen(e.id)} onBereich={(b) => { wo.current = b; }} onImport={() => setImp(true)} />
          {nah.length > 0 && <section className="mt-9 px-5"><h2 className="serif pb-3 text-f24">Offene Treffen</h2><div className="flex flex-col gap-2.5">{nah.slice(0, 5).map((ev) => <EventListRow key={ev.id} ev={ev} onOpen={() => openEvent(ev)} />)}</div></section>}
        </>}
        {teil === 'clubs' && <ClubHub />}
      </div>
      <AnimatePresence>{karte && <KarteSeite key="karte" ev={ev} ziel={karte} onEvent={setOffen} onClose={() => setKarte(null)} />}</AnimatePresence>
      <SportEventSheet e={(offen && ev.alle.find((x) => x.id === offen)) || null} ev={ev} onClose={() => setOffen(null)} />
      <EventImport open={imp} ev={ev} onClose={() => setImp(false)} onFertig={(e) => { setKarte({ event: e }); }} />
    </div>
  );
}
export function RundeEbene({ id, onClose }) { const { runden } = useApp(); return <RundeSheet r={(id && runden.meine.find((r) => r.id === id)) || null} onClose={onClose} />; }
