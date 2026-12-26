/* Alles, was hinter der Wand liegt. Ohne eingeschaltetes Date fragt die App hier nichts ab. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLOUD } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { DATE_FRAGE, LEER, dateFehler, standAus } from './dates.ts';

export function useDates({ uid, active, an, notify, stunden }) {
  const [st, setSt] = useState(LEER); const wer = useRef(uid); wer.current = uid; const alt = useRef(null); const leute = useRef([]);
  const lade = useCallback(async (mitLeuten = true) => {
    const id = wer.current; if (!CLOUD || !id) return;
    try {
      const [r, p] = await Promise.all([ds.rpc('my_dates'), mitLeuten ? ds.rpc('dating_people', { p_km: 250 }) : null]); if (wer.current !== id) return;
      if (p) leute.current = p; const s = standAus(r, leute.current); setSt(s);
      const neu = s.liste.filter((v) => !v.ja && !v.vonMir).map((v) => v.id); const ja = s.liste.filter((v) => v.ja).map((v) => v.id);
      if (alt.current) { const a = s.liste.find((v) => !v.ja && !v.vonMir && !alt.current.neu.includes(v.id)); const b = s.liste.find((v) => v.ja && v.vonMir && !alt.current.ja.includes(v.id)); if (b) notify(`${b.mensch.name} ist dabei`); else if (a) notify(`${a.mensch.name} bietet dir eine Stunde an`); }
      alt.current = { neu, ja };
    } catch { /* offline oder Update fehlt */ }
  }, [notify]);
  const minuten = stunden.summe ? stunden.summe.minutes : 0; const offen = !!stunden.offen;
  useEffect(() => { if (!active || !uid) { setSt(LEER); alt.current = null; leute.current = []; } else lade(an); }, [active, uid, an, minuten, offen, lade]);
  // Während einer Verabredung oft nachsehen, sonst selten
  const nah = st.liste.some((v) => v.ja && !v.gesehen && Math.abs(Date.now() - v.at) < 4 * 3600000); const wartet = st.liste.some((v) => !v.ja);
  useEffect(() => {
    if (!active || !uid || !an) return undefined; const iv = setInterval(() => { if (document.visibilityState === 'visible') lade(!nah && !wartet); }, nah ? 6000 : wartet ? 15000 : 90000); const vis = () => { if (document.visibilityState === 'visible') lade(); };
    document.addEventListener('visibilitychange', vis); return () => { clearInterval(iv); document.removeEventListener('visibilitychange', vis); };
  }, [active, uid, an, nah, wartet, lade]);
  const tu = useCallback(async (f) => { try { const r = await f(); await lade(); return r ?? true; } catch (e) { notify(dateFehler(e)); return null; } }, [lade, notify]);
  const tabelle = useCallback((art, werte) => tu(async () => {
    const sb = await ds.client(); const t = sb.from('dating_profiles'); const id = wer.current;
    let { error } = art === 'rein' ? await t.insert({ user_id: id, ...werte }) : art === 'raus' ? await t.delete().eq('user_id', id) : await t.update(werte).eq('user_id', id);
    if (error && error.code === '23505') ({ error } = await sb.from('dating_profiles').update(werte).eq('user_id', id));   // alter Eintrag ohne Angaben
    if (error) throw Object.assign(new Error(error.message), { code: /42P01|PGRST205|42703|PGRST204/.test(error.code || '') ? 'update' : error.code });
  }), [tu]);
  const zeile = (f) => ({ gender: f.gender, seeks: f.seeks, ...(f.sucht || st.ich && st.ich.sucht ? { sucht: f.sucht || null } : {}), ...(f.km ? { km: f.km, alter_ab: f.ab, alter_bis: f.bis } : {}), prompts: f.satz && f.satz.trim().length > 2 ? [{ q: DATE_FRAGE, a: f.satz.trim().slice(0, 200) }] : [] });
  return {
    ...st, lade, rein: useCallback((f) => tabelle('rein', zeile(f)), [tabelle]), aendere: useCallback((f) => tabelle('update', zeile(f)), [tabelle]), raus: useCallback(() => tabelle('raus'), [tabelle]), versteckt: useCallback((v) => tabelle('update', { hidden: v }), [tabelle]),
    biete: useCallback((id, at) => tu(() => ds.rpc('offer_date', { p_to: id, p_at: new Date(at).toISOString() })), [tu]), antworte: useCallback((id, ja) => tu(() => ds.rpc('answer_date', { p_id: id, p_yes: ja })), [tu]), beende: useCallback((id) => tu(() => ds.rpc('leave_date', { p_id: id })), [tu]),
    hier: useCallback((id) => tu(() => ds.rpc('date_here', { p_id: id })), [tu]), los: useCallback((id, sport) => tu(() => ds.rpc('date_go', { p_id: id, p_sport: sport })), [tu]), gesehenSetzen: useCallback((id) => tu(() => ds.rpc('date_seen', { p_id: id })), [tu]),
  };
}
