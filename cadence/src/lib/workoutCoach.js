/* Strenger Coach: Note von 1,0 bis 10,0 und höchstens drei kurze Sätze, nur aus gemessenen Daten.
   Läuft komplett auf dem Handy. Antwortet die KI, darf sie nur innerhalb derselben Grenzen benoten (pruefeKI). */
const klemm = (v, a, b) => Math.min(b, Math.max(a, v));
const rund = (v) => Math.round(v * 10) / 10;
const de = (v, n = 1) => Number(v).toFixed(n).replace('.', ',');
const pace = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const schnitt = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const linie = (pkt, x) => { if (x <= pkt[0][0]) return pkt[0][1]; for (let i = 1; i < pkt.length; i += 1) if (x <= pkt[i][0]) { const [a, va] = pkt[i - 1]; const [b, vb] = pkt[i]; return va + ((x - a) / (b - a)) * (vb - va); } return pkt[pkt.length - 1][1]; };
const LAUF = new Set(['run', 'trail']); const STRECKE = new Set(['run', 'trail', 'walk', 'hike', 'bike', 'row']);
const SAETZE = new Set(['strength', 'hybrid', 'climb']);
export const zeitText = (sek) => (sek < 90 ? `${Math.round(sek)} Sekunden` : `${Math.round(sek / 60)} Minuten`);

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

const WORT = (n) => (n < 2 ? 'Nichts gemacht' : n < 4 ? 'Alibi-Einheit' : n < 5 ? 'Zu wenig' : n < 6 ? 'Locker durchbewegt' : n < 7.5 ? 'Solide' : n < 8.5 ? 'Stark durchgezogen' : n < 9.5 ? 'Sehr stark' : 'Ausnahmeleistung');

/** Note, Wort, Sätze und der erlaubte Rahmen [von, bis] */
export function bewerte(t) {
  const min = t.aktiv / 60; const v = t.vergleich || { letzte: [], n: 0 }; const sp = leseSplits(t.splits); const mitWeg = t.km >= 0.3; const lauf = LAUF.has(t.sport) && mitWeg;
  const huegel = t.hoehe > 0 && t.km > 0 ? t.hoehe / t.km > 15 : false; const g = []; // Gründe: [Gewicht, Satz, Fokus]
  let deckel = 10; let wort = null; const max = (n) => { deckel = Math.min(deckel, n); }; const beweise = [];
  const sek = SAETZE.has(t.sport) && t.saetze > 0;

  // 1) Dauer und Anstrengung tragen die Note
  let n = 2.4 + linie([[5, 0], [10, 0.3], [15, 1], [20, 1.7], [30, 2.6], [45, 3], [60, 3.3], [90, 3.6], [120, 3.8]], min);
  let rpe = t.rpe; if (rpe && v.immerHart) rpe = Math.max(1, rpe - 1);
  n += rpe ? linie([[1, -1.2], [3, -0.3], [4, 0.5], [5, 1.1], [6, 1.3], [7, 1.6], [8, 2.1], [9, 2.4], [10, 2.5]], rpe) : 0.9;
  if (min < 10) max(3.4); else if (min < 20) max(t.rpe >= 9 ? 5.9 : 5.4); else if (min < 30) max(t.rpe >= 9 ? 6.9 : 6.4);
  if (min < 30) g.push([min < 20 ? 2.2 : 0.9, `Nur ${zeitText(t.aktiv)} aktive Zeit.`, `Bleib nächstes Mal ${min < 10 ? 20 : min < 20 ? 30 : 40} Minuten dran.`]);
  if (!rpe) { max(6.9); g.push([0.2, 'Du hast keine Anstrengung angegeben, darum rechne ich vorsichtig.', 'Gib am Ende an, wie hart es war.']); }
  else if (t.rpe <= 3) { max(3.9); g.push([2, `Anstrengung ${t.rpe} von 10 setzt kaum einen Reiz.`, v.hart3 ? 'Nach harten Tagen ist das als Erholung in Ordnung.' : 'Nimm dir nächstes Mal mindestens 6 von 10 vor.']); }
  else if (rpe >= 8 && min >= 30) { beweise.push('hart'); g.push([0.8, `Anstrengung ${t.rpe} von 10 über ${zeitText(t.aktiv)}.`, null]); }
  else if (min >= 30) g.push([0.5, `Anstrengung ${t.rpe} von 10 über ${zeitText(t.aktiv)}.`, null]);

  // 2) Pausen
  const q = t.pausenanteil; const pz = Math.round(q * 100);
  if (q > 0.4) { n -= 2; max(3.9); wort = q > 0.5 ? 'Mehr Pause als Training' : 'Zu viel Pause'; } else if (q > 0.25) { n -= 1; max(5.9); } else if (q > 0.12) n -= 0.4;
  if (q > 0.12) g.push([q * 6, `${pz} % der Zeit waren Pause.`, `Halte die Pausen unter ${q > 0.25 ? 20 : 10} %.`]); else if (!rpe && min >= 30 && t.pause < 30) g.push([0.15, 'Du hast ohne Pause durchgezogen.', null]);

  // 3) Tempo
  if (lauf && sp) {
    const f = huegel ? 0.5 : 1; const d = sp.drift; const p = Math.round(Math.abs(d) * 100);
    if (d <= -0.01 && d > -0.12) { n += 0.7 * f; beweise.push('negativ'); g.push([1.2, `Zweite Hälfte schneller: ${pace(sp.b)} statt ${pace(sp.a)} pro Kilometer.`, null]); }
    else if (d <= 0.02) { n += 0.4 * f; if (t.km >= 5 && sp.streu < 0.04 && t.rpe >= 7) beweise.push('konstant'); g.push([0.7, `Dein Tempo blieb bis zum Schluss stabil bei ${pace(t.pace)} pro Kilometer.`, null]); }
    else { n -= linie([[0.02, 0.1], [0.06, 0.6], [0.1, 1.1], [0.2, 2]], d) * f; if (d > 0.1 && !huegel) max(5.9); g.push([1 + d * 12, sp.ab ? `Ab Kilometer ${sp.ab} bist du eingebrochen, die zweite Hälfte war ${p} % langsamer.` : `Die zweite Hälfte war ${p} % langsamer.`, `Lauf den ersten Kilometer in ${pace(t.pace + 10)}, dann hältst du das Tempo.`]); }
    if (sp.streu > 0.1 && !huegel && Math.abs(d) < 0.06) { n -= 0.4; g.push([0.8, `Dein Tempo schwankte zwischen ${pace(Math.min(...t.splits))} und ${pace(Math.max(...t.splits))}.`, 'Halte jeden Kilometer im gleichen Tempo.']); }
  }
  if (STRECKE.has(t.sport) && !mitWeg && min >= 5) { max(6.9); g.push([0.6, 'Ohne gemessene Strecke kann ich dein Tempo nicht prüfen.', 'Lass nächstes Mal das GPS an.']); }

  // 4) Vergleich mit dir selbst
  if (v.n14 >= 3 && v.min14 > 0) {
    const r = min / v.min14; const pr = Math.round(Math.abs(r - 1) * 100);
    if (r >= 1.15) { n += r >= 1.3 ? 0.5 : 0.3; if (min >= 30) beweise.push('mehr'); g.push([0.9, `${pr} % länger als dein Schnitt der letzten 14 Tage.`, null]); } else if (r <= 0.7) { n -= 0.5; g.push([1, `${pr} % kürzer als dein Schnitt der letzten 14 Tage.`, `Dein Maßstab sind ${Math.round(v.min14)} Minuten.`]); }
  }
  if (lauf && !huegel && t.km >= 2 && v.pace14 && v.n14 >= 3) {
    const d = v.pace14 - t.pace;
    if (d >= v.pace14 * 0.02) { n += 0.4; beweise.push('schneller'); g.push([1, `${Math.round(d)} Sekunden pro Kilometer schneller als dein Schnitt.`, null]); } else if (d <= -v.pace14 * 0.05 && t.rpe >= 7) { n -= 0.4; g.push([0.9, `${Math.round(-d)} Sekunden pro Kilometer langsamer als dein Schnitt, trotz Anstrengung ${t.rpe}.`, 'Mach vorher einen lockeren Tag.']); }
  }
  let rekord = false;
  if (v.n >= 5 && t.gps && t.km >= 3 && (LAUF.has(t.sport) || t.sport === 'bike')) {
    if (v.bestePace && t.pace < v.bestePace * 0.99 && t.pace > 0) rekord = 'Deine schnellste Zeit über diese Distanz.'; else if (v.weiteste && t.km > v.weiteste * 1.05) rekord = `Mit ${de(t.km)} km deine bisher weiteste Strecke.`;
    if (rekord) { n += 0.8; beweise.push('rekord'); g.push([2, rekord, null]); }
  }

  // 5) Sätze und Runden
  if (sek && min >= 25) { const proMin = min / t.saetze; if (t.saetze >= 12 && proMin <= 4) { n += 0.3; g.push([0.6, `${t.saetze} Sätze in ${zeitText(t.aktiv)} sind dicht.`, null]); } else if (proMin > 6) { n -= 0.8; g.push([1.3, `Nur ${t.saetze} Sätze in ${zeitText(t.aktiv)}.`, `Schaff ${Math.ceil(min / 4)} Sätze in derselben Zeit.`]); } }

  // 6) Glaubwürdigkeit
  const starr = t.bewegung != null && t.bewegung < 0.02 && !mitWeg && !t.saetze;
  if (starr) { n -= 0.6; max(t.rpe ? 4.9 : 1.9); g.push([t.rpe ? 1.9 : 5, 'Dein Handy lag die ganze Zeit still, ich sehe keine Bewegung.', 'Trag das Handy bei dir oder tippe deine Sätze mit.']); }
  if (lauf && t.km >= 1 && t.pace < 170) { max(3.9); wort = 'Unglaubwürdig'; g.push([6, `${pace(t.pace)} pro Kilometer passt nicht zu Fuß.`, 'Stoppe die Aufnahme, bevor du fährst.']); } else if ((t.sport === 'walk' || t.sport === 'hike') && t.kmh > 11) { max(3.9); wort = 'Unglaubwürdig'; g.push([6, `${de(t.kmh)} km/h ist kein Gehen.`, 'Wähle die passende Sportart.']); }

  // 7) Harte Grenzen: Über 7,0 nur mit Beweis, über 8,4 nur mit zweien, über 9,4 nur mit Rekord
  const b = beweise.length; const voll = min >= 45 || (lauf && t.km >= 8);
  if (!b) max(7); if (b < 2 || !voll) max(8.4); if (!rekord || !(t.rpe >= 8) || b < 3) max(9.4);
  let boden = 2;
  if (min < 5 || (STRECKE.has(t.sport) && t.gps && !mitWeg && min < 10)) { deckel = 1.9; boden = 1; n = 1 + (Math.min(5, min) / 5) * 0.9; wort = null; } else if (deckel < 2) { boden = 1; n = 1.5; }
  if (min >= 30 && t.rpe >= 5 && q <= 0.12 && !starr && deckel >= 6 && !g.some((x) => x[0] >= 1 && x[2])) boden = 6;
  const note = rund(klemm(n, boden, deckel)); const stufe = WORT(note);

  // Drei Sätze: Urteil, Grund, Fokus
  g.sort((x, y) => y[0] - x[0]); const gut = note >= 6; const grund = (gut ? g.find((x) => !x[2] && x[0] >= 0.5) : g.find((x) => x[2])) || g[0]; const luecke = g.find((x) => x[2] && x !== grund);
  const urteil = note < 2 ? (starr ? 'Der Timer lief, sonst nichts.' : `${zeitText(t.aktiv)} sind kein Training.`)
    : wort === 'Unglaubwürdig' ? 'Diese Daten glaube ich dir nicht.' : q > 0.5 ? 'So entsteht kein Trainingsreiz.' : note < 4 ? 'Das zählt kaum als Training.' : note < 5 ? 'Das reicht nicht für Fortschritt.' : note < 6 ? 'Unter dem, was du brauchst, um besser zu werden.'
      : note <= 7 ? 'Ordentlich, aber nichts Besonderes.' : note < 7.5 ? 'Etwas besser als Durchschnitt.' : note < 8.5 ? 'Das war klar besser als Durchschnitt.' : note < 9.5 ? 'Das war weit über deinem Alltag.' : 'Das war deine beste Leistung bisher.';
  const ruhe = v.hart3 >= 2 && t.rpe >= 8 ? 'Du warst mehrmals hintereinander am Limit: Morgen Pause oder ganz locker.' : null;
  const mehr = { strength: 'Steigere nächstes Mal bei einer Übung das Gewicht oder eine Wiederholung.', hybrid: 'Kürze nächstes Mal die Wechsel zwischen den Stationen.', bike: 'Fahr nächstes Mal das letzte Viertel schneller.', yoga: 'Halte die schweren Positionen fünf Atemzüge länger.', swim: 'Schwimm nächstes Mal die letzten Bahnen am schnellsten.' }[t.sport]
    || (LAUF.has(t.sport) ? 'Lauf nächstes Mal den letzten Kilometer am schnellsten.' : note >= 7.5 ? 'Halte das Niveau und plane jetzt Erholung ein.' : 'Nimm dir nächstes Mal eine Stufe mehr Anstrengung vor.');
  const fokus = note < 2 ? 'Erst ab 20 Minuten zählt ein Workout voll.' : ruhe || (grund && grund[2]) || (luecke && luecke[0] >= 0.2 && luecke[2]) || mehr;
  return { score: note, wort: wort && note < 6 ? wort : stufe, saetze: [urteil, note < 2 && !starr ? null : grund && grund[1], fokus].filter(Boolean), rahmen: [boden, rund(deckel)], von: 'regel' };
}

/** Antwort der KI prüfen: Form stimmt, Note im erlaubten Rahmen, höchstens 1,5 Punkte neben dem Regelwerk. Sonst null. */
export function pruefeKI(k, r) {
  if (!k || typeof k !== 'object' || !Number.isFinite(Number(k.score))) return null;
  const saetze = (Array.isArray(k.saetze) ? k.saetze : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.replace(/\s+/g, ' ').trim().slice(0, 180)).slice(0, 3);
  if (saetze.length < 2) return null;
  const roh = Number(k.score); const score = rund(klemm(klemm(roh, r.score - 1.5, r.score + 1.5), r.rahmen[0], r.rahmen[1]));
  if (Math.abs(roh - score) > 1.5) return null; // Text und Note würden nicht mehr zusammenpassen
  const wort = typeof k.wort === 'string' && k.wort.trim() && k.wort.trim().length <= 28 && WORT(score) === WORT(rund(roh)) ? k.wort.trim() : WORT(score);
  return { score, wort, saetze, rahmen: r.rahmen, von: 'ki' };
}
