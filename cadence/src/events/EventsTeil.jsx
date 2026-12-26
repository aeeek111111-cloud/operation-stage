/* Echte Sport-Events unter den Runden: in deiner Nähe, in deinem Land, weltweit */
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Globe, Loader2, MapPin, Plus } from 'lucide-react';
import { EASE, fmtDist, sportOf } from '../core/basis.jsx';
import { t } from '../lib/i18n.js';
import { EVENT_FILTER, landName, ordne, ort, tagMonatKurz } from '../lib/globalEvents.js';
import { Chip, Press, Segmented } from '../ui/kit.jsx';
import { Reihe } from '../ui/Reihe.jsx';

/** Ausgeblendet, bis das Lesen von Posts verlässlich klappt. Der Rest (EventImport.jsx, Server-Funktion) bleibt liegen. */
const POST_IMPORT = false;
export function EventZeile({ e, onOpen }) {
  const d = tagMonatKurz(e); const S = sportOf(e.sport);
  return (
    <button type="button" onClick={() => onOpen(e)} className="tap flex w-full items-center gap-4 border-t hair py-3.5 text-left first:border-t-0">
      <span className="w-[44px] shrink-0 text-center">{e.spot ? <MapPin size={21} className="mx-auto text-graphit" /> : <><span className="serif tnum block text-f24 leading-none">{e.tbc ? '–' : d.tag}</span><span className="mt-0.5 block text-f12 text-grau">{d.monat}</span></>}</span>
      <span className="min-w-0 flex-1"><span className="serif line-clamp-2 text-f18 leading-tight" translate="no">{e.title}</span><span className="mt-0.5 flex items-center gap-1.5 text-f14 text-grau"><S.icon size={13} className="shrink-0" /><span className="truncate">{e.weg != null && e.weg < 400 ? `${t(e.stadt)} · ${fmtDist(e.weg)}` : ort(e)}</span>{(e.dabei || e.n > 0) && <span aria-hidden="true" className="shrink-0">·</span>}{e.dabei ? <span className="flex shrink-0 items-center gap-1 font-semibold text-obsidian"><Check size={14} /> Dabei</span> : e.n > 0 && <span className="tnum shrink-0">{e.n} dabei</span>}</span></span>
    </button>
  );
}
export function EventsTeil({ ev, onOpen, onBereich, onImport }) {
  const wo = { hier: ev.hier, land: ev.land }; const nah = useMemo(() => ordne(ev.alle, { bereich: 'nah', ...wo }), [ev.alle, ev.hier, ev.land]); // eslint-disable-line react-hooks/exhaustive-deps
  const [wahlB, setBereich] = useState(null); const bereich = wahlB || (!ev.bereit || nah.termine.length ? 'nah' : 'land'); const [sport, setSport] = useState('all'); const [mehr, setMehr] = useState(5);
  const l = useMemo(() => ordne(ev.alle, { bereich, sport, ...wo }), [ev.alle, ev.hier, ev.land, bereich, sport]); // eslint-disable-line react-hooks/exhaustive-deps
  const welt = useMemo(() => (l.termine.length || bereich === 'welt' ? null : ordne(ev.alle, { bereich: 'welt', sport, ...wo }).termine), [l, ev.alle, sport, bereich]); // eslint-disable-line react-hooks/exhaustive-deps
  const rest = l.termine.length - mehr; const setze = (b) => { setBereich(b); setMehr(5); }; const name = EVENT_FILTER.find(([id]) => id === sport)[1];
  useEffect(() => { onBereich(bereich); }, [bereich]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="mt-4 px-5" aria-label="Sport-Events">
      <Segmented small value={bereich} onChange={setze} label="Wo?" options={[{ value: 'nah', label: 'In deiner Nähe' }, { value: 'land', label: landName(ev.land) }, { value: 'welt', label: 'Weltweit' }]} />
      <div className="mt-3"><Reihe role="group" aria-label="Sportart">{EVENT_FILTER.map(([id, n]) => <Chip key={id} small active={sport === id} onClick={() => { setSport(id); setMehr(5); }}>{n}</Chip>)}</Reihe></div>
      {!ev.bereit ? <div className="grid h-[180px] place-items-center text-grau"><Loader2 size={20} className="spin" /></div> : ev.fehlt ? <p className="py-6 text-f14 text-grau">Events laden gerade nicht. Schau später noch mal rein.</p> : (
        // Bewusst ohne AnimatePresence: In Safari blieb die alte Liste sonst unter dem neuen Filter stehen
        <motion.div key={`${bereich}|${sport}`} data-events={`${bereich}|${sport}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: EASE }} className="mt-2">
          {l.termine.slice(0, mehr).map((e) => <EventZeile key={e.id} e={e} onOpen={onOpen} />)}
          {!l.termine.length && (
            <div className="py-9 text-center" data-leer="">
              <p className="serif text-f24 leading-[1.15]">{sport === 'all' ? 'Gerade nichts geplant.' : `Gerade kein ${name}.`}</p>
              <p className="mt-1.5 text-f14 text-grau">{bereich === 'nah' ? 'Im Umkreis von 120 km ist noch nichts eingetragen.' : bereich === 'land' ? `In ${landName(ev.land)} ist noch nichts eingetragen.` : 'Weltweit ist noch nichts eingetragen.'}</p>
              {welt && welt.length > 0 && <Press onClick={() => setze('welt')} className="soft klar mx-auto mt-5 flex h-[48px] items-center gap-2 rounded-full px-6 text-f16 font-semibold"><Globe size={17} /> Weltweit ansehen · {welt.length}</Press>}
            </div>
          )}
          {rest > 0 && <button type="button" onClick={() => setMehr((n) => n + 20)} className="tap h-[48px] w-full text-f14 font-medium text-grau">{rest} weitere anzeigen</button>}
          {l.orte.length > 0 && <><p className="mt-5 text-f14 font-semibold">Treffpunkte</p>{l.orte.slice(0, 8).map((e) => <EventZeile key={e.id} e={e} onOpen={onOpen} />)}</>}
        </motion.div>
      )}
      {POST_IMPORT && <Press onClick={onImport} className="soft mx-auto mt-3 flex h-[46px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><Plus size={16} /> Post importieren</Press>}
    </section>
  );
}
