// Spatial Motion: physikbasierte Interaktionen (Tab-Swipe in 3D, Liquid-Dock, Drehmoment-Karten,
// Scroll-Masse, Warp, mechanischer Halte-Ring, Schwerpunkt-Swipe, Schockwelle).
// Alles läuft über src/physics/spatialPhysics.js: unterbrechbar, echte Geschwindigkeitsübergabe, Auto-Sleep.
import { createContext, forwardRef, useContext, useEffect, useImperativeHandle, useRef } from 'react';
import { Spring1D, Spring2D, TorquePlane, VelocityTracker, runLoop, reducedMotion, clamp, num } from '../physics/spatialPhysics.js';

const CSS = `.sp-pane{position:absolute;inset:0;transform-origin:50% 50%;backface-visibility:hidden}
.sp-off{visibility:hidden;pointer-events:none}
[data-torque].tq-on::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:3;opacity:var(--tq-o,0);background:radial-gradient(circle at var(--tq-x,50%) var(--tq-y,50%),rgba(255,255,255,.62),rgba(255,255,255,0) 44%),radial-gradient(130% 130% at var(--tq-x,50%) var(--tq-y,50%),rgba(13,14,16,0) 42%,rgba(13,14,16,.08) 100%)}
.sp-shock{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;perspective:700px;pointer-events:none}
.sp-shock i{position:absolute;width:130px;height:130px;border-radius:50%;border:2px solid #8FB399;box-shadow:0 0 22px rgba(143,179,153,.5);opacity:0;transform:rotateX(64deg) scale(.2);animation:spShock .95s cubic-bezier(.16,.84,.3,1) forwards}
.sp-shock i:nth-of-type(2){border-color:#D6BE8A;box-shadow:0 0 22px rgba(214,190,138,.55);animation-delay:.09s}
.sp-shock i:nth-of-type(3){border-width:1.4px;animation-delay:.18s;transform:rotateX(64deg) rotateY(18deg) scale(.2)}
.sp-shock b{position:absolute;width:170px;height:170px;border-radius:50%;background:radial-gradient(circle,rgba(214,190,138,.42),rgba(143,179,153,.16) 46%,rgba(143,179,153,0) 70%);opacity:0;animation:spFlash .75s ease-out forwards}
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
export const TabActiveCtx = createContext(true);
export const useTabActive = () => useContext(TabActiveCtx);
export function TabPane({ id, active, children }) {
  return (
    <div data-tab={id} className={`sp-pane${active ? '' : ' sp-off'}`} aria-hidden={!active}>
      <TabActiveCtx.Provider value={active}>{children}</TabActiveCtx.Provider>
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
          g.lock = 1; g.x0 = t.clientX; W = el.clientWidth || W; g.base = s.x; s.grab(); vt.reset(); drive = true;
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
      s.release(v); s.to(0); loop.wake();
    };
    api.current = {
      sync(t) {
        const j = live.current.tabs.indexOf(t); if (j < 0 || j === cur) return;
        const from = cur; cur = j; g = null; drive = false;
        if (red) { s.set(0); s.awake = false; paint(); return; }
        other = -1; W = el.clientWidth || W; s.set((j > from ? 1 : -1) * W * 0.3); s.to(0); loop.wake();
      },
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    return () => {
      loop.stop(); api.current = null;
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
    const sp = new Spring1D(idx.current, { k: 760, c: 32 });
    let drive = null;
    const paint = () => {
      const sx = red ? 1 : Math.min(1 + Math.abs(sp.vel) * 0.009, 1.42);
      el.style.transform = `translateX(${f2(sp.x * 100)}%) scale(${sx.toFixed(4)},${(1 / Math.sqrt(sx)).toFixed(4)})`;
    };
    const loop = runLoop((dt) => { const a = sp.step(dt); paint(); return a; });
    const go = (x) => { if (red) { sp.set(x); sp.awake = false; paint(); } else { sp.to(x); loop.wake(); } };
    st.current = (i) => { if (drive == null) go(i); };
    const sub = (x) => { drive = x; go(x == null ? idx.current : clamp(x, -0.2, 3.2)); };
    pillSubs.add(sub); paint();
    return () => { loop.stop(); pillSubs.delete(sub); st.current = null; };
  }, []);
  useEffect(() => { st.current?.(index); }, [index]);
  return <span ref={ref} aria-hidden className={className} style={style} />;
}

// ── 3 · Drehmoment-Karten + Scroll-Masse-Stagger (delegiert für alle [data-torque]) ──
export function TorqueCard3D({ as: C = 'div', ...p }) { return <C data-torque="" {...p} />; }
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

// ── 4a · 3D-Warp: 0,35 s Beschleunigung durch Gold-/Salbei-Ringe, dann cb() ───────────
export function warp(el, cb) {
  const go = () => { try { cb?.(); } catch (e) { setTimeout(() => { throw e; }); } };
  if (!el || typeof document === 'undefined' || reducedMotion()) { go(); return; }
  const root = el.closest('[data-warp-root]') || document.body;
  const R = root.getBoundingClientRect(), b = el.getBoundingClientRect();
  const cx = b.left + b.width / 2 - R.left, cy = b.top + b.height / 2 - R.top;
  const ov = document.createElement('div'); ov.setAttribute('aria-hidden', 'true');
  ov.style.cssText = `position:absolute;inset:0;z-index:400;pointer-events:none;overflow:hidden;border-radius:inherit;perspective:520px;perspective-origin:${cx}px ${cy}px`;
  const rings = [];
  for (let i = 0; i < 9; i++) {
    const d = document.createElement('i');
    d.style.cssText = `position:absolute;left:${cx - 70}px;top:${cy - 70}px;width:140px;height:140px;border-radius:50%;border:${i % 3 === 2 ? 1 : 1.6}px solid ${i % 2 ? '#8FB399' : '#D6BE8A'};opacity:0`;
    ov.appendChild(d); rings.push(d);
  }
  const glow = document.createElement('b');
  glow.style.cssText = `position:absolute;inset:0;opacity:0;background:radial-gradient(circle at ${cx}px ${cy}px,rgba(246,245,240,.97),rgba(246,245,240,.62) 42%,rgba(246,245,240,0) 76%)`;
  ov.appendChild(glow); root.appendChild(ov);
  const T = 350, t0 = performance.now();
  const f = (now) => {
    const t = Math.min((now - t0) / T, 1), e = t * t; // gleichmäßig beschleunigt
    rings.forEach((d, i) => {
      const z = -1500 + i * 170 + e * 1900;
      d.style.transform = `translateZ(${Math.min(z, 480).toFixed(1)}px)`;
      d.style.opacity = z < 480 ? String(clamp((z + 1500) / 600, 0, 1) * clamp(1 - (z - 260) / 220, 0, 1)) : '0';
    });
    glow.style.opacity = String(e * 0.92);
    if (t < 1) { requestAnimationFrame(f); return; }
    go();
    const t1 = performance.now();
    const out = (n) => { const k = Math.min((n - t1) / 260, 1); ov.style.opacity = String(1 - k); if (k < 1) requestAnimationFrame(out); else ov.remove(); };
    requestAnimationFrame(out);
  };
  requestAnimationFrame(f);
}

// ── 4b · Mechanischer Halte-Ring: Spannung, Zittern vor 100 %, Titan-Snap + Gold-Puls ──
export const HoldDial = forwardRef(function HoldDial({ done }, ref) {
  const svg = useRef(null), ring = useRef(null), arc = useRef(null), gold = useRef(null);
  const st = useRef(null);
  const d0 = useRef(done);
  useImperativeHandle(ref, () => ({
    charge: (ms) => st.current?.charge(ms), release: () => st.current?.release(), snap: () => st.current?.snap(),
  }), []);
  useEffect(() => {
    const red = reducedMotion();
    const p = new Spring1D(d0.current ? 1 : 0, { k: 200, c: 21 });
    const sc = new Spring1D(1, { k: 520, c: 13 });
    let mode = d0.current ? 'done' : 'idle', t0 = 0, T = 1000, val = 0, gp = -1;
    const paint = (now) => {
      const v = mode === 'charge' ? val : clamp(p.x, 0, 1);
      if (arc.current) { arc.current.style.strokeDashoffset = String(1 - v); arc.current.style.strokeWidth = String(2.6 + v * 1.1); }
      if (ring.current) ring.current.setAttribute('transform', `translate(37 37) scale(${sc.x.toFixed(4)}) translate(-37 -37)`);
      if (svg.current) {
        const a = mode === 'charge' && v > 0.82 ? ((v - 0.82) / 0.18) * 1.3 : 0;
        svg.current.style.transform = a ? `rotate(${f2(Math.sin(now / 13) * a)}deg) translate(${f2(Math.sin(now / 8) * a * 0.35)}px,0)` : '';
      }
      if (gold.current) { const k = gp < 0 ? 1 : gp / 0.7; gold.current.setAttribute('r', (34 + k * 16).toFixed(2)); gold.current.style.opacity = String(gp < 0 ? 0 : (1 - k) * 0.95); }
    };
    const loop = runLoop((dt) => {
      const now = performance.now(); let on = false;
      if (mode === 'charge') { val = Math.pow(clamp((now - t0) / T, 0, 1), 1.35); on = true; } else on = p.step(dt);
      on = sc.step(dt) || on;
      if (gp >= 0) { gp += dt; if (gp > 0.7) gp = -1; else on = true; }
      paint(now); return on;
    });
    st.current = {
      charge(ms) { if (red) return; T = num(ms, 1000) || 1000; t0 = performance.now(); val = 0; mode = 'charge'; loop.wake(); },
      release() { if (mode !== 'charge') return; mode = 'idle'; p.p[0] = val; p.v[0] = 0; p.to(0); loop.wake(); },
      snap() { mode = 'done'; p.set(1); if (red) { paint(0); return; } sc.impulse(2.6); gp = 0; tick(12); loop.wake(); },
      reset() { mode = 'idle'; p.set(0); p.awake = false; paint(0); },
    };
    paint(0);
    return () => { loop.stop(); st.current = null; };
  }, []);
  useEffect(() => { if (!done && d0.current) st.current?.reset(); d0.current = done; }, [done]);
  return (
    <svg ref={svg} viewBox="0 0 74 74" aria-hidden="true" style={{ position: 'absolute', left: -5, top: -5, width: 'calc(100% + 10px)', height: 'calc(100% + 10px)', pointerEvents: 'none', overflow: 'visible' }}>
      <circle ref={gold} cx="37" cy="37" r="34" fill="none" stroke="#D6BE8A" strokeWidth="2" style={{ opacity: 0 }} />
      <g ref={ring}>
        <circle cx="37" cy="37" r="34" fill="none" stroke="rgba(200,197,190,.55)" strokeWidth="2.6" />
        <circle ref={arc} pathLength="1" cx="37" cy="37" r="34" fill="none" stroke="#9C988F" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="1" strokeDashoffset={done ? 0 : 1} transform="rotate(-90 37 37)" />
      </g>
    </svg>
  );
});

// ── 4c · Schwerpunkt-Swipe für Match-Karten (oben gegriffen ↻, unten ↺) ─────────────
export function TorqueSwipe({ onLeft, onRight, children, className = '' }) {
  const ref = useRef(null);
  const cbs = useRef(null);
  cbs.current = { onLeft, onRight };
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const red = reducedMotion();
    const pos = new Spring2D(0, 0, { k: 190, c: 22 }), rot = new Spring1D(0, { k: 190, c: 20 });
    const vt = new VelocityTracker();
    let g = null, gone = 0, fired = false;
    const W = () => el.clientWidth || 360;
    const paint = () => {
      const x = pos.x, y = pos.y, r = rot.x;
      el.style.transform = x || y || r ? `translate3d(${f2(x)}px,${f2(y)}px,0) rotate(${r.toFixed(3)}deg)` : '';
      if (gone && !fired && Math.abs(x) > W() * 0.98) { fired = true; cbs.current.onLeft?.(); }
    };
    const loop = runLoop((dt) => { const a = pos.step(dt), b = rot.step(dt); paint(); return a || b; });
    const down = (e) => {
      if (gone || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const r = el.getBoundingClientRect(), top = Math.max(r.top, 0), bot = Math.min(r.bottom, window.innerHeight);
      const lever = clamp((e.clientY - (top + bot) / 2) / Math.max((bot - top) / 2, 1), -1, 1);
      g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lock: 0, lever, ox: e.clientX - r.left, oy: e.clientY - r.top };
    };
    const move = (e) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (!g.lock) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          g.lock = 1; g.x0 = e.clientX; g.bx = pos.x; g.by = pos.y; g.br = rot.x; pos.grab(); rot.grab(); vt.reset();
          if (!pos.x && !rot.x) el.style.transformOrigin = `${g.ox}px ${g.oy}px`;
          try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        } else if (Math.abs(dy) > 10) { g = null; return; } else return;
      }
      const x = g.bx + e.clientX - g.x0, y = g.by + (e.clientY - g.y0) * 0.12;
      pos.move(x, y); rot.move(red ? 0 : clamp(g.br - g.lever * ((x - g.bx) / W()) * 18, -16, 16)); vt.add(e.timeStamp, x, y); paint();
    };
    const up = (e) => {
      if (!g || e.pointerId !== g.id) return;
      const was = g.lock === 1, lever = g.lever; g = null; if (!was) return;
      suppressClick(el);
      const vx = vt.get(0, e.timeStamp), vy = vt.get(1, e.timeStamp), x = pos.x, w = W();
      const wr = red ? 0 : -lever * (vx / w) * 18; // Winkelgeschwindigkeit aus dem Hebelarm
      const dir = vx > 520 || (x > 0.32 * w && vx > -200) ? 1 : vx < -520 || (x < -0.32 * w && vx < 200) ? -1 : 0;
      if (dir < 0) {
        gone = -1; tick(8);
        if (red) { fired = true; cbs.current.onLeft?.(); return; }
        pos.release(Math.min(vx, -900), vy); pos.to(-w * 1.5, pos.y + 50); rot.release(wr); rot.to(rot.x + 10 * (lever < 0 ? -1 : 1));
      } else {
        pos.release(vx, vy); pos.to(0, 0); rot.release(wr); rot.to(0);
        if (dir > 0) { tick(8); cbs.current.onRight?.(); }
      }
      loop.wake();
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return () => {
      loop.stop();
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    };
  }, []);
  return <div ref={ref} data-noswipe="" className={className} style={{ touchAction: 'pan-y' }}>{children}</div>;
}

// ── 4d · 3D-Schockwelle (Matcha + Gold) beim Like/Match ─────────────────────────────
export function Shockwave3D() {
  return <span className="sp-shock" aria-hidden="true"><b /><i /><i /><i /></span>;
}
