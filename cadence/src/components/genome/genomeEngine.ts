/**
 * AVRAN Living Genome – engine.
 *
 * Owns the one WebGL context of the app. Framework-free: React only hands over state snapshots.
 * All motion lives in typed arrays and preallocated vectors; the tick allocates nothing.
 */
import * as THREE from 'three';
import {
  MAX_RUNGS,
  SCALE,
  SEASON_WEEKS,
  arcGeometry,
  bubbleGeometry,
  collarGeometry,
  frontFor,
  rungGeometry,
  rungPoint,
  seasonGeometry,
  strandGeometry,
  strandPoint,
  topoGeometry,
  turnsFor,
  RUNG_KINDS,
  type CurveState,
} from './genomeGeometry';
import {
  PALETTE,
  RANK_METAL,
  anchorStone,
  backdropMaterial,
  blurMaterial,
  beadGlass,
  bubbleGlass,
  buildStudio,
  causticMaterial,
  cocoonMaterial,
  createShared,
  ghostMaterial,
  liquidCore,
  pearlMaterial,
  rankMetal,
  rungCrystal,
  seasonCrystal,
  shadowMaterial,
  strandGlass,
  streamMaterial,
  topoGlass,
  type SharedUniforms,
} from './genomeMaterials';
import type { GenomeState } from './genomeTypes';

/* animated channels: value follows target with its own rate (1/s) */
const CH = {
  week: 0, day: 1, turns: 2, fog: 3, veil: 4, wet: 5, pact: 6, lead: 7, hyrox: 8, pacer: 9,
  seis: 10, rise: 11, season: 12, macro: 13, glow: 14, dusk: 15, cocoon: 16, gFront: 17,
  gTurns: 18, gAlpha: 19, speed: 20, melt: 21, spin: 22, warm: 23, live: 24,
} as const;
const N_CH = 25;
const RATE = new Float32Array(N_CH).fill(3.2);
RATE[CH.turns] = 1.7;
RATE[CH.week] = 3.6;
RATE[CH.day] = 3.6;
RATE[CH.hyrox] = 1.7;
RATE[CH.season] = 1.6;
RATE[CH.macro] = 2.4;
RATE[CH.cocoon] = 1.9;
RATE[CH.melt] = 9;
RATE[CH.fog] = 1.4;
RATE[CH.spin] = 5;

const MAX_BEADS = 10;
const MAX_ANCHORS = 3;
const BEAD_TIME = 0.62;
const TEX_W = 128;

export interface DropHooks {
  onLand?: (index: number, total: number) => void;
  onDone?: () => void;
}

export class GenomeEngine {
  readonly canvas: HTMLCanvasElement;
  readonly supported: boolean;
  /** called with the bead index when an anchor stone touches down */
  onThud: (() => void) | null = null;
  /** runs after every rendered frame, for overlays that copy pixels from the canvas */
  onFrame: (() => void) | null = null;

  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 4, 120);
  private genome = new THREE.Group();
  private core = new THREE.Group();
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private envHour = -1;
  private shadowScene = new THREE.Scene();
  private shadowRoot = new THREE.Group();
  private shadowCam = new THREE.Camera();
  private blurScene = new THREE.Scene();
  private blur!: THREE.ShaderMaterial;
  private rt: THREE.WebGLRenderTarget[] = [];
  private rim = new THREE.DirectionalLight(0xfff0d8, 2.4);
  private shared!: SharedUniforms;
  private trash: { dispose: () => void }[] = [];

  private cur = new Float32Array(N_CH);
  private tgt = new Float32Array(N_CH);
  private rungAttr!: THREE.InstancedBufferAttribute;
  private rungCur = new Float32Array(MAX_RUNGS);
  private rungTgt = new Float32Array(MAX_RUNGS);
  private tickAttr!: THREE.InstancedBufferAttribute;
  private rungTex!: THREE.DataTexture;
  private rungCount = 42;

  private metal!: THREE.MeshPhysicalMaterial;
  private m!: Record<
    'caustic' | 'ghostA' | 'ghostB' | 'stream' | 'cocoon' | 'pearl' | 'season' | 'topo' | 'rungs' | 'bubbles' | 'glassA' | 'glassB' | 'coreA' | 'coreB' | 'collars' | 'backdrop',
    THREE.Mesh
  >;
  private beads!: THREE.InstancedMesh;
  private anchors: THREE.Mesh[] = [];

  private u = {
    bud: { value: 0 },
    sharp: { value: null as THREE.Texture | null },
    soft: { value: null as THREE.Texture | null },
    shift: { value: new THREE.Vector2() },
    strength: { value: 1 },
    warm: { value: 0 },
    on: { value: 0 },
    wrap: { value: 0 },
    speed: { value: 0 },
    gFront: { value: -0.11 },
    gTurns: { value: 0 },
    gAlpha: { value: 0 },
  };

  private state: GenomeState | null = null;
  private time = 0;
  private screw = 0;
  private bud = new Float32Array(2);
  private recoil = new Float32Array(2);

  /* orientation */
  private q = new THREE.Quaternion();
  private omega = new THREE.Vector3();
  private grabbing = false;
  private parallax = new Float32Array(4); // x, y, target x, target y
  private entry = new Float32Array([1]); // 1 → 0 opening move

  /* falling beads: x0, z0, t, state */
  private bead = new Float32Array(MAX_BEADS * 4);
  private beadN = 0;
  private beadLanded = 0;
  private beadFrom = new Float32Array(2);
  private beadNext: GenomeState | null = null;
  private beadHooks: DropHooks | null = null;
  private anchorY = new Float32Array(MAX_ANCHORS * 2);
  private anchorN = 0;

  private w = 0;
  private h = 0;
  private dpr = 1;
  private dprCap = 2;
  private raf = 0;
  private last = 0;
  private slow = 0;
  private fast = 0;
  private lost = false;
  private reduced = false;
  private mode: 'hero' | 'studio' = 'hero';
  private ro: ResizeObserver | null = null;
  private host: HTMLElement | null = null;

  /* scratch */
  private t1 = new THREE.Vector3();
  private t2 = new THREE.Vector3();
  private t3 = new THREE.Vector3();
  private q1 = new THREE.Quaternion();
  private q2 = new THREE.Quaternion();
  private e1 = new THREE.Euler();
  private m4 = new THREE.Matrix4();
  private curve: CurveState = { front: -0.11, turns: 0, phase: 0, breath: 0, time: 0, pact: 0, lead: 1 };
  private look = new THREE.Vector3();

  constructor(canvas = document.createElement('canvas')) {
    this.canvas = canvas;
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', stencil: false });
    } catch {
      gl = null;
    }
    this.supported = !!gl;
    if (!gl) return;
    this.reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true, premultipliedAlpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.build();
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
  };
  private onRestored = () => {
    this.lost = false;
    this.envHour = -1;
    this.light(this.state?.hour ?? 12);
  };

  /* ------------------------------------------------------------- scene -- */

  private mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, order = 0) {
    const o = new THREE.Mesh(geo, mat);
    o.frustumCulled = false; // vertices are placed in the shader
    o.renderOrder = order;
    parent.add(o);
    this.trash.push(geo, mat);
    return o;
  }

  private build() {
    const data = new Uint8Array(TEX_W * 4);
    this.rungTex = new THREE.DataTexture(data, TEX_W, 1, THREE.RGBAFormat);
    this.rungTex.minFilter = this.rungTex.magFilter = THREE.LinearFilter;
    this.rungTex.needsUpdate = true;
    this.trash.push(this.rungTex);
    const sh = (this.shared = createShared(this.rungTex));
    const { scene, genome, core, u } = this;
    scene.add(genome);
    genome.add(core);

    const backdrop = this.mesh(new THREE.PlaneGeometry(1, 1), backdropMaterial(u.on, u.warm), scene, -20);
    backdrop.onBeforeRender = (r) => {
      // three draws opaque objects twice: first into the transmission buffer, then on screen
      u.on.value = r.getRenderTarget() ? 1 : 0;
      (backdrop.material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
    };

    const caustic = this.mesh(new THREE.PlaneGeometry(SCALE * 4.2, SCALE * 4.2), causticMaterial(sh, u), scene, -10);
    caustic.position.z = -SCALE * 1.3;

    const tube = strandGeometry(440, 18);
    const thin = strandGeometry(360, 12);
    const faint = strandGeometry(220, 8);
    const glassA = this.mesh(tube, strandGlass(0, sh), core, 2);
    const glassB = this.mesh(thin, strandGlass(1, sh), core, 2);
    /* shadow pass: same tubes, projected along the light into a small texture */
    this.shadowScene.add(this.shadowRoot);
    this.shadowRoot.matrixAutoUpdate = false;
    this.mesh(strandGeometry(260, 10), shadowMaterial(0, sh), this.shadowRoot);
    this.mesh(strandGeometry(220, 8), shadowMaterial(1, sh), this.shadowRoot);
    this.blur = blurMaterial();
    this.mesh(new THREE.PlaneGeometry(1, 1), this.blur, this.blurScene);
    const px = { depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
    this.rt = [
      new THREE.WebGLRenderTarget(256, 256, { ...px, samples: 4 }),
      new THREE.WebGLRenderTarget(256, 256, px),
      new THREE.WebGLRenderTarget(96, 96, px),
      new THREE.WebGLRenderTarget(96, 96, px),
    ];
    this.trash.push(...this.rt);
    u.sharp.value = this.rt[0].texture;
    u.soft.value = this.rt[2].texture;

    const coreA = this.mesh(strandGeometry(380, 10), liquidCore(0, sh), core);
    const coreB = this.mesh(strandGeometry(320, 8), liquidCore(1, sh), core);

    const rungGeo = rungGeometry();
    this.rungAttr = rungGeo.getAttribute('aRung') as THREE.InstancedBufferAttribute;
    this.rungAttr.setUsage(THREE.DynamicDrawUsage);
    const rungs = this.mesh(rungGeo, rungCrystal(sh), core);
    const bubbles = this.mesh(bubbleGeometry(rungGeo), bubbleGlass(sh), core);

    this.metal = rankMetal(sh);
    const collars = this.mesh(collarGeometry(), this.metal, core);
    const topo = this.mesh(topoGeometry(), topoGlass(sh), core);

    const seasonGeo = seasonGeometry();
    this.tickAttr = seasonGeo.getAttribute('aTick') as THREE.InstancedBufferAttribute;
    const season = this.mesh(seasonGeo, seasonCrystal(sh), genome);

    const gh = { front: u.gFront, turns: u.gTurns, alpha: u.gAlpha };
    const ghostA = this.mesh(faint, ghostMaterial(0, sh, gh), core, -5);
    const ghostB = this.mesh(faint, ghostMaterial(1, sh, gh), core, -5);
    const stream = this.mesh(arcGeometry(), streamMaterial(sh, u.speed), core, 6);
    const cocoon = this.mesh(strandGeometry(160, 28), cocoonMaterial(sh, u.wrap), core, 8);
    const pearl = this.mesh(strandGeometry(48, 28), pearlMaterial(sh, u.bud), core);
    pearl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.1, 0.34, 0.93).normalize());

    const beadGeo = new THREE.SphereGeometry(0.34, 24, 18);
    const beadMat = beadGlass();
    this.beads = new THREE.InstancedMesh(beadGeo, beadMat, MAX_BEADS);
    this.beads.frustumCulled = false;
    this.beads.renderOrder = 3;
    this.beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.beads);
    this.trash.push(beadGeo, beadMat);

    const stoneGeo = new THREE.SphereGeometry(0.4, 32, 24);
    const stoneMat = anchorStone();
    this.trash.push(stoneGeo, stoneMat);
    for (let i = 0; i < MAX_ANCHORS; i++) {
      const s = new THREE.Mesh(stoneGeo, stoneMat);
      s.visible = false;
      core.add(s);
      this.anchors.push(s);
    }

    this.rim.position.set(6, 12, 9);
    scene.add(this.rim, this.rim.target);

    this.m = { caustic, ghostA, ghostB, stream, cocoon, pearl, season, topo, rungs, bubbles, glassA, glassB, coreA, coreB, collars, backdrop };
    for (let i = 0; i < MAX_RUNGS; i++) this.rungAttr.setW(i, (Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1));
    this.cur[CH.lead] = this.tgt[CH.lead] = 1;
    this.light(12);
    this.homePose(this.q);
  }

  /** Rebuilds the studio reflection when the hour changes. */
  private light(hour: number) {
    const key = Math.floor(hour * 2) / 2;
    if (key === this.envHour) return;
    this.envHour = key;
    const studio = buildStudio(key);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const next = pmrem.fromScene(studio.scene, 0.012, 0.1, 100);
    this.envTarget?.dispose();
    this.envTarget = next;
    this.scene.environment = next.texture;
    studio.dispose();
    pmrem.dispose();
    const day = THREE.MathUtils.clamp((key - 5) / 16, 0, 1);
    const az = THREE.MathUtils.lerp(-1.1, 1.1, day);
    this.rim.position.set(Math.sin(az) * 12, 10, 8);
    this.rim.color.set(key >= 18 || key < 5 ? 0xffd2a0 : 0xfff3df);
  }

  /* -------------------------------------------------------------- state -- */

  setState(s: GenomeState, instant = false) {
    if (!this.supported) return;
    if (this.beadNext) {
      // a drop is running: remember the newest state, it is applied when the last bead lands
      this.beadNext = s;
      return;
    }
    this.apply(s, s.weekKm, s.dayKm);
    if (instant) {
      this.cur.set(this.tgt);
      this.rungCur.set(this.rungTgt);
      this.bud[0] = this.budTarget();
    }
  }

  private apply(s: GenomeState, weekKm: number, dayKm: number) {
    this.state = s;
    const t = this.tgt;
    const week = Math.min(1, weekKm / Math.max(1, s.weekGoal));
    const day = Math.min(1, dayKm / Math.max(0.5, s.dayGoal));
    t[CH.week] = week;
    t[CH.day] = day;
    t[CH.turns] = turnsFor(week);
    t[CH.rise] = Math.min(1, Math.pow(week, 0.85));
    t[CH.fog] = s.fog;
    t[CH.veil] = s.veil;
    t[CH.wet] = s.wet;
    t[CH.pact] = s.pact ? 1 : 0;
    if (s.pact) t[CH.lead] = s.pact.lead >= 0 ? 1 : -1;
    t[CH.hyrox] = s.hyrox ? 1 : 0;
    t[CH.pacer] = s.pacer ? 1 : 0;
    t[CH.seis] = s.seismic ? 1 : 0;
    t[CH.season] = s.scope === 'season' ? 1 : 0;
    t[CH.macro] = s.scope === 'day' ? 1 : 0;
    t[CH.glow] = s.zen ? 1 : day >= 1 ? 0.35 : 0;
    t[CH.dusk] = s.hour >= 19 && dayKm <= 0 && !s.cocoon ? 1 : 0;
    t[CH.cocoon] = s.cocoon ? 1 : 0;
    const last = Math.min(1, s.lastWeekKm / Math.max(1, s.weekGoal));
    t[CH.gFront] = frontFor(last);
    t[CH.gTurns] = turnsFor(last);
    t[CH.gAlpha] = s.lastWeekKm > 0 ? 1 : 0.55;
    t[CH.speed] = s.avgPace ? THREE.MathUtils.clamp((s.targetPace + 45 - s.avgPace) / 90, 0.12, 1) : 0;
    t[CH.warm] = s.hour >= 18 || s.hour < 5 ? 1 : 0;
    this.light(s.hour);

    const n = Math.min(MAX_RUNGS, Math.max(6, s.rungs.length));
    const px = this.rungTex.image.data as Uint8Array;
    if (n !== this.rungCount) {
      this.rungCount = n;
      this.rungCur.fill(0);
    }
    (this.m.rungs.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
    (this.m.bubbles.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
    this.shared.uRungs.value = n;
    for (let i = 0; i < n; i++) {
      const r = s.rungs[i];
      const reach = week * n - i;
      this.rungTgt[i] = r ? Math.min(r.fill, Math.max(0, Math.min(1, reach + 0.001))) : 0;
      this.rungAttr.setX(i, (i + 0.5) / n);
      this.rungAttr.setZ(i, r ? RUNG_KINDS.indexOf(r.kind) : 0);
    }
    for (let x = 0; x < TEX_W; x++) {
      const r = s.rungs[Math.min(n - 1, Math.floor((x / TEX_W) * n))];
      px[x * 4] = r ? Math.round(r.fill * 255) : 0;
      px[x * 4 + 2] = r ? Math.round(r.match * 255) : 0;
      px[x * 4 + 3] = 255;
    }
    this.rungTex.needsUpdate = true;
    for (let i = 0; i < SEASON_WEEKS * 7; i++) this.tickAttr.setZ(i, s.season[i] ?? 0);
    this.tickAttr.needsUpdate = true;

    const metal = RANK_METAL[s.rank];
    this.metal.color.set(metal.color);
    this.metal.roughness = metal.rough;

    const want = Math.min(MAX_ANCHORS, s.anchors);
    if (want < this.anchorN) this.anchorN = want;
    while (this.anchorN < want) {
      this.anchorY[this.anchorN * 2] = this.time > 0.5 ? 15 : 0;
      this.anchorY[this.anchorN * 2 + 1] = 0;
      this.anchorN++;
    }
  }

  private budTarget() {
    const p = Math.max(this.tgt[CH.day], this.tgt[CH.week]);
    return THREE.MathUtils.clamp((p - 0.9) / 0.1, 0, 1);
  }

  /** New kilometres fall in as glass beads; the rungs close as they land. */
  drop(next: GenomeState, km: number, hooks: DropHooks = {}) {
    if (!this.supported || !this.state) {
      this.setState(next);
      hooks.onDone?.();
      return;
    }
    if (this.beadNext) this.finishDrop();
    this.beadFrom[0] = this.state.weekKm;
    this.beadFrom[1] = this.state.dayKm;
    this.beadNext = next;
    this.beadHooks = hooks;
    this.beadN = Math.min(MAX_BEADS, Math.max(1, Math.round(km)));
    this.beadLanded = 0;
    for (let i = 0; i < this.beadN; i++) {
      this.bead[i * 4] = Math.sin(i * 2.4) * 2.2;
      this.bead[i * 4 + 1] = Math.cos(i * 1.7) * 1.2 + 1;
      this.bead[i * 4 + 2] = -i * 0.17;
      this.bead[i * 4 + 3] = 1;
    }
  }

  private finishDrop() {
    const next = this.beadNext;
    const hooks = this.beadHooks;
    this.beadNext = null;
    this.beadHooks = null;
    this.beadN = 0;
    if (next) this.apply(next, next.weekKm, next.dayKm);
    hooks?.onDone?.();
  }

  ripple(amp = 1) {
    this.shared.uRipT.value = 0;
    this.shared.uRipA.value = amp;
    this.recoil[1] -= 0.5 * amp;
  }

  /* ------------------------------------------------------------ gestures -- */

  grab() {
    this.grabbing = true;
    this.omega.set(0, 0, 0);
  }

  /** Rotation by a pointer movement in CSS pixels. Coiled at 0 km, free once the day is done. */
  dragBy(dx: number, dy: number, dt: number) {
    const tension = 1 - this.cur[CH.day];
    this.homePose(this.q1);
    this.restoring(this.q1, this.t1);
    const stretch = this.t1.length();
    const give = (1 - 0.35 * this.cur[CH.fog]) / (1 + tension * tension * stretch * 1.15);
    const s = (Math.PI / Math.max(180, this.w)) * 1.25 * give;
    const ax = dy * s;
    const ay = dx * s;
    this.spinWorld(ax, ay, 0);
    if (dt > 0) {
      const k = 1 - Math.exp(-dt * 22);
      this.omega.x += (ax / dt - this.omega.x) * k;
      this.omega.y += (ay / dt - this.omega.y) * k;
    }
  }

  release() {
    this.grabbing = false;
    this.omega.clampLength(0, 16);
  }

  setParallax(x: number, y: number) {
    this.parallax[2] = THREE.MathUtils.clamp(x, -1, 1);
    this.parallax[3] = THREE.MathUtils.clamp(y, -1, 1);
  }

  /** CSS pixel position inside the canvas → nearest rung, or -1 if nothing is close. */
  pickRung(x: number, y: number): number {
    let best = -1;
    let dist = 46;
    for (let i = 0; i < this.rungCount; i++) {
      rungPoint((i + 0.5) / this.rungCount, this.curve, this.t1).applyMatrix4(this.core.matrixWorld);
      const z = this.t1.z;
      this.t1.project(this.camera);
      const px = (this.t1.x * 0.5 + 0.5) * this.w;
      const py = (-this.t1.y * 0.5 + 0.5) * this.h;
      const d = Math.hypot(px - x, py - y) - z * 0.6;
      if (d < dist) {
        dist = d;
        best = i;
      }
    }
    return best;
  }

  /** Melts a clear aperture under the finger. Pass null to let it freeze again. */
  melt(at: { x: number; y: number } | null) {
    this.tgt[CH.melt] = at ? 1 : 0;
    if (!at) return;
    this.t1.set((at.x / this.w) * 2 - 1, -(at.y / this.h) * 2 + 1, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    const k = -this.camera.position.z / this.t1.z;
    this.t2.copy(this.camera.position).addScaledVector(this.t1, k);
    this.m4.copy(this.core.matrixWorld).invert();
    this.shared.uMeltP.value.copy(this.t2.applyMatrix4(this.m4));
  }

  /* ---------------------------------------------------------------- tick -- */

  private homePose(out: THREE.Quaternion) {
    const t = this.time;
    const s = this.cur[CH.season];
    const mac = this.cur[CH.macro];
    const still = this.reduced ? 0.25 : 1;
    this.e1.set(
      -0.46 - 0.42 * s + 0.12 * mac + Math.sin(t * 0.31) * 0.055 * still - this.parallax[1] * 0.2,
      0.4 - 0.12 * s + Math.sin(t * 0.23 + 1.1) * 0.12 * still + this.parallax[0] * 0.28,
      -0.07 + Math.sin(t * 0.17) * 0.03 * still,
    );
    return out.setFromEuler(this.e1);
  }

  /** Rotation vector that would bring the current pose back to `home`. */
  private restoring(home: THREE.Quaternion, out: THREE.Vector3) {
    this.q2.copy(this.q).invert().premultiply(home);
    if (this.q2.w < 0) this.q2.set(-this.q2.x, -this.q2.y, -this.q2.z, -this.q2.w);
    const a = 2 * Math.acos(Math.min(1, this.q2.w));
    const s = Math.sqrt(Math.max(1e-9, 1 - this.q2.w * this.q2.w));
    return out.set(this.q2.x / s, this.q2.y / s, this.q2.z / s).multiplyScalar(a);
  }

  private spinWorld(x: number, y: number, z: number) {
    const a = Math.hypot(x, y, z);
    if (a < 1e-7) return;
    this.t3.set(x / a, y / a, z / a);
    this.q2.setFromAxisAngle(this.t3, a);
    this.q.premultiply(this.q2).normalize();
  }

  step(dtIn: number) {
    if (!this.supported) return;
    const dt = Math.min(0.05, dtIn);
    this.time += dt;
    const { cur, tgt, shared: sh, u } = this;
    for (let i = 0; i < N_CH; i++) cur[i] += (tgt[i] - cur[i]) * (1 - Math.exp(-RATE[i] * dt));
    this.parallax[0] += (this.parallax[2] - this.parallax[0]) * (1 - Math.exp(-4 * dt));
    this.parallax[1] += (this.parallax[3] - this.parallax[1]) * (1 - Math.exp(-4 * dt));
    this.entry[0] *= Math.exp(-2.1 * dt);

    /* orientation: torsion spring towards the resting pose, looser as the day fills up */
    const free = cur[CH.day];
    const tension = 1 - free;
    this.homePose(this.q1);
    if (!this.grabbing) {
      this.restoring(this.q1, this.t1);
      const k = 0.5 + 24 * tension * tension;
      const c = 0.42 + 4.4 * tension + 2.4 * cur[CH.fog] + 1.2 * cur[CH.cocoon];
      this.omega.addScaledVector(this.t1, k * dt);
      this.omega.multiplyScalar(Math.exp(-c * dt));
      this.spinWorld(this.omega.x * dt, this.omega.y * dt, this.omega.z * dt);
    }
    const speed = this.omega.length();
    tgt[CH.spin] = THREE.MathUtils.clamp((speed - 2.4) / 7, 0, 1);

    /* recoil and mitosis are real springs */
    this.recoil[1] += (-this.recoil[0] * 190 - this.recoil[1] * 13) * dt;
    this.recoil[0] += this.recoil[1] * dt;
    this.bud[1] += ((this.budTarget() - this.bud[0]) * 34 - this.bud[1] * 6.2) * dt;
    this.bud[0] += this.bud[1] * dt;

    const breath = Math.sin(this.time * 0.6283);
    const still = this.reduced ? 0.3 : 1;
    sh.uTime.value = this.time;
    sh.uBreath.value = breath * still;
    sh.uFront.value = frontFor(cur[CH.week]);
    sh.uFillW.value = cur[CH.week];
    sh.uFillD.value = cur[CH.day];
    sh.uTurns.value = cur[CH.turns];
    /* a closed helix may screw on forever; an open one only sways, so the rails keep their place */
    const closed = cur[CH.week] > 0.985 ? 1 : 0;
    if (closed) this.screw += dt * still * 0.16 * (1 - 0.7 * cur[CH.cocoon]);
    else {
      this.screw = this.screw % (Math.PI * 2);
      this.screw *= Math.exp(-1.4 * dt);
    }
    sh.uPhase.value = this.screw + 0.16 * Math.sin(this.time * 0.37) * still * (1 - 0.6 * cur[CH.fog]);
    sh.uPact.value = cur[CH.pact];
    sh.uLead.value = cur[CH.lead];
    sh.uHyrox.value = cur[CH.hyrox];
    sh.uRipT.value += dt;
    sh.uMelt.value = cur[CH.melt];
    sh.uFog.value = cur[CH.fog];
    sh.uVeil.value = Math.max(cur[CH.veil], cur[CH.cocoon] * 0.3);
    sh.uWet.value = cur[CH.wet];
    sh.uSpin.value = cur[CH.spin];
    sh.uPacer.value = cur[CH.pacer];
    sh.uDusk.value = cur[CH.dusk] * (0.72 + 0.28 * Math.sin(this.time * 1.1));
    sh.uGlow.value = cur[CH.glow];
    sh.uRise.value = cur[CH.rise];
    sh.uSeason.value = cur[CH.season];
    sh.uSeis.value = cur[CH.seis];
    // one base pair per step: the pulse walks around at the target cadence
    sh.uBeat.value += (dt * (this.state?.cadence ?? 170)) / 60 / (this.rungCount / 3);
    if (cur[CH.seis] > 0.4 && sh.uRipT.value > 1.7) this.ripple(0.55);

    this.curve.front = sh.uFront.value;
    this.curve.turns = sh.uTurns.value;
    this.curve.phase = sh.uPhase.value;
    this.curve.breath = sh.uBreath.value;
    this.curve.time = this.time;
    this.curve.pact = sh.uPact.value;
    this.curve.lead = sh.uLead.value;

    for (let i = 0; i < this.rungCount; i++) {
      this.rungCur[i] += (this.rungTgt[i] - this.rungCur[i]) * (1 - Math.exp(-5.2 * dt));
      this.rungAttr.setY(i, this.rungCur[i]);
    }
    this.rungAttr.needsUpdate = true;

    u.bud.value = THREE.MathUtils.clamp(this.bud[0], 0, 1.15);
    u.wrap.value = cur[CH.cocoon];
    u.speed.value = cur[CH.speed] * (1 - cur[CH.season]);
    u.warm.value = cur[CH.warm];
    u.gFront.value = cur[CH.gFront];
    u.gTurns.value = cur[CH.gTurns];

    /* placement */
    const ent = this.entry[0];
    const scale = (1 + this.recoil[0] * 0.35) * (1 - 0.16 * ent) * (1 - 0.46 * cur[CH.season]);
    this.core.scale.setScalar(scale);
    this.core.position.z = -0.5 * cur[CH.season];
    this.genome.quaternion.copy(this.q);
    if (ent > 0.002) {
      this.q2.setFromAxisAngle(this.t3.set(0.2, 1, 0).normalize(), -1.1 * ent);
      this.genome.quaternion.premultiply(this.q2);
    }
    this.genome.position.y = Math.sin(this.time * 0.52) * 0.09 * still;
    this.genome.updateMatrixWorld(true);

    this.t1.set(0, 0, 1).applyQuaternion(this.genome.quaternion);
    u.gAlpha.value = cur[CH.gAlpha] * THREE.MathUtils.clamp(0.3 + 1.3 * Math.hypot(this.t1.x, this.t1.y) - 0.42, 0.14, 1) * (1 - cur[CH.season]) * (1 - cur[CH.hyrox]);
    u.shift.value.set(this.parallax[0] * 0.05, -this.parallax[1] * 0.05);
    u.strength.value = (1 - 0.35 * cur[CH.macro]) * (1 - 0.5 * ent) * (1 + 0.06 * breath);

    this.m.cocoon.visible = cur[CH.cocoon] > 0.01;
    this.m.stream.visible = u.speed.value > 0.03;
    this.m.pearl.visible = u.bud.value > 0.02;
    const gv = u.gAlpha.value > 0.02;
    this.m.ghostA.visible = this.m.ghostB.visible = gv;
    this.m.pearl.position.set(0.1, 0.1, 0.4 + 1.25 * cur[CH.rise]);

    this.moveBeads(dt);
    this.moveAnchors(dt);
    this.placeCamera();
  }

  private moveBeads(dt: number) {
    const b = this.bead;
    let any = false;
    for (let i = 0; i < MAX_BEADS; i++) {
      let s = 0;
      if (i < this.beadN && b[i * 4 + 3] > 0) {
        any = true;
        const t = (b[i * 4 + 2] += dt / BEAD_TIME);
        const front = THREE.MathUtils.clamp(this.cur[CH.week] + 0.004, 0.004, 0.996);
        strandPoint(front, 0, this.curve, this.t1).applyMatrix4(this.core.matrixWorld);
        if (t >= 1) {
          b[i * 4 + 3] = 0;
          this.beadLanded++;
          this.ripple(0.9);
          const next = this.beadNext;
          if (next) {
            const k = this.beadLanded / this.beadN;
            this.apply(
              next,
              this.beadFrom[0] + (next.weekKm - this.beadFrom[0]) * k,
              this.beadFrom[1] + (next.dayKm - this.beadFrom[1]) * k,
            );
          }
          this.beadHooks?.onLand?.(this.beadLanded - 1, this.beadN);
        } else if (t > 0) {
          const ease = t * t * (3 - 2 * t);
          const y0 = this.look.y + 10.5;
          this.t2.set(
            b[i * 4] + (this.t1.x - b[i * 4]) * ease,
            y0 + (this.t1.y - y0) * t * t,
            b[i * 4 + 1] + 2.5 + (this.t1.z - b[i * 4 + 1] - 2.5) * ease,
          );
          s = Math.min(1, t * 5);
          this.q1.identity();
          this.t3.set(s * (1 - 0.16 * t), s * (1 + 0.42 * t), s * (1 - 0.16 * t));
          this.m4.compose(this.t2, this.q1, this.t3);
          this.beads.setMatrixAt(i, this.m4);
        }
      }
      if (s === 0) {
        this.m4.makeScale(0, 0, 0);
        this.beads.setMatrixAt(i, this.m4);
      }
    }
    this.beads.visible = any;
    this.beads.instanceMatrix.needsUpdate = any;
    if (this.beadNext && this.beadN > 0 && this.beadLanded >= this.beadN) this.finishDrop();
  }

  private moveAnchors(dt: number) {
    const a = this.anchorY;
    const hide = Math.max(this.cur[CH.hyrox], this.cur[CH.season]);
    for (let i = 0; i < MAX_ANCHORS; i++) {
      const s = this.anchors[i];
      s.visible = i < this.anchorN;
      if (!s.visible) continue;
      if (a[i * 2] > 0 || a[i * 2 + 1] !== 0) {
        a[i * 2 + 1] -= 46 * dt;
        a[i * 2] += a[i * 2 + 1] * dt;
        if (a[i * 2] <= 0) {
          a[i * 2] = 0;
          const v = -a[i * 2 + 1];
          if (v > 9) {
            this.ripple(1.1);
            this.onThud?.();
          }
          a[i * 2 + 1] = v > 3 ? v * 0.24 : 0;
        }
      }
      const x = (i - (this.anchorN - 1) / 2) * 0.95;
      s.position.set(x, -(1.485 * SCALE) - Math.abs(x) * -0.06 + a[i * 2], 0);
      s.scale.setScalar(1 - hide);
    }
  }

  private placeCamera() {
    const cam = this.camera;
    const { cur } = this;
    const aspect = this.h > 0 ? this.w / this.h : 1;
    cam.aspect = aspect;
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const reach = (this.mode === 'hero' ? 1.63 : 1.78) * SCALE;
    let dist = reach / (half * Math.min(1, aspect));
    const mac = cur[CH.macro];
    this.look.set(0, 0, 0);
    if (mac > 0.001) {
      // macro: the arc of today's goal, starting at 6 o'clock
      const s = this.state;
      const uDay = s ? cur[CH.week] + (s.dayGoal / Math.max(1, s.weekGoal)) * 0.18 : 0.1;
      rungPoint(THREE.MathUtils.clamp(uDay, 0.07, 0.95), this.curve, this.t1).applyMatrix4(this.core.matrixWorld);
      this.look.copy(this.t1).multiplyScalar(mac * 0.94);
      dist *= 1 - 0.56 * mac;
    }
    cam.position.set(this.look.x + this.parallax[0] * 1.5, this.look.y - this.parallax[1] * 1.2 + 0.4, dist);
    cam.lookAt(this.look);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }

  render() {
    if (!this.supported || this.lost || this.w < 2 || this.h < 2) return;
    this.castShadow();
    this.renderer.render(this.scene, this.camera);
  }

  private castShadow() {
    const { renderer: r, rt, blur } = this;
    this.shadowRoot.matrix.copy(this.core.matrixWorld);
    this.shadowRoot.matrixWorldNeedsUpdate = true;
    const pass = (from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, x: number, y: number) => {
      blur.uniforms.uMap.value = from.texture;
      (blur.uniforms.uDir.value as THREE.Vector2).set(x, y);
      blur.uniformsNeedUpdate = true;
      r.setRenderTarget(to);
      r.render(this.blurScene, this.shadowCam);
    };
    r.setRenderTarget(rt[0]);
    r.render(this.shadowScene, this.shadowCam);
    pass(rt[0], rt[1], 1.1 / 256, 0);
    pass(rt[1], rt[0], 0, 1.1 / 256);
    pass(rt[0], rt[2], 1.5 / 96, 0);
    pass(rt[2], rt[3], 0, 1.5 / 96);
    this.u.soft.value = rt[3].texture;
    r.setRenderTarget(null);
  }

  /* ---------------------------------------------------------------- loop -- */

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const ms = this.last ? now - this.last : 16;
    this.last = now;
    // step the resolution down on slow GPUs, and back up once there is room
    if (ms > 24 && ms < 120) {
      this.slow++;
      this.fast = 0;
    } else if (ms < 18) {
      this.fast++;
      if (this.slow > 0) this.slow -= 0.5;
    }
    if (this.slow > 26 && this.dprCap > 1.2) {
      this.slow = 0;
      this.dprCap = Math.max(1.2, this.dprCap - 0.3);
      this.resize();
    } else if (this.fast > 900 && this.dprCap < 2) {
      this.fast = 0;
      this.dprCap = Math.min(2, this.dprCap + 0.2);
      this.resize();
    }
    this.step(ms / 1000);
    this.render();
    this.onFrame?.();
  };

  start() {
    if (!this.supported || this.raf) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  get running() {
    return this.raf !== 0;
  }

  attach(host: HTMLElement, mode: 'hero' | 'studio') {
    this.mode = mode;
    this.host = host;
    host.appendChild(this.canvas);
    if (!this.supported) return;
    this.ro?.disconnect();
    this.ro = new ResizeObserver(() => {
      this.resize();
      if (!this.raf) {
        this.step(0);
        this.render();
      }
    });
    this.ro.observe(host);
    this.resize();
  }

  detach(host: HTMLElement) {
    if (this.host !== host) return;
    this.ro?.disconnect();
    this.ro = null;
    this.host = null;
    this.canvas.remove();
  }

  resize(w?: number, h?: number, dpr?: number) {
    if (!this.supported) return;
    const nw = w ?? this.host?.clientWidth ?? this.w;
    const nh = h ?? this.host?.clientHeight ?? this.h;
    const nd = dpr ?? Math.min(window.devicePixelRatio || 1, 2, this.dprCap);
    if (nw < 2 || nh < 2) return;
    if (nw === this.w && nh === this.h && nd === this.dpr) return;
    this.w = nw;
    this.h = nh;
    this.dpr = nd;
    this.renderer.setPixelRatio(nd);
    this.renderer.setSize(nw, nh, false);
    this.placeCamera();
  }

  /* ------------------------------------------------------- still pictures -- */

  /** Renders the current pose into a 2D canvas of any size. */
  snapshot(w: number, h: number, zoom = 1): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    if (!this.supported) return out;
    const { w: ow, h: oh, dpr: od, mode } = this;
    this.mode = 'hero';
    this.resize(w, h, 1);
    this.placeCamera();
    if (zoom !== 1) {
      this.camera.zoom = zoom;
      this.camera.updateProjectionMatrix();
    }
    this.render();
    out.getContext('2d')!.drawImage(this.canvas, 0, 0, w, h);
    this.camera.zoom = 1;
    this.mode = mode;
    this.resize(ow, oh, od);
    this.placeCamera();
    this.render();
    return out;
  }

  /** Draws a magnified view of one rung. Call inside the frame, before the next render. */
  loupe(ctx: CanvasRenderingContext2D, rung: number, size: number, zoom: number) {
    if (!this.supported || this.w < 2) return;
    rungPoint((rung + 0.5) / this.rungCount, this.curve, this.t1).applyMatrix4(this.core.matrixWorld).project(this.camera);
    const cx = (this.t1.x * 0.5 + 0.5) * this.w;
    const cy = (-this.t1.y * 0.5 + 0.5) * this.h;
    const min = Math.min(this.w, this.h);
    const vw = this.w / zoom;
    const vh = this.h / zoom;
    this.camera.setViewOffset(this.w, this.h, cx - vw / 2, cy - vh / 2, vw, vh);
    this.render();
    this.camera.clearViewOffset();
    const k = this.canvas.width / this.w;
    const src = min * k;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(this.canvas, (this.canvas.width - src) / 2, (this.canvas.height - src) / 2, src, src, 0, 0, size, size);
    this.render();
  }

  /** Compiles the rarely used parts ahead of time, so the first Pact or cocoon does not stutter. */
  prewarm() {
    if (!this.supported || this.lost) return;
    const { m } = this;
    const list = [m.cocoon, m.stream, m.pearl, m.ghostA, m.ghostB, this.beads, ...this.anchors];
    const was = list.map((o) => o.visible);
    list.forEach((o) => (o.visible = true));
    this.renderer.setViewport(0, 0, 4, 4);
    this.render();
    this.renderer.setViewport(0, 0, this.w, this.h);
    list.forEach((o, i) => (o.visible = was[i]));
  }

  dispose() {
    this.stop();
    this.ro?.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.canvas.remove();
    if (!this.supported) return;
    this.trash.forEach((t) => t.dispose());
    this.beads.dispose();
    this.envTarget?.dispose();
    this.scene.environment = null;
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /** Turns the sculpture by an angle in radians (keyboard and buttons). */
  nudge(x: number, y: number) {
    this.omega.x += x * 6;
    this.omega.y += y * 6;
  }

  /** Projected screen position of rung i in CSS pixels. */
  rungScreen(i: number, out: { x: number; y: number }) {
    rungPoint((i + 0.5) / this.rungCount, this.curve, this.t1).applyMatrix4(this.core.matrixWorld).project(this.camera);
    out.x = (this.t1.x * 0.5 + 0.5) * this.w;
    out.y = (-this.t1.y * 0.5 + 0.5) * this.h;
    return out;
  }

  get rungs() {
    return this.rungCount;
  }

  /** Numbers for tests. */
  debug() {
    return {
      geometries: this.renderer?.info.memory.geometries ?? 0,
      textures: this.renderer?.info.memory.textures ?? 0,
      programs: this.renderer?.info.programs?.length ?? 0,
      week: this.cur[CH.week],
      day: this.cur[CH.day],
      omega: this.omega.length(),
      scale: this.core.scale.x,
      matcha: PALETTE.matcha.getHexString(),
    };
  }
}
