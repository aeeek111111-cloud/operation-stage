/* Kristallglas auf Weiß. Echte Transmission braucht einen undurchsichtigen Hintergrund, unsere Bühne ist aber durchsichtig.
   Darum rechnet dieser Shader selbst, was Glas auf Weiß ausmacht: dunkle Kanten durch Brechung, scharfe Studiolichter, ein Hauch Farbzerlegung. */
import { FrontSide, NormalBlending, ShaderMaterial, type Side } from 'three';

const VERT = `varying vec3 vN; varying vec3 vP; varying vec3 vL;
void main(){ vec4 p = modelViewMatrix * vec4(position,1.); vP = p.xyz; vL = position; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }`;
const FRAG = `precision highp float; varying vec3 vN; varying vec3 vP; varying vec3 vL; uniform vec2 uLicht; uniform float uKraft;
float kasten(vec3 r, vec3 d, float a, float b){ return smoothstep(a, b, dot(r, normalize(d))); }
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(-vP); if (dot(n, v) < 0.) n = -n;
  float nv = clamp(dot(n, v), 0., 1.); float rand = pow(1. - nv, 1.7); vec3 r = reflect(-v, n);
  vec3 l = vec3(uLicht.x, uLicht.y, 0.);
  float s1 = kasten(r, vec3(-.55, .78, .45) + l, .90, .955); float s2 = kasten(r, vec3(.86, .30, .42) + l, .955, .985); float s3 = kasten(r, vec3(-.9, -.1, .35) + l, .93, .97) * .7; float s4 = kasten(r, vec3(.15, -.9, .5) + l, .9, .97) * .45;
  float glanz = clamp(s1 + s2 + s3 + s4, 0., 1.);
  // Brechung: am Rand biegt sich das Bild, dort sieht man die dunkle Umgebung des Studios
  float band = smoothstep(.07, .5, rand) * (1. - .55 * smoothstep(.62, 1., rand)); float tief = .5 + .5 * sin(r.y * 5. + r.x * 3.2);
  vec3 kante = mix(vec3(.50, .52, .58), vec3(.07, .08, .10), tief);
  vec3 farbe = mix(vec3(.90, .915, .94), kante, band); farbe += vec3(-.05, .0, .08) * smoothstep(.3, .75, rand) * n.x + vec3(.05, .01, -.03) * smoothstep(.3, .75, rand) * n.y;
  float a = .10 + .62 * band + .14 * smoothstep(.75, 1., rand);
  farbe = mix(farbe, vec3(1.), glanz); a = clamp(max(a, glanz * .96), 0., 1.) * uKraft;
  gl_FragColor = vec4(farbe, a);
}`;
export function glas(side: Side = FrontSide, kraft = 1): ShaderMaterial {
  return new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uLicht: { value: { x: 0, y: 0 } }, uKraft: { value: kraft } }, transparent: true, depthWrite: false, side, blending: NormalBlending, toneMapped: false });
}
