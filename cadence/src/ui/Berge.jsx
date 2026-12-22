/* Der Übergang beim Öffnen: ganz zarte Berge, die sich in die weiße Seite auflösen. Jedes Mal ein wenig anders. */
import { useEffect, useRef } from 'react';
import { male } from './berge.ts';

export function Berge({ basis = 0.68, zart = 0.13 }) {
  const ort = useRef(null);
  useEffect(() => {
    const c = ort.current; const b = c && c.clientWidth; const h = c && c.clientHeight; if (!b || !h) return;
    const s = Math.min(2, window.devicePixelRatio || 1); male(c, { breite: Math.round(b * s), hoehe: Math.round(h * s), basis, saat: (Math.random() * 2 ** 31) | 0 });
  }, [basis]);
  return <canvas ref={ort} aria-hidden="true" data-berge="" className="pointer-events-none absolute inset-0 h-full w-full" style={{ opacity: zart }} />;
}
