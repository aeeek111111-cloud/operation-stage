/* AGB und Datenschutz. Jede Änderung an gespeicherten Daten gehört auch hierher. */
import { BRAND } from '../../brand.js';
import { APP_NAME, CLOUD } from '../core/basis.jsx';


/* AGB & Datenschutz (App Store Guideline 1.2 & 5.1) – formatierte Info-Sheets */
const LEGAL_WHO = BRAND.LEGAL_RESPONSIBLE ? BRAND.LEGAL_RESPONSIBLE : `Betreiber von ${APP_NAME}: Name und ladungsfähige Anschrift werden vor dem öffentlichen Start ergänzt.`;
const LEGAL_MAIL = BRAND.SUPPORT_EMAIL ? `Kontakt: ${BRAND.SUPPORT_EMAIL}.` : 'Eine Kontakt-E-Mail wird vor dem öffentlichen Start ergänzt.';
export const LEGAL = {
  agb: {
    title: 'AGB', subtitle: 'Nutzungsbedingungen · Stand Dezember 2026',
    sections: [
      ['Anbieter', `${LEGAL_WHO} ${LEGAL_MAIL}`],
      ['Geltungsbereich', `${APP_NAME} hilft dir, Trainingspartner:innen, Sessions und Communitys in deinem Tempo zu finden. Mit der Registrierung akzeptierst du diese Bedingungen.`],
      ['Konto & Mindestalter', 'Die Nutzung ist ab 18 Jahren erlaubt. Mach wahrheitsgemäße Angaben, nutze nur ein Konto und halte deine Zugangsdaten geheim.'],
      ['Null Toleranz', 'Belästigende, diskriminierende, sexuell explizite, gewaltverherrlichende oder illegale Inhalte sind verboten. Ebenso Fake-Profile, Spam und Werbung. Verstöße führen zur Entfernung der Inhalte und zum dauerhaften Ausschluss.'],
      ['Melden & Blockieren', 'Über „•••“ kannst du jedes Profil melden oder blockieren. Wir prüfen Meldungen innerhalb von 24 Stunden, entfernen beanstandete Inhalte und sperren verantwortliche Konten.'],
      ['Sessions & Sicherheit', `Gemeinsame Trainings finden eigenverantwortlich statt. Triff dich an öffentlichen Orten und achte auf deine Gesundheit. ${APP_NAME} ersetzt keine ärztliche Beratung.`],
      ['Deine Inhalte', `Du bist für deine Fotos und Texte verantwortlich und erlaubst ${APP_NAME}, sie zum Betrieb der App anzuzeigen. Lade nur Fotos hoch, an denen du die Rechte hast.`],
      ['Kündigung', 'Du kannst dein Konto jederzeit unter Profil → Einstellungen → „Account & alle Daten löschen“ entfernen.'],
      ['Haftung & Recht', 'Wir haften nur für Vorsatz und grobe Fahrlässigkeit, soweit gesetzlich zulässig. Es gilt deutsches Recht.'],
    ],
  },
  privacy: {
    title: 'Datenschutz', subtitle: 'Datenschutzerklärung · Stand Dezember 2026',
    sections: [
      ['Verantwortlich', `${LEGAL_WHO} ${LEGAL_MAIL}${BRAND.LEGAL_CONTACT_NOTE ? ` ${BRAND.LEGAL_CONTACT_NOTE}` : ''}`],
      ['Welche Daten', 'Konto (E-Mail-Adresse oder Apple-ID), Profil (Vorname, @Benutzername, Alter, Geburtstag (sieht niemand), Stadt, Fotos, Sportarten, Wochenziel, kurze Texte), freiwillig dein Geschlecht, Aktivität (bestätigte Stunden, Runden, Freundschaften, Nachrichten, Verabredungen, Sessions) sowie Meldungen und Blockierungen.'],
      ['Zweck & Rechtsgrundlage', 'Bereitstellung der App und Vermittlung von Trainingspartner:innen (Art. 6 Abs. 1 lit. b DSGVO); Sicherheit der Community und Bearbeitung von Meldungen (Art. 6 Abs. 1 lit. f DSGVO).'],
      ['Standort', 'Dein genauer Standort wird nur auf deinem Gerät für die Karte genutzt. In deinem Profil speichern wir höchstens deine Stadt und einen auf rund 1 km gerundeten Punkt.'],
      ['Runden', 'Für Runden nutzen wir deine Stadt und den gerundeten Punkt, um Termine im Umkreis von 25 km zu zeigen. Von außen sieht man nur, wie viele Plätze belegt sind und das durchschnittliche Level. Wer selbst einen Platz hat, sieht Vorname, Hauptfoto, bestätigte Stunden, Verlässlichkeit, Bürgschaften und den Treffpunkt. Begleitungen ohne Konto geben nur einen Vornamen an; wir löschen ihn 7 Tage nach dem Termin. Wen du nach einer Runde wiedersehen möchtest, erfährt niemand, solange die andere Person nicht auch Ja sagt. Einseitige Angaben löschen wir nach 8 Tagen.'],
      ['Partner-Scan & Bürgen', 'Beim Partner-Scan erzeugt der Server einen Code, der 30 Sekunden angezeigt wird und einmal gilt. Wir speichern, wer wann mit wem gescannt hat, aber keinen Ort. Du kannst für Menschen bürgen, mit denen eine gemeinsame Stunde bestätigt ist, und das jederzeit still widerrufen. Andere sehen nur die Anzahl der Bürgen, keine Namen.'],
      ['Geschlecht', 'Die Angabe ist freiwillig und wird niemandem angezeigt. Der Server nutzt sie für Runden und Rivalen „Nur unter Frauen“, beim Freunde-Finden und im Date-Bereich zum Zuordnen und auf deinem Gerät für den Kalorienwert. Sie beruht auf deiner eigenen Aussage und lässt sich in der App nur einmal festlegen, genau wie die Auswahl, wen du sehen möchtest. Stimmt etwas nicht, schreib uns, dann berichtigen wir es. Bei Date kannst du freiwillig sagen, was du suchst. Das sehen nur Menschen, denen du dort angezeigt wirst.'],
      ['Freunde finden', 'Machst du mit, sehen dich nur Menschen, die auch mitmachen, und nur, wenn eure Auswahl zueinander passt. Sie sehen Fotos, Vorname, Alter, Stadt, eine grobe Entfernung, Sportarten, kurze Texte aus deinem Profil, bestätigte Stunden, Verlässlichkeit und Bürgschaften. Wen du sehen möchtest und wen du auswählst, erfährt niemand. Erst wenn ihr beide wollt, seid ihr befreundet. Hörst du auf, werden dein Eintrag und deine offenen Zusagen sofort gelöscht.'],
      ['Date', 'Date ist eine eigene Ansicht, die du selbst einschaltest. Dass du dort bist, sehen nur Menschen, die auch dort sind, und nur, wenn ihr zueinander passt. Wer du bist und wen du sehen möchtest, sind besonders geschützte Angaben (Art. 9 Abs. 2 lit. a DSGVO): Du gibst sie freiwillig an, nur der Server nutzt sie zum Zuordnen, angezeigt werden sie niemandem. Andere sehen Fotos, Vorname, Alter, Stadt, eine grobe Entfernung, Sportarten, kurze Texte aus deinem Profil, was du suchst, deinen Satz der Woche, wenn du ihn behältst, bestätigte Stunden, Verlässlichkeit und Bürgschaften, aber nie, wann oder wo du trainierst. Schaltest du Date aus, wird dein Eintrag sofort gelöscht.'],
      ['Fotos', 'Profilfotos speichern wir verkleinert im Cloud-Speicher; sie sind für angemeldete Nutzer:innen sichtbar. Trainingsfotos aus früheren Versionen sehen nur du und bestätigte Freund:innen. Löschst du dein Konto, werden alle Fotos mitgelöscht.'],
      ['Bestätigte Stunden', 'Startest du ein Workout, stempelt unser Server Anfang und Ende. Wir speichern Sportart, Dauer und deine Anstrengung von 1 bis 10. Diese Liste siehst nur du. Freunde sehen eure gemeinsame Zeit, den Tag deines letzten Workouts und ob gerade eins läuft; Tag und Live-Anzeige kannst du in den Einstellungen abschalten. Aus den Stunden bildet der Server nach festen Vorlagen deinen Satz der Woche, ohne KI und nie über deinen Körper.'],
      ['Zu zweit trainieren', 'Verschickst du einen Link, sieht jeder damit deinen Vornamen, deine Stadt, Sportart und Uhrzeit. Den Treffpunkt sieht nur, wer zusagt. Wer ohne Konto zusagt, gibt nur einen Vornamen an; wir löschen ihn 7 Tage nach dem Termin. Wer zugesagt hat, darf dir schreiben, bis 14 Tage nach dem Termin.'],
      ['Dein Rivale', 'Nach deinem ersten Workout ordnet dir der Server für sieben Tage einen anderen Menschen zu. Ihr seht voneinander nur Workouts, Stunden, Trainingstage, die durchschnittliche Coach-Note und ob gerade eins läuft, keinen Namen und keinen Ort. Der Reveal kommt nur, wenn beide ihn wollen und ihr Ziel schaffen. Ob der andere gedrückt hat, sagen wir nicht. Wer mag, zieht eine Frage. Dafür schaut der Server auf Sportart, Uhrzeit, Dauer und Anstrengung eurer Workouts der letzten 28 Tage und schreibt „einer von euch“, nie wer. Eure Antworten liest niemand vor dem Reveal. Kommt er nicht, löschen wir sie sofort, sonst 7 Tage später. Du kannst deine Antwort jederzeit zurückziehen und den Rivalen in den Einstellungen abschalten.'],
      ['Aktivitäts- & Gesundheitsdaten', 'Trainings (Sportart, Distanz, Dauer, Pace, Herzfrequenz-Zonen, falls vorhanden) speichern wir, um deine Woche und deine Rekorde zu berechnen. Daten aus Apple Health liest die App nur nach deiner ausdrücklichen Freigabe (Art. 9 Abs. 2 lit. a DSGVO); du kannst sie jederzeit in iOS widerrufen.'],
      ['Bewertung deiner Workouts', 'Nach einem Workout bekommst du eine Note von 0 bis 10. Gerechnet wird sie auf deinem Handy. Ist der KI-Coach eingeschaltet, schicken wir dafür Sportart, Zeiten, Strecke, Tempo, Höhenmeter, Kalorien, Anstrengung und die Werte deiner letzten fünf Workouts an Anthropic (USA). Name, Ort, GPS-Spur und Gewicht sind nie dabei. Note und Messwerte siehst nur du.'],
      ['Pacts', 'Machst du bei einem Pact mit, sehen die anderen darin deinen Vornamen, dein Foto und welche deiner Workouts zählen: Tag, Sportart, Dauer und Coach-Note. Uhrzeit, Ort und Strecke sehen sie nie. Wer den Einladungs-Link hat, sieht Vornamen und Stand, auch ohne Konto. Nach 60 Tagen werden Pacts gelöscht.'],
      ['Sport-Events', 'Sagst du bei einem Event zu, sehen andere nur die Anzahl, keine Namen. Trägst du selbst eins ein, sehen es alle Angemeldeten, ohne deinen Namen. Die Adresse suchen wir bei OpenStreetMap. Ist die KI eingeschaltet, geht der Text eines eingefügten Posts zum Auslesen an Anthropic (USA).'],
      ['Analyse (optional)', 'Nur mit deiner Zustimmung in den Einstellungen senden wir pseudonyme Nutzungsereignisse (ohne Namen, E-Mail, Koordinaten oder Texte) an PostHog (EU-Server). Widerruf jederzeit.'],
      ['Hosting & Empfänger', CLOUD
        ? 'Konto, Profile, Fotos und Nachrichten werden bei Supabase (Datenbank, Authentifizierung, Speicher) verarbeitet. Karte: OpenStreetMap/CARTO · Ortssuche: Nominatim (OpenStreetMap Foundation). Keine Werbung, kein Verkauf von Daten.'
        : 'Im Demo-Modus bleiben alle Daten im Speicher deines Browsers. Karte: OpenStreetMap/CARTO · Ortssuche: Nominatim (OpenStreetMap Foundation).'],
      ['Sichtbarkeit', 'Dein Profil (ohne E-Mail-Adresse) ist für angemeldete Nutzer:innen sichtbar. Nachrichten sehen nur die Beteiligten. Blockierte Personen sehen dich nicht mehr.'],
      ['Speicherdauer & Löschung', '„Account & alle Daten löschen“ entfernt Konto, Profil, Fotos, Stunden, Nachrichten, Freundschaften, Verabredungen und Sessions sofort und endgültig. Technische Sicherungskopien verschwinden nach spätestens 30 Tagen.'],
      ['Deine Rechte', 'Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch sowie Beschwerde bei einer Datenschutz-Aufsichtsbehörde.'],
    ],
  },
};
