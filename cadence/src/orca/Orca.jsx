/* Der Orca als Bild: Menü, Kopfzeilen, App-Zeichen. Der Start-Bildschirm steht in start.mjs und start.js. */
import klein from './orca-klein.webp';
import mini from './orca-mini.webp'; // fertig verkleinert, damit er im Menü und in der Kopfzeile nicht körnig wird
import wort from './wort.webp';
import wortKlein from './wort-klein.webp';

/** ziel: Hier landet der Orca vom Start-Bildschirm. */
export const OrcaBild = ({ size = 40, className = '', ziel = false, style }) => <img src={size <= 32 ? mini : klein} alt="" width={size} height={size} draggable={false} data-orca-ziel={ziel ? '' : undefined} className={`block max-w-none shrink-0 select-none ${className}`} style={{ width: size, height: size, ...style }} />;
/** Schriftzug aus dem Logo. Klein und in Kopfzeilen die kräftigere Fassung, damit man ihn lesen kann. */
export const OrcaWort = ({ height = 30, hell = false, glas = false, className = '' }) => <img src={glas ? wort : wortKlein} alt="Orcaloo" draggable={false} className={`block shrink-0 select-none ${className}`} style={{ height, width: height * (720 / 204), filter: hell ? 'brightness(0) invert(1)' : undefined }} />;
export const TabOrca = ({ size = 24, className = '' }) => <OrcaBild size={size + 4} className="-m-[2px] transition-opacity duration-300" style={{ opacity: /obsidian/.test(className) ? 1 : 0.5 }} />;
