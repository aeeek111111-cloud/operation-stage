/* Das Profil eines Menschen, mit dem du schreibst oder befreundet bist: Fotos, Sport, Ziel und seine Antworten. */
import { Fragment, useRef } from 'react';
import { Activity, Ellipsis, MapPin, Send, Target, X } from 'lucide-react';
import { sportOf } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { IconBtn, Press, Sheet, useApp } from '../ui/kit.jsx';
import { Bild } from '../date/Mensch.jsx';
import { praesenz } from '../tapin/useKreis.js';

export const verbunden = (data, id) => ((data.friends || {})[id] || {}).status === 'accepted' || !!(data.matches || {})[id] || !!(data.kontakte || {})[id];
export function PersonSheet({ id, chatOffen, onClose }) {
  const { data, kreis, stunden, openChat, openUserActions, requestFriend } = useApp(); const letzt = useRef(id); if (id) letzt.current = id; const p = letzt.current ? byId(letzt.current) : null;
  if (!p) return <Sheet open={false} onClose={onClose} />;
  const fotos = p.photos.filter(Boolean); const antworten = (p.prompts || []).filter((x) => x.a && x.a.trim()); const nah = verbunden(data, p.id); const f = (data.friends || {})[p.id]; const k = kreis.von(p.id); const live = stunden.live.some((x) => x.uid === p.id);
  const schreibe = () => { onClose(); if (!chatOffen) setTimeout(() => openChat(p.id), 300); };
  return (
    <Sheet open={!!id} onClose={onClose} title={p.age ? `${p.name}, ${p.age}` : p.name} subtitle={p.username ? `@${p.username}` : undefined}
      right={<span className="flex gap-2"><IconBtn label={`Optionen für ${p.name}`} onClick={() => openUserActions(p)} size={34} tone="soft"><Ellipsis size={18} /></IconBtn><IconBtn label="Schließen" onClick={onClose} size={34} tone="soft"><X size={17} /></IconBtn></span>}
      footer={<div className="px-5 pt-2">{nah ? <Press onClick={schreibe} className="ink rauch flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Send size={17} /> Nachricht</Press>
        : <Press onClick={() => requestFriend(p)} disabled={!!f && f.dir === 'out'} className="ink rauch h-[54px] w-full rounded-full text-f16 font-semibold">{f ? (f.dir === 'in' ? 'Anfrage annehmen' : 'Angefragt') : 'Als Freund hinzufügen'}</Press>}</div>}>
      <div className="px-5 pb-5 pt-1.5" data-person={p.id}>
        <Bild src={fotos[0]} name={p.name} className="aspect-[4/5] w-full rounded-[26px]" />
        <div className="mt-5 flex flex-wrap gap-2">{p.sports.map((x) => { const S = sportOf(x); return <span key={x} className="flex h-[36px] items-center gap-1.5 rounded-full bg-dunst px-3.5 text-f14 font-medium"><S.icon size={15} /> {S.short}</span>; })}</div>
        <div className={`mt-5 divide-y divide-linie text-f16 ${p.city || p.goal || nah ? 'border-y hair' : ''}`}>
          {p.city && <p className="flex items-center gap-3 py-3.5"><MapPin size={17} className="shrink-0 text-grau" /> <span className="min-w-0 truncate">{p.city}</span></p>}
          {p.goal && <p className="flex items-center gap-3 py-3.5"><Target size={17} className="shrink-0 text-grau" /> <span className="min-w-0">{p.goal}</span></p>}
          {nah && praesenz(k, live) && <p className="tnum flex items-center gap-3 py-3.5"><Activity size={17} className="shrink-0 text-grau" /> <span className="block min-w-0 first-letter:uppercase">{praesenz(k, live)}</span></p>}
        </div>
        {antworten.map((x, i) => (
          <Fragment key={x.q}>
            <div className="card rim mt-5 rounded-[26px] px-5 py-6"><p className="text-f14 text-grau">{x.q}</p><p className="serif mt-2 text-f28 leading-[1.12] [overflow-wrap:anywhere]" translate="no">{x.a}</p></div>
            {fotos[i + 1] && <Bild src={fotos[i + 1]} name={p.name} className="mt-5 aspect-[4/5] w-full rounded-[26px]" />}
          </Fragment>
        ))}
        {fotos.slice(antworten.length + 1).map((x) => <Bild key={x} src={x} name={p.name} className="mt-5 aspect-[4/5] w-full rounded-[26px]" />)}
        {!antworten.length && <p className="mx-auto mt-7 max-w-[280px] text-center text-f14 leading-snug text-grau">{p.knapp ? `Mehr von ${p.name} siehst du, wenn ihr befreundet seid.` : `${p.name} hat noch keine Fragen beantwortet.`}</p>}
      </div>
    </Sheet>
  );
}
