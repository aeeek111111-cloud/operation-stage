/* Kleine Szenen und die Wahl Kaffee oder Matcha */


const DRINKS = { coffee: { label: 'Kaffee', de: 'Kaffee' }, matcha: { label: 'Matcha', de: 'Matcha' } };
export function DrinkToggle({ value, onChange, text = '', className = '' }) {
  return (
    <span role="radiogroup" aria-label="Danach: Kaffee oder Matcha" className={`flex shrink-0 rounded-full bg-dunst p-[3px] ${className}`}>
      {['coffee', 'matcha'].map((k) => (
        <button key={k} type="button" role="radio" aria-checked={value === k}
          onClick={(e) => { e.stopPropagation(); if (value === k) return; onChange(k); Scenes.play({ type: 'drink', kind: k, text }); }}
          className={`tap h-[28px] rounded-full px-2.5 text-f12 font-semibold ${value === k ? 'bg-white text-obsidian shadow-[0_1px_3px_rgba(17,17,19,.12)]' : 'text-grau'}`}>{DRINKS[k].label}</button>
      ))}
    </span>
  );
}

/* ── Signature-Szenen: Türsteher · Kaffee/Matcha-Füllung (tap to dismiss, reduced motion) ── */
export const Scenes = (() => { const l = new Set(); return { play: (x) => l.forEach((f) => f(x)), on: (f) => { l.add(f); return () => { l.delete(f); }; } }; })();
