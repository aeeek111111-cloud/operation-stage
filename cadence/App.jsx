/**
 * Orcaloo (Projektname CADENCE): Hülle der App. Name und Texte der Marke stehen in brand.js.
 *
 * Hier liegen nur noch Anmeldung, Start, Navigation und das, was alle Ansichten gemeinsam brauchen.
 * Der Orca (Zeichen und Start-Bildschirm): src/orca. Die Ansichten selbst: src/takt (Heute), src/haus (Stadt, Clubs, Events), src/nachrichten, src/date.
 * Regeln und Rechte entscheidet immer der Server (supabase.sql), nie diese Datei.
 */
import { useSprache, roh, t, wahl } from './src/lib/i18n.js';
import { entfernt } from './src/freunde/entfernt.js';
import { EinladenSheet } from './src/freunde/Einladen.jsx';
import { MiniTutorial } from './src/components/MiniTutorial.jsx';
import React, { useState, useEffect, useRef, useMemo, useCallback, useId, useContext, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

import { BRAND } from './brand.js';
import { Analytics, EV } from './analytics.js';
import { absturz, ort, schritt } from './src/core/melder.js';
import { erinnerung } from './src/core/erinnerung.js';
import { SwipeTabs, TabPane, LiquidPill, TorqueLayer, driveTabPill } from './src/components/SpatialMotion.jsx';

import { OrcaWort, TabOrca, OrcaBild } from './src/orca/Orca.jsx';
import { startBereit } from './src/orca/start.js';
import { TaktTab } from './src/takt/TaktTab.jsx';
import { Vergessen } from './src/profil/Passwort.jsx';
import { passwortFehler } from './src/lib/passwort.js';
import { TaktStart } from './src/takt/TaktStart.jsx';
import { wortVon } from './src/takt/einheiten.ts';
import { ProfilSheet } from './src/profil/ProfilTab.jsx';
import { useStunden } from './src/stunde/useStunden.js';
import { useHaelften } from './src/haelfte/useHaelften.js';
import { useZweiter } from './src/zweiter/useZweiter.js';
import { EinladungSheet } from './src/zweiter/Zweiter.jsx';
import { useFinden } from './src/finden/useFinden.js';
import { useStabil } from './src/core/stabil.js';
import { PersonSheet } from './src/freunde/Person.jsx';
import { useDates } from './src/date/useDates.js';
import { DateTab } from './src/date/DateTab.jsx';
import { NachrichtenTab } from './src/nachrichten/NachrichtenTab.jsx';
import { RundeEbene, RundenTab } from './src/runden/RundenTab.jsx';
import { RundeSeite } from './src/runden/RundeSeite.jsx';
import { useRunden } from './src/runden/useRunden.js';
import { rundeLink } from './src/runden/runden.ts';
import { pactLink, usePacts } from './src/lib/pacts.js';
import { NeuesSheet } from './src/neues/Neues.jsx';
import { useNeues } from './src/neues/useNeues.js';
import { Rueckblick } from './src/rueckblick/Rueckblick.jsx';
import { fenster, gesehen as rbGesehen, ladeFilm, wocheVon } from './src/rueckblick/rueckblick.js';
import { ErsteEinladung, ersteFaellig, ersteMerken } from './src/freunde/ErsteEinladung.jsx';
import { alleEinheiten, montag } from './src/lib/wochenBild.js';
import { PactSeite } from './src/components/PactSeite.jsx';
import { TapInSheet } from './src/tapin/TapIn.jsx';
import { TapSeite, tapAusAdresse } from './src/tapin/TapSeite.jsx';
import { useKreis } from './src/tapin/useKreis.js';
import { HaelfteSeite } from './src/haelfte/HaelfteSeite.jsx';
import { linkCode } from './src/haelfte/haelfte.ts';
import { readLive } from './src/training/liveStore.ts';

import {
  Watch, Plus, Check, X, ChevronLeft, CalendarPlus, Activity, Heart, Send, Route, Lock, Eye, EyeOff, 
  ArrowLeftRight, RotateCcw, Camera, Trash2, Mail, ArrowRight, Loader2, Info, CircleCheck, UserPlus, ScanFace, CalendarCheck, Flag, 
  Ban, AtSign, UserCheck, Play, Users, CalendarDays } from 'lucide-react';
import {
  APP_NAME, CLOUD, IS_NATIVE, EASE, spring, DEFAULT_CENTER, WDL, clamp, pad2, paceStr, timeStr, dayKey, newId, 
  firstName, grund, hashStr, kurz, R_EARTH, toRad, useNow, buildICS, downloadFile, copyText, uuid, num0 } from './src/core/basis.jsx';
import { capPlugin, SoundEngine, Haptics, fx } from './src/core/fx.js';
import { Geo } from './src/core/geo.js';
import { PROMPTS, PEERS, byId, EMPTY_DATA, USERNAME_RE, msgFromRow, applyMessage, ds, checkCode } from './src/core/backend.js';
import {
  C, GlobalStyles, LayerCtx, SheetCtx, AppCtx, useApp, Press, LiveDot, IconBtn, useShake, Field, sheetPull, Sheet, Seite, 
  AppIcon } from './src/ui/kit.jsx';
import { useTastatur, useTastaturHoehe, zeigeFehler } from './src/ui/tastatur.js';
import { useLinse } from './src/ui/linse.ts';
import { fass, leiste, motivVon } from './src/ui/tropfen.ts';
import { isRun, mitWerten, trainingFrom } from './src/training/analyse.js';
import { ActivityLogger } from './src/training/ActivityLogger.jsx';
import { useNachnote } from './src/training/useNachnote.js';
import { setzeMensch } from './src/lib/workoutCoach.js';
import { LiveSessionSheet } from './src/stunde/LiveSheet.jsx';
import { CoachBreakdownSheet } from './src/components/CoachBreakdownSheet.jsx';
import { alterAus, Geburtstag, cleanUsername, AppleLogo, ModePicker, CityField, SportWahl, PromptEditor, UsernameField, LegalSheet } from './src/profil/Einstellungen.jsx';
import { FriendsSheet, UserActionsSheet } from './src/freunde/Freunde.jsx';
import { nextWeekday, ChatGlyph, lastMsg, chatIds, isUnread, ChatSheet } from './src/nachrichten/Chat.jsx';
import { Scenes } from './src/ui/Szenen.jsx';
import { liveLabel, LiveActivity, placeOf, EventSheet } from './src/karte/Einheiten.jsx';
import { PlannedSheet } from './src/karte/Geplant.jsx';

import { useClubHub, ClubSheet, CreateClubSheet } from './src/karte/Clubs.jsx';


/** Erst einschalten, wenn „Mit Apple anmelden“ im Entwicklerkonto und in Supabase eingerichtet ist */
const APPLE_LOGIN = false;
const WATCHES = [
  { id: 'apple', name: 'Apple Watch', sub: 'Apple Health & Apple Watch' },
  { id: 'garmin', name: 'Garmin', sub: 'Garmin Connect' },
  { id: 'xiaomi', name: 'Xiaomi', sub: 'Mi Fitness' },
  { id: 'whoop', name: 'Whoop', sub: 'Strain & Recovery' },
  { id: 'coros', name: 'Coros', sub: 'Coros App' },
  { id: 'polar', name: 'Polar', sub: 'Polar Flow' },
];
const watchName = (id) => (WATCHES.find((w) => w.id === id) || {}).name || '';
const UUID = /^[0-9a-f-]{36}$/;
const msgId = () => (CLOUD ? uuid() : newId('m_'));

/* ────────────────────────────────────────────────────────────────────────────
   Apple Health (Capacitor-Plugin @capgo/capacitor-health) – nur in der iOS-App.
   Garmin, Whoop, Coros, Polar & Xiaomi schreiben ihre Trainings in Apple Health und kommen so mit.
   ──────────────────────────────────────────────────────────────────────────── */
const HK_SPORT = {
  running: 'run', runningTreadmill: 'run', trackAndField: 'run', hiking: 'hike', cycling: 'bike', bikingStationary: 'bike', handCycling: 'bike',
  swimming: 'swim', swimmingPool: 'swim', swimmingOpenWater: 'swim', tennis: 'tennis', tableTennis: 'tennis', badminton: 'tennis', squash: 'tennis', pickleball: 'tennis',
  functionalStrengthTraining: 'strength', traditionalStrengthTraining: 'strength', strengthTraining: 'strength', weightlifting: 'strength', coreTraining: 'strength',
  highIntensityIntervalTraining: 'hybrid', crossTraining: 'hybrid', mixedCardio: 'hybrid', bootCamp: 'hybrid', walking: 'walk',
  rowing: 'row', paddleSports: 'row', climbing: 'climb', yoga: 'yoga', pilates: 'yoga', mindAndBody: 'yoga', flexibility: 'yoga', boxing: 'martial', kickboxing: 'martial',
  martialArts: 'martial', soccer: 'football', americanFootball: 'football', basketball: 'basketball', volleyball: 'volleyball',
};
const HK_READ = ['steps', 'distance', 'calories', 'heartRate', 'workouts'];
const HealthBridge = {
  /** Berechtigung anfragen (iOS-Dialog). Wirft 'unavailable' im Web bzw. ohne HealthKit. */
  async connect() {
    const H = capPlugin('Health'); if (!H) throw new Error('unavailable');
    const a = await H.isAvailable();
    if (!a || a.available === false) throw new Error('unavailable');
    await H.requestAuthorization({ read: HK_READ, write: [] });
    return true;
  },
  /** Heute + 7 Tage Distanz/Kalorien (queryAggregated) und Workouts der letzten 30 Tage (queryWorkouts). */
  async read() {
    const H = capPlugin('Health'); if (!H) return null;
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const from = (n) => { const d = new Date(d0); d.setDate(d.getDate() - n); return d.toISOString(); };
    const end = new Date().toISOString();
    const [dist, cal, wk, st] = await Promise.all([
      H.queryAggregated({ dataType: 'distance', startDate: from(6), endDate: end, bucket: 'day', aggregation: 'sum' }).catch(() => null),
      H.queryAggregated({ dataType: 'calories', startDate: from(0), endDate: end, bucket: 'day', aggregation: 'sum' }).catch(() => null),
      H.queryWorkouts({ startDate: from(29), endDate: end, limit: 200, ascending: false }).catch(() => null),
      H.queryAggregated({ dataType: 'steps', startDate: from(30), endDate: end, bucket: 'day', aggregation: 'sum' }).catch(() => null),
    ]);
    // Schritte der letzten 31 Tage (zählt jedes iPhone – auch komplett ohne Smartwatch)
    const stepDays = ((st && st.samples) || []).map((s) => { const d = new Date(s.startDate); d.setHours(0, 0, 0, 0); return { t: d.getTime(), v: Math.max(0, Math.round(+s.value || 0)) }; }).filter((x) => Number.isFinite(x.t));
    const steps = stepDays.filter((x) => x.t >= d0.getTime()).reduce((t, x) => t + x.v, 0);
    // Ø-Herzfrequenz je Workout (falls Uhr/Brustgurt Puls in Apple Health schreibt)
    const rawW = (wk && wk.workouts) || [];
    const hrOf = async (w) => {
      try {
        const s = Date.parse(w.startDate); const e = w.endDate ? Date.parse(w.endDate) : s + (+w.duration || 0) * 1000;
        if (!Number.isFinite(s) || !(e > s)) return null;
        const res = await H.queryAggregated({ dataType: 'heartRate', startDate: new Date(s).toISOString(), endDate: new Date(e).toISOString(), bucket: 'day', aggregation: 'average' });
        const v = ((res && res.samples) || []).map((x) => +x.value).filter((x) => x >= 35 && x <= 230);
        return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
      } catch { return null; }
    };
    const hrs = await Promise.all(rawW.slice(0, 25).map(hrOf));
    const days = Array(7).fill(0);
    ((dist && dist.samples) || []).forEach((s) => {
      const d = new Date(s.startDate); d.setHours(0, 0, 0, 0);
      const i = 6 - Math.round((d0 - d) / 86400000); if (i >= 0 && i < 7) days[i] += Math.max(0, +s.value || 0) / 1000; // Meter → km
    });
    const kcal = ((cal && cal.samples) || []).reduce((t, s) => t + Math.max(0, +s.value || 0), 0);
    const workouts = rawW.map((w, i) => {
      const start = Date.parse(w.startDate); const min = Math.round((+w.duration || 0) / 60);
      if (!Number.isFinite(start) || min <= 0) return null;
      return {
        id: `hk:${String(w.platformId || `${w.startDate}:${w.workoutType}`).slice(0, 100)}`, sport: HK_SPORT[w.workoutType] || 'other', start,
        km: Math.round((Math.max(0, +w.totalDistance || 0) / 1000) * 100) / 100, min, kcal: w.totalEnergyBurned != null ? Math.round(+w.totalEnergyBurned || 0) : null, source: 'health',
        hr: hrs[i] || null,
      };
    }).filter(Boolean);
    return { today: { km: Math.round(days[6] * 100) / 100, kcal: Math.round(kcal), steps: Math.round(steps) }, days: days.map((v) => Math.round(v * 100) / 100), stepDays, workouts, at: Date.now() };
  },
};
/* ────────────────────────────────────────────────────────────────────────────
   14 · GERÄTERAHMEN, STATUSLEISTE, TAB-BAR MIT CHAT-BUBBLE, TOAST
   ──────────────────────────────────────────────────────────────────────────── */
const SCREEN_W = 393, SCREEN_H = 852, BODY_PAD = 14;
function useViewport() {
  const get = () => {
    if (typeof window === 'undefined') return { compact: false, scale: 1 };
    const vw = window.innerWidth, vh = window.innerHeight;
    const fw = SCREEN_W + BODY_PAD * 2, fh = SCREEN_H + BODY_PAD * 2;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return { compact: vw < 768 || (coarse && Math.min(vw, vh) < 768), scale: Math.min(1, (vh - 36) / fh, (vw - 36) / fw) };
  };
  const [v, setV] = useState(get);
  useEffect(() => {
    let raf = 0;
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setV(get())); };
    window.addEventListener('resize', f);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', f); };
  }, []);
  return v;
}
function StatusBar({ light }) {
  const now = useNow(20000); const d = new Date(now);
  const c = light ? '#fff' : C.ink;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[1200] flex h-[54px] items-start justify-between px-[30px] pt-[16px] transition-colors duration-300" style={{ color: c }}>
      <span className="tnum w-[62px] text-center text-f16 font-semibold tracking-[-0.01em]">{d.getHours()}:{pad2(d.getMinutes())}</span>
      <span className="flex items-center gap-[6px] pr-[2px] pt-[3px]">
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor" aria-hidden="true"><rect x="0" y="8" width="3.2" height="4" rx="1" /><rect x="4.8" y="5.5" width="3.2" height="6.5" rx="1" /><rect x="9.6" y="3" width="3.2" height="9" rx="1" /><rect x="14.4" y="0" width="3.2" height="12" rx="1" /></svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden="true"><path d="M8 2.4c2.4 0 4.6.9 6.2 2.5l1.3-1.3A10.4 10.4 0 0 0 8 .6 10.4 10.4 0 0 0 .5 3.6l1.3 1.3A8.6 8.6 0 0 1 8 2.4Zm0 3.5c1.4 0 2.8.6 3.8 1.5l1.3-1.3A7.2 7.2 0 0 0 8 4.1 7.2 7.2 0 0 0 2.9 6.1l1.3 1.3c1-.9 2.4-1.5 3.8-1.5Zm0 3.4c.6 0 1.1.2 1.5.6L8 11.4 6.5 9.9c.4-.4.9-.6 1.5-.6Z" /></svg>
        <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden="true"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" strokeOpacity=".4" /><rect x="2.2" y="2.2" width="19.6" height="8.6" rx="2.4" fill="currentColor" /><path d="M25 4.3v4.4c.8-.3 1.4-1.2 1.4-2.2S25.8 4.6 25 4.3Z" fill="currentColor" fillOpacity=".45" /></svg>
      </span>
    </div>
  );
}
function PhoneFrame({ compact, scale, children }) {
  if (compact) {
    return (
      <div className="cad cad-full fest fixed inset-y-0 bg-papier" style={{ left: 'env(safe-area-inset-left, 0px)', right: 'env(safe-area-inset-right, 0px)', '--top': 'max(env(safe-area-inset-top), 12px)', '--bot': 'max(env(safe-area-inset-bottom), 8px)' }}>
        {children}
        <div className="dreh ambient absolute inset-0 z-[2000] flex-col items-center justify-center text-center" role="status"><OrcaBild size={84} /><p className="serif mt-3 text-f24">Dreh dein Handy wieder hoch.</p></div>
      </div>
    );
  }
  const fw = SCREEN_W + BODY_PAD * 2, fh = SCREEN_H + BODY_PAD * 2;
  return (
    <div className="cad ambient fixed inset-0 flex items-center justify-center overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(42% 46% at 50% 54%, rgba(17,17,19,.10), rgba(17,17,19,0) 70%)' }} />
      <div className="relative shrink-0" style={{ width: fw, height: fh, transform: `scale(${scale})` }}>
        {[[118, 32], [174, 62], [246, 62]].map(([t, h], i) => <span key={i} aria-hidden className="absolute -left-[3px] w-[4px] rounded-l-[2px]" style={{ top: t, height: h, background: 'linear-gradient(90deg,#E4E4E9,#E4E4E9,#96969C)' }} />)}
        <span aria-hidden className="absolute -right-[3px] top-[204px] h-[96px] w-[4px] rounded-r-[2px]" style={{ background: 'linear-gradient(270deg,#E4E4E9,#E4E4E9,#96969C)' }} />
        <div className="absolute inset-0 rounded-[68px] p-[3px]"
          style={{ background: 'linear-gradient(145deg,#F3F3F6 0%,#E4E4E9 24%,#E4E4E9 52%,#96969C 78%,#F3F3F6 100%)', boxShadow: '0 1px 2px rgba(17,17,19,.12), 0 40px 80px -30px rgba(17,17,19,.45), 0 80px 140px -60px rgba(17,17,19,.35)' }}>
          <div className="h-full w-full rounded-[65px] bg-black p-[11px]" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
            <div className="relative h-full w-full overflow-hidden rounded-[54px] bg-papier" style={{ '--top': '54px', '--bot': '22px', WebkitMaskImage: '-webkit-radial-gradient(white, black)', isolation: 'isolate' }}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Vier Ansichten. Date ist nie ein eigener Tab, sondern höchstens ein Bereich neben Freunde. */
const TABS = [
  { id: 'takt', label: 'Heute', icon: TabOrca },
  { id: 'runden', label: 'Events', icon: CalendarDays },
  { id: 'post', label: 'Chat', icon: ChatGlyph },
  { id: 'date', label: 'Leute', icon: Users },
];
/** Schwebende Leiste aus klarem Glas, wie in iOS 26.
    Unter dem Finger hebt sich die Auswahl als Tropfen ab, vergrößert, was darunter liegt, und folgt. Loslassen wechselt den Tab. */
function TabBar({ tab, onTab, tabs: TABS, punkte }) {
  const i = Math.max(0, TABS.findIndex((t) => t.id === tab));
  const nav = useRef(null); const scrub = useRef(null); useLinse(nav);
  const frac = (x) => { const r = nav.current.getBoundingClientRect(); return clamp(((x - r.left - 5) / Math.max(1, r.width - 10)) * TABS.length - 0.5, -0.25, TABS.length - 0.75); };
  const end = (e, commit) => {
    const s = scrub.current; scrub.current = null; s?.griff?.los();
    if (!s || !s.on) return;
    driveTabPill(null);
    if (commit) { const k = clamp(Math.round(frac(e.clientX)), 0, TABS.length - 1); onTab(TABS[k].id); }
  };
  return (
    <div className="pointer-events-none absolute inset-x-0 z-[60] flex items-center gap-[10px] px-4" style={{ bottom: 'calc(var(--bot) + 6px)' }}>
      <nav ref={nav} className="glass-nav pointer-events-auto relative mx-auto flex h-[64px] w-full items-center rounded-full p-[5px]" aria-label="Hauptnavigation" data-tabs={TABS.length} style={{ touchAction: 'pan-y', maxWidth: 58 + TABS.length * 92 }}
        onPointerDown={(e) => { if (e.button > 0) return; const n = nav.current; scrub.current?.griff?.weg(); scrub.current = { id: e.pointerId, x: e.clientX, on: false, last: Math.round(frac(e.clientX)), griff: fass({ bahn: n, pille: n.querySelector('.tropfen'), grund: leiste, motiv: motivVon(n), plus: [20, 18] }) }; }}
        onPointerMove={(e) => {
          const s = scrub.current; if (!s || s.id !== e.pointerId) return;
          if (!s.on) { if (Math.abs(e.clientX - s.x) < 9) return; s.on = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
          const f = frac(e.clientX); driveTabPill(f);
          const k = clamp(Math.round(f), 0, TABS.length - 1); if (k !== s.last) { s.last = k; Haptics.micro(); }
        }}
        onPointerUp={(e) => end(e, true)} onPointerCancel={(e) => end(e, false)}>
        <LiquidPill index={i} className="tropfen absolute bottom-[5px] left-[5px] top-[5px] rounded-full"
          style={{ width: `calc((100% - 10px) / ${TABS.length})` }}
          />
        {TABS.map((t) => {
          const A = t.id === tab;
          return (
            <button key={t.id} type="button" onPointerDown={(e) => { if (e.button === 0) onTab(t.id); }} onClick={(e) => { if (e.detail === 0) onTab(t.id); }} aria-current={A ? 'page' : undefined} aria-label={punkte[t.id] > 0 ? `${t.label}, Neues` : t.label}
              className="tap relative z-[1] flex h-full shrink-0 flex-col items-center justify-center gap-[2px] px-1" style={{ width: `calc(100% / ${TABS.length})` }}>
              <span className="relative"><t.icon size={23} className={A ? 'text-obsidian' : 'text-grau'} />{punkte[t.id] > 0 && <span data-punkt="" className="absolute -right-[7px] -top-[3px] h-[9px] w-[9px] rounded-full bg-obsidian ring-2 ring-white" />}</span>
              <span className={`whitespace-nowrap text-f12 font-semibold tracking-[-0.005em] ${A ? 'text-obsidian' : 'text-grau'}`}>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

/** Banner aus Glas: wölbt sich aus einem Punkt auf, der Inhalt wird dabei scharf. Beim Gehen zieht es sich wieder zusammen. */
function GlasBanner({ von = 0, className, children, ...rest }) {
  const r = useRef(null); const ruhig = useReducedMotion(); useLinse(r);
  return (
    <motion.div ref={r} className={`chrome ${className}`} {...rest} initial={ruhig ? { opacity: 0 } : { y: von, scale: 0.62, opacity: 0 }} animate={ruhig ? { opacity: 1 } : { y: 0, scale: 1, opacity: 1 }} exit={ruhig ? { opacity: 0 } : { y: von * 0.6, scale: 0.78, opacity: 0, transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }}
      transition={{ type: 'spring', stiffness: 420, damping: 25, mass: 0.9, opacity: { duration: 0.14 } }}>
      <motion.span className="flex min-w-0 items-center" style={{ gap: 'inherit' }} initial={ruhig ? false : { opacity: 0, filter: 'blur(7px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 0.3, delay: 0.05, ease: EASE }}>{children}</motion.span>
    </motion.div>
  );
}

/** Meldung oben, direkt unter der Statusleiste, in jedem Bereich an derselben Stelle. Dort liegt nie ein Hauptknopf, und ein Tipp geht durch sie hindurch. */
function Toast({ toast }) {
  return (
    <div className="pointer-events-none absolute left-1/2 z-[1300] flex w-[calc(100%_-_40px)] -translate-x-1/2 justify-center" data-meldung="" style={{ top: 'calc(var(--top) + 6px)' }}>
      <AnimatePresence>
        {toast && (
          <GlasBanner key={toast.id} role="status" von={-26} className="max-w-full gap-2.5 rounded-[22px] py-2 pl-2 pr-4 text-f14 font-semibold">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-obsidian text-white">{toast.icon ? <toast.icon size={14} /> : <Check size={14} className="bold" />}</span>
            <span className="line-clamp-2 leading-[1.25]">{toast.text}</span>
          </GlasBanner>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Akt 3 / Wizard-Schritt 4: Health verbinden — Apple Health & Apple Watch hervorgehoben */
function BrandTile({ id, size = 44 }) {
  if (id === 'apple') {
    return (
      <span className="relative flex shrink-0 items-center justify-center rounded-[12px] bg-white shadow-[0_1px_2px_rgba(17,17,19,.1),inset_0_0_0_.5px_rgba(17,17,19,.08)]" style={{ width: size, height: size }}>
        <Heart size={Math.round(size * 0.5)} className="fill-obsidian text-obsidian" />
      </span>
    );
  }
  return (
    <span className="flex shrink-0 items-center justify-center rounded-[12px] bg-dunst text-f16 font-bold text-graphit shadow-[inset_0_0_0_.5px_rgba(17,17,19,.06)]" style={{ width: size, height: size }}>
      {watchName(id)[0]}
    </span>
  );
}
function WatchHub({ value, onConnect, onLater, bare = false, onDisconnect }) {
  const [sel, setSel] = useState(value || 'apple');
  const [phase, setPhase] = useState(value ? 'done' : 'idle');
  const [flash, setFlash] = useState(0);
  const [err, setErr] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (value) { setSel(value); setPhase('done'); } else setPhase((p) => (p === 'connecting' ? p : 'idle')); }, [value]);
  const connect = async () => {
    if (phase === 'connecting') return;
    setPhase('connecting'); setErr('');
    try {
      await HealthBridge.connect();
      if (!alive.current) return;
      setPhase('done'); setFlash((f) => f + 1); fx.sync(); onConnect(sel);
    } catch (x) {
      if (!alive.current) return;
      setPhase('idle');
      setErr(x && x.message === 'unavailable' ? 'Apple Health ist auf diesem Gerät nicht verfügbar.' : 'Kein Zugriff auf Apple Health. Erlaube ihn unter Einstellungen › Health › Datenzugriff.');
    }
  };
  const others = WATCHES.filter((w) => w.id !== 'apple');
  const row = (w, featured) => {
    const on = sel === w.id;
    return (
      <button type="button" role="radio" aria-checked={on} disabled={phase === 'connecting'} onClick={() => { setSel(w.id); if (phase === 'done' && w.id !== value) setPhase('idle'); }}
        className={`tap flex w-full items-center gap-3 text-left ${featured ? 'card rim rounded-[24px] p-3.5' : 'px-1 py-2.5'}`}>
        <BrandTile id={w.id} size={featured ? 48 : 40} />
        <span className="min-w-0 flex-1">
          <span className={`block font-semibold tracking-[-0.01em] ${featured ? 'text-f16' : 'text-f16'}`}>{featured ? 'Apple Health & Apple Watch' : w.name}</span>
          <span className="block truncate text-f12 text-grau">{featured ? 'Empfohlen · Workouts und Herzfrequenz' : w.sub}</span>
        </span>
        <span className={`flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full border transition-colors ${on ? 'border-obsidian bg-obsidian text-white' : 'border-[rgba(17,17,19,.2)]'}`}>
          {on && <Check size={13} className="bold" />}
        </span>
      </button>
    );
  };
  const head = !bare && (
    <div className="mb-5 px-1">
      <h2 className="serif text-f34 leading-[1.02]">Verbinde deine Uhr.</h2>
      <p className="mt-2 text-f14 leading-snug text-grau">Deine Workouts kommen direkt von deiner Uhr.</p>
    </div>
  );
  if (!IS_NATIVE) {
    return (
      <div className="relative">
        {head}
        <div className="card rim flex items-start gap-3 rounded-[24px] p-4">
          <BrandTile id="apple" size={48} />
          <span className="min-w-0 flex-1">
            <span className="block text-f16 font-semibold tracking-[-0.01em]">Health verbinden</span>
            <span className="mt-1 block text-f14 leading-snug text-grau">Kommt mit der iPhone-App: Apple Health mit Apple Watch, Garmin, Whoop und mehr. Bis dahin trackst du live mit dem Handy oder lädst eine .GPX-Datei hoch.</span>
          </span>
        </div>
        {onLater && !bare && <Press onClick={onLater} className="ink rauch mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">Weiter <ArrowRight size={18} /></Press>}
      </div>
    );
  }
  return (
    <div className="relative">
      {head}
      <div role="radiogroup" aria-label="Uhr auswählen">
        {row(WATCHES[0], true)}
        <div className="card mt-3 rounded-[24px] px-3 py-1">
          {others.map((w, i) => <div key={w.id} className={i ? 'border-t hair' : ''}>{row(w, false)}</div>)}
        </div>
      </div>
      <div className="relative mt-5">
        <AnimatePresence>
          {flash > 0 && (
            <motion.span key={flash} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -ml-[60px] -mt-[60px] h-[120px] w-[120px] rounded-full"
              style={{ background: 'radial-gradient(circle, rgba(17,17,19,.26), rgba(17,17,19,0) 68%)' }}
              initial={{ scale: 0.3, opacity: 1 }} animate={{ scale: 4.2, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 1.2, ease: EASE }} />
          )}
        </AnimatePresence>
        {phase === 'done' && sel === value ? (
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={spring}
            className="card relative flex h-[54px] items-center justify-center gap-2.5 rounded-full text-f16 font-semibold">
            <LiveDot size={9} /> Health aktiv <span className="font-normal text-grau">· {watchName(value)}</span>
          </motion.div>
        ) : (
          <Press onClick={connect} disabled={phase === 'connecting'} className="ink rauch relative flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
            {phase === 'connecting' ? <><Loader2 size={18} className="spin" /> Verbinde mit {watchName(sel)} …</> : <><Watch size={18} /> Verbinden</>}
          </Press>
        )}
      </div>
      {err && <p role="alert" className="mt-2 text-center text-f12 font-medium text-rot">{err}</p>}
      {onLater && phase !== 'done' && (
        <button type="button" onClick={onLater} className="tap mx-auto mt-3 block px-4 py-2 text-f14 font-medium text-grau">Später verbinden</button>
      )}
      {onDisconnect && value && phase === 'done' && (
        <button type="button" onClick={onDisconnect} className="tap mx-auto mt-3 block px-4 py-2 text-f14 font-medium text-rot">Verbindung trennen</button>
      )}
      <p className="mt-3 flex items-start gap-1.5 text-f12 leading-snug text-grau"><Lock size={12} className="mt-[1px] shrink-0" /> Nur Lesezugriff auf Trainings, Distanz, Kalorien & Herzfrequenz. Garmin, Whoop, Coros, Polar & Xiaomi kommen über Apple Health.</p>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   16 · ANMELDUNG — Apple (simuliert), E-Mail-Registrierung, Login
   ──────────────────────────────────────────────────────────────────────────── */
const AUTH_ERR = {
  email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
  password: 'Mindestens 8 Zeichen, davon eine Zahl.',
  exists: 'Für diese E-Mail gibt es schon einen Account.',
  credentials: 'E-Mail oder Passwort stimmen nicht.',
  quota: 'Der Gerätespeicher ist voll.',
  unconfirmed: 'Bitte bestätige zuerst deine E-Mail. Der Link liegt in deinem Postfach.',
  rate: 'Zu viele Versuche. Bitte warte einen Moment.',
  network: 'Keine Verbindung zum Server. Prüfe dein Internet.',
  disabled: 'Registrierungen sind gerade deaktiviert.',
  server: 'Der Server hat nicht geantwortet. Bitte versuche es erneut.',
  agb: 'Bitte akzeptiere AGB und Datenschutzerklärung.', daten: 'Ohne diese Einwilligung kann Orcaloo dein Training nicht bewerten.', born: 'Bitte wähle deinen Geburtstag.', jung: `${APP_NAME} ist ab 18 Jahren.`,
};
/** Der Geburtstag aus der Anmeldung wartet, bis das Konto steht, auch wenn dazwischen eine E-Mail bestätigt werden muss */
const BORN = 'cadence.v2.born'; const bornMerk = { setz: (b) => { try { localStorage.setItem(BORN, b); } catch { /* privater Modus */ } }, nimm: () => { try { const b = localStorage.getItem(BORN) || ''; localStorage.removeItem(BORN); return Number(alterAus(b)) >= 18 ? b : ''; } catch { return ''; } } };
/** Pflicht-Checkbox AGB/Datenschutz (Registrierung per E-Mail und Apple). */
function AgreeRow({ agree, setAgree, onOpen, error, shake = 0, daten = false }) {
  const box = useRef(null);
  useEffect(() => { if (shake && error) zeigeFehler(box.current); }, [shake]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mt-4">
      <label className="flex cursor-pointer items-start gap-2.5 text-left text-f14 leading-snug text-grau">
        <input ref={box} type="checkbox" checked={agree} aria-invalid={!!error} onChange={(e) => setAgree(e.target.checked)} className="peer sr-only" />
        <span aria-hidden className={`mt-[1px] flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-obsidian ${agree ? 'border-obsidian bg-obsidian text-white' : error ? 'border-rot bg-white' : 'border-[rgba(17,17,19,.25)] bg-white'}`}>{agree && <Check size={13} strokeWidth={3} />}</span>
        {daten ? <span>{`Ich willige ein, dass ${APP_NAME} meine Trainings- und Körperdaten für Note, Pact und Rivale verarbeitet. Widerruf jederzeit in den Einstellungen.`}</span> : <span>Ich akzeptiere die <button type="button" onClick={() => onOpen('agb')} className="font-semibold text-obsidian underline decoration-[rgba(17,17,19,.25)] underline-offset-2">AGB</button> und die <button type="button" onClick={() => onOpen('privacy')} className="font-semibold text-obsidian underline decoration-[rgba(17,17,19,.25)] underline-offset-2">Datenschutzerklärung</button> und bin mindestens 18 Jahre alt.</span>}
      </label>
      {error && <p role="alert" className="mt-1.5 text-f12 font-medium text-rot">{error}</p>}
    </div>
  );
}
function AuthScreen({ onAuthed, restoring = false, ab = 'start' }) {
  const [view, setView] = useState(ab);
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState({}); const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false); const [daten, setDaten] = useState(false); const [born, setBorn] = useState(''); const [legal, setLegal] = useState(null);
  const cardCtl = useShake(shake);
  const fail = (e) => { setErr(e); setShake((s) => s + 1); };
  /** Pflichtangabe vor jeder Registrierung */
  const gate = () => {
    if (!born) { fail({ born: AUTH_ERR.born }); return false; } const a = Number(alterAus(born)); if (!(a >= 18 && a <= 99)) { fail({ born: AUTH_ERR.jung }); return false; }
    if (!agree) { fail({ agb: AUTH_ERR.agb }); return false; } if (!daten) { fail({ daten: AUTH_ERR.daten }); return false; }
    bornMerk.setz(born); return true;
  };
  const startApple = async () => {
    if (!APPLE_LOGIN) return;
    SoundEngine.unlock();
    if (!gate()) return;
    setBusy(true);
    try { await ds.signInWithApple(); } catch (x) { setBusy(false); fail({ apple: AUTH_ERR[x.code] || AUTH_ERR.server }); }
  };
  const submit = async (e) => {
    e.preventDefault(); if (busy) return;
    const mail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { fail({ email: AUTH_ERR.email }); return; }
    const schwach = view === 'register' && passwortFehler(pw, mail); if (schwach) { fail({ pw: schwach }); return; }
    if (view === 'login' && !pw) { fail({ pw: 'Bitte gib dein Passwort ein.' }); return; }
    if (view === 'register' && !gate()) return;
    setBusy(true);
    try {
      const b = view === 'register' ? await ds.register({ email: mail, password: pw, einwilligung: new Date().toISOString() }) : await ds.login({ email: mail, password: pw });
      if (b && b.uid) Analytics.identify(b.uid);
      Analytics.track(view === 'register' ? EV.SIGNUP_COMPLETED : EV.LOGIN_COMPLETED, { method: 'email' }); if (view === 'register') schritt('konto_da');
      onAuthed(b);
    } catch (x) {
      setBusy(false); if (view === 'register' && x.code !== 'confirm') schritt('konto_fehler');
      if (x.code === 'confirm') { setView('confirm'); setPw(''); setErr({}); return; }
      if (x.code === 'exists') fail({ email: AUTH_ERR.exists, exists: true });
      else if (x.code === 'credentials') fail({ pw: AUTH_ERR.credentials });
      else if (x.code === 'email') fail({ email: AUTH_ERR.email });
      else if (x.code === 'password') fail({ pw: AUTH_ERR.password });
      else if (x.code === 'unconfirmed') fail({ email: AUTH_ERR.unconfirmed });
      else fail({ pw: AUTH_ERR[x.code] || 'Das hat nicht geklappt. Bitte versuche es erneut.' });
    }
  };
  const go = (v) => { setView(v); setErr({}); setPw(''); setShow(false); };
  useEffect(() => { if (view === 'register') schritt('anmelden_auf'); }, [view]);
  const angaben = <><div className="mt-3"><Geburtstag value={born} onChange={(b) => { setBorn(b); setErr({}); }} error={err.born} shake={err.born ? shake : 0} /></div><AgreeRow agree={agree} setAgree={(v) => { setAgree(v); setErr({}); }} onOpen={setLegal} error={err.agb} shake={shake} /><AgreeRow daten agree={daten} setAgree={(v) => { setDaten(v); setErr({}); }} onOpen={setLegal} error={err.daten} shake={shake} /></>;
  return (
    <Seite className="px-5" oben={40}>
      <motion.div className="flex flex-col items-center text-center" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}>
        <AppIcon size={132} ziel />
        <OrcaWort x={24} className="mt-4" />
        <p className="serif mt-5 text-f24 leading-[1.08] text-graphit">{BRAND.TAGLINE}</p>
      </motion.div>
      <div className="min-h-[24px] flex-1" />
      <motion.div layout animate={cardCtl} transition={{ layout: { duration: 0.45, ease: EASE } }} className="card rim rounded-[32px] p-5" data-gruppe="">
        <AnimatePresence mode="wait" initial={false}>
          {view === 'start' ? (
            <motion.div key="start" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <p className="text-center text-f16 font-medium leading-snug text-graphit">{BRAND.CLAIM}</p>
              {APPLE_LOGIN && <Press onClick={startApple} disabled={busy || restoring} className="ink rauch mt-4 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
                {busy || restoring ? <Loader2 size={18} className="spin" /> : <><AppleLogo size={17} color="#fff" /> Mit Apple fortfahren</>}
              </Press>}
              {err.apple && <p role="alert" className="mt-1.5 text-center text-f12 font-medium text-rot">{err.apple}</p>}
              <Press onClick={() => go('register')} className={`${APPLE_LOGIN ? 'card mt-3' : 'ink rauch mt-4'} flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold`}>
                <Mail size={18} /> Mit E-Mail registrieren
              </Press>
              {APPLE_LOGIN && angaben}
              <button type="button" onClick={() => go('login')} className="tap mx-auto mt-3 block py-1 text-f14 text-grau">Bereits einen Account? <span className="font-semibold text-obsidian">Anmelden</span></button>
            </motion.div>
          ) : view === 'confirm' ? (
            <motion.div key="confirm" className="text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <span className="ink mx-auto flex h-12 w-12 items-center justify-center rounded-full"><Mail size={20} /></span>
              <p className="serif mt-3 text-f24 leading-[1.05]">Fast geschafft.</p>
              <p className="mt-2 text-f14 leading-relaxed text-grau">Wir haben dir einen Bestätigungslink an <b className="font-semibold text-obsidian">{email.trim()}</b> geschickt. Tippe darauf und melde dich danach hier an.</p>
              <Press onClick={() => go('login')} className="ink rauch mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">Zur Anmeldung <ArrowRight size={18} /></Press>
            </motion.div>
          ) : view === 'vergessen' ? (
            <motion.div key="vergessen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}><Vergessen mail={email.trim()} setMail={setEmail} onZurueck={() => go('login')} onAuthed={onAuthed} fehlerText={(x) => AUTH_ERR[x && x.code] || AUTH_ERR.server} /></motion.div>
          ) : (
            <motion.form key={view} onSubmit={submit} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <div className="mb-4 flex items-center gap-2">
                <IconBtn label="Zurück" onClick={() => go('start')} size={34} tone="soft"><ChevronLeft size={18} /></IconBtn>
                <h2 className="text-f18 font-semibold tracking-[-0.02em]">{view === 'register' ? 'Account erstellen' : 'Willkommen zurück'}</h2>
              </div>
              {view === 'register' && <p className="-mt-1 mb-4 text-f14 leading-snug text-grau">{BRAND.CLAIM}</p>}
              <Field label="E-Mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@beispiel.de"
                value={email} onChange={(e) => { setEmail(e.target.value); setErr({}); }} error={err.email} />
              {err.exists && <button type="button" onClick={() => go('login')} className="tap mt-1 text-f14 font-semibold text-obsidian">Stattdessen anmelden</button>}
              <Field className="mt-3" label="Passwort" type={show ? 'text' : 'password'} autoComplete={view === 'register' ? 'new-password' : 'current-password'} placeholder={view === 'register' ? 'Mindestens 8 Zeichen' : 'Dein Passwort'}
                value={pw} onChange={(e) => { setPw(e.target.value); setErr({}); }} error={err.pw} hint={view === 'register' ? 'Mindestens 8 Zeichen, davon eine Zahl.' : undefined}
                right={<button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Passwort verbergen' : 'Passwort anzeigen'} className="tap flex h-[40px] w-[40px] items-center justify-center rounded-full text-grau">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>} />
              {view === 'register' && angaben}
              <Press type="submit" disabled={busy} className="ink rauch mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
                {busy ? <Loader2 size={18} className="spin" /> : view === 'register' ? 'Account erstellen' : 'Anmelden'}
              </Press>
              {view === 'login' && <button type="button" onClick={() => go('vergessen')} className="tap mx-auto mt-3 block h-[40px] px-3 text-f14 font-medium text-grau">Passwort vergessen?</button>}
              <button type="button" onClick={() => go(view === 'register' ? 'login' : 'register')} className={`tap mx-auto ${view === 'login' ? 'mt-0' : 'mt-3.5'} block py-1 text-f14 text-grau`}>
                {view === 'register' ? <>Bereits einen Account? <span className="font-semibold text-obsidian">Anmelden</span></> : <>Noch kein Account? <span className="font-semibold text-obsidian">Registrieren</span></>}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
      <p className="mt-4 px-4 text-center text-f12 leading-snug text-grau">{ds.cloud ? 'Konto, Profil und Chats werden verschlüsselt übertragen und geräteübergreifend synchronisiert.' : 'Demo-Modus: Deine Daten bleiben auf diesem Gerät.'}</p>
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
    </Seite>
  );
}

const WIZ = { 1: { t: 'Wer bist du?', s: 'Ein Foto kannst du später hinzufügen.' }, 2: { t: 'Dein Sport.', s: 'Wähl alles aus, was du machst.' }, 5: { t: 'Nur Sport oder auch Date?', s: 'Jederzeit änderbar.' } };
function Wizard({ profile, setProfile, onFinish, onExit, notify }) {
  const { uid } = useApp() || {};
  const wStep = clamp(profile.step || 1, 1, 5);
  const step = wStep === 3 || wStep === 4 ? 5 : wStep; // Zero-Friction: Name/Stadt → Sport → Modus · Foto & Prompts kommen später
  const pos = [1, 2, 5].indexOf(step) + 1;
  const [uState, setUState] = useState('idle'); const [ohneGeb] = useState(!profile.born); // schon bei der Anmeldung angegeben
  const [dir, setDir] = useState(1);
  const [err, setErr] = useState({}); const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const body = useRef(null); const seite = useRef(null); const kb = useTastaturHoehe(true, seite);
  const set = (patch) => { setProfile(patch); setErr({}); };
  const go = (n) => {
    if (n > step) { Analytics.track(EV.ONBOARDING_STEP_COMPLETED, { step }); schritt(step === 1 ? 'profil1' : 'profil2'); }
    setDir(n > step ? 1 : -1); setProfile({ step: n }); setErr({}); if (body.current) body.current.scrollTop = 0;
  };
  const fail = (e) => { setErr(e); setShake((s) => s + 1); };
  const nextStep = async () => {
    if (step === 1) {
      const e = {};
      if (!/\p{L}.*\p{L}/u.test(profile.name)) e.name = 'Bitte gib deinen Vornamen ein.';
      if (!USERNAME_RE.test(profile.username || '')) e.username = '3–20 Zeichen, nur a–z, 0–9, . und _';
      else if (uState === 'taken') e.username = `@${profile.username} ist bereits vergeben.`;
      else if (uState === 'checking') e.username = 'Einen Moment. Die Verfügbarkeit wird noch geprüft.';
      const age = Number(alterAus(profile.born)); // immer aus dem Geburtstag gerechnet: Das Alter allein fehlt, wenn jemand mittendrin aufgehört hat
      if (!profile.born) e.age = 'Bitte wähle deinen Geburtstag.'; else if (!Number.isFinite(age) || age < 18 || age > 99) e.age = `${APP_NAME} ist ab 18 Jahren.`;
      if (profile.city.trim().length < 2) e.city = 'Wo trainierst du? Stadt eingeben oder Standort nutzen.';
      if (Object.keys(e).length) { fail(e); return; }
      if (!profile.coords) {
        setBusy(true);
        const c = await Geo.geocodeCity(profile.city.trim());
        setBusy(false);
        if (c) setProfile({ coords: { lat: c.lat, lng: c.lng } });
      }
      setProfile({ born: profile.born, age: String(age) }); go(2); return;
    }
    if (step === 2) { if (!profile.sports.length) { fail({ sports: 'Wähle mindestens eine Sportart.' }); return; } go(5); return; }
    schritt('profil3'); onFinish();
  };
  const W = WIZ[step];
  return (
    <div ref={seite} className="ambient platz absolute inset-0 flex flex-col" style={{ paddingBottom: kb }}>
      <div className="shrink-0 px-5" style={{ paddingTop: 'calc(var(--top) + 6px)' }}>
        <div className="flex h-[40px] items-center gap-2">
          {step > 1 ? <IconBtn label="Zurück" onClick={() => go(step === 5 ? 2 : step - 1)} size={36} tone="card"><ChevronLeft size={19} /></IconBtn>
            : <IconBtn label="Abmelden" onClick={onExit} size={36} tone="card"><X size={17} /></IconBtn>}
          <span className="tnum flex-1 text-f14 font-semibold text-grau">Schritt {pos} von 3</span>
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <span key={i} className="h-[4px] flex-1 overflow-hidden rounded-full bg-[rgba(17,17,19,.1)]">
              <motion.span className="block h-full w-full origin-left rounded-full bg-obsidian" initial={false} animate={{ scaleX: i <= pos ? 1 : 0 }} transition={{ duration: 0.5, ease: EASE }} />
            </span>
          ))}
        </div>
      </div>
      <div ref={body} data-tasten="" className="noscroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-6">
        <span aria-hidden className="auslauf-oben" />
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div key={step} custom={dir} initial={{ opacity: 0, x: dir * 36 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -36 }} transition={{ duration: 0.26, ease: EASE }}>
            <h1 className="serif mt-6 text-f34 leading-[1.02]">{W.t}</h1>
            <p className="mb-6 mt-2 text-f14 leading-snug text-grau">{W.s}</p>
            {step === 1 && (
              <div className="flex flex-col gap-4">
                <Field label="Vorname" value={profile.name} onChange={(e) => set({ name: kurz(e.target.value, 24) })} error={err.name} shake={err.name ? shake : 0} autoComplete="given-name" placeholder="Dein Vorname" />
                <UsernameField value={profile.username || ''} uid={uid} onChange={(v) => set({ username: v })} onStatus={setUState} error={err.username} shake={err.username ? shake : 0} />
                {(ohneGeb || err.age) && <Geburtstag value={profile.born || ''} onChange={(born) => set({ born, age: alterAus(born) })} error={err.age} shake={err.age ? shake : 0} />}
                <CityField city={profile.city} error={err.city} shake={err.city ? shake : 0} notify={notify} onPick={(v) => set(v)} />
              </div>
            )}
            {step === 2 && (
              <div>
                <SportWahl p={profile} set={set} />
                {err.sports && <p role="alert" className="mt-3 text-f14 font-medium text-rot">{err.sports}</p>}
              </div>
            )}
            {step === 5 && <ModePicker value={profile.mode} onChange={(m) => set({ mode: m })} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="relative z-[2] shrink-0 px-5 pt-2" style={{ paddingBottom: kb ? 10 : 'calc(var(--bot) + 14px)' }}>
        <Press onClick={nextStep} disabled={busy} className="ink rauch flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
          {busy ? <Loader2 size={18} className="spin" /> : step === 5 ? `${APP_NAME} starten` : <>Weiter <ArrowRight size={18} /></>}
        </Press>
      </div>
    </div>
  );
}

function HomeTab() {
  const { upcoming } = useApp();
  return <TaktTab gleich={!!upcoming && upcoming.start - Date.now() < 2 * 3600000} termin={upcoming ? <LiveActivity key={upcoming.id} s={upcoming} /> : null} />;
}
const FILL = {
  coffee: { title: 'Kaffee', sub: 'Frisch gebrüht' },
  matcha: { title: 'Matcha', sub: 'Frisch aufgeschäumt', top: '#F3F3F6', bot: '#96969C', foam: '#FFFFFF', straw: '#58585E', ice: true },
  smoothie: { title: 'Smoothie', sub: 'Frisch gemixt', top: '#E4E4E9', bot: '#58585E', foam: '#FFFFFF', straw: '#3A3A3F', ice: false },
  breakfast: { title: 'Frühstück', sub: 'Frisch aus dem Ofen' },
  route: { title: 'Route', sub: 'Gewinner:in wählt die Strecke' },
};
let sceneSeq = 0;
function DrinkFill({ kind = 'coffee', size = 44 }) {
  const reduce = useReducedMotion(); const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const F = FILL[kind] || FILL.coffee;
  const T = reduce ? { duration: 0 } : { duration: 1.2, ease: EASE };
  const steam = (xs, y0) => xs.map((x, i) => (
    <motion.path key={x} d={`M${x} ${y0} c-3 -4 3 -6 0 -10 s3 -6 0 -9`} stroke="#E4E4E9" strokeWidth="1.4" strokeLinecap="round"
      initial={{ opacity: 0, y: 4 }} animate={reduce ? { opacity: 0.7, y: 0 } : { opacity: [0, 0.85, 0], y: [4, -5] }}
      transition={reduce ? { duration: 0 } : { delay: 0.8 + i * 0.28, duration: 1.3, repeat: Infinity, repeatDelay: 0.15 }} />
  ));
  const box = { width: size, height: size * 1.25, viewBox: '0 0 64 80', fill: 'none', 'aria-hidden': 'true', className: 'shrink-0' };
  if (kind === 'breakfast') return (
    <svg {...box}>
      <defs>
        <radialGradient id={`bw${uid}`}><stop offset="0" stopColor="#C9CACF" stopOpacity=".9" /><stop offset="1" stopColor="#C9CACF" stopOpacity="0" /></radialGradient>
        <linearGradient id={`bc${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C9CACF" /><stop offset="1" stopColor="#3A3A3F" /></linearGradient>
      </defs>
      <motion.circle cx="32" cy="52" r="28" fill={`url(#bw${uid})`} initial={{ opacity: reduce ? 0.8 : 0 }} animate={{ opacity: 0.8 }} transition={{ delay: reduce ? 0 : 0.5, duration: reduce ? 0 : 0.8 }} />
      <ellipse cx="32" cy="64" rx="26" ry="7" fill="#F3F3F6" stroke="#E4E4E9" strokeWidth="1.4" />
      <motion.g initial={{ y: reduce ? 0 : -16, opacity: reduce ? 1 : 0 }} animate={{ y: 0, opacity: 1 }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }}>
        <path d="M11 56 C 15 40, 49 40, 53 56 C 47 51, 41 53, 32 59 C 23 53, 17 51, 11 56 Z" fill={`url(#bc${uid})`} stroke="#3A3A3F" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M23 46 L26.5 56 M32 43.5 V58 M41 46 L37.5 56" stroke="#3A3A3F" strokeOpacity=".55" strokeWidth="1.1" strokeLinecap="round" />
      </motion.g>
      {steam([26, 38], 38)}
    </svg>
  );
  if (kind === 'route') return (
    <svg {...box}>
      <rect x="6" y="10" width="52" height="62" rx="12" fill="#F3F3F6" />
      <path d="M6 44 H58 M30 10 V72" stroke="#E4E4E9" strokeWidth="1.2" />
      <circle cx="16" cy="62" r="3.2" fill="#111113" />
      <motion.path d="M16 62 C 24 48, 12 40, 28 34 S 46 30, 46 22" stroke="#111113" strokeWidth="2.2" strokeLinecap="round"
        initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={T} />
      <motion.path d="M46 6 c-4.4 0 -7.5 3.2 -7.5 7.3 c0 5.3 7.5 11.7 7.5 11.7 s7.5 -6.4 7.5 -11.7 c0 -4.1 -3.1 -7.3 -7.5 -7.3 z" fill="#111113"
        initial={{ y: reduce ? 0 : -10, opacity: reduce ? 1 : 0 }} animate={{ y: 0, opacity: 1 }} transition={reduce ? { duration: 0 } : { delay: 1.0, type: 'spring', stiffness: 420, damping: 18 }} />
      <circle cx="46" cy="13.3" r="2.4" fill="#FBFBFC" />
    </svg>
  );
  const glassy = kind === 'matcha' || kind === 'smoothie';
  const glass = 'M14 18 H50 L46 72 Q45.5 75 42.5 75 H21.5 Q18.5 75 18 72 Z';
  const cup = 'M11 32 H49 V58 Q49 72 35 72 H25 Q11 72 11 58 Z';
  return (
    <svg {...box}>
      <defs>
        <clipPath id={`dc${uid}`}><path d={glassy ? glass : cup} /></clipPath>
        <linearGradient id={`dg${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={glassy ? F.top : '#3A3A3F'} /><stop offset="1" stopColor={glassy ? F.bot : '#3A3A3F'} /></linearGradient>
      </defs>
      {!glassy && steam([26, 34], 27)}
      <g clipPath={`url(#dc${uid})`}>
        <motion.g initial={{ y: reduce ? 0 : 54 }} animate={{ y: 0 }} transition={T}>
          {glassy ? (
            <>
              <rect x="8" y="30" width="48" height="50" fill={`url(#dg${uid})`} />
              <rect x="8" y="25" width="48" height="6.5" rx="3" fill={F.foam} />
              {F.ice ? (
                <>
                  <rect x="22" y="38" width="10" height="10" rx="2.5" stroke="rgba(255,255,255,.75)" strokeWidth="1.2" transform="rotate(-12 27 43)" />
                  <rect x="33" y="47" width="9" height="9" rx="2.5" stroke="rgba(255,255,255,.6)" strokeWidth="1.2" transform="rotate(10 37 51)" />
                </>
              ) : (
                <>
                  <circle cx="26" cy="44" r="2" fill="rgba(255,255,255,.45)" /><circle cx="37" cy="52" r="1.6" fill="rgba(255,255,255,.4)" /><circle cx="30" cy="60" r="1.3" fill="rgba(255,255,255,.35)" />
                </>
              )}
            </>
          ) : (
            <>
              <rect x="8" y="38" width="48" height="40" fill={`url(#dg${uid})`} />
              <motion.path d="M-8 38 q6 -3 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V42 H-8 Z" fill="#C9CACF"
                animate={reduce ? undefined : { x: [0, -12] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }} />
            </>
          )}
        </motion.g>
        {glassy && !reduce && <motion.path d="M0 80 L7 80 L17 12 L10 12 Z" fill="rgba(255,255,255,.4)" initial={{ x: -18, opacity: 0 }} animate={{ x: 54, opacity: [0, 1, 0] }} transition={{ delay: 1.0, duration: 0.9, ease: EASE }} />}
      </g>
      {glassy ? (
        <>
          <path d={glass} stroke="#96969C" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M39 5 L34 44" stroke={F.straw} strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d={cup} stroke="#96969C" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M49 40 h4 a7 7 0 0 1 0 14 h-4" stroke="#96969C" strokeWidth="1.6" />
          <path d="M5 76 H55" stroke="#E4E4E9" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
function GateBarrier({ ok, reduce }) {
  const d = (v) => (reduce ? 0 : v);
  return (
    <motion.div className="relative h-[120px] w-[204px]" animate={ok || reduce ? undefined : { x: [0, -12, 11, -8, 6, -3, 0] }} transition={{ delay: 0.25, duration: 0.5, ease: 'easeOut' }}>
      {ok && <motion.span aria-hidden className="absolute left-1/2 top-1/2 -ml-[120px] -mt-[120px] h-[240px] w-[240px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(243,243,246,.6), rgba(228,228,233,0) 68%)' }}
        initial={{ opacity: 0, scale: reduce ? 1 : 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: d(0.55), duration: d(0.8), ease: EASE }} />}
      <span className="absolute bottom-[8px] left-[12px] right-[12px] h-[6px] rounded-full bg-[rgba(17,17,19,.10)]" />
      <span className="absolute bottom-[14px] left-[24px] h-[78px] w-[14px] rounded-[7px] bg-obsidian" />
      <span className="absolute bottom-[14px] right-[26px] h-[64px] w-[10px] rounded-[5px] bg-linie" />
      <motion.span className="absolute left-[31px] top-[34px] h-[12px] w-[152px] origin-left rounded-full" style={{ background: 'repeating-linear-gradient(90deg,#111113 0 16px,#FBFBFC 16px 30px)', boxShadow: '0 0 0 1.5px #111113' }}
        initial={{ rotate: 0 }} animate={{ rotate: ok ? -78 : 0 }} transition={{ delay: d(0.35), duration: d(0.9), ease: EASE }} />
      <span className="absolute left-[22px] top-[31px] h-[18px] w-[18px] rounded-full bg-obsidian ring-4 ring-papier" />
    </motion.div>
  );
}

/** Eine Ansicht rechnet nur neu, wenn sich ihre Daten ändern, nicht wenn irgendwo ein Blatt aufgeht */
const Ansicht = { takt: React.memo(HomeTab), runden: React.memo(RundenTab), post: React.memo(NachrichtenTab), date: React.memo(DateTab) };
function SceneHost() {
  const layer = useContext(LayerCtx); const reduce = useReducedMotion();
  const { openLive } = useApp();
  const [sc, setSc] = useState(null);
  useEffect(() => Scenes.on((x) => { sceneSeq += 1; setSc({ ...x, k: sceneSeq }); }), []);
  useEffect(() => {
    if (!sc) return undefined;
    const gate = sc.type === 'gate';
    const hz = setTimeout(() => {
      if (gate) { if (sc.ok) Haptics.success(); else Haptics.error(); } else Haptics.tap();
    }, reduce || sc.type === 'drink' ? 0 : sc.ok ? 700 : 250);
    const dur = sc.type === 'drink' ? 1900 : gate ? (sc.ok ? 1700 : 0) : 1850; // abgewiesen: bleibt stehen (CTA)
    const t = dur ? setTimeout(() => setSc(null), dur) : 0;
    return () => { clearTimeout(hz); clearTimeout(t); };
  }, [sc, reduce]);
  if (!layer) return null;
  const close = () => setSc(null);
  const d = (v) => (reduce ? 0 : v);
  const glass = { background: 'rgba(251,251,252,.96)' };
  return createPortal(
    <AnimatePresence>
      {sc && sc.type === 'drink' && (
        <motion.div key={sc.k} className="pointer-events-none absolute inset-x-0 z-[130] flex justify-center px-6" style={{ bottom: 'calc(var(--bot) + 96px)' }}
          exit={{ opacity: 1, transition: { duration: 0.22 } }}>
          <GlasBanner von={22} role="button" tabIndex={0} onClick={close} aria-label="Schließen" className="pointer-events-auto cursor-pointer gap-3.5 rounded-[26px] py-3 pl-3.5 pr-5 text-left">
            <DrinkFill kind={sc.kind} size={42} />
            <span className="min-w-0"><span className="block text-f16 font-semibold">{(FILL[sc.kind] || FILL.coffee).title}</span><span className="block max-w-[210px] truncate text-f12 text-grau">{sc.text || (FILL[sc.kind] || FILL.coffee).sub}</span></span>
          </GlasBanner>
        </motion.div>
      )}
      {sc && sc.type === 'gate' && (
        <motion.div key={sc.k} role={sc.ok ? 'status' : 'alertdialog'} aria-live="assertive" aria-label={sc.ok ? 'Zutritt gewährt' : 'Kein Zutritt'} onClick={close}
          className="pointer-events-auto absolute inset-0 z-[130] flex flex-col items-center justify-center px-8 text-center" style={glass}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          <GateBarrier ok={sc.ok} reduce={reduce} />
          <motion.p className={`mt-6 text-f12 font-semibold uppercase tracking-[0.14em] ${sc.ok ? 'text-obsidian' : 'text-grau'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.3) }}>Türsteher · {sc.club}</motion.p>
          <motion.p className={`serif mt-2 leading-[1.08] ${sc.ok ? 'text-f34' : 'text-f24'}`} initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(sc.ok ? 0.6 : 0.45), duration: 0.6, ease: EASE }}>{sc.ok ? 'Zutritt gewährt' : sc.line}</motion.p>
          <motion.p className="mt-2 text-f16 text-graphit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.7) }}>{sc.ok ? (sc.ask ? 'Deine Anfrage geht jetzt an den Club' : 'Willkommen im Club') : sc.meta}</motion.p>
          {!sc.ok && (
            <motion.div className="mt-5 w-full max-w-[290px]" onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(0.8), duration: 0.5, ease: EASE }}>
              <div className="h-[8px] overflow-hidden rounded-full bg-[rgba(17,17,19,.08)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamp(num0(sc.progress), 0, 1) * 100)}>
                <motion.div className="h-full origin-left rounded-full bg-obsidian" initial={{ scaleX: reduce ? clamp(num0(sc.progress), 0, 1) : 0 }} animate={{ scaleX: clamp(num0(sc.progress), 0, 1) }} transition={{ delay: d(0.95), duration: d(0.8), ease: EASE }} />
              </div>
              <p className="tnum mt-1.5 text-right text-f12 text-grau">{Math.round(clamp(num0(sc.progress), 0, 1) * 100)} % geschafft</p>
              <Press onClick={() => { close(); setTimeout(openLive, reduce ? 0 : 380); }} className="ink rauch mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={16} /> Jetzt erlaufen</Press>
              <button type="button" onClick={close} className="tap mt-1 h-[40px] w-full text-f14 font-semibold text-grau">Später</button>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    layer,
  );
}
/* Gym-PRs: geschätztes 1RM (Epley) */
const DUEL_KEY = 'cadence.v2.duel';
/* ────────────────────────────────────────────────────────────────────────────
   24 · APP — Phasen (Intro · Anmeldung · Assistent · App), Zustand, Persistenz, Simulation
   ──────────────────────────────────────────────────────────────────────────── */
const REPLIES = [
  'Klingt gut! Welche Pace schwebt dir vor?',
  'Sehr gern. Ich bin diese Woche ziemlich flexibel.',
  'Haha, genau mein Humor. Schick mir einfach einen Vorschlag über das Plus.',
  'Perfekt. Und danach Kaffee?',
  'Bin dabei, sag einfach, wann.',
];
function chatSession(me, partnerId, idea) {
  const home = me.coords || DEFAULT_CENTER;
  return { ...idea, id: newId('p_'), short: idea.km ? `${idea.km} km` : idea.title, lat: Math.round(home.lat * 100) / 100, lng: Math.round(home.lng * 100) / 100, place: idea.place || '', pace: idea.sport === 'run' || idea.sport === 'trail' ? `${paceStr((me.pace || 330) + 15)} /km` : 'Locker' };
}
function seedData(profile) {
  const now = Date.now(); const day = dayKey(now);
  const lena = byId('lena'); if (!lena) return { ...EMPTY_DATA(), seeded: true };
  const idea = { sport: 'run', title: '6 km Locker + Kaffee', start: nextWeekday(6, 9).getTime(), dur: 75, km: 6 };
  const s = chatSession(profile, 'lena', idea);
  return {
    ...EMPTY_DATA(), seeded: true,
    matches: { lena: { at: now - 3 * 3600000, day, via: 'seed' } },
    friends: { noah: { status: 'pending', dir: 'in', at: now - 3600000 } },
    chats: {
      lena: [
        { id: newId('m_'), from: 'lena', type: 'text', text: `Hey ${firstName(profile.name)}! Laut unseren Uhren laufen wir fast exakt dieselbe Pace.`, ts: now - 2.6 * 3600000 },
        { id: newId('m_'), from: 'lena', type: 'text', text: 'Lust auf eine lockere Runde am Wochenende? Danach Kaffee geht auf mich.', ts: now - 2.5 * 3600000 },
        { id: newId('m_'), from: 'lena', type: 'proposal', session: s, status: 'pending', ts: now - 2.4 * 3600000 },
      ],
    },
    reads: {},
  };
  // eslint-disable-next-line no-unreachable
  void lena;
}

/** Nie wieder weißer Bildschirm: ruhige Fehlerseite mit Neu laden / Cache zurücksetzen. */
class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { absturz(error, String((info && info.componentStack) || '').trim().split('\n').slice(0, 4).map((z) => z.trim().replace(/\s*\(.*$/, '')).join(' < ')); try { console.error(APP_NAME, error, info && info.componentStack); } catch { /* ignore */ } }
  reset() {
    try { Object.keys(localStorage).filter((k) => k.startsWith('cadence.v2.')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
    location.reload();
  }
  render() {
    if (!this.state.error) return this.props.children;
    const btn = { height: 50, borderRadius: 999, border: 0, fontSize: 16, fontWeight: 500, width: '100%', cursor: 'pointer' };
    return (
      <div role="alert" style={{ position: 'fixed', inset: 0, background: C.bg, color: C.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px 28px', textAlign: 'center', fontFamily: '-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif' }}>
        <p style={{ fontSize: 18, fontWeight: 500, letterSpacing: '-0.02em', margin: 0 }}>Kurz gestolpert.</p>
        <p style={{ fontSize: 14, color: '#58585E', margin: '8px 0 0', maxWidth: 320, lineHeight: 1.4 }}>{`Lade ${APP_NAME} neu, dann geht es weiter. Deine Workouts und Chats sind gespeichert.`}</p>
        <div style={{ marginTop: 22, width: '100%', maxWidth: 320, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" onClick={() => location.reload()} style={{ ...btn, background: C.ink, color: '#fff' }}>Neu laden</button>
          <button type="button" onClick={() => this.reset()} style={{ ...btn, background: 'rgba(17,17,19,.06)', color: C.ink }}>Hilft das nicht: App zurücksetzen</button>
        </div>
      </div>
    );
  }
}
export default function App() {
  return <ErrorBoundary><CadenceApp /></ErrorBoundary>;
}
function CadenceApp() {
  const { compact, scale } = useViewport();
  const boot = useMemo(() => ds.snapshot(), []);
  const initialPhase = boot.uid ? (boot.profile.onboarded ? 'app' : 'wizard') : boot.device.introSeen ? 'auth' : 'intro';
  const [phase, setPhase] = useState(initialPhase); const lang = useSprache(); // Sprachwechsel zeichnet alles neu
  useEffect(() => { document.title = wahl(BRAND.META_TITLE, `${APP_NAME} – Meet people through sport`, `${APP_NAME} – Rencontrer des gens par le sport`); }, [lang]);
  const [tutorial, setTutorial] = useState(!boot.device.tutorialSeen); const tutorialZu = useCallback(() => { setTutorial(false); ds.setDevice({ tutorialSeen: true }); }, []);
  const [uid, setUid] = useState(boot.uid);
  const [profile, setProfileState] = useState(boot.profile);
  const [data, setDataState] = useState(boot.data);
  const [neuAuf, setNeuAuf] = useState(false); const [rbWoche, setRbWoche] = useState(null); const [ersteWeg, setErsteWeg] = useState(0);
  const [events, setEvents] = useState(boot.events); const eventsRef = useRef(events); eventsRef.current = events; const neuLaden = useRef(() => {}); const ladeStunden = useRef(() => {});
  const [tab, setTabState] = useState('takt'); const [menschen, setMenschen] = useState('freunde');
  const [visited, setVisited] = useState(() => new Set(['takt']));
  const [profilAuf, setProfilAuf] = useState(null); // Profil hinter dem Bild oben rechts
  const [toast, setToast] = useState(null);
  const [stack, setStack] = useState([]);
  const [layer, setLayer] = useState(null);
  const [chat, setChat] = useState({ open: false, id: null });
  const [liveOpen, setLiveOpen] = useState(false);
  const [geladen, setGeladen] = useState({ sozial: !CLOUD, acts: !CLOUD }); const fertigGeladen = (k) => setGeladen((x) => (x[k] ? x : { ...x, [k]: true })); // Solange der Server noch nicht geantwortet hat, steht nirgends „leer“
  const [workout, setWorkout] = useState(null);
  const [eventSheet, setEventSheet] = useState(null);
  const [planned, setPlanned] = useState(false);
  const [watchSheet, setWatchSheet] = useState(false);
  const [hCode, setHCode] = useState(() => linkCode.nimm()); // Link ?haelfte=…
  const [rCode, setRCode] = useState(() => rundeLink.nimm()); const rZu = () => { rundeLink.weg(); setRCode(null); }; // Link ?runde=…
  const [tapScan, setTapScan] = useState(() => tapAusAdresse()); // Link ?tap=… aus dem QR-Code
  const [pCode, setPCode] = useState(() => pactLink.nimm()); const [pWart, setPWart] = useState(false); // Link ?pact=… Er wartet, bis das Konto steht.
  const [perLink] = useState(!!(hCode || rCode || pCode || tapScan)); // Wer über einen Link kommt, will zusagen. Die Einführung wartet bis zum nächsten Start.
  const [tapIn, setTapIn] = useState(false); const [runde, setRunde] = useState(null);
  const hZu = () => { linkCode.weg(); setHCode(null); };
  useEffect(() => {
    let standalone = false; try { standalone = !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; } catch { /* alte Browser */ }
    Analytics.register({ native: IS_NATIVE, standalone, brand: BRAND.KEY });
    Analytics.track(EV.APP_OPENED, { logged_in: !!boot.uid, phase: initialPhase });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (uid) Analytics.identify(uid); }, [uid]);
  const [typing, setTyping] = useState({});
  const [friendsSheet, setFriendsSheet] = useState({ open: false, q: '' });
  const [userActions, setUserActions] = useState(null);
  const [peersVer, setPeersVer] = useState(0);
  const [restoring, setRestoring] = useState(() => CLOUD && typeof location !== 'undefined' && /access_token|refresh_token|[?&]code=/.test(location.hash + location.search));
  const [origin, setOriginState] = useState({ pos: null, approx: true, asked: false });
  const setOrigin = useCallback((patch) => setOriginState((o) => ({ ...o, ...(typeof patch === 'function' ? patch(o) : patch) })), []);
  const [_safeTop, setSafeTop] = useState(54);
  const probe = useRef(null);

  // Refs für Timer & Persistenz (immer aktueller Stand, keine veralteten Closures)
  const uidRef = useRef(uid); uidRef.current = uid;
  const profileRef = useRef(profile); const dataRef = useRef(data);
  const saveT = useRef({ p: 0, d: 0 });
  const sim = useRef(new Set());
  const toastT = useRef(0);
  const closers = useRef(new Map()); const stackRef = useRef(stack); stackRef.current = stack;
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const chatRef = useRef(chat); chatRef.current = chat;
  const netT = useRef(0);

  const notify = useCallback((text, icon) => {
    clearTimeout(toastT.current);
    setToast({ id: Date.now() + Math.random(), at: Date.now(), text, icon });
    toastT.current = setTimeout(() => setToast(null), 2800);
  }, []);
  // Geht ein neues Blatt auf, nimmt es die alte Meldung nicht mit
  const tiefe = useRef(0); useEffect(() => { if (stack.length > tiefe.current) setToast((x) => (x && Date.now() - x.at > 250 ? null : x)); tiefe.current = stack.length; }, [stack.length]);
  const onStoreError = useCallback((e) => {
    if (!e) return;
    if (e.code === 'quota') notify('Speicher voll. Entferne ein Foto', Camera);
    else if (e.code === 'username') { if (phaseRef.current === 'app') notify('Dieser @Benutzername ist bereits vergeben', AtSign); }
    else if (e.code === 'network' && Date.now() - netT.current > 30000) { netT.current = Date.now(); notify('Offline. Änderungen werden synchronisiert, sobald du wieder online bist', Info); }
  }, [notify]);
  const flush = useCallback(() => {
    const id = uidRef.current; if (!id) return Promise.resolve();
    clearTimeout(saveT.current.p); clearTimeout(saveT.current.d); saveT.current = { p: 0, d: 0 };
    return Promise.all([profileRef.current && ds.updateProfile(id, profileRef.current).catch(onStoreError), dataRef.current && ds.saveData(id, dataRef.current).catch(onStoreError)]);
  }, [onStoreError]);
  const lokal = useRef(CLOUD ? {} : null); // was du änderst, solange der Start noch die Cloud liest
  const setProfile = useCallback((patch) => {
    const cur = profileRef.current; if (!cur) return;
    const p = typeof patch === 'function' ? patch(cur) : patch; const next = { ...cur, ...p };
    if (lokal.current) lokal.current = { ...lokal.current, ...p };
    profileRef.current = next; setProfileState(next);
    clearTimeout(saveT.current.p);
    saveT.current.p = setTimeout(() => { if (uidRef.current) ds.updateProfile(uidRef.current, profileRef.current).catch(onStoreError); }, 250);
  }, [onStoreError]);
  const setData = useCallback((fn) => {
    const cur = dataRef.current; if (!cur) return;
    const next = typeof fn === 'function' ? fn(cur) : fn;
    if (next === cur) return;
    dataRef.current = next; setDataState(next);
    clearTimeout(saveT.current.d);
    saveT.current.d = setTimeout(() => { if (uidRef.current) ds.saveData(uidRef.current, dataRef.current).catch(onStoreError); }, 250);
  }, [onStoreError]);
  useEffect(() => {
    const f = () => flush();
    window.addEventListener('pagehide', f);
    return () => window.removeEventListener('pagehide', f);
  }, [flush]);
  const later = useCallback((fn, ms) => {
    const owner = uidRef.current;
    const t = setTimeout(() => { sim.current.delete(t); if (uidRef.current === owner) fn(); }, ms);
    sim.current.add(t);
  }, []);
  const clearSim = () => { sim.current.forEach(clearTimeout); sim.current.clear(); setTyping({}); };

  useEffect(() => { SoundEngine.setEnabled(!profile || profile.sounds !== false); }, [profile]);
  useEffect(() => {
    const f = () => SoundEngine.unlock();
    window.addEventListener('pointerdown', f, { once: true, passive: true });
    window.addEventListener('keydown', f, { once: true });
    return () => { window.removeEventListener('pointerdown', f); window.removeEventListener('keydown', f); };
  }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const top = stackRef.current[stackRef.current.length - 1];
      const fn = top && closers.current.get(top);
      if (fn) { e.preventDefault(); fn(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    const el = probe.current; if (!el) return undefined;
    const f = () => setSafeTop(el.offsetHeight || 0);
    f(); window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, [compact]);
  const sheetApi = useMemo(() => ({
    push: (id, close) => { closers.current.set(id, close); setStack((s) => (s.includes(id) ? s : [...s, id])); },
    pop: (id) => { closers.current.delete(id); setStack((s) => s.filter((x) => x !== id)); },
  }), []);
  const sheetCtx = useMemo(() => ({ ...sheetApi, stack }), [sheetApi, stack]);

  /* ── Konto ──────────────────────────────────────────────────────────── */
  // Beim Abmelden, Löschen und Wechseln geht jedes Blatt zu. Sonst steht nach der nächsten Anmeldung noch eins offen.
  const allesZu = useCallback(() => {
    setChat({ open: false, id: null }); setProfilAuf(null); setEventSheet(null); setPlanned(false); setNeuAuf(false); setRbWoche(null); setWatchSheet(false); setFriendsSheet({ open: false, q: '' }); setUserActions(null);
    setWorkout(null); setLiveOpen(false); setTapIn(false); setRunde(null); setPerson(null); setEinladen(null); setDuel(null);
  }, []);
  const enter = useCallback((b) => {
    clearSim(); PEERS.clear(); allesZu(); setGeladen({ sozial: !CLOUD, acts: !CLOUD });
    const geb = bornMerk.nimm(); if (geb && !b.profile.born && !b.profile.onboarded) b.profile = { ...b.profile, born: geb, age: alterAus(geb) }; uidRef.current = b.uid; profileRef.current = b.profile; dataRef.current = b.data;
    setUid(b.uid); setProfileState(b.profile); setDataState(b.data);
    setEvents(ds.snapshot().events);
    setTabState('takt'); setVisited(new Set(['takt'])); setOriginState({ pos: null, approx: true, asked: false });
    setPhase(b.profile.onboarded ? 'app' : 'wizard');
  }, [allesZu]);
  const signOut = useCallback(async (ueberall = false) => {
    if (!uidRef.current) return; clearSim(); erinnerung.ende();
    await Promise.race([flush(), new Promise((r) => { setTimeout(r, 2500); })]); // erst sichern, dann abmelden. Ohne Netz warten wir nicht ewig
    if (!uidRef.current) return; uidRef.current = null; // ab hier speichert nichts mehr
    await ds.logout(ueberall === true);
    // Profil & Daten bleiben bis zur nächsten Anmeldung im Speicher, damit der ausblendende App-Screen
    // sauber weiterrendert; ohne uid wird nichts mehr gespeichert.
    setUid(null); PEERS.clear();
    allesZu(); authAb.current = 'login'; setPhase('auth');
  }, [flush, allesZu]);
  /** Account & alle Daten löschen (Cloud: Storage-Dateien + RPC delete_own_account) – danach abgemeldet. */
  const deleteAccount = useCallback(async () => {
    const id = uidRef.current; if (!id) return false;
    clearTimeout(saveT.current.p); clearTimeout(saveT.current.d); saveT.current = { p: 0, d: 0 };
    uidRef.current = null; // ab hier speichert nichts mehr, sonst läge das Profil gleich wieder auf dem Handy
    try { await ds.deleteAccount(id); } catch (e) { uidRef.current = id; notify(`Dein Konto ist noch da. ${grund(e)}`, Trash2); return false; }
    clearSim(); setUid(null); PEERS.clear(); erinnerung.ende(); schritt('konto_weg');
    allesZu(); authAb.current = 'start'; setPhase('auth'); notify('Account und alle Daten wurden gelöscht', Trash2);
    return true;
  }, [notify, allesZu]);
  const switchTo = useCallback(async (id, password) => {
    flush();
    const b = await ds.switchAccount(id, { password });
    enter(b); notify(`Angemeldet als ${b.profile.name || 'neuer Account'}`, ArrowLeftRight);
  }, [flush, enter, notify]);
  const finishOnboarding = () => {
    const p = profileRef.current;
    Analytics.track(EV.ONBOARDING_COMPLETED, { sports: Array.isArray(p.sports) ? p.sports.length : 0, mode: p.mode === 'dating' ? 'dating' : 'sport', photo: Array.isArray(p.photos) && p.photos.length > 0 });
    const st = ds.device().start; const wort = st && Number(st.wort) >= 1 ? clamp(Math.round(Number(st.wort)), 1, 7) : 3;
    setProfile({ onboarded: true, step: 5, goal: { ...(p.goal || { type: 'km', value: 10 }), wort } });
    if (st && Array.isArray(st.vorab)) { setData((d) => ({ ...d, vorab: st.vorab.filter((x) => x && Number.isFinite(x.start) && Number.isFinite(x.min)).slice(0, 7) })); ds.setDevice({ start: null }); }
    if (!dataRef.current.seeded && !CLOUD) setData(() => seedData(p)); // Cloud: echte Community statt Demo-Daten
    setTabState('takt'); setPhase('app'); ersteMerken(uidRef.current); schritt('drin');
  };

  /* ── Navigation & Sheets ─────────────────────────────────────────────── */
  const setTab = useCallback((t) => {
    setTabState((cur) => { if (cur !== t) fx.tick(); return t; });
    setVisited((v) => (v.has(t) ? v : new Set([...v, t])));
  }, []);
  const peekTabs = useCallback((ids) => setVisited((v) => (ids.every((t) => v.has(t)) ? v : new Set([...v, ...ids]))), []);
  const openChat = useCallback((id = null, opts = {}) => {
    if (!id) { setTab('post'); return; }
    setChat({ open: true, id, propose: !!opts.propose, draft: typeof opts.draft === 'string' ? opts.draft.slice(0, 300) : '' });
  }, [setTab]);
  const markRead = useCallback((id) => setData((d) => { const m = lastMsg(d.chats[id]); if (!m || ((d.reads || {})[id] || 0) >= m.ts) return d; return { ...d, reads: { ...d.reads, [id]: m.ts } }; }), [setData]);

  /* ── Sessions & Events ───────────────────────────────────────────────── */
  const home = useMemo(() => {
    if (profile && profile.coords) return { ...profile.coords, city: profile.city };
    const c = profile && Geo.findCity(profile.city || '');
    return c ? { lat: c.lat, lng: c.lng, city: c.name } : { ...DEFAULT_CENTER, city: (profile && profile.city) || DEFAULT_CENTER.city };
  }, [profile]);
  const hub = useClubHub({ uid, at: origin.pos || home, active: phase === 'app', notify });
  const saveToCalendar = useCallback(async (s) => {
    const ics = buildICS({ id: s.id, title: `${s.title} · ${APP_NAME}`, start: s.start, dur: s.dur || 60, place: s.place || '', lat: s.lat, lng: s.lng,
      desc: `${s.pace ? `Pace: ${s.pace}\n` : ''}${APP_NAME} – ${BRAND.TAGLINE}` });
    const name = `${BRAND.SLUG}-${new Date(s.start).toISOString().slice(0, 10)}.ics`;
    try { downloadFile(name, ics, 'text/calendar;charset=utf-8'); notify('Kalenderdatei gesichert', CalendarPlus); }
    catch { notify((await copyText(ics)) ? 'Kalendereintrag kopiert' : 'Kalender nicht verfügbar', CalendarPlus); }
  }, [notify]);
  const joinEvent = useCallback((ev, opts = {}) => {
    const id = uidRef.current;
    const s = {
      id: `s_${ev.id}`, kind: 'event', ref: ev.id, title: ev.title, short: /km/.test(ev.dist || '') ? ev.dist : ev.title, sport: ev.sport, start: ev.start, dur: ev.dur || 60,
      lat: ev.lat, lng: ev.lng, place: ev.place || placeOf(ev, home), pace: ev.pace, with: (ev.people || []).slice(0, 4), code: checkCode(`${id}:${ev.id}`), createdAt: Date.now(),
    };
    setData((d) => ((d.joined || {})[ev.id] ? d : { ...d, joined: { ...d.joined, [ev.id]: Date.now() }, sessions: [...(d.sessions || []).filter((x) => x.ref !== ev.id), s] }));
    if (CLOUD && ev.cloud && !opts.local) {
      ds.joinSession(ev.id, true).catch((e) => {
        setData((d) => { const j = { ...(d.joined || {}) }; delete j[ev.id]; return { ...d, joined: j, sessions: (d.sessions || []).filter((x) => x.ref !== ev.id) }; });
        notify(/full/.test(String(e && e.message)) ? 'Dieses Treffen ist leider schon voll' : grund(e), Info);
      });
    }
    if (!opts.silent) { fx.sync(); notify(`Du bist dabei · ${ev.title}`, CalendarCheck); }
  }, [home, notify, setData]);
  const leaveEvent = useCallback((evId) => {
    setData((d) => { const j = { ...(d.joined || {}) }; delete j[evId]; return { ...d, joined: j, sessions: (d.sessions || []).filter((s) => s.ref !== evId) }; });
    if (CLOUD && /^[0-9a-f-]{36}$/.test(evId)) ds.joinSession(evId, false).then(() => notify('Abgesagt', X)).catch((e) => { notify(`Nicht abgesagt. ${grund(e)}`, Info); neuLaden.current(); }); else notify('Abgesagt', X);
  }, [notify, setData]);
  /** Cloud: echte Sessions aller Nutzer:innen laden (inkl. Teilnehmer-Avataren); eigene Zusagen landen im Kalender. */
  const refreshEvents = useCallback(async () => {
    if (!CLOUD || !uidRef.current) return;
    try {
      const list = await ds.listEvents(); setEvents(list);
      const me = uidRef.current;
      // Hat der Host abgesagt oder dich ausgetragen, verschwindet der Termin auch bei dir
      const da = new Set(list.filter((e) => e.host === me || e.participants.includes(me)).map((e) => e.id)); const fort = (dataRef.current.sessions || []).filter((s) => s.kind === 'event' && UUID.test(s.ref) && s.start > Date.now() && Date.now() - ((dataRef.current.joined || {})[s.ref] || 0) > 15000 && !da.has(s.ref) && list.length < 300);
      if (fort.length) { const w = new Set(fort.map((s) => s.ref)); setData((d) => ({ ...d, joined: Object.fromEntries(Object.entries(d.joined || {}).filter(([k]) => !w.has(k))), sessions: (d.sessions || []).filter((s) => !w.has(s.ref)) })); notify(roh(`${t('Fällt aus:')} ${fort[0].title}`), Info); }
      list.filter((e) => e.participants.includes(me) && !(dataRef.current.joined || {})[e.id]).forEach((e) => joinEvent(e, { silent: true, local: true }));
      const missing = [...new Set(list.flatMap((e) => e.people))].filter((x) => !PEERS.has(x)).slice(0, 60);
      if (missing.length) { await ds.fetchPeers(missing, profileRef.current); setPeersVer((v) => v + 1); }
    } catch { /* offline: Cache bleibt */ }
  }, [joinEvent]);
  neuLaden.current = refreshEvents;
  useEffect(() => { // auch auf „Heute“ stimmt der nächste Termin: hat der Host abgesagt, verschwindet er
    if (!CLOUD || !uid || phase !== 'app') return undefined; const h = setTimeout(refreshEvents, 1500); const f = () => { if (document.visibilityState === 'visible') refreshEvents(); };
    document.addEventListener('visibilitychange', f); return () => { clearTimeout(h); document.removeEventListener('visibilitychange', f); };
  }, [uid, phase, refreshEvents]);
  const saveUserEvent = useCallback(async (ev) => {
    try { setEvents(await ds.saveEvent(ev)); return true; } catch (e) { onStoreError(e); return false; }
  }, [onStoreError]);
  const deleteUserEvent = useCallback(async (id) => {
    try { setEvents(await ds.deleteEvent(id)); } catch (e) { onStoreError(e); }
    setData((d) => { const j = { ...(d.joined || {}) }; delete j[id]; return { ...d, joined: j, sessions: (d.sessions || []).filter((s) => s.ref !== id) }; });
    notify('Treffen gelöscht', Trash2);
  }, [notify, onStoreError, setData]);

  /* ── Chat ────────────────────────────────────────────────────────────── */
  const commitMessage = useCallback(async (chatId, msg) => {
    const id = uidRef.current; if (!id) return;
    if (CLOUD) { // optimistisch anzeigen, dann in Supabase speichern (Realtime liefert sie dem Gegenüber)
      const vor = msg.ref ? { status: msg.type === 'accept' ? 'pending' : ((dataRef.current.chats[chatId] || []).find((x) => x.id === msg.ref) || {}).status, s: msg.type === 'accept' ? null : (dataRef.current.sessions || []).find((x) => x.ref === `${chatId}:${msg.ref}`) } : null;
      if (msg.type !== 'accept') setData((d) => ({ ...applyMessage(d, id, chatId, { ...msg, pending: true }), reads: { ...d.reads, [chatId]: msg.ts } }));
      const mark = (patch) => setData((d) => ({ ...d, chats: { ...d.chats, [chatId]: (d.chats[chatId] || []).map((x) => (x.id === msg.id ? { ...x, ...patch } : x)) } }));
      try { await ds.sendMessage(id, chatId, msg); if (uidRef.current === id) mark({ pending: false }); }
      catch (e) {
        if (uidRef.current !== id) return; if (!vor) { mark({ pending: false, failed: true }); notify(`Nachricht nicht gesendet. ${grund(e)}`, Send); return; }
        setData((d) => ({ ...d, chats: { ...d.chats, [chatId]: (d.chats[chatId] || []).filter((x) => x.id !== msg.id).map((x) => (x.id === msg.ref ? { ...x, status: vor.status } : x)) }, sessions: [...(d.sessions || []).filter((x) => x.ref !== `${chatId}:${msg.ref}`), ...(vor.s ? [vor.s] : [])] }));
        notify(grund(e), Info);
      }
      return;
    }
    flush();
    try {
      const stored = await ds.sendMessage(id, chatId, msg);
      if (uidRef.current !== id) return;
      setData((d) => ({ ...d, chats: { ...d.chats, [chatId]: stored.chats[chatId] }, reads: msg.from === 'me' ? { ...d.reads, [chatId]: msg.ts } : d.reads }));
    } catch (e) { onStoreError(e); }
  }, [flush, onStoreError, setData, notify]);
  /** Was ohne Netz liegen blieb, geht mit derselben Kennung noch einmal raus. Doppelt ankommen kann es so nicht. */
  const nochmal = useCallback(async (chatId, mid) => {
    const id = uidRef.current; const m = (dataRef.current.chats[chatId] || []).find((x) => x.id === mid); if (!id || !m || !m.failed) return;
    const mark = (patch) => setData((d) => ({ ...d, chats: { ...d.chats, [chatId]: (d.chats[chatId] || []).map((x) => (x.id === mid ? { ...x, ...patch } : x)) } }));
    mark({ failed: false, pending: true }); try { await ds.sendMessage(id, chatId, m); mark({ pending: false }); } catch { mark({ failed: true, pending: false }); }
  }, [setData]);
  useEffect(() => {
    if (!CLOUD || !uid) return undefined; const alle = () => { if (dataRef.current) Object.entries(dataRef.current.chats || {}).forEach(([c, l]) => (l || []).filter((m) => m.failed).forEach((m) => nochmal(c, m.id))); };
    window.addEventListener('online', alle); return () => window.removeEventListener('online', alle);
  }, [uid, nochmal]);
  /** „Kann nicht“, „Zurückziehen“ und „Absagen“ zu einem Vorschlag im Chat */
  const antworte = useCallback((chatId, mid, art) => {
    const p = (dataRef.current.chats[chatId] || []).find((x) => x.id === mid); if (!p) return; const zu = p.status === 'accepted'; fx.tick(); if (zu && p.session.ev && p.from !== 'me') leaveEvent(p.session.ev);
    commitMessage(chatId, { id: msgId(), from: 'me', type: 'antwort', art, ref: mid, text: art === 'ja' ? 'Bin dabei.' : art === 'nein' ? 'Kann leider nicht.' : zu ? 'Hat abgesagt.' : 'Hat den Vorschlag zurückgezogen.', ts: Date.now() });
  }, [commitMessage, leaveEvent]);
  const reply = useCallback((chatId, text, delay = 1500) => {
    later(() => setTyping((t) => ({ ...t, [chatId]: true })), 500);
    later(() => { setTyping((t) => ({ ...t, [chatId]: false })); commitMessage(chatId, { id: msgId(), from: chatId, type: 'text', text, ts: Date.now() }); }, delay + 500);
  }, [later, commitMessage]);
  const sendText = useCallback((chatId, text) => {
    commitMessage(chatId, { id: msgId(), from: 'me', type: 'text', text, ts: Date.now() });
    if (CLOUD) return;
    const n = (dataRef.current.chats[chatId] || []).filter((m) => m.from === 'me').length;
    reply(chatId, REPLIES[(n + hashStr(chatId)) % REPLIES.length], 1400 + Math.min(1600, text.length * 18));
  }, [commitMessage, reply]);
  const confirm = useCallback((chatId, mid, session) => {
    const p = byId(chatId);
    const s = { ...session, id: `s_${chatId}_${mid}`, kind: 'chat', ref: `${chatId}:${mid}`, with: [chatId], code: checkCode(`${uidRef.current}:${chatId}:${mid}`), createdAt: Date.now() };
    setData((d) => ({
      ...d,
      chats: { ...d.chats, [chatId]: (d.chats[chatId] || []).map((m) => (m.id === mid ? { ...m, status: 'accepted' } : m)) },
      sessions: [...(d.sessions || []).filter((x) => x.ref !== s.ref), ...(s.ev ? [] : [s])],
    }));
    if (s.ev) { const ev = eventsRef.current.find((e) => e.id === s.ev); if (ev) joinEvent(ev, { silent: true }); else if (CLOUD) ds.joinSession(s.ev, true).then(() => neuLaden.current()).catch(() => notify('Dieses Event gibt es nicht mehr oder es ist voll', Info)); }
    fx.sync(); notify(`Bestätigt: ${liveLabel(s)}`, CalendarCheck);
    return p;
  }, [notify, setData, joinEvent]);
  const acceptProposal = useCallback((chatId, mid) => {
    const m = (dataRef.current.chats[chatId] || []).find((x) => x.id === mid); if (!m || m.status !== 'pending') return;
    if (m.session.start < Date.now()) { notify('Dieser Termin ist schon vorbei', Info); return; }
    confirm(chatId, mid, m.session);
    if (CLOUD) { commitMessage(chatId, { id: msgId(), from: 'me', type: 'accept', ref: mid, ts: Date.now() }); return; }
    reply(chatId, `Top, ist eingetragen. Bis ${WDL[new Date(m.session.start).getDay()]}!`, 1300);
  }, [confirm, reply, commitMessage]);
  const sendProposal = useCallback((chatId, s, statt) => {
    const msg = { id: msgId(), from: 'me', type: 'proposal', session: s, status: 'pending', ts: Date.now(), ...(statt ? { statt } : {}) };
    commitMessage(chatId, msg);
    if (CLOUD) return; // echte Zusage kommt per Realtime
    later(() => setTyping((t) => ({ ...t, [chatId]: true })), 700);
    later(() => { setTyping((t) => ({ ...t, [chatId]: false })); confirm(chatId, msg.id, s); }, 2300);
    later(() => commitMessage(chatId, { id: msgId(), from: chatId, type: 'text', text: `Bin dabei! ${WDL[new Date(s.start).getDay()]} um ${timeStr(s.start)} passt perfekt.`, ts: Date.now() }), 2600);
  }, [commitMessage, later, confirm]);
  const proposeSession = useCallback((chatId, idea, statt) => sendProposal(chatId, chatSession(profileRef.current, chatId, idea), statt), [sendProposal]);
  /** Freund:in mit 1 Tap zu einer Session einladen (als Session-Vorschlag im Chat). */
  const inviteToSession = useCallback((fid, s) => {
    sendProposal(fid, { id: newId('p_'), sport: s.sport, title: s.title, short: /km/.test(s.dist || '') ? s.dist : s.title, start: s.start, dur: s.dur || 60, lat: s.lat, lng: s.lng, place: s.place || '', pace: s.pace || '', ...(s.ev ? { ev: s.ev } : {}) });
    const p = byId(fid); fx.tick(); notify(`Einladung an ${p ? p.name : 'dein Freund'} gesendet`, Send);
  }, [sendProposal, notify]);


  /* ── Einladen: Karte im Chat, ein Tipp öffnet sie ── */
  const [einladen, setEinladen] = useState(null); const [eventZiel, setEventZiel] = useState(null);
  const sendeEinladung = useCallback((pid, e, statt) => commitMessage(pid, { id: msgId(), from: 'me', type: 'einladung', einladung: { art: e.art, code: e.code, titel: e.titel }, text: [e.text, e.url].filter(Boolean).join(' '), ts: Date.now(), ...(statt ? { statt } : {}) }), [commitMessage]);

  /* ── Freunde, Melden, Blockieren ─────────────────────────────────────── */
  const respondFriend = useCallback(async (pid, accept) => {
    const id = uidRef.current; if (!id) return;
    setData((d) => { const f = { ...(d.friends || {}) }; if (accept) f[pid] = { ...(f[pid] || {}), status: 'accepted', dir: 'in', at: Date.now() }; else delete f[pid]; return { ...d, friends: f }; });
    const p = byId(pid);
    if (accept) { fx.sync(); notify(`Du und ${p ? p.name : 'dein Freund'} seid jetzt befreundet`, UserCheck); Analytics.track(EV.FRIEND_REQUEST_ACCEPTED); }
    if (CLOUD) { try { await ds.respondFriend(id, pid, accept); } catch (e) { notify(grund(e), Info); socialLoad.current(false); } }
  }, [notify, setData]);
  const requestFriend = useCallback(async (p) => {
    const id = uidRef.current; if (!id) return;
    const prev = (dataRef.current.friends || {})[p.id];
    if (prev && prev.dir === 'in' && prev.status === 'pending') { respondFriend(p.id, true); return; }
    if (prev && (prev.status === 'accepted' || prev.dir === 'out')) return; // bereits befreundet oder angefragt
    setData((d) => ({ ...d, friends: { ...d.friends, [p.id]: { status: 'pending', dir: 'out', at: Date.now() } } }));
    fx.tick(); notify(`Anfrage an ${p.username ? `@${p.username}` : p.name} gesendet`, UserPlus);
    Analytics.track(EV.FRIEND_REQUEST_SENT);
    if (CLOUD) {
      try {
        const st = await ds.requestFriend(id, p.id);
        if (st === 'accepted') { setData((d) => ({ ...d, friends: { ...d.friends, [p.id]: { status: 'accepted', dir: 'out', at: Date.now() } } })); notify(`Du und ${p.name} seid jetzt befreundet`, UserCheck); }
      } catch (e) {
        setData((d) => { const f = { ...(d.friends || {}) }; delete f[p.id]; return { ...d, friends: f }; });
        notify(`Anfrage nicht gesendet. ${grund(e)}`, UserPlus);
      }
      return;
    }
    later(() => { // Demo-Modus: die Demo-Person nimmt nach kurzer Zeit an
      setData((d) => ((d.friends || {})[p.id] ? { ...d, friends: { ...d.friends, [p.id]: { status: 'accepted', dir: 'out', at: Date.now() } } } : d));
      fx.match(); notify(`${p.name} hat deine Anfrage angenommen`, UserCheck);
    }, 3200);
  }, [later, notify, respondFriend, setData]);
  const reportUser = useCallback(async (p, reason, details = '') => {
    try { await ds.report(uidRef.current, p.id, reason, details); notify('Meldung gesendet · danke!', Flag); return true; }
    catch (e) { notify(`Meldung nicht gesendet. ${grund(e)}`, Flag); return false; }
  }, [notify]);
  const blockUser = useCallback(async (p) => {
    try { await ds.block(uidRef.current, p.id); } catch (e) { notify(`Noch nicht blockiert. ${grund(e)}`, Ban); return false; }
    setData((d) => { const f = { ...(d.friends || {}) }; delete f[p.id]; return { ...d, blocked: { ...(d.blocked || {}), [p.id]: true }, friends: f }; });
    setChat((c) => (c.id === p.id ? { open: false, id: null } : c));
    notify(`${p.name} ist blockiert`, Ban);
    return true;
  }, [notify, setData]);
  const unblockUser = useCallback(async (p) => {
    try { await ds.unblock(uidRef.current, p.id); } catch (e) { notify(grund(e), Info); return false; }
    setData((d) => { const b = { ...(d.blocked || {}) }; delete b[p.id]; return { ...d, blocked: b }; }); socialLoad.current(false); notify(p.name ? `${p.name} ist nicht mehr blockiert` : 'Nicht mehr blockiert', Check); return true;
  }, [notify, setData]);

  /* ── Cloud-Sync: Sitzung, Social-Daten, Realtime ─────────────────────── */
  const socialLoad = useRef(() => {});
  socialLoad.current = async (announce = false) => {
    const id = uidRef.current; if (!CLOUD || !id) return;
    try {
      const s = await ds.loadSocial(id, profileRef.current);
      if (uidRef.current !== id || !dataRef.current) return;
      const before = dataRef.current;
      if (announce) {
        const newReq = Object.keys(s.friends).find((pid) => s.friends[pid].dir === 'in' && s.friends[pid].status === 'pending' && !(before.friends || {})[pid]);
        const accepted = Object.keys(s.friends).find((pid) => s.friends[pid].status === 'accepted' && (before.friends || {})[pid] && before.friends[pid].status !== 'accepted');
        const neu = Object.keys(s.friends).find((pid) => s.friends[pid].status === 'accepted' && !(before.friends || {})[pid] && byId(pid)); // beide haben gewischt
        if (newReq && byId(newReq)) notify(`Freundschaftsanfrage von ${byId(newReq).name}`, UserPlus);
        else if (accepted && byId(accepted)) notify(`${byId(accepted).name} hat deine Anfrage angenommen`, UserCheck);
        else if (neu) notify(`Du und ${byId(neu).name} seid jetzt befreundet`, UserCheck);
      }
      setData((d) => {
        const chats = { ...s.chats };
        Object.entries(d.chats || {}).forEach(([cid, list]) => {
          const extra = (list || []).filter((m) => (m.pending || m.failed) && !(chats[cid] || []).some((r) => r.id === m.id)).map((m) => (m.pending && Date.now() - m.ts > 30000 ? { ...m, pending: false, failed: true } : m));
          if (extra.length) chats[cid] = [...(chats[cid] || []), ...extra].sort((a, b) => a.ts - b.ts);
        });
        return { ...d, matches: s.matches, friends: s.friends, blocked: s.blocked, chats, sessions: [...(d.sessions || []).filter((x) => x.kind !== 'chat'), ...s.chatSessions] };
      });
      setPeersVer((v) => v + 1);
    } catch { /* offline: Cache bleibt */ } finally { if (uidRef.current === id) fertigGeladen('sozial'); }
  };
  const onRemoteMessage = useRef(() => {});
  onRemoteMessage.current = (row) => {
    const me = uidRef.current; if (!me || !row || !dataRef.current) return;
    const peer = row.sender_id === me ? row.receiver_id : row.sender_id;
    if ((dataRef.current.blocked || {})[peer]) return;
    const m = msgFromRow(row, me);
    setData((d) => applyMessage({ ...d, chats: { ...d.chats, [peer]: (d.chats[peer] || []).map((x) => (x.id === m.id ? { ...x, pending: false } : x)) } }, me, peer, m));
    if (row.sender_id === me) return;
    const show = () => {
      const p = byId(peer); if (!p) return;
      if (m.type === 'accept') { fx.sync(); notify(`${p.name} hat zugesagt`, CalendarCheck); return; }
      if (m.type === 'antwort') { const x = ((dataRef.current.chats || {})[peer] || []).find((y) => y.id === m.id); notify(m.art === 'ja' ? `${p.name} macht mit` : m.art === 'nein' ? `${p.name} kann nicht` : x && x.zu ? `${p.name} hat abgesagt` : `${p.name} hat den Vorschlag zurückgezogen`, Info); return; }
      if (!(chatRef.current.open && chatRef.current.id === peer)) notify(roh(`${p.name}: ${m.type === 'proposal' ? t('Workout-Vorschlag') : m.text}`), m.type === 'proposal' ? CalendarPlus : Send);
    };
    if (byId(peer)) show(); else ds.fetchPeers([peer], profileRef.current).then(() => { setPeersVer((v) => v + 1); show(); }).catch(() => {});
  };
  useEffect(() => {
    if (!CLOUD) return undefined;
    let off = false;
    ds.restore().then((b) => {
      if (off) return;
      setRestoring(false);
      if (/access_token|refresh_token/.test(location.hash)) history.replaceState(null, '', `${location.pathname}${location.search}`);
      if (b === undefined) { lokal.current = null; return; } // offline: Cache weiterverwenden
      if (b === null) { lokal.current = null; if (uidRef.current) signOut(); return; }
      if (b.uid !== uidRef.current) { lokal.current = null; enter(b); return; }
      const eigen = lokal.current || {}; lokal.current = null; const p = { ...b.profile, ...eigen }; profileRef.current = p; setProfileState(p); // Stand aus der Cloud, deine Änderungen von eben gewinnen
      if (Object.keys(eigen).length) setProfile({});
      if (b.profile.onboarded && phaseRef.current === 'wizard') setPhase('app');
    }).catch((e) => { if (!off) setRestoring(false); console.error(`${APP_NAME} restore`, e); });
    const stop = ds.onAuth((event) => { if (event === 'SIGNED_OUT' && uidRef.current) signOut(); });
    return () => { off = true; stop(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!CLOUD || !uid) return undefined;
    socialLoad.current(false);
    let t = 0;
    const soon = () => { clearTimeout(t); t = setTimeout(() => socialLoad.current(true), 400); };
    const stop = ds.subscribe(uid, { message: (row) => onRemoteMessage.current(row), social: soon });
    const onVis = () => { if (document.visibilityState === 'visible') socialLoad.current(true); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearTimeout(t); stop(); document.removeEventListener('visibilitychange', onVis); };
  }, [uid]);
  // Deep Link ?add=username (QR-Code des Freundes-Passes) → „Freunde finden“ mit Suche
  useEffect(() => {
    if (phase !== 'app' || typeof location === 'undefined') return;
    const sp = new URLSearchParams(location.search); const add = sp.get('add'); if (!add) return;
    sp.delete('add'); history.replaceState(null, '', `${location.pathname}${sp.toString() ? `?${sp}` : ''}${location.hash}`);
    setFriendsSheet({ open: true, q: `@${cleanUsername(add)}` });
  }, [phase]);
  // Deep Link ?duel=CODE → bis nach Registrierung/Login merken, dann Vorschau; Annehmen macht euch zu Freund:innen und für 7 Tage zu Zweiten
  const [duel, setDuel] = useState(null);
  useEffect(() => {
    if (typeof location === 'undefined') return;
    const sp = new URLSearchParams(location.search); const raw = (sp.get('duel') || '').toLowerCase(); if (!raw) return;
    sp.delete('duel'); history.replaceState(null, '', `${location.pathname}${sp.toString() ? `?${sp}` : ''}${location.hash}`);
    if (/^[a-f0-9]{12}$/.test(raw)) { try { localStorage.setItem(DUEL_KEY, raw); } catch { /* privater Modus */ } }
  }, []);
  useEffect(() => {
    if (phase !== 'app' || !CLOUD || !uid) return undefined;
    let code = null; try { code = localStorage.getItem(DUEL_KEY); } catch { /* privater Modus */ }
    if (!code || !/^[a-f0-9]{12}$/.test(code)) return undefined;
    return zeigDuell(code);
  }, [phase, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const zeigDuell = (code) => {
    let off = false;
    const drop = () => { try { localStorage.removeItem(DUEL_KEY); } catch { /* privater Modus */ } };
    ds.duelPreview(code).then((p) => {
      if (off) return;
      if (!p) { drop(); notify('Diesen Link gibt es nicht mehr', Info); return; }
      if (p.own) { drop(); notify('Das ist dein eigener Link. Schick ihn der Person, die du mitbringen willst', Info); return; }
      if (p.used || p.expired) { drop(); notify(p.used ? 'Diesen Link hat schon jemand angenommen' : 'Dieser Link ist abgelaufen', Info); return; }
      Analytics.track(EV.DUEL_LINK_OPENED, { type: String(p.target_type || 'sessions'), days: num0(p.days) });
      setDuel({ ...p, code });
    }).catch(() => {});
    return () => { off = true; };
  };
  // Kam die Einladung aus einem Chat, steht die Zusage danach auch dort: „macht mit“
  const offeneEinladung = useRef(null);
  const zusage = useCallback(() => { const x = offeneEinladung.current; offeneEinladung.current = null; if (x) antworte(x.chat, x.id, 'ja'); }, [antworte]);
  const closeDuel = useCallback((accepted) => {
    try { localStorage.removeItem(DUEL_KEY); } catch { /* privater Modus */ }
    setDuel(null); if (accepted) zusage(); else offeneEinladung.current = null;
    if (accepted) { socialLoad.current(false); }
  }, [zusage]);
  // Deep Link ?club=CODE (Einladungs-/Teilen-Link) → nach dem Login direkt das ClubSheet öffnen
  useEffect(() => {
    if (phase !== 'app' || typeof location === 'undefined') return;
    const sp = new URLSearchParams(location.search); const code = (sp.get('club') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80); if (!code) return;
    sp.delete('club'); history.replaceState(null, '', `${location.pathname}${sp.toString() ? `?${sp}` : ''}${location.hash}`);
    hub.openCode(code).then((ok) => { if (!ok) notify('Einladung nicht gefunden', Info); });
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // Geburtstag: einmal festgelegt, danach rechnet der Server das Alter jedes Jahr selbst weiter
  const born = (profile && profile.born) || null;
  useEffect(() => {
    if (!CLOUD || !uid || phase !== 'app') return undefined; let aus = false;
    ds.rpc('my_born', { p_born: born }).then((b) => { if (!aus && b && uidRef.current === uid) { const age = alterAus(b); if (b !== born || String(profileRef.current.age) !== age) setProfile({ born: b, age }); } }).catch(() => {});
    return () => { aus = true; };
  }, [uid, phase, born, setProfile]);
  /* ── Aktivitäten: Apple Health (iOS-App) · .GPX & manuell (Web) → lokal + Supabase ── */
  const [hk, setHk] = useState(null);
  const addActivities = useCallback(async (list, opts = {}) => {
    const id = uidRef.current; if (!id || !dataRef.current || !list || !list.length) return 0;
    const have = new Map((dataRef.current.activities || []).map((x) => [x.id, x]));
    const aus = dataRef.current.geloescht || {}; const fresh = list.filter((x) => { if (aus[x.id]) return false; const o = have.get(x.id); return !o || o.km !== x.km || o.min !== x.min || (x.hr && o.hr !== x.hr) || (x.score && (o.score !== x.score || o.coach !== x.coach)); }).map((x) => ({ ...x, synced: false }));
    if (!fresh.length) return 0;
    const cut = Date.now() - 120 * 86400000;
    setData((d) => {
      const m = new Map((d.activities || []).map((x) => [x.id, x]));
      fresh.forEach((x) => m.set(x.id, x));
      return { ...d, activities: [...m.values()].filter((x) => x.start >= cut).sort((a, b) => b.start - a.start).slice(0, 500) };
    });
    if (!opts.silent) {
      fx.sync(); notify(opts.label || (fresh.length === 1 ? 'Aktivität gespeichert' : `${fresh.length} Aktivitäten gespeichert`), Activity);
    }
    Analytics.track(EV.ACTIVITY_SAVED, { count: fresh.length, source: String(fresh[0].source || 'manual'), sport: String(fresh[0].sport || 'run') });
    if (CLOUD) {
      try {
        await ds.saveActivities(id, fresh);
        const ids = new Set(fresh.map((x) => x.id));
        if (uidRef.current === id) setData((d) => ({ ...d, activities: (d.activities || []).map((x) => (ids.has(x.id) ? { ...x, synced: true } : x)) }));
      } catch (e) { if (!opts.silent) notify('Auf diesem Gerät gespeichert. Sync folgt, sobald die Verbindung steht', Info); onStoreError(e); }
    }
    return fresh.length;
  }, [notify, onStoreError, setData]);
  /** Falsch getrackt? Weg damit, überall. Die Kennung bleibt gemerkt, sonst brächte Apple Health das Workout wieder. */
  const removeActivity = useCallback(async (a) => {
    const id = uidRef.current; if (!id || !a) return false;
    if (CLOUD) { try { await ds.deleteActivity(id, a.id); } catch (e) { notify(grund(e), Info); return false; } }
    const nah = (x) => x.start && Math.abs(x.start - a.start) < 15 * 60000;
    setData((d) => ({ ...d, geloescht: { ...(d.geloescht || {}), [a.id]: Date.now() }, activities: (d.activities || []).filter((x) => x.id !== a.id), stunden: (d.stunden || []).filter((h) => !nah(h) || (d.activities || []).some((x) => x.id !== a.id && Math.abs(x.start - h.start) < 15 * 60000)), vorab: (d.vorab || []).filter((v) => !nah(v)) }));
    ladeStunden.current(); notify('Workout gelöscht', Trash2); return true;
  }, [notify, setData]);
  // Cloud: offene Aktivitäten hochladen, eigene Aktivitäten (auch von anderen Geräten) holen
  const syncActs = useCallback(async () => {
    const id = uidRef.current; if (!CLOUD || !id || !dataRef.current) return;
    const pending = (dataRef.current.activities || []).filter((x) => x.synced === false);
    try {
      if (pending.length) await ds.saveActivities(id, pending);
      const vorher = new Set((dataRef.current.activities || []).filter((x) => x.synced === true).map((x) => x.id));
      const remote = await ds.listActivities(id);
      if (uidRef.current !== id || !remote) return;
      const done = new Set(pending.map((x) => x.id));
      setData((d) => {
        const m = new Map((d.activities || []).map((x) => [x.id, done.has(x.id) ? { ...x, synced: true } : x]));
        const da = new Set(remote.map((x) => x.id)); if (remote.length < 800) vorher.forEach((k) => { const o = m.get(k); if (o && !da.has(k) && o.start > Date.now() - 94 * 86400000) m.delete(k); }); // auf einem anderen Gerät gelöscht
        const aus = d.geloescht || {}; remote.forEach((x) => { if (aus[x.id]) return; const o = m.get(x.id); if (!o || o.synced !== false) m.set(x.id, o ? { ...o, ...x } : x); });
        return { ...d, activities: [...m.values()].sort((a, b) => b.start - a.start).slice(0, 500) };
      });
    } catch { /* offline oder Tabelle „activities“ fehlt noch: lokal bleibt alles erhalten */ } finally { if (uidRef.current === id) fertigGeladen('acts'); }
  }, [setData]);
  useEffect(() => {
    if (!CLOUD || !uid || phase !== 'app') return undefined;
    syncActs();
    const onVis = () => { if (document.visibilityState === 'visible') syncActs(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [uid, phase, syncActs]);
  setzeMensch(profile && profile.body && profile.body.sex, profile && profile.age); // nur für die Niveau-Tabelle, bleibt auf dem Handy
  useNachnote({ aktiv: phase === 'app', acts: data && data.activities, speichere: addActivities });
  // iOS-App: Apple Health beim Start, bei Rückkehr in die App und alle 15 min lesen
  const hkBusy = useRef(false);
  const hkSync = useCallback(async (manual = false) => {
    if (!IS_NATIVE || hkBusy.current || !uidRef.current || !profileRef.current || !profileRef.current.watch) return;
    hkBusy.current = true;
    try {
      const h = await HealthBridge.read();
      if (!h) throw new Error('unavailable');
      setHk(h);
      await addActivities(h.workouts.map((w) => mitWerten(w, profileRef.current)), { silent: true });
      const runs = h.workouts.filter(isRun);
      if (runs.length) { // echte Ø-Pace ins Profil (Matching & Supabase)
        const avg = Math.round(runs.reduce((s, x) => s + (x.min * 60) / x.km, 0) / runs.length);
        if (avg >= 150 && avg <= 900 && Math.abs(avg - (profileRef.current.pace || 0)) >= 3) setProfile({ pace: avg });
      }
      if (manual) { fx.sync(); notify('Apple Health synchronisiert', Watch); }
    } catch { if (manual) notify('Apple Health ist gerade nicht erreichbar', Info); } finally { hkBusy.current = false; }
  }, [addActivities, notify, setProfile]);
  useEffect(() => {
    if (!IS_NATIVE || phase !== 'app' || !uid || !profile || !profile.watch) return undefined;
    hkSync();
    const iv = setInterval(() => hkSync(), 15 * 60000);
    const onVis = () => { if (document.visibilityState === 'visible') hkSync(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVis); };
  }, [phase, uid, profile && profile.watch, hkSync]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (phase === 'app' && uid && readLive(uid)) setLiveOpen(true); }, [phase, uid]);

  /* ── Abgeleitete Werte ───────────────────────────────────────────────── */
  const now = useNow(60000);
  const training = useMemo(() => (profile ? trainingFrom(profile, data && data.activities, IS_NATIVE && profile.watch ? hk : null) : null), [profile && profile.pace, profile && profile.goal, profile && profile.watch, data && data.activities, hk, now - (now % 3600000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const sessions = useMemo(() => (data ? [...(data.sessions || [])].sort((a, b) => a.start - b.start) : []), [data]);
  const upcoming = useMemo(() => sessions.find((s) => s.start + (s.dur || 60) * 60000 > now) || null, [sessions, now]);
  const unread = useMemo(() => (data ? chatIds(data).filter((id) => isUnread(data, id)).length : 0), [data, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const friendIds = useMemo(() => (data ? Object.keys(data.friends || {}).filter((id) => data.friends[id].status === 'accepted' && !(data.blocked || {})[id] && byId(id)) : []), [data, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const friendReqs = useMemo(() => (data ? Object.keys(data.friends || {}).filter((id) => data.friends[id].status === 'pending' && data.friends[id].dir === 'in' && !(data.blocked || {})[id]).length : 0), [data]);
  // Belegte Stunden: Anfang und Ende stempelt der Server
  const stunden = useStunden({ uid, active: phase === 'app', setData, notify, dateAlt: !!profile && profile.mode === 'dating' }); ladeStunden.current = stunden.lade;
  const haelften = useHaelften({ uid, active: phase === 'app', notify });
  // Der Server entscheidet, ob Date an ist. Ohne Netz oder ohne Datenbank-Update gilt, was auf diesem Handy steht.
  const dateAn = stunden.prefs.date_on != null ? stunden.prefs.date_on : !!profile && profile.mode === 'dating';
  const openMenschen = (teil) => { setMenschen(teil); setTab('date'); }; // Freunde oder Date, beide im selben Tab
  const schalteDate = async (an) => {
    const r = await stunden.setPrefs({ date_on: an }); if (!r) return false;   // setPrefs hat den Grund schon genannt
    setProfile({ mode: an ? 'dating' : 'sport' });
    if (r.date_on !== an) notify('Das hat gerade nicht geklappt. Versuch es gleich noch mal.', Info);
    else notify(an ? 'Date ist an' : 'Date ist aus, dein Eintrag ist gelöscht', Heart);
    if (an) { setProfilAuf(null); setTimeout(() => openMenschen('date'), 380); }
    return true;
  };
  const dates = useDates({ uid, active: phase === 'app', an: dateAn, notify, stunden });
  // Neue Freunde finden: der vierte Tab, wenn Date aus ist. Ohne Datenbank-Update bleibt er weg.
  const neuerFreund = useCallback(async (pid) => {
    setData((d) => ({ ...d, friends: { ...(d.friends || {}), [pid]: { status: 'accepted', dir: 'in', at: Date.now() } } }));
    if (ds.cloud && (!PEERS.has(pid) || PEERS.get(pid).knapp)) { try { await ds.fetchPeers([pid]); } catch { /* kommt mit dem nächsten Laden */ } } setPeersVer((v) => v + 1);
  }, [setData]);
  const [person, setPerson] = useState(null);
  const finden = useFinden({ uid, active: phase === 'app', offen: tab === 'date', stadt: profile ? `${profile.city}|${profile.coords ? 1 : 0}` : '', notify, onFreund: neuerFreund });
  const runden = useRunden({ uid, active: phase === 'app', offen: tab === 'runden', stadt: profile ? `${profile.city}|${profile.coords ? 1 : 0}` : '', notify });
  // Erinnerungen: bei jedem Öffnen und nach jedem Workout neu geplant, direkt auf dem Handy
  const wochenZiel = wortVon(profile || {}); const inWoche = useMemo(() => { const ab = montag(Date.now()); return alleEinheiten(data || {}).filter((x) => x.start >= ab); }, [data && data.activities, data && data.stunden, now - (now % 3600000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const planJetzt = useRef(null); planJetzt.current = () => erinnerung.plane({ ziel: wochenZiel, geschafft: inWoche.length, starts: alleEinheiten(dataRef.current || {}).map((x) => x.start) }); const planErinnerung = useCallback(() => planJetzt.current(), []);
  useEffect(() => { if (phase !== 'app' || !uid) return undefined; const h = setTimeout(planErinnerung, 2500); return () => clearTimeout(h); }, [phase, uid, wochenZiel, inWoche.length, lang, planErinnerung]);
  const pacts = usePacts({ uid, active: phase === 'app', marke: data ? (data.activities || []).filter((a) => a.score > 0).length : 0, notify });
  const kreis = useKreis({ uid, active: phase === 'app', minuten: stunden.summe ? stunden.summe.minutes : 0, freunde: friendIds.length, notify });
  // Wer dir außer Freund:innen schreiben darf: deine zweite Hälfte (Training) und Dates nach der ersten Stunde
  useEffect(() => {
    const k = {}; haelften.liste.forEach((h) => { const id = h.meine ? h.mitId : h.dabei ? h.vonId : null; if (id && h.status === 'taken') k[id] = { art: 'training', at: h.start }; }); runden.kontakte.forEach((c) => { k[c.id] = { art: c.art === 'date' ? 'date' : 'training', at: c.at }; }); dates.kontakte.forEach((c) => { k[c.id] = { art: 'date', at: c.at }; });
    const ids = Object.keys(k); if (JSON.stringify((dataRef.current || {}).kontakte || {}) !== JSON.stringify(k)) setData((d) => ({ ...d, kontakte: k }));
    const fehlt = [...new Set([...ids, ...haelften.liste.map((h) => h.vonId).filter(Boolean)])].filter((id) => id !== uid && !PEERS.has(id)); if (fehlt.length && ds.cloud) ds.fetchPeers(fehlt, profileRef.current).then(() => setPeersVer((v) => v + 1)).catch(() => {});
  }, [haelften.liste, dates.kontakte, runden.kontakte]); // eslint-disable-line react-hooks/exhaustive-deps
  // Deine belegten letzten 7 Tage, Vergleichsmaß im Date-Bereich
  const takt = useMemo(() => { const l = ((data && data.stunden) || []).filter((h) => h.ende && h.min >= 5 && h.start > now - 7 * 86400000); return { units7: l.length, min7: l.reduce((s, h) => s + h.min, 0) }; }, [data && data.stunden, now - (now % 600000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabs = useMemo(() => TABS.filter((t) => t.id !== 'date' || dateAn || finden.da), [dateAn, finden.da]); const tabIds = useMemo(() => tabs.map((t) => t.id), [tabs]);
  useEffect(() => { if (!tabIds.includes(tab)) setTabState('takt'); }, [tab, tabIds]);
  // Für Absturzberichte und die Zählung: in welchem Teil der App bist du, und was klappt zum ersten Mal?
  useEffect(() => { ort(phase === 'app' ? { takt: 'Heute', runden: 'Events', post: 'Chat', date: 'Leute' }[tab] || tab : phase); }, [phase, tab]);
  const erstes = useRef(null); const gezaehlt = data ? (data.activities || []).filter((a) => a.score > 0 && a.source !== 'manual').length : 0; const pactZuZweit = !!(pacts.da && pacts.da.leute && pacts.da.leute.length > 1);
  useEffect(() => { // Nur der Sprung zählt, nicht der Stand: Wer schon 40 Workouts hat, ist kein erstes Workout
    if (phase !== 'app' || !uid || !geladen.acts || !geladen.sozial) { erstes.current = null; return; } const v = erstes.current; /* erst wenn alles geladen ist, sonst zählt die Anmeldung auf einem neuen Handy mit */ erstes.current = { uid, n: gezaehlt, f: friendIds.length, p: pactZuZweit }; if (!v || v.uid !== uid) return;
    if (v.n === 0 && gezaehlt === 1) schritt('workout_1'); if (v.n === 1 && gezaehlt === 2) schritt('workout_2'); if (!v.f && friendIds.length === 1) schritt('freund_1'); if (!v.p && pactZuZweit) schritt('pact_1');
  }, [phase, uid, gezaehlt, friendIds.length, pactZuZweit, geladen]);
  // Die anderen Ansichten bauen sich nach dem Start im Hintergrund auf, eine nach der anderen. So öffnet sich jede sofort und ohne Ruckeln.
  const steht = phase === 'app' && !!data; useEffect(() => { if (!steht) return undefined; const l = tabIds.map((t, i) => setTimeout(() => peekTabs([t]), 1500 + i * 700)); return () => l.forEach(clearTimeout); }, [steht, tabIds, peekTabs]);
  // Wochenrückblick: Sonntag ab 17 Uhr bis Dienstag, wenn es in der Woche ein Workout gab
  const rbW = fenster(now); const rbVon = rbW === null ? 0 : wocheVon(rbW);
  const rueckblick = useMemo(() => { if (rbW === null || !data) return null; const bis = montag(rbVon, 1); return alleEinheiten(data).some((x) => x.start >= rbVon && x.start < bis) ? { w: rbW, von: rbVon, neu: rbGesehen.lies() !== rbVon } : null; }, [rbW, rbVon, data && data.activities, data && data.stunden, rbWoche]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (rueckblick && rueckblick.neu) { const h = setTimeout(() => ladeFilm().catch(() => {}), 4000); return () => clearTimeout(h); } return undefined; }, [rueckblick]);
  const neues = useNeues({ uid, active: phase === 'app', data, dates, pacts, notify, marke: `${unread}.${friendReqs}.${friendIds.length}` });
  const punkte = { post: unread + friendReqs, date: dates.liste.filter((v) => !v.ja && !v.vonMir).length, takt: 0, runden: runden.meine.filter((r) => r.fragen || (r.stand === 'vorbei' && r.dabei && r.leute.some((p) => !p.ich && !p.gast) && !r.leute.some((p) => p.wahl || p.treffer))).length };
  const zweiter = useZweiter({ uid, active: phase === 'app', notify, stunden });
  // Der Server klopft an, sobald sich bei Pact, Rivale, Date oder Glocke etwas tut. Mehrere Klopfer kurz hintereinander laden nur einmal.
  const frisch = useRef(() => {}); frisch.current = () => { pacts.lade(); zweiter.lade(); neues.lade(); if (dateAn) dates.lade(false); };
  useEffect(() => { if (!CLOUD || !uid || phase !== 'app' || !ds.klopfen) return undefined; let t = 0; const stop = ds.klopfen(uid, () => { clearTimeout(t); t = setTimeout(() => frisch.current(), 600); }); return () => { clearTimeout(t); stop(); }; }, [uid, phase]);

  /** Freundschaft, Match und alle anderen Verbindungen lösen, ohne zu blockieren */
  const trenne = async (p) => {
    try { await ds.rpc('unlink_person', { p_to: p.id }); } catch (e) { notify(`Nicht aufgelöst. ${grund(e)}`, Info); return false; }
    const ohne = (o) => { const n = { ...(o || {}) }; delete n[p.id]; return n; }; entfernt.merke(uidRef.current, p); setData((d) => ({ ...d, friends: ohne(d.friends), matches: ohne(d.matches), kontakte: ohne(d.kontakte) }));
    setChat((c) => (c.id === p.id ? { open: false, id: null } : c)); setPerson(null); notify(`Du und ${p.name} seid nicht mehr verbunden`, UserCheck);
    socialLoad.current(false); dates.lade(); runden.lade(); haelften.lade(); kreis.lade(); return true;
  };
  const oeffneEinladung = (e, von = null) => {
    offeneEinladung.current = von && von.id ? { ...von, code: e.code } : null;
    const los = { pact: () => setPCode(e.code), rivale: () => zeigDuell(e.code), termin: () => setHCode(e.code), club: () => hub.openCode(e.code).then((ok) => { if (!ok) notify('Einladung nicht gefunden', Info); }), event: () => { setTab('runden'); setEventZiel(e.code); } }[e.art];
    setChat((c) => ({ ...c, open: false })); if (los) setTimeout(los, 340);
  };
  const ctx = useStabil({
    lang, uid, profile, data, events, setProfile, setData, notify, training, sessions, upcoming, typing, home, origin, setOrigin, planErinnerung, geladen,
    tab, setTab, menschen, setMenschen, openMenschen, openChat, markRead, openEvent: setEventSheet, openPlanned: () => setPlanned(true), openWatch: () => setWatchSheet('uhr'), openNachtragen: () => setWatchSheet('eintragen'),
    joinEvent, leaveEvent, saveUserEvent, deleteUserEvent, saveToCalendar, sendText, proposeSession, acceptProposal, antworte, nochmal, unblockUser, removeActivity,
    signOut, switchTo,
    peersVer, friendIds, friendReqs, openFriends: (q = '') => setFriendsSheet({ open: true, q }), requestFriend, respondFriend,
    openUserActions: setUserActions, reportUser, blockUser, inviteToSession, refreshEvents, deleteAccount, addActivities, coachKI: (t) => ds.coach(t), openTutorial: () => setTutorial('ruf'), hk, hkSync, hub, runden, pacts, kreis, dateAn, schalteDate, openTapIn: () => setTapIn(true), openRunde: setRunde,
    openLive: () => setLiveOpen(true), openWorkout: setWorkout, stunden, haelften, zweiter, dates, finden, takt, openProfil: (v = 'stunden') => setProfilAuf(v), openPerson: setPerson, trenne, rueckblick, openRueckblick: (w = 0) => setRbWoche(w), neues, openNeues: () => setNeuAuf(true), ladeEin: setEinladen, sendeEinladung, oeffneEinladung, eventZiel, setEventZiel,
  });

  const depth = stack.length;
  // Offenes Blatt: Die Seite dahinter bleibt stehen und wird nach unten hin dunkler. Oben an der Uhr bleibt sie hell, dort gibt es darum nie eine harte Kante.
  const sunk = depth > 0; const dimm = useRef(null); useTastatur();
  useEffect(() => {
    const d = dimm.current; if (!d) return undefined; let zieht = false; const weich = (an) => { d.style.transition = an ? `opacity ${sunk ? '.42s' : '.28s'} var(--gleit)` : 'none'; };
    weich(true); d.style.opacity = sunk ? '1' : '0'; if (!sunk) sheetPull.set(0);
    // Solange der Finger das Blatt zieht, folgt die Abdunklung ihm direkt
    const los = sheetPull.on('change', (p) => { if (!sunk) return; const z = p > 0.001; if (z !== zieht) { zieht = z; weich(!z); } d.style.opacity = (1 - p).toFixed(3); });
    return los;
  }, [sunk]);
  const authAb = useRef('start'); const introDone = (patch, ab = 'start') => { authAb.current = ab; ds.setDevice({ introSeen: true, ...patch }); setPhase('auth'); };
  useLayoutEffect(() => { startBereit(); }, []); // Der erste Bildschirm steht: Der Orca darf auf seinen Platz gleiten
  const showStatus = !compact;
  return (
    <PhoneFrame compact={compact} scale={scale}>
      <GlobalStyles />
      <div ref={probe} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 w-0" style={{ height: 'var(--top)' }} />
      <SheetCtx.Provider value={sheetCtx}>
        <LayerCtx.Provider value={layer}>
          <AppCtx.Provider value={ctx}>
            <div data-buehne="" className={`fest absolute inset-0 ${sunk ? 'tief' : ''}`}>
              <AnimatePresence mode="wait" initial={false}>
                {phase === 'intro' && (
                  <motion.div key="intro" className="absolute inset-0" exit={{ opacity: 0, transition: { duration: 0.2 } }}>
                    <TaktStart onLogin={() => introDone({}, 'login')} onDone={(start) => introDone({ start }, 'register')} />
                  </motion.div>
                )}
                {phase === 'auth' && (
                  <motion.div key="auth" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
                    <AuthScreen onAuthed={enter} restoring={restoring} ab={authAb.current} />
                  </motion.div>
                )}
                {phase === 'wizard' && profile && (
                  <motion.div key="wizard" className="absolute inset-0" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.24 } }} transition={{ duration: 0.45, ease: EASE }}>
                    <Wizard profile={profile} setProfile={setProfile} onFinish={finishOnboarding} onExit={signOut} notify={notify} />
                  </motion.div>
                )}
                {phase === 'app' && profile && data && (
                  <motion.div key="app" data-warp-root="" className="ambient absolute inset-0" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7, ease: EASE }}>
                    <TorqueLayer />
                    <SwipeTabs tab={tab} tabs={tabIds} onTab={setTab} onPeek={peekTabs}>
                      {tabIds.map((t) => visited.has(t) && (
                        <TabPane key={t} id={t} active={tab === t}>
                          {t === 'takt' && <Ansicht.takt />}
                          {t === 'runden' && <Ansicht.runden active={tab === 'runden'} />}
                          {t === 'post' && <Ansicht.post />}
                          {t === 'date' && <Ansicht.date />}
                        </TabPane>
                      ))}
                    </SwipeTabs>
                    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[40]" style={{ height: 'calc(var(--top) + 6px)', background: 'linear-gradient(rgba(251,251,252,.94), rgba(251,251,252,.6) 60%, rgba(251,251,252,0))' }} />
                    <TabBar tab={tab} onTab={setTab} tabs={tabs} punkte={punkte} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div ref={dimm} aria-hidden data-schleier="" className="schleier pointer-events-none absolute inset-0 z-[980]" style={{ opacity: 0 }} />
            <AnimatePresence>{hCode && phase !== 'wizard' && (
              <motion.div key="haelfte" className="absolute inset-0 z-[990]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }}>
                <HaelfteSeite key={phase === 'app' ? 'app' : 'gast'} code={hCode} angemeldet={phase === 'app'} onZu={phase === 'app' ? hZu : null} onKonto={hZu} onFertig={() => haelften.lade()} />
              </motion.div>
            )}</AnimatePresence>
            {rCode && phase !== 'wizard' && <div className="absolute inset-0 z-[990]"><RundeSeite key={phase === 'app' ? 'app' : 'gast'} code={rCode} angemeldet={phase === 'app'} onZu={phase === 'app' ? () => { rZu(); setTab('runden'); } : null} onKonto={() => { rZu(); if (phase === 'intro') introDone(); }} onFertig={() => runden.lade()} /></div>}
            {pCode && phase !== 'wizard' && (phase === 'app' || !pWart) && <div className="absolute inset-0 z-[989]"><PactSeite key={phase === 'app' ? 'app' : 'gast'} code={pCode} angemeldet={phase === 'app'} onZu={phase === 'app' ? () => { offeneEinladung.current = null; pactLink.weg(); setPCode(null); setTab('takt'); } : null} onKonto={() => { setPWart(true); if (phase === 'intro') introDone(); }} onFertig={() => { zusage(); pacts.lade(); }} /></div>}
            {tapScan && phase !== 'wizard' && <div className="absolute inset-0 z-[991]"><TapSeite scan={tapScan} angemeldet={phase === 'app'} onZu={() => setTapScan(null)} onKonto={() => { setTapScan(null); if (phase === 'intro') introDone(); }} onFertig={() => { stunden.lade(); kreis.lade(); }} /></div>}
            <div ref={setLayer} className="pointer-events-none absolute inset-0 z-[1000]" />
            <AnimatePresence>{(tutorial === 'ruf' || (tutorial && !perLink && phase !== 'wizard')) && <MiniTutorial key="tutorial" erst={tutorial !== 'ruf'} onZu={tutorialZu} />}</AnimatePresence>
            {phase === 'app' && profile && data && (
              <>
                <ChatSheet open={chat.open} chatId={chat.id} propose={!!chat.propose} draft={chat.draft || ''} onClose={() => setChat((c) => ({ ...c, open: false }))} />
                <ProfilSheet ansicht={profilAuf} onClose={() => setProfilAuf(null)} />
                <EventSheet ev={eventSheet} onClose={() => setEventSheet(null)} />
                <PlannedSheet open={planned} onClose={() => setPlanned(false)} />
                <TapInSheet open={tapIn} onClose={() => setTapIn(false)} />
                <RundeEbene id={runde} onClose={() => setRunde(null)} />
                <Sheet open={!!watchSheet} onClose={() => setWatchSheet(false)} title={watchSheet === 'eintragen' ? 'Workout nachtragen' : 'Uhr verbinden'} subtitle={watchSheet === 'eintragen' ? 'Zählt nur für dich' : undefined}>
                  <div className="px-5 pt-2">
                    {watchSheet === 'eintragen' ? <ActivityLogger kopf={false} /> : <><WatchHub bare value={profile.watch} onConnect={(w) => { setProfile({ watch: w }); notify('Apple Health aktiv', Watch); }} onDisconnect={() => { setProfile({ watch: null }); notify('Apple Health getrennt', Watch); }} />
                    {IS_NATIVE && profile.watch && <Press onClick={() => hkSync(true)} className="soft mt-4 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-f14 font-semibold"><RotateCcw size={16} /> Jetzt synchronisieren{hk ? ` · ${timeStr(hk.at)}` : ''}</Press>}
                    <ActivityLogger /></>}
                  </div>
                </Sheet>
                <FriendsSheet open={friendsSheet.open} query={friendsSheet.q} onClose={() => setFriendsSheet((f) => ({ ...f, open: false }))} />
                <EinladungSheet duel={duel} von={offeneEinladung.current && offeneEinladung.current.chat} onClose={closeDuel} />
                <Rueckblick offen={rbWoche} onClose={() => setRbWoche(null)} />
                <ErsteEinladung key={ersteWeg} open={!tutorial && !pCode && !duel && !liveOpen && !workout && !friendIds.length && (data.activities || []).some((a) => a.source === 'gps' || a.source === 'health') && ersteFaellig(uid)} onClose={() => setErsteWeg((n) => n + 1)} />
                <NeuesSheet open={neuAuf} onClose={() => setNeuAuf(false)} />
                <EinladenSheet e={einladen} onClose={() => setEinladen(null)} />
                <PersonSheet id={person} chatOffen={chat.open && chat.id === person} onClose={() => setPerson(null)} />
                <UserActionsSheet target={userActions} onClose={() => setUserActions(null)} />
                <ClubSheet />
                <CreateClubSheet />
                <LiveSessionSheet open={liveOpen} onClose={() => setLiveOpen(false)} />
                <CoachBreakdownSheet act={workout} onClose={() => setWorkout(null)} />
                <SceneHost />
              </>
            )}
            <Toast toast={toast} />
          </AppCtx.Provider>
        </LayerCtx.Provider>
      </SheetCtx.Provider>
      {showStatus && <StatusBar light={depth > 0} />}
      {showStatus && <span aria-hidden className="absolute left-1/2 top-[11px] z-[1201] h-[36px] w-[124px] -translate-x-1/2 rounded-full bg-black" />}
      {showStatus && <span aria-hidden className={`pointer-events-none absolute bottom-[8px] left-1/2 z-[1201] h-[5px] w-[136px] -translate-x-1/2 rounded-full transition-colors duration-300 ${depth > 0 ? 'bg-black/80' : 'bg-obsidian/85'}`} />}
    </PhoneFrame>
  );
}
