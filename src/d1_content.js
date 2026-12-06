
const U20=['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'];
const T10={2:'vingt',3:'trente',4:'quarante',5:'cinquante',6:'soixante'};
function u100(n){
  if(n<20)return U20[n];
  if(n<70){const t=T10[Math.floor(n/10)],u=n%10;return u===0?t:u===1?t+' et un':t+'-'+U20[u];}
  if(n<80)return n===71?'soixante et onze':'soixante-'+U20[n-60];
  return n===80?'quatre-vingts':'quatre-vingt-'+U20[n-80];
}
function frNum(n){
  if(n===1000)return 'mille';
  if(n<100)return u100(n);
  const h=Math.floor(n/100),r=n%100,head=h===1?'cent':U20[h]+' cent';
  return r===0?(h===1?'cent':head+'s'):head+' '+u100(r);
}
function frOrd(n,fem){
  if(n===1)return fem?'première':'premier';
  let w=frNum(n);
  if(/(vingts|cents)$/.test(w))w=w.slice(0,-1);
  if(/cinq$/.test(w))w+='u';else if(/neuf$/.test(w))w=w.slice(0,-1)+'v';else if(/e$/.test(w))w=w.slice(0,-1);
  return w+'ième';
}
function numWrong(n){
  const c=frNum(n),out=[];
  const add=(t,w)=>{if(t&&t!==c&&!out.some(o=>o[0]===t))out.push([t,w]);};
  if(/quatre-vingt-/.test(c))add(c.replace('quatre-vingt-','quatre-vingts-'),"Wenn nach quatre-vingt noch etwas kommt, fällt das -s weg.");
  if(/quatre-vingts$/.test(c))add(c.slice(0,-1),"80 = quatre-vingts mit -s, weil nichts mehr folgt.");
  if(/ cent /.test(c)&&n>=200)add(c.replace(' cent ',' cents '),"cents hat nur ein -s, wenn nichts mehr folgt: deux cent dix.");
  if(/ cents$/.test(c))add(c.slice(0,-1),"200 = deux cents mit -s, weil nichts mehr folgt.");
  if(/ et onze$/.test(c))add(c.replace(' et onze','-onze'),"71 = soixante et onze, mit et.");
  if(/quatre-vingt-(un|onze)$/.test(c))add(c.replace(/quatre-vingt-(un|onze)$/,'quatre-vingt et $1'),"Bei 81 und 91 gibt es kein et.");
  const r=n%100;
  if(r>=70&&r<80)add(frNum(n+20),"Vorsicht: Das ist "+(n+20)+". 70 = soixante-dix, also 60 + 10.");
  if(r>=90)add(frNum(n-20),"Vorsicht: Das ist "+(n-20)+". 90 = quatre-vingt-dix, also 4 × 20 + 10.");
  if(r>=80&&r<90)add(frNum(n-10),"Vorsicht: Das ist "+(n-10)+".");
  if(r===70)add(c.replace(/soixante-dix$/,'septante'),"septante sagt man in Belgien und der Schweiz. In Frankreich: soixante-dix.");
  if(r===90)add(c.replace(/quatre-vingt-dix$/,'nonante'),"nonante sagt man in Belgien und der Schweiz. In Frankreich: quatre-vingt-dix.");
  if(n===1000){add('un mille',"1000 heißt einfach mille, ohne un.");add('milles',"mille bekommt nie ein -s.");}
  if(n===100)add('un cent',"100 heißt einfach cent, ohne un.");
  if(out.length<2)add(frNum(n<990?n+10:n-10),"Vorsicht: Das ist "+(n<990?n+10:n-10)+".");
  if(out.length<2)add(frNum(n>=90?n-20:n+20),"Vorsicht: Das ist "+(n>=90?n-20:n+20)+".");
  return shuffle(out).slice(0,2);
}
const NUMSET=[70,71,72,75,77,79,80,81,83,85,88,90,91,92,94,95,96,99,100,101,170,180,190,200,250,280,300,371,480,500,590,700,880,900,999,1000];
const CTX=["Das Praktikum bringt {n} € im Monat.","Die Bäckerei verkauft {n} Croissants am Tag.","Die Bewerbung hat Nummer {n}.","Der Laden ist in der Rue de Paris Nummer {n}.","Der Bus Nummer {n} fährt zur Bäckerei."];
function tasksNum(){
  const T=[];const ns=shuffle(NUMSET.slice());
  for(let i=0;i<3;i++){const n=ns[i];T.push({t:'mc',q:`Wie schreibt man ${n}?`,qs:pick(CTX).replace('{n}',n),c:frNum(n),d:numWrong(n)});}
  for(let i=3;i<5;i++){const n=ns[i],m=n+20<=1000?n+20:n-20;
    T.push({t:'listen',say:frNum(n),q:'Welche Zahl hörst du?',c:String(n),d:[[String(n-10),frNum(n-10)+' wäre '+(n-10)+'.'],[String(m),frNum(m)+' wäre '+m+'.']]});}
  for(let i=5;i<7;i++){const n=ns[i];T.push({t:'type',q:`Schreib ${n} auf Französisch.`,qs:'In Wörtern, z. B. soixante-dix',a:[frNum(n)],hy:true,why:'Richtig: '+frNum(n)});}
  const ord=shuffle([
    {t:'mc',q:'der erste Kunde',c:'le premier client',d:[['le unième client',"1. heißt premier (männlich) oder première (weiblich)."],['le un client',"Für 1. brauchst du premier."]]},
    {t:'mc',q:'die erste Kundin',c:'la première cliente',d:[['la premier cliente',"Weiblich: première."],['la unième cliente',"1. heißt premier oder première."]]},
    {t:'mc',q:'der dritte Stock',c:'le troisième étage',d:[['le troisème étage',"Die Endung heißt immer -ième."],['le trois étage',"Ordnungszahl: Zahl + -ième."]]},
    {t:'mc',q:'der vierte Tag',c:'le quatrième jour',d:[['le quatreième jour',"Das -e von quatre fällt weg: quatrième."],['le quatrème jour',"Die Endung heißt immer -ième."]]},
    {t:'mc',q:'die fünfte Woche',c:'la cinquième semaine',d:[['la cinqième semaine',"cinq bekommt ein u: cinquième."],['la cinquème semaine',"Die Endung heißt immer -ième."]]},
    {t:'mc',q:'der neunte Monat',c:'le neuvième mois',d:[['le neufième mois',"Aus f wird v: neuvième."],['le nevième mois',"neuf → neuvième."]]},
    {t:'mc',q:'der 21. Kunde',c:'le vingt et unième client',d:[['le vingt et premier client',"In langen Zahlen sagt man unième, nicht premier."],['le vingt-unième client',"21. = vingt et unième, mit et."]]},
    {t:'mc',q:'am 1. Juli',qs:'Datum',c:'le premier juillet',d:[['le un juillet',"Beim Datum heißt nur der 1. premier. Sonst: le deux juillet."],['le unième juillet',"Der 1. im Datum: le premier."]]},
    {t:'type',q:'Schreib „der zehnte“ auf Französisch.',qs:'Nur das Wort, z. B. deuxième',a:['dixième','le dixième'],why:'dix + ième = dixième'},
    {t:'type',q:'Schreib „der zweite“ auf Französisch.',qs:'Nur das Wort',a:['deuxième','le deuxième','second','le second'],why:'deux + ième = deuxième'},
    {t:'type',q:'Schreib „der dritte“ auf Französisch.',qs:'Nur das Wort',a:['troisième','le troisième'],why:'trois + ième = troisième'}
  ]);
  return shuffle(T.concat(ord.slice(0,4)));
}
const QTASKS=[
{t:'order',q:'Bau die Frage: „Arbeitest du samstags?“',w:['Est-ce','que','tu','travailles','le samedi','?'],a:['Est-ce que tu travailles le samedi ?']},
{t:'order',q:'Bau die Frage: „Wo wohnst du?“',w:['Où','est-ce que','tu','habites','?'],a:['Où est-ce que tu habites ?']},
{t:'order',q:'Bau die Frage: „Was machst du morgen?“',w:["Qu'est-ce que",'tu','fais','demain','?'],a:["Qu'est-ce que tu fais demain ?"]},
{t:'order',q:'Bau die Frage: „Wann beginnt das Praktikum?“',w:['Quand','est-ce que','le stage','commence','?'],a:['Quand est-ce que le stage commence ?']},
{t:'order',q:'Bau die Frage: „Warum willst du hier arbeiten?“',w:['Pourquoi','est-ce que','tu','veux','travailler','ici','?'],a:['Pourquoi est-ce que tu veux travailler ici ?']},
{t:'mc',q:'Was machst du?',c:"Qu'est-ce que tu fais ?",d:[["Que est-ce que tu fais ?","que + est-ce wird zu qu'est-ce."],["Qu'est-ce tu fais ?","Es fehlt que: qu'est-ce que."]]},
{t:'mc',q:'Arbeitet er hier?',c:"Est-ce qu'il travaille ici ?",d:[["Est-ce que il travaille ici ?","Vor einem Vokal wird que zu qu'."],["Est-ce qu'il travailles ici ?","il travaille, ohne s."]]},
{t:'mc',q:'Welches Fragewort heißt „wo“?',c:'Où',d:[['Ou',"ou ohne Akzent heißt „oder“."],['Quand',"quand heißt „wann“."]]},
{t:'mc',q:'Welches Fragewort heißt „warum“?',c:'Pourquoi',d:[['Parce que',"parce que heißt „weil“, das ist die Antwort."],['Pour',"pour heißt „für“."]]},
{t:'mc',q:'Welches Fragewort heißt „wie viel“?',c:'Combien',d:[['Comment',"comment heißt „wie“ (auf welche Art)."],['Quoi',"quoi heißt „was“."]]},
{t:'mc',q:'Welche Frage ist eine Inversionsfrage?',qs:'Inversion = Verb und Subjekt tauschen',c:'Parles-tu anglais ?',d:[['Tu parles anglais ?',"Das ist eine Intonationsfrage: nur die Stimme geht hoch."],['Est-ce que tu parles anglais ?',"Das ist eine Frage mit est-ce que."]]},
{t:'mc',q:'Welche Frage ist umgangssprachlich?',qs:'Nur die Stimme geht hoch',c:'Tu as un CV ?',d:[['Est-ce que tu as un CV ?',"Das ist die Frage mit est-ce que."],['As-tu un CV ?',"Das ist die Inversion, eher schriftlich."]]},
{t:'type',q:'Mach eine Frage mit est-ce que:',qs:'Tu as un CV.',a:['Est-ce que tu as un CV ?'],why:'Est-ce que + Satz + ?'},
{t:'type',q:'Mach eine Frage mit est-ce que:',qs:'Vous parlez anglais.',a:['Est-ce que vous parlez anglais ?'],why:'Est-ce que + Satz + ?'},
{t:'type',q:'Mach eine Frage mit est-ce que:',qs:'Il aime son travail.',a:["Est-ce qu'il aime son travail ?"],why:"Vor il wird que zu qu': est-ce qu'il …"},
{t:'type',q:'Frag nach dem Ort (Où):',qs:'Tu travailles. → Wo arbeitest du?',a:["Où est-ce que tu travailles ?","Où travailles-tu ?","Tu travailles où ?"],why:'Où + est-ce que + Satz + ?'}
];
function tasksQ(){const a=shuffle(QTASKS.slice());const o=a.filter(x=>x.t==='order').slice(0,3),m=a.filter(x=>x.t==='mc').slice(0,5),t=a.filter(x=>x.t==='type').slice(0,2);return shuffle(o.concat(m,t));}
