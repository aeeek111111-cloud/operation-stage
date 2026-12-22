/* Strenger Coach: Note von 1,0 bis 10,0 und höchstens drei kurze Sätze, nur aus gemessenen Daten.
   Läuft komplett auf dem Handy. Antwortet die KI, darf sie nur innerhalb derselben Grenzen benoten (pruefeKI). */
import { satz, wortText } from './coachTexte.js';

const klemm = (v, a, b) => Math.min(b, Math.max(a, v));
const rund = (v) => Math.round(v * 10) / 10;
const schnitt = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const linie = (pkt, x) => { if (x <= pkt[0][0]) return pkt[0][1]; for (let i = 1; i < pkt.length; i += 1) if (x <= pkt[i][0]) { const [a, va] = pkt[i - 1]; const [b, vb] = pkt[i]; return va + ((x - a) / (b - a)) * (vb - va); } return pkt[pkt.length - 1][1]; };
const LAUF = new Set(['run', 'trail']); const STRECKE = new Set(['run', 'trail', 'walk', 'hike', 'bike', 'row']);
const SAETZE = new Set(['strength', 'hybrid', 'climb']);

/** Was die eigenen früheren Workouts hergeben. acts = alle, a = dieses hier */
export function vergleiche(acts, a) {
  const vor = (acts || []).filter((x) => x && x.id !== a.id && x.start < a.start && x.min >= 5);
  const gleich = vor.filter((x) => x.sport === a.sport).sort((x, y) => y.start - x.start);
  const kurz = (x) => ({ min: Math.round(x.min), km: rund(x.km || 0), pace: x.km >= 1 ? Math.round((x.min * 60) / x.km) : null, rpe: (x.tele && x.tele.rpe) || null, note: x.score || null });
  const tage = (l, n) => l.filter((x) => a.start - x.start < n * 86400000);
  const l14 = tage(gleich, 14); const mitKm = gleich.filter((x) => x.km >= 1 && x.source !== 'manual');
  const aehnlich = mitKm.filter((x) => x.km >= (a.km || 0) * 0.9).map((x) => (x.min * 60) / x.km);
  return {
    letzte: gleich.slice(0, 5).map(kurz), n: gleich.length, n14: l14.length, min14: schnitt(l14.map((x) => x.min)), km14: schnitt(l14.filter((x) => x.km > 0).map((x) => x.km)),
    pace14: schnitt(tage(mitKm, 14).map((x) => (x.min * 60) / x.km)), bestePace: aehnlich.length ? Math.min(...aehnlich) : null, weiteste: mitKm.length ? Math.max(...mitKm.map((x) => x.km)) : null,
    laengste: gleich.length ? Math.max(...gleich.map((x) => x.min)) : null, hart3: tage(vor, 3).filter((x) => x.tele && x.tele.rpe >= 8).length,
    immerHart: gleich.slice(0, 5).filter((x) => x.tele && x.tele.rpe >= 9).length >= 5,
  };
}
/** Kilometer-Zeiten lesen: Hälften-Vergleich, Streuung und ab wann es langsamer wurde */
export function leseSplits(sp) {
  if (!Array.isArray(sp) || sp.length < 3) return null;
  const h = Math.floor(sp.length / 2); const a = schnitt(sp.slice(0, h)); const b = schnitt(sp.slice(-h)); const m = schnitt(sp);
  const streu = Math.sqrt(schnitt(sp.map((x) => (x - m) ** 2))) / m; let ab = null;
  for (let i = sp.length - 1; i >= 1; i -= 1) { if (sp[i] > a * 1.05) ab = i + 1; else break; }
  return { drift: b / a - 1, streu, ab, a, b };
}
/** Alle Daten einer Einheit in einer Form, die Regelwerk und KI gleich lesen. Kein Name, kein Ort, kein Gewicht. */
export function telemetrie(a, acts) {
  const x = a.tele || {}; const aktiv = x.aktiv > 0 ? x.aktiv : a.min * 60; const pause = Math.max(0, x.pause || 0); const km = a.km || 0;
  return {
    sport: a.sport, aktiv, pause, pausenanteil: aktiv + pause > 0 ? Math.round((pause / (aktiv + pause)) * 100) / 100 : 0, km, pace: km >= 0.2 ? Math.round(aktiv / km) : null, kmh: km >= 0.2 ? rund((km / aktiv) * 3600) : null,
    splits: x.splits || [], hoehe: x.hoehe == null ? null : x.hoehe, kcal: a.cal || 0, rpe: x.rpe || null, saetze: x.saetze || 0, bewegung: x.bew == null ? null : x.bew, gps: !!x.gps, vergleich: vergleiche(acts, a),
  };
}

const WORT = (n) => (n < 2 ? 'w1' : n < 4 ? 'w2' : n < 5 ? 'w4' : n < 6 ? 'w5' : n < 7.5 ? 'w6' : n < 8.5 ? 'w8' : n < 9.5 ? 'w9' : 'w10');

/** Note, Wort, Sätze und der erlaubte Rahmen [von, bis] */
export function bewerte(t, lang = 'de') {
  const min = t.aktiv / 60; const v = t.vergleich || { letzte: [], n: 0 }; const sp = leseSplits(t.splits); const mitWeg = t.km >= 0.3; const lauf = LAUF.has(t.sport) && mitWeg;
  const huegel = t.hoehe > 0 && t.km > 0 ? t.hoehe / t.km > 15 : false; const g = []; // Gründe: [Gewicht, Satz, Fokus], Sätze als Kennung mit Zahlen (coachTexte.js)
  let deckel = 10; let wort = null; const max = (n) => { deckel = Math.min(deckel, n); }; const beweise = [];
  const sek = SAETZE.has(t.sport) && t.saetze > 0;

  // 1) Dauer und Anstrengung tragen die Note
  let n = 2.4 + linie([[5, 0], [10, 0.3], [15, 1], [20, 1.7], [30, 2.6], [45, 3], [60, 3.3], [90, 3.6], [120, 3.8]], min);
  let rpe = t.rpe; if (rpe && v.immerHart) rpe = Math.max(1, rpe - 1);
  n += rpe ? linie([[1, -1.2], [3, -0.3], [4, 0.5], [5, 1.1], [6, 1.3], [7, 1.6], [8, 2.1], [9, 2.4], [10, 2.5]], rpe) : 0.9;
  if (min < 10) max(3.4); else if (min < 20) max(t.rpe >= 9 ? 5.9 : 5.4); else if (min < 30) max(t.rpe >= 9 ? 6.9 : 6.4);
  if (min < 30) g.push([min < 20 ? 2.2 : 0.9, ['g_kurz', t.aktiv], ['f_min', min < 10 ? 20 : min < 20 ? 30 : 40]]);
  if (!rpe) { max(6.9); g.push([0.2, ['g_ohnerpe'], ['f_rpe']]); }
  else if (t.rpe <= 3) { max(3.9); g.push([2, ['g_leicht', t.rpe], [v.hart3 ? 'f_erhol' : 'f_hart6']]); }
  else if (rpe >= 8 && min >= 30) { beweise.push('hart'); g.push([0.8, ['g_rpe', t.rpe, t.aktiv], null]); }
  else if (min >= 30) g.push([0.5, ['g_rpe', t.rpe, t.aktiv], null]);

  // 2) Pausen
  const q = t.pausenanteil; const pz = Math.round(q * 100);
  if (q > 0.4) { n -= 2; max(3.9); wort = q > 0.5 ? 'wp' : 'wz'; } else if (q > 0.25) { n -= 1; max(5.9); } else if (q > 0.12) n -= 0.4;
  if (q > 0.12) g.push([q * 6, ['g_pause', pz], ['f_pause', q > 0.25 ? 20 : 10]]); else if (!rpe && min >= 30 && t.pause < 30) g.push([0.15, ['g_durch'], null]);

  // 3) Tempo
  if (lauf && sp) {
    const f = huegel ? 0.5 : 1; const d = sp.drift; const p = Math.round(Math.abs(d) * 100);
    if (d <= -0.01 && d > -0.12) { n += 0.7 * f; beweise.push('negativ'); g.push([1.2, ['g_neg', Math.round(sp.b), Math.round(sp.a)], null]); }
    else if (d <= 0.02) { n += 0.4 * f; if (t.km >= 5 && sp.streu < 0.04 && t.rpe >= 7) beweise.push('konstant'); g.push([0.7, ['g_konst', t.pace], null]); }
    else { n -= linie([[0.02, 0.1], [0.06, 0.6], [0.1, 1.1], [0.2, 2]], d) * f; if (d > 0.1 && !huegel) max(5.9); g.push([1 + d * 12, sp.ab ? ['g_ein', sp.ab, p] : ['g_lang', p], ['f_start', t.pace + 10]]); }
    if (sp.streu > 0.1 && !huegel && Math.abs(d) < 0.06) { n -= 0.4; g.push([0.8, ['g_schwank', Math.min(...t.splits), Math.max(...t.splits)], ['f_gleich']]); }
  }
  if (STRECKE.has(t.sport) && !mitWeg && min >= 5) { max(6.9); g.push([0.6, ['g_ohnegps'], ['f_gps']]); }

  // 4) Vergleich mit dir selbst
  if (v.n14 >= 3 && v.min14 > 0) {
    const r = min / v.min14; const pr = Math.round(Math.abs(r - 1) * 100);
    if (r >= 1.15) { n += r >= 1.3 ? 0.5 : 0.3; if (min >= 30) beweise.push('mehr'); g.push([0.9, ['g_mehr', pr], null]); } else if (r <= 0.7) { n -= 0.5; g.push([1, ['g_weniger', pr], ['f_mass', Math.round(v.min14)]]); }
  }
  if (lauf && !huegel && t.km >= 2 && v.pace14 && v.n14 >= 3) {
    const d = v.pace14 - t.pace;
    if (d >= v.pace14 * 0.02) { n += 0.4; beweise.push('schneller'); g.push([1, ['g_schnell', Math.round(d)], null]); } else if (d <= -v.pace14 * 0.05 && t.rpe >= 7) { n -= 0.4; g.push([0.9, ['g_langsam', Math.round(-d), t.rpe], ['f_locker']]); }
  }
  let rekord = false;
  if (v.n >= 5 && t.gps && t.km >= 3 && (LAUF.has(t.sport) || t.sport === 'bike')) {
    if (v.bestePace && t.pace < v.bestePace * 0.99 && t.pace > 0) rekord = ['g_pb']; else if (v.weiteste && t.km > v.weiteste * 1.05) rekord = ['g_weit', rund(t.km)];
    if (rekord) { n += 0.8; beweise.push('rekord'); g.push([2, rekord, null]); }
  }

  // 5) Sätze und Runden
  if (sek && min >= 25) { const proMin = min / t.saetze; if (t.saetze >= 12 && proMin <= 4) { n += 0.3; g.push([0.6, ['g_dicht', t.saetze, t.aktiv], null]); } else if (proMin > 6) { n -= 0.8; g.push([1.3, ['g_wenigs', t.saetze, t.aktiv], ['f_saetze', Math.ceil(min / 4)]]); } }

  // 6) Glaubwürdigkeit
  const starr = t.bewegung != null && t.bewegung < 0.02 && !mitWeg && !t.saetze;
  if (starr) { n -= 0.6; max(t.rpe ? 4.9 : 1.9); g.push([t.rpe ? 1.9 : 5, ['g_starr'], ['f_handy']]); }
  if (lauf && t.km >= 1 && t.pace < 170) { max(3.9); wort = 'wf'; g.push([6, ['g_auto', t.pace], ['f_stopp']]); } else if ((t.sport === 'walk' || t.sport === 'hike') && t.kmh > 11) { max(3.9); wort = 'wf'; g.push([6, ['g_geh', t.kmh], ['f_sport']]); }

  // 7) Harte Grenzen: Über 7,0 nur mit Beweis, über 8,4 nur mit zweien, über 9,4 nur mit Rekord
  const b = beweise.length; const voll = min >= 45 || (lauf && t.km >= 8);
  if (!b) max(7); if (b < 2 || !voll) max(8.4); if (!rekord || !(t.rpe >= 8) || b < 3) max(9.4);
  let boden = 2;
  if (min < 5 || (STRECKE.has(t.sport) && t.gps && !mitWeg && min < 10)) { deckel = 1.9; boden = 1; n = 1 + (Math.min(5, min) / 5) * 0.9; wort = null; } else if (deckel < 2) { boden = 1; n = 1.5; }
  if (min >= 30 && t.rpe >= 5 && q <= 0.12 && !starr && deckel >= 6 && !g.some((x) => x[0] >= 1 && x[2])) boden = 6;
  const note = rund(klemm(n, boden, deckel)); const stufe = WORT(note);

  // Drei Sätze: Urteil, Grund, Fokus
  g.sort((x, y) => y[0] - x[0]); const gut = note >= 6; const grund = (gut ? g.find((x) => !x[2] && x[0] >= 0.5) : g.find((x) => x[2])) || g[0]; const luecke = g.find((x) => x[2] && x !== grund);
  const urteil = note < 2 ? (starr ? ['u_still'] : ['u_kurz', t.aktiv])
    : wort === 'wf' ? ['u_fake'] : q > 0.5 ? ['u_pause'] : note < 4 ? ['u3'] : note < 5 ? ['u4'] : note < 6 ? ['u5']
      : note <= 7 ? ['u6'] : note < 7.5 ? ['u7'] : note < 8.5 ? ['u8'] : note < 9.5 ? ['u9'] : ['u10'];
  const ruhe = v.hart3 >= 2 && t.rpe >= 8 ? ['f_ruhe'] : null;
  const mehr = [['strength', 'hybrid', 'bike', 'yoga', 'swim'].includes(t.sport) ? `f_${t.sport}` : LAUF.has(t.sport) ? 'f_run' : note >= 7.5 ? 'f_halte' : 'f_mehr'];
  const fokus = note < 2 ? ['f_20'] : ruhe || (grund && grund[2]) || (luecke && luecke[0] >= 0.2 && luecke[2]) || mehr;
  const c = { w: wort && note < 6 ? wort : stufe, s: [urteil, note < 2 && !starr ? null : grund && grund[1], fokus].filter(Boolean) };
  return { score: note, wort: wortText(c.w, lang), saetze: c.s.map((x) => satz(x, lang)), c, rahmen: [boden, rund(deckel)], von: 'regel' };
}

/** Antwort der KI prüfen: Form stimmt, Note im erlaubten Rahmen, höchstens 1,5 Punkte neben dem Regelwerk. Sonst null. */
export function pruefeKI(k, r, lang = 'de') {
  if (!k || typeof k !== 'object' || !Number.isFinite(Number(k.score))) return null;
  const saetze = (Array.isArray(k.saetze) ? k.saetze : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.replace(/\s+/g, ' ').trim().slice(0, 180)).slice(0, 3);
  if (saetze.length < 2) return null;
  const roh = Number(k.score); const score = rund(klemm(klemm(roh, r.score - 1.5, r.score + 1.5), r.rahmen[0], r.rahmen[1]));
  if (Math.abs(roh - score) > 1.5) return null; // Text und Note würden nicht mehr zusammenpassen
  const wort = typeof k.wort === 'string' && k.wort.trim() && k.wort.trim().length <= 28 && WORT(score) === WORT(rund(roh)) ? k.wort.trim() : wortText(WORT(score), lang);
  return { score, wort, saetze, rahmen: r.rahmen, von: 'ki' };
}
