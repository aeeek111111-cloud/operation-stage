/** Zeit-Hilfen, alles bezogen auf eine feste Zeitzone (Standard Europe/Berlin). */

export interface LocalParts {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  weekday: number; // 1=Mo ... 7=So
}

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function localParts(now: Date, timeZone: string): LocalParts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(now)) p[part.type] = part.value;
  const weekday = WEEKDAYS[p.weekday ?? ""];
  if (!weekday) throw new Error(`Unbekannter Wochentag: ${p.weekday}`);
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, weekday };
}

/** Datum (YYYY-MM-DD) + n Tage, rein kalendarisch. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(date: string): number {
  const d = new Date(`${date}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

/** HH:MM minus Minuten (bleibt innerhalb desselben Tages, mindestens 00:00). */
export function minusMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  const total = Math.max(0, h * 60 + m - minutes);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const GERMAN_HOURS = [
  "zwölf", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf",
];

/** "06:15" -> "Viertel nach sechs" (für menschliche Push-Texte). */
export function spokenTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  const hour = (x: number) => GERMAN_HOURS[x % 12] ?? String(x);
  if (m === 0) return `${hour(h) === "eins" ? "ein" : hour(h)} Uhr`;
  if (m === 15) return `Viertel nach ${hour(h)}`;
  if (m === 30) return `halb ${hour(h + 1)}`;
  if (m === 45) return `Viertel vor ${hour(h + 1)}`;
  return hhmm;
}

export function germanDate(date: string): string {
  const [y, mo, d] = date.split("-");
  return `${d}.${mo}.${y}`;
}
