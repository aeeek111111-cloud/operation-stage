/* Wer bekommt den Finger? Ein Schiedsrichter für die Bühne auf „Heute“, damit Scrollen, Wischen, Ziehen, Gleiten, Tippen und langes Drücken nie gleichzeitig laufen.
   IDLE → PENDING → genau eine Entscheidung, und die gilt, bis der Finger weg ist. Der Automat ist reine Rechnung (tests/stage.test.ts), binde() hängt ihn ans Element. */
import { VelocityTracker } from '../physics/spatialPhysics.js';

export const Z = { IDLE: 'IDLE', PENDING: 'PENDING', VERTICAL_SCROLL: 'VERTICAL_SCROLL', HORIZONTAL_SWIPE: 'HORIZONTAL_SWIPE', OBJECT_DRAG: 'OBJECT_DRAG', WAVE_SCRUB: 'WAVE_SCRUB', LONG_PRESS_WIGGLE: 'LONG_PRESS_WIGGLE', TAP: 'TAP' };
export const RUHE = 8;          // so viele Punkte darf ein Finger zittern
export const LANG = 450;        // Millisekunden bis zum Wackel-Modus
export const SCHNIPP = 1.15;    // px pro ms: so schnell gleitet niemand über das Band, das ist ein Wischen

/** Reine Entscheidung nach den ersten Punkten Weg. ziel: 'objekt' (Perle) · 'band' (Glasband) · '' (alles andere) */
export function entscheide({ dx, dy, dt = 16, ziel = '' }) {
  const x = Math.abs(dx); const y = Math.abs(dy); if (Math.hypot(x, y) <= RUHE) return Z.PENDING;
  if (ziel === 'objekt') return Z.OBJECT_DRAG;
  if (y > x) return Z.VERTICAL_SCROLL;
  return ziel === 'band' && x / Math.max(1, dt) < SCHNIPP ? Z.WAVE_SCRUB : Z.HORIZONTAL_SWIPE;
}

/** ruf: { start, wechsel, bewegt, ende, lang, tipp }. bewegt und ende bekommen { z, dx, dy, x, y, vx, vy, ziel }. */
export function schiedsrichter(ruf = {}) {
  let s = null; let z = Z.IDLE; let uhr = 0; const vt = new VelocityTracker();
  const auf = (n) => { const alt = z; z = n; if (alt !== n && ruf.wechsel) ruf.wechsel(n, alt); };
  const info = (e = s) => ({ z, id: s.id, ziel: s.ziel, was: s.was, dx: e.x - s.x0, dy: e.y - s.y0, x: e.x, y: e.y, vx: vt.get(0, e.t), vy: vt.get(1, e.t), dt: e.t - s.t0 });
  const frei = () => { clearTimeout(uhr); uhr = 0; s = null; };
  const a = {
    get z() { return z; },
    /** Hält der Finger gerade etwas fest? Dann darf die Seite nicht scrollen. */
    get haelt() { return z === Z.OBJECT_DRAG || z === Z.WAVE_SCRUB || z === Z.HORIZONTAL_SWIPE || z === Z.LONG_PRESS_WIGGLE; },
    ab(e, { ziel = '', was = null } = {}) {
      if (s) return false; s = { id: e.id, x0: e.x, y0: e.y, t0: e.t, x: e.x, y: e.y, t: e.t, ziel, was }; vt.reset(); vt.add(e.t, e.x, e.y); auf(Z.PENDING); if (ruf.start) ruf.start(info());
      if (ruf.lang) uhr = setTimeout(() => { if (s && z === Z.PENDING) { auf(Z.LONG_PRESS_WIGGLE); ruf.lang(info()); } }, LANG);
      return true;
    },
    zu(e) {
      if (!s || e.id !== s.id) return; vt.add(e.t, e.x, e.y); s.x = e.x; s.y = e.y; s.t = e.t;
      if (z === Z.PENDING) { const n = entscheide({ dx: e.x - s.x0, dy: e.y - s.y0, dt: e.t - s.t0, ziel: s.ziel }); if (n === Z.PENDING) return; clearTimeout(uhr); auf(n); }
      if (z !== Z.VERTICAL_SCROLL && ruf.bewegt) ruf.bewegt(info());
    },
    los(e) {
      if (!s || e.id !== s.id) return; s.x = e.x; s.y = e.y; s.t = e.t; const war = z; const i = info();
      if (war === Z.PENDING) { auf(Z.TAP); i.z = Z.TAP; if (ruf.tipp) ruf.tipp(i); } // kurz und ohne Weg
      if (ruf.ende) ruf.ende(i); frei(); auf(Z.IDLE);
    },
    /** Der Browser hat übernommen (Scrollen, Anruf, zweiter Finger) */
    weg() { if (!s) return; const i = info(); i.abbruch = true; if (ruf.ende) ruf.ende(i); frei(); auf(Z.IDLE); },
  };
  return a;
}

/** Hängt den Automaten an ein Element. was(event) sagt, worauf der Finger liegt: { ziel, was }. Gibt das Aufräumen zurück. */
export function binde(el, a, was = () => ({})) {
  let still = 0; let uhr = 0; const p = (e) => ({ id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp });
  const ab = (e) => { if (e.button > 0 || !e.isPrimary) { if (a.z !== Z.IDLE) a.weg(); return; } const w = was(e); if (!w) return; a.ab(p(e), w); clearTimeout(uhr); uhr = setTimeout(() => { if (a.haelt) greif(e.pointerId); }, LANG + 12); };
  const greif = (id) => { try { el.setPointerCapture(id); } catch { /* alte Browser, oder der Finger ist schon weg */ } };
  const zu = (e) => { const vor = a.z; a.zu(p(e)); if (vor === Z.PENDING && a.haelt) greif(e.pointerId); };
  const los = (e) => { clearTimeout(uhr); if (a.z === Z.IDLE) return; if (a.haelt) still = Date.now(); a.los(p(e)); };
  const weg = () => { clearTimeout(uhr); if (a.z === Z.IDLE) return; if (a.haelt) still = Date.now(); a.weg(); };
  // Safari entscheidet beim ersten touchmove, ob gescrollt wird. Was wir festhalten, scrollt nicht.
  const halt = (e) => { if (a.haelt && e.cancelable) e.preventDefault(); };
  const klick = (e) => { if (Date.now() - still < 420) { e.stopPropagation(); e.preventDefault(); } }; // nach dem Ziehen kommt noch ein click
  const menue = (e) => { if (a.z !== Z.IDLE) e.preventDefault(); };
  const L = [['pointerdown', ab], ['pointermove', zu], ['pointerup', los], ['pointercancel', weg], ['touchmove', halt, { passive: false }], ['click', klick, true], ['contextmenu', menue]];
  // Loslassen zählt auch, wenn unter dem Finger inzwischen etwas anderes liegt
  const F = [['pointerup', los], ['pointercancel', weg], ['blur', weg]];
  L.forEach(([n, f, o]) => el.addEventListener(n, f, o)); F.forEach(([n, f]) => window.addEventListener(n, f)); return () => { L.forEach(([n, f, o]) => el.removeEventListener(n, f, o)); F.forEach(([n, f]) => window.removeEventListener(n, f)); clearTimeout(uhr); a.weg(); };
}
