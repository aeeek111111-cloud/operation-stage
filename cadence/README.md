# Orcaloo: Keiner trainiert allein.

> Projektname **CADENCE**. Der sichtbare Name steht nur in [`brand.js`](brand.js). Interne Kennungen
> (localStorage-Präfix `cadence.v2.`, Supabase-Projekt, Bundle-ID, Pages-Pfad `/cadence/`) bleiben stabil.

Eine Währung für alles: **die bestätigte Stunde**. Der Server stempelt Anfang und Ende, jede Sportart zählt gleich.
Daraus entstehen vier Ansichten:

| Ansicht | Was dort passiert | Code |
|---|---|---|
| **Heute** | Workout starten, Tap-In, dein Rivale, zu zweit | `src/takt`, `src/stunde`, `src/zweiter`, `src/haelfte`, `src/tapin` |
| **Runden** | Feste Wochentermine für 4 bis 6 Menschen, Bring a Friend, geheime Wahl danach. Events weltweit, Clubs und Karte | `src/runden`, `src/events`, `src/karte` |
| **Chat** | Alle Chats, jeder mit Schild „Training“ oder „Date“ | `src/nachrichten` |
| **Date** | Nur, wenn selbst eingeschaltet: Tür in drei Stufen, Workout-Date, dann der Chat | `src/date` |

Das Profil liegt hinter dem Bild oben rechts (`src/profil`). `App.jsx` ist nur noch die Hülle: Anmeldung, Start, Navigation.
Gemeinsames liegt in `src/core` (Backend, Zeit, Ort), `src/ui` (Bausteine) und `src/design/tokens.json`.

## Befehle

```bash
npm install
npm run check     # Typen, Tests, Build: muss vor jedem Commit grün sein
npm run build     # baut index.html neu (eine Datei, wird direkt ausgeliefert)
npm run cap:www   # Dateien für die iOS-Hülle (Capacitor)
```

**Live:** https://aeeek111111-cloud.github.io/operation-stage/cadence/ (GitHub Pages, Branch `claude/cadence-mobile-app-yj9lp3`).
Ein Push auf einen anderen Branch ändert dort nichts.

## Datenbank (Supabase)

- **Bestehendes Projekt:** [`supabase_migration_phase_ab.sql`](supabase_migration_phase_ab.sql) einmal im SQL Editor ausführen.
  Läuft als eine Transaktion, darf mehrfach laufen und legt beim ersten Mal selbst eine Kopie aller Tabellen an
  (Schema `backup_ab`, verschwindet nach 30 Tagen). Die alte App-Version läuft damit weiter.
- **Danach:** [`supabase_migration_runden.sql`](supabase_migration_runden.sql) (Runden, Tap-In, Bürgen, ein Geschlecht pro Konto, Date-Schalter). Gleiche Regeln: eine Transaktion, mehrfach ausführbar.
- **Zuletzt:** [`supabase/migrations/precision_events_i18n.sql`](supabase/migrations/precision_events_i18n.sql) (Workout-Note, Sport-Events mit geprüften Terminen, 4er-Runden zu Events). Gleiche Regeln.
- **Danach:** [`home_stage.sql`](supabase/migrations/home_stage.sql), dann [`friends_swipe.sql`](supabase/migrations/friends_swipe.sql) (neue Freunde durch Wischen, ab 18), dann [`unlink_person.sql`](supabase/migrations/unlink_person.sql) (Verbindung auflösen). Gleiche Regeln.
- **Neues Projekt:** erst [`supabase.sql`](supabase.sql), dann die Dateien aus „Danach“ in dieser Reihenfolge.
- **Edge Functions, alle freiwillig** (`supabase/functions`): `analyze-workout` und `import-social-event` brauchen das Secret `ANTHROPIC_API_KEY`. Ohne sie rechnet und liest die App selbst. `sync-public-events` ist vorbereitet und braucht `CRON_SECRET` und `EVENT_SOURCES`.
- **Reihenfolge:** erst SQL, dann den Branch live nehmen. Fehlt das SQL noch, startet die App trotzdem und sagt es an.
- `brand.js`: `LEGAL_RESPONSIBLE` und `SUPPORT_EMAIL` ausfüllen, bevor Fremde mitmachen. Beides steht öffentlich in AGB und Datenschutz.
- Meldungen stehen in der Tabelle `reports` (Status `open`).

## Regeln, die der Code einhält

- **Wer was sehen darf, entscheidet die Datenbank**, nie die App. Neue Tabellen sind zu und nur über geprüfte Funktionen erreichbar.
- **Date ist unsichtbar** für alle, die nur Sport machen. Einträge anderer lassen sich nicht abfragen, auch nicht von Datenden.
- **Eine Zeit verrät nie einen Ort, ein Ort nie eine Zeit.** Treffpunkte sieht nur, wer zugesagt hat.
- **Belegt heißt belegt:** `claimed` zählt nur für dich, erst `timer_only`, `gps_verified`, `health_sync` und `partner_verified` zählen für andere.
- **Frauen-Räume** prüfen nur `takt_prefs.gender` auf dem Server. Die Angabe ist eine Selbstauskunft und 90 Tage fest.
- **Tap-In:** Code 30 Sekunden sichtbar, einmal gültig. „Gemeinsam bestätigt“ braucht zusätzlich zwei Server-Stunden mit mindestens 15 Minuten Überschneidung.
- **Design:** 7 Schriftgrößen, 11 Farben (`tokens.json`), Glas nur aus `src/ui/glas.ts` (an Apples Bildern gemessen), Berührung in `druck.ts`, der Tropfen unter dem Finger in `tropfen.ts`, Lichtbrechung für Chrome in `linse.ts`, Schriften eingebettet. `tests/design.test.ts` prüft das.
- **Start:** 1× pro Sitzung, höchstens 1,1 s. Steht fest im HTML (`src/orca/start.mjs`), bewegt nur Deckkraft, Größe, Lage und Schärfe auf dem Grafikchip. Abgang in `src/orca/start.js`, Zeiten in `src/orca/zeiten.js`.

## Sprachen

Der Code bleibt deutsch. `src/lib/jsx` übersetzt beim Zeichnen mit [`src/lib/texte.json`](src/lib/texte.json) (Deutsch, Englisch, Französisch, `{0}` ist ein Platzhalter). Ein neuer Text braucht dort eine Zeile, sonst bleibt er deutsch.
Worte von Menschen tragen `translate="no"` und werden nie angefasst. Text außerhalb von React geht durch `t()`, `tests/i18n.test.ts` prüft die Regeln.

## Quellen und Lizenzen

- Kartendaten © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) (ODbL), Suche über [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), Karte mit [Leaflet](https://leafletjs.com) (BSD-2-Clause).
- Kartenstil © [CARTO](https://carto.com/attributions). Kostenlos nur für nicht-kommerzielle Nutzung, vor dem Verkauf also Lizenz oder anderen Anbieter wählen.
- Schriften: [Newsreader](https://github.com/productiontype/Newsreader) und [Inter](https://github.com/rsms/inter), beide SIL Open Font License 1.1 (Texte in `src/design`).
- Event-Termine: Seiten der Veranstalter, Stand 22.12.2026 (Quelle steht bei jedem Event).
