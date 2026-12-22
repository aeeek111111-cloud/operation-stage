/* Der ruhige Abschluss: große Note, ein Wort, höchstens drei Sätze, vier Zahlen. */
import { loc, sprache, wahl } from '../lib/i18n.js';
import { motion } from 'framer-motion';
import { EASE, de, num0, paceStr } from '../core/basis.jsx';
import { KG_STANDARD } from '../lib/kalorien.js';
import { feedback } from '../lib/coachTexte.js';
import { leseSplits } from '../lib/workoutCoach.js';

const uhr = (s) => { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h` : `${m}:${String(Math.round(s % 60)).padStart(2, '0')}`; };
const mitTempo = (a) => a.sport !== 'bike' && a.sport !== 'row';

/** Note, Urteilswort und Sätze */
export function Note({ act, laedt = false }) {
  const f = feedback(act, sprache());
  return (
    <div className="text-center">
      <motion.p initial={{ opacity: 0, y: 10, scale: 0.94 }} animate={{ opacity: laedt ? 0.25 : 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 170, damping: 22 }} className="serif tnum text-f56 leading-none" aria-label={`Note ${de(act.score)} von 10`}>
        {de(act.score)}<span className="text-f28 text-nebel"> / 10</span>
      </motion.p>
      <p className="serif mt-2 text-f20 text-graphit" aria-live="polite">{laedt ? 'Coach rechnet …' : <span translate="no">{f.wort}</span>}</p>
      <motion.p key={laedt ? 'l' : f.coach} initial={{ opacity: 0 }} animate={{ opacity: laedt ? 0 : 1 }} transition={{ duration: 0.45, ease: EASE }} className="mx-auto mt-5 min-h-[72px] max-w-[310px] text-f16 leading-snug text-graphit" data-coach="1" translate="no">{f.coach}</motion.p>
    </div>
  );
}
/** Vier Zahlen ohne Karten */
export function Kennzahlen({ act }) {
  const t = act.tele || {}; const aktiv = t.aktiv || act.min * 60; const ges = aktiv + num0(t.pause); const sp = leseSplits(t.splits); const weg = act.km >= 0.2;
  const z = [
    ['Aktive Zeit', uhr(aktiv)],
    weg ? (mitTempo(act) ? ['Pace', `${paceStr(aktiv / act.km)} /km`] : ['Tempo', `${de((act.km / aktiv) * 3600)} km/h`]) : ['Anstrengung', t.rpe ? `${t.rpe} von 10` : 'keine Angabe'],
    ['Kalorien', `~${num0(act.cal).toLocaleString(loc())} kcal`],
    sp ? ['Zweite Hälfte', Math.abs(sp.drift) < 0.01 ? 'gleich schnell' : `${Math.round(Math.abs(sp.drift) * 100)} % ${sp.drift < 0 ? 'schneller' : 'langsamer'}`] : t.saetze ? ['Sätze', String(t.saetze)] : ['Pause', `${ges > 0 ? Math.round((num0(t.pause) / ges) * 100) : 0} %`],
  ];
  return (
    <dl className="mt-8 grid grid-cols-2 gap-x-6">
      {z.map(([k, v]) => <div key={k} className="border-t hair py-3 text-left"><dt className="text-f12 text-grau">{k}</dt><dd className="tnum mt-0.5 truncate text-f20 font-semibold tracking-[-0.02em]">{v}</dd></div>)}
    </dl>
  );
}
export const KalorienHinweis = ({ act }) => (act.tele ? <p className="mt-1 text-f12 text-grau">{wahl('Kalorien ohne Pulsuhr berechnet', 'Calories estimated without HR monitor', 'Calories estimées sans capteur cardiaque')}{act.tele.kg0 ? wahl(`, mit ${KG_STANDARD} kg. Dein Gewicht im Profil macht es genauer.`, `, using ${KG_STANDARD} kg. Add your weight in your profile for a better estimate.`, `, avec ${KG_STANDARD} kg. Ajoute ton poids dans ton profil pour plus de précision.`) : '.'}</p> : null);

/** Kilometer-Zeiten als Balken: länger = schneller */
export function Splits({ act }) {
  const sp = (act.tele && act.tele.splits) || []; if (sp.length < 2) return null; const f = Math.min(...sp);
  return (
    <div className="mt-6">
      <p className="text-f14 font-semibold">Kilometer</p>
      <ol className="mt-1.5">
        {sp.slice(0, 50).map((s, i) => <li key={i} className="flex items-center gap-3 py-1 text-f14"><span className="tnum w-5 text-grau">{i + 1}</span><span className="h-[6px] flex-1 overflow-hidden rounded-full bg-dunst"><span className={`block h-full rounded-full ${s === f ? 'bg-obsidian' : 'bg-silber'}`} style={{ width: `${Math.max(12, 100 - ((s - f) / f) * 260)}%` }} /></span><span className="tnum w-12 text-right font-medium">{mitTempo(act) ? paceStr(s) : de(3600 / s)}</span></li>)}
      </ol>
      {!mitTempo(act) && <p className="mt-1 text-right text-f12 text-grau">km/h</p>}
    </div>
  );
}
