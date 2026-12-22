/* Einheiten anderer Menschen in deiner Nähe: Liste und Anlegen */
import { useEffect, useMemo } from 'react';
import { MapPin } from 'lucide-react';
import { CLOUD, firstName, haversine, newId, uuid } from '../core/basis.jsx';
import { SPORT_IMG } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { useApp } from '../ui/kit.jsx';
import { CreateEventSheet, placeOf } from './Einheiten.jsx';

export const NAH_KM = 15;
/** Alle kommenden Einheiten mit Entfernung. „hier“ ist dein Standort, sonst dein Wohnort. */
export function useNahe(offen = true) {
  const { data, events, origin, home, uid, refreshEvents } = useApp(); const hier = origin.pos || home;
  useEffect(() => { if (!offen || !CLOUD) return undefined; refreshEvents(); const t = setInterval(refreshEvents, 60000); return () => clearInterval(t); }, [offen, refreshEvents]);
  const alle = useMemo(() => {
    const now = Date.now(); const seen = new Set(); const joined = data.joined || {}; const blocked = data.blocked || {}; const out = [];
    events.forEach((e) => { if (seen.has(e.id) || e.start + (e.dur || 60) * 60000 < now || blocked[e.host]) return; seen.add(e.id); const dabei = !!joined[e.id]; out.push({ ...e, away: haversine(hier, e), joined: dabei, mine: e.host === uid, going: (e.going || 1) + (dabei && e.host !== uid ? 1 : 0) }); });
    return out;
  }, [events, data.joined, data.blocked, hier, uid]);
  const nah = useMemo(() => alle.filter((e) => e.away <= NAH_KM).sort((a, b) => a.start - b.start || a.away - b.away), [alle]);
  return { alle, nah, hier };
}
export function EinheitAnlegen({ at, onClose, onFertig }) {
  const { profile, uid, saveUserEvent, setData, joinEvent, notify, origin, home } = useApp();
  const lege = async (f) => {
    const p = at; onClose(); const trank = f.drink === 'matcha' ? 'Matcha' : 'Kaffee';
    const ev = {
      id: CLOUD ? uuid() : newId('e_'), host: uid, hostName: profile.name, hostPhoto: profile.photos[0] || null, sport: f.sport, title: f.title, lat: p.lat, lng: p.lng, start: f.start, dur: f.sport === 'bike' ? 120 : 60, pace: f.paceLabel, level: 'Alle Level', dist: f.dist, max: f.max, going: 1,
      coffee: f.coffee, drink: f.drink === 'matcha' ? 'matcha' : 'coffee', people: [], img: SPORT_IMG[f.sport] || SPORT_IMG.run, desc: `${f.title}, angelegt von ${firstName(profile.name)}. ${f.coffee ? `Danach gemeinsam ${trank}.` : ''}`.trim(), place: f.place ? `Treffpunkt: ${f.place}` : '', createdAt: Date.now(),
    };
    if (!(await saveUserEvent(ev))) return; setData((d) => ({ ...d, hosted: (d.hosted || 0) + 1 })); joinEvent({ ...ev, place: ev.place || placeOf(ev, origin.pos || home) }, { silent: true }); fx.sync(); notify('Deine Einheit ist auf der Karte', MapPin); if (onFertig) onFertig(ev);
  };
  return <CreateEventSheet at={at} onClose={onClose} onCreate={lege} />;
}
