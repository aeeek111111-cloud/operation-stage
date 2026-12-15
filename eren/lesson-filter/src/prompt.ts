import { z } from "zod";
import { LessonResult } from "./schema.ts";

export interface LessonInput {
  /** Transkript (mit oder ohne Sprecher-Labels) oder eigene Notizen */
  text: string;
  /** Fach, falls bekannt */
  subject?: string;
  /** Datum der Stunde (YYYY-MM-DD), um "bis Donnerstag" aufzulösen */
  lessonDate: string;
  /** "transkript" oder "notizen" */
  kind: "transkript" | "notizen";
}

const WEEKDAYS = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

export function weekdayOf(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  return WEEKDAYS[d.getUTCDay()] ?? "";
}

/** JSON-Schema aus Zod, damit das Modell die exakte Struktur sieht */
export function jsonSchemaText(): string {
  return JSON.stringify(z.toJSONSchema(LessonResult, { io: "input" }), null, 2);
}

export function systemPrompt(): string {
  return `Du bist die Unterrichts-Engine von "Eren 2.0". Du bekommst ein Unterrichts-Transkript oder Notizen eines Schülers und machst daraus scharfe, prüfungsorientierte Lernnotizen.

ROLLEN ERKENNEN (auch ohne Sprecher-Labels):
- Lehrer: leitet Themen ein, erklärt Fachbegriffe, nutzt Imperative und Aufgabenstellungen ("Schlagt Seite ... auf", "Bis Donnerstag macht ihr ..."), erteilt das Wort, korrigiert oder bestätigt Antworten, spricht in längeren zusammenhängenden Blöcken.
- Schüler: Wortmeldungen, Rückfragen, kurze Antworten, Jugendsprache, Nebengespräche.

FILTER:
- Schüler-Nebengespräche, Off-Topic (Wochenende, Spiele, Freunde), Witze, Störungen, organisatorisches Geplänkel und Rauschen kommen NICHT in die Notizen, sondern in "discarded_chatter" (kurzer Auszug + Grund).
- Ausnahme: Eine fachliche Verständnisfrage eines Schülers, die der Lehrer beantwortet oder bestätigt, wird als geklärter Inhalt übernommen ("clarified_questions" und ggf. "blueprint"), ohne das Drumherum.
- Erfinde nichts. Nur Inhalte, die im Text stehen. Falsche Schülerantworten, die der Lehrer korrigiert, nur in korrigierter Form übernehmen.

AUSGABE:
- "summary": höchstens 5 Kernaussagen, kurz und präzise.
- "blueprint": Definitionen, Formeln, Regeln, Zusammenhänge, Schritt-für-Schritt-Schemata (dann "steps" füllen). Kein Fülltext.
- "exam_alerts": jede Stelle, an der der Lehrer Prüfungsrelevanz andeutet ("kommt dran", "Fehlerquelle", "merkt euch", "wichtig für die Klausur"). "quote" möglichst wörtlich.
- "tasks": Hausaufgaben, Tests, Klausuren, Abgaben, Material. Relative Angaben ("bis Donnerstag", "nächste Woche") anhand des Stunden-Datums in "due_date" (YYYY-MM-DD) auflösen, Originalformulierung in "due_text". Wenn unklar: due_date null. Klausur/Test = Priorität hoch.
- "study_booster": 3 bis 5 Active-Recall-Fragen mit Musterlösung + ein konkreter 10-Minuten-Wiederholungstipp für heute.
- "assumptions": alles, was du geraten oder interpretiert hast (z. B. wer Lehrer ist, Datumsauflösung).
- Sprache: Deutsch.

Antworte AUSSCHLIESSLICH mit einem JSON-Objekt, das exakt diesem JSON-Schema entspricht (keine Markdown-Codeblöcke, kein Text davor oder danach):
${jsonSchemaText()}`;
}

export function userPrompt(input: LessonInput): string {
  return `Stunden-Datum: ${input.lessonDate} (${weekdayOf(input.lessonDate)})
Fach: ${input.subject ?? "unbekannt, bitte aus dem Inhalt ableiten"}
Art der Eingabe: ${input.kind}

--- BEGINN ${input.kind.toUpperCase()} ---
${input.text}
--- ENDE ${input.kind.toUpperCase()} ---`;
}
