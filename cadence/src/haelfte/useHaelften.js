/* Meine offenen Hälften und die von Freund:innen */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLOUD } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { taktSignal } from '../takt/Metronom.tsx';
import { gast, haelfteAus, haelfteFehler } from './haelfte.ts';

const LEER = { liste: [], aktiv: null, stadtOffen: false };
export function useHaelften({ uid, active, notify }) {
  const [st, setSt] = useState(LEER); const alt = useRef(null); const wer = useRef(uid); wer.current = uid;
  const lade = useCallback(async () => {
    const id = wer.current; if (!CLOUD || !id) return;
    try {
      const g = gast.lies(); if (g) { const c = await ds.rpc('claim_half', { p_code: g.code, p_key: g.key }); gast.setze(null); if (c) notify('Deine Hälfte ist jetzt in deinem Konto'); }
      const r = await ds.rpc('my_halves'); if (wer.current !== id || !r) return; const liste = (r.liste || []).map(haelfteAus);
      const vergeben = new Set(liste.filter((h) => h.meine && h.status === 'taken').map((h) => h.id));
      if (alt.current && [...vergeben].some((x) => !alt.current.has(x))) { taktSignal('freundin'); const h = liste.find((x) => x.meine && x.status === 'taken' && !alt.current.has(x.id)); notify(`${h.mit || 'Jemand'} hat deine Hälfte genommen`); }
      alt.current = vergeben; setSt({ liste, aktiv: r.aktiv ?? null, stadtOffen: !!r.stadt_offen });
    } catch { /* offline oder Update fehlt: Liste bleibt */ }
  }, [notify]);
  useEffect(() => {
    if (!active || !uid) { setSt(LEER); alt.current = null; return undefined; }
    lade(); const iv = setInterval(() => { if (document.visibilityState === 'visible') lade(); }, 90000); const vis = () => { if (document.visibilityState === 'visible') lade(); };
    document.addEventListener('visibilitychange', vis); return () => { clearInterval(iv); document.removeEventListener('visibilitychange', vis); };
  }, [active, uid, lade]);
  const tu = useCallback(async (name, args) => { try { const r = await ds.rpc(name, args); await lade(); return r && r.code ? haelfteAus(r) : true; } catch (e) { notify(haelfteFehler(e)); return null; } }, [lade, notify]);
  return {
    ...st, lade,
    neu: useCallback((f) => tu('create_half', { p: { sport: f.sport, title: f.title || '', place: f.ort || '', starts_at: new Date(f.start).toISOString(), audience: f.kreis } }), [tu]),
    nimm: useCallback((code) => tu('take_half', { p_code: code }), [tu]), absagen: useCallback((code) => tu('leave_half', { p_code: code }), [tu]),
  };
}
