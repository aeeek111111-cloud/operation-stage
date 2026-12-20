import type { RungKind } from './genomeGeometry';
import type { RankId } from './genomeMaterials';

export type { RungKind, RankId };
export type Scope = 'day' | 'week' | 'season';

/** One kilometre of the week. */
export interface RungData {
  /** 0…1, how much of this kilometre is done */
  fill: number;
  kind: RungKind;
  /** 0…1, how closely the pace matched the target */
  match: number;
  runId?: string;
}

/** Everything the sculpture needs to know. Plain data: real telemetry or a sandbox preview. */
export interface GenomeState {
  dayKm: number;
  dayGoal: number;
  weekKm: number;
  weekGoal: number;
  lastWeekKm: number;
  rungs: RungData[];
  /** 84 values 0…1 (12 past weeks × 7 days, oldest first) */
  season: number[];
  rank: RankId;
  /** seconds per km, null = no run yet */
  avgPace: number | null;
  targetPace: number;
  /** steps per minute, drives the synapse pulses */
  cadence: number;
  fog: number;
  veil: number;
  wet: number;
  cocoon: boolean;
  anchors: number;
  pact: { lead: number } | null;
  hyrox: boolean;
  pacer: boolean;
  seismic: boolean;
  zen: boolean;
  scope: Scope;
  hour: number;
}

export interface GenomeEvents {
  onTap?: () => void;
  onLoupe?: (rung: number, x: number, y: number) => void;
  onMelt?: (at: { x: number; y: number } | null) => void;
  onScopeStep?: (dir: 1 | -1) => void;
  onGrab?: (grabbing: boolean) => void;
}
