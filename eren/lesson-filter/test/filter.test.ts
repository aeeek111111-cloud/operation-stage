import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filterLesson } from "../src/filter.ts";
import { extractJson, providersFromEnv, type FetchLike, type Provider } from "../src/llm.ts";
import { LessonResult } from "../src/schema.ts";
import { toMarkdown } from "../src/render.ts";
import { systemPrompt, weekdayOf } from "../src/prompt.ts";

const transcript = readFileSync(new URL("../examples/mathe-transkript.txt", import.meta.url), "utf8");

const valid: LessonResult = {
  subject: "Mathe",
  topic: "Kettenregel",
  role_detection: { confidence: "hoch", notes: "Sprecher-Labels vorhanden" },
  summary: ["f'(x) = u'(v(x)) · v'(x): äußere mal innere Ableitung", "Innere Ableitung nie weglassen"],
  blueprint: [
    { type: "formel", title: "Kettenregel", content: "f'(x) = u'(v(x)) · v'(x)", steps: [] },
    {
      type: "schema",
      title: "Kettenregel anwenden",
      content: "Beispiel f(x) = (3x+1)^4",
      steps: ["Äußere Funktion", "Innere Funktion", "Beide ableiten", "Zusammensetzen"],
    },
  ],
  exam_alerts: [
    { topic: "Kettenregel", quote: "das kommt in der Klausur garantiert dran", strength: "explizit", why: "Direkt angekündigt" },
  ],
  tasks: [
    {
      title: "S. 85 Nr. 3 a–f",
      kind: "hausaufgabe",
      subject: "Mathe",
      due_date: "2026-12-17",
      due_text: "bis Donnerstag",
      priority: "mittel",
      details: "",
    },
    {
      title: "Mathe-Klausur",
      kind: "klausur",
      subject: "Mathe",
      due_date: "2027-01-14",
      due_text: "am 14. Januar",
      priority: "hoch",
      details: "",
    },
  ],
  clarified_questions: [{ question: "Innere Ableitung auch bei 2x?", answer: "Ja, Faktor 2 muss dazu." }],
  study_booster: {
    recall_questions: [
      { question: "Ableitung von (3x+1)^4?", answer: "12(3x+1)^3" },
      { question: "Formel der Kettenregel?", answer: "u'(v(x)) · v'(x)" },
      { question: "Häufigster Fehler?", answer: "Innere Ableitung vergessen" },
    ],
    review_tip: "3 eigene Beispiele rechnen und innere Ableitung markieren.",
  },
  discarded_chatter: [{ excerpt: "Hast du gestern noch gezockt?", reason: "nebengespräch" }],
  assumptions: ["'bis Donnerstag' = 2026-12-17"],
};

const groq: Provider = { name: "groq", model: "m1", url: "https://groq.test", apiKey: "k" };
const gemini: Provider = { name: "gemini", model: "m2", url: "https://gemini.test", apiKey: "k" };

function reply(content: string, status = 200): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });
}

/** Fake-Fetch, der der Reihe nach vorgegebene Antworten liefert und Aufrufe protokolliert */
function scripted(responses: Array<(url: string) => Response>) {
  const calls: { url: string; body: any }[] = [];
  const fetchFn: FetchLike = async (url, init) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    const next = responses.shift();
    if (!next) throw new Error("keine Antwort mehr");
    return next(url);
  };
  return { fetchFn, calls };
}

const input = { text: transcript, subject: "Mathe", lessonDate: "2026-12-15", kind: "transkript" as const };

test("gültige Antwort wird validiert zurückgegeben", async () => {
  const { fetchFn, calls } = scripted([() => reply(JSON.stringify(valid))]);
  const r = await filterLesson(input, { providers: [groq, gemini], fetchFn });
  assert.equal(r.provider, "groq");
  assert.equal(r.data.tasks.length, 2);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.body.response_format.type, "json_object");
  assert.match(calls[0]!.body.messages[1].content, /Dienstag/);
});

test("Codeblock-Zäune werden toleriert", async () => {
  const { fetchFn } = scripted([() => reply("```json\n" + JSON.stringify(valid) + "\n```")]);
  const r = await filterLesson(input, { providers: [groq], fetchFn });
  assert.equal(r.data.topic, "Kettenregel");
});

test("Schema-Fehler -> Korrektur-Runde mit Fehlerliste", async () => {
  const broken = { ...valid, summary: ["1", "2", "3", "4", "5", "6"] };
  const { fetchFn, calls } = scripted([() => reply(JSON.stringify(broken)), () => reply(JSON.stringify(valid))]);
  const r = await filterLesson(input, { providers: [groq], fetchFn });
  assert.equal(r.attempts, 2);
  const last = calls[1]!.body.messages.at(-1).content as string;
  assert.match(last, /summary/);
});

test("429 bei Groq -> Fallback auf Gemini", async () => {
  const { fetchFn, calls } = scripted([() => reply("rate limit", 429), () => reply(JSON.stringify(valid))]);
  const r = await filterLesson(input, { providers: [groq, gemini], fetchFn });
  assert.equal(r.provider, "gemini");
  assert.deepEqual(calls.map((c) => c.url), ["https://groq.test", "https://gemini.test"]);
});

test("alle Provider scheitern -> klare Fehlermeldung", async () => {
  const { fetchFn } = scripted([() => reply("x", 500), () => reply("kein json"), () => reply("auch nicht")]);
  await assert.rejects(filterLesson(input, { providers: [groq, gemini], fetchFn }), /Alle Provider gescheitert/);
});

test("ohne Keys -> Hinweis auf fehlende Konfiguration", async () => {
  assert.deepEqual(providersFromEnv({}), []);
  await assert.rejects(filterLesson(input, { providers: [] }), /GROQ_API_KEY/);
});

test("Provider-Reihenfolge aus Env", () => {
  const p = providersFromEnv({ GROQ_API_KEY: "a", GEMINI_API_KEY: "b", LLM_PROVIDER_ORDER: "gemini,groq" });
  assert.deepEqual(p.map((x) => x.name), ["gemini", "groq"]);
});

test("ungültiges Datum im Task wird abgelehnt", () => {
  const bad = { ...valid, tasks: [{ ...valid.tasks[0]!, due_date: "Donnerstag" }] };
  assert.equal(LessonResult.safeParse(bad).success, false);
});

test("Hilfsfunktionen", () => {
  assert.equal(weekdayOf("2026-12-17"), "Donnerstag");
  assert.deepEqual(extractJson('Hier: {"a":1} fertig'), { a: 1 });
  assert.match(systemPrompt(), /"exam_alerts"/);
});

test("Markdown enthält Klausur-Signale, Aufgaben und Rausgefiltertes", () => {
  const md = toMarkdown(valid, "2026-12-15");
  assert.match(md, /Klausur-Signale/);
  assert.match(md, /2027-01-14/);
  assert.match(md, /Rausgefiltert \(1\)/);
});
