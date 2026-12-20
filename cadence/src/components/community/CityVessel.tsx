/**
 * The communal vessel: one liquid-glass bowl for today. Every finished training of you and your
 * friends falls in as a pearl (matcha for running, champagne for everything else); the liquid
 * rises with the day's kilometres. Tap a pearl to see whose it is. Only real records.
 */
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGlassStage, type StageCtx, type StageContent } from '../avran-fx/GlassStage';
import { genomeAudio, haptic } from '../genome/genomeAudio';
import { useTabActive } from '../SpatialMotion.jsx';
import '../../avran/styles';

export interface Pearl {
  id: string;
  who: string;
  label: string;
  km: number;
  run: boolean;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const MAXP = 40;
const PROFILE: [number, number][] = [
  [0.0, -1.0],
  [0.62, -1.0],
  [0.86, -0.86],
  [1.02, -0.5],
  [1.06, 0.0],
  [1.0, 0.42],
  [0.94, 0.62],
];

function vesselScene(c: StageCtx, init: { pearls: Pearl[]; level: number }, onSettle: () => void): StageContent & {
  set(pearls: Pearl[], level: number): void;
  pick(x: number, y: number): number;
} {
  const root = new THREE.Group();
  c.scene.add(root);
  const outer = new THREE.LatheGeometry(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), 96);
  /* the bowl is reflective clear glass (not transmissive), so the liquid stays visible through it */
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.7, transparent: true, opacity: 0.2, depthWrite: false });
  const inner = new THREE.MeshPhysicalMaterial({ color: 0xf6f8f6, roughness: 0.05, metalness: 0, envMapIntensity: 1.2, transparent: true, opacity: 0.1, side: THREE.BackSide, depthWrite: false });
  const back = new THREE.Mesh(outer, inner);
  back.renderOrder = 1;
  root.add(back);
  const bowl = new THREE.Mesh(outer, glass);
  bowl.renderOrder = 3;
  root.add(bowl);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.016, 10, 160), new THREE.MeshPhysicalMaterial({ color: 0xc8a97e, metalness: 1, roughness: 0.22 }));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.62;
  root.add(lip);
  const liquidMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transmission: 0.9, thickness: 1.4, ior: 1.34, attenuationColor: new THREE.Color(0x68b984), attenuationDistance: 0.9, envMapIntensity: 1.1 });
  let liquid: THREE.Mesh | null = null;
  const surfMat = new THREE.MeshPhysicalMaterial({ color: 0xd9eedf, roughness: 0.08, metalness: 0, clearcoat: 1, envMapIntensity: 1.4, transparent: true, opacity: 0.45, depthWrite: false });
  const surf = new THREE.Mesh(new THREE.CircleGeometry(1, 96), surfMat);
  surf.rotation.x = -Math.PI / 2;
  root.add(surf);
  const radiusAt = (y: number) => {
    for (let i = 1; i < PROFILE.length; i++) {
      const [x0, y0] = PROFILE[i - 1];
      const [x1, y1] = PROFILE[i];
      if (y <= y1) return x0 + ((y - y0) / (y1 - y0)) * (x1 - x0);
    }
    return PROFILE[PROFILE.length - 1][0];
  };
  const buildLiquid = (level: number) => {
    if (liquid) {
      root.remove(liquid);
      liquid.geometry.dispose();
    }
    const top = -1 + level * 1.55;
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, -0.97)];
    for (const [x, y] of PROFILE) {
      if (y >= top) break;
      pts.push(new THREE.Vector2(Math.max(0, x - 0.04), Math.max(-0.97, y)));
    }
    pts.push(new THREE.Vector2(Math.max(0.05, radiusAt(top) - 0.04), top));
    pts.push(new THREE.Vector2(0, top));
    liquid = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), liquidMat);
    root.add(liquid);
    const r = Math.max(0.05, radiusAt(top) - 0.04);
    surf.position.y = top;
    surf.scale.setScalar(r);
    return top;
  };
  let top = buildLiquid(init.level);

  const pearlGeo = new THREE.SphereGeometry(1, 24, 16);
  const pearlMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 1, sheenColor: new THREE.Color(0xffffff), iridescence: 0.6, iridescenceIOR: 1.3 });
  const pearls = new THREE.InstancedMesh(pearlGeo, pearlMat, MAXP);
  pearls.count = 0;
  root.add(pearls);
  /* each pearl: target slot on the floor spiral, current position, velocity */
  type P = { id: string; x: number; y: number; z: number; vy: number; tx: number; ty: number; tz: number; s: number; color: THREE.Color };
  let list: P[] = [];
  const slot = (i: number) => {
    const a = i * 2.39996;
    const rr = 0.13 * Math.sqrt(i + 0.6);
    const yb = -0.9 + Math.floor(i / 14) * 0.13;
    const maxR = Math.max(0.1, radiusAt(yb) - 0.16);
    return { x: Math.cos(a) * Math.min(rr, maxR), y: yb, z: Math.sin(a) * Math.min(rr, maxR) };
  };
  const m = new THREE.Matrix4();
  const write = () => {
    list.forEach((p, i) => {
      m.makeScale(p.s, p.s, p.s).setPosition(p.x, p.y, p.z);
      pearls.setMatrixAt(i, m);
      pearls.setColorAt(i, p.color);
    });
    pearls.count = list.length;
    pearls.instanceMatrix.needsUpdate = true;
    if (pearls.instanceColor) pearls.instanceColor.needsUpdate = true;
  };
  const apply = (ps: Pearl[], drop: boolean) => {
    const known = new Map(list.map((p) => [p.id, p]));
    list = ps.slice(0, MAXP).map((q, i) => {
      const t = slot(i);
      const s = clamp(0.055 + q.km * 0.006, 0.055, 0.1);
      const color = new THREE.Color(q.run ? 0x9fd4b0 : 0xe2c99d);
      const old = known.get(q.id);
      if (old) return { ...old, tx: t.x, ty: t.y, tz: t.z, s, color };
      return { id: q.id, x: t.x, y: drop ? 1.5 : t.y, z: t.z, vy: 0, tx: t.x, ty: t.y, tz: t.z, s, color };
    });
    write();
  };
  apply(init.pearls, false);
  let ripple = 0;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  return {
    update(dt, time) {
      for (const p of list) {
        if (p.y > p.ty + 0.001 || Math.abs(p.vy) > 0.01) {
          const inLiquid = p.y < top;
          p.vy -= (inLiquid ? 1.6 : 9.8) * dt;
          p.vy *= inLiquid ? Math.exp(-dt * 6) : 1;
          const was = p.y >= top;
          p.y += p.vy * dt;
          if (was && p.y < top) {
            ripple = 1;
            genomeAudio.drop(list.indexOf(p));
          }
          if (p.y <= p.ty) {
            p.y = p.ty;
            p.vy = Math.abs(p.vy) > 0.25 ? -p.vy * 0.25 : 0;
            if (!p.vy) onSettle();
          }
        }
        p.x += (p.tx - p.x) * (1 - Math.exp(-dt * 4));
        p.z += (p.tz - p.z) * (1 - Math.exp(-dt * 4));
      }
      ripple *= Math.exp(-dt * 2.2);
      surf.rotation.set(-Math.PI / 2 + Math.sin(time * 1.3) * 0.02 * (0.3 + ripple), Math.cos(time * 1.1) * 0.02 * (0.3 + ripple), 0);
      root.rotation.y = Math.sin(time * 0.18) * 0.25;
      root.rotation.x = 0.36;
      write();
      return true;
    },
    set(ps, level) {
      top = buildLiquid(level);
      apply(ps, true);
      c.wake();
    },
    pick(x, y) {
      ndc.set((x / c.size.w) * 2 - 1, -(y / c.size.h) * 2 + 1);
      ray.setFromCamera(ndc, c.camera);
      const hit = ray.intersectObject(pearls, false)[0];
      return hit && hit.instanceId != null ? hit.instanceId : -1;
    },
  };
}

export function CityVessel({ pearls, place }: { pearls: Pearl[]; place: string }) {
  const host = useRef<HTMLDivElement>(null);
  const tabOn = useTabActive();
  const km = pearls.reduce((s, p) => s + p.km, 0);
  const level = clamp(0.14 + km / 70, 0.14, 0.92);
  const stage = useGlassStage(host, (c) => vesselScene(c, { pearls, level }, () => {}), tabOn !== false, { fov: 28, z: 5.6, y: 0.2 });
  const api = () => stage.current?.api as ReturnType<typeof vesselScene> | null;
  const sig = useMemo(() => pearls.map((p) => p.id).join('|') + level.toFixed(3), [pearls, level]);
  useEffect(() => {
    api()?.set(pearls, level);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  const [tip, setTip] = useState<{ x: number; y: number; p: Pearl } | null>(null);
  useEffect(() => {
    if (!tip) return undefined;
    const id = setTimeout(() => setTip(null), 2600);
    return () => clearTimeout(id);
  }, [tip]);
  return (
    <section data-torque="" className="card rim relative overflow-hidden rounded-[30px]" aria-label="Heute im Gefäß">
      <div
        ref={host}
        className="cv-stage"
        role="img"
        aria-label={`${pearls.length} ${pearls.length === 1 ? 'Training' : 'Trainings'} heute, ${km.toFixed(1).replace('.', ',')} Kilometer. Tippe auf eine Perle.`}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = api()?.pick(e.clientX - r.left, e.clientY - r.top) ?? -1;
          if (i >= 0 && pearls[i]) {
            haptic(5);
            genomeAudio.tick(1.25);
            setTip({ x: e.clientX - r.left, y: e.clientY - r.top, p: pearls[i] });
          }
        }}
      />
      <div className="cv-cap">
        <span className="serif">Heute im Gefäß</span>
        <small>{place ? `${place} · ` : ''}du & deine Freund:innen</small>
      </div>
      <div className="cv-foot tnum">
        {pearls.length ? (
          <>
            <b>{pearls.length}</b> {pearls.length === 1 ? 'Perle' : 'Perlen'} · <b>{km.toFixed(1).replace('.', ',')}</b> km
          </>
        ) : (
          'Noch ruhig. Jedes beendete Training fällt hier als Perle hinein.'
        )}
      </div>
      {tip && (
        <div className="cv-tip" style={{ left: tip.x, top: tip.y }} role="status">
          <b>{tip.p.who}</b>
          <span>{tip.p.label}</span>
        </div>
      )}
    </section>
  );
}
