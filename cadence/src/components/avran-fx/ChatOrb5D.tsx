/**
 * The floating chat orb as a squishy liquid-glass droplet: it follows the finger with an elastic
 * pull (stretching along the drag), snaps back on a damped spring, and wears a champagne rim pulse
 * while a Pact waits for an answer. A short press without travel is a normal tap.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Spring2D, runLoop } from '../../physics/spatialPhysics.js';

const REACH = 26;

export function ChatOrb5D({ onOpen, label, pact = false, className = '', children }: { onOpen: () => void; label: string; pact?: boolean; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  const st = useRef<{ sp: Spring2D; loop: { wake(): void; stop(): void }; drag: { id: number; x: number; y: number; moved: boolean } | null } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const sp = new Spring2D(0, 0, { k: 420, c: 18 });
    const paint = () => {
      const dx = sp.x;
      const dy = sp.y;
      const d = Math.hypot(dx, dy);
      const s = 1 + Math.min(d / REACH, 1) * 0.12;
      const a = Math.atan2(dy, dx);
      el.style.transform = d < 0.05 ? '' : `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0) rotate(${a}rad) scale(${s.toFixed(4)},${(1 / Math.sqrt(s)).toFixed(4)}) rotate(${-a}rad)`;
    };
    const loop = runLoop((dt: number) => {
      const awake = sp.step(dt);
      paint();
      return awake;
    });
    st.current = { sp, loop, drag: null };
    return () => {
      loop.stop();
      el.style.transform = '';
    };
  }, []);
  const rubber = (v: number) => Math.sign(v) * REACH * (1 - Math.exp(-Math.abs(v) / (REACH * 1.6)));
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      className={`fx-orb ${pact ? 'is-pact' : ''} ${className}`}
      onPointerDown={(e) => {
        const s = st.current;
        if (!s || e.button > 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      }}
      onPointerMove={(e) => {
        const s = st.current;
        if (!s?.drag || s.drag.id !== e.pointerId) return;
        const dx = e.clientX - s.drag.x;
        const dy = e.clientY - s.drag.y;
        if (!s.drag.moved && Math.hypot(dx, dy) > 6) s.drag.moved = true;
        if (s.drag.moved) {
          s.sp.set(rubber(dx), rubber(dy));
          s.loop.wake();
        }
      }}
      onPointerUp={(e) => {
        const s = st.current;
        if (!s?.drag || s.drag.id !== e.pointerId) return;
        const moved = s.drag.moved;
        s.drag = null;
        s.sp.to(0, 0);
        s.loop.wake();
        if (moved) {
          try {
            navigator.vibrate?.(5);
          } catch {
            /* iOS */
          }
        } else onOpen();
      }}
      onPointerCancel={() => {
        const s = st.current;
        if (!s) return;
        s.drag = null;
        s.sp.to(0, 0);
        s.loop.wake();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      {children}
    </button>
  );
}
