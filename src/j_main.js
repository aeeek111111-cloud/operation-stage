
let last=0,started=false,mini=0,todA=0;
function frame(ts){
  const dt=last?Math.min(0.05,(ts-last)/1000):0;last=ts;const t=ts/1000;
  try{
    TOD.t=S.tod?[0,0.1,0.3,0.5][S.tod]:(TOD.t+dt/600)%1;todA-=dt;if(todA<=0&&!(BOSS.boltT>0)){todA=0.2;applyTOD();}
    if(started){if(CAR.on)updateCar(dt);else updatePlayer(dt);}
    updateWorld(t,dt);updateActivities(t,dt);
    if(started){updateCamera(dt);if((mini++&1)===0)drawMini();updateWay();}
    else{const a=t*0.07;CAM.position.set(Math.sin(a)*26,11+Math.sin(t*0.3),Math.cos(a)*26+3);CAM.lookAt(0,6,-2);SKY.position.copy(CAM.position);STARS.position.copy(CAM.position);
      const sd=TOD.sd;SUN.position.set(sd.x*90,sd.y*90,sd.z*90);SUN.target.position.set(0,0,0);SUNM.position.set(CAM.position.x+sd.x*400,CAM.position.y+sd.y*220,CAM.position.z+sd.z*400);}
    R.render(SCN,CAM);
  }catch(e){console.error(e);}
  requestAnimationFrame(frame);
}
function resize(){if(!R)return;R.setSize(innerWidth,innerHeight,false);CAM.aspect=innerWidth/innerHeight;CAM.updateProjectionMatrix();}
async function boot(hot){
  let ls=null;try{ls=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){}
  load(ls);if(hot&&typeof hot==='object'&&Object.keys(hot).length)load(hot);
  if(!T3){$('loadT').textContent='Die 3D-Welt konnte nicht laden. Prüf deine Verbindung und lade die Seite neu.';return;}
  try{await Promise.race([document.fonts?document.fonts.ready:Promise.resolve(),new Promise(r=>setTimeout(r,1500))]);}catch(e){}
  try{initGL();initVecs();buildCity();buildProps();buildNPCs();buildCars();buildBirds();buildPlayerCar();buildRaceGates();buildFireworks();buildBoss();makePlayer();buildOrbs();buildReds();buildMap();refreshNPCs();
    if(S.boss)bossFriendly();applyTOD();}
  catch(e){console.error(e);$('loadT').textContent='3D wird auf diesem Gerät leider nicht unterstützt.';return;}
  $('menuB').innerHTML=IC.book;$('shX').innerHTML=IC.x;$('hornB').innerHTML=IC.horn;
  bindInput();$('menuB').onclick=()=>{sfx.tap();openCarnet();};$('shX').onclick=closeSheet;
  addEventListener('resize',resize);
  initCaps().catch(()=>{});
  $('loadT').textContent=S.xp?`Niveau ${lvOf(S.xp)} · ${nStamps()} von 8 Stempeln · ${CH[chIdx()].n}`:'';$('playB').textContent=S.xp?'Weiterspielen':'Spielen';$('playB').classList.remove('hide');
  $('playB').onclick=()=>{audio();sfx.ok();musStart();ambStart();started=true;$('title').classList.add('hide');$('hud').classList.remove('hide');$('acts').classList.remove('hide');
    if(!S.tut&&!fine())$('jhint').classList.remove('hide');hud();updateCamera(0,true);carUI();
    if(!S.intro)introStory();else{toast('Willkommen zurück, '+(S.name||'Max')+'!','teal');setTimeout(chapterCheck,800);}};
  requestAnimationFrame(frame);
}
let hh=null;try{hh=window.claude&&window.claude.hot;}catch(e){}
try{if(hh&&typeof hh.snapshot==='function')hh.snapshot(()=>S);}catch(e){}
if(hh&&typeof hh.ready==='function')hh.ready(boot);else boot((hh&&hh.data)||{});
})();
