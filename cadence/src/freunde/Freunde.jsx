/* Freunde finden, Freundes-Pass, Melden und Blockieren */
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UserRound, X, Clock, Send, Search, Mail, Loader2, UserPlus, UserMinus, Ellipsis, Share, ShieldCheck, QrCode, Flag, Ban, Heart } from 'lucide-react';
import { EASE, grund, kurz } from '../core/basis.jsx';
import { byId, ds } from '../core/backend.js';
import { useApp, Press, Avatar, IconBtn, Skeleton, Sheet } from '../ui/kit.jsx';
import { verbunden } from './Person.jsx';
import { praesenz } from '../tapin/useKreis.js';
import { entfernt } from './entfernt.js';
import { shareProfile, AddPass, SettingRow } from '../profil/Einstellungen.jsx';


function PersonRow({ p, children, onProfil, onOpen, zeile = null, live = false }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <button type="button" onClick={onProfil} aria-label={`Profil von ${p.name} ansehen`} className="tap relative shrink-0"><Avatar src={p.photos[0]} name={p.name} size={50} />{live && <span aria-hidden className="absolute bottom-0 right-0 h-[13px] w-[13px] rounded-full bg-obsidian ring-2 ring-white" />}</button>
      <button type="button" onClick={onOpen || onProfil} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate serif text-f18 leading-tight">{p.name}</span>
          <span className="tnum block truncate text-f14 text-grau">{zeile || (p.username ? `@${p.username}` : p.city)}</span>{!zeile && p.username && p.city && <span className="block truncate text-f12 text-grau">{p.city}</span>}
        </span>
      </button>
      {children}
    </div>
  );
}

/** „Freunde finden“: Live-Suche nach @username oder Name, Anfragen, Freundesliste, eigener Pass. */
export function FriendsSheet({ open, query = '', onClose }) {
  const { uid, profile, data, requestFriend, respondFriend, openChat, openPerson, openUserActions, notify, kreis, stunden, geladen } = useApp();
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null); const [fehl, setFehl] = useState('');
  const [busy, setBusy] = useState(false);
  const [pass, setPass] = useState(false);
  useEffect(() => { if (open) { setQ(query || ''); setPass(false); } }, [open, query]);
  const blocked = data.blocked || {};
  useEffect(() => {
    const t = q.trim();
    if (t.replace(/^@/, '').length < 2) { setRes(null); setBusy(false); return undefined; }
    let off = false; setBusy(true); setFehl('');
    const tm = setTimeout(() => {
      ds.searchProfiles(uid, t, profile)
        .then((list) => { if (!off) { setRes(list.filter((p) => p.id !== uid)); setBusy(false); } })
        .catch((e) => { if (!off) { setRes([]); setFehl(grund(e)); setBusy(false); } });
    }, 250);
    return () => { off = true; clearTimeout(tm); };
  }, [q, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const friends = data.friends || {}; const [frueher, setFrueher] = useState([]);
  useEffect(() => { if (!open) return undefined; let da = true; const ids = entfernt.lies(uid).map((x) => x.id); if (!ids.length) { setFrueher([]); return undefined; } Promise.resolve(ds.fetchPeers ? ds.fetchPeers(ids, profile) : []).then(() => { if (da) setFrueher(ids); }).catch(() => {}); return () => { da = false; }; }, [open, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const ids = (pred) => Object.keys(friends).filter((id) => pred(friends[id]) && !blocked[id] && byId(id));
  const incoming = ids((f) => f.status === 'pending' && f.dir === 'in');
  const accepted = ids((f) => f.status === 'accepted');
  const chatWith = (id) => { onClose(); setTimeout(() => openChat(id), 260); };
  const action = (p) => {
    const f = friends[p.id];
    if (f && f.status === 'accepted') return <Press onClick={() => chatWith(p.id)} className="card flex h-[34px] items-center gap-1.5 rounded-full px-3.5 text-f14 font-semibold"><Send size={14} /> Chat</Press>;
    if (f && f.dir === 'in') return <Press onClick={() => respondFriend(p.id, true)} className="ink rauch flex h-[36px] items-center rounded-full px-4 text-f14 font-semibold">Annehmen</Press>;
    if (f) return <span className="flex h-[34px] items-center gap-1 rounded-full bg-[rgba(17,17,19,.06)] px-3.5 text-f14 font-semibold text-grau"><Clock size={13} /> Angefragt</span>;
    return <Press onClick={() => requestFriend(p)} className="ink rauch flex h-[34px] items-center gap-1.5 rounded-full px-3.5 text-f14 font-semibold"><UserPlus size={14} /> Hinzufügen</Press>;
  };
  const more = (p) => <IconBtn label={`Optionen für ${p.name}`} onClick={() => openUserActions(p)} size={32} tone="soft"><Ellipsis size={17} /></IconBtn>;
  const list = (res || []).filter((p) => !blocked[p.id]);
  return (
    <Sheet open={open} onClose={onClose} title="Freunde">
      <div className="px-5">
        <div className="soft searchbox flex h-[46px] items-center gap-2 rounded-full pl-4 pr-1.5" role="search">
          <Search size={17} className="shrink-0 text-grau" />
          <input value={q} onChange={(e) => setQ(kurz(e.target.value, 40))} placeholder="@benutzername oder Vorname" aria-label="Personen suchen" enterKeyHint="search"
            autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-full min-w-0 flex-1 bg-transparent text-f16 outline-none" />
          {busy ? <Loader2 size={16} className="spin mr-2.5 shrink-0 text-nebel" /> : q && <button type="button" onClick={() => setQ('')} aria-label="Suche leeren" className="tap flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full text-grau"><X size={16} /></button>}
        </div>
      </div>
      {res !== null ? (
        <div className="card mx-5 mt-3 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(17,17,19,.07)]">
          {list.map((p) => <PersonRow key={p.id} p={p} onProfil={() => openPerson(p.id)}>{action(p)}{more(p)}</PersonRow>)}
          {!list.length && !busy && <p className="px-4 py-6 text-center text-f14 text-grau">{fehl || 'Niemand gefunden. Such nach dem @Namen oder dem Vornamen.'}</p>}
          {!list.length && busy && <div className="flex items-center gap-3 px-4 py-3"><Skeleton className="h-[46px] w-[46px] rounded-full" /><Skeleton className="h-[14px] w-[50%] rounded-full" /></div>}
        </div>
      ) : (
        <>
          {incoming.length > 0 && (
            <section className="mt-5">
              <p className="mb-2 flex items-center gap-2 px-5 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Anfragen <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-obsidian px-1 text-f12 font-bold text-white">{incoming.length}</span></p>
              <div className="card mx-5 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(17,17,19,.07)]">
                {incoming.map((id) => {
                  const p = byId(id);
                  return (
                    <PersonRow key={id} p={p} onProfil={() => openPerson(id)}>
                      <Press onClick={() => respondFriend(id, true)} className="ink rauch flex h-[36px] items-center rounded-full px-4 text-f14 font-semibold">Annehmen</Press>
                      <button type="button" onClick={() => respondFriend(id, false)} aria-label={`Anfrage von ${p.name} ablehnen`} className="tap -mr-1.5 grid h-[40px] w-[36px] shrink-0 place-items-center"><X size={17} /></button>
                    </PersonRow>
                  );
                })}
              </div>
            </section>
          )}
          <section className="mt-5">
            <p className="mb-2 px-5 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Deine Freunde{accepted.length ? ` · ${accepted.length}` : ''}</p>
            <div className="card mx-5 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(17,17,19,.07)]">
              {accepted.map((id) => { const p = byId(id); const live = stunden.live.some((x) => x.uid === id); return <PersonRow key={id} p={p} onProfil={() => openPerson(id)} live={live} zeile={praesenz(kreis.von(id), live)} onOpen={() => chatWith(id)}>{more(p)}</PersonRow>; })}
              {!accepted.length && !geladen.sozial && <div className="flex items-center gap-3 px-4 py-4" role="status" aria-label="Freunde laden"><Skeleton className="h-[46px] w-[46px] shrink-0 rounded-full" /><Skeleton className="h-[15px] w-[130px] rounded-full" /></div>}
              {!accepted.length && geladen.sozial && <p className="px-4 py-5 text-f14 leading-snug text-grau">Noch niemand. Such einen @Namen oder teil deinen Pass.</p>}
            </div>
          </section>
          {frueher.some((id) => byId(id) && !friends[id] && !blocked[id]) && (
            <section className="mt-5">
              <p className="mb-2 px-5 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Zuletzt entfernt</p>
              <div className="card mx-5 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(17,17,19,.07)]">{frueher.filter((id) => byId(id) && !friends[id] && !blocked[id]).map((id) => <PersonRow key={id} p={byId(id)} onProfil={() => openPerson(id)}>{action(byId(id))}</PersonRow>)}</div>
            </section>
          )}
          <section className="mt-5 px-5">
            {profile.username ? (
              <>
                <div className="flex gap-2.5">
                  <Press onClick={() => shareProfile(profile, notify)} className="ink flex h-[48px] flex-1 items-center justify-center gap-2 rounded-full text-f14 font-semibold"><Share size={16} /> @{profile.username} teilen</Press>
                  <Press onClick={() => setPass((v) => !v)} aria-expanded={pass} className="card flex h-[48px] items-center justify-center gap-2 rounded-full px-4 text-f14 font-semibold"><QrCode size={16} /> Pass</Press>
                </div>
                <AnimatePresence initial={false}>
                  {pass && <motion.div key="pass" className="mt-3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.35, ease: EASE }}><AddPass profile={profile} /></motion.div>}
                </AnimatePresence>
              </>
            ) : <p className="text-f14 text-grau">Lege in deinem Profil einen @Benutzernamen fest, damit andere dich finden.</p>}
          </section>
        </>
      )}
    </Sheet>
  );
}

const REPORT_REASONS = [
  { id: 'dating', label: 'Will hier nicht trainieren', sub: 'Freunde ist zum Trainieren da. Melden das drei Leute, ist die Person dort raus', icon: Heart },
  { id: 'fake', label: 'Fake-Profil', sub: 'Gibt sich als jemand anderes aus', icon: UserRound },
  { id: 'spam', label: 'Spam', sub: 'Werbung, Links oder Massennachrichten', icon: Mail },
  { id: 'abuse', label: 'Unangemessenes Verhalten', sub: 'Belästigung, Beleidigung oder anstößige Inhalte', icon: Flag },
];
/** iOS-Aktionsmenü „•••“ für fremde Profile: Melden (→ reports) und Blockieren (→ blocks). */
export function UserActionsSheet({ target, onClose }) {
  const { data, reportUser, blockUser, trenne, openPerson, kreis, dateAn } = useApp();
  const last = useRef(target); if (target) last.current = target; const p = target || last.current;
  const [view, setView] = useState('menu');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (target) { setView('menu'); setBusy(false); } }, [target]);
  if (!p) return <Sheet open={false} onClose={onClose} />; const k = kreis.von(p.id);
  const report = async (reason) => { setBusy(true); const ok = await reportUser(p, reason); setBusy(false); if (ok) setView('reported'); };
  const block = async () => { setBusy(true); const ok = await blockUser(p); setBusy(false); if (ok) onClose(); };
  const loese = async () => { setBusy(true); const ok = await trenne(p); setBusy(false); if (ok) onClose(); };
  const title = { menu: p.name, trennen: `Verbindung zu ${p.name} auflösen?`, report: `${p.name} melden`, block: `${p.name} blockieren?`, reported: 'Danke für deine Meldung' }[view];
  return (
    <Sheet open={!!target} onClose={onClose} size="auto" title={title} subtitle={view === 'menu' && p.username ? `@${p.username}` : undefined}
      left={<Avatar src={p.photos[0]} name={p.name} size={32} />}>
      <div className="px-5">
        {view === 'menu' && (
          <>
            <div className="card overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(17,17,19,.07)]">
              {byId(p.id) && <SettingRow icon={UserRound} title="Profil ansehen" onClick={() => { onClose(); setTimeout(() => openPerson(p.id), 280); }} />}
              {k && k.n > 0 && <SettingRow icon={ShieldCheck} title={k.buerge ? `Du bürgst für ${p.name}` : `Für ${p.name} bürgen`} sub={k.buerge ? 'Tippen zum stillen Widerrufen' : praesenz(k)} onClick={() => kreis.buerge(p.id, !k.buerge)} />}
              {verbunden(data, p.id) && <SettingRow icon={UserMinus} title="Freundschaft auflösen" sub="Ohne zu blockieren oder zu melden" onClick={() => setView('trennen')} />}
              <SettingRow icon={Flag} title="Nutzer melden" sub="Fake-Profil, Spam oder unangemessenes Verhalten" onClick={() => setView('report')} />
              <SettingRow icon={Ban} title="Nutzer blockieren" sub={dateAn ? 'Verschwindet überall: Suche, Events, Date und Chat' : 'Verschwindet überall: Suche, Events und Chat'} danger onClick={() => setView('block')} />
            </div>
            <Press onClick={onClose} className="card mt-3 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Abbrechen</Press>
          </>
        )}
        {view === 'trennen' && (
          <>
            <p className="mb-4 text-f14 leading-relaxed text-graphit">Ihr seid dann nicht mehr verbunden, und der Chat verschwindet bei euch beiden. {p.name} bekommt keine Meldung. Ihr könnt euch später wieder hinzufügen. Ein laufender Pact geht weiter.</p>
            <Press onClick={loese} disabled={busy} className="ink rauch flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={17} className="spin" /> : 'Auflösen'}</Press>
            <Press onClick={() => setView('menu')} className="card mt-2.5 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Abbrechen</Press>
          </>
        )}
        {view === 'report' && (
          <>
            <p className="mb-3 text-f14 leading-snug text-grau">Warum meldest du dieses Profil? Meldungen sind anonym und werden innerhalb von 24 Stunden geprüft.</p>
            <div className="card overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(17,17,19,.07)]">
              {REPORT_REASONS.map((r) => <SettingRow key={r.id} icon={r.icon} title={r.label} sub={r.sub} onClick={busy ? undefined : () => report(r.id)} />)}
            </div>
            <Press onClick={() => setView('menu')} className="card mt-3 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={17} className="spin" /> : 'Zurück'}</Press>
          </>
        )}
        {view === 'reported' && (
          <>
            <p className="mb-4 text-f14 leading-relaxed text-graphit">Wir prüfen die Meldung innerhalb von 24 Stunden und entfernen Inhalte, die gegen unsere Richtlinien verstoßen. Möchtest du {p.name} zusätzlich blockieren?</p>
            <Press onClick={block} disabled={busy} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rot text-f16 font-semibold text-white">{busy ? <Loader2 size={17} className="spin" /> : <><Ban size={17} /> Auch blockieren</>}</Press>
            <Press onClick={onClose} className="card mt-2.5 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Fertig</Press>
          </>
        )}
        {view === 'block' && (
          <>
            <p className="mb-4 text-f14 leading-relaxed text-graphit">{p.name} kann dich nicht mehr finden oder anschreiben. Ihr verschwindet gegenseitig aus Suche, Events und Chats. Die Person wird nicht benachrichtigt. Freigeben kannst du sie später in den Einstellungen.</p>
            <Press onClick={block} disabled={busy} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rot text-f16 font-semibold text-white">{busy ? <Loader2 size={17} className="spin" /> : <><Ban size={17} /> Blockieren</>}</Press>
            <Press onClick={() => setView('menu')} className="card mt-2.5 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Abbrechen</Press>
          </>
        )}
      </div>
    </Sheet>
  );
}
