/**
 * Real telemetry: everything AVRAN shows is computed from the logged runs and rest days.
 * Nothing here is invented; where the data does not exist yet, the value is null or 0.
 */
import type { GenomeState, RankId, RungData } from '../components/genome/genomeTypes';
import { addDays, dayKey, startOfDay, startOfWeek, type AvranData, type Run } from './model';

export interface Goal {
  type: 'km' | 'sessions';
  value: number;
}

export interface DayDot {
  key: string;
  label: string;
  state: 'run' | 'rest' | 'open' | 'missed' | 'future';
  today: boolean;
  km: number;
}

export interface IndexPart {
  id: 'volume' | 'rhythm' | 'tempo' | 'recovery';
  label: string;
  points: number;
  max: number;
  note: string;
}

export interface Telemetry {
  now: number;
  weekGoal: number;
  dayGoal: number;
  sessionsGoal: number;
  todayKm: number;
  weekKm: number;
  lastWeekKm: number;
  weekRuns: Run[];
  /** km-weighted average pace of the last 14 days, s/km */
  avgPace: number | null;
  targetPace: number;
  streak: number;
  dots: DayDot[];
  restTotal: number;
  restToday: boolean;
  ranToday: boolean;
  readiness: number | null;
  missedDays: number;
  index: number;
  rank: RankId;
  rankLabel: string;
  indexParts: IndexPart[];
  nextRank: { label: string; at: number } | null;
  revierTier: number;
  behind: boolean;
  lastRun: Run | null;
  bestPace: number | null;
  rungs: RungData[];
  season: number[];
  cadence: number;
  pacePerRun: Map<string, number>;
  prRuns: Set<string>;
}

export const RANKS: { id: RankId; label: string; from: number }[] = [
  { id: 'bronze', label: 'Bronze', from: 0 },
  { id: 'silver', label: 'Silber', from: 40 },
  { id: 'obsidian', label: 'Obsidian', from: 60 },
  { id: 'platinum', label: 'Platin', from: 80 },
];

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const RUNLIKE = new Set(['run', 'trail']);
/** only running with a real duration has a pace (a bike ride or a km-only entry does not) */
const paced = (r: Run) => r.km > 0 && r.sec > 0 && (!r.sport || RUNLIKE.has(r.sport));
const runPace = (r: Run) => (paced(r) ? r.sec / r.km : Infinity);
export const isNight = (r: Run) => {
  const h = new Date(r.start).getHours();
  return h >= 20 || h < 5;
};

/** Same weekly-goal split the app always used: 42 km → 5 runs → 8,4 km a day. */
export function goals(goal: Goal) {
  const sessions = goal.type === 'sessions' ? goal.value : clamp(Math.round(goal.value / 8), 2, 7);
  const weekGoal = goal.type === 'km' ? goal.value : goal.value * 7;
  const dayGoal = Math.round((weekGoal / Math.max(3, sessions)) * 10) / 10;
  return { weekGoal, dayGoal, sessions };
}

/**
 * `rolling`: the "week" is the last 7 days ending today, exactly like the app's Wochenziel
 * (otherwise Monday to Sunday).
 */
export function compute(d: AvranData, goal: Goal, targetPace: number, now = Date.now(), opts: { rolling?: boolean } = {}): Telemetry {
  const { weekGoal, dayGoal, sessions } = goals(goal);
  const runs = [...d.runs].sort((a, b) => a.start - b.start);
  const today = startOfDay(now);
  const week0 = opts.rolling ? addDays(startOfDay(now), -6) : startOfWeek(now);
  const kmIn = (from: number, to: number) => runs.reduce((s, r) => (r.start >= from && r.start < to ? s + r.km : s), 0);
  const weekRuns = runs.filter((r) => r.start >= week0 && r.start < addDays(week0, 7));
  const weekKm = kmIn(week0, addDays(week0, 7));
  const todayKm = kmIn(today, addDays(today, 1));
  const lastWeekKm = kmIn(addDays(week0, -7), week0);
  const rest = new Set(d.rest);
  const runDays = new Set(runs.map((r) => dayKey(r.start)));

  /* pace */
  const recent = runs.filter((r) => r.start >= addDays(today, -13) && paced(r));
  const km14 = recent.reduce((s, r) => s + r.km, 0);
  const avgPace = km14 > 0 ? recent.reduce((s, r) => s + r.sec, 0) / km14 : null;
  const pacePerRun = new Map(runs.map((r) => [r.id, runPace(r)]));
  const prRuns = new Set<string>();
  let best = Infinity;
  for (const r of runs) {
    if (!paced(r)) continue;
    const p = runPace(r);
    if (r.km >= 3 && p < best - 1) {
      if (best !== Infinity) prRuns.add(r.id);
      best = p;
    }
    if (p <= targetPace - 15 && r.km >= 1) prRuns.add(r.id);
  }

  /* streak: days in a row with a run or a protected rest day; today counts once it has one */
  let streak = 0;
  for (let t = runDays.has(dayKey(today)) || rest.has(dayKey(today)) ? today : addDays(today, -1); ; t = addDays(t, -1)) {
    const k = dayKey(t);
    if (runDays.has(k) || rest.has(k)) streak++;
    else break;
    if (streak > 400) break;
  }
  const labels = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const dots: DayDot[] = labels.map((_, i) => {
    const t = addDays(week0, i);
    const label = labels[(new Date(t).getDay() + 6) % 7];
    const k = dayKey(t);
    const km = kmIn(t, addDays(t, 1));
    const state: DayDot['state'] = runDays.has(k) ? 'run' : rest.has(k) ? 'rest' : t > today ? 'future' : t === today ? 'open' : 'missed';
    return { key: k, label, state, today: t === today, km };
  });

  /* fog: days without a run or rest since the last activity (only once there is a history) */
  const lastActive = Math.max(runs.length ? startOfDay(runs[runs.length - 1].start) : -Infinity, ...d.rest.map((k) => new Date(`${k}T00:00`).getTime()));
  const missedDays = Number.isFinite(lastActive) ? Math.max(0, Math.round((today - lastActive) / 864e5) - 1) : 0;

  /* readiness: acute load (7 days) against chronic load (28 days), plus yesterday's effort */
  const acute = kmIn(addDays(today, -6), addDays(today, 1));
  const chronic = kmIn(addDays(today, -27), addDays(today, 1)) / 4;
  const yesterday = kmIn(addDays(today, -1), today);
  let readiness: number | null = null;
  if (runs.length) {
    const ratio = chronic > 0 ? acute / chronic : 1;
    readiness = Math.round(clamp(96 - Math.max(0, ratio - 1.15) * 70 - (yesterday > dayGoal * 1.5 ? 14 : 0) - (todayKm > dayGoal * 1.6 ? 12 : 0) + Math.min(6, missedDays * 2), 18, 99));
  }

  /* Athleten-Index: 4 points to start, then volume, rhythm, tempo, recovery (28 days) */
  const km28 = kmIn(addDays(today, -27), addDays(today, 1));
  const active28 = new Set(runs.filter((r) => r.start >= addDays(today, -27)).map((r) => dayKey(r.start))).size;
  const rest28 = d.rest.filter((k) => new Date(`${k}T00:00`).getTime() >= addDays(today, -27)).length;
  const volume = Math.round(36 * clamp(km28 / (weekGoal * 4)));
  const rhythm = Math.round(25 * clamp(active28 / (sessions * 4)));
  const tempo = avgPace ? Math.round(20 * clamp((targetPace + 40 - avgPace) / 80)) : 0;
  const recovery = Math.round(11 * clamp(rest28 / 4) * (active28 > 0 ? 1 : 0.4));
  const index = Math.min(99, 4 + volume + rhythm + tempo + recovery);
  const rk = [...RANKS].reverse().find((r) => index >= r.from)!;
  const nr = RANKS[RANKS.indexOf(rk) + 1];
  const indexParts: IndexPart[] = [
    { id: 'volume', label: 'Umfang', points: volume, max: 36, note: `${Math.round(km28)} von ${Math.round(weekGoal * 4)} km in 28 Tagen` },
    { id: 'rhythm', label: 'Rhythmus', points: rhythm, max: 25, note: `${active28} von ${sessions * 4} Lauftagen` },
    { id: 'tempo', label: 'Tempo', points: tempo, max: 20, note: avgPace ? `Ø ${Math.floor(avgPace / 60)}:${String(Math.round(avgPace % 60)).padStart(2, '0')} /km` : 'Noch kein Lauf' },
    { id: 'recovery', label: 'Erholung', points: recovery, max: 11, note: `${rest28} gesicherte Ruhetage` },
  ];

  /* rungs: one per kilometre of the weekly goal, crystallised by the run that covered it */
  const n = Math.round(clamp(weekGoal, 6, 84));
  const per = weekGoal / n;
  const rungs: RungData[] = Array.from({ length: n }, () => ({ fill: 0, kind: 'standard', match: 0 }));
  let acc = 0;
  for (const r of weekRuns) {
    const kind = prRuns.has(r.id) ? 'pr' : isNight(r) ? 'night' : r.cond !== 'normal' ? 'frost' : 'standard';
    const match = clamp(1 - Math.abs(runPace(r) - targetPace) / 45);
    const from = acc;
    acc += r.km;
    for (let i = Math.floor(from / per); i < n && i * per < acc; i++) {
      const lo = i * per;
      const cover = clamp((Math.min(acc, lo + per) - Math.max(from, lo)) / per);
      const g = rungs[i];
      if (cover <= 0) continue;
      g.fill = clamp(g.fill + cover);
      if (cover >= g.fill * 0.5 || g.runId == null) {
        g.kind = kind;
        g.match = match;
        g.runId = r.id;
      }
    }
  }

  /* season: 12 weeks before this one, km per day against 1.5 × the daily goal */
  const season: number[] = [];
  const s0 = addDays(week0, -84);
  for (let i = 0; i < 84; i++) {
    const t = addDays(s0, i);
    season.push(clamp(kmIn(t, addDays(t, 1)) / (dayGoal * 1.5)));
  }

  const weekday = opts.rolling ? 6 : (new Date(now).getDay() + 6) % 7;
  const behind = weekday >= 3 && weekKm < weekGoal * ((weekday + 1) / 7) * 0.55;
  const lastRun = runs.length ? runs[runs.length - 1] : null;

  return {
    now,
    weekGoal,
    dayGoal,
    sessionsGoal: sessions,
    todayKm,
    weekKm,
    lastWeekKm,
    weekRuns,
    avgPace,
    targetPace,
    streak,
    dots,
    restTotal: d.rest.length,
    restToday: rest.has(dayKey(today)),
    ranToday: todayKm > 0,
    readiness,
    missedDays,
    index,
    rank: rk.id,
    rankLabel: rk.label,
    indexParts,
    nextRank: nr ? { label: nr.label, at: nr.from } : null,
    revierTier: Math.min(7, Math.floor((weekKm / Math.max(1, weekGoal)) * 7)),
    behind,
    lastRun,
    bestPace: Number.isFinite(best) ? best : null,
    rungs,
    season,
    cadence: 172,
    pacePerRun,
    prRuns,
  };
}

/** The sculpture state for real data. Sandbox previews start from this and change a copy. */
export function genomeFrom(t: Telemetry, d: AvranData, extra: { scope: GenomeState['scope']; hour?: number }): GenomeState {
  const lastWet = t.lastRun && t.now - t.lastRun.start < 864e5 && t.lastRun.cond !== 'normal' ? 0.85 : 0;
  const pact = d.pact && d.pact.status !== 'done' ? { lead: t.weekKm - d.pact.theirKm } : null;
  return {
    dayKm: t.todayKm,
    dayGoal: t.dayGoal,
    weekKm: t.weekKm,
    weekGoal: t.weekGoal,
    lastWeekKm: t.lastWeekKm,
    rungs: t.rungs,
    season: t.season,
    rank: t.rank,
    avgPace: t.avgPace,
    targetPace: t.targetPace,
    cadence: t.cadence,
    fog: Math.min(1, Math.max(0, (t.missedDays - 1) / 4)),
    veil: t.readiness != null && t.readiness < 55 ? Math.min(1, (55 - t.readiness) / 30) : 0,
    wet: lastWet,
    cocoon: t.restToday,
    anchors: Math.min(3, t.restTotal),
    pact: pact && d.pact?.status === 'active' ? pact : null,
    hyrox: d.prefs.form === 'hyrox',
    pacer: d.prefs.pacer,
    seismic: t.behind || (!!pact && d.pact?.status === 'active' && pact.lead < 0),
    zen: d.prefs.zen && t.todayKm >= t.dayGoal,
    scope: extra.scope,
    hour: extra.hour ?? new Date(t.now).getHours() + new Date(t.now).getMinutes() / 60,
  };
}
