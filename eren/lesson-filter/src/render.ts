import type { LessonResult } from "./schema.ts";

/** Lesbare Markdown-Notizen aus dem validierten JSON */
export function toMarkdown(r: LessonResult, lessonDate: string): string {
  const out: string[] = [];
  out.push(`# ${r.subject ?? "Unterricht"}: ${r.topic}`, `_${lessonDate}_`, "");

  out.push("## Kernaussagen", ...r.summary.map((s) => `- ${s}`), "");

  if (r.exam_alerts.length) {
    out.push("## ⚠️ Klausur-Signale");
    for (const a of r.exam_alerts) {
      out.push(`- **${a.topic}** (${a.strength}): „${a.quote}“. ${a.why}`);
    }
    out.push("");
  }

  if (r.blueprint.length) {
    out.push("## Klausur-Blueprint");
    for (const b of r.blueprint) {
      out.push(`### ${b.title} _(${b.type})_`, b.content);
      if (b.steps.length) out.push(...b.steps.map((s, i) => `${i + 1}. ${s}`));
      out.push("");
    }
  }

  if (r.clarified_questions.length) {
    out.push("## Geklärte Fragen");
    for (const q of r.clarified_questions) out.push(`- **${q.question}** ${q.answer}`);
    out.push("");
  }

  if (r.tasks.length) {
    out.push("## Aufgaben & Termine", "| Aufgabe | Art | Fällig | Priorität |", "|---|---|---|---|");
    for (const t of r.tasks) {
      const due = t.due_date ? `${t.due_date}${t.due_text ? ` (${t.due_text})` : ""}` : (t.due_text ?? "offen");
      out.push(`| ${t.title}${t.details ? `: ${t.details}` : ""} | ${t.kind} | ${due} | ${t.priority} |`);
    }
    out.push("");
  }

  out.push("## Lern-Booster");
  r.study_booster.recall_questions.forEach((q, i) => {
    out.push(`${i + 1}. ${q.question}`, `   <details><summary>Lösung</summary>${q.answer}</details>`);
  });
  out.push("", `**10-Minuten-Tipp:** ${r.study_booster.review_tip}`, "");

  out.push(
    `<details><summary>Rausgefiltert (${r.discarded_chatter.length})</summary>`,
    "",
    ...r.discarded_chatter.map((d) => `- _${d.reason}_: ${d.excerpt}`),
    "</details>",
    "",
  );

  if (r.assumptions.length || r.role_detection.notes) {
    out.push(`> Rollen-Erkennung: ${r.role_detection.confidence}. ${r.role_detection.notes}`);
    for (const a of r.assumptions) out.push(`> Annahme: ${a}`);
    out.push("");
  }
  return out.join("\n");
}
