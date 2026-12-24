/* Direkt nach dem Workout: was es im Pact bewegt hat. Eine Zahl springt weiter, eine Perle kommt dazu, und wer hinten liegt, bekommt einen Stups. */
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Hand, Loader2 } from 'lucide-react';
import { Haptics, SoundEngine } from '../core/fx.js';
import { EINSAETZE, pactSprung } from '../lib/pacts.js';
import { Press, RollingNumber, useApp } from '../ui/kit.jsx';

/** vorher = eigener Stand, bevor dieses Workout dazukam */
export function PactSprung({ vorher }) {
  const { pacts } = useApp(); const still = useReducedMotion(); const p = pacts.da; const x = pactSprung(p, vorher); const [da, setDa] = useState(!!still); const [busy, setBusy] = useState(false); const [wen, setWen] = useState(null);
  useEffect(() => { if (da) return undefined; const h = setTimeout(() => { setDa(true); Haptics.tap('medium'); }, 900); return () => clearTimeout(h); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!x) return null; const n = da ? x.bis : x.von; const ziel = wen || x.stups; const fertig = !!wen && !busy && !(x.stups && x.stups.id === wen.id);
  const stups = async () => { setWen(ziel); setBusy(true); const ok = await pacts.stups(p.id, ziel.id); setBusy(false); if (ok) { SoundEngine.impact(); Haptics.impact(); } else setWen(null); };
  return (
    <section className="mx-auto mt-7 w-full border-y hair py-5 text-center" data-sprung={`${x.von}-${x.bis}`} aria-label={`Pact: ${x.von} von ${x.ziel} auf ${x.bis} von ${x.ziel}`}>
      <p className="text-f14 text-grau">Pact · <span translate={EINSAETZE.includes(p.einsatz) ? undefined : 'no'}>{p.einsatz}</span></p>
      <p className="serif tnum mt-1.5 text-f48 leading-none" aria-hidden="true"><RollingNumber value={n} /><span className="text-f24 text-nebel"> / {x.ziel}</span></p>
      <span aria-hidden className="mt-3.5 flex items-center justify-center gap-[7px]">{Array.from({ length: x.ziel }, (_, i) => <motion.span key={i} initial={false} animate={{ scale: da && i >= x.von && i < x.bis ? [0.4, 1.45, 1] : 1 }} transition={{ duration: 0.55, ease: 'easeOut' }} className={`h-[11px] w-[11px] rounded-full ${i < n ? 'perlpunkt' : 'border border-[rgba(17,17,19,.2)]'}`} />)}</span>
      <motion.p initial={false} animate={{ opacity: da ? 1 : 0 }} className={`mt-3.5 text-f16 font-medium leading-snug ${x.geschafft ? 'text-salbei' : ''}`} aria-live="polite">{x.text}</motion.p>
      {ziel && <Press disabled={busy || !!wen} onClick={stups} className="soft mx-auto mt-4 flex h-[44px] max-w-full items-center justify-center gap-2 rounded-full px-5 text-f14 font-semibold disabled:opacity-60">{busy ? <Loader2 size={16} className="spin" /> : <><Hand size={16} className="shrink-0" /> <span className="truncate">{fertig ? `${ziel.name} ist angestupst` : `${ziel.name} anstupsen`}</span></>}</Press>}
    </section>
  );
}
