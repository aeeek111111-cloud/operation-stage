
const CARDS=[
{id:'boot',t:'Stiefel-Verben',x:"vouloir, pouvoir und devoir sind Stiefel-Verben. Zeichne einen Stiefel um je, tu, il und ils: Da drin ist der Stamm anders (veu-, peu-, doi-). nous und vous stehen draußen (voul-, pouv-, dev-).",boot:1},
{id:'bus',t:'Der avoir-Bus',x:"avoir ist der Bus, das Partizip fährt mit: j'ai + mangé. Der Infinitiv (manger) bleibt an der Haltestelle stehen."},
{id:'hut',t:'Der Hut auf dem é',x:"Verben auf -er bekommen im passé composé einen Hut: travailler → travaillé. Ohne Hut (travaille) ist es Gegenwart."},
{id:'uturn',t:'-ir und -re',x:"-ir verliert sein r: finir → fini. -re macht einen U-Turn: vendre → vendu, attendre → attendu."},
{id:'uband',t:'Die U-Bande',x:"Diese Partizipien enden alle auf u: eu (avoir), vu (voir), lu (lire), dû (devoir), pu (pouvoir), voulu (vouloir). Sag es als Rap: eu, vu, lu, dû, pu, voulu!"},
{id:'isband',t:'Die IS- und IT-Bande',x:"Auf -is: pris, appris, compris (alle von prendre). Auf -it: fait, écrit, dit. Ganz allein: été (être)."},
{id:'sandwich',t:'Das Verneinungs-Sandwich',x:"ne … pas ist das Brot, avoir der Belag: je n'ai pas travaillé. Das Partizip liegt neben dem Teller."},
{id:'elision',t:'Vokal-Unfall',x:"Wenn zwei Vokale zusammenstoßen, weicht das e aus: je ai → j'ai, ne ai → n'ai, que il → qu'il."},
{id:'ai',t:'Der avoir-Rap',x:"Klatsch im Takt: j'ai, tu as, il a (drei kurze), nous avons, vous avez, ils ont (drei lange)."},
{id:'math',t:'Franzosen rechnen',x:"70 = 60 + 10 (soixante-dix). 80 = 4 × 20 (quatre-vingts). 90 = 4 × 20 + 10 (quatre-vingt-dix). Stell dir 4 Bleche mit je 20 Croissants vor."},
{id:'shy',t:'Das schüchterne -s',x:"quatre-vingts und deux cents zeigen ihr -s nur, wenn hinter ihnen nichts mehr kommt: quatre-vingts, aber quatre-vingt-deux. mille ist geizig: nie ein -s, nie ein un."},
{id:'et',t:'et im Urlaub',x:"et gibt es nur bei 21, 31, 41, 51, 61 und 71. Bei 81 und 91 ist et im Urlaub: quatre-vingt-un."},
{id:'ieme',t:'Die -ième-Familie',x:"Ordnungszahl = Zahl + -ième. premier ist der Chef mit eigenem Namen. cinq braucht ein u (cinquième), neuf fährt Vespa: f wird v (neuvième)."},
{id:'estce',t:'Der Frage-Starter',x:"est-ce que heißt „Ist es so, dass …“. Setz es vor einen normalen Satz, und schon ist es eine Frage. Nichts umstellen!"},
{id:'ou',t:'où oder ou?',x:"où mit Akzent ist der Ort: Der Akzent ist die Stecknadel auf der Landkarte. ou ohne Akzent heißt oder."},
{id:'combien',t:'combien und comment',x:"combien = wie viel: An der Kasse kombinierst du Preise. comment = wie: Wie ein Kommentar, wie etwas ist."},
{id:'pq',t:'Pourquoi? Parce que!',x:"pourquoi fragt (warum), parce que antwortet (weil). Frage-P und Antwort-P."},
{id:'v',t:'Der V-Stift',x:"Bei écrire kommt in der Mehrzahl ein v dazu: nous écrivons. Zum Schreiben brauchst du einen V-Stift. Bei lire ein s: nous lisons."},
{id:'part',t:'partir: t kommt zurück',x:"je pars, tu pars, aber il part. In der Mehrzahl ist das t wieder da: nous partons, vous partez, ils partent."},
{id:'voc1',t:'Vokabel-Tricks 1',x:"un entretien: entre = zwischen, ein Gespräch zwischen zwei Leuten. postuler: Du schickst deine Bewerbung per Post. un salaire: wie Salär."},
{id:'voc2',t:'Vokabel-Tricks 2',x:"plutôt kommt von plus tôt (früher), also eher. un avis: deine Meinung, wie eine Nachricht. la durée: dur wie Dauer."},
{id:'voc3',t:'Vokabel-Tricks 3',x:"gagner heißt gewinnen, Geld gewinnen = verdienen. pas mal: gar nicht übel. nul: null Punkte, also blöd."}];
const cardById=id=>CARDS.find(c=>c.id===id);
function bootHTML(){
  const V=[['vouloir',['je veux','tu veux','il veut','nous voulons','vous voulez','ils veulent']],['pouvoir',['je peux','tu peux','il peut','nous pouvons','vous pouvez','ils peuvent']],['devoir',['je dois','tu dois','il doit','nous devons','vous devez','ils doivent']]];
  return V.map(([v,f])=>`<div class="bootw"><b>${v}</b><div class="boot">${[0,3,1,4,2,5].map(i=>`<div class="${i===3||i===4?'':'in'}">${esc(f[i])}</div>`).join('')}</div></div>`).join('')+'<p class="small">Gelb = im Stiefel: andere Stammform.</p>';
}
function mnemoFor(t,w,mid){
  const s=((t.q||'')+' '+(t.qs||'')+' '+(w||'')+' '+(t.c||'')+' '+((t.a||[])[0]||'')).toLowerCase();
  if(/vokal|qu'il|wird zu j'|que \+ est-ce/.test(s))return 'elision';
  if(/-s|mille|geizig/.test(s)&&mid==='num')return 'shy';
  if(/\bet\b/.test(s)&&mid==='num')return 'et';
  if(/septante|nonante|60 \+ 10|4 × 20|vorsicht|wäre/.test(s))return 'math';
  if(/ième|premier|première|ordnungszahl/.test(s))return 'ieme';
  if(/ne … pas|n'ai pas|verneinung/.test(s))return 'sandwich';
  if(/unregelmäßig/.test(s))return /(pris|appris|compris|fait|écrit|dit)/.test(s)?'isband':'uband';
  if(/infinitiv|être/.test(s))return 'bus';
  if(/endung|aus -ir|aus -re/.test(s))return 'uturn';
  if(/ohne akzent|gegenwart/.test(s))return 'hut';
  if(/avoir-form/.test(s))return 'ai';
  if(/\boù\b|oder/.test(s))return 'ou';
  if(/combien|comment|wie viel/.test(s))return 'combien';
  if(/pourquoi|parce que|warum/.test(s))return 'pq';
  if(/est-ce|frage/.test(s))return 'estce';
  if(/écri/.test(s))return 'v';
  if(/\bpar(s|t)\b|partir/.test(s))return 'part';
  if(/veu|voul|peu|pouv|doi|dev/.test(s))return 'boot';
  return {num:'math',q:'estce',vpp:'boot',dle:'boot',pc:'bus',ecrire:'bus'}[mid]||null;
}
const MEMP=[
{id:'cafe',x:19.4,z:7.5,fr:"J'ai pris un café.",p:'pris',inf:'prendre',place:'im Café'},
{id:'media',x:-19.4,z:-23.5,fr:"J'ai lu un livre.",p:'lu',inf:'lire',place:'in der Médiathèque'},
{id:'cyber',x:19.4,z:23.5,fr:"J'ai écrit un e-mail.",p:'écrit',inf:'écrire',place:'im Cybercafé'},
{id:'boul',x:6.5,z:-19.4,fr:"J'ai fait du pain.",p:'fait',inf:'faire',place:'in der Bäckerei'},
{id:'parc',x:-30,z:26,fr:"J'ai vu des oiseaux.",p:'vu',inf:'voir',place:'im Park'},
{id:'garage',x:19.4,z:-23.5,fr:"J'ai dû réparer une voiture.",p:'dû',inf:'devoir',place:'in der Werkstatt'},
{id:'pharma',x:-19.4,z:6.5,fr:"J'ai pu aider une dame.",p:'pu',inf:'pouvoir',place:'in der Apotheke'},
{id:'fontaine',x:0,z:-6.3,fr:"J'ai eu soif.",p:'eu',inf:'avoir',place:'am Brunnen'},
{id:'pont',x:0,z:-68,fr:"J'ai été sur le pont.",p:'été',inf:'être',place:'auf der Brücke'},
{id:'agence',x:-6.5,z:19.4,fr:"J'ai voulu un stage.",p:'voulu',inf:'vouloir',place:'in der Agentur'},
{id:'tour',x:-6.5,z:48.5,fr:"J'ai beaucoup appris.",p:'appris',inf:'apprendre',place:'bei La Tour Pro'},
{id:'kiosk',x:-16.5,z:-51,fr:"J'ai dit bonjour.",p:'dit',inf:'dire',place:'am Kiosk'}];
const TAXI=[
['num',"Je dois acheter du pain et des croissants.","Ich muss Brot und Croissants kaufen."],
['vpp',"J'ai mal à la tête. Je dois acheter des médicaments.","Ich habe Kopfweh. Ich muss Medikamente kaufen."],
['dle',"Ma voiture est cassée, elle doit aller au garage.","Mein Auto ist kaputt, es muss in die Werkstatt."],
['pc',"Je veux boire un café en terrasse.","Ich will auf der Terrasse einen Kaffee trinken."],
['lire',"Je veux lire des livres et des journaux.","Ich will Bücher und Zeitungen lesen."],
['ecrire',"Je dois écrire un e-mail sur un ordinateur.","Ich muss am Computer eine E-Mail schreiben."],
['q',"Je cherche un stage. Je veux parler à un conseiller.","Ich suche ein Praktikum. Ich will mit einem Berater sprechen."],
['job',"J'ai un entretien d'embauche à la Tour Pro.","Ich habe ein Vorstellungsgespräch bei La Tour Pro."]];
const FARES=[71,72,75,77,79,80,81,84,88,90,91,93,95,97,99];
const CH=[
{n:"Kapitel 1 · L'arrivée",g:"Hilf Lucas im Café: passé composé.",done:()=>!!S.stamps.pc},
{n:"Kapitel 2 · Le quartier en panique",g:"Hol dir 5 Stempel und sammle 10 verlorene Wörter.",done:()=>nStamps()>=5&&S.orbs>=10},
{n:"Kapitel 3 · La tempête",s:"Besiege Monsieur Orage am Brunnen",g:"Besiege Monsieur Orage über dem Brunnen.",done:()=>!!S.boss},
{n:"Kapitel 4 · L'entretien",s:"Vorstellungsgespräch bei La Tour Pro",g:"Besteh das Vorstellungsgespräch bei La Tour Pro.",done:()=>!!S.stamps.job},
{n:"Épilogue",s:"Wiederholen und Rekorde jagen",g:"Du hast das Praktikum! Wiederhole jeden Tag: Tagesziel, Fehler-Kugeln und Quiz-Rennen.",done:()=>false}];
const chIdx=()=>{const i=CH.findIndex(c=>!c.done());return i<0?CH.length-1:i;};
function chProgress(){const i=chIdx();if(i===1)return `${Math.min(nStamps(),5)}/5 Stempel · ${Math.min(S.orbs,10)}/10 Wörter`;if(i===0)return 'Folge dem gelben Pfeil';return '';}
function addErr(t,mid){if(!t||t.t==='text'||t.t==='pick'||t.t==='mail')return;const k=t.t+'|'+t.q+'|'+(t.qs||'');if(S.err.some(e=>e.k===k))return;
  const c={k,t:t.t,q:t.q,qs:t.qs||'',mid:mid||''};['c','d','a','w','why','hy','say'].forEach(f=>{if(t[f]!==undefined)c[f]=t[f];});S.err.push(c);if(S.err.length>30)S.err.shift();}
function unlockCard(id){if(!id||S.cards[id])return false;S.cards[id]=1;persist();return true;}
