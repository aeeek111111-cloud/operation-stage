/**
 * Tactile one-shot moments built from plain DOM + Web Animations (no layout work, no React state):
 *   tearTicket(el)      – a perforated glass ticket tears off when you say "dabei"
 *   splitGlass(el, txt) – a micro-pact token snaps in two when a like/comment is sent
 *   sealWax(el)         – the obsidian wax seal stamps after a 1 s signature
 * Each one rings a field shockwave and a procedural sound (muted unless the athlete enabled sound).
 */
import { genomeAudio } from '../genome/genomeAudio';
import { shockFrom } from './Avran5DField';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* iOS Safari: no vibration API */
  }
};

function layer() {
  let host = document.getElementById('fx-moments');
  if (!host) {
    host = document.createElement('div');
    host.id = 'fx-moments';
    host.setAttribute('aria-hidden', 'true');
    document.body.appendChild(host);
  }
  return host;
}

function halves(rect: DOMRect, cls: string, html: string) {
  const host = layer();
  const make = (side: 'l' | 'r') => {
    const d = document.createElement('div');
    d.className = `fx-half ${cls} is-${side}`;
    Object.assign(d.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    d.innerHTML = html;
    host.appendChild(d);
    return d;
  };
  return [make('l'), make('r')] as const;
}

/** RSVP: a frosted ticket over the button tears along its perforation and drifts apart. */
export function tearTicket(el: Element | null | undefined, label = 'Dabei') {
  if (!el || typeof document === 'undefined') return;
  const r = el.getBoundingClientRect();
  genomeAudio.tear();
  buzz([6, 20, 6, 20, 10]);
  shockFrom(el, 'champagne');
  if (reduced() || r.width < 20) return;
  const [a, b] = halves(r, 'fx-ticket', `<span>${label.replace(/</g, '&lt;')}</span>`);
  const o = { duration: 900, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' as FillMode };
  a.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(-26px,18px) rotate(-7deg)', opacity: 0 }], o).onfinish = () => a.remove();
  b.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(30px,-10px) rotate(6deg)', opacity: 0 }], o).onfinish = () => b.remove();
}

/** Sending a like or comment: the glass token cracks in two halves, one stays with you. */
export function splitGlass(el: Element | null | undefined, text = '') {
  if (!el || typeof document === 'undefined') return;
  const r = el.getBoundingClientRect();
  genomeAudio.crack();
  buzz([12, 30, 8]);
  shockFrom(el, 'matcha');
  if (reduced() || r.width < 20) return;
  const t = text.length > 48 ? `${text.slice(0, 46)}…` : text;
  const [a, b] = halves(r, 'fx-token', `<span>${t.replace(/</g, '&lt;')}</span>`);
  const o = { duration: 780, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' as FillMode };
  a.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(-18px,6px) rotate(-4deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(-34px,40px) rotate(-9deg)', opacity: 0 }], o).onfinish = () => a.remove();
  b.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(16px,-8px) rotate(4deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(40px,-70px) rotate(10deg)', opacity: 0 }], o).onfinish = () => b.remove();
}

/** The 1 s signature lands: an obsidian wax seal stamps in the middle of the button. */
export function sealWax(el: Element | null | undefined) {
  if (!el || typeof document === 'undefined') return;
  const r = el.getBoundingClientRect();
  genomeAudio.thud();
  buzz([18, 40, 12]);
  shockFrom(el, 'obsidian');
  if (reduced()) return;
  const host = layer();
  const s = document.createElement('div');
  s.className = 'fx-seal';
  const size = Math.min(84, r.height * 1.5);
  Object.assign(s.style, { left: `${r.left + r.width / 2 - size / 2}px`, top: `${r.top + r.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
  s.innerHTML = '<i>A</i>';
  host.appendChild(s);
  s.animate(
    [
      { transform: 'scale(1.9) rotate(-14deg)', opacity: 0 },
      { transform: 'scale(.94) rotate(2deg)', opacity: 1, offset: 0.4 },
      { transform: 'scale(1) rotate(0)', opacity: 1, offset: 0.55 },
      { transform: 'scale(1) rotate(0)', opacity: 1, offset: 0.85 },
      { transform: 'scale(1.04) rotate(0)', opacity: 0 },
    ],
    { duration: 1500, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' },
  ).onfinish = () => s.remove();
}
