/* Obsidian-Vektor-System – 100 % SVG: keine Canvas, kein WebGL, keine Pixel, keine Bibliothek.
 *
 * Ein gemeinsamer requestAnimationFrame-Ticker treibt alle Module; jedes Modul schläft, sobald nichts mehr
 * schwingt, und läuft nur, solange es sichtbar ist. Positionen werden direkt als SVG-Attribute geschrieben –
 * kein React-Render pro Frame. Linien nutzen vector-effect: non-scaling-stroke bzw. werden im Bildschirmraum
 * gezeichnet: bei jedem Zoom (bis 4×) bleiben Linien, Knoten und Texte gestochen scharf.
 *
 *   AthleticTwin5D    – „Dein 2. sportliches Ich“ als Obsidian-Graph (30–40 Knoten, Feder-Physik, Fokus, Zoom 0,6–4×)
 *   PactOrbit5D       – zwei elliptische Orbits (Du = Salbei, Gegner:in = Gold) mit federnden Session-Knoten
 *   HomeOrbitRings    – Präzisions-Ringe für die helle Home-Hero-Card
 *   MiniConstellation – Mini-Konstellation für die Index-Kachel
 *   MiniPactRings     – zwei Mini-Orbits für die Pact-Kachel
 * Alle Werte kommen als Props aus echten Daten – keine Marke, keine Fantasiewerte in dieser Datei.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { VelocityTracker } from '../physics/spatialPhysics.js';

const SAGE = '#8FB399', GOLD = '#D6BE8A', ALAB = '#F4F2EC', VOID = '#0D0E10';
const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
const EASE = 'cubic-bezier(0.22,1,0.36,1)';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const n0 = (v) => (Number.isFinite(+v) ? +v : 0);
const de = (v, d = 1) => n0(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pace = (s) => { const t = Math.round(n0(s)); return t > 0 ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : '–'; };
const pad2 = (v) => String(Math.round(n0(v))).padStart(2, '0');
const up = (s) => String(s == null ? '' : s).toLocaleUpperCase('de-DE');
const fx2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : '0');

/* ── Gemeinsamer Ticker: ein rAF für alle Module ── */
const TICK = new Set(); let tickRaf = 0; let tickLast = 0;
function tickFrame(now) {
  tickRaf = 0;
  const dt = tickLast ? clamp((now - tickLast) / 1000, 0.001, 0.05) : 1 / 60; tickLast = now;
  TICK.forEach((f) => { try { f(now, dt); } catch (err) { TICK.delete(f); setTimeout(() => { throw err; }); } });
  if (TICK.size) tickRaf = requestAnimationFrame(tickFrame); else tickLast = 0;
}
function onTick(f) { TICK.add(f); if (!tickRaf) tickRaf = requestAnimationFrame(tickFrame); return () => { TICK.delete(f); }; }

/* fn(now, dt) → true = weiterlaufen, false = schlafen; wake() weckt wieder auf */
function useAnimator(fn, enabled) {
  const fnRef = useRef(fn); fnRef.current = fn;
  const enRef = useRef(enabled); enRef.current = enabled;
  const offRef = useRef(null);
  const wake = useCallback(() => {
    if (offRef.current || !enRef.current) return;
    offRef.current = onTick((now, dt) => {
      if (fnRef.current(now, dt) === false && offRef.current) { offRef.current(); offRef.current = null; }
    });
  }, []);
  useEffect(() => {
    if (enabled) wake();
    return () => { if (offRef.current) { offRef.current(); offRef.current = null; } };
  }, [enabled, wake]);
  return wake;
}
/* Ambient-Leben: nach Aufwachen/Interaktion `life` s Bewegung, dann weich in die Ruhepose → Schlaf (0 % Leerlauf) */
function ambient(s, now, dt, life) {
  if (!s.last || now - s.last > 250) s.life = life;
  s.last = now; s.life -= dt;
  const to = s.life > 0 ? 1 : 0; s.a = n0(s.a) + (to - n0(s.a)) * (1 - Math.exp(-dt * 2.4));
  if (!to && s.a < 0.003) { s.a = 0; return false; }
  return true;
}
function useReduced() {
  const [r, setR] = useState(() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } });
  useEffect(() => {
    let mq = null; try { mq = window.matchMedia('(prefers-reduced-motion: reduce)'); } catch { return undefined; }
    const on = () => setR(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', on); else if (mq.addListener) mq.addListener(on);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', on); else if (mq.removeListener) mq.removeListener(on); };
  }, []);
  return r;
}
function useInView(ref) {
  const [v, setV] = useState(true);
  useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((es) => setV(es.some((e) => e.isIntersecting)), { rootMargin: '60px' });
    io.observe(el); return () => io.disconnect();
  }, [ref]);
  return v;
}
/* Punkt auf gedrehter Ellipse + Pfad eines Ellipsenbogens */
const ellPt = (cx, cy, rx, ry, rot, th, o) => {
  const c = Math.cos(rot), s = Math.sin(rot), x = rx * Math.cos(th), y = ry * Math.sin(th);
  o.x = cx + x * c - y * s; o.y = cy + x * s + y * c; return o;
};
const ellArc = (cx, cy, rx, ry, rot, a0, a1, n) => {
  const o = { x: 0, y: 0 }; let d = '';
  for (let i = 0; i <= n; i += 1) { ellPt(cx, cy, rx, ry, rot, a0 + ((a1 - a0) * i) / n, o); d += `${i ? 'L' : 'M'}${fx2(o.x)} ${fx2(o.y)}`; }
  return d;
};

/* ══════════════════════ 1 · HOME: Präzisions-Ringe ══════════════════════ */
const HR_R = [54, 42, 30], HR_SW = 10, HR_C = 73, HR_ORB = [63.5, 69];
const HR_NODES = [{ orb: 0, ph: 0.55, sp: TAU / 38, c: '#8FB399' }, { orb: 0, ph: 0.55 + Math.PI, sp: TAU / 38, c: '#181A1D' }, { orb: 1, ph: 2.3, sp: -TAU / 54, c: '#C9A66B' }];
const DEF_RING_COLORS = [['#4A4E55', '#181A1D'], ['#9DB094', '#5E7158'], ['#DCC39C', '#B08D5B']];

export function HomeOrbitRings({ rings = [], colors = DEF_RING_COLORS, size = 126, ghost = false }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduce = useReduced();
  const ref = useRef(null); const vis = useInView(ref);
  const arcRefs = useRef([]); const mainRef = useRef(null); const orbRefs = useRef([]); const nodeRefs = useRef([]);
  const key = rings.map((r) => clamp(n0(r.p), 0, 1).toFixed(3)).join('|');
  const st = useRef(null);
  if (!st.current) st.current = { from: [], to: [], cur: [], t0: 0, k: 0, kv: 0, lastK: NaN, a: HR_NODES.map((n) => n.ph) };
  const wake = useAnimator((now, dt) => {
    const s = st.current; let busy = false;
    for (let i = 0; i < s.to.length; i += 1) {
      const q = reduce ? 1 : clamp(((now - s.t0) / 1000 - 0.15 - i * 0.14) / 1.4, 0, 1);
      const f0 = s.from[i] || 0; const v = f0 + (s.to[i] - f0) * (1 - Math.pow(1 - q, 3)); s.cur[i] = v; if (q < 1) busy = true;
      const el = arcRefs.current[i];
      if (el) { const c = TAU * HR_R[i]; el.setAttribute('stroke-dasharray', `${fx2(v * c)} ${fx2(c)}`); el.style.opacity = v > 0.003 ? '1' : '0'; }
    }
    if (!reduce) { /* Feder: Impuls beim Berühren der Card, sanft gedämpft */
      s.kv += (-170 * s.k - 12 * s.kv) * dt; s.k += s.kv * dt;
      if (Math.abs(s.k) < 1e-4 && Math.abs(s.kv) < 1e-3) { s.k = 0; s.kv = 0; }
    }
    const k = s.k;
    if (k !== s.lastK) {
      s.lastK = k;
      if (mainRef.current) mainRef.current.setAttribute('transform', `translate(${HR_C} ${HR_C}) scale(${(1 + 0.04 * k).toFixed(4)}) translate(${-HR_C} ${-HR_C})`);
      orbRefs.current.forEach((el, j) => { if (el) el.setAttribute('r', fx2(HR_ORB[j] + k * (j ? 3.2 : 2.4))); });
    }
    HR_NODES.forEach((n, i) => {
      if (!reduce) s.a[i] += n.sp * dt * (1 + Math.min(2.5, Math.abs(s.kv) * 0.25));
      const r = HR_ORB[n.orb] + k * (n.orb ? 3.2 : 2.4); const el = nodeRefs.current[i];
      if (el) el.setAttribute('transform', `translate(${fx2(HR_C + Math.cos(s.a[i]) * r)} ${fx2(HR_C + Math.sin(s.a[i]) * r)})`);
    });
    return !reduce || busy;
  }, vis);
  useEffect(() => { const s = st.current; s.from = s.cur.slice(); s.to = key ? key.split('|').map(Number) : []; s.t0 = performance.now(); wake(); }, [key, wake]);
  /* Berührung der Card → kurzer, elastischer Impuls */
  useEffect(() => {
    const el = ref.current; if (!el || reduce) return undefined;
    const card = el.closest('[data-orbit-card]') || el.parentElement; if (!card) return undefined;
    const kick = () => { const s = st.current; s.kv = Math.min(s.kv + 11, 22); wake(); };
    card.addEventListener('pointerdown', kick, { passive: true });
    return () => card.removeEventListener('pointerdown', kick);
  }, [reduce, wake]);
  const label = rings.map((r) => `${r.label} ${Math.round(clamp(n0(r.p), 0, 1) * 100)} %`).join(', ');
  return (
    <svg ref={ref} width={size} height={size} viewBox="0 0 146 146" role="img" aria-label={label} style={{ overflow: 'visible', flex: 'none' }}>
      <defs>
        {colors.map((c, i) => <linearGradient key={i} id={`hr${uid}${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c[0]} /><stop offset="1" stopColor={c[1]} /></linearGradient>)}
        {HR_NODES.map((n, i) => <radialGradient key={i} id={`hn${uid}${i}`}><stop offset="0" stopColor={n.c} stopOpacity=".5" /><stop offset="1" stopColor={n.c} stopOpacity="0" /></radialGradient>)}
      </defs>
      {HR_ORB.map((r, j) => (
        <circle key={j} ref={(el) => { orbRefs.current[j] = el; }} cx={HR_C} cy={HR_C} r={r} fill="none" stroke="#181A1D" strokeOpacity={j ? 0.22 : 0.32}
          strokeWidth="0.75" strokeDasharray={j ? '0.8 4.2' : '1.4 3.2'} vectorEffect="non-scaling-stroke" />
      ))}
      <g ref={mainRef}>
        {rings.map((r, i) => (
          <g key={r.key || i} transform={`rotate(-90 ${HR_C} ${HR_C})`}>
            <circle cx={HR_C} cy={HR_C} r={HR_R[i]} fill="none" stroke={(colors[i] || colors[0])[1]} strokeOpacity=".12" strokeWidth={HR_SW} />
            {!ghost && <circle ref={(el) => { arcRefs.current[i] = el; }} cx={HR_C} cy={HR_C} r={HR_R[i]} fill="none" stroke={`url(#hr${uid}${i})`} strokeWidth={HR_SW} strokeLinecap="round" strokeDasharray={`0 ${fx2(TAU * HR_R[i])}`} style={{ opacity: 0 }} />}
          </g>
        ))}
      </g>
      {HR_NODES.map((n, i) => (
        <g key={i} ref={(el) => { nodeRefs.current[i] = el; }} transform={`translate(${fx2(HR_C + Math.cos(n.ph) * HR_ORB[n.orb])} ${fx2(HR_C + Math.sin(n.ph) * HR_ORB[n.orb])})`}>
          <circle r="5" fill={`url(#hn${uid}${i})`} /><circle r="1.8" fill={n.c} />
        </g>
      ))}
    </svg>
  );
}

/* ══════════════════════ 1b · Bento-Kacheln: Mini-Vektoren ══════════════════════ */
const MC_N = [[7, 23], [16, 11], [27, 19], [37, 7], [48, 14], [41, 27], [20, 29]];
const MC_E = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2], [2, 6], [6, 0]];
const MC_ORDER = [2, 1, 3, 0, 4, 5, 6]; // Reihenfolge, in der Knoten mit dem Index aufleuchten (Kern zuerst)

export function MiniConstellation({ score = 0, className = '' }) {
  const reduce = useReduced(); const ref = useRef(null); const vis = useInView(ref);
  const lit = 2 + Math.round((clamp(n0(score), 0, 100) / 100) * 5);
  const on = new Set(MC_ORDER.slice(0, lit));
  const nRefs = useRef([]); const eRefs = useRef([]); const t = useRef({ t: 0, a: 0 });
  useAnimator((now, dt) => {
    const S = t.current; const on = !reduce && ambient(S, now, dt, 6);
    if (on) S.t += dt;
    const T = S.t, A = S.a;
    const P = MC_N.map(([x, y], i) => [x + Math.sin(T * 0.9 + i * 1.7) * 0.55 * A, y + Math.cos(T * 0.8 + i * 2.3) * 0.55 * A]);
    P.forEach(([x, y], i) => { const el = nRefs.current[i]; if (el) el.setAttribute('transform', `translate(${fx2(x)} ${fx2(y)}) scale(${(1 + 0.08 * A * Math.sin(T * 1.3 + i)).toFixed(3)})`); });
    MC_E.forEach(([a, b], i) => { const el = eRefs.current[i]; if (el) { el.setAttribute('x1', fx2(P[a][0])); el.setAttribute('y1', fx2(P[a][1])); el.setAttribute('x2', fx2(P[b][0])); el.setAttribute('y2', fx2(P[b][1])); } });
    return on;
  }, vis);
  return (
    <svg ref={ref} className={className} width="50" height="26" viewBox="3 4.5 50 26" aria-hidden="true" focusable="false" style={{ overflow: 'visible' }}>
      {MC_E.map(([a, b], i) => (
        <line key={i} ref={(el) => { eRefs.current[i] = el; }} x1={MC_N[a][0]} y1={MC_N[a][1]} x2={MC_N[b][0]} y2={MC_N[b][1]}
          stroke={on.has(a) && on.has(b) ? '#7FA48A' : '#181A1D'} strokeOpacity={on.has(a) && on.has(b) ? 0.8 : 0.26} strokeWidth="1" vectorEffect="non-scaling-stroke" />
      ))}
      {MC_N.map(([x, y], i) => (
        <g key={i} ref={(el) => { nRefs.current[i] = el; }} transform={`translate(${x} ${y})`}>
          {i === 2 && <circle r="4.8" fill="none" stroke={SAGE} strokeOpacity=".6" strokeWidth=".75" vectorEffect="non-scaling-stroke" />}
          <circle r={i === 2 ? 2.6 : 1.75} fill={on.has(i) ? (i === 2 ? '#6F9A7C' : SAGE) : '#181A1D'} fillOpacity={on.has(i) ? 1 : 0.5} />
        </g>
      ))}
    </svg>
  );
}

const MP_E = [{ cx: 24, cy: 17, rx: 17, ry: 7.2, rot: -0.38, c: '#7FA48A', dot: '#5F8A6C', sp: TAU / 7, ph: -1.2 }, { cx: 32, cy: 17, rx: 17, ry: 7.2, rot: 0.38, c: '#C9AD78', dot: '#A8884F', sp: -TAU / 9, ph: 2 }];
export function MiniPactRings({ active = false, className = '' }) {
  const reduce = useReduced(); const ref = useRef(null); const vis = useInView(ref);
  const dRefs = useRef([]); const t = useRef({ t: 0, a: 0 });
  useAnimator((now, dt) => {
    const S = t.current; const on = !reduce && ambient(S, now, dt, 6);
    S.t += dt * S.a; /* Umlauf beschleunigt/bremst weich mit dem Ambient-Pegel */
    const o = { x: 0, y: 0 };
    MP_E.forEach((e, i) => { ellPt(e.cx, e.cy, e.rx, e.ry, e.rot, e.ph + e.sp * S.t, o); const el = dRefs.current[i]; if (el) el.setAttribute('transform', `translate(${fx2(o.x)} ${fx2(o.y)})`); });
    return on;
  }, vis);
  const p0 = MP_E.map((e) => ellPt(e.cx, e.cy, e.rx, e.ry, e.rot, e.ph, { x: 0, y: 0 }));
  return (
    <svg ref={ref} className={className} width="50" height="26" viewBox="3 4.5 50 26" aria-hidden="true" focusable="false" style={{ overflow: 'visible' }}>
      {MP_E.map((e, i) => (
        <ellipse key={i} cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} transform={`rotate(${((e.rot * 180) / Math.PI).toFixed(2)} ${e.cx} ${e.cy})`} fill="none"
          stroke={e.c} strokeOpacity={active ? 0.95 : 0.6} strokeWidth="1" strokeDasharray={active ? undefined : '2 2.4'} vectorEffect="non-scaling-stroke" />
      ))}
      {MP_E.map((e, i) => (
        <g key={i} ref={(el) => { dRefs.current[i] = el; }} transform={`translate(${fx2(p0[i].x)} ${fx2(p0[i].y)})`}>
          <circle r="3.6" fill={e.c} fillOpacity=".24" /><circle r="1.7" fill={e.dot} />
        </g>
      ))}
    </svg>
  );
}

/* ══════════════════════ 2 · OBSIDIAN-GRAPH ══════════════════════ */
const ZMIN = 0.6, ZMAX = 4;
const REP = 560, CUT2 = 240 * 240, GRAVX = 0.0029, GRAVY = 0.0021; // etwas stärker in x: Hochformat wird besser gefüllt
const KIND_W = { day: 0, run: 1, pact: 1, goal: 1, sub: 1, prim: 2, core: 3 };
const LBL_Z = { core: -1, prim: 0.95, day: 1.8 }; // Label-Stufen: Kern immer, Säulen ab 1×, Unterknoten ab 1,35×, Tage ab 1,8×
const NODE_R = { core: 12, prim: 7, day: 2.8, run: 4, pact: 4.4, goal: 4.4, sub: 4.2 };
const fmtUnit = (type, v) => (type === 'km' ? `${de(v)} km` : type === 'steps' ? `${Math.round(n0(v) / 1000)}K Schritte` : `${Math.round(n0(v))} ${Math.round(n0(v)) === 1 ? 'Session' : 'Sessions'}`);
const fmtShort = (type, v) => (type === 'km' ? de(v) : type === 'steps' ? `${Math.round(n0(v) / 1000)}K` : String(Math.round(n0(v))));

function buildGraph(d) {
  const P = d.pillars || {}; const G = d.graph || {}; const ms = G.ms || {};
  const nodes = []; const edges = []; const at = {};
  const add = (id, kind, label, done, extra) => { at[id] = nodes.length; nodes.push({ id, kind, label: up(label), done: !!done, ...(extra || {}) }); };
  const K = { main: 0.05, base: 0.06, chain: 0.08, bridge: 0.012, frame: 0.022 };
  const link = (a, b, L, kind = 'base') => { if (at[a] == null || at[b] == null) return; edges.push({ a: at[a], b: at[b], L, k: K[kind], kind, hidden: kind === 'frame' }); };
  const streak = n0(d.streak), weeks = n0(d.activeWeeks12), rest = n0(d.restDays7);
  const runs = (Array.isArray(G.runs) ? G.runs : []).slice(0, 5);

  add('core', 'core', `Dein Index · ${pad2(d.score)}`, true);
  add('kon', 'prim', `Konstanz · ${Math.round(n0(P.consistency))}`, n0(P.consistency) > 0);
  add('perf', 'prim', `Leistung · ${Math.round(n0(P.performance))}`, n0(P.performance) > 0);
  add('vol', 'prim', `Volumen · ${Math.round(n0(P.vol))}`, n0(P.vol) > 0);
  add('rank', 'prim', `Rang & Pacts · ${d.tierName || '–'}`, n0(d.score) > 0);
  ['kon', 'perf', 'vol', 'rank'].forEach((p) => link('core', p, 128, 'main'));
  [['kon', 'perf'], ['perf', 'rank'], ['rank', 'vol'], ['vol', 'kon']].forEach(([a, b]) => link(a, b, 181, 'frame')); // unsichtbare Raute: Säulen bleiben verteilt
  /* Konstanz */
  add('streak', 'sub', `Serie · ${streak} T`, streak > 0);
  add('weeks', 'sub', `Aktive Wochen · ${weeks}/12`, weeks > 0);
  add('rest', 'sub', `Ruhetage · ${rest}`, rest > 0);
  add('g7', 'goal', `7-Tage-Rhythmus${streak >= 7 ? ' ✓' : ''}`, streak >= 7);
  link('kon', 'streak', 54); link('kon', 'weeks', 54); link('kon', 'rest', 54); link('streak', 'g7', 46);
  const days = (Array.isArray(G.days) ? G.days : []).slice(-7);
  days.forEach((dy, i) => { add(`d${i}`, 'day', dy.label, dy.on || dy.rest, { day: dy }); if (i) link(`d${i - 1}`, `d${i}`, 26, 'chain'); });
  if (days.length) { link(`d${days.length - 1}`, 'streak', 34, 'chain'); link('d0', 'weeks', 44, 'chain'); }
  /* Leistung */
  add('pace', 'sub', `Ø-Pace · ${pace(d.avgPace)}`, n0(d.avgPace) > 0);
  add('best', 'sub', `Bestpace · ${pace(d.bestPace)}`, n0(d.bestPace) > 0);
  add('gpsq', 'sub', `GPS-Quote · ${Math.round(n0(d.verifiedRatio) * 100)} %`, n0(d.verifiedRatio) > 0);
  add('int', 'sub', `Intensität · ${Math.round(n0(P.intensity))}`, n0(P.intensity) > 0);
  const k5 = ms.km5 || {};
  add('g5', 'goal', `5-km-Pace${k5.done && k5.pace ? ` · ${pace(k5.pace)}` : ''}`, !!k5.done);
  link('perf', 'pace', 54); link('perf', 'best', 54); link('perf', 'gpsq', 54); link('perf', 'int', 54); link('best', 'g5', 46);
  /* Volumen */
  add('week', 'sub', `Woche · ${de(d.weekKm)} km`, n0(d.weekKm) > 0);
  add('km30', 'sub', `30 Tage · ${de(d.km30)} km`, n0(d.km30) > 0);
  add('g1', 'goal', 'Erster 1-km-Lauf', !!ms.first1k);
  add('g10', 'goal', '10-km-Marke', !!ms.km10);
  add('g21', 'goal', 'Halbmarathon', !!ms.half);
  link('vol', 'week', 54); link('vol', 'km30', 54); link('vol', 'g1', 54); link('g1', 'g5', 70, 'bridge'); link('g5', 'g10', 46); link('g10', 'g21', 40);
  runs.forEach((r, i) => { add(`r${i}`, 'run', `${r.date} · ${de(r.km)} km`, true, { run: r }); link(i ? `r${i - 1}` : 'vol', `r${i}`, i ? 30 : 52, 'chain'); });
  if (runs.length && n0(d.avgPace) > 0) link('r0', 'pace', 80, 'bridge');
  /* Rang & Pacts */
  add('tier', 'sub', `Rang ${d.tierName || ''}`, n0(d.score) > 0);
  link('rank', 'tier', 70);
  if (d.nextTierName) { add('next', 'goal', `Rang ${d.nextTierName}${d.nextKm ? ` · ${de(d.nextKm)} km` : ''}`, false); link('tier', 'next', 54); link('next', d.nextKm ? 'vol' : 'weeks', 130, 'bridge'); }
  const rv = G.reviere == null ? (runs.length ? null : 0) : n0(G.reviere);
  add('rev', rv > 0 ? 'sub' : 'goal', rv > 0 ? `Reviere · ${rv}` : rv === 0 ? 'Erstes Revier' : 'Reviere · –', rv > 0);
  const fp = ms.firstPact || {};
  add('gp', 'goal', fp.done ? 'Erster Pact ✓' : 'Erster Matcha-Pact', !!fp.done);
  link('rank', 'rev', 70); link('rank', 'gp', 70); link('rev', runs.length ? 'r0' : 'g1', 96, 'bridge');
  const pacts = (Array.isArray(G.pacts) ? G.pacts : []).slice(0, 2);
  pacts.forEach((p, i) => { add(`p${i}`, 'pact', `vs. ${p.vs} · ${fmtShort(p.type, p.mine)}/${fmtShort(p.type, p.target)}`, true, { pact: p }); link(i ? `p${i - 1}` : 'gp', `p${i}`, 38, 'chain'); });

  /* Startlage: Säulen auf den Diagonalen, Kinder fächern nach außen */
  const init = nodes.map(() => null); init[0] = [0, 0];
  const PA = { kon: -2.45, perf: -0.7, vol: 2.45, rank: 0.7 };
  Object.keys(PA).forEach((id) => { init[at[id]] = [Math.cos(PA[id]) * 128, Math.sin(PA[id]) * 128]; });
  const kids = {};
  for (let pass = 0; pass < 5; pass += 1) {
    edges.forEach((e) => {
      [[e.a, e.b], [e.b, e.a]].forEach(([p, c]) => {
        if (!init[p] || init[c]) return;
        kids[p] = (kids[p] || 0) + 1;
        const ang = Math.atan2(init[p][1], init[p][0]) + (kids[p] % 2 ? 1 : -1) * Math.ceil(kids[p] / 2) * 0.5;
        init[c] = [init[p][0] + Math.cos(ang) * e.L, init[p][1] + Math.sin(ang) * e.L];
      });
    });
  }
  init.forEach((p, i) => { if (!p) init[i] = [Math.cos(i * 2.4) * 160, Math.sin(i * 2.4) * 160]; });
  const adj = nodes.map(() => new Set()); edges.forEach((e) => { if (!e.hidden) { adj[e.a].add(e.b); adj[e.b].add(e.a); } });
  return { nodes, edges, init, adj, at };
}

/* Feder-Physik: Hooke-Federn + Abstoßung + Gravitation zur Mitte + Dämpfung (semi-implizites Euler) */
function stepSim(S, G, h, damp) {
  const { n, x, y, vx, vy, fx, fy, m, rk } = S;
  const wl = S.flT > 0 ? S.wall : null;
  for (let i = 0; i < n; i += 1) {
    fx[i] = -GRAVX * x[i] * m[i]; fy[i] = -GRAVY * y[i] * m[i];
    if (wl) { // weicher Bounce an den Viewport-Grenzen, solange ein Knoten fliegt
      if (x[i] < wl.x0) fx[i] += (wl.x0 - x[i]) * 0.12 * m[i]; else if (x[i] > wl.x1) fx[i] -= (x[i] - wl.x1) * 0.12 * m[i];
      if (y[i] < wl.y0) fy[i] += (wl.y0 - y[i]) * 0.12 * m[i]; else if (y[i] > wl.y1) fy[i] -= (y[i] - wl.y1) * 0.12 * m[i];
    }
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const dx = x[j] - x[i], dy = y[j] - y[i]; let d2 = dx * dx + dy * dy; if (d2 > CUT2) continue; if (d2 < 16) d2 = 16;
      const dd = Math.sqrt(d2); const f = (REP * (rk[i] && rk[j] ? 1.6 : 1)) / d2; const ux = (dx / dd) * f, uy = (dy / dd) * f;
      fx[i] -= ux; fy[i] -= uy; fx[j] += ux; fy[j] += uy;
    }
  }
  for (let q = 0; q < G.edges.length; q += 1) {
    const e = G.edges[q]; const dx = x[e.b] - x[e.a], dy = y[e.b] - y[e.a]; const dd = Math.sqrt(dx * dx + dy * dy) || 0.01;
    const f = (e.k * (dd - e.L)) / dd; fx[e.a] += dx * f; fy[e.a] += dy * f; fx[e.b] -= dx * f; fy[e.b] -= dy * f;
  }
  const dp = Math.pow(damp, h), dpf = Math.pow(0.93, h); let vmax = 0;
  for (let i = 0; i < n; i += 1) {
    if (i === S.drag) { vx[i] = 0; vy[i] = 0; continue; }
    const fl = i === S.fl && S.flT > 0, d = fl ? dpf : dp, cap = fl ? 26 : 7;
    vx[i] = (vx[i] + (fx[i] / m[i]) * h) * d; vy[i] = (vy[i] + (fy[i] / m[i]) * h) * d;
    const sp = Math.abs(vx[i]) + Math.abs(vy[i]); if (sp > cap) { vx[i] *= cap / sp; vy[i] *= cap / sp; }
    x[i] += vx[i] * h; y[i] += vy[i] * h; if (sp > vmax) vmax = sp;
  }
  // Mindestabstand: Knoten überlappen nie (im Rang-&-Pacts-Cluster großzügiger)
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const dmin = rk[i] && rk[j] ? 30 : 16; const dx = x[j] - x[i], dy = y[j] - y[i]; const d2 = dx * dx + dy * dy;
      if (d2 >= dmin * dmin) continue;
      const dd = Math.sqrt(d2) || 0.01, o = (dmin - dd) / dd, wi = i === S.drag ? 0 : m[j] / (m[i] + m[j]), wj = j === S.drag ? 0 : 1 - wi;
      x[i] -= dx * o * wi; y[i] -= dy * o * wi; x[j] += dx * o * wj; y[j] += dy * o * wj;
    }
  }
  if (S.flT > 0) { S.flT -= h; if (S.flT <= 0) { S.fl = -1; S.wall = null; } }
  return vmax;
}
function makeSim(G) {
  const n = G.nodes.length; const F = () => new Float64Array(n);
  const S = { n, x: F(), y: F(), vx: F(), vy: F(), fx: F(), fy: F(), m: F(), rk: new Uint8Array(n), drag: -1, off: { x: 0, y: 0 }, awake: false, calm: 0, fl: -1, flT: 0, wall: null };
  const RK = new Set(['rank', 'tier', 'next', 'rev', 'gp', 'p0', 'p1']);
  G.nodes.forEach((nd, i) => { if (RK.has(nd.id)) S.rk[i] = 1; });
  G.nodes.forEach((nd, i) => { S.x[i] = G.init[i][0]; S.y[i] = G.init[i][1]; S.m[i] = nd.kind === 'core' ? 5 : nd.kind === 'prim' ? 2.5 : 1; });
  for (let k = 0; k < 720; k += 1) stepSim(S, G, 1, 0.8); // vorab einschwingen → erster Frame ist ruhig
  S.vx.fill(0); S.vy.fill(0);
  return S;
}
const bbox = (S) => {
  let a = Infinity, b = -Infinity, c = Infinity, e = -Infinity;
  for (let i = 0; i < S.n; i += 1) { a = Math.min(a, S.x[i]); b = Math.max(b, S.x[i]); c = Math.min(c, S.y[i]); e = Math.max(e, S.y[i]); }
  return { x0: a, x1: b, y0: c, y1: e };
};

/* Dark-Glass-Card: echte Werte + nächster Schritt */
function cardOf(nd, d) {
  const P = d.pillars || {}; const G = d.graph || {}; const ms = G.ms || {};
  const streak = n0(d.streak), weeks = n0(d.activeWeeks12), rest = n0(d.restDays7), pct = Math.round(n0(d.verifiedRatio) * 100);
  const nP = (G.pacts || []).length;
  const next = d.nextLine || 'Höchster Rang erreicht.';
  const konNext = streak > 0 ? `Serie läuft seit ${streak} ${streak === 1 ? 'Tag' : 'Tagen'} – heute Training oder Ruhetag sichern.` : 'Ein Training oder ein eingetragener Ruhetag heute startet deine Serie.';
  const volNext = 'Reviere sicherst du nur mit Live-GPS – jede 350-m-Wabe auf deiner Route zählt.';
  const fresh = !(G.runs || []).length && n0(d.km30) === 0;
  const perfNext = fresh ? 'Dein erster GPS-Lauf setzt deine Pace – ab 1 km zählt er voll.' : n0(d.verifiedRatio) < 0.5 ? 'Zeichne Läufe mit Live-GPS auf – ab 50 % verifiziert ist Platin erreichbar.' : 'Ein zügiger Lauf ab 5 km hebt deine Leistung am stärksten.';
  const id = nd.id; const k = (t) => `Dein 2. sportliches Ich · ${t}`;
  if (id === 'core') return { k: k('Index'), m: `Index ${pad2(d.score)} · Rang ${d.tierName || ''}`, s: `Konstanz ${Math.round(n0(P.consistency))} · Leistung ${Math.round(n0(P.performance))} · Volumen ${Math.round(n0(P.vol))}`, n: next, cta: !!d.nextKm };
  if (id === 'kon') return { k: k('Konstanz'), m: `Konstanz ${Math.round(n0(P.consistency))}`, s: `Serie ${streak} T · ${weeks}/12 Wochen · ${rest} Ruhetage`, n: konNext, cta: streak === 0 };
  if (id === 'perf') return { k: k('Leistung'), m: `Leistung ${Math.round(n0(P.performance))}`, s: `Ø ${pace(d.avgPace)} · Best ${pace(d.bestPace)} /km · ${pct} % GPS`, n: perfNext, cta: true };
  if (id === 'vol') return { k: k('Volumen'), m: `Volumen ${Math.round(n0(P.vol))}`, s: `${de(d.weekKm)} km Woche · ${de(d.km30)} km 30 T · ${n0(d.gps30)} GPS`, n: volNext, cta: true };
  if (id === 'rank') return { k: k('Rang & Pacts'), m: `Rang ${d.tierName || ''} · Index ${pad2(d.score)}`, s: `${d.nextTierName ? `Nächster Rang ${d.nextTierName}` : 'Höchster Rang'} · ${nP ? `${nP} aktive${nP === 1 ? 'r' : ''} Pact${nP === 1 ? '' : 's'}` : 'kein aktiver Pact'}`, n: next, cta: !!d.nextKm };
  if (id === 'streak') return { k: k('Konstanz'), m: `Serie · ${streak} ${streak === 1 ? 'Tag' : 'Tage'}`, s: `${weeks}/12 aktive Wochen`, n: konNext, cta: streak === 0 };
  if (id === 'weeks') return { k: k('Konstanz'), m: `${weeks} von 12 Wochen aktiv`, s: `Serie ${streak} T · ${rest} Ruhetage (7 T.)`, n: 'Jede Woche mit Training zählt – Regelmäßigkeit schlägt Umfang.', cta: false };
  if (id === 'rest') return { k: k('Konstanz'), m: `${rest} ${rest === 1 ? 'Ruhetag' : 'Ruhetage'} in 7 Tagen`, s: `Serie ${streak} T`, n: 'Eingetragene Ruhetage halten deine Serie am Leben.', cta: false };
  if (id === 'g7') return { k: k('Meilenstein'), m: streak >= 7 ? '7-Tage-Rhythmus erreicht' : '7-Tage-Rhythmus', s: `Serie ${Math.min(streak, 7)}/7 Tage`, n: streak >= 7 ? 'Halte den Rhythmus – jeder weitere Tag zählt.' : `Noch ${7 - streak} ${7 - streak === 1 ? 'Tag' : 'Tage'} in Folge mit Training oder Ruhetag.`, cta: false };
  if (nd.kind === 'day') { const dy = nd.day || {}; return { k: k('Rhythmus'), m: `${dy.label || ''} ${dy.date || ''} · ${dy.on ? 'Training' : dy.rest ? 'Ruhetag' : 'kein Eintrag'}`, s: '', n: dy.on ? 'Aktiver Tag – zählt für Serie & Konstanz.' : dy.rest ? 'Bewusster Ruhetag – hält die Serie.' : 'Kein Eintrag an diesem Tag.', cta: false }; }
  if (id === 'pace') return { k: k('Leistung'), m: `Ø-Pace ${pace(d.avgPace)} /km`, s: `Bestpace ${pace(d.bestPace)} /km`, n: 'Aus deinen echten Läufen berechnet.', cta: true };
  if (id === 'best') return { k: k('Leistung'), m: `Bestpace ${pace(d.bestPace)} /km`, s: `Ø ${pace(d.avgPace)} /km`, n: perfNext, cta: true };
  if (id === 'gpsq') return { k: k('Leistung'), m: `${pct} % GPS-verifiziert`, s: `${n0(d.gps30)} GPS-Einheiten in 30 Tagen`, n: pct < 50 ? 'Ab 50 % verifiziert ist Platin erreichbar – Läufe mit Live-GPS aufzeichnen.' : 'Verifizierte Läufe zählen voll für deinen Rang.', cta: pct < 50 };
  if (id === 'int') return { k: k('Leistung'), m: `Intensität ${Math.round(n0(P.intensity))}`, s: `Leistung ${Math.round(n0(P.performance))}`, n: 'Ein zügiger Lauf oder Intervalle heben die Intensität.', cta: true };
  if (id === 'g5') { const p5 = ms.km5 || {}; return { k: k('Meilenstein'), m: p5.done ? `5-km-Pace · ${pace(p5.pace)} /km` : '5-km-Pace', s: '', n: p5.done ? 'Deine beste Pace auf Läufen ab 5 km.' : 'Ein GPS-Lauf ab 5 km setzt deine 5-km-Pace.', cta: !p5.done }; }
  if (id === 'week') return { k: k('Volumen'), m: `${de(d.weekKm)} km diese Woche`, s: `${de(d.km30)} km in 30 Tagen`, n: volNext, cta: true };
  if (id === 'km30') return { k: k('Volumen'), m: `${de(d.km30)} km in 30 Tagen`, s: `${n0(d.gps30)} GPS-Einheiten`, n: volNext, cta: true };
  if (id === 'g1') return { k: k('Meilenstein'), m: ms.first1k ? 'Erster 1-km-Lauf geschafft' : 'Erster 1-km-Lauf', s: '', n: ms.first1k ? 'Basis steht – Reviere zählen ab 1 km Strecke.' : 'Ein Lauf ab 1 km mit Live-GPS – damit zählen auch deine ersten Reviere.', cta: !ms.first1k };
  if (id === 'g10') return { k: k('Meilenstein'), m: ms.km10 ? '10-km-Marke erreicht' : '10-km-Marke', s: '', n: ms.km10 ? 'Zweistellig – stark.' : 'Ein verifizierter Lauf ab 10 km.', cta: !ms.km10 };
  if (id === 'g21') return { k: k('Meilenstein'), m: ms.half ? 'Halbmarathon geschafft' : 'Halbmarathon', s: '21,1 km', n: ms.half ? 'Großes Kino.' : 'Ein verifizierter Lauf ab 21,1 km.', cta: false };
  if (nd.kind === 'run') { const r = nd.run || {}; return { k: k('GPS-Lauf'), m: `${r.date || ''} · ${de(r.km)} km`, s: `${pace(r.pace)} /km · ${r.src || 'verifiziert'}`, n: 'Echter, verifizierter Lauf – zählt für Volumen, Leistung & Reviere.', cta: false }; }
  if (id === 'tier') return { k: k('Rang'), m: `Rang ${d.tierName || ''}${n0(d.score) > 0 ? ' · erreicht' : ''}`, s: `Index ${pad2(d.score)}`, n: next, cta: !!d.nextKm };
  if (id === 'next') return { k: k('Nächster Rang'), m: `Rang ${d.nextTierName || ''}`, s: d.nextKm ? `Noch ${de(d.nextKm)} km mit GPS` : 'Regelmäßigkeit zählt', n: next, cta: !!d.nextKm };
  if (id === 'rev') { const rv = G.reviere; return { k: k('Reviere'), m: rv > 0 ? `${rv} ${rv === 1 ? 'Revier' : 'Reviere'} gehalten` : 'Erstes Revier', s: rv > 0 && n0(G.fading) > 0 ? `${n0(G.fading)} verblassen bald` : '', n: rv > 0 ? 'Halte deine Waben mit regelmäßigen GPS-Läufen.' : 'Ein GPS-Lauf ab 1 km sichert deine ersten Waben.', cta: true }; }
  if (id === 'gp') { const fp = ms.firstPact || {}; return { k: k('Meilenstein'), m: fp.done ? 'Erster Pact geschafft' : 'Erster Matcha-Pact', s: '', n: fp.done ? 'Fordere die nächste Person heraus.' : 'Fordere eine:n Freund:in heraus – nur echte Trainings zählen.', cta: false }; }
  if (nd.kind === 'pact') { const p = nd.pact || {}; const left = Math.max(0, n0(p.target) - n0(p.mine)); return { k: k('Aktiver Pact'), m: `Du vs. ${p.vs || ''}${p.stake ? ` · ${p.stake}` : ''}`, s: `${fmtShort(p.type, p.mine)}/${fmtShort(p.type, p.target)} · ${n0(p.sesMine)} ${n0(p.sesMine) === 1 ? 'Session' : 'Sessions'}`, n: left > 0 ? `Noch ${fmtUnit(p.type, left)} bis zum Ziel.` : 'Ziel erreicht – der Pact läuft bis zum Ende.', cta: left > 0 }; }
  return { k: k(nd.label), m: nd.label, s: '', n: next, cta: false };
}

const GRAPH_CSS = `
.og{position:relative;width:100%;height:100%;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:${VOID};border-radius:inherit;color:${ALAB};-webkit-tap-highlight-color:transparent}
.og *{box-sizing:border-box}
.og-svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.og-n{cursor:grab;transition:opacity .28s ease}
.og-e{transition:opacity .28s ease,stroke .28s ease}
.og-t{font-family:${MONO};font-size:9.5px;letter-spacing:.06em;fill:rgba(244,242,236,.74);paint-order:stroke;stroke:${VOID};stroke-width:3px;stroke-linejoin:round;pointer-events:none;transition:opacity .22s ease}
.og-t.p{font-size:10px;font-weight:500;fill:rgba(244,242,236,.92)}
.og-t.c{font-size:10.5px;font-weight:600;fill:${ALAB}}
.og-t.d{fill:rgba(244,242,236,.5)}
.og-breath{animation:ogb 4.6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes ogb{0%,100%{opacity:.32;transform:scale(.94)}50%{opacity:.78;transform:scale(1.07)}}
.og-ctl{position:absolute;right:10px;bottom:10px;z-index:5;display:flex;flex-direction:column;border-radius:14px;overflow:hidden;border:1px solid rgba(244,242,236,.13);background:rgba(30,32,34,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);transition:transform .45s ${EASE}}
.og-ctl[data-up="1"]{transform:translate3d(0,calc(-1 * var(--ch,0px)),0)}
.og-ctl button{display:block;width:38px;height:36px;border:0;padding:0;background:transparent;color:${ALAB};font:500 15px/1 ${MONO};cursor:pointer;-webkit-tap-highlight-color:transparent}
.og-ctl button+button{border-top:1px solid rgba(244,242,236,.1)}
.og-ctl .z{font-size:11px;letter-spacing:.02em}
.og-ctl button:active{background:rgba(244,242,236,.1)}
.og-done{position:absolute;right:16px;top:max(16px,env(safe-area-inset-top));z-index:7;height:34px;padding:0 14px;border:1px solid rgba(244,242,236,.16);border-radius:11px;background:rgba(30,32,34,.62);color:${ALAB};font:500 11px/1 ${MONO};letter-spacing:.1em;text-transform:uppercase;cursor:pointer;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.og-brand{position:absolute;left:0;right:0;top:calc(max(16px,env(safe-area-inset-top)) + 46px);z-index:4;display:flex;flex-direction:column;align-items:center;gap:7px;pointer-events:none}
.og-brand p{margin:0;font:500 9.5px/1 ${MONO};letter-spacing:.18em;text-transform:uppercase;color:rgba(244,242,236,.5)}
.og-card{position:absolute;left:10px;right:10px;bottom:10px;z-index:6;display:flex;gap:10px;align-items:flex-start;padding:12px 10px 12px 14px;border-radius:18px;border:1px solid rgba(244,242,236,.13);background:rgba(20,22,24,.72);backdrop-filter:blur(18px) saturate(1.2);-webkit-backdrop-filter:blur(18px) saturate(1.2);animation:ogin .45s ${EASE};touch-action:auto}
.og-card .tx{flex:1;min-width:0}
.og-card .k{margin:0;font:500 10px/1.25 ${MONO};letter-spacing:.1em;text-transform:uppercase;color:rgba(244,242,236,.55)}
.og-card .m{margin:4px 0 0;font-size:14.5px;font-weight:600;line-height:1.3;color:${ALAB};letter-spacing:-.005em}
.og-card .s{margin:4px 0 0;font:500 10px/1.4 ${MONO};letter-spacing:.04em;text-transform:uppercase;color:rgba(214,190,138,.95)}
.og-card .n{margin:5px 0 0;font-size:12.5px;line-height:1.38;color:rgba(244,242,236,.72)}
.og-go{margin-top:8px;height:28px;padding:0 12px;border:0;border-radius:999px;background:${SAGE};color:${VOID};font-family:inherit;font-size:12px;font-weight:600;line-height:1;cursor:pointer}
.og-x{flex:none;width:32px;height:32px;border-radius:50%;border:1px solid rgba(244,242,236,.14);background:rgba(244,242,236,.06);color:${ALAB};font-family:inherit;font-size:15px;line-height:1;cursor:pointer;padding:0}
.og-full{position:absolute;inset:0;z-index:1500;border-radius:0;pointer-events:auto}
.og-full .og-ctl{bottom:max(12px,env(safe-area-inset-bottom))}
.og-full .og-card{bottom:max(12px,env(safe-area-inset-bottom))}
@keyframes ogin{from{opacity:0;transform:translate3d(0,12px,0)}to{opacity:1;transform:none}}
.og-rm *{animation:none!important;transition:none!important}
`;

function NodeDot({ nd, sel }) {
  const ns = { vectorEffect: 'non-scaling-stroke' };
  let dot;
  if (nd.kind === 'core') dot = (<><circle className="og-breath" r="19" fill="none" stroke={SAGE} strokeOpacity=".55" strokeWidth=".8" {...ns} /><circle r="12" fill={SAGE} /><circle r="12" fill="none" stroke="#CFE3D5" strokeOpacity=".7" strokeWidth=".8" {...ns} /><circle r="3.2" fill="#E6F1E8" fillOpacity=".9" /></>);
  else if (nd.kind === 'prim') dot = nd.done ? (<><circle r="10.5" fill="none" stroke={GOLD} strokeOpacity=".42" strokeWidth=".8" {...ns} /><circle r="7" fill={GOLD} /></>) : <circle r="7" fill={VOID} stroke={GOLD} strokeOpacity=".6" strokeWidth="1" {...ns} />;
  else if (nd.kind === 'day') dot = nd.done ? <circle r="2.8" fill={nd.day && !nd.day.on ? GOLD : SAGE} /> : <circle r="2.6" fill={VOID} stroke={ALAB} strokeOpacity=".35" strokeWidth=".8" {...ns} />;
  else if (nd.kind === 'run') dot = (<><circle r="6.5" fill={SAGE} fillOpacity=".14" /><circle r="4" fill="#B9D3C0" /></>);
  else if (nd.kind === 'pact') dot = (<><circle r="7.2" fill="none" stroke={GOLD} strokeOpacity=".42" strokeWidth=".8" {...ns} /><circle r="4.4" fill="#E8D6AC" /></>);
  else if (nd.kind === 'goal') dot = nd.done ? (<><circle r="7.2" fill="none" stroke={SAGE} strokeOpacity=".5" strokeWidth=".8" {...ns} /><circle r="4.4" fill={SAGE} /></>) : <circle r="4.4" fill={VOID} stroke={ALAB} strokeOpacity=".42" strokeWidth=".9" strokeDasharray="1.6 2" {...ns} />;
  else dot = nd.done ? <circle r="4.2" fill={ALAB} fillOpacity=".9" /> : <circle r="4" fill={VOID} stroke={ALAB} strokeOpacity=".36" strokeWidth=".8" {...ns} />;
  return (<>{dot}{sel ? <circle r={(NODE_R[nd.kind] || 4) + 7} fill="none" stroke={ALAB} strokeOpacity=".72" strokeWidth=".9" {...ns} /> : null}</>);
}

export function AthleticTwin5D({ data, portal = null, mark = null, claim = '', onStartRun, onOpenNode }) {
  const d = data || {};
  const reduce = useReduced();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const sig = JSON.stringify(d); // Graph nur neu bauen, wenn sich echte Werte ändern
  const G = useMemo(() => buildGraph(JSON.parse(sig)), [sig]);
  const sim = useMemo(() => makeSim(G), [G]);
  const [sel, setSel] = useState(null);
  const [full, setFull] = useState(false);
  const [zTxt, setZTxt] = useState('1');
  const rootRef = useRef(null); const gridRef = useRef(null); const ctlRef = useRef(null); const cardRef = useRef(null); const doneRef = useRef(null); const brandRef = useRef(null);
  const gRefs = useRef([]); const dotRefs = useRef([]); const tRefs = useRef([]); const eRefs = useRef([]);
  const V = useRef({ W: 360, H: 420, f: 1, hx: 180, hy: 210, z: 1, tx: 180, ty: 210, gz: 1, gtx: 180, gty: 210, lastRz: NaN, tw: [], res: [], tOp: [], tPos: [], dirty: true, pinch: false, ptr: 0, sx: null, sy: null });
  const selIdx = sel == null || G.at[sel] == null ? -1 : G.at[sel];
  const focus = useMemo(() => (selIdx < 0 ? null : new Set([selIdx, ...G.adj[selIdx]])), [selIdx, G]);
  const focusRef = useRef(null); focusRef.current = focus;
  const order = useMemo(() => {
    const pr = (i) => (i === selIdx ? -2 : focus && focus.has(i) ? -1 : 0) * 10 - KIND_W[G.nodes[i].kind];
    return G.nodes.map((_, i) => i).sort((a, b) => pr(a) - pr(b) || a - b);
  }, [G, selIdx, focus]);
  const orderRef = useRef(order); orderRef.current = order;
  const domOrder = useMemo(() => G.nodes.map((_, i) => i).sort((a, b) => KIND_W[G.nodes[a].kind] - KIND_W[G.nodes[b].kind] || a - b), [G]);

  /* Zeichnen: Welt → Bildschirm. Linien bleiben haarfein, Punkte wachsen nur √zoom, Texte bleiben scharf. */
  const paint = useCallback(() => {
    const v = V.current; const S = sim; const f = v.f * v.z; const rz = clamp(Math.sqrt(v.z), 0.8, 1.7);
    if (!v.sx || v.sx.length !== S.n) { v.sx = new Float64Array(S.n); v.sy = new Float64Array(S.n); }
    const SX = v.sx, SY = v.sy; const zChanged = rz !== v.lastRz; v.lastRz = rz;
    for (let i = 0; i < S.n; i += 1) {
      const sx = v.tx + S.x[i] * f, sy = v.ty + S.y[i] * f; SX[i] = sx; SY[i] = sy;
      const g = gRefs.current[i]; if (g) g.setAttribute('transform', `translate(${fx2(sx)} ${fx2(sy)})`);
      if (zChanged) { const dt = dotRefs.current[i]; if (dt) dt.setAttribute('transform', `scale(${rz.toFixed(3)})`); }
    }
    G.edges.forEach((e, q) => {
      const el = eRefs.current[q]; if (!el) return;
      el.setAttribute('x1', fx2(SX[e.a])); el.setAttribute('y1', fx2(SY[e.a])); el.setAttribute('x2', fx2(SX[e.b])); el.setAttribute('y2', fx2(SY[e.b]));
    });
    const gr = gridRef.current;
    if (gr) { const s = clamp(22 * f, 11, 64); gr.setAttribute('width', fx2(s)); gr.setAttribute('height', fx2(s)); gr.setAttribute('x', fx2(((v.tx % s) + s) % s)); gr.setAttribute('y', fx2(((v.ty % s) + s) % s)); }
    /* Labels: stufenweise nach Zoom; je Knoten 8 Plätze (unter, über, seitlich, diagonal) – nie über anderen Knoten,
       nie überlappend, nie unter Bedienelementen. Der zuletzt genutzte Platz wird bevorzugt (kein Springen). */
    const placed = []; const fc = focusRef.current; const W = v.W, H = v.H;
    const hit = (p, q, m) => p.x < q.x + q.w + m && q.x < p.x + p.w + m && p.y < q.y + q.h && q.y < p.y + p.h;
    const dots = [];
    for (let i = 0; i < S.n; i += 1) { if (fc && !fc.has(i)) continue; const kd = G.nodes[i].kind; const R = (NODE_R[kd] || 4) * rz + 1.5; dots.push({ i, big: kd === 'core' || kd === 'prim', x: SX[i] - R, y: SY[i] - R, w: 2 * R, h: 2 * R }); }
    const ord = orderRef.current, big = (i) => G.nodes[i].kind === 'core' || G.nodes[i].kind === 'prim';
    [...ord.filter(big), ...ord.filter((i) => !big(i) && v.tOp[i] === 1), ...ord.filter((i) => !big(i) && v.tOp[i] !== 1)].forEach((i) => {
      const nd = G.nodes[i]; const t = tRefs.current[i]; if (!t) return;
      const th = LBL_Z[nd.kind] != null ? LBL_Z[nd.kind] : 1.35;
      let cand = null;
      if (fc ? fc.has(i) : v.z >= th) {
        const w = (v.tw[i] || nd.label.length * 6.2) + 4; const R = (nd.kind === 'core' ? 19 : NODE_R[nd.kind] || 4) * rz;
        const q7 = R * 0.7 + 3;
        const C = [[0, R + 13, 'middle'], [0, -(R + 6), 'middle'], [R + 6, 3.5, 'start'], [-(R + 6), 3.5, 'end'], [q7, q7 + 10, 'start'], [-q7, q7 + 10, 'end'], [q7, -q7, 'start'], [-q7, -q7, 'end']];
        const prev = v.tPos[i] ? v.tPos[i].k : 0;
        /* 2. Durchgang nur für Kern, Säulen & Fokus: kleine Knoten dürfen unter dem Label liegen (Halo hält es lesbar) */
        const passes = nd.kind === 'core' || nd.kind === 'prim' || fc ? [true, false] : [true];
        for (let p = 0; p < passes.length && !cand; p += 1) {
          for (const k of [prev, 0, 1, 2, 3, 4, 5, 6, 7]) {
            const [dx, dy, an] = C[k]; const x0 = an === 'middle' ? SX[i] - w / 2 : an === 'start' ? SX[i] + dx - 2 : SX[i] + dx - w + 2;
            const r = { x: x0, y: SY[i] + dy - 10, w, h: 14 };
            if (r.x < 4 || r.x + r.w > W - 4 || r.y < 4 || r.y + r.h > H - 4) continue;
            if (v.res.some((q) => hit(r, q, 0)) || placed.some((q) => hit(r, q, 4)) || dots.some((q) => q.i !== i && (passes[p] || q.big) && hit(r, q, 0))) continue;
            placed.push(r); cand = [k, dx, dy, an]; break;
          }
        }
      }
      if (cand) {
        const xs = cand[1].toFixed(1), ys = cand[2].toFixed(1); const c = v.tPos[i];
        if (!c || c.x !== xs || c.y !== ys || c.an !== cand[3]) { t.setAttribute('x', xs); t.setAttribute('y', ys); t.setAttribute('text-anchor', cand[3]); v.tPos[i] = { k: cand[0], x: xs, y: ys, an: cand[3] }; }
      }
      const op = cand ? 1 : 0;
      if (v.tOp[i] !== op) { v.tOp[i] = op; t.style.transition = op ? '' : 'none'; t.style.opacity = String(op); }
    });
  }, [G, sim]);

  /* Animation: Physik + Kamera; schläft, sobald alles ruht */
  const wake = useAnimator((now, dt) => {
    const v = V.current; const S = sim; let active = false;
    if (S.awake || S.drag >= 0) {
      const h = Math.min(2, dt * 60); const sub = h > 1.2 ? 2 : 1; let vm = 0;
      for (let k = 0; k < sub; k += 1) vm = stepSim(S, G, h / sub, reduce ? 0.6 : 0.86);
      if (vm < 0.02 && S.drag < 0) { S.calm += 1; if (S.calm > 20) { S.awake = false; S.calm = 0; } } else S.calm = 0;
      active = true;
    }
    if (!v.pinch) {
      const k = reduce ? 1 : 1 - Math.pow(0.78, dt * 60);
      const dz = v.gz - v.z, dx = v.gtx - v.tx, dy = v.gty - v.ty;
      if (Math.abs(dz) > 1e-4 || Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) { v.z += dz * k; v.tx += dx * k; v.ty += dy * k; active = true; }
      else if (v.z !== v.gz || v.tx !== v.gtx || v.ty !== v.gty) { v.z = v.gz; v.tx = v.gtx; v.ty = v.gty; v.dirty = true; }
    }
    const zt = (Math.round(v.gz * 10) / 10).toLocaleString('de-DE');
    if (zt !== v.zt) { v.zt = zt; setZTxt(zt); }
    if (active || v.dirty) { v.dirty = false; paint(); }
    return active || S.drag >= 0 || v.pinch || v.ptr > 0;
  }, true);

  /* Maße, Startkamera, reservierte Flächen (Bedienung, Card, Vollbild-Kopf) */
  const measure = useCallback((resetCam) => {
    const root = rootRef.current; if (!root) return;
    const v = V.current; v.W = root.clientWidth || 360; v.H = root.clientHeight || 420;
    const top = full ? 104 : 0; const b = bbox(sim);
    const bw = b.x1 - b.x0 + 56, bh = b.y1 - b.y0 + 56;
    v.f = clamp(Math.min((v.W - 24) / bw, (v.H - top - 24) / bh), 0.45, 1.6);
    v.hx = v.W / 2 - ((b.x0 + b.x1) / 2) * v.f; v.hy = top + (v.H - top) / 2 - ((b.y0 + b.y1) / 2) * v.f;
    if (resetCam) { v.z = v.gz = 1; v.tx = v.gtx = v.hx; v.ty = v.gty = v.hy; }
    const rb = root.getBoundingClientRect(); v.res = [];
    [ctlRef.current, cardRef.current, doneRef.current, brandRef.current].forEach((el) => {
      if (!el) return; const r = el.getBoundingClientRect(); if (!r.width) return;
      v.res.push({ x: r.left - rb.left - 4, y: r.top - rb.top - 4, w: r.width + 8, h: r.height + 8 });
    });
    tRefs.current.forEach((t, i) => { if (!t) return; try { const w = t.getBBox().width; if (w > 0) v.tw[i] = w; } catch { /* noch nicht gerendert */ } });
    v.dirty = true; wake();
  }, [full, sim, wake]);
  useLayoutEffect(() => { const v = V.current; v.tOp = []; v.tw = []; v.tPos = []; v.lastRz = NaN; measure(true); }, [G, full, measure]);
  useEffect(() => {
    const root = rootRef.current; if (!root) return undefined;
    let ro = null; let w0 = root.clientWidth, h0 = root.clientHeight;
    const on = () => { const w = root.clientWidth, h = root.clientHeight; if (w !== w0 || h !== h0) { w0 = w; h0 = h; measure(true); } };
    try { ro = new ResizeObserver(on); ro.observe(root); } catch { window.addEventListener('resize', on); }
    return () => { if (ro) ro.disconnect(); else window.removeEventListener('resize', on); };
  }, [measure]);

  const select = useCallback((i) => {
    const nd = i >= 0 ? G.nodes[i] : null;
    setSel((cur) => (nd && cur !== nd.id ? nd.id : null));
    if (nd && onOpenNode) onOpenNode(nd.id);
  }, [G, onOpenNode]);
  const frame = useCallback((i) => {
    const v = V.current; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    [i, ...G.adj[i]].forEach((j) => { x0 = Math.min(x0, sim.x[j]); x1 = Math.max(x1, sim.x[j]); y0 = Math.min(y0, sim.y[j]); y1 = Math.max(y1, sim.y[j]); });
    const cardH = cardRef.current ? cardRef.current.offsetHeight + 20 : 0;
    const L = 8, R = v.W - 60, T = full ? 112 : 10, B = v.H - cardH - 8;
    const zf = Math.min((R - L - 130) / Math.max(1, (x1 - x0) * v.f), (B - T - 46) / Math.max(1, (y1 - y0) * v.f));
    const z = clamp(Math.min(zf, Math.max(v.gz, 1.6)), ZMIN, ZMAX); // Fokus füllt den freien Bereich, zoomt aber höchstens sanft hinein
    v.gz = z; v.gtx = (L + R) / 2 - ((x0 + x1) / 2) * v.f * z; v.gty = (T + B) / 2 - 6 - ((y0 + y1) / 2) * v.f * z;
    wake();
  }, [G, sim, full, wake]);
  const selectRef = useRef(select); selectRef.current = select;
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (root) root.style.setProperty('--ch', `${cardRef.current ? cardRef.current.offsetHeight + 10 : 0}px`);
    measure(false);
    if (selIdx >= 0) frame(selIdx);
    const t = setTimeout(() => measure(false), 480); // nach der Card-/Bedien-Animation erneut vermessen
    return () => clearTimeout(t);
  }, [selIdx, measure, frame]);

  const zoomTo = useCallback((z, px, py, now) => {
    const v = V.current; const nz = clamp(z, ZMIN, ZMAX);
    const cx = px == null ? v.W / 2 : px, cy = py == null ? v.H / 2 : py;
    const bz = now ? v.z : v.gz, btx = now ? v.tx : v.gtx, bty = now ? v.ty : v.gty;
    const wx = (cx - btx) / (v.f * bz), wy = (cy - bty) / (v.f * bz);
    v.gz = nz; v.gtx = cx - wx * v.f * nz; v.gty = cy - wy * v.f * nz;
    if (now) { v.z = v.gz; v.tx = v.gtx; v.ty = v.gty; v.dirty = true; }
    wake();
  }, [wake]);
  const reset = useCallback(() => { const v = V.current; v.gz = 1; v.gtx = v.hx; v.gty = v.hy; wake(); }, [wake]);

  /* Gesten: Knoten ziehen, Hintergrund schieben, Pinch, Mausrad */
  useEffect(() => {
    const root = rootRef.current; if (!root) return undefined;
    const v = V.current; const S = sim; const ptrs = new Map(); let mode = null; let down = null; let pinch = null;
    const rel = (e) => { const b = root.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const world = (p) => ({ x: (p.x - v.tx) / (v.f * v.z), y: (p.y - v.ty) / (v.f * v.z) });
    const onDown = (e) => {
      if (e.target.closest && e.target.closest('button,.og-card,.og-ctl')) return;
      try { root.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
      const p = rel(e); ptrs.set(e.pointerId, p); v.ptr = ptrs.size;
      if (ptrs.size === 2) {
        if (S.drag >= 0) { S.drag = -1; S.awake = true; }
        const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: v.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        mode = 'pinch'; v.pinch = true; down = null; wake(); return;
      }
      if (ptrs.size > 2) return;
      const ne = e.target.closest && e.target.closest('[data-n]');
      down = { x: p.x, y: p.y, lx: p.x, ly: p.y, moved: false, vt: new VelocityTracker(90) };
      if (ne) { const i = +ne.getAttribute('data-n'); const w = world(p); mode = 'node'; S.drag = i; S.off = { x: S.x[i] - w.x, y: S.y[i] - w.y }; S.awake = true; }
      else mode = 'pan';
      wake();
    };
    const onMove = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      const p = rel(e); ptrs.set(e.pointerId, p);
      if (mode === 'pinch' && ptrs.size >= 2 && pinch) {
        const [a, b] = [...ptrs.values()]; const raw = pinch.z * ((Math.hypot(a.x - b.x, a.y - b.y) || 1) / pinch.d);
        const nz = raw < ZMIN ? ZMIN - (ZMIN - raw) * 0.3 : raw > ZMAX ? ZMAX + (raw - ZMAX) * 0.3 : raw;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const wx = (pinch.mx - v.tx) / (v.f * v.z), wy = (pinch.my - v.ty) / (v.f * v.z);
        v.z = v.gz = nz; v.tx = v.gtx = mx - wx * v.f * nz; v.ty = v.gty = my - wy * v.f * nz; pinch.mx = mx; pinch.my = my; v.dirty = true; wake(); return;
      }
      if (!down) return;
      if (!down.moved && Math.hypot(p.x - down.x, p.y - down.y) > 5) down.moved = true;
      if (mode === 'node' && down.moved && S.drag >= 0) { const w = world(p); S.x[S.drag] = w.x + S.off.x; S.y[S.drag] = w.y + S.off.y; down.vt.add(e.timeStamp, S.x[S.drag], S.y[S.drag]); S.awake = true; v.dirty = true; wake(); }
      else if (mode === 'pan' && down.moved) { v.tx += p.x - down.lx; v.ty += p.y - down.ly; v.gtx = v.tx; v.gty = v.ty; v.dirty = true; wake(); }
      down.lx = p.x; down.ly = p.y;
    };
    const onUp = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId); v.ptr = ptrs.size;
      if (mode === 'pinch') {
        if (ptrs.size < 2) { v.pinch = false; pinch = null; const cz = clamp(v.z, ZMIN, ZMAX); if (cz !== v.z) zoomTo(cz, v.W / 2, v.H / 2, false); }
        if (!ptrs.size) mode = null; wake(); return;
      }
      if (mode === 'node') {
        const i = S.drag; S.drag = -1; S.awake = true;
        if (down && !down.moved) selectRef.current(i);
        else if (down && i >= 0 && !reduce) { // Fling: Knoten behält Schwung, Federn tragen die Kettenreaktion weiter
          const k = v.f * v.z || 1, m = 18;
          S.vx[i] = clamp(down.vt.get(0, e.timeStamp) / 60, -26, 26); S.vy[i] = clamp(down.vt.get(1, e.timeStamp) / 60, -26, 26);
          S.fl = i; S.flT = 110; S.wall = { x0: (m - v.tx) / k, x1: (v.W - m - v.tx) / k, y0: (m - v.ty) / k, y1: (v.H - m - v.ty) / k };
        }
      }
      else if (mode === 'pan' && down && !down.moved) selectRef.current(-1);
      mode = null; down = null; wake();
    };
    const onWheel = (e) => { e.preventDefault(); const p = rel(e); zoomTo(v.gz * Math.exp(-e.deltaY * 0.0016), p.x, p.y, true); };
    const stopTouch = (e) => { if (e.cancelable && !(e.target.closest && e.target.closest('.og-card'))) e.preventDefault(); };
    root.addEventListener('pointerdown', onDown); root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp); root.addEventListener('pointercancel', onUp);
    root.addEventListener('wheel', onWheel, { passive: false }); root.addEventListener('touchmove', stopTouch, { passive: false });
    return () => {
      root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp); root.removeEventListener('pointercancel', onUp);
      root.removeEventListener('wheel', onWheel); root.removeEventListener('touchmove', stopTouch);
      S.drag = -1; v.pinch = false; v.ptr = 0;
    };
  }, [sim, full, wake, zoomTo, reduce]);
  useEffect(() => { if (!full) return undefined; const k = (e) => { if (e.key === 'Escape') setFull(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [full]);

  const selNode = selIdx >= 0 ? G.nodes[selIdx] : null;
  const card = selNode ? cardOf(selNode, d) : null;
  const edgeStyle = (e) => {
    const inc = selIdx >= 0 && (e.a === selIdx || e.b === selIdx);
    const open = !G.nodes[e.a].done || !G.nodes[e.b].done;
    const op = selIdx < 0 || inc ? 1 : 0.15;
    if (e.kind === 'main') return { stroke: inc ? '#E9D7AE' : open ? 'rgba(214,190,138,.38)' : 'rgba(214,190,138,.55)', w: inc ? 1.3 : 1.1, dash: open ? '3 3' : undefined, op };
    return { stroke: inc ? 'rgba(244,242,236,.78)' : open ? 'rgba(244,242,236,.2)' : 'rgba(244,242,236,.3)', w: inc ? 1 : 0.8, dash: open ? '2 3' : undefined, op };
  };
  const view = (
    <div ref={rootRef} className={`og ${reduce ? 'og-rm' : ''} ${full ? 'og-full' : ''}`} data-nodrag="" role="group"
      aria-label={`Athleten-Graph: Index ${pad2(d.score)}, Rang ${d.tierName || ''}. Knoten antippen für Details, ziehen zum Bewegen, mit zwei Fingern zoomen.`}>
      <style>{GRAPH_CSS}</style>
      <svg className="og-svg" aria-hidden="true">
        <defs>
          <pattern ref={gridRef} id={`gr${uid}`} patternUnits="userSpaceOnUse" width="22" height="22"><circle cx="1" cy="1" r=".55" fill="rgba(244,242,236,.16)" /></pattern>
          <radialGradient id={`gl${uid}`} cx="50%" cy="46%" r="62%"><stop offset="0" stopColor="#18201C" stopOpacity=".95" /><stop offset="1" stopColor={VOID} stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="100%" height="100%" fill={VOID} />
        <rect width="100%" height="100%" fill={`url(#gl${uid})`} />
        <rect width="100%" height="100%" fill={`url(#gr${uid})`} />
        <g>
          {G.edges.map((e, q) => { if (e.hidden) return null; const s = edgeStyle(e); return <line key={q} ref={(el) => { eRefs.current[q] = el; }} className="og-e" stroke={s.stroke} strokeWidth={s.w} strokeDasharray={s.dash} vectorEffect="non-scaling-stroke" style={{ opacity: s.op }} />; })}
        </g>
        <g>
          {domOrder.map((i) => {
            const nd = G.nodes[i]; const op = !focus || focus.has(i) ? 1 : 0.15;
            return (
              <g key={nd.id} ref={(el) => { gRefs.current[i] = el; }} className="og-n" data-n={i} style={{ opacity: op }}>
                <circle r={nd.kind === 'core' ? 24 : nd.kind === 'prim' ? 20 : 16} fill="transparent" />
                <g ref={(el) => { dotRefs.current[i] = el; }}><NodeDot nd={nd} sel={selIdx === i} /></g>
                <text ref={(el) => { tRefs.current[i] = el; }} className={`og-t ${nd.kind === 'core' ? 'c' : nd.kind === 'prim' ? 'p' : nd.done ? '' : 'd'}`} textAnchor="middle" y="18" style={{ opacity: 0 }}>{nd.label}</text>
              </g>
            );
          })}
        </g>
      </svg>
      {full && (mark || claim) && <div ref={brandRef} className="og-brand" aria-hidden="true">{mark}{claim ? <p>{claim}</p> : null}</div>}
      {full && <button ref={doneRef} type="button" className="og-done" onClick={() => setFull(false)} aria-label="Vollbild beenden">Fertig</button>}
      <div ref={ctlRef} className="og-ctl" data-up={card ? '1' : '0'}>
        {portal && !full && <button type="button" onClick={() => setFull(true)} aria-label="Vollbild">⤢</button>}
        <button type="button" onClick={() => zoomTo(V.current.gz * 1.35)} aria-label="Hineinzoomen">+</button>
        <button type="button" className="z" onClick={reset} aria-label="Zoom zurücksetzen">{zTxt}×</button>
        <button type="button" onClick={() => zoomTo(V.current.gz / 1.35)} aria-label="Herauszoomen">−</button>
      </div>
      {card && (
        <div ref={cardRef} className="og-card" role="status">
          <div className="tx">
            <p className="k">{card.k}</p>
            <p className="m">{card.m}</p>
            {card.s ? <p className="s">{card.s}</p> : null}
            <p className="n">{card.n}</p>
            {card.cta && onStartRun ? <button type="button" className="og-go" onClick={() => { setFull(false); onStartRun(); }}>▶ GPS-Lauf starten</button> : null}
          </div>
          <button type="button" className="og-x" onClick={() => setSel(null)} aria-label="Details schließen">✕</button>
        </div>
      )}
    </div>
  );
  return full && portal ? createPortal(view, portal) : view;
}

/* ══════════════════════ 3 · PACT-ORBIT ══════════════════════ */
function pactModel(has, pend, type, T, mine, theirs, sm, sth) {
  const sides = [0, 1].map((s) => {
    const done = has && !pend ? Math.max(0, Math.round(s ? sth : sm)) : 0;
    let slots; if (!has) slots = 3; else if (type === 'sessions') slots = clamp(Math.round(T), 1, 12); else slots = clamp(done + 1, 2, 12);
    const frac = has && !pend && T > 0 ? clamp((s ? theirs : mine) / T, 0, 1) : 0;
    return { done: Math.min(done, slots), slots, frac };
  });
  const nodes = []; const base = [];
  sides.forEach((sd, s) => { base[s] = nodes.length; for (let k = 0; k < sd.slots; k += 1) nodes.push({ side: s, k, done: k < sd.done, slots: sd.slots }); });
  const chain = []; const cross = [];
  sides.forEach((sd, s) => { for (let k = 1; k < sd.done; k += 1) chain.push([base[s] + k - 1, base[s] + k]); });
  for (let k = 0; k < Math.min(sides[0].done, sides[1].done); k += 1) cross.push([base[0] + k, base[1] + k]);
  const lead = sides.map((sd, s) => (sd.done ? base[s] + sd.done - 1 : -1));
  return { has, pend, type, sides, nodes, chain, cross, lead };
}
const PO_CSS = `
.po{position:relative;width:100%;height:100%;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;background:${VOID};border-radius:inherit;-webkit-tap-highlight-color:transparent}
.po>svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.po-hit{cursor:grab;touch-action:none}
.po-pill{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);max-width:calc(100% - 24px);height:30px;padding:0 14px;border-radius:10px;border:1px solid rgba(244,242,236,.14);background:rgba(22,24,26,.66);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font:500 10.5px/30px ${MONO};letter-spacing:.08em;text-transform:uppercase;color:${ALAB};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;transition:color .25s}
.po-pill[data-tip="1"]{color:#E9D7AE}
`;

export function PactOrbit5D({ data = null }) {
  const d = data; const reduce = useReduced(); const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const rootRef = useRef(null); const vis = useInView(rootRef);
  const has = !!d; const pend = !!(d && d.pending); const type = d ? d.type : 'sessions';
  const tgt = d ? n0(d.target) : 0; const mine = d ? n0(d.mine) : 0; const theirs = d ? n0(d.theirs) : 0;
  const sm = d ? n0(d.sesMine) : 0; const sth = d ? n0(d.sesTheirs) : 0;
  const M = useMemo(() => pactModel(has, pend, type, tgt, mine, theirs, sm, sth), [has, pend, type, tgt, mine, theirs, sm, sth]);
  const [tip, setTip] = useState(null);
  const st = useRef(null);
  if (!st.current || st.current.M !== M) st.current = { M, x: [], y: [], vx: [], vy: [], ax: [], ay: [], drag: -1, t: st.current ? st.current.t : 0, a: st.current ? st.current.a : 0 };
  const ellRefs = useRef([]); const arcRefs = useRef([]); const nRefs = useRef([]); const chRefs = useRef([]); const crRefs = useRef([]); const pulseRef = useRef(null);
  const wake = useAnimator((now, dt) => {
    const s = st.current; const el = rootRef.current; if (!el) return false;
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return true;
    if (s.drag >= 0) s.life = 12;
    const amb = !reduce && ambient(s, now, dt, 12); /* Orbit dreht ~12 s nach Öffnen/Berühren, dann Ruhe */
    s.t += dt * s.a;
    const t = s.t; const cx = W / 2, cy = (H - 46) / 2 + 5; const rx = clamp(W * 0.34, 70, 136), ry = rx * 0.42;
    const osc = reduce ? 0 : 0.07 * Math.sin(t * 0.23);
    const O = [
      { cx: cx - rx * 0.13, cy: cy - 5, rot: 0.42 + osc, th0: -Math.PI / 2 + (reduce ? 0 : (t * TAU) / 80), dir: 1 },
      { cx: cx + rx * 0.13, cy: cy + 5, rot: -0.42 - osc, th0: -Math.PI / 2 - (reduce ? 0 : (t * TAU) / 96), dir: -1 },
    ];
    O.forEach((o, si) => {
      const e = ellRefs.current[si];
      if (e) { e.setAttribute('cx', fx2(o.cx)); e.setAttribute('cy', fx2(o.cy)); e.setAttribute('rx', fx2(rx)); e.setAttribute('ry', fx2(ry)); e.setAttribute('transform', `rotate(${((o.rot * 180) / Math.PI).toFixed(3)} ${fx2(o.cx)} ${fx2(o.cy)})`); }
      const a = arcRefs.current[si]; const fr = M.sides[si].frac;
      if (a) a.setAttribute('d', fr > 0.002 ? ellArc(o.cx, o.cy, rx, ry, o.rot, o.th0, o.th0 + o.dir * fr * TAU, Math.max(6, Math.round(fr * 72))) : '');
    });
    const K = 110, C = reduce ? 18.5 : 6.5; const pt = { x: 0, y: 0 }; let moving = false;
    const dn = s.drag >= 0 ? M.nodes[s.drag] : null, ddx = dn ? s.x[s.drag] - s.ax[s.drag] : 0, ddy = dn ? s.y[s.drag] - s.ay[s.drag] : 0;
    M.nodes.forEach((nd, i) => {
      const o = O[nd.side]; ellPt(o.cx, o.cy, rx, ry, o.rot, o.th0 + o.dir * ((nd.k + 0.5) / nd.slots) * TAU, pt);
      s.ax[i] = pt.x; s.ay[i] = pt.y;
      if (dn && i !== s.drag && nd.side === dn.side && Number.isFinite(ddx)) { const g = Math.abs(nd.k - dn.k); const c = g === 1 ? 0.34 : g === 2 ? 0.12 : 0; pt.x += ddx * c; pt.y += ddy * c; } // Nachbarn folgen mit
      if (s.x[i] == null) { s.x[i] = pt.x; s.y[i] = pt.y; s.vx[i] = 0; s.vy[i] = 0; }
      if (i !== s.drag) {
        s.vx[i] += (K * (pt.x - s.x[i]) - C * s.vx[i]) * dt; s.vy[i] += (K * (pt.y - s.y[i]) - C * s.vy[i]) * dt;
        s.x[i] += s.vx[i] * dt; s.y[i] += s.vy[i] * dt;
        if (Math.abs(s.vx[i]) + Math.abs(s.vy[i]) > 0.4 || Math.abs(pt.x - s.x[i]) + Math.abs(pt.y - s.y[i]) > 0.25) moving = true;
        else if (reduce) { s.x[i] = pt.x; s.y[i] = pt.y; s.vx[i] = 0; s.vy[i] = 0; }
      }
      const g = nRefs.current[i]; if (g) g.setAttribute('transform', `translate(${fx2(s.x[i])} ${fx2(s.y[i])})`);
    });
    const line = (ln, a, b) => { if (!ln) return; ln.setAttribute('x1', fx2(s.x[a])); ln.setAttribute('y1', fx2(s.y[a])); ln.setAttribute('x2', fx2(s.x[b])); ln.setAttribute('y2', fx2(s.y[b])); };
    M.chain.forEach(([a, b], q) => line(chRefs.current[q], a, b));
    M.cross.forEach(([a, b], q) => line(crRefs.current[q], a, b));
    const pr = pulseRef.current; const li = M.lead[0] >= 0 ? M.lead[0] : M.lead[1];
    if (pr && li >= 0) { const ph = reduce ? 0.35 : (t * 0.6) % 1; pr.setAttribute('cx', fx2(s.x[li])); pr.setAttribute('cy', fx2(s.y[li])); pr.setAttribute('r', fx2(7 + ph * 9)); pr.style.opacity = String(reduce ? 0.5 : 0.75 * (1 - ph) * s.a); }
    return amb || moving || s.drag >= 0;
  }, vis);
  useEffect(() => {
    const el = rootRef.current; if (!el) return undefined;
    let ro = null; try { ro = new ResizeObserver(() => wake()); ro.observe(el); } catch { /* ältere Browser */ }
    wake(); return () => { if (ro) ro.disconnect(); };
  }, [M, wake]);
  const tipTimer = useRef(0);
  const statusOf = useCallback((nd) => {
    if (!has) return 'Starte einen Pact · jede Session wird ein Knoten';
    const who = nd.side ? up(d.vs || 'Gegner:in') : 'Du';
    if (pend) return `${who} · wartet auf Zusage`;
    const num = type === 'sessions' ? `${nd.k + 1}/${nd.slots}` : `${nd.k + 1}`;
    return `Session ${num} · ${who} · ${nd.done ? 'erledigt ✓' : 'offen'}`;
  }, [has, pend, type, d]);
  const statusRef = useRef(statusOf); statusRef.current = statusOf;
  useEffect(() => {
    const root = rootRef.current; if (!root) return undefined;
    const s = st.current; let down = null;
    const rel = (e) => { const b = root.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const onDown = (e) => {
      const h = e.target.closest && e.target.closest('[data-pn]'); if (!h) return;
      const i = +h.getAttribute('data-pn'); const p = rel(e);
      try { root.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
      down = { id: e.pointerId, i, x: p.x, y: p.y, ox: s.x[i] - p.x, oy: s.y[i] - p.y, moved: false, vt: new VelocityTracker(80) }; s.drag = i; wake();
    };
    const onMove = (e) => {
      if (!down || e.pointerId !== down.id) return;
      const p = rel(e); if (!down.moved && Math.hypot(p.x - down.x, p.y - down.y) > 4) down.moved = true;
      if (!down.moved) return;
      const i = down.i; let tx = p.x + down.ox - s.ax[i], ty = p.y + down.oy - s.ay[i]; const dd = Math.hypot(tx, ty);
      if (dd > 52) { const k = (52 + (dd - 52) * 0.22) / dd; tx *= k; ty *= k; } // Gummiband
      s.x[i] = s.ax[i] + tx; s.y[i] = s.ay[i] + ty; s.vx[i] = 0; s.vy[i] = 0; down.vt.add(e.timeStamp, s.x[i], s.y[i]); wake();
    };
    const onUp = (e) => {
      if (!down || e.pointerId !== down.id) return;
      const { i, moved, vt } = down; down = null; s.drag = -1;
      if (moved) { s.vx[i] = clamp(vt.get(0, e.timeStamp), -900, 900); s.vy[i] = clamp(vt.get(1, e.timeStamp), -900, 900); } // federnder Reset mit Schwung
      wake();
      if (!moved) {
        setTip(statusRef.current(s.M.nodes[i]));
        clearTimeout(tipTimer.current); tipTimer.current = setTimeout(() => setTip(null), 2600);
      }
    };
    const stopTouch = (e) => { if (down && e.cancelable) e.preventDefault(); };
    root.addEventListener('pointerdown', onDown); root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp); root.addEventListener('pointercancel', onUp);
    root.addEventListener('touchmove', stopTouch, { passive: false });
    return () => {
      root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp); root.removeEventListener('pointercancel', onUp);
      root.removeEventListener('touchmove', stopTouch); s.drag = -1;
    };
  }, [M, wake]);
  useEffect(() => () => clearTimeout(tipTimer.current), []);
  const pill = !d ? 'Bereit für deinen ersten Pact'
    : pend ? `Du vs. ${d.vs} · wartet auf Zusage`
      : `Du vs. ${d.vs}${d.stake ? ` · ${d.stake}` : ''} · ${fmtShort(type, mine)}/${fmtShort(type, tgt)}${type === 'km' ? ' km' : ''}`;
  const col = [SAGE, GOLD]; const hi = ['#CFE3D5', '#F1E2BE'];
  return (
    <div ref={rootRef} className={`po ${reduce ? 'og-rm' : ''}`} data-nodrag="" role="group" aria-label={`Pact-Orbit: ${pill}`}>
      <style>{PO_CSS}</style>
      <svg aria-hidden="true">
        <defs>
          <pattern id={`pg${uid}`} patternUnits="userSpaceOnUse" width="18" height="18"><circle cx="1" cy="1" r=".55" fill="rgba(244,242,236,.13)" /></pattern>
          <filter id={`pf${uid}`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <radialGradient id={`pl${uid}`} cx="50%" cy="44%" r="58%"><stop offset="0" stopColor="#1A221E" stopOpacity=".95" /><stop offset="1" stopColor={VOID} stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="100%" height="100%" fill={VOID} />
        <rect width="100%" height="100%" fill={`url(#pl${uid})`} />
        <rect width="100%" height="100%" fill={`url(#pg${uid})`} />
        <g filter={`url(#pf${uid})`}>
        {[0, 1].map((si) => <ellipse key={si} ref={(el) => { ellRefs.current[si] = el; }} fill="none" stroke={col[si]} strokeOpacity={M.has && !M.pend ? 0.72 : 0.5} strokeWidth=".9" strokeDasharray={M.has ? undefined : '2 3'} vectorEffect="non-scaling-stroke" />)}
        {[0, 1].map((si) => <path key={si} ref={(el) => { arcRefs.current[si] = el; }} fill="none" stroke={col[si]} strokeWidth="1.8" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
        </g>
        {M.cross.map((_, q) => <line key={`c${q}`} ref={(el) => { crRefs.current[q] = el; }} stroke="rgba(244,242,236,.4)" strokeWidth=".75" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />)}
        {M.chain.map(([a], q) => <line key={`h${q}`} ref={(el) => { chRefs.current[q] = el; }} stroke={col[M.nodes[a].side]} strokeOpacity=".82" strokeWidth=".9" vectorEffect="non-scaling-stroke" />)}
        {(M.lead[0] >= 0 || M.lead[1] >= 0) && <circle ref={pulseRef} fill="none" stroke={M.lead[0] >= 0 ? SAGE : GOLD} strokeWidth=".9" vectorEffect="non-scaling-stroke" r="8" style={{ opacity: 0 }} />}
        <g filter={`url(#pf${uid})`}>
        {M.nodes.map((nd, i) => (
          <g key={i} ref={(el) => { nRefs.current[i] = el; }} className="po-hit" data-pn={i}>
            <circle r="15" fill="transparent" />
            {nd.done ? (<><circle r="9" fill={col[nd.side]} fillOpacity=".16" /><circle r="4.3" fill={col[nd.side]} /><circle r="1.6" fill={hi[nd.side]} /></>)
              : <circle r="3.6" fill={VOID} stroke={col[nd.side]} strokeOpacity={M.has ? 0.88 : 0.6} strokeWidth=".9" vectorEffect="non-scaling-stroke" />}
          </g>
        ))}
        </g>
      </svg>
      <span className="po-pill" data-tip={tip ? '1' : '0'}>{tip || pill}</span>
    </div>
  );
}

export default AthleticTwin5D;
