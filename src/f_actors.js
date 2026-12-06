
function makeChar(L,own){
  const G=new T3.Group(),mk=c=>own?new T3.MeshLambertMaterial({color:c}):mat(c);
  const skin=mat(L.skin),shirt=mk(L.shirt),pants=mat(L.pants),dark=mat(0x1a1440),P={legs:[],arms:[],mats:{shirt}};
  for(const s of[-1,1]){const pv=new T3.Group();pv.position.set(s*0.13,0.82,0);G.add(pv);
    const lg=new T3.Mesh(new T3.CylinderGeometry(0.1,0.09,0.78,8),pants);lg.position.y=-0.39;lg.castShadow=true;pv.add(lg);
    const sh=new T3.Mesh(new T3.BoxGeometry(0.18,0.11,0.32),mat(0xf6f1e6));sh.position.set(0,-0.8,0.05);sh.castShadow=true;pv.add(sh);P.legs.push(pv);}
  const body=new T3.Mesh(new T3.CylinderGeometry(0.27,0.24,0.62,12),shirt);body.position.y=1.1;body.castShadow=true;G.add(body);
  const top=new T3.Mesh(new T3.SphereGeometry(0.27,12,8,0,Math.PI*2,0,Math.PI/2),shirt);top.position.y=1.4;top.castShadow=true;G.add(top);
  if(L.apron){const a=new T3.Mesh(new T3.BoxGeometry(0.42,0.62,0.04),mat(L.apron));a.position.set(0,0.98,0.25);G.add(a);}
  if(L.tie){const t=new T3.Mesh(new T3.BoxGeometry(0.07,0.34,0.03),mat(L.tie));t.position.set(0,1.26,0.27);G.add(t);}
  for(const s of[-1,1]){const pv=new T3.Group();pv.position.set(s*0.33,1.38,0);G.add(pv);
    const ar=new T3.Mesh(new T3.CylinderGeometry(0.075,0.065,0.58,8),shirt);ar.position.y=-0.29;ar.castShadow=true;pv.add(ar);
    const hd=new T3.Mesh(new T3.SphereGeometry(0.075,8,6),skin);hd.position.y=-0.6;pv.add(hd);P.arms.push(pv);}
  const head=new T3.Group();head.position.y=1.7;G.add(head);P.head=head;
  const hm=new T3.Mesh(new T3.SphereGeometry(0.23,16,12),skin);hm.castShadow=true;head.add(hm);
  P.eyes=[];for(const s of[-1,1]){const e=new T3.Mesh(new T3.SphereGeometry(0.034,8,6),dark);e.position.set(s*0.08,0.04,0.205);head.add(e);P.eyes.push(e);const hl=new T3.Mesh(new T3.SphereGeometry(0.011,4,4),mat(0xffffff));hl.position.set(s*0.08+0.01,0.055,0.235);head.add(hl);
    const br=new T3.Mesh(new T3.BoxGeometry(0.075,0.016,0.02),mat(L.hair));br.position.set(s*0.085,0.105,0.205);br.rotation.z=-s*0.15;head.add(br);
    const ck=new T3.Mesh(new T3.SphereGeometry(0.03,6,6),mat(0xf39a9a));ck.scale.z=0.3;ck.position.set(s*0.13,-0.03,0.185);head.add(ck);}
  const ns=new T3.Mesh(new T3.SphereGeometry(0.028,6,6),skin);ns.scale.set(1,0.9,1.3);ns.position.set(0,-0.005,0.235);head.add(ns);
  const mo=new T3.Mesh(new T3.TorusGeometry(0.04,0.009,4,10,Math.PI),dark);mo.rotation.z=Math.PI;mo.position.set(0,-0.07,0.215);head.add(mo);
  const hair=new T3.Mesh(new T3.SphereGeometry(0.247,16,10,0,Math.PI*2,0,Math.PI*0.52),mat(L.hair));hair.rotation.x=-0.3;head.add(hair);
  if(L.hat==='bun'){const b=new T3.Mesh(new T3.SphereGeometry(0.11,10,8),mat(L.hair));b.position.set(0,0.17,-0.17);head.add(b);}
  if(L.hat==='cap'){const c=new T3.Mesh(new T3.CylinderGeometry(0.24,0.25,0.12,14),mat(L.capc||'#1a1440'));c.position.y=0.17;head.add(c);const v=new T3.Mesh(new T3.BoxGeometry(0.3,0.03,0.18),mat(L.capc||'#1a1440'));v.position.set(0,0.13,0.25);head.add(v);}
  if(L.hat==='beret'){const bm=mk(L.beret||'#1a1440');P.mats.beret=bm;const b=new T3.Mesh(new T3.CylinderGeometry(0.26,0.25,0.09,16),bm);b.position.set(-0.02,0.2,-0.02);b.rotation.z=0.28;head.add(b);const st=new T3.Mesh(new T3.SphereGeometry(0.03,6,6),bm);st.position.set(-0.05,0.26,-0.02);head.add(st);}
  if(L.glasses){for(const s of[-1,1]){const r=new T3.Mesh(new T3.TorusGeometry(0.06,0.013,6,14),dark);r.position.set(s*0.085,0.03,0.215);head.add(r);}}
  if(L.scarf){const sm=mk(L.scarf);P.mats.scarf=sm;const sc=new T3.Mesh(new T3.TorusGeometry(0.2,0.075,8,16),sm);sc.rotation.x=Math.PI/2;sc.position.y=1.47;G.add(sc);
    const tl=new T3.Mesh(new T3.BoxGeometry(0.1,0.4,0.05),sm);tl.position.set(0.12,1.28,-0.2);tl.rotation.z=0.2;G.add(tl);P.tail=tl;}
  return {G,P,ph:0,bo:Math.random()*4};
}
function animChar(C,sp,dt){
  C.ph+=dt*(sp>0.2?4+sp*1.55:0);
  const a=sp>0.2?Math.sin(C.ph)*Math.min(0.95,0.3+sp*0.09):C.P.legs[0].rotation.x*0.8;
  C.P.legs[0].rotation.x=a;C.P.legs[1].rotation.x=-a;C.P.arms[0].rotation.x=-a*0.85;C.P.arms[1].rotation.x=a*0.85;
  if(C.P.tail)C.P.tail.rotation.x=-0.3-Math.min(1,sp*0.12)+Math.sin(C.ph*2)*0.1;
}
function spriteTex(w,h,draw){const t=ctex(w,h,draw);t.anisotropy=1;return new T3.SpriteMaterial({map:t,depthWrite:false});}
function labelMat(name,sub,col){return spriteTex(512,150,(g,w,h)=>{g.fillStyle='rgba(26,20,64,.9)';g.beginPath();if(g.roundRect)g.roundRect(8,8,w-16,h-16,36);else g.rect(8,8,w-16,h-16);g.fill();g.textAlign='center';g.fillStyle='#fff8ee';g.font=`700 56px ${FONT}`;g.fillText(name,w/2,72,w-40);g.fillStyle=col;g.font=`600 38px ${FONT}`;g.fillText(sub,w/2,120,w-40);});}
function markMat(col,done){return spriteTex(128,128,(g,w,h)=>{g.fillStyle=done?'#3ee08a':col;g.strokeStyle='#1a1440';g.lineWidth=8;g.beginPath();g.arc(64,64,52,0,7);g.fill();g.stroke();g.fillStyle='#1a1440';g.strokeStyle='#1a1440';
  if(done){g.lineWidth=14;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(38,66);g.lineTo(56,84);g.lineTo(90,46);g.stroke();}else{g.font=`700 80px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('!',64,68);}});}
const NPCS=[];
function buildNPCs(){
  MIS.forEach(m=>{
    const fv=m.pos?null:FV[m.face],x=m.pos?m.pos[0]:m.block[0]+fv[0]*10.3,z=m.pos?m.pos[1]:m.block[1]+fv[1]*10.3,ry=m.pos?m.ry:ROT[m.face];
    const C=makeChar(m.look);C.G.position.set(x,0.18,z);C.G.rotation.y=ry;SCN.add(C.G);
    const lab=new T3.Sprite(labelMat(m.npc,m.shop,m.col));lab.scale.set(2.5,0.73,1);lab.position.set(x,2.45,z);SCN.add(lab);
    const mk=new T3.Sprite(markMat(m.col,false));mk.scale.set(0.75,0.75,1);mk.position.set(x,3.25,z);SCN.add(mk);
    const bm=new T3.Mesh(new T3.CylinderGeometry(0.75,0.75,70,12,1,true),new T3.MeshBasicMaterial({color:m.col,transparent:true,opacity:.2,depthWrite:false,side:T3.DoubleSide}));bm.position.set(x,35,z);SCN.add(bm);
    COL.push({cx:x,cz:z,r:0.45});
    NPCS.push({m,C,x,z,lab,mk,bm,ry,doneMat:markMat(m.col,true),lockMat:null});
  });
}
function refreshNPCs(){NPCS.forEach(n=>{const done=!!S.stamps[n.m.id],lock=!!n.m.final&&!S.boss;if(done)n.mk.material=n.doneMat;n.bm.visible=n.bm.userData.on=!done&&!lock;});}

const ORBS=[];let orbSpots=[];
function orbGlow(){return spriteTex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,6,64,64,62);r.addColorStop(0,'rgba(140,255,236,.95)');r.addColorStop(.35,'rgba(46,230,197,.55)');r.addColorStop(1,'rgba(46,230,197,0)');g.fillStyle=r;g.fillRect(0,0,w,h);});}
function buildOrbs(){
  const pts=[];
  for(const bx of[-30,0,30])for(const bz of[-30,0,30]){if(bx===0&&bz===0)continue;for(const k of[-6,0,6]){pts.push([bx+k,bz-9.8],[bx+k,bz+9.8],[bx-9.8,bz+k],[bx+9.8,bz+k]);}}
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;pts.push([Math.cos(a)*6,Math.sin(a)*6]);}
  for(let x=-40;x<=40;x+=8)pts.push([x,-53]);pts.push([0,-64],[0,-72]);
  orbSpots=pts.filter(p=>!blocked(p[0],p[1],0.7)&&!BLOCKS.some(b=>p[0]>b.x0-1&&p[0]<b.x1+1&&p[1]>b.z0-1&&p[1]<b.z1+1));
  const gm=orbGlow(),om=new T3.MeshBasicMaterial({color:0x2ee6c5});
  for(let i=0;i<14;i++){const G=new T3.Group();const c=new T3.Mesh(new T3.IcosahedronGeometry(0.3,0),om);G.add(c);const s=new T3.Sprite(gm);s.scale.set(1.7,1.7,1);G.add(s);SCN.add(G);const o={G,c,on:true};placeOrb(o);ORBS.push(o);}
}
function placeOrb(o){for(let k=0;k<30;k++){const p=pick(orbSpots);if(ORBS.every(q=>q===o||!q.on||Math.hypot(q.x-p[0],q.z-p[1])>7)&&(!PL||Math.hypot(PL.x-p[0],PL.z-p[1])>8)){o.x=p[0];o.z=p[1];break;}}o.G.position.set(o.x,1.2,o.z);o.on=true;o.G.visible=true;o.w=Math.random()*VOC.length|0;}

const CARS=[];
const CARH=42.8,CARSD=CARH*2,CARL=CARSD*4;
function carPos(p){p=((p%CARL)+CARL)%CARL;const s=Math.floor(p/CARSD),t=p%CARSD;
  return s===0?[-CARH+t,-CARH,1,0]:s===1?[CARH,-CARH+t,0,1]:s===2?[CARH-t,CARH,-1,0]:[-CARH,CARH-t,0,-1];}
function buildCars(){
  ['#e8344e','#2e6fd8','#ffd23f','#f1eadc','#3ee08a'].forEach((c,i)=>{
    const G=new T3.Group();SCN.add(G);const bm=mat(c);
    box(1.8,0.7,4.0,bm,0,0.68,0,true,true,G);box(1.6,0.62,2.1,mat(0x2a3550),0,1.32,-0.2,true,true,G);box(1.64,0.08,2.14,bm,0,1.66,-0.2,true,true,G);
    for(const sx of[-1,1])for(const sz of[-1,1]){const w=new T3.Mesh(new T3.CylinderGeometry(0.36,0.36,0.3,12),mat(0x1a1a22));w.rotation.z=Math.PI/2;w.position.set(sx*0.88,0.36,sz*1.3);G.add(w);}
    for(const sx of[-1,1]){box(0.35,0.18,0.06,new T3.MeshBasicMaterial({color:0xfff3c4}),sx*0.6,0.8,2.02,false,false,G);box(0.35,0.16,0.06,new T3.MeshBasicMaterial({color:0xff4a4a}),sx*0.6,0.82,-2.02,false,false,G);}
    if(i===2){box(0.7,0.22,0.35,new T3.MeshBasicMaterial({color:0xfff7d0}),0,1.82,-0.2,false,false,G);}
    CARS.push({G,p:i*CARL/5,v:9,honk:0,ry:0});
  });
}
const BIRDS=[];
function buildBirds(){
  const bm=mat(0x8d8fa3),hm=mat(0x6f7290);
  for(let i=0;i<8;i++){const G=new T3.Group();const b=new T3.Mesh(new T3.SphereGeometry(0.16,8,6),bm);b.scale.set(1,0.85,1.45);b.position.y=0.18;G.add(b);
    const h=new T3.Mesh(new T3.SphereGeometry(0.09,8,6),hm);h.position.set(0,0.33,0.18);G.add(h);
    const k=new T3.Mesh(new T3.ConeGeometry(0.025,0.08,5),mat(0xe0a040));k.rotation.x=Math.PI/2;k.position.set(0,0.32,0.28);G.add(k);
    const a=rnd(0,Math.PI*2),r=rnd(5,9);G.position.set(Math.cos(a)*r,0.18,Math.sin(a)*r);G.rotation.y=rnd(0,7);SCN.add(G);
    BIRDS.push({G,h,st:0,t:rnd(0,5),vx:0,vy:0,vz:0});}
}
