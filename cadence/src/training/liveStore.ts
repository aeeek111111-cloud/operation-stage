/* Laufendes Training sichern. Der Rekorder ruft saveLive() alle paar Sekunden und beim Verlassen der App auf.
   So überlebt ein Training Absturz, Anruf und Neuladen. Alles bleibt auf dem Gerät. */

interface LiveState {
  t0: number;
  active: number;
  runFrom: number | null;
  dist: number;
  top: number;
  distSteps: number;
  lastMove: number;
  vmax: number;
  last: { lat: number; lng: number; t: number; acc: number } | null;
  trk: number[][];
  m: { n: number; avg: number; armed: boolean; last: number; on: boolean };
  /** Pausen, Splits, Höhenmeter und Sätze (siehe extra() in src/lib/trackingEngine.js) */
  x?: unknown;
}
interface SavedLive {
  sport: string;
  at: number;
  state: LiveState;
}

const key = (uid: string | null | undefined) => `cadence.v2.live.${uid || 'local'}`;
const MAX_AGE = 12 * 3600000;
/** Kurze Lücken (Neuladen, Anruf) zählen als weitergelaufen, längere als Pause. */
const BRIDGE = 5 * 60000;
const n = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function saveLive(uid: string | null | undefined, s: (LiveState & { sport: string }) | null, now = Date.now()): boolean {
  if (!s) return false;
  try {
    const out = {
      v: 1, sport: s.sport, at: now, run: !!s.runFrom,
      t0: s.t0, active: s.active + (s.runFrom ? Math.max(0, now - s.runFrom) : 0),
      dist: Math.round(s.dist * 10) / 10, top: s.top, distSteps: Math.round(s.distSteps), vmax: s.vmax, steps: s.m.n, motion: s.m.on, x: s.x ?? null,
      last: s.last ? [s.last.lat, s.last.lng, s.last.t, s.last.acc] : null,
      trk: s.trk.map((p) => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5, Math.round(p[2]), Math.round(p[3])]),
    };
    localStorage.setItem(key(uid), JSON.stringify(out));
    return true;
  } catch {
    return false; // Speicher voll oder gesperrt: Das Training läuft trotzdem weiter
  }
}

export function readLive(uid: string | null | undefined, now = Date.now()): SavedLive | null {
  try {
    const r = JSON.parse(localStorage.getItem(key(uid)) || 'null');
    if (!r || r.v !== 1 || typeof r.sport !== 'string' || !Array.isArray(r.trk)) return null;
    if (!(now - n(r.at) < MAX_AGE) || n(r.active) < 30000) { clearLive(uid); return null; }
    const gap = Math.max(0, now - n(r.at));
    const l = Array.isArray(r.last) && r.last.length === 4 ? r.last.map(Number) : null;
    return {
      sport: r.sport.slice(0, 24), at: n(r.at),
      state: {
        t0: n(r.t0, now), active: n(r.active) + (r.run && gap <= BRIDGE ? gap : 0), runFrom: now, dist: Math.max(0, n(r.dist)), top: Math.max(0, n(r.top)),
        distSteps: Math.max(0, n(r.distSteps)), lastMove: 0, vmax: n(r.vmax, 12),
        last: l && l.every(Number.isFinite) && gap <= BRIDGE ? { lat: l[0], lng: l[1], t: l[2], acc: l[3] } : null,
        trk: r.trk.filter((p: unknown) => Array.isArray(p) && p.length === 4 && p.every((x) => Number.isFinite(x))).slice(0, 20000),
        m: { n: Math.max(0, n(r.steps)), avg: 9.81, armed: true, last: 0, on: !!r.motion }, x: r.x ?? null,
      },
    };
  } catch {
    return null;
  }
}

export function clearLive(uid: string | null | undefined): void {
  try { localStorage.removeItem(key(uid)); } catch { /* privater Modus */ }
}
