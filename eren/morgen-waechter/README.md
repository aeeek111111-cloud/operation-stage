# Eren 2.0 – Morgen-Wächter (v0.1)

Erste lauffähige Version von **Modul 7** aus dem Eren-2.0-Konzept, plus die Wecker-/Kalender-Pushes aus Modul 3/6.
Node 22 · TypeScript strict · Fastify · Zod · node-cron · ntfy · Nodemailer (Gmail SMTP).

## Was er macht

| Zeit (Europe/Berlin) | Bedingung | Aktion |
|---|---|---|
| Mo–Fr **07:40** | kein Check-in, kein Ferientag, Autopilot an | ntfy-Push Priorität 5 mit Button **„Ich bin wach – Abbrechen“** |
| Mo–Fr **07:50** | immer noch kein Check-in, `EXCUSE_MODE=auto` (Standard) | **sendet die Entschuldigung automatisch** über Gmail SMTP und bestätigt per Push |
| Mo–Fr **07:50** | immer noch kein Check-in, `EXCUSE_MODE=approve` | legt nur einen **Entwurf** an und pusht **„Prüfen & senden“ / „Verwerfen“ / „Ich bin wach“** |
| täglich **21:00** | morgen gibt es einen Termin mit Uhrzeit | Push „Morgen geht's mit … los“ + Button **„Wecker HH:MM stellen“** (Termin minus 60 Min.) |

Schlägt der automatische Versand fehl (z. B. SMTP down), bleibt der Entwurf offen und du bekommst den Freigabe-Push. Der Cockpit-Button „Sofort krankmelden“ legt immer nur einen Entwurf an. Ein Entwurf gilt nur für den heutigen Tag, und ein späterer Check-in verwirft ihn. Ferien stehen in `HOLIDAYS` (NRW 2026/27 vorausgefüllt), gesetzliche NRW-Feiertage werden automatisch berechnet (`PUBLIC_HOLIDAYS=NW`).

## Endpunkte

Alle `/api/*` brauchen `Authorization: Bearer <API_SECRET_TOKEN>`.

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/api/status` | Zustand von heute |
| POST | `/api/checkin` | `{ "source": "wecker" }` – vom Apple-Kurzbefehl |
| POST | `/api/today/present` | Cockpit-Button „Heute anwesend“ |
| POST | `/api/today/sick` | Cockpit-Button „Sofort krankmelden“ (legt nur Entwurf an) |
| GET | `/api/excuse/:date` | Entwurf ansehen |
| POST | `/api/excuse/:date/approve` | Entwurf freigeben und senden |
| POST | `/api/excuse/:date/discard` | Entwurf verwerfen |
| POST | `/api/settings` | `{ "autopilot": false }` oder `{ "pausedUntil": "2027-01-06" }` (Ferien-Switch, `null` hebt auf) |
| POST | `/api/alarm/suggest` | `{ "alarm": "06:15", "message": "…", "calendar": { "date", "time", "title" } }` – für spätere Module (WhatsApp-Wächter) |
| POST | `/api/run/warn` · `/api/run/excuse` · `/api/run/briefing` | manuell auslösen zum Testen |

Push-Buttons zeigen auf `/a/<signierter-link>`: HMAC-signiert, an einen Tag gebunden, mit Ablaufzeit. Der API-Token steht nie in einer Push-Nachricht. „Senden“ geht nur per POST und ist einmalig.

## Starten

```bash
cp .env.example .env   # ausfüllen
npm ci
npm test
npm run build && node --env-file=.env dist/index.js
```

Docker: `docker build -t eren-morgen-waechter .` und `/app/data` als Volume mounten.

## Apple-Kurzbefehle

- **ErenCheckin** (Automation: Wecker gestoppt / Ladekabel getrennt / WLAN verlassen): „Inhalte von URL abrufen“ → `POST https://<host>/api/checkin`, Header `Authorization: Bearer …`, JSON `{"source":"wecker"}`.
- **ErenWecker**: Eingabe = Text `HH:MM` → „Wecker erstellen“ mit dieser Uhrzeit.
- **ErenKalender**: Eingabe = JSON `{"date","time","title"}` → „Wörterbuch abrufen“ → „Kalenderereignis hinzufügen“.

## Annahmen (bitte prüfen)

1. **Kalender** wird zunächst nur **gelesen**, über die *geheime iCal-Adresse* aus Google Kalender (`CALENDAR_ICS_URL`). Kein OAuth nötig. Schreiben in den Kalender läuft vorerst über den Kurzbefehl `ErenKalender` auf dem iPhone.
2. **Buttons sind „view“-Aktionen** (öffnen einen Link). „http“-Aktionen von ntfy sind auf iOS nicht sicher belegt; „view“ funktioniert überall.
3. **Zustand** liegt als JSON-Datei (`STATE_FILE`). Supabase kommt mit Stufe 1 des Gesamtsystems.
4. **Ferien NRW** sind für 2026/27 eingetragen (Quellen: kalenderpedia, news.de; Ostern 2027 bitte mit dem Schulministerium abgleichen). Die 3 beweglichen Ferientage legt deine Schule fest – bitte ergänzen.
5. **Mailtext** ist bewusst knapp, ohne Krankheitsdetails, „schriftliche Entschuldigung folgt“.
6. Kurzbefehl-Links nutzen das korrekte iOS-Format `shortcuts://run-shortcut?name=…&input=text&text=…`.
