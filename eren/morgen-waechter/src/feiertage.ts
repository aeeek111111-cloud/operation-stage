/** Gesetzliche Feiertage NRW (nur solche, die auf einen Wochentag fallen können), für jedes Jahr berechnet. */

function easterSunday(year: number): Date {
  // Anonymer gregorianischer Algorithmus
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const plus = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

export function publicHolidaysNW(year: number): Map<string, string> {
  const easter = easterSunday(year);
  return new Map([
    [`${year}-01-01`, "Neujahr"],
    [iso(plus(easter, -2)), "Karfreitag"],
    [iso(plus(easter, 1)), "Ostermontag"],
    [`${year}-05-01`, "Tag der Arbeit"],
    [iso(plus(easter, 39)), "Christi Himmelfahrt"],
    [iso(plus(easter, 50)), "Pfingstmontag"],
    [iso(plus(easter, 60)), "Fronleichnam"],
    [`${year}-10-03`, "Tag der Deutschen Einheit"],
    [`${year}-11-01`, "Allerheiligen"],
    [`${year}-12-25`, "1. Weihnachtstag"],
    [`${year}-12-26`, "2. Weihnachtstag"],
  ]);
}

export function isPublicHolidayNW(date: string): string | undefined {
  return publicHolidaysNW(Number(date.slice(0, 4))).get(date);
}
