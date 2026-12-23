/* Das Schloss vor Date: von Hand gezeichnet, schwarze Tinte auf Weiß. Zwei Lagen, damit der Bügel aufspringen kann.
   Öffnet sich Date, rutscht er hoch: links steckt er noch, rechts ist er frei. Bewegt wird nur transform. */
import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { buegel, buegelFlaeche, koerper, koerperFlaeche, lippe } from './schloss-linien.js';

const HUB = 150;
export function Schloss({ stufe = 0, className = '' }) {
  const still = useReducedMotion(); const id = useId();
  return (
    <div aria-hidden className={`mx-auto text-obsidian ${className}`} data-schloss={stufe}>
      <svg viewBox="100 76 1180 1724" className="block w-full overflow-visible" fill="currentColor" fillRule="evenodd">
        <defs><clipPath id={id}><path d="M-200 -400H1700V1900H480V858Q366 900 262 858V1900H-200Z" /></clipPath><clipPath id={`${id}b`}><path d="M200 822H500V1020H200Z" /></clipPath></defs>
        <path d={koerperFlaeche} fill="#fff" /><path d={koerper} />
        <path d="M900 666Q1000 652 1104 662V682Q1000 676 900 690Z" /><ellipse cx="1003" cy="738" rx="74" ry="20" />
        <g clipPath={`url(#${id})`}>
          <motion.g initial={false} animate={{ y: stufe ? -HUB : 0 }} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 15 }}>
            <path d={buegelFlaeche} fill="#fff" /><path d={buegel} />
            <g clipPath={`url(#${id}b)`}><path d="M269 822H465V1020H269Z" fill="#fff" /><path d={buegel} transform="translate(0 176)" /></g>
          </motion.g>
        </g>
        <path d={lippe} />
      </svg>
    </div>
  );
}
