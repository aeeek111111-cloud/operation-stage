/**
 * Small UI store for things several screens share: which AVRAN sheet is open, the scope of the
 * sculpture, and a pending bead drop after a run was saved.
 */
import { useSyncExternalStore } from 'react';
import type { Scope } from '../components/genome/genomeTypes';

export interface UIState {
  /** the deep-inspect studio */
  inspect: boolean;
  /** the 4-4-4-4 breath gate before a live session */
  breath: boolean;
  homeScope: Scope;
  /** a run was just saved: let its kilometres fall into the torus */
  drop: { km: number; key: number } | null;
  /** the forge card after a finished run */
  forge: { runIds: string[]; km: number } | null;
}

let state: UIState = { inspect: false, breath: false, homeScope: 'week', drop: null, forge: null };
const subs = new Set<() => void>();

export const ui = {
  get: () => state,
  set(patch: Partial<UIState>) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
  },
  subscribe(f: () => void) {
    subs.add(f);
    return () => subs.delete(f);
  },
};

export function useUI<T>(pick: (s: UIState) => T): T {
  return useSyncExternalStore(ui.subscribe, () => pick(ui.get()));
}

export const SCOPES: Scope[] = ['day', 'week', 'season'];
export const SCOPE_LABEL: Record<Scope, string> = { day: 'Heute', week: 'Woche', season: 'Saison' };
export const stepScope = (s: Scope, dir: 1 | -1): Scope => SCOPES[Math.max(0, Math.min(2, SCOPES.indexOf(s) + dir))];
