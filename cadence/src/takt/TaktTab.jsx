/* Ansicht 1 · Heute: dein Stand, dein Pact, zwei Knöpfe. */
import { loc, wahl } from '../lib/i18n.js';
import { useMemo, useState } from 'react';
import { CalendarDays, Play, QrCode } from 'lucide-react';
import { de, firstName, sportOf, useNow } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { Kopf } from '../ui/Kopf.jsx';
import { Avatar, IconBtn, Press, Sheet, useApp } from '../ui/kit.jsx';
import { WortWahl } from '../ui/WortWahl.jsx';
import { PactHero } from '../components/PactHero.jsx';
import { sportText } from '../haelfte/haelfte.ts';
import { ZweiterKarte } from '../zweiter/Zweiter.jsx';
import { MeineRunde, wichtig } from '../runden/RundenTab.jsx';
import { NaechsteStunde, wannText } from './NaechsteStunde.jsx';
import { einheitenAus, wortVon } from './einheiten.ts';
import { taktAus, taktSatz, wocheText } from './taktMath.ts';

/** „Dienstag, 22. Dez.“ */
const heuteText = (d = new Date()) => { const x = d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short' }); return x.charAt(0).toUpperCase() + x.slice(1); };

/** Freund:innen, deren Stunde gerade wirklich läuft */
function Gerade() {
  const { stunden } = useApp(); const list = stunden.live.map((x) => ({ ...x, p: byId(x.uid) })).filter((x) => x.p); if (!list.length) return null;
  const n = list.slice(0, 2).map((x) => firstName(x.p.name)); const mehr = list.length - n.length;
  return (
    <div className="mx-5 mt-3 flex w-fit max-w-[90%] items-center gap-2 text-f14 text-graphit">
      <span className="flex -space-x-2">{list.slice(0, 3).map((x) => <Avatar key={x.uid} src={x.p.photos && x.p.photos[0]} name={x.p.name} size={26} ring />)}</span>
      <span className="truncate">{n.join(' und ')}{mehr > 0 ? ` und ${mehr} weitere` : ''} {list.length === 1 ? `trainiert gerade: ${sportOf(list[0].sport).short}` : 'trainieren gerade'}</span>
    </div>
  );
}

/** „4 Std. · Ø 7,8 / 10“ aus den letzten 7 Tagen */
function Status({ takt, wort, inMin, onZiel }) {
  const { data, stunden } = useApp(); const seit = Date.now() - 7 * 86400000;
  const noten = (data.activities || []).filter((a) => a.score > 0 && a.start >= seit).map((a) => a.score); const schnitt = noten.length ? noten.reduce((x, y) => x + y, 0) / noten.length : 0; const je = takt.gesamt > 0 || noten.length > 0;
  return (
    <button type="button" onClick={onZiel} className="tap mt-3 block w-full px-5 text-left" aria-label={`${taktSatz({ ...takt, wort, inMin, laeuft: !!stunden.offen })}. Ziel ändern`}>
      <span className="serif tnum block text-f34 leading-[1.1]" data-status="">{!je ? 'Bereit für Einheit 1' : takt.stunden7 <= 0 && !schnitt ? 'Bereit für heute' : <>{wocheText(takt.stunden7)}{schnitt > 0 && <><span className="text-nebel"> · </span><span className="whitespace-nowrap">Ø {de(schnitt)}<span className="text-f18 text-nebel"> / 10</span></span></>}</>}</span>
      <span className="mt-1 block text-f14 text-grau" aria-live="polite">{taktSatz({ ...takt, wort, inMin, laeuft: !!stunden.offen })}</span>
    </button>
  );
}

export function TaktTab({ termin = null, children = null }) {
  const { profile, data, setProfile, sessions, openPlanned, openLive, stunden, haelften, runden, openRunde, openTapIn } = useApp(); const now = useNow(15000); const [sheet, setSheet] = useState(null);
  const einheiten = useMemo(() => einheitenAus(data), [data.activities, data.vorab, data.stunden]); // eslint-disable-line react-hooks/exhaustive-deps
  const takt = useMemo(() => ({ ...taktAus(einheiten, now), gesamt: einheiten.length }), [einheiten, now - (now % 600000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const wort = wortVon(profile); const geplant = sessions.filter((s) => s.start + (s.dur || 60) * 60000 > now).length;
  // Was du selbst eingetragen hast, steht genau so hier. Erst ohne eigenen Eintrag kommt die nächste Runde oder Verabredung.
  const spaeter = (x) => x && x.start > now - 45 * 60000; const zweit = data.versprechen && data.versprechen.zwei ? haelften.liste.find((h) => h.id === data.versprechen.zwei) : null;
  const eigen = !spaeter(data.versprechen) || (zweit && zweit.status === 'off') ? null : zweit && zweit.status === 'taken' ? { ...data.versprechen, text: `mit ${zweit.mit || 'deinem Gast'}` } : data.versprechen;
  const sonst = eigen ? null : [...runden.meine.filter((r) => r.dabei && r.stand !== 'aus' && r.stand !== 'vorbei').map((r) => ({ start: r.start, ganz: r.ganz, text: r.title, auf: () => openRunde(r.id) })), ...haelften.liste.filter((h) => (h.meine || h.dabei) && h.status !== 'off').map((h) => ({ start: h.start, text: h.status === 'taken' ? `mit ${h.meine ? h.mit : h.von}` : sportText(h) }))].filter(spaeter).sort((a, b) => a.start - b.start)[0] || null;
  const v = eigen || sonst; const inMin = v ? (v.start - now) / 60000 : null;
  const fragen = wichtig(runden.meine, now).filter((r) => r.fragen || r.stand === 'vorbei').slice(0, 1); // nur was eine Antwort von dir braucht
  return (
    <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 124px)' }}>
      <Kopf klein={heuteText()}>
        <IconBtn label={geplant ? `Geplant: ${geplant}` : 'Geplant'} onClick={openPlanned} className="relative"><CalendarDays size={19} />{geplant > 0 && <span className="tnum absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-obsidian px-1 text-f12 font-bold text-white">{geplant}</span>}</IconBtn>
      </Kopf>
      {termin}
      <Status takt={takt} wort={wort} inMin={inMin} onZiel={() => setSheet('wort')} />
      <Gerade />
      <PactHero />
      <div className="mt-5 flex gap-2 px-4">
        <Press onClick={openLive} className="ink rauch flex h-[58px] flex-1 items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={17} className="fill-current" /> {stunden.offen ? 'Zum Workout' : 'Workout starten'}</Press>
        <Press onClick={openTapIn} aria-label="Tap-In" className="soft flex h-[58px] shrink-0 items-center justify-center gap-2 rounded-full px-5 text-f16 font-semibold"><QrCode size={18} /> <span className={wahl('', '', 'max-[389px]:hidden')}>Tap-In</span></Press>
      </div>
      <button type="button" onClick={() => (sonst && sonst.auf ? sonst.auf() : setSheet('stunde'))} data-naechstes="" className="tap mt-1 flex min-h-[44px] w-full items-center justify-center px-6 text-f14 font-medium text-grau">{v ? <span className="tnum truncate font-semibold text-obsidian">{v.ganz ? wannText(v.start).split(',').slice(0, -1).join(',') : wannText(v.start)}{v.text ? ` · ${v.text}` : v.sport ? ` · ${sportOf(v.sport).short}` : ''}</span> : 'Nächstes Workout planen'}</button>
      {fragen.length > 0 && <div className="mt-2 px-4">{fragen.map((r) => <MeineRunde key={r.id} r={r} onClick={() => openRunde(r.id)} />)}</div>}
      <ZweiterKarte />
      {children}
      <NaechsteStunde open={sheet === 'stunde'} onClose={() => setSheet(null)} einheiten={einheiten} />
      <Sheet open={sheet === 'wort'} onClose={() => setSheet(null)} title="Dein Ziel" subtitle="Workouts pro Woche" size="auto">
        <div className="px-5 pb-4 pt-2">
          <WortWahl value={wort} onChange={(n) => setProfile((p) => ({ goal: { ...(p.goal || { type: 'km', value: 10 }), wort: n } }))} />
        </div>
      </Sheet>
    </div>
  );
}
