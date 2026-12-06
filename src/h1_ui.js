
function el(cls,text,tag){const d=document.createElement(tag||'div');if(cls)d.className=cls;if(text!=null)d.textContent=text;return d;}
function btn(label,cls,fn,sub){const b=el('btn'+(cls?' '+cls:''),null,'button');b.textContent=label;if(sub){const s=el('',sub,'small');b.append(s);}b.onclick=e=>{sfx.tap();fn(e,b);};return b;}
function qBox(q,qs){const d=el('');d.append(el('q',q));if(qs)d.append(el('qs',qs));return d;}
const initials=n=>n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
function sayBox(fr,de,voice){const d=el('say');d.append(el('fr',fr));if(de)d.append(el('de',de));
  if(VOICE.tts){const b=el('spk',null,'button');b.setAttribute('aria-label','Vorlesen');b.innerHTML=IC.spk;b.onclick=()=>speak(fr,b,true,voice);d.append(b);}return d;}
function accentKeys(inp){
  const k=el('keys');["é","è","ê","à","ç","ô","û","'"].forEach(ch=>{const b=el('',ch,'button');b.type='button';b.setAttribute('aria-label',ch+' einfügen');k.append(b);});
  k.addEventListener('pointerdown',e=>{if(e.target.closest('button'))e.preventDefault();});
  k.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||inp.readOnly)return;const ch=b.textContent,s=inp.selectionStart??inp.value.length,en=inp.selectionEnd??s;inp.value=inp.value.slice(0,s)+ch+inp.value.slice(en);inp.focus();try{inp.setSelectionRange(s+ch.length,s+ch.length);}catch(er){}inp.dispatchEvent(new Event('input'));});
  return k;
}
function openSheet(h){
  UI.open=true;IN.jx=IN.jy=IN.jmag=0;$('joy').classList.add('hide');setAct('','',null,null);
  $('sheet').classList.add('on');document.body.classList.add('shon');$('acts').classList.add('hide');$('jhint').classList.add('hide');$('way').classList.add('hide');
  const a=$('shA');a.textContent=h.av;a.style.background=h.col;$('shN').textContent=h.name;$('shR').textContent=h.role;
  const sc=$('sc');sc.innerHTML='';sc.scrollTop=0;musDuck(true);
}
function closeSheet(){
  UI.open=false;UI.talk=null;RUN=null;CHAT=null;$('sheet').classList.remove('on');document.body.classList.remove('shon');$('acts').classList.remove('hide');
  stopVoice();hud();refreshNPCs();musDuck(false);
  if(UI.orb){const o=UI.orb;UI.orb=null;placeOrb(o);}carUI();
}
function scBottom(){const sc=$('sc');requestAnimationFrame(()=>{sc.scrollTop=sc.scrollHeight;});}
const MCARDS={num:['math','shy','et','ieme'],q:['estce','ou','combien','pq','elision'],vpp:['boot','part'],dle:['boot','v'],pc:['bus','hut','uturn','uband','isband','sandwich','ai'],lire:['voc1','voc2','voc3'],ecrire:['bus','uband'],mem:['uband','isband'],job:['estce','bus']};
function openNPC(n){
  sfx.tap();UI.talk=n;const m=n.m;
  openSheet({av:initials(m.npc),col:m.col,name:m.npc,role:m.role+' · '+m.shop});const sc=$('sc');
  if(m.final&&!S.boss){sc.append(sayBox(m.lock[0],m.lock[1],m.id));sc.append(el('fb info','Besiege zuerst Monsieur Orage über dem Brunnen (Kapitel 3).'));sc.append(btn('Okay','sec',closeSheet));if(S.voice)speak(m.lock[0],null,true,m.id);return;}
  sc.append(sayBox(m.hi[0],m.hi[1],m.id));
  if(m.id==='mem')sc.append(el('small','Erinnerungsorte gefunden: '+Object.keys(S.mp).length+' von '+MEMP.length+'. Ab 4 kann sie dich abfragen.'));
  else sc.append(el('small','Thema: '+m.topic+(S.best[m.id]!==undefined?' · bestes Ergebnis '+S.best[m.id]+' %':'')));
  const done=!!S.stamps[m.id];
  sc.append(btn(done?'Mission nochmal spielen':'Mission starten','',()=>startMission(m),m.id==='job'?'5 Fragen der Direktorin':m.id==='ecrire'?'E-Mail Schritt für Schritt bauen':m.id==='mem'?'Was hast du wo gemacht?':done?'Mehr XP und Übung':'Rund 10 kurze Aufgaben'));
  if(m.id!=='job')sc.append(btn('Spickzettel und Eselsbrücken','sec',()=>showRules(m)));
  if(AI.ok){
    if(m.id==='ecrire')sc.append(btn('Eigene E-Mail schreiben','ai',()=>aiMail(m),'Die KI korrigiert und schätzt deine Note'));
    if(m.id==='lire')sc.append(btn('Neuer Text von der KI','ai',()=>aiText(m),'Jedes Mal ein unbekannter Text'));
    if(m.id==='job')sc.append(btn('Echtes Gespräch mit der KI','ai',()=>aiInterview(m),'Du antwortest frei auf Französisch'));
    else sc.append(btn('Auf Französisch plaudern','ai',()=>aiChat(m),m.npc+' antwortet und korrigiert dich'));
  }
  sc.append(btn('Tschüss','sec',closeSheet));if(S.voice)speak(m.hi[0],null,true,m.id);
}
function cardBox(c){const d=el('mn');d.innerHTML='<div class="mnh">'+IC.bulb+'<b></b></div><p></p>';d.querySelector('b').textContent=c.t;d.querySelector('p').textContent=c.x;if(c.boot)d.insertAdjacentHTML('beforeend',bootHTML());return d;}
function showRules(m){
  const sc=$('sc');sc.innerHTML='';sc.append(el('q','Spickzettel: '+m.topic));sc.append(el('rule',m.rule));
  const tbl=m.id==='mem'?MEMP.filter(p=>S.mp[p.id]).map(p=>[p.place,p.fr]):m.tbl;
  if(tbl.length){const t=el('tbl');tbl.forEach(r=>{const row=el('tr');row.append(el('',r[0],'span'),el('',r[1],'b'));t.append(row);});sc.append(t);}
  const ids=MCARDS[m.id]||[];if(ids.length){sc.append(el('q','Eselsbrücken'));ids.forEach(id=>{const c=cardById(id);if(c){sc.append(cardBox(c));S.cards[id]=1;}});persist();}
  sc.append(btn('Mission starten','',()=>startMission(m)));sc.append(btn('Zurück','sec',()=>openNPC(UI.talk)));
}
function showStamp(txt){const s=$('stamp');$('stampT').innerHTML='TAMPON<small>'+esc(txt||'')+'</small>';s.classList.remove('on');void s.offsetWidth;s.classList.add('on');sfx.stamp();buzz([30,60,30]);if(FW&&PL)fireworks(PL.x,PL.y+5,PL.z,100,9);setTimeout(()=>s.classList.remove('on'),1900);}
function daysTo(y,mo,d){const now=new Date(),a=new Date(now.getFullYear(),now.getMonth(),now.getDate()),b=new Date(y,mo-1,d);return Math.round((b-a)/86400000);}
const TODN=['Automatisch','Tag','Abend','Nacht'];
function openCarnet(){
  UI.talk=null;openSheet({av:'Moi',col:'#ffd23f',name:'Carnet de '+(S.name||'stage'),role:'Niveau '+lvOf(S.xp)+' · '+S.xp+' XP · '+S.coins+' Münzen'});
  const sc=$('sc'),dk=daysTo(2026,12,11),dv=daysTo(2026,12,7);
  if(dk>=0)sc.append(el('rule',(dv===0?'Vokabeltest: heute! ':dv===1?'Vokabeltest: morgen. ':'')+'Französisch-Klausur am Freitag, 11.12.'+(dk===0?': heute!':dk===1?': morgen!':': noch '+dk+' Tage.')));
  const i=chIdx(),qb=el('say');qb.append(el('fr',CH[i].n),el('de',CH[i].g+(chProgress()?' ('+chProgress()+')':'')));sc.append(qb);
  const tc=todayCount();sc.append(el('small','Tagesziel: '+Math.min(tc,GOAL)+' von '+GOAL+' richtigen Antworten heute'+(S.streak?' · Serie: '+S.streak+' Tag'+(S.streak>1?'e':''):'')));
  sc.append(el('q',nStamps()+' von 8 Stempeln'));
  const g=el('stamps');
  STAMPS.forEach(id=>{const got=!!S.stamps[id],m=misById(id),b=el('st'+(got?' got':''),null,'button');b.innerHTML=`<i>${got?IC.check:''}</i><span></span>`;
    b.querySelector('span').append(el('',STAMPN[id],'b'),el('',m?m.shop+(S.best[id]!==undefined?' · '+S.best[id]+' %':''):'Kugeln '+Math.min(S.orbs,VOC_GOAL)+' von '+VOC_GOAL,'small'));
    b.onclick=()=>{if(id==='voc'){toast('Sammle die türkisen Kugeln in der Stadt','teal');closeSheet();return;}UI.target=id;toast('Ziel: '+m.shop,'teal');closeSheet();};g.append(b);});
  sc.append(g);
  sc.append(btn('Eselsbrücken-Album','',openAlbum,Object.keys(S.cards).length+' von '+CARDS.length+' freigeschaltet'));
  sc.append(btn('Fehlerbox üben','pink',openErrBox,S.err.length?S.err.length+' Fehler warten auf dich':'Keine offenen Fehler'));
  sc.append(el('small','Gedächtnis-Orte: '+Object.keys(S.mp).length+' von '+MEMP.length+' · Goldene Croissants: '+Object.keys(S.cro).length+' von 12 · Taxi-Fahrten: '+S.taxi+(S.race?' · Rennrekord: '+S.race.toFixed(1)+' s':'')));
  sc.append(el('q','Dein Outfit'));
  const fi=el('fits');FITS.forEach((f,k)=>{const op=S.coins>=f.need,b=el('fit'+(k===S.fit?' on':'')+(op?'':' lk'),null,'button');b.style.background=f.shirt;b.setAttribute('aria-label',op?f.n:f.n+', ab '+f.need+' Münzen');if(!op)b.innerHTML=IC.lock;b.onclick=()=>{if(!op){toast('Ab '+f.need+' Münzen');return;}setFit(k);openCarnet();};fi.append(b);});
  sc.append(fi);const nx=FITS.find(f=>S.coins<f.need);sc.append(el('small',nx?'Nächstes Outfit bei '+nx.need+' Münzen.':'Alle Outfits freigeschaltet.'));
  sc.append(el('q','Einstellungen'));
  const tog=(label,on,fn)=>{const b=el('tog'+(on?' on':''),null,'button');b.append(el('',label,'span'),el('',null,'i'));b.setAttribute('aria-pressed',on);b.onclick=()=>{fn();openCarnet();};return b;};
  sc.append(tog('Töne',!!S.snd,()=>{S.snd=S.snd?0:1;persist();if(!S.snd){musStop();ambStop();}}));
  sc.append(tog('Musik (Akkordeon)',!!S.mus,()=>{S.mus=S.mus?0:1;persist();if(S.mus)musStart();else musStop();}));
  sc.append(tog('Stadtgeräusche',!!S.amb,()=>{S.amb=S.amb?0:1;persist();if(S.amb)ambStart();else ambStop();}));
  if(VOICE.tts)sc.append(tog('Figuren lesen automatisch vor',!!S.voice,()=>{S.voice=S.voice?0:1;persist();}));
  sc.append(btn('Tageszeit: '+TODN[S.tod|0],'sec',()=>{S.tod=((S.tod|0)+1)%4;TOD.t=[TOD.t,0.1,0.3,0.5][S.tod];persist();openCarnet();}));
  const nr=el('cin'),ni=typeInput('Dein Name');ni.value=S.name||'';ni.maxLength=20;nr.append(ni,btn('Speichern','sec',()=>{S.name=ni.value.trim().slice(0,20);persist();toast('Gespeichert','teal');}));sc.append(nr);
  sc.append(el('small',AI.ok?'KI ist aktiv: Plaudern, E-Mail-Korrektur, neue Texte, Fehler erklären und das echte Vorstellungsgespräch.':'KI ist hier nicht verfügbar. Alle Missionen funktionieren trotzdem.'));
  sc.append(el('small','Steuerung: links ziehen zum Laufen (weit ziehen = rennen), rechts ziehen für die Kamera. Im Auto: hoch = Gas, runter = Bremse. Am Computer: WASD, Shift, Leertaste, E.'));
  sc.append(btn('Weiterspielen','',closeSheet));
}
function openAlbum(){
  const sc=$('sc');sc.innerHTML='';sc.append(el('q','Eselsbrücken-Album'),el('small','Neue Karten bekommst du durch goldene Croissants, Spickzettel und nach Fehlern.'));
  CARDS.forEach(c=>{if(S.cards[c.id])sc.append(cardBox(c));else{const d=el('mn lockd');d.innerHTML='<div class="mnh">'+IC.lock+'<b>Noch gesperrt</b></div>';sc.append(d);}});
  sc.append(btn('Zurück','sec',openCarnet));
}
function openErrBox(){
  if(!S.err.length){toast('Keine offenen Fehler. Stark!','teal');return;}
  const e=S.err[0];openSheet({av:'!',col:'#ff5a5a',name:'Fehlerbox',role:S.err.length+' offene Fehler'});
  runSingle(Object.assign({},e),ok=>{if(ok){S.err=S.err.filter(x=>x.k!==e.k);addXP(20,3);toast('Fehler besiegt!','pink');persist();}
    const sc=$('sc');sc.append(S.err.length?btn('Nächster Fehler ('+S.err.length+')','pink',openErrBox):el('fb ok','Fehlerbox leer! Super.'),btn('Fertig','sec',closeSheet));scBottom();});
}
