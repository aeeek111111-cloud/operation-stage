/* Die Karte als eigene Seite über den Runden: Clubs und Einheiten suchen, einen Treffpunkt setzen. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Info, List, Loader2, LocateFixed, Map as MapIcon, MapPin, Navigation, Plus, Search, X } from 'lucide-react';
import { EASE, haversine, norm, spring } from '../core/basis.jsx';
import { Haptics } from '../core/fx.js';
import { Geo, SANDBOXED } from '../core/geo.js';
import { Chip, IconBtn, Press, useApp } from '../ui/kit.jsx';
import { useWaerme } from '../ui/Standort.jsx';
import { Reihe } from '../ui/Reihe.jsx';
import { ordne, tagMonatKurz, wann } from '../lib/globalEvents.js';
import { EinheitAnlegen, useNahe } from './Nahe.jsx';
import { LeafletMap, MAP_FILTERS, PreviewCard, matchFilter } from './Karte.jsx';

export function KarteSeite({ onClose, ev: sport, ziel = {}, onEvent }) {
  const { openEvent, notify, origin, setOrigin, home, hub } = useApp(); const { alle, hier } = useNahe();
  const [filter, setFilter] = useState(ziel.bereich ? 'ev' : 'all'); const [sel, setSel] = useState(null); const [status, setStatus] = useState('loading'); const [draft, setDraft] = useState(false); const [createAt, setCreateAt] = useState(null);
  const [q, setQ] = useState(''); const [suche, setSuche] = useState(false); const [results, setResults] = useState(null); const [searching, setSearching] = useState(false); const api = useRef(null); const fl = useRef(filter); fl.current = filter;
  // Standort einmalig anfragen; sonst Wohnort (nach spätestens 4 s)
  const locate = useCallback(async (fly) => {
    if (fly) { setQ(''); setResults(null); } // sonst steht oben noch die gesuchte Stadt
    try { const pos = await Geo.locate(4000); setOrigin({ pos: { lat: pos.lat, lng: pos.lng }, approx: false, asked: true }); if (api.current) api.current.flyTo(pos, 14); } catch {
      setOrigin((o) => ({ ...o, approx: !o.pos || o.approx, asked: true })); if (fly && api.current) { api.current.flyTo(home, 13); notify(`Kein Standortzugriff. Zeige ${home.city || 'Wohnort'}`, MapPin); }
    }
  }, [home, notify, setOrigin]);
  useEffect(() => { if (!origin.asked && !ziel.bereich && !ziel.event) locate(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const clubs = useMemo(() => hub.all.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng) && haversine(hier, c) <= 60).slice(0, 80).map((c) => ({ id: `club:${c.id}`, kind: 'club', sport: c.sport, title: c.name, cat: c.cat, lat: c.lat, lng: c.lng })), [hub.all, hier]);
  const events = useMemo(() => sport.alle.map((e) => ({ id: `ev:${e.id}`, kind: 'sport', sport: e.sport, title: e.title, lat: e.lat, lng: e.lng, spot: e.spot, dabei: e.dabei, kurz: e.spot ? '' : `${tagMonatKurz(e).tag} ${tagMonatKurz(e).monat}`, wann: wann(e) })), [sport.alle]);
  // Von der Liste aus geöffnet: genau diesen Ausschnitt zeigen
  useEffect(() => {
    if (!api.current || status === 'loading') return; if (ziel.event) { api.current.flyTo(ziel.event, 13); return; } if (!ziel.bereich) return;
    const l = ordne(sport.alle, { bereich: ziel.bereich, hier: sport.hier, land: sport.land }); api.current.zeige([...l.termine, ...l.orte]);
  }, [status === 'loading']); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => alle.filter((e) => matchFilter(e, filter)), [alle, filter]); const items = useMemo(() => [...shown, ...clubs.filter((c) => matchFilter(c, filter)), ...events.filter((e) => filter === 'ev' || matchFilter(e, filter))], [shown, clubs, events, filter]);
  const heat = filter === 'heat'; const waerme = useWaerme(heat);
  useEffect(() => { if (heat && api.current) api.current.zeige([...(waerme || []), { lat: 54.5, lng: -3 }, { lat: 43, lng: 14 }]); }, [heat, waerme]);
  const ev = sel ? shown.find((e) => e.id === sel) : null;
  const select = useCallback((id) => {
    if (id && String(id).startsWith('club:')) { Haptics.tap(); hub.open(String(id).slice(5)); return; }
    if (id && String(id).startsWith('ev:')) { Haptics.tap(); onEvent(String(id).slice(3)); return; }
    setSel(id); if (!id) return; Haptics.tap(); const e = alle.find((x) => x.id === id); if (e && api.current) api.current.reveal(e);
  }, [alle, hub, onEvent]);
  const goTo = (r) => { setSuche(false); setResults(null); setQ(r.name); requestAnimationFrame(() => api.current && api.current.flyTo(r, 13.5)); };
  const runSearch = async (e) => {
    if (e) e.preventDefault(); const term = q.trim(); if (term.length < 2) return;
    const exact = Geo.findCity(term); if (exact && norm(exact.name).startsWith(norm(term))) { goTo({ ...exact, detail: 'Schnellauswahl' }); return; }
    const offline = Geo.suggest(term); if (offline.length) setResults(offline); setSearching(true); const online = await Geo.search(term); setSearching(false);
    const merged = [...offline, ...(online || []).filter((r) => !offline.some((o) => norm(o.name) === norm(r.name)))]; setResults(merged.length ? merged.slice(0, 6) : []);
  };
  const chip = heat ? (waerme && !waerme.length ? 'Ab 3 Leuten leuchtet eine Stadt auf' : 'Nur Städte, nie genaue Orte') : status === 'stylized' ? 'Gezeichnete Karte' : origin.approx ? `Ungefährer Standort · ${home.city || 'Wohnort'}` : null;
  return (
    <motion.div className="absolute inset-0 z-[24] overflow-hidden bg-papier" role="dialog" aria-label="Karte" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.42, ease: EASE }} onAnimationComplete={() => api.current && api.current.invalidate()}>
      <LeafletMap waerme={heat ? waerme : null} home={home} user={hier} approx={!!origin.approx} items={items} selectedId={sel} onSelect={select} onMoveEnd={() => {}} apiRef={api} onStatus={setStatus} />
      <AnimatePresence>
        {(status === 'loading' || status === 'loading-tiles') && <motion.div key="sk" className="skel absolute inset-0 flex items-center justify-center" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }}><span className="chrome relative z-[1] flex items-center gap-2 rounded-full px-4 py-2 text-f14 font-medium text-grau"><Loader2 size={15} className="spin" /> Karte wird geladen …</span></motion.div>}
      </AnimatePresence>
      {status === 'error' && <div className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center"><MapIcon size={30} className="text-nebel" /><p className="mt-3 text-f16 font-semibold">Karte nicht verfügbar</p><p className="mt-1 text-f14 text-grau">Ohne Internet kann die Karte nicht geladen werden. Alles Weitere findest du unter Events.</p><Press onClick={onClose} className="ink rauch mt-4 flex h-[44px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><List size={16} /> Zurück</Press></div>}
      <AnimatePresence>
        {draft && <motion.div key="draft" className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="-mt-[46px] flex flex-col items-center" initial={{ y: -30 }} animate={{ y: 0 }} transition={spring}><span className="ink flex h-[40px] items-center gap-1.5 rounded-full px-3.5 text-f14 font-semibold"><Plus size={15} /> Treffpunkt</span><span className="h-[14px] w-[2px] rounded-full bg-obsidian" /><span className="h-[8px] w-[8px] rounded-full border-2 border-white bg-obsidian shadow" /></motion.div>
        </motion.div>}
      </AnimatePresence>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[20] px-3" style={{ paddingTop: 'calc(var(--top) + 4px)' }}>
        <div className="flex items-center gap-2">
          <form onSubmit={runSearch} className="chrome searchbox pointer-events-auto flex h-[46px] min-w-0 flex-1 items-center gap-2 rounded-full pl-4 pr-1.5" role="search">
            <Search size={17} className="shrink-0 text-grau" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setResults(null); }} onFocus={() => setSuche(true)} placeholder="Stadt oder Ort suchen" aria-label="Stadt oder Ort suchen" enterKeyHint="search" className="h-full min-w-0 flex-1 bg-transparent text-f16 outline-none" />
            {suche && <button type="button" onClick={() => { setSuche(false); setResults(null); }} className="tap shrink-0 px-2 text-f14 font-medium text-grau">Abbrechen</button>}
          </form>
          <IconBtn label="Karte schließen" className="pointer-events-auto" size={46} onClick={onClose}><X size={19} /></IconBtn>
        </div>
        <AnimatePresence>
          {suche && (
            <motion.div key="res" className="chrome gross pointer-events-auto mt-2 overflow-hidden rounded-[22px]" style={{ background: 'rgba(255,255,255,.96)' }} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25, ease: EASE }}>
              <button type="button" onClick={() => { setSuche(false); locate(true); }} className="tap flex w-full items-center gap-3 px-4 py-3 text-left"><span className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-obsidian text-white"><Navigation size={15} /></span><span className="text-f16 font-medium">Mein Standort</span></button>
              {(results || Geo.suggest(q)).map((r) => (
                <button key={`${r.name}${r.lat}`} type="button" onClick={() => goTo(r)} className="tap flex w-full items-center gap-3 border-t hair px-4 py-3 text-left"><span className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-dunst"><MapPin size={15} /></span><span className="min-w-0"><span className="block truncate text-f16 font-medium">{r.name}</span><span className="block truncate text-f12 text-grau">{r.detail}</span></span></button>
              ))}
              {q.trim().length >= 2 && !results && <button type="button" onClick={runSearch} className="tap flex w-full items-center gap-3 border-t hair px-4 py-3 text-left text-f14 font-medium text-obsidian">{searching ? <Loader2 size={16} className="spin" /> : <Search size={16} />} „{q.trim()}“ suchen</button>}
              {results && !results.length && <p className="border-t hair px-4 py-3 text-f14 text-grau">Kein Ort gefunden{SANDBOXED ? ' – in der Vorschau ist nur die Offline-Ortsliste verfügbar' : ''}.</p>}
            </motion.div>
          )}
        </AnimatePresence>
        {!suche && <div className="pointer-events-auto mt-2"><Reihe rand={12} className="pb-2" role="group" aria-label="Was die Karte zeigt">{MAP_FILTERS.map((f) => <Chip key={f.id} small active={filter === f.id} onClick={() => { setFilter(f.id); setSel(null); }} glas="chrome">{f.label}</Chip>)}</Reihe></div>}
      </div>
      <div className="pointer-events-none absolute inset-x-0 z-[20]" style={{ bottom: 'calc(var(--bot) + 80px)' }}>
        <div className="mb-2.5 flex items-end justify-between px-3">
          <span className="min-w-0">{chip && !draft && <span className="chrome flex h-[30px] max-w-[230px] items-center gap-1.5 truncate rounded-full px-3 text-f12 font-medium text-grau"><Info size={13} className="shrink-0" /> <span className="truncate">{chip}</span></span>}</span>
          <IconBtn label="Auf meinen Standort zentrieren" className="pointer-events-auto" size={46} onClick={() => locate(true)}><LocateFixed size={19} /></IconBtn>
        </div>
        <AnimatePresence mode="wait">
          {draft ? (
            <motion.div key="d" className="pointer-events-auto flex gap-2 px-3" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
              <Press onClick={() => setDraft(false)} className="chrome flex h-[52px] items-center rounded-full px-5 text-f16 font-semibold">Abbrechen</Press>
              <Press onClick={() => setCreateAt(api.current ? api.current.center() : hier)} className="chrome flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Check size={17} className="bold" /> Treffpunkt hier</Press>
            </motion.div>
          ) : ev ? <PreviewCard key={`p${ev.id}`} ev={ev} onClose={() => setSel(null)} onOpen={() => openEvent(ev)} /> : (
            <motion.div key="c" className="flex justify-center" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}><Press onClick={() => { setSel(null); setDraft(true); Haptics.tap(); }} className="chrome pointer-events-auto flex h-[48px] items-center gap-2 rounded-full px-5 text-f16 font-semibold"><Plus size={18} /> Treffen anlegen</Press></motion.div>
          )}
        </AnimatePresence>
        {draft && <p className="mt-2 text-center text-f12 font-medium text-grau">Verschiebe die Karte, um den Treffpunkt zu wählen</p>}
      </div>
      <EinheitAnlegen at={createAt} onClose={() => setCreateAt(null)} onFertig={(e) => { setDraft(false); if (!matchFilter(e, fl.current)) setFilter('all'); setTimeout(() => { setSel(e.id); if (api.current) api.current.flyTo(e, 15); }, 120); }} />
    </motion.div>
  );
}
