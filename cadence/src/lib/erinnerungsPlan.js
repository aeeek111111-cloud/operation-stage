/* Wann erinnert Orcaloo und mit welchem Satz? Höchstens zwei Termine, nie nachts, nie mit einem Namen. */
import { wahl } from './i18n.js';

const TAG = 86400000;
/** Wann und womit: rein gerechnet, ohne Handy testbar. starts = Beginn deiner letzten Workouts */
export function erinnerungsPlan({ jetzt = Date.now(), ziel = 3, geschafft = 0, starts = [] }) {
  const st = starts.filter((x) => Number.isFinite(x) && x <= jetzt).sort((a, b) => b - a).slice(0, 9).map((x) => new Date(x).getHours()).sort((a, b) => a - b);
  const h = Math.max(8, Math.min(20, st.length ? st[Math.floor(st.length / 2)] - 1 : 17)); // eine Stunde vor deiner üblichen Zeit
  const am = (tage) => { const d = new Date(jetzt); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + tage); d.setHours(h, 0, 0, 0); return d; };
  const wt = (new Date(jetzt).getDay() + 6) % 7; const offen = Math.max(0, ziel - geschafft); const plan = []; const bisMontag = 7 - wt; // 0 = Montag
  const woche = wahl(`Neue Woche. ${ziel} Workouts sind dein Ziel.`, `New week. Your goal is ${ziel} workouts.`, `Nouvelle semaine. Ton objectif : ${ziel} séances.`);
  if (bisMontag === 1) plan.push({ id: 1, at: am(1), text: woche });
  else if (offen > 0) plan.push({ id: 1, at: am(1), text: offen === 1 ? wahl('Noch 1 Workout bis Sonntag. Heute passt gut.', '1 workout left until Sunday. Today works.', 'Encore 1 séance d’ici dimanche. Aujourd’hui, c’est bien.') : wahl(`Noch ${offen} Workouts bis Sonntag. Heute passt gut.`, `${offen} workouts left until Sunday. Today works.`, `Encore ${offen} séances d’ici dimanche. Aujourd’hui, c’est bien.`) });
  else plan.push({ id: 1, at: am(bisMontag), text: woche }); // Ziel geschafft: Ruhe bis Montag
  const spaeter = am(4); if (Math.abs(spaeter - plan[0].at) >= 2 * TAG) plan.push({ id: 2, at: spaeter, text: wahl('Kurze Pause vorbei? Schon 20 Minuten zählen.', 'Break over? Even 20 minutes count.', 'Fini la pause ? Même 20 minutes comptent.') });
  return plan.filter((x) => x.at.getTime() > jetzt + 60000);
}
