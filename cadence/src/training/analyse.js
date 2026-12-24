/* Auswertung einzelner Trainings: Tempo, Anstrengung, Kalorien, Spur. Reine Rechnung, keine Oberfläche. */

import { Timer, Route, Medal } from 'lucide-react';
import { clamp, de, pad2, num0 } from '../core/basis.jsx';
import { kalorien } from '../lib/kalorien.js';

/* Trainingswerte ausschließlich aus echten Aktivitäten (Apple Health, .GPX-Import, manuell eingetragen) – keine erfundenen Werte. */
const RUN_SPORTS = new Set(['run', 'trail']);
export const isRun = (a) => RUN_SPORTS.has(a.sport) && a.km > 0.3 && a.min > 0;
const FOOT = new Set(['run', 'trail', 'walk', 'hike']);
export const NO_STRIDE = new Set(['bike', 'swim', 'tennis', 'row', 'yoga', 'climb']);
/** Schrittlänge in m: Gehen fest, Laufen aus der Geschwindigkeit über die Pace-Cadence (wie trainingFrom) */
export const strideM = (sport, v) => {
  if (NO_STRIDE.has(sport)) return 0;
  if (sport === 'walk' || sport === 'hike') return sport === 'hike' ? 0.7 : 0.74;
  if (sport === 'hybrid' || sport === 'strength') return 0.78;
  if (!(v > 0.8)) return sport === 'trail' ? 0.9 : 1.0;
  const cad = clamp(212 - 1000 / v / 9.5, 150, 188);
  return clamp((v * 60) / cad, 0.6, 1.9);
};
/** Schritte: gemessen oder aus der Strecke geschätzt */
export const schritte = (a) => {
  if (+a.steps > 0) return Math.round(+a.steps);
  if (!FOOT.has(a.sport) || !(a.km > 0)) return 0;
  const st = strideM(a.sport, a.min > 0 ? (a.km * 1000) / (a.min * 60) : 0);
  return st > 0 ? Math.round((a.km * 1000) / st) : 0;
};
/** Schritte und Kalorien ergänzen. Bewerten darf nur der Coach (src/lib/workoutCoach.js), geschätzte Anstrengung gibt es nicht mehr. */
export const mitWerten = (a, profile) => { const rpe = num0(a.tele && a.tele.rpe); const x = { ...a, steps: schritte(a), ...(rpe ? { rpe } : {}) }; return { ...x, cal: actCal(x, profile && profile.body) }; };
export function trainingFrom(profile, acts, hk) {
  const goal = profile.goal || { type: 'km', value: 42 };
  const sessionsGoal = goal.type === 'sessions' ? goal.value : clamp(Math.round(goal.value / 8), 2, 7);
  const kmGoal = goal.type === 'km' ? goal.value : goal.value * 7;
  const now = Date.now(); const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  const dayIdx = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return 29 - Math.round((d0 - d) / 86400000); };
  const list = (acts || []).filter((x) => x && Number.isFinite(x.start) && x.start <= now + 60000);
  const km = Array(30).fill(0), mins = Array(30).fill(0), paces = Array.from({ length: 30 }, () => []);
  list.forEach((x) => {
    const i = dayIdx(x.start); if (i < 0 || i > 29) return;
    km[i] += Math.max(0, +x.km || 0); mins[i] += Math.max(0, +x.min || 0);
    if (isRun(x)) paces[i].push((x.min * 60) / x.km);
  });
  // Apple Health: Tagesdistanz (auch Garmin, Whoop & Co. über Health) gewinnt, wenn sie größer ist
  const hkDays = hk && Array.isArray(hk.days) ? hk.days.slice(-7) : [];
  hkDays.forEach((v, j) => { const i = 30 - hkDays.length + j; if (+v > km[i]) km[i] = +v; });
  const month = km.map((v) => Math.round(v * 10) / 10);
  const week = month.slice(-7);
  const weekKm = Math.round(week.reduce((s, v) => s + v, 0) * 10) / 10;
  const sessions = list.filter((x) => dayIdx(x.start) >= 23).length;
  const today = month[29];
  const dailyTarget = Math.round((kmGoal / Math.max(3, sessionsGoal)) * 10) / 10;
  const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
  const paceDays = paces.slice(-14).map((p) => (p.length ? Math.round(mean(p)) : null));
  const hasPace = paceDays.some((v) => v != null);
  let last = paceDays.find((v) => v != null) || profile.pace || 330;
  const pace14 = paceDays.map((v) => { if (v != null) last = v; return last; });
  const cadOf = (p) => clamp(Math.round(212 - p / 9.5), 150, 188); // aus der Pace geschätzt (Health liefert keine Lauf-Cadence)
  const cad14 = pace14.map(cadOf);
  const p14 = paces.slice(-14).flat();
  const avgPace = p14.length ? Math.round(mean(p14)) : profile.pace || 330;
  const minutes = Math.round(mins.slice(-7).reduce((s, v) => s + v, 0));
  const fmtT = (x) => { const s = Math.round(x); return s >= 3600 ? `${Math.floor(s / 3600)}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}` : `${Math.floor(s / 60)}:${pad2(s % 60)}`; };
  const ago = (ts) => { const dd = 29 - dayIdx(ts); return dd <= 0 ? 'heute' : dd === 1 ? 'gestern' : dd < 14 ? `vor ${dd} Tagen` : `vor ${Math.round(dd / 7)} Wochen`; };
  const fresh = (ts) => now - ts < 7 * 86400000;
  const runs = list.filter(isRun);
  const best = (dist) => {
    const c = runs.filter((x) => x.km >= dist * 0.98); if (!c.length) return null;
    const x = c.reduce((m, y) => (y.min / y.km < m.min / m.km ? y : m));
    return { val: fmtT(((x.min * 60) / x.km) * dist), when: ago(x.start), fresh: fresh(x.start) };
  };
  const long = runs.reduce((m, x) => (!m || x.km > m.km ? x : m), null);
  const rec = (icon, name, r) => ({ icon, name, val: r ? r.val : '–', when: r ? r.when : 'noch offen', fresh: !!(r && r.fresh) });
  const records = [
    rec(Timer, '5 km', best(5)), rec(Timer, '10 km', best(10)), rec(Medal, 'Halbmarathon', best(21.0975)),
    rec(Route, 'Längster Lauf', long && { val: `${de(long.km)} km`, when: ago(long.start), fresh: fresh(long.start) }),
  ];
  return {
    month, week, weekKm, sessions, today, dailyTarget, kmGoal, sessionsGoal, pace14, cad14, avgPace, avgCad: cadOf(avgPace), minutes, records,
    activeToday: Math.round(mins[29]), paceDelta: pace14[0] - pace14[13], cadDelta: cad14[13] - cad14[0],
    hasData: list.length > 0 || weekKm > 0, hasPace,
  };
}
/** Scrub-Kurve aus der GPS-Spur: ~96 geglättete Tempo-Punkte [km, km/h] */
export function curveFromTrack(trk, n = 96) {
  if (!Array.isArray(trk) || trk.length < 6) return null;
  const total = num0(trk[trk.length - 1][2]); if (!(total >= 300)) return null;
  const step = total / n; const T = []; let j = 0;
  for (let i = 0; i <= n; i++) {
    const d = i * step;
    while (j < trk.length - 2 && trk[j + 1][2] < d) j++;
    const a = trk[j], b = trk[j + 1]; const f = b[2] > a[2] ? clamp((d - a[2]) / (b[2] - a[2]), 0, 1) : 0;
    T.push(num0(a[3]) + (num0(b[3]) - num0(a[3])) * f);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const i0 = Math.max(0, i - 2), i1 = Math.min(n, i + 3); const dt = (T[i1] - T[i0]) / 1000;
    const v = dt > 0 ? (((i1 - i0) * step) / dt) * 3.6 : 0;
    out.push([Math.round(((i + 0.5) * step) / 10) / 100, Math.round(clamp(Number.isFinite(v) ? v : 0, 0, 80) * 10) / 10]);
  }
  return out;
}
export const curveStore = {
  key: (uid) => `cadence.v2.curves.${uid || 'local'}`,
  get(uid, id) { try { const m = JSON.parse(localStorage.getItem(this.key(uid)) || '{}'); const c = m && m[id]; return Array.isArray(c) && c.length >= 4 ? c : null; } catch { return null; } },
  set(uid, id, c) {
    try {
      const m = JSON.parse(localStorage.getItem(this.key(uid)) || '{}') || {}; m[id] = c;
      const keys = Object.keys(m); keys.slice(0, Math.max(0, keys.length - 30)).forEach((k) => { delete m[k]; });
      localStorage.setItem(this.key(uid), JSON.stringify(m));
    } catch { /* Speicher voll / privater Modus */ }
  },
};
export const kgStr = (v) => `${String(Math.round(num0(v) * 10) / 10).replace('.', ',')} kg`;
export const e1rm = (w, reps) => { const W = num0(w); const R = clamp(Math.round(num0(reps)) || 1, 1, 30); return W > 0 ? (R === 1 ? W : W * (1 + R / 30)) : 0; };
export function prBoard(acts) {
  const best = new Map();
  (acts || []).forEach((a) => {
    if (!a || !a.prLabel || !(num0(a.prWeight) > 0)) return;
    const k = String(a.prLabel).trim().slice(0, 40); const v = e1rm(a.prWeight, a.prReps);
    const cur = best.get(k.toLowerCase());
    if (!cur || v > cur.v) best.set(k.toLowerCase(), { label: k, v, w: num0(a.prWeight), reps: Math.round(num0(a.prReps)) || 1, at: a.start, id: a.id });
  });
  return [...best.values()].sort((a, b) => b.v - a.v);
}

/* ── Physiologie-Engine (Mifflin-St Jeor, Karvonen, MET, Daniels-VO2max) ───── */
export const calcPhysiology = (p = {}) => {
  const w = num0(p.weight_kg) > 30 ? num0(p.weight_kg) : 0;
  const h = num0(p.height_cm) > 100 ? num0(p.height_cm) : 0;
  const age = num0(p.age) > 12 ? num0(p.age) : 24;
  const sex = ['male', 'female', 'diverse'].includes(p.sex) ? p.sex : 'male';
  const rhr = num0(p.resting_hr) >= 35 && num0(p.resting_hr) <= 110 ? num0(p.resting_hr) : 60;
  const hrMax = Math.round(208 - 0.7 * age);
  const hrr = Math.max(40, hrMax - rhr);
  const zones = [
    { z: 'Z1', label: 'Regeneration', min: Math.round(rhr + hrr * 0.5), max: Math.round(rhr + hrr * 0.6) },
    { z: 'Z2', label: 'Grundlage', min: Math.round(rhr + hrr * 0.6), max: Math.round(rhr + hrr * 0.7) },
    { z: 'Z3', label: 'Tempo', min: Math.round(rhr + hrr * 0.7), max: Math.round(rhr + hrr * 0.8) },
    { z: 'Z4', label: 'Schwelle', min: Math.round(rhr + hrr * 0.8), max: Math.round(rhr + hrr * 0.9) },
    { z: 'Z5', label: 'Maximal', min: Math.round(rhr + hrr * 0.9), max: hrMax },
  ];
  const bmr = w && h ? Math.round(10 * w + 6.25 * h - 5 * age + (sex === 'female' ? -161 : sex === 'diverse' ? -78 : 5)) : null;
  const tdee = bmr ? Math.round(bmr * 1.55) : null;
  const bmi = w && h ? Number((w / ((h / 100) ** 2)).toFixed(1)) : null;
  return { ready: Boolean(w && h), w, h, age, sex, rhr, hrMax, zones, bmr, tdee, bmi };
};
export const calcActivityCalories = (a, body) => (a ? kalorien({ sport: a.sport || 'run', km: num0(a.km), sek: num0(a.min) * 60, rpe: num0(a.rpe) || null, kg: num0(body && body.weight_kg) }).kcal : 0);
export const actCal = (a, body) => (num0(a && a.kcal) > 0 ? Math.round(num0(a.kcal)) : num0(a && a.cal) > 0 ? Math.round(num0(a.cal)) : calcActivityCalories(a, body));

export const BODY_FOCI = [['endurance', 'Ausdauer'], ['strength', 'Kraft'], ['hybrid', 'Hybrid'], ['definition', 'Definition']];
