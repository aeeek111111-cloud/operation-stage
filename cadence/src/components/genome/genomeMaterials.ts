/**
 * AVRAN Living Genome – materials and studio light.
 *
 * All glass is MeshPhysicalMaterial. `onBeforeCompile` only adds what the stock shader cannot do:
 * placing vertices on the genome curve, depth of colour at the glass edge, fog, veil, droplets,
 * synapse pulses and the hairline dispersion while spinning.
 */
import * as THREE from 'three';
import { CURVE_GLSL, SCALE, SEASON_WEEKS, TOPO_TIERS } from './genomeGeometry';

type U<T> = { value: T };
export type SharedUniforms = ReturnType<typeof createShared>;

const lin = (hex: number) => new THREE.Color(hex);

export const PALETTE = {
  matcha: lin(0x68b984),
  emerald: lin(0x2d6a4f),
  champagne: lin(0xc8a97e),
  ivory: lin(0xfbf9f4),
  obsidian: lin(0x161618),
} as const;

export const RANK_METAL = {
  bronze: { color: 0xb59b76, rough: 0.28 },
  silver: { color: 0xa8acb2, rough: 0.2 },
  gold: { color: 0xc8a97e, rough: 0.18 },
  platinum: { color: 0xdce4ec, rough: 0.14 },
  titan: { color: 0x8f8d86, rough: 0.3 },
  obsidian: { color: 0x232327, rough: 0.16 },
  apex: { color: 0xb9c6dc, rough: 0.08 },
} as const;
export type RankId = keyof typeof RANK_METAL;

export function createShared(rungTex: THREE.DataTexture) {
  const f = (value: number): U<number> => ({ value });
  return {
    uTime: f(0),
    uFront: f(-0.11),
    uTurns: f(0),
    uPhase: f(0),
    uBreath: f(0),
    uPact: f(0),
    uLead: f(1),
    uHyrox: f(0),
    uRipT: f(9),
    uRipA: f(0),
    uMelt: f(0),
    uMeltP: { value: new THREE.Vector3(0, 0, 99) } as U<THREE.Vector3>,
    uFillW: f(0),
    uFillD: f(0),
    uFog: f(0),
    uVeil: f(0),
    uWet: f(0),
    uSpin: f(0),
    uPacer: f(0),
    uDusk: f(0),
    uGlow: f(0),
    uBeat: f(0),
    uRise: f(0),
    uSeason: f(0),
    uSeis: f(0),
    uRungs: f(42),
    uDayZoom: f(0),
    uRungTex: { value: rungTex } as U<THREE.DataTexture>,
  };
}

const NOISE_GLSL = /* glsl */ `
float gHash(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float gNoise(vec3 x){
  vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(gHash(i),gHash(i+vec3(1,0,0)),f.x),mix(gHash(i+vec3(0,1,0)),gHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(gHash(i+vec3(0,0,1)),gHash(i+vec3(1,0,1)),f.x),mix(gHash(i+vec3(0,1,1)),gHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`;

type Patch = {
  uniforms: Record<string, U<unknown>>;
  vertexHead: string;
  /** must define `vec3 gp` (position) and `vec3 gn` (normal) */
  vertex: string;
  fragmentHead?: string;
  color?: string;
  rough?: string;
  normal?: string;
  metal?: string;
  emissive?: string;
  transmission?: string;
  out?: string;
  key: string;
};

function patch(m: THREE.MeshPhysicalMaterial, p: Patch): THREE.MeshPhysicalMaterial {
  m.customProgramCacheKey = () => p.key;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, p.uniforms);
    sh.vertexShader =
      CURVE_GLSL +
      p.vertexHead +
      sh.vertexShader
        .replace('#include <beginnormal_vertex>', `vec3 gp; vec3 gn;\n${p.vertex}\nvec3 objectNormal=gn;`)
        .replace('#include <begin_vertex>', 'vec3 transformed=gp;');
    let fs = sh.fragmentShader;
    const after = (chunk: string, code?: string) => {
      if (code) fs = fs.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
    };
    after('color_fragment', p.color);
    after('roughnessmap_fragment', p.rough);
    after('metalnessmap_fragment', p.metal);
    after('normal_fragment_begin', p.normal);
    after('emissivemap_fragment', p.emissive);
    if (p.transmission)
      fs = fs.replace(
        '#include <transmission_fragment>',
        THREE.ShaderChunk.transmission_fragment.replace('vec3 pos = vWorldPosition;', `${p.transmission}\nvec3 pos = vWorldPosition;`),
      );
    if (p.out) fs = fs.replace('#include <opaque_fragment>', `${p.out}\n#include <opaque_fragment>`);
    sh.fragmentShader = `#define G_TAU 6.283185307179586\n${NOISE_GLSL}${p.fragmentHead ?? ''}\n${fs}`;
  };
  return m;
}

/* ------------------------------------------------------------ strand glass -- */

const GLASS_FRAG_HEAD = /* glsl */ `
uniform float uTime,uFog,uVeil,uWet,uSpin,uPacer,uDusk,uGlow,uHyrox,uMelt,uFront,uStrand,uPact,uRungs,uFillW;
uniform vec3 uMeltP,uSmoke;
uniform sampler2D uRungTex;
varying float vU,vV;
varying vec3 vGP;
float gClear;
/* the coffee stake: espresso swirling into the glass around 6 o'clock */
float gBrew(float u,float v,float t){
  float d=min(u,1.0-u);
  float n=gNoise(vec3(u*46.0-t*0.16,v*3.0+t*0.05,t*0.07))*0.65+gNoise(vec3(u*120.0+t*0.1,v*7.0,3.0))*0.35;
  return smoothstep(0.17,0.015,d+0.11*(n-0.5));
}
/* condensation: rounded droplets as a height field */
float gDrops(vec2 p){
  vec2 i=floor(p),f=fract(p)-0.5; float h=0.0;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 o=vec2(float(x),float(y)); vec3 s=vec3(i+o,uStrand*7.0);
    vec2 c=o+vec2(gHash(s),gHash(s+3.1))*0.7-0.35-f; float r=0.12+0.26*gHash(s+7.7);
    float d=dot(c,c)/(r*r); if(d<1.0&&gHash(s+9.3)<uWet) h=max(h,sqrt(1.0-d)*r);
  }
  return h;
}
`;

/** Tube radius of the weekly and the daily strand. */
export const STRAND_RAD = [0.08 * SCALE, 0.05 * SCALE] as const;

export function strandGlass(strand: 0 | 1, shared: SharedUniforms): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.92,
    ior: 1.48,
    thickness: 1.2,
    roughness: 0.07,
    metalness: 0.02,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    attenuationColor: PALETTE.matcha,
    attenuationDistance: 2.2,
    dispersion: 0.4,
    envMapIntensity: 1.9,
  });
  return patch(m, {
    key: 'genome-glass',
    uniforms: {
      ...shared,
      uStrand: { value: strand },
      uRad: { value: STRAND_RAD[strand] },
      uSmoke: { value: lin(0x3c4644) },
    },
    vertexHead: 'uniform float uStrand,uRad;varying float vU,vV;varying vec3 vGP;\n',
    vertex: /* glsl */ `
      gSkin(position.x,position.y,uStrand,uRad,gp,gn);
      vU=position.x; vV=position.y; vGP=gp;`,
    fragmentHead: GLASS_FRAG_HEAD,
    color: /* glsl */ `
      gClear=uMelt*exp(-dot(vGP-uMeltP,vGP-uMeltP)*0.35);
      float smoke=uPact*uStrand;
      diffuseColor.rgb=mix(vec3(0.945,0.99,0.955),uSmoke,smoke*0.9);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.93,0.95,0.93),max(uFog,uVeil)*0.6);`,
    rough: /* glsl */ `
      float haze=uFog*(0.34+0.3*gNoise(vGP*1.1))+uVeil*0.36;
      float match=texture2D(uRungTex,vec2(vU,0.5)).b;
      float wave=0.5+0.5*cos(vU*G_TAU*16.0-uTime*1.4);
      haze+=uPacer*(1.0-match)*(0.16+0.34*wave);
      roughnessFactor=clamp(roughnessFactor+haze*(1.0-gClear),0.03,0.82);`,
    normal: /* glsl */ `
      if(uHyrox>0.01){
        vec3 fnx=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        normal=normalize(mix(normal,fnx,uHyrox*0.92)); nonPerturbedNormal=normal;
      }
      if(uWet>0.01){
        vec2 q=vec2(vU*(uStrand>0.5?70.0:64.0),vV*6.0);
        float h=gDrops(q); vec2 g=vec2(dFdx(h),dFdy(h));
        normal=normalize(normal-vec3(g*3.2,0.0)); nonPerturbedNormal=normal;
      }`,
    transmission: /* glsl */ `
      float brew=uPact*gBrew(vU,vV,uTime);
      float nv=saturate(dot(normal,normalize(vViewPosition)));
      float rim=pow(1.0-max(nv,0.13),1.75);
      float st=floor(min(vU,0.9999)*8.0);
      float done=uHyrox*clamp(uFillW*8.0-st,0.0,1.0);
      material.thickness=thickness*(0.10+2.5*rim+uGlow*0.15+done*1.5+uHyrox*0.16);
      material.transmission=transmission*(1.0-0.42*max(uVeil,uFog*0.85)*(1.0-gClear));
      material.attenuationColor=mix(mix(attenuationColor,vec3(0.05,0.06,0.055),smoke*0.8),vec3(0.13,0.045,0.018),brew*0.92);
      material.thickness+=thickness*(brew*0.9+smoke*1.6);
      material.dispersion=dispersion+uSpin*14.0;`,
    emissive: /* glsl */ `
      float crest=pow(0.5+0.5*cos(vU*G_TAU*16.0-uTime*1.4),10.0);
      totalEmissiveRadiance+=vec3(0.78,0.9,0.78)*crest*uPacer*(0.1+0.5*texture2D(uRungTex,vec2(vU,0.5)).b);`,
    out: /* glsl */ `
      float edge=pow(1.0-saturate(dot(normal,normalize(vViewPosition))),3.4);
      float hue=dot(normal,vec3(0.6,0.5,0.2))*3.0+vU*6.0;
      vec3 spectral=mix(mix(vec3(0.86,0.66,0.40),vec3(0.36,0.74,0.52),smoothstep(-0.6,0.5,sin(hue))),vec3(0.95,0.92,0.9),smoothstep(0.35,1.0,sin(hue*1.7+1.0)));
      outgoingLight+=(spectral-outgoingLight*0.4)*edge*min(uSpin,1.0)*0.6;
      float ember=smoothstep(-0.15,0.95,dot(normal,vec3(0.62,0.70,0.0)));
      outgoingLight=mix(outgoingLight,vec3(0.95,0.55,0.24),clamp(edge*ember*uDusk*0.9,0.0,0.42));
      outgoingLight+=vec3(0.55,0.86,0.66)*edge*uGlow*0.28;`,
  });
}

/* --------------------------------------------------------- liquid inside -- */

/** The matcha (weekly) and pearl-jade (daily) liquid that fills the empty glass up to the front. */
export function liquidCore(strand: 0 | 1, shared: SharedUniforms): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0,
    clearcoat: 0.4,
    clearcoatRoughness: 0.15,
    envMapIntensity: 0.6,
  });
  return patch(m, {
    key: 'genome-liquid',
    uniforms: {
      ...shared,
      uStrand: { value: strand },
      uRad: { value: STRAND_RAD[strand] * (strand ? 0.56 : 0.62) },
      uA: { value: strand ? lin(0xd3e4d4) : lin(0x55a06f) },
      uB: { value: strand ? lin(0x86b596) : lin(0x1a4733) },
    },
    vertexHead: 'uniform float uStrand,uRad;varying float vU,vV;varying vec3 vGP;varying float vTip;\n',
    vertex: /* glsl */ `
      float fill=mix(uFillW,uFillD,uStrand);
      float lim=clamp(fill,0.0,1.0);
      float uu=position.x*max(lim,0.0001);
      float tip=min((lim-uu)/0.011,uu/0.008);
      float cap=lim>0.998?1.0:sqrt(clamp(tip*(2.0-min(tip,1.0)),0.0,1.0));
      float on=smoothstep(0.0,0.004,lim)*cap*(1.0-uHyrox)*(1.0-uStrand*uPact);
      gTube(uu,position.y,uStrand,uRad*on*(1.0+0.04*sin(uu*60.0-uTime*1.3)),gp,gn);
      vU=uu; vV=position.y; vGP=gp; vTip=smoothstep(0.03,0.0,lim-uu)*step(lim,0.998);`,
    fragmentHead: 'uniform vec3 uA,uB;uniform float uTime,uBeat,uGlow,uStrand,uPact;varying float vU,vV,vTip;varying vec3 vGP;\n',
    color: /* glsl */ `
      float marble=gNoise(vec3(vU*34.0-uTime*0.12,vV*3.0,uTime*0.08))*0.6+gNoise(vec3(vU*90.0,vV*6.0,uTime*0.1+4.0))*0.4;
      float lit=0.5+0.5*normalize(vNormal).y;
      diffuseColor.rgb=mix(uB,uA,clamp(lit*0.75+marble*0.45-0.12,0.0,1.0));
      float cd=min(vU,1.0-vU),cn=gNoise(vec3(vU*46.0-uTime*0.16,vV*3.0+uTime*0.05,uTime*0.07));
      float brew=uPact*smoothstep(0.17,0.015,cd+0.11*(cn-0.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(0.045,0.018,0.009),vec3(0.50,0.31,0.16),pow(cn,4.0)),brew);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.92,0.97,0.9),vTip*0.7);`,
    emissive: /* glsl */ `
      float run=exp(-pow((fract(vU*3.0-uBeat)-0.5)*7.0,2.0));
      totalEmissiveRadiance+=diffuseColor.rgb*(0.04+0.08*uStrand+0.3*run+0.3*uGlow)+vec3(0.8,0.95,0.82)*vTip*0.2;`,
  });
}

/* ----------------------------------------------------------------- rungs -- */

export function rungCrystal(shared: SharedUniforms): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1,
  });
  return patch(m, {
    key: 'genome-rung',
    uniforms: { ...shared },
    vertexHead: 'attribute vec4 aRung;varying vec3 vR;varying float vKind,vPulse,vSeed;varying vec3 vGP;\n',
    vertex: /* glsl */ `
      vec3 A=gStrand(aRung.x,0.0),B=gStrand(aRung.x,1.0);
      vec3 ax=B-A; float len=length(ax); ax/=len;
      float da=0.066*${SCALE.toFixed(1)},db=0.036*${SCALE.toFixed(1)};
      float f=clamp(aRung.y,0.0,1.0)*(1.0-smoothstep(0.0,0.6,uHyrox));
      float y=position.y+0.5;
      vec3 X=normalize(cross(ax,normalize(gCenter(min(aRung.x+0.004,1.0))-gCenter(max(aRung.x-0.004,0.0)))));
      vec3 Z=cross(X,ax);
      float pr=step(2.5,aRung.z);
      float waist=1.0-0.42*exp(-pow((y-0.5)/0.10,2.0))*(1.0-pr)+pr*0.5*exp(-pow((y-0.5)/0.2,2.0));
      float rad=0.041*${SCALE.toFixed(1)}*waist*smoothstep(0.0,0.14,f)*(42.0/max(uRungs,42.0)*0.4+0.6);
      gp=A+ax*(da+y*f*max(len-da-db,0.0))+(X*position.x+Z*position.z)*rad;
      gn=normalize(X*normal.x+Z*normal.z+ax*normal.y);
      vR=vec3(aRung.x,y,f); vKind=aRung.z; vSeed=aRung.w; vGP=gp;
      vPulse=exp(-pow((fract(aRung.x*3.0-uBeat+y*0.05)-0.5)*9.0,2.0))*f;`,
    fragmentHead: 'uniform float uTime,uGlow,uFog,uVeil;varying vec3 vR,vGP;varying float vKind,vPulse,vSeed;\n',
    color: /* glsl */ `
      float k1=step(0.5,vKind)*step(vKind,1.5),k2=step(1.5,vKind)*step(vKind,2.5),k3=step(2.5,vKind),k0=1.0-k1-k2-k3;
      vec3 cStd=mix(vec3(0.020,0.135,0.068),vec3(0.115,0.44,0.225),smoothstep(0.0,1.0,vR.y));
      vec3 cNight=mix(vec3(0.014,0.020,0.019),vec3(0.06,0.085,0.078),vR.y);
      vec3 cFrost=vec3(0.70,0.80,0.82);
      vec3 cGold=mix(vec3(0.56,0.41,0.24),vec3(0.80,0.64,0.43),vR.y);
      diffuseColor.rgb=cStd*k0+cNight*k1+cFrost*k2+cGold*k3;`,
    rough: /* glsl */ `
      roughnessFactor=mix(roughnessFactor,0.62+0.3*gNoise(vGP*9.0),k2);
      roughnessFactor=mix(roughnessFactor,0.05,k1); roughnessFactor=mix(roughnessFactor,0.2,k3); roughnessFactor+=0.4*max(uFog,uVeil);`,
    metal: 'metalnessFactor=mix(metalnessFactor,0.92,k3);',
    normal: `if(k2>0.5){ normal=normalize(normal+(vec3(gNoise(vGP*14.0),gNoise(vGP*14.0+5.0),gNoise(vGP*14.0+9.0))-0.5)*0.5); }`,
    emissive: /* glsl */ `
      float nvr=saturate(dot(normal,normalize(vViewPosition)));
      vec3 film=0.5+0.5*cos(G_TAU*(vec3(0.0,0.12,0.26)+nvr*1.2+vSeed));
      float spark=pow(gNoise(vGP*5.0+uTime*0.35),6.0);
      totalEmissiveRadiance+=vec3(0.16,0.46,0.27)*k0*(0.04+0.55*vPulse+0.4*uGlow+0.3*pow(1.0-nvr,2.0));
      totalEmissiveRadiance+=vec3(0.16,0.34,0.27)*k1*(0.05+1.1*vPulse+0.5*pow(1.0-nvr,3.0));
      totalEmissiveRadiance+=vec3(0.5,0.6,0.62)*k2*(0.12+0.5*vPulse);
      totalEmissiveRadiance+=(vec3(0.5,0.37,0.2)*0.4*vPulse+film*vec3(0.30,0.25,0.17)*pow(1.0-nvr,1.8)+vec3(1.0,0.9,0.7)*spark*0.35)*k3;`,
  });
}

/** Frosted glass pearls for open kilometres. */
export function bubbleGlass(shared: SharedUniforms): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.9,
    thickness: 0.36,
    ior: 1.4,
    roughness: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    attenuationColor: PALETTE.matcha,
    attenuationDistance: 1.1,
    envMapIntensity: 1.5,
  });
  return patch(m, {
    key: 'genome-bubble',
    uniforms: { ...shared },
    vertexHead: 'attribute vec4 aRung;\n',
    vertex: /* glsl */ `
      vec3 A=gStrand(aRung.x,0.0),B=gStrand(aRung.x,1.0);
      vec3 c=mix(A,B,0.5+0.12*sin(aRung.w*40.0+uTime*0.31));
      c+=normalize(cross(B-A,c))*0.2*sin(aRung.w*70.0+uTime*0.42);
      float s=(0.027+0.019*fract(aRung.w*9.7))*${SCALE.toFixed(1)}*(1.0+0.14*sin(uTime*0.63+aRung.w*20.0));
      s*=1.0-smoothstep(0.0,0.5,aRung.y); s*=1.0-smoothstep(0.0,0.5,uHyrox);
      gp=c+position*s; gn=normal;`,
    transmission: /* glsl */ `
      float nvb=saturate(dot(normal,normalize(vViewPosition)));
      material.thickness=thickness*(0.12+2.0*pow(1.0-max(nvb,0.16),2.4));`,
  });
}

/* --------------------------------------------------------------- collars -- */

export function rankMetal(shared: SharedUniforms): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: RANK_METAL.bronze.color,
    roughness: RANK_METAL.bronze.rough,
    metalness: 1,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.92,
  });
  return patch(m, {
    key: 'genome-metal',
    uniforms: { ...shared },
    vertexHead: 'attribute vec4 aCollar;varying float vA;\n',
    vertex: /* glsl */ `
      float cu=aCollar.x,cs=aCollar.y;
      vec3 c,t;
      c=gStrand(cu,cs); t=normalize(gStrand(min(cu+0.002,1.0),cs)-gStrand(max(cu-0.002,0.0),cs));
      if(cu<0.001) t=normalize(gStrand(0.002,cs)-gStrand(0.998,cs));
      vec3 ref=abs(t.z)>0.9?vec3(0.0,1.0,0.0):vec3(0.0,0.0,1.0);
      vec3 nx=normalize(cross(t,ref)),ny=cross(t,nx);
      float a=position.x*G_TAU,b=position.y*G_TAU;
      vec3 rd=nx*cos(a)+ny*sin(a);
      float R=aCollar.z*${SCALE.toFixed(1)}*(1.0+cs*uPact*0.62),r=aCollar.w*${SCALE.toFixed(1)};
      float hide=1.0-smoothstep(0.0,0.4,uHyrox);
      vec3 pr=rd*cos(b)+t*sin(b)*1.9;
      gp=c+(rd*R+pr*r)*mix(0.0001,1.0,hide);
      gn=normalize(rd*cos(b)+t*sin(b)/1.9); vA=position.x;`,
    fragmentHead: 'varying float vA;\n',
    rough: 'roughnessFactor+=0.06*sin(vA*900.0)*0.5;',
  });
}

/* ------------------------------------------------------------------ topo -- */

const TOPO_R = 0.5 * SCALE;
const TOPO_GLSL = /* glsl */ `
float tRad(float a,float k){
  float q=k/${TOPO_TIERS.toFixed(1)};
  float base=mix(1.0,0.13,pow(q,0.82));
  float n=sin(a*2.0+1.3+k*0.35)*0.11+sin(a*3.0-0.7+k*0.5)*0.075+sin(a*5.0+2.1-k*0.25)*0.04;
  return base*(1.0+n*(0.35+1.0*q));
}
vec2 tOff(float k){ return vec2(sin(k*1.1+0.4),cos(k*0.9+0.2))*0.022*k; }
float tUp(float k){ return k<0.5?1.0:smoothstep((k-1.0)/${(TOPO_TIERS - 1).toFixed(1)},k/${(TOPO_TIERS - 1).toFixed(1)},uRise*1.02+0.0001)*step(0.0005,uRise); }
`;

export function topoGlass(shared: SharedUniforms): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.5,
  });
  return patch(m, {
    key: 'genome-topo',
    uniforms: { ...shared },
    vertexHead: `attribute float aTier;varying float vTier,vRise,vRr,vAng;varying vec3 vTP;\n${TOPO_GLSL}`,
    vertex: /* glsl */ `
      float k=aTier,up=tUp(k);
      float a=atan(position.y,position.x+1e-5),r=length(position.xy);
      float R=tRad(a,k)*${TOPO_R.toFixed(3)}*mix(0.55,1.0,up)*step(0.001,up);
      float th=k<0.5?0.10:0.30;
      float z0=k<0.5?0.0:0.10+0.30*(k-1.0);
      z0*=mix(0.0,1.0,up);
      vec2 xy=normalize(position.xy+vec2(1e-5))*r*R+tOff(k)*${TOPO_R.toFixed(3)}*up;
      float rr=length(xy)/${TOPO_R.toFixed(3)};
      float wave=uRipA*exp(-uRipT*1.5)*sin(rr*13.0-uRipT*8.5)*exp(-pow(rr*1.4-uRipT*1.1,2.0)*3.0);
      wave+=uSeis*0.35*sin(rr*16.0-uTime*5.0)*exp(-rr*1.2);
      wave+=0.03*sin(rr*9.0-uTime*0.9)*(1.0-uRise);
      gp=vec3(xy,z0+position.z*th*up+wave*(0.28+0.12*k)-0.2*${SCALE.toFixed(1)}*uRise);
      gn=normalize(vec3(normal.xy,normal.z+1e-4));
      gn=normalize(gn+vec3(normalize(position.xy+1e-5)*r*0.42*step(0.9,position.z),0.0));
      gn=normalize(gn+vec3(normalize(xy+1e-5)*wave*-1.1*cos(rr*13.0-uRipT*8.5),0.0));
      gp*=1.0-0.14*uHyrox; vTier=k; vRise=up; vRr=r; vAng=a; vTP=vec3(xy,position.z);`,
    fragmentHead: `varying float vTier,vRise,vRr,vAng;varying vec3 vTP;uniform float uTime,uGlow,uFog,uVeil,uRise;${TOPO_GLSL}`,
    color: /* glsl */ `
      float q=vTier/${(TOPO_TIERS - 1).toFixed(1)};
      vec3 lo=vec3(0.42,0.64,0.49),mi=vec3(0.115,0.36,0.205),hi=vec3(0.020,0.112,0.062);
      vec3 tc=q<0.5?mix(lo,mi,q*2.0):mix(mi,hi,(q-0.5)*2.0);
      vec3 mirror=vec3(0.66,0.78,0.70);
      diffuseColor.rgb=mix(tc,mirror,step(vTier,0.5)*(1.0-0.55*uRise));
      /* contact shadow of the next slab */
      vec2 no=tOff(vTier+1.0)*${TOPO_R.toFixed(3)};
      vec2 d=vTP.xy-no; float na=atan(d.y,d.x+1e-5);
      float nr=tRad(na,vTier+1.0)*${TOPO_R.toFixed(3)};
      float nu=tUp(vTier+1.0);
      float gap=(length(d)-nr)/${TOPO_R.toFixed(3)};
      float ao=nu*step(vTier,${(TOPO_TIERS - 1.5).toFixed(1)})*smoothstep(0.13,0.0,gap)*step(0.5,vTP.z);
      diffuseColor.rgb*=1.0-0.46*ao;`,
    rough: 'roughnessFactor=mix(roughnessFactor,0.045,step(vTier,0.5))+0.35*max(uFog,uVeil);',
    metal: 'metalnessFactor=0.5*step(vTier,0.5)*(1.0-0.8*uRise);',
    emissive: /* glsl */ `
      float side=1.0-step(0.9,vTP.z);
      totalEmissiveRadiance+=diffuseColor.rgb*(0.03+0.22*side+0.35*uGlow)*step(0.5,vTier);
      totalEmissiveRadiance+=vec3(0.72,0.9,0.76)*smoothstep(0.955,0.985,vRr)*0.16*step(0.5,vTier);`,
  });
}

/* ---------------------------------------------------------------- season -- */

export function seasonCrystal(shared: SharedUniforms): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1,
  });
  const n = SEASON_WEEKS * 7;
  return patch(m, {
    key: 'genome-season',
    uniforms: { ...shared },
    vertexHead: 'attribute vec4 aTick;varying float vKm,vMorph,vH;\n',
    vertex: /* glsl */ `
      float i=aTick.x,km=aTick.z;
      float mo=clamp(uSeason*1.8-0.8*i/${n.toFixed(1)},0.0,1.0); mo=mo*mo*(3.0-2.0*mo);
      /* halo: hair ticks pointing outwards */
      float a=-0.25*G_TAU-(i+0.5)/${n.toFixed(1)}*G_TAU;
      vec3 er=vec3(cos(a),sin(a),0.0),et=vec3(-sin(a),cos(a),0.0);
      float gapw=step(0.5,mod(i,7.0));
      float L=0.022+0.04*km+0.014*(1.0-gapw);
      vec3 p0=er*(1.585+position.y*L)+et*position.x*0.0036-vec3(0,0,1)*position.z*0.0036;
      vec3 n0=et*normal.x+er*normal.y-vec3(0,0,1)*normal.z;
      /* season: a spiral of standing crystals, height = kilometres of the day */
      float tt=(i+0.5)/${n.toFixed(1)};
      float b=0.25*G_TAU+tt*G_TAU*3.0,R=0.80+tt*0.78;
      vec3 c1=vec3(cos(b)*R,sin(b)*R,0.0);
      float h=0.035+0.34*km;
      float w1=0.040+0.016*km;
      vec3 p1=c1+vec3(position.x*w1,-position.z*w1,(position.y-0.1)*h);
      vec3 n1=vec3(normal.x,-normal.z,normal.y);
      gp=mix(p0,p1,mo)*${SCALE.toFixed(1)}; gn=normalize(mix(n0,n1,mo));
      vKm=km; vMorph=mo; vH=position.y;`,
    fragmentHead: 'varying float vKm,vMorph,vH;uniform float uGlow;\n',
    color: /* glsl */ `
      vec3 empty=mix(vec3(0.62,0.60,0.55),vec3(0.80,0.82,0.77),vMorph);
      vec3 full=mix(mix(vec3(0.16,0.42,0.27),vec3(0.05,0.23,0.13),vMorph),vec3(0.28,0.66,0.42),vH);
      diffuseColor.rgb=mix(empty,full,smoothstep(0.01,0.12,vKm));`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*(0.1+0.3*vMorph*vKm);',
  });
}

/* ------------------------------------------------------- beads, pearl, etc -- */

export function beadGlass(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xbfe8cd,
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transmission: 0.55,
    thickness: 0.7,
    ior: 1.48,
    attenuationColor: PALETTE.matcha,
    attenuationDistance: 0.9,
    envMapIntensity: 1.2,
  });
}

export function anchorStone(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0x1b1b1e,
    roughness: 0.62,
    metalness: 0.05,
    clearcoat: 0.18,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.75,
  });
}

/** Milestone pearl: two metaballs along one axis. uBud 0 = calm core, 1 = released pearl. */
export function pearlMaterial(shared: SharedUniforms, bud: U<number>): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    iridescence: 0.5,
    iridescenceIOR: 1.35,
    envMapIntensity: 1.25,
  });
  return patch(m, {
    key: 'genome-pearl',
    uniforms: { ...shared, uBud: bud },
    vertexHead: 'uniform float uBud;varying float vS;\n' + /* glsl */ `
      float budR(float s,float d,float r1,float r2){
        float f1=r1*r1-s*s,f2=r2*r2-(s-d)*(s-d);
        float k=0.16*(1.0-smoothstep(0.72,1.0,uBud));
        float m=log(exp(f1/max(k,0.004)*0.6)+exp(f2/max(k,0.004)*0.6))*max(k,0.004)/0.6;
        return sqrt(max(m-k*0.35*step(0.01,k),0.0));
      }
    `,
    vertex: /* glsl */ `
      float r1=0.22,r2=0.46*smoothstep(0.02,0.8,uBud)+0.001;
      float d=uBud*1.95;
      float s0=-r1,s1=max(r1,d+r2);
      float s=mix(s0,s1,position.x);
      float a=position.y*G_TAU;
      float rr=budR(s,d,r1,r2),rp=budR(s+0.01,d,r1,r2),rm=budR(s-0.01,d,r1,r2);
      vec3 rd=vec3(cos(a),sin(a),0.0);
      gp=rd*rr+vec3(0.0,0.0,s);
      gn=normalize(rd-vec3(0.0,0.0,1.0)*(rp-rm)/0.02);
      vS=clamp(s/max(d,0.01),0.0,1.0);`,
    fragmentHead: 'varying float vS;\n',
    color: 'diffuseColor.rgb=mix(vec3(0.03,0.16,0.09),vec3(0.62,0.44,0.25),smoothstep(0.3,0.8,vS));',
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*0.1;',
  });
}

/* ------------------------------------------------------- unlit overlays -- */

const overlay = (o: {
  shared: SharedUniforms;
  uniforms?: Record<string, U<unknown>>;
  vertex: string;
  fragment: string;
  depthTest?: boolean;
  side?: THREE.Side;
}) =>
  new THREE.ShaderMaterial({
    uniforms: { ...o.shared, ...o.uniforms },
    vertexShader: CURVE_GLSL + o.vertex,
    fragmentShader: `#define G_TAU 6.283185307179586\n${NOISE_GLSL}${o.fragment}\n`,
    transparent: true,
    depthWrite: false,
    depthTest: o.depthTest ?? true,
    side: o.side ?? THREE.FrontSide,
    toneMapped: false,
  });

/** Frosted shadow helix of last week, behind the main torus. */
export function ghostMaterial(strand: 0 | 1, shared: SharedUniforms, ghost: { front: U<number>; turns: U<number>; alpha: U<number> }) {
  // Own front/turns: the uniforms of the shared curve are replaced by last week's values.
  return overlay({
    shared: { ...shared, uFront: ghost.front, uTurns: ghost.turns },
    uniforms: { uStrand: { value: strand }, uAlpha: ghost.alpha },
    vertex: /* glsl */ `
      uniform float uStrand;varying vec3 vN,vV3;varying float vU;
      void main(){
        vec3 p,n; gTube(position.x,position.y,uStrand,mix(0.075,0.045,uStrand)*${SCALE.toFixed(1)},p,n);
        p.z-=0.4*${SCALE.toFixed(1)}; p*=1.02;
        vec4 mv=modelViewMatrix*vec4(p,1.0); vN=normalMatrix*n; vV3=-mv.xyz; vU=position.x;
        gl_Position=projectionMatrix*mv;
      }`,
    fragment: /* glsl */ `
      uniform float uAlpha,uFront;varying vec3 vN,vV3;varying float vU;
      void main(){
        float f=1.0-clamp(dot(normalize(vN),normalize(vV3)),0.0,1.0);
        float done=1.0-smoothstep(uFront-0.02,uFront+0.02,vU);
        vec3 c=mix(vec3(0.60,0.60,0.56),vec3(0.36,0.52,0.43),done);
        gl_FragColor=vec4(c,(0.03+0.34*f*f*f)*uAlpha*(0.4+0.6*done));
      }`,
  });
}

/** Aerodynamic light arcs. */
export function streamMaterial(shared: SharedUniforms, speed: U<number>) {
  return overlay({
    shared,
    uniforms: { uSpeed: speed },
    side: THREE.DoubleSide,
    vertex: /* glsl */ `
      attribute vec4 aArc;varying float vT,vK;uniform float uSpeed;
      void main(){
        float a=-0.25*G_TAU-(aArc.z+position.x*aArc.w+uTime*0.012)*G_TAU;
        vec3 er=vec3(cos(a),sin(a),0.0);
        vec3 c=er*aArc.x; c.z+=aArc.y+0.05*sin(position.x*3.14159);
        float b=position.y*G_TAU; float r=0.0045*sin(position.x*3.14159);
        vec3 p=(c+(er*cos(b)+vec3(0,0,1)*sin(b))*r)*${SCALE.toFixed(1)};
        vT=position.x; vK=aArc.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
      }`,
    fragment: /* glsl */ `
      varying float vT,vK;uniform float uTime,uSpeed;
      void main(){
        float head=fract(uTime*(0.10+0.16*uSpeed)+vK*3.7);
        float d=head*1.5-0.25-vT; float tail=smoothstep(0.42,0.0,d)*step(0.0,d);
        gl_FragColor=vec4(mix(vec3(0.42,0.68,0.52),vec3(0.80,0.68,0.50),vT),tail*0.62*uSpeed*sin(vT*3.14159));
      }`,
  });
}

/** Translucent silk cocoon that protects a rest day. uWrap sweeps it closed. */
export function cocoonMaterial(shared: SharedUniforms, wrap: U<number>) {
  return overlay({
    shared,
    uniforms: { uWrap: wrap },
    side: THREE.DoubleSide,
    vertex: /* glsl */ `
      varying vec3 vN,vV3;varying float vU,vV;
      void main(){
        float a=-0.25*G_TAU-position.x*G_TAU,b=position.y*G_TAU;
        vec3 er=vec3(cos(a),sin(a),0.0); vec3 d=er*cos(b)+vec3(0,0,1)*sin(b);
        float r=0.43*(1.0+0.05*sin(position.x*G_TAU*5.0+b)+0.012*uBreath);
        vec3 p=(er+d*r)*${SCALE.toFixed(1)};
        vec4 mv=modelViewMatrix*vec4(p,1.0); vN=normalMatrix*d; vV3=-mv.xyz; vU=position.x; vV=position.y;
        gl_Position=projectionMatrix*mv;
      }`,
    fragment: /* glsl */ `
      varying vec3 vN,vV3;varying float vU,vV;uniform float uWrap,uTime;
      void main(){
        vec3 n=normalize(vN),v=normalize(vV3);
        float f=1.0-abs(dot(n,v));
        float th=sin((vV*7.0+vU*46.0)*G_TAU)*0.5+0.5, th2=sin((vV*7.0-vU*58.0)*G_TAU)*0.5+0.5;
        float silk=0.75+0.25*smoothstep(0.55,1.0,max(th,th2));
        float spec=pow(max(dot(reflect(-v,n),normalize(vec3(0.35,0.8,0.5))),0.0),18.0);
        float sweep=smoothstep(uWrap*1.12,uWrap*1.12-0.1,vU);
        vec3 c=mix(vec3(0.985,0.975,0.945),vec3(0.66,0.70,0.64),pow(f,1.7)*0.8)+spec*0.4;
        gl_FragColor=vec4(c,sweep*(0.34+0.5*pow(f,1.4)+spec*0.3)*silk);
      }`,
  });
}

/* ------------------------------------------------------- caustic + backdrop -- */

/**
 * Shadow pass: the strands projected along the light onto the card.
 * R = edge density (shadow), G = light focused by clear glass, B = light focused by matcha.
 */
export function shadowMaterial(strand: 0 | 1, shared: SharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uStrand: { value: strand }, uRad: { value: STRAND_RAD[strand] * 1.05 } },
    vertexShader: `${CURVE_GLSL}
      uniform float uStrand,uRad;varying vec3 vN;varying float vF;
      void main(){
        vec3 p,n; gSkin(position.x,position.y,uStrand,uRad,p,n);
        vec4 w=modelMatrix*vec4(p,1.0); vN=mat3(modelMatrix)*n;
        float d=w.z+${(SCALE * 1.3).toFixed(2)};
        vec2 s=w.xy+vec2(0.045,-0.165)*d;
        vF=1.0-smoothstep(-0.01,0.01,position.x-mix(uFillW,uFillD,uStrand));
        gl_Position=vec4(s/${(SCALE * 2.1).toFixed(2)},0.0,1.0);
      }`,
    fragmentShader: `varying vec3 vN;varying float vF;
      void main(){
        float z=clamp(normalize(vN).z,0.0,1.0);
        float edge=0.26+0.5*pow(1.0-z,1.2),f=pow(z,4.0)*0.9;
        gl_FragColor=vec4(edge,f*(1.0-vF),f*vF,1.0);
      }`,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendEquation: THREE.AddEquation,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
}

export function blurMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uDir: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy*2.0,0.0,1.0);}',
    fragmentShader: `uniform sampler2D uMap;uniform vec2 uDir;varying vec2 vUv;
      void main(){
        vec4 c=texture2D(uMap,vUv)*0.1964826;
        c+=(texture2D(uMap,vUv+uDir*1.4117647)+texture2D(uMap,vUv-uDir*1.4117647))*0.2969069;
        c+=(texture2D(uMap,vUv+uDir*3.2941176)+texture2D(uMap,vUv-uDir*3.2941176))*0.0944703;
        c+=(texture2D(uMap,vUv+uDir*5.1764706)+texture2D(uMap,vUv-uDir*5.1764706))*0.0103813;
        gl_FragColor=c;
      }`,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

/** The light pool on the card: soft shadow with caustic lines where the glass focuses the light. */
export function causticMaterial(
  shared: SharedUniforms,
  u: { strength: U<number>; warm: U<number>; shift: U<THREE.Vector2>; sharp: U<THREE.Texture | null>; soft: U<THREE.Texture | null> },
) {
  return overlay({
    shared,
    depthTest: false,
    uniforms: { uStrength: u.strength, uWarm: u.warm, uShift: u.shift, uSharp: u.sharp, uSoft: u.soft },
    vertex: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragment: /* glsl */ `
      uniform vec2 uShift;uniform float uStrength,uTime,uFillW,uWarm,uSeason,uRise;uniform sampler2D uSharp,uSoft;varying vec2 vP;
      void main(){
        vec2 p=vP/${SCALE.toFixed(1)};
        vec2 uv=(p-uShift)/4.2+0.5;
        vec4 so=texture2D(uSoft,uv),sh=texture2D(uSharp,uv);
        float n=gNoise(vec3(p*5.0,uTime*0.35))*0.6+gNoise(vec3(p*11.0+3.0,uTime*0.5))*0.4;
        vec2 c=p-vec2(0.05,-0.21)-uShift;
        float pool=exp(-dot(c,c)*1.5)*(0.13+0.1*uRise);
        float shade=so.r*0.85+sh.r*0.62+pool;
        float focus=smoothstep(0.30,0.85,n)*1.5+0.25;
        float clear=sh.g*focus,jade=sh.b*focus;
        float la=clamp(clear*1.05+jade*1.15,0.0,0.92);
        float g=clamp(so.b*1.5+0.25*uFillW,0.0,1.0);
        vec3 dark=mix(vec3(0.47,0.41,0.32),vec3(0.17,0.40,0.27),g*0.85);
        vec3 light=mix(vec3(1.0,0.99,0.955),vec3(0.72,0.95,0.79),clamp(jade/(clear+jade+0.02),0.0,1.0)*0.75)+vec3(0.03,0.0,-0.05)*uWarm;
        float a=0.42*(1.0-exp(-shade*1.15));
        a=mix(a,min(0.9,a*2.4),la);
        vec3 col=mix(dark,light,la);
        gl_FragColor=vec4(col,a*uStrength*(1.0-0.6*uSeason)*smoothstep(2.08,1.5,length(p)));
      }`,
  });
}

/**
 * What the glass refracts. The canvas itself stays transparent: this plane is drawn only into
 * three.js' transmission buffer, never on screen.
 */
export function backdropMaterial(on: U<number>, warm: U<number>) {
  return new THREE.ShaderMaterial({
    uniforms: { uOn: on, uWarm: warm },
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: 'varying vec2 vP;void main(){vP=position.xy*2.0;gl_Position=vec4(vP,0.9999,1.0);}',
    fragmentShader: /* glsl */ `
      uniform float uOn,uWarm;varying vec2 vP;
      void main(){
        if(uOn<0.5) discard;
        float r=length(vP*vec2(0.9,1.0));
        vec3 c=mix(vec3(1.0,0.985,0.945),vec3(0.80,0.775,0.70),smoothstep(0.15,1.35,r));
        c=mix(c,vec3(0.66,0.80,0.69),smoothstep(0.1,-1.1,vP.y)*0.34);
        c*=mix(vec3(1.0),vec3(1.01,0.985,0.945),uWarm);
        gl_FragColor=vec4(c,1.0);
      }`,
  });
}

/* ---------------------------------------------------------------- studio -- */

/**
 * Procedural photo studio: ivory softboxes overhead, a matcha bounce card below, black flags for
 * contrast and one crisp rim light whose direction follows the hour of the day.
 */
export function buildStudio(hour: number): { scene: THREE.Scene; dispose: () => void } {
  const scene = new THREE.Scene();
  const trash: { dispose: () => void }[] = [];
  const day = THREE.MathUtils.clamp((hour - 5) / 16, 0, 1);
  const evening = hour >= 18 || hour < 5 ? 1 : 0;

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(40, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      toneMapped: false,
      uniforms: { uE: { value: evening } },
      vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: /* glsl */ `
        varying vec3 vD;uniform float uE;
        void main(){
          float y=normalize(vD).y;
          vec3 top=mix(vec3(1.12,1.08,1.0),vec3(1.10,1.05,0.97),uE);
          vec3 mid=mix(vec3(0.62,0.625,0.575),vec3(0.61,0.60,0.55),uE);
          vec3 low=vec3(0.48,0.58,0.49);
          vec3 c=y>0.0?mix(mid,top,pow(y,0.7)):mix(mid,low,pow(-y,0.6));
          gl_FragColor=vec4(c,1.0);
        }`,
    }),
  );
  scene.add(dome);
  trash.push(dome.geometry, dome.material);

  const panel = (w: number, h: number, pos: [number, number, number], color: THREE.Color, power: number) => {
    const mat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false });
    const geo = new THREE.PlaneGeometry(w, h);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
    trash.push(geo, mat);
  };
  const ivory = new THREE.Color(1, 0.975, 0.92).lerp(new THREE.Color(1, 0.9, 0.76), evening * 0.22);
  panel(16, 9, [-4, 15, 6], ivory, 7.5);
  panel(7, 7, [9, 12, -5], ivory, 4.2);
  panel(2.0, 17, [-13, 3, 8], ivory, 42);
  panel(0.9, 12, [12.5, 1, 9], ivory, 26);
  panel(12, 3, [2, 5, 17], ivory, 1.9);
  panel(15, 11, [0, -13, 4], new THREE.Color(0.36, 0.74, 0.5), 0.85);
  // black flags next to the strips: they draw the dark edge that makes glass read as glass
  panel(2.2, 18, [-15.5, 2, 1.5], new THREE.Color(0.10, 0.16, 0.13), 1);
  panel(2.4, 16, [15, 1, 3], new THREE.Color(0.11, 0.17, 0.135), 1);
  panel(9, 1.8, [0, -3.6, -16], new THREE.Color(0.13, 0.20, 0.16), 1);
  const az = THREE.MathUtils.lerp(-1.15, 1.15, day);
  panel(2.2, 2.2, [Math.sin(az) * 15, 8.5, -Math.cos(az) * 11], evening ? new THREE.Color(1, 0.72, 0.42) : new THREE.Color(1, 0.95, 0.84), 34);

  return { scene, dispose: () => trash.forEach((t) => t.dispose()) };
}
