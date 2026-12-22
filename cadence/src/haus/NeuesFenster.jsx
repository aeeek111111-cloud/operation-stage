/* Nach dem Training: Dein Fenster im Haus geht an */

import { motion, useReducedMotion } from 'framer-motion';
import tokens from '../design/tokens.json';
import { PLAETZE, fensterText } from './haus.ts';

const F = tokens.farben;
export function NeuesFenster({ neu }) {
  const reduce = useReducedMotion(); const platz = neu.art === 'platz';
  return (
    <motion.div className="mt-3 flex items-center gap-4 rounded-[24px] bg-obsidian p-5 text-left text-papier" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} role="status">
      <span aria-hidden className="relative grid h-[52px] w-[64px] shrink-0 place-items-center">
        <motion.span className="absolute h-[60px] w-[84px] rounded-full" style={{ background: `radial-gradient(closest-side, ${F.gold}, rgba(138,106,47,0))` }} initial={{ opacity: reduce ? 0.8 : 0 }} animate={{ opacity: 0.8 }} transition={{ delay: 0.75, duration: 0.7 }} />
        <span className="relative h-[24px] w-[52px] overflow-hidden rounded-[4px] bg-graphit"><motion.span className="absolute inset-0" style={{ background: `linear-gradient(${F.weiss}, ${F.champagner})` }} initial={{ opacity: reduce ? 1 : 0 }} animate={{ opacity: reduce ? 1 : [0, 0.7, 0.25, 1] }} transition={{ delay: 0.6, duration: 0.55 }} /></span>
      </span>
      <span className="min-w-0"><span className="block text-f16 font-semibold">{platz ? `${fensterText(neu.win)} gehört dir` : 'Vor dir war hier niemand'}</span><span className="mt-0.5 block text-f14 leading-snug text-nebel">{platz ? `Einer von ${PLAETZE} Stammplätzen, solange du kommst.` : `${fensterText(neu.win)} hast du zuerst angemacht. Das bleibt für immer.`}</span></span>
    </motion.div>
  );
}
