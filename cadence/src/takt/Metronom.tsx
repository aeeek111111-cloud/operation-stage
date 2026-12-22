/* React-Hülle um den Taktgeber: zeigt sofort ein flaches Bild und tauscht es gegen das 3D-Metronom, sobald es bereit ist. */
import { useEffect, useRef, useState } from 'react';
import tokens from '../design/tokens.json';
import { A_BODY } from '../ui/kit.jsx';
import { PIVOT } from './formen';
import { TaktEngine, ruhigeBewegung, type TaktEreignis, type TaktZustand } from './taktEngine';

interface Props {
  zustand: TaktZustand;
  /** Was ein Screenreader hört */
  label: string;
  hoehe?: number | string;
  className?: string;
  /** Nadel lässt sich ziehen */
  greifbar?: boolean;
  /** Tab sichtbar und kein Sheet darüber */
  aktiv?: boolean;
  /** reagiert auf taktSignal() */
  hoert?: boolean;
  onZug?: (an: boolean) => void;
  onKlick?: () => void;
  onVersprochen?: () => void;
  onGleichtakt?: () => void;
}

/** Ein echtes Ereignis ans Metronom melden, egal von wo in der App */
export function taktSignal(e: TaktEreignis) {
  try { window.dispatchEvent(new CustomEvent('takt', { detail: e })); } catch { /* alte Browser */ }
}

export function Metronom({ zustand, label, hoehe = 320, className = '', greifbar = false, aktiv = true, hoert = false, onZug, onKlick, onVersprochen, onGleichtakt }: Props) {
  const stage = useRef<HTMLDivElement>(null); const eng = useRef<TaktEngine | null>(null); const [da, setDa] = useState(false);
  const cb = useRef({ onZug, onKlick, onVersprochen, onGleichtakt }); cb.current = { onZug, onKlick, onVersprochen, onGleichtakt };
  const z = useRef(zustand); z.current = zustand;
  useEffect(() => {
    if (!stage.current) return undefined;
    try {
      const e = new TaktEngine(stage.current, {
        zug: (an) => cb.current.onZug?.(an), klick: () => cb.current.onKlick?.(), versprochen: () => cb.current.onVersprochen?.(), gleichtakt: () => cb.current.onGleichtakt?.(),
      }, greifbar);
      eng.current = e; e.set(z.current); setDa(true);
      if (typeof window !== 'undefined') (stage.current as HTMLDivElement & { __takt?: TaktEngine }).__takt = e;
    } catch (err) { console.warn('Takt ohne 3D', err); }
    return () => { eng.current?.destroy(); eng.current = null; };
  }, [greifbar]);
  const schluessel = JSON.stringify(zustand);
  useEffect(() => { eng.current?.set(z.current); }, [schluessel]);
  useEffect(() => { eng.current?.zeige(aktiv); }, [aktiv, da]);
  useEffect(() => {
    if (!hoert) return undefined;
    const f = (e: Event) => eng.current?.ereignis((e as CustomEvent<TaktEreignis>).detail);
    // Neigung nur dort, wo das Gerät sie ohne Nachfrage liefert (Android, iPhone-App)
    const o = (e: DeviceOrientationEvent) => { if (e.gamma != null && e.beta != null) eng.current?.neige(e.gamma / 40, (e.beta - 45) / 60); };
    window.addEventListener('takt', f); window.addEventListener('deviceorientation', o);
    return () => { window.removeEventListener('takt', f); window.removeEventListener('deviceorientation', o); };
  }, [hoert]);
  const w = (zustand.eigene.ausschlag * 180) / Math.PI;
  return (
    <div ref={stage} role="img" aria-label={label} data-noswipe="" className={`relative select-none overflow-hidden ${className}`} style={{ height: hoehe, touchAction: greifbar ? 'pan-y' : undefined, cursor: greifbar ? 'grab' : undefined }}>
      {!da && (
        <svg viewBox="260 -20 532 476" aria-hidden="true" className="absolute inset-0 h-full w-full">
          <path d={A_BODY as string} fill={tokens.farben.linie} fillRule="evenodd" />
          <g style={{ transformOrigin: `${PIVOT[0]}px ${PIVOT[1]}px`, transform: ruhigeBewegung() ? undefined : `rotate(${w.toFixed(1)}deg)` }}><path d={`M${PIVOT[0] - 7} ${PIVOT[1]}L${PIVOT[0]} ${PIVOT[1] - 224}L${PIVOT[0] + 7} ${PIVOT[1]}Z`} fill={tokens.farben.obsidian} /><circle cx={PIVOT[0]} cy={PIVOT[1]} r="17" fill={tokens.farben.obsidian} /></g>
        </svg>
      )}
    </div>
  );
}
