/* Ein Event von innen: wann, wo, wer dahintersteckt. Zusagen, Freunde einladen oder Leute dafür finden. */
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BadgeCheck, CalendarPlus, Check, Clock, Instagram, Loader2, MapPin, Music2, UserPlus, Users } from 'lucide-react';
import { BRAND } from '../../brand.js';
import { buildICS, downloadFile, fmtDist, sportOf } from '../core/basis.jsx';
import { t } from '../lib/i18n.js';
import { istApple, karten, ort, profil, seite, wann, weg } from '../lib/globalEvents.js';
import { Press, Sheet, useApp } from '../ui/kit.jsx';

const Zeile = ({ icon: I, href, children, sub }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="tap flex items-center gap-3 border-t hair py-3.5"><I size={18} className="shrink-0 text-graphit" /><span className="min-w-0 flex-1"><span className="block text-f16 leading-snug [overflow-wrap:anywhere]" translate="no">{children}</span>{sub && <span className="block text-f12 text-grau">{sub}</span>}</span><ArrowUpRight size={16} className="shrink-0 text-nebel" /></a>
);
export function SportEventSheet({ e: roh, ev, onClose }) {
  const { openRunde, notify, ladeEin } = useApp(); const alt = useRef(roh); if (roh) alt.current = roh; const e = alt.current; const [busy, setBusy] = useState(''); const [weg1, setWeg1] = useState(false); useEffect(() => { setWeg1(false); }, [roh && roh.id]);
  if (!e) return <Sheet open={false} onClose={onClose} />;
  const S = sportOf(e.sport); const k = karten(e); const apple = istApple(); const d = weg(ev.hier, e);
  const tu = async (was, f) => { setBusy(was); const r = await f(); setBusy(''); return r; };
  const kalender = () => downloadFile(`${BRAND.SLUG}-event.ics`, buildICS({ id: `event-${e.id}`, title: e.title, start: e.start, dur: e.ganz ? 240 : 120, place: [e.adresse, e.stadt].filter(Boolean).join(', '), desc: e.url || '' }), 'text/calendar');
  return (
    <Sheet open={!!roh} onClose={onClose} size="auto" label={e.title} title={<span translate="no">{e.title}</span>} subtitle={wann(e, true)}>
      <div className="px-5 pb-2">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-f14 text-grau"><span className="flex items-center gap-1.5"><S.icon size={15} /> {/hyrox/i.test(e.title) ? 'HYROX' : S.label}</span>{e.sicher ? <span className="flex items-center gap-1.5"><BadgeCheck size={15} className="text-obsidian" /> Geprüfter Termin</span> : <span>Von einem Mitglied eingetragen</span>}{e.n > 0 && <span className="flex items-center gap-1.5"><Users size={15} /> <span className="tnum">{e.n} dabei</span></span>}</p>
        {e.text && <p className="mt-3 text-f16 leading-snug text-graphit" translate="no">{e.text}</p>}
        <div className="mt-5">
          <Zeile icon={MapPin} href={apple ? k.apple : k.google} sub={`${e.ca ? 'Genauer Startpunkt beim Veranstalter' : ort(e, ', ')}${d < 1500 ? ` · ${fmtDist(d)}` : ''}`}>{e.adresse || t(e.stadt)}</Zeile>
          {!e.spot && e.ganz && !e.tbc && <p className="flex items-center gap-3 border-t hair py-3.5 text-f14 text-grau"><Clock size={18} className="shrink-0" /> Startzeit beim Veranstalter</p>}
          {e.ig && <Zeile icon={Instagram} href={profil.ig(e.ig)} sub="Instagram">@{e.ig}</Zeile>}
          {e.tt && <Zeile icon={Music2} href={profil.tt(e.tt)} sub="TikTok">@{e.tt}</Zeile>}
          {e.url && <Zeile icon={ArrowUpRight} href={e.url} sub={e.sicher ? 'Quelle und Anmeldung' : 'Post'}>{seite(e.url)}</Zeile>}
        </div>
        <Press disabled={!!busy} onClick={() => tu('geh', () => ev.geh(e, !e.dabei))} aria-pressed={!!e.dabei} className={`${e.dabei ? 'soft' : 'ink rauch'} mt-5 flex h-[56px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold`}>{busy === 'geh' ? <Loader2 size={18} className="spin" /> : e.dabei ? <><Check size={18} /> Du bist dabei</> : e.spot ? 'Hier trainiere ich' : 'Ich bin dabei'}</Press>
        <Press onClick={() => ladeEin({ art: 'event', code: e.id, titel: e.title, text: `${e.title}, ${wann(e, true)}`, url: e.url || '' })} className="soft mt-2.5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><UserPlus size={18} /> Freunde einladen</Press>
        {!e.spot && !e.tbc && <Press disabled={!!busy} onClick={async () => { const id = e.runde || await tu('runde', () => ev.runde(e)); if (id) { onClose(); setTimeout(() => openRunde(id), 380); } }} className="soft mt-2.5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy === 'runde' ? <Loader2 size={18} className="spin" /> : <><Users size={18} /> {e.runde ? 'Zu deiner Gruppe' : 'Leute dafür finden'}</>}</Press>}
        {!e.spot && !e.runde && e.suchen > 0 && <p className="mt-2 text-center text-f12 text-grau">{e.suchen} suchen gerade Leute</p>}
        <div className="mt-4 flex items-center justify-center gap-1 text-f14 font-medium text-grau">
          {!e.spot && !e.tbc && <button type="button" onClick={kalender} className="tap flex h-[44px] items-center gap-1.5 px-3"><CalendarPlus size={15} /> Kalender</button>}
          <a href={apple ? k.google : k.apple} target="_blank" rel="noopener noreferrer" className="tap flex h-[44px] items-center px-3" translate="no">{apple ? 'Google Maps' : 'Apple Maps'}</a>
          {e.meins && !e.sicher ? <button type="button" onClick={async () => { if (!weg1) { setWeg1(true); return; } if (await ev.loesche(e)) { onClose(); notify('Event entfernt'); } }} className="tap h-[44px] px-3 text-rot">{weg1 ? 'Wirklich entfernen?' : 'Entfernen'}</button> : !e.sicher && <button type="button" onClick={() => { ev.melde(e); onClose(); }} className="tap h-[44px] px-3">Melden</button>}
        </div>
      </div>
    </Sheet>
  );
}
