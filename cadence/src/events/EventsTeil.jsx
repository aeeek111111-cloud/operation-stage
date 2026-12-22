/* Echte Sport-Events unter den Runden: in deiner Nähe, in deinem Land, weltweit */
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, Map as MapIcon, MapPin, Plus } from 'lucide-react';
import { EASE, fmtDist, sportOf } from '../core/basis.jsx';
import { t } from '../lib/i18n.js';
import { landName, ordne, ort, sportarten, tagMonatKurz } from '../lib/globalEvents.js';
import { Chip, IconBtn, Press, Segmented } from '../ui/kit.jsx';

export function EventZeile({ e, onOpen }) {
  const d = tagMonatKurz(e); const S = sportOf(e.sport);
  return (
    <button type="button" onClick={() => onOpen(e)} className="tap flex w-full items-center gap-4 border-t hair py-3.5 text-left first:border-t-0">
      <span className="w-[44px] shrink-0 text-center">{e.spot ? <MapPin size={21} className="mx-auto text-graphit" /> : <><span className="serif tnum block text-f24 leading-none">{e.tbc ? '–' : d.tag}</span><span className="mt-0.5 block text-f12 text-grau">{d.monat}</span></>}</span>
      <span className="min-w-0 flex-1"><span className="serif block truncate text-f18 leading-tight" translate="no">{e.title}</span><span className="mt-0.5 flex items-center gap-1.5 text-f14 text-grau"><S.icon size={13} className="shrink-0" /><span className="truncate">{e.weg != null && e.weg < 400 ? `${t(e.stadt)} · ${fmtDist(e.weg)}` : ort(e)}</span></span></span>
      {e.dabei ? <span className="flex shrink-0 items-center gap-1 text-f12 font-semibold text-gruen"><Check size={14} /> Dabei</span> : e.n > 0 && <span className="tnum shrink-0 text-f12 text-grau">{e.n} dabei</span>}
    </button>
  );
}
export function EventsTeil({ ev, onOpen, onKarte, onImport }) {
  const nah = useMemo(() => ordne(ev.alle, { bereich: 'nah', hier: ev.hier, land: ev.land }), [ev.alle, ev.hier, ev.land]);
  const [wahlB, setBereich] = useState(null); const bereich = wahlB || (nah.termine.length ? 'nah' : 'land'); const [sport, setSport] = useState('all'); const [mehr, setMehr] = useState(5);
  const imBereich = useMemo(() => ordne(ev.alle, { bereich, hier: ev.hier, land: ev.land }), [ev.alle, ev.hier, ev.land, bereich]); const arten = sportarten(imBereich.termine);
  const l = useMemo(() => ordne(ev.alle, { bereich, hier: ev.hier, land: ev.land, sport: arten.includes(sport) ? sport : 'all' }), [ev.alle, ev.hier, ev.land, bereich, sport, arten.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const rest = l.termine.length - mehr; const setze = (b) => { setBereich(b); setMehr(5); };
  return (
    <section className="mt-10 px-4" aria-label="Sport-Events">
      <div className="flex items-end justify-between px-1 pb-3"><h2 className="serif text-f24 leading-none">Events</h2><span className="flex gap-2"><IconBtn label="Events auf der Karte" onClick={() => onKarte(bereich)}><MapIcon size={18} /></IconBtn><IconBtn label="Event oder Post eintragen" onClick={onImport}><Plus size={20} /></IconBtn></span></div>
      <Segmented small value={bereich} onChange={setze} label="Wo?" options={[{ value: 'nah', label: 'In deiner Nähe' }, { value: 'land', label: landName(ev.land) }, { value: 'welt', label: 'Weltweit' }]} />
      {arten.length > 1 && <div className="noscroll -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">{['all', ...arten].map((a) => <Chip key={a} small active={(arten.includes(sport) ? sport : 'all') === a} onClick={() => { setSport(a); setMehr(5); }}>{a === 'all' ? 'Alle' : a === 'hybrid' ? 'HYROX' : sportOf(a).short}</Chip>)}</div>}
      {!ev.bereit ? <div className="grid h-[180px] place-items-center text-grau"><Loader2 size={20} className="spin" /></div> : ev.fehlt ? <p className="px-1 py-6 text-f14 text-grau">Dafür fehlt noch das Datenbank-Update.</p> : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${bereich}${sport}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: EASE }} className="mt-2 px-1">
            {l.termine.slice(0, mehr).map((e) => <EventZeile key={e.id} e={e} onOpen={onOpen} />)}
            {!l.termine.length && <p className="py-6 text-f14 text-grau">{bereich === 'nah' ? 'Gerade nichts im Umkreis von 120 km.' : 'Gerade nichts eingetragen.'}</p>}
            {rest > 0 && <button type="button" onClick={() => setMehr((n) => n + 20)} className="tap h-[48px] w-full text-f14 font-medium text-grau">{rest} weitere anzeigen</button>}
            {l.orte.length > 0 && <><p className="mt-5 text-f14 font-semibold">Treffpunkte</p>{l.orte.slice(0, 8).map((e) => <EventZeile key={e.id} e={e} onOpen={onOpen} />)}</>}
          </motion.div>
        </AnimatePresence>
      )}
      <Press onClick={onImport} className="soft mx-auto mt-3 flex h-[46px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><Plus size={16} /> Post importieren</Press>
    </section>
  );
}
