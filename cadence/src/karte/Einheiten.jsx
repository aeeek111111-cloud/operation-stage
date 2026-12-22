/* Einheiten anderer Menschen: ansehen, zusagen, selbst anlegen. */
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Plus, Check, X, MapPin, CalendarDays, CalendarPlus, Coffee, Leaf, Map as MapIcon, Ticket, Trash2, Navigation, Minus, CircleCheck, Copy } from 'lucide-react';
import {
  APP_NAME, EASE, spring, SPORTS, SPORT_KEYS, WD, clamp, de, pad2, paceStr, hm, timeStr, dayDiff, fullWhen, shortWhen, longWhen, 
  countdown, toRad, haversine, fmtDist, useNow, copyText, appleMapsUrl, tagNr } from '../core/basis.jsx';
import { Haptics } from '../core/fx.js';
import { SANDBOXED, Geo } from '../core/geo.js';
import { P, PEERS, byId, checkCode } from '../core/backend.js';
import { useApp, Press, Photo, Avatar, Switch, Chip, LiveDot, IconBtn, Field, Slider, Sheet, Wordmark } from '../ui/kit.jsx';
import { QR } from '../profil/Einstellungen.jsx';
import { DrinkToggle, Scenes } from '../ui/Szenen.jsx';


/* Keine erfundenen Gesichter mehr: Hosts & Teilnehmer stammen aus Supabase. */
const FACES = {};
function bearingName(a, b) {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][Math.round(deg / 45) % 8];
}
const faceSrc = (id) => (P[id] ? P[id] : null);
const withNames = (ids = []) => ids.map((id) => FACES[id] || (byId(id) || {}).name).filter(Boolean);
export const liveLabel = (s) => {
  const d = new Date(s.start); const names = withNames(s.with);
  return `${WD[d.getDay()]} ${timeStr(d)} · ${s.short || s.title}${s.kind === 'chat' && names[0] ? ` mit ${names[0]}` : ''}`;
};

/** Die drei Aktionen jeder Session: Kalender · Karten · Event-Pass */
function EventActions({ s, dark = false, onPass }) {
  const { saveToCalendar, openPass } = useApp();
  const tile = `tap flex h-[74px] flex-col items-center justify-center gap-1.5 rounded-[18px] px-1 text-center text-f12 font-semibold leading-tight ${dark ? 'bg-white/[0.1] text-white' : 'card text-obsidian'}`;
  return (
    <div className="grid grid-cols-3 gap-2">
      <button type="button" className={tile} onClick={() => saveToCalendar(s)}><CalendarPlus size={19} />In Kalender sichern</button>
      <a className={tile} href={appleMapsUrl(s.lat, s.lng, s.place || s.title)} target="_blank" rel="noopener noreferrer"><MapPin size={19} />In Karten öffnen</a>
      <button type="button" className={tile} onClick={() => (onPass ? onPass() : openPass(s))}><Ticket size={19} />Event-Pass</button>
    </div>
  );
}

function PassField({ k, v }) {
  return (
    <div className="min-w-0">
      <span className="block text-f12 font-semibold uppercase tracking-[0.08em] text-grau">{k}</span>
      <span className="mt-0.5 block truncate text-f14 font-semibold">{v}</span>
    </div>
  );
}
export function EventPassSheet({ s, onClose }) {
  const { profile, saveToCalendar, notify } = useApp();
  const last = useRef(s); if (s) last.current = s; const p = s || last.current;
  return (
    <Sheet open={!!s} onClose={onClose} title="Event-Pass" subtitle="Beim Treffpunkt vorzeigen">
      {p && (
        <div className="px-5 pt-1">
          <GlassTiltCard className="rounded-[26px]">
          <motion.div initial={{ y: 24, rotateX: 8, opacity: 0 }} animate={{ y: 0, rotateX: 0, opacity: 1 }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }} style={{ transformPerspective: 900 }}
            className="overflow-hidden rounded-[26px] bg-white shadow-[0_1px_2px_rgba(17,17,19,.08),0_24px_50px_-20px_rgba(17,17,19,.35)]">
            <div className="relative overflow-hidden bg-obsidian px-5 pb-5 pt-4 text-white">
              <div aria-hidden className="absolute -right-10 -top-16 h-[180px] w-[180px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(228,228,233,.28), rgba(228,228,233,0) 70%)' }} />
              <div className="relative flex items-center justify-between">
                <Wordmark height={13} color="#fff" />
                <span className="text-f12 font-semibold uppercase tracking-[0.14em] text-white/60">Event-Pass</span>
              </div>
              <p className="serif relative mt-5 text-f28 leading-[1.02]">{p.title}</p>
              <p className="relative mt-1.5 text-f14 text-white/70">{fullWhen(p.start)}</p>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 px-5 pb-4 pt-4">
              <PassField k="Teilnehmer" v={profile.name || 'Du'} />
              <PassField k="Pace-Gruppe" v={p.pace || '—'} />
              <div className="col-span-2"><PassField k="Treffpunkt" v={p.place || 'Siehe Karte'} /></div>
              <PassField k="Start" v={timeStr(p.start)} />
              <PassField k="Dauer" v={hm(p.dur || 60)} />
            </div>
            <div className="relative h-[22px]" aria-hidden="true">
              <span className="absolute -left-[11px] top-0 h-[22px] w-[22px] rounded-full bg-papier" />
              <span className="absolute -right-[11px] top-0 h-[22px] w-[22px] rounded-full bg-papier" />
              <span className="absolute inset-x-5 top-1/2 border-t-[1.5px] border-dashed border-[rgba(17,17,19,.14)]" />
            </div>
            <div className="flex flex-col items-center px-5 pb-6 pt-2">
              <QR text={`${APP_NAME}:CHECKIN:${p.code}:${p.id}`} />
              <span className="tnum mt-3 font-mono text-f16 font-semibold tracking-[0.22em]">{p.code}</span>
              <span className="mt-1 text-f12 text-grau">Check-in-Code</span>
            </div>
          </motion.div>
          </GlassTiltCard>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Press onClick={async () => notify((await copyText(p.code)) ? 'Check-in-Code kopiert' : 'Kopieren nicht möglich', Copy)} className="card flex h-[50px] items-center justify-center gap-2 rounded-full text-f14 font-semibold"><Copy size={16} /> Code kopieren</Press>
            <Press onClick={() => saveToCalendar(p)} className="ink flex h-[50px] items-center justify-center gap-2 rounded-full text-f14 font-semibold"><CalendarPlus size={16} /> In Kalender</Press>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function SessionRow({ s, past }) {
  const { openPass } = useApp();
  const S = SPORTS[s.sport] || SPORTS.run;
  const names = withNames(s.with);
  return (
    <div className={`card rounded-[24px] p-4 ${past ? 'opacity-60' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] bg-dunst"><S.icon size={19} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-f16 font-semibold tracking-[-0.01em]" translate="no">{s.title}</p>
          <p className="mt-0.5 text-f12 text-grau">{longWhen(s.start)} · {countdown(s.start - Date.now())}</p>
          <p className="mt-0.5 truncate text-f12 text-grau">{s.place}</p>
        </div>
        <div className="flex -space-x-2">{(s.with || []).slice(0, 3).map((id) => <Avatar key={id} src={faceSrc(id)} name={FACES[id]} size={26} ring />)}</div>
      </div>
      {names.length > 0 && <p className="mt-2 text-f12 text-grau">Mit {names.slice(0, 3).join(', ')}{names.length > 3 ? ` +${names.length - 3}` : ''}</p>}
      {!past && <div className="mt-3"><EventActions s={s} onPass={() => openPass(s)} /></div>}
    </div>
  );
}
export function PlannedSheet({ open, onClose }) {
  const { sessions, setTab } = useApp();
  const now = Date.now();
  const up = sessions.filter((s) => s.start + (s.dur || 60) * 60000 > now);
  const past = sessions.filter((s) => s.start + (s.dur || 60) * 60000 <= now).slice(-5).reverse();
  return (
    <Sheet open={open} onClose={onClose} title="Geplant" subtitle={up.length ? `${up.length} ${up.length === 1 ? 'Session' : 'Sessions'} bestätigt` : 'Deine nächsten Sessions'}>
      <div className="flex flex-col gap-3 px-4 pt-1">
        {up.map((s) => <SessionRow key={s.id} s={s} />)}
        {!up.length && (
          <div className="card flex flex-col items-center rounded-[28px] px-6 py-9 text-center">
            <CalendarDays size={30} className="text-nebel" />
            <p className="serif mt-3 text-f28 leading-[1.05]">Noch nichts geplant.</p>
            <p className="mt-2 text-f14 leading-snug text-grau">Sag bei einem Run in deiner Nähe zu oder schlag im Chat eine Session vor.</p>
            <Press onClick={() => { onClose(); setTab('haus'); }} className="ink mt-5 flex h-[46px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><MapIcon size={16} /> Runs entdecken</Press>
          </div>
        )}
        {past.length > 0 && <p className="mt-3 px-1 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Vergangen</p>}
        {past.map((s) => <SessionRow key={s.id} s={s} past />)}
      </div>
    </Sheet>
  );
}

/** Live Activity: kompakte Pille für die nächste bestätigte Session, klappt per Tap auf */
export function LiveActivity({ s }) {
  const [open, setOpen] = useState(false);
  const now = useNow(30000);
  const S = SPORTS[s.sport] || SPORTS.run;
  const names = withNames(s.with);
  const running = s.start <= now;
  return (
    <motion.div layout initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ layout: { duration: 0.45, ease: EASE }, default: spring }}
      className="relative mx-4 mt-4 overflow-hidden bg-obsidian text-white shadow-[0_18px_36px_-18px_rgba(17,17,19,.7)]" style={{ borderRadius: 28 }}>
      <motion.button layout="position" type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2.5 py-2.5 pl-2.5 pr-3.5 text-left">
        <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-white/[0.12]"><S.icon size={16} /></span>
        <span className="min-w-0 flex-1 truncate text-f14 font-semibold">{liveLabel(s)}</span>
        <span className="flex shrink-0 items-center gap-1.5 text-f12 font-semibold text-dunst"><LiveDot size={6} /> {running ? 'Läuft' : 'Bestätigt'}</span>
      </motion.button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="x" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.12 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }} className="px-4 pb-4">
            <div className="flex items-end justify-between gap-3 pt-1">
              <div className="min-w-0">
                <p className="text-f12 font-medium text-white/55">{running ? 'Gerade aktiv' : 'Beginnt'}</p>
                <p className="tnum text-f28 font-semibold leading-none tracking-[-0.03em]">{running ? 'Jetzt' : countdown(s.start - now)}</p>
              </div>
              <div className="flex -space-x-2">{(s.with || []).slice(0, 3).map((id) => <Avatar key={id} src={faceSrc(id)} name={FACES[id]} size={30} className="ring-2 ring-obsidian" />)}</div>
            </div>
            <p className="mt-3 text-f14 font-semibold" translate="no">{s.title}</p>
            <p className="mt-0.5 text-f12 text-white/60">{longWhen(s.start)}{s.pace ? ` · ${s.pace}` : ''}</p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-f12 text-white/60"><MapPin size={12} /> {s.place}{names.length ? ` · mit ${names.slice(0, 2).join(' & ')}` : ''}</p>
            <div className="mt-3.5"><EventActions s={s} dark /></div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   20 · TAB 2 — COMMUNITY: Leaflet-Karte (CARTO), Standort, Suche, Pins, Sessions erstellen
   ──────────────────────────────────────────────────────────────────────────── */
const BEARING_ADJ = { Norden: 'nördlich', Nordosten: 'nordöstlich', Osten: 'östlich', 'Südosten': 'südöstlich', 'Süden': 'südlich', 'Südwesten': 'südwestlich', Westen: 'westlich', Nordwesten: 'nordwestlich' };
export const placeOf = (ev, origin) => ev.place || `Treffpunkt ${fmtDist(haversine(origin, ev))} ${BEARING_ADJ[bearingName(origin, ev)]}`;

export function PeopleStack({ ids, size = 28, max = 4 }) {
  const extra = Math.max(0, ids.length - max);
  return (
    <span className="flex items-center">
      <span className="flex -space-x-2">{ids.slice(0, max).map((id) => { const p = PEERS.get(id); return <Avatar key={id} src={p ? p.photos[0] : faceSrc(id)} name={p ? p.name : FACES[id] || ''} size={size} ring />; })}</span>
      {extra > 0 && <span className="tnum ml-1.5 text-f12 font-semibold text-grau">+{extra}</span>}
    </span>
  );
}

/** Detailansicht eines Events (Sheet) mit Zusage und den drei Ökosystem-Aktionen */
export function EventSheet({ ev, onClose }) {
  const { joinEvent, leaveEvent, deleteUserEvent, origin, home, sessions, profile, data, uid, friendIds, inviteToSession } = useApp();
  const last = useRef(ev); if (ev) last.current = ev; const e = ev || last.current;
  const [street, setStreet] = useState(null);
  const [invited, setInvited] = useState([]);
  useEffect(() => {
    let off = false; setStreet(null); setInvited([]);
    if (ev && !ev.place && !SANDBOXED) Geo.street(ev.lat, ev.lng).then((s) => { if (!off && s) setStreet(s); });
    return () => { off = true; };
  }, [ev]);
  if (!e) return <Sheet open={false} onClose={onClose} />;
  const S = SPORTS[e.sport] || SPORTS.run;
  const joined = !!(data.joined || {})[e.id];
  const mine = e.host === uid;
  const going = (e.going || 1) - (e.joined && !mine ? 1 : 0) + (joined && !mine ? 1 : 0);
  const session = sessions.find((s) => s.ref === e.id);
  const place = street ? `Treffpunkt: ${street}` : placeOf(e, origin.pos || home);
  const asSession = session || { id: `pre-${e.id}`, title: e.title, sport: e.sport, start: e.start, dur: e.dur, lat: e.lat, lng: e.lng, place, pace: e.pace, with: e.people.slice(0, 3), code: checkCode(e.id) };
  const host = mine ? { name: profile.name, src: profile.photos[0] } : e.hostName ? { name: e.hostName, src: e.hostPhoto } : { name: FACES[e.host], src: faceSrc(e.host) };
  return (
    <Sheet open={!!ev} onClose={onClose} label={e.title} header={
      <div className="flex items-center justify-between px-4 pb-1 pt-0.5">
        <span className="flex items-center gap-1.5 text-f14 font-semibold text-grau"><S.icon size={14} /> {S.label}{mine ? ' · Deine Session' : ''}</span>
        <IconBtn label="Schließen" onClick={onClose} size={34} tone="soft"><X size={17} /></IconBtn>
      </div>
    }>
      <div className="px-4">
        <div className="relative h-[180px] overflow-hidden rounded-[26px] bg-linie">
          <Photo id={e.img} className="absolute inset-0" />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(17,17,19,0) 40%,rgba(17,17,19,.65))' }} />
          <div className="absolute bottom-3 left-4 right-4 text-white">
            <p className="text-f12 font-medium text-white/80">{fullWhen(e.start)}</p>
            <p className="serif text-f28 leading-[1.02]">{e.title}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[[/km/.test(e.dist || '') ? 'Distanz' : 'Dauer', e.dist || `${e.dur || 60} min`],
            e.sport === 'run' || e.sport === 'trail' ? ['Pace-Gruppe', e.pace] : e.sport === 'bike' ? ['Tempo', e.pace] : ['Freie Plätze', String(Math.max(0, (e.max || 0) - going))],
            ['Level', e.level]].map(([k, v]) => (
            <div key={k} className="card rounded-[18px] px-2 py-2.5"><span className="block text-f12 font-semibold uppercase tracking-[0.06em] text-grau">{k}</span><span className="mt-0.5 block truncate text-f14 font-semibold">{v}</span></div>
          ))}
        </div>
        <div className="card mt-3 flex items-center gap-3 rounded-[20px] p-3">
          <Avatar src={host.src} name={host.name} size={40} />
          <div className="min-w-0 flex-1"><p className="text-f12 text-grau">Host</p><p className="truncate text-f16 font-semibold">{host.name}</p></div>
          {e.away != null && <span className="flex items-center gap-1 text-f12 text-grau"><MapPin size={13} /> {fmtDist(e.away)}</span>}
        </div>
        <p className="mt-3 px-1 text-f14 leading-relaxed text-graphit">{e.desc}</p>
        <p className="mt-2 flex items-center gap-1.5 px-1 text-f14 text-grau"><Navigation size={13} /> {place}</p>
        {e.coffee && <p className="mt-1.5 flex items-center gap-1.5 px-1 text-f14 text-obsidian">{e.drink === 'matcha' ? <Leaf size={13} /> : <Coffee size={13} />} Danach gemeinsam {e.drink === 'matcha' ? 'Matcha' : 'Kaffee'}</p>}
        <div className="mt-4 flex items-center justify-between px-1">
          <PeopleStack ids={e.people} size={32} max={5} />
          <span className="tnum text-f14 font-medium text-grau">{going} von {e.max} dabei</span>
        </div>
        <div className="mt-4">
          {joined ? (
            <div className="flex gap-2">
              <span className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-dunst text-f16 font-semibold text-gruen"><CircleCheck size={18} /> {mine ? 'Du bist Host' : 'Du bist dabei'}</span>
              {!mine && <Press onClick={() => leaveEvent(e.id)} className="card flex h-[52px] items-center rounded-full px-5 text-f14 font-semibold text-rot">Absagen</Press>}
            </div>
          ) : (
            <Press data-ticket="Dabei" onClick={() => joinEvent({ ...e, place })} className="ink flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Check size={18} className="bold" /> Dabei sein</Press>
          )}
        </div>
        <div className="mt-3"><EventActions s={asSession} onPass={joined ? undefined : () => joinEvent({ ...e, place }, { openPass: true })} /></div>
        {friendIds.length > 0 && e.start > Date.now() && (
          <div className="mt-5">
            <p className="mb-2 px-1 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Freund:innen einladen</p>
            <div className="noscroll -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
              {friendIds.map((fid) => {
                const p = byId(fid); if (!p) return null; const sent = invited.includes(fid);
                return (
                  <button key={fid} type="button" disabled={sent} onClick={() => { inviteToSession(fid, { ...asSession, place }); setInvited((x) => [...x, fid]); }}
                    className="tap flex w-[60px] shrink-0 flex-col items-center gap-1" aria-label={sent ? `${p.name} eingeladen` : `${p.name} zur Session einladen`}>
                    <span className="relative"><Avatar src={p.photos[0]} name={p.name} size={46} />
                      <span className={`absolute -bottom-0.5 -right-0.5 flex h-[19px] w-[19px] items-center justify-center rounded-full border-2 border-white ${sent ? 'bg-gruen text-white' : 'bg-obsidian text-white'}`}>{sent ? <Check size={10} strokeWidth={3.5} /> : <Plus size={11} strokeWidth={3} />}</span>
                    </span>
                    <span className="w-full truncate text-center text-f12 font-medium">{sent ? 'Eingeladen' : p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {mine && <button type="button" onClick={() => { deleteUserEvent(e.id); onClose(); }} className="tap mx-auto mt-4 flex items-center gap-1.5 px-4 py-2 text-f14 font-medium text-rot"><Trash2 size={15} /> Session löschen</button>}
      </div>
    </Sheet>
  );
}

/** „+ Session erstellen“: Pin setzen, dann Titel, Sport, Pace und Zeit */
export function CreateEventSheet({ at, onClose, onCreate }) {
  const { profile } = useApp();
  const first = profile.sports[0] || 'run';
  const mk = () => {
    const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 2);
    return { sport: first, title: first === 'run' ? 'Feierabendlauf' : `${SPORTS[first].short}-Session`, pace: profile.pace || 330, day: dayDiff(d), time: `${pad2(d.getHours())}:00`, dist: first === 'run' ? '8 km' : '60 min', max: 10, coffee: true, place: '' };
  };
  const [f, setF] = useState(mk);
  const [err, setErr] = useState(null); const [shake, setShake] = useState(0);
  const lock = useRef(false);
  useEffect(() => { lock.current = false; if (at) { setF(mk()); setErr(null); } }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => { setF((x) => ({ ...x, ...p })); setErr(null); };
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return { i, label: i === 0 ? 'Heute' : i === 1 ? 'Morgen' : `${WD[d.getDay()]} ${tagNr(d)}` }; });
  const paceBased = f.sport === 'run' || f.sport === 'trail';
  const submit = () => {
    if (lock.current) return;
    const [hh, mm] = f.time.split(':').map(Number);
    const d = new Date(); d.setDate(d.getDate() + f.day); d.setHours(hh || 0, mm || 0, 0, 0);
    if (f.title.trim().length < 3) { setErr('Gib deiner Session einen Titel.'); setShake((s) => s + 1); return; }
    if (d.getTime() < Date.now() + 5 * 60000) { setErr('Wähle eine Startzeit in der Zukunft.'); setShake((s) => s + 1); return; }
    lock.current = true;
    onCreate({ ...f, title: f.title.trim(), start: d.getTime(), paceLabel: paceBased ? `${paceStr(f.pace - 10)}–${paceStr(f.pace + 10)} /km` : f.sport === 'bike' ? '28–30 km/h' : 'Alle Level' });
  };
  return (
    <Sheet open={!!at} onClose={onClose} bodyClass="pb-[120px]" title="Session erstellen" subtitle={at ? `Treffpunkt: ${de(at.lat, 4)}, ${de(at.lng, 4)}` : ''}
      footer={<div className="px-4 pt-2"><Press onClick={submit} className="ink flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><MapPin size={18} /> Session veröffentlichen</Press></div>}>
      <div className="flex flex-col gap-4 px-4 pb-4">
        <Field label="Titel" value={f.title} onChange={(e) => set({ title: e.target.value.slice(0, 40) })} error={err && err.includes('Titel') ? err : null} shake={shake} placeholder="z. B. Sunrise Run" />
        <div>
          <p className="mb-2 px-1 text-f12 font-semibold uppercase tracking-[0.04em] text-grau">Sport</p>
          <div className="flex flex-wrap gap-2">{SPORT_KEYS.map((k) => <Chip key={k} small active={f.sport === k} icon={SPORTS[k].icon} onClick={() => set({ sport: k, dist: k === 'run' || k === 'trail' ? '8 km' : k === 'bike' ? '40 km' : '60 min' })}>{SPORTS[k].short}</Chip>)}</div>
        </div>
        {paceBased && (
          <div className="card rounded-[22px] p-4">
            <div className="flex items-baseline justify-between"><span className="text-f14 font-semibold text-grau">Pace-Gruppe</span><span className="tnum text-f16 font-semibold">{paceStr(f.pace - 10)}–{paceStr(f.pace + 10)} /km</span></div>
            <Slider value={f.pace} min={220} max={470} step={5} onChange={(v) => set({ pace: v })} label="Pace-Gruppe" valueText={`${paceStr(f.pace)} pro Kilometer`} />
          </div>
        )}
        <div>
          <p className="mb-2 px-1 text-f12 font-semibold uppercase tracking-[0.04em] text-grau">Wann</p>
          <div className="noscroll -mx-4 flex gap-2 overflow-x-auto px-4">{days.map((d) => <Chip key={d.i} small active={f.day === d.i} onClick={() => set({ day: d.i })}>{d.label}</Chip>)}</div>
          <div className="mt-3 flex gap-3">
            <Field className="flex-1" label="Uhrzeit" type="time" value={f.time} onChange={(e) => set({ time: e.target.value })} error={err && !err.includes('Titel') ? err : null} shake={err && !err.includes('Titel') ? shake : 0} />
            <Field className="flex-1" label={paceBased || f.sport === 'bike' ? 'Distanz' : 'Dauer'} value={f.dist} onChange={(e) => set({ dist: e.target.value.slice(0, 16) })} />
          </div>
        </div>
        <Field label="Treffpunkt (optional)" value={f.place} onChange={(e) => set({ place: e.target.value.slice(0, 48) })} placeholder="z. B. Am Brunnen, Haupteingang" />
        <div className="card flex items-center justify-between rounded-[20px] px-4 py-3">
          <span><span className="block text-f16 font-semibold">Teilnehmer</span><span className="text-f12 text-grau">inklusive dir</span></span>
          <span className="flex items-center gap-3">
            <IconBtn label="Weniger" tone="soft" size={34} onClick={() => set({ max: Math.max(2, f.max - 1) })}><Minus size={16} /></IconBtn>
            <span className="tnum w-6 text-center text-f16 font-semibold">{f.max}</span>
            <IconBtn label="Mehr" tone="soft" size={34} onClick={() => set({ max: Math.min(40, f.max + 1) })}><Plus size={16} /></IconBtn>
          </span>
        </div>
        <div className="card flex items-center justify-between rounded-[20px] px-4 py-3">
          <span className="flex items-center gap-2.5">{f.drink === 'matcha' ? <Leaf size={18} /> : <Coffee size={18} />}<span><span className="block text-f16 font-semibold">Danach: Kaffee oder Matcha</span><span className="text-f12 text-grau">Danach gemeinsam {f.drink === 'matcha' ? 'Matcha' : 'Kaffee'}</span></span></span>
          <Switch on={f.coffee} onChange={(v) => { set({ coffee: v }); if (v) Scenes.play({ type: 'drink', kind: f.drink === 'matcha' ? 'matcha' : 'coffee', text: 'Nach dem Event' }); }} label="Post-Run-Drink" />
        </div>
        {f.coffee && <div className="-mt-1 flex justify-end px-1"><DrinkToggle value={f.drink === 'matcha' ? 'matcha' : 'coffee'} onChange={(k) => set({ drink: k })} text="Nach dem Event" /></div>}
      </div>
    </Sheet>
  );
}

export function EventListRow({ ev, onOpen }) {
  const { joinEvent } = useApp();
  const S = SPORTS[ev.sport] || SPORTS.run;
  return (
    <div data-torque="" className="card relative flex items-center gap-3 rounded-[24px] p-3">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="relative h-[64px] w-[64px] shrink-0 overflow-hidden rounded-[18px] bg-linie"><Photo id={ev.img} className="absolute inset-0" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-f12 font-semibold text-grau"><S.icon size={12} /> {shortWhen(ev.start)}</span>
          <span className="block truncate text-f16 font-semibold tracking-[-0.01em]" translate="no">{ev.title}</span>
          <span className="block truncate text-f12 text-grau">{fmtDist(ev.away)} entfernt · {ev.pace}{ev.coffee ? (ev.drink === 'matcha' ? ' · Matcha' : ' · Coffee') : ''}</span>
        </span>
      </button>
      <Press data-ticket="Dabei" onClick={() => joinEvent(ev)} disabled={ev.joined} aria-label={ev.joined ? 'Zugesagt' : `Bei ${ev.title} dabei sein`}
        className={`flex h-[36px] shrink-0 items-center gap-1 rounded-full px-3.5 text-f14 font-semibold ${ev.joined ? 'bg-dunst text-gruen' : 'ink'}`}>
        {ev.joined ? <Check size={14} className="bold" /> : 'Dabei'}
      </Press>
    </div>
  );
}
/* ── Signature-Bausteine: Liquid-Glass-Tilt, Zahlen-Roller, Hold-to-Kudos, Rhythmus-Signatur, Pass-Stempel, Story-Card ─────────────── */
/** Lichtreflex + max. ±3° Tilt über CSS-Variablen (--mx/--my/--rx/--ry) – 0 React-Re-Renders bei Pointer-Move */
export function GlassTiltCard({ children, className = '', touch = 'pan-y' }) {
  const ref = useRef(null); const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current; if (!el || reduce) return undefined;
    let raf = 0; let px = 0.5, py = 0.5;
    const apply = () => {
      raf = 0;
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`); el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      el.style.setProperty('--ry', `${((px - 0.5) * 6).toFixed(2)}deg`); el.style.setProperty('--rx', `${((0.5 - py) * 6).toFixed(2)}deg`); el.style.setProperty('--gl', '1');
    };
    const move = (e) => {
      const r = el.getBoundingClientRect(); if (!(r.width > 0) || !(r.height > 0)) return;
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      px = clamp(x, 0, 1); py = clamp(y, 0, 1); if (!raf) raf = requestAnimationFrame(apply);
    };
    const reset = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.style.setProperty('--gl', '0'); };
    const L = [['pointermove', move], ['pointerdown', move], ['pointerleave', reset], ['pointerup', reset], ['pointercancel', reset]];
    L.forEach(([n, f]) => el.addEventListener(n, f, { passive: true }));
    return () => { L.forEach(([n, f]) => el.removeEventListener(n, f)); if (raf) cancelAnimationFrame(raf); };
  }, [reduce]);
  return (
    <motion.div className={className} whileTap={reduce ? undefined : { scale: 0.985 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }} onTap={() => Haptics.tap()}>
      <div ref={ref} className="gtilt relative h-full" style={{ touchAction: touch, borderRadius: 'inherit' }}>{children}</div>
    </motion.div>
  );
}
