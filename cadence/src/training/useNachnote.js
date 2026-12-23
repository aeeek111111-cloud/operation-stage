/* Ältere Einträge bekommen einmal die heutige, strengere Note, samt Begründung. So sehen App, Pact und Rivale dieselbe Zahl. */
import { useEffect, useRef } from 'react';
import { sprache } from '../lib/i18n.js';
import { benote } from '../lib/workoutCoach.js';

const veraltet = (a, ab) => a.start > ab && a.source === 'gps' && a.score > 0 && a.von !== 'ki' && ((a.tele || {}).c || {}).v !== 2;
export function useNachnote({ aktiv, acts, speichere }) {
  const fertig = useRef(new Set());
  useEffect(() => {
    if (!aktiv || !acts) return; const ab = Date.now() - 30 * 86400000; const alt = acts.filter((a) => veraltet(a, ab) && !fertig.current.has(a.id)); if (!alt.length) return;
    alt.forEach((a) => fertig.current.add(a.id)); speichere(alt.map((a) => benote(a, acts, sprache())), { silent: true });
  }, [aktiv, acts, speichere]);
}
