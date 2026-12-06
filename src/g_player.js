
let PL=null;
const IN={jx:0,jy:0,jmag:0,keys:{},jump:false};
const CAMS={yaw:0,pitch:0.36,dist:6.6,auto:0,pos:null,look:null,shake:0};
const UI={open:false,talk:null,target:null,near:null};
function blocked(x,z,r){for(const c of COL){if(c.r!==undefined){if(Math.hypot(x-c.cx,z-c.cz)<c.r+r)return true;}else if(x>c.x0-r&&x<c.x1+r&&z>c.z0-r&&z<c.z1+r)return true;}return false;}
function collide(p,r){
  for(const c of COL){
    if(c.r!==undefined){const dx=p.x-c.cx,dz=p.z-c.cz,d=Math.hypot(dx,dz),m=c.r+r;if(d<m&&d>1e-4){p.x=c.cx+dx/d*m;p.z=c.cz+dz/d*m;}}
    else if(p.x>c.x0-r&&p.x<c.x1+r&&p.z>c.z0-r&&p.z<c.z1+r){
      const l=p.x-(c.x0-r),rr=(c.x1+r)-p.x,t=p.z-(c.z0-r),b=(c.z1+r)-p.z,mn=Math.min(l,rr,t,b);
      if(mn===l)p.x=c.x0-r;else if(mn===rr)p.x=c.x1+r;else if(mn===t)p.z=c.z0-r;else p.z=c.z1+r;}
  }
  for(const car of CARS){if(!car.G.visible)continue;const dx=p.x-car.G.position.x,dz=p.z-car.G.position.z,d=Math.hypot(dx,dz);if(d<2.3&&d>1e-4){p.x=car.G.position.x+dx/d*2.3;p.z=car.G.position.z+dz/d*2.3;}}
  if(!CAR.on&&CAR.G&&r<1){const dx=p.x-CAR.x,dz=p.z-CAR.z,d=Math.hypot(dx,dz);if(d<2.1&&d>1e-4){p.x=CAR.x+dx/d*2.1;p.z=CAR.z+dz/d*2.1;}}
  for(const b of BLOCKS){if((p.y||0)>=b.y-0.35)continue;if(p.x>b.x0-r&&p.x<b.x1+r&&p.z>b.z0-r&&p.z<b.z1+r){const l=p.x-(b.x0-r),rr=(b.x1+r)-p.x,t=p.z-(b.z0-r),bb=(b.z1+r)-p.z,mn=Math.min(l,rr,t,bb);if(mn===l)p.x=b.x0-r;else if(mn===rr)p.x=b.x1+r;else if(mn===t)p.z=b.z0-r;else p.z=b.z1+r;}}
  p.x=clamp(p.x,-49.5,49.5);p.z=clamp(p.z,-79.5,49.6);
}
function groundY(x,z,py){let y=0;for(const s of SLABS)if(x>=s.x0&&x<=s.x1&&z>=s.z0&&z<=s.z1&&s.y>y)y=s.y;if(py!==undefined)for(const b of BLOCKS)if(py>=b.y-0.35&&x>=b.x0-0.2&&x<=b.x1+0.2&&z>=b.z0-0.2&&z<=b.z1+0.2&&b.y>y)y=b.y;return y;}
const angD=(a,b)=>{let d=a-b;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;return d;};
function makePlayer(){
  const f=FITS[S.fit]||FITS[0];
  const C=makeChar({skin:'#f1c7a0',hair:'#3b2a20',shirt:f.shirt,pants:'#2b2860',hat:'beret',beret:f.beret,scarf:f.scarf},true);
  SCN.add(C.G);C.G.position.set(0,0.18,7);C.G.rotation.y=Math.PI;PL={C,x:0,y:0.18,z:7,vx:0,vz:0,vy:0,ry:Math.PI,onG:true};CAMS.yaw=0;
}
function setFit(i){const f=FITS[i];if(!f)return;S.fit=i;PL.C.P.mats.shirt.color.set(f.shirt);PL.C.P.mats.scarf.color.set(f.scarf);PL.C.P.mats.beret.color.set(f.beret);persist();}
function updatePlayer(dt){
  const p=PL,k=IN.keys;let ix=IN.jx,iy=IN.jy,kb=false;
  if(k.KeyW||k.ArrowUp){iy+=1;kb=true;}if(k.KeyS||k.ArrowDown){iy-=1;kb=true;}if(k.KeyA||k.ArrowLeft){ix-=1;kb=true;}if(k.KeyD||k.ArrowRight){ix+=1;kb=true;}
  let mag=Math.min(1,Math.hypot(ix,iy));if(UI.open)mag=0;
  const fx=-Math.sin(CAMS.yaw),fz=-Math.cos(CAMS.yaw),rx=Math.cos(CAMS.yaw),rz=-Math.sin(CAMS.yaw);
  let dx=0,dz=0;if(mag>0.08){const n=Math.hypot(ix,iy);dx=(fx*iy+rx*ix)/n;dz=(fz*iy+rz*ix)/n;}
  const sp=mag<=0.08?0:kb?(k.ShiftLeft||k.ShiftRight?7.4:4.6):(IN.jmag>0.86?7.4:2.4+mag*2.4);
  const a=Math.min(1,dt*10);p.vx+=(dx*sp-p.vx)*a;p.vz+=(dz*sp-p.vz)*a;
  p.x+=p.vx*dt;p.z+=p.vz*dt;collide(p,0.38);
  const gy=groundY(p.x,p.z,p.y);
  if(IN.jump&&p.onG&&!UI.open){p.vy=7.6;p.onG=false;sfx.jump();}IN.jump=false;
  p.vy-=22*dt;p.y+=p.vy*dt;if(p.y<=gy){p.y=gy;p.vy=0;p.onG=true;}else if(p.y-gy>0.3)p.onG=false;
  const v=Math.hypot(p.vx,p.vz);
  if(UI.talk){p.ry+=angD(Math.atan2(UI.talk.x-p.x,UI.talk.z-p.z),p.ry)*Math.min(1,dt*8);}
  else if(v>0.3)p.ry+=angD(Math.atan2(p.vx,p.vz),p.ry)*Math.min(1,dt*12);
  const ph0=p.C.ph;animChar(p.C,p.onG?v:0,dt);if(p.onG&&v>0.8&&Math.floor(ph0/Math.PI)!==Math.floor(p.C.ph/Math.PI))sfx.step();
  if(!p.onG){p.C.P.legs[0].rotation.x=0.5;p.C.P.legs[1].rotation.x=-0.3;}
  p.C.G.position.set(p.x,p.y,p.z);p.C.G.rotation.y=p.ry;
  if(!UI.open&&CAMS.auto<=0&&v>2&&IN.jmag>0.2&&IN.jy>0.35){const want=Math.atan2(-p.vx,-p.vz),d=angD(want,CAMS.yaw);if(Math.abs(d)<1.6)CAMS.yaw+=d*Math.min(1,dt*1.1);}
  CAMS.auto-=dt;
}
let RC=null,V1=null,V2=null,V3=null;
function initVecs(){RC=new T3.Raycaster();V1=new T3.Vector3();V2=new T3.Vector3();V3=new T3.Vector3();}
function updateCamera(dt,snap){
  const p=PL;let pos,look;
  if(UI.talk){const n=UI.talk,ry=n.C.G.rotation.y,fx=Math.sin(ry),fz=Math.cos(ry),rx=Math.cos(ry),rz=-Math.sin(ry);
    pos=V1.set(n.x+fx*4.3+rx*1.5,2.0,n.z+fz*4.3+rz*1.5);look=V2.set(n.x,0.95,n.z);}
  else{if(CAR.on){if(CAMS.auto<=0)CAMS.yaw+=angD(CAR.ry+Math.PI,CAMS.yaw)*Math.min(1,dt*2.6);CAMS.auto-=dt;}
    const cp=Math.cos(CAMS.pitch),d=CAMS.dist;look=V2.set(p.x,p.y+(CAR.on?1.3:1.45),p.z);
    pos=V1.set(p.x+Math.sin(CAMS.yaw)*d*cp,p.y+1.45+Math.sin(CAMS.pitch)*d,p.z+Math.cos(CAMS.yaw)*d*cp);
    V3.subVectors(pos,look);const L=V3.length();V3.normalize();RC.set(look,V3);RC.far=L;const hit=RC.intersectObjects(RAYM,false)[0];
    if(hit)pos.copy(look).addScaledVector(V3,Math.max(1.2,hit.distance-0.35));
    for(let k=0;k<6;k++){let inside=false;for(const tr of TREES){const s=tr[2],cy=3.4*s+0.18,r=1.75*s+0.35;if(Math.abs(pos.x-tr[0])<r&&Math.abs(pos.z-tr[1])<r&&Math.hypot(pos.x-tr[0],pos.y-cy,pos.z-tr[1])<r){inside=true;break;}}if(!inside)break;pos.lerp(look,0.22);}}
  if(!CAMS.pos||snap){CAMS.pos=pos.clone();CAMS.look=look.clone();}
  const k=Math.min(1,dt*(UI.talk?4:9));CAMS.pos.lerp(pos,k);CAMS.look.lerp(look,k);
  CAM.position.copy(CAMS.pos);if(CAMS.shake>0){CAMS.shake-=dt;CAM.position.x+=rnd(-1,1)*CAMS.shake*0.6;CAM.position.y+=rnd(-1,1)*CAMS.shake*0.6;}CAM.lookAt(CAMS.look);
  p.C.G.visible=!CAR.on&&(Math.hypot(CAM.position.x-p.x,CAM.position.z-p.z)>0.9||CAM.position.y>p.y+2.3);
  SKY.position.copy(CAM.position);
  const sd=TOD.sd||V3.set(-0.55,0.62,0.56).normalize();SUN.position.set(p.x+sd.x*90,sd.y*90,p.z+sd.z*90);SUN.target.position.set(p.x,0,p.z);
  SUNM.position.set(CAM.position.x+sd.x*400,CAM.position.y+sd.y*400*0.55,CAM.position.z+sd.z*400);if(MOON)MOON.position.set(CAM.position.x-sd.x*380,CAM.position.y+160,CAM.position.z-sd.z*380);if(STARS)STARS.position.copy(CAM.position);
}
function bindInput(){
  const cv=$('gl'),joy=$('joy'),knob=$('joyK');let J=null,D=null;
  cv.addEventListener('pointerdown',e=>{
    if(UI.open)return;audio();
    if(e.pointerType!=='mouse'&&!J&&e.clientX<innerWidth*0.5&&e.clientY>innerHeight*0.3){J={id:e.pointerId,x:e.clientX,y:e.clientY};joy.style.left=e.clientX+'px';joy.style.top=e.clientY+'px';joy.classList.remove('hide');$('jhint').classList.add('hide');S.tut=1;}
    else if(!D)D={id:e.pointerId,x:e.clientX,y:e.clientY};
    try{cv.setPointerCapture(e.pointerId);}catch(er){}
  });
  cv.addEventListener('pointermove',e=>{
    if(J&&e.pointerId===J.id){let dx=e.clientX-J.x,dy=e.clientY-J.y;const d=Math.hypot(dx,dy),m=52;if(d>m){dx*=m/d;dy*=m/d;}knob.style.transform=`translate(${dx}px,${dy}px)`;IN.jx=dx/m;IN.jy=-dy/m;IN.jmag=Math.min(1,d/m);}
    else if(D&&e.pointerId===D.id){const dx=e.clientX-D.x,dy=e.clientY-D.y;D.x=e.clientX;D.y=e.clientY;CAMS.yaw-=dx*0.0065;CAMS.pitch=clamp(CAMS.pitch+dy*0.004,0.08,1.05);CAMS.auto=2.5;}
  });
  const up=e=>{if(J&&e.pointerId===J.id){J=null;IN.jx=IN.jy=IN.jmag=0;joy.classList.add('hide');knob.style.transform='';}if(D&&e.pointerId===D.id)D=null;};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{CAMS.dist=clamp(CAMS.dist+e.deltaY*0.01,3.5,12);e.preventDefault();},{passive:false});
  addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')return;IN.keys[e.code]=true;
    if(e.code==='Space'){IN.jump=true;e.preventDefault();}
    if((e.code==='KeyE'||e.code==='Enter')&&!UI.open&&ACT.fn){e.preventDefault();ACT.fn();}
    if(e.code==='KeyF'&&!UI.open){if(CAR.on)exitCar();else if(carNear())enterCar();}
    if(e.code==='KeyH'&&CAR.on)sfx.honk();
    if(e.code==='Escape'&&UI.open)closeSheet();});
  addEventListener('keyup',e=>{IN.keys[e.code]=false;});
  addEventListener('blur',()=>{IN.keys={};});
  $('jumpB').addEventListener('pointerdown',e=>{e.preventDefault();IN.jump=true;});
  $('talkB').addEventListener('click',()=>{if(ACT.fn&&!UI.open)ACT.fn();});
  $('carB').addEventListener('click',()=>{if(UI.open)return;if(CAR.on)exitCar();else if(carNear())enterCar();});
  $('hornB').addEventListener('pointerdown',e=>{e.preventDefault();sfx.honk();});
}
