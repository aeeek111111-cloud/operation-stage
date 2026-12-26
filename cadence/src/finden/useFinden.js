/* Neue Freunde finden, ohne Date. Wer mitmacht, wer passt und ob beide wollen, entscheidet der Server. Ein einseitiges Ja erfährt niemand. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLOUD } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { menschAus } from '../date/dates.ts';

const KEY = 'cadence.v2.finden'; const merk = { lies: () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }, setz: (an) => { try { if (an) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* privat */ } } };
const LEER = { bereit: false, drin: false, gender: '', seeks: [], leute: [], likes: null, offen: true, gesperrt: false, fest: false, aenderbar: false };
/** Likes für heute. Wie viele es sind, entscheidet der Server nach den neuen Leuten in deiner Nähe. null = kein Limit bekannt */
const likesAus = (l) => (l && Number.isFinite(l.rest) ? { max: l.max, rest: Math.max(0, l.rest) } : null);
export function findenFehler(e) {
  const c = String((e && e.code) || ''); const m = String((e && e.message) || '');
  if (c === 'update') return 'Das geht gerade noch nicht. Schau später noch mal rein.'; if (c === 'netz') return 'Keine Verbindung.'; if (/adults/.test(m)) return 'Trag zuerst dein Alter im Profil ein. Freunde finden geht ab 18.';
  if (/photo first/.test(m)) return 'Füge zuerst ein Foto von dir hinzu.'; if (/train first/.test(m)) return 'Mach zuerst ein Workout, dann öffnet sich Freunde.'; if (/too many/.test(m)) return 'Für heute genug. Morgen geht es weiter.'; if (/not possible/.test(m)) return 'Das geht mit dieser Person gerade nicht.';
  return 'Das hat gerade nicht geklappt.';
}
export function useFinden({ uid, active, offen, stadt, notify, onFreund }) {
  const [st, setSt] = useState(LEER); const [da, setDa] = useState(merk.lies); const wer = useRef(uid); wer.current = uid; const weg = useRef(new Set()); const [letzter, setLetzter] = useState(null);
  const lade = useCallback(async () => {
    const id = wer.current; if (!CLOUD || !id) return;
    try {
      const r = await ds.rpc('friend_deck', { p_km: 250 }); if (wer.current !== id || !r) return;
      // Was du gerade weggewischt hast, darf eine alte Antwort nicht zurückbringen
      setSt({ bereit: true, offen: r.offen !== false, gesperrt: r.gesperrt === true, fest: r.fest === true, aenderbar: 'gewaehlt' in r, drin: r.drin === true, gender: r.gender || '', seeks: Array.isArray(r.seeks) ? r.seeks : [], likes: likesAus(r.likes), leute: (Array.isArray(r.leute) ? r.leute : []).map(menschAus).filter((m) => m.id && !weg.current.has(m.id)) }); setDa(true); merk.setz(true);
    } catch (e) { if (e && e.code === 'update') { setDa(false); merk.setz(false); } /* sonst offline: Stand bleibt */ }
  }, []);
  useEffect(() => { weg.current = new Set(); setLetzter(null); if (active && uid) lade(); else setSt(LEER); }, [active, uid, stadt, lade]);
  useEffect(() => { if (!active || !uid || !offen) return undefined; lade(); const iv = setInterval(() => { if (document.visibilityState === 'visible') lade(); }, 90000); return () => clearInterval(iv); }, [active, uid, offen, lade]);
  const rein = useCallback(async ({ gender, seeks }) => { try { await ds.rpc('friend_join', { p_seeks: seeks, p_gender: gender || null }); await lade(); return true; } catch (e) { notify(findenFehler(e)); return false; } }, [lade, notify]);
  const raus = useCallback(async () => { try { await ds.rpc('friend_leave'); weg.current = new Set(); setLetzter(null); await lade(); return true; } catch (e) { notify(findenFehler(e)); return false; } }, [lade, notify]);
  /** Karte sofort weg, Server danach. Geht es schief, kommt sie zurück. */
  const wisch = useCallback(async (m, ja) => {
    const id = wer.current; weg.current.add(m.id); setSt((s) => ({ ...s, likes: ja && s.likes ? { ...s.likes, rest: Math.max(0, s.likes.rest - 1) } : s.likes, leute: s.leute.filter((x) => x.id !== m.id) })); setLetzter(m);
    try {
      const r = await ds.rpc('friend_swipe', { p_to: m.id, p_yes: ja }); if (wer.current !== id) return false;
      if (r && r.likes) setSt((s) => ({ ...s, likes: likesAus(r.likes) }));
      if (r && r.beide) { setLetzter(null); await onFreund(m.id); return true; }
    } catch (e) { if (wer.current !== id) return false; weg.current.delete(m.id); setLetzter(null); setSt((s) => ({ ...s, leute: [m, ...s.leute.filter((x) => x.id !== m.id)] })); notify(findenFehler(e)); lade(); }
    return false;
  }, [lade, notify, onFreund]);
  const zurueck = useCallback(async () => { const m = letzter; if (!m) return; setLetzter(null); try { await ds.rpc('friend_undo', { p_to: m.id }); weg.current.delete(m.id); setSt((s) => ({ ...s, leute: [m, ...s.leute.filter((x) => x.id !== m.id)] })); lade(); } catch (e) { notify(findenFehler(e)); } }, [lade, letzter, notify]);
  return { ...st, da, letzter, lade, rein, raus, wisch, zurueck };
}
