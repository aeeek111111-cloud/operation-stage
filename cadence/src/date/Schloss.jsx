/* Das Schloss vor Date: klares Glas in einem Bogen. Mit jeder Stufe hebt sich der Bügel. */
import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const HUB = [0, -13, -24]; const DREH = [0, 0, 24];
export function Schloss({ stufe = 0, className = '' }) {
  const id = useId().replace(/:/g, ''); const still = useReducedMotion(); const t = still ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 14 };
  const u = (n) => `url(#${id}${n})`;
  return (
    <div aria-hidden className={`mx-auto ${className}`}>
      <svg viewBox="0 0 240 280" className="block w-full overflow-visible">
        <defs>
          <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#F3F3F6" /></linearGradient>
          <linearGradient id={`${id}k`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".95" /><stop offset=".16" stopColor="#E4E4E9" stopOpacity=".75" /><stop offset=".62" stopColor="#F3F3F6" stopOpacity=".8" /><stop offset="1" stopColor="#FFFFFF" stopOpacity=".95" /></linearGradient>
          <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#96969C" stopOpacity=".55" /><stop offset=".25" stopColor="#FFFFFF" /><stop offset=".6" stopColor="#E4E4E9" /><stop offset="1" stopColor="#96969C" stopOpacity=".6" /></linearGradient>
          <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#66666C" /><stop offset=".2" stopColor="#3A3A3F" /><stop offset="1" stopColor="#111113" /></linearGradient>
          <filter id={`${id}s`} x="-40%" y="-40%" width="180%" height="200%"><feGaussianBlur stdDeviation="13" /></filter>
        </defs>
        {/* Der Bogen: zwei stille Rahmen hintereinander */}
        <path d="M18 268V118a102 102 0 0 1 204 0v150Z" fill={u('b')} stroke="rgba(17,17,19,.1)" />
        <path d="M34 268V120a86 86 0 0 1 172 0v148Z" fill="rgba(17,17,19,.022)" stroke="rgba(17,17,19,.06)" />
        <ellipse cx="120" cy="238" rx="66" ry="12" fill="rgba(17,17,19,.2)" filter={u('s')} />
        <motion.g initial={false} animate={{ y: HUB[stufe], rotate: DREH[stufe] }} transition={t} style={{ originX: 1, originY: 1 }}>
          <path d="M89 152v-30a31 31 0 0 1 62 0v30" fill="none" stroke="rgba(17,17,19,.26)" strokeWidth="15.4" strokeLinecap="round" />
          <path d="M89 152v-30a31 31 0 0 1 62 0v30" fill="none" stroke={u('m')} strokeWidth="14" strokeLinecap="round" />
          <path d="M86.5 150v-28a33.5 33.5 0 0 1 40-32.800" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        </motion.g>
        <rect x="66" y="142" width="108" height="92" rx="30" fill={u('k')} stroke="rgba(17,17,19,.26)" strokeWidth=".9" />
        <path d="M94 144.600h52" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" /><path d="M90 231.400h60" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M120 174a10.500 10.500 0 0 1 5.600 19.400l2.600 13.800a3 3 0 0 1-3 3.600h-10.400a3 3 0 0 1-3-3.600l2.600-13.800A10.500 10.500 0 0 1 120 174Z" fill={u('r')} />
      </svg>
    </div>
  );
}
