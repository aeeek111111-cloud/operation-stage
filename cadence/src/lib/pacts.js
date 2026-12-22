/* Pacts: eine verbindliche Woche mit Freunden. Was zählt, entscheidet der Server (supabase/migrations/pacts_and_polish.sql). */
import { useCallback, useEffect, useRef, useState } from 'react';
import { wahl } from './i18n.js';
import { APP_NAME, CLOUD, appUrl, copyText } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { ausAdresse } from '../runden/runden.ts';

export const NOTE_AB = 6; export const EINSAETZE = ['Kaffee', 'Matcha', 'Abendessen'];
const TAG = 86400000; const s = (v, k = 40) => (typeof v === 'string' ? v.slice(0, k) : ''); const z = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const person = (r) => ({ id: s(r.id), ich: r.ich === true, name: s(r.name, 24) || 'Jemand', foto: /^https:/.test(s(r.foto, 500)) ? s(r.foto, 500) : '', n: z(r.n), gestupst: r.gestupst === true });
export const pactAus = (r) => ({ id: s(r.id), code: s(r.code, 12), einsatz: s(r.einsatz), ziel: Math.max(1, z(r.ziel)), beginn: Date.parse(r.beginn), ende: Date.parse(r.ende), meins: r.meins === true, dabei: r.dabei === true, voll: r.voll === true, von: s(r.von, 24), leute: (r.leute || []).map(person) });

/** Was gerade zählt: die laufende Woche, die nächste, und das Ergebnis der letzten für drei Tage */
export function ordnePacts(l, jetzt = Date.now(), gesehen = '') {
  const da = l.filter((p) => p.beginn <= jetzt && p.ende > jetzt)[0] || null; const bald = l.filter((p) => p.beginn > jetzt)[0] || null;
  const letzte = l.filter((p) => p.ende <= jetzt && jetzt - p.ende < 3 * TAG && p.leute.length > 1 && p.id !== gesehen)[0] || null;
  return { da, bald, letzte };
}
/** „noch 4 Tage“ · „noch 5 Std.“ · „noch 12 Min.“ */
export function restText(ende, jetzt = Date.now()) {
  const d = Math.max(0, ende - jetzt); const t = Math.floor(d / TAG); if (t >= 1) return `noch ${t} ${t === 1 ? 'Tag' : 'Tage'}`;
  const h = Math.floor(d / 3600000); return h >= 1 ? `noch ${h} Std.` : `noch ${Math.max(1, Math.ceil(d / 60000))} Min.`;
}
/** Wer sein Ziel verfehlt hat, lädt ein */
export function ergebnis(p) {
  const offen = p.leute.filter((x) => x.n < p.ziel); if (!offen.length) return { art: 'alle', wer: [] };
  return { art: offen.length === p.leute.length ? 'keiner' : 'einer', wer: offen };
}
/** Freitag bis Sonntag lohnt sich eher die nächste Woche */
export const besserNaechste = (d = new Date()) => [5, 6, 0].includes(d.getDay());

const LINK = 'cadence.v2.pact.code'; const CODE = /^[a-z0-9]{12}$/; const GESEHEN = 'cadence.v2.pact.gesehen';
export const pactLink = {
  nimm() { const c = ausAdresse('pact'); try { if (c) localStorage.setItem(LINK, c); const a = c || localStorage.getItem(LINK); return a && CODE.test(a) ? a : null; } catch { return c; } },
  weg() { try { localStorage.removeItem(LINK); } catch { /* privater Modus */ } },
  da: () => { try { return !!localStorage.getItem(LINK); } catch { return false; } },
  url: (code) => `${appUrl()}?pact=${code}`,
};
export async function teilePact(p, notify) {
  const url = pactLink.url(p.code); const e = p.einsatz;
  const text = wahl(`Pact: ${p.ziel} Workouts in einer Woche. Wer es nicht schafft, lädt ein: ${e}. Bist du dabei?`, `Pact: ${p.ziel} workouts in one week. Whoever misses it treats the rest: ${e}. Are you in?`, `Pact : ${p.ziel} séances en une semaine. Qui n’y arrive pas invite les autres : ${e}. Tu en es ?`);
  if (navigator.share) { try { await navigator.share({ title: APP_NAME, text, url }); return; } catch (x) { if (x && x.name === 'AbortError') return; } }
  notify((await copyText(`${text} ${url}`)) ? 'Link kopiert' : 'Link konnte nicht kopiert werden');
}
export function pactFehler(e) {
  const m = String((e && e.message) || ''); const c = e && e.code; if (c === 'update') return 'Dafür fehlt noch das Datenbank-Update.'; if (c === 'netz') return 'Keine Verbindung.';
  const T = [[/pact exists/, 'Du hast in dieser Woche schon einen Pact.'], [/pact full/, 'Dieser Pact ist voll, sechs sind genug.'], [/no money/, 'Kein Geld. Ein Pact ist eine Einladung, keine Wette.'], [/no contacts/, 'Nur den Einsatz, ohne Links und Nummern.'], [/bad pact/, 'Schreib kurz, worum es geht.'], [/nudged already/, 'Schon angestupst. In 12 Stunden wieder.'], [/not now/, 'Das geht gerade nicht.']];
  return (T.find(([r]) => r.test(m)) || [null, 'Das hat gerade nicht geklappt.'])[1];
}

/** marke ändert sich, wenn ein Workout dazukommt. Dann zweimal nachsehen, bis es beim Server ist. */
export function usePacts({ uid, active, marke, notify }) {
  const [liste, setListe] = useState([]); const [gesehen, setGesehen] = useState(() => { try { return localStorage.getItem(GESEHEN) || ''; } catch { return ''; } }); const wer = useRef(uid); wer.current = uid;
  const lade = useCallback(async () => {
    const id = wer.current; if (!CLOUD || !id) return;
    try {
      const r = await ds.rpc('my_week_pacts'); if (wer.current !== id || !r) return; setListe((r.pacts || []).map(pactAus));
      const st = (r.stupser || []).filter((x) => typeof x === 'string'); if (st.length) notify(st.length === 1 ? `${st[0]} stupst dich an` : `${st.length} Freunde stupsen dich an`);
    } catch { /* offline oder Update fehlt: die Startkarte bleibt stehen */ }
  }, [notify]);
  useEffect(() => { if (!active || !uid) { setListe([]); return undefined; } lade(); const a = setTimeout(lade, 2500); const b = setTimeout(lade, 9000); return () => { clearTimeout(a); clearTimeout(b); }; }, [active, uid, marke, lade]);
  useEffect(() => {
    if (!active || !uid) return undefined; const sicht = () => { if (document.visibilityState === 'visible') lade(); };
    const iv = setInterval(sicht, 90000); document.addEventListener('visibilitychange', sicht); return () => { clearInterval(iv); document.removeEventListener('visibilitychange', sicht); };
  }, [active, uid, lade]);
  const tu = useCallback(async (name, args) => { try { const r = await ds.rpc(name, args); await lade(); return r ?? true; } catch (e) { notify(pactFehler(e)); return null; } }, [lade, notify]);
  return {
    ...ordnePacts(liste, Date.now(), gesehen), lade,
    neu: useCallback(async (einsatz, ziel, naechste) => { const r = await tu('pact_new', { p_stake: einsatz, p_goal: ziel, p_next: naechste }); return r && r.id ? pactAus(r) : null; }, [tu]),
    stups: useCallback((id, wen) => tu('pact_nudge', { p_id: id, p_to: wen }), [tu]), raus: useCallback((id) => tu('pact_leave', { p_id: id }), [tu]),
    weglegen: useCallback((id) => { try { localStorage.setItem(GESEHEN, id); } catch { /* privater Modus */ } setGesehen(id); }, []),
  };
}
