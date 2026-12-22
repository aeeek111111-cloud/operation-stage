/* Ein bis sieben Workouts pro Woche */
import { fx } from '../core/fx.js';
import { Press } from './kit.jsx';

export function WortWahl({ value, onChange, label = 'Workouts pro Woche' }) {
  return (
    <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <Press key={n} role="radio" aria-checked={value === n} onClick={() => { fx.tick(); onChange(n); }} className={`tnum flex h-[48px] items-center justify-center rounded-full text-f16 font-semibold ${value === n ? 'ink' : 'soft'}`}>{n}</Press>
      ))}
    </div>
  );
}
