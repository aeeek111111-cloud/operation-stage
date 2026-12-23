/* Kalorien ohne Pulsuhr. Zu Fuß mit Strecke: ACSM-Formel. Rad mit Strecke: MET nach Tempo. Alles andere: MET nach Sportart und Anstrengung.
   MET-Werte: 2024 Adult Compendium of Physical Activities (pacompendium.com), Codes stehen dahinter. */
export const KG_STANDARD = 75;

/** [locker, mittel, hart] */
const MET = {
  run: [6.5, 8.5, 11], trail: [6.5, 9.3, 11], // 12028 · 12030 · 12070, Trail Mitte 12140
  walk: [3, 3.8, 5.5], hike: [3.8, 5.3, 7.8], // 17170 · 17190 · 17220, 17081 · 17082 · 17012
  bike: [4, 6.8, 10], swim: [5.8, 8, 9.8], // 01010 · 01020 · 01040, 18240 · 18290 · 18230
  row: [5, 7.5, 11], strength: [3.5, 5, 6], // 02071 · 02072 · 02073, 02054 · 02052 · 02050
  hybrid: [3.5, 5, 7.5], climb: [5.8, 7.3, 8.8], // 02034 · 02035 · 02040, 15537 · 15535 · 15534
  yoga: [2.3, 2.3, 4], martial: [5.3, 7.8, 10.3], // 02150 · 02175 · 02160, 15425 · 15120 · 15430
  football: [3.5, 7, 9.5], basketball: [5, 7.5, 9.3], // 15615 · 15610 · 15605, 15070 · 15055 · 15072
  volleyball: [3, 4, 6], tennis: [4.5, 6.8, 8], // 15720 · 15710 · 15711, 15685 · 15675 · 15676
};
/** Rad: [km/h, MET] aus den Tempo-Stufen 01010 bis 01060 */
const RAD = [[8, 3.5], [15, 5.8], [17.6, 6.8], [20.8, 8], [24, 10], [28, 12], [34, 16.8]];
const zwischen = (pkt, x) => {
  if (x <= pkt[0][0]) return pkt[0][1];
  for (let i = 1; i < pkt.length; i += 1) if (x <= pkt[i][0]) { const [a, va] = pkt[i - 1]; const [b, vb] = pkt[i]; return va + ((x - a) / (b - a)) * (vb - va); }
  return pkt[pkt.length - 1][1];
};
/** MET nach Anstrengung 1 bis 10: 2 = locker, 5,5 = mittel, 9 = hart, dazwischen gleitend */
export const metFuer = (sport, rpe) => { const [a, b, c] = MET[sport] || [3.5, 5.5, 7.5]; return zwischen([[2, a], [5.5, b], [9, c]], rpe >= 1 && rpe <= 10 ? rpe : 5.5); };

/** sek = aktive Zeit ohne Pausen, auf = Höhenmeter bergauf */
export function kalorien({ sport, km = 0, sek = 0, auf = 0, rpe = null, kg = 0 }) {
  const w = kg > 30 && kg < 300 ? kg : KG_STANDARD; const min = Math.max(0, sek) / 60; const m = Math.max(0, km) * 1000;
  const fertig = (kcal, art) => ({ kcal: Math.round(Number.isFinite(kcal) ? kcal : 0), art, kg: w, standard: w !== kg });
  if (min <= 0) return fertig(0, 'met');
  if (m >= 200 && ['run', 'trail', 'walk', 'hike'].includes(sport)) {
    // ACSM: VO2 = 3,5 + 0,2·v + 0,9·v·Steigung (Laufen) bzw. 3,5 + 0,1·v + 1,8·v·Steigung (Gehen). Über die ganze Einheit summiert wird v·Zeit zu Metern.
    const v = m / min; const laeuft = v >= 134 || ((sport === 'run' || sport === 'trail') && v >= 80); const h = Math.min(Math.max(0, auf || 0), m * 0.4);
    const o2 = 3.5 * min + (laeuft ? 0.2 * m + 0.9 * h : 0.1 * m + 1.8 * h); // ml pro kg
    return fertig((o2 * w * 5) / 1000, 'acsm'); // 1 Liter Sauerstoff = 5 kcal
  }
  if (sport === 'bike' && m >= 500) return fertig((zwischen(RAD, m / 1000 / (min / 60)) * w * min) / 60, 'tempo');
  return fertig((metFuer(sport, rpe) * w * min) / 60, 'met');
}

/** Was der Trainingsfokus ändert: Essen, Eiweiß und der Puls, bei dem du trainierst. Max-Puls und Grundumsatz hängen nur an Alter und Körper.
    Schätzwerte. Wer schon schlank ist, bekommt auch bei „Definition“ kein Minus, und unter den Grundumsatz geht es nie. */
const FOKUS = { endurance: { kcal: 1.05, eiweiss: 1.4, puls: [0.6, 0.7] }, strength: { kcal: 1.1, eiweiss: 1.8, puls: [0.5, 0.6] }, hybrid: { kcal: 1, eiweiss: 1.6, puls: [0.7, 0.8] }, definition: { kcal: 0.9, eiweiss: 2, puls: [0.65, 0.75] } };
export const fokusWerte = (ph, fokus) => {
  const f = FOKUS[fokus] || FOKUS.hybrid; const hrr = Math.max(40, ph.hrMax - ph.rhr); const faktor = f.kcal < 1 && ph.bmi && ph.bmi < 21 ? 1 : f.kcal;
  const kg = ph.h ? Math.min(ph.w, 27 * (ph.h / 100) ** 2) : ph.w;   // Eiweiß richtet sich nicht nach überschüssigem Gewicht
  return { kcal: ph.tdee ? Math.max(ph.bmr, Math.round((ph.tdee * faktor) / 10) * 10) : null, eiweiss: kg ? Math.round((kg * f.eiweiss) / 5) * 5 : null, puls: f.puls.map((x) => Math.round(ph.rhr + hrr * x)) };
};
