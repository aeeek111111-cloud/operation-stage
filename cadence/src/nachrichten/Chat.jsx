/* Ein Chat: Verlauf, Vorschläge für gemeinsame Stunden, Eingabe */
import { roh, t } from '../lib/i18n.js';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

import { Plus, Check, ChevronLeft, MapPin, Ticket, Hourglass, CircleCheck, ArrowUp, Ellipsis } from 'lucide-react';
import { EASE, spring, SPORTS, WD, WDL, timeStr, dayDiff, firstName, tagMonat } from '../core/basis.jsx';

import { byId } from '../core/backend.js';
import { useApp, Press, Avatar, IconBtn, Sheet } from '../ui/kit.jsx';


export const nextWeekday = (wd, h, m = 0) => {
  const now = new Date(); const t = new Date(now); t.setHours(h, m, 0, 0);
  let add = (wd - now.getDay() + 7) % 7; if (add === 0 && t <= now) add = 7; t.setDate(t.getDate() + add); return t;
};

/* Session-Vorschläge für den Chat (1 Tap), passend zu gemeinsamen Sportarten */
function sessionIdeas(me, p, taken = []) {
  const shared = p.sports.filter((s) => (me.sports || []).includes(s));
  const has = (s) => shared.includes(s) || (!shared.length && p.sports.includes(s));
  const ideas = [];
  if (has('run') || has('trail')) {
    ideas.push({ sport: 'run', title: '6 km + Kaffee/Matcha', start: nextWeekday(6, 9).getTime(), dur: 75, km: 6 });
    ideas.push({ sport: 'run', title: '8 km Feierabendlauf', start: (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(18, 30, 0, 0); return d.getTime(); })(), dur: 60, km: 8 });
  }
  if (has('hybrid') || has('strength')) ideas.push({ sport: has('hybrid') ? 'hybrid' : 'strength', title: has('hybrid') ? 'Hybrid-Session · 45 min' : 'Gym · Push Day', start: nextWeekday(0, 10).getTime(), dur: 60 });
  if (has('tennis')) ideas.push({ sport: 'tennis', title: 'Tennis-Einzel · 1 Std.', start: nextWeekday(6, 17).getTime(), dur: 60 });
  if (has('bike')) ideas.push({ sport: 'bike', title: 'Kaffeerunde · 40 km', start: nextWeekday(0, 9).getTime(), dur: 120 });
  if (has('swim')) ideas.push({ sport: 'swim', title: 'Freiwasser · 1,5 km', start: nextWeekday(6, 8).getTime(), dur: 60 });
  if (has('run') || has('trail')) ideas.push({ sport: 'run', title: '10 km Sonntagslauf', start: nextWeekday(0, 9, 30).getTime(), dur: 70, km: 10 });
  if (!ideas.length) ideas.push({ sport: 'run', title: '5 km Kennenlern-Lauf', start: nextWeekday(6, 10).getTime(), dur: 60, km: 5 });
  const free = (s) => !taken.some((x) => Math.abs(x.start - s.start) < 2 * 3600000);
  return ideas.filter(free).slice(0, 3);
}
/** Metronom-A als Linien-Icon (SF-Symbols-Stil) für die Tab-Bar */
export const MetroIcon = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={`lucide ${className}`} aria-hidden="true">
    <path d="M5.4 20.4L11.6 3.6h.9l6.3 16.8" /><path d="M3.4 20.4h4M16.2 20.4h4.6" /><path d="M7.9 14.2h8.5" /><path d="M12.1 14.2L17.4 7" />
    <circle cx="12.1" cy="14.2" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);
/** Sprechblase im SF-Symbols-Stil (1,5 px Linie, runde Enden) */
export const ChatGlyph = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={`lucide ${className}`} aria-hidden="true">
    <path d="M12 4.25c-4.83 0-8.5 3.1-8.5 7.05 0 2.16 1.1 4.07 2.86 5.36-.12 1.07-.6 2.07-1.42 2.88 1.73.08 3.2-.42 4.38-1.38.86.19 1.75.29 2.68.29 4.83 0 8.5-3.1 8.5-7.15S16.83 4.25 12 4.25Z" />
  </svg>
);

export const lastMsg = (msgs) => (msgs && msgs.length ? msgs[msgs.length - 1] : null);
export const msgPreview = (m, name) => {
  if (!m) return 'Schreib den ersten Satz.';
  if (m.type === 'proposal') return `${m.from === 'me' ? 'Du' : name}: Session · ${WD[new Date(m.session.start).getDay()]} ${timeStr(m.session.start)}`;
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

function ProposalCard({ m, partner, onAccept }) {
  const s = m.session; const S = SPORTS[s.sport] || SPORTS.run;
  const mine = m.from === 'me'; const ok = m.status === 'accepted';
  const d = new Date(s.start);
  return (
    <div className={`w-[248px] overflow-hidden rounded-[22px] ${mine ? 'bg-obsidian text-white' : 'card'}`}>
      <div className="px-4 pb-3 pt-3.5">
        <span className={`flex items-center gap-1.5 text-f12 font-semibold uppercase tracking-[0.08em] ${mine ? 'text-white/55' : 'text-grau'}`}><S.icon size={12} /> Session-Vorschlag</span>
        <p className="serif mt-1 text-f24 leading-[1.02]">{WDL[d.getDay()]} · {timeStr(d)}</p>
        <p className={`mt-1 text-f14 font-medium ${mine ? 'text-white/85' : 'text-graphit'}`}>{s.title}</p>
        <p className={`mt-0.5 flex items-center gap-1 truncate text-f12 ${mine ? 'text-white/55' : 'text-grau'}`}><MapPin size={11} /> {s.place}</p>
      </div>
      <div className={`border-t px-3 py-2.5 ${mine ? 'border-white/10' : 'hair'}`}>
        {ok ? (
          <span className={`flex h-[36px] items-center justify-center gap-1.5 rounded-full text-f14 font-semibold ${mine ? 'bg-white/10 text-dunst' : 'bg-dunst text-obsidian'}`}><CircleCheck size={15} /> Bestätigt</span>
        ) : mine ? (
          <span className="flex h-[36px] items-center justify-center gap-1.5 text-f14 font-medium text-white/60"><Hourglass size={14} /> Wartet auf {partner.name}</span>
        ) : (
          <Press onClick={onAccept} className="ink flex h-[36px] w-full items-center justify-center gap-1.5 rounded-full text-f14 font-semibold"><Check size={15} className="bold" /> Zusagen</Press>
        )}
      </div>
    </div>
  );
}

/* ── 5D-Brücken: echte App-Daten → Glas-Komponenten ── */
function ChatView({ id, bodyRef }) {
  const { data, acceptProposal, typing, openPass, sessions, openPerson } = useApp();
  const p = byId(id);
  const msgs = data.chats[id] || [];
  const isTyping = !!typing[id]; const seit = useRef(Date.now()); // nur neue Nachrichten fliegen ein, der alte Verlauf steht sofort
  useEffect(() => { const el = bodyRef.current; if (el) requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; }); }, [msgs.length, isTyping, bodyRef]);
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
      {!msgs.length && <p className="serif mx-auto mb-6 max-w-[280px] text-center text-f18 leading-snug text-graphit">{artVon(data, id) === 'date' ? `Ihr habt schon eine Stunde gemeinsam. Schreib ${firstName(p.name) || p.name}, wie sie für dich war.` : `Schreib ${firstName(p.name) || p.name}, wann es passt. Mit dem Plus schlägst du eine Stunde vor.`}</p>}
      {msgs.map((m, i) => {
        const dk = new Date(m.ts).toDateString();
        const sep = dk !== lastDay; lastDay = dk;
        const mine = m.from === 'me';
        const next = msgs[i + 1]; const tail = !next || next.from !== m.from;
        const session = m.type === 'proposal' && m.status === 'accepted' ? sessions.find((s) => s.ref === `${id}:${m.id}`) : null;
        return (
          <React.Fragment key={m.id}>
            {sep && <p className="my-3 text-center text-f12 font-medium text-grau">{dayDiff(m.ts) === 0 ? 'Heute' : dayDiff(m.ts) === -1 ? 'Gestern' : `${WDL[new Date(m.ts).getDay()]}, ${tagMonat(m.ts)}`} {timeStr(m.ts)}</p>}
            {m.type === 'system' ? (
              <p className="my-2 text-center text-f12 text-grau">{m.text}</p>
            ) : (
              <motion.div className={`flex ${mine ? 'justify-end' : 'justify-start'} ${tail ? 'mb-2' : 'mb-[3px]'}`} initial={m.ts > seit.current ? { opacity: 0, y: 8, scale: 0.98 } : false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.3, ease: EASE }}>
                {m.type === 'proposal' ? (
                  <div className="flex flex-col items-end gap-1.5" style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                    <ProposalCard m={m} partner={p} onAccept={() => acceptProposal(id, m.id)} />
                    {session && <button type="button" onClick={() => openPass(session)} className="tap flex items-center gap-1 px-2 text-f12 font-semibold text-obsidian"><Ticket size={13} /> Event-Pass öffnen</button>}
                  </div>
                ) : (
                  <span data-torque="" translate="no" className={`relative max-w-[78%] whitespace-pre-wrap break-words px-3.5 py-2 text-f16 leading-[1.3] ${mine ? 'bg-obsidian text-white' : 'bg-linie/80 text-obsidian'}`}
                    style={{ borderRadius: 20, borderBottomRightRadius: mine && tail ? 6 : 20, borderBottomLeftRadius: !mine && tail ? 6 : 20 }}>
                    {m.context && <span className={`mb-1 block border-l-2 pl-2 text-f12 ${mine ? 'border-white/30 text-white/65' : 'border-[rgba(17,17,19,.2)] text-grau'}`}>{m.context}</span>}
                    {m.text}
                  </span>
                )}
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

function Composer({ id, initialTray = false, draft = '' }) {
  const { profile, sendText, proposeSession, sessions } = useApp();
  const [text, setText] = useState('');
  const [tray, setTray] = useState(initialTray);
  const ta = useRef(null);
  const p = byId(id);
  const ideas = useMemo(() => sessionIdeas(profile, p, sessions), [profile, p, sessions]);
  useEffect(() => { setText(draft || ''); setTray(!!initialTray); }, [id, initialTray, draft]);
  useEffect(() => { const el = ta.current; if (el) { el.style.height = '0px'; el.style.height = `${Math.min(110, el.scrollHeight)}px`; } }, [text]);
  const sentAt = useRef(0);
  const send = () => { const t = text.trim(); if (!t || Date.now() - sentAt.current < 400) return; sentAt.current = Date.now(); sendText(id, t); setText(''); };
  return (
    <div className="border-t hair bg-[rgba(251,251,252,.92)] px-3 pt-2">
      <AnimatePresence initial={false}>
        {tray && (
          <motion.div key="tray" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.28, ease: EASE }} className="noscroll -mx-3 mb-2 flex gap-2.5 overflow-x-auto px-3 pb-1">
            {!ideas.length && <p className="px-1 py-3 text-f14 text-grau">Alle Vorschläge sind schon in deinem Kalender.</p>}
            {ideas.map((s) => {
              const S = SPORTS[s.sport] || SPORTS.run; const d = new Date(s.start);
              return (
                <Press key={s.title + s.start} scale={0.97} onClick={() => { proposeSession(id, s); setTray(false); }} className="card flex w-[210px] shrink-0 flex-col rounded-[20px] p-3 text-left">
                  <span className="flex items-center gap-1.5 text-f12 font-semibold uppercase tracking-[0.08em] text-grau"><S.icon size={12} /> Session vorschlagen</span>
                  <span className="mt-1 text-f16 font-semibold tracking-[-0.01em]">{WDL[d.getDay()]} · {timeStr(d)}</span>
                  <span className="truncate text-f14 text-grau">{s.title}</span>
                </Press>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex items-end gap-2">
        <motion.button type="button" onClick={() => setTray((t) => !t)} aria-expanded={tray} aria-label="Session vorschlagen" animate={{ rotate: tray ? 45 : 0 }} transition={spring}
          className="mb-[3px] flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[rgba(17,17,19,.07)] text-obsidian">
          <Plus size={20} />
        </motion.button>
        <div className="flex min-h-[44px] flex-1 items-end rounded-[22px] border border-[rgba(17,17,19,.1)] bg-white pl-3.5 pr-1 transition-colors focus-within:border-[rgba(17,17,19,.32)]">
          <textarea ref={ta} value={text} rows={1} onChange={(e) => setText(e.target.value.slice(0, 600))} placeholder={`Nachricht an ${p.name}`} aria-label="Nachricht"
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
  useEffect(() => { if (open && id) markRead(id); }, [open, id, data.chats, markRead]);
  if (!p) return <Sheet open={false} onClose={onClose} />;
  return (
    <Sheet open={open} onClose={onClose} label={`Chat mit ${p.name}`} bodyRef={body} footer={<Composer id={id} initialTray={propose} draft={draft} />}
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
      <ChatView id={id} bodyRef={body} />
    </Sheet>
  );
}
