/* Ansicht 3 · Nachrichten: alle Chats an einem Ort, jeder klar beschriftet */
import React from 'react';
import { Lock, UserPlus } from 'lucide-react';
import { chatTime } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { wannDate } from '../date/dates.ts';
import { Kopf } from '../ui/Kopf.jsx';
import { Avatar, IconBtn, Press, useApp } from '../ui/kit.jsx';
import { ART, artVon, chatIds, chatSince, isUnread, lastMsg, msgPreview } from './Chat.jsx';

export const Marke = ({ art }) => <span className={`inline-flex h-[20px] shrink-0 items-center rounded-full px-2 text-f12 font-medium ${art === 'date' ? 'bg-champagner text-gold' : 'bg-sand text-graphit'}`}>{ART[art]}</span>;

export function NachrichtenTab() {
  const { data, dates, friendReqs, openChat, openFriends, setTab } = useApp();
  const ids = chatIds(data).sort((a, b) => { const x = lastMsg(data.chats[a]); const y = lastMsg(data.chats[b]); return (y ? y.ts : chatSince(data, b)) - (x ? x.ts : chatSince(data, a)); });
  const zu = dates.liste.filter((v) => v.ja && !v.chat);
  return (
    <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 104px)' }}>
      <Kopf titel="Nachrichten"><IconBtn label={friendReqs ? `Freunde finden, ${friendReqs} neue Anfragen` : 'Freunde finden'} onClick={() => openFriends()} className="relative"><UserPlus size={19} />{friendReqs > 0 && <span className="tnum absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1 text-f12 font-bold text-white">{friendReqs}</span>}</IconBtn></Kopf>
      <div className="mt-3 px-3">
        {zu.map((v) => (
          <button key={v.id} type="button" onClick={() => setTab('date')} className="tap flex w-full items-center gap-3 rounded-[20px] px-2 py-3 text-left">
            <Avatar src={v.mensch.photos[0]} name={v.mensch.name} size={52} /><span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate text-f16 font-semibold">{v.mensch.name}</span><Marke art="date" /></span><span className="mt-0.5 flex items-start gap-1.5 text-f14 leading-snug text-grau"><Lock size={13} className="mt-[3px] shrink-0" /> Öffnet nach eurer ersten Stunde, spätestens {wannDate(v.chatAb)}</span></span>
          </button>
        ))}
        {ids.map((id) => {
          const p = byId(id); const m = lastMsg(data.chats[id]); const neu = isUnread(data, id);
          return (
            <button key={id} type="button" onClick={() => openChat(id)} className="tap flex w-full items-center gap-3 rounded-[20px] px-2 py-3 text-left" aria-label={`${p.name}, ${ART[artVon(data, id)]}${neu ? ', ungelesen' : ''}`}>
              <Avatar src={p.photos[0]} name={p.name} size={52} />
              <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className={`truncate text-f16 ${neu ? 'font-bold' : 'font-semibold'}`}>{p.name}</span><Marke art={artVon(data, id)} /><span className="ml-auto shrink-0 text-f12 text-grau">{chatTime(m ? m.ts : chatSince(data, id))}</span></span><span className={`mt-0.5 block truncate text-f14 ${neu ? 'font-medium text-obsidian' : 'text-grau'}`}>{msgPreview(m, p.name)}</span></span>
              {neu && <span className="h-[10px] w-[10px] shrink-0 rounded-full bg-gold" />}
            </button>
          );
        })}
        {!ids.length && !zu.length && (
          <div className="px-5 pt-[14vh] text-center">
            <p className="serif text-f28 leading-[1.08]">Noch schreibt dir niemand.</p>
            <p className="mx-auto mt-3 max-w-[290px] text-f14 leading-snug text-grau">Chats entstehen mit Freund:innen, mit deiner zweiten Hälfte oder nach einer ersten Stunde.</p>
            <Press onClick={() => openFriends()} className="ink mx-auto mt-6 flex h-[50px] items-center gap-2 rounded-full px-6 text-f16 font-semibold"><UserPlus size={17} /> Freunde finden</Press>
          </div>
        )}
      </div>
    </div>
  );
}
