/* Das Schloss vor Date: von Hand gezeichnet, schwarze Tinte auf Weiß. Zwei Lagen, damit der Bügel aufspringen kann.
   Öffnet sich Date, rutscht er hoch: links steckt er noch, rechts ist er frei. Bewegt wird nur transform. */
import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { buegel, buegelFlaeche, herz, koerper, koerperFlaeche, lippe } from './schloss-linien.js';

const HUB = 150;
/* Zwei Freunde statt des Herzens, im selben Strich: vorn einer ganz, dahinter einer angeschnitten, mit denselben Schraffuren */
const Freunde = () => (
  <g fill="none" stroke="currentColor" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" transform="translate(-24 2) rotate(-7 1072 1035)">
    <path d="M1121 968a29 30 0 0 1 3 59M1123 1052c33 1 53 22 56 60l-34 2" />
    <path fill="#fff" d="M1037 961c21-1 35 14 35 34 0 21-14 36-35 36-20 0-34-15-34-36 0-19 13-33 34-34ZM972 1117c2-42 25-64 65-64 41 0 64 23 66 64-44 5-87 5-131 0Z" />
    <path strokeWidth="6" d="M1019 1016l28-32M1032 1020l24-26M991 1106l31-37M1009 1109l36-42M1028 1110l37-42M1048 1111l31-35M1140 1000l-13 14M1143 1100l14-15" />
  </g>
);
export function Schloss({ stufe = 0, className = '', freunde = false }) {
  const still = useReducedMotion(); const id = useId();
  return (
    <div aria-hidden className={`mx-auto text-obsidian ${className}`} data-schloss={stufe}>
      <svg viewBox="100 76 1180 1724" className="block w-full overflow-visible" fill="currentColor" fillRule="evenodd">
        <defs><clipPath id={id}><path d="M-200 -400H1700V1900H480V858Q366 900 262 858V1900H-200Z" /></clipPath><clipPath id={`${id}b`}><path d="M200 822H500V1020H200Z" /></clipPath></defs>
        <path d={koerperFlaeche} fill="#fff" /><path d={koerper} />{freunde ? <Freunde /> : <path d={herz} />}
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
