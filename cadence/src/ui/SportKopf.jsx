/* Bild zu einer Sportart, ganz ohne fremde Fotos: helles Glas, ihr Zeichen und auf Wunsch ihr Wort in großer Schrift.
   Passt immer zur Sportart und kann nie leer bleiben. */
import { SPORTS, sportOf, sportWort } from '../core/basis.jsx';
import { t } from '../lib/i18n.js';

const GRUND = 'linear-gradient(160deg,#FFFFFF,#F3F3F6 62%,#E4E4E9)';
export function SportKopf({ sport, wort = false }) {
  const S = SPORTS[sport] || sportOf(sport); const w = t(sportWort(sport));
  return (
    <span aria-hidden className="absolute inset-0 block overflow-hidden" data-sportkopf={sport} style={{ background: GRUND }}>
      {wort && <span className={`serif absolute bottom-3 left-5 whitespace-nowrap leading-none ${w.length > 10 ? 'text-f34' : w.length > 7 ? 'text-f48' : 'text-f72'}`}>{w}</span>}
      <span className={`soft klar absolute right-5 grid h-[62px] w-[62px] place-items-center rounded-full ${wort ? 'bottom-5' : 'top-[52px]'}`}><S.icon size={25} strokeWidth={1.5} /></span>
    </span>
  );
}
/** Dasselbe als kleine Kachel in Listen */
export function SportKachel({ sport, size = 58 }) { const S = SPORTS[sport] || sportOf(sport); return <span aria-hidden className="soft klar grid shrink-0 place-items-center rounded-[18px]" style={{ width: size, height: size }}><S.icon size={Math.round(size * 0.38)} strokeWidth={1.5} /></span>; }
