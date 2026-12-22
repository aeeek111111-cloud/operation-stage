/* Belegte Stunden im Zustand der App: laden, starten, beenden, wahrer Satz, wer gerade trainiert. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLOUD } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { taktSignal } from '../takt/Metronom.tsx';
import { fehlerText, stundeAus, uhrVersatz } from './stunden.ts';

const LEER = { bereit: false, fehlt: false, offen: null, versatz: 0, summe: null, satz: null, live: [], prefs: {} };
const ENDE = (uid) => `cadence.v2.stunde.ende.${uid}`;
const merk = { lies: (uid) => { try { return JSON.parse(localStorage.getItem(ENDE(uid)) || 'null'); } catch { return null; } }, setze: (uid, v) => { try { if (v) localStorage.setItem(ENDE(uid), JSON.stringify(v)); else localStorage.removeItem(ENDE(uid)); } catch { /* privater Modus */ } } };
const PREFS = { show_live: true, rival_on: true, rival_women: false, house_name: false, woman: null };

export function useStunden({ uid, active, setData, notify }) {
  const [st, setSt] = useState(LEER); const ref = useRef(LEER); const uidRef = useRef(uid); uidRef.current = uid; const nochmal = useRef(0); const kannte = useRef(null);
  const patch = useCallback((p) => { ref.current = { ...ref.current, ...p }; setSt(ref.current); }, []);

  const ladeLive = useCallback(async () => {
    const live = ((await ds.rpc('live_friends')) || []).map((x) => ({ uid: x.user_id, sport: x.sport, start: Date.parse(x.started_at) }));
    // Nur echte neue Starts lassen das Metronom doppelt schlagen
    const neu = kannte.current && live.some((x) => !kannte.current.has(`${x.uid}:${x.start}`)); kannte.current = new Set(live.map((x) => `${x.uid}:${x.start}`));
    patch({ live }); if (neu) taktSignal('freundin');
  }, [patch]);

  const lade = useCallback(async () => {
    const id = uidRef.current; if (!CLOUD || !id) return;
    try {
      const w = merk.lies(id); // Ende, das offline nicht ankam
      if (w) { await ds.rpc('finish_hour', { p_id: w.id, p_effort: w.effort, p_minutes: w.min }).catch((e) => { if (e.code === 'netz') throw e; }); merk.setze(id, null); }
      const [rows, summe, satz, prefs] = await Promise.all([
        ds.liste('hours', 'id,sport,started_at,ended_at,minutes,effort,verification_level,partner_id', { order: 'started_at', gte: ['started_at', new Date(Date.now() - 120 * 86400000).toISOString()] }),
        ds.rpc('my_takt'), ds.rpc('my_sentence'), ds.liste('takt_prefs', 'show_live,rival_on,rival_women,house_name,woman', { limit: 1 }), ladeLive(),
      ]);
      if (uidRef.current !== id) return;
      const list = rows.map(stundeAus); const offen = list.find((x) => !x.ende && x.start > Date.now() - 6 * 3600000) || null;
      setData((d) => ({ ...d, stunden: list })); patch({ bereit: true, fehlt: false, offen, summe, satz, prefs: { ...PREFS, ...(prefs[0] || {}) } });
    } catch (e) { patch({ bereit: true, fehlt: e.code === 'update' }); }
  }, [ladeLive, patch, setData]);

  useEffect(() => {
    if (!active || !uid) { patch(LEER); kannte.current = null; return undefined; }
    lade();
    const iv = setInterval(() => { if (document.visibilityState === 'visible' && !ref.current.fehlt) ladeLive().catch(() => {}); }, 60000);
    const vis = () => { if (document.visibilityState === 'visible') lade(); };
    document.addEventListener('visibilitychange', vis); window.addEventListener('online', lade);
    return () => { clearInterval(iv); clearTimeout(nochmal.current); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', lade); };
  }, [active, uid, lade, ladeLive, patch]);

  /** Startet die Server-Uhr. Ohne Netz versucht es die App weiter, gezählt wird ab der Ankunft. */
  const start = useCallback(async (sport) => {
    clearTimeout(nochmal.current); patch({ offen: { id: null, sport, start: Date.now(), ende: null, wartet: true } });
    const versuch = async () => {
      if (!ref.current.offen || ref.current.offen.id) return;
      try { const r = await ds.rpc('start_hour', { p_sport: sport }); patch({ offen: stundeAus(r), versatz: uhrVersatz(r) }); } catch (e) {
        if (e.code === 'netz') nochmal.current = setTimeout(versuch, 8000); else { patch({ offen: { ...ref.current.offen, wartet: false, fehler: fehlerText(e) }, fehlt: e.code === 'update' }); }
      }
    };
    await versuch();
  }, [patch]);

  const ende = useCallback(async ({ effort = null, min = null } = {}) => {
    clearTimeout(nochmal.current); const o = ref.current.offen; patch({ offen: null }); const id = uidRef.current;
    if (!o || !o.id) return { min: 0, zaehlt: false, grund: o && o.fehler ? o.fehler : 'Ohne Netz konnte der Server deinen Start nicht stempeln.' };
    try {
      const r = stundeAus(await ds.rpc('finish_hour', { p_id: o.id, p_effort: effort, p_minutes: min })); lade();
      return { ...r, zaehlt: r.min >= 20, grund: r.min >= 20 ? '' : 'Eine Einheit zählt ab 20 Minuten.' };
    } catch (e) {
      if (e.code === 'netz') { merk.setze(id, { id: o.id, effort, min }); return { min: min || 0, zaehlt: false, grund: 'Kein Netz. Die Stunde wird belegt, sobald du wieder online bist.' }; }
      return { min: 0, zaehlt: false, grund: fehlerText(e) };
    }
  }, [lade, patch]);

  const verwirf = useCallback(() => { clearTimeout(nochmal.current); const o = ref.current.offen; patch({ offen: null }); if (o && o.id) ds.rpc('cancel_hour', { p_id: o.id }).then(lade).catch(() => {}); }, [lade, patch]);
  const waehleSatz = useCallback(async (id, tragen) => { try { await ds.rpc('choose_sentence', { p_id: id, p_wear: tragen }); await lade(); } catch (e) { notify(fehlerText(e)); } }, [lade, notify]);
  const setPrefs = useCallback(async (p) => {
    const alt = ref.current.prefs; patch({ prefs: { ...alt, ...p } });
    try { const r = await ds.rpc('set_takt_prefs', { p }); patch({ prefs: { ...PREFS, ...r } }); return true; } catch (e) { patch({ prefs: alt }); notify(fehlerText(e)); return false; }
  }, [notify, patch]);

  return { ...st, start, ende, verwirf, lade, waehleSatz, setPrefs };
}
