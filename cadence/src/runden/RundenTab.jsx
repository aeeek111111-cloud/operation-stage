/* Ansicht 2 · Runden: jede Woche feste Runden für vier Menschen auf deinem Level. Events und Clubs haben ihren eigenen Bereich. */
import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Loader2, Map as MapIcon, MapPin } from 'lucide-react';
import { sportOf, useNow } from '../core/basis.jsx';
import { SoundEngine, Haptics } from '../core/fx.js';
import { Kopf } from '../ui/Kopf.jsx';
import { Chip, IconBtn, Press, Segmented, useApp } from '../ui/kit.jsx';
import { ClubHub } from '../karte/Clubs.jsx';
import { EventListRow } from '../karte/Einheiten.jsx';
import { KarteSeite } from '../karte/KarteSeite.jsx';
import { useNahe } from '../karte/Nahe.jsx';
import { RundeSheet } from './RundeSheet.jsx';
import { Plaetze } from './teile.jsx';
import { LEVEL, standText, tagText, uhrText, uhrVon, wannRunde } from './runden.ts';
import { EventsTeil } from '../events/EventsTeil.jsx';
import { EventImport } from '../events/EventImport.jsx';
import { SportEventSheet } from '../events/SportEventSheet.jsx';
import { useSportEvents } from '../events/useSportEvents.js';

function OffeneRunde({ r }) {
  const { runden } = useApp(); const [busy, setBusy] = useState(false); const S = sportOf(r.sport);
  const nimm = async () => { setBusy(true); const ok = await runden.nimm(r.id); setBusy(false); if (ok) { SoundEngine.impact(); Haptics.impact(); } };
  return (
    <motion.article layout="position" className="card rounded-[30px] p-5" aria-label={`${tagText(r.start)}, ${uhrText(r.start)}: ${r.title}`}>
      <h3 className="serif tnum text-f34 leading-none">{tagText(r.start)}<span className="ml-2 text-grau">{uhrText(r.start)}</span></h3>
      <p className="mt-2.5 flex items-center gap-2 text-f16"><S.icon size={18} className="shrink-0 text-graphit" /> {r.title}</p>
      <div className="mt-5 flex items-center justify-between gap-3"><Plaetze r={r} /><span className="text-right text-f14 leading-tight text-grau"><span className="block font-medium text-obsidian">{standText(r)}</span>{r.level == null ? '' : r.level === runden.level ? 'Dein Level' : LEVEL[r.level]}</span></div>
      <Press disabled={busy} onClick={nimm} className="ink mt-5 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Platz sichern'}</Press>
    </motion.article>
  );
}
/** Termine, bei denen noch niemand sitzt, stehen gesammelt in einer Karte. */
function FreieTermine({ l }) {
  const { runden } = useApp(); const [busy, setBusy] = useState(null);
  const nimm = async (id) => { setBusy(id); const ok = await runden.nimm(id); setBusy(null); if (ok) { SoundEngine.impact(); Haptics.impact(); } };
  return (
    <motion.article layout="position" className="card rounded-[28px] px-5 pb-2 pt-5" aria-label="Freie Termine">
      <h3 className="serif text-f24 leading-tight">Such dir einen Termin aus.</h3><p className="mt-1 text-f14 text-grau">Andere aus deiner Stadt können dazukommen.</p>
      <ul className="mt-3">{l.map((r) => { const S = sportOf(r.sport); return (
        <li key={r.id} className="flex min-h-[68px] items-center gap-3 border-t hair"><S.icon size={20} className="shrink-0 text-graphit" /><span className="min-w-0 flex-1"><span className="tnum block text-f16 font-medium">{tagText(r.start)} {uhrText(r.start)}</span><span className="block truncate text-f14 text-grau">{r.title}</span></span>
          <Press disabled={!!busy} onClick={() => nimm(r.id)} aria-label={`${tagText(r.start)}, ${uhrText(r.start)}: Platz sichern`} className="soft flex h-[40px] shrink-0 items-center rounded-full px-4 text-f14 font-semibold">{busy === r.id ? <Loader2 size={16} className="spin" /> : 'Bin dabei'}</Press></li>); })}</ul>
    </motion.article>
  );
}
/** Eine Zeile für eine Runde, in der du sitzt. Auch auf „Heute“. */
export function MeineRunde({ r, onClick }) {
  const wahl = r.stand === 'vorbei';
  return (
    <button type="button" onClick={onClick} className="tap card flex w-full items-center gap-4 rounded-[28px] p-5 text-left" aria-label={`${wannRunde(r)}: ${r.title}`}>
      <span className="min-w-0 flex-1"><span className="serif tnum block truncate text-f24 leading-tight">{wahl ? 'Wen willst du wiedersehen?' : <>{tagText(r.start)} <span className="text-grau">{uhrVon(r)}</span></>}</span><span className="mt-0.5 block truncate text-f14 text-grau">{r.fragen ? <span className="font-medium text-obsidian">Kommst du? Bitte bestätigen</span> : wahl ? `${r.title}, ${tagText(r.start)}` : !r.dabei ? 'Platz verfallen, nicht bestätigt' : `${r.title} · ${standText(r)}`}</span></span>
      {r.fragen ? <span className="h-[10px] w-[10px] rounded-full bg-obsidian" /> : <ChevronRight size={18} className="shrink-0 text-nebel" />}
    </button>
  );
}
/** Was gerade zählt: kommende Plätze und Runden, nach denen du noch wählen kannst */
export const wichtig = (l, now = Date.now()) => l.filter((r) => (r.stand === 'vorbei' ? r.dabei && r.leute.some((p) => !p.ich && !p.gast) : now < r.start + r.dur * 60000));

export function RundenTab({ active }) {
  const { runden, stunden, openEvent, openRunde, openProfil } = useApp(); const now = useNow(60000); const [karte, setKarte] = useState(null); const ev = useSportEvents(active); const [offen, setOffen] = useState(null); const [imp, setImp] = useState(false); const { nah } = useNahe(active); const meine = wichtig(runden.meine, now);
  const [teil, setTeil] = useState('runden'); const wo = useRef('nah'); const rolle = useRef(null); const zeig = (v) => { setTeil(v); if (rolle.current) rolle.current.scrollTop = 0; };
  return (
    <div className="absolute inset-0">
      <div ref={rolle} className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 124px)' }} aria-hidden={!!karte}>
        <Kopf titel="Runden"><IconBtn label="Karte öffnen" onClick={() => setKarte(teil === 'events' ? { bereich: wo.current } : {})}><MapIcon size={19} /></IconBtn></Kopf>
        <div className="px-4 pt-3"><Segmented value={teil} onChange={zeig} label="Bereich" options={[{ value: 'runden', label: 'Runden' }, { value: 'events', label: 'Events' }, { value: 'clubs', label: 'Clubs' }]} /></div>
        {teil === 'runden' && <>
          <p className="px-5 pt-4 text-f14 text-grau">Vier Leute, ein Termin{runden.stadt ? ` · ${runden.stadt}` : ''}</p>
          {stunden.prefs.gender === 'w' && <div className="flex gap-2 px-4 pt-3" role="group" aria-label="Welche Runden?"><Chip small active={!runden.frauen} onClick={() => runden.setFrauen(false)}>Alle</Chip><Chip small active={runden.frauen} onClick={() => runden.setFrauen(true)}>Nur Frauen</Chip></div>}
          {meine.length > 0 && <section className="mt-4 flex flex-col gap-3 px-4" aria-label="Deine Runden">{meine.map((r) => <MeineRunde key={r.id} r={r} onClick={() => openRunde(r.id)} />)}</section>}
          <section className="mt-4 flex flex-col gap-3 px-4" aria-label="Offene Runden">
            {!runden.bereit ? <div className="grid h-[40vh] place-items-center text-grau"><Loader2 size={22} className="spin" /></div>
              : runden.fehlt ? <div className="card rounded-[28px] p-6"><p className="serif text-f24 leading-tight">Gleich geht es los.</p><p className="mt-2 text-f14 text-grau">Dafür fehlt noch das Datenbank-Update.</p></div>
                : runden.ortFehlt ? <button type="button" onClick={() => openProfil('ich')} className="tap card flex items-center gap-4 rounded-[28px] p-5 text-left"><MapPin size={20} /><span className="flex-1 text-f16 font-medium">Trag deine Stadt ein, dann siehst du deine Runden</span><ChevronRight size={18} className="text-nebel" /></button>
                  : <><AnimatePresence initial={false}>{runden.offen.filter((r) => r.n > 0).map((r) => <OffeneRunde key={r.id} r={r} />)}</AnimatePresence>{runden.offen.some((r) => !(r.n > 0)) && <FreieTermine l={runden.offen.filter((r) => !(r.n > 0))} />}</>}
          </section>
          {nah.length > 0 && <section className="mt-9 px-4"><h2 className="serif px-1 pb-3 text-f24">Offene Treffen</h2><div className="flex flex-col gap-2.5">{nah.slice(0, 5).map((ev) => <EventListRow key={ev.id} ev={ev} onOpen={() => openEvent(ev)} />)}</div></section>}
        </>}
        {teil === 'events' && <EventsTeil ev={ev} onOpen={(e) => setOffen(e.id)} onBereich={(b) => { wo.current = b; }} onImport={() => setImp(true)} />}
        {teil === 'clubs' && <ClubHub />}
      </div>
      <AnimatePresence>{karte && <KarteSeite key="karte" ev={ev} ziel={karte} onEvent={setOffen} onClose={() => setKarte(null)} />}</AnimatePresence>
      <SportEventSheet e={(offen && ev.alle.find((x) => x.id === offen)) || null} ev={ev} onClose={() => setOffen(null)} />
      <EventImport open={imp} ev={ev} onClose={() => setImp(false)} onFertig={(e) => { setKarte({ event: e }); }} />
    </div>
  );
}
export function RundeEbene({ id, onClose }) { const { runden } = useApp(); return <RundeSheet r={(id && runden.meine.find((r) => r.id === id)) || null} onClose={onClose} />; }
