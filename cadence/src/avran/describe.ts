import type { LoupeInfo } from '../components/genome/LivingGenomeCanvas';
import { isNight, type Telemetry } from './telemetry';
import { km1, pace, WEEKDAYS, type AvranData } from './model';

const COND: Record<string, string> = { normal: 'trocken', rain: 'Regen', cold: 'Kälte' };

/** Micro-etched caption of one rung: which run built it, at what pace, in which conditions. */
export function describeRung(i: number, t: Telemetry, d: AvranData): LoupeInfo {
  const n = t.rungs.length;
  const per = t.weekGoal / n;
  const from = i * per;
  const g = t.rungs[i];
  const title = `km ${km1(from + per).replace(',0', '')} von ${km1(t.weekGoal).replace(',0', '')}`;
  if (!g || g.fill <= 0 || !g.runId) return { title, lines: ['Noch offen', 'Frostige Perle · wartet auf deinen Lauf'] };
  const r = d.runs.find((x) => x.id === g.runId);
  if (!r) return { title, lines: ['Gelaufen'] };
  const when = new Date(r.start);
  const wd = WEEKDAYS[(when.getDay() + 6) % 7];
  const grit = t.prRuns.has(r.id) ? 'Rekord · Champagner-Mutation' : isNight(r) ? 'Nachtlauf · Obsidian' : r.cond !== 'normal' ? `${COND[r.cond]} · Frost-Kristall` : 'Matcha-Kristall';
  return {
    title,
    lines: [
      `${pace(t.pacePerRun.get(r.id) ?? null)} /km · ${r.zone ? `Zone ${r.zone}` : 'Zone –'}`,
      grit,
      `${wd} ${when.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} · ${km1(r.km)} km${g.fill < 1 ? ` · ${Math.round(g.fill * 100)} %` : ''}`,
    ],
  };
}

/** Raw numbers under the melted glass. */
export function meltInfo(t: Telemetry): LoupeInfo {
  const r = t.lastRun;
  return {
    title: 'Telemetrie',
    lines: [
      `Pace ${pace(t.avgPace)} /km`,
      `HF-Zone ${r?.zone ? r.zone : '–'}`,
      `Bereitschaft ${t.readiness != null ? `${t.readiness} %` : '–'}`,
    ],
  };
}
