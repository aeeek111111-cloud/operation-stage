/* Die eine Coach-Seite für jedes Workout: live, alt, von Hand, GPX oder Health. Note, Urteil, Rechnung, Stärken, Kritik, Fokus.
   Eine zweite Auswertung gibt es nicht. Fehlt alten Einträgen etwas, rechnet src/lib/workoutCoach.js es aus ihren echten Daten neu. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronRight, Share } from 'lucide-react';
import { EASE, WD, de, hm, num0, paceStr, sportWort, tagNr, timeStr } from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { loc, sprache, t, wahl } from '../lib/i18n.js';
import { KG_STANDARD } from '../lib/kalorien.js';
import { jeUebung, median, saetzeVon } from '../lib/kraft.js';
import { bereiteBild, karteAct, karteWoche, teileNote } from '../lib/shareCard.js';
import { coachFuer, coachWoche } from '../lib/workoutCoach.js';
import { zaehlTitel } from '../lib/zaehlwort.js';
import { actCal, curveStore, e1rm, kgStr, prBoard, schritte } from '../training/analyse.js';
import { Aufklapp, Press, Sheet, useApp } from '../ui/kit.jsx';
import { Verlauf } from './coach/Verlauf.jsx';

const mitTempo = (s) => s !== 'bike' && s !== 'row';
const punkte = (p) => (Math.abs(p) < 0.05 ? '0' : `${p > 0 ? '+' : '−'}${de(Math.abs(p))}`);
/** „Mi · Kraft“ */
export const einheitName = (x) => `${WD[new Date(x.start).getDay()].replace('.', '')} · ${t(sportWort(x.sport))}`;
const quelle = (a) => (a.source === 'manual' ? 'Von Hand' : a.source === 'gpx' ? 'GPX' : a.source === 'health' ? 'Apple Health' : a.km > 0 ? 'Live-GPS' : 'Live');

function Teil({ titel, children, ...rest }) { return <section className="mt-9" {...rest}><h3 className="serif pb-2.5 text-f24 leading-[1.15]">{titel}</h3>{children}</section>; }
const Liste = ({ l, zeichen }) => <ul>{l.map((x, i) => <li key={i} className="flex gap-3 border-t hair py-3 text-f16 leading-snug"><span aria-hidden className={`${zeichen === '+' ? 'text-salbei' : ''} serif tnum w-4 shrink-0 text-f18 leading-[1.2]`}>{zeichen || i + 1}</span><span className="min-w-0 flex-1" translate="no">{x}</span></li>)}</ul>;

/** Was gemessen wurde, je nach Sportart */
function Zahlen({ act, kg }) {
  const x = act.tele || {}; const aktiv = x.aktiv > 0 ? x.aktiv : act.min * 60; const km = num0(act.km); const s = schritte(act); const pace = km >= 0.2 ? aktiv / km : 0; const n = loc();
  const z = [
    km > 0 && ['Distanz', `${de(km, 2)} km`], ['Aktive Zeit', aktiv < 60 ? `${Math.round(aktiv)} s` : hm(aktiv / 60)], pace > 0 && mitTempo(act.sport) && pace < 1800 && ['Pace', `${paceStr(pace)} /km`], km >= 0.2 && !mitTempo(act.sport) && ['Tempo', `${de((km / aktiv) * 3600)} km/h`],
    ['Kalorien', `~${actCal(act, { weight_kg: kg }).toLocaleString(n)} kcal`], x.saetze > 0 && [zaehlTitel(act.sport), String(x.saetze)], num0(x.hoehe) > 0 && ['Höhenmeter', `${x.hoehe} m`], x.pause >= 60 && ['Pause', hm(x.pause / 60)], num0(act.hr) > 0 && ['Ø-Puls', `${act.hr} bpm`], num0(act.maxKmh) > 0 && !mitTempo(act.sport) && ['Top-Speed', `${de(act.maxKmh)} km/h`], s > 0 && ['Schritte', s.toLocaleString(n)],
  ].filter(Boolean);
  return <dl className="grid grid-cols-2 gap-x-6">{z.map(([k, v]) => <div key={k} className="min-w-0 border-t hair py-3"><dt className="text-f12 text-grau">{k}</dt><dd className="tnum mt-0.5 truncate text-f18">{v}</dd></div>)}</dl>;
}
function Kilometer({ sp, tempo }) {
  if (!sp || sp.length < 2) return null; const f = Math.min(...sp);
  return <Teil titel="Kilometer"><ol className="grid grid-cols-3 gap-x-6">{sp.slice(0, 60).map((s, i) => <li key={i} className={`tnum flex items-baseline justify-between border-t hair py-2 text-f14 ${s === f ? 'font-semibold' : ''}`}><span className="text-grau">{i + 1}</span><span>{tempo ? paceStr(s) : de(3600 / s)}</span></li>)}</ol>{!tempo && <p className="mt-1 text-right text-f12 text-grau">km/h</p>}</Teil>;
}

/** Eine Zeile der Rechnung */
const Faktor = ({ r }) => (
  <li className="border-t hair py-3" translate="no">
    <p className="flex items-baseline gap-2.5 text-f16"><span className="shrink-0 font-semibold">{r.name}</span><span className="tnum min-w-0 flex-1 truncate text-grau">{r.wert}</span><span className={`serif tnum shrink-0 text-f18 ${r.pkt >= 0.05 ? 'text-salbei' : r.pkt <= -0.05 ? 'text-terra' : 'text-grau'}`}>{punkte(r.pkt)}</span></p>
    <p className="mt-0.5 pr-12 text-f14 leading-snug text-grau">{r.text}</p>
  </li>
);
/** Was Punkte gebracht oder gekostet hat. Alles mit 0 liegt dahinter, damit die Rechnung in Sekunden lesbar ist. */
function Rechnung({ zeilen }) {
  const [auf, setAuf] = useState(false); const null0 = zeilen.filter((r) => Math.abs(r.pkt) < 0.05 && r.id !== 'grenze'); const echt = zeilen.filter((r) => !null0.includes(r)); if (!echt.length) return <ul>{zeilen.map((r) => <Faktor key={r.id} r={r} />)}</ul>;
  return (
    <>
      <ul>{echt.map((r) => <Faktor key={r.id} r={r} />)}</ul>
      {null0.length > 0 && <><button type="button" onClick={() => { fx.tick(); setAuf(!auf); }} aria-expanded={auf} className="tap flex min-h-[44px] w-full items-center gap-1 border-t hair text-left text-f14 text-grau">{`Ohne Einfluss auf die Note (${null0.length})`} <ChevronDown size={15} className={`transition-transform duration-300 ${auf ? 'rotate-180' : ''}`} /></button><Aufklapp auf={auf}><ul>{null0.map((r) => <Faktor key={r.id} r={r} />)}</ul></Aufklapp></>}
    </>
  );
}
/** Geloggte Übungen: bester Satz, geschätztes Maximum, Zahl der Sätze. Darunter die übliche Zeit von Satz zu Satz. */
function Saetze({ act, acts }) {
  const l = jeUebung(saetzeVon(act)); const x = act.tele || {}; const ohne = act.sport === 'strength' && l.length ? Math.max(0, num0(x.saetze) - l.reduce((s, u) => s + u.n, 0)) : 0; const pause = act.sport === 'strength' && (x.intervalle || []).length >= 3 ? median(x.intervalle) : null; if (!l.length && !pause) return null;
  const alt = prBoard(acts.filter((y) => y && y.id !== act.id && y.start < act.start));
  return (
    <Teil titel="Deine Sätze" data-saetze="">
      <ul>{l.map((u) => { const v = e1rm(u.best.w, u.best.reps); const vor = alt.find((y) => y.label.toLowerCase() === u.label.toLowerCase()); return (
        <li key={u.label} className="flex items-baseline gap-3 border-t hair py-3"><span className="min-w-0 flex-1"><span className="block truncate text-f16 font-semibold">{u.label}</span><span className="tnum block text-f14 text-grau">{u.n > 1 ? `${u.n} Sätze · bester` : 'Bester Satz'}{v > 0 && vor && v > vor.v * 1.001 && <span className="text-salbei"> · <span>neue Bestleistung</span></span>}</span></span><span className="shrink-0 text-right"><span className="serif tnum block text-f18">{u.best.w > 0 ? `${kgStr(u.best.w)} × ${u.best.reps}` : `${u.best.reps} ×`}</span>{v > 0 && <span className="tnum block text-f12 text-grau">e1RM {kgStr(v)}</span>}</span></li>); })}
        {ohne > 0 && <li className="flex justify-between border-t hair py-3 text-f16" data-ohne={ohne}><span className="text-grau">Ohne Gewicht gezählt</span><span className="tnum">{ohne === 1 ? '1 Satz' : `${ohne} Sätze`}</span></li>}
        {x.tonnage > 0 && <li className="flex justify-between border-t hair py-3 text-f16"><span className="text-grau">Bewegt insgesamt</span><span className="tnum">{Math.round(x.tonnage).toLocaleString(loc())} kg</span></li>}
        {pause && <li className="flex justify-between border-t hair py-3 text-f16"><span className="text-grau">Von Satz zu Satz</span><span className="tnum">{`${paceStr(pause)} Min.`}</span></li>}
      </ul>
      {l.some((u) => u.best.w > 0) && <p className="border-t hair pt-3 text-f12 leading-snug text-grau">e1RM ist das Gewicht, das du rechnerisch einmal schaffst.</p>}
    </Teil>
  );
}

/** Der Inhalt. Steht im Coach-Blatt und direkt nach dem Workout. c = Ergebnis aus workoutCoach.js */
export function CoachBefund({ c, act = null, kopf, hinweis = null, laedt = false, onEinheit = null }) {
  const { uid, data, profile } = useApp(); const kg = num0((profile.body || {}).weight_kg); const acts = data.activities || []; const kurve = useMemo(() => (act ? curveStore.get(uid, act.id) : null), [uid, act && act.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const x = (act && act.tele) || {}; const fremd = act && act.fremd;
  return (
    <div className="px-5" data-coach-note={c.score}>
      <p className="text-center text-f14 text-grau">{kopf}</p>
      <motion.p initial={{ opacity: 0, y: 10, scale: 0.94 }} animate={{ opacity: laedt ? 0.2 : 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 170, damping: 22 }} className="serif tnum mt-4 whitespace-nowrap text-center text-f72 leading-none" aria-label={`Note ${de(c.score)} von 10`}>{de(c.score)}<span className="text-f28 text-nebel"> / 10</span></motion.p>
      <p className="serif mt-2.5 text-center text-f24 leading-[1.15]" aria-live="polite">{laedt ? 'Coach rechnet …' : <span translate="no">{c.wort}</span>}</p>
      {!laedt && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, ease: EASE }}>
          {c.modusWort && <p className="mt-3 flex justify-center" data-modus={c.modus}><span className="inline-flex h-[28px] items-center rounded-full bg-dunst px-3.5 text-f12 font-medium text-graphit" translate="no">{c.modusWort}</span></p>}
          <p className="mx-auto mt-3 max-w-[330px] text-center text-f16 leading-[1.4] text-graphit [text-wrap:balance]" translate="no" data-diagnose="">{c.summary}</p>
          {c.benchmark && <p className="mx-auto mt-2 max-w-[330px] text-center text-f14 leading-snug text-grau [text-wrap:balance]" translate="no" data-benchmark="">{c.benchmark.label}{wahl(':', ':', '\u00A0:')} <span className="tnum">{c.benchmark.wert}</span></p>}
          {c.next_focus.length > 0 && <section className="card rim mt-6 rounded-[24px] px-5 py-4 text-center" data-fokus="" aria-label="Nächstes Mal"><h3 className="text-f12 font-semibold text-grau">Nächstes Mal</h3><p className="serif mt-1.5 text-f18 leading-[1.3] [text-wrap:balance]" translate="no">{c.next_focus[0]}</p>{c.next_focus[1] && <p className="mt-2 text-f14 leading-snug text-grau [text-wrap:balance]" translate="no">{c.next_focus[1]}</p>}</section>}
          {c.last && <p className={`mx-auto mt-4 max-w-[340px] text-center text-f14 leading-snug [text-wrap:balance] ${c.loadStatus === 'ueberlast' ? 'text-terra' : c.loadStatus === 'sweetspot' ? 'text-salbei' : 'text-grau'}`} translate="no" data-last={c.loadStatus}>{c.last}</p>}
          {hinweis}
          {fremd && <p className="mx-auto mt-6 max-w-[310px] text-center text-f14 leading-snug text-grau">{`Mehr als Sportart, Dauer und Note siehst du von ${fremd} nicht.`}</p>}
          {(c.breakdown.length > 0 || c.einheiten) && (
            <Teil titel="Warum diese Note" data-warum="">
              {c.breakdown.length > 0 && <Rechnung zeilen={c.breakdown} />}
              <ul>
                {c.einheiten && c.einheiten.map((u) => (
                  <li key={u.id} className="border-t hair"><button type="button" onClick={() => onEinheit && onEinheit(u.act)} className="tap flex min-h-[56px] w-full items-center gap-2.5 text-left text-f16" aria-label={`${u.name}, Note ${de(u.c.score)}. Analyse öffnen`}><span className="shrink-0 font-semibold" translate="no">{u.name}</span><span className="tnum min-w-0 flex-1 truncate text-grau">{hm(u.min)}</span><span className="serif tnum shrink-0 text-f18">{de(u.c.score)}</span><ChevronRight size={16} className="shrink-0 text-nebel" /></button></li>
                ))}
              </ul>
              <p className="tnum flex items-baseline justify-between border-t hair pt-3 text-f16 font-semibold"><span>{c.einheiten ? 'Schnitt' : 'Note'}</span><span className="serif text-f18 font-normal">{de(c.score)}</span></p>
            </Teil>
          )}
          {c.pros.length > 0 && <Teil titel={c.score < 3 ? 'Aufgezeichnet' : 'Was stark war'} data-pro=""><Liste l={c.pros} zeichen={c.score < 3 ? '·' : '+'} /></Teil>}
          {c.cons.length > 0 && <Teil titel="Klare Kritikpunkte" data-kritik=""><Liste l={c.cons} zeichen="–" /></Teil>}
          {c.datenLage && <p className="mt-6 rounded-[18px] bg-dunst px-4 py-3 text-f14 leading-snug text-graphit" translate="no" data-datenlage={c.datenLage.stufe}>{c.datenLage.hinweis}</p>}
          {c.benchmark && c.benchmark.stufe && !fremd && <Teil titel="Dein Niveau" data-niveau=""><div translate="no"><p className="border-t hair pt-3 text-f16"><span className="tnum font-semibold">{c.benchmark.wert}</span> <span className="text-graphit">{c.benchmark.stufe}</span></p>{c.benchmark.naechste && <p className="tnum mt-1 text-f14 text-grau">{c.benchmark.naechste}</p>}</div><p className="mt-1 text-f12 leading-snug text-grau">Das Niveau vergleicht dich mit anderen. Die Note nicht, sie bewertet nur dieses Workout.</p></Teil>}
          {act && !fremd && (
            <>
              <Saetze act={act} acts={acts} />
              <Teil titel="Deine Zahlen"><Zahlen act={act} kg={kg} /></Teil>
              <Kilometer sp={x.splits} tempo={mitTempo(act.sport)} />
              {kurve && <Teil titel={mitTempo(act.sport) ? 'Pace-Verlauf' : 'Tempo-Verlauf'}><Verlauf curve={kurve} bike={!mitTempo(act.sport)} schnitt={num0(act.km) >= 0.2 ? (num0(act.km) / (x.aktiv > 0 ? x.aktiv : act.min * 60)) * 3600 : 0} /></Teil>}
              {!(num0(act.hr) > 0) && <p className="mt-4 text-f12 leading-snug text-grau">{wahl('Kalorien ohne Pulsuhr berechnet', 'Calories estimated without HR monitor', 'Calories estimées sans capteur cardiaque')}{x.kg0 || !kg ? wahl(`, mit ${KG_STANDARD} kg. Dein Gewicht im Profil macht es genauer.`, `, using ${KG_STANDARD} kg. Add your weight in your profile for a better estimate.`, `, avec ${KG_STANDARD} kg. Ajoute ton poids dans ton profil pour plus de précision.`) : '.'}</p>}
              {c.von === 'ki' && <p className="mt-1 text-f12 leading-snug text-grau">Die Sätze schreibt eine KI. Grenzen und Rechnung kommen aus festen Regeln.</p>}
            </>
          )}
        </motion.div>
      )}
    </div>
  );
}
/** Sportart, Tag, Uhrzeit und Herkunft in einer Zeile */
export const kopfZeile = (a) => `${t(sportWort(a.sport))} · ${WD[new Date(a.start).getDay()].replace('.', '')}, ${tagNr(a.start)}${a.fremd ? '' : ` · ${timeStr(a.start)} · ${t(quelle(a))}`}`;
/** Teilen und Fertig, überall gleich */
export function CoachFuss({ karte, onFertig, gesperrt = false }) {
  const { notify } = useApp(); useEffect(() => { if (karte && !gesperrt) bereiteBild(karte).catch(() => {}); }, [karte && karte.key, gesperrt]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex gap-2 px-5 pt-2">
      {karte && <Press disabled={gesperrt} onClick={() => teileNote(karte, notify)} className="soft klar flex h-[54px] min-w-0 flex-[1.45] items-center justify-center gap-2 rounded-full px-3 text-f16 font-semibold max-[374px]:text-f14"><Share size={17} className="shrink-0" /> <span className="truncate">Story-Card teilen</span></Press>}
      <Press onClick={onFertig} className="ink rauch flex h-[54px] flex-1 items-center justify-center rounded-full text-f16 font-semibold">Fertig</Press>
    </div>
  );
}

/** act = ein Workout, { woche: wochenBild } = der Wochenschnitt, act.fremd = Name eines Pact-Mitglieds */
export function CoachBreakdownSheet({ act, onClose }) {
  const { data, openWorkout, removeActivity } = useApp(); const [weg, setWeg] = useState(0); useEffect(() => { setWeg(0); }, [act]); const letzte = useRef(act); if (act) letzte.current = act; const a = act || letzte.current; const l = sprache(); const acts = data.activities || [];
  const c = useMemo(() => { if (!a) return null; if (a.woche) return coachWoche(a.woche, acts, l, einheitName); const x = coachFuer(a, acts, l); return a.fremd ? { ...x, summary: `${hm(a.min)} ${t(sportWort(a.sport))}.`, breakdown: [], pros: [], cons: [], next_focus: [], modusWort: '', last: '', benchmark: null, datenLage: null } : x; }, [a, l, acts]); // eslint-disable-line react-hooks/exhaustive-deps
  const karte = useMemo(() => (!c || a.fremd ? null : a.woche ? karteWoche(a.woche, c) : karteAct(a, c)), [c]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!a || !c) return <Sheet open={false} onClose={onClose} />;
  return (
    <Sheet open={!!act} onClose={onClose} label="Coach-Analyse" title={<span className="text-f18">Coach</span>} footer={<CoachFuss karte={karte} onFertig={onClose} />}>
      <div className="pb-16 pt-2"><CoachBefund key={a.woche ? 'w' : a.id} c={c} act={a.woche ? null : a} kopf={a.woche ? 'Deine Woche' : a.fremd ? <><span translate="no">{a.fremd}</span> · {kopfZeile(a)}</> : kopfZeile(a)} onEinheit={(u) => { fx.tick(); openWorkout(u); }} />
        {!a.woche && !a.fremd && acts.some((x) => x.id === a.id) && <div className="mx-5 mt-10 border-t hair pt-3 text-center"><button type="button" disabled={weg === 2} onClick={async () => { if (weg !== 1) { setWeg(1); return; } setWeg(2); if (await removeActivity(a)) onClose(); else setWeg(0); }} className="tap min-h-[44px] px-4 text-f14 font-medium text-rot">{weg ? 'Wirklich löschen? Nochmal tippen' : 'Workout löschen'}</button><p className="mx-auto max-w-[280px] text-f12 leading-snug text-grau">Es zählt dann auch nicht mehr für Pact und Rivale.</p></div>}</div>
    </Sheet>
  );
}
