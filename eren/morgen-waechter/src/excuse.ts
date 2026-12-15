import { germanDate } from "./time.js";

export interface ExcuseInput {
  studentName: string;
  className?: string;
  date: string;
}

/**
 * Sachlicher Entwurf. Bewusst ohne Krankheitsdetails – die gehen die Schule nichts an,
 * und der Text soll vor dem Senden ohnehin noch freigegeben werden.
 */
export function buildExcuse(input: ExcuseInput): { subject: string; body: string } {
  const who = input.className ? `${input.studentName} (Klasse ${input.className})` : input.studentName;
  const subject = `Krankmeldung ${input.studentName} – ${germanDate(input.date)}`;
  const body = [
    "Sehr geehrte Damen und Herren,",
    "",
    `hiermit melde ich ${who} für heute, den ${germanDate(input.date)}, krankheitsbedingt vom Unterricht ab.`,
    "Eine schriftliche Entschuldigung reiche ich nach, sobald ich wieder in der Schule bin.",
    "",
    "Vielen Dank und freundliche Grüße",
    input.studentName,
  ].join("\n");
  return { subject, body };
}
