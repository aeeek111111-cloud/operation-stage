/* Halten zum Besiegeln: eine Sekunde, dann stempelt das Siegel */
import { useState, useEffect, useRef } from 'react';
import { sealWax } from './momente.ts';
import { Loader2, Signature } from 'lucide-react';
import { Haptics } from '../core/fx.js';


/* Hold-to-Sign: Tinte füllt den Button per clip-path, Unterschrift zeichnet sich per stroke-dashoffset */
export function HoldToSign({ label, onSign, disabled = false, className = '' }) {
  const ref = useRef(null); const t = useRef(0); const [busy, setBusy] = useState(false);
  useEffect(() => () => clearTimeout(t.current), []);
  const fire = async () => {
    const el = ref.current; if (!el) return;
    el.classList.remove('holding'); el.classList.add('signed'); Haptics.success(); setBusy(true); sealWax(el);
    try { await onSign(); setTimeout(() => { if (ref.current) ref.current.classList.remove('signed'); }, 1200); } catch { if (ref.current) ref.current.classList.remove('signed'); } finally { if (ref.current) setBusy(false); }
  };
  const down = (e) => {
    if (disabled || busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = ref.current; if (!el) return;
    Haptics.tap(); el.classList.add('holding'); clearTimeout(t.current);
    t.current = setTimeout(() => { t.current = 0; fire(); }, 1000);
  };
  const up = () => { if (!t.current) return; clearTimeout(t.current); t.current = 0; if (ref.current) ref.current.classList.remove('holding'); };
  return (
    <button ref={ref} type="button" disabled={disabled || busy} aria-label={`${label} – gedrückt halten`}
      onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0 && !disabled && !busy) fire(); }}
      className={`sign relative flex h-[56px] w-full select-none items-center justify-center overflow-hidden rounded-full bg-[rgba(17,17,19,.07)] text-f16 font-semibold text-obsidian disabled:opacity-50 ${className}`}>
      <span className="flex items-center gap-2"><Signature size={18} /> {label}</span>
      <svg className="sign-ring" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="11.5" fill="none" stroke="rgba(243,243,246,.32)" strokeWidth="2.5" /><circle className="r" pathLength="1" cx="15" cy="15" r="11.5" fill="none" stroke="#F3F3F6" strokeWidth="2.5" strokeLinecap="round" transform="rotate(-90 15 15)" /></svg>
      <span className="sign-ink absolute inset-0 flex items-center justify-center gap-2 bg-obsidian text-white" aria-hidden="true">
        {busy ? <Loader2 size={18} className="spin" /> : <Signature size={18} />} {label}
        <svg className="pointer-events-none absolute bottom-[9px] left-1/2 h-[10px] w-[120px] -translate-x-1/2" viewBox="0 0 120 10" fill="none"><path className="sign-path" pathLength="1" d="M2 7c10-8 16 4 24-1s10-5 16 0 12 2 18-2 10 4 18 1 14-4 22-1 10 2 18-1" stroke="rgba(255,255,255,.75)" strokeWidth="1.4" strokeLinecap="round" /></svg>
      </span>
    </button>
  );
}
