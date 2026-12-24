/* Was das laufende Workout gerade anzeigt, auch wenn das Blatt zu ist. LiveSheet.jsx meldet sich hier an, die Pille auf Heute liest jede Sekunde mit. */
import { useEffect, useState } from 'react';

let lies = null; const hoerer = new Set(); const ruf = () => hoerer.forEach((f) => f());
/** f gibt { sport, sek, pause } zurück. null = kein Workout läuft. */
export function meldeLive(f) { lies = f; ruf(); }
export function useLive() {
  const [stand, setStand] = useState(() => (lies ? lies() : null));
  useEffect(() => { const f = () => setStand(lies ? lies() : null); f(); hoerer.add(f); const t = setInterval(() => { if (lies) f(); }, 1000); return () => { hoerer.delete(f); clearInterval(t); }; }, []);
  return stand;
}
