/* DE | EN | FR: kleiner Schalter, wechselt sofort */
import { SPRACHEN, setzeSprache, useSprache, wahl } from '../lib/i18n.js';
import { Segmented } from './kit.jsx';

export function SprachWahl({ className = '' }) {
  const l = useSprache();
  return <Segmented small className={`w-[138px] ${className}`} label={wahl('Sprache', 'Language', 'Langue')} translate="no" value={l} onChange={setzeSprache} options={SPRACHEN.map((s) => ({ value: s.id, label: s.kurz, name: s.name, lang: s.id }))} />;
}
