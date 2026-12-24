/* Glocke neben dem Kalender, das Blatt dahinter und die eine Zeile „Wartet auf dich“ auf Heute */
import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarDays, ChevronRight, Heart, HeartHandshake, MessageCircle, Swords, UserPlus, X, Dumbbell } from 'lucide-react';
import { chatTime } from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { roh, t, wahl } from '../lib/i18n.js';
import { Avatar, IconBtn, Press, Sheet, useApp } from '../ui/kit.jsx';
import { OrcaBild } from '../orca/Orca.jsx';
import { EINSATZ, neuText, neuUnter } from './useNeues.js';

const ICON = { like: Heart, anfrage: UserPlus, freund: UserPlus, pact_ja: HeartHandshake, stups: HeartHandshake, duell_ja: Swords, nachricht: MessageCircle, event_ja: CalendarDays, event_weg: CalendarDays };
/** Was beim Antippen aufgeht */
function useOeffne() {
  const { openChat, openFriends, oeffneEinladung, setTab, openMenschen } = useApp();
  return (x) => {
    if (x.art === 'einladung' && x.e) { oeffneEinladung(x.e, { chat: x.von, id: x.id }); return; }
    if (x.art === 'anfrage') openFriends(); else if (x.art === 'like') openMenschen('freunde'); else if (x.art === 'date' || x.art === 'date_ja') openMenschen('date'); else if (x.art === 'event_ja' || x.art === 'event_weg') setTab('runden'); else if (x.von) openChat(x.von);
  };
}
export function Glocke() {
  const { neues, openNeues, rueckblick } = useApp(); const n = neues.zahl + (rueckblick && rueckblick.neu ? 1 : 0);
  return <button type="button" onClick={openNeues} aria-label={n ? `Benachrichtigungen: ${n} neu` : 'Benachrichtigungen'} className="tap relative grid h-[50px] w-[44px] shrink-0 place-items-center text-graphit"><Bell size={21} strokeWidth={1.6} />{n > 0 && <span data-glocke={n} className="tnum absolute right-[3px] top-[6px] flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-obsidian px-1 text-f12 font-semibold leading-none text-white">{n > 9 ? '9+' : n}</span>}</button>;
}
/** Heute: zuerst, was auf dich wartet. Sonst, am Ende der Woche, der Pact, der noch kippen kann. Gibt die fertige Zeile zurück oder null, damit Heute nie zwei übereinander zeigt. */
export function useWartet() {
  const { neues, pacts, openNeues, openLive, rueckblick, openRueckblick } = useApp(); const oeffne = useOeffne(); const rang = (x) => (x.art === 'anfrage' ? 1 : 0); const l = [...neues.offen].sort((a, b) => rang(a) - rang(b)); const p = pacts.da; const ich = p && p.leute.length > 1 && p.leute.find((x) => x.ich); const rest = p ? p.ende - Date.now() : 0; const fehlt = ich ? p.ziel - ich.n : 0;
  const zeile = (inhalt, tu, label) => <button type="button" data-wartet="" onClick={tu} aria-label={label} className="tap mx-5 mt-3 flex min-h-[54px] items-center gap-3 rounded-[27px] bg-white py-1.5 pl-2 pr-4 text-left shadow-[0_1px_2px_rgba(17,17,19,.06),0_10px_26px_-14px_rgba(17,17,19,.28)]">{inhalt}<ChevronRight size={16} className="shrink-0 text-nebel" /></button>;
  const auch = !!(rueckblick && rueckblick.neu);
  if (l.length) { const x = l[0]; const u = x.art === 'einladung' ? neuUnter(x) : ''; return zeile(<><Avatar src={x.foto} name={x.name} size={36} hell /><span className="min-w-0 flex-1"><span className="line-clamp-2 text-f14 font-semibold leading-[1.25]">{neuText(x)}</span><span className="block truncate text-f12 text-grau">{l.length === 2 ? (l[1].art === 'anfrage' ? 'und noch eine Anfrage' : 'und noch eine Einladung') : l.length > 2 ? `und ${l.length - 1} weitere warten auf dich` : auch ? 'und dein Wochenrückblick ist da' : u || 'Wartet auf dich'}</span></span></>, () => (x.art === 'anfrage' && (l.length > 1 || auch) ? openNeues() : oeffne(x))); }
  if (fehlt > 0 && rest > 0 && rest < 2.2 * 86400000) return zeile(<><span className="grid h-[36px] w-[36px] shrink-0 place-items-center rounded-full bg-dunst"><HeartHandshake size={17} /></span><span className="min-w-0 flex-1"><span className="block truncate text-f14 font-semibold">{new Date().getDay() === 0 ? (fehlt === 1 ? 'Noch 1 Workout bis Mitternacht' : `Noch ${fehlt} Workouts bis Mitternacht`) : fehlt === 1 ? 'Noch 1 Workout bis Sonntag' : `Noch ${fehlt} Workouts bis Sonntag`}</span><span className="block truncate text-f12 text-terra">{roh(wahl(`Sonst lädst du ein: ${EINSATZ(p.einsatz)}`, `Otherwise you’re treating: ${EINSATZ(p.einsatz)}`, `Sinon, c’est toi qui invites : ${EINSATZ(p.einsatz)}`))}</span></span></>, openLive);
  if (auch) return zeile(<><span className="grid h-[36px] w-[36px] shrink-0 place-items-center"><OrcaBild size={34} /></span><span className="min-w-0 flex-1"><span className="block truncate text-f14 font-semibold">Dein Wochenrückblick ist da</span><span className="block truncate text-f12 text-grau">Ansehen und in die Story posten</span></span></>, () => openRueckblick(rueckblick.w));
  return null;
}
function Zeile({ x, onClick, children }) {
  const I = ICON[x.art] || Dumbbell; const u = neuUnter(x);
  return (
    <li className="flex min-h-[68px] items-center gap-3 border-t hair py-2.5 first:border-t-0">
      <button type="button" onClick={onClick} className="tap flex min-w-0 flex-1 items-center gap-3 text-left">
        {x.von ? <Avatar src={x.foto} name={x.name} size={42} hell /> : <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-dunst"><I size={18} /></span>}
        <span className="min-w-0 flex-1"><span className={`block text-f16 leading-snug ${x.neu ? 'font-semibold' : ''}`}>{neuText(x)}</span><span className="block truncate text-f12 text-grau">{u && <><span translate={['like', 'einladung', 'pact_ja'].includes(x.art) ? undefined : 'no'}>{u}</span> · </>}{chatTime(x.at)}</span></span>
        {x.neu && !children && <span className="h-[9px] w-[9px] shrink-0 rounded-full bg-obsidian" />}
      </button>
      {children}
    </li>
  );
}
export function NeuesSheet({ open, onClose }) {
  const { neues, respondFriend, rueckblick, openRueckblick, openFriends, openLive, data } = useApp(); const freunde = Object.values(data.friends || {}).some((f) => f.status === 'accepted'); const oeffne = useOeffne(); const [bild, setBild] = useState([]); const an = useRef(false);
  // Was neu war, bleibt markiert, solange das Blatt offen ist
  useEffect(() => { if (!open) { an.current = false; return; } if (an.current) return; an.current = true; setBild(neues.liste.filter((x) => x.neu).map((x) => x.id)); if (neues.da) neues.gesehen(); }, [open, neues]);
  const geh = (x) => { fx.tick(); onClose(); setTimeout(() => oeffne(x), 320); }; const l = neues.liste.map((x) => ({ ...x, neu: x.neu || bild.includes(x.id) })); const leer = !l.length && !neues.offen.length && !rueckblick;
  return (
    <Sheet open={open} onClose={onClose} size="auto" title="Benachrichtigungen">
      <div className="px-5 pb-8 pt-1" data-neues="">
        {neues.likes > 0 && <button type="button" onClick={() => geh({ art: 'like' })} className="tap mb-6 flex w-full items-end justify-between border-b hair pb-4 pt-2.5 text-left" data-likes={neues.likes}><span><span className="serif tnum block text-f48 leading-none">{neues.likes}</span><span className="mt-1.5 block text-f14 text-grau">{neues.likes === 1 ? 'möchte mit dir trainieren' : 'möchten mit dir trainieren'}</span></span><span className="max-w-[170px] text-right text-f12 leading-snug text-grau">Wer es war, siehst du erst, wenn du auch Ja sagst.</span></button>}
        {rueckblick && <button type="button" onClick={() => { onClose(); setTimeout(() => openRueckblick(rueckblick.w), 320); }} className="tap mb-6 flex w-full items-center gap-3.5 border-b hair pb-5 text-left"><OrcaBild size={52} /><span className="min-w-0 flex-1"><span className="serif block text-f24 leading-[1.1]">Dein Wochenrückblick</span><span className="mt-0.5 block text-f14 text-grau">Ansehen und in die Story posten</span></span><ChevronRight size={18} className="shrink-0 text-nebel" /></button>}
        {neues.offen.length > 0 && <section className="mb-7"><h3 className="pb-0.5 text-f14 font-medium text-grau">Wartet auf dich</h3><ul>{neues.offen.map((x) => (
          <Zeile key={x.id} x={x} onClick={() => geh(x)}>{x.art === 'anfrage' ? <span className="flex shrink-0 items-center gap-1"><Press onClick={() => { fx.tick(); respondFriend(x.von, true); }} className="ink rauch h-[38px] rounded-full px-4 text-f14 font-semibold">Annehmen</Press><IconBtn label={`Anfrage von ${x.name} ablehnen`} size={38} tone="flach" onClick={() => respondFriend(x.von, false)}><X size={17} /></IconBtn></span>
            : <Press onClick={() => geh(x)} className="ink rauch h-[38px] shrink-0 rounded-full px-4 text-f14 font-semibold">Ansehen</Press>}</Zeile>))}</ul></section>}
        {l.length > 0 && <section>{neues.offen.length > 0 && <h3 className="pb-0.5 text-f14 font-medium text-grau">Neuigkeiten</h3>}<ul>{l.map((x) => <Zeile key={x.id} x={x} onClick={() => geh(x)} />)}</ul></section>}
        {leer && <div className="py-14 text-center"><p className="serif text-f28 leading-[1.14]">Alles ruhig.</p><p className="mx-auto mt-2 max-w-[270px] text-f16 leading-snug text-grau">Anfragen, Einladungen und Zusagen landen hier.</p><Press onClick={() => { onClose(); setTimeout(() => (freunde ? openLive() : openFriends()), 320); }} className="ink rauch mx-auto mt-6 h-[52px] rounded-full px-8 text-f16 font-semibold">{freunde ? 'Workout starten' : 'Freunde finden'}</Press></div>}
      </div>
    </Sheet>
  );
}
