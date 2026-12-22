/* Auswertung einzelner Trainings: Tempo, Anstrengung, Kalorien, Spur. Reine Rechnung, keine Oberfläche. */
import { Analytics, EV } from '../../analytics.js';
import { Timer, Route, Medal, Hexagon } from 'lucide-react';
import { CLOUD, clamp, de, pad2, paceStr, hm, haversine, sportOf, num0 } from '../core/basis.jsx';
import { ds } from '../core/backend.js';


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
const estSteps = (a) => {
  if (+a.steps > 0) return Math.round(+a.steps);
  if (!FOOT.has(a.sport) || !(a.km > 0)) return 0;
  const st = strideM(a.sport, a.min > 0 ? (a.km * 1000) / (a.min * 60) : 0);
  return st > 0 ? Math.round((a.km * 1000) / st) : 0;
};
const EFFORT_ZONES = [
  { max: 2.9, name: 'Sehr locker · Regeneration', tone: '#5E7158' }, { max: 4.9, name: 'Locker · Grundlage', tone: '#5E7158' },
  { max: 7.4, name: 'Tempo · Aerobe Schwelle', tone: '#8A6A2F' }, { max: 10, name: 'Hoch · Leistungsreiz', tone: '#D70015' },
];
const effortZone = (e) => EFFORT_ZONES.find((z) => e <= z.max) || EFFORT_ZONES[3];
/** Coach-Engine: Anstrengung 1–10 aus Herzfrequenz (falls vorhanden) oder Pace relativ zum eigenen Schnitt + Dauer; dazu 2 ehrliche Sätze. */
export function analyzeWorkout(a, profile, tr) {
  const sp = a.sport; const km = Math.max(0, +a.km || 0); const min = Math.max(0, +a.min || 0);
  const pace = km >= 0.2 && min > 0 ? (min * 60) / km : null;
  const kmh = km > 0 && min > 0 ? (km / min) * 60 : 0;
  const steps = estSteps(a); const maxKmh = +a.maxKmh || 0;
  const hr = +a.hr >= 40 && +a.hr <= 230 ? Math.round(+a.hr) : null;
  const age = parseInt(profile && profile.age, 10) || 30; const hrMax = Math.round(208 - 0.7 * age);
  const base = (tr && tr.hasPace ? tr.avgPace : profile && profile.pace) || 330;
  const runLike = sp === 'run' || sp === 'trail';
  let e;
  if (hr) e = 2 + ((hr / hrMax) - 0.55) * 20;
  else if (runLike && pace) e = 5 + ((base / pace) - 1) * 18 + (sp === 'trail' ? 0.8 : 0);
  else if (sp === 'walk') e = 2 + clamp(kmh - 4.5, 0, 3) * 0.8;
  else if (sp === 'bike' && kmh > 0) e = 3.5 + (kmh - 20) * 0.18;
  else e = { hybrid: 6, strength: 5, swim: 5.5, tennis: 5.5, hike: 4.5, row: 6, climb: 6, yoga: 3, martial: 7, football: 6.5, basketball: 6.5, volleyball: 5 }[sp] || 5;
  e += clamp((min - 45) / 30, -1.2, 2.2) * 0.8;
  const effort = Number.isFinite(+a.rpe) && +a.rpe >= 1 ? clamp(Math.round(+a.rpe * 10) / 10, 1, 10) : clamp(Math.round(e * 10) / 10, 1, 10);
  const zone = effortZone(effort);
  const tail = `${maxKmh > 0 ? `, Top-Speed ${de(maxKmh)} km/h` : ''}${steps > 0 && sp !== 'walk' ? `, ${steps.toLocaleString('de-DE')} Schritte` : ''}`;
  const hrTxt = hr ? ` Ø-Puls ${hr} bpm (${Math.round((hr / hrMax) * 100)} % deines geschätzten Maximalpulses).` : '';
  let s1;
  if (runLike && pace) {
    const d = Math.round(base - pace);
    s1 = Math.abs(d) < 8 ? `Mit ${paceStr(pace)} /km liefst du ziemlich genau deinen Schnitt von ${paceStr(base)} /km${tail}.`
      : d > 0 ? `Mit ${paceStr(pace)} /km warst du ${d} s/km schneller als dein Schnitt (${paceStr(base)} /km)${tail}.`
        : `Mit ${paceStr(pace)} /km bliebst du ${-d} s/km ruhiger als dein Schnitt (${paceStr(base)} /km)${tail}.`;
  } else if (sp === 'walk' && km > 0) s1 = `${de(km)} km Gehen mit Ø ${de(kmh)} km/h${steps ? ` und ${steps.toLocaleString('de-DE')} Schritten` : ''}.`;
  else if (sp === 'bike' && km > 0) s1 = `Ø ${de(kmh)} km/h über ${de(km)} km${maxKmh > 0 ? `, in der Spitze ${de(maxKmh)} km/h` : ''}.`;
  else s1 = `${hm(min)} ${sportOf(sp).label}${km > 0 ? ` über ${de(km)} km` : ''}${steps > 0 ? ` mit ${steps.toLocaleString('de-DE')} Schritten` : ''}.${a.prLabel && num0(a.prWeight) > 0 ? ` Top-Satz: ${a.prLabel} ${kgStr(a.prWeight)} × ${Math.round(num0(a.prReps)) || 1}.` : ''}`;
  const s2 = effort >= 8 ? 'Starker Reiz: Gönn dir 48 Stunden locker oder Pause, bevor die nächste harte Einheit kommt.'
    : effort >= 6.5 ? 'Morgen bewusst locker bleiben – 30 bis 40 Minuten in Zone 2 festigen die Form, ohne Ermüdung aufzustapeln.'
      : effort >= 4.5 ? 'Solide Basis: Die nächste Einheit darf ein kurzer Tempoblock sein, zum Beispiel 4 × 4 Minuten zügig.'
        : sp === 'walk' ? 'Gehen zählt: Für mehr Reiz baue beim nächsten Mal drei bis vier zügige Minuten-Blöcke ein.'
          : 'Ideal zur Erholung – morgen ist Raum für eine Qualitätseinheit oder einen längeren Lauf.';
  const note = (a.note && typeof a.note === 'string' ? a.note : `${s1}${hrTxt} ${s2}`).slice(0, 600);
  return { effort, zone, note, pace, kmh, steps, maxKmh, hr, km, min };
}
export const withAnalysis = (a, profile, tr) => {
  const r = analyzeWorkout(a, profile, tr);
  return { ...a, steps: r.steps, rpe: r.effort, note: r.note, cal: actCal(a, profile && profile.body), rec: recoveryHours(r.effort) };
};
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
  const fmtT = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(Math.round(s % 60))}` : `${Math.floor(s / 60)}:${pad2(Math.round(s % 60))}`);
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
/* ────────────────────────────────────────────────────────────────────────────
   SIGNATURE 2 — Territorium, Pacts, Athleten-Index, Proof-Streifen, Local Rewards, Plus-Abo, 120-Hz-Physik
   ──────────────────────────────────────────────────────────────────────────── */
/* Territorium: 350-m-Hex-Reviere (Web-Mercator, axiale Koordinaten – identisch zur Server-Funktion claim_territory) */
export const HEX_M = 350;
const toMerc = (lat, lng) => [(lng * Math.PI / 180) * 6378137, Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI / 180) / 2)) * 6378137];
export const fromMerc = (x, y) => [(2 * Math.atan(Math.exp(y / 6378137)) - Math.PI / 2) * 180 / Math.PI, (x / 6378137) * 180 / Math.PI];
const latLngToHex = (lat, lng) => {
  const [x, y] = toMerc(lat, lng);
  const qf = (Math.sqrt(3) / 3 * x - y / 3) / HEX_M, rf = (2 / 3 * y) / HEX_M;
  let q = Math.round(qf), r = Math.round(rf); const s = Math.round(-qf - rf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds2 = Math.abs(s - (-qf - rf));
  if (dq > dr && dq > ds2) q = -r - s; else if (dr > ds2) r = -q - s;
  return { q, r, id: `${q}:${r}` };
};
const hexCenter = (q, r) => fromMerc(HEX_M * (Math.sqrt(3) * q + Math.sqrt(3) / 2 * r), HEX_M * (3 / 2 * r));
export const GPS_CLAIM = new Set(['run', 'walk', 'trail', 'hike', 'bike', 'row']);
/** Tempo-Grenzen je Sportart in km/h, gemittelt über ≥ 10 s aktive Zeit: schneller = Fahrzeug, E-Scooter oder GPS-Sprung */
export const SPEED_CAP = { run: 26, trail: 24, walk: 14, hike: 14, bike: 60, row: 25 };
/** Ø-Tempo der ganzen Einheit in km/h: darüber ist sie für die Sportart unrealistisch (Lauf 21 ≈ Marathon-Weltrekord; fängt E-Scooter & Co.) */
export const AVG_CAP = { run: 21, trail: 19, walk: 10, hike: 10, bike: 45, row: 20 };
/** Anti-Cheat: markiert jeden Spur-Abschnitt über der Sport-Grenze; > 15 % der Strecke oder Ø-Tempo über AVG_CAP → keine Reviere für diese Einheit */
export function trackCheck(trk, sport) {
  const n = Array.isArray(trk) ? trk.length : 0; const bad = new Uint8Array(n);
  const cap = (SPEED_CAP[sport] || 30) / 3.6; let all = 0, over = 0, j = 0;
  for (let i = 1; i < n; i++) {
    const dt = (num0(trk[i][3]) - num0(trk[j][3])) / 1000;
    if (dt < 10 && i < n - 1) continue;
    const dd = num0(trk[i][2]) - num0(trk[j][2]);
    if (dd > 0) { all += dd; if (!(dt > 0) || dd / dt > cap) { over += dd; bad.fill(1, j + 1, i + 1); } }
    j = i;
  }
  const secs = n > 1 ? (num0(trk[n - 1][3]) - num0(trk[0][3])) / 1000 : 0;
  const avg = secs > 0 ? (all / secs) * 3.6 : 0; const fast = avg > (AVG_CAP[sport] || 45);
  const share = fast ? 1 : all > 0 ? over / all : 0;
  return { ok: share <= 0.15, share, bad, avg };
}
/** Privatzone (z. B. Zuhause): Mittelpunkt + Radius nur auf diesem Gerät – Reviere darin werden nie beansprucht */
export const privZone = {
  key: (uid) => `cadence.v2.privzone.${uid || 'local'}`,
  get(uid) {
    try { const z = JSON.parse(localStorage.getItem(privZone.key(uid)) || 'null'); return z && Number.isFinite(z.lat) && Number.isFinite(z.lng) && z.r > 0 ? z : null; } catch { return null; }
  },
  set(uid, z) {
    try { if (z) localStorage.setItem(privZone.key(uid), JSON.stringify({ lat: z.lat, lng: z.lng, r: z.r })); else localStorage.removeItem(privZone.key(uid)); } catch { /* privater Modus */ }
  },
};
/** Reviere aus der GPS-Spur [lat, lng, Meter kumuliert, aktive ms]: Meter je Hex; erste & letzte 400 m bleiben privat (Start/Ziel ≈ Zuhause),
 *  Abschnitte über der Tempo-Grenze zählen nicht, Hexe in der Privatzone (Radius + eine Hex-Breite Puffer) werden nie beansprucht. */
export function hexesFromTrack(trk, sport, zone) {
  if (!Array.isArray(trk) || trk.length < 2) return [];
  const total = num0(trk[trk.length - 1][2]); if (!(total > 900)) return [];
  const chk = trackCheck(trk, sport); if (!chk.ok) return [];
  const acc = new Map();
  for (let i = 1; i < trk.length; i++) {
    const [lat, lng, d] = trk[i]; const seg = num0(d) - num0(trk[i - 1][2]);
    if (chk.bad[i] || !(seg > 0) || d < 400 || d > total - 400 || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const h = latLngToHex(lat, lng); const cur = acc.get(h.id);
    if (cur) cur.m += seg; else acc.set(h.id, { ...h, m: seg });
  }
  return [...acc.values()].filter((h) => h.m >= 60).map((h) => {
    const [lat, lng] = hexCenter(h.q, h.r);
    return { ...h, lat, lng, pts: clamp(Math.round(h.m / 100), 1, 50) };
  }).filter((h) => !zone || haversine(zone, h) * 1000 > zone.r + HEX_M).sort((a, b) => b.m - a.m).slice(0, 40);
}
/** Gesicherte Reviere nach dem Training (im Hintergrund, max. 3 parallel) */
export async function claimHexes(hexes, sport, uid, notify) {
  if (!CLOUD || !uid || !Array.isArray(hexes) || !hexes.length) return;
  let held = 0, taken = 0; let i = 0;
  const worker = async () => {
    while (i < hexes.length) {
      const h = hexes[i++];
      try { const row = await ds.claimTerritory(h, sport); if (row && row.owner_id === uid) { held += 1; if (row.takeovers > 0 && row.score === h.pts) taken += 1; } } catch { /* einzelnes Feld überspringen */ }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (held) notify(`${held} ${held === 1 ? 'Revier' : 'Reviere'} gesichert${taken ? ` · ${taken} erobert` : ''}`, Hexagon);
  Analytics.track(EV.TERRITORY_CLAIMED, { sport, tried: hexes.length, held, taken });
  try { window.dispatchEvent(new CustomEvent('cad:terr')); } catch { /* alte Browser */ }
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
const SPORT_MET = {
  run: 9.8, trail: 10.5, walk: 3.8, hike: 6.0, bike: 7.5, swim: 8.3, row: 7.0, strength: 5.5, hybrid: 9.5, calisthenics: 6.5, climb: 7.5,
  combat: 9.0, martial: 9.0, basketball: 8.0, padel: 6.5, tennis: 7.3, football: 8.5, volleyball: 4.5, yoga: 3.0, mobility: 3.0,
};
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
export const calcActivityCalories = (act, body) => {
  const w = num0(body && body.weight_kg) > 30 ? num0(body.weight_kg) : 74;
  const km = Math.max(0, num0(act && act.km)); const mins = Math.max(0, num0(act && act.min));
  const sp = (act && act.sport) || 'run';
  if ((sp === 'run' || sp === 'trail') && km > 0) return Math.round(w * km * 1.036);
  if ((sp === 'walk' || sp === 'hike') && km > 0) return Math.round(w * km * 0.74);
  const met = SPORT_MET[sp] || 6.5;
  return mins > 0 ? Math.round(met * w * (mins / 60)) : 0;
};
export const recoveryHours = (effort) => Math.round(Math.min(72, Math.max(8, (num0(effort) || 5) * 4.8)));
export const actCal = (a, body) => (num0(a && a.kcal) > 0 ? Math.round(num0(a.kcal)) : num0(a && a.cal) > 0 ? Math.round(num0(a.cal)) : calcActivityCalories(a, body));

export const BODY_FOCI = [['endurance', 'Ausdauer'], ['strength', 'Kraft'], ['hybrid', 'Hybrid'], ['definition', 'Definition']];
