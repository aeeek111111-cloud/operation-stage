/* Clubs, Läufe, Wettkämpfe und Studios: ansehen, beitreten, gründen. */
import { loc, roh, sprache, t, wahl } from '../lib/i18n.js';
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Analytics, EV } from '../../analytics.js';
import {
  Users, Plus, Check, X, MapPin, CalendarDays, Send, Trophy, Route, Lock, Ticket, Trash2, Loader2, Info, Hourglass, CircleCheck, 
  UserPlus, Copy, Share, AtSign, UserCheck, Euro, Gift,
} from 'lucide-react';
import {
  APP_NAME, CLOUD, WD, safeUrl, EASE, SPORTS, SPORT_KEYS, raceIn, clamp, de, int, paceStr, startOfDay, hashStr, haversine, fmtDist, 
  copyText, appleMapsUrl, appUrl, num0,
} from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { P, byId, CLUB_CATS, CLUB_SEED, clubStr, ds } from '../core/backend.js';
import { C, useApp, Press, Photo, Avatar, Switch, Segmented, Chip, Field, Sheet } from '../ui/kit.jsx';
import { Scenes } from '../ui/Szenen.jsx';
import { GlassTiltCard } from './Einheiten.jsx';

const OSM_SPORT = {
  running: 'run', athletics: 'run', jogging: 'run', multi: 'run', orienteering: 'trail', hiking: 'hike', climbing: 'climb', triathlon: 'swim', swimming: 'swim',
  cycling: 'bike', mtb: 'bike', tennis: 'tennis', padel: 'tennis', fitness: 'strength', weightlifting: 'strength', powerlifting: 'strength', crossfit: 'hybrid',
  rowing: 'row', canoe: 'row', yoga: 'yoga', martial_arts: 'martial', boxing: 'martial', karate: 'martial', judo: 'martial', taekwondo: 'martial', kickboxing: 'martial',
  soccer: 'football', basketball: 'basketball', volleyball: 'volleyball', beachvolleyball: 'volleyball',
};
/** Vergleichs-Schlüssel für die Duplikat-Bereinigung (Groß/klein, Akzente, „e. V.“, Satzzeichen egal) */
const clubKey = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\be\.?\s?v\.?$/, '').replace(/[^a-z0-9]/g, '');
/** OpenStreetMap (Overpass): Sportvereine, Fitnessstudios und Laufbahnen im 12-km-Radius · 4,5-s-Timeout · 24-h-Cache · nie ein Absturz */
async function osmClubs(at) {
  if (!at || !Number.isFinite(at.lat) || !Number.isFinite(at.lng) || typeof fetch !== 'function') return [];
  const KEY = 'cadence.v2.osm'; const cell = `${at.lat.toFixed(2)},${at.lng.toFixed(2)}`;
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && c.cell === cell && Date.now() - c.at < 86400000 && Array.isArray(c.list)) return c.list; } catch { /* ignore */ }
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => { if (ctl) ctl.abort(); }, 4500);
  try {
    const near = `(around:12000,${at.lat.toFixed(4)},${at.lng.toFixed(4)})`;
    const q = `[out:json][timeout:8];(nwr["club"="sport"]["name"]${near};nwr["leisure"="fitness_centre"]["name"]${near};nwr["leisure"="track"]["name"]${near};);out tags center 80;`;
    const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: `data=${encodeURIComponent(q)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl ? ctl.signal : undefined });
    if (!res.ok) return [];
    const j = await res.json(); const seen = new Set();
    const list = (Array.isArray(j && j.elements) ? j.elements : []).map((e) => {
      const t = (e && e.tags) || {}; const name = clubStr(t.name, 80);
      const lat = Number(e.lat != null ? e.lat : e.center && e.center.lat); const lng = Number(e.lon != null ? e.lon : e.center && e.center.lon);
      const gym = t.leisure === 'fitness_centre'; const track = t.leisure === 'track';
      const sport = gym ? 'strength' : track ? 'run' : OSM_SPORT[String(t.sport || '').split(';')[0].trim()];
      const id = `osm-${String(e.type || 'n')[0]}${e.id}`;
      if (name.length < 2 || !sport || !Number.isFinite(lat) || !Number.isFinite(lng) || !/^osm-[nwr][0-9]{1,12}$/.test(id) || seen.has(name.toLowerCase())) return null;
      seen.add(name.toLowerCase());
      return {
        id, slug: id, name, cat: gym ? 'gym' : 'community', sport, desc: '', schedule: track ? 'Frei zugänglich' : gym ? 'Öffnungszeiten beim Anbieter' : 'Trainingszeiten beim Verein',
        date: null, pace: track ? 'Laufbahn' : gym ? 'Fitnessstudio' : 'Sportverein', price: 'Siehe Anbieter', mode: 'open',
        place: clubStr([t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), 120), city: clubStr(t['addr:city'], 80), lat, lng, ig: '', web: '',
        priv: false, code: '', source: 'auto', creator: null,
      };
    }).filter(Boolean).slice(0, 40);
    try { localStorage.setItem(KEY, JSON.stringify({ cell, at: Date.now(), list })); } catch { /* ignore */ }
    return list;
  } catch { return []; } finally { clearTimeout(timer); }
}
const CLUB_IMG = {
  run: ['runSunrise', 'streetRun', 'duskRun', 'sunsetRun', 'nightRun'], trail: ['trailHill', 'forest', 'hikers', 'mist'], hybrid: ['hybrid', 'boxJumps', 'ropes', 'row', 'pullups'],
  strength: ['barbellBack', 'deadlift', 'dumbbells', 'cable', 'grip'], bike: ['peloton', 'coastRide', 'gravel', 'forestRide'], swim: ['openWater', 'pool'], tennis: ['tennis', 'court', 'clay'],
  hike: ['hikers', 'trailHill', 'forest'], row: ['row', 'openWater'], climb: ['grip', 'pullups'], yoga: ['mist', 'forest'], martial: ['ropes', 'grip'],
  football: ['track', 'trackAerial'], basketball: ['court'], volleyball: ['court', 'track'],
};
const clubImg = (c) => {
  const l = c.pace === 'Laufbahn' ? ['track', 'trackAerial'] : c.cat === 'race' && c.sport === 'run' ? ['marathon', 'streetRun'] : CLUB_IMG[c.sport] || CLUB_IMG.run;
  return P[l[hashStr(c.slug || c.id) % l.length]];
};

/* ── Sport-Hub: Clubs, Races & Gyms in der Nähe (Supabase + OpenStreetMap) ───────────────── */
/** App-weiter Zustand: Clubs, eigene Mitgliedschaften/Anfragen, OSM-Fill, offenes ClubSheet */
export function useClubHub({ uid, at, active, notify }) {
  const [clubs, setClubs] = useState(() => { const c = CLOUD ? ds.s.get('cloud.clubs', null) : null; return Array.isArray(c) && c.length ? c : CLUB_SEED; });
  const [mine, setMine] = useState({});
  const [extra, setExtra] = useState([]);
  const [osm, setOsm] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [ver, setVer] = useState(0);
  const load = useCallback(async () => {
    if (!uid) return;
    const [l, m] = await Promise.allSettled([ds.listClubs(), ds.myClubs(uid)]);
    if (l.status === 'fulfilled' && Array.isArray(l.value) && l.value.length) setClubs(l.value);
    if (m.status === 'fulfilled' && m.value) { setMine(m.value.mem || {}); setExtra(m.value.clubs || []); }
    setVer((v) => v + 1);
  }, [uid]);
  useEffect(() => { if (active && uid) load(); else if (!uid) { setMine({}); setExtra([]); } }, [active, uid, load]);
  const cell = at ? `${at.lat.toFixed(2)},${at.lng.toFixed(2)}` : '';
  useEffect(() => {
    if (!active || !cell) return undefined;
    let off = false;
    const t = setTimeout(() => { osmClubs(at).then((l) => { if (!off) setOsm(l); }); }, 1200);
    return () => { off = true; clearTimeout(t); };
  }, [active, cell]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo(() => {
    const today = startOfDay(Date.now()).getTime(); const ids = new Set(); const slugs = new Set(); const out = [];
    const names = new Set(); const kept = [];
    [...clubs, ...extra, ...osm].forEach((c) => {
      if (!c || ids.has(c.id) || (c.slug && slugs.has(c.slug))) return;
      const nk = clubKey(c.name);
      // Duplikat-Bereinigung: OpenStreetMap-Einträge, die es schon als echten Club gibt (gleicher Name oder < 120 m bei gleicher Kategorie)
      if (c.source === 'auto' && ((nk && names.has(nk)) || kept.some((k) => k.cat === c.cat && Number.isFinite(k.lat) && Number.isFinite(c.lat) && haversine(k, c) < 0.12))) return;
      ids.add(c.id); if (c.slug) slugs.add(c.slug); if (nk) names.add(nk); kept.push(c);
      if (c.cat === 'race' && (!c.creator || (c.date && c.date < today))) return; // Rennen stehen jetzt unter „Events“
      out.push({ ...c, away: at && c.lat != null && c.lng != null ? haversine(at, c) : null });
    });
    return out.sort((a, b) => (a.away == null ? 1e9 : a.away) - (b.away == null ? 1e9 : b.away));
  }, [clubs, extra, osm, at]);
  const byId = useCallback((id) => all.find((c) => c.id === id) || null, [all]);
  const run = async (fn) => {
    try { return await fn(); } catch (e) {
      notify(e && e.code === 'network' ? 'Keine Verbindung – bitte gleich erneut versuchen' : 'Das hat gerade nicht geklappt', Info);
      throw e;
    }
  };
  const join = (c, status) => run(async () => {
    const id = await ds.joinClub(uid, c, status);
    setMine((m) => ({ ...m, [id]: { status, role: 'member', at: Date.now() } }));
    if (id !== c.id) { await load(); setOpenId((o) => (o === c.id ? id : o)); } else setVer((v) => v + 1);
    return id;
  });
  const leave = (c) => run(async () => {
    await ds.leaveClub(uid, c.id);
    setMine((m) => { const n = { ...m }; delete n[c.id]; return n; }); setVer((v) => v + 1);
  });
  const create = (f) => run(async () => {
    const c = await ds.createClub(uid, f);
    if (c) { setExtra((x) => [...x, c]); setMine((m) => ({ ...m, [c.id]: { status: 'accepted', role: 'owner' } })); }
    load();
    return c;
  });
  const remove = (c) => run(async () => { await ds.deleteClub(uid, c.id); setOpenId(null); await load(); });
  const accept = (c, user) => run(async () => { await ds.setClubMember(c.id, user); setVer((v) => v + 1); });
  const reject = (c, user) => run(async () => { await ds.removeClubMember(c.id, user); setVer((v) => v + 1); });
  const openCode = async (code) => {
    const hit = all.find((c) => c.code === code || c.slug === code);
    if (hit) { setOpenId(hit.id); return true; }
    try {
      const c = await ds.clubByCode(code); if (!c) return false;
      setExtra((x) => (x.some((y) => y.id === c.id) ? x : [...x, c])); setOpenId(c.id); return true;
    } catch { return false; }
  };
  const count = Object.values(mine).filter((m) => m && m.status === 'accepted').length;
  return { all, mine, ver, byId, openId, open: setOpenId, creating, setCreating, join, leave, create, remove, accept, reject, openCode, count };
}

/** „Di & Do · 19:00“ in der aktuellen Sprache */
const wannText = (s) => (sprache() === 'de' ? s : String(s).replace(/\b(So|Mo|Di|Mi|Do|Fr|Sa)\b(?=$|[ ,&/])/g, (x) => WD[['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'].indexOf(x)]));
function ClubCard({ c, m, onOpen }) {
  const S = SPORTS[c.sport] || SPORTS.run;
  const where = [c.city, c.away != null ? fmtDist(c.away) : ''].filter(Boolean).join(' · ');
  const kind = c.source === 'auto' ? c.pace : c.cat === 'gym' ? S.short : CLUB_CATS[c.cat];
  return (
    <button type="button" onClick={onOpen} aria-label={roh(wahl(`${c.name} öffnen`, `Open ${c.name}`, `Ouvrir ${c.name}`))}
      className="tap relative h-[196px] w-[272px] shrink-0 snap-start overflow-hidden rounded-[28px] bg-linie text-left shadow-[0_14px_30px_-18px_rgba(17,17,19,.45)]">
      <Photo id={clubImg(c)} className="absolute inset-0" />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(17,17,19,.3) 0%,rgba(17,17,19,0) 36%,rgba(17,17,19,.82) 100%)' }} />
      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <span className="glass-ph flex h-[26px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-f12 font-semibold">
          {c.cat === 'race' && c.date ? <><Trophy size={12} /> {raceIn(c.date)}</> : <><S.icon size={12} /> {kind}</>}
        </span>
        <span className="glass-ph block h-[26px] max-w-[150px] truncate rounded-full px-2.5 text-f12 font-semibold leading-[26px]">{c.price}</span>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
        <div className="min-w-0 text-white">
          <p className="line-clamp-2 text-f16 font-semibold leading-[1.15]" translate="no">{c.name}</p>
          <p className="mt-0.5 truncate text-f12 text-white/80">{where || 'In deiner Nähe'}</p>
          {c.schedule && <p className="truncate text-f12 text-white/65">{wannText(c.schedule)}</p>}
        </div>
        {m ? (
          <span className={`flex h-[30px] shrink-0 items-center gap-1 rounded-full px-3 text-f12 font-semibold ${m.status === 'pending' ? 'glass-ph' : 'bg-white text-obsidian'}`}>
            {m.status === 'pending' ? <><Hourglass size={13} /> Angefragt</> : <><Check size={14} className="bold" /> Dabei</>}
          </span>
        ) : (c.priv || c.mode === 'request') ? (
          <span className="glass-ph flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full" aria-label="Beitritt auf Anfrage"><Lock size={13} /></span>
        ) : null}
      </div>
    </button>
  );
}

const ARTEN = [
  { id: 'alle', label: 'Alle', test: () => true },
  { id: 'lauf', label: 'Laufclubs', test: (c) => c.cat === 'run_club' },
  { id: 'studio', label: 'Studios', test: (c) => c.cat === 'gym' || c.sport === 'hybrid' },
];
export function ClubHub() {
  const { hub, profile } = useApp(); const [art, setArt] = useState('alle');
  const list = useMemo(() => hub.all.filter((ARTEN.find((x) => x.id === art) || ARTEN[0]).test).slice(0, 30), [hub.all, art]);
  return (
    <>
      <div className="mb-3 mt-9 flex items-end justify-between gap-3 px-5">
        <div className="min-w-0">
          <h2 className="serif text-f28 leading-tight">Clubs</h2>
          <p className="mt-0.5 truncate text-f14 text-grau">{profile.city ? `Rund um ${profile.city}` : 'In deiner Nähe'}</p>
        </div>
        <Press scale={0.94} onClick={() => hub.setCreating(true)} aria-label="Club gründen" className="card flex h-[34px] shrink-0 items-center gap-1 rounded-full px-3.5 text-f14 font-semibold"><Plus size={15} /> Club</Press>
      </div>
      <div className="noscroll mb-3 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Welche Clubs?">{ARTEN.map((a) => <Chip key={a.id} small active={art === a.id} onClick={() => setArt(a.id)}>{a.label}</Chip>)}</div>
      <div className="noscroll flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-6 -mb-6">
        {list.map((c, i) => (i === 0
          ? <GlassTiltCard key={c.id} className="shrink-0 snap-start rounded-[28px]" touch="pan-x pan-y"><ClubCard c={c} m={hub.mine[c.id]} onOpen={() => hub.open(c.id)} /></GlassTiltCard>
          : <ClubCard key={c.id} c={c} m={hub.mine[c.id]} onOpen={() => hub.open(c.id)} />))}
        {!list.length && (
          <div className="card flex h-[196px] w-full shrink-0 flex-col items-center justify-center gap-1.5 rounded-[28px] px-6 text-center">
            <p className="text-f16 font-semibold">Hier ist noch nichts</p>
            <p className="text-f12 leading-snug text-grau">Gründe deinen eigenen Club – offen, auf Anfrage oder privat per Einladungslink.</p>
            <Press onClick={() => hub.setCreating(true)} className="ink mt-2 flex h-[38px] items-center gap-1.5 rounded-full px-4 text-f14 font-semibold"><Plus size={15} /> Club gründen</Press>
          </div>
        )}
      </div>
    </>
  );
}

async function shareClub(c, notify) {
  const url = `${appUrl()}?club=${encodeURIComponent(c.code)}`;
  const text = t(`${c.name} auf ${APP_NAME} – komm mit!`);
  if (navigator.share) {
    try { await navigator.share({ title: APP_NAME, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  notify((await copyText(url)) ? 'Link kopiert' : url, Copy);
}

const ClubFact = ({ icon: I, label, value, sub, href }) => (
  <div className="card flex min-h-[96px] min-w-0 flex-col rounded-[20px] p-3.5">
    <span className="flex items-center gap-1.5 text-f12 font-semibold uppercase tracking-[0.04em] text-grau"><I size={13} /> {label}</span>
    <span className="mt-1 line-clamp-3 break-words text-f14 font-semibold leading-snug">{value}</span>
    {sub && <span className="mt-0.5 text-f12 leading-snug text-grau">{sub}</span>}
    {href && <a href={href} target="_blank" rel="noopener noreferrer" className="mt-auto pt-1.5 text-f12 font-semibold" style={{ color: C.blue }}>In Karten öffnen</a>}
  </div>
);

export function ClubSheet() {
  const { hub, uid, profile, notify, training: tr } = useApp();
  const live = hub.openId ? hub.byId(hub.openId) : null;
  const last = useRef(null); if (live) last.current = live;
  const c = live || last.current;
  const [members, setMembers] = useState([]);
  const [, setPv] = useState(0);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(false);
  const [del, setDel] = useState(false);
  const open = !!hub.openId && !!c;
  const cid = c ? c.id : '';
  useEffect(() => { setBanner(false); setDel(false); }, [cid]);
  useEffect(() => {
    if (!open || !cid) return undefined;
    let off = false;
    ds.clubMembers(cid, uid).then(async (l) => {
      if (off) return;
      setMembers(l);
      const miss = l.map((x) => x.user).filter((u) => u !== uid && !byId(u));
      if (miss.length && ds.fetchPeers) { try { await ds.fetchPeers(miss, profile); if (!off) setPv((v) => v + 1); } catch { /* Profile optional */ } }
    }).catch(() => { if (!off) setMembers([]); });
    return () => { off = true; };
  }, [open, cid, hub.ver]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <Sheet open={false} onClose={() => hub.open(null)} title="Club">{null}</Sheet>;
  const S = SPORTS[c.sport] || SPORTS.run;
  const m = hub.mine[c.id];
  const owner = !!uid && c.creator === uid;
  const isIn = !!m && m.status === 'accepted'; const isPending = !!m && m.status === 'pending';
  const ext = c.mode === 'external'; const ask = c.mode === 'request' || c.priv;
  const accepted = members.filter((x) => x.status === 'accepted'); const pending = members.filter((x) => x.status === 'pending');
  const who = (id) => (id === uid ? profile : byId(id)) || {};
  const igUrl = c.ig ? `https://www.instagram.com/${c.ig}/` : '';
  const official = c.web || igUrl;
  const officialLabel = c.web ? (/fitx\.de/i.test(c.web) ? 'Kursplan öffnen ↗' : 'Offiziell beim Veranstalter anmelden ↗') : `@${c.ig} auf Instagram ↗`;
  const act = (fn) => async () => { if (busy) return; setBusy(true); try { await fn(); } catch { /* Hinweis kam per notify */ } finally { setBusy(false); } };
  const gate = clubGate(c.desc);
  const doJoin = act(async () => {
    if (gate && !owner && !ext) {
      const g = gateCheck(gate, tr, profile);
      Analytics.track(EV.CLUB_GATE_CHECKED, { type: gate.type, ok: g.ok });
      Scenes.play({ type: 'gate', club: c.name, ask, ...g, gtype: gate.type });
      if (!g.ok) return;
    }
    if (ext) { await hub.join(c, 'accepted'); setBanner(true); fx.sync(); notify('Du bist dabei', CircleCheck); }
    else if (ask && !owner) { await hub.join(c, 'pending'); notify('Anfrage gesendet', Send); }
    else { await hub.join(c, 'accepted'); fx.sync(); if (!gate) notify(`Willkommen bei ${c.name}`, Users); }
  });
  const doLeave = act(async () => { await hub.leave(c); notify(isPending ? 'Anfrage zurückgezogen' : ext ? 'Ausgetragen' : 'Ausgetreten', Users); });
  const doDelete = act(async () => { if (!del) { setDel(true); return; } await hub.remove(c); notify('Club gelöscht', Trash2); });
  const big = 'flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold';
  const state = (icon, text, tone) => <div className={`${big} ${tone}`} role="status">{icon}{text}</div>;
  let primary;
  if (owner) primary = <Press onClick={() => shareClub(c, notify)} disabled={!c.code} className={`ink ${big}`}><Share size={17} /> {c.priv ? 'Einladungslink teilen' : 'Club teilen'}</Press>;
  else if (isIn) primary = state(<Check size={18} className="bold" />, ext ? 'Du bist dabei' : 'Dabei', 'bg-dunst text-gruen');
  else if (isPending) primary = state(<Hourglass size={17} />, 'Anfrage gesendet · wartet auf Freigabe', 'soft !text-f16');
  else if (ext) primary = <Press onClick={doJoin} disabled={busy} className={`ink ${big}`}>{busy ? <Loader2 size={18} className="spin" /> : <><Ticket size={17} /> Teilnehmen & Anmelden</>}</Press>;
  else if (ask) primary = <Press onClick={doJoin} disabled={busy} className={`ink ${big}`}>{busy ? <Loader2 size={18} className="spin" /> : <><UserPlus size={17} /> Beitritt anfragen</>}</Press>;
  else primary = <Press onClick={doJoin} disabled={busy} className={`ink ${big}`}>{busy ? <Loader2 size={18} className="spin" /> : <><Users size={17} /> Beitreten</>}</Press>;
  const link = !ext && (c.ig || c.web) ? (
    <a href={c.ig ? igUrl : c.web} target="_blank" rel="noopener noreferrer" className="soft flex h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 truncate rounded-full px-4 text-f14 font-semibold">
      {c.ig ? <><AtSign size={15} /> {c.ig} auf Instagram ↗</> : 'Website öffnen ↗'}
    </a>
  ) : null;
  const share = !owner && c.code ? <Press scale={0.94} onClick={() => shareClub(c, notify)} aria-label="Club teilen" className={`soft flex h-[46px] items-center justify-center gap-1.5 rounded-full px-4 text-f14 font-semibold ${link ? '' : 'flex-1'}`}><Share size={16} /> Teilen</Press> : null;
  const sub = [c.source === 'auto' ? c.pace : CLUB_CATS[c.cat], c.city, c.away != null ? fmtDist(c.away) : ''].filter(Boolean).join(' · ');
  return (
    <Sheet open={open} onClose={() => hub.open(null)} label={c.name} title={<span translate="no">{c.name}</span>} subtitle={sub} bodyClass="pb-[190px]"
      footer={(
        <div className="flex flex-col gap-2 px-4 pt-2">
          {gate && !owner && !isIn && <p className="flex items-center gap-2 rounded-[18px] bg-dunst px-3.5 py-2.5 text-f14 text-graphit"><Lock size={14} className="shrink-0 text-grau" /><span><span className="font-semibold">Türsteher</span> · {gateLabel(gate)}</span></p>}
          {primary}
          {(link || share) && <div className="flex gap-2">{link}{share}</div>}
          {owner ? (
            <button type="button" onClick={doDelete} className="tap h-[36px] text-f14 font-semibold text-rot">{del ? 'Wirklich löschen? Nochmal tippen' : 'Club löschen'}</button>
          ) : (isIn || isPending) ? (
            <button type="button" onClick={doLeave} disabled={busy} className="tap h-[36px] text-f14 font-semibold text-grau">{isPending ? 'Anfrage zurückziehen' : ext ? 'Austragen' : 'Austreten'}</button>
          ) : null}
        </div>
      )}>
      <div className="px-4 pb-4">
        <div className="relative h-[168px] overflow-hidden rounded-[26px] bg-linie">
          <Photo id={clubImg(c)} className="absolute inset-0" eager />
          <span className="glass-ph absolute left-3 top-3 flex h-[28px] items-center gap-1.5 rounded-full px-3 text-f12 font-semibold">
            {c.cat === 'race' && c.date ? <><Trophy size={13} /> {raceIn(c.date)}</> : <><S.icon size={13} /> {S.label}</>}
          </span>
          {(c.priv || c.mode === 'request') && <span className="glass-ph absolute right-3 top-3 flex h-[28px] items-center gap-1.5 rounded-full px-3 text-f12 font-semibold"><Lock size={12} /> {c.priv ? 'Privat' : 'Auf Anfrage'}</span>}
        </div>
        <AnimatePresence initial={false}>
          {ext && (banner || isIn) && (
            <motion.div key="reg" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.26, ease: EASE }} role="status"
              className="mt-4 rounded-[24px] bg-obsidian p-4 text-white">
              <p className="flex items-center gap-2 text-f16 font-semibold"><CircleCheck size={18} /> {official ? 'Letzter Schritt: offizielle Anmeldung' : `Du bist in ${APP_NAME} eingetragen`}</p>
              <p className="mt-1 text-f12 leading-snug text-white/70">{official ? `In ${APP_NAME} sehen alle, dass du dabei bist. Deinen Start- bzw. Kursplatz sicherst du direkt beim Veranstalter.` : 'Buchung, Preise und Zeiten direkt vor Ort beim Anbieter.'}</p>
              {official && <a href={official} target="_blank" rel="noopener noreferrer" className="mt-3 flex h-[48px] items-center justify-center rounded-full bg-white px-4 text-center text-f14 font-semibold text-obsidian">{officialLabel}</a>}
            </motion.div>
          )}
        </AnimatePresence>
        {c.desc && <p className="mt-4 px-1 text-f14 leading-relaxed text-graphit" translate="no">{c.desc}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <ClubFact icon={CalendarDays} label="Termin" value={wannText(c.schedule || '–')} sub={c.date ? raceIn(c.date) : ''} />
          <ClubFact icon={Route} label={c.cat === 'gym' ? 'Programm' : 'Distanz / Pace'} value={c.pace || 'Alle Level'} />
          <ClubFact icon={Euro} label="Kosten" value={c.price} sub={ext ? 'Richtwert – finaler Preis beim Veranstalter' : ''} />
          {c.perk && <ClubFact icon={Gift} label={`${APP_NAME}-Pass-Vorteil`} value={c.perk} sub="Mit deinem Pass beim Club einlösen" />}
          <ClubFact icon={MapPin} label="Treffpunkt" value={c.place || c.city || '–'} href={c.lat != null && c.lng != null ? appleMapsUrl(c.lat, c.lng, c.place || c.name) : ''} />
        </div>
        <div className="mt-5 flex items-center gap-3 px-1">
          {accepted.length > 0 && (
            <div className="flex shrink-0 -space-x-2">
              {accepted.slice(0, 5).map((x) => { const p = who(x.user); return <Avatar key={x.user} src={(p.photos || [])[0]} name={p.name || '?'} size={30} className="ring-2 ring-papier" />; })}
            </div>
          )}
          <p className="text-f14 leading-snug text-grau">{accepted.length ? `${int(accepted.length)} aus ${APP_NAME} ${ext ? 'sind dabei' : 'im Club'}` : `Noch niemand aus ${APP_NAME} dabei – sei die erste Person.`}</p>
        </div>
        {owner && (
          <div className="mt-6">
            <p className="mb-2 px-1 text-f12 font-semibold uppercase tracking-[0.04em] text-grau">Offene Anfragen ({pending.length})</p>
            {pending.length ? pending.map((x) => {
              const p = who(x.user);
              return (
                <div key={x.user} className="card mb-2 flex items-center gap-3 rounded-[20px] p-3">
                  <Avatar src={(p.photos || [])[0]} name={p.name || '?'} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-f16 font-semibold">{p.name || `${APP_NAME}-Mitglied`}</p>
                    {p.username && <p className="truncate text-f12 text-grau">@{p.username}</p>}
                  </div>
                  <Press scale={0.94} onClick={act(async () => { await hub.reject(c, x.user); notify('Anfrage abgelehnt', X); })} className="soft flex h-[34px] shrink-0 items-center rounded-full px-3 text-f14 font-semibold">Ablehnen</Press>
                  <Press scale={0.94} onClick={act(async () => { await hub.accept(c, x.user); fx.sync(); notify(`${p.name || 'Neues Mitglied'} ist jetzt dabei`, UserCheck); })} className="ink flex h-[34px] shrink-0 items-center rounded-full px-3 text-f14 font-semibold">Annehmen</Press>
                </div>
              );
            }) : <p className="px-1 text-f14 text-grau">Keine offenen Anfragen.</p>}
          </div>
        )}
      </div>
    </Sheet>
  );
}

const CLUB_KINDS = [{ id: 'run_club', label: 'Run Club' }, { id: 'race', label: 'Race / Event' }, { id: 'gym', label: 'Gym / Kurs' }, { id: 'community', label: 'Community' }];
const ClubSwitch = ({ title, sub, on, onChange, disabled = false }) => (
  <div className="flex items-center justify-between gap-3 border-b border-[rgba(17,17,19,.06)] px-4 py-3 last:border-b-0">
    <span className="min-w-0"><span className="block text-f16 font-semibold">{title}</span><span className="block text-f12 leading-snug text-grau">{sub}</span></span>
    <Switch on={on} onChange={onChange} label={title} disabled={disabled} />
  </div>
);
export function CreateClubSheet() {
  const { hub, home, origin, notify, training: tr, profile } = useApp();
  const blank = () => ({ gate: null, cat: 'run_club', name: '', sport: 'run', schedule: '', date: '', place: '', pace: '', price: t('Kostenlos'), perk: '', web: '', ig: '', desc: '', request: false, priv: false, external: false });
  const [f, setF] = useState(blank);
  const [err, setErr] = useState(null); const [shake, setShake] = useState(0); const [busy, setBusy] = useState(false);
  useEffect(() => { if (hub.creating) { setF(blank()); setErr(null); } }, [hub.creating]);
  const set = (p) => { setF((x) => ({ ...x, ...p })); setErr(null); };
  const web = f.web.trim(); const webOk = !web || safeUrl(web);
  const canExt = !!web && webOk && !f.request && !f.priv;
  const fail = (k, t) => { setErr({ k, t }); setShake((n) => n + 1); };
  const e = (k) => (err && err.k === k ? err.t : null);
  const sh = (k) => (err && err.k === k ? shake : 0);
  const label = 'mb-2 px-1 text-f12 font-semibold uppercase tracking-[0.04em] text-grau';
  const submit = async () => {
    if (busy) return;
    const name = f.name.trim().replace(/\s+/g, ' '); const ig = f.ig.trim().replace(/^@/, '');
    if (name.length < 2) { fail('name', 'Gib deinem Club einen Namen.'); return; }
    if (!webOk) { fail('web', 'Nur sichere Links mit https:// sind erlaubt.'); return; }
    if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) { fail('ig', 'Nur Buchstaben, Zahlen, Punkt und Unterstrich.'); return; }
    let date = null;
    if (f.cat === 'race') {
      date = f.date ? new Date(`${f.date}T09:00:00`).getTime() : NaN;
      if (!Number.isFinite(date) || date < startOfDay(Date.now()).getTime()) { fail('date', 'Wähle ein Datum in der Zukunft.'); return; }
    }
    const at = origin.pos || home;
    setBusy(true);
    try {
      const c = await hub.create({
        name, cat: f.cat, sport: f.sport, desc: (f.desc.trim().slice(0, f.gate ? 560 : 600) + (f.gate ? `${f.desc.trim() ? '\n\n' : ''}Türsteher: ${gateLabel(f.gate)}` : '')).slice(0, 600),
        schedule: (date ? new Date(date).toLocaleDateString(loc(), { day: '2-digit', month: '2-digit', year: 'numeric' }) : f.schedule.trim()).slice(0, 120), date,
        pace: f.pace.trim().slice(0, 120), price: f.price.trim().slice(0, 60) || 'Kostenlos', mode: f.priv || f.request ? 'request' : f.external && canExt ? 'external' : 'open',
        perk: String(f.perk || '').trim().slice(0, 80), place: f.place.trim().slice(0, 120), city: clubStr(home.city, 80), lat: Math.round(at.lat * 100) / 100, lng: Math.round(at.lng * 100) / 100, ig, web, priv: f.priv,
      });
      hub.setCreating(false); fx.sync(); notify('Club erstellt', CircleCheck);
      if (c) setTimeout(() => hub.open(c.id), 340);
    } catch { /* Hinweis kam per notify */ } finally { setBusy(false); }
  };
  return (
    <Sheet open={hub.creating} onClose={() => hub.setCreating(false)} title="Club gründen" subtitle="Offen, auf Anfrage oder privat per Link" bodyClass="pb-[120px]"
      footer={<div className="px-4 pt-2"><Press onClick={submit} disabled={busy} className="ink flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Plus size={18} /> Club erstellen</>}</Press></div>}>
      <div className="flex flex-col gap-4 px-4 pb-4">
        <div>
          <p className={label}>Kategorie</p>
          <div className="flex flex-wrap gap-2">{CLUB_KINDS.map((k) => <Chip key={k.id} small active={f.cat === k.id} onClick={() => set({ cat: k.id })}>{k.label}</Chip>)}</div>
        </div>
        <Field label="Name" value={f.name} onChange={(ev) => set({ name: ev.target.value.slice(0, 60) })} error={e('name')} shake={sh('name')} placeholder="z. B. Nordbahntrasse Morning Run" />
        <div>
          <p className={label}>Sportart</p>
          <div className="flex flex-wrap gap-2">{SPORT_KEYS.map((k) => <Chip key={k} small active={f.sport === k} icon={SPORTS[k].icon} onClick={() => set({ sport: k })}>{SPORTS[k].short}</Chip>)}</div>
        </div>
        {f.cat === 'race'
          ? <Field label="Datum" type="date" value={f.date} onChange={(ev) => set({ date: ev.target.value })} error={e('date')} shake={sh('date')} />
          : <Field label="Rhythmus" value={f.schedule} onChange={(ev) => set({ schedule: ev.target.value.slice(0, 60) })} placeholder="z. B. Do · 18:30" />}
        <Field label="Treffpunkt" value={f.place} onChange={(ev) => set({ place: ev.target.value.slice(0, 80) })} placeholder="z. B. Mirker Bahnhof" />
        <div className="flex gap-3">
          <Field className="min-w-0 flex-1" label="Pace / Distanz" value={f.pace} onChange={(ev) => set({ pace: ev.target.value.slice(0, 40) })} placeholder="6 km · 6:00 /km" />
          <Field className="min-w-0 flex-1" label="Kosten" value={f.price} onChange={(ev) => set({ price: ev.target.value.slice(0, 40) })} placeholder="Kostenlos" />
        </div>
        <Field label={`Vorteil für ${APP_NAME}-Pass (optional)`} value={f.perk || ''} onChange={(ev) => set({ perk: ev.target.value.slice(0, 80) })} placeholder="z. B. 10 % auf den Monatsbeitrag" />
        <Field label="Anmelde-Website (optional)" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" value={f.web} onChange={(ev) => set({ web: ev.target.value.slice(0, 300) })} placeholder="https://…" error={e('web')} shake={sh('web')} />
        <Field label="Instagram (optional)" left="@" autoCapitalize="none" autoCorrect="off" value={f.ig} onChange={(ev) => set({ ig: ev.target.value.replace(/^@/, '').slice(0, 30) })} placeholder="deinclub" error={e('ig')} shake={sh('ig')} />
        <Field as="textarea" rows={3} label="Beschreibung" value={f.desc} onChange={(ev) => set({ desc: ev.target.value.slice(0, 600) })} placeholder="Worum geht's, wer ist willkommen?" />
        <div className="card overflow-hidden rounded-[22px]">
          <ClubSwitch title="Beitritt nur auf Anfrage" sub="Du nimmst Anfragen an oder lehnst sie ab" on={f.request || f.priv} disabled={f.priv} onChange={(v) => set({ request: v })} />
          <ClubSwitch title="Privat (nur per Einladungslink)" sub="Nicht in der Liste sichtbar – Beitritt per Link und Freigabe" on={f.priv} onChange={(v) => set({ priv: v })} />
          {canExt && <ClubSwitch title="Anmeldung über die Website" sub="„Teilnehmen & Anmelden“ führt zur offiziellen Anmeldung" on={f.external} onChange={(v) => set({ external: v })} />}
        </div>
        <div className="card rounded-[22px] p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0"><span className="block text-f16 font-semibold">Türsteher aktivieren</span><span className="block text-f12 leading-snug text-grau">Eintrittsbedingung · geprüft mit echten Trainingsdaten</span></span>
            <Switch on={!!f.gate} onChange={(v) => set({ gate: v ? { type: 'km', value: 20 } : null })} label="Türsteher aktivieren" />
          </div>
          {f.gate && (
            <>
              <Segmented className="mt-3" value={f.gate.type} onChange={(t) => set({ gate: { type: t, value: GATE_PRESETS[t][1] } })} label="Eintrittsbedingung" options={GATE_TYPES} />
              <div className="mt-2 flex flex-wrap gap-1.5">{GATE_PRESETS[f.gate.type].map((v) => <Chip key={v} small active={f.gate.value === v} onClick={() => set({ gate: { ...f.gate, value: v } })}>{gatePreset({ type: f.gate.type, value: v })}</Chip>)}</div>
              <Press onClick={() => Scenes.play({ type: 'gate', club: f.name.trim() || 'Dein Club', ...gateCheck(f.gate, tr, profile) })} className="soft mt-3 flex h-[42px] w-full items-center justify-center gap-2 rounded-full text-f14 font-semibold"><Lock size={15} /> Türsteher an mir testen</Press>
            </>
          )}
        </div>
      </div>
    </Sheet>
  );
}

/* Club-Türsteher: Eintrittsbedingung im Beschreibungstext („Türsteher: …“) – keine DB-Migration nötig */
const GATE_TYPES = [{ value: 'km', label: 'Wochen-km' }, { value: 'pace', label: 'Pace-Limit' }];
const GATE_PRESETS = { km: [10, 20, 30], pace: [360, 330, 300] };
const GATE_RE = /Türsteher:\s*(?:mind\.\s*(\d{1,3})\s*km\/Woche|Pace unter (\d{1,2}):([0-5]\d)\s*\/km|mind\.\s*Rang\s+(Silber|Gold|Apex))/i;
function clubGate(desc) {
  const m = GATE_RE.exec(String(desc || '')); if (!m) return null;
  if (m[1]) return { type: 'km', value: clamp(+m[1], 1, 500) };
  if (m[2]) return { type: 'pace', value: +m[2] * 60 + +m[3] };
  return null; // früherer Mindest-Rang: gibt es nicht mehr
}
const gatePreset = (g) => (g.type === 'km' ? `${g.value} km` : `unter ${paceStr(g.value)}`);
const gateLabel = (g) => (g.type === 'km' ? `mind. ${g.value} km/Woche` : `Pace unter ${paceStr(g.value)} /km`);
/** Prüft echte Daten: Wochen-km (7 Tage), Ø-Pace aus Läufen (14 Tage) */
function gateCheck(g, tr, profile) {
  if (!g) return { ok: true, progress: 1, line: '', meta: '' };
  if (g.type === 'km') {
    const have = Math.max(0, num0(tr && tr.weekKm));
    return { ok: have >= g.value, progress: clamp(have / g.value, 0, 1), line: `Heute nicht. Dir fehlen noch ${de(Math.max(0.1, g.value - have))} km diese Woche.`, meta: `${de(have)} von ${g.value} km · letzte 7 Tage` };
  }
  const have = tr && tr.hasPace ? num0(tr.avgPace) : 0;
  return { ok: have > 0 && have <= g.value, progress: have > 0 ? clamp(g.value / have, 0, 1) : 0, line: `Erst unter ${paceStr(g.value)}er Pace.`, meta: have > 0 ? `Dein Schnitt: ${paceStr(have)} /km · 14 Tage` : 'Noch kein Lauf mit Pace in den letzten 14 Tagen' };
}
