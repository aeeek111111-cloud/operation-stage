/* Workouts pro Woche. Das Wochenziel beginnt bei 2, ein Pact bei 1 */
import { fx } from '../core/fx.js';
import { Press } from './kit.jsx';

export function WortWahl({ value, onChange, label = 'Workouts pro Woche', ab = 1 }) {
  return (
    <div className={`grid gap-1.5 ${ab > 1 ? 'grid-cols-6' : 'grid-cols-7'}`} role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5, 6, 7].filter((n) => n >= ab).map((n) => (
        <Press key={n} role="radio" aria-checked={value === n} onClick={() => { fx.tick(); onChange(n); }} className={`tnum flex h-[48px] items-center justify-center rounded-full text-f16 font-semibold ${value === n ? 'ink' : 'soft'}`}>{n}</Press>
      ))}
    </div>
  );
}
