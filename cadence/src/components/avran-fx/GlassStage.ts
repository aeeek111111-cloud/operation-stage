/**
 * GlassStage: the shared studio for every 3D glass object outside the Living Genome
 * (Athletic Twin, 52-week spine, city vessel, Revier terrain).
 *
 * One WebGL context per mounted stage, only while it is on screen in the active tab; the same
 * procedural PMREM studio light as the genome; adaptive pixel ratio; a frame loop that sleeps as
 * soon as nothing moves; and strict disposal (geometries, materials, textures, context) on leave.
 */
import * as THREE from 'three';
import { useEffect, useRef, type RefObject } from 'react';
import { backdropMaterial, buildStudio } from '../genome/genomeMaterials';

export interface StageCtx {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
  /** call after any change from outside the loop */
  wake(): void;
  /** css pixel size of the stage */
  size: { w: number; h: number };
}
export interface StageContent {
  /** advance the scene; return true while something still moves */
  update(dt: number, time: number): boolean;
  /** extra disposables that are not part of the scene graph */
  dispose?(): void;
  resize?(w: number, h: number): void;
}

const supportsGL = (() => {
  let ok: boolean | null = null;
  return () => {
    if (ok != null) return ok;
    try {
      const c = document.createElement('canvas');
      ok = !!c.getContext('webgl2');
    } catch {
      ok = false;
    }
    return ok;
  };
})();

function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose?.();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      for (const v of Object.values(mat as unknown as Record<string, unknown>)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
  });
}

export class GlassStage {
  readonly ctx: StageCtx | null = null;
  private content: StageContent | null = null;
  private env: THREE.WebGLRenderTarget | null = null;
  private ro: ResizeObserver | null = null;
  private raf = 0;
  private last = 0;
  private t0 = performance.now();
  private on = false;
  private dead = false;

  constructor(
    private host: HTMLElement,
    make: (ctx: StageCtx) => StageContent,
    opts: { fov?: number; z?: number; y?: number; hour?: number } = {},
  ) {
    if (!supportsGL()) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'gst-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    } catch {
      return;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(opts.fov ?? 32, 1, 0.1, 100);
    camera.position.set(0, opts.y ?? 0, opts.z ?? 6);
    camera.lookAt(0, 0, 0);
    const studio = buildStudio(opts.hour ?? new Date().getHours());
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.env = pmrem.fromScene(studio.scene, 0.012, 0.1, 100);
    scene.environment = this.env.texture;
    studio.dispose();
    pmrem.dispose();
    /* a warm ivory backdrop that only the transmission pass sees: glass refracts a studio, the
       screen stays transparent over the card */
    const hour = opts.hour ?? new Date().getHours();
    const on = { value: 0 };
    const warm = { value: hour >= 18 || hour < 5 ? 1 : 0 };
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), backdropMaterial(on, warm));
    backdrop.frustumCulled = false;
    backdrop.renderOrder = -20;
    backdrop.onBeforeRender = (r) => {
      on.value = r.getRenderTarget() ? 1 : 0;
      (backdrop.material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
    };
    scene.add(backdrop);
    host.appendChild(canvas);
    const size = { w: 1, h: 1 };
    (this as { ctx: StageCtx | null }).ctx = { scene, camera, renderer, canvas, wake: () => this.wake(), size };
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.stop();
    });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.content = make(this.ctx!);
    this.wake();
  }

  get supported() {
    return !!this.ctx;
  }

  get running() {
    return this.on;
  }

  /** the scene's own API (setData, pick …) */
  get api(): StageContent | null {
    return this.content;
  }

  private resize() {
    const c = this.ctx;
    if (!c) return;
    const w = Math.max(2, this.host.clientWidth);
    const h = Math.max(2, this.host.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.size.w = w;
    c.size.h = h;
    c.renderer.setPixelRatio(dpr);
    c.renderer.setSize(w, h, false);
    c.camera.aspect = w / h;
    c.camera.updateProjectionMatrix();
    this.content?.resize?.(w, h);
    this.renderOnce();
  }

  private renderOnce() {
    const c = this.ctx;
    if (!c || this.dead) return;
    c.renderer.render(c.scene, c.camera);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.on || this.dead || !this.ctx) return;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    const moving = this.content ? this.content.update(dt, (now - this.t0) / 1000) : false;
    this.renderOnce();
    if (moving) this.raf = requestAnimationFrame(this.frame);
  };

  /** resume the loop (it stops by itself once update() reports rest) */
  wake() {
    if (this.dead || !this.ctx || !this.on || this.raf) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  start() {
    this.on = true;
    this.wake();
  }

  stop() {
    this.on = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  dispose() {
    if (this.dead) return;
    this.stop();
    this.dead = true;
    this.ro?.disconnect();
    const c = this.ctx;
    this.content?.dispose?.();
    if (c) {
      disposeTree(c.scene);
      this.env?.dispose();
      c.renderer.dispose();
      c.renderer.forceContextLoss();
      c.canvas.remove();
    }
  }
}

/**
 * Mounts a GlassStage into `ref` while `active` (tab visible, not covered), pauses it off screen,
 * and releases the WebGL context 2.5 s after it stops being needed.
 */
export function useGlassStage(
  ref: RefObject<HTMLElement>,
  make: (ctx: StageCtx) => StageContent,
  active: boolean,
  opts?: { fov?: number; z?: number; y?: number },
) {
  const stage = useRef<GlassStage | null>(null);
  const makeRef = useRef(make);
  makeRef.current = make;
  useEffect(() => {
    const host = ref.current;
    if (!host || !active) return undefined;
    let st = stage.current;
    if (!st) {
      st = new GlassStage(host, (c) => makeRef.current(c), opts);
      stage.current = st;
    }
    let visible = true;
    const sync = () => {
      if (visible && !document.hidden) st!.start();
      else st!.stop();
    };
    const io = new IntersectionObserver((en) => {
      visible = en.some((x) => x.isIntersecting);
      sync();
    });
    io.observe(host);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      st!.stop();
      const mine = st;
      window.setTimeout(() => {
        if (stage.current === mine && !mine!.running) {
          mine!.dispose();
          stage.current = null;
        }
      }, 2500);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  useEffect(
    () => () => {
      stage.current?.dispose();
      stage.current = null;
    },
    [],
  );
  return stage;
}
