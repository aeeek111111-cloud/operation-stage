# AVRAN – Lauf vorneweg. Halte dein Revier.

> Vormals **CADENCE** (Name im App Store vergeben). Name, Claim, Wortmarke und Meta-Daten stehen zentral in
> [`brand.js`](brand.js): `BRAND_KEY = 'avran' | 'zavra' | 'daxon'` setzen, `npm run build` – fertig.
> Interne Kennungen (localStorage-Präfix `cadence.v2.`, Supabase-Projekt, Bundle-ID, Pages-Pfad `/cadence/`)
> bleiben bewusst stabil; Audit & Infra-Checkliste: [`docs/APEX-AUDIT.md`](../docs/APEX-AUDIT.md).

Voll funktionsfähige Web-App für eine Sport-Community (optional mit Dating) im hellen
Apple-Look: warmes Alabaster `#F7F6F2`, Sand- und Salbei-Morgenlicht, Liquid Glass mit
mehrschichtigen Schatten, SF-Schrift und Instrument Serif für Headlines.

| Datei | Inhalt |
|---|---|
| `App.jsx` | **Die komplette App in einer React-Datei** (Tailwind, Framer Motion, Lucide, Leaflet, Web Audio) |
| `index.html` | Fertig gebaute, eigenständige Version: im Browser öffnen. Fotos und Leaflet kommen vom CDN |
| `build.mjs` | Baut `index.html` aus `App.jsx` (esbuild + Tailwind, nur genutzte Klassen) |
| `main.jsx` | Einstiegspunkt für den Build |
| `supabase.sql` | Komplettes Backend-Schema für den Supabase SQL Editor (Tabellen, RLS, Storage, Realtime) |
| `capacitor.config.json` | iOS-App-Hülle für Capacitor (App Store) |

## 5D-Glas-Schicht (Living Genome)

| Ordner | Inhalt |
|---|---|
| `src/components/genome/` | Living Genome: Three.js-PBR-DNA (Studio-PMREM, Gesten, Lupe, Schmelzen, Studio-Sheet mit Simulation, Relic-Export, Atem-Ritual, Schmiede nach dem Lauf) |
| `src/avran/` | Brücke von echten App-Daten (Aktivitäten, Ruhetage, Index, Pacts, Revier-Wache) zum Genom – liest nur, schreibt nichts ins Backend |
| `src/components/avran-fx/` | `Avran5DField` (gemeinsames Licht, Wellen, Halten-Telemetrie), `LiquidGlass5D`, `GlassStage` (geteiltes WebGL-Studio mit Aufräumen), Chat-Kugel, Momente (Ticket, Glas-Token, Wachssiegel) |
| `src/components/profile/` · `community/` · `chat/` · `matches/` · `revier/` · `training/` | Athletic Twin + 52-Wochen-Rückgrat, Stadt-Gefäß, Pact-Wasserwaage + Kintsugi, Vibe-First-Schleier + Resonanz-Kugel, 3D-Revier, Pace-Horizont |

Prüfen: `npm run typecheck && npm run build`.

## Starten und bauen

- **Live:** https://aeeek111111-cloud.github.io/operation-stage/cadence/ (GitHub Pages).
  Auf dem iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“: läuft dann als
  Vollbild-App (PWA mit Icon und Safe Areas).
- **Sofort lokal:** `index.html` im Browser öffnen.
- **Neu bauen:** `npm install && npm run build`
- **Offline-Variante:** `npm run build:offline` erzeugt `dist/` mit lokal gebündelten Fotos
  und eingebettetem Leaflet. Gedacht für Umgebungen ohne externe Bilder und Skripte.
- **In ein eigenes Projekt:** `App.jsx` kopieren, die Pakete aus `package.json` installieren,
  die Datei in Tailwinds `content`-Liste aufnehmen.

- **iOS-App (Capacitor):** `npm run cap:www`, dann `npx cap add ios` und `npx cap open ios`
  (Xcode auf dem Mac). Die Assets verwenden relative Pfade. Für den Login per E-Mail-Link oder
  Apple im Supabase-Dashboard zusätzlich eine Redirect-URL wie `cadence://auth` eintragen
  und als Deep Link registrieren.
  Apple Health & Haptik: `npm i @capacitor/haptics @capgo/capacitor-health && npx cap sync ios`,
  in Xcode die Capability *HealthKit* aktivieren und `NSHealthShareUsageDescription` in der
  `Info.plist` setzen. Die App liest Distanz, Kalorien und Workouts (`HealthBridge` in `App.jsx`);
  im Web gibt es dafür „Aktivität eintragen“ und den .GPX-Import.
- **Supabase:** Nach diesem Update `supabase.sql` einmal erneut ausführen (Tabelle `activities`,
  Spalte `profiles.week_km`). Bis dahin bleiben Aktivitäten lokal gespeichert.

Auf dem Desktop läuft die App in einem iPhone-Rahmen (mit Dynamic Island und Live Activity),
auf dem Handy randlos im Vollbild mit Safe Areas.

## Funktionen

**Intro in vier Akten** (überspringbar, im Profil wiederholbar)
1. Die Nadel des Metronom-A schwingt ein, die Wortmarke erscheint, dazu „Same rhythm. Same pace.“
2. Drei Glaskarten mit Parallax: „Echte Menschen. Verifiziertes Tempo. Gemeinsame Sessions.“
3. Watch-Sheet mit grünem Puls.
4. Moduswahl, dann „AVRAN starten“ mit Zoom ins Home, Ringen und gezeichneter Kurve.

**Accounts**
- „Mit Apple anmelden“ (simuliert, inklusive „E-Mail-Adresse verbergen“) oder E-Mail und Passwort.
- Validierung mit Shake-Animation, Passwort-Umschalter und Login.
- Account wechseln (E-Mail-Accounts mit Passwort), Abmelden.
- Passwörter werden mit PBKDF2 und Salt gehasht (WebCrypto).

**Onboarding in fünf Schritten**
- Fotos: werden im Browser auf max. 600 px verkleinert.
- Wohnort per GPS (Reverse-Geocoding).
- Sportarten und Pace-Slider von 3:30 bis 8:00 /km, Wochenziel.
- Zwei Prompts.
- Watch verbinden oder später, danach Sichtbarkeit „Nur Sport“ oder „Sport & Dating“.

**Home**
- Brand-neutrale Pill „Watch connected“ mit grünem Licht.
- Aktivitätsringe und Trendkurve.
- Live Activity zur nächsten Session.
- Profile des Tages.

**Community**
- Leaflet-Karte mit CARTO-Kacheln.
- Standort mit Flug und blauem Puls-Punkt; ohne Freigabe nach 4 s Fallback auf den Wohnort.
- Ortssuche über Nominatim plus Schnellauswahl.
- Filter-Pills, Liste/Karte, Zentrieren.
- Glas-Pins mit Vorschau und „Dabei“.
- „+ Session erstellen“ mit frei setzbarem Treffpunkt.
- Events werden pro Gebiet und Tag deterministisch erzeugt, Entfernungen per Haversine berechnet.

**Matches**
- Vier kuratierte Profile pro Tag mit „Rhythmus-Match“ in Prozent.
- Fotos und Prompts lassen sich gezielt kommentieren.
- Filter-Sheet.
- Bei gegenseitigem Interesse erscheint „Gleicher Rhythmus.“
- Leerzustand mit Countdown bis 08:00.

**Nachrichten**
- Runde Chat-Bubble mit Ungelesen-Punkt neben der Tab-Leiste.
- Sheet mit Match-Leiste und Verlauf.
- iMessage-Chat mit Tippindikator.
- Über „+“ lässt sich eine Session vorschlagen, die die andere Seite mit „Zusagen“ annimmt.

**Pro Session**
- Echter `.ics`-Download.
- Apple-Maps-Link.
- Event-Pass im Wallet-Stil mit QR-Check-in-Code.

**Profil**
- Statistik: Woche/Monat, HF-Zonen, Rekorde, drehbare Abzeichen.
- Profil-Editor mit Live-Vorschau.
- Einstellungen, darunter „Subtile App-Sounds“ und „Intro erneut abspielen“.

**Sounds**: vier synthetisierte Klänge (Intro-Chime, Crown-Tick, Watch-Sync, Match-Puls),
Master-Gain höchstens 0,08. Im iOS-Lautlos-Modus bleiben sie stumm.

## Daten und Backend

Ganz oben in `App.jsx` stehen `SUPABASE_URL` und `SUPABASE_ANON_KEY`:
- **Beide gesetzt:** Cloud-Modus. `CloudBackend` nutzt Supabase für Accounts, Profile,
  `@username`, Fotos (Bucket `avatars`), Likes/Matches, Freundschaften, Chat (Realtime),
  Sessions auf der Karte, Melden, Blockieren und Account-Löschung.
- **Beide leer:** lokaler Demo-Modus. `DataService` speichert alles im `localStorage`.

Einrichtung in Supabase:
1. **SQL Editor:** `supabase.sql` komplett ausführen.
2. **Authentication → URL Configuration:** Site URL
   `https://aeeek111111-cloud.github.io/operation-stage/cadence/` setzen und dieselbe
   Adresse unter Redirect URLs eintragen.
3. **Authentication → Providers:**
   - E-Mail ist aktiv. Mit „Confirm email“ zeigt die App nach der Registrierung den Hinweis
     auf die Bestätigungsmail.
   - Für „Mit Apple anmelden“ den Apple-Provider mit Service ID und Schlüssel einrichten.
4. **Moderation:** Meldungen stehen in der Tabelle `reports` (Status `open`).

Hinweis:
- Einladungscode (`REQUIRE_INVITE_CODE`) und Selfie-Verifizierung (`is_human_verified`) werden
  nur in der App geprüft.
- Für einen echten Ausweis- oder Selfie-Abgleich braucht es einen Prüfdienst auf dem Server
  (z. B. eine Edge Function).

## Eingebettete Vorschauen

In Sandbox-Vorschauen (iframe mit strenger CSP) sind Kartenkacheln, GPS, externe Anfragen und
Downloads gesperrt. Die App erkennt das und weicht aus:
- stilisierte Vektor-Karte statt CARTO-Kacheln;
- Wohnort statt GPS;
- Schnellauswahl statt Nominatim;
- Kalendereintrag in die Zwischenablage, wenn kein Download möglich ist.

## Quellen und Lizenzen

- Kartendaten © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) (ODbL).
- Kartenstil © [CARTO](https://carto.com/attributions). Die CARTO-Basemaps sind nur für nicht-kommerzielle Nutzung frei. Für ein kommerzielles Produkt braucht es eine CARTO-Lizenz oder einen anderen Kachel-Anbieter.
- Geocoding: [Nominatim](https://operations.osmfoundation.org/policies/nominatim/). Gesucht wird nur auf Absenden, ohne Autovervollständigung. Es geht höchstens 1 Anfrage pro Sekunde raus, Antworten werden zwischengespeichert. Für viele Nutzer einen eigenen Geocoder verwenden.
- [Leaflet](https://leafletjs.com) (BSD-2-Clause).
- Fotos: [Unsplash](https://unsplash.com) (Unsplash License).

Alle Personen, Trainings und Events sind Beispieldaten.
