/* Der Coach: Die Note von 0,0 bis 10,0 sagt, wie gut dieses Workout für dich war: Ausführung, Reiz und eigener Fortschritt. Wie gut du im Vergleich zu anderen bist, steht getrennt daneben (benchmark).
   Eine einzige Stelle für alle Workouts: live, alt, von Hand, GPX, Health. Nur gemessene Daten, offene Rechnung.
   Läuft komplett auf dem Handy. Antwortet die KI, darf sie nur innerhalb derselben Grenzen benoten (pruefeKI). */
import { satz, stufe, urteil } from './coachTexte.js';
import { kraftStand, median, naechsterSatz, saetzeVon } from './kraft.js';
import { zaehlWort } from './zaehlwort.js';

const klemm = (v, a, b) => Math.min(b, Math.max(a, v));
const rund = (v) => Math.round(v * 10) / 10;
const schnitt = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const linie = (pkt, x) => { if (x <= pkt[0][0]) return pkt[0][1]; for (let i = 1; i < pkt.length; i += 1) if (x <= pkt[i][0]) { const [a, va] = pkt[i - 1]; const [b, vb] = pkt[i]; return va + ((x - a) / (b - a)) * (vb - va); } return pkt[pkt.length - 1][1]; };
const LAUF = new Set(['run', 'trail']); const STRECKE = new Set(['run', 'trail', 'walk', 'hike', 'bike', 'row']);
const SAETZE = new Set(['strength', 'hybrid', 'climb']);
const VERSION = 4; // Ältere gespeicherte Auswertungen rechnet die App aus den echten Daten neu

/* ── Niveau: Laufen und Rad an echten Zeiten. Steht neben der Note und gibt höchstens einen kleinen Bonus ───────── */
/** Geschlecht und Alter gleichen die Tabelle aus, damit dieselbe Leistung dieselbe Note gibt. Sie bleiben auf dem Handy. */
let mensch = { sex: '', alter: 0 }; export const setzeMensch = (sex, alter) => { mensch = { sex: sex || '', alter: Number(alter) || 0 }; };
const ausgleich = () => (mensch.sex === 'female' ? 0.9 : 1) * (1 - Math.min(0.3, Math.max(0, mensch.alter - 40) * 0.006));
/** Minuten über 10 km → Niveau. 40 Minuten sind ein sehr guter Hobby-Läufer, 32 Triathleten-Klasse */
const ZEHN = [[32, 10], [36, 9.5], [40, 9], [45, 8.1], [50, 7.2], [55, 6.3], [60, 5.4], [70, 4.1], [80, 3.2], [100, 2.2]];
/** km/h im Schnitt, umgerechnet auf 40 km → Niveau */
const RAD = [[14, 2.6], [18, 4], [22, 5.2], [25, 6.2], [28, 7.2], [31, 8.2], [34, 9], [38, 10]];
const suchX = (pkt, ziel) => { const l = pkt[0][1] > pkt[pkt.length - 1][1] ? [...pkt].reverse() : pkt; return linie(l.map(([x, y]) => [y, x]), ziel); };
/** { n: Niveau, wert: Zeit über 10 km in Sekunden oder km/h, art, naechste: was die nächste halbe Stufe verlangt } oder null, wenn nichts Belastbares gemessen ist */
export function niveau(t) {
  if (t.hand || !(t.aktiv > 0)) return null; const g = ausgleich(); const hoch = Math.max(0, t.hoehe || 0);
  if (LAUF.has(t.sport) && t.km >= 3 && t.pace >= 170) {
    const weg = (t.km + hoch * 0.006) * (t.sport === 'trail' ? 1.05 : 1); const roh = (t.aktiv / 60) * (10 / weg) ** 1.06; const n = linie(ZEHN, roh * g);
    return { art: 'lauf', n, wert: Math.round(roh * 60), naechste: n < 9.9 ? Math.round((suchX(ZEHN, Math.min(10, Math.floor(n * 2 + 1.5) / 2)) / g) * 60) : null };
  }
  if (t.sport === 'bike' && t.km >= 10 && t.kmh <= 55) {
    const roh = t.kmh * (t.km / 40) ** 0.06 + Math.min(8, (hoch / t.km) * 0.3); const n = linie(RAD, roh / (g < 0.95 ? g + 0.03 : g));
    return { art: 'rad', n, wert: rund(t.kmh), naechste: n < 9.9 ? rund(t.kmh + Math.max(0.5, suchX(RAD, Math.min(10, Math.floor(n * 2 + 1.5) / 2)) * (g < 0.95 ? g + 0.03 : g) - roh)) : null };
  }
  return null;
}

const DAY = 86400000; const muehe = (x) => (x.tele && x.tele.rpe) || x.rpe || null; const lastVon = (x) => x.min * (muehe(x) || 5.5);
/** Belastung über alle Sportarten: diese sieben Tage gegen den Schnitt der drei Wochen davor. Die laufende Woche steckt nicht im Vergleichswert.
    Verglichen wird erst ab 21 Tagen und sechs Workouts Vorgeschichte und nur, wenn überhaupt viel zusammenkommt. Sonst gäbe es nach jedem Urlaub Fehlalarm. */
function belastung(vor, a) {
  const alter = (x) => a.start - x.start; const load7 = Math.round(lastVon(a) + vor.filter((x) => alter(x) < 7 * DAY).reduce((s, x) => s + lastVon(x), 0));
  const basis = vor.filter((x) => alter(x) >= 7 * DAY && alter(x) < 28 * DAY); const loadPrev21Woche = Math.round(basis.reduce((s, x) => s + lastVon(x), 0) / 3);
  const genug = vor.some((x) => alter(x) >= 21 * DAY) && basis.length >= 6 && load7 >= 800 && loadPrev21Woche > 0; const loadRatio = genug ? Math.round((load7 / loadPrev21Woche) * 100) / 100 : null;
  const hart3 = vor.filter((x) => alter(x) < 3 * DAY && muehe(x) >= 8).length; const hart = new Set([a, ...vor].filter((x) => muehe(x) >= 8).map((x) => tagNr(x.start))); let reihe = 0; while (hart.has(tagNr(a.start) - reihe)) reihe += 1;
  const loadStatus = (loadRatio !== null && loadRatio > 1.5) || hart3 >= 3 || reihe >= 4 ? 'ueberlast' : loadRatio === null ? 'neu' : loadRatio > 1.2 ? 'aufbau' : loadRatio >= 0.8 ? 'sweetspot' : 'niedrig';
  return { load7, loadPrev21Woche, loadRatio, loadStatus, hart3, reihe };
}
const tagNr = (ms) => { const d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
/** Was die eigenen früheren Workouts hergeben. acts = alle, a = dieses hier */
export function vergleiche(acts, a) {
  const vor = (acts || []).filter((x) => x && x.id !== a.id && x.start < a.start && x.min >= 5);
  const gleich = vor.filter((x) => x.sport === a.sport).sort((x, y) => y.start - x.start);
  const kurz = (x) => ({ min: Math.round(x.min), km: rund(x.km || 0), pace: x.km >= 1 ? Math.round((x.min * 60) / x.km) : null, rpe: muehe(x), note: x.score || null });
  const tage = (l, n) => l.filter((x) => a.start - x.start < n * DAY);
  const l14 = tage(gleich, 14); const mitKm = gleich.filter((x) => x.km >= 1 && x.source !== 'manual'); const rpes = l14.map(muehe).filter((x) => x > 0);
  const aehnlich = mitKm.filter((x) => x.km >= (a.km || 0) * 0.9).map((x) => (x.min * 60) / x.km);
  return {
    letzte: gleich.slice(0, 5).map(kurz), n: gleich.length, n14: l14.length, min14: schnitt(l14.map((x) => x.min)), km14: schnitt(l14.filter((x) => x.km > 0).map((x) => x.km)), rpe14: rpes.length >= 3 ? rund(schnitt(rpes)) : null,
    pace14: schnitt(tage(mitKm, 14).map((x) => (x.min * 60) / x.km)), bestePace: aehnlich.length ? Math.min(...aehnlich) : null, weiteste: mitKm.length ? Math.max(...mitKm.map((x) => x.km)) : null,
    laengste: gleich.length ? Math.max(...gleich.map((x) => x.min)) : null,
    immerHart: gleich.slice(0, 5).filter((x) => muehe(x) >= 9).length >= 5,
    pauseTage: vor.length ? tagNr(a.start) - tagNr(Math.max(...vor.map((x) => x.start))) : null, hart48: tage(vor, 2).some((x) => muehe(x) >= 8 || x.min >= 60), ...belastung(vor, a),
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
    splits: x.splits || [], hoehe: x.hoehe == null ? null : x.hoehe, kcal: a.cal || 0, rpe: x.rpe || null, saetze: x.saetze || 0, bewegung: x.bew == null ? null : x.bew, gps: !!x.gps || (a.source === 'gpx' && km > 0),
    hand: a.source === 'manual', gemessen: x.aktiv > 0, intervalle: Array.isArray(x.intervalle) ? x.intervalle.filter((v) => v > 0) : [], spm: x.spm || null, saetzeMitGewicht: saetzeVon(a).length, wdh: schnitt(saetzeVon(a).map((y) => y.reps)), kraft: SAETZE.has(a.sport) ? kraftStand(a, (acts || []).filter((y) => y && y.id !== a.id)) : [],
    vergleich: vergleiche(acts, a),
  };
}

/** Was für ein Workout war das? Davon hängt ab, was gut ist: Nach harten Tagen ist locker richtig, nach einer Pause auch. */
function modusVon(t, v, sp, min, faul, nichts) {
  if (faul) return 'unglaubwuerdig'; if (nichts) return 'kurz'; const e = t.rpe;
  if (e >= 2 && e <= 4 && min >= 20 && min <= 55 && (v.hart3 >= 2 || v.loadRatio > 1.35)) return 'recovery';
  if (v.pauseTage >= 7) return 'comeback';
  if (STRECKE.has(t.sport) && min >= 35 && e >= 4 && e <= 6 && (!sp || (sp.streu < 0.06 && sp.drift <= 0.05))) return 'base';
  return 'quality';
}
/** Eine Ursache, ein Kritikpunkt. Alles aus derselben Gruppe sagt dasselbe. */
const GRUND = { c_sek: 'dauer', c_kurz: 'dauer', c_knapp: 'dauer', c_mittel: 'dauer', c_weniger: 'dauer', c_leicht: 'rpe', c_unter: 'rpe', c_locker: 'rpe', c_pause: 'pause', c_pausek: 'pause', c_start0: 'tempo', c_ein: 'tempo', c_lang: 'tempo', c_schwank: 'tempo', c_langsam: 'tempo', c_vorm: 'tempo', c_wenigs: 'dichte', c_psk: 'dichte', c_psl: 'dichte', c_stat: 'dichte', c_hart: 'last', c_last: 'last', c_last2: 'last', c_zuviel: 'last', c_erhol: 'last' };
/** Urteil und Stärken sollen nicht zweimal dasselbe sagen */
const DOPPELT = { g_pb: ['p_pb'], g_weit: ['p_weit'], g_rpe: ['p_rpe8', 'p_rpe6', 'p_dauer', 'p_dauer30', 'p_ruhig'], g_neg: ['p_neg'], g_konst: ['p_konst'], g_erhol: ['p_erhol'], g_grund: ['p_grund', 'p_dauer', 'p_dauer30'], g_wieder: ['p_wieder'], g_mehr: ['p_mehr'], g_schnell: ['p_schnell'], g_form: ['p_form0'], g_dicht: ['p_dicht'], g_statgut: ['p_stat'] };
/** Zu welcher Gruppe eine Sportart bei den Obergrenzen gehört: k Kraft, l Laufen, h HYROX, s alles andere */
const ART = (sport) => (sport === 'strength' ? 'k' : sport === 'hybrid' ? 'h' : LAUF.has(sport) ? 'l' : 's');

/** Note, Urteil, Diagnose, Rechnung, Stärken, Kritik und Fokus. rahmen = [von, bis], in dem auch die KI bleiben muss */
export function bewerte(t, lang = 'de') {
  const min = t.aktiv / 60; const v = { letzte: [], n: 0, n14: 0, hart3: 0, loadStatus: 'neu', loadRatio: null, pauseTage: null, ...(t.vergleich || {}) }; const sp = leseSplits(t.splits); const mitWeg = t.km >= 0.3; const lauf = LAUF.has(t.sport) && mitWeg;
  const huegel = t.hoehe > 0 && t.km > 0 ? t.hoehe / t.km > 15 : false; const sek = SAETZE.has(t.sport) || (t.sport === 'swim' && t.saetze > 0); const hand = !!t.hand; const e = t.rpe; const iv = t.intervalle || []; const kraft = t.kraft || []; const g = ART(t.sport);
  let deckel = 10; let warum = null; const max = (n, c) => { if (n < deckel) { deckel = n; warum = c; } };
  const P = { dauer: 0, rpe: 0, pause: 0, tempo: 0, vgl: 0, niveau: 0, last: 0 }; const beweise = new Set(); const beweis = (x) => { if (!hand) beweise.add(x); };
  const pro = []; const con = []; const diag = []; // [Gewicht, Kennung, (Fokus)]
  const Z = {}; const zeile = (k, wert, text) => { Z[k] = [wert, text]; };

  // 0) Erst die Glaubwürdigkeit, dann die Art des Workouts
  const starr = t.bewegung != null && t.bewegung < 0.02 && !mitWeg && !t.saetze; const nurUhr = starr && !e; // Uhr lief, Handy lag still, keine Sätze, keine Anstrengung: Da war nichts
  const auto = lauf && t.km >= 1 && t.pace < 170; const gehRad = (t.sport === 'walk' || t.sport === 'hike') && t.kmh > 11; const falsch = auto || gehRad;
  const nichts = min < 5 || (STRECKE.has(t.sport) && t.gps && !mitWeg && min < 10); const modus = modusVon(t, v, sp, min, falsch || nurUhr, nichts);
  const nv = min >= 5 && !falsch ? niveau(t) : null; const grund = modus === 'base'; const erhol = modus === 'recovery'; const wieder = modus === 'comeback'; const wiederGut = wieder && min >= 20 && min <= 50 && e >= 4 && e <= 7;
  const intensiv = !!nv && e >= 8; // ein schneller Wettkampf über 5 km ist kurz und trotzdem ein volles Workout

  // 1) Dauer. Wer eine Strecke schneller schafft, soll dafür nicht weniger bekommen, darum zählt beim Laufen mindestens die übliche Zeit für diese Strecke.
  const wertMin = nv && nv.art === 'lauf' ? Math.max(min, Math.min(t.km * 6.2, min * 1.8)) : min;
  P.dauer = erhol ? linie([[20, 4.3], [30, 4.9], [45, 5.2], [55, 5.2]], min) : 2.4 + linie([[5, 0], [10, 0.3], [15, 1], [20, 1.7], [30, 2.6], [45, 3], [60, 3.3], [90, 3.6], [120, 3.8], [180, 4.2], [300, 4.6]], wertMin);
  if (!erhol) { if (min < 10) max(3.4, 'o_kurz'); else if (min < 20) max(intensiv ? 7.4 : e >= 9 ? 5.9 : 5.4, 'o_kurz'); else if (min < 30) max(intensiv ? 8.4 : wiederGut ? 7.4 : e >= 9 ? 6.9 : 6.4, 'o_kurz'); }
  zeile('dauer', ['v_zeit', t.aktiv], [erhol ? 't_dr' : intensiv && min < 30 ? 't_di' : min < 5 ? 't_d0' : min < 20 ? 't_d1' : min < 30 ? 't_d2' : min < 45 ? 't_d3' : 't_d4']);
  if (min < 30 && !erhol && !intensiv && !wiederGut) { con.push(min < 20 ? [t.aktiv < 90 ? 7 : 2.6, [t.aktiv < 90 ? 'c_sek' : 'c_kurz', t.aktiv], ['f_min', min < 10 ? 20 : min < 20 ? 30 : 40]] : [1, ['c_knapp', t.aktiv], ['f_min', 40]]); diag.push([min < 20 ? 2.2 : 0.9, ['g_kurz', t.aktiv], 1]); }
  else if (min >= 30) { pro.push(min >= 45 ? [0.75, ['p_dauer', t.aktiv]] : [0.45, ['p_dauer30', t.aktiv]]); if (min < 45 && modus === 'quality' && !(e >= 8) && !nv && t.sport !== 'yoga') con.push([0.24, ['c_mittel', t.aktiv], ['f_min', 45]]); }

  // 2) Anstrengung, gemessen an dem, was heute richtig war
  const ruhig = t.sport === 'yoga' && e >= 3 && e <= 6; // Yoga darf ruhig sein
  let rpe = e; if (rpe && v.immerHart) rpe = Math.max(1, rpe - 1);
  if (!rpe) { P.rpe = 0.9; max(6.9, 'o_rpe'); diag.push([0.2, ['g_ohnerpe'], 1]); }
  else if (erhol) P.rpe = linie([[2, 2.4], [3, 2.4], [4, 2]], rpe);
  else if (grund) P.rpe = t.sport === 'walk' ? 1.2 : 1.6;
  else if (wieder && e >= 4 && e <= 7) P.rpe = 1.9;
  else if (ruhig) P.rpe = 1.1;
  else P.rpe = linie([[1, -1.2], [3, -0.3], [4, 0.5], [5, 1.1], [6, 1.3], [7, 1.6], [8, 2.1], [9, 2.4], [10, 2.5]], rpe);
  zeile('rpe', e ? ['v_rpe', e] : ['v_leer'], [!e ? 't_i0' : erhol ? 't_ir' : grund ? 't_ib' : wieder && e >= 4 && e <= 7 ? 't_ic' : ruhig ? 't_iy' : v.immerHart ? 't_i5' : e <= 3 ? 't_i1' : e <= 5 ? 't_i2' : e <= 7 ? 't_i3' : 't_i4']);
  if (erhol) { pro.push([1.4, ['p_erhol', e]]); diag.push([1.4, ['g_erhol', e], 0]); }
  else if (grund) { pro.push([1.1, ['p_grund', e, t.aktiv]]); diag.push([1, ['g_grund', e, t.aktiv], 0]); }
  else if (wiederGut) { P.vgl += 0.5; pro.push([1.4, ['p_wieder', v.pauseTage]]); diag.push([1.4, ['g_wieder', v.pauseTage], 0]); }
  else if (ruhig) { pro.push([0.6, ['p_ruhig', e, t.aktiv]]); diag.push([0.5, ['g_rpe', e, t.aktiv], 0]); }
  else if (e && e <= 3) { max(wieder ? 5.9 : 3.9, 'o_leicht'); con.push([2, v.rpe14 && e <= v.rpe14 - 1.5 ? ['c_unter', e, v.rpe14] : ['c_leicht', e], ['f_hart', 6]]); diag.push([2, ['g_leicht', e], 1]); }
  else if (e) {
    if (wieder && (e >= 8 || min > 75)) { P.vgl -= 0.8; con.push([1.2, ['c_zuviel', v.pauseTage], ['f_einstieg']]); }
    if (v.rpe14 && e <= v.rpe14 - 1.5) con.push([1.2, ['c_unter', e, v.rpe14], ['f_hart', Math.round(v.rpe14)]]); else if (e <= 5 && !wieder) con.push([0.7, ['c_locker', e], ['f_hart', 7]]);
    if (min >= 30 || intensiv) { if (rpe >= 8) beweis('hart'); pro.push(e >= 8 ? [1.3, ['p_rpe8', e, t.aktiv]] : e >= 6 ? [0.55, ['p_rpe6', e]] : [0, null]); diag.push([rpe >= 8 ? 0.8 : 0.5, ['g_rpe', e, t.aktiv], 0]); }
  }

  // 3) Pausen
  const q = t.pausenanteil; const pz = Math.round(q * 100);
  if (q > 0.4) { P.pause = -2; max(3.9, 'o_pause'); } else if (q > 0.25) { P.pause = -1; max(5.9, 'o_pause'); } else if (q > 0.12) P.pause = -0.4;
  zeile('pause', t.gemessen ? ['v_proz', pz] : ['v_unb'], [!t.gemessen ? (hand ? 't_hand' : 't_fehlt') : q > 0.4 ? 't_p4' : q > 0.25 ? 't_p3' : q > 0.12 ? 't_p2' : q > 0.05 ? 't_p1' : 't_p0']);
  if (q > 0.12) { con.push([q * 6, [q > 0.25 ? 'c_pause' : 'c_pausek', pz], ['f_pause', q > 0.25 ? 20 : 10]]); diag.push([q * 6, ['g_pause', pz], 1]); } else if (t.gemessen && min >= 25 && q <= 0.05 && !erhol && (STRECKE.has(t.sport) || t.sport === 'hybrid')) pro.push([0.5, pz ? ['p_pause', pz] : ['p_durch']]);

  // 4) Tempo, Dichte oder Bewegung, je nach Sportart
  let art = 'tempo';
  if (lauf && sp) {
    const f = huegel ? 0.5 : 1; const d = sp.drift; const p = Math.round(Math.abs(d) * 100); const vorn = t.splits.length >= 4 && t.splits[0] < schnitt(t.splits) * 0.94 && d > 0.05 && !huegel ? Math.round(schnitt(t.splits) - t.splits[0]) : 0;
    if (d <= -0.01 && d > -0.12) { P.tempo += 0.7 * f; beweis('negativ'); pro.push([1.2, ['p_neg', Math.round(sp.b), Math.round(sp.a)]]); diag.push([1.2, ['g_neg'], 0]); zeile('tempo', ['v_pace', t.pace], ['t_t1']); }
    else if (d <= 0.02) { P.tempo += 0.4 * f; if (t.km >= 5 && sp.streu < 0.04 && (e >= 7 || grund)) beweis('konstant'); pro.push([0.8, ['p_konst', t.pace]]); diag.push([0.7, ['g_konst'], 0]); zeile('tempo', ['v_pace', t.pace], ['t_t2']); }
    else if (erhol) zeile('tempo', ['v_pace', t.pace], ['t_t3']);
    else {
      P.tempo -= linie([[0.02, 0.1], [0.06, 0.6], [0.1, 1.1], [0.2, 2]], d) * f; if (d > 0.1 && !huegel) max(5.9, 'o_ein');
      // Zu schnell losgelaufen? Dann ist das die Ursache und nicht der Einbruch.
      con.push([1 + d * 12, vorn ? (sp.ab ? ['c_start0', vorn, t.splits[0], sp.ab] : ['c_start1', vorn, t.splits[0]]) : sp.ab ? ['c_ein', sp.ab, p] : ['c_lang', p], ['f_start', t.pace]]);
      diag.push([1 + d * 12, vorn ? ['g_start0', vorn] : sp.ab ? ['g_ein', sp.ab] : ['g_lang', p], 1]); zeile('tempo', ['v_pace', t.pace], d > 0.1 ? ['t_t4'] : d > 0.05 ? ['t_t7', p] : ['t_t3']);
    }
    if (sp.streu > 0.1 && !huegel && Math.abs(d) < 0.06 && !erhol) { P.tempo -= 0.4; con.push([0.8, ['c_schwank', Math.min(...t.splits), Math.max(...t.splits)], ['f_gleich', t.pace]]); diag.push([0.8, ['g_schwank'], 1]); }
  } else if (sek) {
    art = 'dichte'; const n = t.saetze; const proMin = n ? min / n : 0; const med = iv.length >= 3 ? median(iv) : null; const dicht = min >= 25 && n >= 12 && proMin <= 4; const leer = min >= 25 && n > 0 && proMin > { strength: 8, hybrid: 15, climb: 10 }[t.sport];
    zeile('dichte', n ? ['v_saetze', n, t.sport] : ['v_unb'], [n ? (med && t.sport === 'strength' ? 't_s5' : dicht ? 't_s1' : leer ? 't_s2' : 't_s3') : hand ? 't_hand' : 't_s4', med && t.sport === 'strength' ? med : t.sport]);
    if (t.sport === 'strength' && med) { // Echte Satzpausen: schwere Sätze brauchen zwei bis vier Minuten, leichtere ein bis drei
      const schwer = t.wdh > 0 && t.wdh <= 6; if (schwer && med < 75) con.push([0.8, ['c_psk', med], ['f_psk']]); else if (!schwer && med > 300) { P.tempo -= 0.4; con.push([0.9, ['c_psl', med], ['f_psl']]); }
      else if (schwer ? med >= 120 && med <= 240 : med >= 60 && med <= 180) { P.tempo += 0.3; pro.push([0.6, ['p_pausen', med]]); }
      if (dicht && rpe >= 8) beweis('dicht');
    } else if (dicht) { P.tempo += 0.3; if (rpe >= 8) beweis('dicht'); pro.push([0.7, ['p_dicht', n, t.aktiv, t.sport]]); diag.push([0.6, ['g_dicht', n, t.aktiv, t.sport], 0]); } else if (leer && !erhol) { P.tempo -= 0.5; con.push([1, ['c_wenigs', n, t.aktiv, t.sport], ['f_saetze', Math.ceil(min / { strength: 6, hybrid: 10, climb: 8 }[t.sport]), t.sport]]); diag.push([1, ['g_wenigs', n, t.aktiv, t.sport], 1]); }
    // HYROX und Bahnen: erste gegen zweite Hälfte der gemessenen Zeiten
    if ((t.sport === 'hybrid' || t.sport === 'swim') && iv.length >= 4) {
      const x = leseSplits(iv); const p = Math.round(x.drift * 100);
      if (x.drift > 0.18 && !erhol) { P.tempo -= linie([[0.18, 0.6], [0.4, 1.4]], x.drift); let ab = iv.findIndex((y, i) => i >= Math.floor(iv.length / 2) && y > x.a * 1.05); if (ab < 0) ab = Math.floor(iv.length / 2); con.push([1.6 + x.drift, ['c_stat', ab + 2, p, t.sport], ['f_stat', t.sport]]); diag.push([1.7, ['g_stat', ab + 2, t.sport], 1]); }
      else if (x.drift <= 0.05) { P.tempo += 0.5; beweis('stabil'); pro.push([1.1, ['p_stat', t.sport]]); diag.push([1.05, ['g_statgut', t.sport], 0]); }
    }
  } else if (STRECKE.has(t.sport)) zeile('tempo', mitWeg ? (t.sport === 'bike' || t.sport === 'row' ? ['v_unb'] : ['v_pace', t.pace]) : ['v_unb'], [mitWeg ? (t.splits.length ? 't_t5' : 't_t9') : 't_t6']);
  else { art = 'beweg'; zeile('beweg', t.bewegung != null ? ['v_proz', Math.round(t.bewegung * 100)] : ['v_unb'], [t.bewegung != null ? 't_b1' : hand ? 't_hand' : 't_b2']); }
  if (STRECKE.has(t.sport) && !mitWeg && min >= 5) { max(6.9, 'o_gps'); diag.push([0.3, ['g_ohnegps'], 1]); }
  if (t.hoehe >= 80 && mitWeg) pro.push([0.5, ['p_hoehe', Math.round(t.hoehe)]]);

  // 5) Fortschritt: gegen dich selbst
  zeile('vgl', ['v_neu'], ['t_v0']); if (wieder) Z.vgl = [['v_wieder', v.pauseTage], [wiederGut ? 't_v8' : e >= 8 || min > 75 ? 't_v14' : 't_v0']]; const frei = !erhol && !wieder;
  if (v.n14 >= 3 && v.min14 > 0) {
    const r = min / v.min14; const pr = Math.round(Math.abs(r - 1) * 100); Z.vgl = [['v_plus', Math.round((r - 1) * 100)], ['t_v2']];
    if (r >= 1.15 && frei) { P.vgl += r >= 1.3 ? 0.5 : 0.3; if (min >= 30) beweis('mehr'); pro.push([0.9, ['p_mehr', pr]]); diag.push([0.9, ['g_mehr', pr], 0]); Z.vgl[1] = ['t_v1']; } else if (r <= 0.7 && modus === 'quality' && !intensiv) { P.vgl -= 0.5; con.push([1, ['c_weniger', pr], ['f_mass', Math.round(v.min14)]]); diag.push([1, ['g_weniger', pr], 1]); Z.vgl[1] = ['t_v3']; }
  }
  if (lauf && !huegel && t.km >= 2 && v.pace14 && v.n14 >= 3 && frei) {
    const d = v.pace14 - t.pace;
    if (d >= -v.pace14 * 0.005 && v.rpe14 && e && e <= v.rpe14 - 1) { P.vgl += 0.5; beweis('form'); pro.push([1.5, d >= 3 ? ['p_form', Math.round(d)] : ['p_form0']]); diag.push([1.3, ['g_form'], 0]); Z.vgl[1] = ['t_v9']; for (let i = con.length - 1; i >= 0; i -= 1) if (['c_unter', 'c_locker'].includes(con[i][1][0])) con.splice(i, 1); }
    else if (d >= v.pace14 * 0.02) { P.vgl += 0.4; beweis('schneller'); pro.push([1, ['p_schnell', Math.round(d)]]); diag.push([1, ['g_schnell', Math.round(d)], 0]); Z.vgl[1] = ['t_v4']; }
    else if (d <= -v.pace14 * 0.03 && e >= 7) {
      if (v.hart48) { con.push([0.95, ['c_vorm', Math.round(-d)], ['f_locker']]); diag.push([0.95, ['g_vorm'], 1]); Z.vgl[1] = ['t_v10']; } // müde Beine, keine schlechtere Form
      else if (d <= -v.pace14 * 0.05) { P.vgl -= 0.4; con.push([0.9, ['c_langsam', Math.round(-d), e], ['f_locker']]); diag.push([0.9, ['g_langsam'], 1]); Z.vgl[1] = ['t_v5']; }
    }
  }
  let rekord = false;
  if (v.n >= 3 && t.gps && t.km >= 3 && (LAUF.has(t.sport) || t.sport === 'bike') && !falsch) {
    if (v.bestePace && t.pace < v.bestePace * 0.99 && t.pace > 0) rekord = 'pb'; else if (v.weiteste && t.km > v.weiteste * 1.05) rekord = 'weit';
    if (rekord) { P.vgl += 0.8; beweis('rekord'); pro.push([2, rekord === 'pb' ? ['p_pb'] : ['p_weit', rund(t.km)]]); diag.push([2, rekord === 'pb' ? ['g_pb'] : ['g_weit', rund(t.km)], 0]); Z.vgl[1] = ['t_v6']; }
  }
  const top = kraft[0]; let prDelta = null;
  if (top && (top.art === 'pr' || top.art === 'mehr')) {
    prDelta = { label: top.label, w: top.w, reps: top.reps, diff: top.diff, art: top.art }; const kg = top.w > 0;
    if (top.art === 'pr') { P.vgl += kg && top.diff >= 2.5 ? 0.8 : 0.6; beweis('pr'); beweis('rekord'); pro.push([2, kg ? ['p_pr', top.label, top.w, top.reps, top.diff] : ['p_prk', top.label, top.reps, top.diff]]); diag.push([2, ['g_pr', top.label], 0]); Z.vgl = [['v_pr', top.label], ['t_v11']]; }
    else { P.vgl += 0.4; beweis('mehr'); pro.push([1.4, top.diff > 0 ? (kg ? ['p_steig', top.label, top.diff] : ['p_steigk', top.label, top.diff]) : ['p_vol', top.label, top.vol]]); diag.push([1.3, ['g_steig', top.label], 0]); Z.vgl = [['v_pr', top.label], ['t_v12']]; }
  } else if (top && Z.vgl[0][0] === 'v_neu') Z.vgl = [['v_pr', top.label], [top.art === 'erst' ? 't_v13' : 't_v2']];
  if (min >= 90 && e >= 8) beweis('lang');

  // 6) Leistungs-Niveau: eigene Angabe neben der Note, in der Note höchstens ein kleiner Bonus
  let benchmark = null;
  if (nv) {
    const st = nv.n >= 9.5 ? 5 : nv.n >= 8.7 ? 4 : nv.n >= 7.5 ? 3 : nv.n >= 6 ? 2 : nv.n >= 4.5 ? 1 : 0; const l = nv.art === 'lauf';
    benchmark = [[l ? 'b_lauf' : 'b_rad'], l ? ['v_zehn', nv.wert] : ['v_kmh', nv.wert], [`t_n${st}`], nv.naechste ? [l ? 'f_niv' : 'f_nivr', nv.naechste] : null];
    if (nv.n >= 7.5 && !erhol) { P.niveau = rund(linie([[7.5, 0.3], [10, 0.6]], nv.n)); if (e >= 7) beweis('niveau'); zeile('niveau', benchmark[1], [`t_n${st}`]); }
  }
  const stark = kraft.length ? kraft.reduce((b, x) => (x.w > b.w ? x : b)) : null; if (stark && t.sport === 'strength' && stark.w > 0) benchmark = [['b_kraft'], ['v_satz', stark.label, stark.w, stark.reps], null, null];

  // 7) Belastung der letzten Tage
  const ueber = v.loadStatus === 'ueberlast' && !erhol;
  if (ueber && e >= 7) { P.last = -0.3; zeile('last', v.loadRatio > 1.5 ? ['v_plus', Math.round((v.loadRatio - 1) * 100)] : ['v_hart', Math.max(v.hart3, v.reihe || 0)], ['t_l1']); con.push([1.1, v.loadRatio > 2 ? ['c_last2'] : v.loadRatio > 1.5 ? ['c_last', Math.round((v.loadRatio - 1) * 100)] : ['c_hart', Math.max(v.hart3, (v.reihe || 1) - 1)], ['f_ruhe']]); }

  // 8) Was nicht stimmen kann, bleibt draußen
  const zaehlt = !!zaehlWort(t.sport, 'de'); const handy = zaehlt ? ['f_handy', t.sport] : ['f_handy2'];
  if (nurUhr) { max(0, 'o_starr'); con.push([5, ['c_starr'], handy]); diag.push([5, ['g_starr'], 1]); if (art === 'dichte') zeile('dichte', ['v_unb'], ['t_b0']); else if (art === 'beweg') zeile('beweg', ['v_proz', 0], ['t_b0']); }
  // Beim Boxen, Schwimmen oder im Gym liegt das Handy eben im Spind. Das kostet nichts, nur nach oben ist ohne Beleg Schluss.
  else if (starr) { max(7, zaehlt ? 'o_spind' : 'o_spind2'); zeile(art === 'dichte' ? 'dichte' : art === 'beweg' ? 'beweg' : 'tempo', ['v_unb'], ['t_b3']); }
  if (auto) { max(3.9, 'o_fake'); con.push([6, ['c_auto', t.pace], ['f_stopp']]); diag.push([6, ['g_auto', t.pace], 1]); zeile('tempo', ['v_pace', t.pace], ['t_t8']); } else if (gehRad) { max(3.9, 'o_fake'); con.push([6, ['c_geh', t.kmh], ['f_sport']]); diag.push([6, ['g_geh', t.kmh], 1]); zeile('tempo', ['v_pace', t.pace], ['t_t8']); }
  if (lauf && t.spm >= 135 && t.spm < 160 && !erhol) con.push([0.3, ['c_spm', t.spm], ['f_spm']]);

  // 9) Obergrenzen in klaren Worten. Ohne Beleg für etwas Besonderes ist bei 7 Schluss, ab 8,5 braucht es zwei, ab 9,5 vier oder einen Rekord.
  const b = beweise.size - (beweise.has('pr') ? 1 : 0); const voll = min >= 45 || (lauf && t.km >= 5);
  if (hand) max(7, 'o_hand'); else if (erhol) max(8, 'o_rec'); else if (grund) max(rekord || beweise.has('form') ? 9 : 8.4, 'o_base'); else if (wieder) max(8.4, 'o_com');
  else { if (!b) max(7, `o_1${g}`); if (b < 2 || !voll) max(8.4, `o_2${g}`); if (!((rekord || beweise.has('pr')) && e >= 8 && b >= 3) && b < 4) max(9.4, 'o_b3'); }
  let boden = 2; let n = Object.values(P).reduce((x, y) => x + y, 0);
  if (nichts) { deckel = 1.9; boden = 0; n = min < 1 ? 0 : (Math.min(5, min) / 5) * 1.9; Object.keys(P).forEach((k) => { P[k] = 0; }); P.dauer = n; warum = null; } else if (nurUhr) { boden = 0; n = 0; }
  if (min >= 30 && e >= 5 && q <= 0.12 && deckel >= 6 && !con.some((x) => x[0] >= 1)) boden = 6;
  const note = rund(klemm(n, boden, deckel)); if (n < boden) P.dauer += boden - n;

  // Diagnose: ein Urteil, ein Grund
  diag.sort((x, y) => y[0] - x[0]); const gut = note >= 6; const weil = (gut ? diag.find((x) => !x[2] && x[0] >= 0.5) : diag.find((x) => x[2])) || diag[0];
  const kopf = note < 2 ? (nurUhr ? ['u_still'] : ['u_kurz', t.aktiv]) : falsch ? ['u_fake'] : q > 0.5 ? ['u_pause'] : erhol && gut ? ['u_rec'] : grund && gut ? ['u_base'] : wiederGut && gut ? ['u_com'] : note < 4 ? ['u3'] : note < 5 ? ['u4'] : note < 6 ? ['u5'] : note <= 7 ? ['u6'] : note < 7.5 ? ['u7'] : note < 8.5 ? ['u8'] : note < 9.5 ? ['u9'] : ['u10'];
  const z = [kopf, note < 2 && !nurUhr ? null : weil && weil[1]].filter(Boolean);

  // Stärken: jede mit einer echten Zahl. Unter 3,0 höchstens ein trockener Fakt.
  if (note >= 3) for (const x of [min < 30 && e >= 6 && ['p_kurzhart', e], v.n14 >= 2 && ['p_serie', v.n14 + 1], mitWeg && !hand && ['p_km', rund(t.km)], ['p_fakt', t.aktiv]]) if (x && pro.filter((y) => y[1]).length < (x[0] === 'p_fakt' ? 1 : 2)) pro.push([0.1, x]);
  // Was schon im Urteil steht, wird hier nicht noch einmal gesagt
  pro.sort((x, y) => y[0] - x[0]); const gesagt = weil && note >= 2 ? DOPPELT[weil[1][0]] || [] : []; const echt = pro.filter((x) => x[1]); const rest0 = echt.filter((x) => !gesagt.includes(x[1][0]));
  const p = note < 3 ? (note >= 2 ? [['p_fakt', t.aktiv]] : []) : (rest0.length ? rest0 : echt.slice(-1)).slice(0, 3).map((x) => x[1]);
  // Kritik: jede Ursache genau einmal. Lieber ein klarer Punkt als zwei halbe.
  if (note >= 9.5) con.push([0.3, ['c_erhol'], ['f_halte']]);
  con.sort((x, y) => y[0] - x[0]); const da = new Set(); const kritik = con.filter((x, i) => !nichts || i === 0).filter((x) => { const k = GRUND[x[1][0]] || x[1][0]; if (da.has(k)) return false; da.add(k); return true; }).filter((x, i) => x[0] >= 0.3 || (i === 0 && note < 7.5)).slice(0, 3);

  // Fokus: was du beim nächsten Mal konkret tust. Zu viel Belastung geht vor, dann der größte Fehler, dann der nächste kleine Schritt.
  const f = []; const nimm = (x) => { if (x && f.length < 2 && !f.some((y) => y[0] === x[0] && !(x[0].startsWith('f_prog') && y[1] !== x[1]))) f.push(x); };
  const ziele = nichts || t.sport !== 'strength' || note < 4 ? [] : [...kraft].sort((x, y) => (y.w > 0) - (x.w > 0)).map(naechsterSatz).map((x) => (x.art === 'koerper' ? ['f_prog0', x.label] : [x.art === 'reps' ? 'f_prog1' : 'f_prog', x.label, x.w, x.reps]));
  if (ueber) nimm(['f_ruhe']); if (note < 2) nimm(['f_20']); nimm(ziele[0]);
  kritik.filter((x) => x[2] && !(note < 2 && x[2][0] === 'f_min')).forEach((x) => nimm(x[2]));
  nimm(ziele[1]); if (erhol) nimm(['f_nachrec']); else if (wieder) nimm(['f_com']); else if (nv && nv.art === 'lauf' && note >= 6) { const zehn = nv.wert / 10; nimm(e >= 7 ? ['f_zlocker', Math.round((zehn + 60) / 5) * 5] : ['f_ztempo', Math.round((zehn + 10) / 5) * 5]); }
  if (!f.length) nimm(['strength', 'hybrid', 'bike', 'yoga', 'swim'].includes(t.sport) ? [`f_${t.sport}`] : LAUF.has(t.sport) ? ['f_run'] : note >= 7.5 || e >= 8 ? ['f_halte'] : ['f_mehr']);

  // Wie viel wissen wir? Ein Hinweis, was beim nächsten Mal mehr bringt. Keine Kritik, darum kostet er hier nichts.
  const luecke = nichts || nurUhr || falsch ? null : hand ? ['duenn', ['d_hand']] : !e ? ['duenn', ['d_rpe']] : STRECKE.has(t.sport) && !mitWeg ? ['duenn', ['d_gps']] : starr ? ['duenn', zaehlt ? ['d_spind', t.sport] : ['d_spind2']] : SAETZE.has(t.sport) && !t.saetze ? ['duenn', ['d_saetze', t.sport]] : t.sport === 'strength' && !t.saetzeMitGewicht ? ['mittel', ['d_gewicht']] : null;

  // Rechnung: jede Zeile mit Punkten, dazu die Obergrenze, wenn sie gegriffen hat
  const r = [...(P.niveau && !nichts ? ['niveau'] : []), 'dauer', 'rpe', 'pause', art, 'vgl', ...(P.last ? ['last'] : [])].map((k) => [k, Z[k][0], rund(P[k === 'dichte' || k === 'beweg' ? 'tempo' : k]), Z[k][1]]); const summe = r.reduce((s, x) => s + x[2], 0); const lang0 = r.findIndex((x) => x[0] === 'dauer');
  if (warum && summe - note >= 0.05) r.push(['grenze', ['v_max', rund(deckel)], rund(note - summe), [warum, t.sport]]); else { const rest = rund(note - summe); if (Math.abs(rest) >= 0.05) r[lang0][2] = rund(r[lang0][2] + rest); }
  const c = { v: VERSION, z, r, p, c: kritik.map((x) => x[1]), f, m: modus, ...(modus === 'quality' && e >= 7 ? { h: 1 } : {}), ...(v.loadStatus !== 'neu' && !nichts && !nurUhr ? { l: v.loadStatus } : {}), ...(benchmark ? { b: benchmark } : {}), ...(luecke ? { d: luecke } : {}) };
  return { ...sprich(c, note, lang), c, rahmen: [boden, rund(deckel)], von: 'regel', prDelta, medPauseSek: t.sport === 'strength' && iv.length >= 3 ? median(iv) : null };
}
/** Kennungen → Worte in der gewünschten Sprache */
export function sprich(k, score, lang = 'de') {
  const s = (l) => (l || []).map((x) => satz(x, lang)).filter(Boolean); const eins = (x) => (x ? satz(x, lang) : '');
  const breakdown = (k.r || []).map(([id, wert, pkt, text]) => ({ id, name: satz([`r_${id}`], lang), wert: satz(wert, lang), pkt, text: satz(text, lang) })).filter((x) => x.name);
  return {
    score, verdict: stufe(score), wort: urteil(score, lang), summary: s(k.z).join(' '), breakdown, pros: s(k.p), cons: s(k.c), next_focus: s(k.f),
    modus: k.m || 'quality', modusWort: k.m === 'quality' && !k.h ? '' : eins([`m_${k.m}`]), loadStatus: k.l || 'neu', last: k.l && k.l !== 'neu' ? eins([`l_${k.l}`]) : '',
    benchmark: k.b ? { label: eins(k.b[0]), wert: eins(k.b[1]), stufe: eins(k.b[2]), naechste: eins(k.b[3]) } : null, datenLage: k.d ? { stufe: k.d[0], hinweis: eins(k.d[1]) } : null,
  };
}

const texte = (l, n, max = 160) => (Array.isArray(l) ? l : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.replace(/\s+/g, ' ').trim().slice(0, max)).slice(0, n);
/** Antwort der KI prüfen: Form stimmt, Note im erlaubten Rahmen, höchstens 1,5 Punkte neben dem Regelwerk. Sonst null.
    Das Urteil und die Rechnung bleiben immer unsere, die KI liefert nur die Sätze. Die ältere Form mit „saetze“ geht weiter. */
export function pruefeKI(k, r, lang = 'de') {
  if (!k || typeof k !== 'object' || !Number.isFinite(Number(k.score))) return null;
  const alt = texte(k.saetze, 3, 180); const summary = typeof k.summary === 'string' && k.summary.trim() ? k.summary.replace(/\s+/g, ' ').trim().slice(0, 280) : alt.slice(0, 2).join(' '); if (summary.length < 8 || (!k.summary && alt.length < 2)) return null;
  const roh = Number(k.score); const score = rund(klemm(klemm(roh, r.score - 1.5, r.score + 1.5), r.rahmen[0], r.rahmen[1]));
  if (Math.abs(roh - score) > 1.5) return null; // Text und Note würden nicht mehr zusammenpassen
  // Bei Erholung, Grundlage und Wiedereinstieg ist locker richtig. Sagt die KI etwas anderes, gelten unsere Sätze. Der erste Fokus kommt immer aus den Regeln.
  const pros = score < 3 ? r.pros.slice(0, 1) : texte(k.pros, 3); const locker = ['base', 'recovery', 'comeback'].includes(r.modus); const cons = texte(k.cons, 3).filter((x) => !(locker && /zu (locker|leicht|wenig anstreng)|too (easy|light)|trop (facile|léger|tranquille)/i.test(x)));
  const f = [...new Set([r.next_focus[0], ...texte(k.next_focus, 2), alt[2]].filter(Boolean))].slice(0, 2);
  return { ...r, score, verdict: stufe(score), wort: urteil(score, lang), summary, pros: pros.length || score < 3 ? pros : r.pros, cons: cons.length ? cons : r.cons, next_focus: f, breakdown: angleich(r.breakdown, score), von: 'ki' };
}
/** Die Rechnung geht immer auf: Weicht die Note ab (KI, älterer Stand), trägt die letzte Zeile den Rest */
function angleich(b, score) { const rest = rund(score - b.reduce((s, x) => s + x.pkt, 0)); if (Math.abs(rest) < 0.05 || !b.length) return b; const l = b.map((x) => ({ ...x })); const g = l.find((x) => x.id === 'grenze') || l[l.length - 1]; g.pkt = rund(g.pkt + rest); return l; }

/** Alles, was die Coach-Seite zeigt, für jedes Workout. Fehlen die neuen Felder (alte Einträge), wird auch die Note aus den echten Daten neu gerechnet. */
const merk = new WeakMap();
export function coachFuer(act, acts = [], lang = 'de') {
  const alt = merk.get(act); const key = `${lang}|${acts.length}|${act.score || 0}`; if (alt && alt.key === key) return alt.x;
  const k = act.tele && act.tele.c; const ki = act.von === 'ki' && act.tele && act.tele.k; let x;
  if (act.score > 0 && k && k.v === VERSION && !(ki && ki.l === lang)) x = { ...sprich(k, act.score, lang), von: 'regel' };
  else { x = bewerte(telemetrie(act, acts), lang); if (ki && act.score > 0) x = { ...x, score: act.score, verdict: stufe(act.score), wort: urteil(act.score, lang) }; }
  if (ki && ki.l === lang) x = { ...x, summary: ki.s || x.summary, pros: ki.p && ki.p.length ? ki.p : x.pros, cons: ki.n && ki.n.length ? ki.n : x.cons, next_focus: ki.f && ki.f.length ? ki.f : x.next_focus, von: 'ki' };
  x.breakdown = angleich(x.breakdown, x.score); merk.set(act, { key, x }); return x;
}
/** Nur die Zahl, für Listen und Schnitte. Jedes Workout hat genau eine Note, überall dieselbe. */
export const noteVon = (act, acts = []) => { const c = act.tele && act.tele.c; return act.score > 0 && ((c && c.v === VERSION) || (act.tele && act.tele.k) || act.fremd) ? act.score : coachFuer(act, acts, 'de').score; };
/** Der Wochenschnitt als eigene Analyse, gleiche Form. Statt der Faktoren stehen die einzelnen Workouts da. name(einheit) → „Mi · Kraft“ */
export function coachWoche(bild, acts = [], lang = 'de', name = () => '') {
  const l = bild.einheiten.map((x) => ({ ...x, c: coachFuer(x.act, acts, lang), name: name(x) })); const nach = [...l].sort((a, b) => b.c.score - a.c.score); const score = bild.note; const n = l.length; const s = (c) => satz(c, lang); if (!n || !score) return null;
  const hoch = nach[0].c.score; const tief = nach[n - 1].c.score; const kurz = l.filter((x) => x.min < 20).length; const laeuft = bild.heute >= 0; const tageBisher = laeuft ? bild.heute + 1 : 7; const einTag = bild.konstanz <= 1 && tageBisher >= 5; const mit = (x, t) => (t ? `${x.name}: ${t}` : null);
  // Balance: Wer besser werden will, trainiert meistens locker und selten richtig hart. Verteilung: Ruhetage dazwischen statt alles am Stück.
  const mitE = l.filter((x) => muehe(x.act)); const hart = mitE.filter((x) => muehe(x.act) >= 7).length; const locker = mitE.length - hart; const genug = mitE.length >= 3; const tage = [...new Set(l.map((x) => tagNr(x.start)))].sort((a, b) => a - b); const block = tage.length >= 3 && tage[tage.length - 1] - tage[0] + 1 === tage.length;
  const nurHart = genug && !locker; const nurLocker = genug && !hart; const verteilt = tage.length >= 3 && !block;
  const summary = [s(n === 1 ? ['wo_1', bild.min * 60] : ['wo_n', n, bild.min * 60]), nurHart ? s(['wo_hart']) : nurLocker ? s(['wo_locker']) : n > 1 ? s(hoch - tief >= 0.5 ? ['wo_spanne', hoch, tief] : ['wo_gleich']) : nach[0].c.summary.split('. ')[0].replace(/\.?$/, '.')].join(' ');
  const pros = score < 3 ? [] : [genug && hart > 0 && locker >= hart && s(['wp_misch', locker, hart]), verteilt ? s(['wp_verteilt', tage.length]) : bild.konstanz >= 4 && s(['wp_tage', bild.konstanz]), ...nach.filter((x) => x.c.score >= 6).slice(0, 2).map((x) => mit(x, x.c.pros[0]))].filter(Boolean).slice(0, 3);
  const cons = [nurHart && s(['wc_vollgas', hart]), nurLocker && s(['wc_komfort', locker]), block && tage.length >= 4 && s(['wc_block', tage.length]), kurz > 1 && s(['wc_kurz', kurz, n]), einTag && s(['wc_tage']), ...[...nach].reverse().slice(0, 2).map((x) => mit(x, x.c.cons[0]))].filter(Boolean).slice(0, 3);
  // Das nächste Workout: Erholung, Grundlage oder ein harter Reiz, je nach den letzten 72 Stunden und dem, was der Woche fehlt
  const letzte = l.reduce((a, b) => (b.start > a.start ? b : a)); const drei = acts.filter((x) => x && letzte.start - x.start < 3 * DAY && x.start <= letzte.start && muehe(x) >= 8).length; const status = letzte.c.loadStatus;
  const next = !laeuft || !mitE.length ? null : status === 'ueberlast' || drei >= 2 ? s(['wf_ruhe']) : nurHart || (hart > locker && muehe(letzte.act) >= 7) ? s(['wf_basis']) : nurLocker || !hart ? s(['wf_hart']) : muehe(letzte.act) >= 7 ? s(['wf_basis']) : s(['wf_mehr']);
  const next_focus = [...new Set([next || nach[n - 1].c.next_focus[0], einTag ? s(['wf_tage']) : next ? null : nach[n - 1].c.next_focus[1]].filter(Boolean))].slice(0, 2);
  return { score, verdict: stufe(score), wort: urteil(score, lang), summary, breakdown: [], pros, cons, next_focus, einheiten: l, von: 'regel', loadStatus: status, last: laeuft ? letzte.c.last : '', modusWort: '', benchmark: null, datenLage: null };
}
/** Fertige Bewertung ans Workout heften, so wird sie gespeichert */
export function hefte(act, n, lang = 'de') {
  const kurz = (l) => l.slice(0, 3).map((x) => x.slice(0, 140)); const k = n.von === 'ki' ? { l: lang, s: n.summary.slice(0, 260), p: kurz(n.pros), n: kurz(n.cons), f: kurz(n.next_focus) } : null;
  const tele = { ...(act.tele || {}), c: n.c }; delete tele.k; if (k) tele.k = k;
  return { ...act, score: n.score, wort: n.wort, coach: [n.summary, n.next_focus[0]].filter(Boolean).join(' ').slice(0, 600), von: n.von, tele };
}
export const benote = (act, acts, lang = 'de') => hefte(act, bewerte(telemetrie(act, acts), lang), lang);
