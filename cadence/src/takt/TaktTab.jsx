/* Ansicht 1 · Heute: das Metronom, eine Zahl, zwei Knöpfe. */
import { loc, wahl } from '../lib/i18n.js';
import { useContext, useMemo, useRef, useState } from 'react';
import { CalendarDays, Play, QrCode } from 'lucide-react';
import { firstName, sportOf, useNow } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { SoundEngine, Haptics, fx } from '../core/fx.js';
import { Berge } from '../ui/Berge.jsx';
import { Kopf } from '../ui/Kopf.jsx';
import { Avatar, IconBtn, Press, Sheet, SheetCtx, useApp } from '../ui/kit.jsx';
import { useTabActive } from '../components/SpatialMotion.jsx';
import { Metronom } from './Metronom.tsx';
import { Haelften } from '../haelfte/Haelften.jsx';
import { sportText } from '../haelfte/haelfte.ts';
import { SatzFuss } from '../stunde/Satz.jsx';
import { ZweiterKarte } from '../zweiter/Zweiter.jsx';
import { MeineRunde, wichtig } from '../runden/RundenTab.jsx';
import { quote, stdText } from '../runden/runden.ts';
import { NaechsteStunde, wannText } from './NaechsteStunde.jsx';
import { einheitenAus, wortVon } from './einheiten.ts';
import { nadelVon, taktAus, taktSatz, wocheText, wortNadel } from './taktMath.ts';

/** „Dienstag, 22. Dez.“ */
const heuteText = (d = new Date()) => { const x = d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short' }); return x.charAt(0).toUpperCase() + x.slice(1); };

export function WortWahl({ value, onChange }) {
  return (
    <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Workouts pro Woche">
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <Press key={n} role="radio" aria-checked={value === n} onClick={() => { fx.tick(); onChange(n); }} className={`tnum flex h-[48px] items-center justify-center rounded-full text-f16 font-semibold ${value === n ? 'ink' : 'soft'}`}>{n}</Press>
      ))}
    </div>
  );
}

/** Freund:innen, deren Stunde gerade wirklich läuft */
function Gerade() {
  const { stunden } = useApp(); const list = stunden.live.map((x) => ({ ...x, p: byId(x.uid) })).filter((x) => x.p); if (!list.length) return null;
  const n = list.slice(0, 2).map((x) => firstName(x.p.name)); const mehr = list.length - n.length;
  return (
    <div className="mx-auto mt-3 flex w-fit max-w-[90%] items-center gap-2 text-f14 text-graphit">
      <span className="flex -space-x-2">{list.slice(0, 3).map((x) => <Avatar key={x.uid} src={x.p.photos && x.p.photos[0]} name={x.p.name} size={26} ring />)}</span>
      <span className="truncate">{n.join(' und ')}{mehr > 0 ? ` und ${mehr} weitere` : ''} {list.length === 1 ? `trainiert gerade: ${sportOf(list[0].sport).short}` : 'trainieren gerade'}</span>
    </div>
  );
}

export function TaktTab({ termin = null, children = null }) {
  const { profile, data, setProfile, sessions, openPlanned, openLive, stunden, haelften, zweiter, runden, openRunde, openTapIn } = useApp(); const z2 = zweiter.jetzt;
  const { stack } = useContext(SheetCtx); const vorn = useTabActive(); const now = useNow(15000);
  const [sheet, setSheet] = useState(null); const [zieht, setZieht] = useState(false); const rolle = useRef(null);
  const einheiten = useMemo(() => einheitenAus(data), [data.activities, data.vorab, data.stunden]); // eslint-disable-line react-hooks/exhaustive-deps
  const takt = useMemo(() => taktAus(einheiten, now), [einheiten, now - (now % 600000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const wort = wortVon(profile);
  // Nächste versprochene Stunde: allein oder als Ticket, was zuerst kommt
  const v = [data.versprechen, ...haelften.liste.filter((h) => (h.meine || h.dabei) && h.status !== 'off').map((h) => ({ start: h.start, sport: h.sport, text: h.status === 'taken' ? `mit ${h.meine ? h.mit : h.von}` : sportText(h) }))].filter((x) => x && x.start > now - 45 * 60000).sort((a, b) => a.start - b.start)[0] || null;
  const inMin = v ? (v.start - now) / 60000 : null; const bald = inMin != null && inMin <= 10 && inMin > -5;
  const zustand = useMemo(() => ({ eigene: nadelVon(takt.stunden7, takt.proWoche), zweite: z2 ? { ...nadelVon(z2.andere.min7 / 60, z2.andere.units7), live: z2.laeuft } : wortNadel(wort), bald }), [takt, wort, bald, z2]);
  const geplant = sessions.filter((s) => s.start + (s.dur || 60) * 60000 > now).length; const wochen = wocheText(takt.stunden7);
  const w = (stunden.summe && stunden.summe.word) || {}; const q = quote(w.kept || 0, w.of || 0); const gesamt = stunden.summe ? stunden.summe.minutes : 0; const naechste = wichtig(runden.meine, now).slice(0, 2);
  return (
    <>
    <Berge rolle={rolle} />
    <div ref={rolle} className="auf-bergen noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 124px)' }}>
      <Kopf klein={heuteText()}>
        <IconBtn label={geplant ? `Geplant: ${geplant}` : 'Geplant'} onClick={openPlanned} className="relative"><CalendarDays size={19} />{geplant > 0 && <span className="tnum absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-obsidian px-1 text-f12 font-bold text-white">{geplant}</span>}</IconBtn>
      </Kopf>
      {termin}
      <Metronom greifbar hoert aktiv={vorn && !stack.length} zustand={zustand} hoehe="max(210px, min(80vh - 316px, 380px))" className="mt-1"
        label={`Metronom: ${wochen} in den letzten 7 Tagen, ${takt.einheiten7} Workouts. ${z2 ? `Zweite Nadel: ${z2.name || 'dein Rivale'}, ${z2.andere.units7} Workouts.` : `Dein Ziel: ${wort} Workouts pro Woche.`}`}
        onZug={setZieht} onKlick={() => { SoundEngine.impact(); Haptics.impact(); }} onVersprochen={() => setSheet('stunde')} />
      <div className="px-6 text-center">
        <p className="serif text-f56 leading-none">{wochen}</p>
        <button type="button" onClick={() => setSheet('wort')} className="tap mx-auto mt-1 block min-h-[36px] px-4 text-f16 text-grau" aria-live="polite" aria-label={`${taktSatz({ ...takt, wort, inMin, laeuft: !!stunden.offen })}. Ziel ändern`}>{zieht ? 'Weiter, bis es klickt' : taktSatz({ ...takt, wort, inMin, laeuft: !!stunden.offen })}</button>
        {gesamt > 0 && <p className="tnum text-f14 text-grau">{stdText(gesamt)} insgesamt{q == null ? '' : ` · ${q} % verlässlich`}</p>}
        <Gerade />
      </div>
      <div className="mt-5 flex gap-2 px-5">
        <Press onClick={openLive} className="ink flex h-[58px] flex-1 items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={17} className="fill-current" /> {stunden.offen ? 'Zum Workout' : 'Workout starten'}</Press>
        <Press onClick={openTapIn} aria-label="Tap-In" className="soft flex h-[58px] shrink-0 items-center justify-center gap-2 rounded-full px-5 text-f16 font-semibold"><QrCode size={18} /> <span className={wahl('', '', 'max-[389px]:hidden')}>Tap-In</span></Press>
      </div>
      <button type="button" onClick={() => setSheet('stunde')} className="chrome tap mx-auto mt-3 flex h-[44px] w-fit max-w-[90%] items-center justify-center rounded-full px-5 text-f14 font-medium text-obsidian">{v ? <span className="tnum font-semibold text-obsidian">{wannText(v.start)}{v.text ? ` ${v.text}` : ''}</span> : 'Nächstes Workout planen'}</button>
      {naechste.length > 0 && <div className="mt-3 flex flex-col gap-3 px-4">{naechste.map((r) => <MeineRunde key={r.id} r={r} onClick={() => openRunde(r.id)} />)}</div>}
      <ZweiterKarte />
      <div className="pt-6"><SatzFuss /></div>
      <Haelften />
      {children}
      <NaechsteStunde open={sheet === 'stunde'} onClose={() => setSheet(null)} einheiten={einheiten} />
      <Sheet open={sheet === 'wort'} onClose={() => setSheet(null)} title="Dein Ziel" subtitle="Workouts pro Woche" size="auto">
        <div className="px-5 pb-4 pt-2">
          <WortWahl value={wort} onChange={(n) => setProfile((p) => ({ goal: { ...(p.goal || { type: 'km', value: 10 }), wort: n } }))} />
        </div>
      </Sheet>
    </div>
    <span aria-hidden className="rand-berg" />
    </>
  );
}
