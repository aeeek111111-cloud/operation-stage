/**
 * Active training, peripheral: the sheet's outer bezel breathes as a soft pace horizon (matcha when
 * you run faster than your target, pearl on pace, champagne when slower), a watchmaker cadence
 * hairline ticks along the bottom at your real step rhythm, and a claimed Revier hex bleeds into
 * the glass like ink. Peripheral vision only; the numbers stay where they are.
 */
import { useEffect, useRef } from 'react';
import { genomeAudio, haptic } from '../genome/genomeAudio';
import '../../avran/styles';

export function PaceHorizon({ pace, target, paused, spm }: { pace: number; target: number; paused: boolean; spm: number }) {
  const box = useRef<HTMLDivElement>(null);
  const d = pace > 0 && target > 0 ? (target - pace) / target : 0; // > 0: faster than target
  const tone = paused || !pace ? 'idle' : d > 0.03 ? 'fast' : d < -0.05 ? 'slow' : 'even';
  const strength = paused || !pace ? 0.25 : Math.min(1, 0.45 + Math.abs(d) * 4);
  /* a claimed hex: ink bleeds from the centre */
  useEffect(() => {
    const on = () => {
      const el = box.current;
      if (!el) return;
      const i = document.createElement('i');
      i.className = 'ph-ink';
      el.appendChild(i);
      haptic([10, 40, 10]);
      genomeAudio.drop(3);
      window.setTimeout(() => i.remove(), 2400);
    };
    window.addEventListener('cad:terr', on);
    return () => window.removeEventListener('cad:terr', on);
  }, []);
  const beat = spm > 40 ? 60 / spm : 0;
  return (
    <div ref={box} className={`ph is-${tone}`} style={{ ['--ph-k' as string]: strength.toFixed(3) }} aria-hidden>
      <i className="ph-bezel" />
      {beat > 0 && !paused && (
        <span className="ph-cad">
          <i style={{ animationDuration: `${(beat * 8).toFixed(3)}s` }} />
        </span>
      )}
    </div>
  );
}
