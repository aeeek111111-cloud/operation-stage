/* Ein Chat: Verlauf, Vorschläge für gemeinsame Stunden, Eingabe */
import { roh, t } from '../lib/i18n.js';
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

import { Plus, Check, ChevronLeft, MapPin, Hourglass, CircleCheck, ArrowUp, Ellipsis, RotateCcw } from 'lucide-react';
import { EASE, SPORTS, WD, WDL, timeStr, dayDiff, tagMonat, useNow, kurz } from '../core/basis.jsx';

import { byId } from '../core/backend.js';
import { EinladungKarte } from '../freunde/Einladen.jsx';
import { Eisbrecher, VorschlagSheet } from './Vorschlag.jsx';
import { useApp, Press, Avatar, IconBtn, Sheet } from '../ui/kit.jsx';


export const nextWeekday = (wd, h, m = 0) => {
  const now = new Date(); const t = new Date(now); t.setHours(h, m, 0, 0);
  let add = (wd - now.getDay() + 7) % 7; if (add === 0 && t <= now) add = 7; t.setDate(t.getDate() + add); return t;
};

/** Sprechblase im SF-Symbols-Stil (1,5 px Linie, runde Enden) */
export const ChatGlyph = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={`lucide ${className}`} aria-hidden="true">
    <path d="M12 4.25c-4.83 0-8.5 3.1-8.5 7.05 0 2.16 1.1 4.07 2.86 5.36-.12 1.07-.6 2.07-1.42 2.88 1.73.08 3.2-.42 4.38-1.38.86.19 1.75.29 2.68.29 4.83 0 8.5-3.1 8.5-7.15S16.83 4.25 12 4.25Z" />
  </svg>
);

export const lastMsg = (msgs) => (msgs && msgs.length ? msgs[msgs.length - 1] : null);
const antwortText = (m, name) => { const ich = m.from === 'me'; return m.art === 'ja' ? (ich ? 'Du machst mit' : `${name} macht mit`) : m.art === 'nein' ? (ich ? 'Du kannst nicht' : `${name} kann nicht`) : m.zu ? (ich ? 'Du hast abgesagt' : `${name} hat abgesagt`) : ich ? 'Du hast den Vorschlag zurückgezogen' : `${name} hat den Vorschlag zurückgezogen`; };
export const msgPreview = (m, name) => {
  if (!m) return 'Schreib den ersten Satz.';
  if (m.type === 'antwort') return antwortText(m, name);
  if (m.type === 'proposal') return `${m.from === 'me' ? 'Du' : name}: Workout · ${WD[new Date(m.session.start).getDay()]} ${timeStr(m.session.start)}`;
  if (m.type === 'einladung') return roh(`${m.from === 'me' ? t('Du') : name}: ${m.einladung.art === 'pact' ? `Pact · ${t(m.einladung.titel)}` : t(m.einladung.titel)}`);
  if (m.type === 'system') return m.text;
  return roh(`${m.from === 'me' ? `${t('Du:')} ` : ''}${m.text}`);
};
export const ART = { training: 'Training', date: 'Date', frueher: 'Von früher' };
export const artVon = (data, id) => ((data.kontakte || {})[id] || {}).art || (((data.friends || {})[id] || {}).status === 'accepted' ? 'training' : (data.matches || {})[id] ? 'frueher' : 'training');
/** Mit wem du schreiben kannst: Freund:innen, zweite Hälften, Dates nach der ersten Stunde, alte Matches (ohne Blockierte) */
export const chatIds = (data) => {
  const ids = new Set(Object.keys(data.matches || {}));
  Object.entries(data.friends || {}).forEach(([id, f]) => { if (f.status === 'accepted') ids.add(id); });
  Object.keys(data.kontakte || {}).forEach((id) => ids.add(id));
  const bl = data.blocked || {};
  return [...ids].filter((id) => !bl[id] && byId(id));
};
export const chatSince = (data, id) => ((data.matches || {})[id] || (data.friends || {})[id] || {}).at || 0;
export const isUnread = (data, id) => { const m = lastMsg(data.chats[id]); return !!m && m.from !== 'me' && m.type !== 'system' && m.ts > ((data.reads || {})[id] || 0); };

const ENDE = { nein: 'Klappt nicht', weg: 'Zurückgezogen', abgesagt: 'Abgesagt', statt: 'Gegenangebot gemacht' };
function ProposalCard({ m, partner, onAccept, onGegen }) {
  const { antworte, saveToCalendar } = useApp(); const jetzt = useNow(30000); const [sicher, setSicher] = useState(false); useEffect(() => { if (!sicher) return undefined; const h = setTimeout(() => setSicher(false), 4000); return () => clearTimeout(h); }, [sicher]);
  const s = m.session; const S = SPORTS[s.sport] || SPORTS.run;
  const mine = m.from === 'me'; const ok = m.status === 'accepted';
  const d = new Date(s.start); const vorbei = s.start < jetzt; const aus = ENDE[m.status] || (!ok && vorbei ? 'Zeit vorbei' : ''); const leise = `tap h-[36px] w-full rounded-full text-f14 font-medium ${mine ? 'text-white/60' : 'text-grau'}`;
  return (
    <div data-vorschlag-stand={m.status} className={`w-[248px] overflow-hidden rounded-[22px] ${mine ? 'bg-obsidian text-white' : 'card'}`}>
      <div className="px-4 pb-3 pt-3.5">
        <span className={`flex items-center gap-1.5 text-f12 font-semibold uppercase tracking-[0.08em] ${mine ? 'text-white/55' : 'text-grau'}`}><S.icon size={12} /> Zusammen trainieren</span>
        <p className="serif mt-1 text-f24 leading-[1.02]">{WDL[d.getDay()]} · {timeStr(d)}</p>
        <p className={`mt-1 text-f14 font-medium ${mine ? 'text-white/85' : 'text-graphit'}`}>{s.title}</p>
        <p className={`mt-0.5 flex items-center gap-1 truncate text-f12 ${mine ? 'text-white/55' : 'text-grau'}`}><MapPin size={11} /> {s.place || 'Ort macht ihr aus'}</p>
      </div>
      <div className={`border-t px-3 py-2.5 ${mine ? 'border-white/10' : 'hair'}`}>
        {aus ? <span className={`flex h-[36px] items-center justify-center text-f14 font-medium ${mine ? 'text-white/60' : 'text-grau'}`}>{aus}</span> : ok ? (<>
          <span className={`flex h-[36px] items-center justify-center gap-1.5 rounded-full text-f14 font-semibold ${mine ? 'bg-white/10 text-dunst' : 'bg-dunst text-obsidian'}`}><CircleCheck size={15} /> Bestätigt</span>
          {!vorbei && <div className="mt-1 grid grid-cols-2 gap-1"><button type="button" onClick={() => saveToCalendar({ ...s, id: m.id })} className={leise}>Kalender</button><button type="button" onClick={() => (sicher ? antworte(partner.id, m.id, 'weg') : setSicher(true))} className={leise}>{sicher ? 'Wirklich?' : 'Absagen'}</button></div>}
        </>) : mine ? (<>
          <span className="flex h-[36px] items-center justify-center gap-1.5 text-f14 font-medium text-white/60"><Hourglass size={14} /> Wartet auf {partner.name}</span>
          <button type="button" onClick={() => antworte(partner.id, m.id, 'weg')} className={leise}>Zurückziehen</button>
        </>) : (
          <div className="flex flex-col gap-1.5"><Press onClick={onAccept} className="ink rauch flex h-[40px] w-full items-center justify-center gap-1.5 rounded-full text-f14 font-semibold"><Check size={15} className="bold" /> Zusagen</Press><Press onClick={onGegen} className="soft h-[40px] w-full rounded-full text-f14 font-medium">Gegenangebot</Press><button type="button" onClick={() => antworte(partner.id, m.id, 'nein')} className={leise}>Kann nicht</button></div>
        )}
      </div>
    </div>
  );
}

/* ── 5D-Brücken: echte App-Daten → Glas-Komponenten ── */
function ChatView({ id, bodyRef, onVorschlag }) {
  const { data, acceptProposal, typing, openPerson, nochmal } = useApp();
  const p = byId(id);
  const msgs = data.chats[id] || [];
  const isTyping = !!typing[id]; const seit = useRef(Date.now()); // nur neue Nachrichten fliegen ein, der alte Verlauf steht sofort
  useEffect(() => { const el = bodyRef.current; if (el) requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; }); }, [msgs.length, isTyping, bodyRef, msgs.filter((m) => m.failed).length]);
  useEffect(() => {
    const el = bodyRef.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let h = el.clientHeight;
    const ro = new ResizeObserver(() => { const nh = el.clientHeight; if (nh < h && el.scrollHeight - el.scrollTop - h < 48) el.scrollTop = el.scrollHeight; h = nh; });
    ro.observe(el);
    return () => ro.disconnect();
  }, [bodyRef]);
  let lastDay = null;
  return (
    <div className="px-3 pb-3 pt-2">
      <div className="mb-4 flex flex-col items-center pt-2 text-center">
        <button type="button" onClick={() => openPerson(id)} aria-label={`Profil von ${p.name} ansehen`} className="tap flex flex-col items-center">
          <Avatar src={p.photos[0]} name={p.name} size={64} />
          <span className="mt-2 text-f16 font-semibold">{p.name}{p.age ? `, ${p.age}` : ''}</span>
          <span className="mt-0.5 text-f14 text-grau">{ART[artVon(data, id)]}{p.city ? ` · ${p.city}` : ''}</span>
          <span className="soft mt-2.5 flex h-[34px] items-center rounded-full px-4 text-f14 font-medium">Profil ansehen</span>
        </button>
      </div>
      {!msgs.length && <Eisbrecher id={id} onWahl={(a) => onVorschlag(a)} />}
      {msgs.map((m, i) => {
        const dk = new Date(m.ts).toDateString();
        const sep = dk !== lastDay; lastDay = dk;
        const mine = m.from === 'me';
        const next = msgs[i + 1]; const tail = !next || next.from !== m.from;
        return (
          <React.Fragment key={m.id}>
            {sep && <p className="my-3 text-center text-f12 font-medium text-grau">{dayDiff(m.ts) === 0 ? 'Heute' : dayDiff(m.ts) === -1 ? 'Gestern' : `${WDL[new Date(m.ts).getDay()]}, ${tagMonat(m.ts)}`} {timeStr(m.ts)}</p>}
            {m.type === 'system' ? (
              <p className="my-2 text-center text-f12 text-grau">{m.text}</p>
            ) : m.type === 'antwort' ? (
              <p className="my-2 text-center text-f12 text-grau" data-antwort="">{antwortText(m, p.name)}</p>
            ) : (
              <motion.div className={`flex flex-col ${mine ? 'items-end' : 'items-start'} ${tail ? 'mb-2' : 'mb-[3px]'}`} initial={m.ts > seit.current ? { opacity: 0, y: 8, scale: 0.98 } : false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.3, ease: EASE }}>
                {m.type === 'einladung' ? <EinladungKarte m={m} chat={id} name={p.name} onGegen={() => onVorschlag('training', m.id)} /> : m.type === 'proposal' ? (
                  <ProposalCard m={m} partner={p} onAccept={() => acceptProposal(id, m.id)} onGegen={() => onVorschlag('training', m.id)} />
                ) : (
                  <span data-torque="" translate="no" className={`relative max-w-[78%] whitespace-pre-wrap break-words px-3.5 py-2 text-f16 leading-[1.3] ${mine ? 'bg-obsidian text-white' : 'bg-linie/80 text-obsidian'}`}
                    style={{ borderRadius: 20, borderBottomRightRadius: mine && tail ? 6 : 20, borderBottomLeftRadius: !mine && tail ? 6 : 20 }}>
                    {m.context && <span className={`mb-1 block border-l-2 pl-2 text-f12 ${mine ? 'border-white/30 text-white/65' : 'border-[rgba(17,17,19,.2)] text-grau'}`}>{m.context}</span>}
                    {m.text}
                  </span>
                )}
                {m.failed && <button type="button" onClick={() => nochmal(id, m.id)} className="tap flex min-h-[32px] items-center gap-1.5 px-1 text-f12 font-medium text-rot"><RotateCcw size={12} /> Nicht gesendet. Nochmal</button>}
              </motion.div>
            )}
          </React.Fragment>
        );
      })}
      <AnimatePresence>
        {typing[id] && (
          <motion.div key="t" className="mb-2 flex" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <span className="flex h-[34px] items-center gap-1 rounded-[18px] bg-linie/80 rounded-bl-[6px] px-3.5" aria-label={`${p.name} schreibt`}>
              <span className="dot1 h-[6px] w-[6px] rounded-full bg-nebel" /><span className="dot2 h-[6px] w-[6px] rounded-full bg-nebel" /><span className="dot3 h-[6px] w-[6px] rounded-full bg-nebel" />
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Composer({ id, draft = '', onVorschlag }) {
  const { sendText } = useApp();
  const [text, setText] = useState('');
  const ta = useRef(null);
  const p = byId(id);
  useEffect(() => { setText(draft || ''); }, [id, draft]);
  useEffect(() => { const el = ta.current; if (el) { el.style.height = '0px'; el.style.height = `${Math.min(110, el.scrollHeight)}px`; } }, [text]);
  const sentAt = useRef(0);
  const send = () => { const t = text.trim(); if (!t || Date.now() - sentAt.current < 400) return; sentAt.current = Date.now(); sendText(id, t); setText(''); };
  return (
    <div className="border-t hair bg-[rgba(251,251,252,.92)] px-3 pt-2">
      <div className="flex items-end gap-2">
        <button type="button" onClick={() => onVorschlag('training')} aria-label="Vorschlag machen" className="tap mb-[3px] flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[rgba(17,17,19,.07)] text-obsidian"><Plus size={20} /></button>
        <div className="flex min-h-[44px] flex-1 items-end rounded-[22px] border border-[rgba(17,17,19,.1)] bg-white pl-3.5 pr-1 transition-colors focus-within:border-[rgba(17,17,19,.32)]">
          <textarea ref={ta} value={text} rows={1} onChange={(e) => setText(kurz(e.target.value, 600))} placeholder={`Nachricht an ${p.name}`} aria-label="Nachricht"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            className="max-h-[110px] flex-1 resize-none bg-transparent py-[11px] text-f16 leading-[1.3] outline-none" />
          <Press scale={0.88} onClick={send} disabled={!text.trim()} aria-label="Senden"
            className={`mb-[4px] flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full transition-colors ${text.trim() ? 'bg-obsidian text-white' : 'bg-[rgba(17,17,19,.08)] text-grau'}`}>
            <ArrowUp size={18} className="bold" />
          </Press>
        </div>
      </div>
    </div>
  );
}

export function ChatSheet({ open, chatId, propose = false, draft = '', onClose }) {
  const { data, markRead, openUserActions, openPerson } = useApp(); const body = useRef(null);
  const last = useRef(chatId); if (open && chatId) last.current = chatId; const id = open ? chatId : last.current; const p = id ? byId(id) : null;
  const [vor, setVor] = useState(null); const vorschlagen = (art, gegen = false) => setVor({ art, gegen });
  useEffect(() => { if (open && propose) setVor({ art: 'training', gegen: false }); if (!open) setVor(null); }, [open, propose, id]);
  useEffect(() => { if (open && id) markRead(id); }, [open, id, data.chats, markRead]);
  if (!p) return <Sheet open={false} onClose={onClose} />;
  return (
    <Sheet open={open} onClose={onClose} label={`Chat mit ${p.name}`} bodyRef={body} fussHart footer={<Composer id={id} draft={draft} onVorschlag={vorschlagen} />}
      header={(
        <div className="flex items-center gap-2 px-3 pb-2">
          <IconBtn label="Zurück zu allen Nachrichten" onClick={onClose} size={36} tone="soft"><ChevronLeft size={19} /></IconBtn>
          <button type="button" onClick={() => openPerson(id)} aria-label={`Profil von ${p.name} ansehen`} data-ziehbar="" className="tap flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left">
            <Avatar src={p.photos[0]} name={p.name} size={36} />
            <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-f16 font-semibold">{p.name}</span><span className="block truncate text-f12 text-grau">{ART[artVon(data, id)]}{p.username ? ` · @${p.username}` : ''}</span></span>
          </button>
          <IconBtn label={`Optionen für ${p.name}`} onClick={() => openUserActions(p)} size={34} tone="soft"><Ellipsis size={18} /></IconBtn>
        </div>
      )}>
      <ChatView id={id} bodyRef={body} onVorschlag={vorschlagen} />
      <VorschlagSheet id={id} auf={vor && vor.art} gegen={!!vor && vor.gegen} onClose={() => setVor(null)} />
    </Sheet>
  );
}
