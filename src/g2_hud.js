
let MAPC=null;const MX0=-110,MZ0=-190,MS=2;
function buildMap(){
  const W=220*MS,H=300*MS;MAPC=document.createElement('canvas');MAPC.width=W;MAPC.height=H;const g=MAPC.getContext('2d');
  const X=x=>(x-MX0)*MS,Z=z=>(z-MZ0)*MS;
  g.fillStyle='#4a4672';g.fillRect(0,0,W,H);g.fillStyle='#34325a';g.fillRect(0,Z(-56),W,H);g.fillStyle='#3c7cc6';g.fillRect(0,Z(-80),W,24*MS);
  SLABS.forEach(s=>{g.fillStyle='#6f6a96';g.fillRect(X(s.x0),Z(s.z0),(s.x1-s.x0)*MS,(s.z1-s.z0)*MS);});
  g.fillStyle='#d9cdb8';g.fillRect(X(-11),Z(-11),22*MS,22*MS);g.fillStyle='#4f9a62';g.fillRect(X(-40.5),Z(19.5),21*MS,21*MS);
  COL.forEach(c=>{if(c.r===undefined&&c.x1-c.x0>3&&c.z1-c.z0>3){g.fillStyle='#b9b1d9';g.fillRect(X(c.x0),Z(c.z0),(c.x1-c.x0)*MS,(c.z1-c.z0)*MS);}});
  g.fillStyle='#5aa0e0';g.beginPath();g.arc(X(0),Z(0),3.6*MS,0,7);g.fill();
  MIS.forEach(m=>{if(!m.block)return;const fv=FV[m.face],cx=m.block[0]+fv[0]*8.5,cz=m.block[1]+fv[1]*8.5;g.fillStyle=m.col;g.fillRect(X(cx-(fv[0]?1.2:5)),Z(cz-(fv[1]?1.2:5)),(fv[0]?2.4:10)*MS,(fv[1]?2.4:10)*MS);});
  const P=carPos(RACE.p0);g.fillStyle='#fff';g.fillRect(X(P[0])-3,Z(P[1])-14,6,28);
}
function targetPos(){
  if(TX.on){if(TX.st==='find'&&TX.P)return{x:TX.P.x,z:TX.P.z,label:'Fahrgast'};if(TX.st==='drive'&&TX.dest)return{x:TX.dest.x,z:TX.dest.z,label:TX.dest.m.shop};return null;}
  if(RACE.on)return null;
  const m=curTarget();if(m){const n=NPCS.find(q=>q.m===m);return{x:n.x,z:n.z,label:m.shop,m};}
  const i=chIdx();
  if(i===1&&nStamps()>=5){let b=null,bd=1e9;ORBS.forEach(o=>{if(!o.on)return;const d=Math.hypot(o.x-PL.x,o.z-PL.z);if(d<bd){bd=d;b=o;}});if(b)return{x:b.x,z:b.z,label:'Verlorenes Wort'};}
  if(i===2)return{x:0,z:0,label:'Monsieur Orage'};
  return null;
}
function curTarget(){
  if(UI.target){const m=misById(UI.target);if(m&&!S.stamps[m.id]&&(!m.final||S.boss))return m;UI.target=null;}
  const i=chIdx();if(i===0)return misById('pc');if(i===2)return null;if(i===3)return misById('job');
  if(i===1&&nStamps()<5){for(const id of ORDER){const m=misById(id);if(!S.stamps[id]&&!m.final)return m;}}
  if(i>=4){for(const id of ORDER){const m=misById(id);if(!S.stamps[id]&&!m.final)return m;}}
  return null;
}
function drawMini(){
  const cv=$('mini'),g=cv.getContext('2d'),W=cv.width,H=cv.height;
  g.save();g.clearRect(0,0,W,H);g.beginPath();if(g.roundRect)g.roundRect(0,0,W,H,32);else g.rect(0,0,W,H);g.clip();
  g.fillStyle='#4a4672';g.fillRect(0,0,W,H);g.translate(W/2,H/2);g.rotate(CAMS.yaw);g.drawImage(MAPC,-(PL.x-MX0)*MS,-(PL.z-MZ0)*MS);
  const dot=(x,z,c,r,clampIt,ring)=>{let dx=(x-PL.x)*MS,dz=(z-PL.z)*MS;const d=Math.hypot(dx,dz),lim=W/2-16;if(d>lim){if(!clampIt)return;dx*=lim/d;dz*=lim/d;}g.fillStyle=c;g.strokeStyle=ring?'#fff':'#1a1440';g.lineWidth=ring?5:3;g.beginPath();g.arc(dx,dz,r,0,7);g.fill();g.stroke();};
  ORBS.forEach(o=>{if(o.on)dot(o.x,o.z,'#2ee6c5',5);});REDS.forEach(r=>{if(r.on)dot(r.x,r.z,'#ff4a6a',6);});
  if(!CAR.on)dot(CAR.x,CAR.z,'#2ec4a6',7,true);
  const tg=targetPos();
  NPCS.forEach(n=>{const done=!!S.stamps[n.m.id],lock=n.m.final&&!S.boss,isT=tg&&tg.m===n.m;dot(n.x,n.z,done?'#3ee08a':lock?'#8f8aa8':n.m.col,isT?11:8,true,isT);});
  if(tg&&!tg.m)dot(tg.x,tg.z,'#ffd23f',10,true,true);
  g.rotate(Math.PI-(CAR.on?CAR.ry:PL.ry));g.fillStyle='#fff8ee';g.strokeStyle='#1a1440';g.lineWidth=3;g.beginPath();g.moveTo(0,-14);g.lineTo(10,11);g.lineTo(0,5);g.lineTo(-10,11);g.closePath();g.fill();g.stroke();
  g.restore();
}
function updateWay(){
  const tg=targetPos(),w=$('way');if(!tg||UI.open||RACE.on){w.classList.add('hide');return;}
  const dx=tg.x-PL.x,dz=tg.z-PL.z,d=Math.hypot(dx,dz),fx=-Math.sin(CAMS.yaw),fz=-Math.cos(CAMS.yaw),rx=Math.cos(CAMS.yaw),rz=-Math.sin(CAMS.yaw);
  $('wayA').style.transform=`rotate(${Math.atan2(dx*rx+dz*rz,dx*fx+dz*fz)}rad)`;$('wayT').textContent=d<4?tg.label+': hier!':tg.label+' · '+Math.round(d)+' m';w.classList.remove('hide');
}
function hud(){
  const L=lvOf(S.xp),a=xpAt(L),b=xpAt(L+1);
  $('lvB').innerHTML=`<small>Niv.</small>${L}`;$('xpT').textContent=S.xp+' XP';$('stT').textContent=nStamps()+'/8';
  $('xpI').style.width=Math.round((S.xp-a)/(b-a)*100)+'%';$('coinC').innerHTML=IC.coin+'<span>'+S.coins+'</span>';
  const tc=todayCount();$('strk').innerHTML=IC.flame+'<span>'+(tc>=GOAL?S.streak+' Tag'+(S.streak>1?'e':''):tc+'/'+GOAL)+'</span>';$('strk').title='Tagesziel: '+GOAL+' richtige Antworten';
  const i=chIdx(),pr=chProgress();$('quest').textContent=(i<4?'Kap. '+(i+1):'Épilogue')+' · '+(pr||CH[i].s||CH[i].n);$('quest').title=CH[i].n;
}
function toast(t,c){const e=document.createElement('div');e.className='toast'+(c?' '+c:'');e.textContent=t;$('toasts').appendChild(e);setTimeout(()=>e.remove(),2500);while($('toasts').children.length>3)$('toasts').firstChild.remove();}
function addXP(n,coins){
  const L0=lvOf(S.xp),F0=FITS.filter(f=>S.coins>=f.need).length;S.xp+=n;if(coins)S.coins+=coins;
  const L1=lvOf(S.xp),F1=FITS.filter(f=>S.coins>=f.need);hud();persist();
  if(L1>L0){sfx.lvl();toast('Niveau '+L1+' erreicht!','pink');if(FW)fireworks(PL.x,PL.y+4,PL.z,90,8);}
  if(F1.length>F0)toast('Neues Outfit: '+F1[F1.length-1].n,'teal');
}
let chirpT=3;
function updateWorld(t,dt){
  UPD.forEach(f=>f(t,dt));
  let near=null,nd=3.3;
  NPCS.forEach(n=>{const dx=PL.x-n.x,dz=PL.z-n.z,d=Math.hypot(dx,dz);
    const want=d<7||UI.talk===n?Math.atan2(dx,dz):n.ry;n.C.G.rotation.y+=angD(want,n.C.G.rotation.y)*Math.min(1,dt*4);
    const wave=d<6&&!S.stamps[n.m.id]&&!UI.open&&!CAR.on;const ar=n.C.P.arms[1];ar.rotation.z=wave?2.5+Math.sin(t*9)*0.35:ar.rotation.z*Math.max(0,1-dt*6);
    animChar(n.C,0,dt);n.C.P.head.rotation.x=Math.sin(t*1.3+n.z)*0.06;blink(n.C,t);
    n.mk.position.y=3.25+Math.sin(t*2.5+n.x)*0.12;const cd=Math.hypot(CAM.position.x-n.x,CAM.position.z-n.z),tk=UI.talk===n;n.lab.visible=d<24&&cd>4.5&&!tk;n.mk.visible=cd>4&&!tk;
    if(n.bm.userData.on)n.bm.material.opacity=clamp((d-8)/24,0,0.22);
    if(d<nd&&!CAR.on){nd=d;near=n;}});
  UI.near=UI.open?null:near;blink(PL.C,t);
  ORBS.forEach(o=>{if(!o.on)return;o.c.rotation.y+=dt*1.6;o.c.rotation.x+=dt*0.7;o.G.position.y=1.15+Math.sin(t*2+o.x)*0.18;
    if(!UI.open&&!CAR.on&&Math.hypot(PL.x-o.x,PL.z-o.z)<1.35&&PL.y<1.6){o.on=false;o.G.visible=false;sfx.orb();openOrb(o);}});
  CARS.forEach(c=>{if(!c.G.visible)return;const q=carPos(c.p);let stop=false,hk=false;
    for(const P of[[PL.x,PL.z],[CAR.x,CAR.z]]){const rx=P[0]-q[0],rz=P[1]-q[1],al=rx*q[2]+rz*q[3],lat=Math.abs(rx*q[3]-rz*q[2]);if(al>0&&al<7.5&&lat<2.2){stop=true;hk=true;}}
    let gap=999;CARS.forEach(o=>{if(o!==c){const g=((o.p-c.p)%CARL+CARL)%CARL;if(g<gap)gap=g;}});if(gap<9)stop=true;
    c.v+=((stop?0:9)-c.v)*Math.min(1,dt*(stop?6:1.4));if(hk&&c.honk<=0&&Math.hypot(PL.x-q[0],PL.z-q[1])<30){sfx.honk();c.honk=4;}c.honk-=dt;
    c.p+=c.v*dt;const p=carPos(c.p);c.G.position.set(p[0],0,p[1]);c.ry+=angD(Math.atan2(p[2],p[3]),c.ry)*Math.min(1,dt*7);c.G.rotation.y=c.ry;});
  BIRDS.forEach(b=>{b.t+=dt;const P=b.G.position;
    if(b.st===0){b.h.position.y=0.33-Math.max(0,Math.sin(b.t*5))*0.08;
      if(Math.hypot(PL.x-P.x,PL.z-P.z)<(CAR.on?6:2.8)&&Math.hypot(PL.vx,PL.vz)>1){b.st=1;b.t=0;const dx=P.x-PL.x,dz=P.z-PL.z,n=Math.hypot(dx,dz)||1;b.vx=dx/n*5+rnd(-1,1);b.vz=dz/n*5+rnd(-1,1);b.vy=rnd(3,5);b.G.rotation.y=Math.atan2(b.vx,b.vz);if(Math.random()<0.5)sfx.chirp();}}
    else{P.x+=b.vx*dt;P.z+=b.vz*dt;P.y+=b.vy*dt;b.vy+=dt*0.6;b.G.scale.y=1+Math.sin(b.t*30)*0.25;
      if(b.t>3){b.st=0;b.G.scale.y=1;const a=rnd(0,Math.PI*2),r=rnd(5,9.5);P.set(Math.cos(a)*r,0.18,Math.sin(a)*r);b.G.rotation.y=rnd(0,7);}}});
  chirpT-=dt;if(chirpT<=0){chirpT=rnd(2,6);if(TOD.night<0.5&&S.amb&&started)sfx.chirp();}
  const wd=Math.max(clamp(1-Math.hypot(PL.x,PL.z)/14,0,1),clamp(1-Math.abs(PL.z+60)/14,0,1));ambUpdate(wd,TOD.night>0.5);
}
function blink(C,t){const e=C.P.eyes;if(!e)return;const s=((t+C.bo)%4.2)<0.12?0.15:1;e.forEach(x=>{x.scale.y=s;});}
