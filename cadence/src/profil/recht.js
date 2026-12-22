/* AGB und Datenschutz. Jede Änderung an gespeicherten Daten gehört auch hierher. */
import { BRAND } from '../../brand.js';
import { APP_NAME, CLOUD } from '../core/basis.jsx';


/* AGB & Datenschutz (App Store Guideline 1.2 & 5.1) – formatierte Info-Sheets */
const LEGAL_WHO = BRAND.LEGAL_RESPONSIBLE ? BRAND.LEGAL_RESPONSIBLE : `Betreiber von ${APP_NAME} – Name und ladungsfähige Anschrift werden vor dem öffentlichen Start ergänzt.`;
const LEGAL_MAIL = BRAND.SUPPORT_EMAIL ? `Kontakt: ${BRAND.SUPPORT_EMAIL}.` : 'Eine Kontakt-E-Mail wird vor dem öffentlichen Start ergänzt.';
export const LEGAL = {
  agb: {
    title: 'AGB', subtitle: 'Nutzungsbedingungen · Stand Dezember 2026',
    sections: [
      ['Anbieter', `${LEGAL_WHO} ${LEGAL_MAIL}`],
      ['Geltungsbereich', `${APP_NAME} hilft dir, Trainingspartner:innen, Sessions und Communitys in deinem Tempo zu finden. Mit der Registrierung akzeptierst du diese Bedingungen.`],
      ['Konto & Mindestalter', 'Die Nutzung ist ab 18 Jahren erlaubt. Mach wahrheitsgemäße Angaben, nutze nur ein Konto und halte deine Zugangsdaten geheim.'],
      ['Null Toleranz', 'Belästigende, diskriminierende, sexuell explizite, gewaltverherrlichende oder illegale Inhalte sind verboten – ebenso Fake-Profile, Spam und Werbung. Verstöße führen zur Entfernung der Inhalte und zum dauerhaften Ausschluss.'],
      ['Melden & Blockieren', 'Über „•••“ kannst du jedes Profil melden oder blockieren. Wir prüfen Meldungen innerhalb von 24 Stunden, entfernen beanstandete Inhalte und sperren verantwortliche Konten.'],
      ['Sessions & Sicherheit', `Gemeinsame Trainings finden eigenverantwortlich statt. Triff dich an öffentlichen Orten und achte auf deine Gesundheit – ${APP_NAME} ersetzt keine ärztliche Beratung.`],
      ['Deine Inhalte', `Du bist für deine Fotos und Texte verantwortlich und erlaubst ${APP_NAME}, sie zum Betrieb der App anzuzeigen. Lade nur Fotos hoch, an denen du die Rechte hast.`],
      ['Kündigung', 'Du kannst dein Konto jederzeit unter Profil → Einstellungen → „Account & alle Daten löschen“ entfernen.'],
      ['Haftung & Recht', 'Wir haften nur für Vorsatz und grobe Fahrlässigkeit, soweit gesetzlich zulässig. Es gilt deutsches Recht.'],
    ],
  },
  privacy: {
    title: 'Datenschutz', subtitle: 'Datenschutzerklärung · Stand Dezember 2026',
    sections: [
      ['Verantwortlich', `${LEGAL_WHO} ${LEGAL_MAIL}${BRAND.LEGAL_CONTACT_NOTE ? ` ${BRAND.LEGAL_CONTACT_NOTE}` : ''}`],
      ['Welche Daten', 'Konto (E-Mail-Adresse oder Apple-ID), Profil (Vorname, @Benutzername, Alter, Stadt, Fotos, Sportarten, Pace, Wochenziel, kurze Texte), Aktivität (belegte Stunden, Freundschaften, Nachrichten, Verabredungen, Sessions) sowie Meldungen und Blockierungen.'],
      ['Zweck & Rechtsgrundlage', 'Bereitstellung der App und Vermittlung von Trainingspartner:innen (Art. 6 Abs. 1 lit. b DSGVO); Sicherheit der Community und Bearbeitung von Meldungen (Art. 6 Abs. 1 lit. f DSGVO).'],
      ['Standort', 'Dein genauer Standort wird nur auf deinem Gerät für die Karte genutzt. In deinem Profil speichern wir höchstens deine Stadt und einen auf rund 1 km gerundeten Punkt.'],
      ['Haus', 'Aus deinen belegten Stunden berechnet der Server, welche der 168 Fenster leuchten, wer ein Fenster zuerst angemacht hat und wem ein Stammplatz gehört. Gespeichert sind nur Wochentag und Stunde, nie ein Ort. Andere sehen Helligkeit und die Zahl der vergebenen Plätze. Dein Vorname steht dort nur, wenn du es in den Einstellungen einschaltest, und verschwindet sofort, wenn du es ausschaltest. Wann Frauen trainieren, sehen nur Frauen, in Stadthäusern erst ab drei Menschen. Reviere aus früheren Versionen nutzen wir nicht mehr; sie verschwinden mit deinem Konto.'],
      ['Date', 'Date ist eine eigene Ansicht, die du selbst einschaltest. Dass du dort bist, sehen nur Menschen, die auch dort sind, und nur, wenn ihr zueinander passt. Wer du bist und wen du sehen möchtest, sind besonders geschützte Angaben (Art. 9 Abs. 2 lit. a DSGVO): Du gibst sie freiwillig an, nur der Server nutzt sie zum Zuordnen, angezeigt werden sie niemandem. Andere sehen Fotos, Vorname, Alter, Stadt, eine grobe Entfernung, Sportarten, belegte Stunden und deinen getragenen Satz, wenn darin weder Tag noch Uhrzeit steht, aber nie, wann oder wo du trainierst. Schaltest du Date aus, wird dein Eintrag sofort gelöscht.'],
      ['Fotos', 'Profilfotos speichern wir verkleinert im Cloud-Speicher; sie sind für angemeldete Nutzer:innen sichtbar. Trainingsfotos aus früheren Versionen sehen nur du und bestätigte Freund:innen. Löschst du dein Konto, werden alle Fotos mitgelöscht.'],
      ['Belegte Stunden', 'Startest du ein Training, stempelt unser Server Anfang und Ende. Wir speichern Sportart, Dauer und deine Anstrengung von 1 bis 10. Diese Liste siehst nur du. Bestätigte Freund:innen sehen, wenn deine Stunde gerade läuft; das kannst du in den Einstellungen abschalten. Aus den Stunden bildet der Server nach festen Vorlagen deinen wahren Satz, ohne KI und nie über deinen Körper.'],
      ['Offene Hälfte', 'Verschickst du ein Ticket, sieht jeder mit dem Link deinen Vornamen, deine Stadt, Sportart und Uhrzeit. Den Treffpunkt sieht nur, wer zusagt. Wer ohne Konto zusagt, gibt nur einen Vornamen an; wir löschen ihn 7 Tage nach dem Termin. Wer eine Hälfte mit dir teilt, darf dir schreiben, bis 14 Tage nach dem Termin. Die Angabe „Ich bin eine Frau“ sieht niemand; wir nutzen sie nur für die Auswahl „Nur Frauen“ und die Frauen-Ansicht im Haus.'],
      ['Stiller Zweiter', 'Nach deiner ersten belegten Einheit ordnet dir der Server für sieben Tage einen anderen Menschen zu. Ihr seht voneinander nur Einheiten, Stunden und ob gerade eine Stunde läuft, keinen Namen und keinen Ort. Eure Antworten auf die Frage liest niemand, solange der Umschlag zu ist. Er öffnet sich nur, wenn beide ihr Wort halten; bleibt er zu, löschen wir die Antworten sofort, sonst 7 Tage nach dem Öffnen. Du kannst deine Antwort jederzeit zurückziehen und den stillen Zweiten in den Einstellungen abschalten.'],
      ['Aktivitäts- & Gesundheitsdaten', 'Trainings (Sportart, Distanz, Dauer, Pace, Herzfrequenz-Zonen, falls vorhanden) speichern wir, um deinen Takt und deine Rekorde zu berechnen. Daten aus Apple Health liest die App nur nach deiner ausdrücklichen Freigabe (Art. 9 Abs. 2 lit. a DSGVO); du kannst sie jederzeit in iOS widerrufen.'],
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
