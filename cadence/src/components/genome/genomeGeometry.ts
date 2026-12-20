/**
 * AVRAN Living Genome – geometry.
 *
 * Everything hangs on one curve: two strands coiled around a torus, open ("unzipped") ahead of
 * the zip front and locked behind it. The curve exists twice: as GLSL (all meshes are placed on
 * the GPU, so a moving zip front costs no CPU work) and as a TypeScript mirror for hit-testing
 * and for the falling beads.
 */
import * as THREE from 'three';

/** Scene units per torus radius. 5 makes a glass thickness of 1.2 physically plausible. */
export const SCALE = 5;
/** 42 rungs / 6 turns = 7 base pairs per turn, close to the pitch-to-width ratio of real B-DNA. */
export const TURNS_ZIPPED = 6;
export const MAX_RUNGS = 84;
export const SEASON_WEEKS = 12;
export const TOPO_TIERS = 7;

export const RUNG_KINDS = ['standard', 'night', 'frost', 'pr'] as const;
export type RungKind = (typeof RUNG_KINDS)[number];

const ZIP_W = 0.026;

/* ------------------------------------------------------------------ GLSL -- */

/** Shared vertex code. Needs the uniforms declared here; see genomeEngine `shared`. */
export const CURVE_GLSL = /* glsl */ `
#define G_TAU 6.283185307179586
uniform float uTime,uFront,uTurns,uPhase,uBreath,uPact,uLead,uHyrox,uRipT,uRipA,uMelt,uFillW,uFillD,uBeat,uRungs,uSeason,uRise,uSeis;
uniform vec3 uMeltP;

float gZip(float u){ return 1.0/(1.0+exp(clamp((u-uFront)/${ZIP_W},-40.0,40.0))); }
float gSoft(float x){ return x>20.0 ? x : log(1.0+exp(max(x,-40.0))); }
float gZipInt(float u){ return u-${ZIP_W}*(gSoft((u-uFront)/${ZIP_W})-gSoft(-uFront/${ZIP_W})); }
float gSeam(float u){ return max(smoothstep(0.05,0.0,u),smoothstep(0.95,1.0,u)); }
float gLock(float u){ return max(gZip(u),gSeam(u)); }
/* ahead of the zip front both strands run as calm parallel rails, behind it they coil.
   The twist is anchored at the zip front, so a new turn winds the closed helix
   and never flips the open rails. */
float gPhase(float u){
  float z1=max(gZipInt(1.0),0.02);
  float tw=-uTurns*(z1-gZipInt(u))/z1;
  return G_TAU*tw+uPhase+0.15*sin(u*G_TAU*3.0+uTime*0.28)*(1.0-gLock(u));
}
float gSep(float u,float s){
  float open=mix(0.315,0.285,s)*(1.0+0.05*uBreath);
  float shut=mix(0.258,0.236,s)*(1.0+0.012*uBreath);
  return mix(open,shut,gLock(u));
}
vec3 gCenter(float u){ float a=-0.25*G_TAU-u*G_TAU; return vec3(cos(a),sin(a),0.0)*${SCALE.toFixed(1)}; }
vec3 gStrand(float u,float s){
  float a=-0.25*G_TAU-u*G_TAU;
  float ph=gPhase(u)+s*3.141592653589793;
  float r=gSep(u,s);
  vec3 p=vec3(cos(a),sin(a),0.0)*(1.0+r*cos(ph));
  p.z+=r*sin(ph);
  p.z+=uPact*0.11*uLead*mix(1.0,-1.0,s);
  p*=${SCALE.toFixed(1)};
  float m=uMelt*exp(-dot(p-uMeltP,p-uMeltP)*0.55);
  p+=normalize(p-uMeltP+vec3(0.0,0.0,0.001))*m*0.42;
  return p;
}
/* 8 keystone prisms, one per Hyrox station */
void gPrism(float u,float v,float s,out vec3 p,out vec3 n){
  float uu=min(u,0.99999)*8.0;
  float k=floor(uu),lu=uu-k;
  float a=-0.25*G_TAU-(k+0.5)/8.0*G_TAU;
  vec3 er=vec3(cos(a),sin(a),0.0),ez=vec3(0.0,0.0,1.0),et=vec3(sin(a),-cos(a),0.0);
  const float cap=0.07;
  float x=clamp((lu-cap)/(1.0-2.0*cap),0.0,1.0)-0.5;
  float grow=min(smoothstep(0.0,cap*0.92,lu),smoothstep(0.0,cap*0.92,1.0-lu));
  float th=v*G_TAU,sg=G_TAU/6.0;
  float m=mod(th+sg*0.5,sg)-sg*0.5;
  float rr=cos(sg*0.5)/cos(m);
  vec2 sz=mix(vec2(0.215,0.25),vec2(0.05,0.06),s);
  vec2 c=vec2(cos(th),sin(th))*rr*sz*grow;
  float wide=0.71*(1.0+c.x*0.95);
  p=(er*(1.01+c.x)+ez*c.y+et*x*wide)*${SCALE.toFixed(1)};
  float f=floor((th+sg*0.5)/sg)*sg;
  n=normalize(er*cos(f)/sz.x+ez*sin(f)/sz.y);
  if(lu<cap) n=-et; if(lu>1.0-cap) n=et;
}
/* one vertex of a strand tube: u along, v around */
void gTube(float u,float v,float s,float rad,out vec3 p,out vec3 n){
  const float e=0.0016;
  vec3 c=gStrand(u,s);
  vec3 t=normalize(gStrand(min(u+e,1.0),s)-gStrand(max(u-e,0.0),s));
  vec3 q=c-gCenter(u);
  vec3 nn=normalize(q-t*dot(q,t));
  vec3 bb=cross(t,nn);
  float th=v*G_TAU;
  vec3 d=nn*cos(th)+bb*sin(th);
  p=c+d*rad; n=d;
}
/* tube or prism, with the thickness the glass really has */
void gSkin(float u,float v,float s,float rad,out vec3 p,out vec3 n){
  float gr=rad*(1.0+s*uPact*0.62);
  gr*=1.0+0.035*sin(u*G_TAU*9.0+uTime*0.5+s*2.0)+0.02*uBreath;
  gTube(u,v,s,gr,p,n);
  if(uHyrox>0.001){
    vec3 hp,hn; gPrism(u,v,s,hp,hn);
    float d=clamp(uHyrox*1.6-0.6*fract(floor(min(u,0.99999)*8.0)*0.375),0.0,1.0); d=d*d*(3.0-2.0*d);
    p=mix(p,hp,d); n=normalize(mix(n,hn,d));
  }
}
`;

/* ------------------------------------------------------- TypeScript mirror -- */

export interface CurveState {
  front: number;
  turns: number;
  phase: number;
  breath: number;
  time: number;
  pact: number;
  lead: number;
}

const soft = (x: number) => (x > 20 ? x : Math.log(1 + Math.exp(Math.max(x, -40))));
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const zipInt = (u: number, front: number) =>
  u - ZIP_W * (soft((u - front) / ZIP_W) - soft(-front / ZIP_W));

/** Maps progress 0…1 to the zip-front position (slightly outside the curve at both ends). */
export const frontFor = (p: number) => -0.11 + 1.22 * Math.min(1, Math.max(0, p));
/** Whole number of helix turns, so the strands always meet again at 6 o'clock. */
export const turnsFor = (p: number) =>
  Math.round(TURNS_ZIPPED * Math.min(1, Math.max(0, p)));

/** Position on a strand (s = 0 weekly, 1 daily). Mirrors `gStrand` in CURVE_GLSL. */
export function strandPoint(u: number, s: 0 | 1, c: CurveState, out: THREE.Vector3): THREE.Vector3 {
  const a = -Math.PI / 2 - u * Math.PI * 2;
  const zip = 1 / (1 + Math.exp(Math.min(40, Math.max(-40, (u - c.front) / ZIP_W))));
  const lock = Math.max(zip, smooth(0.05, 0, u), smooth(0.95, 1, u));
  const z1 = Math.max(zipInt(1, c.front), 0.02);
  const twist = (-c.turns * (z1 - zipInt(u, c.front))) / z1;
  const ph = Math.PI * 2 * twist + c.phase + 0.15 * Math.sin(u * Math.PI * 6 + c.time * 0.28) * (1 - lock) + s * Math.PI;
  const open = (s ? 0.285 : 0.315) * (1 + 0.05 * c.breath);
  const shut = (s ? 0.236 : 0.258) * (1 + 0.012 * c.breath);
  const r = open + (shut - open) * lock;
  const k = 1 + r * Math.cos(ph);
  return out
    .set(Math.cos(a) * k, Math.sin(a) * k, r * Math.sin(ph) + c.pact * 0.11 * c.lead * (s ? -1 : 1))
    .multiplyScalar(SCALE);
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
/** Middle of rung `u`, between both strands. */
export function rungPoint(u: number, c: CurveState, out: THREE.Vector3): THREE.Vector3 {
  strandPoint(u, 0, c, tmpA);
  strandPoint(u, 1, c, tmpB);
  return out.copy(tmpA).add(tmpB).multiplyScalar(0.5);
}

/* ------------------------------------------------------------- mesh builders -- */

/** Parametric tube: position.x = u along the curve, position.y = v around it. */
export function strandGeometry(along: number, around: number): THREE.BufferGeometry {
  const pos = new Float32Array((along + 1) * (around + 1) * 3);
  const index: number[] = [];
  let o = 0;
  for (let i = 0; i <= along; i++)
    for (let j = 0; j <= around; j++) {
      pos[o++] = i / along;
      pos[o++] = j / around;
      pos[o++] = 0;
    }
  const row = around + 1;
  for (let i = 0; i < along; i++)
    for (let j = 0; j < around; j++) {
      const a = i * row + j;
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  g.setIndex(index);
  return g;
}

function instanced(base: THREE.BufferGeometry, count: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('normal', base.getAttribute('normal'));
  g.instanceCount = count;
  return g;
}

/** Faceted crystal rungs. aRung = (u, fill, kind, seed). */
export function rungGeometry(): THREE.InstancedBufferGeometry {
  // Six-sided bar with softened long edges: 12 sides, every other one pulled in slightly.
  const base = new THREE.CylinderGeometry(1, 1, 1, 12, 10, false).toNonIndexed();
  const p = base.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const a = Math.atan2(z, x);
    const seg = Math.PI / 3;
    const m = ((((a + seg / 2) % seg) + seg) % seg) - seg / 2;
    const k = (Math.cos(seg / 2) / Math.cos(m)) * 0.75 + 0.25;
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  base.computeVertexNormals();
  const g = instanced(base, MAX_RUNGS);
  g.setAttribute('aRung', new THREE.InstancedBufferAttribute(new Float32Array(MAX_RUNGS * 4), 4));
  return g;
}

/** Frosted micro-bubbles for the kilometres that are still open. Shares the rung attribute. */
export function bubbleGeometry(rungs: THREE.InstancedBufferGeometry): THREE.InstancedBufferGeometry {
  const g = instanced(new THREE.SphereGeometry(1, 30, 22), MAX_RUNGS);
  g.setAttribute('aRung', rungs.getAttribute('aRung'));
  return g;
}

/** Rank collars: the origin clasps at 6 o'clock and fine rings along the strand. aCollar = (u, strand, R, r). */
export function collarGeometry(): THREE.InstancedBufferGeometry {
  const spec = [
    [0.0, 0, 0.099, 0.02],
    [0.0, 1, 0.066, 0.016],
    [0.125, 0, 0.088, 0.0115],
    [0.25, 0, 0.088, 0.0115],
    [0.375, 0, 0.088, 0.0115],
    [0.5, 0, 0.088, 0.0115],
    [0.625, 0, 0.088, 0.0115],
    [0.75, 0, 0.088, 0.0115],
    [0.875, 0, 0.088, 0.0115],
  ];
  // Unit torus: position = (cos a, sin a, tube angle); the shader builds the ring from it.
  const major = 40;
  const minor = 10;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= major; i++)
    for (let j = 0; j <= minor; j++) pos.push(i / major, j / minor, 0);
  for (let i = 0; i < major; i++)
    for (let j = 0; j < minor; j++) {
      const a = i * (minor + 1) + j;
      idx.push(a, a + minor + 1, a + 1, a + 1, a + minor + 1, a + minor + 2);
    }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setIndex(idx);
  g.setAttribute('aCollar', new THREE.InstancedBufferAttribute(new Float32Array(spec.flat()), 4));
  g.instanceCount = spec.length;
  return g;
}

/** Season ticks / crystals: 12 weeks × 7 days. aTick = (index, week, km 0…1, seed). */
export function seasonGeometry(): THREE.InstancedBufferGeometry {
  const base = new THREE.CylinderGeometry(0.5, 1, 1, 6, 1, false).toNonIndexed();
  base.translate(0, 0.5, 0);
  base.computeVertexNormals();
  const n = SEASON_WEEKS * 7;
  const g = instanced(base, n);
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    a[i * 4] = i;
    a[i * 4 + 1] = Math.floor(i / 7);
    a[i * 4 + 3] = (Math.sin(i * 78.233) * 43758.5453) % 1;
  }
  g.setAttribute('aTick', new THREE.InstancedBufferAttribute(a, 4));
  return g;
}

/** Revier: stacked contour slabs. A unit disc with a rounded rim; the shader cuts the contour. */
export function topoGeometry(): THREE.InstancedBufferGeometry {
  const rings = [
    // [radius 0…1, height 0…1, normal tilt 0 = up, 1 = outward]
    [0.0, 1, 0],
    [0.35, 1, 0],
    [0.62, 1, 0],
    [0.82, 1, 0],
    [0.93, 1, 0.02],
    [0.968, 0.985, 0.3],
    [0.99, 0.9, 0.62],
    [1.0, 0.74, 0.95],
    [1.0, 0.26, 1],
    [0.99, 0.1, 1],
    [0.965, 0.0, 1],
  ];
  const seg = 96;
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (const [r, h, t] of rings)
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, h);
      const out = Math.sin((t * Math.PI) / 2);
      nor.push(Math.cos(a) * out, Math.sin(a) * out, Math.cos((t * Math.PI) / 2));
    }
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  const tier = new Float32Array(TOPO_TIERS);
  for (let i = 0; i < TOPO_TIERS; i++) tier[i] = i;
  g.setAttribute('aTier', new THREE.InstancedBufferAttribute(tier, 1));
  g.instanceCount = TOPO_TIERS;
  return g;
}

/** Thin arcs around the torus. position = (u, v); aArc = (radius, tilt, start, length). */
export function arcGeometry(): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  const base = strandGeometry(90, 5);
  g.setIndex(base.index);
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('normal', base.getAttribute('normal'));
  const arcs = [
    [1.44, 0.1, 0.02, 0.34],
    [1.5, -0.14, 0.3, 0.3],
    [1.46, 0.2, 0.56, 0.36],
    [1.53, -0.05, 0.78, 0.26],
    [1.42, -0.24, 0.12, 0.22],
  ];
  g.setAttribute('aArc', new THREE.InstancedBufferAttribute(new Float32Array(arcs.flat()), 4));
  g.instanceCount = arcs.length;
  return g;
}
