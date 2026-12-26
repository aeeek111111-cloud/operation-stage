/* Stand der Sport-Events: laden, zusagen, 4er-Runde, eintragen, melden */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CLOUD } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { Geo } from '../core/geo.js';
import { fx } from '../core/fx.js';
import { useSprache } from '../lib/i18n.js';
import { eventAus, landNahe } from '../lib/globalEvents.js';
import { useApp } from '../ui/kit.jsx';

const FEHLER = [[/too many events/, 'Fünf eigene Events am Tag sind genug.'], [/too many seats/, 'Sechs Event-Runden gleichzeitig sind genug.'], [/round full/, 'Der letzte Platz ist gerade weg.'], [/round gone|event gone/, 'Das Event ist schon vorbei.'], [/bad date/, 'Das Datum passt nicht.'], [/bad place/, 'Den Ort finde ich nicht.'], [/incomplete/, 'Da fehlt noch etwas.']];
const fehlerText = (e) => (e && e.code === 'update' ? 'Das geht gerade noch nicht. Schau später noch mal rein.' : e && e.code === 'netz' ? 'Keine Verbindung.' : (FEHLER.find(([r]) => r.test(String((e && e.message) || ''))) || [0, 'Das hat gerade nicht geklappt.'])[1]);
export function useSportEvents(active) {
  const { uid, notify, origin, home, runden } = useApp(); const lang = useSprache(); const hier = origin.pos || home;
  const [st, setSt] = useState({ bereit: false, fehlt: false, alle: [] }); const [land, setLand] = useState(null); const da = useRef(false); da.current = st.bereit || active;
  const lade = useCallback(async () => {
    if (!CLOUD) { setSt({ bereit: true, fehlt: true, alle: [] }); return; }
    try { const r = await ds.rpc('sport_events_list', { p_lang: lang }); setSt({ bereit: true, fehlt: false, alle: (r || []).map(eventAus) }); } catch (e) { setSt((x) => ({ ...x, bereit: true, fehlt: !x.alle.length && !!e && e.code === 'update' })); }
  }, [lang]);
  useEffect(() => { if (active && uid) lade(); }, [active, uid, lade]);
  // Schon einmal im Hintergrund laden, damit beim ersten Öffnen kein Ladekreis steht
  useEffect(() => { if (!uid) return undefined; const t = setTimeout(() => { if (!da.current) lade(); }, 900); return () => clearTimeout(t); }, [uid, lade]);
  const { lat, lng } = hier; useEffect(() => { if (!active) return undefined; let da = true; Geo.land(lat, lng).then((l) => { if (da && l) setLand(l); }); return () => { da = false; }; }, [active, lat, lng]);
  const nimm = useCallback((r) => { const e = eventAus(r); setSt((x) => ({ ...x, alle: x.alle.some((a) => a.id === e.id) ? x.alle.map((a) => (a.id === e.id ? e : a)) : [...x.alle, e] })); return e; }, []);
  const tu = useCallback(async (name, args) => { try { return await ds.rpc(name, args); } catch (e) { notify(fehlerText(e)); return null; } }, [notify]);
  return useMemo(() => ({
    ...st, hier, land: land || landNahe(st.alle, hier), lade,
    geh: async (e, an) => { const r = await tu('event_go', { p_event: e.id, p_on: an, p_lang: lang }); if (r) { nimm(r); if (an) fx.sync(); } return !!r; },
    runde: async (e) => { const r = await tu('event_round', { p_event: e.id }); if (!r) return null; fx.sync(); await Promise.all([runden.lade(), lade()]); return r.id; },
    trageEin: async (p) => { const r = await tu('event_add', { p, p_lang: lang }); if (!r) return null; fx.sync(); return { ...nimm(r), neu: r.neu !== false }; },
    loesche: async (e) => { const ok = await tu('event_delete', { p_event: e.id }); if (ok) setSt((x) => ({ ...x, alle: x.alle.filter((a) => a.id !== e.id) })); return ok; },
    melde: async (e) => { if (await tu('event_report', { p_event: e.id })) notify('Danke, wir prüfen das Event.'); },
  }), [st, hier, land, lade, lang, nimm, notify, runden, tu]);
}
