
function conjTasks(MC,TY){
  const m=shuffle(MC.slice()).slice(0,7).map(x=>({t:'mc',q:x[0],qs:'('+x[1]+')',c:x[2],d:x[3]}));
  const t=shuffle(TY.slice()).slice(0,3).map(x=>({t:'type',q:'Auf Französisch: '+x[0],qs:'Mit Subjekt, z. B. je veux',a:x[1],why:'Richtig: '+x[1][0]}));
  return shuffle(m.concat(t));
}
const VPP_MC=[
["Je ___ faire un stage.","vouloir","veux",[["veut","il/elle veut. Bei je: je veux."],["voulez","vous voulez. Bei je: je veux."]]],
["Tu ___ venir demain ?","pouvoir","peux",[["peut","il/elle peut. Bei tu: tu peux."],["pouvez","vous pouvez. Bei tu: tu peux."]]],
["Elle ___ à huit heures.","partir","part",[["pars","je/tu pars. Bei elle: elle part."],["partit","Das gibt es im Präsens nicht: elle part."]]],
["Nous ___ travailler ici.","vouloir","voulons",[["veulons","Bei nous ist der Stamm voul-: nous voulons."],["voulez","vous voulez. Bei nous: nous voulons."]]],
["Vous ___ m'aider ?","pouvoir","pouvez",[["peuvez","Bei vous ist der Stamm pouv-: vous pouvez."],["pouvons","nous pouvons. Bei vous: vous pouvez."]]],
["Ils ___ en vacances.","partir","partent",[["part","il part ist Einzahl. Mehrzahl: ils partent."],["partons","nous partons. Bei ils: ils partent."]]],
["Ils ___ gagner de l'argent.","vouloir","veulent",[["voulent","Bei ils ist der Stamm veul-: ils veulent."],["veut","il veut ist Einzahl. Mehrzahl: ils veulent."]]],
["Je ___ à sept heures.","partir","pars",[["part","il part. Bei je: je pars."],["parte","Das gibt es nicht: je pars."]]],
["Elles ___ commencer lundi.","pouvoir","peuvent",[["pouvent","Bei elles ist der Stamm peuv-: elles peuvent."],["peut","elle peut ist Einzahl. Mehrzahl: elles peuvent."]]],
["Il ___ un café.","vouloir","veut",[["veux","je/tu veux. Bei il: il veut."],["veulent","ils veulent ist Mehrzahl. il veut."]]],
["Nous ___ demain matin.","partir","partons",[["partez","vous partez. Bei nous: nous partons."],["pars","je/tu pars. Bei nous: nous partons."]]],
["Vous ___ faire une pause ?","vouloir","voulez",[["veulez","Bei vous ist der Stamm voul-: vous voulez."],["voulons","nous voulons. Bei vous: vous voulez."]]]];
const VPP_TY=[["ich will (vouloir)",["je veux"]],["wir können (pouvoir)",["nous pouvons"]],["sie fahren ab (partir, Mehrzahl)",["ils partent","elles partent"]],["du kannst (pouvoir)",["tu peux"]],["ihr wollt (vouloir)",["vous voulez"]],["er fährt ab (partir)",["il part"]],["sie können (pouvoir, Mehrzahl)",["ils peuvent","elles peuvent"]]];
const DLE_MC=[
["Je ___ réparer la voiture.","devoir","dois",[["doit","il/elle doit. Bei je: je dois."],["devois","Das gibt es nicht: je dois."]]],
["Il ___ partir à cinq heures.","devoir","doit",[["dois","je/tu dois. Bei il: il doit."],["devoit","Das gibt es nicht: il doit."]]],
["Nous ___ écrire un rapport.","devoir","devons",[["doivons","Bei nous ist der Stamm dev-: nous devons."],["devez","vous devez. Bei nous: nous devons."]]],
["Ils ___ travailler samedi.","devoir","doivent",[["devent","Bei ils ist der Stamm doiv-: ils doivent."],["doit","il doit ist Einzahl. Mehrzahl: ils doivent."]]],
["Tu ___ le journal ?","lire","lis",[["lit","il/elle lit. Bei tu: tu lis."],["lisez","vous lisez. Bei tu: tu lis."]]],
["Vous ___ beaucoup.","lire","lisez",[["lis","je/tu lis. Bei vous: vous lisez."],["lirez","Das ist Zukunft. Gegenwart: vous lisez."]]],
["Elles ___ une annonce.","lire","lisent",[["lient","Der Stamm ist lis-: elles lisent."],["lit","elle lit ist Einzahl. Mehrzahl: elles lisent."]]],
["J'___ une lettre de motivation.","écrire","écris",[["écrit","il/elle écrit. Bei je: j'écris."],["écrive","Das gibt es im Präsens nicht: j'écris."]]],
["Nous ___ un e-mail.","écrire","écrivons",[["écrisons","Bei nous ist der Stamm écriv-: nous écrivons."],["écrivez","vous écrivez. Bei nous: nous écrivons."]]],
["Ils ___ leur CV.","écrire","écrivent",[["écrient","Bei ils ist der Stamm écriv-: ils écrivent."],["écrit","il écrit ist Einzahl. Mehrzahl: ils écrivent."]]],
["Il ___ un livre.","lire","lit",[["lis","je/tu lis. Bei il: il lit."],["lise","Das gibt es im Präsens nicht: il lit."]]],
["Vous ___ partir maintenant.","devoir","devez",[["doivez","Bei vous ist der Stamm dev-: vous devez."],["devons","nous devons. Bei vous: vous devez."]]]];
const DLE_TY=[["ich muss (devoir)",["je dois"]],["sie lesen (lire, Mehrzahl)",["ils lisent","elles lisent"]],["wir schreiben (écrire)",["nous écrivons"]],["ihr müsst (devoir)",["vous devez"]],["er schreibt (écrire)",["il écrit"]],["du liest (lire)",["tu lis"]],["sie müssen (devoir, Mehrzahl)",["ils doivent","elles doivent"]]];
function tasksPC(){
  const a=shuffle(PC.slice()).slice(0,10);
  return a.map((x,i)=>i%2===0?{t:'mc',q:x[0],qs:x[1]?'('+x[1]+')':'',c:x[2],d:[[x[4][0],why(x[4][1])],[x[5][0],why(x[5][1])]]}:{t:'type',q:'Auf Französisch: '+x[0],qs:x[1]?'('+x[1]+') · passé composé':'passé composé',a:[x[2]].concat(x[3]?x[3].split('|'):[]),why:'Richtig: '+x[2]});
}
const TEXTS=[
{title:"Mon premier entretien",p:["Je m'appelle Léa et j'ai dix-sept ans. Le mois dernier, j'ai lu une annonce dans le journal : une pharmacie cherchait une stagiaire pour l'été. J'ai écrit une lettre de motivation et j'ai envoyé mon CV. Une semaine plus tard, la pharmacienne m'a téléphoné. Elle voulait me voir pour un entretien.","Le jour de l'entretien, j'étais très stressée. J'ai mis une chemise blanche et je suis arrivée dix minutes en avance. Madame Roche m'a posé beaucoup de questions : « Pourquoi est-ce que vous voulez travailler chez nous ? Est-ce que vous parlez anglais ? Quand est-ce que vous pouvez commencer ? » J'ai répondu que j'aime aider les gens et que je veux devenir préparatrice en pharmacie.","À la fin, elle m'a dit : « C'était un bon entretien. Vous pouvez commencer le premier juillet. » J'étais très contente ! Le stage dure quatre semaines et je gagne quatre cents euros."],
q:[{t:'mc',q:"Où est-ce que Léa a trouvé l'annonce ?",qs:"Wo hat Léa die Anzeige gefunden?",c:"Dans le journal.",d:[["Sur Internet.","Im Text steht: j'ai lu une annonce dans le journal."],["À l'école.","Im Text steht: dans le journal."]]},
{t:'mc',q:"Qu'est-ce que la pharmacie cherche ?",qs:"Was sucht die Apotheke?",c:"Une stagiaire pour l'été.",d:[["Une vendeuse pour l'hiver.","Im Text: une stagiaire pour l'été."],["Une pharmacienne.","Sie suchen eine Praktikantin: une stagiaire."]]},
{t:'mc',q:"Léa a envoyé son CV.",qs:"Vrai ou faux?",c:"Vrai",d:[["Faux","Im Text steht: j'ai envoyé mon CV."]]},
{t:'mc',q:"Léa est arrivée en retard.",qs:"Vrai ou faux? (en retard = zu spät)",c:"Faux",d:[["Vrai","Sie war dix minutes en avance, also 10 Minuten zu früh."]]},
{t:'mc',q:"Pourquoi est-ce que Léa veut travailler à la pharmacie ?",qs:"Warum will Léa in der Apotheke arbeiten?",c:"Elle aime aider les gens.",d:[["Elle veut gagner beaucoup d'argent.","Im Text: j'aime aider les gens."],["Sa mère est pharmacienne.","Davon steht nichts im Text."]]},
{t:'mc',q:"Quand est-ce que le stage commence ?",qs:"Wann beginnt das Praktikum?",c:"Le premier juillet.",d:[["Le premier juin.","Im Text: le premier juillet."],["Le deux juillet.","le premier juillet ist der 1. Juli."]]},
{t:'mc',q:"Combien est-ce que Léa gagne ?",qs:"Wie viel verdient Léa?",c:"400 euros",d:[["4000 euros","quatre cents = 400."],["140 euros","quatre cents = 400."]]}]},
{title:"Postuler ou pas ?",p:["Hugo, 16 ans : Salut ! J'ai vu une annonce pour un job d'été dans un garage. Ils cherchent un assistant mécatronicien. Le salaire n'est pas mal : neuf cents euros par mois. Mais je dois travailler aussi le samedi et je n'ai pas d'expérience. Est-ce que je dois postuler ?","Sarah, 18 ans : Salut Hugo ! Oui, postule ! L'année dernière, j'ai fait un stage dans une boulangerie. Moi non plus, je n'avais pas d'expérience, mais j'ai beaucoup appris. Écris une bonne lettre de motivation et explique pourquoi tu aimes les voitures. Bonne chance !"],
q:[{t:'mc',q:"Quel job est-ce que Hugo a trouvé ?",qs:"Welchen Job hat Hugo gefunden?",c:"Assistant dans un garage.",d:[["Vendeur dans une boulangerie.","Die Bäckerei ist Sarahs Praktikum."],["Informaticien.","Im Text: assistant mécatronicien dans un garage."]]},
{t:'mc',q:"Combien est-ce que Hugo peut gagner ?",qs:"Wie viel kann Hugo verdienen?",c:"900 euros par mois",d:[["90 euros par mois","neuf cents = 900."],["1900 euros par mois","neuf cents = 900."]]},
{t:'mc',q:"Quel est le problème de Hugo ?",qs:"Was ist Hugos Problem?",c:"Il doit travailler le samedi et il n'a pas d'expérience.",d:[["Le salaire est nul.","Er sagt: le salaire n'est pas mal, also nicht schlecht."],["Le garage est loin.","Davon steht nichts im Text."]]},
{t:'mc',q:"Sarah a fait un stage dans une pharmacie.",qs:"Vrai ou faux?",c:"Faux",d:[["Vrai","Sie war in einer Bäckerei: dans une boulangerie."]]},
{t:'mc',q:"Sarah avait de l'expérience avant son stage.",qs:"Vrai ou faux?",c:"Faux",d:[["Vrai","Sie sagt: je n'avais pas d'expérience."]]},
{t:'mc',q:"Qu'est-ce que Sarah conseille à Hugo ?",qs:"Was rät Sarah Hugo?",c:"De postuler et d'écrire une bonne lettre de motivation.",d:[["De chercher un autre job.","Sie sagt: Oui, postule !"],["D'attendre l'année prochaine.","Sie sagt: Oui, postule !"]]}]}];
function tasksLire(){const k=(S.best.lireN||0)%TEXTS.length;S.best.lireN=(S.best.lireN||0)+1;const tx=TEXTS[k];return [{t:'text',title:tx.title,p:tx.p}].concat(tx.q.map(q=>Object.assign({},q,{ref:tx})));}
function tasksEcrire(){return [
{t:'pick',key:'greet',q:'Wähle eine Anrede.',qs:'An einen Freund oder eine Freundin',o:["Salut Paul,","Chère Julie,","Coucou Léa,"]},
{t:'pick',key:'intro',q:'Wie fängst du an?',o:["Je t'écris parce que j'ai fait un stage.","Comment ça va ? Moi, j'ai fait un stage !"]},
{t:'pick',key:'place',q:'Wo war dein Praktikum?',o:["dans une boulangerie","dans une pharmacie","dans un garage","dans une banque"]},
{t:'pick',key:'dur',q:'Wie lange?',o:["pendant une semaine","pendant deux semaines","pendant un mois"]},
{t:'type',key:'v1',q:"J'___ tous les jours de huit heures à seize heures.",qs:'(travailler) · passé composé',a:["ai travaillé"],why:"j'ai travaillé"},
{t:'type',key:'v2',q:"J'___ avec des clients.",qs:'(parler) · passé composé',a:["ai parlé"],why:"j'ai parlé"},
{t:'type',key:'v3',q:"J'___ beaucoup de choses.",qs:'(apprendre) · passé composé',a:["ai appris"],why:"j'ai appris, unregelmäßig"},
{t:'pick',key:'op',q:'Deine Meinung:',o:["C'était intéressant, mais fatigant.","C'était stressant, mais j'ai aimé.","C'était super ! J'ai beaucoup aimé."]},
{t:'pick',key:'fut',q:'Und in Zukunft?',o:["Plus tard, je veux travailler dans ce domaine.","Je veux encore faire un stage l'année prochaine.","Je ne sais pas encore ce que je veux faire."]},
{t:'pick',key:'end',q:'Zum Schluss:',o:["À bientôt !","Bises,","Écris-moi vite !"]},
{t:'mail'}];}
const JOBQ=[
{t:'mc',q:"« Bonjour ! Comment est-ce que vous vous appelez ? »",qs:"Wähle die richtige Antwort.",c:"Je m'appelle Max.",d:[["Je suis appelle Max.","Ich heiße: je m'appelle."],["Mon nom appelle Max.","Ich heiße: je m'appelle."]]},
{t:'mc',q:"« Pourquoi est-ce que vous voulez faire un stage chez nous ? »",qs:"Wähle die richtige Antwort.",c:"Parce que je veux développer mes compétences.",d:[["Pourquoi je veux développer mes compétences.","Die Antwort beginnt mit parce que (weil)."],["Parce que je veut développer mes compétences.","je veux, mit x."]]},
{t:'mc',q:"« Est-ce que vous avez déjà travaillé ? »",qs:"Wähle die richtige Antwort.",c:"Oui, j'ai travaillé dans une boulangerie.",d:[["Oui, j'ai travailler dans une boulangerie.","Nach avoir kommt das Partizip: travaillé."],["Oui, je suis travaillé dans une boulangerie.","travailler bildet das passé composé mit avoir."]]},
{t:'mc',q:"« Quand est-ce que vous pouvez commencer ? »",qs:"Wähle die richtige Antwort.",c:"Je peux commencer le premier juillet.",d:[["Je peut commencer le premier juillet.","je peux, mit x."],["Je peux commencer le un juillet.","Der 1. im Datum heißt le premier."]]},
{t:'mc',q:"« Est-ce que vous avez des questions ? »",qs:"Du willst nach dem Gehalt fragen.",c:"Oui, combien est-ce que je gagne ?",d:[["Oui, comment est-ce que je gagne ?","comment heißt „wie“. Wie viel: combien."],["Oui, combien je est-ce que gagne ?","Reihenfolge: combien + est-ce que + je gagne."]]}];
