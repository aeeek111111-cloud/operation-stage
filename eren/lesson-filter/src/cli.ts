import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { filterLesson } from "./filter.ts";
import { providersFromEnv } from "./llm.ts";
import { toMarkdown } from "./render.ts";

const HELP = `Eren 2.0 – Unterrichts-Filter (Text)

Nutzung:
  npm run filter -- <datei.txt | -> [Optionen]

Optionen:
  --subject <Fach>       z. B. Mathe (sonst automatisch)
  --date <YYYY-MM-DD>    Datum der Stunde (Standard: heute, Europe/Berlin)
  --notes                Eingabe sind eigene Notizen statt Transkript
  --json <pfad>          JSON speichern (Standard: nur auf stdout)
  --md <pfad>            Markdown-Notizen speichern
  --quiet                keine Fortschrittsmeldungen
  -h, --help

Keys kommen aus .env oder der Umgebung: GROQ_API_KEY, GEMINI_API_KEY.`;

function todayBerlin(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      subject: { type: "string" },
      date: { type: "string" },
      notes: { type: "boolean", default: false },
      json: { type: "string" },
      md: { type: "string" },
      quiet: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.help || positionals.length === 0) {
    console.log(HELP);
    process.exit(values.help ? 0 : 1);
  }
  if (existsSync(".env")) process.loadEnvFile(".env");

  const source = positionals[0]!;
  const text = readFileSync(source === "-" ? 0 : source, "utf8");
  const lessonDate = values.date ?? todayBerlin();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lessonDate)) throw new Error("--date muss YYYY-MM-DD sein");

  const log = values.quiet ? () => {} : (m: string) => console.error(m);
  const result = await filterLesson(
    { text, subject: values.subject, lessonDate, kind: values.notes ? "notizen" : "transkript" },
    { providers: providersFromEnv(), log },
  );

  const json = JSON.stringify(
    { meta: { lesson_date: lessonDate, provider: result.provider, model: result.model }, ...result.data },
    null,
    2,
  );
  const write = (path: string, content: string) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    log(`→ ${path}`);
  };
  if (values.json) write(values.json, json);
  if (values.md) write(values.md, toMarkdown(result.data, lessonDate));
  if (!values.json) console.log(json);
}

main().catch((err: unknown) => {
  console.error(`Fehler: ${(err as Error).message}`);
  process.exit(1);
});
