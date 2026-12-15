# Eren 2.0 – Unterrichts-Filter (Text-Version)

Erste Ausbaustufe von Modul 1. Nur Text: Ein Transkript oder eigene Notizen gehen rein, heraus kommen gefilterte Lernnotizen, Klausur-Signale und Aufgaben als **Zod-validiertes JSON** (plus optional Markdown). Kein Audio, keine Aufnahme-Funktion.

## Start

```bash
cd eren/lesson-filter
npm install
cp .env.example .env          # GROQ_API_KEY und/oder GEMINI_API_KEY eintragen
npm run filter -- examples/mathe-transkript.txt --subject Mathe --date 2026-12-15 --json out/stunde.json --md out/stunde.md
```

Eigene Notizen statt Transkript: `--notes`. Von stdin lesen: `-` statt Dateiname.

Kostenlose Keys: Groq unter console.groq.com, Gemini unter aistudio.google.com.

## Was passiert

1. Prompt mit Rollen-Signalen (Lehrer vs. Schüler), Filterregeln und dem aus Zod erzeugten JSON-Schema.
2. Anfrage an Groq (OpenAI-kompatibel, JSON-Modus). Bei 429/5xx/Netzwerkfehler automatisch Gemini.
3. Antwort wird mit Zod geprüft. Bei Schema-Fehlern bekommt das Modell einmal die Fehlerliste zur Korrektur, danach geht es zum nächsten Provider.

## Ausgabe (`src/schema.ts`)

| Feld | Inhalt |
|---|---|
| `summary` | max. 5 Kernaussagen |
| `blueprint` | Definitionen, Formeln, Regeln, Schemata mit Schritten |
| `exam_alerts` | Prüfungsrelevanz-Hinweise des Lehrers, mit Zitat |
| `tasks` | Hausaufgaben/Klausuren mit aufgelöstem `due_date` (YYYY-MM-DD) und Priorität |
| `clarified_questions` | fachliche Schülerfragen, die der Lehrer geklärt hat |
| `study_booster` | 3–5 Active-Recall-Fragen + 10-Minuten-Tipp |
| `discarded_chatter` | was rausgefiltert wurde, zur Kontrolle |
| `assumptions` | was das Modell geraten hat |

## Annahmen

- Gemini-Standard ist `gemini-3.5-flash` (live getestet am 15.12.2026, wie im Eren-2.0-Fundament; `gemini-2.5-flash` ist für neue Nutzer abgeschaltet). Groq-Standard `llama-3.3-70b-versatile` ist nicht live geprüft. Modellnamen ändern sich, daher per `GROQ_MODEL` / `GEMINI_MODEL` überschreibbar.
- Gemini wird über seinen OpenAI-kompatiblen Endpunkt angesprochen.
- Texte über 120.000 Zeichen werden abgelehnt (noch kein Chunking).

## Tests

```bash
npm test        # 10 Tests, offline mit Fake-Antworten
npm run typecheck
```
