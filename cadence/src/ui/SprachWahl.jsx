/* DE | EN | FR: kleiner Schalter, wechselt sofort */
import { SPRACHEN, setzeSprache, useSprache, wahl } from '../lib/i18n.js';
import { Segmented } from './kit.jsx';

export function SprachWahl({ className = '', breit = 138 }) {
  const l = useSprache();
  return <Segmented small className={`shrink-0 ${className}`} style={{ width: breit, touchAction: 'pan-y' }} label={wahl('Sprache', 'Language', 'Langue')} translate="no" value={l} onChange={setzeSprache} options={SPRACHEN.map((s) => ({ value: s.id, label: s.kurz, name: s.name, lang: s.id }))} />;
}
