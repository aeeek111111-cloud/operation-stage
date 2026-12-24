/* Der Coach: Note von 0,0 (nichts gemacht) bis 10,0 (Triathleten-Niveau), nur aus gemessenen Daten, mit offener Rechnung. Eine einzige Stelle für alle Workouts: live, alt, von Hand, GPX, Health.
   Läuft komplett auf dem Handy. Antwortet die KI, darf sie nur innerhalb derselben Grenzen benoten (pruefeKI). */
import { satz, stufe, urteil } from './coachTexte.js';
import { zaehlWort } from './zaehlwort.js';

const klemm = (v, a, b) => Math.min(b, Math.max(a, v));
const rund = (v) => Math.round(v * 10) / 10;
const schnitt = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const linie = (pkt, x) => { if (x <= pkt[0][0]) return pkt[0][1]; for (let i = 1; i < pkt.length; i += 1) if (x <= pkt[i][0]) { const [a, va] = pkt[i - 1]; const [b, vb] = pkt[i]; return va + ((x - a) / (b - a)) * (vb - va); } return pkt[pkt.length - 1][1]; };
const LAUF = new Set(['run', 'trail']); const STRECKE = new Set(['run', 'trail', 'walk', 'hike', 'bike', 'row']);
const SAETZE = new Set(['strength', 'hybrid', 'climb']);

/* ── Niveau: Laufen und Rad messen sich an echten Zeiten, nicht nur an dir selbst ───────── */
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
    return { art: 'lauf', n, wert: Math.round(roh * 60), naechste: n < 9.9 ? Math.round((suchX(ZEHN, Math.min(10, Math.floor(n * 2 + 1.2) / 2)) / g) * 60) : null };
  }
  if (t.sport === 'bike' && t.km >= 10 && t.kmh <= 55) {
    const roh = t.kmh * (t.km / 40) ** 0.06 + Math.min(8, (hoch / t.km) * 0.3); const n = linie(RAD, roh / (g < 0.95 ? g + 0.03 : g));
    return { art: 'rad', n, wert: rund(t.kmh), naechste: n < 9.9 ? rund(t.kmh + Math.max(0.5, suchX(RAD, Math.min(10, Math.floor(n * 2 + 1.2) / 2)) * (g < 0.95 ? g + 0.03 : g) - roh)) : null };
  }
  return null;
}

/** Was die eigenen früheren Workouts hergeben. acts = alle, a = dieses hier */
export function vergleiche(acts, a) {
  const vor = (acts || []).filter((x) => x && x.id !== a.id && x.start < a.start && x.min >= 5);
  const gleich = vor.filter((x) => x.sport === a.sport).sort((x, y) => y.start - x.start);
  const kurz = (x) => ({ min: Math.round(x.min), km: rund(x.km || 0), pace: x.km >= 1 ? Math.round((x.min * 60) / x.km) : null, rpe: (x.tele && x.tele.rpe) || null, note: x.score || null });
  const tage = (l, n) => l.filter((x) => a.start - x.start < n * 86400000);
  const l14 = tage(gleich, 14); const mitKm = gleich.filter((x) => x.km >= 1 && x.source !== 'manual'); const rpes = l14.map((x) => x.tele && x.tele.rpe).filter((x) => x > 0);
  const aehnlich = mitKm.filter((x) => x.km >= (a.km || 0) * 0.9).map((x) => (x.min * 60) / x.km);
  return {
    letzte: gleich.slice(0, 5).map(kurz), n: gleich.length, n14: l14.length, min14: schnitt(l14.map((x) => x.min)), km14: schnitt(l14.filter((x) => x.km > 0).map((x) => x.km)), rpe14: rpes.length >= 3 ? rund(schnitt(rpes)) : null,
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
    splits: x.splits || [], hoehe: x.hoehe == null ? null : x.hoehe, kcal: a.cal || 0, rpe: x.rpe || null, saetze: x.saetze || 0, bewegung: x.bew == null ? null : x.bew, gps: !!x.gps || (a.source === 'gpx' && km > 0),
    hand: a.source === 'manual', gemessen: x.aktiv > 0, vergleich: vergleiche(acts, a),
  };
}

/** Note, Urteil, Diagnose, Rechnung, Stärken, Kritik und Fokus. rahmen = [von, bis], in dem auch die KI bleiben muss */
export function bewerte(t, lang = 'de') {
  const min = t.aktiv / 60; const v = { letzte: [], n: 0, n14: 0, ...(t.vergleich || {}) }; const sp = leseSplits(t.splits); const mitWeg = t.km >= 0.3; const lauf = LAUF.has(t.sport) && mitWeg;
  const huegel = t.hoehe > 0 && t.km > 0 ? t.hoehe / t.km > 15 : false; const sek = SAETZE.has(t.sport); const hand = !!t.hand;
  let deckel = 10; let warum = null; const max = (n, c) => { if (n < deckel) { deckel = n; warum = c; } };
  const P = { dauer: 0, rpe: 0, pause: 0, tempo: 0, vgl: 0, niveau: 0 }; const nv = min >= 5 ? niveau(t) : null; const beweise = []; const beweis = (x) => { if (!hand) beweise.push(x); };
  const pro = []; const con = []; const diag = []; // [Gewicht, Kennung, (Fokus)]
  const Z = {}; const zeile = (k, wert, text) => { Z[k] = [wert, text]; };

  // 1) Dauer und Anstrengung tragen die Note. Ein schneller Wettkampf über 5 km ist kurz und trotzdem stark.
  const schnell = nv && nv.n >= 7.5 && t.rpe >= 8;
  P.dauer = 2.4 + linie([[5, 0], [10, 0.3], [15, 1], [20, 1.7], [30, 2.6], [45, 3], [60, 3.3], [90, 3.6], [120, 3.8], [180, 4.2], [300, 4.6]], min);
  let rpe = t.rpe; if (rpe && v.immerHart) rpe = Math.max(1, rpe - 1);
  P.rpe = rpe ? linie([[1, -1.2], [3, -0.3], [4, 0.5], [5, 1.1], [6, 1.3], [7, 1.6], [8, 2.1], [9, 2.4], [10, 2.5]], rpe) : 0.9;
  if (min < 10) max(3.4, 'o_kurz'); else if (min < 20) max(schnell ? 7.4 : t.rpe >= 9 ? 5.9 : 5.4, 'o_kurz'); else if (min < 30) max(schnell ? 8.4 : t.rpe >= 9 ? 6.9 : 6.4, 'o_kurz');
  zeile('dauer', ['v_zeit', t.aktiv], [min < 5 ? 't_d0' : min < 20 ? 't_d1' : min < 30 ? 't_d2' : min < 45 ? 't_d3' : 't_d4']);
  if (min < 30) { con.push(min < 20 ? [t.aktiv < 90 ? 7 : 2.6, [t.aktiv < 90 ? 'c_sek' : 'c_kurz', t.aktiv], ['f_min', min < 10 ? 20 : min < 20 ? 30 : 40]] : [1, ['c_knapp', t.aktiv], ['f_min', 40]]); diag.push([min < 20 ? 2.2 : 0.9, ['g_kurz', t.aktiv], 1]); }
  else { pro.push(min >= 45 ? [0.75, ['p_dauer', t.aktiv]] : [0.45, ['p_dauer30', t.aktiv]]); if (min < 45) con.push([0.24, ['c_mittel', t.aktiv], ['f_min', 45]]); }
  zeile('rpe', t.rpe ? ['v_rpe', t.rpe] : ['v_leer'], [!t.rpe ? 't_i0' : v.immerHart ? 't_i5' : t.rpe <= 3 ? 't_i1' : t.rpe <= 5 ? 't_i2' : t.rpe <= 7 ? 't_i3' : 't_i4']);
  if (!rpe) { max(6.9, 'o_rpe'); con.push([0.8, ['c_ohnerpe'], ['f_rpe']]); diag.push([0.2, ['g_ohnerpe'], 1]); }
  else if (t.rpe <= 3) { max(3.9, 'o_leicht'); con.push([2, v.rpe14 && t.rpe <= v.rpe14 - 1.5 ? ['c_unter', t.rpe, v.rpe14] : ['c_leicht', t.rpe], [v.hart3 ? 'f_erhol' : 'f_hart', 6]]); diag.push([2, ['g_leicht', t.rpe], 1]); }
  else {
    if (v.rpe14 && t.rpe <= v.rpe14 - 1.5) con.push([1.4, ['c_unter', t.rpe, v.rpe14], ['f_hart', Math.round(v.rpe14)]]); else if (t.rpe <= 5) con.push([0.7, ['c_locker', t.rpe], ['f_hart', 7]]);
    if (min >= 30) { if (rpe >= 8) beweis('hart'); pro.push(t.rpe >= 8 ? [1.3, ['p_rpe8', t.rpe, t.aktiv]] : t.rpe >= 6 ? [0.55, ['p_rpe6', t.rpe]] : [0, null]); diag.push([rpe >= 8 ? 0.8 : 0.5, ['g_rpe', t.rpe, t.aktiv], 0]); }
  }

  // Laufen und Rad: Zwei Drittel der Note sind dein echtes Tempo, der Rest Dauer und Anstrengung
  if (nv) {
    P.dauer *= 0.35; P.rpe *= 0.35; P.niveau = 0.65 * nv.n; const st = nv.n >= 9.5 ? 5 : nv.n >= 8.7 ? 4 : nv.n >= 7.5 ? 3 : nv.n >= 6 ? 2 : nv.n >= 4.5 ? 1 : 0;
    zeile('niveau', nv.art === 'lauf' ? ['v_zehn', nv.wert] : ['v_kmh', nv.wert], [`t_n${st}`]);
    if (nv.n >= 7.5) pro.push([nv.n >= 8.7 ? 1.6 : 1, nv.art === 'lauf' ? ['p_niv', nv.wert] : ['p_nivr', nv.wert]]);
    if (nv.naechste) con.push([nv.n < 6 ? 0.9 : 0.55, nv.art === 'lauf' ? ['c_niv', nv.wert] : ['c_nivr', nv.wert], nv.art === 'lauf' ? ['f_niv', nv.naechste] : ['f_nivr', nv.naechste]]);
    diag.push([nv.n >= 7.5 ? 1.05 : 0.95, [`g_n${st}`, nv.wert], nv.n >= 6 ? 0 : 1]);
  }

  // 2) Pausen
  const q = t.pausenanteil; const pz = Math.round(q * 100);
  if (q > 0.4) { P.pause = -2; max(3.9, 'o_pause'); } else if (q > 0.25) { P.pause = -1; max(5.9, 'o_pause'); } else if (q > 0.12) P.pause = -0.4;
  zeile('pause', t.gemessen ? ['v_proz', pz] : ['v_unb'], [!t.gemessen ? (hand ? 't_hand' : 't_fehlt') : q > 0.4 ? 't_p4' : q > 0.25 ? 't_p3' : q > 0.12 ? 't_p2' : q > 0.05 ? 't_p1' : 't_p0']);
  if (q > 0.12) { con.push([q * 6, [q > 0.25 ? 'c_pause' : 'c_pausek', pz], ['f_pause', q > 0.25 ? 20 : 10]]); diag.push([q * 6, ['g_pause', pz], 1]); } else if (t.gemessen && min >= 25 && q <= 0.05) pro.push([0.5, pz ? ['p_pause', pz] : ['p_durch']]);

  // 3) Tempo, Dichte oder Bewegung, je nach Sportart
  let art = 'tempo';
  if (lauf && sp) {
    const f = huegel ? 0.5 : 1; const d = sp.drift; const p = Math.round(Math.abs(d) * 100);
    if (d <= -0.01 && d > -0.12) { P.tempo += 0.7 * f; beweis('negativ'); pro.push([1.2, ['p_neg', Math.round(sp.b), Math.round(sp.a)]]); diag.push([1.2, ['g_neg'], 0]); zeile('tempo', ['v_pace', t.pace], ['t_t1']); }
    else if (d <= 0.02) { P.tempo += 0.4 * f; if (t.km >= 5 && sp.streu < 0.04 && t.rpe >= 7) beweis('konstant'); pro.push([0.8, ['p_konst', t.pace]]); diag.push([0.7, ['g_konst'], 0]); zeile('tempo', ['v_pace', t.pace], ['t_t2']); }
    else { P.tempo -= linie([[0.02, 0.1], [0.06, 0.6], [0.1, 1.1], [0.2, 2]], d) * f; if (d > 0.1 && !huegel) max(5.9, 'o_ein'); con.push([1 + d * 12, sp.ab ? ['c_ein', sp.ab, p] : ['c_lang', p], ['f_start', t.pace + 10]]); diag.push([1 + d * 12, sp.ab ? ['g_ein', sp.ab] : ['g_lang', p], 1]); zeile('tempo', ['v_pace', t.pace], d > 0.1 ? ['t_t4'] : d > 0.05 ? ['t_t7', p] : ['t_t3']); }
    if (sp.streu > 0.1 && !huegel && Math.abs(d) < 0.06) { P.tempo -= 0.4; con.push([0.8, ['c_schwank', Math.min(...t.splits), Math.max(...t.splits)], ['f_gleich', t.pace]]); diag.push([0.8, ['g_schwank'], 1]); }
  } else if (sek) {
    art = 'dichte'; const n = t.saetze; const proMin = n ? min / n : 0; zeile('dichte', n ? ['v_saetze', n, t.sport] : ['v_unb'], [n ? (min >= 25 && n >= 12 && proMin <= 4 ? 't_s1' : min >= 25 && proMin > 6 ? 't_s2' : 't_s3') : hand ? 't_hand' : 't_s4', t.sport]);
    if (n && min >= 25) { if (n >= 12 && proMin <= 4) { P.tempo += 0.3; if (rpe >= 8) beweis('dicht'); pro.push([0.7, ['p_dicht', n, t.aktiv, t.sport]]); diag.push([0.6, ['g_dicht', n, t.aktiv, t.sport], 0]); } else if (proMin > 6) { P.tempo -= 0.8; con.push([1.3, ['c_wenigs', n, t.aktiv, t.sport], ['f_saetze', Math.ceil(min / 4), t.sport]]); diag.push([1.3, ['g_wenigs', n, t.aktiv, t.sport], 1]); } }
    if (!n && !hand && min >= 10) con.push([0.35, ['c_ohnes', t.sport], ['f_zaehl', t.sport]]);
  } else if (STRECKE.has(t.sport)) zeile('tempo', mitWeg ? (t.sport === 'bike' || t.sport === 'row' ? ['v_unb'] : ['v_pace', t.pace]) : ['v_unb'], [mitWeg ? (t.splits.length ? 't_t5' : 't_t9') : 't_t6']);
  else { art = 'beweg'; zeile('beweg', t.bewegung != null ? ['v_proz', Math.round(t.bewegung * 100)] : ['v_unb'], [t.bewegung != null ? 't_b1' : hand ? 't_hand' : 't_b2']); }
  if (STRECKE.has(t.sport) && !mitWeg && min >= 5) { max(6.9, 'o_gps'); if (!hand) con.push([0.6, ['c_ohnegps'], ['f_gps']]); diag.push([0.6, ['g_ohnegps'], 1]); }
  if (t.hoehe >= 80 && mitWeg) pro.push([0.5, ['p_hoehe', Math.round(t.hoehe)]]);

  // 4) Vergleich mit dir selbst
  zeile('vgl', ['v_neu'], ['t_v0']);
  if (v.n14 >= 3 && v.min14 > 0) {
    const r = min / v.min14; const pr = Math.round(Math.abs(r - 1) * 100); zeile('vgl', ['v_plus', Math.round((r - 1) * 100)], ['t_v2']);
    if (r >= 1.15) { P.vgl += r >= 1.3 ? 0.5 : 0.3; if (min >= 30) beweis('mehr'); pro.push([0.9, ['p_mehr', pr]]); diag.push([0.9, ['g_mehr', pr], 0]); Z.vgl[1] = ['t_v1']; } else if (r <= 0.7) { P.vgl -= 0.5; con.push([1, ['c_weniger', pr], ['f_mass', Math.round(v.min14)]]); diag.push([1, ['g_weniger', pr], 1]); Z.vgl[1] = ['t_v3']; }
  }
  if (lauf && !huegel && t.km >= 2 && v.pace14 && v.n14 >= 3) {
    const d = v.pace14 - t.pace;
    if (d >= v.pace14 * 0.02) { P.vgl += 0.4; beweis('schneller'); pro.push([1, ['p_schnell', Math.round(d)]]); diag.push([1, ['g_schnell', Math.round(d)], 0]); Z.vgl[1] = ['t_v4']; } else if (d <= -v.pace14 * 0.05 && t.rpe >= 7) { P.vgl -= 0.4; con.push([0.9, ['c_langsam', Math.round(-d), t.rpe], ['f_locker']]); diag.push([0.9, ['g_langsam'], 1]); Z.vgl[1] = ['t_v5']; }
  }
  let rekord = false;
  if (v.n >= 5 && t.gps && t.km >= 3 && (LAUF.has(t.sport) || t.sport === 'bike')) {
    if (v.bestePace && t.pace < v.bestePace * 0.99 && t.pace > 0) rekord = 'pb'; else if (v.weiteste && t.km > v.weiteste * 1.05) rekord = 'weit';
    if (rekord) { P.vgl += 0.8; beweis('rekord'); pro.push([2, rekord === 'pb' ? ['p_pb'] : ['p_weit', rund(t.km)]]); diag.push([2, rekord === 'pb' ? ['g_pb'] : ['g_weit', rund(t.km)], 0]); Z.vgl[1] = ['t_v6']; }
  }
  if (min >= 90 && t.rpe >= 8) beweis('lang');
  if (v.hart3 >= 2 && t.rpe >= 8) con.push([1.1, ['c_hart', v.hart3], ['f_ruhe']]);

  // 5) Glaubwürdigkeit
  let falsch = false; const starr = t.bewegung != null && t.bewegung < 0.02 && !mitWeg && !t.saetze;
  const zaehlt = !!zaehlWort(t.sport, 'de'); const handy = zaehlt ? ['f_handy', t.sport] : ['f_handy2'];
  const nurUhr = starr && !t.rpe; // Uhr lief, Handy lag still, keine Sätze, keine Anstrengung: Da war nichts
  if (nurUhr) { max(0, 'o_starr'); con.push([5, ['c_starr'], handy]); diag.push([5, ['g_starr'], 1]); if (art === 'dichte') zeile('dichte', ['v_unb'], ['t_b0']); else if (art === 'beweg') zeile('beweg', ['v_proz', 0], ['t_b0']); }
  // Beim Boxen, Schwimmen oder im Gym liegt das Handy eben im Spind. Das kostet nichts, nur nach oben ist ohne Beleg Schluss.
  else if (starr) { max(7, zaehlt ? 'o_spind' : 'o_spind2'); con.push([0.45, ['c_spind'], handy]); zeile(art === 'dichte' ? 'dichte' : art === 'beweg' ? 'beweg' : 'tempo', ['v_unb'], ['t_b3']); }
  if (lauf && t.km >= 1 && t.pace < 170) { falsch = true; max(3.9, 'o_fake'); con.push([6, ['c_auto', t.pace], ['f_stopp']]); diag.push([6, ['g_auto', t.pace], 1]); zeile('tempo', ['v_pace', t.pace], ['t_t8']); } else if ((t.sport === 'walk' || t.sport === 'hike') && t.kmh > 11) { falsch = true; max(3.9, 'o_fake'); con.push([6, ['c_geh', t.kmh], ['f_sport']]); diag.push([6, ['g_geh', t.kmh], 1]); zeile('tempo', ['v_pace', t.pace], ['t_t8']); }
  if (hand) { con.push([0.75, ['c_hand'], ['f_live']]); diag.push([0.3, ['g_hand'], 1]); }

  // 6) Harte Grenzen. Mit gemessenem Niveau entscheidet das Tempo. Ohne: über 7,0 nur mit Beweis, über 8,4 mit zweien, über 9,4 mit vieren oder Rekord
  const b = beweise.length; const voll = min >= 45 || (lauf && t.km >= 8);
  if (nv) { if (!(t.rpe >= 8)) max(9.4, 'o_top'); } else { if (!b) max(7, hand ? 'o_hand' : 'o_b1'); if (b < 2 || !voll) max(8.4, 'o_b2'); if (!((rekord && t.rpe >= 8 && b >= 3) || b >= 4)) max(9.4, 'o_b3'); }
  let boden = 2; let n = P.dauer + P.rpe + P.pause + P.tempo + P.vgl + P.niveau; const nichts = min < 5 || (STRECKE.has(t.sport) && t.gps && !mitWeg && min < 10);
  if (nichts) { deckel = 1.9; boden = 0; n = min < 1 ? 0 : (Math.min(5, min) / 5) * 1.9; Object.assign(P, { dauer: n, rpe: 0, pause: 0, tempo: 0, vgl: 0, niveau: 0 }); warum = null; } else if (nurUhr) { boden = 0; n = 0; }
  if (!nv && min >= 30 && t.rpe >= 5 && q <= 0.12 && deckel >= 6 && !con.some((x) => x[0] >= 1)) boden = 6;
  const note = rund(klemm(n, boden, deckel)); if (n < boden) P.dauer += boden - n;

  // Diagnose: ein Urteil, ein Grund
  diag.sort((x, y) => y[0] - x[0]); const gut = note >= 6; const grund = (gut ? diag.find((x) => !x[2] && x[0] >= 0.5) : diag.find((x) => x[2])) || diag[0];
  const kopf = note < 2 ? (nurUhr ? ['u_still'] : ['u_kurz', t.aktiv]) : falsch ? ['u_fake'] : q > 0.5 ? ['u_pause'] : note < 4 ? ['u3'] : note < 5 ? ['u4'] : note < 6 ? ['u5'] : note <= 7 ? ['u6'] : note < 7.5 ? ['u7'] : note < 8.5 ? ['u8'] : note < 9.5 ? ['u9'] : ['u10'];
  const z = [kopf, note < 2 && !nurUhr ? null : grund && grund[1]].filter(Boolean);

  // Stärken: unter 3,0 wird nichts schöngeredet, höchstens ein trockener Fakt
  // Ab 3,0 zwei belegte Stärken, wo die Daten sie hergeben. Trocken, ohne Lob für Kürze.
  if (note >= 3) for (const x of [min < 30 && t.rpe >= 6 && ['p_kurzhart', t.rpe], v.n14 >= 2 && ['p_serie', v.n14 + 1], mitWeg && !hand && ['p_km', rund(t.km)], t.gemessen && !hand && ['p_live'], t.rpe && ['p_notiert']]) if (x && pro.filter((y) => y[1]).length < 2) pro.push([0.1, x]);
  pro.sort((x, y) => y[0] - x[0]); const p = note < 3 ? (note >= 2 ? [['p_fakt', t.aktiv]] : []) : pro.filter((x) => x[1]).slice(0, 3).map((x) => x[1]);
  // Kritik: nur, was in den Daten steht. Bei guten Noten sagt sie, was zur nächsten Stufe fehlt.
  if (note >= 9.5) con.push([0.3, ['c_erhol'], ['f_halte']]);
  else if (!nv && note >= 6 && (n > deckel - 0.35 || !con.length)) con.push([0.3, [deckel <= 7 && !hand ? 'c_b1' : deckel <= 8.4 ? 'c_b2' : 'c_b3', rund(deckel)], null]);
  if (note < 6) { if (!t.rpe && !t.saetze && !mitWeg) con.push([0.5, ['c_nix'], ['f_rpe']]); if (min < 20 && t.rpe) con.push([0.4, ['c_reiz'], ['f_hart', 7]]); }
  // Nie weniger als zwei Kritikpunkte: der Reihe nach, was die Daten sonst noch hergeben
  const grenze = note >= 9.5 || nv ? null : [deckel <= 7 && !hand ? 'c_b1' : deckel <= 8.4 ? 'c_b2' : 'c_b3', rund(deckel)];
  const reserve = [t.rpe >= 6 && t.rpe <= 7 && ['c_luft', t.rpe], !v.n ? ['c_erst'] : !v.n14 ? ['c_lange'] : v.n14 < 3 && ['c_selten', v.n14 + 1], v.min14 && Math.abs(min / v.min14 - 1) < 0.15 && ['c_gleich', v.min14 * 60], note >= 6 && grenze, min < 45 && ['c_mittel', t.aktiv], ['c_mehr', t.aktiv]].filter(Boolean);
  for (const x of reserve) if (con.length < 2 && !con.some((y) => y[1][0] === x[0] || (/^c_b\d/.test(x[0]) && /^c_b\d/.test(y[1][0])))) con.push([0.2, x, null]);
  con.sort((x, y) => y[0] - x[0]); const kritik = con.slice(0, 3);
  const mehr = [['strength', 'hybrid', 'bike', 'yoga', 'swim'].includes(t.sport) ? `f_${t.sport}` : LAUF.has(t.sport) ? 'f_run' : note >= 7.5 ? 'f_halte' : 'f_mehr'];
  const f = []; const nimm = (x) => { if (x && f.length < 2 && !f.some((y) => y[0] === x[0])) f.push(x); };
  if (note < 2) nimm(['f_20']); kritik.filter((x) => x[0] >= 0.3 && !(note < 2 && x[2] && x[2][0] === 'f_min')).forEach((x) => nimm(x[2] && x[2][0] === 'f_erhol' ? ['f_erhol'] : x[2])); if (note >= 6 || !f.length) nimm(mehr);

  // Rechnung: vier bis sechs Zeilen, dazu die Obergrenze, wenn sie gegriffen hat
  const r = [...(nv && !nichts ? ['niveau'] : []), 'dauer', 'rpe', 'pause', art, 'vgl'].map((k) => [k, Z[k][0], rund(P[k === 'dichte' || k === 'beweg' ? 'tempo' : k]), Z[k][1]]); const summe = r.reduce((s, x) => s + x[2], 0);
  if (warum && summe - note >= 0.05) r.push(['grenze', ['v_max', rund(deckel)], rund(note - summe), [warum, t.sport]]); else { const rest = rund(note - summe); if (Math.abs(rest) >= 0.05) r[0][2] = rund(r[0][2] + rest); }
  return { ...sprich({ z, r, p, c: kritik.map((x) => x[1]), f }, note, lang), c: { v: 3, z, r, p, c: kritik.map((x) => x[1]), f }, rahmen: [boden, rund(deckel)], von: 'regel' };
}
/** Kennungen → Worte in der gewünschten Sprache */
export function sprich(k, score, lang = 'de') {
  const s = (l) => (l || []).map((x) => satz(x, lang)).filter(Boolean);
  const breakdown = (k.r || []).map(([id, wert, pkt, text]) => ({ id, name: satz([`r_${id}`], lang), wert: satz(wert, lang), pkt, text: satz(text, lang) })).filter((x) => x.name);
  return { score, verdict: stufe(score), wort: urteil(score, lang), summary: s(k.z).join(' '), breakdown, pros: s(k.p), cons: s(k.c), next_focus: s(k.f) };
}

const texte = (l, n, max = 160) => (Array.isArray(l) ? l : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.replace(/\s+/g, ' ').trim().slice(0, max)).slice(0, n);
/** Antwort der KI prüfen: Form stimmt, Note im erlaubten Rahmen, höchstens 1,5 Punkte neben dem Regelwerk. Sonst null.
    Das Urteil und die Rechnung bleiben immer unsere, die KI liefert nur die Sätze. Die ältere Form mit „saetze“ geht weiter. */
export function pruefeKI(k, r, lang = 'de') {
  if (!k || typeof k !== 'object' || !Number.isFinite(Number(k.score))) return null;
  const alt = texte(k.saetze, 3, 180); const summary = typeof k.summary === 'string' && k.summary.trim() ? k.summary.replace(/\s+/g, ' ').trim().slice(0, 280) : alt.slice(0, 2).join(' '); if (summary.length < 8 || (!k.summary && alt.length < 2)) return null;
  const roh = Number(k.score); const score = rund(klemm(klemm(roh, r.score - 1.5, r.score + 1.5), r.rahmen[0], r.rahmen[1]));
  if (Math.abs(roh - score) > 1.5) return null; // Text und Note würden nicht mehr zusammenpassen
  const pros = score < 3 ? r.pros.slice(0, 1) : texte(k.pros, 3); const cons = texte(k.cons, 3); const f = texte(k.next_focus, 2); if (!f.length && alt[2]) f.push(alt[2]);
  return { ...r, score, verdict: stufe(score), wort: urteil(score, lang), summary, pros: pros.length || score < 3 ? pros : r.pros, cons: cons.length ? cons : r.cons, next_focus: f.length ? f : r.next_focus, breakdown: angleich(r.breakdown, score), von: 'ki' };
}
/** Die Rechnung geht immer auf: Weicht die Note ab (KI, älterer Stand), trägt die letzte Zeile den Rest */
function angleich(b, score) { const rest = rund(score - b.reduce((s, x) => s + x.pkt, 0)); if (Math.abs(rest) < 0.05 || !b.length) return b; const l = b.map((x) => ({ ...x })); const g = l.find((x) => x.id === 'grenze') || l[l.length - 1]; g.pkt = rund(g.pkt + rest); return l; }

/** Alles, was die Coach-Seite zeigt, für jedes Workout. Fehlen die neuen Felder (alte Einträge), wird auch die Note aus den echten Daten neu gerechnet. */
const merk = new WeakMap();
export function coachFuer(act, acts = [], lang = 'de') {
  const alt = merk.get(act); const key = `${lang}|${acts.length}|${act.score || 0}`; if (alt && alt.key === key) return alt.x;
  const k = act.tele && act.tele.c; const ki = act.von === 'ki' && act.tele && act.tele.k; let x;
  if (act.score > 0 && k && k.v === 3 && !(ki && ki.l === lang)) x = { ...sprich(k, act.score, lang), von: 'regel' };
  else { x = bewerte(telemetrie(act, acts), lang); if (ki && act.score > 0) x = { ...x, score: act.score, verdict: stufe(act.score), wort: urteil(act.score, lang) }; }
  if (ki && ki.l === lang) x = { ...x, summary: ki.s || x.summary, pros: ki.p && ki.p.length ? ki.p : x.pros, cons: ki.n && ki.n.length ? ki.n : x.cons, next_focus: ki.f && ki.f.length ? ki.f : x.next_focus, von: 'ki' };
  x.breakdown = angleich(x.breakdown, x.score); merk.set(act, { key, x }); return x;
}
/** Nur die Zahl, für Listen und Schnitte. Jedes Workout hat genau eine Note, überall dieselbe. */
export const noteVon = (act, acts = []) => { const c = act.tele && act.tele.c; return act.score > 0 && ((c && c.v === 3) || (act.tele && act.tele.k) || act.fremd) ? act.score : coachFuer(act, acts, 'de').score; };
/** Der Wochenschnitt als eigene Analyse, gleiche Form. Statt der fünf Faktoren stehen die einzelnen Workouts da. name(einheit) → „Mi · Kraft“ */
export function coachWoche(bild, acts = [], lang = 'de', name = () => '') {
  const l = bild.einheiten.map((x) => ({ ...x, c: coachFuer(x.act, acts, lang), name: name(x) })); const nach = [...l].sort((a, b) => b.c.score - a.c.score); const score = bild.note; const n = l.length; const s = (c) => satz(c, lang); if (!n || !score) return null;
  const hoch = nach[0].c.score; const tief = nach[n - 1].c.score; const kurz = l.filter((x) => x.min < 20).length; const tageBisher = bild.heute >= 0 ? bild.heute + 1 : 7; const einTag = bild.konstanz <= 1 && tageBisher >= 5; const mit = (x, t) => (t ? `${x.name}: ${t}` : null);
  const summary = [s(n === 1 ? ['wo_1', bild.min * 60] : ['wo_n', n, bild.min * 60]), n > 1 ? s(hoch - tief >= 0.5 ? ['wo_spanne', hoch, tief] : ['wo_gleich']) : nach[0].c.summary.split('. ')[0].replace(/\.?$/, '.')].join(' ');
  const pros = score < 3 ? [] : [bild.konstanz >= 4 && s(['wp_tage', bild.konstanz]), ...nach.filter((x) => x.c.score >= 6).slice(0, 2).map((x) => mit(x, x.c.pros[0]))].filter(Boolean).slice(0, 3);
  const cons = [kurz > 1 && s(['wc_kurz', kurz, n]), einTag && s(['wc_tage']), ...[...nach].reverse().slice(0, 2).map((x) => mit(x, x.c.cons[0]))].filter(Boolean).slice(0, 3);
  const next_focus = [...new Set([nach[n - 1].c.next_focus[0], einTag ? s(['wf_tage']) : nach[n - 1].c.next_focus[1]].filter(Boolean))].slice(0, 2);
  return { score, verdict: stufe(score), wort: urteil(score, lang), summary, breakdown: [], pros, cons, next_focus, einheiten: l, von: 'regel' };
}
/** Fertige Bewertung ans Workout heften, so wird sie gespeichert */
export function hefte(act, n, lang = 'de') {
  const kurz = (l) => l.slice(0, 3).map((x) => x.slice(0, 140)); const k = n.von === 'ki' ? { l: lang, s: n.summary.slice(0, 260), p: kurz(n.pros), n: kurz(n.cons), f: kurz(n.next_focus) } : null;
  const tele = { ...(act.tele || {}), c: n.c }; delete tele.k; if (k) tele.k = k;
  return { ...act, score: n.score, wort: n.wort, coach: [n.summary, n.next_focus[0]].filter(Boolean).join(' ').slice(0, 600), von: n.von, tele };
}
export const benote = (act, acts, lang = 'de') => hefte(act, bewerte(telemetrie(act, acts), lang), lang);
