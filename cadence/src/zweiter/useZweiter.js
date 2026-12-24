/* Stand des stillen Zweiten. Es gibt keine Suche und keinen Namen, nur Zahlen und den versiegelten Umschlag. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLOUD } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { standAus, zweiterFehler } from './zweiter.ts';

const LEER = { an: true, grund: '', neu: false, jetzt: null, letzte: null, bereit: false };
export function useZweiter({ uid, active, notify, stunden }) {
  const [st, setSt] = useState(LEER); const wer = useRef(uid); wer.current = uid;
  const lade = useCallback(async () => { const id = wer.current; if (!CLOUD || !id) return; try { const r = standAus(await ds.rpc('my_second')); if (wer.current === id) { setSt({ ...r, bereit: true }); if (r.neu) notify('Dein Rivale war drei Tage still. Du hast einen neuen.'); } } catch { if (wer.current === id) setSt((s) => (s.bereit ? s : { ...s, bereit: true })); /* offline oder Update fehlt */ } }, [notify]);
  useEffect(() => {
    if (!active || !uid) { setSt(LEER); return undefined; }
    lade(); const iv = setInterval(() => { if (document.visibilityState === 'visible') lade(); }, 120000); const vis = () => { if (document.visibilityState === 'visible') lade(); };
    document.addEventListener('visibilitychange', vis); return () => { clearInterval(iv); document.removeEventListener('visibilitychange', vis); };
  }, [active, uid, lade]);
  const minuten = stunden.summe ? stunden.summe.minutes : 0; const an = stunden.prefs.rival_on; const frauen = stunden.prefs.rival_women;
  useEffect(() => { if (active && uid && (minuten || an === false)) lade(); }, [minuten, an, frauen]); // eslint-disable-line react-hooks/exhaustive-deps
  const tu = useCallback(async (name, args) => { try { const r = await ds.rpc(name, args); await lade(); return r ?? true; } catch (e) { notify(zweiterFehler(e)); return null; } }, [lade, notify]);
  return {
    ...st, lade,
    will: useCallback((id, an) => tu('want_second', { p_id: id, p_an: an }), [tu]), ziehe: useCallback((id, neu) => tu('ice_second', { p_id: id, p_neu: neu }), [tu]),
    versiegle: useCallback((id, text) => tu('seal_second', { p_id: id, p_text: text }), [tu]), kontakt: useCallback((id) => tu('keep_second', { p_id: id }), [tu]),
    weglegen: useCallback((id) => tu('ack_second', { p_id: id }), [tu]), melde: useCallback((id) => tu('report_second', { p_id: id, p_reason: 'abuse' }), [tu]), nimmAn: useCallback((code) => tu('accept_second', { p_code: code }), [tu]),
  };
}
