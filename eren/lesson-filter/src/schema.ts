import { z } from "zod";

/** ISO-Datum YYYY-MM-DD */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum muss YYYY-MM-DD sein");

export const BlueprintItem = z.object({
  type: z.enum(["definition", "formel", "regel", "schema", "zusammenhang", "beispiel"]),
  title: z.string().min(1),
  content: z.string().min(1),
  /** Nur bei type "schema": Schritt-für-Schritt */
  steps: z.array(z.string().min(1)).default([]),
});

export const ExamAlert = z.object({
  topic: z.string().min(1),
  /** Möglichst wörtliches Zitat des Lehrers aus dem Text */
  quote: z.string().min(1),
  /** "explizit" = Lehrer sagt es direkt, "implizit" = starker Hinweis (Wiederholung, "Fehlerquelle") */
  strength: z.enum(["explizit", "implizit"]),
  why: z.string().min(1),
});

export const Task = z.object({
  title: z.string().min(1),
  kind: z.enum(["hausaufgabe", "klausur", "test", "abgabe", "material", "sonstiges"]),
  subject: z.string().nullable(),
  /** Aufgelöstes Fälligkeitsdatum, null wenn unklar */
  due_date: isoDate.nullable(),
  /** Originalformulierung, z. B. "bis Donnerstag" */
  due_text: z.string().nullable(),
  priority: z.enum(["niedrig", "mittel", "hoch"]),
  details: z.string().default(""),
});

export const ClarifiedQuestion = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
});

export const RecallQuestion = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
});

export const DiscardedChatter = z.object({
  excerpt: z.string().min(1),
  reason: z.enum(["nebengespräch", "off_topic", "störung", "organisatorisch", "rauschen", "sonstiges"]),
});

export const LessonResult = z.object({
  subject: z.string().nullable(),
  topic: z.string().min(1),
  /** Wie sicher die Lehrer-/Schüler-Zuordnung im Text war */
  role_detection: z.object({
    confidence: z.enum(["niedrig", "mittel", "hoch"]),
    notes: z.string().default(""),
  }),
  summary: z.array(z.string().min(1)).min(1).max(5),
  blueprint: z.array(BlueprintItem),
  exam_alerts: z.array(ExamAlert),
  tasks: z.array(Task),
  clarified_questions: z.array(ClarifiedQuestion),
  study_booster: z.object({
    recall_questions: z.array(RecallQuestion).min(1).max(5),
    review_tip: z.string().min(1),
  }),
  discarded_chatter: z.array(DiscardedChatter),
  /** Was das Modell geraten hat (z. B. Datum aufgelöst, Sprecher unklar) */
  assumptions: z.array(z.string()),
});

export type LessonResult = z.infer<typeof LessonResult>;
export type Task = z.infer<typeof Task>;
