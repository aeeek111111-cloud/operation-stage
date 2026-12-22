/* Zustand des Hauses: beim Start, nach jeder Einheit und solange die Ansicht offen ist, alle zwei Minuten. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLOUD } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { taktSignal } from '../takt/Metronom.tsx';
import { LEER, fensterText, hausAus } from './haus.ts';

const KEY = (uid) => `haus.${uid}`;
/** still = der Abschluss-Bildschirm zeigt Neues selbst, dann keine Meldung obendrauf */
export function useHaus({ uid, active, offen, still, notify, stunden, stadt }) {
  const [st, setSt] = useState(LEER); const wer = useRef(uid); wer.current = uid; const zuletzt = useRef(0); const leise = useRef(still); leise.current = still;
  const lade = useCallback(async () => {
    const id = wer.current; if (!CLOUD || !id) return; zuletzt.current = Date.now();
    try {
      const h = hausAus(await ds.rpc('my_house')); if (wer.current !== id) return;
      // Was ist neu? Einmal sagen, dann merken.
      const jetzt = { p: h.meine.filter((x) => x.platz).map((x) => x.win), g: Object.keys(h.gruender).filter((w) => h.gruender[w] === 2).map(Number) }; const alt = ds.s.get(KEY(id), null); ds.s.set(KEY(id), jetzt);
      const platz = alt ? jetzt.p.find((w) => !alt.p.includes(w)) : null; const neu = alt ? jetzt.g.find((w) => !alt.g.includes(w)) : null;
      setSt((x) => ({ ...h, neu: platz != null ? { art: 'platz', win: platz, at: Date.now() } : neu != null ? { art: 'gruender', win: neu, at: Date.now() } : x.neu }));
      if (platz != null) { taktSignal('stammplatz'); if (!leise.current) { fx.sync(); notify(`${fensterText(platz)} gehört jetzt dir`); } } else if (neu != null && !leise.current) notify(`${fensterText(neu)}: Vor dir war hier niemand`);
    } catch (e) { if (wer.current === id) setSt((x) => ({ ...x, bereit: true, fehlt: !x.licht.some(Boolean) && !!e && e.code === 'update' })); }
  }, [notify]);
  const minuten = stunden.summe ? stunden.summe.minutes : 0;
  useEffect(() => { if (!active || !uid) setSt(LEER); else lade(); }, [active, uid, minuten, stadt, lade]);
  useEffect(() => {
    if (!active || !uid || !offen) return undefined; if (Date.now() - zuletzt.current > 20000) lade();
    const iv = setInterval(() => { if (document.visibilityState === 'visible') lade(); }, 120000); const vis = () => { if (document.visibilityState === 'visible' && Date.now() - zuletzt.current > 20000) lade(); };
    document.addEventListener('visibilitychange', vis); return () => { clearInterval(iv); document.removeEventListener('visibilitychange', vis); };
  }, [active, uid, offen, lade]);
  return { ...st, lade };
}
