import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";

export const ExcuseDraftSchema = z.object({
  date: z.string(),
  to: z.string(),
  subject: z.string(),
  body: z.string(),
  status: z.enum(["draft", "sent", "discarded"]),
  reason: z.enum(["no_checkin", "sick_button"]),
  createdAt: z.string(),
  decidedAt: z.string().optional(),
  messageId: z.string().optional(),
});
export type ExcuseDraft = z.infer<typeof ExcuseDraftSchema>;

const DayStateSchema = z.object({
  checkinAt: z.string().optional(),
  checkinSource: z.string().optional(),
  warnedAt: z.string().optional(),
  excuse: ExcuseDraftSchema.optional(),
});
export type DayState = z.infer<typeof DayStateSchema>;

const StateSchema = z.object({
  /** Master-Autopilot: aus = Wächter macht gar nichts. */
  autopilot: z.boolean().default(true),
  /** Pausiert bis einschließlich dieses Datums (Ferien-Switch). */
  pausedUntil: z.string().optional(),
  days: z.record(z.string(), DayStateSchema).default({}),
  usedActionNonces: z.record(z.string(), z.number()).default({}),
});
export type State = z.infer<typeof StateSchema>;

/** Sehr kleiner, atomar schreibender JSON-Speicher. Später durch Supabase ersetzbar. */
export class Store {
  private state: State = StateSchema.parse({});
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly file: string) {}

  async load(): Promise<void> {
    try {
      const raw = await readFile(this.file, "utf8");
      this.state = StateSchema.parse(JSON.parse(raw));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
      this.state = StateSchema.parse({});
    }
  }

  get(): State {
    return structuredClone(this.state);
  }

  day(date: string): DayState {
    return structuredClone(this.state.days[date] ?? {});
  }

  /** Serialisierte Änderung + Persistenz, damit parallele Requests sich nicht überschreiben. */
  update<T>(fn: (s: State) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const draft = structuredClone(this.state);
      const result = fn(draft);
      this.pruneOld(draft);
      await this.persist(draft);
      this.state = draft;
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  updateDay<T>(date: string, fn: (d: DayState) => T): Promise<T> {
    return this.update((s) => {
      const d = (s.days[date] ??= {});
      return fn(d);
    });
  }

  private pruneOld(s: State): void {
    const dates = Object.keys(s.days).sort();
    for (const d of dates.slice(0, Math.max(0, dates.length - 60))) delete s.days[d];
    const now = Date.now();
    for (const [n, exp] of Object.entries(s.usedActionNonces)) if (exp < now) delete s.usedActionNonces[n];
  }

  private async persist(s: State): Promise<void> {
    await mkdir(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, JSON.stringify(s, null, 2), "utf8");
    await rename(tmp, this.file);
  }
}
