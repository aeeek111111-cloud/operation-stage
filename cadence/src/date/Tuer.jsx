/* Die Tür: drei Stufen, dahinter warmes Licht. Der Winkel zeigt, wie weit du bist. */
import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import tokens from '../design/tokens.json';

const F = tokens.farben; const WINKEL = [-13, -48, -76]; const LICHT = [0.34, 0.72, 1];
export function Tuer({ stufe = 0, className = '' }) {
  const reduce = useReducedMotion(); const t = { duration: reduce ? 0 : 1.6, ease: [0.22, 1, 0.36, 1] };
  return (
    <div aria-hidden className={`relative mx-auto ${className}`} style={{ aspectRatio: '10 / 13' }}>
      <motion.div className="absolute -bottom-[7%] left-[8%] h-[16%] w-[84%]" initial={false} animate={{ opacity: LICHT[stufe], scaleX: 0.55 + LICHT[stufe] * 0.75 }} transition={t} style={{ originX: 0.18, originY: 0, background: `radial-gradient(60% 100% at 46% 0%, ${F.champagner}, rgba(234,223,200,0))` }} />
      <div className="absolute inset-x-[12%] inset-y-0 rounded-t-[14px] bg-graphit p-[2.6%] pb-0" style={{ boxShadow: '0 24px 44px -24px rgba(22,22,24,.5)' }}>
        <div className="relative h-full w-full rounded-t-[10px]" style={{ background: `linear-gradient(180deg, ${F.champagner}, ${F.papier} 62%, ${F.champagner})`, perspective: 620, perspectiveOrigin: '62% 45%' }}>
          <motion.div className="absolute inset-0" initial={false} animate={{ opacity: LICHT[stufe] }} transition={t} style={{ background: `radial-gradient(90% 60% at 60% 40%, ${F.weiss}, rgba(255,255,255,0))` }} />
          <motion.div className="absolute inset-0 rounded-t-[10px]" initial={false} animate={{ rotateY: WINKEL[stufe] }} transition={t} style={{ originX: 0, background: `linear-gradient(105deg, ${F.graphit}, ${F.obsidian} 45%, ${F.obsidian})`, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08), 10px 0 26px -10px rgba(22,22,24,.7)' }}>
            <span className="absolute inset-x-[13%] top-[8%] h-[36%] rounded-[6px]" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1), inset 0 2px 8px rgba(0,0,0,.5)' }} /><span className="absolute inset-x-[13%] bottom-[8%] h-[40%] rounded-[6px]" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1), inset 0 2px 8px rgba(0,0,0,.5)' }} />
            <span className="absolute right-[6%] top-[49%] h-[5%] w-[6.5%] rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, ${F.champagner}, ${F.gold})`, boxShadow: '0 3px 6px rgba(0,0,0,.5)' }} />
          </motion.div>
        </div>
      </div>
    </div>
  );
}
