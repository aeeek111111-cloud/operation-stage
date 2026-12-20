/**
 * Avran5DField — one shared spatial light source for the whole app.
 *
 * One RAF loop (it sleeps as soon as everything has settled) writes a few CSS custom properties on
 * <html>; every glass surface reads them in CSS, so nothing re-renders in React:
 *   --f-gx / --f-gy  light direction −1…1 (device tilt where the sensor talks, else finger/pointer)
 *   --f-sv           scroll velocity −1…1 (bends speculars, never hijacks scrolling)
 *   --f-shock        0…1, decays after a field shockwave
 * Plus delegated micro-interactions for every surface: origin ripples where the finger lands,
 * a titanium sweep on obsidian CTAs, magnetic pull under a mouse, Z-lift + micro-telemetry on
 * held stat pills ([data-stat]), a champagne glint on [data-glint], and viewport shockwaves.
 */
import { useEffect } from 'react';
import { FX_CSS } from './fxCss';
import { tearTicket } from './fxMoments';

export interface FieldState {
  /** light / tilt direction, −1…1 */
  gx: number;
  gy: number;
  /** scroll velocity, −1…1 */
  sv: number;
  /** scrollTop of the tab that scrolled last, px */
  scroll: number;
}
export type ShockTone = 'matcha' | 'champagne' | 'obsidian' | 'pearl';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* iOS Safari has no vibration API */
  }
};

const S: FieldState = { gx: 0, gy: 0, sv: 0, scroll: 0 };
const subs = new Set<(f: FieldState) => void>();
let wake: () => void = () => {};
let shock = 0;

/** Subscribe to the shared light (called from the field's frame loop, outside React). */
export function onField(cb: (f: FieldState) => void) {
  subs.add(cb);
  cb(S);
  return () => {
    subs.delete(cb);
  };
}

function inject() {
  if (typeof document === 'undefined' || document.getElementById('fx-css')) return;
  const s = document.createElement('style');
  s.id = 'fx-css';
  s.textContent = FX_CSS;
  document.head.appendChild(s);
}

/** A clipped overlay inside a surface for ripples and sheens; removes itself when idle. */
function overlay(el: HTMLElement) {
  let o = el.querySelector(':scope > .fx-layer') as HTMLElement | null;
  if (!o) {
    o = document.createElement('span');
    o.className = 'fx-layer';
    o.setAttribute('aria-hidden', 'true');
    el.appendChild(o);
  }
  return o;
}
function spawn(el: HTMLElement, cls: string, style: Partial<CSSStyleDeclaration>, ms: number) {
  if (getComputedStyle(el).position === 'static') return;
  const o = overlay(el);
  const i = document.createElement('i');
  i.className = cls;
  Object.assign(i.style, style);
  o.appendChild(i);
  window.setTimeout(() => {
    i.remove();
    if (o && !o.childElementCount) o.remove();
  }, ms);
}

const GLASS = '.card,.glass-nav,[data-torque],.av-card,.lg5';
const RIPPLE = `${GLASS},.ink,.soft,.av-cta,[data-ripple]`;
const CTA = '.ink,.av-cta,[data-magnetic]';

/** A refractive wave from (x, y) across the viewport; neighbouring glass catches the glint in turn. */
export function triggerFieldShockwave(x: number, y: number, tone: ShockTone = 'matcha') {
  if (typeof document === 'undefined') return;
  inject();
  shock = 1;
  wake();
  if (reduced()) return;
  let host = document.getElementById('fx-field');
  if (!host) {
    host = document.createElement('div');
    host.id = 'fx-field';
    host.setAttribute('aria-hidden', 'true');
    document.body.appendChild(host);
  }
  const vw = innerWidth;
  const vh = innerHeight;
  const r = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
  const ring = document.createElement('i');
  ring.className = `fx-wave is-${tone}`;
  Object.assign(ring.style, { left: `${x}px`, top: `${y}px`, width: `${r * 2}px`, height: `${r * 2}px` });
  host.appendChild(ring);
  const a = ring.animate(
    [
      { transform: 'translate(-50%,-50%) scale(.02)', opacity: 0.95 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 },
    ],
    { duration: 1100, easing: 'cubic-bezier(.16,.84,.3,1)' },
  );
  a.onfinish = () => ring.remove();
  const speed = (r * 2) / 1100; // px per ms, matches the ring
  let n = 0;
  document.querySelectorAll<HTMLElement>(GLASS).forEach((el) => {
    if (n > 36) return;
    const b = el.getBoundingClientRect();
    if (b.bottom < 0 || b.top > vh || b.width < 24 || b.height < 24) return;
    n++;
    const d = Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y);
    spawn(el, `fx-glint is-${tone}`, { animationDelay: `${Math.round(d / speed / 1.6)}ms` }, Math.round(d / speed / 1.6) + 900);
  });
}
/** Shockwave from the centre of an element. */
export function shockFrom(el: Element | null | undefined, tone: ShockTone = 'matcha') {
  if (!el) return triggerFieldShockwave(innerWidth / 2, innerHeight / 2, tone);
  const b = el.getBoundingClientRect();
  triggerFieldShockwave(b.left + b.width / 2, b.top + b.height / 2, tone);
}

/** Mount once inside the app shell. */
export function Avran5DField() {
  useEffect(() => {
    inject();
    const root = document.documentElement;
    const red = reduced();
    let raf = 0;
    let last = performance.now();
    let tx = 0;
    let ty = 0;
    let gyroAt = 0;
    let pointerAt = 0;
    let sv = 0;
    let lastScroll: { t: EventTarget; y: number; n: number } | null = null;
    const written = { gx: NaN, gy: NaN, sv: NaN, sh: NaN };
    const put = (k: keyof typeof written, name: string, v: number) => {
      if (Math.abs(v - written[k]) < 0.004) return;
      written[k] = v;
      root.style.setProperty(name, v.toFixed(3));
    };
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // nothing new for a while → the light drifts home to its studio position (top-left)
      if (now - gyroAt > 1500 && now - pointerAt > 1600) {
        tx = 0;
        ty = 0;
      }
      const k = 1 - Math.exp(-dt * (now - gyroAt < 1500 ? 9 : 5));
      S.gx += (tx - S.gx) * k;
      S.gy += (ty - S.gy) * k;
      sv *= Math.exp(-dt * 6);
      S.sv = clamp(sv / 2400, -1, 1);
      shock *= Math.exp(-dt * 3.2);
      if (shock < 0.002) shock = 0;
      put('gx', '--f-gx', S.gx);
      put('gy', '--f-gy', S.gy);
      put('sv', '--f-sv', S.sv);
      put('sh', '--f-shock', shock);
      subs.forEach((f) => f(S));
      const busy = Math.abs(tx - S.gx) > 0.002 || Math.abs(ty - S.gy) > 0.002 || Math.abs(sv) > 4 || shock > 0;
      if (busy) raf = requestAnimationFrame(frame);
    };
    wake = () => {
      if (!raf && !red) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      tx = clamp(e.gamma / 28, -1, 1);
      ty = clamp((e.beta - 48) / 28, -1, 1);
      gyroAt = performance.now();
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (performance.now() - gyroAt < 1500) return;
      tx = clamp(((e.clientX / innerWidth) * 2 - 1) * 0.7, -1, 1);
      ty = clamp(((e.clientY / innerHeight) * 2 - 1) * 0.7, -1, 1);
      pointerAt = performance.now();
      wake();
      // magnetic pull of obsidian CTAs under a mouse
      if (e.pointerType === 'mouse') {
        const t = e.target instanceof Element ? (e.target.closest(CTA) as HTMLElement | null) : null;
        if (mag && mag !== t) mag.style.translate = '';
        mag = t;
        if (t) {
          const b = t.getBoundingClientRect();
          t.style.translate = `${(((e.clientX - b.left) / b.width) * 2 - 1) * 3}px ${(((e.clientY - b.top) / b.height) * 2 - 1) * 2}px`;
        }
      }
    };
    let mag: HTMLElement | null = null;
    const onScroll = (e: Event) => {
      const t = e.target;
      if (!(t instanceof Element) || !t.closest('[data-tab]')) return;
      const y = t.scrollTop;
      const n = e.timeStamp;
      if (lastScroll && lastScroll.t === t && n > lastScroll.n && n - lastScroll.n < 120) sv += (((y - lastScroll.y) / (n - lastScroll.n)) * 1000 - sv) * 0.5;
      lastScroll = { t, y, n };
      S.scroll = y;
      wake();
    };

    /* press: ripple where the finger lands, titanium sweep on CTAs, hold-to-lift on stat pills */
    let hold: { el: HTMLElement; x: number; y: number; id: number; timer: number; tip: HTMLElement | null } | null = null;
    const endHold = () => {
      if (!hold) return;
      clearTimeout(hold.timer);
      hold.el.classList.remove('fx-lift');
      hold.tip?.remove();
      hold = null;
    };
    const onDown = (e: PointerEvent) => {
      if (e.button > 0 || !(e.target instanceof Element)) return;
      const cta = e.target.closest(CTA) as HTMLElement | null;
      const surf = cta ?? (e.target.closest(RIPPLE) as HTMLElement | null);
      if (surf && !red) {
        const b = surf.getBoundingClientRect();
        const size = Math.hypot(b.width, b.height) * 2;
        spawn(surf, `fx-ripple${cta ? ' is-ink' : ''}`, { left: `${e.clientX - b.left}px`, top: `${e.clientY - b.top}px`, width: `${size}px`, height: `${size}px` }, 760);
        if (cta) spawn(cta, 'fx-sweep', {}, 760);
      }
      /* community: holding a card leaves a warm thermal aura on its rim */
      const warm = !red ? (e.target.closest('[data-aura],[data-tab=community] .card') as HTMLElement | null) : null;
      clearTimeout(auraTimer);
      if (warm) {
        const x0 = e.clientX;
        const y0 = e.clientY;
        auraAt = { x: x0, y: y0 };
        auraTimer = window.setTimeout(() => {
          if (!auraAt) return;
          spawn(warm, 'fx-aura', {}, 2900);
          buzz(5);
        }, 420);
      }
      const stat = e.target.closest('[data-stat]') as HTMLElement | null;
      if (stat) {
        endHold();
        const h = { el: stat, x: e.clientX, y: e.clientY, id: e.pointerId, timer: 0, tip: null as HTMLElement | null };
        h.timer = window.setTimeout(() => {
          stat.classList.add('fx-lift');
          buzz(6);
          const text = stat.getAttribute('data-stat') || '';
          if (text) {
            const tip = document.createElement('div');
            tip.className = 'fx-tip';
            tip.setAttribute('role', 'status');
            tip.textContent = text;
            document.body.appendChild(tip);
            const b = stat.getBoundingClientRect();
            const w = tip.offsetWidth;
            tip.style.left = `${clamp(b.left + b.width / 2 - w / 2, 10, innerWidth - w - 10)}px`;
            tip.style.top = `${Math.max(10, b.top - tip.offsetHeight - 10)}px`;
            h.tip = tip;
          }
        }, 320);
        hold = h;
      }
    };
    let auraTimer = 0;
    let auraAt: { x: number; y: number } | null = null;
    const onMoveHold = (e: PointerEvent) => {
      if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 9) endHold();
      if (auraAt && Math.hypot(e.clientX - auraAt.x, e.clientY - auraAt.y) > 9) {
        auraAt = null;
        clearTimeout(auraTimer);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const g = e.target.closest('[data-glint]') as HTMLElement | null;
      if (g) spawn(g, 'fx-glint is-champagne is-now', {}, 1000);
      const tk = e.target.closest('[data-ticket]') as HTMLButtonElement | null;
      if (tk && !tk.disabled && tk.getAttribute('aria-disabled') !== 'true') tearTicket(tk, tk.getAttribute('data-ticket') || 'Dabei');
    };
    const endAura = () => {
      auraAt = null;
      clearTimeout(auraTimer);
    };

    const day = () => {
      const h = new Date().getHours();
      root.dataset.daypart = h >= 6 && h < 11 ? 'morning' : h >= 11 && h < 18 ? 'day' : 'evening';
    };
    day();
    const dayTimer = window.setInterval(day, 60_000);

    window.addEventListener('deviceorientation', onOrient, { passive: true });
    document.addEventListener('pointermove', onMove, { capture: true, passive: true });
    document.addEventListener('pointermove', onMoveHold, { capture: true, passive: true });
    document.addEventListener('pointerdown', onDown, { capture: true, passive: true });
    document.addEventListener('pointerup', endHold, true);
    document.addEventListener('pointercancel', endHold, true);
    document.addEventListener('pointerup', endAura, true);
    document.addEventListener('pointercancel', endAura, true);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('click', onClick, true);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(dayTimer);
      endHold();
      wake = () => {};
      window.removeEventListener('deviceorientation', onOrient);
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointermove', onMoveHold, true);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', endHold, true);
      document.removeEventListener('pointercancel', endHold, true);
      document.removeEventListener('pointerup', endAura, true);
      document.removeEventListener('pointercancel', endAura, true);
      clearTimeout(auraTimer);
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('click', onClick, true);
      if (mag) mag.style.translate = '';
      document.getElementById('fx-field')?.remove();
      ['--f-gx', '--f-gy', '--f-sv', '--f-shock'].forEach((k) => root.style.removeProperty(k));
    };
  }, []);
  return null;
}
