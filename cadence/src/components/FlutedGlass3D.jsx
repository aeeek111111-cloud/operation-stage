// WebGL-Riffelglas: das Foto durch 24 brechende vertikale Glasrippen mit warmem Kantenlicht.
// Ein Finger, der darübergleitet, speist WaveField1D: Brechungswellen laufen über die Rippen
// und enthüllen das Bild kurz. Ein Renderer pro sichtbarem Tab, dispose() beim Tab-Wechsel.
import { useEffect, useRef, useState } from 'react';
import { WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, TextureLoader, SRGBColorSpace, LinearMipmapLinearFilter, Vector2 } from 'three';
import { WaveField1D, Spring1D, runLoop, reducedMotion, clamp, num } from '../physics/spatialPhysics.js';
import { useTabActive } from './SpatialMotion.jsx';

const N = 24;
const VS = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FS = `uniform sampler2D uTex; uniform vec2 uRes; uniform vec2 uImg; uniform vec2 uPos; uniform float uWave[${N}]; uniform float uLx;
varying vec2 vUv;
vec2 cover(vec2 p) { float ra = uRes.x / uRes.y, ri = uImg.x / uImg.y; vec2 s = ra > ri ? vec2(1.0, ri / ra) : vec2(ra / ri, 1.0); return (p - uPos) * s + uPos; }
void main() {
  float x = vUv.x * ${N}.0, i = floor(x), f = fract(x);
  float w = uWave[int(clamp(i, 0.0, ${N - 1}.0))];
  float clar = clamp(abs(w) * 1.7, 0.0, 1.0);
  float nx = f * 2.0 - 1.0;
  float lens = mix(-0.45, 1.0, clar);
  vec2 p = vec2((i + 0.5 + (f - 0.5) * lens) / ${N}.0 + w * 0.02, vUv.y);
  float lod = mix(4.2, 0.0, clar);
  float bl = mix(0.006, 0.0008, clar);
  vec3 c = vec3(0.0); float tw = 0.0;
  for (int k = -2; k <= 2; k++) {
    for (int j = -1; j <= 1; j++) {
      float wt = 1.0 - abs(float(k)) * 0.25;
      c += texture2D(uTex, cover(p + vec2(float(k) * bl, float(j) * bl * 2.4)), lod).rgb * wt; tw += wt;
    }
  }
  c /= tw;
  float groove = smoothstep(0.8, 1.0, abs(nx));
  c *= 0.95 + 0.07 * (1.0 - nx * nx) - 0.16 * groove * (1.0 - clar * 0.7);
  float lx = uLx + w * 0.8;
  float spec = pow(max(0.0, 1.0 - abs(nx - lx) * 2.4), 6.0);
  c += vec3(1.0, 0.86, 0.64) * (pow(abs(nx), 9.0) * 0.17 + spec * 0.15);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

let hinted = false;

export default function FlutedGlass3D({ src, pos = '50% 40%' }) {
  const active = useTabActive();
  const host = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = host.current;
    if (!active || !el || !src || typeof window === 'undefined') return undefined;
    let r;
    try { r = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch { return undefined; }
    const red = reducedMotion();
    const sec = el.parentElement || el;
    const canvas = r.domElement;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    r.outputColorSpace = SRGBColorSpace;
    const [px, py] = String(pos).split(' ').map((v) => clamp(num(parseFloat(v), 50) / 100, 0, 1));
    const U = {
      uTex: { value: null }, uRes: { value: new Vector2(1, 1) }, uImg: { value: new Vector2(1, 1) },
      uPos: { value: new Vector2(px, 1 - num(py, 0.5)) }, uWave: { value: new Float32Array(N) }, uLx: { value: -0.35 },
    };
    const mat = new ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false });
    const geo = new PlaneGeometry(2, 2);
    const scene = new Scene(); scene.add(new Mesh(geo, mat));
    const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const wf = new WaveField1D(N);
    const lx = new Spring1D(-0.35, { k: 60, c: 12 });
    let tex = null, inView = true, dead = false, lost = false, lastX = null, lastT = 0;
    el.appendChild(canvas);
    const size = () => { const w = el.clientWidth, h = el.clientHeight; if (w && h) { r.setSize(w, h, false); U.uRes.value.set(w, h); } };
    const draw = () => { if (tex && !dead && !lost) { U.uWave.value.set(wf.u); U.uLx.value = lx.x; r.render(scene, cam); } };
    const loop = runLoop((dt) => { const a = wf.step(dt), b = lx.step(dt); if (inView) draw(); return (a || b) && inView; });
    const at = (e) => { const b = el.getBoundingClientRect(); return b.width ? (e.clientX - b.left) / b.width : -1; };
    const onMove = (e) => {
      const x = at(e); if (x < 0 || x > 1) return;
      if (lastX != null && e.timeStamp - lastT < 100) wf.inject(x, clamp((x - lastX) * 60, -6, 6));
      lastX = x; lastT = e.timeStamp; lx.to((x - 0.5) * 1.6); loop.wake();
    };
    const onDown = (e) => { const x = at(e); if (x < 0 || x > 1) return; wf.inject(x, 5); lastX = x; lastT = e.timeStamp; lx.to((x - 0.5) * 1.6); loop.wake(); };
    const onLeave = () => { lastX = null; };
    sec.addEventListener('pointermove', onMove, { passive: true });
    sec.addEventListener('pointerdown', onDown, { passive: true });
    sec.addEventListener('pointerleave', onLeave);
    const onLost = (e) => { e.preventDefault(); lost = true; setReady(false); };
    const onRestored = () => { lost = false; if (tex) tex.needsUpdate = true; size(); draw(); setReady(!!tex); };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([en]) => { inView = en.isIntersecting; if (inView) { draw(); if (wf.awake) loop.wake(); } }) : null;
    io?.observe(el);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { size(); draw(); }) : null;
    ro?.observe(el);
    size();
    const loader = new TextureLoader(); loader.setCrossOrigin('anonymous');
    loader.load(src, (t) => {
      if (dead) { t.dispose(); return; }
      t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 1;
      tex = t; U.uTex.value = t;
      const im = t.image || {}; U.uImg.value.set(im.naturalWidth || im.width || 1, im.naturalHeight || im.height || 1);
      size(); draw(); setReady(true);
      if (!hinted && !red) { hinted = true; setTimeout(() => { if (!dead) { wf.inject(0.04, 9); loop.wake(); } }, 700); }
    }, undefined, () => { /* CORS oder Netz: das DOM-Foto darunter bleibt sichtbar */ });
    return () => {
      dead = true; loop.stop(); io?.disconnect(); ro?.disconnect();
      sec.removeEventListener('pointermove', onMove); sec.removeEventListener('pointerdown', onDown); sec.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored);
      canvas.remove(); tex?.dispose(); mat.dispose(); geo.dispose(); r.dispose(); r.forceContextLoss();
      setReady(false);
    };
  }, [active, src, pos]);
  return <div ref={host} aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: ready ? 1 : 0, transition: 'opacity .45s ease', touchAction: 'pan-y' }} />;
}
