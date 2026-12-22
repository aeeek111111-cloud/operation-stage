/* Eigenes Profil bearbeiten, Schalter, Konto, Rechtliches */
import { useState, useEffect, useRef, useMemo, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import qrcode from 'qrcode-generator';

import { Analytics, EV } from '../../analytics.js';
import {
  Users, Watch, Plus, Check, X, ChevronRight, ChevronDown, MapPin, LocateFixed, Activity, Lock, ShieldCheck, Eye, LogOut, 
  ArrowLeftRight, Volume2, Camera, Trash2, Loader2, Info, CircleCheck, UserPlus, Share, AtSign, FileText, Timer, Mail, DoorOpen,
} from 'lucide-react';
import { APP_NAME, IS_NATIVE, EASE, spring, SPORTS, SPORT_KEYS, paceStr, copyText, appUrl } from '../core/basis.jsx';
import { SoundEngine, fx } from '../core/fx.js';
import { Geo } from '../core/geo.js';
import { PROMPTS, isDatingQ, USERNAME_RE, ds, goalStr } from '../core/backend.js';
import { ph, C, useApp, Press, Photo, Avatar, Switch, Segmented, Chip, LiveDot, Field, Slider, Skeleton, Sheet, Wordmark } from '../ui/kit.jsx';
import { privZone, calcPhysiology, BODY_FOCI } from '../training/analyse.js';
import { LEGAL } from './recht.js';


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
export const cleanUsername = (s) => String(s || '').toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '').slice(0, 20);
export const AppleLogo = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 17 20" fill={color} aria-hidden="true">
    <path d="M14.06 10.62c-.02-2.35 1.92-3.48 2.01-3.54-1.1-1.6-2.8-1.82-3.4-1.85-1.45-.15-2.82.85-3.56.85-.73 0-1.86-.83-3.06-.81-1.58.02-3.03.92-3.84 2.33-1.64 2.84-.42 7.04 1.18 9.34.78 1.13 1.71 2.4 2.93 2.35 1.18-.05 1.62-.76 3.04-.76 1.42 0 1.82.76 3.06.74 1.27-.02 2.07-1.15 2.84-2.28.9-1.31 1.27-2.58 1.29-2.65-.03-.01-2.47-.95-2.49-3.75ZM11.72 3.72c.65-.79 1.09-1.88.97-2.97-.94.04-2.07.62-2.74 1.41-.6.7-1.13 1.81-.99 2.88 1.05.08 2.12-.53 2.76-1.32Z" />
  </svg>
);

/** Akt 4 / Wizard-Schritt 5: Sichtbarkeit */
const MODES = [
  { id: 'sport', title: 'Nur Sport', sub: 'Trainieren, Clubs, Events und Stunden zu zweit.', icon: Users },
  { id: 'dating', title: 'Sport und Date', sub: 'Dazu eine eigene Ansicht. Die Tür öffnet sich nach deiner ersten Einheit.', icon: DoorOpen },
];
export function ModePicker({ value, onChange }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Sichtbarkeit">
        {MODES.map((m) => {
          const on = value === m.id;
          return (
            <Press key={m.id} scale={0.97} role="radio" aria-checked={on} onClick={() => { if (!on) { fx.tick(); onChange(m.id); } }}
              className={`card rim relative flex min-h-[188px] flex-col rounded-[28px] p-4 text-left transition-shadow duration-300 ${on ? 'shadow-[0_0_0_2px_#161618,0_18px_40px_-18px_rgba(22,22,24,.45)]' : ''}`}>
              <span className={`flex h-[44px] w-[44px] items-center justify-center rounded-full transition-colors duration-300 ${on ? 'bg-obsidian text-white' : 'bg-sand text-obsidian'}`}><m.icon size={21} /></span>
              <span className="mt-auto pt-4 text-f16 font-semibold leading-[1.15] tracking-[-0.02em]">{m.title}</span>
              <span className="mt-1.5 text-f12 leading-snug text-grau">{m.sub}</span>
              <AnimatePresence>
                {on && (
                  <motion.span key="c" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring}
                    className="absolute right-3.5 top-3.5 flex h-[24px] w-[24px] items-center justify-center rounded-full bg-salbei text-white"><Check size={13} className="bold" /></motion.span>
                )}
              </AnimatePresence>
            </Press>
          );
        })}
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-f14 text-grau"><ArrowLeftRight size={13} /> Jederzeit mit einem Tap änderbar</p>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   17 · PROFIL-ASSISTENT (5 Schritte) — Basics · Sport & Rhythmus · Prompts · Watch · Sichtbarkeit
   ──────────────────────────────────────────────────────────────────────────── */
const paceLabel = (s) => (s < 270 ? 'Ambitioniert' : s < 330 ? 'Zügig' : s < 390 ? 'Locker' : 'Genussläufer');

function PhotoPicker({ photos, onChange, notify, max = 3 }) {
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
  const last = photos.length <= 1;
  const drop = (i) => {
    if (last) { notify('Mindestens 1 Profilfoto erforderlich – lade erst ein neues hoch', Camera); return; }
    const src = photos[i]; onChange(photos.filter((_, j) => j !== i)); if (ds.cloud) ds.removePhoto(uid, src).catch(() => {});
  };
  const slot = (i, big) => {
    const src = photos[i];
    const cls = `relative overflow-hidden rounded-[22px] ${big ? 'row-span-2' : ''}`;
    if (src) {
      return (
        <div key={i} className={`${cls} bg-sand`}>
          <Photo id={src} className="absolute inset-0" eager />
          {i > 0 && <button type="button" onClick={() => onChange([src, ...photos.filter((_, j) => j !== i)])} className="glass-ph tap absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-f12 font-semibold">Als Hauptfoto</button>}
          {i === 0 && <span className="glass-ph absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-f12 font-semibold">Hauptfoto</span>}
          <button type="button" aria-label={last ? 'Letztes Foto – mindestens 1 Profilfoto erforderlich' : 'Foto entfernen'} aria-disabled={last} onClick={() => drop(i)} className={`glass-ph tap absolute right-2 top-2 flex h-[30px] w-[30px] items-center justify-center rounded-full ${last ? 'opacity-40' : ''}`}><X size={15} /></button>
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
        className={`${cls} tap flex flex-col items-center justify-center gap-1.5 border-[1.5px] border-dashed border-[rgba(22,22,24,.16)] bg-white/50 text-grau ${first ? '' : 'opacity-60'}`}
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
      <p className="mt-2 px-1 text-f12 text-grau">{photos.length === 1 ? 'Mindestens 1 Profilfoto erforderlich – zum Ersetzen erst ein neues hochladen. ' : !photos.length ? 'Mindestens 1 Foto ist Pflicht. ' : ''}Fotos werden auf deinem Gerät auf max. 900 px verkleinert{ds.cloud ? ' und sicher hochgeladen' : ''}.</p>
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
    } catch { notify('Kein Standort – bitte Stadt eingeben', MapPin); }
    finally { setBusy(false); }
  };
  return (
    <div>
      <Field label="Wohnort" value={q} placeholder="z. B. Hamburg" autoComplete="address-level2" error={error} shake={shake}
        onChange={(e) => { setQ(e.target.value); const c = Geo.findCity(e.target.value); onPick({ city: e.target.value, coords: c ? { lat: c.lat, lng: c.lng } : null }); }}
        right={<button type="button" onClick={locate} disabled={busy} aria-label="Aktuellen Standort verwenden" className="tap flex h-[40px] w-[40px] items-center justify-center rounded-full bg-sand text-obsidian">{busy ? <Loader2 size={17} className="spin" /> : <LocateFixed size={18} />}</button>} />
      {sugg.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 px-1">
          {sugg.map((s) => <Chip key={s.name} small icon={MapPin} onClick={() => { setQ(s.name); onPick({ city: s.name, coords: { lat: s.lat, lng: s.lng } }); }}>{s.name}</Chip>)}
        </div>
      )}
    </div>
  );
}

export function SportPace({ p, set, kurz = false }) {
  const toggle = (k) => set({ sports: p.sports.includes(k) ? p.sports.filter((s) => s !== k) : [...p.sports, k] });
  const g = p.goal;
  return (
    <div>
      <p className="mb-2 px-1 text-f12 font-semibold uppercase tracking-[0.04em] text-grau">Sportarten</p>
      <div className="flex flex-wrap gap-2">
        {SPORT_KEYS.map((k) => <Chip key={k} active={p.sports.includes(k)} icon={SPORTS[k].icon} onClick={() => toggle(k)}>{SPORTS[k].label}</Chip>)}
      </div>
      {(!kurz || p.sports.includes('run') || p.sports.includes('trail')) && <div className="card mt-5 rounded-[24px] p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-f14 font-semibold text-grau">Wohlfühl-Pace</span>
          <span className="text-f12 font-medium text-salbei">{paceLabel(p.pace)}</span>
        </div>
        <p className="tnum mt-1 text-f40 font-semibold leading-none tracking-[-0.03em]">{paceStr(p.pace)}<span className="ml-1 text-f16 font-medium text-grau">/km</span></p>
        <div className="mt-3"><Slider value={p.pace} min={210} max={480} step={5} onChange={(v) => set({ pace: v })} label="Pace" valueText={`${paceStr(p.pace)} pro Kilometer`} /></div>
        <div className="flex justify-between text-f12 text-grau"><span>3:30</span><span>8:00 /km</span></div>
      </div>}
      {!kurz && <div className="card mt-3 rounded-[24px] p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-f14 font-semibold text-grau">Wochenziel</span>
          <Segmented small className="w-[160px]" label="Einheit des Wochenziels" value={g.type}
            onChange={(t) => set({ goal: t === 'km' ? { ...g, type: 'km', value: 10 } : { ...g, type: 'sessions', value: 3 } })}
            options={[{ value: 'km', label: 'Kilometer' }, { value: 'sessions', label: 'Sessions' }]} />
        </div>
        <p className="tnum mt-2 text-f28 font-semibold tracking-[-0.03em]">{goalStr(g)}</p>
        <div className="mt-2">
          {g.type === 'km'
            ? <Slider value={g.value} min={5} max={120} step={1} onChange={(v) => set({ goal: { ...g, type: 'km', value: v } })} label="Kilometer pro Woche" valueText={`${g.value} Kilometer`} />
            : <Slider value={g.value} min={1} max={14} step={1} onChange={(v) => set({ goal: { ...g, type: 'sessions', value: v } })} label="Sessions pro Woche" valueText={`${g.value} Sessions`} />}
        </div>
      </div>}
    </div>
  );
}

export function PromptEditor({ value, onChange, idx, exclude, error }) {
  const options = PROMPTS.filter((p) => !p.dating && p.q !== exclude);
  return (
    <div className="card rounded-[24px] p-3.5">
      <div className="relative rounded-[14px] bg-sand focus-within:ring-2 focus-within:ring-[rgba(22,22,24,.18)]">
        <p aria-hidden="true" className="min-h-[42px] py-[11px] pl-3.5 pr-9 text-f14 font-semibold leading-[1.35]">{value.q}</p>
        <select value={value.q} onChange={(e) => onChange({ ...value, q: e.target.value })} aria-label={`Prompt ${idx + 1} auswählen`}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-[14px] opacity-0">
          {options.map((p) => <option key={p.q} value={p.q}>{p.q}{p.dating ? ' (nur Dating)' : ''}</option>)}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-nebel" />
      </div>
      <textarea value={value.a} onChange={(e) => onChange({ ...value, a: e.target.value.slice(0, 140) })} rows={3} maxLength={140} aria-label={`Antwort auf: ${value.q}`}
        placeholder="Deine Antwort …" className={`serif mt-2.5 w-full resize-none bg-transparent px-1 text-f20 leading-[1.15] outline-none ${error ? 'placeholder:text-rot/60' : ''}`} />
      <div className="flex justify-between px-1 text-f12 text-grau"><span>{isDatingQ(value.q) ? 'Nur im Dating-Modus sichtbar' : 'Für alle sichtbar'}</span><span className="tnum">{value.a.length}/140</span></div>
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
        right={<span className="flex h-[40px] w-[40px] items-center justify-center">{st === 'checking' ? <Loader2 size={16} className="spin text-nebel" /> : st === 'free' || st === 'own' ? <CircleCheck size={19} className="text-salbei" /> : st === 'taken' ? <X size={18} className="text-rot" /> : null}</span>} />
      {!error && hint && <p aria-live="polite" className={`mt-1.5 px-1 text-f12 font-medium ${st === 'free' ? 'text-salbei' : st === 'taken' ? 'text-rot' : 'text-grau'}`}>{hint}</p>}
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
  const text = `Fordere mich auf ${APP_NAME} heraus: @${profile.username}`;
  if (navigator.share) {
    try { await navigator.share({ title: APP_NAME, text, url }); Analytics.track(EV.PROFILE_LINK_SHARED, { via: 'share' }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const copied = await copyText(`${text} ${url}`);
  if (copied) Analytics.track(EV.PROFILE_LINK_SHARED, { via: 'copy' });
  notify(copied ? 'Profil-Link kopiert' : 'Teilen ist hier nicht möglich', Share);
}

/** Freundes-Pass: QR-Code zum schnellen Adden (öffnet die App mit ?add=@username). */
export function AddPass({ profile }) {
  return (
    <div className="overflow-hidden rounded-[26px] bg-white shadow-[0_1px_2px_rgba(22,22,24,.08),0_24px_50px_-20px_rgba(22,22,24,.35)]">
      <div className="relative overflow-hidden bg-obsidian px-5 pb-4 pt-4 text-white">
        <div aria-hidden className="absolute -right-10 -top-16 h-[180px] w-[180px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(223,217,205,.28), rgba(223,217,205,0) 70%)' }} />
        <div className="relative flex items-center justify-between">
          <Wordmark height={12} color="#fff" />
          <span className="text-f12 font-semibold uppercase tracking-[0.14em] text-white/60">Freundes-Pass</span>
        </div>
        <div className="relative mt-4 flex items-center gap-3">
          <Avatar src={profile.photos[0]} name={profile.name} size={46} />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-f20 font-semibold">{profile.name || 'Du'}</p>
            <p className="truncate text-f14 text-white/65">@{profile.username}</p>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-center px-5 pb-5 pt-4">
        <QR text={profileLink(profile.username)} size={160} label={`QR-Code, um @${profile.username} auf ${APP_NAME} zu adden`} />
        <span className="mt-2.5 text-center text-f12 text-grau">Mit der iPhone-Kamera scannen, um dich zu adden</span>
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
          {d.sections.map(([h, t], i) => (
            <section key={h} className={i ? 'mt-5' : 'mt-1'}>
              <h3 className="text-f16 font-semibold tracking-[-0.01em]"><span className="tnum text-grau">{i + 1}.</span> {h}</h3>
              <p className="mt-1.5 text-f14 leading-relaxed text-graphit">{t}</p>
            </section>
          ))}
        </div>
      )}
    </Sheet>
  );
}
/** Körperdaten (privat, nur Berechnungen) – live mit Grundumsatz, Tagesbedarf & Max-Puls */
function BodyDataForm({ p, set }) {
  const b = p && p.body && typeof p.body === 'object' ? p.body : {};
  const put = (patch) => set({ body: { ...b, ...patch } });
  const ph = calcPhysiology({ ...b, age: p && p.age });
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-start gap-1.5 rounded-[16px] bg-sand px-3 py-2.5 text-f12 leading-snug text-grau"><Lock size={13} className="mt-[2px] shrink-0" /> Bleibt privat – wird nie öffentlich im Profil angezeigt, nur für Kalorien, Belastung & Zonen genutzt.</p>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Größe (cm)" inputMode="numeric" value={b.height_cm || ''} placeholder="178" onChange={(e) => put({ height_cm: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
        <Field label="Gewicht (kg)" inputMode="decimal" value={b.weight_kg || ''} placeholder="74" onChange={(e) => put({ weight_kg: e.target.value.replace(',', '.').replace(/[^\d.]/g, '').slice(0, 5) })} />
      </div>
      <Segmented value={['male', 'female', 'diverse'].includes(b.sex) ? b.sex : 'male'} onChange={(v) => put({ sex: v })} label="Geschlecht" options={[{ value: 'male', label: 'Männlich' }, { value: 'female', label: 'Weiblich' }, { value: 'diverse', label: 'Divers' }]} />
      <Field label="Ruhepuls (optional, bpm)" inputMode="numeric" value={b.resting_hr || ''} placeholder="58" onChange={(e) => put({ resting_hr: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
      <div>
        <p className="mb-1.5 px-1 text-f12 font-semibold text-grau">Trainingsfokus</p>
        <div className="flex flex-wrap gap-1.5">{BODY_FOCI.map(([v, l]) => <Chip key={v} small active={(b.goal_focus || 'hybrid') === v} onClick={() => put({ goal_focus: v })}>{l}</Chip>)}</div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[['Grundumsatz', ph.bmr ? ph.bmr.toLocaleString('de-DE') : '–', 'kcal'], ['Tagesbedarf', ph.tdee ? ph.tdee.toLocaleString('de-DE') : '–', 'kcal'], ['Max-Puls', String(ph.hrMax), 'bpm']].map(([k, v, u]) => (
          <div key={k} className="rounded-[16px] bg-[rgba(22,22,24,.05)] px-2 py-2.5"><span className="tnum block text-f16 font-semibold">{v}<span className="ml-0.5 text-f12 font-medium text-grau">{u}</span></span><span className="text-f12 text-grau">{k}</span></div>
        ))}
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
const photoErr = (x) => (x && x.message === 'size' ? 'Das Foto ist zu groß (max. 10 MB)' : x && x.message === 'type' ? 'Bitte ein Foto wählen (JPG, PNG oder HEIC)' : x && x.code ? 'Upload fehlgeschlagen – bitte erneut versuchen' : 'Dieses Bild konnte nicht gelesen werden');

/** Opt-in für anonyme Nutzungsstatistik (PostHog EU) – standardmäßig aus */
function AnalyticsConsentRow() {
  const [on, setOn] = useState(() => Analytics.consent === 'granted');
  return (
    <SettingRow icon={Activity} title="Anonyme Nutzungsstatistik" sub={`Hilft, ${APP_NAME} zu verbessern · ohne Namen, Orte oder Inhalte`}
      right={<Switch on={on} label="Anonyme Nutzungsstatistik" onChange={(v) => { Analytics.setConsent(v); setOn(v); }} />} />
  );
}
/** Privatzone: Reviere rund um einen Ort (z. B. Zuhause) werden nie beansprucht – gespeichert nur auf diesem Gerät */
function PrivacyZoneRow({ uid, notify }) {
  const [z, setZ] = useState(() => privZone.get(uid));
  const [busy, setBusy] = useState(false);
  const save = (v) => { privZone.set(uid, v); setZ(v); };
  const toggle = async (on) => {
    if (!on) { save(null); notify('Privatzone entfernt', MapPin); return; }
    setBusy(true);
    try {
      const p = await Geo.locate(8000);
      save({ lat: Math.round(p.lat * 1e5) / 1e5, lng: Math.round(p.lng * 1e5) / 1e5, r: 500 });
      notify('Privatzone gesetzt · 500 m um diesen Ort', ShieldCheck);
    } catch { notify('Standort nicht verfügbar – Privatzone nicht gesetzt', Info); } finally { setBusy(false); }
  };
  return (
    <div>
      <SettingRow icon={ShieldCheck} title="Privatzone" sub={z ? `${z.r >= 1000 ? '1 km' : `${z.r} m`} · nur auf diesem Gerät` : 'Aus · Reviere um dein Zuhause schützen'}
        right={busy ? <Loader2 size={17} className="spin text-grau" /> : <Switch on={!!z} label="Privatzone" onChange={toggle} />} />
      {z ? (
        <div className="flex gap-2 px-4 pb-3" role="group" aria-label="Radius der Privatzone">
          {[500, 1000].map((r) => (
            <Press key={r} onClick={() => save({ ...z, r })} aria-pressed={z.r === r}
              className={`h-[34px] flex-1 rounded-full text-f14 font-semibold ${z.r === r ? 'bg-obsidian text-white' : 'bg-sand text-graphit'}`}>{r >= 1000 ? '1 km' : `${r} m`}</Press>
          ))}
        </div>
      ) : null}
    </div>
  );
}
export const SettingRow = ({ icon: I, title, sub, right, onClick, danger }) => {
  const inner = (
    <>
      <span className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] ${danger ? 'bg-sand text-rot' : 'bg-sand'}`}><I size={17} /></span>
      <span className="min-w-0 flex-1 text-left"><span className={`block text-f16 font-medium ${danger ? 'text-rot' : ''}`}>{title}</span>{sub && <span className="mt-0.5 block text-f12 leading-snug text-grau">{sub}</span>}</span>
      {right !== undefined ? right : onClick ? <ChevronRight size={17} className="text-nebel" /> : null}
    </>
  );
  return onClick
    ? <button type="button" onClick={onClick} className="tap flex w-full items-center gap-3 px-4 py-3">{inner}</button>
    : <div className="flex w-full items-center gap-3 px-4 py-3">{inner}</div>;
};
export const Group = ({ title, children }) => (
  <section className="mt-6">
    {title && <p className="mb-2 px-5 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">{title}</p>}
    <div className="card mx-4 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(22,22,24,.07)]">{children}</div>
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
      <div className="px-4">
        <div className="card overflow-hidden rounded-[24px]">
          {list.map((a, i) => (
            <div key={a.id} className={i ? 'border-t hair' : ''}>
              <button type="button" onClick={() => pick(a)} className="tap flex w-full items-center gap-3 px-4 py-3 text-left">
                <Avatar src={a.photo} name={a.name || a.email || '?'} size={42} />
                <span className="min-w-0 flex-1"><span className="block truncate text-f16 font-semibold">{a.name || 'Ohne Namen'}</span><span className="flex items-center gap-1 truncate text-f12 text-grau">{a.provider === 'apple' ? <><AppleLogo size={11} /> Apple-ID</> : a.email}</span></span>
                {a.id === uid ? <span className="flex items-center gap-1 text-f12 font-semibold text-salbei"><Check size={14} className="bold" /> Aktiv</span> : <ChevronRight size={17} className="text-nebel" />}
              </button>
              {pwFor === a.id && (
                <form className="flex items-start gap-2 px-4 pb-3" onSubmit={(e) => { e.preventDefault(); pick(a); }}>
                  <Field className="flex-1" type="password" autoComplete="current-password" placeholder="Passwort" value={pw} onChange={(e) => { setPw(e.target.value); setErr(null); }} error={err} shake={shake} autoFocus />
                  <Press type="submit" disabled={busy} className="ink flex h-[52px] items-center rounded-full px-4 text-f14 font-semibold">{busy ? <Loader2 size={16} className="spin" /> : 'Wechseln'}</Press>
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

export function MyProfileView({ onPreview, onAccounts }) {
  const { uid, profile, setProfile, notify, openWatch, signOut, deleteAccount, stunden, dates } = useApp();
  const [editing, setEditing] = useState(null);
  const [legal, setLegal] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [uname, setUname] = useState(profile.username || ''); const [ust, setUst] = useState('idle');
  useEffect(() => { if (ust === 'free' && uname !== profile.username) setProfile({ username: uname }); }, [ust, uname]); // eslint-disable-line react-hooks/exhaustive-deps
  const prompts = profile.prompts.length >= 2 ? profile.prompts : [{ q: PROMPTS[0].q, a: '' }, { q: PROMPTS[2].q, a: '' }];
  const setPrompt = (i, v) => { const next = prompts.slice(); next[i] = v; setProfile({ prompts: next }); };
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}>
      <div className="px-4 pt-4">
        <PhotoPicker photos={profile.photos} onChange={(photos) => setProfile({ photos })} notify={notify} />
        {onPreview && <Press onClick={onPreview} className="card mt-3 flex h-[48px] w-full items-center justify-center gap-2 rounded-full text-f14 font-semibold"><Eye size={17} /> So sieht dich jemand im Date-Bereich</Press>}
      </div>
      <Group title="Basics">
        <div className="flex flex-col gap-3 p-4">
          <Field label="Vorname" value={profile.name} onChange={(e) => setProfile({ name: e.target.value.slice(0, 24) })} />
          <UsernameField value={uname} current={profile.username || ''} uid={uid} onChange={setUname} onStatus={setUst} />
          <Field label="Alter" type="number" inputMode="numeric" value={profile.age} onChange={(e) => setProfile({ age: e.target.value.replace(/\D/g, '').slice(0, 2) })} />
          <CityField city={profile.city} notify={notify} onPick={(v) => setProfile(v)} />
        </div>
      </Group>
      <Group title="Sport & Rhythmus"><div className="p-4"><SportPace p={profile} set={setProfile} /></div></Group>
      <Group title="Körperdaten (Privat – nur für deine Berechnungen)"><div className="p-4"><BodyDataForm p={profile} set={setProfile} /></div></Group>
      <Group title="Prompts">
        <div className="flex flex-col gap-3 p-3">
          {prompts.map((p, i) => <PromptEditor key={i} idx={i} value={p} exclude={prompts[1 - i].q} onChange={(v) => setPrompt(i, v)} />)}
        </div>
      </Group>
      <Group title="Watch & Privatzone">
        <SettingRow icon={Watch} title={IS_NATIVE && profile.watch ? 'Health aktiv' : 'Health verbinden'} sub={IS_NATIVE ? (profile.watch ? 'Apple Health · live' : 'Apple Watch, Garmin, Whoop & Co.') : 'Live-Sync in der iOS-App · hier eintragen & .GPX'} onClick={openWatch}
          right={IS_NATIVE && profile.watch ? <span className="flex items-center gap-2"><LiveDot size={7} /><ChevronRight size={17} className="text-nebel" /></span> : undefined} />
        <PrivacyZoneRow uid={uid} notify={notify} />
      </Group>
      <Group title="Date">
        <SettingRow icon={DoorOpen} title="Date" sub={profile.mode === 'dating' ? 'Eigene Ansicht unten rechts. Dass du hier bist, sieht nur, wer auch hier ist' : 'Aus. Schaltet eine eigene Ansicht zum Kennenlernen ein'} right={<Switch on={profile.mode === 'dating'} label="Date einschalten" onChange={(v) => { if (v) { setProfile({ mode: 'dating' }); notify('Date ist jetzt eine eigene Ansicht', DoorOpen); } else if (dates.drin) setEditing('date'); else setProfile({ mode: 'sport' }); }} />} />
      </Group>
      <Group title="Stiller Zweiter">
        <SettingRow icon={Mail} title="Stiller Zweiter" sub="Ein echter Mensch als zweite Nadel, sieben Tage lang" right={<Switch on={stunden.prefs.rival_on !== false} disabled={stunden.fehlt} label="Stiller Zweiter" onChange={(v) => stunden.setPrefs({ rival_on: v })} />} />
        <SettingRow icon={ShieldCheck} title="Nur unter Frauen" sub={stunden.prefs.woman ? 'Du bekommst nur Frauen als Zweite' : 'Trägt dich als Frau ein. Das sieht niemand und gilt 90 Tage'} right={<Switch on={!!stunden.prefs.rival_women} disabled={stunden.fehlt || stunden.prefs.rival_on === false} label="Nur unter Frauen" onChange={(v) => stunden.setPrefs(v ? { woman: true, rival_women: true } : { rival_women: false })} />} />
      </Group>
      <Group title="Einstellungen">
        <SettingRow icon={Timer} title="Freunde sehen, wann ich trainiere" sub="Nur solange deine Stunde läuft, nie den Ort" right={<Switch on={stunden.prefs.show_live !== false} disabled={stunden.fehlt} label="Freunde sehen, wann ich trainiere" onChange={(v) => stunden.setPrefs({ show_live: v })} />} />
        <SettingRow icon={Volume2} title="Subtile App-Sounds" sub="Vier leise Signature-Sounds" right={<Switch on={profile.sounds !== false} label="Subtile App-Sounds" onChange={(v) => { setProfile({ sounds: v }); SoundEngine.setEnabled(v); if (v) { SoundEngine.unlock(); fx.sync(); } }} />} />
        {Analytics.enabled ? <AnalyticsConsentRow /> : null}
        <SettingRow icon={ArrowLeftRight} title="Account wechseln" onClick={onAccounts} />
        <SettingRow icon={LogOut} title="Abmelden" danger onClick={() => setEditing('logout')} right={null} />
      </Group>
      <Group title="Rechtliches">
        <SettingRow icon={FileText} title="AGB" sub="Nutzungsbedingungen & Community-Regeln" onClick={() => setLegal('agb')} />
        <SettingRow icon={ShieldCheck} title="Datenschutz" sub={`Welche Daten ${APP_NAME} nutzt – und wofür`} onClick={() => setLegal('privacy')} />
      </Group>
      <div className="mt-6 px-4">
        <Press onClick={() => setEditing('delete')} className="flex h-[50px] w-full items-center justify-center gap-2 rounded-full border border-[rgba(215,0,21,.16)] bg-sand text-f16 font-semibold text-rot"><Trash2 size={17} /> Account & alle Daten löschen</Press>
      </div>
      <p className="mt-4 px-6 text-center text-f12 leading-snug text-grau">{ds.cloud ? 'Profil, Fotos, Chats und Sessions werden verschlüsselt übertragen und geräteübergreifend synchronisiert. Dein genauer Standort verlässt dein Gerät nicht.' : `Demo-Modus: ${APP_NAME} speichert Profil, Fotos, Chats und Sessions lokal auf diesem Gerät. Passwörter nur als gesalzener PBKDF2-Hash.`}</p>
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
      <Sheet open={editing === 'delete'} onClose={() => { if (!deleting) setEditing(null); }} size="auto" title="Account endgültig löschen?" subtitle="Profil, Fotos, Stunden, Chats, Freundschaften und Sessions werden sofort und unwiderruflich gelöscht.">
        <div className="flex flex-col gap-2.5 px-4">
          <Press disabled={deleting} onClick={async () => { setDeleting(true); const ok = await deleteAccount(); setDeleting(false); if (ok) setEditing(null); }}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rot text-f16 font-semibold text-white">{deleting ? <Loader2 size={18} className="spin" /> : <><Trash2 size={17} /> Endgültig löschen</>}</Press>
          <Press disabled={deleting} onClick={() => setEditing(null)} className="card flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Abbrechen</Press>
        </div>
      </Sheet>
      <Sheet open={editing === 'date'} onClose={() => setEditing(null)} size="auto" title="Date ausschalten?" subtitle="Dein Eintrag wird sofort gelöscht. Offene Angebote enden, bestehende Chats bleiben.">
        <div className="flex flex-col gap-2.5 px-4">
          <Press onClick={async () => { setEditing(null); if (await dates.raus()) { setProfile({ mode: 'sport' }); notify('Date ist aus, dein Eintrag ist gelöscht'); } }} className="ink h-[52px] w-full rounded-full text-f16 font-semibold">Ausschalten und löschen</Press>
          <Press onClick={() => setEditing(null)} className="card h-[50px] w-full rounded-full text-f16 font-semibold">Abbrechen</Press>
        </div>
      </Sheet>
      <Sheet open={editing === 'logout'} onClose={() => setEditing(null)} size="auto" title="Abmelden?" subtitle={ds.cloud ? `Deine Daten bleiben in deinem ${APP_NAME}-Konto gespeichert.` : 'Deine Daten bleiben auf diesem Gerät gespeichert.'}>
        <div className="flex flex-col gap-2.5 px-4">
          <Press onClick={() => { setEditing(null); signOut(); }} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rot text-f16 font-semibold text-white"><LogOut size={17} /> Abmelden</Press>
          <Press onClick={() => setEditing(null)} className="card flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Abbrechen</Press>
        </div>
      </Sheet>
    </motion.div>
  );
}
