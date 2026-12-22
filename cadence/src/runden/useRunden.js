/* Stand deiner Runden: eigene Plätze, offene Runden der Woche, geheime Treffer */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLOUD } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { TREFFER, gastKonto, rundeAus, rundeFehler } from './runden.ts';

const LEER = { bereit: false, fehlt: false, stadt: '', ortFehlt: false, level: 1, meine: [], offen: [], kontakte: [] };
export function useRunden({ uid, active, offen, stadt, notify }) {
  const [st, setSt] = useState(LEER); const [frauen, setFrauen] = useState(false); const wer = useRef(uid); wer.current = uid; const alt = useRef(null); const nurF = useRef(frauen); nurF.current = frauen;
  const lade = useCallback(async () => {
    const id = wer.current; if (!CLOUD || !id) return;
    try {
      const g = gastKonto.lies(); if (g) { await ds.rpc('claim_guest', { p_key: g.key }); gastKonto.weg(); }
      const f = nurF.current; const r = await ds.rpc('my_rounds', { p_women: f }); if (wer.current !== id || nurF.current !== f || !r) return;
      const kontakte = (r.kontakte || []).map((x) => ({ id: x.id, name: x.name, art: x.art, at: Date.parse(x.at) })); const da = new Set(kontakte.map((x) => x.id)); const neu = alt.current && kontakte.find((x) => !alt.current.has(x.id)); alt.current = da;
      if (neu) { fx.match(); notify(`${neu.name}: ${TREFFER[neu.art]}`); }
      setSt({ bereit: true, fehlt: false, stadt: r.stadt || '', ortFehlt: !!r.ort_fehlt, level: r.level || 1, meine: (r.meine || []).map(rundeAus), offen: (r.offen || []).map(rundeAus), kontakte });
    } catch (e) { if (wer.current === id) setSt((x) => ({ ...x, bereit: true, fehlt: !!e && e.code === 'update' })); }
  }, [notify]);
  useEffect(() => { if (!active || !uid) { setSt(LEER); alt.current = null; } else lade(); }, [active, uid, stadt, frauen, lade]);
  useEffect(() => {
    if (!active || !uid) return undefined; const sicht = () => { if (document.visibilityState === 'visible') lade(); };
    if (offen) lade(); const iv = setInterval(sicht, offen ? 30000 : 180000); document.addEventListener('visibilitychange', sicht); return () => { clearInterval(iv); document.removeEventListener('visibilitychange', sicht); };
  }, [active, uid, offen, lade]);
  const tu = useCallback(async (name, args) => { try { const r = await ds.rpc(name, args); await lade(); return r ?? true; } catch (e) { notify(rundeFehler(e)); lade(); return null; } }, [lade, notify]);
  return {
    ...st, frauen, setFrauen, lade, nimm: useCallback((id) => tu('take_seat', { p_round: id }), [tu]), bestaetige: useCallback((id) => tu('confirm_seat', { p_round: id }), [tu]), absagen: useCallback((id) => tu('leave_seat', { p_round: id }), [tu]),
    ort: useCallback((id, o) => tu('round_place', { p_round: id, p_place: o }), [tu]), waehle: useCallback((id, wen, art) => tu('round_pick', { p_round: id, p_to: wen, p_kind: art }), [tu]),
  };
}
