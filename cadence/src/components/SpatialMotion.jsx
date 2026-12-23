// Spatial Motion: physikbasierte Interaktionen (Tab-Swipe in 3D, Liquid-Dock, Drehmoment-Karten,
// Scroll-Masse, Warp, mechanischer Halte-Ring, Schwerpunkt-Swipe, Schockwelle).
// Alles läuft über src/physics/spatialPhysics.js: unterbrechbar, echte Geschwindigkeitsübergabe, Auto-Sleep.
import { createContext, useContext, useEffect, useRef } from 'react';
import { Spring1D, TorquePlane, VelocityTracker, runLoop, reducedMotion, clamp, num } from '../physics/spatialPhysics.js';


const CSS = `.sp-pane{position:absolute;inset:0;transform-origin:50% 50%;backface-visibility:hidden}
.sp-off{visibility:hidden;pointer-events:none}
[data-torque].tq-on::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:3;opacity:var(--tq-o,0);background:radial-gradient(circle at var(--tq-x,50%) var(--tq-y,50%),rgba(255,255,255,.62),rgba(255,255,255,0) 44%),radial-gradient(130% 130% at var(--tq-x,50%) var(--tq-y,50%),rgba(17,17,19,0) 42%,rgba(17,17,19,.08) 100%)}
.sp-shock{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;perspective:700px;pointer-events:none}
.sp-shock i{position:absolute;width:130px;height:130px;border-radius:50%;border:2px solid #111113;box-shadow:0 0 22px rgba(17,17,19,.28);opacity:0;transform:rotateX(64deg) scale(.2);animation:spShock .95s cubic-bezier(.16,.84,.3,1) forwards}
.sp-shock i:nth-of-type(2){border-color:#C9CACF;box-shadow:0 0 22px rgba(201,202,207,.55);animation-delay:.09s}
.sp-shock i:nth-of-type(3){border-width:1.4px;animation-delay:.18s;transform:rotateX(64deg) rotateY(18deg) scale(.2)}
.sp-shock b{position:absolute;width:170px;height:170px;border-radius:50%;background:radial-gradient(circle,rgba(201,202,207,.42),rgba(17,17,19,.1) 46%,rgba(17,17,19,0) 70%);opacity:0;animation:spFlash .75s ease-out forwards}
@keyframes spShock{0%{opacity:.95;transform:rotateX(64deg) scale(.2)}100%{opacity:0;transform:rotateX(64deg) scale(3.6)}}
@keyframes spFlash{0%{opacity:0;transform:scale(.4)}25%{opacity:1}100%{opacity:0;transform:scale(1.7)}}
@media (prefers-reduced-motion:reduce){.sp-shock{display:none}}`;
if (typeof document !== 'undefined' && !document.getElementById('sp-css')) {
  const s = document.createElement('style'); s.id = 'sp-css'; s.textContent = CSS; document.head.appendChild(s);
}

const f2 = (v) => num(v).toFixed(2);
const tick = (ms = 6) => { try { navigator.vibrate?.(ms); } catch { /* iOS: keine Vibration-API */ } };
const suppressClick = (el) => {
  const f = (e) => { e.stopPropagation(); e.preventDefault(); };
  el.addEventListener('click', f, true); setTimeout(() => el.removeEventListener('click', f, true), 380);
};

// ── Tab-Kontext: genau ein WebGL-Renderer pro sichtbarem Tab ───────────────────────────
const TabActiveCtx = createContext(true);
export const useTabActive = () => useContext(TabActiveCtx);
export function TabPane({ id, active, children }) {
  return (
    <div data-tab={id} className={`sp-pane${active ? '' : ' sp-off'}`} aria-hidden={!active}>
      <TabActiveCtx.Provider value={active}>{children}</TabActiveCtx.Provider>
      <span aria-hidden className="rand-unten" />
    </div>
  );
}

// Dock-Pille hört live auf die Swipe-Position (Bruchteil-Index)
const pillSubs = new Set();
const emitPill = (x) => pillSubs.forEach((f) => f(x));
/** Tab-Leiste: Finger-Scrub treibt die Kapsel direkt (Bruchteil-Index), null gibt sie frei. */
export const driveTabPill = (x) => emitPill(x);

// ── 1 · Unterbrechbarer 3D-Tab-Swipe ───────────────────────────────────────────────────
const BLOCK = '[data-noswipe],[data-nodrag],.leaflet-container,input,textarea,select,[contenteditable="true"],[role="dialog"],[role="slider"]';
export function SwipeTabs({ tab, tabs, onTab, onPeek, children }) {
  const root = useRef(null);
  const api = useRef(null);
  const live = useRef(null);
  live.current = { tab, tabs, onTab, onPeek };
  useEffect(() => {
    const el = root.current; if (!el) return undefined;
    const red = reducedMotion();
    const s = new Spring1D(0, { k: 300, c: 31 });
    const vt = new VelocityTracker();
    let cur = Math.max(0, live.current.tabs.indexOf(live.current.tab)), other = -1, W = el.clientWidth || 390, g = null, drive = false;
    const panes = () => el.querySelectorAll(':scope > [data-tab]');
    const paint = () => {
      const list = live.current.tabs, off = s.x;
      if (!g && !s.awake) {
        panes().forEach((p) => { p.style.transform = ''; p.style.visibility = ''; p.style.zIndex = ''; });
        other = -1; if (drive) { drive = false; emitPill(null); }
        return;
      }
      const side = other < 0 ? 0 : other > cur ? 1 : -1;
      panes().forEach((p) => {
        const j = list.indexOf(p.dataset.tab);
        const u = j === cur ? off / W : j === other && side ? off / W + side : 9;
        if (!(Math.abs(u) < 1)) { p.style.transform = ''; p.style.visibility = ''; p.style.zIndex = ''; return; }
        p.style.visibility = 'visible'; p.style.zIndex = j === cur ? '2' : '1';
        p.style.transform = red ? `translate3d(${f2(u * W)}px,0,0)` : `perspective(1200px) translate3d(${f2(u * W)}px,0,${f2(-Math.abs(u) * 220)}px) rotateY(${f2(u * 24)}deg)`;
      });
      if (drive) emitPill(cur - off / W);
    };
    const loop = runLoop((dt) => { const a = s.step(dt); paint(); return a; });
    /** Der letzte Weg bis zum Einrasten läuft auf dem Grafikchip, nicht im Skript. So bleibt er im Stromsparmodus flüssig. */
    let lauf = []; const lage = (u) => `perspective(1200px) translate3d(${f2(u * W)}px,0,${f2(-Math.abs(u) * 220)}px) rotateY(${f2(u * 24)}deg)`;
    const halt = () => { lauf.forEach((a) => a.cancel()); lauf = []; };
    const gleite = () => {
      const list = live.current.tabs; const u0 = s.x / W; const side = other < 0 ? 0 : other > cur ? 1 : -1; halt(); s.set(0); s.awake = false; const alt = other; other = -1; if (drive) { drive = false; emitPill(null); }
      panes().forEach((p) => {
        const j = list.indexOf(p.dataset.tab); const von = j === cur ? u0 : j === alt && side ? u0 + side : null; p.style.transform = ''; if (von == null || !p.animate) { p.style.visibility = ''; p.style.zIndex = ''; return; }
        p.style.visibility = 'visible'; p.style.zIndex = j === cur ? '2' : '1'; const a = p.animate([{ transform: lage(von) }, { transform: lage(j === cur ? 0 : side) }], { duration: 380, easing: 'cubic-bezier(.32,.72,0,1)' });
        const weg = () => { p.style.visibility = ''; p.style.zIndex = ''; }; a.onfinish = weg; a.oncancel = weg; lauf.push(a);
      });
    };
    const blocked = (t) => {
      for (let n = t; n && n !== el; n = n.parentElement) {
        if (n.matches && n.matches(BLOCK)) return true;
        if (n.scrollWidth > n.clientWidth + 4) { const o = getComputedStyle(n).overflowX; if (o === 'auto' || o === 'scroll') return true; }
      }
      return false;
    };
    const start = (e) => {
      g = null;
      if (e.touches.length !== 1 || blocked(e.target)) return;
      const t = e.touches[0]; g = { x0: t.clientX, y0: t.clientY, lock: 0, base: 0 };
    };
    const move = (e) => {
      if (!g) return;
      const t = e.touches[0]; if (!t || e.touches.length > 1) { g = null; return; }
      const dx = t.clientX - g.x0, dy = t.clientY - g.y0;
      if (!g.lock) {
        if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          if (!e.cancelable) { g = null; return; } // Scrollen läuft bereits
          halt(); g.lock = 1; g.x0 = t.clientX; W = el.clientWidth || W; g.base = s.x; s.grab(); vt.reset(); drive = true;
          const list = live.current.tabs; live.current.onPeek?.([list[cur - 1], list[cur + 1]].filter(Boolean));
        } else if (Math.abs(dy) > 9) { g = null; return; } else return;
      }
      e.preventDefault();
      const raw = g.base + t.clientX - g.x0, n = live.current.tabs.length;
      const edge = (raw > 0 && cur === 0) || (raw < 0 && cur === n - 1);
      const off = edge ? (raw * 0.5) / (1 + Math.abs(raw) / W) : clamp(raw, -W, W);
      s.move(off); vt.add(e.timeStamp, raw);
      other = off ? cur - Math.sign(off) : -1; if (other < 0 || other >= n) other = -1;
      paint();
    };
    const end = (e) => {
      if (!g) return;
      const was = g.lock === 1; g = null; if (!was) return;
      suppressClick(el);
      const v = vt.get(0, e.timeStamp), off = s.x, n = live.current.tabs.length;
      let dir = Math.abs(v) > 450 ? (v < 0 ? 1 : -1) : Math.abs(off) > 0.35 * W ? (off < 0 ? 1 : -1) : 0;
      if (dir && Math.sign(off) === dir) dir = 0; // Zurückgeschnippt: kein Wechsel
      const j = cur + dir;
      if (dir && j >= 0 && j < n) { other = cur; cur = j; s.p[0] = off + dir * W; tick(6); live.current.onTab(live.current.tabs[j]); }
      if (red) { s.set(0); s.awake = false; paint(); return; }
      gleite();
    };
    api.current = {
      sync(t) {
        const j = live.current.tabs.indexOf(t); if (j < 0 || j === cur) return;
        const from = cur; cur = j; g = null; drive = false;
        if (red) { s.set(0); s.awake = false; paint(); return; }
        other = -1; W = el.clientWidth || W; s.set((j > from ? 1 : -1) * W * 0.3); gleite();
      },
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    return () => {
      loop.stop(); halt(); api.current = null;
      el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end);
    };
  }, []);
  useEffect(() => { api.current?.sync(tab); }, [tab]);
  return <div ref={root} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>{children}</div>;
}

// ── 2 · Liquid-Glas-Dock: Pille dehnt sich mit der Federgeschwindigkeit ──────────────
export function LiquidPill({ index, className, style }) {
  const ref = useRef(null);
  const st = useRef(null);
  const idx = useRef(index);
  idx.current = index;
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const red = reducedMotion();
    const sp = new Spring1D(idx.current, { k: 460, c: 27 }); const dehn = new Spring1D(0, { k: 430, c: 12 }); const heb = new Spring1D(0, { k: 520, c: 22 });
    let drive = null;
    const paint = () => {
      // Tropfen: zieht sich beim Fahren in die Länge, staucht sich beim Bremsen und zittert aus
      const s = red ? 0 : clamp(dehn.x, -0.22, 0.62); const g = 1 + heb.x * 0.07;
      el.style.transform = `translateX(${f2(sp.x * 100)}%) scale(${(g * (1 + s)).toFixed(4)},${(g / Math.sqrt(1 + s)).toFixed(4)})`;
    };
    const loop = runLoop((dt) => { const a = sp.step(dt); dehn.to(Math.min(0.55, Math.abs(sp.vel) * 0.034)); const b = dehn.step(dt); const c = heb.step(dt); paint(); return a || b || c; });
    // Ohne Finger fährt die Auswahl als CSS-Übergang. Nur beim Ziehen rechnet das Skript.
    const fahr = (x) => { sp.set(x); sp.awake = false; dehn.set(0); heb.set(0); dehn.awake = false; heb.awake = false; void el.offsetWidth; el.style.transition = 'transform .46s cubic-bezier(.3,1.22,.45,1)'; paint(); };
    const go = (x) => { if (!red && drive == null) { fahr(x); return; } el.style.transition = 'none'; if (red) { sp.set(x); sp.awake = false; paint(); } else { sp.to(x); loop.wake(); } };
    st.current = (i) => { if (drive == null) go(i); };
    const sub = (x) => { drive = x; heb.to(x == null ? 0 : 1); go(x == null ? idx.current : clamp(x, -0.2, 3.2)); };
    pillSubs.add(sub); paint();
    return () => { loop.stop(); pillSubs.delete(sub); st.current = null; };
  }, []);
  useEffect(() => { st.current?.(index); }, [index]);
  return <span ref={ref} aria-hidden className={className} style={style} />;
}
export function TorqueLayer() {
  useEffect(() => {
    if (reducedMotion() || typeof document === 'undefined') return undefined;
    const st = new Map();
    let act = null, sv = 0, last = null;
    const get = (el) => {
      let s = st.get(el);
      if (!s) { s = { tp: new TorquePlane({ max: 6 }), y: new Spring1D(0, { k: 210, c: 17 }), g: 0 }; st.set(el, s); if (getComputedStyle(el).position !== 'static') el.classList.add('tq-on'); }
      return s;
    };
    const write = (el, s) => {
      const { rx, ry, z } = s.tp;
      if (!s.tp.on && !s.tp.awake && !s.y.awake && !s.g) { el.style.transform = ''; el.style.removeProperty('--tq-o'); st.delete(el); return false; }
      el.style.transform = `perspective(900px) translate3d(0,${f2(s.y.x)}px,${f2(-z.x * 7)}px) rotateX(${rx.x.toFixed(3)}deg) rotateY(${ry.x.toFixed(3)}deg)`;
      el.style.setProperty('--tq-x', `${s.tp.gx.toFixed(1)}%`); el.style.setProperty('--tq-y', `${s.tp.gy.toFixed(1)}%`);
      el.style.setProperty('--tq-o', clamp(z.x, 0, 1).toFixed(3));
      return true;
    };
    const loop = runLoop((dt) => {
      sv *= Math.exp(-dt * 10); if (Math.abs(sv) < 2) sv = 0;
      let any = false;
      st.forEach((s, el) => {
        if (s.g) { s.y.to(clamp(sv * s.g, -16, 16)); if (!sv) s.g = 0; }
        s.tp.step(dt); s.y.step(dt);
        if (write(el, s)) any = true;
      });
      return any;
    });
    const press = (e) => { const r = act.r; act.s.tp.press(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1); loop.wake(); };
    const down = (e) => {
      if (e.button > 0 || !e.target.closest) return;
      const el = e.target.closest('[data-torque]'); if (!el) return;
      act = { el, s: get(el), id: e.pointerId, r: el.getBoundingClientRect() }; press(e);
    };
    const move = (e) => { if (act && e.pointerId === act.id) press(e); };
    const up = (e) => { if (act && e.pointerId === act.id) { act.s.tp.release(); act = null; loop.wake(); } };
    const scroll = (e) => {
      const t = e.target; if (!(t instanceof Element) || !t.closest('[data-tab]')) return;
      const now = e.timeStamp, y = t.scrollTop;
      if (last && last.t === t && now > last.n && now - last.n < 120) sv += (((y - last.y) / (now - last.n)) * 1000 - sv) * 0.5;
      last = { t, y, n: now };
      const R = t.getBoundingClientRect(); let i = 0;
      t.querySelectorAll('[data-torque]').forEach((el) => {
        const r = el.getBoundingClientRect(); if (r.bottom < R.top || r.top > R.bottom || i > 10) return;
        const s = get(el); s.y.m = 1 + i * 0.22; s.g = 0.006 * (1 + i * 0.12); i++;
      });
      if (i) loop.wake();
    };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointermove', move, { capture: true, passive: true });
    document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true);
    document.addEventListener('scroll', scroll, { capture: true, passive: true });
    return () => {
      loop.stop();
      document.removeEventListener('pointerdown', down, true); document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', up, true);
      document.removeEventListener('scroll', scroll, true);
      st.forEach((s, el) => { el.style.transform = ''; el.style.removeProperty('--tq-o'); });
    };
  }, []);
  return null;
}
