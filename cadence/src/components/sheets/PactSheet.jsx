/* Blatt hinter dem Pact-Bogen: worum es geht, wie lange noch, wer führt und was gezählt hat */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, Hand, Loader2, UserPlus } from 'lucide-react';
import { Haptics, SoundEngine, fx } from '../../core/fx.js';
import { sprache } from '../../lib/i18n.js';
import { EINSAETZE, regelKurz, zaehltNicht, besserNaechste, ergebnis, laedtEin, letzterTag, pactWoche, pactZeile, rangliste, pactEinladung, unbelegt } from '../../lib/pacts.js';
import { noteVon } from '../../lib/workoutCoach.js';
import { Avatar, Chip, Field, Press, Segmented, Sheet, useApp } from '../../ui/kit.jsx';
import { WortWahl } from '../../ui/WortWahl.jsx';
import { Countdown, EinheitZeile, Punkte } from './teile.jsx';

const Einsatz = ({ children }) => <span translate={EINSAETZE.includes(children) ? undefined : 'no'}>{children}</span>;
const Regel = () => <p className="border-y hair py-3 text-center text-f14 text-grau [text-wrap:balance]" data-regel="">{regelKurz()}</p>;

/** Eigene Workouts dieser Woche: was zählt, und warum der Rest nicht zählt */
function eigene(acts, p) {
  return acts.filter((a) => a.start >= p.beginn && a.start < p.ende && a.min >= 1).sort((a, b) => a.start - b.start).map((a) => { const note = noteVon(a, acts); const grund = a.source === 'health' ? null : a.source !== 'gps' ? 'von Hand eingetragen' : a.min < 5 ? 'zu kurz' : unbelegt(a) ? 'Sätze fehlen' : zaehltNicht(note); return { id: a.id, act: a, start: a.start, sport: a.sport, min: a.min, km: a.km || 0, note, grund }; });
}
function Mitglied({ x, platz, p, laeuft, laedt = false, liste, onCoach }) {
  const { pacts } = useApp(); const [auf, setAuf] = useState(false); const [busy, setBusy] = useState(false); const da = Math.min(x.n, p.ziel); const zeigbar = liste && liste.length > 0; const zustand = x.fertig ? 'Geschafft' : laeuft && x.fuehrt ? 'Führt' : laeuft && x.zahlt ? 'Zahlt gerade' : laedt ? 'Lädt ein' : null;
  const stups = async () => { setBusy(true); const ok = await pacts.stups(p.id, x.id); setBusy(false); if (ok) { SoundEngine.impact(); Haptics.impact(); } };
  return (
    <li className="border-t hair" data-mitglied={x.ich ? 'ich' : x.name}>
      <div className="flex min-h-[68px] items-center gap-3">
        <button type="button" onClick={() => { if (zeigbar) { setAuf((a) => !a); fx.tick(); } }} aria-expanded={zeigbar ? auf : undefined} className={`${zeigbar ? 'tap' : 'cursor-default'} flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2 text-left`}>
          <span className="serif tnum w-4 shrink-0 text-f18 text-grau">{platz}</span>
          <Avatar src={x.foto} name={x.name} size={36} hell />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2 text-f16"><span className="truncate font-semibold" translate={x.ich ? undefined : 'no'}>{x.ich ? 'Du' : x.name}</span><span className="tnum shrink-0 text-grau">{da}/{p.ziel}</span>{zeigbar && <ChevronDown size={14} className={`shrink-0 self-center text-nebel transition-transform duration-300 ${auf ? 'rotate-180' : ''}`} />}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5"><span className="flex h-[16px] items-center"><Punkte n={da} ziel={p.ziel} /></span>{zustand && <span className="whitespace-nowrap text-f12 leading-[16px] text-grau">{zustand}</span>}</span>
          </span>
        </button>
        {!x.ich && laeuft && !x.fertig && <Press disabled={busy || x.gestupst} onClick={stups} aria-label={x.gestupst ? `${x.name} ist angestupst` : `${x.name} anstupsen`} className="soft flex h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-f14 font-medium disabled:opacity-50">{busy ? <Loader2 size={14} className="spin" /> : x.gestupst ? 'Gestupst' : <><Hand size={14} /> <span className="max-[359px]:hidden">Anstupsen</span></>}</Press>}
      </div>
      {auf && zeigbar && <motion.ul initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 340, damping: 32 }} className="ml-7">{liste.map((u) => <EinheitZeile key={u.id} x={u} grund={u.grund} uhr={!!u.act} onClick={() => onCoach(u.act || { ...u, score: u.note, source: 'gps', fremd: x.name })} />)}</motion.ul>}
    </li>
  );
}
/** Wer hat was gezählt bekommen? Der Server verrät Tag, Sportart, Dauer und Note, sonst nichts. */
function useGezaehltes(p, open) {
  const { pacts, data } = useApp(); const [fern, setFern] = useState(null); const key = p ? `${p.id}|${p.leute.map((x) => x.n).join()}` : '';
  useEffect(() => { if (!open || !p) return undefined; let da = true; pacts.einheiten(p.id).then((r) => { if (da) setFern({ id: p.id, r }); }); return () => { da = false; }; }, [open, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const mein = useMemo(() => (p ? eigene(data.activities || [], p) : []), [data.activities, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (x) => (x.ich ? mein : fern && p && fern.id === p.id && fern.r ? fern.r.filter((u) => u.wer === x.id) : null);
}

export function PactSheet({ open, p: jetzt, onClose, onCoach }) {
  const { pacts, ladeEin } = useApp(); const letzte = useRef(jetzt); if (jetzt) letzte.current = jetzt; const p = jetzt || letzte.current; const [frag, setFrag] = useState(false); const [busy, setBusy] = useState(false); const liste = useGezaehltes(p, open);
  useEffect(() => { if (open) setFrag(false); }, [open]); if (!p) return <Sheet open={false} onClose={onClose} />;
  const laeuft = p.beginn <= Date.now(); const allein = p.leute.length < 2;
  const raus = async () => { setBusy(true); const ok = await pacts.raus(p.id); setBusy(false); if (ok) { fx.tick(); onClose(); } };
  return (
    <Sheet open={open} onClose={onClose} size="auto" title={<Einsatz>{p.einsatz}</Einsatz>} label="Dein Pact" subtitle={laeuft ? `Bis ${letzterTag(p.ende)}, 23:59` : pactZeile(p)}>
      <div className="px-5 pb-3 pt-3" data-pact-blatt="">
        <p className="mb-4 text-center text-f14 text-grau">{laeuft ? 'Noch' : 'Startet in'}</p>
        <Countdown ende={laeuft ? p.ende : p.beginn} label={laeuft ? 'Zeit bis zum Ende' : 'Zeit bis zum Start'} />
        <div className="mt-7"><Regel /></div>
        <p className="mt-6 pb-3 text-f16 leading-snug text-graphit">{p.ziel === 1 ? 'Wer kein Workout schafft, lädt ein.' : `Wer keine ${p.ziel} Workouts schafft, lädt ein.`}</p>
        <ol>{rangliste(p).map((x) => <Mitglied key={x.id} x={x} platz={x.platz} p={p} laeuft={laeuft} liste={liste(x)} onCoach={onCoach} />)}</ol>
        {p.leute.length < 6 && <Press onClick={() => ladeEin(pactEinladung(p))} className={`${allein ? 'ink rauch' : 'soft klar'} mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold`}><UserPlus size={18} /> Freunde einladen</Press>}
        {!frag ? <button type="button" onClick={() => { setFrag(true); Haptics.micro(); }} className="tap mt-1.5 h-[48px] w-full text-f14 font-medium text-grau">Aussteigen</button> : (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 border-t hair pt-5 text-center" role="alertdialog" aria-label="Aussteigen bestätigen">
            <p className="serif text-f24 leading-[1.15]">Wirklich aussteigen?</p><p className="mx-auto mt-1.5 max-w-[280px] text-f14 leading-snug text-grau">Dein Stand in diesem Pact ist dann weg. Die anderen machen weiter.</p>
            <div className="mt-4 flex gap-2"><Press disabled={busy} onClick={raus} className="soft klar flex h-[50px] flex-1 items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={17} className="spin" /> : 'Aussteigen'}</Press><Press onClick={() => setFrag(false)} className="ink rauch h-[50px] flex-1 rounded-full text-f16 font-semibold">Dabeibleiben</Press></div>
          </motion.div>
        )}
      </div>
    </Sheet>
  );
}

/** Das Ergebnis der letzten Woche, bis man es weglegt */
export function PactErgebnis({ open, p: jetzt, onClose, onNeu, onCoach }) {
  const { pacts } = useApp(); const letzte = useRef(jetzt); if (jetzt) letzte.current = jetzt; const p = jetzt || letzte.current; const liste = useGezaehltes(p, open); sprache(); if (!p) return <Sheet open={false} onClose={onClose} />;
  const e = ergebnis(p); const weg = (dann) => { onClose(); setTimeout(() => { pacts.weglegen(p.id); if (dann) dann(); }, 320); };
  return (
    <Sheet open={open} onClose={onClose} size="auto" title={laedtEin(e)} label="Ergebnis der letzten Woche" subtitle={<>Letzte Woche · <Einsatz>{p.einsatz}</Einsatz></>}>
      <div className="px-5 pb-3 pt-2">
        <p className="pb-4 text-f16 leading-snug text-graphit">{e.art === 'alle' ? 'Niemand muss einladen.' : e.art === 'keiner' ? 'Jeder zahlt selbst.' : `Das Ziel waren ${p.ziel} Workouts.`}</p>
        <ol>{rangliste(p).map((x) => <Mitglied key={x.id} x={x} platz={x.platz} p={p} laeuft={false} laedt={e.art === 'einer' && !x.fertig} liste={liste(x)} onCoach={onCoach} />)}</ol>
        <Press onClick={() => weg(onNeu)} className="ink rauch mt-6 h-[54px] w-full rounded-full text-f16 font-semibold">Neuer Pact</Press>
        <button type="button" onClick={() => weg()} className="tap mt-1.5 h-[48px] w-full text-f14 font-medium text-grau">Weglegen</button>
      </div>
    </Sheet>
  );
}

/** Pact starten. was = angetippter Einsatz oder „eigen“ */
export function PactStart({ open, was: vor, onClose }) {
  const { pacts, ladeEin } = useApp(); const [was, setWas] = useState('Kaffee'); const [eigen, setEigen] = useState(''); const [ziel, setZiel] = useState(3); const [woche, setWoche] = useState('jetzt'); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setWas(vor || 'Kaffee'); setEigen(''); setZiel(3); setWoche(besserNaechste() || pacts.da ? 'dann' : 'jetzt'); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const einsatz = was === 'eigen' ? eigen.trim() : was; const w = pactWoche(woche === 'dann');
  const los = async () => { setBusy(true); const p = await pacts.neu(einsatz, ziel, woche === 'dann'); setBusy(false); if (!p) return; fx.sync(); onClose(); setTimeout(() => ladeEin(pactEinladung(p)), 380); };
  return (
    <Sheet open={open} onClose={onClose} title="Pact starten" subtitle="Mit 2 bis 6 Freunden" size="auto"
      footer={<div className="px-5 pt-2"><Press onClick={los} disabled={busy || einsatz.length < 2} className="ink rauch flex h-[56px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Starten und Freunde einladen'}</Press></div>}>
      <div className="px-5 pb-4 pt-2">
        <p className="mb-2.5 text-f14 text-grau">Wer es nicht schafft, lädt ein zu</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Einsatz">{EINSAETZE.map((x) => <Chip key={x} active={was === x} onClick={() => setWas(x)}>{x}</Chip>)}<Chip active={was === 'eigen'} onClick={() => setWas('eigen')}>Eigene Idee</Chip></div>
        {was === 'eigen' && <div className="mt-3"><Field label="Eigene Idee" value={eigen} autoFocus={vor !== 'eigen'} onChange={(e) => setEigen(e.target.value.slice(0, 40))} placeholder="z. B. Frühstück" /></div>}
        <p className="mb-2 mt-7 text-f14 text-grau">Workouts für jeden</p><WortWahl value={ziel} onChange={setZiel} />
        <Segmented className="mt-7" value={woche} onChange={setWoche} label="Welche Woche?" options={[{ value: 'jetzt', label: 'Diese Woche' }, { value: 'dann', label: 'Nächste Woche' }]} />
        <p className="tnum mt-3 text-center text-f16" data-zeitraum="" aria-live="polite">{woche === 'dann' ? pactZeile(w) : `Ab sofort · bis ${letzterTag(w.ende)}`}</p>
        <div className="mt-6"><Regel /></div>
      </div>
    </Sheet>
  );
}

