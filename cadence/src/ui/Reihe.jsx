/* Waagerechte Reihe zum Wischen. Am Rand löst sie sich auf, statt ein Wort abzuschneiden. */
import { useEffect, useRef } from 'react';

export function Reihe({ children, rand = 16, className = '', ...rest }) {
  const el = useRef(null); const l = useRef(null); const r = useRef(null);
  const pruefe = () => { const e = el.current; if (!e || !l.current || !r.current) return; l.current.style.opacity = e.scrollLeft > 3 ? 1 : 0; r.current.style.opacity = e.scrollLeft < e.scrollWidth - e.clientWidth - 3 ? 1 : 0; };
  useEffect(() => { pruefe(); if (typeof ResizeObserver === 'undefined' || !el.current) return undefined; const o = new ResizeObserver(pruefe); o.observe(el.current); return () => o.disconnect(); });
  return (
    <div className="relative" style={{ marginLeft: -rand, marginRight: -rand }}>
      <div ref={el} onScroll={pruefe} className={`noscroll flex gap-2 overflow-x-auto pb-1 ${className}`} style={{ paddingLeft: rand, paddingRight: rand }} data-nodrag="" data-noswipe="" {...rest}>{children}</div>
      <span ref={l} aria-hidden className="auslauf links" style={{ opacity: 0 }} /><span ref={r} aria-hidden className="auslauf rechts" style={{ opacity: 0 }} />
    </div>
  );
}
