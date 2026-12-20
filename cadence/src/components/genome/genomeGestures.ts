/**
 * AVRAN Living Genome – gesture state machine.
 *
 *   drag  > 6 px            free X/Y spin with inertia (on Home only once the first move is sideways,
 *                           so a vertical swipe still scrolls the page)
 *   tap   < 6 px, < 250 ms  single tap (fires after 240 ms without a second tap)
 *   double tap < 240 ms     watchmaker loupe on the rung under the finger
 *   hold  ≥ 420 ms, < 6 px  thermal melt while held
 *   pinch                   scope morph Heute · Woche · Saison
 */
export interface GestureHandlers {
  tap(): void;
  doubleTap(x: number, y: number): void;
  holdStart(x: number, y: number): void;
  holdMove(x: number, y: number): void;
  holdEnd(): void;
  grab(): void;
  drag(dx: number, dy: number, dt: number): void;
  release(): void;
  pinch(step: 1 | -1): void;
  hover?(nx: number, ny: number): void;
}

const SLOP = 6;
const TAP_MS = 250;
const DOUBLE_MS = 240;
const HOLD_MS = 420;

type Phase = 'idle' | 'pending' | 'drag' | 'hold' | 'scroll' | 'pinch';

export function attachGestures(el: HTMLElement, h: GestureHandlers, mode: 'hero' | 'studio'): () => void {
  let phase: Phase = 'idle';
  let id = -1;
  let x0 = 0;
  let y0 = 0;
  let lx = 0;
  let ly = 0;
  let lt = 0;
  let t0 = 0;
  let holdTimer = 0;
  let tapTimer = 0;
  let lastTap = { t: -1e9, x: 0, y: 0 };
  let second = false; // this press began inside the double-tap window of the previous tap
  const touches = new Map<number, { x: number; y: number }>();
  let pinch0 = 0;
  let pinchDone = false;

  el.style.touchAction = mode === 'hero' ? 'pan-y' : 'none';
  el.style.userSelect = 'none';
  el.style.setProperty('-webkit-user-select', 'none');
  el.style.setProperty('-webkit-touch-callout', 'none');

  const local = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const clearHold = () => {
    clearTimeout(holdTimer);
    holdTimer = 0;
  };

  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      clearHold();
      if (phase === 'drag') h.release();
      if (phase === 'hold') h.holdEnd();
      const [a, b] = [...touches.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      pinchDone = false;
      phase = 'pinch';
      return;
    }
    if (touches.size > 2) return;
    id = e.pointerId;
    const p = local(e);
    x0 = lx = p.x;
    y0 = ly = p.y;
    t0 = lt = e.timeStamp || performance.now();
    phase = 'pending';
    // a second press inside the window cancels the pending single tap right away,
    // so a busy frame can never let the single tap win the race
    second = !!tapTimer && t0 - lastTap.t < DOUBLE_MS && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30;
    if (second) {
      clearTimeout(tapTimer);
      tapTimer = 0;
    }
    holdTimer = window.setTimeout(() => {
      if (phase !== 'pending') return;
      phase = 'hold';
      claim();
      try {
        el.setPointerCapture(id);
      } catch {
        /* pointer already gone */
      }
      h.holdStart(lx, ly);
    }, HOLD_MS);
  };

  const claim = () => {
    el.style.touchAction = 'none';
  };

  const move = (e: PointerEvent) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (phase === 'pinch') {
      if (touches.size < 2 || pinchDone) return;
      const [a, b] = [...touches.values()];
      const k = Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch0);
      if (k > 1.28 || k < 0.78) {
        pinchDone = true;
        h.pinch(k > 1 ? -1 : 1);
      }
      return;
    }
    if (e.pointerId !== id) {
      if (e.pointerType === 'mouse' && phase === 'idle' && h.hover) {
        const r = el.getBoundingClientRect();
        h.hover(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
      }
      return;
    }
    const p = local(e);
    const now = performance.now();
    if (phase === 'pending') {
      const dx = p.x - x0;
      const dy = p.y - y0;
      if (Math.hypot(dx, dy) <= SLOP) return;
      clearHold();
      if (mode === 'hero' && e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) {
        phase = 'scroll'; // the page scrolls; this gesture is not ours
        return;
      }
      phase = 'drag';
      claim();
      try {
        el.setPointerCapture(id);
      } catch {
        /* ignore */
      }
      h.grab();
      lx = x0;
      ly = y0;
      lt = t0;
    }
    if (phase === 'drag') {
      h.drag(p.x - lx, p.y - ly, (now - lt) / 1000);
    } else if (phase === 'hold') {
      h.holdMove(p.x, p.y);
    }
    lx = p.x;
    ly = p.y;
    lt = now;
  };

  const up = (e: PointerEvent) => {
    touches.delete(e.pointerId);
    if (phase === 'pinch') {
      if (touches.size === 0) phase = 'idle';
      return;
    }
    if (e.pointerId !== id) return;
    clearHold();
    const p = local(e);
    const now = e.timeStamp || performance.now();
    if (phase === 'pending' && e.type === 'pointerup' && now - t0 < TAP_MS) {
      if (second) {
        lastTap.t = -1e9;
        h.doubleTap(p.x, p.y);
      } else {
        lastTap = { t: now, x: p.x, y: p.y };
        tapTimer = window.setTimeout(() => {
          tapTimer = 0;
          h.tap();
        }, DOUBLE_MS);
      }
    } else if (phase === 'drag') {
      h.release();
    } else if (phase === 'hold') {
      h.holdEnd();
    }
    phase = 'idle';
    second = false;
    id = -1;
    el.style.touchAction = mode === 'hero' ? 'pan-y' : 'none';
  };

  /* iOS: once a sideways drag or a hold owns the finger, the page must not scroll under it */
  const touchmove = (e: TouchEvent) => {
    if (phase === 'drag' || phase === 'hold' || phase === 'pinch') e.preventDefault();
  };
  const gesture = (e: Event) => e.preventDefault();
  const context = (e: Event) => e.preventDefault();
  const leave = () => h.hover?.(0, 0);

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('touchmove', touchmove, { passive: false });
  el.addEventListener('gesturestart', gesture as EventListener);
  el.addEventListener('contextmenu', context);
  return () => {
    clearHold();
    clearTimeout(tapTimer);
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
    el.removeEventListener('pointerleave', leave);
    el.removeEventListener('touchmove', touchmove);
    el.removeEventListener('gesturestart', gesture as EventListener);
    el.removeEventListener('contextmenu', context);
  };
}

/**
 * Tilt source: device orientation where the platform grants it, otherwise nothing (the caller
 * falls back to pointer and scroll parallax). Returns a stop function.
 */
export async function listenTilt(cb: (x: number, y: number) => void): Promise<(() => void) | null> {
  const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  if (!DOE) return null;
  try {
    if (typeof DOE.requestPermission === 'function') {
      const r = await DOE.requestPermission();
      if (r !== 'granted') return null;
    }
  } catch {
    return null;
  }
  let got = false;
  let base: [number, number] | null = null;
  const on = (e: DeviceOrientationEvent) => {
    if (e.beta == null || e.gamma == null) return;
    got = true;
    base ??= [e.beta, e.gamma];
    cb(Math.max(-1, Math.min(1, (e.gamma - base[1]) / 22)), Math.max(-1, Math.min(1, (e.beta - base[0]) / 22)));
  };
  window.addEventListener('deviceorientation', on);
  await new Promise((r) => setTimeout(r, 700));
  if (!got) {
    window.removeEventListener('deviceorientation', on);
    return null;
  }
  return () => window.removeEventListener('deviceorientation', on);
}
