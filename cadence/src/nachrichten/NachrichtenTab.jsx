/* Ansicht 3 · Chat: alle Chats an einem Ort, jeder klar beschriftet */

import { Lock, UserPlus } from 'lucide-react';
import { chatTime } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { tagUhr } from '../date/dates.ts';
import { Kopf } from '../ui/Kopf.jsx';
import { Avatar, IconBtn, Press, Skeleton, useApp } from '../ui/kit.jsx';
import { praesenz } from '../tapin/useKreis.js';
import { ART, artVon, chatIds, chatSince, isUnread, lastMsg, msgPreview } from './Chat.jsx';

export const Marke = ({ art }) => <span className={`inline-flex h-[20px] shrink-0 items-center rounded-full px-2 text-f12 font-medium ${art === 'date' ? 'bg-silber text-obsidian' : 'bg-dunst text-graphit'}`}>{ART[art]}</span>;

export function NachrichtenTab() {
  const { data, dateAn, dates, kreis, stunden, friendReqs, openChat, openFriends, openPerson, openMenschen, geladen } = useApp();
  const ids = chatIds(data).sort((a, b) => { const x = lastMsg(data.chats[a]); const y = lastMsg(data.chats[b]); return (y ? y.ts : chatSince(data, b)) - (x ? x.ts : chatSince(data, a)); });
  const zu = dates.liste.filter((v) => v.ja && !v.chat);
  return (
    <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 124px)' }}>
      <Kopf titel="Chat"><IconBtn label={friendReqs ? `Freunde finden, ${friendReqs} neue Anfragen` : 'Freunde finden'} onClick={() => openFriends()} className="relative"><UserPlus size={19} />{friendReqs > 0 && <span className="tnum absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-obsidian px-1 text-f12 font-bold text-white">{friendReqs}</span>}</IconBtn></Kopf>
      <div className="mt-3 px-3">
        {zu.map((v) => (
          <button key={v.id} type="button" onClick={() => openMenschen('date')} className="tap flex w-full items-center gap-3 rounded-[20px] px-2 py-3 text-left">
            <Avatar src={v.mensch.photos[0]} name={v.mensch.name} size={52} /><span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate text-f16 font-semibold">{v.mensch.name}</span><Marke art="date" /></span><span className="mt-0.5 flex items-start gap-1.5 text-f14 leading-snug text-grau"><Lock size={13} className="mt-[3px] shrink-0" /> {`Öffnet nach eurem Workout-Date, spätestens ${tagUhr(v.chatAb)}`}</span></span>
          </button>
        ))}
        {ids.map((id) => {
          const p = byId(id); const m = lastMsg(data.chats[id]); const neu = isUnread(data, id);
          // Erst der Mensch, dann der Verlauf: alte Systemzeilen stehen nicht mehr als „aktueller Stand“ da
          const live = stunden.live.some((x) => x.uid === id); const k = kreis.von(id); const da = k || live ? praesenz(k, live) : ''; const zeig = !!m && (neu || (m.type !== 'system' && Date.now() - m.ts < 14 * 86400000));
          return (
            <div key={id} className="flex items-center gap-3 px-2">
              <button type="button" onClick={() => openPerson(id)} aria-label={`Profil von ${p.name} ansehen`} className="tap relative shrink-0"><Avatar src={p.photos[0]} name={p.name} size={52} hell />{live && <span className="absolute bottom-0 right-0 h-[13px] w-[13px] rounded-full border-2 border-white bg-obsidian" />}</button>
            <button type="button" onClick={() => openChat(id)} className="tap min-w-0 flex-1 py-3 text-left" aria-label={`${p.name}, ${ART[artVon(data, id)]}${neu ? ', ungelesen' : ''}`}>
              <span className="flex items-center gap-2"><span className={`truncate text-f16 ${neu ? 'font-bold' : 'font-semibold'}`}>{p.name}</span><Marke art={artVon(data, id)} /><span className="ml-auto shrink-0 text-f12 text-grau">{chatTime(m ? m.ts : chatSince(data, id))}</span></span>
              <span className="mt-0.5 flex items-center gap-3"><span className={`min-w-0 flex-1 truncate text-f14 ${neu ? 'font-medium text-obsidian' : 'text-grau'}`}>{zeig ? msgPreview(m, p.name) : da || msgPreview(null, p.name)}</span>{neu && <span className="mr-0.5 h-[10px] w-[10px] shrink-0 rounded-full bg-obsidian" />}</span>
              {zeig && da && <span className="tnum mt-0.5 block truncate text-f12 text-grau">{da}</span>}
            </button>
            </div>
          );
        })}
        {!ids.length && !zu.length && !geladen.sozial && <div role="status" aria-label="Chats laden" data-laedt="">{[150, 118, 134].map((b) => <div key={b} className="flex items-center gap-3 px-2 py-3"><Skeleton className="h-[52px] w-[52px] shrink-0 rounded-full" /><span className="flex-1"><Skeleton className="h-[15px] rounded-full" style={{ width: b }} /><Skeleton className="mt-2.5 h-[13px] rounded-full" style={{ width: b + 74 }} /></span></div>)}</div>}
        {!ids.length && !zu.length && geladen.sozial && (
          <div className="px-5 pt-[10vh] text-center">
            <div aria-hidden className="mx-auto mb-9 flex max-w-[310px] items-center gap-3 rounded-[22px] bg-dunst px-3.5 py-3 text-left" data-beispiel="">
              <span className="serif grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-silber text-f18 text-graphit">L</span><span className="min-w-0 flex-1"><span className="flex items-center justify-between text-f14 font-semibold text-graphit"><span translate="no">Lina</span><span className="text-f12 font-normal text-grau">Beispiel</span></span><span className="mt-0.5 block truncate text-f14 text-grau">Samstag um 10 laufen?</span></span>
            </div>
            <p className="serif text-f24 leading-[1.08]">Noch schreibt dir niemand.</p>
            <p className="mx-auto mt-3 max-w-[290px] text-f14 leading-snug text-grau">{dateAn ? 'Chats entstehen mit Freunden, Matches und nach Workout-Dates.' : 'Sobald du Freunde hast, stehen eure Chats hier.'}</p>
            <Press onClick={() => openFriends()} className="ink rauch mx-auto mt-6 flex h-[50px] items-center gap-2 rounded-full px-6 text-f16 font-semibold"><UserPlus size={17} /> Freunde finden</Press>
          </div>
        )}
      </div>
    </div>
  );
}
