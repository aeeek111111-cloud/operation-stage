
const BLD=[],TOD={t:0.08,night:0,sd:null},CRO=[],MEMS=[];let STARS=null,MOON=null,SPRAY=null,BARGE=null,LPOOL=null;const LGLOW=[];
const TODK=[[0,0x3a6fd0,0x9cc5ff,0xffd2ae,0xf3c7a3,0xffe2bf,1,0.78,0,0.62],[0.22,0x2b4c9e,0x8fb2f2,0xffc29a,0xf2b997,0xffd8ad,0.95,0.72,0,0.5],[0.32,0x283f8c,0xb8889f,0xff9a63,0xe9967a,0xff9a5a,0.75,0.6,0.15,0.22],[0.42,0x0b1033,0x1d2a63,0x463a78,0x252a5c,0x8fa6ff,0.2,0.3,1,0.7],[0.62,0x0b1033,0x1d2a63,0x463a78,0x252a5c,0x8fa6ff,0.2,0.3,1,0.7],[0.74,0x34559f,0xe3a7bd,0xffc98f,0xefb9a4,0xffc08a,0.7,0.58,0.2,0.25],[0.86,0x3a6fd0,0x9cc5ff,0xffd2ae,0xf3c7a3,0xffe2bf,0.95,0.75,0,0.55],[1,0x3a6fd0,0x9cc5ff,0xffd2ae,0xf3c7a3,0xffe2bf,1,0.78,0,0.62]];
let C1=null,C2=null;
function lc(a,b,f){if(!C1){C1=new T3.Color();C2=new T3.Color();}return C1.setHex(a).lerp(C2.setHex(b),f);}
function applyTOD(){
  const t=TOD.t;let i=0;while(i<TODK.length-2&&t>TODK[i+1][0])i++;const A=TODK[i],B=TODK[i+1],f=clamp((t-A[0])/(B[0]-A[0]),0,1),L=(a,b)=>a+(b-a)*f;
  const u=SKY.material.uniforms;u.top.value.copy(lc(A[1],B[1],f));u.mid.value.copy(lc(A[2],B[2],f));u.bot.value.copy(lc(A[3],B[3],f));
  SCN.fog.color.copy(lc(A[4],B[4],f));SUN.color.copy(lc(A[5],B[5],f));SUN.intensity=L(A[6],B[6]);HEMI.intensity=L(A[7],B[7]);
  const n=L(A[8],B[8]);TOD.night=n;TOD.sd=(TOD.sd||new T3.Vector3()).set(-0.55,L(A[9],B[9]),0.56).normalize();
  HEMI.color.setHex(n>0.5?0x8e9ad8:0xcfdcff);NM.forEach(o=>{o.m.emissiveIntensity=o.b+n*o.k;});
  if(STARS)STARS.material.opacity=n*0.9;if(MOON)MOON.visible=n>0.35;SUNM.visible=n<0.6;SUNM.material.color.copy(lc(0xfff0c2,0xffa060,clamp((0.32-Math.abs(t-0.3))*3,0,1)));
  LGLOW.forEach(m=>{m.opacity=0.12+n*0.78;});if(LPOOL){LPOOL.opacity=n*0.95;LPOOL.visible=n>0.03;}
}
function plaque(x,y,z,ry,text){const t=ctex(512,128,(g,w,h)=>{g.fillStyle='#1f3f8f';g.fillRect(0,0,w,h);g.strokeStyle='#fff';g.lineWidth=8;g.strokeRect(10,10,w-20,h-20);g.fillStyle='#fff';g.font=`700 52px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+2,w-50);});
  const m=new T3.Mesh(new T3.PlaneGeometry(2.4,0.6),new T3.MeshLambertMaterial({map:t}));m.position.set(x,y,z);m.rotation.y=ry;SCN.add(m);}
function glowMat(col){return spriteTex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,4,64,64,62);r.addColorStop(0,col);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,w,h);});}
function buildProps(){
  const sp=new Float32Array(1500);for(let i=0;i<500;i++){const a=Math.random()*Math.PI*2,e=Math.random()*1.3+0.12,r=420;sp[i*3]=Math.cos(a)*Math.cos(e)*r;sp[i*3+1]=Math.sin(e)*r;sp[i*3+2]=Math.sin(a)*Math.cos(e)*r;}
  const sg=new T3.BufferGeometry();sg.setAttribute('position',new T3.BufferAttribute(sp,3));STARS=new T3.Points(sg,new T3.PointsMaterial({size:2,sizeAttenuation:false,color:0xffffff,transparent:true,opacity:0,fog:false,depthWrite:false}));SCN.add(STARS);
  MOON=new T3.Mesh(new T3.SphereGeometry(9,16,12),new T3.MeshBasicMaterial({color:0xf4f1ff,fog:false}));SCN.add(MOON);
  const gl=glowMat('rgba(255,214,140,.95)');gl.blending=T3.AdditiveBlending;gl.transparent=true;LGLOW.push(gl);LAMPS.forEach(l=>{const s=new T3.Sprite(gl);s.scale.set(2.6,2.6,1);s.position.set(l[0],4.68,l[1]);SCN.add(s);});
  {const pt=ctex(128,128,(c,w,h)=>{const r=c.createRadialGradient(64,64,2,64,64,63);r.addColorStop(0,'rgba(255,196,120,.8)');r.addColorStop(0.45,'rgba(255,168,90,.3)');r.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=r;c.fillRect(0,0,w,h);});
   LPOOL=new T3.MeshBasicMaterial({map:pt,transparent:true,depthWrite:false,blending:T3.AdditiveBlending,opacity:0,polygonOffset:true,polygonOffsetFactor:-2});
   const pg=new T3.PlaneGeometry(6.5,6.5);pg.rotateX(-Math.PI/2);const im=new T3.InstancedMesh(pg,LPOOL,LAMPS.length),mm=new T3.Matrix4();LAMPS.forEach((l,i)=>{mm.makeTranslation(l[0],0.2,l[1]);im.setMatrixAt(i,mm);});im.renderOrder=2;SCN.add(im);}
  const pt=ctex(256,128,(g,w,h)=>{g.fillStyle='#f1eadc';g.fillRect(0,0,w,h);[['THÉÂTRE','#e8344e'],['CONCERT','#2e6fd8'],['STAGE ?','#ffd23f'],['CINÉMA','#2ec4a6']].forEach((p,i)=>{g.fillStyle=p[1];g.fillRect(i*64+4,8,56,112);g.fillStyle='#1a1440';g.font=`700 13px ${FONT}`;g.textAlign='center';g.save();g.translate(i*64+32,64);g.rotate(-Math.PI/2);g.fillText(p[0],0,4);g.restore();});},true);pt.repeat.set(2,1);
  const dg=mat(0x2f5d46);[[-10.2,-4.2],[10.2,4.2]].forEach(([x,z])=>{cyl(0.72,0.78,0.3,16,dg,x,0.33,z);cyl(0.62,0.62,2.6,16,new T3.MeshLambertMaterial({map:pt}),x,1.78,z);cyl(0.72,0.66,0.18,16,dg,x,3.15,z);
    const d=new T3.Mesh(new T3.SphereGeometry(0.66,16,8,0,Math.PI*2,0,Math.PI/2),dg);d.position.set(x,3.24,z);SCN.add(d);cyl(0.06,0.06,0.5,6,dg,x,4.05,z);COL.push({cx:x,cz:z,r:0.85});});
  const kx=-16.5,kz=-53.7;cyl(1.25,1.25,2.4,8,mat(0x2f5d46),kx,1.38,kz);const kd=new T3.Mesh(new T3.SphereGeometry(1.45,8,6,0,Math.PI*2,0,Math.PI/2),mat(0x23463a));kd.position.set(kx,2.58,kz);kd.castShadow=true;SCN.add(kd);
  const ks=ctex(512,64,(g,w,h)=>{g.fillStyle='#23463a';g.fillRect(0,0,w,h);g.fillStyle='#ffd23f';g.font=`700 40px ${FONT}`;g.textAlign='center';g.textBaseline='middle';for(let i=0;i<2;i++)g.fillText('JOURNAUX · LIVRES',w/4+i*w/2,h/2,w/2-10);},true);cyl(1.3,1.3,0.45,8,new T3.MeshLambertMaterial({map:ks}),kx,2.35,kz);COL.push({cx:kx,cz:kz,r:1.5});
  const bs=new T3.Group();bs.position.set(-20.3,0.18,23);bs.rotation.y=Math.PI/2;SCN.add(bs);box(3.4,0.12,1.5,mat(0x2b2733),0,2.3,0,true,true,bs);
  box(3.4,2.1,0.06,new T3.MeshLambertMaterial({color:0xbfe3ff,transparent:true,opacity:0.35}),0,1.2,-0.7,false,false,bs);box(2.6,0.1,0.45,mat(0x8a5a3c),0,0.5,-0.4,true,true,bs);for(const s of[-1,1])box(0.08,2.3,0.08,M.iron,s*1.65,1.15,-0.7,true,true,bs);
  const bt=ctex(128,128,(g)=>{g.fillStyle='#2e6fd8';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.fillStyle='#fff';g.font=`700 30px ${FONT}`;g.textAlign='center';g.fillText('BUS',64,52);g.font=`700 44px ${FONT}`;g.fillText('80',64,98);});
  const bsg=new T3.Mesh(new T3.CircleGeometry(0.4,20),new T3.MeshLambertMaterial({map:bt,side:T3.DoubleSide}));bsg.position.set(2.2,2.6,0.4);bs.add(bsg);box(0.07,2.5,0.07,M.iron,2.2,1.25,0.4,true,true,bs);COL.push({x0:-21.1,x1:-19.5,z0:21.2,z1:24.8});
  const mx=-6,mz=8.9;box(3.2,0.04,2,mat(0x1a1830),mx,0.2,mz,false,true);for(const s of[-1,1]){box(3.2,0.08,0.08,M.iron,mx,1.05,mz+s*1,false,false);box(0.08,0.08,2,M.iron,mx+s*1.6,1.05,mz,false,false);}
  const mt=ctex(256,64,(g,w,h)=>{g.fillStyle='#1f6b4a';g.fillRect(0,0,w,h);g.fillStyle='#ffe9a8';g.font=`700 40px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('MÉTRO',w/2,h/2+2);});
  const mm=new T3.MeshLambertMaterial({map:mt,emissiveMap:mt,emissive:0xffffff,emissiveIntensity:0.1});NM.push({m:mm,b:0.1,k:0.7});box(1.8,0.45,0.1,mm,mx,2.4,mz+1.05,false,false);for(const s of[-1,1])box(0.08,2.4,0.08,M.iron,mx+s*0.95,1.2,mz+1.05,false,false);COL.push({x0:mx-1.7,x1:mx+1.7,z0:mz-1.1,z1:mz+1.1});
  const BO=[];for(const s of[-1,1])for(let k=-9;k<=9;k+=2.25){if(Math.abs(k)<2.6||Math.abs(k)>8)continue;BO.push([k,0.55,s*10.6],[s*10.6,0.55,k]);}
  inst(new T3.CylinderGeometry(0.1,0.12,0.75,8),M.iron,BO,false);BO.forEach(b=>COL.push({cx:b[0],cz:b[2],r:0.16}));
  inst(new T3.CylinderGeometry(0.45,0.45,0.03,16),mat(0x2b2a36),[[15,0.016,30],[-15,0.016,-30],[30,0.016,15],[-30,0.016,-15],[45,0.016,10],[-45,0.016,-10],[10,0.016,45],[-10,0.016,-45],[15,0.016,-5],[-5,0.016,15]],false);
  [[-21.45,3.3,-7,Math.PI/2,'PLACE DES MOTS'],[21.45,3.3,7,-Math.PI/2,'PLACE DES MOTS'],[-7,3.3,-21.45,0,'RUE DU STAGE'],[7,3.3,21.45,Math.PI,'RUE DES NOMBRES'],[21.45,3.3,-7,-Math.PI/2,'AV. DU PASSÉ COMPOSÉ'],[-30,3.3,-38.55,Math.PI,'QUAI DES VERBES']].forEach(p=>plaque(...p));
  const FB=[],FL=[],DO=[];
  BLD.forEach(b=>{if(b.o.flat||b.o.glass)return;const hw=b.w/2+0.32,hd=b.d/2+0.32,i7=7.4;
    for(const k of[-6,-2,2,6]){FB.push([b.cx+k,6.98,b.cz+hd],[b.cx+k,6.98,b.cz-hd],[b.cx+hw,6.98,b.cz+k,Math.PI/2],[b.cx-hw,6.98,b.cz+k,Math.PI/2]);}
    for(const k of[-5,0,5]){const y=b.h+0.5+1.35;DO.push([b.cx+k,y,b.cz+i7],[b.cx+k,y,b.cz-i7],[b.cx+i7,y,b.cz+k,Math.PI/2],[b.cx-i7,y,b.cz+k,Math.PI/2]);}});
  inst(new T3.BoxGeometry(0.95,0.28,0.3),mat(0x3d6b3f),FB,false);
  const fl=inst(new T3.IcosahedronGeometry(0.22,0),mat(0xffffff),FB.map(p=>[p[0],p[1]+0.22,p[2],p[3]||0,1]),false);const fc=[0xff5d8f,0xe8344e,0xffd23f,0xc77dff,0xff9f43];const cc=new T3.Color();FB.forEach((p,i)=>{fl.setColorAt(i,cc.setHex(fc[i%5]));});if(fl.instanceColor)fl.instanceColor.needsUpdate=true;void FL;
  const dt=ctex(64,64,(g)=>{g.fillStyle='#56627a';g.fillRect(0,0,64,64);g.fillStyle='#efe8da';g.fillRect(14,10,36,46);g.fillStyle='#2f4f6f';g.fillRect(18,14,28,40);g.fillStyle='#efe8da';g.fillRect(31,14,2,40);});
  const dm=new T3.MeshLambertMaterial({map:dt,emissiveMap:dt,emissive:0xffcf7a,emissiveIntensity:0});NM.push({m:dm,b:0,k:0.35});inst(new T3.BoxGeometry(1.3,1.5,1.3),dm,DO,true);
  [[-37,22,1.6,1.1],[31.5,-53,1.8,1.0],[39.8,21.5,1.4,1.25]].forEach(([x,z,s,h])=>{box(s,h,s,M.stone,x,h/2+0.18,z);BLOCKS.push({x0:x-s/2,x1:x+s/2,z0:z-s/2,z1:z+s/2,y:h+0.18});});
  BARGE=new T3.Group();box(3.2,1.1,18,mat(0x8a2f3a),0,0,0,true,true,BARGE);box(2.4,1.2,6,mat(0xf1eadc),0,1.1,-3,true,true,BARGE);box(0.5,1.2,0.5,mat(0x1a1440),0,2.2,-4,true,true,BARGE);box(2.8,0.1,8,mat(0x3d6b3f),0,0.6,4,false,true,BARGE);
  BARGE.rotation.y=Math.PI/2;BARGE.position.set(-140,-2.6,-71);SCN.add(BARGE);UPD.push((t,dt)=>{BARGE.position.x+=dt*2.6;if(BARGE.position.x>160)BARGE.position.x=-160;BARGE.position.y=-2.6+Math.sin(t*1.2)*0.06;});
  SPRAY=new T3.InstancedMesh(new T3.SphereGeometry(0.08,6,4),new T3.MeshBasicMaterial({color:0xe6f6ff,transparent:true,opacity:0.75}),48);SPRAY.frustumCulled=false;SCN.add(SPRAY);
  const so=new T3.Object3D();UPD.push(t=>{for(let i=0;i<48;i++){const a=i/48*Math.PI*2,ph=((t*0.9+i*0.137)%1),r=0.3+ph*1.25,y=3.25+ph*1.1-ph*ph*2.6;so.position.set(Math.cos(a)*r,Math.max(0.95,y),Math.sin(a)*r);so.scale.setScalar(1-ph*0.5);so.updateMatrix();SPRAY.setMatrixAt(i,so.matrix);}SPRAY.instanceMatrix.needsUpdate=true;});
  const crm=new T3.MeshLambertMaterial({color:0xf2b53c,emissive:0x8a5a10,emissiveIntensity:0.6}),cg=glowMat('rgba(255,210,90,.9)');
  [[-37,22,1.28],[31.5,-53,1.18],[39.8,21.5,1.43],[0,-75,0.3],[9.8,58,0.18],[-39.5,39.5,0.18],[39.6,-38.5,0.18],[-48.5,2,0],[-27.5,-54.6,0.18],[25,10.8,0],[-10.4,-10.4,0.18],[48.5,48.5,0]].forEach(([x,z,y],i)=>{
    const G=new T3.Group();const c=new T3.Mesh(new T3.TorusGeometry(0.32,0.15,8,14,Math.PI*1.35),crm);c.rotation.z=0.6;G.add(c);const s=new T3.Sprite(cg);s.scale.set(1.5,1.5,1);G.add(s);G.position.set(x,y+0.85,z);SCN.add(G);CRO.push({G,x,z,y,i});});
  MEMP.forEach(p=>{const s=new T3.Sprite(memMat(p,false));s.scale.set(1.1,1.1,1);s.position.set(p.x,2.4,p.z);SCN.add(s);MEMS.push({p,s,big:false});});
}
function memMat(p,found){
  if(!found)return spriteTex(128,128,(g)=>{g.fillStyle='rgba(255,210,63,.95)';g.strokeStyle='#1a1440';g.lineWidth=7;g.beginPath();g.arc(64,64,52,0,7);g.fill();g.stroke();g.fillStyle='#1a1440';g.font=`700 64px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('?',64,68);});
  return spriteTex(512,200,(g,w,h)=>{g.fillStyle='rgba(255,248,238,.96)';g.strokeStyle='#ffd23f';g.lineWidth=10;g.beginPath();if(g.roundRect)g.roundRect(8,8,w-16,h-16,30);else g.rect(8,8,w-16,h-16);g.fill();g.stroke();
    g.textAlign='center';g.fillStyle='#1a1440';g.font=`600 30px ${FONT}`;g.fillText('Erinnerungsort · '+p.inf,w/2,58,w-40);let fs=44;g.font=`700 ${fs}px ${FONT}`;while(fs>24&&g.measureText(p.fr).width>w-44){fs-=2;g.font=`700 ${fs}px ${FONT}`;}g.fillText(p.fr,w/2,118,w-40);g.fillStyle='#e8344e';g.font=`700 34px ${FONT}`;g.fillText(p.inf+' → '+p.p,w/2,166,w-40);});
}
