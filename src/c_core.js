(()=>{
'use strict';
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;}
const pick=a=>a[Math.random()*a.length|0];
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const norm=s=>String(s).toLowerCase().replace(/[’`´]/g,"'").replace(/[.!?,;:«»"]/g,'').replace(/\s*'\s*/g,"'").replace(/\s+/g,' ').trim();
const plain=s=>norm(s).normalize('NFD').replace(/[̀-ͯ]/g,'');
const nohy=s=>plain(s).replace(/-/g,' ').replace(/\s+/g,' ');

const IC={
coin:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#ffd23f" stroke="#b88a00" stroke-width="2"/><circle cx="12" cy="12" r="5.2" fill="none" stroke="#b88a00" stroke-width="1.6"/></svg>',
book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M9 8h7M9 12h5"/></svg>',
x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
spk:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l16-8-6 17-3-7z" fill="currentColor"/></svg>',
check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
flame:'<svg viewBox="0 0 24 24"><path d="M12 22c-4 0-7-2.8-7-6.6 0-3.6 2.6-5.6 3.6-8.6.5 1.7 1.5 2.8 2.6 3.3C11 6.6 12.6 3.6 15.6 2c-.4 2.9.9 5.2 2.3 7.2 1.1 1.6 2.1 3.3 2.1 5.6C20 19 16.4 22 12 22z" fill="#ff8a3d" stroke="#1a1440" stroke-width="1.4"/><path d="M12 21c-2 0-3.4-1.3-3.4-3.2 0-1.8 1.4-2.8 2-4.4.8 1.3 2.6 2 3.2 3.6.7 2-.4 4-1.8 4z" fill="#ffd23f"/></svg>',
bulb:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" fill="#ffd23f" stroke="#1a1440"/></svg>',
car:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16v-4l2-5h12l2 5v4z" fill="currentColor"/><circle cx="7.5" cy="17" r="2" fill="#1a1440"/><circle cx="16.5" cy="17" r="2" fill="#1a1440"/></svg>',
horn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10v4h3l7 5V5L6 10z" fill="currentColor"/><path d="M16 9l3-2M16 12h4M16 15l3 2"/></svg>',
music:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="17.5" cy="16" r="2.5" fill="currentColor"/></svg>',
lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" stroke="none"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
};

const KEY='operation-stage-v1';
const S={xp:0,coins:0,stamps:{},best:{},vm:{},pm:{},fit:0,snd:1,voice:0,orbs:0,tut:0,done:0,name:'',streak:0,lastDay:'',dayKey:'',today:0,err:[],mp:{},cro:{},cards:{},race:0,taxi:0,boss:0,intro:0,mus:1,amb:1,tod:0,chs:0,memq:0};
function load(d){
  if(!d||typeof d!=='object')return;
  ['xp','coins','fit','snd','voice','orbs','tut','done','streak','today','race','taxi','boss','intro','mus','amb','tod','chs','memq'].forEach(k=>{if(typeof d[k]==='number'&&isFinite(d[k]))S[k]=d[k];});
  ['name','lastDay','dayKey','draft'].forEach(k=>{if(typeof d[k]==='string')S[k]=d[k].slice(0,2000);});
  ['stamps','best','vm','pm','mp','cro','cards'].forEach(k=>{if(d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k]))S[k]=Object.assign({},d[k]);});
  if(Array.isArray(d.err))S.err=d.err.filter(t=>t&&typeof t==='object'&&typeof t.t==='string').slice(-30);
}
const GOAL=40;
function dayStr(o){const d=new Date();d.setDate(d.getDate()+(o||0));return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function countCorrect(){const d=dayStr();if(S.dayKey!==d){S.dayKey=d;S.today=0;}S.today++;
  if(S.today===GOAL){S.streak=S.lastDay===dayStr(-1)?S.streak+1:S.lastDay===d?S.streak:1;S.lastDay=d;setTimeout(()=>{toast('Tagesziel geschafft! Serie: '+S.streak+' Tag'+(S.streak>1?'e':''),'pink');sfx.lvl();},400);}}
const todayCount=()=>S.dayKey===dayStr()?S.today:0;
function persist(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
const lvOf=xp=>Math.floor(Math.sqrt(xp/60))+1;
const xpAt=L=>60*(L-1)*(L-1);

let ac=null;
function audio(){
  if(!S.snd)return null;
  try{if(!ac)ac=new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended'){const p=ac.resume();if(p&&p.catch)p.catch(()=>{});}}catch(e){return null;}
  return ac;
}
function tone(f,d,type,v,f2,delay){
  const a=audio();if(!a)return;
  try{const t=a.currentTime+(delay||0),o=a.createOscillator(),g=a.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.03);}catch(e){}
}
const sfx={
ok(){[0,4,7].forEach((s,i)=>tone(587*Math.pow(2,s/12),.12,'triangle',.11,0,i*.055));},
bad(){tone(240,.3,'sawtooth',.06,90);},
tap(){tone(660,.04,'square',.02,900);},
orb(){[0,7,12,16].forEach((s,i)=>tone(784*Math.pow(2,s/12),.1,'sine',.08,0,i*.05));},
stamp(){tone(90,.25,'square',.12,50);[0,4,7,12].forEach((s,i)=>tone(523*Math.pow(2,s/12),.18,'triangle',.1,0,.15+i*.1));},
lvl(){[0,4,7,12,16,19].forEach((s,i)=>tone(523*Math.pow(2,s/12),.15,'triangle',.1,0,i*.08));},
honk(){tone(370,.18,'square',.05);tone(440,.18,'square',.04,0,.05);},
jump(){tone(330,.15,'sine',.06,660);},
coin(){tone(1046,.05,'square',.025);tone(1568,.08,'square',.025,0,.045);}
};
function buzz(p){try{if(navigator.vibrate)navigator.vibrate(p);}catch(e){}}

const VOC=[["bereit; fertig","prêt/prête"],["entwickeln","développer"],["eine Kompetenz; eine Fähigkeit","une compétence"],["ein Unterschied","une différence"],["zwischen","entre"],
["ein Job (ugs.)","un job"],["ein Gehalt; ein Lohn","un salaire"],["eine Anzeige","une annonce"],["(jdn. nach) etwas fragen","demander"],["ein Lehrer/eine Lehrerin (ugs.)","un prof/une prof"],
["Bewerbungsunterlagen","un dossier de candidature"],["ein Bewerbungsschreiben","une lettre de motivation"],["ein Brief","une lettre"],["ein Gespräch; ein Vorstellungsgespräch","un entretien"],["ein Verkäufer/eine Verkäuferin","un vendeur/une vendeuse"],
["ein Mechatroniker/eine Mechatronikerin","un mécatronicien/une mécatronicienne"],["ein Informatiker/eine Informatikerin","un informaticien/une informaticienne"],["ein pharmazeutisch-technischer Assistent","un préparateur en pharmacie/une préparatrice en pharmacie"],["eine Apotheke","une pharmacie"],["ein Bankkaufmann/eine Bankkauffrau","un employé de banque/une employée de banque"],
["ein Angestellter/eine Angestellte","un employé/une employée"],["ein Zimmermann/eine Zimmerin","un charpentier/une charpentière"],["ein Erzieher/eine Erzieherin","un assistant maternel/une assistante maternelle"],["ein Assistent/eine Assistentin","un assistant/une assistante"],["ich habe gearbeitet","j'ai travaillé"],
["ich habe gemacht","j'ai fait"],["eine Bäckerei","une boulangerie"],["als (z. B. als Verkäufer arbeiten)","comme"],["das war","c'était"],["interessant","intéressant/intéressante"],
["anstrengend","fatigant/fatigante"],["stressig","stressant/stressante"],["blöd (ugs.)","nul/nulle"],["es hat mir gefallen","j'ai aimé"],["eine Maschine","une machine"],
["ein Computer","un ordinateur"],["ein Kunde/eine Kundin","un client/une cliente"],["die Dauer","la durée"],["sich bewerben (um)","postuler (à)"],["(über etwas) Bescheid wissen","être au courant (de qc)"],
["(tun) müssen","devoir (faire)"],["eine Zeitung","un journal"],["eine Meinung; eine Ansicht","un avis"],["lesen","lire"],["nicht schlecht (ugs.)","pas mal"],
["eine Stelle","un poste"],["eher; vielmehr","plutôt"],["ein Student/eine Studentin","un étudiant/une étudiante"],["kompliziert","compliqué/compliquée"],["testen","tester"],
["eine Sache; ein Ding","une chose"],["(sich) verändern; ändern","changer"],["Geld verdienen","gagner de l'argent"],["ein soziales Netzwerk","un réseau social"],["schreiben","écrire"],
["aktualisieren","actualiser"],["ein Lebenslauf","un CV"]];
function vocVariants(fr){const v=new Set(),base=fr.replace(/\([^)]*\)/g,' ');[fr,base].forEach(x=>{v.add(norm(x));x.split('/').forEach(p=>v.add(norm(p)));});v.delete('');return[...v];}
const ART=/^(un |une |le |la |les |des |l')/;

const WHY={E:"Vor einem Vokal wird je zu j' und ne zu n'.",A:"Falsche avoir-Form. Merke: j'ai, tu as, il a, nous avons, vous avez, ils ont.",I:"Nach avoir kommt das Partizip, nicht der Infinitiv.",P:"Ohne Akzent ist das die Gegenwart. Das Partizip hat ein é.",K:"Falsche Endung. Aus -er wird -é, aus -ir wird -i, aus -re wird -u.",U:"Unregelmäßiges Verb. Diese Form musst du auswendig lernen.",N:"ne … pas steht um avoir herum: n'ai pas + Partizip.",X:"Hier brauchst du avoir, nicht être."};
const why=c=>WHY[c]||c;
const PC=[
["ich habe","","j'ai","",["je ai","E"],["j'as","A"]],["du hast","","tu as","",["tu a","A"],["tu ai","A"]],["wir haben","","nous avons","",["nous avez","A"],["nous ont","A"]],
["ich habe gearbeitet","travailler","j'ai travaillé","",["j'ai travailler","I"],["j'ai travaille","P"]],["du hast gegessen","manger","tu as mangé","",["tu as manger","I"],["tu es mangé","X"]],
["er hat gesprochen","parler","il a parlé","",["il a parlu","K"],["il à parlé","„hat“ ist a ohne Akzent. à heißt „nach“ oder „in“."]],["wir haben verdient","gagner","nous avons gagné","",["nous avons gagner","I"],["nous avez gagné","A"]],
["ihr habt gefragt","demander","vous avez demandé","",["vous avez demander","I"],["vous êtes demandé","X"]],["ich habe beendet","finir","j'ai fini","",["j'ai finé","K"],["j'ai finir","I"]],
["sie hat geantwortet","répondre","elle a répondu","",["elle a répondi","K"],["elle a répondé","K"]],["wir haben gewartet","attendre","nous avons attendu","",["nous avons attendé","K"],["nous avons attendre","I"]],
["ich habe gemacht","faire","j'ai fait","",["j'ai faisé","U"],["j'ai fairé","U"]],["du hast gehabt","avoir","tu as eu","",["tu as avé","U"],["tu as avu","U"]],
["er ist gewesen","être","il a été","",["il est été","Im Deutschen „ist“, im Französischen avoir: il a été."],["il a êtré","U"]],["wir haben genommen","prendre","nous avons pris","",["nous avons prendu","U"],["nous avons prené","U"]],
["ihr habt gesehen","voir","vous avez vu","",["vous avez voyé","U"],["vous avez vi","U"]],["sie haben gelernt","apprendre","ils ont appris","elles ont appris",["ils ont apprendu","U"],["ils ont apprené","U"]],
["ich habe gelesen","lire","j'ai lu","",["j'ai lisé","U"],["j'ai liré","U"]],["du hast geschrieben","écrire","tu as écrit","",["tu as écrivé","U"],["tu as écrivu","U"]],
["er hat gemusst","devoir","il a dû","",["il a devu","U"],["il a devé","U"]],["wir haben gekonnt","pouvoir","nous avons pu","",["nous avons pouvu","U"],["nous avons pouvé","U"]],
["sie haben gewollt","vouloir","ils ont voulu","elles ont voulu",["ils ont voulé","U"],["ils ont vouloir","I"]],["ich habe gesagt","dire","j'ai dit","",["j'ai disé","U"],["j'ai diré","U"]],
["ich habe nicht gearbeitet","","je n'ai pas travaillé","",["je n'ai travaillé pas","N"],["je ne ai pas travaillé","E"]],["er hat nicht verstanden","comprendre","il n'a pas compris","",["il n'a pas comprendu","U"],["il ne a pas compris","E"]],
["ich habe nicht gelesen","","je n'ai pas lu","",["je n'ai pas lisé","U"],["je pas ai lu","N"]],["Ich habe in einer Bäckerei gearbeitet.","","J'ai travaillé dans une boulangerie.","",["J'ai travailler dans une boulangerie.","I"],["Je suis travaillé dans une boulangerie.","X"]],
["Ich habe viel gelernt.","","J'ai beaucoup appris.","J'ai appris beaucoup.",["J'ai beaucoup apprendu.","U"],["J'ai beaucoup apprendre.","I"]],["Ich habe Geld verdient.","","J'ai gagné de l'argent.","",["J'ai gagner de l'argent.","I"],["J'ai gagné de la argent.","Vor einem Vokal wird de la zu de l'."]]
];
const FITS=[{n:'Classique',shirt:'#2e6fd8',scarf:'#e8344e',beret:'#1a1440',need:0},{n:'Rose',shirt:'#ff5d8f',scarf:'#ffd23f',beret:'#1a1440',need:80},{n:'Menthe',shirt:'#2ec4a6',scarf:'#ff5d8f',beret:'#2b1d00',need:200},{n:'Nuit',shirt:'#2a2470',scarf:'#ffd23f',beret:'#e8344e',need:350},{n:'Or',shirt:'#f2c230',scarf:'#1a1440',beret:'#1a1440',need:550}];
