/* Aus allen Quellen EINE ehrliche Liste: belegte Stunden zuerst, dann Trainings vom Handy, dann das, was du beim Start selbst angetippt hast.
   Überschneidet sich etwas zu mehr als der Hälfte, zählt es nur einmal. */
import type { Einheit } from './taktMath';

type Quelle = 'belegt' | 'training' | 'vorab';
export interface Stunde extends Einheit {
  id: string;
  sport: string;
  quelle: Quelle;
}
interface Roh { id?: string; start?: number; min?: number; minuten?: number; ende?: number | null; sport?: string }
interface Daten { activities?: Roh[]; vorab?: Roh[]; stunden?: Roh[] }

const zahl = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** ab = Mindestdauer. 5 Minuten für alles, was zählt (keine Fehlstarts); 0 für dein persönliches Log */
export function einheitenAus(data: Daten | null | undefined, ab = 5): Stunde[] {
  const out: Stunde[] = [];
  const frei = (start: number, min: number) => !out.some((x) => {
    const teil = Math.min(start + min * 60000, x.start + x.min * 60000) - Math.max(start, x.start);
    return teil > 0 && teil > 0.5 * 60000 * Math.min(min, x.min);
  });
  const nimm = (list: Roh[] | undefined, quelle: Quelle) => (list || []).forEach((r) => {
    if (!r) return; const start = zahl(r.start); const min = Math.min(240, zahl(r.min ?? r.minuten));
    if (start <= 0 || min < Math.max(1, ab) || (quelle === 'belegt' && !r.ende) || !frei(start, min)) return;
    out.push({ id: String(r.id || start), start, min, sport: String(r.sport || 'other'), quelle });
  });
  nimm(data?.stunden, 'belegt'); nimm(data?.activities, 'training'); nimm(data?.vorab, 'vorab');
  return out.sort((a, b) => b.start - a.start);
}

/** Übliche Uhrzeit in Minuten seit Mitternacht (Median der letzten Trainings, auf 15 Minuten gerundet) */
export function ueblicheZeit(list: readonly Stunde[]): number {
  const m = list.filter((x) => x.quelle !== 'vorab').slice(0, 20).map((x) => { const d = new Date(x.start); return d.getHours() * 60 + d.getMinutes(); }).sort((a, b) => a - b);
  return m.length ? Math.round(m[Math.floor(m.length / 2)] / 15) * 15 : 18 * 60;
}
/** Vorschlag für die nächste Stunde: heute zur üblichen Zeit, sonst morgen */
export function vorschlag(list: readonly Stunde[], jetzt = Date.now()): number {
  const min = Math.min(23 * 60, Math.max(5 * 60, ueblicheZeit(list))); const d = new Date(jetzt); d.setHours(0, min, 0, 0);
  if (d.getTime() < jetzt + 45 * 60000) d.setDate(d.getDate() + 1);
  return d.getTime();
}
/** Beim Start angetippte Tage als Einheiten (nur für dich, je eine Stunde) */
export function vorabAus(tage: readonly number[], jetzt = Date.now()): { start: number; min: number }[] {
  return [...tage].sort((a, b) => a - b).map((vor) => { const d = new Date(jetzt); d.setHours(18, 0, 0, 0); d.setDate(d.getDate() - vor); return { start: Math.min(d.getTime(), jetzt - 3600000), min: 60 }; });
}
export const wortVon = (p: { goal?: { type?: string; value?: number; wort?: number } | null } | null | undefined): number => {
  const g = p?.goal; const w = zahl(g?.wort) || (g?.type === 'sessions' ? zahl(g.value) : 0) || 3;
  return Math.min(7, Math.max(2, Math.round(w)));
};
