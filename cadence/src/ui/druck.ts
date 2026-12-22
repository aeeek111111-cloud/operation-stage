/* Berührung wie bei Apples Glas: Es gibt nicht nach, es schwillt an. Unter dem Finger geht ein Licht auf und breitet sich aus,
   zieht man, kommt das Glas ein Stück mit, und beim Loslassen federt es zurück. Ein Zuhörer für die ganze App. */
import { Spring1D, clamp, reducedMotion, runLoop } from '../physics/spatialPhysics.js';

const GLAS = ':is(button,a,label,[role="button"]):is(.ink,.soft,.chrome,.glass-ph,.card.rounded-full)';
export const istGlas = (klassen: string) => /(^|\s)(ink|soft|chrome|glass-ph)(\s|$)/.test(klassen);
/** Wie weit es anschwillt: kleine Knöpfe deutlich, breite kaum. Immer rund sechs Punkte */
export const schwall = (b: number, h: number) => clamp(7 / Math.max(b, h, 1), 0.02, 0.12);

interface Stand { el: HTMLElement; licht: HTMLElement; hub: Spring1D; x: Spring1D; y: Spring1D; gross: number; b: number; h: number; ab: [number, number]; id: number; halt: boolean }
const an = new Map<HTMLElement, Stand>();
const px = (v: number) => `${v.toFixed(2)}px`;
function male(s: Stand) {
  const k = s.hub.x; const zug = Math.hypot(s.x.x, s.y.x); const quer = zug > 0.01 ? Math.abs(s.x.x) / zug : 0.5; const dehn = Math.min(0.06, zug * 0.0062) * Math.min(1, 120 / Math.max(s.b, s.h));
  const g = 1 + s.gross * k; const st = s.el.style;
  st.scale = `${(g * (1 + dehn * (quer * 1.6 - 0.6))).toFixed(4)} ${(g * (1 + dehn * (1 - quer * 1.6))).toFixed(4)}`; st.translate = `${px(s.x.x)} ${px(s.y.x)}`; st.setProperty('--hub', clamp(k, 0, 1.2).toFixed(3)); s.licht.style.opacity = clamp(k, 0, 1).toFixed(3);
}
function fertig(s: Stand) { const st = s.el.style; ['scale', 'translate', '--hub', '--gx', '--gy'].forEach((p) => st.removeProperty(p)); s.el.classList.remove('gefasst'); s.licht.remove(); an.delete(s.el); }
const lauf = runLoop((dt: number) => {
  an.forEach((s) => { if (!s.el.isConnected) { fertig(s); return; } const a = s.hub.step(dt); const b = s.x.step(dt); const c = s.y.step(dt); male(s); if (!a && !b && !c && !s.halt) fertig(s); });
  return an.size > 0;
});
function fasse(e: PointerEvent) {
  if (e.button > 0) return; const el = (e.target as Element | null)?.closest?.(GLAS) as HTMLElement | null; if (!el || el.matches(':disabled,[aria-disabled="true"]') || el.closest('.seg,.glass-nav')) return;
  const r = el.getBoundingClientRect(); if (r.width < 8) return; let s = an.get(el);
  if (!s) {
    const licht = document.createElement('i'); licht.className = 'glut'; licht.setAttribute('aria-hidden', 'true'); el.append(licht); el.classList.add('gefasst');
    s = { el, licht, hub: new Spring1D(0, { k: 430, c: 19 }), x: new Spring1D(0, { k: 380, c: 19 }), y: new Spring1D(0, { k: 380, c: 19 }), gross: schwall(r.width, r.height), b: r.width, h: r.height, ab: [0, 0], id: 0, halt: true }; an.set(el, s);
  }
  s.halt = true; s.id = e.pointerId; s.ab = [e.clientX, e.clientY]; s.hub.to(1); el.style.setProperty('--gx', px(e.clientX - r.left)); el.style.setProperty('--gy', px(e.clientY - r.top)); lauf.wake();
}
const weich = (d: number, max: number) => (max * d) / (Math.abs(d) + max * 5);            // zieht erst mit, dann immer schwerer
function ziehe(e: PointerEvent) {
  an.forEach((s) => {
    if (!s.halt || s.id !== e.pointerId) return; const dx = e.clientX - s.ab[0]; const dy = e.clientY - s.ab[1]; s.x.to(weich(dx, 14)); s.y.to(weich(dy, 14));
    const r = s.el.getBoundingClientRect(); s.el.style.setProperty('--gx', px(e.clientX - r.left)); s.el.style.setProperty('--gy', px(e.clientY - r.top)); lauf.wake();
  });
}
function lasse(e: PointerEvent) { an.forEach((s) => { if (s.id !== e.pointerId) return; s.halt = false; s.hub.to(0); s.x.to(0); s.y.to(0); lauf.wake(); }); }
/** Einmal beim Start. Gibt zurück, wie man wieder abschaltet */
export function starteDruck(): () => void {
  if (typeof document === 'undefined' || reducedMotion()) return () => {}; const o = { capture: true, passive: true };
  document.addEventListener('pointerdown', fasse, o); document.addEventListener('pointermove', ziehe, o); document.addEventListener('pointerup', lasse, o); document.addEventListener('pointercancel', lasse, o);
  return () => { document.removeEventListener('pointerdown', fasse, true); document.removeEventListener('pointermove', ziehe, true); document.removeEventListener('pointerup', lasse, true); document.removeEventListener('pointercancel', lasse, true); an.forEach(fertig); };
}
