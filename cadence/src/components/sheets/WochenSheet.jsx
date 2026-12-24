/* Blatt hinter der Glas-Welle: ein Tag, die Woche und alle Workouts, für jede Sportart mit den Zahlen, die zu ihr passen */
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { WD, de, hm, paceStr, sportOf, sportWort } from '../../core/basis.jsx';
import { fx } from '../../core/fx.js';
import { loc } from '../../lib/i18n.js';
import { alleEinheiten, montag, nachSport } from '../../lib/wochenBild.js';
import { noteVon } from '../../lib/workoutCoach.js';
import { zaehlWort } from '../../lib/zaehlwort.js';
import { wortVon } from '../../takt/einheiten.ts';
import { Press, Segmented, Sheet, useApp } from '../../ui/kit.jsx';
import { WortWahl } from '../../ui/WortWahl.jsx';
import { useWoche } from '../HomeStage.jsx';
import { OrcaBild } from '../../orca/Orca.jsx';
import { zeitText } from '../stage/GlasWelle.jsx';
import { EinheitZeile, Zahl } from './teile.jsx';

const LETZTE = -17; // so weit reicht das Log auf dem Handy
const zeitraum = (von, bis) => { const f = (d, monat) => new Date(d).toLocaleDateString(loc(), monat ? { day: 'numeric', month: 'short' } : { day: 'numeric' }); const e = bis - 1; return `${f(von, new Date(von).getMonth() !== new Date(e).getMonth())} – ${f(e, true)}`; };
const kcalText = (k) => `~${Math.round(k).toLocaleString(loc())}`;
const schnitt = (l) => { const x = l.filter((v) => v > 0); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0; };

/** Sieben Tage zum Antippen, trainierte mit Perle */
function TageWahl({ tage, wahl: i, onWahl }) {
  return (
    <div className="grid grid-cols-7" role="tablist" aria-label="Tag">
      {tage.map((x) => { const an = x.i === i; const d = new Date(x.ab); return (
        <button key={x.i} type="button" role="tab" aria-selected={an} disabled={x.zukunft} onClick={() => { if (!an) { fx.tick(); onWahl(x.i); } }} aria-label={d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })} className="tap flex h-[74px] flex-col items-center justify-between py-1.5 disabled:opacity-35">
          <span className={`text-f12 ${an ? 'font-semibold' : 'text-grau'}`}>{WD[d.getDay()].replace('.', '')}</span>
          <span className={`serif tnum text-f18 leading-none ${an ? '' : 'text-grau'}`}>{d.getDate()}</span>
          <span aria-hidden className={`rounded-full ${x.min > 0 ? 'perlpunkt' : ''}`} style={{ width: an ? 11 : 8, height: an ? 11 : 8 }} />
        </button>
      ); })}
    </div>
  );
}
function Tag({ bild, tag, onTag, onCoach, onLos }) {
  const x = bild.tage[tag]; const rpe = schnitt(x.einheiten.map((u) => u.rpe)); const d = new Date(x.ab).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div data-teil="tag">
      <TageWahl tage={bild.tage} wahl={tag} onWahl={onTag} />
      <p className="mt-7 text-f14 text-grau" translate="no">{d.charAt(0).toUpperCase() + d.slice(1)}</p>
      <h3 className="serif tnum mt-2 text-f48 leading-none">{x.min > 0 ? hm(x.min) : x.heute ? 'Bereit' : x.zukunft ? 'Kommt noch' : 'Frei'}</h3>
      {x.min > 0 ? (
        <>
          <div className="mt-6 grid grid-cols-2 gap-x-6"><Zahl k="Kalorien" v={kcalText(x.kcal)} u="kcal" /><Zahl k="Ø Anstrengung" v={rpe ? de(rpe) : '–'} u={rpe ? '/ 10' : null} />{x.einheiten.length > 1 && <><Zahl k="Ø Note" v={de(x.note)} u="/ 10" /><Zahl k="Workouts" v={x.einheiten.length} /></>}</div>
          <ul className="mt-5">{x.einheiten.map((u) => <EinheitZeile key={u.id} x={u} tag={false} onClick={() => onCoach(u.act)} />)}</ul>
        </>
      ) : <p className="mt-3 text-f16 text-grau">{x.heute ? 'Noch kein Workout heute.' : x.zukunft ? 'Dieser Tag liegt noch vor dir.' : 'Kein Workout an diesem Tag.'}</p>}
      {x.heute && x.min <= 0 && <Press onClick={onLos} className="ink rauch mt-6 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={16} className="fill-current" /> Workout starten</Press>}
    </div>
  );
}
/** Eine Sportart: Zeitanteil, Zeit, Kalorien, Schnitte. Kilometer und Pace nur bei Ausdauer, Sätze nur, wo es welche gibt. */
function Sportart({ s }) {
  const S = sportOf(s.sport); const fuss = ['run', 'trail', 'walk', 'hike'].includes(s.sport); const satz = zaehlWort(s.sport);
  const eigen = [s.km > 0 && `${de(s.km)} km`, s.pace && fuss && `${paceStr(s.pace)} /km`, s.pace && (s.sport === 'bike' || s.sport === 'row') && `${de(3600 / s.pace)} km/h`, s.saetze > 0 && satz && `${s.saetze} ${satz}`].filter(Boolean);
  return (
    <li className="border-t hair py-3.5" data-sportart={s.sport}>
      <p className="flex items-center gap-3 text-f16"><S.icon size={18} strokeWidth={1.7} className="shrink-0 text-grau" /><span className="min-w-0 flex-1 truncate font-semibold">{sportWort(s.sport)}</span><span className="serif tnum text-f18">{s.prozent} %</span></p>
      <p className="tnum mt-1 pl-[30px] text-f14 leading-snug text-grau">{hm(s.min)} · {s.n === 1 ? '1 Workout' : `${s.n} Workouts`} · {kcalText(s.kcal)} kcal</p>
      <p className="tnum pl-[30px] text-f14 leading-snug text-grau">Ø Note {de(s.note)}{s.rpe > 0 && <> · Anstrengung {de(s.rpe)}</>}{eigen.length > 0 && <span translate="no"> · {eigen.join(' · ')}</span>}</p>
    </li>
  );
}
function Woche({ w, onW, onCoach, onLos }) {
  const { profile, setProfile, openRueckblick } = useApp(); const bild = useWoche(w); const vor = useWoche(w - 1); const wort = wortVon(profile); const rpe = schnitt(bild.einheiten.map((u) => u.rpe)); const plus = bild.min - vor.min; const arten = nachSport(bild.einheiten);
  const pfeil = (l, d, I, aus) => <button type="button" aria-label={l} disabled={aus} onClick={() => { fx.tick(); onW(w + d); }} className="tap grid h-[44px] w-[44px] place-items-center text-graphit disabled:opacity-25"><I size={20} strokeWidth={1.7} /></button>;
  return (
    <div data-teil="woche">
      <div className="-mx-3 flex items-center justify-between">{pfeil('Woche davor', -1, ChevronLeft, w <= LETZTE)}<p className="tnum text-f14 text-grau" aria-live="polite">{w === 0 ? 'Diese Woche' : w === -1 ? 'Letzte Woche' : <span translate="no">{zeitraum(bild.von, bild.bis)}</span>}</p>{pfeil('Woche danach', 1, ChevronRight, w >= 0)}</div>
      <h3 className="serif tnum mt-3 text-center text-f48 leading-none">{bild.min > 0 ? zeitText(bild.min) : 'Noch leer'}</h3>
      <p className="tnum mt-2.5 h-[20px] text-center text-f14 text-grau">{vor.min > 0 && bild.min > 0 ? (w === 0 ? `Letzte Woche ${zeitText(vor.min)}` : `${plus >= 0 ? '+' : '−'}${zeitText(Math.abs(plus))} zur Woche davor`) : null}</p>
      {w === 0 && bild.n === 0 && <Press onClick={onLos} className="ink rauch mx-auto mt-5 flex h-[54px] items-center justify-center gap-2 rounded-full px-8 text-f16 font-semibold"><Play size={16} className="fill-current" /> Workout starten</Press>}
      {bild.n > 0 && <Press onClick={() => openRueckblick(w)} className="soft klar mx-auto mt-5 flex h-[48px] items-center gap-2 rounded-full pl-3 pr-5 text-f14 font-semibold"><OrcaBild size={30} /> Rückblick ansehen</Press>}
      {bild.n > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-x-6">
          <Zahl k="Ø Note" v={bild.note ? de(bild.note) : '–'} u={bild.note ? '/ 10' : null} label={`Durchschnitt ${de(bild.note)} von 10. Coach-Analyse öffnen`} onClick={bild.note ? () => onCoach({ woche: bild }) : undefined} />
          <Zahl k="Workouts" v={bild.n} u={w === 0 ? `/ ${wort}` : null} /><Zahl k="Trainingstage" v={bild.tage.filter((x) => x.min > 0).length} u="/ 7" /><Zahl k="Ø Anstrengung" v={rpe ? de(rpe) : '–'} u={rpe ? '/ 10' : null} /><Zahl k="Kalorien" v={kcalText(bild.kcal)} u="kcal" /><Zahl k="Sportarten" v={bild.arten.length} />
        </div>
      )}
      {arten.length > 0 && <section className="mt-9"><h3 className="serif pb-2.5 text-f24 leading-[1.15]">Nach Sportart</h3><ul>{arten.map((s) => <Sportart key={s.sport} s={s} />)}</ul></section>}
      {w === 0 && <section className="mt-9 border-t hair pt-5" data-ziel=""><h3 className="serif text-f24 leading-[1.15]">Dein Ziel</h3><p className="mb-3 mt-1 text-f14 text-grau">Workouts pro Woche</p><WortWahl ab={2} value={wort} onChange={(n) => setProfile((p) => ({ goal: { ...(p.goal || { type: 'km', value: 10 }), wort: n } }))} /></section>}
    </div>
  );
}
function Einheiten({ onCoach, onLos }) {
  const { data } = useApp(); const acts = data.activities || []; const [viel, setViel] = useState(false);
  const wochen = useMemo(() => { const m = new Map(); [...alleEinheiten(data)].reverse().forEach((x) => { const w = montag(x.start); if (!m.has(w)) m.set(w, []); m.get(w).push({ ...x, km: x.act.km || 0, note: noteVon(x.act, acts) }); }); return [...m.entries()]; }, [data.activities, data.stunden]); // eslint-disable-line react-hooks/exhaustive-deps
  const jetzt = montag(); const davor = montag(Date.now(), -1);
  if (!wochen.length) return <div className="py-14 text-center" data-teil="einheiten"><p className="serif text-f28 leading-[1.14]">Noch kein Workout.</p><p className="mt-2 text-f16 text-grau">Das erste taucht sofort hier auf.</p><Press onClick={onLos} className="ink rauch mx-auto mt-7 flex h-[54px] items-center justify-center gap-2 rounded-full px-8 text-f16 font-semibold"><Play size={16} className="fill-current" /> Workout starten</Press></div>;
  return (
    <div data-teil="einheiten">
      {wochen.slice(0, viel ? 40 : 4).map(([w, l], i) => <section key={w} className={i ? 'mt-8' : ''}><h3 className="pb-2.5 text-f14 text-grau">{w === jetzt ? 'Diese Woche' : w === davor ? 'Letzte Woche' : <span translate="no">{zeitraum(w, montag(w, 1))}</span>}</h3><ul>{l.map((x) => <EinheitZeile key={x.id} x={x} onClick={() => onCoach(x.act)} />)}</ul></section>)}
      {!viel && wochen.length > 4 && <button type="button" onClick={() => setViel(true)} className="tap mt-3 h-[48px] w-full text-f14 font-medium text-grau">Ältere ansehen</button>}
    </div>
  );
}
/** teil = tag | woche | einheiten, tag = 0 (Mo) bis 6 (So) oder null für heute */
export function WochenSheet({ open, teil: startTeil = 'tag', tag: startTag = null, onClose, onCoach }) {
  const { openLive } = useApp(); const bild = useWoche(0); const heute = Math.max(0, bild.heute); const [teil, setTeil] = useState(startTeil); const [tag, setTag] = useState(heute); const [w, setW] = useState(0);
  useEffect(() => { if (open) { setTeil(startTeil); setTag(startTag == null ? heute : startTag); setW(0); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const los = () => { onClose(); setTimeout(openLive, 340); }; const x = bild.tage[tag]; const tagName = !x || x.heute ? 'Heute' : new Date(x.ab).toLocaleDateString(loc(), { weekday: 'long' });
  return (
    <Sheet open={open} onClose={onClose} title="Tag & Woche">
      <div className="px-5 pb-8 pt-1" data-wochen-blatt="">
        <Segmented value={teil} onChange={(v) => { setTeil(v); if (v === 'tag' && teil !== 'tag') setTag(heute); }} label="Zeitraum" options={[{ value: 'tag', label: tagName === 'Heute' ? 'Heute' : <span translate="no">{tagName.charAt(0).toUpperCase() + tagName.slice(1)}</span> }, { value: 'woche', label: 'Woche' }, { value: 'einheiten', label: 'Workouts' }]} />
        <div className="mt-6">{teil === 'tag' ? <Tag bild={bild} tag={tag} onTag={setTag} onCoach={onCoach} onLos={los} /> : teil === 'woche' ? <Woche w={w} onW={setW} onCoach={onCoach} onLos={los} /> : <Einheiten onCoach={onCoach} onLos={los} />}</div>
      </div>
    </Sheet>
  );
}
