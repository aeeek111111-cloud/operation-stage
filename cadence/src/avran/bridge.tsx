/**
 * AVRAN bridge: turns the app's real records (activities, rest pulses, Athleten-Index, pacts,
 * Revier-Wache) into the plain data the Living Genome reads. Nothing here writes to the backend.
 * The only local extras are display preferences and the optional rain/cold tag of a run, both on
 * this device under the app's own `cadence.v2.` prefix (so "Lokalen Cache zurücksetzen" clears them).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { defaultPrefs, type AvranData, type AvranPrefs, type Condition, type Run } from './model';
import { compute, genomeFrom, type Telemetry } from './telemetry';
import type { GenomeState, RankId, Scope } from '../components/genome/genomeTypes';
import { ui } from './ui';

export interface AppPact {
  id: string;
  vs: string;
  stake: string;
  pending: boolean;
  /** km | sessions | steps … */
  type: string;
  target: number;
  mine: number;
  theirs: number;
}

export interface AvranInput {
  /** the app context (uid, profile, data, training, notify, tab, hk …) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Sheet: ComponentType<any>;
  index: { score: number; tier: string; label: string; pillars?: { vol: number; consistency: number; performance: number; intensity: number }; strength30?: number } | null;
  pact: AppPact | null;
  revier: { held: number; fading: number } | null;
  /** opens the real live session (GPS, Reviere, Cloud) */
  startLive: () => void;
}

export interface AvranValue extends AvranInput {
  data: AvranData;
  t: Telemetry;
  now: number;
  rank: RankId;
  setPrefs(patch: Partial<AvranPrefs>): void;
  setCond(runId: string, c: Condition): void;
  /** genome state for real data, with the app's rank, pact and Revier applied */
  genome(t: Telemetry, d: AvranData, scope: Scope): GenomeState;
  /** telemetry for any (preview) data set, with the same goal, pace and app overrides */
  tel(d: AvranData, at?: number): Telemetry;
  /** the app's own activity record behind a run id (for the workout sheet) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  actOf(runId: string): any;
}

const Ctx = createContext<AvranValue | null>(null);
export const useAvran = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('AVRAN bridge missing');
  return v;
};
export const useAvranMaybe = () => useContext(Ctx);

const TIER_RANK: Record<string, RankId> = { bronze: 'bronze', silber: 'silver', gold: 'gold', platin: 'platinum', titan: 'titan', obsidian: 'obsidian', apex: 'apex' };
const key = (uid: string | null | undefined, what: string) => `cadence.v2.avran.${what}.${uid || 'local'}`;
const read = <T,>(k: string, d: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || 'null');
    return v && typeof v === 'object' ? (v as T) : d;
  } catch {
    return d;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* private mode: keeps working for this visit */
  }
};
export const readRestDays = (uid: string | null | undefined): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(`cadence.v2.restpulse.${uid || 'local'}`) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)) : [];
  } catch {
    return [];
  }
};

/** Re-renders once a minute so the day and the week roll over without a reload. */
function useMinute() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const runsFrom = (acts: any[] | undefined, conds: Record<string, Condition>, hk: any, now: number): Run[] => {
  const out: Run[] = [];
  const perDay = new Map<string, number>();
  for (const a of Array.isArray(acts) ? acts : []) {
    const start = +a?.start;
    const km = +a?.km;
    if (!Number.isFinite(start) || !(km > 0) || start > now + 60_000) continue;
    const id = String(a.id ?? a.extId ?? a.ext_id ?? start);
    out.push({
      id,
      start,
      km,
      sec: Math.max(0, +a.min || 0) * 60,
      cond: conds[id] ?? 'normal',
      zone: null,
      source: a.source === 'gps' ? 'live' : 'manual',
      sport: typeof a.sport === 'string' ? a.sport : 'run',
      via: typeof a.source === 'string' ? a.source : 'manual',
    });
    const d = new Date(start);
    const k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    perDay.set(k, (perDay.get(k) ?? 0) + km);
  }
  /* Apple Health: where its daily distance is larger, the difference counts too (same rule as the app) */
  const days: number[] = hk && Array.isArray(hk.days) ? hk.days.slice(-7) : [];
  days.forEach((v, j) => {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (days.length - 1 - j));
    const k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const extra = +v - (perDay.get(k) ?? 0);
    if (extra > 0.05) out.push({ id: `hk_${k}`, start: Math.min(d.getTime(), now), km: extra, sec: 0, cond: 'normal', zone: null, source: 'manual', sport: 'walk', via: 'health' });
  });
  return out.sort((a, b) => a.start - b.start);
};

export function AvranProvider({ input, children }: { input: AvranInput; children: ReactNode }) {
  const { app } = input;
  const uid: string | null = app?.uid ?? null;
  const now = useMinute();
  const [prefs, setPrefsState] = useState<AvranPrefs>(() => ({ ...defaultPrefs(), ...read(key(uid, 'prefs'), {}) }));
  const [conds, setConds] = useState<Record<string, Condition>>(() => read(key(uid, 'cond'), {}));
  const [rest, setRest] = useState<string[]>(() => readRestDays(uid));

  useEffect(() => {
    setPrefsState({ ...defaultPrefs(), ...read(key(uid, 'prefs'), {}) });
    setConds(read(key(uid, 'cond'), {}));
    setRest(readRestDays(uid));
  }, [uid]);
  /* the rest pulse lives in DayPulseCard; it announces every change */
  useEffect(() => {
    const on = () => setRest(readRestDays(uid));
    window.addEventListener('avran:rest', on);
    return () => window.removeEventListener('avran:rest', on);
  }, [uid]);

  const acts = app?.data?.activities;
  const hk = app?.hk;
  const runs = useMemo(() => runsFrom(acts, conds, hk, now), [acts, conds, hk, now]);
  const data: AvranData = useMemo(() => ({ runs, rest, pact: null, prefs }), [runs, rest, prefs]);
  const gType: 'km' | 'sessions' = app?.profile?.goal?.type === 'sessions' ? 'sessions' : 'km';
  const gVal = +app?.profile?.goal?.value > 0 ? +app.profile.goal.value : 0;
  const goal = useMemo(() => (gVal > 0 ? { type: gType, value: gVal } : { type: 'km' as const, value: 20 }), [gType, gVal]);
  const target = +app?.profile?.pace > 0 ? +app.profile.pace : 330;
  const rank: RankId = TIER_RANK[input.index?.tier ?? 'bronze'] ?? 'bronze';
  const tel = useCallback(
    (d: AvranData, at = Date.now()) => {
      const x = compute(d, goal, target, at, { rolling: true });
      if (input.index) {
        x.index = input.index.score;
        x.rank = rank;
        x.rankLabel = input.index.label;
      }
      if (input.revier) x.behind = input.revier.fading > 0;
      return x;
    },
    [goal, target, input.index, input.revier, rank],
  );
  const t = useMemo(() => tel(data, now), [tel, data, now]);
  const actOf = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (runId: string) => (Array.isArray(acts) ? acts.find((a: any) => String(a?.id ?? a?.extId ?? a?.ext_id ?? a?.start) === runId) : null) ?? null,
    [acts],
  );

  /* a run the athlete just saved (live, nachgetragen, GPX) falls into the torus in the forge */
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ ids: string[]; km: number }>).detail;
      if (d && Array.isArray(d.ids) && d.ids.length && d.km > 0) ui.set({ forge: { runIds: d.ids.map(String), km: d.km } });
    };
    window.addEventListener('avran:forge', on);
    return () => window.removeEventListener('avran:forge', on);
  }, []);

  const setPrefs = useCallback(
    (patch: Partial<AvranPrefs>) =>
      setPrefsState((p) => {
        const n = { ...p, ...patch };
        write(key(uid, 'prefs'), n);
        return n;
      }),
    [uid],
  );
  const setCond = useCallback(
    (runId: string, c: Condition) =>
      setConds((m) => {
        const n = { ...m, [runId]: c };
        if (c === 'normal') delete n[runId];
        const ks = Object.keys(n);
        if (ks.length > 300) ks.slice(0, ks.length - 300).forEach((k) => delete n[k]);
        write(key(uid, 'cond'), n);
        return n;
      }),
    [uid],
  );

  const pact = input.pact;
  const fading = input.revier?.fading ?? 0;
  const genome = useCallback(
    (tt: Telemetry, d: AvranData, scope: Scope) => {
      const g = genomeFrom(tt, d, { scope });
      g.rank = rank;
      g.pact = pact && !pact.pending ? { lead: pact.mine - pact.theirs || 0.001 } : null;
      g.seismic = input.revier ? fading > 0 : g.seismic;
      return g;
    },
    [rank, pact, fading, input.revier],
  );

  const value = useMemo<AvranValue>(() => ({ ...input, data, t, now, rank, setPrefs, setCond, genome, tel, actOf }), [input, data, t, now, rank, setPrefs, setCond, genome, tel, actOf]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ----------------------------------------------------- live-session gate -- */

let pendingStart: (() => void) | null = null;
/** "Training starten" everywhere: the breath gate first if the athlete keeps the ritual. */
export function gateLive(uid: string | null | undefined, start: () => void) {
  const prefs = { ...defaultPrefs(), ...read<Partial<AvranPrefs>>(key(uid, 'prefs'), {}) };
  if (!prefs.ritual) return start();
  pendingStart = start;
  ui.set({ breath: true });
}
export function takeStart() {
  const f = pendingStart;
  pendingStart = null;
  return f;
}
