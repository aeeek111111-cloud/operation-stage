/* DE | EN | FR: kleiner Glas-Schalter, wechselt sofort */
import { SPRACHEN, setzeSprache, useSprache, wahl } from '../lib/i18n.js';
import { Haptics } from '../core/fx.js';

export function SprachWahl({ className = '' }) {
  const l = useSprache();
  return (
    <div className={`seg flex h-[34px] items-center rounded-full p-[3px] ${className}`} role="radiogroup" aria-label={wahl('Sprache', 'Language', 'Langue')} translate="no">
      {SPRACHEN.map((s) => <button key={s.id} type="button" role="radio" aria-checked={l === s.id} aria-label={s.name} lang={s.id} onClick={() => { Haptics.tap(); setzeSprache(s.id); }} className={`tap relative h-[28px] min-w-[38px] rounded-full px-2 text-f12 font-semibold ${l === s.id ? 'tropfen text-obsidian' : 'text-grau'}`}>{s.kurz}</button>)}
    </div>
  );
}
