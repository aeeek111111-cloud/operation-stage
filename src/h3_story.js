
const ORAGE_SVG='<svg viewBox="0 0 116 92" aria-hidden="true"><path d="M66 60l-11 15h9l-7 15 19-20h-9l8-10z" fill="#ffd23f" stroke="#1a1440" stroke-width="2.5" stroke-linejoin="round"/><g fill="#1a1440"><circle cx="30" cy="46" r="18.5"/><circle cx="52" cy="34" r="22.5"/><circle cx="76" cy="37" r="20.5"/><circle cx="92" cy="50" r="16.5"/><circle cx="62" cy="54" r="20.5"/><circle cx="40" cy="56" r="16.5"/><circle cx="20" cy="56" r="14.5"/></g><g fill="#8a83d8"><circle cx="30" cy="46" r="16"/><circle cx="52" cy="34" r="20"/><circle cx="76" cy="37" r="18"/><circle cx="92" cy="50" r="14"/><circle cx="62" cy="54" r="18"/><circle cx="40" cy="56" r="14"/><circle cx="20" cy="56" r="12"/></g><ellipse cx="53" cy="13" rx="18" ry="6" fill="#1a1440" transform="rotate(-10 53 13)"/><ellipse cx="45" cy="40" rx="7.5" ry="8.5" fill="#fff"/><ellipse cx="68" cy="40" rx="7.5" ry="8.5" fill="#fff"/><circle cx="47" cy="42" r="3.8" fill="#1a1440"/><circle cx="66" cy="42" r="3.8" fill="#1a1440"/><path d="M36 28l15 6M77 28l-15 6" stroke="#1a1440" stroke-width="4" stroke-linecap="round"/><path d="M49 55q8-6 16 0" fill="none" stroke="#1a1440" stroke-width="3" stroke-linecap="round"/></svg>';
const FRIEND_SVG=ORAGE_SVG.replace(/#8a83d8/g,'#fff6ff').replace('M36 28l15 6M77 28l-15 6','M38 30q7-4 13 0M62 30q7-4 13 0').replace('M49 55q8-6 16 0','M49 51q8 7 16 0').replace(/#ffd23f/,'#ff9fc4');
function storyShow(P,done){
  const o=$('story');let i=0;UI.open=true;o.classList.remove('hide');$('acts').classList.add('hide');$('way').classList.add('hide');
  const draw=()=>{const p=P[i];$('stH').textContent=p.t||'';$('stFr').textContent=p.fr||'';$('stDe').textContent=p.de||'';$('stArt').innerHTML=p.who==='orage'?ORAGE_SVG:p.who==='friend'?FRIEND_SVG:'';
    $('stFr').classList.toggle('hide',!p.fr);const inp=$('stIn');inp.classList.toggle('hide',!p.input);if(p.input)inp.value=S.name||'';
    $('stGo').textContent=i<P.length-1?'Weiter':'Los geht\'s';if(p.fx)p.fx();if(S.voice&&p.fr)speak(p.fr,null,true,'job');};
  $('stGo').onclick=()=>{const p=P[i];if(p.input){S.name=$('stIn').value.trim().slice(0,20)||'Max';persist();}sfx.tap();i++;
    if(i>=P.length){o.classList.add('hide');UI.open=false;$('acts').classList.remove('hide');stopVoice();carUI();if(done)done();}else draw();};
  draw();
}
function introStory(){storyShow([
  {t:'Paris, Sonntagabend',de:'Du kommst in Paris an. Am Freitag beginnt dein Praktikum bei La Tour Pro. Wie heißt du?',input:1},
  {t:'Plötzlich ein Donner …',who:'orage',fr:"Ha ha ha ! Je suis Monsieur Orage ! J'ai volé tous les mots du quartier !",de:'Ha ha ha! Ich bin Monsieur Orage! Ich habe alle Wörter des Viertels gestohlen!',fx:()=>strike(4,3)},
  {who:'orage',fr:"Sans mots, pas de stage ! Bonne chance, petit stagiaire !",de:'Ohne Wörter kein Praktikum! Viel Glück, kleiner Praktikant!',fx:()=>strike(-5,-2)},
  {t:'Deine Mission',de:'Hilf den Leuten im Viertel, hol dir ihre Stempel und sammle die verlorenen Wörter (türkise Kugeln). Dann besiegst du Monsieur Orage und schaffst das Vorstellungsgespräch. Genau dieser Stoff kommt am Freitag in der Klausur.'},
  {t:'So bleibt es im Kopf',de:'Jeder Fehler wird zu einer roten Kugel in der Stadt, die du später nochmal holst. Gelbe Fragezeichen sind Erinnerungsorte. Goldene Croissants schalten Eselsbrücken frei. Und das Auto steht am Platz bereit.'}
],()=>{S.intro=1;S.chs=Math.max(S.chs,1);persist();hud();});}
function chapterCheck(){
  const i=chIdx();if(!started||!S.intro||UI.open||i<S.chs)return;S.chs=i+1;persist();if(i===0)return;
  const P={1:[{t:CH[1].n,who:'orage',fr:"Grrr ! Tu as aidé Lucas ? Ce n'est pas fini !",de:'Grrr! Du hast Lucas geholfen? Das ist noch nicht vorbei!'},{t:'Neues Ziel',de:CH[1].g+' Die Reihenfolge entscheidest du.'}],
    2:[{t:CH[2].n,who:'orage',fr:"Assez ! Viens à la fontaine, si tu oses !",de:'Genug! Komm zum Brunnen, wenn du dich traust!',fx:()=>strike(0,6)},{t:'Bossfight',de:'Monsieur Orage stellt dir Fragen zu allen Themen. Du schreibst die Antworten selbst, genau wie in der Klausur. Jede richtige Antwort ist ein Blitz zurück.'}],
    3:[{t:'Monsieur Orage ist besiegt',who:'friend',fr:"Pardon… Je voulais seulement apprendre le français, moi aussi.",de:'Entschuldigung … Ich wollte doch nur auch Französisch lernen.'},{t:CH[3].n,de:CH[3].g}],
    4:[{t:'Félicitations, '+(S.name||'Max')+' !',who:'friend',fr:"Bravo ! Tu as eu ton stage !",de:'Bravo! Du hast dein Praktikum bekommen!',fx:()=>{for(let k=0;k<5;k++)setTimeout(()=>fireworks(42+rnd(-10,10),rnd(60,100),-165+rnd(-10,10),90,14),k*450);}},{t:'Épilogue',de:CH[4].g}]}[i];
  if(P)setTimeout(()=>storyShow(P),600);
}
const ACT={key:'',label:'',sub:'',fn:null};
function setAct(key,label,sub,fn){ACT.fn=fn;if(ACT.key===key)return;ACT.key=key;const b=$('talkB');if(!fn){b.classList.add('hide');return;}b.innerHTML=esc(label)+(sub?'<small>'+esc(sub)+'</small>':'');b.classList.remove('hide');}
function carUI(){
  const c=CAR.on;$('carB').classList.toggle('hide',!(c||carNear())||UI.open);$('carB').innerHTML=IC.car+'<span>'+(c?'Aussteigen':'Einsteigen')+'</span>';
  $('hornB').classList.toggle('hide',!c);$('jumpB').classList.toggle('hide',c);$('kmh').classList.toggle('hide',!c);
}
let BEAM=null;
function zap(){if(!BEAM){BEAM=new T3.Mesh(new T3.CylinderGeometry(0.2,0.2,1,8),new T3.MeshBasicMaterial({color:0xfff27a}));SCN.add(BEAM);}
  const a=new T3.Vector3(PL.x,PL.y+1.4,PL.z),b=BOSS.G.position.clone(),d=b.clone().sub(a);BEAM.position.copy(a).addScaledVector(d,0.5);BEAM.scale.set(1,d.length(),1);BEAM.quaternion.setFromUnitVectors(new T3.Vector3(0,1,0),d.normalize());BEAM.visible=true;sfx.zap();BOSS.shake=0.7;fireworks(b.x,b.y,b.z,40,6);setTimeout(()=>{BEAM.visible=false;},260);}
function bossQs(){const T=[];tasksPC().filter(t=>t.t==='type').forEach(t=>T.push(t));conjTasks(VPP_MC,VPP_TY).filter(t=>t.t==='type').forEach(t=>T.push(t));conjTasks(DLE_MC,DLE_TY).filter(t=>t.t==='type').forEach(t=>T.push(t));tasksNum().filter(t=>t.t==='type').forEach(t=>T.push(t));QTASKS.filter(t=>t.t==='type').forEach(t=>T.push(t));return shuffle(T);}
function bossFight(){
  const B={hp:9,lives:5,qs:bossQs(),i:0};UI.talk=null;openSheet({av:'MO',col:'#8a83d8',name:'Monsieur Orage',role:'Bossfight · schreib die Antworten selbst'});
  const draw=()=>{const sc=$('sc');sc.innerHTML='';const hp=el('dots');for(let k=0;k<9;k++){const i=document.createElement('i');i.className=k<B.hp?'no':'';hp.append(i);}sc.append(el('small','Monsieur Orage: noch '+B.hp+' von 9 · Deine Energie: '+B.lives+' von 5'),hp);
    const t=B.qs[B.i%B.qs.length];sc.append(qBox(t.q,t.qs));const inp=typeInput('Deine Antwort');sc.append(inp,accentKeys(inp));const er=el('err');sc.append(er);
    const go=btn('Blitz zurückschicken','pink',()=>{if(go.dataset.done)return;if(!inp.value.trim()){er.textContent='Schreib zuerst eine Antwort.';return;}go.dataset.done=1;inp.readOnly=true;go.remove();const r=checkTyped(inp.value,t);B.i++;
      if(r.ok){B.hp--;zap();countCorrect();addXP(20,2);const f=el('fb ok');f.append(el('','Treffer!','b'),el('',r.note||'Genau richtig.','span'));sc.append(f);
        if(B.hp<=0){S.boss=1;persist();bossFriendly();for(let k=0;k<4;k++)setTimeout(()=>fireworks(rnd(-6,6),rnd(14,20),rnd(-6,6),80,10),k*350);setTimeout(()=>showStamp('Monsieur Orage besiegt!'),400);
          sc.append(el('rule','Gewonnen! Monsieur Orage ist besiegt.'),btn('Weiter','',()=>{closeSheet();chapterCheck();}));scBottom();return;}}
      else{B.lives--;strike(PL.x+rnd(-2,2),PL.z+rnd(-2,2));sfx.laugh();addErr(t,'boss');const f=el('fb no');f.append(el('','Daneben!','b'),el('','Richtig: '+t.a[0],'span'));sc.append(f);mnemoBox(t,t.why,'');
        if(B.lives<=0){sc.append(el('fb info','Er ist entkommen! Hol dir deine roten Fehler-Kugeln und versuch es nochmal.'),btn('Okay','sec',closeSheet));scBottom();return;}}
      sc.append(btn('Nächste Frage','',draw));scBottom();});
    sc.append(go);inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go.click();}});if(fine())setTimeout(()=>inp.focus(),200);};
  sfx.thunder();draw();
}
function taxiStart(){if(RACE.on)return;TX.on=true;CAR.sign.visible=true;taxiSpawn();toast('Taxi-Job: Hol den Fahrgast ab!','teal');}
function taxiSpawn(){
  if(!TX.P){const C=makeChar({skin:'#e9b48c',hair:'#4a3020',shirt:'#e8344e',pants:'#2b2860',hat:'cap',capc:'#2e6fd8'});SCN.add(C.G);const mk=new T3.Sprite(spriteTex(128,128,g=>{g.fillStyle='#ffd23f';g.strokeStyle='#1a1440';g.lineWidth=8;g.beginPath();g.arc(64,64,52,0,7);g.fill();g.stroke();g.fillStyle='#1a1440';g.font=`700 34px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('TAXI',64,66);}));mk.scale.set(1,1,1);SCN.add(mk);TX.P={C,mk,x:0,z:0};}
  let s=null;for(let k=0;k<40;k++){const p=pick(orbSpots);if(Math.hypot(p[0]-CAR.x,p[1]-CAR.z)>25){s=p;break;}}s=s||pick(orbSpots);
  TX.P.x=s[0];TX.P.z=s[1];TX.P.C.G.position.set(s[0],groundY(s[0],s[1]),s[1]);TX.P.C.G.visible=true;TX.P.mk.visible=true;TX.P.mk.position.set(s[0],2.9,s[1]);TX.st='find';TX.tries=0;
}
function taxiEnd(){TX.on=false;TX.st='';if(CAR.sign)CAR.sign.visible=false;if(TX.P){TX.P.C.G.visible=false;TX.P.mk.visible=false;}}
function taxiBoard(){
  TX.st='ask';TX.P.C.G.visible=false;TX.P.mk.visible=false;TX.line=pick(TAXI);TX.tries=0;sfx.door();
  openSheet({av:'?',col:'#ffd23f',name:'Fahrgast',role:'Taxi-Job · Wohin will er?'});const draw=()=>{const sc=$('sc');sc.innerHTML='';sc.append(sayBox(TX.line[1],TX.tries>=1?TX.line[2]:'',null));
    sc.append(qBox('Wohin musst du fahren?',TX.tries>=1?'Tipp: Die Übersetzung steht jetzt oben.':'Lies oder hör genau hin.'));
    const right=misById(TX.line[0]),opts=shuffle([right].concat(shuffle(MIS.filter(m=>m!==right&&m.id!=='mem')).slice(0,2))),box=el('chs');
    opts.forEach(m=>{const b=el('ch',m.shop+' · '+m.role,'button');b.onclick=()=>{if(box.dataset.done)return;box.dataset.done=1;
      if(m===right){b.classList.add('ok');sfx.ok();countCorrect();addXP(15,1);TX.dest=NPCS.find(n=>n.m===right);TX.st='drive';sc.append(el('fb ok','Genau! Fahr zu: '+right.shop+'. Folge dem Pfeil.'),btn('Losfahren','',closeSheet));}
      else{b.classList.add('no');sfx.bad();TX.tries++;if(TX.tries>=2){TX.dest=NPCS.find(n=>n.m===right);TX.st='drive';sc.append(el('fb no','Er will zu: '+right.shop+'. Folge dem Pfeil.'),btn('Losfahren','',closeSheet));}else sc.append(btn('Nochmal versuchen','sec',draw));}
      scBottom();};box.append(b);});sc.append(box);if(S.voice)speak(TX.line[1],null,true);};
  draw();
}
function taxiArrive(){
  TX.st='pay';const n=pick(FARES);TX.fare=n;sfx.door();openSheet({av:'€',col:'#3ee08a',name:'Fahrgast',role:'Angekommen · '+TX.dest.m.shop});const sc=$('sc');
  sc.append(sayBox('Merci ! Voilà '+frNum(n)+' euros.','',null));sc.append(qBox('Wie viel bezahlt er?','Zahlen 70 bis 99'));
  const opts=shuffle([n,n>=90?n-20:n+20,n>=80?n-10:n+10].map(String)),box=el('chs');
  opts.forEach(o=>{const b=el('ch',o+' €','button');b.onclick=()=>{if(box.dataset.done)return;box.dataset.done=1;const ok=o===String(n);b.classList.add(ok?'ok':'no');
    if(ok){sfx.ok();countCorrect();addXP(25,8);S.taxi++;sc.append(el('fb ok','Richtig! +8 Münzen Trinkgeld.'));}else{sfx.bad();addXP(5,3);sc.append(el('fb no','Es waren '+n+' €: '+frNum(n)+'.'));mnemoBox({q:frNum(n)},'vorsicht','num');}
    persist();sc.append(btn('Nächster Fahrgast','',()=>{closeSheet();taxiSpawn();}),btn('Taxi-Job beenden','sec',()=>{closeSheet();taxiEnd();}));scBottom();};box.append(b);});sc.append(box);
  if(VOICE.tts)setTimeout(()=>speak('Voilà '+frNum(n)+' euros.',null,true),200);
}
function raceStart(){
  if(TX.on)taxiEnd();RACE.on=true;RACE.started=false;RACE.k=0;RACE.t=0;RACE.pen=0;RACE.ok=0;RACE.qs=raceQuestions();RACE.cd=3.4;RACE.cdk=9;
  const P=carPos(RACE.p0);CAR.x=P[0];CAR.z=P[1];CAR.ry=Math.atan2(P[2],P[3]);CAR.v=0;CAMS.yaw=CAR.ry+Math.PI;CARS.forEach(c=>c.G.visible=false);placeGates();$('raceP').classList.remove('hide');raceHUD();
}
function raceEnd(){RACE.on=false;RACE.gates.forEach(g=>g.G.visible=false);CARS.forEach(c=>c.G.visible=true);$('raceP').classList.add('hide');}
function raceHUD(){const q=RACE.qs[RACE.k];$('rpK').textContent=RACE.started?(RACE.k<8?'Tor '+(RACE.k+1)+' von 8':'Ziel!'):'Gleich geht\'s los';$('rpT').textContent=(RACE.t+RACE.pen).toFixed(1)+' s';
  $('rpQ').textContent=RACE.started?(q?q.q+(q.qs?' '+q.qs:''):'Fahr durchs Ziel!'):String(Math.max(1,Math.ceil(RACE.cd)));$('rpI').textContent=RACE.infoT>0?RACE.info:'Fahr durch das Tor mit der richtigen Antwort.';}
function raceStep(dt){
  if(!RACE.on)return;if(!RACE.started){RACE.cd-=dt;const k=Math.ceil(RACE.cd);if(k!==RACE.cdk){RACE.cdk=k;if(k>0)sfx.tap();}if(RACE.cd<=0){RACE.started=true;sfx.boost();}raceHUD();return;}
  RACE.t+=dt;RACE.infoT-=dt;const P=racePoint(RACE.k),s=(CAR.x-P.lx)*P.dx+(CAR.z-P.lz)*P.dz,l=(CAR.x-P.cx)*P.ox+(CAR.z-P.cz)*P.oz;
  if(RACE.prevS<0&&s>=0&&Math.abs(l)<7.5){if(RACE.k>=8){raceFinish();return;}const idx=l<-1.55?0:l>1.55?2:1,q=RACE.qs[RACE.k],o=q.opts[idx];
    if(o&&o.ok){RACE.ok++;CAR.boost=1.8;sfx.boost();sfx.ok();countCorrect();addXP(15,1);RACE.info='Richtig! Boost!';fireworks(CAR.x+Math.sin(CAR.ry)*9,4,CAR.z+Math.cos(CAR.ry)*9,40,6);}
    else{RACE.pen+=3;sfx.bad();addErr(q,'race');RACE.info='+3 s. Richtig war: '+q.c;const id=mnemoFor(q,o&&o.w,'');if(id&&unlockCard(id))toast('Neue Eselsbrücke im Album','teal');}
    RACE.infoT=3.2;RACE.k++;placeGates();}
  RACE.prevS=s;raceHUD();
}
function raceFinish(){
  const tot=RACE.t+RACE.pen,rec=!S.race||tot<S.race;if(rec)S.race=tot;raceEnd();addXP(60+RACE.ok*10,10+RACE.ok*2);persist();
  if(rec)for(let k=0;k<3;k++)setTimeout(()=>fireworks(CAR.x+rnd(-5,5),rnd(8,14),CAR.z+rnd(-5,5),70,9),k*300);
  openSheet({av:'GO',col:'#ffd23f',name:'Course des mots',role:'Quiz-Rennen'});const sc=$('sc'),sb=el('score');
  const a=el('');a.append(el('','Zeit','span'),el('',tot.toFixed(1)+' s','b'));const b=el('');b.append(el('','Richtig','span'),el('',RACE.ok+' von 8','b'));sb.append(a,b);sc.append(el('q',rec?'Neuer Rekord!':'Rekord: '+S.race.toFixed(1)+' s'),sb);
  sc.append(btn('Nochmal fahren','',()=>{closeSheet();raceStart();}),btn('Weiterfahren','sec',closeSheet));
}
function mnemoBox(t,w,mid){const id=mnemoFor(t,w,mid),c=id&&cardById(id);if(!c)return;const sc=$('sc'),d=el('mn');d.innerHTML='<div class="mnh">'+IC.bulb+'<b></b></div><p></p>';d.querySelector('b').textContent='Eselsbrücke: '+c.t;d.querySelector('p').textContent=c.x;if(c.boot)d.insertAdjacentHTML('beforeend',bootHTML());sc.append(d);if(unlockCard(id))toast('Neue Eselsbrücke im Album','teal');}
const REDS=[];
function buildReds(){const gm=glowMat('rgba(255,90,110,.9)'),om=new T3.MeshBasicMaterial({color:0xff4a6a});for(let i=0;i<5;i++){const G=new T3.Group();const c=new T3.Mesh(new T3.OctahedronGeometry(0.34,0),om);G.add(c);const s=new T3.Sprite(gm);s.scale.set(1.8,1.8,1);G.add(s);G.visible=false;SCN.add(G);REDS.push({G,c,on:false,k:null,x:0,z:0});}}
function placeRed(r){for(let k=0;k<30;k++){const p=pick(orbSpots);if(Math.hypot(PL.x-p[0],PL.z-p[1])>10&&REDS.every(q=>q===r||!q.on||Math.hypot(q.x-p[0],q.z-p[1])>6)){r.x=p[0];r.z=p[1];break;}}r.G.position.set(r.x,1.2,r.z);r.on=true;r.G.visible=true;}
function openRed(r){const e=S.err.find(x=>x.k===r.k);r.on=false;r.G.visible=false;r.k=null;if(!e)return;UI.talk=null;
  openSheet({av:'!',col:'#ff5a5a',name:'Fehler-Kugel',role:'Ein alter Fehler. Diesmal schaffst du ihn!'});
  runSingle(Object.assign({},e),ok=>{if(ok){S.err=S.err.filter(x=>x.k!==e.k);addXP(20,3);toast('Fehler besiegt!','pink');fireworks(PL.x,3,PL.z,40,6);persist();}
    const sc=$('sc');sc.append(btn('Weiter','',closeSheet));if(S.err.length)sc.append(btn('Gleich noch einen Fehler üben','sec',openErrBox));scBottom();});}
let actT=0;
function updateActivities(t,dt){
  raceStep(dt);stepFW(dt);updateBoss(t,dt);
  CRO.forEach(c=>{if(S.cro[c.i]){c.G.visible=false;return;}c.G.rotation.y+=dt*2;c.G.position.y=c.y+0.85+Math.sin(t*2.4+c.i)*0.15;
    if(!UI.open&&!CAR.on&&Math.hypot(PL.x-c.x,PL.z-c.z)<1.3&&Math.abs(PL.y-c.y)<1.3){S.cro[c.i]=1;c.G.visible=false;sfx.orb();fireworks(c.x,c.y+1.5,c.z,50,5);addXP(30,10);
      const locked=CARDS.filter(k=>!S.cards[k.id]),card=locked.length?pick(locked):pick(CARDS);S.cards[card.id]=1;persist();
      openSheet({av:'C',col:'#f2b53c',name:'Goldenes Croissant',role:Object.keys(S.cro).length+' von 12 gefunden'});const sc=$('sc'),d=el('mn');d.innerHTML='<div class="mnh">'+IC.bulb+'<b></b></div><p></p>';d.querySelector('b').textContent='Neue Eselsbrücke: '+card.t;d.querySelector('p').textContent=card.x;if(card.boot)d.insertAdjacentHTML('beforeend',bootHTML());sc.append(d,btn('Merk ich mir!','',closeSheet));}});
  MEMS.forEach(m=>{const d=Math.hypot(PL.x-m.p.x,PL.z-m.p.z),f=!!S.mp[m.p.id];m.s.visible=d<(f?32:45);
    if(f&&!m.big){m.big=true;m.s.material=memMat(m.p,true);m.s.scale.set(3.4,1.33,1);m.s.position.y=3.1;}
    if(!f&&!UI.open&&d<2.5){S.mp[m.p.id]=1;persist();sfx.orb();addXP(15,2);toast('Erinnerungsort: '+m.p.fr,'teal');if(S.voice)speak(m.p.fr,null,true);const n=Object.keys(S.mp).length;if(n===4)setTimeout(()=>toast('Mamie Rose am Platz kann dich jetzt abfragen','pink'),1500);}
    else if(!f)m.s.position.y=2.4+Math.sin(t*2+m.p.x)*0.15;});
  const want=Math.min(5,S.err.length);let act=REDS.filter(r=>r.on).length;
  REDS.forEach(r=>{if(r.on&&!S.err.some(e=>e.k===r.k)){r.on=false;r.G.visible=false;act--;}});
  REDS.forEach(r=>{if(!r.on&&act<want){const used=new Set(REDS.filter(q=>q.on).map(q=>q.k)),e=S.err.find(x=>!used.has(x.k));if(e){r.k=e.k;placeRed(r);act++;}}});
  REDS.forEach(r=>{if(!r.on)return;r.c.rotation.y+=dt*2;r.G.position.y=1.15+Math.sin(t*3+r.x)*0.2;if(!UI.open&&!CAR.on&&Math.hypot(PL.x-r.x,PL.z-r.z)<1.35)openRed(r);});
  if(TX.on&&!UI.open){if(TX.st==='find'&&TX.P){TX.P.C.P.arms[1].rotation.z=2.6+Math.sin(t*8)*0.3;TX.P.C.G.rotation.y=Math.atan2(CAR.x-TX.P.x,CAR.z-TX.P.z);if(CAR.on&&Math.hypot(CAR.x-TX.P.x,CAR.z-TX.P.z)<6&&Math.abs(CAR.v)<4.5)taxiBoard();}
    else if(TX.st==='drive'&&TX.dest&&CAR.on&&Math.hypot(CAR.x-TX.dest.x,CAR.z-TX.dest.z)<8.5&&Math.abs(CAR.v)<5)taxiArrive();}
  actT-=dt;if(actT>0)return;actT=0.15;
  if(UI.open){setAct('','',null,null);return;}
  if(CAR.on){const P=carPos(RACE.p0);
    if(!RACE.on&&!TX.on&&Math.hypot(CAR.x-P[0],CAR.z-P[1])<12)setAct('race','Quiz-Rennen starten',S.race?'Rekord: '+S.race.toFixed(1)+' s':'8 Fragen, Boost für richtige Tore',raceStart);
    else if(!RACE.on&&!TX.on)setAct('taxi','Taxi-Job starten','Fahrgäste reden Französisch',taxiStart);
    else if(TX.on)setAct('taxiend','Taxi-Job beenden','',()=>taxiEnd());else if(RACE.on)setAct('raceend','Rennen abbrechen','',()=>raceEnd());}
  else if(UI.near)setAct('npc'+UI.near.m.id,'Reden',UI.near.m.npc+' · '+UI.near.m.shop,()=>openNPC(UI.near));
  else if(!S.boss&&chIdx()>=2&&Math.hypot(PL.x,PL.z)<8.5)setAct('boss','Monsieur Orage herausfordern','Bossfight · 9 Treffer',bossFight);
  else setAct('','',null,null);
  carUI();chapterCheck();
}
