
const AI={ok:false,s:null},VOICE={tts:null,dict:null,ta:null,live:false,base:''};let CHAT=null,speakBtn=null;
const VOICES={num:'buttery',q:'rounded',vpp:'airy',dle:'rounded',pc:'glassy',lire:'airy',ecrire:'buttery',job:'glassy'};
const OPEN={num:["On parle un peu ? Combien de croissants est-ce que tu veux ?","Plaudern wir? Wie viele Croissants willst du?"],q:["Pose-moi une question avec est-ce que !","Stell mir eine Frage mit est-ce que!"],vpp:["Qu'est-ce que tu veux faire plus tard ?","Was willst du später machen?"],dle:["Qu'est-ce que tu dois faire aujourd'hui ?","Was musst du heute machen?"],pc:["Qu'est-ce que tu as fait hier ?","Was hast du gestern gemacht?"],lire:["Qu'est-ce que tu lis en ce moment ?","Was liest du gerade?"],ecrire:["À qui est-ce que tu écris des e-mails ?","Wem schreibst du E-Mails?"]};
async function initCaps(){
  const c=window.claude;if(!c||typeof c.use!=='function')return;
  const [s,t,d]=await Promise.all(['sample','tts','dictation'].map(n=>c.use(n).catch(()=>null)));
  if(s){AI.s=s;AI.ok=true;}if(t){VOICE.tts=t;try{t.onState(({state})=>musDuck(state==='speaking'));}catch(e){}}
  if(d){VOICE.dict=d;try{d.onPartial(({text})=>{if(VOICE.ta)VOICE.ta.value=(VOICE.base+' '+text).trim();});d.onFinal(({text})=>{VOICE.base=(VOICE.base+' '+text).trim();if(VOICE.ta)VOICE.ta.value=VOICE.base;});
    d.onState(({state})=>{VOICE.live=state==='listening';document.querySelectorAll('.mic').forEach(b=>b.classList.toggle('live',VOICE.live));});}catch(e){VOICE.dict=null;}}
}
function speak(text,b,mine,vk){
  const t=VOICE.tts;if(!t||!text)return;const o={};if(mine)o.language='fr';if(vk&&VOICES[vk])o.voice=VOICES[vk];
  if(speakBtn)speakBtn.classList.remove('on');speakBtn=b||null;if(b)b.classList.add('on');
  try{t.speak(text,o).catch(e=>{if(e&&e.code==='not_granted')VOICE.tts=null;}).finally(()=>{if(b)b.classList.remove('on');});}catch(e){}
}
function stopVoice(){try{if(VOICE.tts)VOICE.tts.stop();}catch(e){}try{if(VOICE.live&&VOICE.dict)VOICE.dict.stop().catch(()=>{});}catch(e){}}
function parseJ(t){const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)throw{code:'parse'};return JSON.parse(t.slice(a,b+1));}
async function askAI(prompt,json,tier){
  const s=AI.s;if(!s)throw{code:'off'};const opts={modelTier:tier||'quick',cache:false};
  if(json){if(typeof s.json==='function'){try{const v=await s.json(prompt,opts);if(v&&typeof v==='object')return v;}catch(e){if(e&&(e.code==='not_granted'||e.code==='rate_limited'))throw e;}}
    const r=await s(prompt,opts);return parseJ(r.text||'');}
  const r=await s(prompt,opts);return String(r.text||'').trim();
}
function aiErr(e){const c=e&&e.code;if(c==='not_granted'){AI.ok=false;return 'Die KI ist für dieses Spiel nicht freigegeben. Alle normalen Missionen gehen trotzdem.';}if(c==='rate_limited')return 'Die KI braucht eine kurze Pause. Versuch es gleich nochmal.';return 'Das hat nicht geklappt. Versuch es nochmal.';}
const str=(v,d)=>typeof v==='string'&&v.trim()?v.trim():(d||'');
function micBtn(ta){
  if(!VOICE.dict)return null;const b=el('ib mic',null,'button');b.innerHTML=IC.mic;b.setAttribute('aria-label','Sprechen statt tippen');
  b.onclick=()=>{const d=VOICE.dict;if(!d)return;if(VOICE.live){d.stop().catch(()=>{});return;}VOICE.ta=ta;VOICE.base=ta.value.trim();
    d.start().catch(e=>{if(e&&e.code==='not_granted'){VOICE.dict=null;b.remove();}});};
  return b;
}
function chatUI(intro,onSend,ph){
  const sc=$('sc');sc.innerHTML='';sc.append(el('small',intro));const list=el('msgs');sc.append(list);
  const row=el('cin'),ta=document.createElement('textarea');ta.className='inp';ta.placeholder=ph||'Auf Französisch schreiben…';ta.setAttribute('aria-label','Deine Nachricht');ta.rows=2;
  const send=el('ib',null,'button');send.innerHTML=IC.send;send.setAttribute('aria-label','Senden');send.style.background='var(--teal)';send.style.color='#06302a';
  row.append(ta);const mb=micBtn(ta);if(mb)row.append(mb);row.append(send);sc.append(row);
  const er=el('err');sc.append(er);
  const go=()=>{const v=ta.value.trim();if(!v){er.textContent='Schreib zuerst etwas.';return;}if(CHAT&&CHAT.busy)return;er.textContent='';ta.value='';VOICE.base='';onSend(v,list,er);};
  send.onclick=go;ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();go();}});ta.addEventListener('input',()=>{er.textContent='';});
  sc.append(btn('Gespräch beenden','sec',()=>{const n=UI.talk;stopVoice();if(n)openNPC(n);else closeSheet();}));
  return list;
}
function addMsg(list,who,text,de,vk){const m=el('msg '+who);m.append(el('',text,'span'));if(de)m.append(el('de',de,'span'));
  if(who==='npc'&&VOICE.tts){m.style.cursor='pointer';m.title='Antippen zum Vorlesen';m.onclick=()=>speak(text,null,false,vk);}
  list.append(m);scBottom();return m;}
function aiChat(m){
  CHAT={m,log:[],busy:false};
  const list=chatUI('Schreib auf Französisch. '+m.npc+' antwortet einfach und korrigiert deine Fehler. Wenn du nicht weiterweißt, schreib auf Deutsch.',async(v,list,er)=>{
    addMsg(list,'me',v);CHAT.log.push('Spieler: '+v);CHAT.busy=true;const w=addMsg(list,'npc','…');
    try{const r=await askAI(`Du spielst ${m.npc}, ${m.roleFr}, in einem Pariser Viertel in einem Lernspiel. Persönlichkeit: ${m.persona}
Der Spieler ist ein deutscher Schüler (Niveau A2) und übt für eine Französisch-Klausur über Praktikum und Bewerbung (passé composé mit avoir, Fragen mit est-ce que, vouloir, pouvoir, partir, devoir, lire, écrire, Zahlen).
Regeln: Antworte auf Französisch, sehr einfach, höchstens 2 kurze Sätze, und stell am Ende eine einfache Frage. Wenn die letzte Nachricht des Spielers Fehler hat, schreib eine kurze Korrektur auf Deutsch (der korrigierte Satz und eine Erklärung in höchstens 12 Wörtern), sonst null. Schreibt er Deutsch, hilf ihm, es auf Französisch zu sagen.
Gespräch:
${CHAT.log.slice(-10).join('\n')}
Antworte nur mit JSON: {"fr":"deine Antwort","de":"deutsche Übersetzung","korrektur":"..." oder null}`,true);
      w.remove();const fr=str(r.fr,'Pardon ?');addMsg(list,'npc',fr,str(r.de),m.id);CHAT.log.push(m.npc+': '+fr);
      const k=str(r.korrektur);if(k&&k!=='null')addMsg(list,'corr','Korrektur: '+k);
      addXP(8,1);if(S.voice)speak(fr,null,false,m.id);
    }catch(e){w.remove();er.textContent=aiErr(e);}
    CHAT.busy=false;});
  const o=OPEN[m.id]||["On parle un peu ?","Plaudern wir?"];addMsg(list,'npc',o[0],o[1],m.id);CHAT.log.push(m.npc+': '+o[0]);if(S.voice)speak(o[0],null,true,m.id);
}
async function aiExplain(t,given,right,b){
  b.disabled=true;b.firstChild.textContent='Die KI denkt nach…';
  try{const r=await askAI(`Ein deutscher Schüler (Niveau A2) hat bei einer Französisch-Übung einen Fehler gemacht.
Aufgabe: ${t.q} ${t.qs||''}
Seine Antwort: ${given}
Richtig: ${right}
Erkläre in höchstens 3 sehr einfachen Sätzen auf Deutsch, warum seine Antwort falsch ist. Gib ein kurzes Beispiel. Dann eine neue Zeile mit einer witzigen, bildhaften Eselsbrücke für genau diesen Fehler, beginnend mit „Eselsbrücke:“. Er hat ADHS und merkt sich Bilder und kleine Geschichten besser als Regeln. Keine Einleitung, keine Aufzählung.`,false);
    const f=el('fb info',r);f.style.whiteSpace='pre-line';b.replaceWith(f);scBottom();
  }catch(e){b.disabled=false;b.firstChild.textContent=aiErr(e);}
}
async function aiText(m){
  const sc=$('sc');sc.innerHTML='';sc.append(el('fb info','Die KI schreibt dir einen neuen Text. Das dauert ein paar Sekunden…'));
  const topics=['eine Bewerbung in einer Bäckerei','ein Vorstellungsgespräch in einer Bank','ein Praktikum in einer Werkstatt','eine Job-Anzeige im Internet','ein Praktikum als Informatiker','ein Ferienjob in einem Café'];
  try{const r=await askAI(`Schreib einen neuen französischen Text (110 bis 150 Wörter, Niveau A2) über ${pick(topics)}. Benutze Wörter wie annonce, salaire, entretien, lettre de motivation, CV, stage, postuler, client, und benutze das passé composé mit avoir sowie eine Frage mit est-ce que. Danach 5 Verständnisfragen auf Französisch mit je 3 Antworten, genau eine richtig.
Antworte nur mit JSON: {"titel":"...","text":["Absatz 1","Absatz 2"],"fragen":[{"frage":"...","hilfe":"deutsche Übersetzung der Frage","optionen":["...","...","..."],"richtig":0,"warum":"kurze Erklärung auf Deutsch, mit Zitat aus dem Text"}]}`,true,'default');
    const p=Array.isArray(r.text)?r.text.map(x=>str(x)).filter(Boolean):[str(r.text)].filter(Boolean),title=str(r.titel,'Un nouveau texte');
    const qs=(Array.isArray(r.fragen)?r.fragen:[]).filter(q=>q&&Array.isArray(q.optionen)&&q.optionen.length>=2&&Number.isInteger(q.richtig)&&q.richtig>=0&&q.richtig<q.optionen.length).slice(0,6);
    if(!p.length||qs.length<3)throw{code:'parse'};
    const ref={title,p},tasks=[{t:'text',title,p}].concat(qs.map(q=>({t:'mc',q:str(q.frage),qs:str(q.hilfe),c:str(q.optionen[q.richtig]),d:q.optionen.filter((o,i)=>i!==q.richtig).map(o=>[str(o),str(q.warum)]),ref})));
    RUN={m,tasks,i:0,first:0,total:qs.length,res:[],picks:{}};renderTask();
  }catch(e){sc.innerHTML='';sc.append(el('fb no',aiErr(e)));sc.append(btn('Nochmal versuchen','ai',()=>aiText(m)));sc.append(btn('Zurück','sec',()=>openNPC(UI.talk)));}
}
function aiMail(m){
  const sc=$('sc');sc.innerHTML='';
  sc.append(qBox('Schreib eine E-Mail an einen Freund über dein Praktikum.','Wo, wie lange, was du gemacht hast (passé composé), deine Meinung, Gruß. 60 bis 120 Wörter.'));
  const ta=document.createElement('textarea');ta.className='inp';ta.placeholder="Salut Paul,\nJe t'écris parce que…";ta.setAttribute('aria-label','Deine E-Mail');ta.value=S.draft||'';sc.append(ta,accentKeys(ta));
  const cnt=el('small');const upd=()=>{const n=(ta.value.match(/\S+/g)||[]).length;cnt.textContent=n+' Wörter';S.draft=ta.value;};upd();ta.addEventListener('input',()=>{upd();er.textContent='';});sc.append(cnt);
  const mb=micBtn(ta);if(mb){const r=el('cin');r.append(el('small','Oder diktieren:'),mb);sc.append(r);}
  const er=el('err');sc.append(er);const out=el('');
  const go=btn('Korrigieren lassen','ai',async(e,b)=>{const n=(ta.value.match(/\S+/g)||[]).length;if(n<15){er.textContent='Schreib mindestens 15 Wörter.';return;}persist();b.disabled=true;b.firstChild.textContent='Die KI korrigiert…';out.innerHTML='';
    try{const r=await askAI(`Du bist eine freundliche Französischlehrerin. Ein deutscher Schüler (Niveau A2, Abitur auf dem zweiten Bildungsweg) übt für eine Klausur: Er soll einem Freund eine E-Mail über sein Praktikum schreiben (Anrede, wo und wie lange, was er gemacht hat im passé composé, Meinung, Gruß).
Bewerte diese E-Mail:
"""${ta.value.slice(0,1500)}"""
Antworte nur mit JSON: {"note":"Schulnote wie 2-","inhalt":0 bis 10,"sprache":0 bis 10,"lob":"ein Satz auf Deutsch, was gut ist","fehler":[{"falsch":"...","richtig":"...","warum":"kurz auf Deutsch"}],"tipp":"ein konkreter Tipp auf Deutsch","verbessert":"die ganze E-Mail korrigiert, auf Französisch"}
Höchstens 8 Fehler, die wichtigsten zuerst. Sei ehrlich, aber ermutigend.`,true,'default');
      const sb=el('score'),a=el(''),c=el('');a.append(el('','Geschätzte Note','span'),el('',str(r.note,'?'),'b'));c.append(el('','Inhalt · Sprache','span'),el('',(+r.inhalt||0)+' · '+(+r.sprache||0)+' von 10','b'));sb.append(a,c);out.append(sb);
      if(str(r.lob))out.append(el('fb ok',str(r.lob)));
      const fe=Array.isArray(r.fehler)?r.fehler.slice(0,8):[];if(fe.length){const t=el('tbl');fe.forEach(f=>{const row=el('tr');row.style.flexDirection='column';row.style.gap='2px';const l=el('');l.append(el('',str(f.falsch),'span'));const rr=el('',str(f.richtig),'b');rr.style.textAlign='left';row.append(l,rr,el('small',str(f.warum)));t.append(row);});out.append(el('q','Deine Fehler'),t);}
      if(str(r.tipp))out.append(el('fb info','Tipp: '+str(r.tipp)));
      if(str(r.verbessert)){const rd=el('read');rd.style.whiteSpace='pre-wrap';rd.textContent=str(r.verbessert);out.append(el('q','Korrigierte Fassung'),rd);}
      addXP(40,5);if(!S.stamps.ecrire){S.stamps.ecrire=1;persist();refreshNPCs();setTimeout(()=>showStamp('E-Mail'),300);}
      b.disabled=false;b.firstChild.textContent='Nochmal korrigieren lassen';scBottom();
    }catch(e2){b.disabled=false;b.firstChild.textContent='Korrigieren lassen';er.textContent=aiErr(e2);}});
  sc.append(go,out,btn('Zurück','sec',()=>openNPC(UI.talk)));
}
function aiInterview(m){
  CHAT={m,log:[],busy:false,n:1,done:false};
  const list=chatUI('Madame Durand stellt dir 5 Fragen. Antworte in ganzen Sätzen auf Französisch und sieze sie (vous).',async(v,list,er)=>{
    if(CHAT.done)return;addMsg(list,'me',v);CHAT.log.push('Bewerber: '+v);CHAT.n++;CHAT.busy=true;const w=addMsg(list,'npc','…');
    try{const r=await askAI(`Du bist Madame Durand, Direktorin einer Firma in Paris, und führst ein Vorstellungsgespräch für ein Praktikum mit einem deutschen Schüler (Niveau A2). Sieze ihn (vous), sprich sehr einfach. Du stellst insgesamt 5 Fragen, eine nach der anderen (zum Beispiel: Name und Alter, warum dieses Praktikum, Erfahrungen im passé composé, Stärken, wann er anfangen kann).
Jetzt kommt Schritt ${CHAT.n} von 6.
Gespräch bisher:
${CHAT.log.join('\n')}
Wenn der Schritt kleiner als 6 ist: reagiere in einem Satz auf seine letzte Antwort und stelle die nächste Frage. Wenn die Schritt-Zahl 6 ist: beende das Gespräch freundlich auf Französisch und bewerte ihn.
Wenn seine letzte Antwort Fehler hat, gib eine kurze Korrektur auf Deutsch, sonst null.
Antworte nur mit JSON: {"fr":"...","de":"Übersetzung","korrektur":"..." oder null,"fertig":true oder false,"pris":true oder false,"note":"Schulnote wie 2+ oder null","bewertung":"bei fertig 2 bis 3 Sätze auf Deutsch: was gut war und was er üben soll, sonst null"}`,true,'default');
      w.remove();const fr=str(r.fr,'Pardon ?');addMsg(list,'npc',fr,str(r.de),'job');CHAT.log.push('Madame Durand: '+fr);
      const k=str(r.korrektur);if(k&&k!=='null')addMsg(list,'corr','Korrektur: '+k);
      addXP(10,1);if(S.voice)speak(fr,null,false,'job');
      if(r.fertig===true||CHAT.n>=6){CHAT.done=true;const sc=$('sc'),fb=el('fb '+(r.pris===false?'no':'ok'));fb.append(el('',r.pris===false?'Noch nicht ganz.':'Du hast das Praktikum!','b'),el('',(str(r.note)?'Note: '+str(r.note)+'. ':'')+str(r.bewertung),'span'));list.after(fb);
        if(r.pris!==false&&!S.stamps.job){S.stamps.job=1;addXP(150,30);persist();refreshNPCs();setTimeout(()=>showStamp('Praktikum bekommen!'),300);}scBottom();}
    }catch(e){w.remove();CHAT.n--;CHAT.log.pop();er.textContent=aiErr(e);}
    CHAT.busy=false;},'Votre réponse…');
  const o="Bonjour ! Asseyez-vous, s'il vous plaît. Alors, comment est-ce que vous vous appelez et quel âge avez-vous ?";
  addMsg(list,'npc',o,'Guten Tag! Setzen Sie sich bitte. Also, wie heißen Sie und wie alt sind Sie?','job');CHAT.log.push('Madame Durand: '+o);if(S.voice)speak(o,null,true,'job');
}
