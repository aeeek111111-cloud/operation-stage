/* Die Glocke. Was offen ist, rechnet das Handy aus Chats, Freunden und Dates. Was passiert ist, merkt sich der Server (supabase/migrations/news_bell.sql). */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CLOUD } from '../core/basis.jsx';
import { byId, ds } from '../core/backend.js';
import { roh, t } from '../lib/i18n.js';

const TAG = 86400000; const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
export const EINSATZ = (x) => { const w = str(x, 40); return ['Kaffee', 'Matcha', 'Abendessen'].includes(w) ? t(w) : w; };
const aus = (r) => ({ id: str(r.id, 40), art: str(r.art, 20), von: str(r.von, 40), name: str(r.name, 24) || 'Jemand', foto: /^https:/.test(r.foto || '') ? r.foto : null, ref: str(r.ref, 80), titel: str(r.titel, 80), at: Date.parse(r.at) || 0, neu: r.seen !== true });
/** Ein Satz je Ereignis. Namen und eigene Titel werden nicht übersetzt, darum fertig zusammengesetzt. */
export function neuText(x) {
  const n = x.name;
  switch (x.art) {
    case 'like': return 'Jemand möchte mit dir trainieren'; case 'anfrage': return `${n} möchte dein Freund sein`; case 'freund': return `Du und ${n} seid jetzt befreundet`; case 'pact_ja': return `${n} macht bei deinem Pact mit`; case 'duell_ja': return `${n} ist jetzt dein Rivale`;
    case 'stups': return `${n} stupst dich an`; case 'training': return `${n} schlägt ein Workout vor`; case 'training_ja': return `${n} hat zugesagt`; case 'absage': return `${n} hat abgesagt`; case 'nachricht': return `${n} hat dir geschrieben`;
    case 'date': return `${n} schlägt dir ein Workout vor`; case 'date_ja': return `${n} ist dabei`; case 'event_ja': return `${n} kommt zu deinem Event`; case 'event_weg': return `${n} hat das Event abgesagt`;
    case 'einladung': { const a = x.was || x.titel.split(' ')[0]; return a === 'pact' ? `${n} lädt dich in einen Pact ein` : a === 'rivale' ? `${n} fordert dich heraus` : a === 'club' ? `${n} lädt dich in einen Club ein` : a === 'event' ? `${n} lädt dich zu einem Event ein` : `${n} möchte mit dir trainieren`; }
    default: return '';
  }
}
export const neuUnter = (x) => { if (x.art === 'like') return 'Wer es ist, siehst du nach deinem Ja'; const v = x.art === 'einladung' && !x.was ? x.titel.split(' ').slice(1).join(' ') : x.titel; const w = x.art === 'einladung' ? x.was || x.titel.split(' ')[0] : x.art; return w === 'pact' || w === 'pact_ja' ? EINSATZ(v) : w === 'rivale' ? 'Sieben Tage' : v; };

export function useNeues({ uid, active, data, dates, pacts, notify, marke }) {
  const [st, setSt] = useState({ likes: null, liste: [], da: false }); const wer = useRef(uid); wer.current = uid; const kennt = useRef(null);
  const lade = useCallback(async () => {
    const id = wer.current; if (!CLOUD || !id) return;
    try {
      const r = await ds.rpc('my_news'); if (wer.current !== id || !r) return; const liste = (Array.isArray(r.liste) ? r.liste : []).map(aus).filter((x) => x.id && neuText(x));
      // Banner nur für das, was sonst niemand meldet. Nachrichten, Anfragen und Dates haben schon eins.
      if (kennt.current) { const f = liste.filter((x) => x.neu && ['like', 'pact_ja', 'duell_ja', 'event_ja'].includes(x.art) && kennt.current.get(x.id) !== x.at); const l = f.filter((x) => x.art === 'like').length; if (l > 0) notify(l === 1 ? 'Jemand möchte mit dir trainieren' : `${l} Leute möchten mit dir trainieren`); else if (f[0]) notify(neuText(f[0])); }
      kennt.current = new Map(liste.map((x) => [x.id, x.at])); setSt({ likes: Number(r.likes) || 0, liste, da: true });
    } catch { /* offline oder Update fehlt: Offenes zeigt die Glocke trotzdem */ }
  }, [notify]);
  useEffect(() => {
    kennt.current = null; setSt({ likes: null, liste: [], da: false }); if (!active || !uid) return undefined; lade();
    const f = () => { if (document.visibilityState === 'visible') lade(); }; const iv = setInterval(f, 45000); document.addEventListener('visibilitychange', f); return () => { clearInterval(iv); document.removeEventListener('visibilitychange', f); };
  }, [active, uid, lade]);
  useEffect(() => { if (!active || !uid || !kennt.current) return undefined; const h = setTimeout(lade, 700); return () => clearTimeout(h); }, [marke]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Wartet auf deine Antwort */
  const offen = useMemo(() => {
    if (!data) return []; const l = []; const zu = data.blocked || {}; const jetzt = Date.now(); const mensch = (id) => { const p = byId(id); return p ? { von: id, name: p.name, foto: (p.photos || [])[0] || null } : null; };
    Object.entries(data.friends || {}).forEach(([id, f]) => { const m = !zu[id] && f.status === 'pending' && f.dir === 'in' && mensch(id); if (m) l.push({ id: `f${id}`, art: 'anfrage', titel: '', at: f.at || 0, ...m }); });
    const drin = new Set([pacts.da, pacts.bald].filter(Boolean).map((p) => p.code));
    Object.entries(data.chats || {}).forEach(([id, ms]) => { if (zu[id]) return; const m = mensch(id); if (!m) return; (ms || []).forEach((x) => {
      if (x.from === 'me') return; if (x.type === 'proposal' && x.status === 'pending' && x.session.start > jetzt) l.push({ id: x.id, art: 'training', titel: x.session.title, at: x.ts, ...m });
      if (x.type === 'einladung' && !x.status && jetzt - x.ts < 7 * TAG && !(x.einladung.art === 'pact' && drin.has(x.einladung.code)) && ['pact', 'rivale'].includes(x.einladung.art)) l.push({ id: x.id, art: 'einladung', was: x.einladung.art, titel: x.einladung.titel, at: x.ts, e: x.einladung, ...m });
    }); });
    (dates.liste || []).forEach((v) => { if (!v.ja && !v.vonMir) l.push({ id: `d${v.id}`, art: 'date', titel: '', at: jetzt - 1, von: v.mensch.id, name: v.mensch.name, foto: (v.mensch.photos || [])[0] || null }); });
    return l.sort((a, b) => b.at - a.at);
  }, [data, dates.liste, pacts.da, pacts.bald]);
  const schon = new Set(offen.map((x) => `${x.art}:${x.art === 'training' || x.art === 'einladung' ? x.id : x.von}`)); const gelesen = (x) => x.art === 'nachricht' && ((data && data.reads) || {})[x.von] >= x.at - 2000;
  const liste = st.liste.filter((x) => !schon.has(`${x.art}:${x.art === 'training' || x.art === 'einladung' ? x.ref : x.von}`) && !['anfrage', 'date'].includes(x.art)).map((x) => (gelesen(x) ? { ...x, neu: false } : x));
  const gesehen = useCallback(async () => { try { await ds.rpc('news_seen'); setSt((s) => ({ ...s, liste: s.liste.map((x) => ({ ...x, neu: false })) })); } catch { /* beim nächsten Mal */ } }, []);
  return { offen, liste, likes: st.likes, da: st.da, zahl: offen.length + liste.filter((x) => x.neu).length, lade, gesehen, satz: (x) => roh(t(neuText(x))) };
}
