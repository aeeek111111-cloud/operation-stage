
const T3=window.THREE;
let R=null,SCN,CAM,SUN,SKY,SUNM,HEMI;
const COL=[],SLABS=[],BLOCKS=[],RAYM=[],UPD=[],M={},NM=[];
function mat(c,o){const k=c+(o?JSON.stringify(o):'');if(!M[k])M[k]=new T3.MeshLambertMaterial(Object.assign({color:c},o||{}));return M[k];}
function box(w,h,d,m,x,y,z,cast,recv,parent){const me=new T3.Mesh(new T3.BoxGeometry(w,h,d),m);me.position.set(x,y,z);me.castShadow=cast!==false;me.receiveShadow=recv!==false;(parent||SCN).add(me);return me;}
function cyl(rt,rb,h,seg,m,x,y,z,parent){const me=new T3.Mesh(new T3.CylinderGeometry(rt,rb,h,seg),m);me.position.set(x,y,z);me.castShadow=true;me.receiveShadow=true;(parent||SCN).add(me);return me;}
function ctex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new T3.CanvasTexture(c);if(rep)t.wrapS=t.wrapT=T3.RepeatWrapping;t.anisotropy=4;return t;}
function scaleUV(geo,w,h,d,bw,bh){const uv=geo.attributes.uv,dm=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++)for(let i=0;i<4;i++){const k=f*4+i;uv.setXY(k,uv.getX(k)*dm[f][0]/bw,uv.getY(k)*dm[f][1]/bh);}uv.needsUpdate=true;}
const ROT={s:0,n:Math.PI,e:Math.PI/2,w:-Math.PI/2},FV={s:[0,1],n:[0,-1],e:[1,0],w:[-1,0]};
const FONT='Fredoka,system-ui,sans-serif';

function facadeTex(stone,line,win,seed){
  let sd=seed;const r=()=>(sd=sd*16807%2147483647)/2147483647;const lit=[0,1,2,3].map(()=>r()<0.55);
  const draw=(g,em)=>{g.fillStyle=em?'#000':stone;g.fillRect(0,0,256,256);
    if(!em){g.fillStyle=line;g.fillRect(0,121,256,4);g.fillRect(0,249,256,4);g.fillRect(0,0,256,2);g.fillRect(0,128,256,2);}
    for(let k=0;k<4;k++){const ox=(k%2)*128,oy=(k>>1)*128;
      if(em){if(lit[k]){g.fillStyle=k%3?'#ffcf7a':'#ffe6b0';g.fillRect(ox+42,oy+24,44,74);g.fillStyle='#000';g.fillRect(ox+62,oy+24,4,74);g.fillRect(ox+42,oy+56,44,3);}continue;}
      if((k+seed)%3===0){g.fillStyle='#6e8fa8';g.fillRect(ox+22,oy+20,13,82);g.fillRect(ox+93,oy+20,13,82);g.fillStyle='#5a7890';for(let y=24;y<100;y+=6){g.fillRect(ox+22,oy+y,13,2);g.fillRect(ox+93,oy+y,13,2);}}
      g.fillStyle='#efe8da';g.fillRect(ox+36,oy+18,56,86);g.fillStyle=win;g.fillRect(ox+42,oy+24,44,74);
      g.fillStyle='rgba(255,255,255,.22)';g.beginPath();g.moveTo(ox+42,oy+66);g.lineTo(ox+70,oy+24);g.lineTo(ox+80,oy+24);g.lineTo(ox+42,oy+82);g.fill();
      g.fillStyle='#efe8da';g.fillRect(ox+62,oy+24,4,74);g.fillRect(ox+42,oy+56,44,3);g.fillRect(ox+33,oy+14,62,5);
      g.fillStyle='#2b2733';g.fillRect(ox+32,oy+96,64,3);for(let x=34;x<96;x+=6)g.fillRect(ox+x,oy+99,2,9);g.fillRect(ox+32,oy+107,64,3);}};
  return {map:ctex(256,256,g=>draw(g,false),true),em:ctex(256,256,g=>draw(g,true),true)};
}
function glassTex(){return ctex(128,128,(g,w,h)=>{g.fillStyle='#16345c';g.fillRect(0,0,w,h);g.fillStyle='#3d78b8';g.fillRect(4,4,56,56);g.fillRect(68,4,56,56);g.fillRect(4,68,56,56);g.fillRect(68,68,56,56);g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.moveTo(0,90);g.lineTo(90,0);g.lineTo(110,0);g.lineTo(0,110);g.fill();},true);}
function shopTex(col,kind){return ctex(256,96,(g,w,h)=>{
  g.fillStyle=col;g.fillRect(0,0,w,h);
  if(kind==='garage'){g.fillStyle='#9aa3b5';g.fillRect(28,10,200,86);g.fillStyle='#7d869a';for(let y=14;y<96;y+=8)g.fillRect(28,y,200,3);return;}
  g.fillStyle='#1b3b55';g.fillRect(10,12,90,78);g.fillRect(156,12,90,78);g.fillStyle='#24506f';g.fillRect(110,8,36,88);
  g.fillStyle='rgba(255,255,255,.25)';g.beginPath();g.moveTo(10,70);g.lineTo(60,12);g.lineTo(76,12);g.lineTo(10,86);g.fill();g.beginPath();g.moveTo(156,70);g.lineTo(206,12);g.lineTo(222,12);g.lineTo(156,86);g.fill();
  g.fillStyle='#ffd98a';g.fillRect(139,50,4,10);
  g.fillStyle='rgba(255,220,150,.35)';g.fillRect(14,60,82,26);g.fillRect(160,60,82,26);
});}
function signTex(text,col){return ctex(512,96,(g,w,h)=>{g.fillStyle='#1a1440';g.fillRect(0,0,w,h);g.strokeStyle=col;g.lineWidth=6;g.strokeRect(6,6,w-12,h-12);g.fillStyle=col;g.font=`700 52px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+3,w-40);});}
function stripeTex(col){return ctex(64,16,(g,w,h)=>{for(let i=0;i<8;i++){g.fillStyle=i%2?'#fff8ee':col;g.fillRect(i*8,0,8,h);}},true);}
function stoneTex(a,b){return ctex(128,128,(g,w,h)=>{g.fillStyle=a;g.fillRect(0,0,w,h);g.strokeStyle=b;g.lineWidth=2;for(let y=0;y<=h;y+=16){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();for(let x=(y/16%2)*16;x<w;x+=32){g.beginPath();g.moveTo(x,y);g.lineTo(x,y+16);g.stroke();}}},true);}

function initGL(){
  R=new T3.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(window.devicePixelRatio||1,innerWidth<700?1.75:2));
  R.setSize(innerWidth,innerHeight,false);
  R.shadowMap.enabled=true;R.shadowMap.type=T3.PCFSoftShadowMap;
  SCN=new T3.Scene();SCN.fog=new T3.Fog(0xf2b997,80,290);
  CAM=new T3.PerspectiveCamera(62,innerWidth/innerHeight,0.1,700);
  HEMI=new T3.HemisphereLight(0xcfdcff,0x6a5670,0.72);SCN.add(HEMI);
  SUN=new T3.DirectionalLight(0xffd8ad,0.95);SUN.castShadow=true;
  const sm=innerWidth<700?1024:2048;SUN.shadow.mapSize.set(sm,sm);
  const sc=SUN.shadow.camera;sc.left=-38;sc.right=38;sc.top=38;sc.bottom=-38;sc.near=1;sc.far=200;SUN.shadow.bias=-0.0006;
  SCN.add(SUN);SCN.add(SUN.target);
  SKY=new T3.Mesh(new T3.SphereGeometry(450,24,14),new T3.ShaderMaterial({side:T3.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new T3.Color(0x2b4c9e)},mid:{value:new T3.Color(0x8fb2f2)},bot:{value:new T3.Color(0xffc29a)}},
    vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top;uniform vec3 mid;uniform vec3 bot;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>.12?mix(mid,top,smoothstep(.12,.75,h)):mix(bot,mid,smoothstep(-.04,.12,h));gl_FragColor=vec4(c,1.);}'}));
  SKY.renderOrder=-1;SCN.add(SKY);
  SUNM=new T3.Mesh(new T3.SphereGeometry(16,20,12),new T3.MeshBasicMaterial({color:0xfff0c2,fog:false}));SCN.add(SUNM);
  const cm=new T3.MeshLambertMaterial({color:0xfff6ee,fog:false});
  const cin=new T3.InstancedMesh(new T3.IcosahedronGeometry(1,1),cm,56),co=new T3.Object3D();let ck=0;
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2+rnd(0,.3),r=rnd(170,300),cx=Math.cos(a)*r,cy=rnd(95,140),cz=Math.sin(a)*r;
    for(let k=0;k<4;k++){const s=rnd(8,14);co.position.set(cx+k*rnd(9,13)-18,cy+rnd(-2,3),cz+rnd(-5,5));co.scale.set(s,s*0.45,s);co.updateMatrix();cin.setMatrixAt(ck++,co.matrix);}}
  cin.frustumCulled=false;const CG=new T3.Group();CG.add(cin);SCN.add(CG);UPD.push((t,dt)=>{CG.rotation.y+=dt*0.004;});
  ['#d8cdbb','#e6dcc8','#cfc2ab','#e9e0cf','#dcc9b0','#efe6d6'].forEach((s,i)=>{const f=facadeTex(s,'#b7aa92',i%2?'#2f4f6f':'#3b5a7a',i*7+3);M['fac'+i]=new T3.MeshLambertMaterial({map:f.map,emissiveMap:f.em,emissive:0xffffff,emissiveIntensity:0});NM.push({m:M['fac'+i],b:0,k:0.85});});
  const gt=glassTex();M.glass=new T3.MeshLambertMaterial({map:gt,emissiveMap:gt,emissive:0x9cc8ff,emissiveIntensity:0});NM.push({m:M.glass,b:0,k:0.55});
  M.roofTop=mat(0x4a5266);M.slate=mat(0x56627a);M.iron=mat(0x2b2733);M.cornice=mat(0xf1eadc);M.chim=mat(0xb5653f);
  M.walk=new T3.MeshLambertMaterial({map:stoneTex('#c9c2b6','#b4ad9f')});M.walk.map.repeat.set(5,5);
  M.plaza=new T3.MeshLambertMaterial({map:stoneTex('#d9cdb8','#bfb197')});M.plaza.map.repeat.set(6,6);
  M.road=mat(0x3d3b4c);M.line=mat(0xf4efe4);M.grass=mat(0x5f9e5a);M.trunk=mat(0x6b4a3a);M.leaf=mat(0x3f8f5a);M.leaf2=mat(0x58a861);M.stone=mat(0xcbbfa8);M.water=mat(0x3c7cc6);M.bronze=mat(0x6e5843);
}

function building(cx,cz,w,d,h,v,o){
  o=o||{};
  const f=o.glass?M.glass:M['fac'+(v%6)],g=new T3.BoxGeometry(w,h,d);scaleUV(g,w,h,d,o.glass?4:6,o.glass?4:6.4);
  const m=new T3.Mesh(g,[f,f,M.roofTop,M.roofTop,f,f]);m.position.set(cx,h/2,cz);m.castShadow=!o.lite;m.receiveShadow=true;SCN.add(m);
  if(o.lite){const rg=new T3.CylinderGeometry(Math.SQRT1_2*0.62,Math.SQRT1_2,1,4,1);rg.rotateY(Math.PI/4);const rf=new T3.Mesh(rg,M.slate);rf.scale.set(w+0.3,3.6,d+0.3);rf.position.set(cx,h+1.8,cz);SCN.add(rf);return m;}
  RAYM.push(m);COL.push({x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2});BLD.push({cx,cz,w,d,h,o});
  if(o.flat||o.glass){box(w+0.4,0.5,d+0.4,o.glass?M.iron:M.cornice,cx,h+0.25,cz);return m;}
  box(w+0.5,0.32,d+0.5,M.iron,cx,6.7,cz);if(h>14)box(w+0.5,0.32,d+0.5,M.iron,cx,h-3.3,cz);
  box(w+0.8,0.5,d+0.8,M.cornice,cx,h+0.25,cz);
  const rg=new T3.CylinderGeometry(Math.SQRT1_2*0.62,Math.SQRT1_2,1,4,1);rg.rotateY(Math.PI/4);
  const rf=new T3.Mesh(rg,M.slate);rf.scale.set(w+0.3,3.6,d+0.3);rf.position.set(cx,h+0.5+1.8,cz);rf.castShadow=true;SCN.add(rf);RAYM.push(rf);
  for(const s of[-1,1])box(0.9,1.8,0.9,M.chim,cx+s*w*0.24,h+4.2,cz+s*d*0.18);
  return m;
}
function shopfront(m,bw,bh){
  const fv=FV[m.face],half=8.5,gx=m.block[0]+fv[0]*half,gz=m.block[1]+fv[1]*half;
  const G=new T3.Group();G.position.set(gx,0,gz);G.rotation.y=ROT[m.face];SCN.add(G);
  const kind=m.id==='dle'?'garage':'shop',sw=m.id==='job'?12:10;
  const shm=new T3.MeshLambertMaterial({map:shopTex(m.col,kind),emissive:0xffc477,emissiveIntensity:0});NM.push({m:shm,b:0,k:0.32});box(sw,3.8,0.36,shm,0,1.9+0.18,0.18,false,true,G);
  const stx=signTex(m.sign,m.col),sgm=new T3.MeshLambertMaterial({map:stx,emissiveMap:stx,emissive:0xffffff,emissiveIntensity:0.12});NM.push({m:sgm,b:0.12,k:0.75});const sg=box(sw*0.86,1.15,0.2,sgm,0,4.55,0.3,false,false,G);sg.userData.sign=1;
  if(m.id!=='job'&&m.id!=='dle'){const aw=new T3.MeshLambertMaterial({map:stripeTex(m.col)});aw.map.repeat.set(sw/2.2,1);const a=box(sw,0.12,1.7,aw,0,3.7,1.0,true,false,G);a.rotation.x=0.38;}
  if(m.id==='vpp'){const cr=new T3.MeshBasicMaterial({color:0x2bd46b});const c1=box(0.35,1.3,0.2,cr,sw/2+0.5,5.4,0.9,false,false,G),c2=box(1.3,0.35,0.2,cr,sw/2+0.5,5.4,0.9,false,false,G);c1.rotation.y=c2.rotation.y=Math.PI/2;box(0.1,0.1,0.8,M.iron,sw/2+0.5,5.4,0.45,false,false,G);}
  if(m.id==='pc'){const r=ROT[m.face];for(const tx of[-5,-2.6,2.6,5]){COL.push({cx:gx+tx*Math.cos(r)+2.4*Math.sin(r),cz:gz-tx*Math.sin(r)+2.4*Math.cos(r),r:0.75});cyl(0.45,0.45,0.06,12,mat(0xf1eadc),tx,0.95,2.4,G);cyl(0.05,0.05,0.75,6,M.iron,tx,0.55,2.4,G);for(const s of[-1,1]){box(0.42,0.08,0.42,mat(0xb5653f),tx+s*0.75,0.6,2.4,true,true,G);box(0.42,0.5,0.06,mat(0xb5653f),tx+s*0.95,0.85,2.4,true,true,G).rotation.y=Math.PI/2;}}}
  return G;
}
