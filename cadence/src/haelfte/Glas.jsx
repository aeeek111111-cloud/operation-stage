/* Das Ticket: zwei Stücke dunkles Glas mit goldener Bruchkante. Sagt jemand zu, schließen sie sich. */
import React, { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import tokens from '../design/tokens.json';

const F = tokens.farben;
const KANTE = [[172, 0], [160, 26], [178, 52], [163, 84], [181, 112], [166, 146], [176, 176]];
const zick = KANTE.map(([x, y]) => `${x} ${y}`).join('L');
const LINKS = `M22 0H172L${zick}V176H22Q0 176 0 154V22Q0 0 22 0Z`;
const RECHTS = `M318 0H172L${zick}V176H318Q340 176 340 154V22Q340 0 318 0Z`;

export function Glas({ links, rechts, zu = false, klein = false, className = '' }) {
  const id = useId().replace(/:/g, ''); const reduce = useReducedMotion(); const t = { type: 'spring', stiffness: 170, damping: 19, mass: 0.9 };
  const Text = ({ oben, name, r }) => (
    <foreignObject x={r ? 190 : 0} y="0" width="150" height="176"><div className={`flex h-full flex-col justify-between p-5 text-papier ${r ? 'items-end text-right' : ''}`}><span className={`text-champagner ${klein ? 'text-f16' : 'text-f12'}`}>{oben}</span><span className="serif text-f28 leading-[1.02]" style={{ overflowWrap: 'anywhere' }}>{name}</span></div></foreignObject>
  );
  const stueck = (d, r, s) => (
    <motion.g initial={false} animate={reduce || zu ? { x: 0, y: 0, rotate: 0 } : { x: r ? 9 : -9, y: r ? 5 : -2, rotate: r ? 2.4 : -1.4 }} transition={t} style={{ transformBox: 'fill-box', transformOrigin: r ? '0% 100%' : '100% 100%' }}>
      <path d={d} fill={`url(#g${id})`} /><path d={d} fill={`url(#l${id})`} />
      <path d={`M${zick}`} fill="none" stroke={`url(#k${id})`} strokeWidth={zu ? 2.4 : 1.6} strokeLinejoin="round" strokeLinecap="round" />
      {s && <Text {...s} r={r} />}
    </motion.g>
  );
  return (
    <svg viewBox="-16 -14 372 206" className={`block w-full overflow-visible ${className}`} role="img" aria-label={`${links.name}${rechts ? ` und ${rechts.name}` : ''}`} style={{ filter: 'drop-shadow(0 22px 26px rgba(22,22,24,.28))' }}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={F.graphit} /><stop offset=".55" stopColor={F.obsidian} /><stop offset="1" stopColor={F.obsidian} /></linearGradient>
        <linearGradient id={`l${id}`} x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stopColor={F.weiss} stopOpacity=".26" /><stop offset=".28" stopColor={F.weiss} stopOpacity=".04" /><stop offset=".62" stopColor={F.weiss} stopOpacity="0" /><stop offset=".8" stopColor={F.weiss} stopOpacity=".09" /><stop offset="1" stopColor={F.weiss} stopOpacity="0" /></linearGradient>
        <linearGradient id={`k${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={F.champagner} /><stop offset=".5" stopColor={F.gold} /><stop offset="1" stopColor={F.champagner} /></linearGradient>
      </defs>
      {stueck(LINKS, false, links)}{stueck(RECHTS, true, rechts)}
      {zu && !reduce && <motion.path d={`M${zick}`} fill="none" stroke={F.champagner} strokeWidth="7" strokeLinejoin="round" initial={{ opacity: 0, pathLength: 0 }} animate={{ opacity: [0, 0.9, 0], pathLength: 1 }} transition={{ duration: 1.3, delay: 0.25 }} style={{ filter: 'blur(4px)' }} />}
    </svg>
  );
}
