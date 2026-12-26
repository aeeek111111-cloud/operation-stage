/**
 * Zentrale Markenkonfiguration – der App-Name lebt NUR hier.
 *
 * Alles Sichtbare (UI-Texte, <title>, Meta, Manifest, Story-Karten, Kalender-Export, Teilen-Texte) liest aus BRAND.
 * Bewusst NICHT umbenannt (Daten- & Konto-Kontinuität): localStorage-Präfix „cadence.v2.“, Supabase-Projekt,
 * Capacitor-Bundle-ID „app.cadence.rhythm“, GitHub-Pages-Pfad „/cadence/“, Kalender-UIDs.
 * Zeichen und Schriftzug: der Orca aus Glas, siehe src/orca/.
 */
const marke = {
  KEY: 'orcaloo', APP_NAME: 'Orcaloo', APP_NAME_TITLE: 'Orcaloo', APP_PLUS_NAME: 'Orcaloo+', SLUG: 'orcaloo',
  // ⚠ VOR DEM BETA-START AUSFÜLLEN (Datenschutz & AGB lesen diese Felder; leer → sichtbarer Hinweis + Build-Warnung)
  SUPPORT_EMAIL: 'orcaloo.app@gmail.com',
  /** true, sobald Supabase Mails verschicken kann (eigener SMTP-Zugang). Vorher führt „Passwort vergessen?“ zu einer Mail an uns. */
  MAIL_DA: false,
  /** true, sobald die Server-Funktionen für KI-Coach und Import laufen. Vorher gibt es den Schalter nicht, denn er täte nichts. */
  KI_DA: false,
  LEGAL_RESPONSIBLE: 'Semi Eren Karakuzay, Auguststrasse 46, 42859 Remscheid, Deutschland', // z. B. 'Vorname Nachname, Straße Nr., PLZ Ort, Deutschland'
  MACHER_IG: 'ar.aeen', // steht beim Start, auf der ersten Karte und bei der Anmeldung
  LEGAL_CONTACT_NOTE: 'Anfragen zu deinen Daten beantworten wir innerhalb von 30 Tagen.',
};
/** Kostenloser Schlüssel von carto.com/basemaps/apikey. Mit ihm kommt die Karte als „Positron“ in doppelter Auflösung, ohne ihn von OpenStreetMap. */
export const CARTO_KEY = '';

/** Texte, die für jeden Namen gleich gelten */
export const BRAND = {
  ...marke,
  TAGLINE: 'Keiner trainiert allein.', TAGLINE_LINES: ['Keiner trainiert', 'allein.'],
  CLAIM: 'Mit einem Konto bleibt alles gespeichert.',
  STORE_SUBTITLE: 'Durch Sport Menschen finden',
  META_TITLE: `${marke.APP_NAME} – Durch Sport Menschen finden`,
  META_DESCRIPTION: `${marke.APP_NAME} bringt dich mit Menschen zusammen, die auch dranbleiben. Jeder Sport zählt.`,
};
