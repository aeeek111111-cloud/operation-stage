/**
 * Profil in 5D: the Athletic Twin as a rotatable PBR crystal (five real axes, rank material,
 * X-ray palimpsest, a personal 3-note glass chord) and the 52-week glass spine (one wafer per
 * week, tap opens that week's crystallised genome with a 9:16 relic).
 */
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScanLine, Share } from 'lucide-react';
import { useGlassStage, type StageCtx, type StageContent } from '../avran-fx/GlassStage';
import { LivingGenomeCanvas, type LivingGenomeHandle } from '../genome/LivingGenomeCanvas';
import { RANK_METAL } from '../genome/genomeMaterials';
import { genomeAudio, haptic } from '../genome/genomeAudio';
import { renderRelic, saveRelic } from '../genome/RelicExporter';
import { useAvran } from '../../avran/bridge';
import { addDays, days, km1, pace, startOfWeek, weekNumber } from '../../avran/model';
import { describeRung, meltInfo } from '../../avran/describe';
import { useTabActive } from '../SpatialMotion.jsx';
import { shockFrom } from '../avran-fx/Avran5DField';
import '../../avran/styles';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lin = (hex: number) => new THREE.Color(hex);

/* ============================================================ Athletic Twin == */

interface Axis {
  key: string;
  label: string;
  value: number;
  hint: string;
}

/* five axes on a pentagon, Ausdauer at the top, clockwise */
const DIRS = Array.from({ length: 5 }, (_, i) => {
  const a = Math.PI / 2 - (i * Math.PI * 2) / 5;
  return new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
});

/** The athlete's radar as a bevelled glass slab: each corner sits at its axis value. */
function radarGeometry(values: number[]) {
  const pts = DIRS.map((d, k) => d.clone().multiplyScalar(0.3 + 0.7 * values[k]));
  const shape = new THREE.Shape();
  // rounded corners: quadratic curves through the edge midpoints
  const mid = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(b).multiplyScalar(0.5);
  const m0 = mid(pts[4], pts[0]);
  shape.moveTo(m0.x, m0.y);
  for (let k = 0; k < 5; k++) {
    const p = pts[k];
    const m = mid(p, pts[(k + 1) % 5]);
    shape.quadraticCurveTo(p.x, p.y, m.x, m.y);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 8, curveSegments: 20 });
  g.translate(0, 0, -0.08);
  g.computeVertexNormals();
  return g;
}

function frameGeometry() {
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let k = 0; k < 5; k++) path.add(new THREE.LineCurve3(DIRS[k].clone(), DIRS[(k + 1) % 5].clone()));
  return new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, 200, 0.009, 8, true);
}

function twinScene(c: StageCtx, init: { values: number[]; rank: keyof typeof RANK_METAL }, labels: () => HTMLElement[]): StageContent & {
  set(values: number[], rank: keyof typeof RANK_METAL): void;
  xray(on: boolean): void;
  spin(dx: number, dy: number): void;
  pulse(): void;
} {
  const root = new THREE.Group();
  c.scene.add(root);
  const metal = RANK_METAL[init.rank];
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.04,
    transmission: 0.97,
    thickness: 0.55,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    attenuationColor: lin(0xbfe3cb),
    attenuationDistance: 0.55,
    dispersion: 0.35,
    envMapIntensity: 1.3,
    transparent: true,
  });
  let geo = radarGeometry(init.values);
  const slab = new THREE.Mesh(geo, glass);
  root.add(slab);
  /* the rank frame: the full pentagon in brushed rank metal, five spokes in titanium */
  const frameMat = new THREE.MeshPhysicalMaterial({ color: metal.color, metalness: 1, roughness: metal.rough, clearcoat: 0.6 });
  const frame = new THREE.Mesh(frameGeometry(), frameMat);
  frame.position.z = -0.02;
  root.add(frame);
  const spokeMat = new THREE.LineBasicMaterial({ color: 0x8f8d86, transparent: true, opacity: 0.55 });
  const spokes = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(DIRS.flatMap((d) => [new THREE.Vector3(0, 0, -0.02), d.clone().setZ(-0.02)])), spokeMat);
  root.add(spokes);
  const heart = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 32, 16),
    new THREE.MeshPhysicalMaterial({ color: 0x68b984, roughness: 0.15, metalness: 0, clearcoat: 1, emissive: lin(0x2d6a4f), emissiveIntensity: 0.25 }),
  );
  root.add(heart);
  let edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 22), new THREE.LineBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0 }));
  root.add(edges);

  const S = { yaw: 0.35, pitch: -0.18, vy: 0, vp: 0, xr: 0, xrTo: 0, pulse: 0 };
  const tip = new THREE.Vector3();
  const place = () => {
    const els = labels();
    if (!els.length) return;
    root.updateMatrixWorld();
    DIRS.forEach((d, k) => {
      const el = els[k];
      if (!el) return;
      tip.copy(d).multiplyScalar(1.2).applyMatrix4(root.matrixWorld).project(c.camera);
      const x = clamp((tip.x * 0.5 + 0.5) * c.size.w, 34, c.size.w - 34);
      const y = clamp((-tip.y * 0.5 + 0.5) * c.size.h, 20, c.size.h - 20);
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`;
    });
  };

  return {
    update(dt, time) {
      // a slow sway around the front view; flicks spin it freely and it settles back
      S.yaw += S.vy * dt;
      S.pitch = clamp(S.pitch + S.vp * dt, -1.2, 1.2);
      S.vy *= Math.exp(-dt * 1.6);
      S.vp *= Math.exp(-dt * 3);
      const home = Math.round(S.yaw / (Math.PI * 2)) * Math.PI * 2 + Math.sin(time * 0.35) * 0.32;
      if (Math.abs(S.vy) < 0.6) S.yaw += (home - S.yaw) * (1 - Math.exp(-dt * 0.9));
      S.pitch += (-0.18 + Math.sin(time * 0.27) * 0.08 - S.pitch) * (1 - Math.exp(-dt * 0.9));
      S.xr += (S.xrTo - S.xr) * (1 - Math.exp(-dt * 7));
      S.pulse *= Math.exp(-dt * 5);
      root.rotation.set(S.pitch, S.yaw, 0);
      root.scale.setScalar(1 + Math.sin(time * 0.628) * 0.008 + S.pulse * 0.06);
      glass.opacity = 1 - 0.85 * S.xr;
      (edges.material as THREE.LineBasicMaterial).opacity = S.xr;
      spokeMat.opacity = 0.55 + 0.45 * S.xr;
      heart.scale.setScalar(1 + S.pulse * 0.6);
      place();
      return true;
    },
    set(values, rank) {
      const m = RANK_METAL[rank];
      geo.dispose();
      geo = radarGeometry(values);
      slab.geometry = geo;
      edges.geometry.dispose();
      edges.geometry = new THREE.EdgesGeometry(geo, 22);
      frameMat.color = lin(m.color);
      frameMat.roughness = m.rough;
      c.wake();
    },
    xray(on) {
      S.xrTo = on ? 1 : 0;
      c.wake();
    },
    spin(dx, dy) {
      S.vy = clamp(S.vy + dx * 0.014, -10, 10);
      S.vp = clamp(S.vp + dy * 0.01, -6, 6);
      c.wake();
    },
    pulse() {
      S.pulse = 1;
      c.wake();
    },
    dispose() {
      geo.dispose();
    },
  };
}

export function TwinCrystal({ axes, rank, seed }: { axes: Axis[]; rank: keyof typeof RANK_METAL; seed: number }) {
  const host = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<HTMLElement[]>([]);
  const tabOn = useTabActive();
  const [xray, setXray] = useState(false);
  const [held, setHeld] = useState(false);
  const values = useMemo(() => axes.map((a) => clamp(a.value, 0, 1)), [axes]);
  const stage = useGlassStage(
    host,
    (c) => twinScene(c, { values, rank }, () => labelRefs.current),
    tabOn !== false,
    { fov: 30, z: 4.6, y: 0 },
  );
  const api = () => stage.current?.api as ReturnType<typeof twinScene> | null;
  const sig = values.map((v) => v.toFixed(3)).join(',') + rank;
  useEffect(() => {
    api()?.set(values, rank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  useEffect(() => {
    api()?.xray(xray || held);
  }, [xray, held]); // eslint-disable-line react-hooks/exhaustive-deps

  /* drag spins, tap plays the chord, two fingers held = X-ray */
  const pts = useRef(new Map<number, { x: number; y: number; t: number; moved: boolean }>());
  const twoTimer = useRef(0);
  return (
    <div className="pg-twin">
      <div
        ref={host}
        className="pg-twin-stage"
        role="img"
        aria-label={`Athletic Twin: ${axes.map((a) => `${a.label} ${Math.round(a.value * 100)}`).join(', ')}. Ziehen dreht, Tippen spielt deinen Akkord, zwei Finger halten zeigt das Röntgenbild.`}
        style={{ touchAction: 'pan-y' }}
        onPointerDown={(e) => {
          pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), moved: false });
          if (pts.current.size === 2) {
            clearTimeout(twoTimer.current);
            twoTimer.current = window.setTimeout(() => {
              setHeld(true);
              haptic([8, 30, 8]);
            }, 380);
          }
        }}
        onPointerMove={(e) => {
          const p = pts.current.get(e.pointerId);
          if (!p) return;
          const dx = e.clientX - p.x;
          const dy = e.clientY - p.y;
          if (!p.moved && Math.hypot(dx, dy) > 6) {
            p.moved = true;
            if (Math.abs(dx) > Math.abs(dy)) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }
          if (p.moved && pts.current.size === 1 && (e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
            api()?.spin(dx, dy * 0.6);
            p.x = e.clientX;
            p.y = e.clientY;
          }
        }}
        onPointerUp={(e) => {
          const p = pts.current.get(e.pointerId);
          pts.current.delete(e.pointerId);
          clearTimeout(twoTimer.current);
          if (held && pts.current.size < 2) setHeld(false);
          if (p && !p.moved && performance.now() - p.t < 280 && !held) {
            api()?.pulse();
            genomeAudio.chord(seed);
            haptic(6);
          }
        }}
        onPointerCancel={(e) => {
          pts.current.delete(e.pointerId);
          clearTimeout(twoTimer.current);
          setHeld(false);
        }}
      >
        <div className="pg-labels" aria-hidden>
          {axes.map((a, i) => (
            <span
              key={a.key}
              ref={(el) => {
                if (el) labelRefs.current[i] = el;
              }}
              className="pg-label"
              data-stat={a.hint}
            >
              <b className="tnum">{Math.round(a.value * 100)}</b>
              {a.label}
            </span>
          ))}
        </div>
      </div>
      <div className="pg-twin-bar">
        <p className="pg-cap">
          <span className="serif">Dein Athletic Twin</span>
          <small>Tippen: dein Glas-Akkord · Ziehen: drehen</small>
        </p>
        <button type="button" className={`pg-chip ${xray ? 'is-on' : ''}`} aria-pressed={xray} onClick={() => setXray((v) => !v)}>
          <ScanLine size={14} /> Röntgen
        </button>
      </div>
    </div>
  );
}

/* ============================================================== Glass spine == */

interface Week {
  start: number;
  km: number;
  runs: number;
  pr: boolean;
}

const WAFER_GAP = 0.13;

function spineScene(c: StageCtx, init: { weeks: Week[]; goal: number }, focus: (i: number) => void): StageContent & {
  set(weeks: Week[], goal: number): void;
  drag(dx: number, dy: number): void;
  fling(vy: number): void;
  pick(x: number, y: number): number;
} {
  const N = 52;
  const root = new THREE.Group();
  c.scene.add(root);
  const wafer = new THREE.CylinderGeometry(1, 1, 0.07, 64, 1);
  const clear = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, transmission: 0.92, thickness: 0.4, ior: 1.47, clearcoat: 1, attenuationColor: lin(0x9fd4b0), attenuationDistance: 0.7, envMapIntensity: 1.2 });
  /* a week without training is only a fine frosted ring: potential, not mass */
  const ring = new THREE.TorusGeometry(1, 0.045, 8, 48);
  ring.rotateX(Math.PI / 2);
  const frost = new THREE.MeshPhysicalMaterial({ color: 0xe9e4d9, roughness: 0.5, metalness: 0, transparent: true, opacity: 0.7 });
  const full = new THREE.InstancedMesh(wafer, clear, N);
  const empty = new THREE.InstancedMesh(ring, frost, N);
  full.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(full, empty);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, N * WAFER_GAP + 0.4, 8), new THREE.MeshPhysicalMaterial({ color: 0x8f8d86, metalness: 1, roughness: 0.3 }));
  cord.position.y = -((N - 1) * WAFER_GAP) / 2;
  root.add(cord);
  const S = { y: 0, vy: 0, yaw: 0.4, vyaw: 0.12, weeks: init.weeks, goal: init.goal, focus: -1 };
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const col = new THREE.Color();
  const layout = () => {
    let nf = 0;
    let ne = 0;
    for (let i = 0; i < N; i++) {
      const w = S.weeks[N - 1 - i]; // newest on top
      const k = w ? w.km / Math.max(1, S.goal) : 0;
      const r = 0.22 + 0.3 * clamp(k, 0, 1.2);
      pos.set(0, -i * WAFER_GAP, 0);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.21);
      if (w && w.km > 0) {
        sc.set(r * 1.15, 1, r);
        m.compose(pos, q, sc);
        full.setMatrixAt(nf, m);
        col.set(w.pr ? 0xe9d6b1 : k >= 1 ? 0xbfe3cb : 0xf2f6ee);
        full.setColorAt(nf, col);
        full.userData[`w${nf}`] = N - 1 - i;
        nf++;
      } else {
        sc.set(0.2 * 1.15, 1, 0.2);
        m.compose(pos, q, sc);
        empty.setMatrixAt(ne, m);
        empty.userData[`w${ne}`] = N - 1 - i;
        ne++;
      }
    }
    full.count = nf;
    empty.count = ne;
    full.instanceMatrix.needsUpdate = true;
    if (full.instanceColor) full.instanceColor.needsUpdate = true;
    empty.instanceMatrix.needsUpdate = true;
    full.computeBoundingSphere();
    empty.computeBoundingSphere();
  };
  layout();
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const span = (N - 1) * WAFER_GAP;
  return {
    update(dt) {
      S.y += S.vy * dt;
      S.vy *= Math.exp(-dt * 3.4);
      // soft walls: top = this week, bottom = 52 weeks ago
      if (S.y < 0) S.vy += -S.y * 40 * dt;
      if (S.y > span - 1.2) S.vy -= (S.y - (span - 1.2)) * 40 * dt;
      S.yaw += S.vyaw * dt;
      S.vyaw += (0.12 - S.vyaw) * (1 - Math.exp(-dt * 0.8));
      root.position.set(0.55, S.y + 1.15, 0);
      root.rotation.set(0.5, S.yaw, 0);
      const f = clamp(Math.round(S.y / WAFER_GAP), 0, N - 1);
      if (f !== S.focus) {
        S.focus = f;
        focus(N - 1 - f);
      }
      return true;
    },
    set(weeks, goal) {
      S.weeks = weeks;
      S.goal = goal;
      layout();
      c.wake();
    },
    drag(dx, dy) {
      S.y += dy * 0.006;
      S.vyaw = clamp(S.vyaw + dx * 0.01, -6, 6);
      c.wake();
    },
    fling(vy) {
      S.vy = clamp(vy * 0.006, -8, 8);
      c.wake();
    },
    pick(x, y) {
      ndc.set((x / c.size.w) * 2 - 1, -(y / c.size.h) * 2 + 1);
      ray.setFromCamera(ndc, c.camera);
      const hit = ray.intersectObjects([full, empty], false)[0];
      if (!hit || hit.instanceId == null) return -1;
      const ud = (hit.object as THREE.InstancedMesh).userData;
      const w = ud[`w${hit.instanceId}`];
      return typeof w === 'number' ? w : -1;
    },
  };
}

export function GlassSpine52({ weeks, goal, onPick }: { weeks: Week[]; goal: number; onPick: (i: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const tabOn = useTabActive();
  const cap = useRef<HTMLParagraphElement>(null);
  const weeksRef = useRef(weeks);
  weeksRef.current = weeks;
  const focus = (i: number) => {
    const w = weeksRef.current[i];
    if (!cap.current || !w) return;
    cap.current.textContent = `KW ${weekNumber(w.start)} · ${w.km > 0 ? `${km1(w.km)} km · ${w.runs} ${w.runs === 1 ? 'Einheit' : 'Einheiten'}` : 'ohne Training'}`;
  };
  const stage = useGlassStage(host, (c) => spineScene(c, { weeks, goal }, focus), tabOn !== false, { fov: 28, z: 5.6, y: 0.3 });
  const api = () => stage.current?.api as ReturnType<typeof spineScene> | null;
  const sig = weeks.map((w) => `${w.km.toFixed(1)}${w.pr ? 'p' : ''}`).join(',') + goal;
  useEffect(() => {
    api()?.set(weeks, goal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  const drag = useRef<{ id: number; x: number; y: number; t: number; vy: number; moved: boolean } | null>(null);
  const active = weeks.filter((w) => w.km > 0).length;
  return (
    <div className="pg-spine">
      <div
        ref={host}
        className="pg-spine-stage"
        role="img"
        aria-label={`Glas-Rückgrat: 52 Wochen, ${active} davon mit Training. Seitlich ziehen blättert, Tippen öffnet eine Woche.`}
        style={{ touchAction: 'pan-y' }}
        onPointerDown={(e) => {
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), vy: 0, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          // sideways drags leaf through the weeks; vertical drags stay with the page scroll
          if (!d.moved && Math.hypot(dx, dy) > 6) {
            if (Math.abs(dy) > Math.abs(dx)) {
              drag.current = null;
              return;
            }
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          if (!d.moved) return;
          const now = performance.now();
          d.vy = (-dx / Math.max(8, now - d.t)) * 1000;
          d.t = now;
          d.x = e.clientX;
          d.y = e.clientY;
          api()?.drag(dx * 0.35, -dx);
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d) return;
          if (d.moved) {
            api()?.fling(d.vy);
            return;
          }
          const r = e.currentTarget.getBoundingClientRect();
          const i = api()?.pick(e.clientX - r.left, e.clientY - r.top) ?? -1;
          if (i >= 0) {
            haptic(6);
            genomeAudio.tick(1.1);
            onPick(i);
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      />
      <div className="pg-spine-side">
        <p className="pg-cap">
          <span className="serif">52 Wochen · Glas-Rückgrat</span>
          <small>{active ? `${active} aktive ${active === 1 ? 'Woche' : 'Wochen'} · seitlich ziehen blättert, Tippen öffnet` : 'Jede Trainingswoche wird ein Glas-Wirbel'}</small>
        </p>
        <p ref={cap} className="pg-focus tnum" aria-live="polite" />
      </div>
    </div>
  );
}

/* =========================================================== week sheet == */

function WeekSheet({ week, onClose }: { week: Week | null; onClose: () => void }) {
  const { data, tel, genome, Sheet, revier } = useAvran();
  const last = useRef<Week | null>(week);
  if (week) last.current = week;
  const w = week ?? last.current;
  const end = w ? Math.min(Date.now(), addDays(w.start, 7) - 1) : Date.now();
  const tv = useMemo(() => tel({ ...data, runs: data.runs.filter((r) => r.start <= end) }, end), [tel, data, end]);
  const state = useMemo(() => genome(tv, data, 'week'), [genome, tv, data]);
  const dna = useRef<LivingGenomeHandle>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => setMsg(''), [week]);
  if (!w) return null;
  const fmt = (t: number) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  return (
    <Sheet open={!!week} onClose={onClose} title={<span className="serif pg-week-title">KW {weekNumber(w.start)}</span>} subtitle={`${fmt(w.start)} – ${fmt(addDays(w.start, 6))} · ${km1(w.km)} km`} size="auto">
      <div className="pg-week">
        <div className="fg-stage">
          <LivingGenomeCanvas
            ref={dna}
            className="fg-dna"
            mode="studio"
            active={!!week}
            state={state}
            label={`Genom der Kalenderwoche ${weekNumber(w.start)}: ${km1(w.km)} Kilometer.`}
            onTap={() => dna.current?.ripple(0.6)}
            describeRung={(i) => describeRung(i, tv, data)}
            meltInfo={() => meltInfo(tv)}
          />
        </div>
        <div className="fg-facts">
          <div>
            <span>Distanz</span>
            <b className="tnum">{km1(w.km)} km</b>
          </div>
          <div>
            <span>Einheiten</span>
            <b className="tnum">{w.runs}</b>
          </div>
          <div>
            <span>Ø-Pace</span>
            <b className="tnum">{pace(tv.avgPace)}</b>
          </div>
        </div>
        <button
          type="button"
          className="av-cta pg-week-cta"
          onClick={async () => {
            const b = await renderRelic({
              dna: dna.current?.snapshot(1000, 1000, 1.05) ?? null,
              weekLabel: `Kalenderwoche ${weekNumber(w.start)}`,
              range: `${fmt(w.start)} – ${fmt(addDays(w.start, 6))}`,
              weekKm: km1(w.km),
              goalKm: km1(tv.weekGoal),
              pace: pace(tv.avgPace),
              revier: revier ? `Reviere ${revier.held}` : 'Revier offen',
              streak: `Streak ${days(tv.streak)}`,
              rank: `Index ${String(tv.index).padStart(2, '0')} · ${tv.rankLabel}`,
              note: w.km >= tv.weekGoal ? 'Woche geschlossen. Revier gehalten.' : w.km > 0 ? 'Jeder Kilometer schließt eine Sprosse.' : 'Offenes Potenzial.',
            });
            if (!b) return setMsg('Das Bild konnte nicht erstellt werden.');
            const r = await saveRelic(b, `AVRAN-KW${weekNumber(w.start)}.png`);
            setMsg(r === 'shared' ? 'Geteilt.' : r === 'saved' ? 'Bild gesichert.' : r === 'declined' ? 'Nicht geteilt.' : 'Teilen ist hier nicht möglich.');
          }}
        >
          <Share size={15} /> Relic dieser Woche · 9:16
        </button>
        {msg && <p className="gs-note">{msg}</p>}
      </div>
    </Sheet>
  );
}

/* ============================================================== section == */

/** The 5D head of the Statistik view: twin crystal + 52-week spine, from real records only. */
export function ProfileGlass() {
  const { data, t, index, revier, rank } = useAvran();
  const [week, setWeek] = useState<number | null>(null);
  const p = index?.pillars;
  const held = revier?.held ?? 0;
  const axes: Axis[] = useMemo(
    () => [
      { key: 'vol', label: 'Ausdauer', value: (p?.vol ?? 0) / 100, hint: `Ausdauer ${p?.vol ?? 0} · Umfang der letzten Wochen` },
      { key: 'perf', label: 'Tempo', value: (p?.performance ?? 0) / 100, hint: `Tempo ${p?.performance ?? 0} · beste verifizierte Leistung` },
      { key: 'cons', label: 'Konsistenz', value: (p?.consistency ?? 0) / 100, hint: `Konsistenz ${p?.consistency ?? 0} · aktive Wochen und Tage` },
      { key: 'rev', label: 'Revier', value: clamp(held / 25, 0, 1), hint: revier ? `Revier · ${held} gehaltene ${held === 1 ? 'Wabe' : 'Waben'}` : 'Revier · mit GPS-Läufen in der Cloud' },
      { key: 'str', label: 'Kraft/Hyrox', value: clamp((index?.strength30 ?? 0) / 8, 0, 1), hint: `Kraft/Hyrox · ${index?.strength30 ?? 0} Einheiten in 30 Tagen` },
    ],
    [p, held, revier, index?.strength30],
  );
  const seed = Math.round((p?.vol ?? 1) * 7 + (p?.performance ?? 1) * 13 + (p?.consistency ?? 1) * 17 + held * 3 + 11);
  const weeks: Week[] = useMemo(() => {
    const w0 = startOfWeek(Date.now());
    return Array.from({ length: 52 }, (_, i) => {
      const start = addDays(w0, -(51 - i) * 7);
      const end = addDays(start, 7);
      const rs = data.runs.filter((r) => r.start >= start && r.start < end && !r.id.startsWith('hk_'));
      return { start, km: rs.reduce((s, r) => s + r.km, 0), runs: rs.length, pr: rs.some((r) => t.prRuns.has(r.id)) };
    });
  }, [data.runs, t.prRuns]);
  const root = useRef<HTMLDivElement>(null);
  return (
    <div ref={root} className="pg">
      <section data-torque="" className="card rim relative overflow-hidden rounded-[28px]">
        <TwinCrystal axes={axes} rank={rank} seed={seed} />
      </section>
      <section data-torque="" className="card rim relative mt-3 overflow-hidden rounded-[28px]">
        <GlassSpine52
          weeks={weeks}
          goal={t.weekGoal}
          onPick={(i) => {
            setWeek(i);
            shockFrom(root.current?.querySelector('.pg-spine-stage'), 'pearl');
          }}
        />
      </section>
      <WeekSheet week={week == null ? null : weeks[week]} onClose={() => setWeek(null)} />
    </div>
  );
}

