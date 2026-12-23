/* Das Schloss vor Date: ein kantiges Vorhängeschloss aus dunklem Stahl, als echtes 3D-Modell gerendert (zwei Lagen: Bügel und Körper).
   Öffnet sich Date, springt der Bügel hoch. Bewegt wird nur transform. */
import { motion, useReducedMotion } from 'framer-motion';
import buegel from '../design/glas/schloss-buegel.webp';
import koerper from '../design/glas/schloss-koerper.webp';

const HUB = 140;   // so weit springt der Bügel auf, das kurze Ende ist dann frei
export function Schloss({ stufe = 0, className = '' }) {
  const still = useReducedMotion(); const id = `schloss-schatten-${stufe}`;
  return (
    <div aria-hidden className={`mx-auto ${className}`} data-schloss={stufe}>
      <svg viewBox="120 -86 660 990" className="block w-full overflow-visible">
        <defs><radialGradient id={id}><stop offset="0" stopColor="rgba(17,17,19,.42)" /><stop offset=".55" stopColor="rgba(17,17,19,.16)" /><stop offset="1" stopColor="rgba(17,17,19,0)" /></radialGradient></defs>
        <ellipse cx="456" cy="846" rx="330" ry="34" fill={`url(#${id})`} />
        <motion.image href={buegel} x="241" y="63" width="418" height="700" initial={false} animate={{ y: stufe ? -HUB : 0 }} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 15 }} />
        <image href={koerper} x="146" y="376" width="608" height="457" />
      </svg>
    </div>
  );
}
