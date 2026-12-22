/* Die Sätze des Coachs in drei Sprachen. Gespeichert wird nur die Kennung mit den Zahlen, darum lässt sich jedes alte Feedback in jeder Sprache lesen. */
const uhr = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const D = {
  de: { zeit: (s) => (s < 90 ? `${Math.round(s)} Sekunden` : `${Math.round(s / 60)} Minuten`), z: (v) => String(v).replace('.', ',') },
  en: { zeit: (s) => (s < 90 ? `${Math.round(s)} seconds` : `${Math.round(s / 60)} minutes`), z: (v) => String(v) },
  fr: { zeit: (s) => (s < 90 ? `${Math.round(s)} secondes` : `${Math.round(s / 60)} minutes`), z: (v) => String(v).replace('.', ',') },
};
/* {0} Zahl · {0t} Zeitspanne · {0p} Tempo */
const S = {
  u_still: ['Der Timer lief, sonst nichts.', 'The timer ran. That was it.', 'Le chrono a tourné, rien d’autre.'],
  u_kurz: ['{0t} sind kein Training.', '{0t} is not a workout.', '{0t}, ce n’est pas un entraînement.'],
  u_fake: ['Diese Daten glaube ich dir nicht.', 'I don’t buy this data.', 'Je ne crois pas à ces données.'],
  u_pause: ['So entsteht kein Trainingsreiz.', 'That won’t move you forward.', 'Comme ça, aucun effet d’entraînement.'],
  u3: ['Das zählt kaum als Training.', 'That barely counts as training.', 'Ça compte à peine comme un entraînement.'],
  u4: ['Das reicht nicht für Fortschritt.', 'Not enough to make progress.', 'Pas assez pour progresser.'],
  u5: ['Unter dem, was du brauchst, um besser zu werden.', 'Below what you need to get better.', 'En dessous de ce qu’il te faut pour progresser.'],
  u6: ['Ordentlich, aber nichts Besonderes.', 'Decent, but nothing special.', 'Correct, mais rien de spécial.'],
  u7: ['Etwas besser als Durchschnitt.', 'Slightly better than average.', 'Un peu mieux que la moyenne.'],
  u8: ['Das war klar besser als Durchschnitt.', 'Clearly better than average.', 'Nettement mieux que la moyenne.'],
  u9: ['Das war weit über deinem Alltag.', 'Way above your usual level.', 'Bien au-dessus de ton niveau habituel.'],
  u10: ['Das war deine beste Leistung bisher.', 'Your best performance so far.', 'Ta meilleure performance à ce jour.'],
  g_kurz: ['Nur {0t} aktive Zeit.', 'Only {0t} of active time.', 'Seulement {0t} de temps actif.'],
  g_ohnerpe: ['Du hast keine Anstrengung angegeben, darum rechne ich vorsichtig.', 'You didn’t rate your effort, so I’m scoring cautiously.', 'Tu n’as pas noté ton effort, alors je note prudemment.'],
  g_leicht: ['Anstrengung {0} von 10 setzt kaum einen Reiz.', 'Effort {0} out of 10 is hardly a challenge.', 'Un effort de {0} sur 10, c’est à peine un défi.'],
  g_rpe: ['Anstrengung {0} von 10 über {1t}.', 'Effort {0} out of 10 for {1t}.', 'Effort de {0} sur 10 pendant {1t}.'],
  g_pause: ['{0} % der Zeit waren Pause.', '{0}% of the time was rest.', '{0} % du temps en pause.'],
  g_durch: ['Du hast ohne Pause durchgezogen.', 'You pushed through without a break.', 'Tu as tenu sans pause.'],
  g_neg: ['Zweite Hälfte schneller: {0p} statt {1p} pro Kilometer.', 'Faster second half: {0p} instead of {1p} per km.', 'Deuxième moitié plus rapide : {0p} au lieu de {1p} au km.'],
  g_konst: ['Dein Tempo blieb bis zum Schluss stabil bei {0p} pro Kilometer.', 'Your pace stayed steady at {0p} per km to the end.', 'Ton allure est restée stable à {0p} au km jusqu’au bout.'],
  g_ein: ['Ab Kilometer {0} bist du eingebrochen, die zweite Hälfte war {1} % langsamer.', 'You faded from km {0}, the second half was {1}% slower.', 'Tu as craqué au km {0}, la deuxième moitié était {1} % plus lente.'],
  g_lang: ['Die zweite Hälfte war {0} % langsamer.', 'The second half was {0}% slower.', 'La deuxième moitié était {0} % plus lente.'],
  g_schwank: ['Dein Tempo schwankte zwischen {0p} und {1p}.', 'Your pace swung between {0p} and {1p}.', 'Ton allure a varié entre {0p} et {1p}.'],
  g_ohnegps: ['Ohne gemessene Strecke kann ich dein Tempo nicht prüfen.', 'Without a measured distance I can’t check your pace.', 'Sans distance mesurée, je ne peux pas vérifier ton allure.'],
  g_mehr: ['{0} % länger als dein Schnitt der letzten 14 Tage.', '{0}% longer than your 14-day average.', '{0} % de plus que ta moyenne sur 14 jours.'],
  g_weniger: ['{0} % kürzer als dein Schnitt der letzten 14 Tage.', '{0}% shorter than your 14-day average.', '{0} % de moins que ta moyenne sur 14 jours.'],
  g_schnell: ['{0} Sekunden pro Kilometer schneller als dein Schnitt.', '{0} seconds per km faster than your average.', '{0} secondes au km de mieux que ta moyenne.'],
  g_langsam: ['{0} Sekunden pro Kilometer langsamer als dein Schnitt, trotz Anstrengung {1}.', '{0} seconds per km slower than your average, despite effort {1}.', '{0} secondes au km de plus que ta moyenne, malgré un effort de {1}.'],
  g_pb: ['Deine schnellste Zeit über diese Distanz.', 'Your fastest time over this distance.', 'Ton meilleur temps sur cette distance.'],
  g_weit: ['Mit {0} km deine bisher weiteste Strecke.', 'Your longest distance so far: {0} km.', 'Ta plus longue distance à ce jour : {0} km.'],
  g_dicht: ['{0} Sätze in {1t} sind dicht.', '{0} sets in {1t} is solid density.', '{0} séries en {1t}, c’est dense.'],
  g_wenigs: ['Nur {0} Sätze in {1t}.', 'Only {0} sets in {1t}.', 'Seulement {0} séries en {1t}.'],
  g_starr: ['Dein Handy lag die ganze Zeit still, ich sehe keine Bewegung.', 'Your phone never moved, so I see no activity.', 'Ton téléphone n’a pas bougé, je ne vois aucune activité.'],
  g_auto: ['{0p} pro Kilometer passt nicht zu Fuß.', '{0p} per km is not on foot.', '{0p} au km, ce n’est pas à pied.'],
  g_geh: ['{0} km/h ist kein Gehen.', '{0} km/h is not walking.', '{0} km/h, ce n’est pas de la marche.'],
  f_min: ['Bleib nächstes Mal {0} Minuten dran.', 'Stay on it for {0} minutes next time.', 'Tiens {0} minutes la prochaine fois.'],
  f_rpe: ['Gib am Ende an, wie hart es war.', 'Rate how hard it was at the end.', 'Note ton effort à la fin.'],
  f_hart6: ['Nimm dir nächstes Mal mindestens 6 von 10 vor.', 'Aim for at least 6 out of 10 next time.', 'Vise au moins 6 sur 10 la prochaine fois.'],
  f_erhol: ['Nach harten Tagen ist das als Erholung in Ordnung.', 'After hard days this is fine as recovery.', 'Après des jours intenses, ça va comme récupération.'],
  f_pause: ['Halte die Pausen unter {0} %.', 'Keep rest under {0}%.', 'Garde les pauses sous les {0} %.'],
  f_start: ['Lauf den ersten Kilometer in {0p}, dann hältst du das Tempo.', 'Run the first km in {0p} and you’ll hold the pace.', 'Cours le premier km en {0p}, tu tiendras l’allure.'],
  f_gleich: ['Halte jeden Kilometer im gleichen Tempo.', 'Run every km at the same pace.', 'Cours chaque km à la même allure.'],
  f_gps: ['Lass nächstes Mal das GPS an.', 'Keep GPS on next time.', 'Laisse le GPS activé la prochaine fois.'],
  f_mass: ['Dein Maßstab sind {0} Minuten.', 'Your benchmark is {0} minutes.', 'Ton repère : {0} minutes.'],
  f_locker: ['Mach vorher einen lockeren Tag.', 'Take an easy day beforehand.', 'Prends un jour facile avant.'],
  f_saetze: ['Schaff {0} Sätze in derselben Zeit.', 'Get {0} sets done in the same time.', 'Fais {0} séries dans le même temps.'],
  f_handy: ['Trag das Handy bei dir oder tippe deine Sätze mit.', 'Carry your phone or tap in your sets.', 'Garde ton téléphone sur toi ou compte tes séries.'],
  f_stopp: ['Stoppe die Aufnahme, bevor du fährst.', 'Stop recording before you drive.', 'Arrête l’enregistrement avant de rouler.'],
  f_sport: ['Wähle die passende Sportart.', 'Pick the right sport.', 'Choisis le bon sport.'],
  f_20: ['Erst ab 20 Minuten zählt ein Workout voll.', 'A workout only counts from 20 minutes.', 'Un entraînement compte à partir de 20 minutes.'],
  f_ruhe: ['Du warst mehrmals hintereinander am Limit: Morgen Pause oder ganz locker.', 'Several days at your limit in a row: rest or go very easy tomorrow.', 'Plusieurs jours à fond d’affilée : demain, repos ou très facile.'],
  f_strength: ['Steigere nächstes Mal bei einer Übung das Gewicht oder eine Wiederholung.', 'Next time, add weight or one rep on one exercise.', 'La prochaine fois, ajoute du poids ou une répétition sur un exercice.'],
  f_hybrid: ['Kürze nächstes Mal die Wechsel zwischen den Stationen.', 'Shorten the transitions between stations next time.', 'Raccourcis les transitions entre les ateliers la prochaine fois.'],
  f_bike: ['Fahr nächstes Mal das letzte Viertel schneller.', 'Ride the last quarter faster next time.', 'Roule le dernier quart plus vite la prochaine fois.'],
  f_yoga: ['Halte die schweren Positionen fünf Atemzüge länger.', 'Hold the hard poses five breaths longer.', 'Tiens les postures difficiles cinq respirations de plus.'],
  f_swim: ['Schwimm nächstes Mal die letzten Bahnen am schnellsten.', 'Make the last laps your fastest next time.', 'Nage les dernières longueurs le plus vite la prochaine fois.'],
  f_run: ['Lauf nächstes Mal den letzten Kilometer am schnellsten.', 'Make the last km your fastest next time.', 'Fais du dernier km le plus rapide la prochaine fois.'],
  f_halte: ['Halte das Niveau und plane jetzt Erholung ein.', 'Keep this level and plan some recovery now.', 'Garde ce niveau et prévois de la récupération.'],
  f_mehr: ['Nimm dir nächstes Mal eine Stufe mehr Anstrengung vor.', 'Go one step harder next time.', 'Monte d’un cran la prochaine fois.'],
  w1: ['Nichts gemacht', 'Nothing done', 'Rien fait'], w2: ['Alibi-Einheit', 'Token session', 'Séance alibi'], w4: ['Zu wenig', 'Not enough', 'Trop peu'], w5: ['Locker durchbewegt', 'Just moving', 'Tranquille'], w6: ['Solide', 'Solid', 'Solide'],
  w8: ['Stark durchgezogen', 'Strong', 'Costaud'], w9: ['Sehr stark', 'Very strong', 'Très fort'], w10: ['Ausnahmeleistung', 'Outstanding', 'Exceptionnel'], wp: ['Mehr Pause als Training', 'More rest than work', 'Plus de pause que d’effort'], wz: ['Zu viel Pause', 'Too much rest', 'Trop de pauses'], wf: ['Unglaubwürdig', 'Not credible', 'Pas crédible'],
};
const nr = { de: 0, en: 1, fr: 2 };
/** [Kennung, Zahl, Zahl] → Satz */
export function satz(c, lang = 'de') {
  const l = S[c && c[0]]; if (!l) return ''; const d = D[lang] || D.de;
  const s = l[nr[lang] || 0].replace(/\{(\d)([tp])?\}/g, (_, i, art) => { const v = c[+i + 1]; return v == null ? '' : art === 't' ? d.zeit(v) : art === 'p' ? uhr(v) : d.z(v); });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export const wortText = (w, lang = 'de') => satz([w], lang);
/** Gespeichertes Feedback in der aktuellen Sprache. Texte der KI bleiben in der Sprache, in der sie entstanden. */
export function feedback(act, lang = 'de') {
  const c = act && act.tele && act.tele.c; if (act.von === 'ki' || !c || !Array.isArray(c.s)) return { wort: act.wort || '', coach: act.coach || '' };
  return { wort: wortText(c.w, lang) || act.wort, coach: c.s.map((x) => satz(x, lang)).filter(Boolean).join(' ') || act.coach };
}
