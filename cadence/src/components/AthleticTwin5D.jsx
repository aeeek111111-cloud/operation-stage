/* „Dein 2. sportliches Ich“ – räumlicher Athleten-Zwilling mit Semantic Zoom.
 *
 * Bewusst ohne 3D-Bibliothek und ohne Framer Motion: CSS-3D (translate3d/rotateX/rotateY/scale),
 * native Pointer-Events (Drag, Pinch, Wheel, Doppel-Tap) und EIN requestAnimationFrame-Loop,
 * der nur Styles schreibt (kein React-Render pro Frame).
 *
 * Ebenen (Tiefe → translateZ, Parallax entsteht durch den Tilt):
 *   -2 Atmosphäre · -1 GPS-Plattform (Volumen) · 0 Skulptur (Du, mit Rang-Aura)
 *   +1 Metrik-Ringe (Konstanz, Leistung, Intensität) + Second-Brain-Knoten · +2 Rang-Badge
 * Semantic Zoom: 0,9–1,25× Ruhe · 1,25–1,75× Ebenen öffnen sich + Knoten · 1,75–2,4× Inspektor.
 * Alle Inhalte kommen als Props aus dem Index – keine Marke, keine Fantasiewerte in dieser Datei.
 */
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';

const ZMIN = 0.9, ZMAX = 2.4, Z_STAGE2 = 1.25, Z_STAGE3 = 1.75, TILT = 8;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const AURA = { bronze: '#C9A27A', silber: '#AEB8C6', gold: '#E2C98F', platin: '#CBD5E2', titan: '#8E99A8', obsidian: '#56705C', apex: '#E8C77A' };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const n0 = (v) => (Number.isFinite(+v) ? +v : 0);
const de = (v, d = 1) => n0(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pace = (s) => (n0(s) > 0 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '–');

/* Knoten in Szenen-Koordinaten (px relativ zur Mitte der Bühne) + Ankerpunkt am Körper */
const RINGS = [{ k: 'kon', p: 'consistency', w: 196, zc: 24, zo: 46 }, { k: 'pow', p: 'performance', w: 168, zc: 30, zo: 70 }, { k: 'int', p: 'intensity', w: 140, zc: 36, zo: 94 }];
const NODES = [
  { id: 'focus', label: 'Konstanz', sub: 'Kopf · Fokus', x: -96, y: -128, ax: 4, ay: -106 },
  { id: 'core', label: 'Leistung', sub: 'Herz · Kern', x: 104, y: -70, ax: 4, ay: -56 },
  { id: 'base', label: 'Volumen', sub: 'Basis · Beine', x: -96, y: 52, ax: -2, ay: 34 },
  { id: 'aura', label: 'Rang', sub: 'Aura · Pacts', x: 104, y: 22, ax: 64, ay: -24 },
];

const CSS = `
.t5{position:relative;width:100%;height:100%;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#F6F5F0;perspective:900px;perspective-origin:50% 42%;border-radius:inherit;font-family:inherit;color:#121314}
.t5 *{box-sizing:border-box}
.t5-amb{position:absolute;inset:-18%;will-change:transform;pointer-events:none;background:radial-gradient(42% 34% at 30% 28%,rgba(211,220,203,.85),rgba(211,220,203,0) 70%),radial-gradient(38% 30% at 74% 62%,rgba(234,223,200,.9),rgba(234,223,200,0) 72%),radial-gradient(60% 40% at 50% 110%,rgba(201,169,98,.16),rgba(201,169,98,0) 70%)}
.t5-amb i{position:absolute;inset:0;background:radial-gradient(30% 22% at 60% 30%,rgba(255,252,240,.9),rgba(255,252,240,0) 70%);animation:t5drift 14s ease-in-out infinite alternate}
@keyframes t5drift{from{transform:translate3d(-6%,-2%,0)}to{transform:translate3d(7%,4%,0)}}
.t5-cam{position:absolute;left:50%;top:46%;width:0;height:0;transform-style:preserve-3d}
.t5-scene{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}
.t5-l{position:absolute;left:0;top:0;transform-style:preserve-3d;transition:transform .7s ${EASE},opacity .5s ${EASE}}
.t5-svg{position:absolute;overflow:visible}
.t5-int-svg{filter:drop-shadow(0 0 5px rgba(255,255,255,.95))}
.t5-fig{width:150px;height:240px;margin:-150px 0 0 -75px}
.t5-aura{position:absolute;left:0;top:-40px;width:250px;height:290px;margin:-145px 0 0 -125px;border-radius:50%;filter:blur(8px);animation:t5breathe 4.8s ease-in-out infinite}
@keyframes t5breathe{0%,100%{transform:scale(.94);opacity:.72}50%{transform:scale(1.04);opacity:1}}
.t5-fig svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.t5-fig .j{transform-box:view-box}
.t5-run .thighL{animation:t5thigh 2.4s ease-in-out infinite}
.t5-run .thighR{animation:t5thigh 2.4s ease-in-out infinite;animation-delay:-1.2s}
.t5-run .shinL{animation:t5shin 2.4s ease-in-out infinite}
.t5-run .shinR{animation:t5shin 2.4s ease-in-out infinite;animation-delay:-1.2s}
.t5-run .armL{animation:t5arm 2.4s ease-in-out infinite;animation-delay:-1.2s}
.t5-run .armR{animation:t5arm 2.4s ease-in-out infinite}
.t5-run .body{animation:t5bob 1.2s ease-in-out infinite}
@keyframes t5thigh{0%,100%{transform:rotate(-26deg)}50%{transform:rotate(30deg)}}
@keyframes t5shin{0%{transform:rotate(8deg)}25%{transform:rotate(62deg)}50%{transform:rotate(18deg)}75%{transform:rotate(4deg)}100%{transform:rotate(8deg)}}
@keyframes t5arm{0%,100%{transform:rotate(-34deg)}50%{transform:rotate(30deg)}}
@keyframes t5bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
.t5-static .thighL{transform:rotate(-22deg)}.t5-static .thighR{transform:rotate(26deg)}.t5-static .shinL{transform:rotate(54deg)}.t5-static .shinR{transform:rotate(10deg)}.t5-static .armL{transform:rotate(28deg)}.t5-static .armR{transform:rotate(-30deg)}
.t5-badge{margin:-15px 0 0;white-space:nowrap;transform-origin:0 0}
.t5-badge b{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;font-size:11.5px;font-weight:700;letter-spacing:.12em;background:rgba(255,255,255,.72);box-shadow:inset 0 1px 0 rgba(255,255,255,.95),0 0 0 1px rgba(18,19,20,.07),0 12px 26px -14px rgba(18,19,20,.45);backdrop-filter:blur(14px) saturate(1.4);-webkit-backdrop-filter:blur(14px) saturate(1.4)}
.t5-badge i{width:8px;height:8px;border-radius:50%}
.t5-float{animation:t5float 5.5s ease-in-out infinite}
@keyframes t5float{0%,100%{translate:0 0}50%{translate:0 -6px}}
.t5-ov{position:absolute;inset:0;z-index:3;pointer-events:none;transition:opacity .45s ${EASE}}
.t5-ovs{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.t5-node{position:absolute;left:0;top:0;display:flex;align-items:center;gap:7px;height:32px;padding:0 11px 0 7px;margin:-16px 0 0 0;will-change:transform;border:0;border-radius:999px;background:rgba(255,255,255,.8);box-shadow:inset 0 1px 0 #fff,0 0 0 1px rgba(18,19,20,.07),0 10px 24px -14px rgba(18,19,20,.5);font:600 12px/1 inherit;color:#121314;white-space:nowrap;cursor:pointer;transition:opacity .45s ${EASE},background .25s;-webkit-tap-highlight-color:transparent}
.t5-node .dot{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle,#fff 0 3px,rgba(143,164,134,.9) 4px,rgba(143,164,134,.25) 9px)}
.t5-node .v{font-variant-numeric:tabular-nums;color:#5E6168;font-weight:600}
.t5-node[data-on="1"]{background:#121314;color:#fff}.t5-node[data-on="1"] .v{color:rgba(255,255,255,.7)}
.t5-ui{position:absolute;display:flex;gap:6px;z-index:5}
.t5-col{flex-direction:column;gap:4px}
.t5-pill{height:32px;min-width:32px;padding:0 11px;border:0;border-radius:999px;background:rgba(255,255,255,.78);box-shadow:inset 0 1px 0 #fff,0 0 0 1px rgba(18,19,20,.07),0 8px 20px -14px rgba(18,19,20,.5);font:600 12.5px/1 inherit;color:#121314;cursor:pointer;-webkit-tap-highlight-color:transparent;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.t5-pill:active{transform:scale(.95)}
.t5-pill[aria-pressed="true"]{background:#121314;color:#fff}
.t5-zoom{font-variant-numeric:tabular-nums;min-width:44px}
.t5-score{position:absolute;left:16px;right:16px;bottom:14px;z-index:4;pointer-events:none;transition:opacity .4s}
.t5-score p{margin:0}
.t5-insp{position:absolute;left:10px;right:10px;bottom:10px;z-index:6;padding:14px 16px 14px;border-radius:24px;background:rgba(255,255,255,.8);box-shadow:inset 0 1px 0 #fff,0 0 0 1px rgba(18,19,20,.06),0 24px 48px -26px rgba(18,19,20,.55);backdrop-filter:blur(22px) saturate(1.4);-webkit-backdrop-filter:blur(22px) saturate(1.4);animation:t5in .5s ${EASE}}
@keyframes t5in{from{opacity:0;transform:translate3d(0,14px,0)}to{opacity:1;transform:none}}
.t5-insp h3{margin:0;font-size:16px;font-weight:700;letter-spacing:-.01em}
.t5-insp .k{margin:2px 0 0;font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#7A7E85}
.t5-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}
.t5-grid div{border-radius:14px;background:rgba(243,241,236,.9);padding:8px 10px}
.t5-grid span{display:block;font-size:10.5px;color:#6A6E75}
.t5-grid b{display:block;margin-top:2px;font-size:15px;font-variant-numeric:tabular-nums}
.t5-next{display:flex;align-items:center;gap:10px;margin-top:10px}
.t5-next p{flex:1;margin:0;font-size:12.5px;line-height:1.35;color:#3D4148}
.t5-cta{height:36px;padding:0 14px;border:0;border-radius:999px;background:#121314;color:#fff;font:600 12.5px/1 inherit;white-space:nowrap;cursor:pointer}
.t5-week{display:flex;gap:4px;margin-top:4px}.t5-week i{width:9px;height:9px;border-radius:50%;background:#E2DED6}.t5-week i[data-on="1"]{background:#8FA486}
.t5-full{position:absolute;inset:0;z-index:1500;pointer-events:auto;background:#F6F5F0}
.t5-rm *{animation:none!important}
`;

function Runner({ still }) {
  /* Skulptur aus Kapseln: Gelenke rotieren um echte Drehpunkte (transform-box: view-box) */
  const limb = (x1, y1, x2, y2, w) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="url(#t5por)" strokeWidth={w} strokeLinecap="round" />;
  const rim = (x1, y1, x2, y2, w) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(201,169,98,.55)" strokeWidth={w + 1.6} strokeLinecap="round" />;
  return (
    <svg viewBox="0 0 150 240" aria-hidden="true" className={still ? 't5-static' : 't5-run'}>
      <defs>
        <linearGradient id="t5por" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".55" stopColor="#F1EEE7" /><stop offset="1" stopColor="#D9D4CA" /></linearGradient>
        <radialGradient id="t5shadow"><stop offset="0" stopColor="rgba(18,19,20,.35)" /><stop offset="1" stopColor="rgba(18,19,20,0)" /></radialGradient>
      </defs>
      <ellipse cx="75" cy="232" rx="46" ry="7" fill="url(#t5shadow)" />
      <g className="body">
        {/* hinteres Bein + Arm (gedämpft) */}
        <g opacity=".86">
          <g className="j thighR" style={{ transformOrigin: '76px 126px' }}>{rim(76, 126, 78, 172, 15)}{limb(76, 126, 78, 172, 15)}
            <g className="j shinR" style={{ transformOrigin: '78px 172px' }}>{rim(78, 172, 76, 218, 12)}{limb(78, 172, 76, 218, 12)}{limb(76, 218, 90, 222, 8)}</g>
          </g>
          <g className="j armR" style={{ transformOrigin: '80px 70px' }}>{rim(80, 70, 84, 104, 10)}{limb(80, 70, 84, 104, 10)}{limb(84, 104, 98, 118, 8)}</g>
        </g>
        {/* Rumpf + Kopf */}
        <path d="M66 64 Q78 58 90 66 L86 124 Q76 132 66 124 Z" fill="rgba(201,169,98,.5)" transform="translate(-.8 -.8)" />
        <path d="M66 64 Q78 58 90 66 L86 124 Q76 132 66 124 Z" fill="url(#t5por)" />
        <circle cx="80" cy="42" r="15.5" fill="rgba(201,169,98,.5)" />
        <circle cx="80.6" cy="42.4" r="14.6" fill="url(#t5por)" />
        {/* vorderes Bein + Arm */}
        <g className="j thighL" style={{ transformOrigin: '74px 126px' }}>{rim(74, 126, 74, 172, 16)}{limb(74, 126, 74, 172, 16)}
          <g className="j shinL" style={{ transformOrigin: '74px 172px' }}>{rim(74, 172, 72, 218, 13)}{limb(74, 172, 72, 218, 13)}{limb(72, 218, 87, 222, 8.5)}</g>
        </g>
        <g className="j armL" style={{ transformOrigin: '74px 70px' }}>{rim(74, 70, 70, 104, 11)}{limb(74, 70, 70, 104, 11)}{limb(70, 104, 84, 116, 9)}</g>
      </g>
    </svg>
  );
}

const DEFS = (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>
      <linearGradient id="t5gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#A88550" /><stop offset=".22" stopColor="#F1E4C6" /><stop offset=".45" stopColor="#B99760" /><stop offset=".68" stopColor="#EADBB7" /><stop offset="1" stopColor="#A88550" /></linearGradient>
      <radialGradient id="t5glass" cx=".42" cy=".38" r=".7"><stop offset="0" stopColor="rgba(255,255,255,.7)" /><stop offset=".4" stopColor="rgba(211,220,203,.55)" /><stop offset=".8" stopColor="rgba(143,164,134,.4)" /><stop offset="1" stopColor="rgba(94,113,88,.3)" /></radialGradient>
      <radialGradient id="t5obs" cx=".5" cy=".4" r=".7"><stop offset="0" stopColor="#3A3E45" /><stop offset=".6" stopColor="#1C1E22" /><stop offset="1" stopColor="#121314" /></radialGradient>
    </defs>
  </svg>
);

function Platform({ ratio }) {
  /* Obsidian-/Titan-Plattform mit Kompass- & GPS-Gravur; heller Bogen = GPS-verifizierter Anteil */
  const R = 128, RY = 40, k = RY / R; const c = 2 * Math.PI * 112;
  const ns = { vectorEffect: 'non-scaling-stroke' };
  return (
    <svg className="t5-svg" width={2 * R + 8} height={2 * RY + 26} viewBox={`${-R - 4} ${-RY - 4} ${2 * R + 8} ${2 * RY + 26}`} style={{ left: -R - 4, top: -RY - 4 }} aria-hidden="true">
      <ellipse cx="0" cy="12" rx={R} ry={RY} fill="#0B0C0E" />
      <rect x={-R} y="0" width={2 * R} height="12" fill="#17181B" />
      <ellipse cx="0" cy="0" rx={R} ry={RY} fill="url(#t5obs)" stroke="rgba(214,218,224,.7)" strokeWidth="1.4" />
      <g transform={`scale(1 ${k})`}>
        {[112, 84, 56, 28].map((r) => <circle key={r} r={r} fill="none" stroke="rgba(214,218,224,.16)" strokeDasharray={r === 112 ? undefined : '2 5'} {...ns} />)}
        <circle r="112" fill="none" stroke="rgba(226,201,143,.9)" strokeWidth="2.2" strokeLinecap="round" strokeDasharray={`${c * clamp(ratio, 0, 1)} ${c}`} transform="rotate(-90)" {...ns} />
        {Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2; const r1 = i % 9 === 0 ? 96 : 104; return <line key={i} x1={Math.cos(a) * r1} y1={Math.sin(a) * r1} x2={Math.cos(a) * 109} y2={Math.sin(a) * 109} stroke="rgba(214,218,224,.32)" {...ns} />; })}
        <path d="M0 -100 L5 0 L0 100 L-5 0 Z" fill="rgba(214,218,224,.12)" />
        <path d="M-70 40 C -44 20, -28 46, -2 20 S 46 -12, 70 -34" fill="none" stroke="rgba(211,220,203,.6)" strokeWidth="1.6" strokeDasharray="1 5" strokeLinecap="round" {...ns} />
      </g>
    </svg>
  );
}

function Ring({ kind, w, value, half }) {
  /* Ring als flache Ellipse; nur Vorder- ODER Hinterhälfte → die Figur steckt sichtbar „im“ Ring */
  const rx = w / 2, ry = w * 0.16, pad = 12; const W = 2 * (rx + pad), H = 2 * (ry + pad);
  const clip = half === 'back' ? `inset(0 0 50% 0)` : `inset(50% 0 0 0)`;
  const v = clamp(n0(value), 0, 100);
  const prog = (color, sw) => <ellipse rx={rx} ry={ry} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" pathLength="100" strokeDasharray={`${v} 100`} />;
  return (
    <svg className={`t5-svg ${kind === 'int' ? 't5-int-svg' : ''}`} width={W} height={H} viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} style={{ left: -W / 2, top: -H / 2, clipPath: clip, WebkitClipPath: clip }} aria-hidden="true">
      {kind === 'kon' && (<><ellipse rx={rx} ry={ry} fill="none" stroke="url(#t5gold)" strokeWidth="7" /><ellipse rx={rx - 2.6} ry={ry - 1.4} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth=".8" />{prog('rgba(110,86,40,.95)', 2.2)}</>)}
      {kind === 'pow' && (<><ellipse rx={rx} ry={ry} fill="url(#t5glass)" stroke="rgba(255,255,255,.85)" strokeWidth="1.2" />{prog('rgba(63,82,57,.9)', 2)}</>)}
      {kind === 'int' && (<><ellipse rx={rx} ry={ry} fill="none" stroke="rgba(255,255,255,.96)" strokeWidth="3.2" /><ellipse rx={rx + 2} ry={ry + 0.8} fill="none" stroke="rgba(18,19,20,.16)" strokeWidth=".7" />{prog('rgba(18,19,20,.62)', 1.8)}</>)}
    </svg>
  );
}

export default function AthleticTwin5D({ data, portal = null, mark = null, onStartRun, onOpenNode }) {
  const d = data || {};
  const P = d.pillars || {};
  const reduce = useMemo(() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } }, []);
  const rootRef = useRef(null); const camRef = useRef(null); const sceneRef = useRef(null); const ambRef = useRef(null); const badgeRef = useRef(null);
  const st = useRef({ fit: 1, z: 1, x: 0, y: 0, tx: 0, ty: 0, gz: 1, gx: 0, gy: 0, gtx: 0, gty: 0, ptr: new Map(), pinch: null, drag: null, lastTap: 0, gyro: false, dirty: true });
  const [stage, setStage] = useState(1);
  const [zoomPct, setZoomPct] = useState(100);
  const [sel, setSel] = useState(null);
  const [full, setFull] = useState(false);
  const [gyroOn, setGyroOn] = useState(false);
  const [touched, setTouched] = useState(false);
  const nodeRefs = useRef({}); const lineRefs = useRef({}); const dotRefs = useRef({});
  const stageRef = useRef(1); const selRef = useRef(null); selRef.current = sel;
  const gyroAvail = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && !reduce;
  const aura = AURA[d.tierId] || AURA.bronze;

  const bounds = (z) => { const el = rootRef.current; const w = el ? el.clientWidth : 360; const h = el ? el.clientHeight : 420; return { bx: Math.max(0, (z - 1) * w * 0.5 + 40), by: Math.max(0, (z - 1) * h * 0.5 + 40) }; };
  const setZoom = useCallback((z, fx = 0, fy = 0) => {
    const s = st.current; const nz = clamp(z, ZMIN, ZMAX); const k = nz / s.gz;
    s.gx = fx - (fx - s.gx) * k; s.gy = fy - (fy - s.gy) * k; s.gz = nz;
    const b = bounds(nz); s.gx = clamp(s.gx, -b.bx, b.bx); s.gy = clamp(s.gy, -b.by, b.by); s.dirty = true;
  }, []);
  const center = useCallback(() => { const s = st.current; s.gz = 1; s.gx = 0; s.gy = 0; s.gtx = 0; s.gty = 0; s.dirty = true; setSel(null); }, []);
  const focus = useCallback((id) => {
    const n = NODES.find((x) => x.id === id); if (!n) return;
    const s = st.current; const z = 2.05; s.gz = z; s.gx = -n.ax * z * s.fit; s.gy = -n.ay * z * s.fit - 64; s.dirty = true;
    setSel(id); if (onOpenNode) onOpenNode(id);
  }, [onOpenNode]);

  /* rAF-Loop: weich zu den Zielwerten, schreibt nur transform-Strings */
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const s = st.current; const k = reduce ? 1 : 0.2;
      const busy = s.drag || s.pinch;
      if (!busy) { const b = bounds(s.gz); s.gx = clamp(s.gx, -b.bx, b.bx); s.gy = clamp(s.gy, -b.by, b.by); if (!s.gyro && !s.hover) { s.gtx *= 0.92; s.gty *= 0.92; } }
      const dz = s.gz - s.z, dx = s.gx - s.x, dy = s.gy - s.y, dtx = s.gtx - s.tx, dty = s.gty - s.ty;
      const moving = Math.abs(dz) > 0.0005 || Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05 || Math.abs(dtx) > 0.01 || Math.abs(dty) > 0.01;
      if (moving) { if (!s.wc && camRef.current) { camRef.current.style.willChange = 'transform'; s.wc = true; } s.idle = 0; }
      else if (s.wc && (s.idle = (s.idle || 0) + 1) > 12 && camRef.current) { camRef.current.style.willChange = 'auto'; s.wc = false; }
      if (moving || s.dirty) {
        s.z += dz * (busy ? 0.5 : k); s.x += dx * (busy ? 0.6 : k); s.y += dy * (busy ? 0.6 : k); s.tx += dtx * 0.12; s.ty += dty * 0.12;
        if (camRef.current) camRef.current.style.transform = `translate3d(${s.x.toFixed(2)}px,${s.y.toFixed(2)}px,0) scale(${(s.z * s.fit).toFixed(4)})`;
        if (sceneRef.current) sceneRef.current.style.transform = `rotateX(${(10 + s.tx).toFixed(2)}deg) rotateY(${s.ty.toFixed(2)}deg)`;
        if (ambRef.current) ambRef.current.style.transform = `translate3d(${(-s.ty * 2.2 + s.x * 0.08).toFixed(2)}px,${(s.tx * 2.2 + s.y * 0.08).toFixed(2)}px,0)`;
        if (badgeRef.current) badgeRef.current.style.translate = `${(s.ty * 1.6).toFixed(2)}px ${(-s.tx * 1.6).toFixed(2)}px`;
        const stg = s.z < Z_STAGE2 ? 1 : s.z < Z_STAGE3 ? 2 : 3;
        if (stg !== stageRef.current) { stageRef.current = stg; setStage(stg); s.dirty = true; if (stg < 3 && selRef.current) setSel(null); }
        const pct = Math.round(s.z * 100); if (Math.abs(pct - (s.lastPct || 0)) >= 5 || !moving) { s.lastPct = pct; setZoomPct(pct); }
        const root = rootRef.current;
        if (root) {
          const W = root.clientWidth, H = root.clientHeight, cx = W / 2 + s.x, cy = H * 0.46 + s.y, f = clamp(s.z, 1, 1.3) * s.fit, zf = s.z * s.fit;
          NODES.forEach((n) => {
            const b = nodeRefs.current[n.id], ln = lineRefs.current[n.id], dt = dotRefs.current[n.id]; if (!b) return;
            const ax = cx + n.ax * zf, ay = cy + n.ay * zf; const bw = b.offsetWidth || 110;
            let lx = ax + (n.x - n.ax) * f; let ly = ay + (n.y - n.ay) * f; if (n.x < 0) lx -= bw;
            lx = clamp(lx, 8, W - bw - 62); ly = clamp(ly, 60, H - 40);
            b.style.transform = `translate3d(${lx.toFixed(1)}px,${ly.toFixed(1)}px,0)`;
            const ex = n.x < 0 ? lx + bw : lx;
            if (ln) ln.setAttribute('d', `M${ax.toFixed(1)} ${ay.toFixed(1)} Q ${((ax + ex) / 2).toFixed(1)} ${ay.toFixed(1)} ${ex.toFixed(1)} ${ly.toFixed(1)}`);
            if (dt) { dt.setAttribute('cx', ax.toFixed(1)); dt.setAttribute('cy', ay.toFixed(1)); }
          });
        }
        s.dirty = false;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  /* Stufe 3 per Pinch ohne Auswahl → Knoten nahe der Bildmitte öffnen */
  useEffect(() => {
    if (stage !== 3 || sel) return;
    const s = st.current; let best = NODES[0]; let bd = Infinity;
    NODES.forEach((n) => { const px = n.ax * s.gz * s.fit + s.gx, py = n.ay * s.gz * s.fit + s.gy; const dist = px * px + py * py; if (dist < bd) { bd = dist; best = n; } });
    setSel(best.id);
  }, [stage, sel]);

  /* Gesten: native Listener (Wheel/Touch müssen preventDefault dürfen) */
  useEffect(() => {
    const el = rootRef.current; if (!el) return undefined;
    const s = st.current;
    const rel = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height * 0.46 }; };
    const onDown = (e) => {
      if (e.target.closest && e.target.closest('button')) return;
      setTouched(true);
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      s.ptr.set(e.pointerId, rel(e));
      if (s.ptr.size === 2) {
        const [a, b] = [...s.ptr.values()];
        s.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: s.gz, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, x: s.gx, y: s.gy }; s.drag = null;
      } else if (s.ptr.size === 1) {
        const p = rel(e); const now = performance.now();
        if (now - s.lastTap < 300 && Math.hypot(p.x - (s.tapAt ? s.tapAt.x : 0), p.y - (s.tapAt ? s.tapAt.y : 0)) < 30) { s.lastTap = 0; if (s.gz > 1.3) center(); else setZoom(1.9, p.x, p.y); return; }
        s.lastTap = now; s.tapAt = p;
        s.drag = { x0: p.x, y0: p.y, gx: s.gx, gy: s.gy, tx: s.gtx, ty: s.gty, pan: s.gz > 1.04 };
      }
    };
    const onMove = (e) => {
      if (!s.ptr.has(e.pointerId)) {
        if (e.pointerType === 'mouse' && !e.buttons && !s.gyro) { const r = el.getBoundingClientRect(); s.hover = true; s.gty = clamp(((e.clientX - r.left) / r.width - 0.5) * 2 * TILT, -TILT, TILT); s.gtx = clamp(-((e.clientY - r.top) / r.height - 0.5) * 2 * TILT, -TILT, TILT); s.dirty = true; }
        return;
      }
      const p = rel(e); s.ptr.set(e.pointerId, p);
      if (s.pinch && s.ptr.size >= 2) {
        const [a, b] = [...s.ptr.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1; const raw = s.pinch.z * (dist / s.pinch.d);
        const nz = raw < ZMIN ? ZMIN - (ZMIN - raw) * 0.3 : raw > ZMAX ? ZMAX + (raw - ZMAX) * 0.3 : raw; // Gummiband an den Grenzen
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; const k = nz / s.pinch.z;
        s.gz = nz; s.gx = mx - (s.pinch.mx - s.pinch.x) * k; s.gy = my - (s.pinch.my - s.pinch.y) * k; s.dirty = true;
      } else if (s.drag) {
        const dx = p.x - s.drag.x0, dy = p.y - s.drag.y0;
        if (s.drag.pan) {
          const b = bounds(s.gz); const rb = (v, m) => (v > m ? m + (v - m) * 0.35 : v < -m ? -m + (v + m) * 0.35 : v);
          s.gx = rb(s.drag.gx + dx, b.bx); s.gy = rb(s.drag.gy + dy, b.by);
        } else { s.gty = clamp(s.drag.ty + dx * 0.08, -TILT, TILT); s.gtx = clamp(s.drag.tx - dy * 0.08, -TILT, TILT); }
        s.dirty = true;
      }
    };
    const onUp = (e) => {
      s.ptr.delete(e.pointerId);
      if (s.ptr.size < 2 && s.pinch) { s.pinch = null; s.gz = clamp(s.gz, ZMIN, ZMAX); s.dirty = true; }
      if (s.ptr.size === 1) { const [p] = [...s.ptr.values()]; s.drag = { x0: p.x, y0: p.y, gx: s.gx, gy: s.gy, tx: s.gtx, ty: s.gty, pan: s.gz > 1.04 }; }
      if (!s.ptr.size) s.drag = null;
    };
    const onLeave = () => { s.hover = false; };
    const onWheel = (e) => { e.preventDefault(); setTouched(true); const p = rel(e); setZoom(s.gz * Math.exp(-e.deltaY * 0.0016), p.x, p.y); };
    const stopTouch = (e) => { if (e.cancelable) e.preventDefault(); };
    const noScroll = () => { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } };
    el.addEventListener('scroll', noScroll);
    el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false }); el.addEventListener('touchmove', stopTouch, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel); el.removeEventListener('touchmove', stopTouch); el.removeEventListener('scroll', noScroll);
      s.ptr.clear(); s.pinch = null; s.drag = null;
    };
  }, [full, setZoom, center]);

  /* Gyroskop (iOS: Freigabe nur per Tap) */
  useEffect(() => {
    if (!gyroOn) return undefined;
    const s = st.current; s.gyro = true; let base = null;
    const on = (e) => {
      if (e.beta == null || e.gamma == null) return;
      if (!base) base = { b: e.beta, g: e.gamma };
      s.gtx = clamp(-(e.beta - base.b) * 0.35, -TILT, TILT); s.gty = clamp((e.gamma - base.g) * 0.35, -TILT, TILT); s.dirty = true;
    };
    window.addEventListener('deviceorientation', on);
    return () => { window.removeEventListener('deviceorientation', on); s.gyro = false; };
  }, [gyroOn]);
  const toggleGyro = async () => {
    if (gyroOn) { setGyroOn(false); return; }
    try { const D = window.DeviceOrientationEvent; if (D && typeof D.requestPermission === 'function') { const r = await D.requestPermission(); if (r !== 'granted') return; } setGyroOn(true); } catch { /* abgelehnt */ }
  };
  useEffect(() => { st.current.dirty = true; }, [full, sel, stage]);
  useEffect(() => {
    const el = rootRef.current; if (!el) return undefined;
    const fitNow = () => { const s = st.current; s.fit = clamp(Math.min(el.clientWidth / 380, el.clientHeight / 440), 0.74, 1.12); s.dirty = true; };
    fitNow(); let ro = null;
    try { ro = new ResizeObserver(fitNow); ro.observe(el); } catch { window.addEventListener('resize', fitNow); }
    return () => { if (ro) ro.disconnect(); else window.removeEventListener('resize', fitNow); };
  }, [full]);
  useEffect(() => { if (!full) return undefined; const k = (e) => { if (e.key === 'Escape') setFull(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [full]);

  const open = stage >= 2;
  /* Ebenen-Höhen (y) & Tiefe (z): geschlossen kompakt, geöffnet auseinandergefahren */
  const G = open ? { plat: 96, kon: 40, pow: -18, int: -98, badge: 20 } : { plat: 84, kon: 30, pow: -14, int: -70, badge: 20 };
  const nodeVal = { focus: n0(P.consistency), core: n0(P.performance), base: n0(P.vol), aura: n0(d.score) };

  const insp = sel ? INSPECTOR[sel](d) : null;
  const view = (
    <div ref={rootRef} className={`t5 ${reduce ? 't5-rm' : ''} ${full ? 't5-full' : ''}`} data-nodrag="" role="application"
      aria-label={`Athleten-Zwilling: Index ${n0(d.score)}, Rang ${d.tierName || ''}. Ziehen zum Drehen, mit zwei Fingern zoomen.`}>
      <style>{CSS}</style>
      {DEFS}
      <div ref={ambRef} className="t5-amb" aria-hidden="true"><i /></div>
      <div ref={camRef} className="t5-cam">
        <div ref={sceneRef} className="t5-scene" style={{ transform: 'rotateX(10deg)' }}>
          <div className="t5-l" style={{ transform: `translate3d(0,${G.plat}px,-60px)` }}><Platform ratio={n0(d.verifiedRatio)} /></div>
          {RINGS.map((r) => <div key={`b${r.k}`} className="t5-l" style={{ transform: `translate3d(0,${G[r.k]}px,-24px)` }}><Ring kind={r.k} w={r.w} value={P[r.p]} half="back" /></div>)}
          <div className="t5-l" style={{ transform: 'translate3d(0,0,0)' }}>
            <div className="t5-aura" aria-hidden="true" style={{ background: `radial-gradient(closest-side, ${aura}AA, ${aura}33 55%, ${aura}00)` }} />
            <div className="t5-l t5-fig" style={{ position: 'absolute' }}><Runner still={reduce} /></div>
          </div>
          {RINGS.map((r) => <div key={`f${r.k}`} className="t5-l" style={{ transform: `translate3d(0,${G[r.k]}px,${open ? r.zo : r.zc}px)` }}><Ring kind={r.k} w={r.w} value={P[r.p]} half="front" /></div>)}
          {/* +2: Rang-Badge */}
          <div className="t5-l" style={{ transform: `translate3d(52px,${G.badge}px,90px)`, opacity: open ? 0 : 1 }}>
            <div ref={badgeRef} className={`t5-badge ${reduce ? '' : 't5-float'}`}><b style={{ color: d.tierAccent || '#121314' }}><i style={{ background: aura }} />{d.tierName || ''} · {String(n0(d.score)).padStart(2, '0')}</b></div>
          </div>
        </div>
      </div>

      {/* +1: Second-Brain-Knoten – im Bildschirmraum projiziert (scharf, nie außerhalb des Bildes) */}
      <div className="t5-ov" style={{ opacity: open ? 1 : 0 }} aria-hidden={!open}>
        <svg className="t5-ovs" aria-hidden="true">
          {NODES.map((n) => <path key={n.id} ref={(el) => { lineRefs.current[n.id] = el; }} fill="none" stroke={sel === n.id ? '#121314' : 'rgba(18,19,20,.3)'} strokeWidth=".9" />)}
          {NODES.map((n) => <circle key={`a${n.id}`} ref={(el) => { dotRefs.current[n.id] = el; }} r="3" fill="#fff" stroke="rgba(143,164,134,.95)" strokeWidth="1.4" />)}
        </svg>
        {NODES.map((n) => (
          <button key={n.id} ref={(el) => { nodeRefs.current[n.id] = el; }} type="button" className="t5-node" data-on={sel === n.id ? '1' : '0'} tabIndex={open ? 0 : -1}
            style={{ pointerEvents: open ? 'auto' : 'none', opacity: sel && sel !== n.id ? 0.55 : 1 }}
            onClick={() => focus(n.id)} aria-label={`${n.label} ${nodeVal[n.id]} – Details`}>
            <span className="dot" />{n.label}<span className="v">{nodeVal[n.id]}</span>
          </button>
        ))}
      </div>

      {/* Bedienung */}
      <div className="t5-ui t5-col" style={{ top: 10, right: 10, alignItems: 'flex-end' }}>
        {portal && <button type="button" className="t5-pill" onClick={() => setFull((f) => !f)} aria-pressed={full} aria-label={full ? 'Vollbild beenden' : 'Vollbild'}>{full ? 'Fertig' : '⤢'}</button>}
        <button type="button" className="t5-pill" style={{ marginTop: 4 }} onClick={() => setZoom(st.current.gz * 1.25)} aria-label="Hineinzoomen">+</button>
        <button type="button" className="t5-pill t5-zoom" onClick={center} aria-label="Zoom zurücksetzen">{(zoomPct / 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })}×</button>
        <button type="button" className="t5-pill" onClick={() => setZoom(st.current.gz / 1.25)} aria-label="Herauszoomen">−</button>
      </div>
      <div className="t5-ui" style={{ top: 10, left: 10 }}>
        <button type="button" className="t5-pill" aria-pressed={open} onClick={() => { if (open) center(); else { st.current.gy = 34; setZoom(1.42); } }}>{open ? 'Schließen' : 'Schichten öffnen'}</button>
        {gyroAvail && <button type="button" className="t5-pill" aria-pressed={gyroOn} onClick={toggleGyro} aria-label="Neigen mit Bewegungssensor">Neigen</button>}
      </div>
      {full && mark && <div style={{ position: 'absolute', left: 0, right: 0, top: 58, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>{mark}</div>}

      {!sel && (
        <div className="t5-score" style={{ opacity: stage === 1 ? 1 : 0 }}>
          <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '.14em', textTransform: 'uppercase', color: '#7A7E85' }}>Dein 2. sportliches Ich</p>
          <p style={{ fontSize: 13, color: '#3D4148', marginTop: 2, maxWidth: 'calc(100% - 64px)' }}>{d.nextLine || ''}</p>
          {!touched && <p style={{ fontSize: 11.5, color: '#7A7E85', marginTop: 3 }}>Ziehen zum Drehen · zwei Finger zum Zoomen</p>}
        </div>
      )}
      {insp && (
        <div className="t5-insp" role="dialog" aria-label={insp.title}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
            <div><p className="k">{insp.kicker}</p><h3>{insp.title}</h3></div>
            <button type="button" className="t5-pill" onClick={() => { setSel(null); setZoom(1.5); }} aria-label="Inspektor schließen">✕</button>
          </div>
          <div className="t5-grid">{insp.stats.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
          {insp.week && <div className="t5-week" aria-label="Aktive Tage der letzten 7 Tage">{insp.week.map((on, i) => <i key={i} data-on={on ? '1' : '0'} />)}</div>}
          <div className="t5-next"><p>{insp.next}</p>{insp.cta && onStartRun && <button type="button" className="t5-cta" onClick={() => { setFull(false); onStartRun(); }}>▶ GPS-Lauf</button>}</div>
        </div>
      )}
    </div>
  );
  return full && portal ? createPortal(view, portal) : view;
}

/* Inspektor-Inhalte: nur echte Werte aus den Props */
const INSPECTOR = {
  focus: (d) => ({
    kicker: 'Kopf · Fokus', title: `Konstanz ${n0(d.pillars && d.pillars.consistency)}`,
    stats: [['Serie', `${n0(d.streak)} ${n0(d.streak) === 1 ? 'Tag' : 'Tage'}`], ['Ruhetage (7 T.)', String(n0(d.restDays7))], ['Aktive Wochen', `${n0(d.activeWeeks12)}/12`]],
    week: Array.isArray(d.week7) ? d.week7 : null,
    next: n0(d.streak) > 0 ? `Serie läuft seit ${n0(d.streak)} ${n0(d.streak) === 1 ? 'Tag' : 'Tagen'} – heute Training oder Ruhetag sichern.` : 'Heute ein Training oder einen Ruhetag sichern startet deine Serie.',
    cta: n0(d.streak) === 0,
  }),
  core: (d) => ({
    kicker: 'Herz · Kern', title: `Leistung ${n0(d.pillars && d.pillars.performance)} · Intensität ${n0(d.pillars && d.pillars.intensity)}`,
    stats: [['Ø-Pace', d.avgPace ? `${pace(d.avgPace)} /km` : '–'], ['Bestpace', d.bestPace ? `${pace(d.bestPace)} /km` : '–'], ['GPS-verifiziert', `${Math.round(n0(d.verifiedRatio) * 100)} %`]],
    next: n0(d.verifiedRatio) < 0.5 ? 'Zeichne Läufe mit Live-GPS auf – ab 50 % verifiziert ist Platin erreichbar.' : 'Ein zügiger Lauf ab 5 km hebt deine Leistung am stärksten.',
    cta: true,
  }),
  base: (d) => ({
    kicker: 'Basis · Beine', title: `Volumen ${n0(d.pillars && d.pillars.vol)}`,
    stats: [['Diese Woche', `${de(d.weekKm)} km`], ['30 Tage', `${de(d.km30)} km`], ['GPS-Einheiten', `${n0(d.gps30)} / 30 T.`]],
    next: 'Reviere sicherst du nur mit Live-GPS – jede 350-m-Wabe auf deiner Route zählt.',
    cta: true,
  }),
  aura: (d) => ({
    kicker: 'Aura · Rang', title: `${d.tierName || ''} · ${String(n0(d.score)).padStart(2, '0')}`,
    stats: [['Nächster Rang', d.nextTierName || '–'], ['Hebel', d.nextKm ? `${de(d.nextKm)} km GPS` : d.nextTierName ? 'Konstanz' : '–'], ['Pact', d.pact ? `vs. ${d.pact.vs}` : 'keiner']],
    next: d.nextLine || 'Höchster Rang erreicht.',
    cta: !!d.nextKm,
  }),
};
