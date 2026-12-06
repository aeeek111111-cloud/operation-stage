
function slab(cx,cz,w,d,y,m){const s=box(w,y,d,m,cx,y/2,cz,false,true);SLABS.push({x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,y});return s;}
function inst(geo,m,list,cast){const im=new T3.InstancedMesh(geo,m,list.length),o=new T3.Object3D();list.forEach((p,i)=>{o.position.set(p[0],p[1],p[2]);o.rotation.set(0,p[3]||0,0);o.scale.setScalar(p[4]||1);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.instanceMatrix.needsUpdate=true;im.castShadow=cast!==false;im.receiveShadow=true;SCN.add(im);return im;}
const TREES=[],LAMPS=[];
function tree(x,z,s){TREES.push([x,z,s||rnd(.85,1.2)]);COL.push({cx:x,cz:z,r:0.45});}
function lamp(x,z){LAMPS.push([x,z]);COL.push({cx:x,cz:z,r:0.25});}
function bench(x,z,ry){const G=new T3.Group();G.position.set(x,0.18,z);G.rotation.y=ry;SCN.add(G);box(1.8,0.1,0.55,mat(0x8a5a3c),0,0.48,0,true,true,G);box(1.8,0.45,0.08,mat(0x8a5a3c),0,0.8,-0.25,true,true,G);for(const s of[-1,1])box(0.08,0.45,0.5,M.iron,s*0.8,0.22,0,true,true,G);COL.push({cx:x,cz:z,r:0.7});}
function plaza(){
  cyl(3.7,3.9,0.7,28,M.stone,0,0.35+0.18,0);
  const w=cyl(3.3,3.3,0.08,28,mat(0x5aa0e0),0,0.72+0.18,0);w.castShadow=false;
  cyl(0.35,0.55,2.0,10,M.stone,0,1.1+0.18,0);cyl(1.4,0.45,0.4,16,M.stone,0,2.2+0.18,0);cyl(0.2,0.3,0.9,8,M.stone,0,2.8+0.18,0);
  const jm=new T3.MeshBasicMaterial({color:0xd8f0ff,transparent:true,opacity:.6});
  const jets=[];for(let i=0;i<6;i++){const a=i/6*Math.PI*2,j=new T3.Mesh(new T3.ConeGeometry(0.12,1.4,6),jm);j.position.set(Math.cos(a)*1.3,2.75,Math.sin(a)*1.3);j.rotation.z=Math.cos(a)*0.9;j.rotation.x=-Math.sin(a)*0.9;SCN.add(j);jets.push(j);}
  UPD.push(t=>{jets.forEach((j,i)=>{j.scale.y=0.8+Math.sin(t*6+i)*0.2;});});
  COL.push({cx:0,cz:0,r:4.1});
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;bench(Math.cos(a)*7.2,Math.sin(a)*7.2,-a+Math.PI/2);}
  for(const sx of[-1,1])for(const sz of[-1,1]){box(1.6,0.6,1.6,M.stone,sx*8.8,0.48,sz*8.8);tree(sx*8.8,sz*8.8,1.05);}
}
function park(){
  const g=box(21,0.06,21,M.grass,-30,0.21,30,false,true);void g;
  box(3,0.07,21,mat(0xd9cdb0),-30,0.22,30,false,true);box(21,0.07,3,mat(0xd9cdb0),-30,0.225,30,false,true);
  [[-36,24],[-24,24],[-36,36],[-24,36],[-38.5,30],[-21.5,30],[-30,38.5],[-30,21.5]].forEach(p=>tree(p[0],p[1],rnd(1,1.35)));
  bench(-33,27.5,0);bench(-27,32.5,Math.PI);
}
function water(){
  const wm=new T3.Mesh(new T3.PlaneGeometry(700,26),M.water);wm.rotation.x=-Math.PI/2;wm.position.set(0,-3,-68);wm.receiveShadow=true;SCN.add(wm);
  const sh=ctex(128,128,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=2;for(let i=0;i<14;i++){const x=Math.random()*w,y=Math.random()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+18+Math.random()*20,y);g.stroke();}},true);
  sh.repeat.set(60,3);const sm=new T3.Mesh(new T3.PlaneGeometry(700,26),new T3.MeshBasicMaterial({map:sh,transparent:true,depthWrite:false}));sm.rotation.x=-Math.PI/2;sm.position.set(0,-2.95,-68);SCN.add(sm);
  UPD.push((t,dt)=>{sh.offset.x+=dt*0.02;sh.offset.y=Math.sin(t*0.5)*0.02;});
  box(700,3.4,1,mat(0xb9ad95),0,-1.5,-56.5,false,true);box(700,3.4,1,mat(0xb9ad95),0,-1.5,-80.5,false,true);
  slab(0,-53,120,6,0.18,M.walk);
  const PO=[];for(const s of[-1,1]){const x0=s<0?-60:4,x1=s<0?-4:60;box(x1-x0,0.12,0.12,M.iron,(x0+x1)/2,1.1,-55.8,false,false);for(let x=x0;x<=x1;x+=2)PO.push([x,0.65,-55.8]);COL.push({x0,x1,z0:-56.3,z1:-55.3});}
  inst(new T3.BoxGeometry(0.08,0.95,0.08),M.iron,PO,false);
  for(let x=-44;x<=44;x+=11){if(Math.abs(x)<6)continue;(Math.round(x/11)%2?lamp:tree)(x,-51.2);}
  const st=mat(0xd4c7ad);box(8.6,0.5,24,st,0,0.05,-68);SLABS.push({x0:-4.3,x1:4.3,z0:-80,z1:-56,y:0.3});
  for(const s of[-1,1]){box(0.45,0.7,24,st,s*4.1,0.6,-68);COL.push({x0:s*4.1-0.4,x1:s*4.1+0.4,z0:-80,z1:-56});
    for(const zc of[-62,-68,-74]){const a=new T3.Mesh(new T3.TorusGeometry(3.05,0.38,6,18,Math.PI),st);a.rotation.y=Math.PI/2;a.position.set(s*4.0,-3,zc);SCN.add(a);}
    for(const zc of[-65,-71])box(0.9,3.3,1.2,st,s*3.9,-1.4,zc,false,false);
    lamp(s*3.6,-59);lamp(s*3.6,-77);}
  box(7.8,3.3,0.8,st,0,-1.4,-65,false,false);box(7.8,3.3,0.8,st,0,-1.4,-71,false,false);
}
function tower(x,z){
  const G=new T3.Group();G.position.set(x,0,z);SCN.add(G);const mt=M.bronze;
  for(const sx of[-1,1])for(const sz of[-1,1]){const l=box(4,40,4,mt,sx*13,18,sz*13,false,false,G);l.rotation.z=sx*0.3;l.rotation.x=-sz*0.3;}
  for(const sz of[-1,1]){const a=new T3.Mesh(new T3.TorusGeometry(8.5,0.7,6,18,Math.PI),mt);a.position.set(0,6,sz*12);G.add(a);}
  box(21,2,21,mt,0,36,0,false,false,G);
  const m1=new T3.Mesh(new T3.CylinderGeometry(4.2,8.5,34,4,1),mt);m1.geometry.rotateY(Math.PI/4);m1.position.y=53;G.add(m1);
  box(10,1.5,10,mt,0,70,0,false,false,G);
  const m2=new T3.Mesh(new T3.CylinderGeometry(0.8,3.6,38,4,1),mt);m2.geometry.rotateY(Math.PI/4);m2.position.y=89;G.add(m2);
  cyl(0.3,0.3,9,6,mt,0,112,0,G);
}
function buildCity(){
  const g1=new T3.Mesh(new T3.PlaneGeometry(700,356),M.road);g1.rotation.x=-Math.PI/2;g1.position.set(0,0,122);g1.receiveShadow=true;SCN.add(g1);
  const g2=new T3.Mesh(new T3.PlaneGeometry(700,300),mat(0x5a5668));g2.rotation.x=-Math.PI/2;g2.position.set(0,0,-231);g2.receiveShadow=true;SCN.add(g2);
  const SB={};MIS.forEach(m=>{if(m.block)SB[m.block.join(',')]=m;});
  let v=0;
  for(const bx of[-60,-30,0,30,60])for(const bz of[-30,0,30,60]){
    slab(bx,bz,22,22,0.18,(bx===0&&bz===0)?M.plaza:M.walk);
    if(bx===0&&bz===0){plaza();continue;}
    if(bx===-30&&bz===30){park();continue;}
    const m=SB[bx+','+bz];
    if(m){building(bx,bz,17,17,m.id==='job'?42:m.id==='dle'?7.5:16+(v*7)%5,v++,{glass:m.id==='job',flat:m.id==='dle'});shopfront(m);}
    else building(bx,bz,17,17,14+(v*5)%8,v++);
    if(Math.abs(bx)<=30&&bz<=30)for(const sx of[-1,1])for(const sz of[-1,1])lamp(bx+sx*10.3,bz+sz*10.3);
  }
  for(let i=0;i<30;i++){const a=i/30*Math.PI*2,r=105+(i%3)*16,x=Math.cos(a)*r,z=Math.sin(a)*r*0.9+12;if(z<-70)continue;building(x,z,18,18,15+(i*7)%10,i,{lite:1});}
  for(let x=-120;x<=120;x+=22)building(x,-98-(Math.abs(x)%3)*4,18,12,13+(Math.abs(x*3)%9),Math.abs(x)/22|0,{lite:1});
  water();tower(42,-165);
  const RD=[-45,-15,15,45],far=(v)=>Math.min(...RD.map(r=>Math.abs(v-r)))>6,LN=[],CW=[];
  for(const x of RD)for(let z=-49;z<=49;z+=4)if(far(z))LN.push([x,0.011,z,0]);
  for(const z of RD)for(let x=-49;x<=49;x+=4)if(far(x))LN.push([x,0.011,z,Math.PI/2]);
  for(const s of[-1,1])for(let k=-4;k<=4;k++){CW.push([s*15+k,0.012,0,0]);CW.push([0,0.012,s*15+k,Math.PI/2]);}
  inst(new T3.BoxGeometry(0.18,0.02,2),M.line,LN,false);inst(new T3.BoxGeometry(0.55,0.02,3),M.line,CW,false);
  for(const z of[-30,0,30])for(const x of[-45,45])tree(x+(x<0?4.7:-4.7),z+5);
  inst(new T3.CylinderGeometry(0.18,0.26,2.4,6),M.trunk,TREES.map(t=>[t[0],1.2+0.18,t[1],0,t[2]]));
  inst(new T3.IcosahedronGeometry(1.7,0),M.leaf,TREES.filter((t,i)=>i%2===0).map(t=>[t[0],3.4*t[2]+0.18,t[1],t[0],t[2]]));
  inst(new T3.IcosahedronGeometry(1.7,0),M.leaf2,TREES.filter((t,i)=>i%2===1).map(t=>[t[0],3.4*t[2]+0.18,t[1],t[1],t[2]]));
  inst(new T3.CylinderGeometry(0.07,0.11,4.4,6),M.iron,LAMPS.map(l=>[l[0],2.2+0.18,l[1]]));
  inst(new T3.SphereGeometry(0.3,10,8),new T3.MeshBasicMaterial({color:0xffe6a8}),LAMPS.map(l=>[l[0],4.5+0.18,l[1]]),false);
}
