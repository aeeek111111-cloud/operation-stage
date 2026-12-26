/* Pacts: eine verbindliche Woche mit Freunden. Was zählt, entscheidet der Server (supabase/migrations/pacts_and_polish.sql). */
import { useCallback, useEffect, useRef, useState } from 'react';
import { roh, t, wahl } from './i18n.js';
import { zaehlWort } from './zaehlwort.js';
import { CLOUD, WD, appUrl } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { ausAdresse } from '../runden/runden.ts';

/** Es zählt jedes getrackte Workout und alles von der Uhr. Kraft braucht einen Beleg: Sätze oder Bewegung (supabase/migrations/no_twenty_minutes.sql). */
export const zaehltNicht = (note) => (note < 2 ? 'nur die Uhr lief' : null); export const EINSAETZE = ['Kaffee', 'Matcha', 'Abendessen'];
const BELEG = new Set(['strength', 'hybrid', 'climb']); const AB = Date.parse('2026-12-24T00:00:00+01:00');
export const unbelegt = (a) => { const x = (a && a.tele) || {}; return !!a && a.source === 'gps' && BELEG.has(a.sport) && a.start >= AB && !(a.km >= 0.3) && !(x.saetze >= 1) && !(x.bew >= 0.02); };
export const regelKurz = () => 'Zählt ab 5 Min., live oder per Uhr. Kraft braucht Sätze oder Bewegung.'; export const regel = () => 'Es zählt jedes Workout ab 5 Minuten, das du live trackst oder das von deiner Uhr kommt.';
/** Warum ein eigenes Workout nicht zählt. Dieselben Regeln wie private.echt() auf dem Server. null = es zählt */
export function warumNicht(a, note) {
  if (a.min < 5) return 'zu kurz'; if (a.source === 'health') return null; if (a.source === 'gpx') return 'GPX-Datei'; if (a.source !== 'gps') return 'von Hand eingetragen';
  return unbelegt(a) ? roh(wahl(`${zaehlWort(a.sport)} fehlen`, `${zaehlWort(a.sport)} missing`, `${zaehlWort(a.sport)} manquants`)) : zaehltNicht(note);
}
/** Deine Workouts in der Woche des Pacts, jedes mit seinem Grund. server = gezählte Einheiten vom Server (oder null): Was dort nach 10 Minuten fehlt, kam nicht an. */
export function eigeneWorkouts(acts, p, noteVon, server = null, jetzt = Date.now()) {
  const offen = server ? [...server] : null; const tag = (x) => new Date(x).toDateString();
  return (acts || []).filter((a) => a && a.start >= p.beginn && a.start < p.ende && a.min >= 1).sort((a, b) => a.start - b.start).map((a) => {
    const note = noteVon(a); let grund = warumNicht(a, note);
    if (!grund && offen) { const i = offen.findIndex((u) => u.sport === a.sport && tag(u.start) === tag(a.start) && Math.abs(u.min - a.min) <= 3); if (i >= 0) offen.splice(i, 1); else if (jetzt - a.start - a.min * 60000 > 600000) grund = 'kam nicht beim Server an'; }
    return { id: a.id, act: a, start: a.start, sport: a.sport, min: a.min, km: a.km || 0, note, grund };
  });
}
const TAG = 86400000; const s = (v, k = 40) => (typeof v === 'string' ? v.slice(0, k) : ''); const z = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const person = (r) => ({ id: s(r.id), ich: r.ich === true, name: s(r.name, 24) || 'Jemand', foto: /^https:/.test(s(r.foto, 500)) ? s(r.foto, 500) : '', n: z(r.n), gestupst: r.gestupst === true });
export const pactAus = (r) => ({ id: s(r.id), code: s(r.code, 12), einsatz: s(r.einsatz), ziel: Math.max(1, z(r.ziel)), beginn: Date.parse(r.beginn), ende: Date.parse(r.ende), meins: r.meins === true, dabei: r.dabei === true, voll: r.voll === true, von: s(r.von, 24), leute: (r.leute || []).map(person) });

/** Was gerade zählt: die laufende Woche, die nächste, und das Ergebnis der letzten für drei Tage */
export function ordnePacts(l, jetzt = Date.now(), gesehen = '') {
  const da = l.filter((p) => p.beginn <= jetzt && p.ende > jetzt)[0] || null; const bald = l.filter((p) => p.beginn > jetzt)[0] || null;
  const letzte = l.filter((p) => p.ende <= jetzt && jetzt - p.ende < 3 * TAG && p.leute.length > 1 && p.id !== gesehen)[0] || null;
  return { da, bald, letzte };
}
/** „noch 4 Tage“ · unter zwei Tagen „noch 42 Std.“ · „noch 12 Min.“ */
export function restText(ende, jetzt = Date.now()) {
  const d = Math.max(0, ende - jetzt); if (d >= 2 * TAG) return `noch ${Math.floor(d / TAG)} Tage`;
  const h = Math.floor(d / 3600000); return h >= 1 ? `noch ${h} Std.` : `noch ${Math.max(1, Math.ceil(d / 60000))} Min.`;
}
const gross = (x) => x.charAt(0).toUpperCase() + x.slice(1);
/** Die Woche eines Pacts, Montag 0 Uhr bis Montag 0 Uhr. „Nächste Woche“ fängt am nächsten Montag an und endet am Sonntag danach. */
export function pactWoche(naechste = false, jetzt = Date.now()) { const d = new Date(jetzt); const ab = d.getDate() - ((d.getDay() + 6) % 7) + (naechste ? 7 : 0); return { beginn: new Date(d.getFullYear(), d.getMonth(), ab).getTime(), ende: new Date(d.getFullYear(), d.getMonth(), ab + 7).getTime() }; }
/** „So, 03.01.“ Der letzte Tag, nicht der Montag danach */
export const letzterTag = (ende) => { const d = new Date(ende - 1); const z = (n) => String(n).padStart(2, '0'); const w = WD[d.getDay()]; return wahl(`${w}, ${z(d.getDate())}.${z(d.getMonth() + 1)}.`, `${w}, ${z(d.getDate())}/${z(d.getMonth() + 1)}`, `${w} ${z(d.getDate())}/${z(d.getMonth() + 1)}`); };
/** Die eine Zeile unter dem Einsatz. Ein Pact der nächsten Woche zählt nie die Tage der laufenden herunter. */
export const pactZeile = (p, jetzt = Date.now()) => (p.beginn > jetzt ? roh(wahl(`Startet Montag · bis ${letzterTag(p.ende)}`, `Starts Monday · until ${letzterTag(p.ende)}`, `Dès lundi · jusqu’au ${letzterTag(p.ende)}`)) : roh(`${gross(t(restText(p.ende, jetzt)))} · ${p.ziel} ${wahl('Workouts', 'workouts', 'séances')}`));
/** „Mia lädt ein.“ */
export function laedtEin(e) {
  if (e.art === 'alle') return 'Alle haben es geschafft.'; if (e.art === 'keiner') return 'Keiner hat es geschafft.';
  const ich = e.wer.some((x) => x.ich); const n = e.wer.filter((x) => !x.ich).map((x) => x.name); if (ich) n.unshift(wahl('Du', 'You', 'Toi')); const u = wahl('und', 'and', 'et'); const wer = n.length > 1 ? `${n.slice(0, -1).join(', ')} ${u} ${n[n.length - 1]}` : n[0]; const viele = n.length > 1;
  return roh(ich ? (viele ? wahl(`${wer} ladet ein.`, `${wer} are treating.`, `${wer}, vous invitez.`) : wahl('Du lädst ein.', 'You’re treating.', 'Tu invites.')) : viele ? wahl(`${wer} laden ein.`, `${wer} are treating.`, `${wer} invitent.`) : wahl(`${wer} lädt ein.`, `${wer} is treating.`, `${wer} invite.`));
}
/** Reihenfolge mit Zustand: Gleich viele Workouts, gleicher Platz. Wer vorn liegt, führt. Wer hinten liegt und das Ziel noch nicht hat, zahlt gerade. Bei Gleichstand aller gibt es beides nicht. */
export function rangliste(p) {
  const n = p.leute.map((x) => x.n); const max = Math.max(...n); const min = Math.min(...n); const gleich = max === min;
  return [...p.leute].sort((a, b) => b.n - a.n || (b.ich ? 1 : 0) - (a.ich ? 1 : 0)).map((x) => ({ ...x, platz: x.n ? 1 + n.filter((y) => Math.min(y, p.ziel) > Math.min(x.n, p.ziel)).length : '–', fertig: x.n >= p.ziel, fuehrt: !gleich && x.n === max, zahlt: !gleich && x.n === min && x.n < p.ziel }));
}
/** Wer sein Ziel verfehlt hat, lädt ein */
export function ergebnis(p) {
  const offen = p.leute.filter((x) => x.n < p.ziel); if (!offen.length) return { art: 'alle', wer: [] };
  return { art: offen.length === p.leute.length ? 'keiner' : 'einer', wer: offen };
}
/** „Ben lud 2× ein · Du 1×“. b = Antwort von pact_history_summary, '' = es gibt noch nichts zu erzählen */
export function bilanzText(b) {
  if (!b || !(b.fertig >= 1)) return ''; const l = b.leute.filter((x) => x.n > 0); if (!l.length) return wahl('Bisher musste niemand einladen.', 'Nobody has had to treat yet.', 'Personne n’a encore dû inviter.');
  const ich = wahl('Du', 'You', 'Toi'); return l.map((x, i) => (i ? `${x.ich ? ich : x.name} ${x.n}×` : wahl(`${x.ich ? 'Du hast' : `${x.name} hat`} ${x.n}× eingeladen`, `${x.ich ? ich : x.name} treated ${x.n}×`, `${x.ich ? 'Tu as' : `${x.name} a`} invité ${x.n}×`))).join(' · ');
}
/** Was ein Workout im Pact verändert hat. vorher = dein Stand davor. Der Server zählt selbst nach, darum gilt sein Wert, sobald er höher ist. */
export function pactSprung(p, vorher) {
  const ich = p && p.leute.find((x) => x.ich); if (!ich) return null; const n = Math.max(ich.n, vorher + 1); const andere = p.leute.filter((x) => !x.ich); const rest = p.ziel - n;
  const vorbei = andere.filter((x) => x.n >= vorher && x.n < n).sort((a, b) => b.n - a.n)[0]; const gleich = andere.filter((x) => x.n === n)[0]; const vorn = andere.length > 0 && andere.every((x) => x.n < n);
  const text = vorher < p.ziel && rest <= 0 ? 'Ziel geschafft. Diese Woche bist du sicher.' : rest < 0 || vorher >= p.ziel ? 'Dein Ziel hast du schon. Das hier ist Zugabe.' : vorbei ? `Du überholst ${vorbei.name}.` : gleich ? `Du holst ${gleich.name} ein.` : vorn ? 'Du liegst vorn.' : rest === 1 ? 'Noch 1 Workout bis zum Ziel.' : `Noch ${rest} Workouts bis zum Ziel.`;
  const stups = andere.filter((x) => x.n < p.ziel && x.n < n && !x.gestupst).sort((a, b) => a.n - b.n)[0] || null;
  return { von: Math.min(vorher, p.ziel), bis: Math.min(n, p.ziel), ziel: p.ziel, text, stups, geschafft: rest <= 0 };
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
export function pactEinladung(p) {
  const url = pactLink.url(p.code); const e = p.einsatz;
  const text = wahl(`Pact: ${p.ziel} Workouts in einer Woche. Wer es nicht schafft, lädt ein: ${e}. Bist du dabei?`, `Pact: ${p.ziel} workouts in one week. Whoever misses it treats the rest: ${e}. Are you in?`, `Pact : ${p.ziel} séances en une semaine. Qui n’y arrive pas invite les autres : ${e}. Tu en es ?`);
  return { art: 'pact', code: p.code, titel: e, text, url, schon: p.leute.map((x) => x.id) };
}
export function pactFehler(e) {
  const m = String((e && e.message) || ''); const c = e && e.code; if (c === 'update') return 'Das geht gerade noch nicht. Schau später noch mal rein.'; if (c === 'netz') return 'Keine Verbindung.';
  const T = [[/pact exists/, 'Du hast in dieser Woche schon einen Pact.'], [/pact full/, 'Dieser Pact ist voll, sechs sind genug.'], [/no money/, 'Kein Geld. Ein Pact ist eine Einladung, keine Wette.'], [/no contacts/, 'Nur den Einsatz, ohne Links und Nummern.'], [/bad pact/, 'Schreib kurz, worum es geht.'], [/nudged already/, 'Schon angestupst. In 12 Stunden wieder.'], [/not now/, 'Das geht gerade nicht.']];
  return (T.find(([r]) => r.test(m)) || [null, 'Das hat gerade nicht geklappt.'])[1];
}

/** marke ändert sich, wenn ein Workout dazukommt. Dann zweimal nachsehen, bis es beim Server ist. */
const STAND = 'cadence.v2.pactstand';
/** Der letzte Stand vom Server. Er steht beim Öffnen sofort da, damit nie kurz die leere Frage aufblitzt. */
const stand = {
  lies: (id) => { try { const x = JSON.parse(localStorage.getItem(STAND) || 'null'); return x && x.uid === id && Array.isArray(x.l) ? x.l.map(pactAus).filter((p) => p.id && p.ende > Date.now() - 4 * TAG) : []; } catch { return []; } },
  setz: (id, l) => { try { localStorage.setItem(STAND, JSON.stringify({ uid: id, l })); } catch { /* privater Modus */ } },
};
export function usePacts({ uid, active, marke, notify }) {
  const [liste, setListe] = useState([]); const [bereit, setBereit] = useState(false); const [gesehen, setGesehen] = useState(() => { try { return localStorage.getItem(GESEHEN) || ''; } catch { return ''; } }); const wer = useRef(uid); wer.current = uid;
  const lade = useCallback(async () => {
    const id = wer.current; if (!CLOUD || !id) return;
    try {
      const r = await ds.rpc('my_week_pacts'); if (wer.current !== id || !r) return; stand.setz(id, r.pacts || []); setListe((r.pacts || []).map(pactAus)); setBereit(true);
      const st = (r.stupser || []).filter((x) => typeof x === 'string'); if (st.length) notify(st.length === 1 ? `${st[0]} stupst dich an` : `${st.length} Freunde stupsen dich an`);
    } catch { setBereit(true); /* offline oder Update fehlt: die Frage bleibt stehen */ }
  }, [notify]);
  useEffect(() => { if (!active || !uid) { setListe([]); setBereit(false); } else setListe((l) => (l.length ? l : stand.lies(uid))); }, [active, uid]);
  useEffect(() => { if (!active || !uid) return undefined; lade(); const a = setTimeout(lade, 2500); const b = setTimeout(lade, 9000); return () => { clearTimeout(a); clearTimeout(b); }; }, [active, uid, marke, lade]);
  useEffect(() => {
    if (!active || !uid) return undefined; const sicht = () => { if (document.visibilityState === 'visible') lade(); };
    const iv = setInterval(sicht, 40000); document.addEventListener('visibilitychange', sicht); return () => { clearInterval(iv); document.removeEventListener('visibilitychange', sicht); };
  }, [active, uid, lade]);
  const tu = useCallback(async (name, args) => { try { const r = await ds.rpc(name, args); await lade(); return r ?? true; } catch (e) { notify(pactFehler(e)); return null; } }, [lade, notify]);
  return {
    ...ordnePacts(liste, Date.now(), gesehen), lade, bereit,
    neu: useCallback(async (einsatz, ziel, naechste) => { const r = await tu('pact_new', { p_stake: einsatz, p_goal: ziel, p_next: naechste }); return r && r.id ? pactAus(r) : null; }, [tu]),
    /** Gleiche Runde noch einmal. War jemand schneller, kommst du in dessen Pact. Ohne Datenbank-Update entsteht ein normaler neuer Pact. { p, frisch } oder null */
    revanche: useCallback(async (alt) => {
      try { const r = await ds.rpc('pact_rematch', { p_id: alt.id }); await lade(); return { p: pactAus(r), frisch: r.frisch === true }; } catch (e) {
        if (!e || e.code !== 'update') { notify(pactFehler(e)); return null; }
        const r = await tu('pact_new', { p_stake: alt.einsatz, p_goal: alt.ziel, p_next: false }); return r && r.id ? { p: pactAus(r), frisch: true } : null;
      }
    }, [tu, lade, notify]),
    /** Wochen in Folge und wer wie oft eingeladen hat. null = noch nichts da oder das Datenbank-Update fehlt */
    bilanz: useCallback(async (id) => { try { const r = await ds.rpc('pact_history_summary', { p_id: id }); return r ? { serie: z(r.serie), fertig: z(r.fertig), leute: (Array.isArray(r.leute) ? r.leute : []).map((x) => ({ id: s(x.id), ich: x.ich === true, name: s(x.name, 24) || 'Jemand', n: z(x.n) })) } : null; } catch { return null; } }, []),
    stups: useCallback((id, wen) => tu('pact_nudge', { p_id: id, p_to: wen }), [tu]), raus: useCallback((id) => tu('pact_leave', { p_id: id }), [tu]),
    /** Gezählte Workouts aller Mitglieder: Tag, Sportart, Dauer, Note. null = das Datenbank-Update fehlt noch */
    einheiten: useCallback(async (id) => { try { const r = await ds.rpc('pact_units', { p_id: id }); return (Array.isArray(r) ? r : []).map((u, i) => ({ id: `p${i}_${s(u.wer)}`, wer: s(u.wer), start: Date.parse(u.start), sport: s(u.sport, 24) || 'other', min: z(u.min), km: 0, note: u.note == null ? null : z(u.note), grund: null })).filter((u) => Number.isFinite(u.start) && u.note > 0); } catch { return null; } }, []),
    weglegen: useCallback((id) => { try { localStorage.setItem(GESEHEN, id); } catch { /* privater Modus */ } setGesehen(id); }, []),
  };
}
