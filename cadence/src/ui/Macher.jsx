/* Wer hinter der App steht: ein Link auf Instagram, sonst nichts */
import { Instagram } from 'lucide-react';
import { BRAND } from '../../brand.js';

export const Macher = ({ className = '' }) => (
  <a href={`https://www.instagram.com/${BRAND.MACHER_IG}/`} target="_blank" rel="noopener noreferrer" className={`tap inline-flex h-[44px] items-center gap-2 px-3 text-f14 text-grau ${className}`}>
    <span>Gebaut von</span><span className="inline-flex items-center gap-1.5 font-semibold text-obsidian" translate="no"><Instagram size={15} />@{BRAND.MACHER_IG}</span>
  </a>
);
