/* Ansicht 1 · Heute: das Datum, eine Skulptur aus Glas, zwei Knöpfe. Alles andere liegt eine Berührung tiefer. */
import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Play } from 'lucide-react';
import { firstName, sportOf, useNow } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { HomeStage, useWoche, wochenText } from '../components/HomeStage.jsx';
import { StageDetailSheets } from '../components/StageDetailSheets.jsx';
import { geplantes } from '../lib/geplant.js';
import { loc, wahl } from '../lib/i18n.js';
import { MeineRunde, wichtig } from '../runden/RundenTab.jsx';
import { Glocke, useWartet } from '../neues/Neues.jsx';
import { OrcaBild } from '../orca/Orca.jsx';
import { LivePille } from '../stunde/LivePille.jsx';
import { useLive } from '../stunde/liveStand.js';
import { ProfilKnopf } from '../ui/Kopf.jsx';
import { Avatar, Press, SheetCtx, useApp } from '../ui/kit.jsx';

const heuteText = (weekday) => { const x = new Date().toLocaleDateString(loc(), { weekday, day: 'numeric', month: 'short' }); return x.charAt(0).toUpperCase() + x.slice(1); };
/** „Donnerstag, 24. Dez.“ Passt der lange Wochentag neben die Knöpfe nicht hin, steht da „Do., 24. Dez.“ statt eines abgeschnittenen Datums */
function Datum({ hoch }) {
  const mass = useRef(null); const lang = heuteText('long'); const [passt, setPasst] = useState(() => window.innerWidth >= 430);
  useLayoutEffect(() => { let da = true; const miss = () => { const m = mass.current; if (da && m && m.offsetWidth) setPasst(m.offsetWidth <= m.parentElement.clientWidth); }; miss(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(miss); const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(miss) : null; if (ro) ro.observe(mass.current.parentElement); return () => { da = false; if (ro) ro.disconnect(); }; }, [lang]); // der Beobachter misst auch dann neu, wenn der Bereich erst wieder sichtbar wird
  return <h1 className="serif relative truncate pt-1 text-f24 leading-[1.25] transition-transform duration-500" style={{ transform: hoch ? 'translate3d(0,8px,0)' : 'none', transitionTimingFunction: 'var(--feder)' }}><span ref={mass} aria-hidden="true" className="invisible absolute left-0 top-0 whitespace-nowrap">{lang}</span>{passt ? lang : heuteText('short')}</h1>;
}

/** Freund:innen, deren Stunde gerade wirklich läuft */
function Gerade({ list }) {
  const n = list.slice(0, 2).map((x) => firstName(x.p.name)); const mehr = list.length - n.length;
  return (
    <div className="mx-6 mt-2 flex w-fit max-w-[90%] items-center gap-2 text-f14 text-graphit">
      <span className="flex -space-x-2">{list.slice(0, 3).map((x) => <Avatar key={x.uid} src={x.p.photos && x.p.photos[0]} name={x.p.name} size={24} ring />)}</span>
      <span className="truncate">{n.join(' und ')}{mehr > 0 ? ` und ${mehr} weitere` : ''} {list.length === 1 ? `trainiert gerade: ${sportOf(list[0].sport).short}` : 'trainieren gerade'}</span>
    </div>
  );
}

/** termin = Karte des nächsten Treffens, gleich = es beginnt in den nächsten zwei Stunden */
export function TaktTab({ termin = null, gleich = false }) {
  const { data, sessions, haelften, runden, stunden, tab, openPlanned, openLive, openRunde, openWorkout } = useApp(); const now = useNow(60000); const { stack } = useContext(SheetCtx);
  const live = !!useLive(); const bild = useWoche(0); const [ansicht, setAnsicht] = useState(''); const [blatt, setBlatt] = useState(null); const welle = ansicht === 'woche';
  const geplant = useMemo(() => geplantes({ data, sessions, haelften: haelften.liste, runden: runden.meine }, now).length, [data, sessions, haelften.liste, runden.meine, now]);
  // Über der Skulptur steht höchstens eine Zeile: erst der Termin, der gleich beginnt, dann was auf dich wartet, dann wer gerade trainiert
  const wartet = useWartet(); const gerade = stunden.live.map((x) => ({ ...x, p: byId(x.uid) })).filter((x) => x.p); const zeile = termin && gleich ? termin : wartet || termin || (gerade.length > 0 ? <Gerade list={gerade} /> : null);
  const fragen = wichtig(runden.meine, now).filter((r) => r.fragen || r.stand === 'vorbei').slice(0, 1); // nur was eine Antwort von dir braucht
  return (
    <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain">
      <div className="heim flex min-h-full flex-col" style={{ paddingTop: 'calc(var(--top) + 6px)', paddingBottom: 'calc(var(--bot) + 96px)' }}>
        <header className="flex min-h-[56px] items-start gap-0.5 pl-[22px] pr-6">
          <span aria-hidden className="mr-2 grid h-[52px] w-[28px] shrink-0 place-items-center"><OrcaBild size={28} ziel className="orca-leise" /></span>
          <div className="min-w-0 flex-1">
            {/* Über der Welle steht schon die Woche. Dann tritt die kleine Zeile zurück und das Datum rückt in die Mitte. */}
            <Datum hoch={welle} />
            <button type="button" data-status="" onClick={() => setBlatt({ art: 'woche', teil: 'woche' })} tabIndex={welle ? -1 : 0} aria-hidden={welle} className="tap block max-w-full truncate text-left text-f14 leading-[1.4] text-grau transition-opacity duration-300" style={{ opacity: welle ? 0 : 1, pointerEvents: welle ? 'none' : undefined }}>{wochenText(bild)}</button>
          </div>
          <button type="button" onClick={openPlanned} aria-label={geplant ? `Geplant: ${geplant}` : 'Geplant'} className="tap relative grid h-[50px] w-[44px] shrink-0 place-items-center text-graphit"><CalendarDays size={21} strokeWidth={1.6} />{geplant > 0 && <span data-geplant={geplant} className="tnum absolute right-[3px] top-[6px] flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-obsidian px-1 text-f12 font-semibold leading-none text-white">{geplant}</span>}</button>
          <Glocke />
          <ProfilKnopf />
        </header>
        {zeile}
        <HomeStage bild={bild} aktiv={tab === 'takt' && stack.length === 0} onAnsicht={setAnsicht} onNote={() => openWorkout({ woche: bild })}
          onPact={(p, fertig, ich) => setBlatt({ art: fertig ? 'ergebnis' : 'pact', p, ich })} onNeu={(was) => setBlatt({ art: 'neu', was })} onRivale={() => setBlatt({ art: 'rivale' })} onWoche={(t, teil) => setBlatt({ art: 'woche', teil: teil || 'tag', tag: t })} />
        <div className="mx-[38px] mt-4 max-[389px]:mx-5" data-start="">
          {stunden.offen || live ? <LivePille /> : <Press onClick={openLive} className="ink rauch flex h-[52px] w-full items-center justify-center gap-2 rounded-full px-4 text-f16 font-medium"><Play size={16} className="shrink-0 fill-current" /> <span className="truncate">{wahl('Workout starten', 'Start workout', 'Démarrer')}</span></Press>}
        </div>
        {fragen.length > 0 && <div className="mt-5 px-5">{fragen.map((r) => <MeineRunde key={r.id} r={r} onClick={() => openRunde(r.id)} />)}</div>}
      </div>
      <StageDetailSheets blatt={blatt} onBlatt={setBlatt} />
    </div>
  );
}
