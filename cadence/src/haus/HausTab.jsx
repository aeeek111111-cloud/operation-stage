/* Ansicht 2 · Haus: deine Stadt als Haus mit 168 Fenstern. Clubs, Einheiten und Freunde hängen daran. */
import { useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CalendarPlus, Map as MapIcon, Plus, Share, UserPlus } from 'lucide-react';
import { APP_NAME, appUrl, copyText, haversine, useNow } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { Kopf } from '../ui/Kopf.jsx';
import { Avatar, IconBtn, Press, Segmented, useApp } from '../ui/kit.jsx';
import { einheitenAus } from '../takt/einheiten.ts';
import { NaechsteStunde } from '../takt/NaechsteStunde.jsx';
import { ClubHub } from './Clubs.jsx';
import { EventListRow } from './Einheiten.jsx';
import { Fassade } from './Fassade.jsx';
import { FensterKarte } from './Fenster.jsx';
import { KarteSeite } from './KarteSeite.jsx';
import { EinheitAnlegen, NAH_KM, useNahe } from './Nahe.jsx';
import { TAGE_KURZ, clubFenster, deineFenster, fensterSatz, fensterVon, mitDeinen, naechsterBeginn, stadtFehlt, stundeVon, tagVon } from './haus.ts';

async function ladeEin(haus, username, notify) {
  const url = `${appUrl()}${username ? `?add=${encodeURIComponent(username)}` : ''}`; const text = `Noch ${stadtFehlt(haus)} Aktive, dann hat ${haus.stadt} auf ${APP_NAME} ein eigenes Haus. Machst du ein Fenster an?`;
  if (navigator.share) { try { await navigator.share({ title: APP_NAME, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  notify((await copyText(`${text} ${url}`)) ? 'Einladung kopiert' : url, Share);
}

export function HausTab({ active }) {
  const { haus, hub, data, stunden, profile, friendIds, friendReqs, openFriends, openEvent, notify } = useApp();
  const now = useNow(30000); const jetzt = fensterVon(now); const { nah, hier } = useNahe(active); const einheiten = useMemo(() => einheitenAus(data), [data.activities, data.vorab, data.stunden]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sicht, setSicht] = useState('alle'); const [selbst, setSelbst] = useState(null); const [karte, setKarte] = useState(false); const [neuAn, setNeuAn] = useState(null); const [wann, setWann] = useState(0);
  const meine = useMemo(() => deineFenster(haus), [haus]); const wahl = selbst != null ? selbst : jetzt;
  // Club-Termine machen ihre Fenster an. Im Stadthaus nur Clubs aus der Nähe.
  const clubWin = useMemo(() => { const m = new Map(); hub.all.forEach((c) => { if (haus.eigen && !(Number.isFinite(c.lat) && haversine(hier, c) <= 30)) return; clubFenster(c.schedule).forEach((w) => m.set(w, [...(m.get(w) || []), c])); }); return m; }, [hub.all, haus.eigen, hier]);
  const club = useMemo(() => new Set(sicht === 'alle' ? clubWin.keys() : []), [clubWin, sicht]); const eigene = useMemo(() => (data.stunden || []).filter((x) => x.ende && x.min >= 20).map((x) => x.start), [data.stunden]); const stufen = useMemo(() => (sicht === 'frauen' && haus.frauen ? haus.frauen : mitDeinen(haus.licht, eigene)), [sicht, haus, eigene]); const live = sicht === 'alle' && haus.jetzt > 0;
  const freunde = friendIds.map(byId).filter(Boolean); const trainieren = stunden.live.length;
  return (
    <div className="absolute inset-0">
      <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 116px)' }} aria-hidden={karte}>
        <Kopf titel="Haus">
          <IconBtn label="Karte öffnen" onClick={() => setKarte(true)}><MapIcon size={19} /></IconBtn>
        </Kopf>
        <p className="min-h-[20px] px-5 pb-3 text-f14 text-grau" aria-live="polite">{haus.fehlt ? 'Das Datenbank-Update fehlt noch.' : haus.jetzt > 0 ? <><span className="mr-1.5 inline-block h-[8px] w-[8px] rounded-full bg-gold" aria-hidden /><span className="tnum">{haus.jetzt === 1 ? (stunden.offen ? 'Gerade brennt nur dein Licht' : 'Gerade trainiert ein Mensch') : `Gerade trainieren ${haus.jetzt} Menschen`}{haus.eigen ? ` in ${haus.name}` : ''}.</span></> : 'Trainiert jemand, geht in dieser Stunde Licht an.'}</p>
        {haus.frauen && <div className="px-4 pb-3"><Segmented value={sicht} onChange={setSicht} label="Wessen Lichter?" options={[{ value: 'alle', label: 'Alle' }, { value: 'frauen', label: 'Nur Frauen' }]} /></div>}
        <div className="px-4"><Fassade name={haus.name} stufen={stufen} club={club} meine={meine} jetzt={jetzt} live={live} wahl={wahl} onWahl={setSelbst} satz={fensterSatz(haus, wahl)} /></div>
        {meine.length > 0 && (
          <div className="noscroll mt-3 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Deine Fenster">
            {meine.map((x) => <Press key={x.win} scale={0.95} onClick={() => setSelbst(x.win)} aria-pressed={wahl === x.win} className={`tnum flex h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-f14 font-semibold ${wahl === x.win ? 'bg-obsidian text-papier' : 'card'}`}><span aria-hidden className={`h-[12px] w-[7px] rounded-[2px] ${x.platz ? 'bg-gold' : wahl === x.win ? 'bg-nebel' : 'bg-linie'}`} />{TAGE_KURZ[tagVon(x.win)]} {stundeVon(x.win)} Uhr<span className={`font-medium ${wahl === x.win ? 'text-nebel' : 'text-grau'}`}>{x.platz ? 'deins' : `${x.n} von 5`}</span></Press>)}
          </div>
        )}
        <FensterKarte win={wahl} onWahl={setSelbst} clubs={clubWin.get(wahl) || []} onVersprechen={(w) => setWann(naechsterBeginn(w, now))} />
        <p className="mx-6 mt-3 text-center text-f12 leading-snug text-grau">Je heller, desto mehr Menschen fangen hier an. Grün ist ein Club-Termin. Niemand sieht, wer du bist oder wo du trainierst.</p>
        {!haus.eigen && !!haus.stadt && haus.bereit && !haus.fehlt && (
          <section className="card rim mx-4 mt-6 rounded-[28px] p-5" aria-label={`Eigenes Haus für ${haus.stadt}`}>
            <p className="text-f16 font-semibold">{haus.stadt} bekommt ein eigenes Haus</p>
            <p className="mt-1 text-f14 leading-snug text-grau">Ab {haus.ab} Aktiven. {haus.aktiv ? `Gerade ${haus.aktiv === 1 ? 'ist es einer' : `sind es ${haus.aktiv}`}.` : 'Du kannst den Anfang machen.'} Bis dahin wohnt ihr im großen Haus.</p>
            <div className="mt-3 h-[8px] overflow-hidden rounded-full bg-linie" role="progressbar" aria-valuemin={0} aria-valuemax={haus.ab} aria-valuenow={haus.aktiv} aria-label="Aktive in deiner Stadt"><div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (haus.aktiv / haus.ab) * 100)}%` }} /></div>
            <Press onClick={() => ladeEin(haus, profile.username, notify)} className="soft mt-4 flex h-[48px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Share size={17} /> Jemanden einladen</Press>
          </section>
        )}
        <Press scale={0.98} onClick={() => openFriends()} aria-label={friendReqs ? `Freunde, ${friendReqs} neue Anfragen` : 'Freunde'} className="card rim mx-4 mt-3 flex w-[calc(100%-32px)] items-center gap-3 rounded-[28px] p-5 text-left">
          <span className="min-w-0 flex-1"><span className="block text-f16 font-semibold">Freunde</span><span className="block truncate text-f14 text-grau">{friendReqs ? `${friendReqs} neue ${friendReqs === 1 ? 'Anfrage' : 'Anfragen'}` : trainieren ? `${trainieren} ${trainieren === 1 ? 'trainiert' : 'trainieren'} gerade` : freunde.length ? `${freunde.length} ${freunde.length === 1 ? 'Mensch' : 'Menschen'}` : 'Noch niemand hier'}</span></span>
          {freunde.length ? <span className="flex -space-x-2">{freunde.slice(0, 4).map((p) => <Avatar key={p.id} src={(p.photos || [])[0]} name={p.name} size={34} ring />)}</span> : <span className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-sand"><UserPlus size={17} /></span>}
        </Press>
        <ClubHub />
        <div className="mt-9 flex items-end justify-between gap-3 px-5 pb-3"><div className="min-w-0"><h2 className="text-f20 font-semibold tracking-[-0.022em]">In deiner Nähe</h2><p className="mt-0.5 truncate text-f14 text-grau">{nah.length ? `${nah.length} ${nah.length === 1 ? 'Einheit' : 'Einheiten'} in ${NAH_KM} km` : `Noch keine Einheit in ${NAH_KM} km`}</p></div><Press scale={0.94} onClick={() => setNeuAn(hier)} className="card flex h-[36px] shrink-0 items-center gap-1 rounded-full px-3.5 text-f14 font-semibold"><Plus size={15} /> Einheit</Press></div>
        <div className="flex flex-col gap-2.5 px-4">
          {nah.map((ev) => <EventListRow key={ev.id} ev={ev} onOpen={() => openEvent(ev)} />)}
          {!nah.length && <button type="button" onClick={() => setNeuAn(hier)} className="tap card flex items-center gap-3 rounded-[24px] p-4 text-left"><span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-sand text-salbei"><CalendarPlus size={17} /></span><span className="text-f14 leading-snug text-grau">Leg die erste an. Wer in der Nähe ist, kann sofort zusagen.</span></button>}
        </div>
      </div>
      <AnimatePresence>{karte && <KarteSeite key="karte" onClose={() => setKarte(false)} />}</AnimatePresence>
      <EinheitAnlegen at={neuAn} onClose={() => setNeuAn(null)} />
      <NaechsteStunde open={wann > 0} start={wann} onClose={() => setWann(0)} einheiten={einheiten} />
    </div>
  );
}
