/* Einladen, ein Blatt für alles: zuerst die Menschen, mit denen du hier verbunden bist, der Link nur für alle anderen.
   Die Einladung landet als Karte im Chat. Ein Tipp darauf öffnet sie in der App. */
import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, HeartHandshake, Search, Share, Swords, Ticket, Users } from 'lucide-react';
import { APP_NAME, copyText, kurz } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { schritt } from '../core/melder.js';
import { Avatar, Press, Sheet, useApp } from '../ui/kit.jsx';

export const ARTEN = { pact: { icon: HeartHandshake, kopf: 'Pact', knopf: 'Pact ansehen' }, rivale: { icon: Swords, kopf: 'Herausforderung', knopf: 'Ansehen' }, club: { icon: Users, kopf: 'Club', knopf: 'Club ansehen' }, event: { icon: CalendarDays, kopf: 'Event', knopf: 'Event ansehen' }, termin: { icon: Ticket, kopf: 'Zusammen trainieren', knopf: 'Ansehen' } };
export async function perLink({ text, url }, notify) {
  if (navigator.share) { try { await navigator.share({ title: APP_NAME, text, url }); schritt('einladung'); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  notify((await copyText(`${text} ${url}`)) ? 'Link kopiert' : 'Link konnte nicht kopiert werden');
}
/** e = { art, code, titel, text, url, schon: [ids], einer } · einer: gilt nur für eine Person */
export function EinladenSheet({ e, onClose }) {
  const { data, sendeEinladung, notify, openFriends } = useApp(); const [q, setQ] = useState(''); const [weg, setWeg] = useState([]); useEffect(() => { if (e) { setQ(''); setWeg([]); } }, [e]);
  const alle = useMemo(() => {
    if (!e) return []; const zu = data.blocked || {}; const schon = new Set(e.schon || []); const f = data.friends || {};
    const ids = new Set([...Object.keys(f).filter((id) => f[id].status === 'accepted'), ...Object.keys(data.matches || {}), ...Object.keys(data.kontakte || {})]);
    return [...ids].filter((id) => !zu[id] && !schon.has(id)).map((id) => byId(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  }, [e, data.friends, data.matches, data.kontakte, data.blocked]);
  const l = alle.filter((p) => !q.trim() || `${p.name} ${p.username || ''}`.toLowerCase().includes(q.trim().toLowerCase().replace(/^@/, ''))); const voll = e && e.einer && weg.length > 0;
  return (
    <Sheet open={!!e} onClose={onClose} size="auto" title="Wen lädst du ein?" subtitle={e ? e.titel : ''}>
      <div className="px-5 pb-3" data-einladen="">
        {alle.length > 6 && <div className="soft searchbox mb-2 flex h-[46px] items-center gap-2 rounded-full px-4" role="search"><Search size={17} className="shrink-0 text-grau" /><input value={q} onChange={(x) => setQ(kurz(x.target.value, 40))} placeholder="Name suchen" aria-label="Name suchen" className="h-full min-w-0 flex-1 bg-transparent text-f16 outline-none" /></div>}
        <ul className="max-h-[46vh] overflow-y-auto">{l.map((p) => { const da = weg.includes(p.id); return (
          <li key={p.id} className="flex min-h-[64px] items-center gap-3 border-b hair"><Avatar src={p.photos[0]} name={p.name} size={42} /><span className="min-w-0 flex-1"><span className="block truncate text-f16 font-medium" translate="no">{p.name}</span>{p.username && <span className="block truncate text-f12 text-grau" translate="no">@{p.username}</span>}</span>
            <Press disabled={da || voll} onClick={() => { sendeEinladung(p.id, e); setWeg((x) => [...x, p.id]); fx.sync(); }} aria-label={da ? `${p.name} ist eingeladen` : `${p.name} einladen`} className={`${da ? 'soft' : 'ink rauch'} flex h-[40px] shrink-0 items-center gap-1.5 rounded-full px-4 text-f14 font-semibold`}>{da ? <><Check size={15} /> Eingeladen</> : 'Einladen'}</Press></li>); })}</ul>
        {!alle.length && <div className="py-6 text-center"><p className="serif text-f24 leading-[1.1]">Hier ist noch niemand.</p><p className="mx-auto mt-2 max-w-[280px] text-f14 leading-snug text-grau">Deine Freunde und Matches erscheinen hier. Bis dahin geht es per Link.</p><Press onClick={() => { onClose(); setTimeout(() => openFriends(), 320); }} className="ink rauch mx-auto mt-5 h-[48px] rounded-full px-7 text-f16 font-semibold">Freunde finden</Press></div>}
        {e && e.url && !voll && <button type="button" onClick={() => perLink(e, notify)} className="tap mt-2 flex h-[50px] w-full items-center justify-center gap-2 text-f14 font-medium text-grau"><Share size={16} /> Nicht in der App? Link schicken</button>}
      </div>
    </Sheet>
  );
}
/** Die Karte im Chat */
export function EinladungKarte({ m, onGegen, chat, name }) {
  const { oeffneEinladung, antworte, pacts } = useApp(); const mein = [pacts.da, pacts.bald].find((p) => p && p.code === m.einladung.code); const beide = m.status === 'ja' || (!!mein && mein.leute.some((x) => x.id === chat) && mein.leute.some((x) => x.ich)); const zwei = ['pact', 'rivale'].includes(m.einladung.art); const A = ARTEN[m.einladung.art] || ARTEN.pact; const mir = m.from !== 'me';
  return (
    <div className="card rim w-[250px] rounded-[24px] p-4 text-left" data-einladung={m.einladung.art}>
      <p className="flex items-center gap-1.5 text-f12 text-grau"><A.icon size={14} /> {A.kopf}</p>
      <p className="serif mt-1.5 text-f24 leading-[1.08] [overflow-wrap:anywhere]">{m.einladung.titel}</p>
      {m.status === 'statt' || m.status === 'nein' ? <p className="mt-4 text-f14 text-grau">{m.status === 'nein' ? 'Klappt nicht' : 'Gegenangebot gemacht'}</p> : beide ? <><p className="mt-3 flex items-center gap-1.5 text-f14 font-medium" data-dabei=""><Check size={15} /> Ihr seid beide dabei</p>{m.einladung.art === 'pact' && <Press onClick={() => oeffneEinladung(m.einladung)} className="soft mt-3 h-[44px] w-full rounded-full text-f14 font-semibold">Ansehen</Press>}</> : <>{!mir && zwei && <p className="mt-3 text-f14 text-grau">{`Wartet auf ${name}`}</p>}<Press onClick={() => oeffneEinladung(m.einladung, mir ? { chat, id: m.id } : null)} className={`${mir ? 'ink rauch' : 'soft'} mt-4 h-[44px] w-full rounded-full text-f14 font-semibold`}>{mir ? A.knopf : 'Ansehen'}</Press>
      {mir && onGegen && zwei && <><Press onClick={onGegen} className="soft mt-1.5 h-[44px] w-full rounded-full text-f14 font-medium">Gegenangebot</Press><button type="button" onClick={() => antworte(chat, m.id, 'nein')} className="tap mt-1 h-[36px] w-full text-f14 font-medium text-grau">Kann nicht</button></>}</>}
    </div>
  );
}
