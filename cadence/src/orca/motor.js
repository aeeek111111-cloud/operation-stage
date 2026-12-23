/* Der Orca. Sein Bild ist das echte Logo, aufgespannt auf ein Gitter entlang seines Rückgrats.
   Beim Schwimmen folgt der Körper dem Weg des Kopfes. Die letzten Meter dieses Wegs SIND das Logo: Er rollt sich ein und liegt exakt richtig.
   Diese Funktion darf nichts von außen benutzen: Sie läuft als Text in einem eigenen Thread, damit das Intro nicht ruckelt, während die App lädt. */
export function orcaMotor(canvas, D, bild, opt) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.probe });
  if (!gl) return null;
  const { PI, sin, cos, min, max, hypot, floor, exp, abs } = Math;
  const klemm = (v, a = 0, b = 1) => min(b, max(a, v)); const mix = (a, b, t) => a + (b - a) * t;
  const weich = (a, b, v) => { const t = klemm((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const sanft = (a, b, v) => { const t = klemm((v - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
  let W = opt.w, H = opt.h, dpr = opt.dpr;
  const L = D.laenge, N = D.ruhe.length, R = D.ruhe, kurz = opt.art === 'kurz';

  /* ---- Weg: hinten (S < 0) die Anreise, vorn (0…L) die Form des Logos ---- */
  const ds = 10; const vor = []; {
    let [x, y] = R[N - 1]; const [bx, by] = R[N - 2]; let th = Math.atan2(by - y, bx - x);
    const teile = kurz ? [[4000, 1 / 362, 1 / 372]] : [[230, 1 / 362, 1 / 420], [1300, 1 / 420, 1 / 1500], [2300, 1 / 1500, -1 / 3600], [2600, -1 / 3600, 1 / 3000], [3600, 1 / 3000, 1 / 3000]];
    vor.push([x, y]); for (const [l, a, b] of teile) for (let s = 0; s < l; s += ds) { const k = mix(a, b, s / l); th -= k * ds / 2; x -= cos(th) * ds; y -= sin(th) * ds; th -= k * ds / 2; vor.push([x, y]); }
  }
  const ort = (S) => {
    if (S >= 0) { const f = (1 - min(S, L) / L) * (N - 1); const i = min(N - 2, floor(f)); const t = f - i; const e = S > L ? S - L : 0; return [mix(R[i][0], R[i + 1][0], t) + e * (R[0][0] - R[1][0]) / (L / (N - 1)), mix(R[i][1], R[i + 1][1], t) + e * (R[0][1] - R[1][1]) / (L / (N - 1))]; }
    const f = min(-S / ds, vor.length - 1.001); const i = floor(f); const t = f - i; return [mix(vor[i][0], vor[i + 1][0], t), mix(vor[i][1], vor[i + 1][1], t)];
  };
  const rahmen = (P) => P.map((p, i) => { const a = P[max(0, i - 1)], b = P[min(N - 1, i + 1)]; const x = a[0] - b[0], y = a[1] - b[1], l = hypot(x, y) || 1; return [p[0], p[1], x / l, y / l]; });
  const RR = rahmen(R);
  const lage = (F, u) => { const f = klemm(u) * (N - 1); const i = min(N - 2, floor(f)); const t = f - i; const a = F[i], b = F[i + 1]; let tx = mix(a[2], b[2], t), ty = mix(a[3], b[3], t); const l = hypot(tx, ty) || 1; return [mix(a[0], b[0], t), mix(a[1], b[1], t), tx / l, ty / l]; };
  /** Haltung: h = Weg des Kopfes, kraft = Schlag der Fluke, phase = Takt */
  const haltung = (h, kraft, phase) => {
    const P = []; for (let i = 0; i < N; i++) P.push(ort(h - (i / (N - 1)) * L));
    if (kraft > 0.0005) { const F = rahmen(P); for (let i = 0; i < N; i++) { const u = i / (N - 1); const a = kraft * L * (0.012 + 0.018 * (1 - u) * (1 - u) + 0.105 * u * u); const w = a * (sin(phase - u * 5.4) + 0.12 * sin(2 * phase - u * 7)); P[i][0] += -F[i][3] * w; P[i][1] += F[i][2] * w; } }
    return rahmen(P);
  };

  /* ---- Grafik ---- */
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); } return { p, u }; };
  // Lichtnetz wie am Boden eines Pools
  const NETZ = `float netz(vec2 u,float t){vec2 p=mod(u,6.28318)-250.;vec2 i=p;float c=1.;for(int n=0;n<4;n++){float s=t*(1.-3.5/float(n+1));i=p+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x));c+=1./length(vec2(p.x/(sin(i.x+s)/.005),p.y/(cos(i.y+s)/.005)));}c/=4.;c=1.17-pow(c,1.4);return clamp(pow(abs(c),8.),0.,1.);}`;
  // Orca
  const O = prog(`layout(location=0) in vec3 q;layout(location=1) in vec2 v;uniform vec4 n[${N}];uniform vec4 cam;uniform vec2 gr,off;uniform vec4 dreh;out vec2 uv,sp;
void main(){float f=clamp(q.z,0.,1.)*${(N - 1).toFixed(1)};int i=int(min(f,${(N - 2).toFixed(1)}));float t=f-float(i);vec4 a=n[i],b=n[i+1];vec2 d=normalize(mix(a.zw,b.zw,t)),p=mix(a.xy,b.xy,t);
vec2 o=q.xy-dreh.zw;o=vec2(o.x*dreh.x-o.y*dreh.y,o.x*dreh.y+o.y*dreh.x)+dreh.zw;vec2 w=p+d*o.x+vec2(-d.y,d.x)*o.y+off;sp=(w-cam.xy)*cam.z+gr*.5+vec2(0.,cam.w);uv=v;vec2 c=sp/gr*2.-1.;gl_Position=vec4(c.x,-c.y,0.,1.);}`,
  `uniform sampler2D T;uniform float pm,al,t,li,nebel,glz,mod_;uniform vec2 gr;in vec2 uv,sp;out vec4 o;${NETZ}
void main(){vec4 c=texture(T,uv);if(pm<.5)c.rgb*=c.a;if(c.a<.012)discard;if(mod_>.5){c.a=pow(max(0.,c.a-.05)/.95,1.15);o=vec4(vec3(.09,.10,.12)*c.a*al,c.a*al);return;}
float hell=0.;if(li>.01){hell=netz(sp*.026+vec2(3.,t*.35),t*.9+7.)*li;}float g=exp(-pow((sp.x+sp.y*.55-glz)/34.,2.));c.rgb+=c.a*(hell*vec3(.40,.43,.47)+g*vec3(.42,.44,.48));
c.rgb=mix(c.rgb,vec3(.925,.932,.95)*c.a,nebel);o=vec4(min(c.rgb,vec3(c.a)),c.a)*al;}`);
  // Wasser
  const B = prog('layout(location=0) in vec2 q;void main(){gl_Position=vec4(q,0.,1.);}',
  `uniform vec2 gr;uniform float t,li,al,dp;uniform vec2 zug;uniform vec4 ring[6];out vec4 o;${NETZ}
void main(){vec2 s=vec2(gl_FragCoord.x,gr.y*dp-gl_FragCoord.y)/dp;vec3 c=mix(vec3(.985,.985,.990),vec3(.958,.960,.972),smoothstep(.15,1.05,length((s-gr*vec2(.5,.44))/max(gr.x*1.25,gr.y*.78))));vec2 v=vec2(0.);float r=0.;
for(int i=0;i<6;i++){if(ring[i].w<=.001)continue;vec2 d=s-ring[i].xy;float l=length(d)+.01,x=(l-ring[i].z)/(9.+ring[i].z*.05);float w=exp(-x*x*.5)*ring[i].w;r+=w*sin(x*2.1+.6);v+=d/l*w*14.*cos(x*2.1);}
if(li>.01){float k=netz((s+v+zug)*.021,t*.62+3.);c-=li*(.060*(1.-k)*vec3(1.,.93,.80));c+=li*.075*k;}c+=r*vec3(.085,.088,.095);o=vec4(clamp(c,0.,1.),1.)*al;}`);
  // Luftblasen aus Glas
  const L_ = prog(`layout(location=0) in vec4 q;uniform vec2 gr;uniform float dp;out float a;void main(){vec2 c=q.xy/gr*2.-1.;gl_Position=vec4(c.x,-c.y,0.,1.);gl_PointSize=q.z*2.*dp;a=q.w;}`,
  `in float a;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;float k=smoothstep(1.,.86,r);float rand=smoothstep(.55,.97,r);float l=smoothstep(.34,.0,length(p-vec2(-.36,-.42)));float u=smoothstep(.5,.0,length(p-vec2(.34,.5)))*.5;
float d=(rand*.40+.05)*k*a;o=vec4(vec3(.16,.17,.20)*d,d);float h=(l*.95+u)*k*a;o=vec4(o.rgb*(1.-h)+h,o.a*(1.-h)+h);}`);

  const AW = D.gross[0], AH = D.gross[1];
  const roh = (b, T) => { const s = atob(b); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new T(a.buffer); };
  const uvVon = (l) => { const u = l.u, r = l.r; return (x, y) => [(u[0] + ((x - r[0]) / (r[2] - r[0])) * u[2]) / AW, (u[1] + ((y - r[1]) / (r[3] - r[1])) * u[3]) / AH]; };
  const eigen = (x, y, u) => { const f = lage(RR, u); const dx = x - f[0], dy = y - f[1]; return [dx * f[2] + dy * f[3], -dx * f[3] + dy * f[2]]; };
  const gitter = (V, I, l) => { // V: x, y, u
    const uv = uvVon(l); const z = []; const n = V.length / 3; for (let i = 0; i < n; i++) { const x = V[i * 3], y = V[i * 3 + 1], u = V[i * 3 + 2]; const e = eigen(x, y, u); const t = uv(x, y); z.push(e[0], e[1], u, t[0], t[1]); }
    const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(z), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); gl.bindVertexArray(null); return { a, n: I.length };
  };
  const aus = ([v, i]) => { const q = roh(v, Int16Array); const f = new Float32Array(q.length); for (let k = 0; k < q.length; k++) f[k] = k % 3 === 2 ? q[k] / 10000 : q[k]; return [f, roh(i, Uint16Array)]; };
  const karte = (l, u) => { const r = l.r; return gitter([r[0], r[1], u, r[2], r[1], u, r[2], r[3], u, r[0], r[3], u], [0, 1, 2, 0, 2, 3], l); };
  const G = { k: gitter(...aus(D.k), D.lage.k), s: gitter(...aus(D.s), D.lage.s), n: karte(D.lage.n, 0.217), f: karte(D.lage.f, 0.2), w: karte(D.lage.w, 0.5), e: karte(D.lage.e, 0.5) };
  const angel = { n: eigen(694, 458, 0.217), f: eigen(704, 556, 0.2) };
  const voll = gl.createVertexArray(); gl.bindVertexArray(voll); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const luft = gl.createVertexArray(); gl.bindVertexArray(luft); const luftB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, luftB); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  const T = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bild); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // Manche Browser geben das Bild schon mit eingerechneter Deckkraft her, manche nicht: am Prüfpunkt unten rechts (Weiß, halb durchsichtig) nachsehen
  let pm = 1; { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T, 0); const z = new Uint8Array(4); gl.readPixels(AW - 5, AH - 5, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, z); if (z[0] > 200) pm = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);

  /* ---- Bühne ---- */
  const MITTE = [545, 770]; const K = () => min(W * 0.62, 330, H * 0.36) / 1187; // so breit steht der Schriftzug
  const RUHE_Y = () => -H * 0.045;
  const kamera = (k, wx, wy, sx, sy) => [wx - (sx - W / 2) / k, wy - (sy - H / 2) / k, k, 0]; // Weltpunkt w liegt auf Schirmpunkt s
  const schluss = (z = 1) => { const k = K() * z; return kamera(k, MITTE[0], MITTE[1], W / 2, H / 2 + RUHE_Y()); };
  const mische = (a, b, e) => { const k = exp(mix(Math.log(a[2]), Math.log(b[2]), e)); return [mix(a[0], b[0], e), mix(a[1], b[1], e), k, 0]; };

  /* ---- Drehbuch ---- */
  const ZEIT = kurz ? { an: 0, zu: 1.5, wort: [0.55, 1.35], glanz: [1.3, 1.95], halt: 2.0 } : { an: 0.75, zu: 4.25, wort: [3.75, 4.85], glanz: [4.55, 5.4], halt: 5.75 };
  const ANREISE = kurz ? 2300 : 6000;
  /** Weg des Kopfes: zügig heran, dann gleitet er aus */
  const weg = (t, an, zu, strecke) => { const x = klemm((t - an) / (zu - an)); const e = kurz ? 1 - (1 - x) ** 2.6 : 1 - (1 - x) ** 1.9; return L - strecke * (1 - e); };
  const tempo = (t, an, zu, strecke) => (weg(t + 0.02, an, zu, strecke) - weg(t - 0.02, an, zu, strecke)) / 0.04;
  const phasen = {}; const phase = (id, t, an, zu, strecke) => { // Takt wächst mit der Strecke: schnell = mehr Schläge
    void id; return (weg(t, an, zu, strecke) - L + strecke) * 0.0041 + t * 1.5; };
  void phasen;
  const leit = (t) => {
    const h = weg(t, ZEIT.an, ZEIT.zu, ANREISE); const v = tempo(t, ZEIT.an, ZEIT.zu, ANREISE); const ruhig = weich(ZEIT.zu - 0.55, ZEIT.zu + 0.25, t);
    const P = haltung(h, mix(klemm(0.35 + v / 3600, 0, 0.92), 0.055, ruhig), phase(0, t, ZEIT.an, ZEIT.zu, ANREISE) + ruhig * 0);
    const m = lage(P, 0.36); let c;
    if (kurz) c = schluss(mix(1.1, 1, sanft(0, 1.6, t)));
    else { // Die Kamera schwimmt erst mit, dann zieht sie auf und das Logo steht
      const x = klemm((t - ZEIT.an) / 1.15); const e = 1 - (1 - x) ** 2.4; const k = min(W * 0.00076, 0.42) * mix(1.25, 0.92, sanft(ZEIT.an, 3.0, t));
      const nah = kamera(k, m[0], m[1], mix(-L * k * 0.55, W * 0.52, e), mix(H * 0.78, H * 0.44, e)); c = mische(nah, schluss(), sanft(1.95, ZEIT.zu - 0.1, t));
    }
    return { P, c, v };
  };
  const OO = [[845, 1362], [1027, 1362]]; const freund = (i, t) => { // zwei Freunde: schwimmen mit und legen sich in die beiden „o“
    const an = ZEIT.an + 0.45 + i * 0.22, zu = 4.5 + i * 0.16; const st = 6300 + i * 260; const h = weg(t, an, zu, st); const P = haltung(h, mix(0.8, 0.05, weich(zu - 0.5, zu + 0.2, t)), phase(1, t, an, zu, st) * 1.12 + 1.7 + i * 2);
    const m = lage(P, 0.36); const s = schluss(); const x = klemm((t - an) / 1.3); const e = 1 - (1 - x) ** 2.2; const k = min(W * 0.00076, 0.42) * [0.5, 0.38][i];
    const nah = kamera(k, m[0], m[1], mix(-L * k * 0.7, W * [0.40, 0.66][i], e), mix(H * [0.95, 0.6][i], H * [0.70, 0.215][i], e) + sin(t * 1.4 + i * 2) * 8);
    const kz = K() * 0.196; const o = OO[i]; const fern = kamera(kz, 545, 625, W / 2 + (o[0] - MITTE[0]) * K(), H / 2 + RUHE_Y() + (o[1] - MITTE[1]) * K());
    return { P, c: mische(nah, fern, sanft(2.55 + i * 0.12, zu - 0.15, t)), an, zu };
  };
  const schirm = (c, x, y) => [(x - c[0]) * c[2] + W / 2, (y - c[1]) * c[2] + H / 2 + c[3]];
  // Blasen einmal ausrechnen: wo der Orca war, als sie entstanden
  const blasen = []; const zufall = (i) => { const x = sin(i * 127.1 + 3.7) * 43758.5453; return x - floor(x); };
  const mach = () => { blasen.length = 0; const n = kurz ? 12 : 44; for (let i = 0; i < n; i++) { const tb = kurz ? 0.1 + 0.9 * zufall(i) : (i < 30 ? ZEIT.an + 0.25 + 1.9 * zufall(i) : 3.1 + 0.9 * zufall(i)); const z = leit(tb); const m = lage(z.P, mix(0.1, 0.98, zufall(i + 90))); const p = schirm(z.c, m[0], m[1]); blasen.push({ t: tb, x: p[0] + (zufall(i + 40) - 0.5) * 46, y: p[1] + (zufall(i + 60) - 0.5) * 46, r: mix(1.6, 7.5, zufall(i + 20) ** 2.4) * (kurz ? 0.7 : 1), s: mix(30, 95, zufall(i + 11)), l: mix(0.9, 1.9, zufall(i + 7)) }); } };
  mach();

  const setz = (F) => { const z = new Float32Array(N * 4); for (let i = 0; i < N; i++) z.set(F[i], i * 4); gl.uniform4fv(O.u.n, z); };
  const RUHF = RR; const matt = new Float32Array(24);
  const teil = (g, dreh, al, was = 0, dx = 0, dy = 0) => { if (al <= 0.002) return; gl.uniform4f(O.u.dreh, cos(dreh ? dreh[0] : 0), sin(dreh ? dreh[0] : 0), dreh ? dreh[1][0] : 0, dreh ? dreh[1][1] : 0); gl.uniform1f(O.u.al, al); gl.uniform1f(O.u.mod_, was); gl.uniform2f(O.u.off, dx, dy); gl.bindVertexArray(g.a); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); };
  let ziel = null; // [x, y, breite, tStart]: Platz im Menü, dorthin schwebt der Orca am Ende

  function zeichne(t) {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const z = leit(t); const raus = ziel ? klemm((t - ziel[3]) / ziel[4]) : 0; const eR = sanft(0, 1, raus); const da = kurz ? weich(0, 0.3, t) : 1;
    let c = z.c; if (ziel && ziel[2]) { const von = schirm(c, 546, 578); const k = exp(mix(Math.log(c[2]), Math.log(ziel[2] / 1008), eR)); c = kamera(k, 546, 578, mix(von[0], ziel[0], eR), mix(von[1], ziel[1], eR) - sin(eR * PI) * 14); } else if (ziel) { c = mische(c, schluss(1.12), eR); }
    const grund = 1 - weich(0.1, 0.85, raus); const rest = 1 - weich(0, 0.4, raus); const bleibt = ziel && !ziel[2] ? 1 - weich(0.15, 0.95, raus) : 1;
    /* Wasser */
    gl.useProgram(B.p); gl.uniform2f(B.u.gr, W, H); gl.uniform1f(B.u.dp, dpr); gl.uniform1f(B.u.t, t); gl.uniform1f(B.u.al, grund); gl.uniform1f(B.u.li, (kurz ? 0.55 * da : weich(0, 0.7, t)) * (1 - 0.72 * weich(ZEIT.zu - 0.4, ZEIT.halt, t)) * rest); gl.uniform2f(B.u.zug, c[0] * 0.055, c[1] * 0.055);
    matt.fill(0); const ring = (i, x, y, t0, kraft, v) => { const d = t - t0; if (d > 0 && d < 2.4) { matt[i * 4] = x; matt[i * 4 + 1] = y; matt[i * 4 + 2] = d * v; matt[i * 4 + 3] = kraft * exp(-d * 1.7) * weich(0, 0.12, d) * rest; } };
    const mi = schirm(schluss(), 545, 590); ring(0, mi[0], mi[1], ZEIT.zu - 0.35, 1, 300); ring(1, mi[0], mi[1], ZEIT.zu - 0.1, 0.55, 260);
    if (!kurz) { ring(2, W * 0.12, H * 0.66, ZEIT.an + 0.12, 0.8, 250); ring(3, W * 0.12, H * 0.66, ZEIT.an + 0.34, 0.45, 230); for (let i = 0; i < 2; i++) { const o = OO[i]; const p = schirm(schluss(), o[0], o[1]); ring(4 + i, p[0], p[1], 4.36 + i * 0.16, 0.5, 120); } }
    gl.uniform4fv(B.u.ring, matt); gl.bindVertexArray(voll); if (grund > 0.002) gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(O.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T); gl.uniform1i(O.u.T, 0); gl.uniform1f(O.u.pm, pm); gl.uniform2f(O.u.gr, W, H); gl.uniform1f(O.u.t, t); gl.uniform1f(O.u.glz, -9999); gl.uniform1f(O.u.nebel, 0); gl.uniform1f(O.u.li, 0);
    const kam = (q) => gl.uniform4f(O.u.cam, q[0], q[1], q[2], q[3]);
    /* 1 · Erst nur ein Schatten in der Tiefe */
    if (!kurz && t < 1.75) { const h = L - 5200 + t * 2100; const P = haltung(h, 0.8, t * 4.2); const m = lage(P, 0.4); const k = min(W * 0.0011, 0.6); kam(kamera(k, m[0], m[1], mix(W * 1.75, -W * 0.9, t / 1.7), mix(H * 0.18, H * 0.62, t / 1.7))); setz(P.map((p) => { return [2 * m[0] - p[0], p[1], -p[2], p[3]]; })); teil(G.s, null, 0.13 * weich(0, 0.5, t) * (1 - weich(1.3, 1.75, t))); }
    /* 2 · Freunde, weiter hinten im Wasser */
    const male = (P, q, al, nebel, licht, echt, fl) => { kam(q); setz(P); gl.uniform1f(O.u.li, licht); const tief = mix(150, 60, echt); teil(G.s, null, al * mix(0.2, 0, echt), 1, tief * 0.35, tief); gl.uniform1f(O.u.nebel, nebel); teil(G.f, [fl * 0.75, angel.f], al); teil(G.k, null, al); teil(G.n, [fl, angel.n], al); gl.uniform1f(O.u.nebel, 0); gl.uniform1f(O.u.li, 0); };
    if (!kurz) for (const i of [1, 0]) { const f = freund(i, t); if (t > f.an) { const weg_ = 1 - weich(f.zu - 0.12, f.zu + 0.38, t); male(f.P, f.c, weg_ * rest, mix([0.34, 0.5][i], 0.12, sanft(2.6, 4.2, t)), 0.55 * (1 - sanft(3, 4.3, t)), 0, 0.22 * sin(t * 3 + i)); } }
    /* 3 · Schriftzug aus Glas, geschrieben von links nach rechts */
    const wo = klemm((t - ZEIT.wort[0]) / (ZEIT.wort[1] - ZEIT.wort[0])); if (wo > 0 && rest > 0) { const q = schluss(); kam(q); setz(RUHF); gl.uniform1f(O.u.glz, -9999); const x0 = schirm(q, -60, 0)[0], x1 = schirm(q, 1210, 0)[0]; const e = wo * wo * (3 - 2 * wo); const x = mix(x0, x1 + 20, e); gl.enable(gl.SCISSOR_TEST);
      const n = 10, b = 5; for (let i = 0; i < n; i++) { const a = x - i * b, l = i === n - 1 ? 0 : a - b; gl.scissor(floor(max(0, l) * dpr), 0, max(0, floor(a * dpr) - floor(max(0, l) * dpr)), canvas.height); teil(G.w, null, ((i + 0.5) / n) * rest); } gl.disable(gl.SCISSOR_TEST); }
    /* 4 · Der Orca */
    const echt = weich(ZEIT.zu - 0.5, ZEIT.zu + 0.1, t); if (echt > 0) { kam(c); setz(RUHF); teil(G.e, null, echt * rest * da); }
    if (t > ZEIT.an || kurz) { const g = klemm((t - ZEIT.glanz[0]) / (ZEIT.glanz[1] - ZEIT.glanz[0])); gl.uniform1f(O.u.glz, g > 0 && g < 1 ? mix(0, W * 1.1 + H * 0.4, g * g * (3 - 2 * g)) : -9999); const fl = mix(0.24, 0.045, echt) * sin(t * mix(3.1, 1.5, echt) + 0.4) + (1 - echt) * 0.12; male(z.P, c, da * bleibt, 0, (kurz ? 0.35 : 0.62) * (1 - weich(ZEIT.zu - 0.7, ZEIT.zu + 0.2, t)), echt, fl); }
    /* 5 · Luftblasen */
    const q = []; for (const b of blasen) { const d = t - b.t; if (d <= 0 || d > b.l) continue; const a = weich(0, 0.12, d) * (1 - weich(b.l * 0.7, b.l, d)) * rest; q.push(b.x + sin(d * 5 + b.s) * 4 + (kurz ? 0 : -d * 26), b.y - b.s * d * (0.55 + 0.5 * d), b.r * (0.75 + 0.35 * weich(0, 0.5, d)), a * 0.9); }
    if (q.length) { gl.useProgram(L_.p); gl.uniform2f(L_.u.gr, W, H); gl.uniform1f(L_.u.dp, dpr); gl.bindVertexArray(luft); gl.bindBuffer(gl.ARRAY_BUFFER, luftB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, q.length / 4); }
    gl.bindVertexArray(null);
  }
  return { zeichne, halt: ZEIT.halt, wort: ZEIT.wort[1], geh(x, y, b, t, d) { ziel = [x, y, b, t, d]; }, ende() { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } };
}
