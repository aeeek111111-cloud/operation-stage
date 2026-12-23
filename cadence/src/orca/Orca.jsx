/* Der Orca als Bild: Menü, Kopfzeilen, App-Zeichen. Der Start-Bildschirm steht in start.mjs und start.js. */
import klein from './orca-klein.webp';
import mini from './orca-mini.webp'; // fertig verkleinert, damit er im Menü und in der Kopfzeile nicht körnig wird
import { WORT } from './wort.js';

/** ziel: Hier landet der Orca vom Start-Bildschirm. */
export const OrcaBild = ({ size = 40, className = '', ziel = false, style }) => <img src={size <= 32 ? mini : klein} alt="" width={size} height={size} draggable={false} data-orca-ziel={ziel ? '' : undefined} className={`block max-w-none shrink-0 select-none ${className}`} style={{ width: size, height: size, ...style }} />;
/** Der Schriftzug, derselbe wie beim Start. x ist die Höhe der kleinen Buchstaben. */
export function OrcaWort({ x = 12, farbe = 'currentColor', className = '' }) {
  const [a, b, w, h] = WORT.kasten; const k = x / WORT.x;
  return <svg role="img" aria-label="Orcaloo" width={w * k} height={h * k} viewBox={`${a} ${b} ${w} ${h}`} className={`block shrink-0 text-obsidian ${className}`}><path d={WORT.pfad} fill={farbe} stroke={farbe} strokeWidth={x < 16 ? 14 : 0} /></svg>;
}
export const TabOrca = ({ size = 24, className = '' }) => <OrcaBild size={size + 4} className="-m-[2px] transition-opacity duration-300" style={{ opacity: /obsidian/.test(className) ? 1 : 0.5 }} />;
