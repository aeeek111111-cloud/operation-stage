/* Das Schloss vor Date: Bügel und Körper aus demselben klaren Kristallglas wie die Skulpturen auf „Heute“, im Schlüsselloch sitzt eine Rauchglas-Perle.
   Mit jeder Stufe hebt sich der Bügel. Streng monochrom, alles SVG, bewegt wird nur transform. */
import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import licht from '../design/glas/perle-licht.webp';
import perle from '../design/glas/perle.webp';

const HUB = [0, -15, -27]; const DREH = [0, 0, 26]; const BUEGEL = 'M84 146v-36a36 36 0 0 1 72 0v36';
export function Schloss({ stufe = 0, className = '' }) {
  const id = useId().replace(/:/g, ''); const still = useReducedMotion(); const feder = still ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 13 }; const u = (n) => `url(#${id}${n})`;
  return (
    <div aria-hidden className={`mx-auto ${className}`} data-schloss={stufe}>
      <svg viewBox="0 0 240 280" className="block w-full overflow-visible">
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".34" stopColor="#F3F3F6" /><stop offset=".72" stopColor="rgba(222,223,228,1)" /><stop offset="1" stopColor="#FBFBFC" /></linearGradient>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="rgba(96,101,112,.75)" /><stop offset=".5" stopColor="rgba(140,144,154,.5)" /><stop offset="1" stopColor="rgba(72,76,86,.8)" /></linearGradient>
          <linearGradient id={`${id}k`} x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stopColor="rgba(255,255,255,.98)" /><stop offset=".3" stopColor="rgba(238,239,242,.94)" /><stop offset=".7" stopColor="rgba(226,227,232,.92)" /><stop offset="1" stopColor="rgba(250,250,252,.97)" /></linearGradient>
          <radialGradient id={`${id}s`}><stop offset="0" stopColor="rgba(20,22,32,.2)" /><stop offset=".45" stopColor="rgba(20,22,32,.09)" /><stop offset="1" stopColor="rgba(20,22,32,0)" /></radialGradient>
          <radialGradient id={`${id}h`}><stop offset="0" stopColor="rgba(255,255,255,1)" /><stop offset="1" stopColor="rgba(255,255,255,0)" /></radialGradient>
        </defs>
        {/* Schatten auf dem Tisch, darin das gebündelte Licht */}
        <ellipse cx="132" cy="254" rx="104" ry="17" fill={u('s')} /><ellipse cx="146" cy="254" rx="42" ry="4.500" fill={u('h')} opacity=".85" />
        <motion.g initial={false} animate={{ y: HUB[stufe], rotate: DREH[stufe] }} transition={feder} style={{ originX: 1, originY: 1 }}>
          <path d={BUEGEL} fill="none" stroke={u('a')} strokeWidth="22" strokeLinecap="round" />
          <path d={BUEGEL} fill="none" stroke={u('g')} strokeWidth="20.200" strokeLinecap="round" />
          <path d="M77.500 146v-36a42.500 42.500 0 0 1 38-42.200" fill="none" stroke="#FFFFFF" strokeWidth="3.600" strokeLinecap="round" /><path d="M90 146v-36a30 30 0 0 1 60 0v36" fill="none" stroke="rgba(84,89,100,.26)" strokeWidth="1.300" /><path d="M162.200 144v-34a42.200 42.200 0 0 0-9-26" fill="none" stroke="rgba(84,89,100,.3)" strokeWidth="1.500" strokeLinecap="round" /><path d="M158.400 143v-32a38 38 0 0 0-6-20" fill="none" stroke="rgba(255,255,255,.95)" strokeWidth="2.200" strokeLinecap="round" />
        </motion.g>
        {/* Körper: Rand, helle Fase, zweite Kante, Fensterlicht oben links, Gegenlicht unten rechts */}
        <rect x="58" y="134" width="124" height="108" rx="37" fill={u('k')} stroke={u('a')} strokeWidth="1.300" />
        <rect x="60.600" y="136.600" width="118.800" height="102.800" rx="34.600" fill="none" stroke="#FFFFFF" strokeWidth="3" />
        <rect x="65" y="141" width="110" height="94" rx="30.500" fill="none" stroke="rgba(84,89,100,.24)" strokeWidth="1" />
        <path d="M70 172v-2a24 24 0 0 1 24-24h20" fill="none" stroke="rgba(255,255,255,.98)" strokeWidth="6" strokeLinecap="round" /><path d="M170 204v2a24 24 0 0 1-24 24h-20" fill="none" stroke="rgba(255,255,255,.95)" strokeWidth="5" strokeLinecap="round" />
        <path d="M72 218c10 10 26 13 40 12.500" fill="none" stroke="rgba(84,89,100,.2)" strokeWidth="1.600" strokeLinecap="round" /><path d="M168 158c-9-9-24-12.500-38-12" fill="none" stroke="rgba(84,89,100,.18)" strokeWidth="1.600" strokeLinecap="round" />
        <ellipse cx="124" cy="209" rx="24" ry="6" fill={u('s')} /><image href={perle} x="99" y="167" width="42" height="42" /><image href={licht} x="99" y="167" width="42" height="42" />
      </svg>
    </div>
  );
}
