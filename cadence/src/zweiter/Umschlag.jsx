/* Der gemeinsame Umschlag: Papier, Klappe, Siegel aus Obsidian. Öffnet sich genau einmal. */

import { motion, useReducedMotion } from 'framer-motion';
import tokens from '../design/tokens.json';

const F = tokens.farben;
/** Größe folgt der Breite des Umschlags */
function Siegel({ blass = false, className = '' }) {
  return (
    <span aria-hidden className={`grid place-items-center rounded-full ${className}`} style={{ width: '20cqw', height: '20cqw', background: blass ? 'transparent' : `radial-gradient(circle at 34% 28%, ${F.graphit}, ${F.obsidian} 62%)`, boxShadow: blass ? `inset 0 0 0 1.5px ${F.nebel}` : 'inset 0 2px 3px rgba(255,255,255,.2), 0 6px 14px -6px rgba(22,22,24,.6)' }}>
      <span className="serif leading-none" style={{ fontSize: '10.5cqw', color: blass ? F.nebel : F.champagner }}>A</span>
    </span>
  );
}
export function Umschlag({ offen = false, siegel = 2, className = '', children = null }) {
  const reduce = useReducedMotion(); const t = (d, delay = 0) => ({ duration: reduce ? 0 : d, delay: reduce ? 0 : delay, ease: [0.22, 1, 0.36, 1] });
  return (
    <div className={`relative w-full ${className}`} style={{ aspectRatio: '3 / 2', perspective: 900, containerType: 'inline-size' }}>
      <div className="absolute inset-0 rounded-[7%/10%]" style={{ background: F.linie, boxShadow: '0 24px 40px -22px rgba(22,22,24,.45), 0 2px 6px rgba(22,22,24,.08)' }} />
      <motion.div className="absolute inset-x-[5%] bottom-[7%] top-[8%] flex items-start justify-center overflow-hidden rounded-[10px] bg-weiss px-4 pt-[7%] text-center" style={{ boxShadow: '0 4px 14px -6px rgba(22,22,24,.3)' }} initial={false} animate={{ y: offen ? '-52%' : '0%' }} transition={t(0.9, offen ? 0.55 : 0)}>{children}</motion.div>
      <div className="absolute inset-0 rounded-[7%/10%]" style={{ clipPath: 'polygon(0 0, 50% 58%, 100% 0, 100% 100%, 0 100%)', background: `linear-gradient(170deg, ${F.papier}, ${F.sand} 55%, ${F.champagner})` }} />
      <div className="absolute inset-0" style={{ clipPath: 'polygon(0 100%, 50% 50%, 100% 100%)', background: `linear-gradient(180deg, ${F.sand}, ${F.champagner})`, opacity: 0.65, borderRadius: '0 0 7% 7% / 0 0 10% 10%' }} />
      <motion.div className="absolute inset-x-0 top-0 h-[64%]" style={{ transformOrigin: '50% 0%', zIndex: offen ? 0 : 2 }} initial={false} animate={{ rotateX: offen ? 178 : 0, opacity: offen ? 0.0 : 1 }} transition={{ rotateX: t(0.6, offen ? 0.15 : 0), opacity: t(0.15, offen ? 0.45 : 0) }}>
        <div className="absolute inset-0" style={{ clipPath: 'polygon(0 0, 100% 0, 52% 96%, 50% 100%, 48% 96%)', background: `linear-gradient(180deg, ${F.weiss}, ${F.champagner})`, borderRadius: '7% 7% 0 0 / 14% 14% 0 0' }} />
      </motion.div>
      {/* Zwei Siegel: deins und das des anderen */}
      <motion.div className="absolute inset-x-0 top-[62%] z-[3] flex h-0 items-center justify-center" initial={false} animate={{ opacity: offen ? 0 : 1, scale: offen ? 1.25 : 1 }} transition={t(0.3)}>
        <Siegel blass={siegel < 1} /><Siegel blass={siegel < 2} className="-ml-[4cqw]" />
      </motion.div>
    </div>
  );
}
