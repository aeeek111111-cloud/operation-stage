// Spatial Home: interaktiver Three.js-Chronograph auf Alabaster.
// Außen Obsidian-/Titan-Lünette mit 12 Indizes (Heute), Mitte Champagner-Gold-Bogen (Wochenziel),
// innen Matcha-Salbei-Saphirkern, der im Trainingsrhythmus pulsiert.
// Physik: CoupledGyroSystem (gekoppelte Rotoren + Magnet-Detents), ScrollInertia, Lichtfeder.
// Transparenter Canvas, Render nur bei Bewegung (Auto-Sleep), dispose() + forceContextLoss beim Tab-Wechsel.
import { useEffect, useRef, useState } from 'react';
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LatheGeometry, TorusGeometry, SphereGeometry, BoxGeometry, PlaneGeometry,
  MeshPhysicalMaterial, MeshStandardMaterial, ShadowMaterial, DirectionalLight, PMREMGenerator, Vector2, SRGBColorSpace, NeutralToneMapping, PCFShadowMap,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CoupledGyroSystem, Spring2D, ScrollInertia, VelocityTracker, runLoop, reducedMotion, clamp, num } from '../physics/spatialPhysics.js';
import { useTabActive } from './SpatialMotion.jsx';
import { HomeOrbitRings } from './AthleticTwin5D.jsx';

const PAD = 18;
const TILT = -0.16;
const DETENT = Math.PI / 6;
const p01 = (v) => clamp(num(v), 0, 1);
const tick = () => { try { navigator.vibrate?.(6); } catch { /* iOS ohne Vibration-API */ } };

// Gerundetes Rechteck-Profil → LatheGeometry (Ring mit Fasen), Achse nach +Z
function ring(r0, r1, h, b, seg = 160) {
  const P = [], c = [[r1 - b, h / 2 - b, 0], [r0 + b, h / 2 - b, 0.5], [r0 + b, -h / 2 + b, 1], [r1 - b, -h / 2 + b, 1.5]];
  c.forEach(([x, y, a0]) => { for (let i = 0; i <= 4; i++) { const a = (a0 + i / 8) * Math.PI; P.push(new Vector2(x + Math.cos(a) * b, y + Math.sin(a) * b)); } });
  P.push(P[0].clone());
  const g = new LatheGeometry(P, seg); g.rotateX(Math.PI / 2);
  return g;
}

function build(r, S) {
  const scene = new Scene();
  const pm = new PMREMGenerator(r); const room = new RoomEnvironment();
  const env = pm.fromScene(room, 0.04).texture; room.dispose(); pm.dispose();
  scene.environment = env; scene.environmentIntensity = 0.95;
  const M = {
    obs: new MeshPhysicalMaterial({ color: 0x0d0e10, metalness: 0.05, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.32 }),
    ti: new MeshStandardMaterial({ color: 0xc8c5be, metalness: 1, roughness: 0.24 }),
    tis: new MeshStandardMaterial({ color: 0xb9b5ad, metalness: 0.95, roughness: 0.46 }),
    gold: new MeshPhysicalMaterial({ color: 0xd6be8a, metalness: 1, roughness: 0.17, clearcoat: 0.5, clearcoatRoughness: 0.1 }),
    lume: new MeshStandardMaterial({ color: 0xf6f5f0, emissive: 0xf6f5f0, emissiveIntensity: 0.3, metalness: 0.1, roughness: 0.32 }),
    dim: new MeshStandardMaterial({ color: 0x6f6b65, metalness: 1, roughness: 0.4, envMapIntensity: 0.7 }),
    sap: new MeshPhysicalMaterial({ color: 0x8fb399, metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.77, transparent: true, opacity: 0.74, emissive: 0x8fb399, emissiveIntensity: 0.06, depthWrite: false }),
    jewel: new MeshStandardMaterial({ color: 0xc9dfcf, emissive: 0x8fb399, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0 }),
    shadow: new ShadowMaterial({ color: 0x1b1711, opacity: 0.2 }),
  };
  Object.values(M).forEach((m) => { if (m.isMeshStandardMaterial) m.envMap = env; }); // eigene Intensität pro Material
  const G = []; const mesh = (g, m, parent, cast = true) => { G.push(g); const o = new Mesh(g, m); o.castShadow = cast; parent.add(o); return o; };
  const dial = new Group(); dial.rotation.x = TILT; scene.add(dial);
  // außen: Obsidian-Lünette + Titan-Fase + 12 Indizes
  const outer = new Group(); dial.add(outer);
  mesh(ring(0.8, 1, 0.14, 0.035), M.obs, outer);
  mesh(ring(0.765, 0.805, 0.12, 0.012), M.ti, outer).position.z = -0.005;
  const idxBox = new BoxGeometry(0.12, 0.032, 0.024), idxMain = new BoxGeometry(0.16, 0.058, 0.028); G.push(idxBox, idxMain);
  const marks = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, o = new Mesh(i ? idxBox : idxMain, M.dim);
    o.position.set(Math.sin(a) * 0.9, Math.cos(a) * 0.9, 0.082); o.rotation.z = Math.PI / 2 - a; o.castShadow = true;
    outer.add(o); marks.push(o);
  }
  // Mitte: Titan-Spur + Champagner-Gold-Bogen (Wochenziel)
  const mid = new Group(); dial.add(mid);
  mesh(ring(0.6, 0.72, 0.08, 0.02), M.tis, mid).position.z = -0.02;
  const arc = new Group(); mid.add(arc);
  const capG = new SphereGeometry(0.036, 20, 12); G.push(capG);
  const capA = new Mesh(capG, M.gold), capB = new Mesh(capG, M.gold);
  [capA, capB].forEach((o) => { o.scale.z = 0.8; o.position.z = 0.035; o.castShadow = true; arc.add(o); });
  let torus = null;
  const setArc = (p) => {
    if (torus) { arc.remove(torus); torus.geometry.dispose(); torus = null; }
    const A = Math.max(p, 0) * Math.PI * 2;
    capA.position.set(0, 0.66, 0.035);
    capB.position.set(Math.cos(Math.PI / 2 - A) * 0.66, Math.sin(Math.PI / 2 - A) * 0.66, 0.035);
    capB.visible = A > 0.02;
    if (A > 0.02) { torus = new Mesh(new TorusGeometry(0.66, 0.036, 18, 160, Math.min(A, Math.PI * 2)), M.gold); torus.rotation.z = Math.PI / 2 - A; torus.scale.z = 0.8; torus.position.z = 0.035; torus.castShadow = true; arc.add(torus); }
  };
  // Kern: Titan-Fassung, Saphir-Kuppel, pulsierender Matcha-Kern, Gold-Marke
  const core = new Group(); dial.add(core);
  mesh(ring(0.44, 0.52, 0.07, 0.015), M.ti, core).position.z = -0.03;
  const dot = mesh(new SphereGeometry(0.024, 16, 10), M.gold, core); dot.position.set(0, 0.48, 0.01);
  const jewel = mesh(new SphereGeometry(0.17, 32, 16), M.jewel, core); jewel.scale.z = 0.55;
  const dome = mesh(new SphereGeometry(0.43, 64, 32), M.sap, core, false); dome.scale.z = 0.42; dome.renderOrder = 2;
  // Boden (Kartenebene) für den physischen Schatten
  const floor = new Mesh(new PlaneGeometry(6, 6), M.shadow); G.push(floor.geometry); floor.position.z = -0.55; floor.receiveShadow = true; scene.add(floor);
  const key = new DirectionalLight(0xffffff, 2.3); key.position.set(-2.4, 3.2, 4.5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 7; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 1, far: 12 }); key.shadow.camera.updateProjectionMatrix();
  scene.add(key); scene.add(key.target);
  // Kamera: leicht von oben; Lünette füllt S·1.02 px im Canvas (S + 2·PAD)
  const D = S * 1.02, dist = 6.1, half = ((S / 2 + PAD) * 2) / D;
  const cam = new PerspectiveCamera((2 * Math.atan(half / dist) * 180) / Math.PI, 1, 0.1, 40);
  cam.position.set(0, 0.9, Math.sqrt(dist * dist - 0.81)); cam.lookAt(0, 0, 0);
  return {
    scene, cam, dial, outer, mid, core, key, jewel, dome, marks, M, setArc,
    dispose() { G.forEach((g) => g.dispose()); if (torus) torus.geometry.dispose(); Object.values(M).forEach((m) => m.dispose()); env.dispose(); },
  };
}

export default function SpatialHome3D({ rings = [], colors, size = 126, ghost = false, rhythm = 0 }) {
  const active = useTabActive();
  const host = useRef(null);
  const api = useRef(null);
  const snap = useRef('');
  const data = useRef(null);
  const [state, setState] = useState('init'); // init | live | off | fail
  const P = [p01(rings[0]?.p), p01(rings[1]?.p), p01(rings[2]?.p)];
  data.current = { p: ghost ? [0, 0, 0] : P, bpm: 48 + Math.min(num(rhythm), 7) * 4 };
  const key = data.current.p.map((v) => v.toFixed(3)).join('|');

  useEffect(() => {
    const el = host.current;
    if (!active || !el || typeof window === 'undefined') return undefined;
    let r;
    try { r = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { setState('fail'); return undefined; }
    if (!r.getContext()) { r.dispose(); setState('fail'); return undefined; }
    const red = reducedMotion();
    const W = size + PAD * 2;
    const canvas = r.domElement;
    canvas.style.cssText = `position:absolute;left:${-PAD}px;top:${-PAD}px;width:${W}px;height:${W}px;pointer-events:none;opacity:0`;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setSize(W, W, false); r.setClearColor(0x000000, 0);
    r.outputColorSpace = SRGBColorSpace; r.toneMapping = NeutralToneMapping; r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    let s;
    try { s = build(r, size); } catch { r.dispose(); r.forceContextLoss(); setState('fail'); return undefined; }
    el.appendChild(canvas);
    const gy = new CoupledGyroSystem({ onDetent: red ? undefined : tick });
    const light = new Spring2D(0, 0, { k: 40, c: 11 });
    const scr = new ScrollInertia({ tilt: 0.00026, dip: 0.0002 });
    const vt = new VelocityTracker(80);
    const pulse = { t: -1, t0: 0, dur: 0 };
    let inView = true, dead = false, lost = false, drag = null, dirty = true, lastSig = '';
    const apply = () => {
      const [o, m, c] = gy.r;
      s.outer.rotation.z = o.a; s.mid.rotation.z = m.a; s.core.rotation.z = c.a;
      s.dial.rotation.x = TILT + scr.tilt.x; s.dial.position.z = scr.dip.x;
      s.key.position.set(-2.4 + light.x * 2.4, 3.2 - light.y * 2.2, 4.5);
      let beat = 0;
      if (pulse.t >= 0) {
        const ph = ((pulse.t * data.current.bpm) / 60) % 1, amp = Math.min(1, (pulse.dur - pulse.t) / 0.8);
        beat = (Math.exp(-((ph / 0.06) ** 2)) + 0.55 * Math.exp(-(((ph - 0.2) / 0.06) ** 2))) * amp;
      }
      const base = 0.3 + data.current.p[2] * 0.5;
      s.M.jewel.emissiveIntensity = base + beat * 1.1;
      s.dome.scale.set(1 + beat * 0.014, 1 + beat * 0.014, 0.42 * (1 + beat * 0.02));
    };
    const render = () => {
      if (dead || lost || !inView) return;
      apply();
      const sig = [gy.r[0].a, gy.r[1].a, gy.r[2].a, scr.tilt.x, scr.dip.x, light.x, light.y, pulse.t].map((v) => v.toFixed(4)).join(',');
      if (!dirty && sig === lastSig) return;
      dirty = false; lastSig = sig;
      r.render(s.scene, s.cam);
    };
    const loop = runLoop((dt) => {
      const a = gy.step(dt), b = light.step(dt), c = scr.step(dt);
      let p = false;
      if (pulse.t >= 0) { pulse.t = (performance.now() - pulse.t0) / 1000; if (pulse.t > pulse.dur) pulse.t = -1; else p = true; }
      render();
      return (a || b || c || p || !!drag) && inView;
    });
    const beats = (n) => { if (red) return; pulse.t = 0; pulse.t0 = performance.now(); pulse.dur = (n * 60) / data.current.bpm; loop.wake(); };
    const update = () => {
      const [ph, pw] = data.current.p, lit = Math.round(ph * 12);
      s.marks.forEach((o, i) => { o.material = i < lit ? s.M.lume : s.M.dim; });
      s.setArc(pw); dirty = true;
    };
    api.current = { update: () => { update(); render(); } };
    update();
    // Interaktion: Flick auf der Lünette (Winkel um die Mitte), Tap = Puls
    const ang = (e) => { const b = el.getBoundingClientRect(); const x = e.clientX - (b.left + b.width / 2), y = e.clientY - (b.top + b.height / 2); return [Math.atan2(-y, x), Math.hypot(x, y)]; };
    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const [a] = ang(e);
      drag = { id: e.pointerId, last: a, acc: gy.r[0].a, x0: e.clientX, y0: e.clientY, moved: false };
      gy.grab(); vt.reset().add(e.timeStamp, drag.acc);
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      loop.wake();
    };
    const move = (e) => {
      if (drag && e.pointerId === drag.id) {
        const [a, rr] = ang(e);
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) drag.moved = true;
        if (rr > size * 0.12) { let d = a - drag.last; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; drag.acc += d; drag.last = a; gy.drive(drag.acc); vt.add(e.timeStamp, drag.acc); }
        loop.wake();
      }
    };
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved; drag = null;
      if (red) { const t = Math.round(gy.r[0].a / DETENT) * DETENT; gy.r.forEach((b) => { b.a = t; b.w = 0; b.held = false; }); gy.awake = false; dirty = true; render(); return; }
      gy.release(vt.get(0, e.timeStamp));
      if (!moved) beats(3);
      loop.wake();
    };
    const cancel = (e) => { if (drag && e.pointerId === drag.id) { drag = null; gy.release(0); loop.wake(); } };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', cancel);
    // Studio-Licht folgt Pointer (Feder) und optional dem Gyroskop
    const card = el.closest('[data-orbit-card]') || el.parentElement || el;
    const onLight = (e) => {
      if (red) return;
      const b = el.getBoundingClientRect(), cw = Math.max(card.clientWidth, 1) / 2;
      light.to(clamp((e.clientX - (b.left + b.width / 2)) / cw, -1, 1), clamp((e.clientY - (b.top + b.height / 2)) / cw, -1, 1)); loop.wake();
    };
    const offLight = () => { light.to(0, 0); loop.wake(); };
    card.addEventListener('pointermove', onLight, { passive: true }); card.addEventListener('pointerleave', offLight);
    let ori = null;
    const gyroOk = !red && typeof window.DeviceOrientationEvent === 'function' && typeof window.DeviceOrientationEvent.requestPermission !== 'function';
    const onOri = (e) => {
      if (e.gamma == null || e.beta == null) return;
      const gx = clamp(e.gamma / 40, -1, 1), gyv = clamp((e.beta - 50) / 40, -1, 1);
      if (ori && Math.abs(gx - ori[0]) < 0.03 && Math.abs(gyv - ori[1]) < 0.03) return;
      ori = [gx, gyv]; light.to(gx, gyv); loop.wake();
    };
    if (gyroOk) window.addEventListener('deviceorientation', onOri);
    // Scroll-Trägheit: Kippen in Scrollrichtung + Abtauchen in Z
    const scroller = el.closest('.overflow-y-auto');
    const onScroll = (e) => { if (!red) { scr.feed(scroller.scrollTop, e.timeStamp); loop.wake(); } };
    scroller?.addEventListener('scroll', onScroll, { passive: true });
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([en]) => { inView = en.isIntersecting; if (inView) { dirty = true; render(); loop.wake(); } }) : null;
    io?.observe(el);
    const onLost = (e) => { e.preventDefault(); lost = true; canvas.style.opacity = '0'; };
    const onRestored = () => {
      lost = false; dirty = true; r.shadowMap.needsUpdate = true; render(); canvas.style.opacity = '1';
    };
    canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onRestored);
    // ruhige Einblendung: einmal rendern, dann einblenden (ohne Dauerbewegung bei reduzierter Bewegung)
    dirty = true; render();
    if (red || snap.current) canvas.style.opacity = '1';
    else { canvas.style.transition = 'opacity .32s ease'; requestAnimationFrame(() => { canvas.style.opacity = '1'; }); }
    setState('live');
    if (!red) setTimeout(() => { if (!dead) beats(4); }, 380);
    return () => {
      try { dirty = true; render(); snap.current = canvas.toDataURL('image/png'); } catch { /* ignore */ }
      dead = true; loop.stop(); io?.disconnect(); api.current = null;
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', cancel);
      card.removeEventListener('pointermove', onLight); card.removeEventListener('pointerleave', offLight);
      if (gyroOk) window.removeEventListener('deviceorientation', onOri);
      scroller?.removeEventListener('scroll', onScroll);
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored);
      canvas.remove(); s.dispose(); r.dispose(); r.forceContextLoss();
      setState((v) => (v === 'live' ? 'off' : v));
    };
    // size-Änderungen bauen neu auf; Datenänderungen laufen über api.update()
  }, [active, size]);

  useEffect(() => { api.current?.update(); }, [key]);

  const label = rings.length ? `Chronograph: ${rings.map((x) => `${x.label} ${x.val}`).join(', ')}` : 'Chronograph';
  if (state === 'fail') return <HomeOrbitRings rings={rings} colors={colors} size={size} ghost={ghost} />;
  return (
    <div ref={host} role="img" aria-label={label} data-noswipe=""
      style={{ position: 'relative', width: size, height: size, flexShrink: 0, touchAction: 'pan-y', cursor: 'grab', WebkitTapHighlightColor: 'transparent' }}>
      {state !== 'live' && snap.current ? <img src={snap.current} alt="" aria-hidden="true" style={{ position: 'absolute', left: -PAD, top: -PAD, width: size + PAD * 2, height: size + PAD * 2, pointerEvents: 'none' }} /> : null}
    </div>
  );
}
