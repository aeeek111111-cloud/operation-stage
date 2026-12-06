
let RUN=null;
const fine=()=>matchMedia('(pointer:fine)').matches;
function startMission(m){
  const tasks=m.tasks();
  if(!tasks.length){const sc=$('sc');sc.innerHTML='';sc.append(el('fb info','Entdecke zuerst mindestens 4 Erinnerungsorte. Das sind die gelben Fragezeichen in der Stadt.'),btn('Okay','sec',closeSheet));return;}
  RUN={m,tasks,i:0,first:0,combo:0,total:tasks.filter(t=>t.t==='mc'||t.t==='listen'||t.t==='type'||t.t==='order').length,res:[],picks:{}};
  renderTask();
}
function runSingle(t,cb){RUN={m:{id:t.mid||'err'},tasks:[t],i:0,first:0,combo:0,total:1,res:[],picks:{},single:cb};renderTask();}
function renderTask(){
  const R_=RUN;if(!R_)return;const sc=$('sc');sc.innerHTML='';sc.scrollTop=0;
  if(R_.i>=R_.tasks.length){finishMission();return;}
  const t=R_.tasks[R_.i],d=el('dots');
  R_.tasks.forEach((x,k)=>{const i=document.createElement('i');i.className=k<R_.i?(R_.res[k]===false?'no':'ok'):k===R_.i?'cur':'';d.append(i);});
  sc.append(d);
  if(t.ref)sc.append(textDetails(t.ref));
  if(t.isRetry)sc.append(el('small','Nochmal, diesmal klappt es!'));
  ({mc:renderMC,listen:renderMC,type:renderType,order:renderOrder,text:renderText,pick:renderPick,mail:renderMail})[t.t](t);
}
function textDetails(tx){const d=document.createElement('details');const s=document.createElement('summary');s.textContent='Text nochmal lesen';s.className='small';d.append(s);d.append(readBox(tx.title,tx.p));return d;}
function readBox(title,ps){const r=el('read');r.append(el('',title,'h3'));ps.forEach(p=>r.append(el('',p,'p')));return r;}
function renderMC(t){
  const sc=$('sc');
  if(t.t==='listen'){sc.append(qBox(t.q,VOICE.tts?'Hör genau hin. Du kannst es mehrmals abspielen.':'Lies die Zahl: '+t.say));if(VOICE.tts){sc.append(btn('Nochmal anhören','sec',()=>speak(t.say,null,true)));setTimeout(()=>speak(t.say,null,true),250);}}
  else sc.append(qBox(t.q,t.qs));
  const opts=shuffle([{t:t.c,ok:true}].concat(t.d.map(x=>({t:x[0],w:x[1]})))),box=el('chs');
  opts.forEach(o=>{const b=el('ch',o.t,'button');b.onclick=()=>{if(box.dataset.done)return;box.dataset.done=1;
    if(o.ok){b.classList.add('ok');answered(true,t,null,o.t);}else{b.classList.add('no');[...box.children].forEach((c,i)=>{if(opts[i].ok)c.classList.add('ok');});answered(false,t,o.w,o.t);}};box.append(b);});
  sc.append(box);
}
function checkTyped(v,t){
  const n=norm(v),p=plain(v),h=nohy(v),A=t.a;
  if(A.some(a=>norm(a)===n))return{ok:true};
  if(A.some(a=>plain(a)===p))return{ok:true,note:'Achte auf die Akzente: '+A[0]};
  if(t.hy&&A.some(a=>nohy(a)===h))return{ok:true,note:'Achte auf die Bindestriche: '+A[0]};
  return{ok:false,note:t.why};
}
function typeInput(ph){const i=document.createElement('input');i.className='inp';i.type='text';['autocomplete','autocorrect','autocapitalize'].forEach(a=>i.setAttribute(a,'off'));i.spellcheck=false;i.placeholder=ph||'Deine Antwort';i.setAttribute('aria-label',ph||'Deine Antwort');i.id='tIn';return i;}
function renderType(t){
  const sc=$('sc');sc.append(qBox(t.q,t.qs));const inp=typeInput();sc.append(inp,accentKeys(inp));
  const er=el('err');sc.append(er);
  const go=btn('Prüfen','',()=>{if(go.dataset.done)return;if(!inp.value.trim()){er.textContent='Schreib zuerst eine Antwort.';return;}go.dataset.done=1;inp.readOnly=true;const r=checkTyped(inp.value,t);go.remove();answered(r.ok,t,r.note,inp.value);});
  sc.append(go);inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go.click();}});inp.addEventListener('input',()=>{er.textContent='';});
  if(fine())setTimeout(()=>inp.focus(),200);
}
function renderOrder(t){
  const sc=$('sc');sc.append(qBox(t.q,'Tippe die Wörter in der richtigen Reihenfolge an. Tippe oben auf ein Wort, um es zurückzulegen.'));
  const built=el('built'),pool=el('pool'),words=shuffle(t.w.slice()),ch=[];
  const draw=()=>{built.innerHTML='';pool.innerHTML='';
    ch.forEach((w,k)=>{const b=el('wd',words[w],'button');b.onclick=()=>{ch.splice(k,1);draw();};built.append(b);});
    words.forEach((w,k)=>{if(ch.includes(k))return;const b=el('wd',w,'button');b.onclick=()=>{ch.push(k);sfx.tap();draw();};pool.append(b);});};
  draw();sc.append(built,pool);const er=el('err');sc.append(er);
  const go=btn('Prüfen','',()=>{if(go.dataset.done)return;if(ch.length<words.length){er.textContent='Benutze alle Wörter.';return;}go.dataset.done=1;
    const s=ch.map(k=>words[k]).join(' ');const ok=t.a.some(a=>norm(a)===norm(s));go.remove();built.style.pointerEvents=pool.style.pointerEvents='none';answered(ok,t,ok?null:null,s);});
  sc.append(go);
}
function renderText(t){
  const sc=$('sc');sc.append(qBox('Lies den Text.','Danach kommen Fragen. Du kannst den Text jederzeit wieder aufklappen.'));sc.append(readBox(t.title,t.p));
  if(VOICE.tts)sc.append(btn('Text vorlesen lassen','sec',(e,b)=>speak(t.p.join(' '),null,true)));
  sc.append(btn('Zu den Fragen','',()=>{stopVoice();RUN.i++;renderTask();}));
}
function renderPick(t){
  const sc=$('sc');sc.append(qBox(t.q,t.qs));const box=el('chs');
  t.o.forEach(o=>{const b=el('ch',o,'button');b.onclick=()=>{RUN.picks[t.key]=o;sfx.tap();RUN.i++;renderTask();};box.append(b);});sc.append(box);
}
function mailText(p){return `${p.greet||'Salut Paul,'}\n\n${p.intro||''} J'ai fait mon stage ${p.place||'dans une boulangerie'} ${p.dur||'pendant deux semaines'}. J'${p.v1||'ai travaillé'} tous les jours de huit heures à seize heures. J'${p.v2||'ai parlé'} avec des clients et j'${p.v3||'ai appris'} beaucoup de choses. ${p.op||''}\n\n${p.fut||''}\n\n${p.end||'À bientôt !'}\n${S.name||'Max'}`;}
function renderMail(){
  const sc=$('sc'),txt=mailText(RUN.picks);sc.append(qBox('Deine fertige E-Mail','So könnte sie in der Klausur aussehen.'));
  const r=el('read');r.style.whiteSpace='pre-wrap';r.textContent=txt;sc.append(r);
  sc.append(btn('Text kopieren','sec',(e,b)=>{try{navigator.clipboard.writeText(txt).then(()=>{b.firstChild.textContent='Kopiert';},()=>{b.firstChild.textContent='Kopieren ging nicht';});}catch(er){b.firstChild.textContent='Kopieren ging nicht';}}));
  const ck=el('tbl');[['Anrede und Gruß','vorhanden'],['Wo und wie lange','vorhanden'],['passé composé','mindestens 3 Verben'],['Meinung','C\'était …'],['Zukunft','je veux …']].forEach(x=>{const row=el('tr');row.append(el('',x[0],'span'),el('',x[1],'b'));ck.append(row);});
  sc.append(el('small','Darauf achtet die Lehrerin:'),ck);
  sc.append(btn('Fertig','',()=>{RUN.i++;renderTask();}));
}
function answered(ok,t,note,given){
  const R_=RUN,sc=$('sc');
  if(R_.res[R_.i]===undefined)R_.res[R_.i]=ok;
  if(ok){if(!t.isRetry)R_.first++;R_.combo++;const bonus=5*Math.min(R_.combo-1,5);sfx.ok();addXP(15+bonus,1);countCorrect();
    if(R_.combo===3||R_.combo===5||R_.combo===8){sfx.combo();toast('Combo x'+R_.combo+'! +'+bonus+' XP','pink');}}
  else{R_.combo=0;sfx.bad();buzz(30);if(!t.isRetry&&!R_.single)R_.tasks.push(Object.assign({},t,{isRetry:true}));if(!R_.single)addErr(t,R_.m.id);}
  if(t.key)R_.picks[t.key]=t.a?t.a[0]:given;
  const right=t.c||(t.a&&t.a[0])||'',fb=el('fb '+(ok?'ok':'no'));
  fb.append(el('',ok?pick(['Richtig!','Super!','Genau!','Parfait !','Bravo !']):'Nicht ganz.','b'));
  const msg=ok?(note||''):(right?'Richtig: '+right+(/[.!?…]$/.test(right)?' ':'. '):'')+(note&&note!=='Richtig: '+right?note:'');if(msg)fb.append(el('',msg,'span'));
  if(t.say)fb.append(el('small','Gesagt wurde: '+t.say));
  sc.append(fb);
  if(!ok)mnemoBox(t,note,R_.m.id);
  if(!ok&&AI.ok)sc.append(btn('Erklär mir das, mit eigener Eselsbrücke (KI)','ai',(e,b)=>aiExplain(t,given,right,b)));
  if(R_.single){R_.i++;const cb=R_.single;RUN=null;cb(ok);scBottom();return;}
  sc.append(btn(R_.i+1>=R_.tasks.length?'Ergebnis ansehen':'Weiter','',()=>{stopVoice();R_.i++;renderTask();}));
  scBottom();
}
function finishMission(){
  const R_=RUN,m=R_.m,pct=R_.total?Math.round(R_.first/R_.total*100):100,first=!S.stamps[m.id];
  S.best[m.id]=Math.max(S.best[m.id]||0,pct);S.stamps[m.id]=1;
  addXP(first?100:40,first?20:5);refreshNPCs();persist();
  const sc=$('sc');sc.innerHTML='';
  if(m.id==='job'&&pct<60&&R_.total){sc.append(sayBox("Merci. Hmm… Révisez encore un peu et revenez !","Danke. Hmm… Üben Sie noch ein bisschen und kommen Sie wieder!",m.id));delete S.stamps.job;persist();refreshNPCs();}
  else sc.append(sayBox(m.bye[0],m.bye[1],m.id));
  const st=pct>=90?3:pct>=70?2:1,sb=el('score');
  const a=el('');a.append(el('','Beim ersten Versuch richtig','span'),el('',pct+' %','b'));
  const b=el('');b.append(el('','Sterne','span'),el('','★'.repeat(st)+'☆'.repeat(3-st),'b'));sb.append(a,b);sc.append(sb);
  if(first&&S.stamps[m.id])setTimeout(()=>showStamp(m.id==='job'?'Praktikum bekommen!':STAMPN[m.id]),250);
  if(m.id==='job'&&S.stamps.job)sc.append(el('rule','Du hast das Praktikum! Genau so schaffst du am Freitag auch die Klausur.'));
  const nx=curTarget();if(nx&&nx!==m)sc.append(btn('Nächstes Ziel: '+nx.shop,'',()=>{UI.target=nx.id;closeSheet();},nx.topic));
  sc.append(btn('Nochmal spielen','sec',()=>startMission(m)));sc.append(btn('Weiter erkunden','sec',closeSheet));
  if(S.voice)speak(sc.querySelector('.fr').textContent,null,true,m.id);
}
function openOrb(o){
  UI.talk=null;UI.orb=o;const i=o.w,de=VOC[i][0],fr=VOC[i][1];
  openSheet({av:'Mot',col:'#2ee6c5',name:'Mot perdu',role:'Vokabel-Kugel · '+Math.min(S.orbs,VOC_GOAL)+' von '+VOC_GOAL});
  const sc=$('sc'),mode=(S.vm[i]||0)>=1?'type':'mc',done=(ok,note)=>{
    if(ok){S.orbs++;S.vm[i]=(S.vm[i]||0)+1;sfx.ok();addXP(10,2);countCorrect();if(S.orbs>=VOC_GOAL&&!S.stamps.voc){S.stamps.voc=1;addXP(100,20);setTimeout(()=>showStamp('Vokabeln'),300);}}
    else{S.vm[i]=0;sfx.bad();if(!S.err.some(e=>e.k==='voc|'+de))S.err.push({k:'voc|'+de,t:'type',q:'Auf Französisch: '+de,qs:'Vokabel, mit un/une wenn nötig',a:vocVariants(fr),why:'Richtig: '+fr,mid:'voc'});if(S.err.length>30)S.err.shift();}
    persist();const fb=el('fb '+(ok?'ok':'no'));fb.append(el('',ok?'Mot trouvé !':'Nicht ganz.','b'),el('',(ok?'':'Richtig: ')+fr.replace(/\//g,' / ')+(note?' · '+note:''),'span'));sc.append(fb);
    if(VOICE.tts)sc.append(btn('Aussprache anhören','sec',()=>speak(fr.split('/')[0].replace(/\([^)]*\)/g,''),null,true)));
    sc.append(btn('Weiterlaufen','',closeSheet));scBottom();};
  if(mode==='mc'){
    sc.append(qBox(de,'Welches französische Wort ist richtig?'));const others=shuffle(VOC.map((v,k)=>k).filter(k=>k!==i)).slice(0,2);
    const opts=shuffle([{t:fr,ok:true}].concat(others.map(k=>({t:VOC[k][1]})))),box=el('chs');
    opts.forEach(op=>{const b=el('ch',op.t.replace(/\//g,' / '),'button');b.onclick=()=>{if(box.dataset.done)return;box.dataset.done=1;b.classList.add(op.ok?'ok':'no');if(!op.ok)[...box.children].forEach((c,k)=>{if(opts[k].ok)c.classList.add('ok');});done(op.ok);};box.append(b);});sc.append(box);
  }else{
    sc.append(qBox(de,'Schreib es auf Französisch, mit un/une wenn nötig.'));const inp=typeInput('Auf Französisch');sc.append(inp,accentKeys(inp));const er=el('err');sc.append(er);
    const go=btn('Prüfen','',()=>{if(go.dataset.done)return;const v=inp.value;if(!v.trim()){er.textContent='Schreib zuerst eine Antwort.';return;}go.dataset.done=1;inp.readOnly=true;go.remove();
      const vs=vocVariants(fr),n=norm(v),p=plain(v);
      if(vs.includes(n))done(true);else if(vs.some(x=>plain(x)===p))done(true,'Achte auf die Akzente');
      else if(vs.some(x=>ART.test(x)&&(x.replace(ART,'')===n||plain(x.replace(ART,''))===p)))done(false,'Der Artikel fehlt');else done(false);});
    sc.append(go);inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go.click();}});inp.addEventListener('input',()=>{er.textContent='';});
    if(fine())setTimeout(()=>inp.focus(),200);
  }
}
