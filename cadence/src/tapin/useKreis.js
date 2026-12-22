/* Dein Kreis: Freund:innen und bestätigte Trainingspartner mit gemeinsamen Stunden, und für wen du bürgst */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLOUD, WD, dayDiff } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { rundeFehler, stdText } from '../runden/runden.ts';

export function useKreis({ uid, active, minuten, freunde, notify }) {
  const [st, setSt] = useState({ fuerMich: 0, leute: [] }); const wer = useRef(uid); wer.current = uid;
  const lade = useCallback(async () => { const id = wer.current; if (!CLOUD || !id) return; try { const r = await ds.rpc('my_circle'); if (wer.current === id && r) setSt({ fuerMich: r.fuer_mich || 0, leute: r.leute || [] }); } catch { /* offline oder Update fehlt */ } }, []);
  useEffect(() => { if (active && uid) lade(); else setSt({ fuerMich: 0, leute: [] }); }, [active, uid, minuten, freunde, lade]);
  const buerge = useCallback(async (id, an) => { setSt((s) => ({ ...s, leute: s.leute.map((x) => (x.id === id ? { ...x, buerge: an } : x)) })); try { await ds.rpc('vouch', { p_to: id, p_on: an }); fx.sync(); if (an) notify('Du bürgst jetzt'); } catch (e) { notify(rundeFehler(e)); } lade(); }, [lade, notify]);
  return { ...st, lade, buerge, von: (id) => st.leute.find((x) => x.id === id) || null };
}
const zuletzt = (d) => { if (!d) return ''; const n = -dayDiff(`${d}T12:00:00`); return n <= 0 ? 'heute aktiv' : n === 1 ? 'gestern aktiv' : n < 7 ? `zuletzt ${WD[new Date(`${d}T12:00:00`).getDay()]}.` : n < 60 ? `zuletzt vor ${Math.floor(n / 7)} Wo.` : ''; };
/** Präsenz-Zeile: „6 Std. zusammen · gestern aktiv“ */
export const praesenz = (x, live = null) => [x && x.min ? `${stdText(x.min)} zusammen` : '', live ? 'trainiert gerade' : x ? zuletzt(x.zuletzt) : ''].filter(Boolean).join(' · ') || 'Noch nicht zusammen trainiert';
