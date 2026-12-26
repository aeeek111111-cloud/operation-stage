/* Belegte Stunden: Form der Daten, Summen und Wörter. Gerechnet und gestempelt wird auf dem Server. */
type Stufe = 'claimed' | 'timer_only' | 'gps_verified' | 'health_sync' | 'partner_verified';
interface BelegteStunde {
  id: string;
  sport: string;
  start: number;
  ende: number | null;
  min: number;
  effort: number | null;
  level: Stufe;
  partner: string | null;
}
interface Zeile { id: string; sport?: string; started_at: string; ended_at?: string | null; minutes?: number; effort?: number | null; level?: string; verification_level?: string; partner_id?: string | null; now?: string }

export const STUFEN: Record<Stufe, string> = {
  claimed: 'nur für dich', timer_only: 'live gestoppt', gps_verified: 'mit GPS', health_sync: 'von der Uhr', partner_verified: 'gemeinsam',
};
export const stundeAus = (r: Zeile): BelegteStunde => ({
  id: String(r.id), sport: String(r.sport || 'other'), start: Date.parse(r.started_at), ende: r.ended_at ? Date.parse(r.ended_at) : null, min: Number(r.minutes) || 0,
  effort: r.effort == null ? null : Number(r.effort), level: ((r.level || r.verification_level) as Stufe) in STUFEN ? ((r.level || r.verification_level) as Stufe) : 'timer_only', partner: r.partner_id || null,
});
/** Differenz zwischen Server- und Handy-Uhr, damit die laufende Zeit stimmt */
/** Der Server schreibt seine Sätze noch mit alten Wörtern. Hier bekommen sie die, die überall sonst in der App stehen. */
const SAETZE: [RegExp, string][] = [
  [/^Dein erster Schlag:/, 'Dein erstes Workout:'], [/^(\d+) von (\d+) Einheiten in vier Wochen warst du/, 'Bei $1 von $2 Workouts in vier Wochen warst du'], [/^(\d+) von (\d+) Einheiten hast du/, '$1 von $2 Workouts hast du'],
  [/^Deine längste Einheit:/, 'Dein längstes Workout:'], [/^Eine Einheit in vier Wochen, (\d+) Minuten, belegt\.$/, 'Ein Workout in vier Wochen: $1 Minuten.'], [/^(\d+) Einheiten in vier Wochen, (.+), alle belegt\.$/, '$1 Workouts in vier Wochen, $2.'],
  [/Uhr: Vor dir war hier niemand\.$/, 'Uhr gehört dir.'], [/\bHybrid\b/g, 'HYROX'],
];
export const satzText = (x: string): string => SAETZE.reduce((y, [a, b]) => y.replace(a, b), x);
/** So lesen ihn andere auf deiner Karte: ohne „du“ und nie mit Tag oder Uhrzeit. '' = dieser Satz bleibt bei dir. Dieselbe Grenze zieht auch der Server (date_card). */
const ANDERE: [RegExp, string][] = [
  [/^(\d+) Tage Pause, und du bist wiedergekommen\.$/, '$1 Tage Pause, dann wieder da.'], [/^(\d+) von (\d+) Einheiten in vier Wochen warst du nicht allein\.$/, '$1 von $2 Workouts in vier Wochen mit anderen.'],
  [/^\d+ Sportarten in vier Wochen: .+$/, '$&'], [/^.+ in dieser Woche, .+ in der davor\.$/, '$&'], [/^(?:Eine|\d+) Einheit(?:en)? in vier Wochen, .+ belegt\.$/, '$&'],
];
/** Als Satz der Woche taugt nur ein Muster: Serie, Häufigkeit, gemeinsam, Rekord. Zeilen über einen einzelnen Termin bleiben weg. */
const EINZELN = [/^Dein erster Schlag:/, /^\S+: \d+ von 10\./, /Vor dir war hier niemand\.$/, /^Eine Einheit in vier Wochen,/];
export const istMuster = (x: string): boolean => !!x && !EINZELN.some((a) => a.test(x));
export const satzAndere = (x: string): string => { const t = ANDERE.find(([a]) => a.test(x)); return t ? satzText(x.replace(t[0], t[1])) : ''; };
export const uhrVersatz = (r: Zeile, jetzt = Date.now()): number => { const n = r.now ? Date.parse(r.now) : Number.NaN; return Number.isFinite(n) ? n - jetzt : 0; };

/** Verständliche Antwort, wenn der Server nein sagt */
export function fehlerText(e: unknown): string {
  const c = String((e as { code?: string } | null)?.code || ''); const m = String((e as Error | null)?.message || '');
  if (c === 'update') return 'Das geht gerade noch nicht. Schau später noch mal rein.';
  if (c === 'netz') return 'Keine Verbindung.';
  if (/too many starts/.test(m)) return 'Heute waren es schon zwölf Starts. Morgen geht es weiter.';
  if (/gender locked|woman locked/.test(m)) return 'Das legst du nur einmal fest.';
  if (/women only/.test(m)) return 'Das gibt es nur für Frauen.';
  if (/not authenticated|jwt/i.test(m)) return 'Du bist nicht mehr angemeldet. Bitte neu anmelden.';
  return m ? `Der Server sagt: ${m.slice(0, 80)}` : 'Das hat gerade nicht geklappt.';
}
/** Minuten je Tag für die letzten n Tage, ältester zuerst */
export function tage(list: readonly { start: number; min: number }[], n = 28, jetzt = Date.now()): number[] {
  const heute = new Date(jetzt); heute.setHours(0, 0, 0, 0); const out = Array.from({ length: n }, () => 0);
  list.forEach((x) => { const d = new Date(x.start); d.setHours(0, 0, 0, 0); const vor = Math.round((heute.getTime() - d.getTime()) / 86400000); if (vor >= 0 && vor < n) out[n - 1 - vor] += x.min; });
  return out;
}
