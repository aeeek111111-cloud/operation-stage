/**
 * Revier in porcelain and glass: the real territories around you as a tiltable 3D hex terrain.
 * Your hexes rise as matcha-glass monoliths (height = strength), friends' in champagne glass,
 * foreign ones in porcelain; anything unvisited for 14+ days frosts over. Tap a hex for its
 * Revier-Anspruch, pick a second one for a geological core slice of both.
 */
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Route, Swords, X } from 'lucide-react';
import { useGlassStage, type StageCtx, type StageContent } from '../avran-fx/GlassStage';
import { genomeAudio, haptic } from '../genome/genomeAudio';
import { shockFrom } from '../avran-fx/Avran5DField';
import '../../avran/styles';

export interface Hex {
  id: string;
  q: number;
  r: number;
  mine: boolean;
  friend: boolean;
  owner: string;
  score: number;
  takeovers?: number;
  at?: number;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const S3 = Math.sqrt(3);
const STALE = 14 * 864e5;
const posOf = (q: number, r: number, c: { q: number; r: number }) => ({ x: S3 * (q - c.q) + (S3 / 2) * (r - c.r), z: -1.5 * (r - c.r) });
const heightOf = (h: Hex) => 0.22 + clamp(h.score, 0, 40) * 0.07;
type Kind = 'mine' | 'friend' | 'rival' | 'frost';
const kindOf = (h: Hex, now: number): Kind => (h.at && now - h.at > STALE ? 'frost' : h.mine ? 'mine' : h.friend ? 'friend' : 'rival');

function terrainScene(c: StageCtx, init: { hexes: Hex[]; center: { q: number; r: number } }): StageContent & {
  set(hexes: Hex[], center: { q: number; r: number }): void;
  orbit(dx: number, dy: number): void;
  zoom(k: number): void;
  pick(x: number, y: number): string | null;
  select(ids: string[]): void;
} {
  const root = new THREE.Group();
  c.scene.add(root);
  /* porcelain ground with a fine charcoal hex lattice */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(13, 96), new THREE.MeshPhysicalMaterial({ color: 0xece6da, roughness: 0.62, clearcoat: 0.4, clearcoatRoughness: 0.5 }));
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);
  const lattice: THREE.Vector3[] = [];
  for (let q = -7; q <= 7; q++)
    for (let r = -7; r <= 7; r++) {
      if (Math.abs(q + r) > 7) continue;
      const { x, z } = posOf(q, r, { q: 0, r: 0 });
      for (let i = 0; i < 6; i++) {
        const a0 = (Math.PI / 3) * i;
        const a1 = (Math.PI / 3) * (i + 1);
        lattice.push(new THREE.Vector3(x + Math.sin(a0) * 0.97, 0.002, z + Math.cos(a0) * 0.97), new THREE.Vector3(x + Math.sin(a1) * 0.97, 0.002, z + Math.cos(a1) * 0.97));
      }
    }
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lattice), new THREE.LineBasicMaterial({ color: 0x3a3a3e, transparent: true, opacity: 0.12 }));
  root.add(grid);
  const prism = new THREE.CylinderGeometry(0.93, 0.93, 1, 6, 1);
  prism.translate(0, 0.5, 0);
  const mats: Record<Kind, THREE.MeshPhysicalMaterial> = {
    mine: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.92, thickness: 0.9, ior: 1.47, clearcoat: 1, attenuationColor: new THREE.Color(0x68b984), attenuationDistance: 0.9, envMapIntensity: 1.2 }),
    friend: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, transmission: 0.9, thickness: 0.9, ior: 1.47, clearcoat: 1, attenuationColor: new THREE.Color(0xc8a97e), attenuationDistance: 0.9, envMapIntensity: 1.2 }),
    rival: new THREE.MeshPhysicalMaterial({ color: 0xeeeae2, roughness: 0.38, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 0.4, sheenColor: new THREE.Color(0xffffff) }),
    frost: new THREE.MeshPhysicalMaterial({ color: 0xf4f6f4, roughness: 0.55, transmission: 0.6, thickness: 0.5, ior: 1.3, transparent: true, opacity: 0.82 }),
  };
  const meshes = {} as Record<Kind, THREE.InstancedMesh>;
  (Object.keys(mats) as Kind[]).forEach((k) => {
    const m = new THREE.InstancedMesh(prism, mats[k], 200);
    m.count = 0;
    meshes[k] = m;
    root.add(m);
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 12, 64), new THREE.MeshPhysicalMaterial({ color: 0x232327, metalness: 0.2, roughness: 0.25, clearcoat: 1 }));
  ring.rotation.x = Math.PI / 2;
  root.add(ring);
  const sel = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(1, 1, 1, 6, 1).translate(0, 0.5, 0)), new THREE.LineBasicMaterial({ color: 0xc8a97e, transparent: true, opacity: 0.95 }));
  const sel2 = sel.clone();
  sel.visible = sel2.visible = false;
  root.add(sel, sel2);
  const owner = new Map<string, { k: Kind; i: number; h: Hex }>();
  let hexes = init.hexes;
  let center = init.center;
  const grow = new Map<string, number>();
  const m4 = new THREE.Matrix4();
  const layout = (anim: boolean) => {
    const now = Date.now();
    const n: Record<Kind, number> = { mine: 0, friend: 0, rival: 0, frost: 0 };
    owner.clear();
    for (const h of hexes.slice(0, 200)) {
      const { x, z } = posOf(h.q, h.r, center);
      if (Math.hypot(x, z) > 12.5) continue;
      const k = kindOf(h, now);
      const i = n[k]++;
      owner.set(h.id, { k, i, h });
      if (anim && !grow.has(h.id)) grow.set(h.id, 0);
      const g = grow.get(h.id) ?? 1;
      m4.makeScale(1, Math.max(0.001, heightOf(h) * g), 1).setPosition(x, 0, z);
      meshes[k].setMatrixAt(i, m4);
    }
    (Object.keys(meshes) as Kind[]).forEach((k) => {
      meshes[k].count = n[k];
      meshes[k].instanceMatrix.needsUpdate = true;
      meshes[k].computeBoundingSphere();
    });
  };
  layout(true);
  const V = { yaw: 0.5, pitch: 1.0, dist: 26, tYaw: 0.5, tPitch: 1.0, tDist: 26 };
  let selected: string[] = [];
  const placeSel = (line: THREE.LineSegments, id: string | undefined) => {
    const o = id ? owner.get(id) : null;
    line.visible = !!o;
    if (!o) return;
    const { x, z } = posOf(o.h.q, o.h.r, center);
    line.position.set(x, 0, z);
    line.scale.set(1, heightOf(o.h) * (grow.get(id!) ?? 1) + 0.002, 1);
  };
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  return {
    update(dt, time) {
      V.yaw += (V.tYaw - V.yaw) * (1 - Math.exp(-dt * 8));
      V.pitch += (V.tPitch - V.pitch) * (1 - Math.exp(-dt * 8));
      V.dist += (V.tDist - V.dist) * (1 - Math.exp(-dt * 8));
      c.camera.position.set(Math.sin(V.yaw) * Math.cos(V.pitch) * V.dist, Math.sin(V.pitch) * V.dist, Math.cos(V.yaw) * Math.cos(V.pitch) * V.dist);
      c.camera.lookAt(0, 0.4, 0);
      let growing = false;
      grow.forEach((g, id) => {
        if (g < 1) {
          grow.set(id, Math.min(1, g + dt * 1.6));
          growing = true;
        }
      });
      if (growing) layout(false);
      ring.scale.setScalar(1 + Math.sin(time * 2.2) * 0.08);
      placeSel(sel, selected[0]);
      placeSel(sel2, selected[1]);
      return true;
    },
    set(hs, ctr) {
      hexes = hs;
      center = ctr;
      layout(true);
      c.wake();
    },
    orbit(dx, dy) {
      V.tYaw -= dx * 0.008;
      V.tPitch = clamp(V.tPitch + dy * 0.006, 0.35, 1.45);
      c.wake();
    },
    zoom(k) {
      V.tDist = clamp(V.tDist / k, 10, 38);
      c.wake();
    },
    pick(x, y) {
      ndc.set((x / c.size.w) * 2 - 1, -(y / c.size.h) * 2 + 1);
      ray.setFromCamera(ndc, c.camera);
      const hit = ray.intersectObjects(Object.values(meshes), false)[0];
      if (!hit || hit.instanceId == null) return null;
      const k = (Object.keys(meshes) as Kind[]).find((kk) => meshes[kk] === hit.object);
      for (const [id, o] of owner) if (o.k === k && o.i === hit.instanceId) return id;
      return null;
    },
    select(ids) {
      selected = ids;
      c.wake();
    },
  };
}

const ago = (t?: number) => {
  if (!t) return 'unbekannt';
  const d = Math.floor((Date.now() - t) / 864e5);
  return d <= 0 ? 'heute' : d === 1 ? 'gestern' : `vor ${d} Tagen`;
};
const who = (h: Hex) => (h.mine ? 'Dein Revier' : h.friend ? `Revier von ${h.owner || 'Freund:in'}` : 'Fremdes Revier');

export function HexTerrain3D({ hexes, center, onClose, onRun, onChallenge }: { hexes: Hex[]; center: { q: number; r: number }; onClose: () => void; onRun: () => void; onChallenge: (h: Hex) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useGlassStage(host, (c) => terrainScene(c, { hexes, center }), true, { fov: 34, z: 13, y: 9 });
  const api = () => stage.current?.api as ReturnType<typeof terrainScene> | null;
  const sig = useMemo(() => hexes.map((h) => `${h.id}${h.score}${h.mine ? 'm' : h.friend ? 'f' : ''}`).join(',') + `${center.q}:${center.r}`, [hexes, center]);
  useEffect(() => {
    api()?.set(hexes, center);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  const [sel, setSel] = useState<string[]>([]);
  const [slice, setSlice] = useState(false);
  useEffect(() => api()?.select(sel), [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const byId = useMemo(() => new Map(hexes.map((h) => [h.id, h])), [hexes]);
  const a = sel[0] ? byId.get(sel[0]) : undefined;
  const b = sel[1] ? byId.get(sel[1]) : undefined;
  const mine = hexes.filter((h) => h.mine).length;
  const pts = useRef(new Map<number, { x: number; y: number; moved: boolean }>());
  const pinch = useRef(0);
  return (
    <div className="ht" role="region" aria-label="Reviere in 3D">
      <div
        ref={host}
        className="ht-stage"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: false });
          if (pts.current.size === 2) {
            const [p, q] = [...pts.current.values()];
            pinch.current = Math.hypot(p.x - q.x, p.y - q.y);
          }
        }}
        onPointerMove={(e) => {
          const p = pts.current.get(e.pointerId);
          if (!p) return;
          if (pts.current.size === 2) {
            p.x = e.clientX;
            p.y = e.clientY;
            const [u, v] = [...pts.current.values()];
            const d = Math.hypot(u.x - v.x, u.y - v.y);
            if (pinch.current > 0) api()?.zoom(d / pinch.current);
            pinch.current = d;
            u.moved = v.moved = true;
            return;
          }
          const dx = e.clientX - p.x;
          const dy = e.clientY - p.y;
          if (!p.moved && Math.hypot(dx, dy) > 6) p.moved = true;
          if (!p.moved) return;
          api()?.orbit(dx, dy);
          p.x = e.clientX;
          p.y = e.clientY;
        }}
        onPointerUp={(e) => {
          const p = pts.current.get(e.pointerId);
          pts.current.delete(e.pointerId);
          if (!p || p.moved) return;
          const r = e.currentTarget.getBoundingClientRect();
          const id = api()?.pick(e.clientX - r.left, e.clientY - r.top) ?? null;
          if (!id) {
            setSel([]);
            setSlice(false);
            return;
          }
          haptic(6);
          genomeAudio.tick(1.15);
          setSel((s) => (slice && s[0] && s[0] !== id ? [s[0], id] : [id]));
        }}
        onPointerCancel={(e) => pts.current.delete(e.pointerId)}
        onWheel={(e) => api()?.zoom(e.deltaY < 0 ? 1.08 : 0.93)}
      />
      <div className="ht-cap">
        <span className="serif">Revier · 3D</span>
        <small>{hexes.length ? `${mine} ${mine === 1 ? 'Wabe' : 'Waben'} deine · ${hexes.length} in der Nähe` : 'Noch keine Reviere in der Nähe. Ein GPS-Lauf erobert die ersten Waben.'}</small>
      </div>
      <div className="ht-legend" aria-hidden>
        <span><i className="is-mine" />Deins</span>
        <span><i className="is-friend" />Freund:innen</span>
        <span><i className="is-rival" />Fremd</span>
        <span><i className="is-frost" />14+ Tage still</span>
      </div>
      <button type="button" className="ht-close" aria-label="3D-Revier schließen" onClick={onClose}>
        <X size={18} />
      </button>
      {a && (
        <div className="ht-drawer" role="dialog" aria-label={slice && b ? 'Geologischer Kernschnitt' : 'Revier-Anspruch'}>
          {slice && b ? (
            <>
              <p className="ht-h serif">Kernschnitt</p>
              <div className="ht-cores">
                {[a, b].map((h) => (
                  <div key={h.id} className="ht-core">
                    <div className="ht-col" aria-hidden>
                      {Array.from({ length: Math.min(12, Math.max(1, Math.round(h.score))) }, (_, i) => (
                        <i key={i} className={h.mine ? 'is-mine' : h.friend ? 'is-friend' : 'is-rival'} style={{ opacity: 0.35 + (0.65 * (i + 1)) / Math.min(12, Math.max(1, Math.round(h.score))) }} />
                      ))}
                      {!!h.takeovers && <u style={{ top: `${clamp(100 - h.takeovers * 18, 12, 88)}%` }} />}
                      {h.at && Date.now() - h.at > STALE && <b />}
                    </div>
                    <span className="tnum">
                      <b>{who(h)}</b>
                      Stärke {Math.round(h.score)} · {h.takeovers ?? 0}× übernommen · {ago(h.at)}
                    </span>
                  </div>
                ))}
              </div>
              <button type="button" className="gs-ghost" onClick={() => setSel([a.id])}>
                Zurück
              </button>
            </>
          ) : (
            <>
              <p className="ht-h serif">{who(a)}</p>
              <p className="ht-sub tnum">
                Stärke {Math.round(a.score)} · {a.takeovers ?? 0}× übernommen · zuletzt {ago(a.at)}
              </p>
              <div className="ht-actions">
                {!a.mine && (
                  <button
                    type="button"
                    className="av-cta"
                    onClick={(e) => {
                      shockFrom(e.currentTarget, 'champagne');
                      onChallenge(a);
                    }}
                  >
                    <Swords size={15} /> Als Pact fordern
                  </button>
                )}
                <button type="button" className={a.mine ? 'av-cta' : 'gs-ghost'} onClick={onRun}>
                  <Route size={15} /> {a.mine ? 'Revier verteidigen · Route laufen' : 'Route laufen'}
                </button>
                <button
                  type="button"
                  className={`gs-ghost ${slice ? 'is-on' : ''}`}
                  aria-pressed={slice}
                  onClick={() => setSlice((v) => !v)}
                >
                  <Layers size={15} /> {slice ? 'Zweite Wabe antippen …' : 'Kernschnitt mit zweiter Wabe'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
