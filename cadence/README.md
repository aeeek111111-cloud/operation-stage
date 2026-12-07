# CADENCE – Same rhythm. Same pace.

Interaktiver Mobile-App-Prototyp für eine Sport-Community- und Dating-App im Stil
„Apple × Netflix × Quiet Luxury“: mattes Anthrazit, Platin, Liquid Glass.

| Datei | Inhalt |
|---|---|
| `App.jsx` | **Die komplette App als eine React-Datei** (Tailwind, Framer Motion, Lucide, Web Audio API) |
| `index.html` | Fertig gebaute, eigenständige Version – einfach im Browser öffnen |
| `build.mjs` | Baut `index.html` aus `App.jsx` (esbuild + Tailwind) |

## Starten

- **Sofort:** `index.html` im Browser öffnen (Fotos kommen vom Unsplash-CDN).
- **Neu bauen:** `npm install && npm run build`
- **Offline-Variante mit gebündelten Fotos:** `npm run build:offline` → `dist/`
- **In ein eigenes Projekt:** `App.jsx` kopieren, `react`, `react-dom`, `framer-motion`, `lucide-react`
  installieren und die Datei in die `content`-Liste von Tailwind aufnehmen.

Auf dem Desktop erscheint die App in einem iPhone-Rahmen, auf dem Handy randlos im Vollbild.

## Was alles funktioniert

- **Intro „CADENCE Pulse“:** zwei Lichtimpulse, das Emblem zeichnet sich, die Wortmarke läuft
  Buchstabe für Buchstabe zusammen und schimmert, dann der Übergang ins Dashboard. Der Sound
  wird live synthetisiert: doppelter Sub-Bass-Herzschlag, danach ein gläserner Akkord.
  Wiederholen über das Replay-Symbol oben auf Home.
- **Home:** Garmin-Pill mit Geräte-Sheet (Sync, Apple Watch koppeln, Strava), Glas-Aktivitätsringe,
  Trendkurve (Pace/Cadence, antippbar), Communities beitreten, Spotlight → Matches,
  Leute hinzufügen, Challenge-Details.
- **Community:** eigene Vektor-Karte (verschieben, Zwei-Finger-Zoom, Mausrad, Zoom-Tasten,
  Standort). Pins öffnen Event-Details mit „Teilnehmen“. Ein Tipp auf die Karte setzt einen
  3D-Pin und öffnet das Formular; „Event starten“ zeigt das Event sofort auf der Karte und
  unter „Entdecken“ (mit Suche und Filtern).
- **Matches:** kuratierte Profile mit Fotos, Garmin-Daten und Prompts. Fotos und Prompts lassen
  sich gezielt kommentieren, `✕` und `Connect` blättern weiter; bei gegenseitigem Interesse
  erscheint „Gleicher Rhythmus.“
- **Profil:** Sportliche Bilanz (Kennzahlen, Woche/Monat-Chart, HF-Zonen, Rekorde, drehbare
  3D-Abzeichen) und Mein Profil (Vorschau, Prompts/Tags/Ziel bearbeiten, Sichtbarkeitsmodus
  „Nur Sport-Community“ ↔ „Sport & Dating“, der Matches und Home live umstellt).

Alle Trainings- und Profildaten sind Beispieldaten. Fotos: [Unsplash](https://unsplash.com) (Unsplash License).
Die Wortmarke ist eine Vektorisierung des CADENCE-Logos.
