import { LessonResult } from "./schema.ts";
import { systemPrompt, userPrompt, type LessonInput } from "./prompt.ts";
import { generateValidated, type RouterOptions, type RouterResult } from "./llm.ts";

/** Höchstes Textvolumen pro Anfrage (grob ~30k Tokens). Längere Texte bitte vorher teilen. */
export const MAX_CHARS = 120_000;

export async function filterLesson(
  input: LessonInput,
  opts: RouterOptions,
): Promise<RouterResult<LessonResult>> {
  const text = input.text.trim();
  if (!text) throw new Error("Eingabetext ist leer.");
  if (text.length > MAX_CHARS) {
    throw new Error(`Text ist ${text.length} Zeichen lang, Maximum ${MAX_CHARS}. Bitte aufteilen.`);
  }
  return generateValidated(
    LessonResult,
    [
      { role: "system", content: systemPrompt() },
      { role: "user", content: userPrompt({ ...input, text }) },
    ],
    opts,
  );
}
