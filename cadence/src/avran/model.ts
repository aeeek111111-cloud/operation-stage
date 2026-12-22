/**
 * AVRAN training data. Lives in the app's existing per-account store (`data.avran`), so it is
 * saved, restored and switched with the account exactly like chats and sessions.
 */
export type Condition = 'normal' | 'rain' | 'cold';

export interface Run {
  id: string;
  /** start, ms since epoch */
  start: number;
  km: number;
  /** moving time in seconds */
  sec: number;
  cond: Condition;
  /** heart-rate zone 1…5, if the athlete entered it */
  zone: number | null;
  source: 'live' | 'manual';
  /** the app's sport id (run, trail, bike …) and a readable source label */
  sport?: string;
  via?: string;
}

export interface Pact {
  id: string;
  opponent: string;
  stake: string;
  /** waiting = invitation sent, active = both run, done = week closed */
  status: 'waiting' | 'active' | 'done';
  createdAt: number;
  /** the opponent's kilometres this week, entered by hand */
  theirKm: number;
  goalKm: number;
  weekKey: string;
}

export interface AvranPrefs {
  form: 'helix' | 'hyrox';
  pacer: boolean;
  zen: boolean;
  sound: boolean;
  ritual: boolean;
}

export interface AvranData {
  runs: Run[];
  /** protected rest days, as local day keys YYYY-MM-DD */
  rest: string[];
  pact: Pact | null;
  prefs: AvranPrefs;
}

export const defaultPrefs = (): AvranPrefs => ({ form: 'helix', pacer: false, zen: false, sound: false, ritual: false });

export const emptyAvran = (): AvranData => ({
  runs: [],
  rest: [],
  pact: null,
  prefs: defaultPrefs(),
});

/** Older or partial records are completed field by field, never replaced. */
export function normalize(raw: unknown): AvranData {
  const base = emptyAvran();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AvranData>;
  return {
    runs: Array.isArray(r.runs) ? r.runs.filter((x) => x && Number.isFinite(x.km) && x.km > 0) : [],
    rest: Array.isArray(r.rest) ? r.rest.filter((x) => typeof x === 'string') : [],
    pact: r.pact && typeof r.pact === 'object' ? (r.pact as Pact) : null,
    prefs: { ...defaultPrefs(), ...(r.prefs ?? {}) },
  };
}

/* ------------------------------------------------------------- calendar -- */

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (t: number | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
/** Monday 00:00 of the week that contains t. */
export const startOfWeek = (t: number) => {
  const d = new Date(startOfDay(t));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
};
export const addDays = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
};
export function weekKey(t: number) {
  const d = new Date(startOfWeek(t));
  d.setDate(d.getDate() + 3);
  const jan4 = new Date(d.getFullYear(), 0, 4);
  const week = 1 + Math.round(((d.getTime() - startOfWeek(jan4.getTime())) / 864e5 - 3) / 7);
  return `${d.getFullYear()}-W${pad(week)}`;
}
export const weekNumber = (t: number) => Number(weekKey(t).slice(-2));

export const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/* ------------------------------------------------------------- formats -- */

export const km1 = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const pace = (sec: number | null) => {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '—';
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
};
export const clock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};
export const days = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const;
export const WEEKDAYS_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'] as const;
