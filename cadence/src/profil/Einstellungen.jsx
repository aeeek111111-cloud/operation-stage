/* Eigenes Profil bearbeiten, Schalter, Konto, Rechtliches */
import { loc, sprache, t } from '../lib/i18n.js';
import { useState, useEffect, useRef, useMemo, memo } from 'react';
import { kiAn, setzeKi } from '../lib/kiCoach.js';
import { motion, AnimatePresence } from 'framer-motion';
import qrcode from 'qrcode-generator';

import { Analytics, EV } from '../../analytics.js';
import { BRAND } from '../../brand.js';
import {
  Users, Watch, Plus, Check, X, ChevronRight, ChevronDown, MapPin, LocateFixed, Activity, Lock, ShieldCheck, Eye, LogOut, 
  ArrowLeftRight, Volume2, Camera, Trash2, Loader2, CircleCheck, UserPlus, Share, AtSign, FileText, Timer, Heart, Swords,
  Sparkles, BookOpen, Languages, UserRound, Dumbbell, Flag, Ban, Info, Bell, MessageSquare,
} from 'lucide-react';
import { APP_NAME, IS_NATIVE, EASE, spring, SPORTS, SPORT_KEYS, copyText, appUrl, grund, kurz } from '../core/basis.jsx';
import { SoundEngine, fx } from '../core/fx.js';
import { Geo } from '../core/geo.js';
import { PROMPTS, USERNAME_RE, ds } from '../core/backend.js';
import { ph, C, useApp, Press, Photo, Avatar, Switch, Segmented, Chip, LiveDot, Field, Skeleton, Sheet, Wordmark } from '../ui/kit.jsx';
import { SprachWahl } from '../ui/SprachWahl.jsx';
import { WortWahl } from '../ui/WortWahl.jsx';
import { wortVon } from '../takt/einheiten.ts';
import { calcPhysiology, BODY_FOCI } from '../training/analyse.js';
import { fokusWerte } from '../lib/kalorien.js';
import { LEGAL } from './recht.js';
import { OrcaBild, OrcaWort } from '../orca/Orca.jsx';
import { erinnerung } from '../core/erinnerung.js';
import { schritt } from '../core/melder.js';
import { FeedbackSheet } from './Feedback.jsx';
import { passwortFehler } from '../lib/passwort.js';
import { Macher } from '../ui/Macher.jsx';


/* ────────────────────────────────────────────────────────────────────────────
   5 · BROWSER-DIENSTE: Bilder, Kalender, Zwischenablage, Passwörter
   ──────────────────────────────────────────────────────────────────────────── */
/** Foto clientseitig auf max. 600 px verkleinern (JPEG), damit localStorage nie überläuft. */
async function compressImage(file, max = 600, quality = 0.8, byWidth = false) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('type');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('decode')); i.src = url; });
    const s = Math.min(1, max / Math.max(1, byWidth ? img.naturalWidth : Math.max(img.naturalWidth, img.naturalHeight)));
    const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', quality);
  } finally { URL.revokeObjectURL(url); }
}
/** Alter in vollen Jahren aus „2001-03-12“, sonst leer */
export const alterAus = (b) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(b || ''); if (!m) return ''; const d = new Date(); const a = d.getFullYear() - m[1] - (d.getMonth() + 1 < +m[2] || (d.getMonth() + 1 === +m[2] && d.getDate() < +m[3]) ? 1 : 0); return a >= 0 && a < 120 ? String(a) : ''; };
const tagText = (b) => { const [y, m, d] = b.split('-'); return `${d}.${m}.${y}`; };
export function Geburtstag({ value, onChange, error, shake }) {
  const a = alterAus(value); const max = new Date(); max.setFullYear(max.getFullYear() - 18); const iso = `${max.getFullYear()}-${String(max.getMonth() + 1).padStart(2, '0')}-${String(max.getDate()).padStart(2, '0')}`;
  return <Field label="Geburtstag" type="date" min="1928-01-01" max={iso} value={value} onChange={(e) => onChange(e.target.value)} error={error} shake={shake} autoComplete="bday" hint={a && Number(a) >= 18 ? `Du bist ${a}. Andere sehen nur dein Alter.` : 'Andere sehen nur dein Alter. Nur einmal wählbar.'} />;
}
/** Kontakt nur über die Support-Mail aus brand.js. Ist sie noch leer, steht dort auch kein Versprechen. */
const hilfe = (satz) => (BRAND.SUPPORT_EMAIL ? `${satz} Falsch? Schreib an ${BRAND.SUPPORT_EMAIL}` : satz);
/** In den Einstellungen: einmal eintragen, danach steht er fest und das Alter zählt von selbst weiter */
function GeburtstagFest() {
  const { profile, setProfile } = useApp(); const [b, setB] = useState(''); const [ja, setJa] = useState(false); const a = Number(alterAus(b));
  if (profile.born) return <div><span className="mb-1.5 block text-f12 font-semibold uppercase tracking-[0.04em] text-grau">Geburtstag</span><div className="field flex items-center justify-between"><span className="tnum">{tagText(profile.born)}</span><Lock size={15} className="text-grau" /></div><p className="mt-1.5 text-f12 text-grau">{hilfe('Einmal festgelegt.')}</p></div>;
  return <div><Geburtstag value={b} onChange={(v) => { setB(v); setJa(false); }} error={b && !(a >= 18 && a <= 99) ? `${APP_NAME} ist ab 18 Jahren.` : ''} />
    {a >= 18 && a <= 99 && <Press onClick={() => { if (!ja) { setJa(true); return; } fx.sync(); setProfile({ born: b, age: String(a) }); }} className="ink rauch mt-2.5 h-[48px] w-full rounded-full text-f16 font-semibold">{ja ? 'Ja, für immer so' : `${tagText(b)} festlegen`}</Press>}</div>;
}
/** Wen du blockiert hast, und der Weg zurück */
function BlockierteSheet({ open, onClose }) {
  const { uid, unblockUser } = useApp(); const [l, setL] = useState(null); const [busy, setBusy] = useState('');
  useEffect(() => { if (!open) return undefined; let aus = false; setL(null); ds.listBlocks(uid).then((x) => { if (!aus) setL(x); }).catch(() => { if (!aus) setL(false); }); return () => { aus = true; }; }, [open, uid]);
  return (
    <Sheet open={open} onClose={onClose} size="auto" title="Blockiert"><div className="px-5 pb-6 pt-1" data-blockiert="">
      {l === null && <div className="flex h-[120px] items-center justify-center"><Loader2 size={22} className="spin text-grau" /></div>}
      {l === false && <p className="py-10 text-center text-f16 text-grau">Keine Verbindung.</p>}
      {l && !l.length && <p className="py-10 text-center text-f16 text-grau">Du hast niemanden blockiert.</p>}
      {l && <ul>{l.map((p) => <li key={p.id} className="flex min-h-[66px] items-center gap-3 border-t hair first:border-t-0"><Avatar src={/^https:/.test(p.foto || '') ? p.foto : null} name={p.name || '?'} size={42} /><span className="min-w-0 flex-1"><span className="block truncate text-f16 font-medium" translate={p.name ? 'no' : undefined}>{p.name || 'Unbekannt'}</span>{p.username && <span className="block truncate text-f12 text-grau" translate="no">@{p.username}</span>}</span>
        <Press disabled={!!busy} onClick={async () => { setBusy(p.id); if (await unblockUser(p)) setL((x) => x.filter((y) => y.id !== p.id)); setBusy(''); }} className="soft h-[40px] shrink-0 rounded-full px-4 text-f14 font-semibold">{busy === p.id ? <Loader2 size={16} className="spin" /> : 'Freigeben'}</Press></li>)}</ul>}
      {l && l.length > 0 && <p className="mt-3 text-f12 leading-snug text-grau">Freunde seid ihr danach nicht automatisch wieder. Schick eine neue Anfrage.</p>}
    </div></Sheet>
  );
}
function PasswortSheet({ open, onClose }) {
  const { notify } = useApp(); const [alt, setAlt] = useState(''); const [neu, setNeu] = useState(''); const [err, setErr] = useState({}); const [n, setN] = useState(0); const [busy, setBusy] = useState(false); useEffect(() => { if (open) { setAlt(''); setNeu(''); setErr({}); } }, [open]);
  const los = async (e) => {
    e.preventDefault(); if (busy) return; const f = (x) => { setErr(x); setN((k) => k + 1); }; if (!alt) { f({ alt: 'Bitte gib dein Passwort ein.' }); return; } const schwach = passwortFehler(neu); if (schwach) { f({ neu: schwach }); return; }
    setBusy(true); try { await ds.changePassword(alt, neu); notify('Passwort geändert', CircleCheck); onClose(); } catch (x) { f(x && x.code === 'credentials' ? { alt: 'Passwort stimmt nicht.' } : { neu: x && x.code === 'network' ? 'Keine Verbindung.' : 'Das hat gerade nicht geklappt.' }); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} size="auto" title="Passwort ändern"><form onSubmit={los} className="flex flex-col gap-4 px-5 pb-4 pt-2">
      <Field label="Jetziges Passwort" type="password" autoComplete="current-password" value={alt} onChange={(e) => { setAlt(e.target.value); setErr({}); }} error={err.alt} shake={err.alt ? n : 0} />
      <Field label="Neues Passwort" type="password" autoComplete="new-password" value={neu} onChange={(e) => { setNeu(e.target.value); setErr({}); }} error={err.neu} shake={err.neu ? n : 0} hint="Mindestens 8 Zeichen, davon eine Zahl." />
      <Press type="submit" disabled={busy} className="ink rauch flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Speichern'}</Press>
    </form></Sheet>
  );
}
export const cleanUsername = (s) => String(s || '').toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '').slice(0, 20);
export const AppleLogo = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 17 20" fill={color} aria-hidden="true">
    <path d="M14.06 10.62c-.02-2.35 1.92-3.48 2.01-3.54-1.1-1.6-2.8-1.82-3.4-1.85-1.45-.15-2.82.85-3.56.85-.73 0-1.86-.83-3.06-.81-1.58.02-3.03.92-3.84 2.33-1.64 2.84-.42 7.04 1.18 9.34.78 1.13 1.71 2.4 2.93 2.35 1.18-.05 1.62-.76 3.04-.76 1.42 0 1.82.76 3.06.74 1.27-.02 2.07-1.15 2.84-2.28.9-1.31 1.27-2.58 1.29-2.65-.03-.01-2.47-.95-2.49-3.75ZM11.72 3.72c.65-.79 1.09-1.88.97-2.97-.94.04-2.07.62-2.74 1.41-.6.7-1.13 1.81-.99 2.88 1.05.08 2.12-.53 2.76-1.32Z" />
  </svg>
);

/** Akt 4 / Wizard-Schritt 5: Sichtbarkeit */
const MODES = [
  { id: 'sport', title: 'Nur Sport', sub: 'Events, Clubs und Freunde.', icon: Users },
  { id: 'dating', title: 'Sport und Date', sub: 'Eigener Bereich neben Freunde. Öffnet sich nach deinem ersten Workout.', icon: Heart },
];
export function ModePicker({ value, onChange }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Sichtbarkeit">
        {MODES.map((m) => {
          const on = value === m.id;
          return (
            <Press key={m.id} scale={0.97} role="radio" aria-checked={on} onClick={() => { if (!on) { fx.tick(); onChange(m.id); } }}
              style={on ? { boxShadow: '0 0 0 2px #111113, 0 18px 40px -18px rgba(17,17,19,.45)' } : undefined} className="card rim relative flex min-h-[176px] flex-col rounded-[28px] p-4 text-left transition-shadow duration-300">
              <span className={`flex h-[44px] w-[44px] items-center justify-center rounded-full transition-colors duration-300 ${on ? 'bg-obsidian text-white' : 'bg-dunst text-obsidian'}`}><m.icon size={21} /></span>
              <span className="mt-auto pt-4 text-f16 font-semibold leading-[1.15] tracking-[-0.02em]">{m.title}</span>
              <span className="mt-1.5 text-f12 leading-snug text-grau">{m.sub}</span>
              <AnimatePresence>
                {on && (
                  <motion.span key="c" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring}
                    className="absolute right-3.5 top-3.5 flex h-[24px] w-[24px] items-center justify-center rounded-full bg-obsidian text-white"><Check size={13} className="bold" /></motion.span>
                )}
              </AnimatePresence>
            </Press>
          );
        })}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   17 · PROFIL-ASSISTENT (5 Schritte) — Basics · Sport & Rhythmus · Prompts · Watch · Sichtbarkeit
   ──────────────────────────────────────────────────────────────────────────── */

function PhotoPicker({ photos, onChange, notify, max = 3, pflicht = false }) {
  const { uid } = useApp() || {};
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const onFile = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      const url = await uploadProfilePhoto(f, uid); // Canvas: max. 900 px Breite, JPEG 0.82 → Bucket „avatars“/<uid>/
      onChange([...photos, url].slice(0, max));
    } catch (x) { notify(photoErr(x), Camera); }
    finally { setBusy(false); }
  };
  const last = pflicht && photos.length <= 1;
  const drop = (i) => {
    if (last) { notify('Für Date brauchst du ein Foto. Lade erst ein neues hoch', Camera); return; }
    const src = photos[i]; onChange(photos.filter((_, j) => j !== i)); if (ds.cloud) ds.removePhoto(uid, src).catch(() => {});
  };
  const slot = (i, big) => {
    const src = photos[i];
    const cls = `relative overflow-hidden rounded-[22px] ${big ? 'row-span-2' : ''}`;
    if (src) {
      return (
        <div key={i} className={`${cls} bg-dunst`}>
          <Photo id={src} className="absolute inset-0" eager />
          {i > 0 && <button type="button" onClick={() => onChange([src, ...photos.filter((_, j) => j !== i)])} className="glass-ph tap absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-f12 font-semibold">Als Hauptfoto</button>}
          {i === 0 && <span className="glass-ph absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-f12 font-semibold">Hauptfoto</span>}
          <button type="button" aria-label={last ? 'Letztes Foto, für Date nötig' : 'Foto entfernen'} aria-disabled={last} onClick={() => drop(i)} className={`glass-ph tap absolute right-2 top-2 flex h-[30px] w-[30px] items-center justify-center rounded-full ${last ? 'opacity-40' : ''}`}><X size={15} /></button>
        </div>
      );
    }
    const first = i === photos.length;
    if (busy && first) {
      return (
        <div key={i} className={cls} role="status">
          <Skeleton className="absolute inset-0" />
          <span className="absolute inset-0 flex items-center justify-center text-f12 font-medium text-grau">{big ? 'Wird optimiert …' : ''}</span>
        </div>
      );
    }
    return (
      <button key={i} type="button" onClick={() => input.current && input.current.click()} disabled={busy || !first}
        className={`${cls} tap flex flex-col items-center justify-center gap-1.5 border-[1.5px] border-dashed border-[rgba(17,17,19,.16)] bg-white/50 text-grau ${first ? '' : 'opacity-60'}`}
        aria-label="Foto hinzufügen">
        {big ? <Camera size={26} /> : <Plus size={20} />}
        {big && <span className="text-f12 font-medium">Foto hinzufügen</span>}
      </button>
    );
  };
  return (
    <div>
      <div className="grid h-[236px] grid-cols-[1.45fr_1fr] grid-rows-2 gap-2.5">{[0, 1, 2].map((i) => slot(i, i === 0))}</div>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <p className="mt-2 text-f12 text-grau">{photos.length ? 'Das Hauptfoto sehen alle.' : 'Mit Foto finden dich andere leichter.'}</p>
    </div>
  );
}

export function CityField({ city, onPick, error, shake, notify }) {
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState(city || '');
  useEffect(() => setQ(city || ''), [city]);
  const sugg = useMemo(() => (q && !Geo.findCity(q) ? Geo.suggest(q).slice(0, 3) : []), [q]);
  const locate = async () => {
    setBusy(true);
    try {
      const pos = await Geo.locate(6000);
      let name = await Geo.reverse(pos.lat, pos.lng);
      if (!name) { const n = Geo.nearestCity(pos.lat, pos.lng); name = n && n.d < 35 ? n.name : 'Mein Standort'; }
      onPick({ city: name, coords: { lat: pos.lat, lng: pos.lng } });
      notify(`Standort übernommen: ${name}`, MapPin);
    } catch { notify('Kein Standort. Bitte Stadt eingeben', MapPin); }
    finally { setBusy(false); }
  };
  return (
    <div data-gruppe="">
      <Field label="Wohnort" value={q} placeholder="z. B. Hamburg" autoComplete="address-level2" error={error} shake={shake}
        onChange={(e) => { setQ(e.target.value); const c = Geo.findCity(e.target.value); onPick({ city: e.target.value, coords: c ? { lat: c.lat, lng: c.lng } : null }); }}
        right={<button type="button" onClick={locate} disabled={busy} aria-label="Aktuellen Standort verwenden" className="tap flex h-[40px] w-[40px] items-center justify-center rounded-full bg-dunst text-obsidian">{busy ? <Loader2 size={17} className="spin" /> : <LocateFixed size={18} />}</button>} />
      {sugg.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {sugg.map((s) => <Chip key={s.name} small icon={MapPin} onClick={() => { setQ(s.name); onPick({ city: s.name, coords: { lat: s.lat, lng: s.lng } }); }}>{s.name}</Chip>)}
        </div>
      )}
    </div>
  );
}

export function SportWahl({ p, set }) {
  const toggle = (k) => set({ sports: p.sports.includes(k) ? p.sports.filter((s) => s !== k) : [...p.sports, k] });
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Sportarten">
      {SPORT_KEYS.map((k) => <Chip key={k} active={p.sports.includes(k)} icon={SPORTS[k].icon} onClick={() => toggle(k)}>{SPORTS[k].label}</Chip>)}
    </div>
  );
}

export function PromptEditor({ value, onChange, idx, exclude, error }) {
  const options = PROMPTS.filter((p) => !p.dating && p.q !== exclude);
  return (
    <div className="card rounded-[24px] p-3.5">
      <div className="relative rounded-[14px] bg-dunst focus-within:ring-2 focus-within:ring-[rgba(17,17,19,.18)]">
        <p aria-hidden="true" className="min-h-[42px] py-[11px] pl-3.5 pr-9 text-f14 font-semibold leading-[1.35]">{value.q}</p>
        <select value={value.q} onChange={(e) => onChange({ ...value, q: e.target.value })} aria-label={`Prompt ${idx + 1} auswählen`}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-[14px] opacity-0">
          {options.map((p) => <option key={p.q} value={p.q}>{p.q}</option>)}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-nebel" />
      </div>
      <textarea value={value.a} onChange={(e) => onChange({ ...value, a: kurz(e.target.value, 140) })} rows={3} maxLength={140} aria-label={`Antwort auf: ${value.q}`}
        placeholder="Deine Antwort …" className={`serif mt-2.5 w-full resize-none bg-transparent text-f18 leading-[1.15] outline-none ${error ? 'placeholder:text-rot/60' : ''}`} />
      <div className="flex justify-between text-f12 text-grau"><span>Für alle sichtbar</span><span className="tnum">{value.a.length}/140</span></div>
    </div>
  );
}
/** @username mit Live-Verfügbarkeitsprüfung (debounced) gegen die Profile. */
export function UsernameField({ value, onChange, uid, onStatus, error, shake, current = '' }) {
  const [st, setSt] = useState('idle');
  const cb = useRef(onStatus); cb.current = onStatus;
  useEffect(() => {
    let off = false;
    const set = (s) => { if (!off) { setSt(s); if (cb.current) cb.current(s); } };
    const v = value || '';
    if (!v) { set('idle'); return undefined; }
    if (!USERNAME_RE.test(v)) { set(v.length < 3 ? 'short' : 'invalid'); return undefined; }
    if (current && v === current) { set('own'); return undefined; }
    set('checking');
    const t = setTimeout(() => { ds.usernameFree(uid, v).then((free) => set(free ? 'free' : 'taken')).catch(() => set('error')); }, 350);
    return () => { off = true; clearTimeout(t); };
  }, [value, uid, current]);
  const hint = { own: 'Dein aktueller Benutzername', free: `@${value} ist frei`, taken: `@${value} ist bereits vergeben`, short: 'Mindestens 3 Zeichen', invalid: 'Nur a–z, 0–9, Punkt und Unterstrich', checking: 'Verfügbarkeit wird geprüft …', error: 'Verfügbarkeit gerade nicht prüfbar' }[st];
  return (
    <div>
      <Field label="Benutzername" value={value} left="@" placeholder="dein.name" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username"
        onChange={(e) => onChange(cleanUsername(e.target.value))} error={error} shake={shake}
        right={<span className="flex h-[40px] w-[40px] items-center justify-center">{st === 'checking' ? <Loader2 size={16} className="spin text-nebel" /> : st === 'free' || st === 'own' ? <CircleCheck size={19} className="text-obsidian" /> : st === 'taken' ? <X size={18} className="text-rot" /> : null}</span>} />
      {!error && hint && <p aria-live="polite" className={`mt-1.5 text-f12 font-medium ${st === 'free' ? 'text-obsidian' : st === 'taken' ? 'text-rot' : 'text-grau'}`}>{hint}</p>}
    </div>
  );
}

export const QR = memo(function QR({ text, size = 172, label = 'QR-Code für den Check-in' }) {
  const q = useMemo(() => {
    const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
    const n = qr.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { n, d };
  }, [text]);
  return (
    <svg viewBox={`-2 -2 ${q.n + 4} ${q.n + 4}`} width={size} height={size} shapeRendering="crispEdges" role="img" aria-label={label}>
      <rect x="-2" y="-2" width={q.n + 4} height={q.n + 4} fill="#fff" /><path d={q.d} fill={C.ink} />
    </svg>
  );
});

/* ────────────────────────────────────────────────────────────────────────────
   22b · SOCIAL — Freunde finden (@username), Freundes-Pass, Melden & Blockieren, AGB & Datenschutz
   ──────────────────────────────────────────────────────────────────────────── */
const profileLink = (username) => `${appUrl()}?add=${encodeURIComponent(username)}`;
/** Eigenes Profil teilen: iOS-Teilen-Dialog, sonst Link in die Zwischenablage. */
export async function shareProfile(profile, notify) {
  if (!profile.username) { notify('Lege zuerst deinen @Benutzernamen fest', AtSign); return; }
  const url = profileLink(profile.username);
  const text = t(`Trainier mit mir auf ${APP_NAME}: @${profile.username}`);
  if (navigator.share) {
    try { await navigator.share({ title: APP_NAME, text, url }); Analytics.track(EV.PROFILE_LINK_SHARED, { via: 'share' }); schritt('einladung'); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const copied = await copyText(`${text} ${url}`);
  if (copied) { Analytics.track(EV.PROFILE_LINK_SHARED, { via: 'copy' }); schritt('einladung'); }
  notify(copied ? 'Profil-Link kopiert' : 'Teilen ist hier nicht möglich', Share);
}

/** Freundes-Pass: QR-Code zum schnellen Adden (öffnet die App mit ?add=@username). */
export function AddPass({ profile }) {
  return (
    <div className="overflow-hidden rounded-[26px] bg-white shadow-[0_1px_2px_rgba(17,17,19,.08),0_24px_50px_-20px_rgba(17,17,19,.35)]">
      <div className="relative overflow-hidden bg-obsidian px-5 pb-4 pt-4 text-white">
        <div aria-hidden className="absolute -right-10 -top-16 h-[180px] w-[180px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(228,228,233,.28), rgba(228,228,233,0) 70%)' }} />
        <div className="relative flex items-center justify-between">
          <Wordmark height={12} color="#fff" />
          <span className="text-f12 font-semibold uppercase tracking-[0.14em] text-white/60">Freundes-Pass</span>
        </div>
        <div className="relative mt-4 flex items-center gap-3">
          <Avatar src={profile.photos[0]} name={profile.name} size={46} />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-f18 font-semibold">{profile.name || 'Du'}</p>
            <p className="truncate text-f14 text-white/65">@{profile.username}</p>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-center px-5 pb-5 pt-4">
        <QR text={profileLink(profile.username)} size={160} label={`QR-Code, um @${profile.username} auf ${APP_NAME} hinzuzufügen`} />
        <span className="mt-2.5 text-center text-f12 text-grau">Mit der iPhone-Kamera scannen, um dich hinzuzufügen</span>
      </div>
    </div>
  );
}
export function LegalSheet({ doc, onClose }) {
  const last = useRef(doc); if (doc) last.current = doc; const d = LEGAL[doc || last.current];
  return (
    <Sheet open={!!doc} onClose={onClose} title={d ? d.title : ''} subtitle={d ? d.subtitle : undefined}>
      {d && (
        <div className="px-5 pb-2">
          {sprache() !== 'de' && <p className="mb-4 rounded-[14px] bg-dunst px-3.5 py-2.5 text-f12 text-grau">Übersetzung. Maßgeblich ist die deutsche Fassung.</p>}
          {d.sections.map(([h, text], i) => (
            <section key={h} className={i ? 'mt-5' : 'mt-1'}>
              <h3 className="text-f16 font-semibold tracking-[-0.01em]"><span className="tnum text-grau">{i + 1}.</span> {h}</h3>
              <p className="mt-1.5 text-f14 leading-relaxed text-graphit">{text}</p>
            </section>
          ))}
        </div>
      )}
    </Sheet>
  );
}
function KiCoachRow() {
  const [an, setAn] = useState(kiAn);
  return <SettingRow icon={Sparkles} title="KI für Coach und Import" sub="Auswertung durch KI, ohne deinen Namen" right={<Switch on={an} label="KI für Coach und Import" onChange={(v) => { setzeKi(v); setAn(v); }} />} />;
}
/** Körperdaten (privat, nur Berechnungen) – live mit Tagesziel, Eiweiß und Puls je nach Fokus */
const FOKUS_SATZ = { endurance: 'Lang und ruhig. Du kannst dabei noch reden.', strength: 'Etwas mehr essen, viel Eiweiß. Der Puls gilt fürs Aufwärmen.', hybrid: 'Kraft und Laufen zusammen. Zügig, aber nicht am Limit.', definition: 'Etwas weniger essen, viel Eiweiß. So bleiben die Muskeln.' };
function BodyDataForm({ p, set }) {
  const b = p && p.body && typeof p.body === 'object' ? p.body : {};
  const put = (patch) => set({ body: { ...b, ...patch } });
  const ph = calcPhysiology({ ...b, age: p && p.age }); const fokus = FOKUS_SATZ[b.goal_focus] ? b.goal_focus : 'hybrid'; const F = fokusWerte(ph, fokus); const zahl = (v) => (v ? v.toLocaleString(loc()) : '–');
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-start gap-1.5 rounded-[16px] bg-dunst px-3 py-2.5 text-f12 leading-snug text-grau"><Lock size={13} className="mt-[2px] shrink-0" /> Bleibt privat. Wird nie öffentlich im Profil angezeigt, nur für Kalorien, Belastung & Zonen genutzt.</p>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Größe (cm)" inputMode="numeric" value={b.height_cm || ''} placeholder="z. B. 178" onChange={(e) => put({ height_cm: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
        <Field label="Gewicht (kg)" inputMode="decimal" value={b.weight_kg || ''} placeholder="z. B. 74" onChange={(e) => put({ weight_kg: e.target.value.replace(',', '.').replace(/[^\d.]/g, '').slice(0, 5) })} />
      </div>
      <Field label="Ruhepuls (optional, bpm)" inputMode="numeric" value={b.resting_hr || ''} placeholder="z. B. 58" onChange={(e) => put({ resting_hr: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
      <div>
        <p className="mb-2 mt-1 text-f12 font-semibold uppercase tracking-[0.04em] text-grau">Trainingsfokus</p>
        <div className="flex flex-wrap gap-1.5">{BODY_FOCI.map(([v, l]) => <Chip key={v} small active={fokus === v} onClick={() => put({ goal_focus: v })}>{l}</Chip>)}</div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[['kcal am Tag', zahl(F.kcal), ''], ['Eiweiß am Tag', zahl(F.eiweiss), F.eiweiss ? 'g' : ''], ['Trainingspuls', F.puls.join('–'), '']].map(([k, v, u]) => (
          <div key={k} className="rounded-[16px] bg-[rgba(17,17,19,.05)] px-2 py-2.5"><span className="tnum block text-f16 font-semibold">{v}{u && <span className="ml-0.5 text-f12 font-medium text-grau">{u}</span>}</span><span className="text-f12 text-grau">{k}</span></div>
        ))}
      </div>
      <p className="text-f14 leading-snug text-graphit">{FOKUS_SATZ[fokus]}</p>
      <div className="border-t hair pt-3 text-f12 leading-relaxed text-grau">
        {[['Max-Puls', `${ph.hrMax} bpm`], ['Grundumsatz', ph.bmr ? `${zahl(ph.bmr)} kcal` : '– kcal']].map(([k, v]) => <p key={k} className="tnum flex justify-between"><span>{k}</span><span>{v}</span></p>)}
        <p className="mt-1.5 leading-snug">Diese zwei hängen nur von Alter und Körper ab, nicht vom Fokus. Alles sind Schätzwerte.</p>
      </div>
    </div>
  );
}

/* Foto-Pflicht: max. 900 px Breite, JPEG 0.82 → Bucket avatars/<uid>/<zeit>.jpg */
async function uploadProfilePhoto(file, uid) {
  if (!file) throw new Error('type');
  if (!/^image\/(jpeg|png|webp|heic|heif|gif|avif)$/i.test(file.type || '') && !/\.(jpe?g|png|webp|heic|heif|gif|avif)$/i.test(file.name || '')) throw new Error('type');
  if (file.size > 10 * 1024 * 1024) throw new Error('size');
  const small = await compressImage(file, 900, 0.82, true);
  const url = ds.cloud ? await ds.uploadPhoto(uid, small) : small;
  Analytics.track(EV.PHOTO_UPLOADED, { kind: 'profile' });
  return url;
}
const photoErr = (x) => (x && x.message === 'size' ? 'Das Foto ist zu groß (max. 10 MB)' : x && x.message === 'type' ? 'Bitte ein Foto wählen (JPG, PNG oder HEIC)' : x && (x.code || /fetch|network|load failed/i.test(x.message || '')) ? `Foto nicht hochgeladen. ${grund(x.code ? x : { code: 'network' })}` : 'Dieses Bild konnte nicht gelesen werden');

/** Opt-in für anonyme Nutzungsstatistik (PostHog EU) – standardmäßig aus */
function AnalyticsConsentRow() {
  const [on, setOn] = useState(() => Analytics.consent === 'granted');
  return (
    <SettingRow icon={Activity} title="Anonyme Nutzungsstatistik" sub={`Hilft, ${APP_NAME} zu verbessern · ohne Namen, Orte oder Inhalte`}
      right={<Switch on={on} label="Anonyme Nutzungsstatistik" onChange={(v) => { Analytics.setConsent(v); setOn(v); }} />} />
  );
}
export const SettingRow = ({ icon: I, title, sub, right, onClick, danger }) => {
  const inner = (
    <>
      <span className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] ${danger ? 'bg-dunst text-rot' : 'bg-dunst'}`}><I size={17} /></span>
      <span className="min-w-0 flex-1 text-left"><span className={`block text-f16 font-medium ${danger ? 'text-rot' : ''}`}>{title}</span>{sub && <span className="mt-0.5 block text-f12 leading-snug text-grau">{sub}</span>}</span>
      {right !== undefined ? right : onClick ? <ChevronRight size={17} className="text-nebel" /> : null}
    </>
  );
  return onClick
    ? <button type="button" onClick={onClick} className="tap flex w-full items-center gap-3 px-4 py-3">{inner}</button>
    : <div className="flex w-full items-center gap-3 px-4 py-3">{inner}</div>;
};
/** Eine Erinnerung am nächsten Tag. Nur in der iPhone-App, sonst gibt es die Zeile nicht. */
function ErinnerungRow({ notify }) {
  const { planErinnerung } = useApp(); const [an, setAn] = useState(() => erinnerung.an());
  const um = async (v) => { if (!v) { setAn(false); await erinnerung.aus(); return; } const r = await erinnerung.frage(); setAn(r === 'ja'); if (r === 'ja') planErinnerung(); else notify('Mitteilungen sind aus. Du kannst sie in den iPhone-Einstellungen erlauben.', Bell); };
  return <SettingRow icon={Bell} title="Erinnerungen" sub="Selten und nie nachts" right={<Switch on={an} label="Erinnerungen" onChange={um} />} />;
}
export const Group = ({ title, children }) => (
  <section className="mt-6">
    {title && <p className="mb-2 px-5 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">{title}</p>}
    <div className="card mx-5 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(17,17,19,.07)]">{children}</div>
  </section>
);

export function AccountsSheet({ open, onClose }) {
  const { uid, switchTo, signOut } = useApp();
  const [list, setList] = useState([]);
  const [pwFor, setPwFor] = useState(null); const [pw, setPw] = useState(''); const [err, setErr] = useState(null); const [shake, setShake] = useState(0); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { ds.listAccounts().then(setList); setPwFor(null); setPw(''); setErr(null); } }, [open]);
  const pick = async (a) => {
    if (a.id === uid) { onClose(); return; }
    if (a.provider === 'email' && pwFor !== a.id) { setPwFor(a.id); setPw(''); setErr(null); return; }
    setBusy(true);
    try { await switchTo(a.id, pw); onClose(); } catch { setErr('Passwort stimmt nicht.'); setShake((s) => s + 1); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} size="auto" title="Account wechseln" subtitle="Accounts auf diesem Gerät">
      <div className="px-5">
        <div className="card overflow-hidden rounded-[24px]">
          {list.map((a, i) => (
            <div key={a.id} className={i ? 'border-t hair' : ''}>
              <button type="button" onClick={() => pick(a)} className="tap flex w-full items-center gap-3 px-4 py-3 text-left">
                <Avatar src={a.photo} name={a.name || a.email || '?'} size={42} />
                <span className="min-w-0 flex-1"><span className="block truncate text-f16 font-semibold">{a.name || 'Ohne Namen'}</span><span className="flex items-center gap-1 truncate text-f12 text-grau">{a.provider === 'apple' ? <><AppleLogo size={11} /> Apple-ID</> : a.email}</span></span>
                {a.id === uid ? <span className="flex items-center gap-1 text-f12 font-semibold text-obsidian"><Check size={14} className="bold" /> Aktiv</span> : <ChevronRight size={17} className="text-nebel" />}
              </button>
              {pwFor === a.id && (
                <form className="flex items-start gap-2 px-4 pb-3" onSubmit={(e) => { e.preventDefault(); pick(a); }}>
                  <Field className="flex-1" type="password" autoComplete="current-password" placeholder="Passwort" value={pw} onChange={(e) => { setPw(e.target.value); setErr(null); }} error={err} shake={shake} autoFocus />
                  <Press type="submit" disabled={busy} className="ink rauch flex h-[52px] items-center rounded-full px-4 text-f14 font-semibold">{busy ? <Loader2 size={16} className="spin" /> : 'Wechseln'}</Press>
                </form>
              )}
            </div>
          ))}
        </div>
        <Press onClick={() => { onClose(); signOut(); }} className="card mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><UserPlus size={17} /> Anderen Account hinzufügen</Press>
      </div>
    </Sheet>
  );
}

/** Eine Angabe für alles: Frauen-Runden, Rivale, Date und Kalorien. Einmal gewählt bleibt es so, damit Frauen-Räume geschützt sind. */
function Geschlecht({ className = '' }) {
  const { stunden, setProfile } = useApp(); const g = stunden.prefs.gender; const zu = stunden.prefs.gender_fest; const [neu, setNeu] = useState(null); const NAME = { w: 'Frau', m: 'Mann', d: 'Divers' };
  const setze = async () => { const x = neu; const r = await stunden.setPrefs({ gender: x }); if (r) { setProfile((p) => ({ body: { ...(p.body || {}), sex: { w: 'female', m: 'male', d: 'diverse' }[x] } })); setNeu(null); } };
  return (
    <div className={className}>
      <p className="mb-1.5 text-f12 font-semibold uppercase tracking-[0.04em] text-grau">Geschlecht</p>
      {zu ? <p className="field flex items-center justify-between"><span>{NAME[g]}</span><Lock size={15} className="text-nebel" /></p> : <Segmented value={neu || g || ''} onChange={setNeu} label="Geschlecht" options={['w', 'm', 'd'].map((x) => ({ value: x, label: NAME[x] }))} />}
      {neu && neu !== g && !zu ? <Press onClick={setze} className="ink rauch mt-2 h-[46px] w-full rounded-full text-f14 font-semibold">{NAME[neu]} für immer festlegen</Press> : <p className="mt-1.5 text-f12 text-grau">{zu ? hilfe('Einmal festgelegt.') : 'Sieht niemand. Du wählst es nur einmal'}</p>}
    </div>
  );
}

/** Der eine Satz, der vor einer Entscheidung wichtig ist. Er steht im Blatt und wird nie abgeschnitten. */
const Erklaert = ({ children }) => <p className="pb-3 text-f16 leading-snug text-graphit">{children}</p>;

export function MyProfileView({ onPreview, onAccounts, bearbeiten = false }) {
  const { uid, profile, setProfile, notify, openTutorial, openWatch, signOut, deleteAccount, stunden, dates, dateAn, schalteDate, finden, openTapIn } = useApp(); const [dateBusy, setDateBusy] = useState(false); const frau = stunden.prefs.gender === 'w';
  const date = async (an) => { setDateBusy(true); await schalteDate(an); setDateBusy(false); };
  const [editing, setEditing] = useState(null); useEffect(() => { if (!bearbeiten) return undefined; const h = setTimeout(() => setEditing('profil'), 420); return () => clearTimeout(h); }, [bearbeiten]);
  const [legal, setLegal] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [uname, setUname] = useState(profile.username || ''); const [ust, setUst] = useState('idle');
  useEffect(() => { if (ust === 'free' && uname !== profile.username) setProfile({ username: uname }); }, [ust, uname]); // eslint-disable-line react-hooks/exhaustive-deps
  const prompts = [0, 1].map((i) => profile.prompts[i] || { q: PROMPTS.filter((x) => !x.dating && !profile.prompts.some((y) => y && y.q === x.q))[i].q, a: '' });
  const setPrompt = (i, v) => { const next = prompts.slice(); next[i] = v; setProfile({ prompts: next }); };
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}>
      <Group title="Du">
        <SettingRow icon={UserRound} title="Profil bearbeiten" sub="Fotos, Name, Geburtstag, Stadt, Sport" onClick={() => setEditing('profil')} />
        <SettingRow icon={Dumbbell} title="Körper und Fokus" sub="Größe, Gewicht, Puls. Bleibt privat" onClick={() => setEditing('koerper')} />
        <SettingRow icon={Flag} title="Wochenziel" sub={`${wortVon(profile)} Workouts pro Woche`} onClick={() => setEditing('ziel')} />
        <SettingRow icon={Watch} title={IS_NATIVE && profile.watch ? 'Health aktiv' : 'Uhr verbinden'} sub={IS_NATIVE ? (profile.watch ? 'Apple Health · live' : 'Apple Watch, Garmin, Whoop & Co.') : 'Mit der iPhone-App · hier eintragen oder .GPX'} onClick={openWatch}
          right={IS_NATIVE && profile.watch ? <span className="flex items-center gap-2"><LiveDot size={7} /><ChevronRight size={17} className="text-nebel" /></span> : undefined} />
      </Group>
      <Group title="Menschen">
        <SettingRow icon={Heart} title="Date" sub={dateAn ? 'An. Sieht nur, wer auch hier ist' : 'Aus'} right={dateBusy ? <Loader2 size={20} className="spin text-grau" /> : <Switch on={dateAn} label="Date einschalten" onChange={(v) => { if (!v && dates.drin) setEditing('date'); else date(v); }} />} />
        <SettingRow icon={Swords} title="Rivale" sub="Jede Woche ein neuer, erst anonym" right={<Switch on={stunden.prefs.rival_on !== false} disabled={stunden.fehlt} label="Rivale" onChange={(v) => stunden.setPrefs({ rival_on: v })} />} />
        {frau && <SettingRow icon={ShieldCheck} title="Gegner nur unter Frauen" right={<Switch on={!!stunden.prefs.rival_women} disabled={stunden.fehlt || stunden.prefs.rival_on === false} label="Gegner nur unter Frauen" onChange={(v) => stunden.setPrefs({ rival_women: v })} />} />}
        <SettingRow icon={Timer} title="Freunden live zeigen" sub="Wann du trainierst. Nie den Ort" right={<Switch on={stunden.prefs.show_live !== false} disabled={stunden.fehlt} label="Freunden live zeigen, wann du trainierst" onChange={(v) => stunden.setPrefs({ show_live: v })} />} />
        {ds.cloud && <SettingRow icon={Ban} title="Blockiert" sub="Ansehen und freigeben" onClick={() => setEditing('blockiert')} />}
      </Group>
      <Group title="App">
        <SettingRow icon={Languages} title="Sprache" right={<SprachWahl breit={126} />} />
        <SettingRow icon={Volume2} title="Töne" right={<Switch on={profile.sounds !== false} label="Töne" onChange={(v) => { setProfile({ sounds: v }); SoundEngine.setEnabled(v); if (v) { SoundEngine.unlock(); fx.sync(); } }} />} />
        {ds.cloud && BRAND.KI_DA && <KiCoachRow />}
        {Analytics.enabled ? <AnalyticsConsentRow /> : null}
        {erinnerung.da() && <ErinnerungRow notify={notify} />}
        {ds.cloud && <SettingRow icon={MessageSquare} title="Fehler oder Idee" sub="Landet direkt bei uns" onClick={() => setEditing('feedback')} />}
        <SettingRow icon={BookOpen} title="Kurze Einführung" sub="Was Orcaloo besonders macht" onClick={openTutorial} />
        <SettingRow icon={Info} title="Über Orcaloo" onClick={() => setEditing('ueber')} />
      </Group>
      <Group title="Konto">
        {ds.cloud && <SettingRow icon={Lock} title="Passwort ändern" onClick={() => setEditing('passwort')} />}
        <SettingRow icon={ArrowLeftRight} title="Account wechseln" onClick={onAccounts} />
        <SettingRow icon={FileText} title="AGB" onClick={() => setLegal('agb')} />
        <SettingRow icon={ShieldCheck} title="Datenschutz" onClick={() => setLegal('privacy')} />
        <SettingRow icon={LogOut} title="Abmelden" onClick={() => setEditing('logout')} right={null} />
        <SettingRow icon={Trash2} title="Account löschen" danger onClick={() => setEditing('delete')} right={null} />
      </Group>
      <p className="mt-4 px-6 text-center text-f12 leading-snug text-grau">{ds.cloud ? 'Alles wird verschlüsselt übertragen. Dein genauer Standort verlässt dein Handy nicht.' : `Demo-Modus: ${APP_NAME} speichert Profil, Fotos, Chats und Sessions lokal auf diesem Gerät. Passwörter nur als gesalzener PBKDF2-Hash.`}</p>
      <Sheet open={editing === 'profil'} onClose={() => setEditing(null)} title="Profil bearbeiten">
        <div className="pb-8">
          <div className="px-5 pt-2"><PhotoPicker photos={profile.photos} pflicht={dateAn} onChange={(photos) => setProfile({ photos })} notify={notify} />
            {onPreview && <Press onClick={onPreview} className="card mt-3 flex h-[48px] w-full items-center justify-center gap-2 rounded-full text-f14 font-semibold"><Eye size={17} /> So sieht dich jemand im Date-Bereich</Press>}</div>
          <Group title="Über dich">
            <div className="flex flex-col gap-3 p-4">
              <Field label="Vorname" value={profile.name} onChange={(e) => setProfile({ name: kurz(e.target.value, 24) })} />
              <UsernameField value={uname} current={profile.username || ''} uid={uid} onChange={setUname} onStatus={setUst} />
              <GeburtstagFest />
              <CityField city={profile.city} notify={notify} onPick={(v) => setProfile(v)} />
              <Geschlecht />
            </div>
          </Group>
          <Group title="Sport"><div className="p-4"><SportWahl p={profile} set={setProfile} /></div></Group>
          <Group title="Fragen für dein Profil"><div className="flex flex-col p-[2px]">{prompts.map((p, i) => <PromptEditor key={i} idx={i} value={p} exclude={prompts[1 - i].q} onChange={(v) => setPrompt(i, v)} />)}</div></Group>
        </div>
      </Sheet>
      <Sheet open={editing === 'koerper'} onClose={() => setEditing(null)} size="auto" title="Körper und Fokus"><div className="px-5 pb-8 pt-2"><BodyDataForm p={profile} set={setProfile} /></div></Sheet>
      <Sheet open={editing === 'ziel'} onClose={() => setEditing(null)} size="auto" title="Wochenziel" subtitle="Workouts pro Woche"><div className="px-5 pb-4 pt-2"><WortWahl ab={2} value={wortVon(profile)} onChange={(n) => setProfile((p) => ({ goal: { ...(p.goal || { type: 'km', value: 10 }), wort: n } }))} /><p className="mt-4 text-f14 leading-snug text-grau">Schaffst du es und dein Rivale auch, könnt ihr euch enthüllen. Ein neues Ziel gilt ab dem nächsten Rivalen.</p></div></Sheet>
      <FeedbackSheet open={editing === 'feedback'} onClose={() => setEditing(null)} />
      <BlockierteSheet open={editing === 'blockiert'} onClose={() => setEditing(null)} /><PasswortSheet open={editing === 'passwort'} onClose={() => setEditing(null)} />
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
      <Sheet open={editing === 'ueber'} onClose={() => setEditing(null)} size="auto" title="Über Orcaloo">
        <div className="flex flex-col items-center px-5 pb-5 pt-2 text-center"><OrcaBild size={120} /><OrcaWort x={22} className="mt-4" /><p className="serif mt-4 text-f18 text-graphit">{BRAND.TAGLINE}</p>
          {BRAND.SUPPORT_EMAIL && <a href={`mailto:${BRAND.SUPPORT_EMAIL}`} className="soft tap mt-5 flex h-[50px] items-center justify-center rounded-full px-6 text-f16 font-semibold" translate="no">{BRAND.SUPPORT_EMAIL}</a>}
          <Macher className="mt-3" /></div>
      </Sheet>
      <Sheet open={editing === 'delete'} onClose={() => { if (!deleting) setEditing(null); }} size="auto" title="Account endgültig löschen?">
        <div className="flex flex-col gap-2.5 px-5">
          <Erklaert>Profil, Fotos, Workouts, Chats, Freunde und Treffen werden sofort und für immer gelöscht.</Erklaert>
          <Press disabled={deleting} onClick={async () => { setDeleting(true); const ok = await deleteAccount(); setDeleting(false); if (ok) setEditing(null); }}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rot text-f16 font-semibold text-white">{deleting ? <Loader2 size={18} className="spin" /> : <><Trash2 size={17} /> Endgültig löschen</>}</Press>
          <Press disabled={deleting} onClick={() => setEditing(null)} className="card flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Abbrechen</Press>
        </div>
      </Sheet>
      <Sheet open={editing === 'date'} onClose={() => setEditing(null)} size="auto" title="Date ausschalten?">
        <div className="flex flex-col gap-2.5 px-5">
          <Erklaert>Dein Eintrag wird sofort gelöscht. Chats bleiben.</Erklaert>
          <Press onClick={() => { setEditing(null); date(false); }} className="ink rauch h-[52px] w-full rounded-full text-f16 font-semibold">Ausschalten und löschen</Press>
          <Press onClick={() => setEditing(null)} className="card h-[50px] w-full rounded-full text-f16 font-semibold">Abbrechen</Press>
        </div>
      </Sheet>
      <Sheet open={editing === 'logout'} onClose={() => setEditing(null)} size="auto" title="Abmelden?">
        <div className="flex flex-col gap-2.5 px-5">
          <Erklaert>{ds.cloud ? `Deine Daten bleiben in deinem ${APP_NAME}-Konto gespeichert.` : 'Deine Daten bleiben auf diesem Gerät gespeichert.'}</Erklaert>
          <Press onClick={() => { setEditing(null); signOut(); }} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rot text-f16 font-semibold text-white"><LogOut size={17} /> Abmelden</Press>
          {ds.cloud && <Press onClick={() => { setEditing(null); signOut(true); }} className="soft flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Auf allen Geräten abmelden</Press>}
          <Press onClick={() => setEditing(null)} className="card flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Abbrechen</Press>
        </div>
      </Sheet>
    </motion.div>
  );
}
