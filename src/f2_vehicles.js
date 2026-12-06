
const CAR={G:null,x:6,z:17.6,y:0,ry:Math.PI/2,v:0,on:false,steer:0,boost:0,wheels:[],fronts:[],sign:null,thr:0};
function buildPlayerCar(){
  const G=new T3.Group();SCN.add(G);const body=mat(0x2ec4a6),light=mat(0xd9d2c4);
  box(1.9,0.62,4.1,body,0,0.72,0,true,true,G);box(1.92,0.3,1.3,body,0,1.08,1.25,true,true,G);
  box(1.74,0.62,2.15,new T3.MeshLambertMaterial({color:0x2a3550}),0,1.33,-0.3,true,true,G);box(1.82,0.1,2.25,mat(0xfff8ee),0,1.68,-0.3,true,true,G);
  for(const z of[2.08,-2.08])box(1.98,0.22,0.3,light,0,0.5,z,true,true,G);
  const hl=new T3.MeshBasicMaterial({color:0xfff3c4}),tl=new T3.MeshBasicMaterial({color:0xff4a4a});
  for(const s of[-1,1]){const h=new T3.Mesh(new T3.CylinderGeometry(0.17,0.17,0.08,12),hl);h.rotation.x=Math.PI/2;h.position.set(s*0.6,0.86,2.06);G.add(h);box(0.36,0.16,0.06,tl,s*0.62,0.86,-2.07,false,false,G);}
  const wm=mat(0x1a1a22),hm=mat(0xe8e3d8);
  for(const sx of[-1,1])for(const sz of[-1,1]){const pv=new T3.Group();pv.position.set(sx*0.93,0.38,sz*1.32);G.add(pv);const w=new T3.Group();pv.add(w);
    const t=new T3.Mesh(new T3.CylinderGeometry(0.38,0.38,0.32,14),wm);t.rotation.z=Math.PI/2;t.castShadow=true;w.add(t);const c=new T3.Mesh(new T3.CylinderGeometry(0.17,0.17,0.34,10),hm);c.rotation.z=Math.PI/2;w.add(c);
    CAR.wheels.push(w);if(sz>0)CAR.fronts.push(pv);}
  const st=ctex(128,48,(g,w,h)=>{g.fillStyle='#ffd23f';g.fillRect(0,0,w,h);g.fillStyle='#1a1440';g.font=`700 32px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('TAXI',w/2,h/2+2);});
  CAR.sign=box(0.9,0.3,0.36,new T3.MeshBasicMaterial({map:st}),0,1.9,-0.3,false,false,G);CAR.sign.visible=false;
  CAR.G=G;G.position.set(CAR.x,0,CAR.z);G.rotation.y=CAR.ry;
}
function carNear(){return !CAR.on&&Math.hypot(PL.x-CAR.x,PL.z-CAR.z)<3.4;}
function enterCar(){CAR.on=true;PL.C.G.visible=false;sfx.door();engStart();CAMS.dist=10;CAMS.pitch=0.3;CAMS.auto=0;CAMS.yaw=CAR.ry+Math.PI;carUI();toast('Joystick: hoch = Gas, runter = Bremse, seitlich = lenken','teal');}
function exitCar(){
  if(TX.on)taxiEnd();if(RACE.on)raceEnd(false);CAR.on=false;CAR.v=0;engStop();sfx.door();
  const L=[[Math.cos(CAR.ry)*2.3,-Math.sin(CAR.ry)*2.3],[-Math.cos(CAR.ry)*2.3,Math.sin(CAR.ry)*2.3],[-Math.sin(CAR.ry)*3.6,-Math.cos(CAR.ry)*3.6]];
  const ok=L.find(o=>!blocked(CAR.x+o[0],CAR.z+o[1],0.4))||L[0];PL.x=CAR.x+ok[0];PL.z=CAR.z+ok[1];PL.y=groundY(PL.x,PL.z);PL.vx=PL.vz=0;PL.C.G.visible=true;CAMS.dist=6.6;CAMS.pitch=0.36;carUI();
}
function updateCar(dt){
  const k=IN.keys;let thr=IN.jy,st=IN.jx;
  if(k.KeyW||k.ArrowUp)thr=1;if(k.KeyS||k.ArrowDown)thr=-1;if(k.KeyA||k.ArrowLeft)st=-1;if(k.KeyD||k.ArrowRight)st=1;
  if(UI.open||(RACE.on&&!RACE.started)){thr=0;st=0;}
  if(Math.abs(thr)<0.15)thr=0;
  const max=CAR.boost>0?31:23;let a=0;if(thr>0)a=13*thr;else if(thr<0)a=CAR.v>0.5?30*thr:7*thr;
  CAR.v+=a*dt;CAR.v-=CAR.v*0.32*dt;if(!thr)CAR.v-=Math.sign(CAR.v)*Math.min(Math.abs(CAR.v),4.5*dt);
  if(UI.open)CAR.v*=Math.max(0,1-dt*4);
  if(CAR.boost>0){CAR.boost-=dt;CAR.v=Math.min(max,CAR.v+12*dt);}CAR.v=clamp(CAR.v,-7,max);
  CAR.steer+=(st-CAR.steer)*Math.min(1,dt*8);
  const turn=CAR.steer*clamp(CAR.v/5,-1,1)*(1.9-Math.min(0.8,Math.abs(CAR.v)/30));CAR.ry-=turn*dt;
  const p={x:CAR.x+Math.sin(CAR.ry)*CAR.v*dt,z:CAR.z+Math.cos(CAR.ry)*CAR.v*dt,y:0},ex=p.x,ez=p.z;collide(p,1.6);
  if(Math.hypot(p.x-ex,p.z-ez)>0.02){if(Math.abs(CAR.v)>6){sfx.crash();buzz(60);CAMS.shake=0.5;}CAR.v*=-0.25;}
  CAR.x=p.x;CAR.z=p.z;CAR.y+=(groundY(CAR.x,CAR.z)-CAR.y)*Math.min(1,dt*12);
  CAR.G.position.set(CAR.x,CAR.y,CAR.z);CAR.G.rotation.set(0,CAR.ry,-turn*CAR.v*0.0035);
  CAR.wheels.forEach(w=>{w.rotation.x+=CAR.v*dt/0.38;});CAR.fronts.forEach(f=>{f.rotation.y=-CAR.steer*0.45;});
  engSet(CAR.v,thr);PL.x=CAR.x;PL.z=CAR.z;PL.y=CAR.y;PL.vx=Math.sin(CAR.ry)*CAR.v;PL.vz=Math.cos(CAR.ry)*CAR.v;
  const kmh=$('kmh');if(kmh)kmh.textContent=Math.round(Math.abs(CAR.v)*3.6)+' km/h';
}
const RACE={on:false,started:false,k:0,t:0,pen:0,ok:0,qs:[],gates:[],prevS:-1,p0:20,info:'',infoT:0,cd:0};
function buildRaceGates(){
  const cols=['#ff5d8f','#ffd23f','#2ee6c5'];
  for(let i=0;i<3;i++){const G=new T3.Group();SCN.add(G);G.visible=false;const cm=mat(cols[i]);
    box(0.25,3.6,0.25,cm,-1.4,1.8,0,true,false,G);box(0.25,3.6,0.25,cm,1.4,1.8,0,true,false,G);
    const cv=document.createElement('canvas');cv.width=512;cv.height=192;const tx=new T3.CanvasTexture(cv);
    const b=box(3.1,1.15,0.18,new T3.MeshBasicMaterial({map:tx}),0,3.7,0,false,false,G);RACE.gates.push({G,cv,tx,col:cols[i],b});}
  const P=carPos(RACE.p0),oc=[P[3],-P[2]],cx=P[0]+oc[0]*2.2,cz=P[1]+oc[1]*2.2;
  const A=new T3.Group();A.position.set(cx,0,cz);A.rotation.y=Math.atan2(P[2],P[3]);SCN.add(A);
  for(const s of[-1,1])box(0.35,4.6,0.35,mat(0x1a1440),s*5.2,2.3,0,true,false,A);
  const ck=ctex(512,96,(g,w,h)=>{for(let i=0;i<16;i++)for(let j=0;j<3;j++){g.fillStyle=(i+j)%2?'#1a1440':'#fff8ee';g.fillRect(i*32,j*32,32,32);}g.fillStyle='#ffd23f';g.fillRect(96,18,320,60);g.fillStyle='#1a1440';g.font=`700 40px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('COURSE DES MOTS',w/2,50,300);});
  box(10.8,1.1,0.2,new T3.MeshBasicMaterial({map:ck}),0,4.4,0,false,false,A);
}
function gateLabel(g,text){const c=g.cv.getContext('2d');c.fillStyle='#fff8ee';c.fillRect(0,0,512,192);c.strokeStyle=g.col;c.lineWidth=16;c.strokeRect(8,8,496,176);c.fillStyle='#1a1440';let fs=54;c.textAlign='center';c.textBaseline='middle';
  for(;fs>22;fs-=4){c.font=`700 ${fs}px ${FONT}`;if(c.measureText(text).width<470)break;}
  const ws=text.split(' ');let lines=[text];if(c.measureText(text).width>=470){let a='',b='';ws.forEach(w=>{if(c.measureText(a+' '+w).width<470&&!b)a=(a?a+' ':'')+w;else b=(b?b+' ':'')+w;});lines=[a,b];}
  lines.forEach((l,i)=>c.fillText(l,256,96+(i-(lines.length-1)/2)*fs*1.05));g.tx.needsUpdate=true;}
function racePoint(k){const P=carPos(RACE.p0+(k+1)*CARL/9),oc=[P[3],-P[2]];return{lx:P[0],lz:P[1],dx:P[2],dz:P[3],ox:oc[0],oz:oc[1],cx:P[0]+oc[0]*2.2,cz:P[1]+oc[1]*2.2};}
function placeGates(){
  const q=RACE.qs[RACE.k];RACE.gates.forEach(g=>g.G.visible=false);if(!q)return;const P=racePoint(RACE.k);
  q.opts.forEach((o,i)=>{const g=RACE.gates[i],off=(i-1)*3.1;g.G.position.set(P.cx+P.ox*off,0,P.cz+P.oz*off);g.G.rotation.y=Math.atan2(P.dx,P.dz)+Math.PI;gateLabel(g,o.t);g.G.visible=true;});
  RACE.prevS=-1;
}
function raceQuestions(){
  const pool=[];
  tasksNum().filter(t=>t.t==='mc').forEach(t=>pool.push(t));QTASKS.filter(t=>t.t==='mc').forEach(t=>pool.push(t));
  VPP_MC.concat(DLE_MC).forEach(x=>pool.push({t:'mc',q:x[0],qs:'('+x[1]+')',c:x[2],d:x[3]}));
  PC.forEach(x=>pool.push({t:'mc',q:x[0],qs:x[1]?'('+x[1]+')':'',c:x[2],d:[[x[4][0],why(x[4][1])],[x[5][0],why(x[5][1])]]}));
  return shuffle(pool.filter(t=>t.d.length>=2&&[t.c,...t.d.map(d=>d[0])].every(s=>s.length<=26))).slice(0,8).map(t=>Object.assign({},t,{opts:shuffle([{t:t.c,ok:true},{t:t.d[0][0],w:t.d[0][1]},{t:t.d[1][0],w:t.d[1][1]}])}));
}
const TX={on:false,st:'',P:null,line:null,dest:null,fare:0,tries:0};
let FW=null;const FWP=[];
function buildFireworks(){const n=500,pos=new Float32Array(n*3),col=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3+1]=-999;FWP.push({x:0,y:-999,z:0,vx:0,vy:0,vz:0,l:0});}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.BufferAttribute(pos,3));g.setAttribute('color',new T3.BufferAttribute(col,3));
  const dot=ctex(64,64,(c,w,h)=>{const r=c.createRadialGradient(32,32,1,32,32,31);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(0.3,'rgba(255,255,255,.8)');r.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=r;c.fillRect(0,0,w,h);});
  FW=new T3.Points(g,new T3.PointsMaterial({size:0.8,map:dot,vertexColors:true,transparent:true,depthWrite:false,blending:T3.AdditiveBlending}));FW.frustumCulled=false;SCN.add(FW);}
let fwi=0;function fireworks(x,y,z,n,spd){const cs=[[1,.36,.56],[1,.82,.25],[.18,.9,.77],[.55,.6,1],[1,1,1]],col=FW.geometry.attributes.color;const c=pick(cs);
  for(let k=0;k<(n||70);k++){const p=FWP[fwi],i=fwi;fwi=(fwi+1)%FWP.length;const a=Math.random()*Math.PI*2,e=Math.acos(Math.random()*2-1),v=(spd||9)*(0.6+Math.random()*0.4);
    p.x=x;p.y=y;p.z=z;p.vx=Math.sin(e)*Math.cos(a)*v;p.vy=Math.cos(e)*v;p.vz=Math.sin(e)*Math.sin(a)*v;p.l=1.4+Math.random()*0.6;col.setXYZ(i,c[0],c[1],c[2]);}col.needsUpdate=true;}
function stepFW(dt){if(!FW)return;const pos=FW.geometry.attributes.position;let any=false;FWP.forEach((p,i)=>{if(p.l<=0)return;any=true;p.l-=dt;p.vy-=6*dt;p.vx*=1-dt*0.8;p.vz*=1-dt*0.8;p.vy*=1-dt*0.4;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;pos.setXYZ(i,p.x,p.l>0?p.y:-999,p.z);});if(any)pos.needsUpdate=true;}
const BOSS={G:null,eyes:null,frown:null,smile:null,bolt:null,boltT:0,next:6,hp:9,mat:null,shake:0};
function buildBoss(){
  const G=new T3.Group();G.position.set(0,16,0);SCN.add(G);BOSS.mat=new T3.MeshLambertMaterial({color:0x8a83d8,emissive:0x2a2466,emissiveIntensity:0.5});
  [[0,0,0,3],[-2.7,-0.5,0.3,2.3],[2.7,-0.4,0.2,2.4],[-1.4,1.5,0,2],[1.5,1.4,0.2,2.1],[0,-1.3,0.9,2.2],[-4.2,-0.8,0,1.5],[4.3,-0.8,0,1.5]].forEach(b=>{const m=new T3.Mesh(new T3.IcosahedronGeometry(b[3],1),BOSS.mat);m.position.set(b[0],b[1],b[2]);m.castShadow=true;G.add(m);});
  const wm=new T3.MeshBasicMaterial({color:0xffffff}),dk=new T3.MeshBasicMaterial({color:0x1a1440});
  for(const s of[-1,1]){const e=new T3.Mesh(new T3.SphereGeometry(0.62,12,10),wm);e.scale.z=0.5;e.position.set(s*1.05,0.35,2.75);G.add(e);const p=new T3.Mesh(new T3.SphereGeometry(0.3,10,8),dk);p.position.set(s*0.95,0.25,3.05);G.add(p);
    const br=box(1.1,0.22,0.2,dk,s*1.1,1.15,2.95,false,false,G);br.rotation.z=-s*0.45;br.userData.brow=1;}
  BOSS.frown=new T3.Mesh(new T3.TorusGeometry(0.55,0.11,6,12,Math.PI),dk);BOSS.frown.position.set(0,-0.85,3.0);G.add(BOSS.frown);
  BOSS.smile=new T3.Mesh(new T3.TorusGeometry(0.55,0.11,6,12,Math.PI),dk);BOSS.smile.rotation.z=Math.PI;BOSS.smile.position.set(0,-0.55,3.0);BOSS.smile.visible=false;G.add(BOSS.smile);
  const bt=new T3.Mesh(new T3.CylinderGeometry(1.9,1.8,0.45,20),dk);bt.position.set(-0.3,2.95,0);bt.rotation.z=0.25;G.add(bt);const bs=new T3.Mesh(new T3.SphereGeometry(0.22,8,6),dk);bs.position.set(-0.55,3.3,0);G.add(bs);
  const bm=new T3.MeshBasicMaterial({color:0xfff27a});BOSS.bolt=new T3.Group();let x=0,y=0;for(let i=0;i<6;i++){const nx=x+rnd(-1.2,1.2),ny=y-2.6;const L=Math.hypot(nx-x,ny-y),s=new T3.Mesh(new T3.BoxGeometry(0.22,L,0.22),bm);s.position.set((x+nx)/2,(y+ny)/2,0);s.rotation.z=Math.atan2(nx-x,-(ny-y));BOSS.bolt.add(s);x=nx;y=ny;}
  BOSS.bolt.visible=false;SCN.add(BOSS.bolt);BOSS.G=G;
}
function bossFriendly(){if(!BOSS.G)return;BOSS.mat.color.setHex(0xfff6ff);BOSS.mat.emissive.setHex(0xffc2dd);BOSS.mat.emissiveIntensity=0.25;BOSS.frown.visible=false;BOSS.smile.visible=true;BOSS.G.children.forEach(c=>{if(c.userData.brow)c.visible=false;});}
function strike(x,z){if(!BOSS.bolt)return;BOSS.bolt.position.set(x,15.6,z);BOSS.bolt.scale.y=1;BOSS.bolt.visible=true;BOSS.boltT=0.22;HEMI.intensity+=1.2;sfx.thunder();}
function updateBoss(t,dt){
  if(!BOSS.G)return;const G=BOSS.G;
  if(S.boss){G.position.set(Math.sin(t*0.2)*6,19+Math.sin(t*0.7)*0.6,-6+Math.cos(t*0.2)*4);G.rotation.y=Math.sin(t*0.3)*0.3;G.scale.setScalar(0.7);}
  else{G.position.y=16+Math.sin(t*1.1)*0.5;G.rotation.y+=angD(Math.atan2(PL.x-G.position.x,PL.z-G.position.z),G.rotation.y)*Math.min(1,dt*1.5);
    if(BOSS.shake>0){BOSS.shake-=dt;G.position.x=Math.sin(t*60)*BOSS.shake;}
    if(S.intro&&!UI.open&&started){BOSS.next-=dt;if(BOSS.next<=0){BOSS.next=rnd(7,13);const a=rnd(0,Math.PI*2),r=rnd(4,9);strike(Math.cos(a)*r,Math.sin(a)*r);}}}
  if(BOSS.boltT>0){BOSS.boltT-=dt;if(BOSS.boltT<=0){BOSS.bolt.visible=false;applyTOD();}}
}
