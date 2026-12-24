/* Kraft in Zahlen: geloggte Sätze, geschätztes Maximum (Epley) und was sich seit dem letzten Mal bewegt hat. Reine Rechnung ohne Oberfläche. */
const zahl = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const UEBUNGEN = ['Bankdrücken', 'Kniebeuge', 'Kreuzheben', 'Schulterdrücken', 'Klimmzüge', 'Rudern'];

/** Geschätztes Maximum für eine Wiederholung. Ohne Gewicht gibt es keins. */
export const e1rm = (w, reps) => { const W = zahl(w); const R = Math.min(30, Math.max(1, Math.round(zahl(reps)) || 1)); return W > 0 ? (R === 1 ? W : W * (1 + R / 30)) : 0; };
/** Vergleichswert eines Satzes: mit Gewicht das geschätzte Maximum, mit dem eigenen Körper die Wiederholungen */
const wert = (s) => (s.w > 0 ? e1rm(s.w, s.reps) : s.reps);
const kern = (x) => String(x || '').trim().toLowerCase();
const satzRein = (label, w, reps, t = 0) => { const l = String(label || '').trim().slice(0, 40); const W = Math.round(zahl(w) * 100) / 100; const R = Math.round(zahl(reps)); return l && W >= 0 && W <= 1000 && R >= 1 && R <= 100 ? { label: l, w: W, reps: R, t: Math.max(0, Math.round(zahl(t))) } : null; };

/** [{ label, w, reps, t }] → { u: ['Bankdrücken'], s: [[0, 82.5, 5, 310]] }. So passen 60 Sätze in die Telemetrie. */
export function packeSaetze(l) {
  const u = []; const s = (l || []).map((x) => satzRein(x.label, x.w, x.reps, x.t)).filter(Boolean).slice(-60).map((x) => { let i = u.findIndex((y) => kern(y) === kern(x.label)); if (i < 0) i = u.push(x.label) - 1; return [i, x.w, x.reps, x.t]; });
  return s.length ? { u, s } : null;
}
export function leseSaetze(x) {
  if (!x || !Array.isArray(x.u) || !Array.isArray(x.s)) return [];
  return x.s.slice(0, 60).map((y) => (Array.isArray(y) ? satzRein(x.u[y[0]], y[1], y[2], y[3]) : null)).filter(Boolean);
}
/** Alle Sätze eines Workouts. Ältere Einträge kennen nur ihren besten Satz. */
export function saetzeVon(a) { if (!a) return []; const l = leseSaetze(a.tele && a.tele.satzLog); if (l.length) return l; const x = a.prLabel ? satzRein(a.prLabel, a.prWeight, a.prReps) : null; return x ? [x] : []; }
export const tonnage = (l) => Math.round((l || []).reduce((s, x) => s + zahl(x.w) * zahl(x.reps), 0));
/** Der stärkste Satz. Mit Gewicht schlägt ohne Gewicht. */
export const besterSatz = (l) => (l || []).reduce((b, x) => (!b || (x.w > 0) > (b.w > 0) || ((x.w > 0) === (b.w > 0) && wert(x) > wert(b)) ? x : b), null);
/** Je Übung: bester Satz, Anzahl, Tonnage. In der Reihenfolge, in der sie gemacht wurden. */
export function jeUebung(l) {
  const m = new Map(); (l || []).forEach((x) => { const k = kern(x.label); if (!m.has(k)) m.set(k, { label: x.label, l: [] }); m.get(k).l.push(x); });
  return [...m.values()].map((x) => ({ label: x.label, best: besterSatz(x.l), n: x.l.length, vol: tonnage(x.l), wert: wert(besterSatz(x.l)) }));
}
/** Zuletzt benutzte Übungen, die neueste zuerst, danach die üblichen */
export function letzteUebungen(acts, n = 14) {
  const aus = []; const nimm = (x) => { if (x && !aus.some((y) => kern(y) === kern(x))) aus.push(x); };
  [...(acts || [])].filter(Boolean).sort((a, b) => b.start - a.start).slice(0, 60).forEach((a) => jeUebung(saetzeVon(a)).forEach((x) => nimm(x.label))); UEBUNGEN.forEach(nimm); return aus.slice(0, n);
}
/** Der letzte Satz dieser Übung, damit Gewicht und Wiederholungen schon dastehen. heute = Sätze der laufenden Einheit */
export function letzterSatz(acts, label, heute = []) {
  const von = (l) => [...l].reverse().find((x) => kern(x.label) === kern(label)); const h = von(heute); if (h) return h;
  for (const a of [...(acts || [])].filter(Boolean).sort((x, y) => y.start - x.start)) { const x = von(saetzeVon(a)); if (x) return x; } return null;
}
/** Der beste Satz dieser Übung aus dem letzten Workout, in dem sie vorkam: der Wert, den es zu schlagen gilt */
export function letztesMal(acts, label) {
  for (const a of [...(acts || [])].filter(Boolean).sort((x, y) => y.start - x.start)) { const l = saetzeVon(a).filter((x) => kern(x.label) === kern(label)); if (l.length) return besterSatz(l); } return null;
}
/** Vergleich jeder geloggten Übung mit dem letzten Mal und dem Bestwert davor. art = pr · mehr · gleich · weniger · erst. Der wichtigste Eintrag steht vorn. */
export function kraftStand(a, vorher) {
  const heute = jeUebung(saetzeVon(a)); if (!heute.length) return []; const alt = [...(vorher || [])].filter((x) => x && x.start < a.start).sort((x, y) => y.start - x.start).map((x) => jeUebung(saetzeVon(x))).filter((x) => x.length);
  const rang = { pr: 0, mehr: 1, gleich: 2, weniger: 3, erst: 4 };
  return heute.map((x) => {
    const frueher = alt.map((l) => l.find((y) => kern(y.label) === kern(x.label))).filter((y) => y && (y.best.w > 0) === (x.best.w > 0)); const mitKg = x.best.w > 0;
    if (!frueher.length) return { label: x.label, w: x.best.w, reps: x.best.reps, art: 'erst', diff: 0, vol: null };
    const letztes = frueher[0]; const best = Math.max(...frueher.map((y) => y.wert)); const vol = letztes.vol > 0 && letztes.n > 1 && x.n > 1 ? Math.round((x.vol / letztes.vol - 1) * 100) : null;
    const art = x.wert > best * 1.001 ? 'pr' : x.wert > letztes.wert * 1.001 || (x.wert >= letztes.wert * 0.985 && vol !== null && vol >= 5) ? 'mehr' : x.wert < letztes.wert * 0.95 ? 'weniger' : 'gleich';
    const diff = Math.round((x.wert - (art === 'pr' ? best : letztes.wert)) * (mitKg ? 2 : 1)) / (mitKg ? 2 : 1); // auf halbe Kilo, genauer ist die Schätzung nicht
    return { label: x.label, w: x.best.w, reps: x.best.reps, art, diff, vol };
  }).sort((x, y) => rang[x.art] - rang[y.art] || y.diff - x.diff);
}
/** Doppelte Progression: erst Wiederholungen, dann Gewicht. → { art, label, w, reps } */
export function naechsterSatz(x) {
  if (!x) return null; const viertel = (v) => Math.round(v * 4) / 4;
  if (!(x.w > 0)) return { art: 'koerper', label: x.label }; if (x.reps < 8) return { art: 'reps', label: x.label, w: x.w, reps: x.reps + 1 };
  return { art: 'kg', label: x.label, w: viertel(x.w + (x.w < 30 ? 1.25 : 2.5)), reps: Math.max(5, x.reps - 2) };
}
export const median = (l) => { const x = (l || []).filter((v) => v > 0).sort((a, b) => a - b); if (!x.length) return null; const m = x.length >> 1; return x.length % 2 ? x[m] : Math.round((x[m - 1] + x[m]) / 2); };

/** Der Server nimmt höchstens 4000 Zeichen Telemetrie je Workout. Passt es nicht, gehen zuerst die Rundenzeiten, dann einzelne Sätze. Bester Satz und Tonnage bleiben immer. */
const GRENZE = 3900; const gross = (x) => { const s = JSON.stringify(x); return new TextEncoder().encode(s).length + (s.match(/[,:]/g) || []).length; };
export function schlank(tele) {
  if (!tele || gross(tele) <= GRENZE) return tele; const x = { ...tele };
  const kuerze = [() => { if (x.intervalle) x.intervalle = x.intervalle.slice(0, 40); }, () => { if (x.satzLog) x.satzLog = packeSaetze(leseSaetze(x.satzLog).slice(-30)); }, () => { delete x.intervalle; }, () => { if (x.splits) x.splits = x.splits.slice(0, 45); }, () => { delete x.satzLog; }, () => { delete x.k; }];
  for (const f of kuerze) { f(); if (gross(x) <= GRENZE) break; } return x;
}
