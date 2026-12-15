import { z } from "zod";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format HH:MM erwartet");
const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export interface HolidayRange {
  from: string;
  to: string;
}

function parseHolidays(raw: string): HolidayRange[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const [from, rawTo] = part.split("..").map((s) => s.trim());
      const to = rawTo ?? from;
      if (!from || !to || !isoDate.test(from) || !isoDate.test(to)) {
        throw new Error(`Ungültiger HOLIDAYS-Eintrag: "${part}" (erwartet YYYY-MM-DD oder YYYY-MM-DD..YYYY-MM-DD)`);
      }
      return { from, to };
    });
}

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8787),
  PUBLIC_BASE_URL: z.string().url().transform((u) => u.replace(/\/+$/, "")),
  API_SECRET_TOKEN: z.string().min(16, "API_SECRET_TOKEN muss mindestens 16 Zeichen haben"),
  ACTION_SECRET: z.string().min(16, "ACTION_SECRET muss mindestens 16 Zeichen haben"),
  STATE_FILE: z.string().default("./data/state.json"),

  NTFY_URL: z.string().url().default("https://ntfy.sh").transform((u) => u.replace(/\/+$/, "")),
  NTFY_TOPIC: z.string().min(1),
  NTFY_TOKEN: optionalString,

  TIMEZONE: z.string().default("Europe/Berlin"),
  SCHOOL_DAYS: z
    .string()
    .default("1,2,3,4,5")
    .transform((s) => s.split(",").map((d) => Number(d.trim())))
    .pipe(z.array(z.number().int().min(1).max(7)).min(1)),
  WARN_TIME: hhmm.default("07:40"),
  EXCUSE_TIME: hhmm.default("07:50"),
  EVENING_BRIEFING_TIME: hhmm.default("21:00"),
  ALARM_LEAD_MINUTES: z.coerce.number().int().min(0).max(600).default(60),
  HOLIDAYS: z.string().default("").transform(parseHolidays),
  /** NW = gesetzliche Feiertage NRW automatisch berücksichtigen; "none" = aus */
  PUBLIC_HOLIDAYS: z.enum(["NW", "none"]).default("NW"),
  /** auto = 07:50 sendet selbst; approve = nur Entwurf + Freigabe per Push */
  EXCUSE_MODE: z.enum(["auto", "approve"]).default("auto"),

  CALENDAR_ICS_URL: optionalString,

  STUDENT_NAME: z.string().min(1),
  SCHOOL_EMAIL: z.string().email(),
  CLASS_NAME: optionalString,
  GMAIL_USER: z.string().email(),
  GMAIL_APP_PASSWORD: optionalString,
});

export type Config = z.infer<typeof EnvSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Konfiguration ungültig:\n${msg}`);
  }
  const cfg = parsed.data;
  if (cfg.WARN_TIME >= cfg.EXCUSE_TIME) {
    throw new Error("WARN_TIME muss vor EXCUSE_TIME liegen");
  }
  return cfg;
}
