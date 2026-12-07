# CADENCE – Same rhythm. Same pace.

Voll funktionsfähige Web-App für eine Sport-Community (optional mit Dating) im hellen
Apple-Look: warmes Alabaster `#F7F6F2`, Sand- und Salbei-Morgenlicht, Liquid Glass mit
mehrschichtigen Schatten, SF-Schrift und Instrument Serif für Headlines.

| Datei | Inhalt |
|---|---|
| `App.jsx` | **Die komplette App in einer React-Datei** (Tailwind, Framer Motion, Lucide, Leaflet, Web Audio) |
| `index.html` | Fertig gebaute, eigenständige Version: im Browser öffnen. Fotos und Leaflet kommen vom CDN |
| `build.mjs` | Baut `index.html` aus `App.jsx` (esbuild + Tailwind, nur genutzte Klassen) |
| `main.jsx` | Einstiegspunkt für den Build |

## Starten und bauen

- **Sofort:** `index.html` im Browser öffnen.
- **Neu bauen:** `npm install && npm run build`
- **Offline-Variante:** `npm run build:offline` erzeugt `dist/` mit lokal gebündelten Fotos
  und eingebettetem Leaflet. Gedacht für Umgebungen ohne externe Bilder und Skripte.
- **In ein eigenes Projekt:** `App.jsx` kopieren, die Pakete aus `package.json` installieren,
  die Datei in Tailwinds `content`-Liste aufnehmen.

Auf dem Desktop läuft die App in einem iPhone-Rahmen (mit Dynamic Island und Live Activity),
auf dem Handy randlos im Vollbild mit Safe Areas.

## Funktionen

**Intro in vier Akten** (überspringbar, im Profil wiederholbar)
1. Die Nadel des Metronom-A schwingt ein, die Wortmarke erscheint, dazu „Same rhythm. Same pace.“
2. Drei Glaskarten mit Parallax: „Echte Menschen. Verifiziertes Tempo. Gemeinsame Sessions.“
3. Watch-Sheet mit grünem Puls.
4. Moduswahl, dann „CADENCE starten“ mit Zoom ins Home, Ringen und gezeichneter Kurve.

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

## Daten

`DataService` speichert alles lokal im `localStorage` des Browsers. Ist der Speicher nicht
verfügbar, hält es die Daten im Arbeitsspeicher. Gespeichert wird entprellt und beim
Verlassen der Seite. Alle Methoden sind `async`, z. B.:
- `register`, `login`, `switchAccount`
- `updateProfile`, `saveData`, `sendMessage`
- `saveEvent`

Für ein echtes Backend (z. B. Supabase oder Firebase) reicht eine Klasse mit denselben Methoden.

## Eingebettete Vorschauen

In Sandbox-Vorschauen (iframe mit strenger CSP) sind Kartenkacheln, GPS, externe Anfragen und
Downloads gesperrt. Die App erkennt das und weicht aus:
- stilisierte Vektor-Karte statt CARTO-Kacheln;
- Wohnort statt GPS;
- Schnellauswahl statt Nominatim;
- Kalenderdatei über die Download-Freigabe des Viewers (`downloads`-Fähigkeit). Fehlt sie, wird der Eintrag in die Zwischenablage kopiert.

## Quellen und Lizenzen

- Kartendaten © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) (ODbL).
- Kartenstil © [CARTO](https://carto.com/attributions). Die CARTO-Basemaps sind nur für nicht-kommerzielle Nutzung frei. Für ein kommerzielles Produkt braucht es eine CARTO-Lizenz oder einen anderen Kachel-Anbieter.
- Geocoding: [Nominatim](https://operations.osmfoundation.org/policies/nominatim/). Gesucht wird nur auf Absenden, ohne Autovervollständigung. Es geht höchstens 1 Anfrage pro Sekunde raus, Antworten werden zwischengespeichert. Für viele Nutzer einen eigenen Geocoder verwenden.
- [Leaflet](https://leafletjs.com) (BSD-2-Clause).
- Fotos: [Unsplash](https://unsplash.com) (Unsplash License).

Alle Personen, Trainings und Events sind Beispieldaten.
