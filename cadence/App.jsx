/**
 * AVRAN (vormals CADENCE) — Name, Claim & Wortmarke kommen aus brand.js (BRAND).
 * Voll funktionsfähige Web-App als Single-File React-Komponente.
 *
 * Stack: React 18 · Tailwind CSS · Framer Motion · Lucide Icons · Web Audio API · Leaflet (CDN, lazy)
 *
 * • Backend: gekapselter BackendService. Sind SUPABASE_URL und SUPABASE_ANON_KEY gesetzt, laufen Accounts,
 *   Profile, Fotos (Storage-Bucket „avatars“), Freundschaften, Likes, Matches, Realtime-Chat, Karten-Sessions,
 *   Melden/Blockieren und Account-Löschung über Supabase – geräteübergreifend. Sind beide leer, nutzt die App
 *   den lokalen Demo-Modus (localStorage mit Speicher-Fallback, simulierte Community).
 * • Capacitor-fähig: alle Pfade relativ (Ordner www/), Apple Health über HealthBridge (@capgo/capacitor-health), Haptik über @capacitor/haptics.
 * • Karte: Leaflet + CARTO Voyager (OpenStreetMap-Daten), echter Standort, Nominatim-Stadtsuche.
 *   Sind Kartenkacheln nicht erreichbar (offline, Sandbox), zeichnet die App eine stilisierte Karte.
 * • Sounds: genau vier Signature-Sounds, vollständig mit der Web Audio API synthetisiert.
 * • Fotos: Unsplash-CDN (Unsplash License). Eigene Fotos werden im Browser auf max. 600 px verkleinert.
 *
 * Einbinden: <App /> in ein Projekt mit Tailwind (content muss diese Datei enthalten).
 */
import React, { useState, useEffect, useRef, useMemo, useCallback, useId, useContext } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion, useMotionValue, useTransform, animate } from 'framer-motion';

import { BRAND } from './brand.js';
import { Analytics, EV } from './analytics.js';
import { SwipeTabs, TabPane, LiquidPill, TorqueLayer, Shockwave3D, driveTabPill } from './src/components/SpatialMotion.jsx';
import { ChatOrb5D } from './src/components/avran-fx/ChatOrb5D.tsx';

import { TaktTab } from './src/takt/TaktTab.jsx';
import { TaktStart } from './src/takt/TaktStart.jsx';
import { ProfilTab } from './src/profil/ProfilTab.jsx';
import { taktSignal } from './src/takt/Metronom.tsx';
import { useStunden } from './src/stunde/useStunden.js';
import { useHaelften } from './src/haelfte/useHaelften.js';
import { HaelfteSeite } from './src/haelfte/HaelfteSeite.jsx';
import { linkCode } from './src/haelfte/haelfte.ts';
import { readLive } from './src/training/liveStore.ts';
import { sealWax } from './src/ui/momente.ts';
import {
  House, Users, UserRound, Watch, Plus, Check, X, ChevronRight, ChevronLeft, MapPin, LocateFixed, Clock, CalendarDays, CalendarPlus, 
  Activity, Heart, Send, Footprints, Dumbbell, Bike, Mountain, Trophy, Zap, Sparkles, Route, Search, Lock, Medal, Target, Coffee, 
  Leaf, Eye, EyeOff, SlidersHorizontal, Map as MapIcon, List, Ticket, ArrowLeftRight, RotateCcw, Camera, Trash2, Mail, ArrowRight, 
  Loader2, Info, Navigation, Minus, Hourglass, CircleCheck, UserPlus, ScanFace, Copy, ArrowUp, CalendarCheck, Ellipsis, Share, 
  QrCode, Flag, Ban, AtSign, UserCheck, Euro, Play, Hexagon, Signature, Gift, Swords,
} from 'lucide-react';
import {
  APP_NAME, CLOUD, IS_NATIVE, esc, safeUrl, EASE, spring, SPORTS, SPORT_KEYS, raceIn, DEFAULT_CENTER, WD, WDL, MON, clamp, de, int, 
  pad2, paceStr, hm, timeStr, startOfDay, dayDiff, fullWhen, shortWhen, longWhen, chatTime, countdown, dayKey, newId, initials, 
  firstName, hashStr, mulberry32, R_EARTH, toRad, haversine, fmtDist, sportOf, useNow, buildICS, downloadFile, copyText, 
  appleMapsUrl, uuid, appUrl, norm, num0,
} from './src/core/basis.jsx';
import { capPlugin, SoundEngine, Haptics, fx } from './src/core/fx.js';
import { SANDBOXED, Geo } from './src/core/geo.js';
import {
  P, PROMPTS, isDatingQ, POOL, PEERS, byId, CLUB_CATS, CLUB_SEED, clubStr, SPORT_IMG, EMPTY_DATA, USERNAME_RE, msgFromRow, 
  applyMessage, ds, goalStr, checkCode, PACT_STAKES,
} from './src/core/backend.js';
import {
  C, GlobalStyles, LayerCtx, SheetCtx, AppCtx, useApp, Press, Photo, Avatar, Switch, Segmented, Chip, LiveDot, IconBtn, SectionTitle, 
  useShake, Field, Slider, Skeleton, SHEET_IN, sheetPull, Sheet, MetronomeA, Wordmark, AppIcon,
} from './src/ui/kit.jsx';
import { isRun, withAnalysis, trainingFrom, HEX_M, fromMerc } from './src/training/analyse.js';
import { LiveSessionSheet } from './src/stunde/LiveSheet.jsx';
import { WorkoutSheet } from './src/training/WorkoutSheet.jsx';
import {
  cleanUsername, AppleLogo, ModePicker, CityField, SportPace, PromptEditor, UsernameField, QR, shareProfile, AddPass, LegalSheet, 
  uploadProfilePhoto, photoErr, SettingRow,
} from './src/profil/Einstellungen.jsx';

/** Optional: Registrierung nur mit Einladungscode (Prüfung im Client; Codes ohne Beachtung der Groß-/Kleinschreibung). */
const REQUIRE_INVITE_CODE = true;
const INVITE_CODES = ['CADENCE-BETA', `${BRAND.APP_NAME}-BETA`];

const WATCHES = [
  { id: 'apple', name: 'Apple Watch', sub: 'Apple Health & Apple Watch' },
  { id: 'garmin', name: 'Garmin', sub: 'Garmin Connect' },
  { id: 'xiaomi', name: 'Xiaomi', sub: 'Mi Fitness' },
  { id: 'whoop', name: 'Whoop', sub: 'Strain & Recovery' },
  { id: 'coros', name: 'Coros', sub: 'Coros App' },
  { id: 'polar', name: 'Polar', sub: 'Polar Flow' },
];
const watchName = (id) => (WATCHES.find((w) => w.id === id) || {}).name || '';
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

/* Keine erfundenen Gesichter mehr: Hosts & Teilnehmer stammen aus Supabase. */
const FACES = {};
const next8 = () => { const now = new Date(); const t = new Date(now); t.setHours(8, 0, 0, 0); if (t <= now) t.setDate(t.getDate() + 1); return t; };
const nextWeekday = (wd, h, m = 0) => {
  const now = new Date(); const t = new Date(now); t.setHours(h, m, 0, 0);
  let add = (wd - now.getDay() + 7) % 7; if (add === 0 && t <= now) add = 7; t.setDate(t.getDate() + add); return t;
};
function destination(p, km, bearing) {
  const d = km / R_EARTH, b = toRad(bearing), l1 = toRad(p.lat), g1 = toRad(p.lng);
  const l2 = Math.asin(Math.sin(l1) * Math.cos(d) + Math.cos(l1) * Math.sin(d) * Math.cos(b));
  const g2 = g1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(l1), Math.cos(d) - Math.sin(l1) * Math.sin(l2));
  return { lat: (l2 * 180) / Math.PI, lng: ((((g2 * 180) / Math.PI) + 540) % 360) - 180 };
}
function bearingName(a, b) {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][Math.round(deg / 45) % 8];
}

/* Rhythmus-Match: Pace-Differenz + gemeinsame Sportarten */
function compat(me, p) {
  const diff = Math.abs((me.pace || 330) - p.pace);
  const pc = Math.max(0, 1 - diff / 150);
  const shared = p.sports.filter((s) => (me.sports || []).includes(s));
  const sc = shared.length / Math.max(1, Math.min((me.sports || []).length || 1, p.sports.length));
  return { score: clamp(Math.round(52 + 40 * pc + 7 * sc), 40, 99), diff, shared };
}
const sharedLine = (me, p) => {
  const c = compat(me, p);
  const parts = [];
  if (c.diff <= 20) parts.push('Gleiche Pace'); else parts.push(`${paceStr(c.diff)} /km Pace-Differenz`);
  if (c.shared.length) parts.push(`Beide ${SPORTS[c.shared[0]].label}`);
  return parts.join(' · ');
};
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

/* Leaflet 1.9.4 wird erst beim Öffnen der Karte vom CDN geladen (Subresource Integrity, zwei CDNs als Fallback). */
let leafletPromise = null;
function loadLeaflet() {
  if (typeof window === 'undefined') return Promise.reject(new Error('ssr'));
  if (window.L && window.L.map) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;
  if (SANDBOXED) return Promise.reject(new Error('offline'));
  const CDNS = ['https://unpkg.com/leaflet@1.9.4/dist/', 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/'];
  const SRI = { js: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=', css: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=' };
  leafletPromise = new Promise((resolve, reject) => {
    let i = 0;
    const attempt = () => {
      if (i >= CDNS.length) { leafletPromise = null; reject(new Error('leaflet')); return; }
      const base = CDNS[i++];
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `${base}leaflet.css`; css.integrity = SRI.css; css.crossOrigin = 'anonymous';
      const cssReady = new Promise((r) => { css.onload = r; css.onerror = r; setTimeout(r, 4000); });
      document.head.appendChild(css);
      const s = document.createElement('script'); s.src = `${base}leaflet.js`; s.integrity = SRI.js; s.crossOrigin = 'anonymous'; s.async = true;
      s.onload = () => { if (window.L && window.L.map) cssReady.then(() => resolve(window.L)); else { s.remove(); css.remove(); attempt(); } };
      s.onerror = () => { s.remove(); css.remove(); attempt(); };
      document.head.appendChild(s);
    };
    attempt();
  });
  return leafletPromise;
}

/* Karte: nur echte Sessions (Supabase) und echte Clubs – keine erzeugten Demo-Runs oder Läufer-Spots. */
const snapCoord = (v) => Math.round(v / 0.02) * 0.02;
function areaKey(p) { return `${snapCoord(p.lat).toFixed(2)},${snapCoord(p.lng).toFixed(2)}`; }
function genArea() { return { events: [], spots: [] }; }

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
const EMPTY_LIST = [];
const faceSrc = (id) => (P[id] ? P[id] : null);
/** Doppel-Slider für Bereiche (z. B. Pace von–bis) */
function RangeSlider({ lo, hi, min, max, step = 5, onChange, label, fmt = (v) => v }) {
  const pl = ((lo - min) / (max - min)) * 100, pr = ((hi - min) / (max - min)) * 100;
  return (
    <div className="dual relative h-[32px]">
      <span className="absolute inset-x-0 top-1/2 h-[4px] -translate-y-1/2 rounded-full bg-[rgba(22,22,24,.12)]" />
      <span className="absolute top-1/2 h-[4px] -translate-y-1/2 rounded-full bg-obsidian" style={{ left: `${pl}%`, right: `${100 - pr}%` }} />
      <input type="range" min={min} max={max} step={step} value={lo} aria-label={`${label} von`} aria-valuetext={fmt(lo)}
        onChange={(e) => onChange([Math.min(Number(e.target.value), hi - step), hi])} />
      <input type="range" min={min} max={max} step={step} value={hi} aria-label={`${label} bis`} aria-valuetext={fmt(hi)}
        onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo + step)])} />
    </div>
  );
}
/** Launch bei jedem App-Start (1,2 s): Alabaster → schwingendes Metronom-A → Wortmarke → weicher Übergang auf „Heute“. */
function LaunchIntro({ onDone }) {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState(0);
  const doneRef = useRef(onDone); doneRef.current = onDone; const fired = useRef(false);
  useEffect(() => {
    const t1 = setTimeout(() => setStage(1), reduce ? 0 : 520);
    const t2 = setTimeout(() => { if (!fired.current) { fired.current = true; doneRef.current(); } }, reduce ? 450 : 1150);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [reduce]);
  return (
    <motion.div className="absolute inset-0 z-[80] flex items-center justify-center" style={{ background: C.bg }} aria-hidden="true"
      initial={false} exit={{ opacity: 0, scale: reduce ? 1 : 1.02, transition: { duration: 0.3, ease: EASE } }}>
      {!reduce && stage === 0 && [0, 1].map((i) => (
        <motion.span key={`ring${i}`} className="pointer-events-none absolute h-[120px] w-[120px] rounded-full" style={{ border: '1px solid rgba(22,22,24,0.10)' }}
          initial={{ scale: 0.55, opacity: 0 }} animate={{ scale: [0.55, 1.55], opacity: [0.9, 0] }}
          transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1], delay: i * 0.28, repeat: 1, repeatDelay: 0 }} />
      ))}
      <AnimatePresence initial={false}>
        {stage === 0 ? (
          <motion.span key="a" className="absolute" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.2, ease: EASE }}>
            <MetronomeA size={78} swing={1} swingOpts={{ frames: [0, 15, -15, 0], times: [0, 0.32, 0.74, 1], duration: 560 }} />
          </motion.span>
        ) : (
          <motion.span key="w" className="absolute" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.26, ease: EASE }}>
            <span className="relative block"><Wordmark height={30} />{!reduce && <span className="wm-shine wm-shine-fast pointer-events-none absolute inset-0" />}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
/** Metronom-A als Linien-Icon (SF-Symbols-Stil) für die Tab-Bar */
const MetroIcon = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={`lucide ${className}`} aria-hidden="true">
    <path d="M4.3 21.2C6.6 15.2 9.1 7.3 11.9 2.8" /><path d="M11.9 2.8L14.1 9.1" /><path d="M16.3 13.4L19.7 21.2" /><path d="M7.6 21.2L19.8 4.6" />
    <circle cx="15.2" cy="11.15" r="1.45" fill="currentColor" stroke="none" />
  </svg>
);
/** Sprechblase im SF-Symbols-Stil (1,5 px Linie, runde Enden) */
const ChatGlyph = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={`lucide ${className}`} aria-hidden="true">
    <path d="M12 4.25c-4.83 0-8.5 3.1-8.5 7.05 0 2.16 1.1 4.07 2.86 5.36-.12 1.07-.6 2.07-1.42 2.88 1.73.08 3.2-.42 4.38-1.38.86.19 1.75.29 2.68.29 4.83 0 8.5-3.1 8.5-7.15S16.83 4.25 12 4.25Z" />
  </svg>
);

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
      <div className="cad cad-full fixed inset-0 overflow-hidden bg-black" style={{ '--top': 'max(env(safe-area-inset-top), 12px)', '--bot': 'max(env(safe-area-inset-bottom), 8px)' }}>
        {children}
      </div>
    );
  }
  const fw = SCREEN_W + BODY_PAD * 2, fh = SCREEN_H + BODY_PAD * 2;
  return (
    <div className="cad ambient fixed inset-0 flex items-center justify-center overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(42% 46% at 50% 54%, rgba(22,22,24,.10), rgba(22,22,24,0) 70%)' }} />
      <div className="relative shrink-0" style={{ width: fw, height: fh, transform: `scale(${scale})` }}>
        {[[118, 32], [174, 62], [246, 62]].map(([t, h], i) => <span key={i} aria-hidden className="absolute -left-[3px] w-[4px] rounded-l-[2px]" style={{ top: t, height: h, background: 'linear-gradient(90deg,#DFD9CD,#DFD9CD,#8E9298)' }} />)}
        <span aria-hidden className="absolute -right-[3px] top-[204px] h-[96px] w-[4px] rounded-r-[2px]" style={{ background: 'linear-gradient(270deg,#DFD9CD,#DFD9CD,#8E9298)' }} />
        <div className="absolute inset-0 rounded-[68px] p-[3px]"
          style={{ background: 'linear-gradient(145deg,#F1EEE7 0%,#DFD9CD 24%,#DFD9CD 52%,#8E9298 78%,#F1EEE7 100%)', boxShadow: '0 1px 2px rgba(22,22,24,.12), 0 40px 80px -30px rgba(22,22,24,.45), 0 80px 140px -60px rgba(22,22,24,.35)' }}>
          <div className="h-full w-full rounded-[65px] bg-black p-[11px]" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
            <div className="relative h-full w-full overflow-hidden rounded-[54px] bg-black" style={{ '--top': '54px', '--bot': '22px', WebkitMaskImage: '-webkit-radial-gradient(white, black)', isolation: 'isolate' }}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const TABS = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'matches', label: 'Matches', icon: MetroIcon },
  { id: 'profile', label: 'Profil', icon: UserRound },
];
const TAB_IDS = TABS.map((t) => t.id);
/** Mini-Leiste: exakt 4 Tabs + separate runde Chat-Bubble (10 px Abstand).
    Finger über die Leiste ziehen: die Glas-Kapsel folgt wie flüssiges Quecksilber, Loslassen wechselt den Tab. */
function TabBar({ tab, onTab, unread, onChat, pactWait = false }) {
  const i = Math.max(0, TABS.findIndex((t) => t.id === tab));
  const nav = useRef(null); const scrub = useRef(null);
  const frac = (x) => { const r = nav.current.getBoundingClientRect(); return clamp(((x - r.left - 5) / Math.max(1, r.width - 10)) * TABS.length - 0.5, -0.25, TABS.length - 0.75); };
  const end = (e, commit) => {
    const s = scrub.current; scrub.current = null;
    if (!s || !s.on) return;
    driveTabPill(null);
    if (commit) { const k = clamp(Math.round(frac(e.clientX)), 0, TABS.length - 1); onTab(TABS[k].id); }
  };
  return (
    <div className="pointer-events-none absolute inset-x-0 z-[60] flex items-center gap-[10px] px-4" style={{ bottom: 'calc(var(--bot) + 6px)' }}>
      <nav ref={nav} className="glass-nav rim pointer-events-auto relative flex h-[62px] flex-1 items-center rounded-full p-[5px]" aria-label="Hauptnavigation" style={{ touchAction: 'pan-y' }}
        onPointerDown={(e) => { if (e.button > 0) return; scrub.current = { id: e.pointerId, x: e.clientX, on: false, last: Math.round(frac(e.clientX)) }; }}
        onPointerMove={(e) => {
          const s = scrub.current; if (!s || s.id !== e.pointerId) return;
          if (!s.on) { if (Math.abs(e.clientX - s.x) < 9) return; s.on = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
          const f = frac(e.clientX); driveTabPill(f);
          const k = clamp(Math.round(f), 0, TABS.length - 1); if (k !== s.last) { s.last = k; Haptics.micro(); }
        }}
        onPointerUp={(e) => end(e, true)} onPointerCancel={(e) => end(e, false)}>
        <LiquidPill index={i} className="absolute bottom-[5px] left-[5px] top-[5px] rounded-full"
          style={{ width: 'calc((100% - 10px) / 4)', background: 'linear-gradient(180deg,rgba(255,255,255,.98),rgba(255,255,255,.78))', boxShadow: '0 1px 1px rgba(22,22,24,.06), 0 6px 16px -6px rgba(22,22,24,.22), inset 0 0 0 .5px rgba(22,22,24,.05), inset 0 1px .5px rgba(255,255,255,.95)' }}
          />
        {TABS.map((t) => {
          const A = t.id === tab;
          return (
            <button key={t.id} type="button" onPointerDown={(e) => { if (e.button === 0) onTab(t.id); }} onClick={(e) => { if (e.detail === 0) onTab(t.id); }} aria-current={A ? 'page' : undefined}
              className="tap relative z-[1] flex h-full flex-1 flex-col items-center justify-center gap-[2px]">
              <t.icon size={23} className={A ? 'text-obsidian' : 'text-nebel'} />
              <span className={`text-f12 font-semibold tracking-[-0.005em] ${A ? 'text-obsidian' : 'text-nebel'}`}>{t.label}</span>
            </button>
          );
        })}
      </nav>
      <ChatOrb5D onOpen={onChat} pact={pactWait} label={unread ? `Nachrichten, ${unread} ungelesen` : pactWait ? 'Nachrichten, ein Pact wartet' : 'Nachrichten'}
        className="glass-nav rim pointer-events-auto relative flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-full text-obsidian">
        <ChatGlyph size={26} />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span key="d" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring}
              className="absolute right-[14px] top-[14px] h-[10px] w-[10px] rounded-full border-2 border-white bg-gold" />
          )}
        </AnimatePresence>
      </ChatOrb5D>
    </div>
  );
}

/** Toast unter der Safe-Area; bei offenem Sheet unterhalb von dessen Kopfzeile (Zurück-Pfeil & Schließen bleiben frei). */
function Toast({ toast, depth = 0 }) {
  return (
    <div className="pointer-events-none absolute left-1/2 z-[1300] flex w-[calc(100%_-_112px)] -translate-x-1/2 justify-center" style={{ top: depth ? 'calc(var(--top) + 84px)' : 'calc(var(--top) + 12px)' }}>
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} role="status" initial={{ y: -28, opacity: 0, scale: 0.94 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -18, opacity: 0, scale: 0.96 }} transition={spring}
            className="chrome rim flex max-w-full items-center gap-2.5 rounded-[22px] py-2 pl-2 pr-4 text-f14 font-semibold">
            <span className="ink flex h-7 w-7 shrink-0 items-center justify-center rounded-full">{toast.icon ? <toast.icon size={14} /> : <Check size={14} className="bold" />}</span>
            <span className="line-clamp-2 leading-[1.25]">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Akt 3 / Wizard-Schritt 4: Health verbinden — Apple Health & Apple Watch hervorgehoben */
function BrandTile({ id, size = 44 }) {
  if (id === 'apple') {
    return (
      <span className="relative flex shrink-0 items-center justify-center rounded-[12px] bg-white shadow-[0_1px_2px_rgba(22,22,24,.1),inset_0_0_0_.5px_rgba(22,22,24,.08)]" style={{ width: size, height: size }}>
        <Heart size={Math.round(size * 0.5)} className="fill-rot text-rot" />
      </span>
    );
  }
  return (
    <span className="flex shrink-0 items-center justify-center rounded-[12px] bg-sand text-f16 font-bold text-graphit shadow-[inset_0_0_0_.5px_rgba(22,22,24,.06)]" style={{ width: size, height: size }}>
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
      setErr(x && x.message === 'unavailable' ? 'Apple Health ist auf diesem Gerät nicht verfügbar.' : 'Kein Zugriff auf Apple Health – erlaube ihn unter Einstellungen › Health › Datenzugriff.');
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
          <span className="block truncate text-f12 text-grau">{featured ? 'Empfohlen · Pace, Cadence & Herzfrequenz' : w.sub}</span>
        </span>
        <span className={`flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full border transition-colors ${on ? 'border-obsidian bg-obsidian text-white' : 'border-[rgba(22,22,24,.2)]'}`}>
          {on && <Check size={13} className="bold" />}
        </span>
      </button>
    );
  };
  const head = !bare && (
    <div className="mb-5 px-1">
      <h2 className="serif text-f40 leading-[1.02]">Verbinde deinen Rhythmus.</h2>
      <p className="mt-2 text-f14 leading-snug text-grau">{APP_NAME} liest Pace, Cadence und Herzfrequenz direkt von deiner Uhr.</p>
    </div>
  );
  if (!IS_NATIVE) {
    return (
      <div className="relative">
        {head}
        <div className="card rim flex items-start gap-3 rounded-[24px] p-4">
          <BrandTile id="apple" size={48} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-f16 font-semibold tracking-[-0.01em]"><span className="h-[8px] w-[8px] shrink-0 rounded-full bg-linie" /> Health verbinden</span>
            <span className="mt-1 block text-f14 leading-snug text-grau">Keine Smartwatch nötig – Apple Health synchronisiert Schritte, Distanz und Läufe direkt über dein iPhone sowie automatisch über Apple Watch, Garmin, Xiaomi, Whoop & Strava (Live-Sync in der iOS-App).</span>
          </span>
        </div>
        {onLater && !bare && <Press onClick={onLater} className="ink mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">Weiter <ArrowRight size={18} /></Press>}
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
              style={{ background: 'radial-gradient(circle, rgba(94,113,88,.55), rgba(94,113,88,0) 68%)' }}
              initial={{ scale: 0.3, opacity: 1 }} animate={{ scale: 4.2, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 1.2, ease: EASE }} />
          )}
        </AnimatePresence>
        {phase === 'done' && sel === value ? (
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={spring}
            className="card relative flex h-[54px] items-center justify-center gap-2.5 rounded-full text-f16 font-semibold">
            <LiveDot size={9} /> Health aktiv <span className="font-normal text-grau">· {watchName(value)}</span>
          </motion.div>
        ) : (
          <Press onClick={connect} disabled={phase === 'connecting'} className="ink relative flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
            {phase === 'connecting' ? <><Loader2 size={18} className="spin" /> Verbinde mit {watchName(sel)} …</> : <><Watch size={18} /> Verbinden</>}
          </Press>
        )}
      </div>
      {err && <p role="alert" className="mt-2 px-1 text-center text-f12 font-medium text-rot">{err}</p>}
      {onLater && phase !== 'done' && (
        <button type="button" onClick={onLater} className="tap mx-auto mt-3 block px-4 py-2 text-f14 font-medium text-grau">Später verbinden</button>
      )}
      {onDisconnect && value && phase === 'done' && (
        <button type="button" onClick={onDisconnect} className="tap mx-auto mt-3 block px-4 py-2 text-f14 font-medium text-rot">Verbindung trennen</button>
      )}
      <p className="mt-3 flex items-start gap-1.5 px-1 text-f12 leading-snug text-grau"><Lock size={12} className="mt-[1px] shrink-0" /> Nur Lesezugriff auf Trainings, Distanz, Kalorien & Herzfrequenz. Garmin, Whoop, Coros, Polar & Xiaomi kommen über Apple Health.</p>
    </div>
  );
}

/** .GPX-Datei → Aktivität: Distanz aus den Trackpunkten, Dauer aus erstem/letztem Zeitstempel. */
function parseGpx(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('parse');
  let pts = Array.from(doc.getElementsByTagName('trkpt'));
  if (pts.length < 2) pts = Array.from(doc.getElementsByTagName('rtept'));
  if (pts.length < 2) throw new Error('empty');
  let km = 0, prev = null, t0 = NaN, t1 = NaN;
  pts.forEach((p) => {
    const pos = { lat: parseFloat(p.getAttribute('lat')), lng: parseFloat(p.getAttribute('lon')) };
    if (!Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) return;
    if (prev) km += haversine(prev, pos);
    prev = pos;
    const te = p.getElementsByTagName('time')[0]; const ts = te ? Date.parse(te.textContent) : NaN;
    if (Number.isFinite(ts)) { if (!Number.isFinite(t0)) t0 = ts; t1 = ts; }
  });
  if (km < 0.05) throw new Error('empty');
  const typeEl = doc.getElementsByTagName('type')[0]; const type = typeEl ? typeEl.textContent.trim().toLowerCase() : '';
  const sport = /^1$|bik|cycl|rad/.test(type) ? 'bike' : /swim|schwimm/.test(type) ? 'swim' : /hik|trail|wander/.test(type) ? 'trail' : /walk|geh/.test(type) ? 'walk' : 'run';
  const start = Number.isFinite(t0) ? t0 : Date.now();
  const min = Number.isFinite(t0) && t1 > t0 ? Math.min(2880, Math.round((t1 - t0) / 60000)) : 0;
  return { id: `gpx:${hashStr(`${start}:${km.toFixed(3)}`)}`, sport, start, km: Math.round(km * 100) / 100, min, kcal: null, source: 'gpx' };
}
const LOG_SPORTS = ['run', 'walk', ...SPORT_KEYS.filter((k) => k !== 'run')];
/** Web: Aktivität eintragen oder .GPX importieren – wird live in Supabase gespeichert und füllt die Ringe. */
function ActivityLogger() {
  const { data, addActivities, profile, training: tr, openWorkout } = useApp();
  const [sport, setSport] = useState('run');
  const [km, setKm] = useState(''); const [min, setMin] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [pr, setPr] = useState({ label: '', w: '', reps: '' });
  const file = useRef(null);
  const recent = ((data && data.activities) || []).slice().sort((a, b) => b.start - a.start).slice(0, 5);
  const num = (s) => parseFloat(String(s).replace(',', '.'));
  const save = async () => {
    if (busy) return;
    const k = km.trim() ? num(km) : 0; const m = Math.round(num(min));
    if (!Number.isFinite(k) || k < 0 || k > 1000) { setErr('Bitte Kilometer zwischen 0 und 1000 angeben.'); return; }
    if (!Number.isFinite(m) || m < 1 || m > 2880) { setErr('Bitte die Dauer in Minuten angeben.'); return; }
    const gym = sport === 'strength' || sport === 'hybrid'; const pl = gym ? pr.label.trim().slice(0, 40) : ''; const pw = num(pr.w); const prp = Math.round(num(pr.reps || '1'));
    if (pl && (!Number.isFinite(pw) || pw <= 0 || pw > 1000 || !Number.isFinite(prp) || prp < 1 || prp > 100)) { setErr('Bitte Gewicht (kg) und Wiederholungen für den PR angeben.'); return; }
    setBusy(true); setErr('');
    try {
      const act = withAnalysis({ id: newId('m_'), sport, start: Date.now() - m * 60000, km: Math.round(k * 100) / 100, min: m, kcal: null, source: 'manual', ...(pl ? { prLabel: pl, prWeight: Math.round(pw * 10) / 10, prReps: prp } : {}) }, profile, tr);
      await addActivities([act]);
      setKm(''); setMin(''); setPr({ label: '', w: '', reps: '' });
      openWorkout(act);
    } catch { setErr('Speichern fehlgeschlagen – bitte erneut versuchen.'); } finally { setBusy(false); }
  };
  const onGpx = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f || busy) return;
    if (!/\.gpx$/i.test(f.name || '') && !/gpx|xml/i.test(f.type || '')) { setErr('Bitte eine .GPX-Datei wählen.'); return; }
    if (f.size > 25 * 1024 * 1024) { setErr('Die Datei ist zu groß (max. 25 MB).'); return; }
    setBusy(true); setErr('');
    try {
      const a = withAnalysis(parseGpx(await f.text()), profile, tr);
      const n = await addActivities([a], { label: `${sportOf(a.sport).label} importiert · ${de(a.km)} km${a.min ? ` · ${hm(a.min)}` : ''}` });
      if (!n) setErr('Diese Aktivität ist bereits gespeichert.'); else openWorkout(a);
    } catch (x) { setErr(x && x.message === 'empty' ? 'In der Datei wurde kein Track gefunden.' : 'Diese .GPX-Datei konnte nicht gelesen werden.'); } finally { setBusy(false); }
  };
  return (
    <div className="mt-6">
      <p className="px-1 text-f16 font-semibold">Aktivität eintragen</p>
      <div className="card rim mt-2 rounded-[24px] p-4">
        <div className="noscroll -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {LOG_SPORTS.map((id) => <Chip key={id} small active={sport === id} icon={sportOf(id).icon} onClick={() => { setSport(id); setErr(''); }}>{sportOf(id).short}</Chip>)}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Field label="Kilometer" value={km} inputMode="decimal" placeholder="0,0" onChange={(e) => { setKm(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7)); setErr(''); }} />
          <Field label="Minuten" value={min} inputMode="numeric" placeholder="45" onChange={(e) => { setMin(e.target.value.replace(/\D/g, '').slice(0, 4)); setErr(''); }} />
        </div>
        {(sport === 'strength' || sport === 'hybrid') && (
          <div className="mt-3 rounded-[18px] bg-sand p-3">
            <p className="flex items-center gap-1.5 text-f12 font-semibold uppercase tracking-[0.06em] text-grau"><Medal size={13} /> Gym-PR (optional)</p>
            <div className="noscroll -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">{PR_LIFTS.map((l) => <Chip key={l} small active={pr.label === l} onClick={() => { setPr((p) => ({ ...p, label: p.label === l ? '' : l })); setErr(''); }}>{l}</Chip>)}</div>
            <Field className="mt-2" label="Übung" value={pr.label} placeholder="z. B. Bankdrücken" onChange={(e) => { setPr((p) => ({ ...p, label: e.target.value.slice(0, 40) })); setErr(''); }} />
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <Field label="Gewicht (kg)" value={pr.w} inputMode="decimal" placeholder="80" onChange={(e) => { setPr((p) => ({ ...p, w: e.target.value.replace(/[^\d.,]/g, '').slice(0, 6) })); setErr(''); }} />
              <Field label="Wiederholungen" value={pr.reps} inputMode="numeric" placeholder="5" onChange={(e) => { setPr((p) => ({ ...p, reps: e.target.value.replace(/\D/g, '').slice(0, 3) })); setErr(''); }} />
            </div>
          </div>
        )}
        <p className="mt-3 flex items-center gap-1.5 px-1 text-f12 text-grau"><Info size={13} className="shrink-0" /> Von Hand eingetragen zählt nur für dich</p>
        {err && <p role="alert" className="mt-2 px-1 text-f12 font-medium text-rot">{err}</p>}
        <Press onClick={save} disabled={busy} className="ink mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
          {busy ? <Loader2 size={18} className="spin" /> : <><Plus size={18} /> Aktivität speichern</>}
        </Press>
        <input ref={file} type="file" className="hidden" onChange={onGpx} />
        <Press onClick={() => file.current && file.current.click()} disabled={busy} className="soft mt-2 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-f14 font-semibold">
          <Route size={16} /> .GPX-Lauf importieren
        </Press>
      </div>
      {recent.length > 0 && (
        <div className="card rim mt-3 rounded-[24px] px-4 py-1">
          {recent.map((x, i) => {
            const S = sportOf(x.sport);
            return (
              <button type="button" key={x.id} onClick={() => openWorkout(x)} aria-label={`Analyse: ${S.label}`} className={`tap flex w-full items-center gap-3 py-2.5 text-left ${i ? 'border-t hair' : ''}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-sand"><S.icon size={16} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-f14 font-medium">{x.sport === 'walk' ? 'Gehen' : S.label}{x.source === 'gpx' ? ' · GPX' : x.source === 'health' ? ' · Apple Health' : x.source === 'gps' ? ' · Live-GPS' : ''}{x.rpe ? ` · ${de(x.rpe)}/10` : ''}</span>
                  <span className="text-f12 text-grau">{new Date(x.start).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}{CLOUD && x.synced === false ? ' · wird synchronisiert' : ''}</span>
                </span>
                <span className="tnum text-f14 font-semibold">{x.km ? `${de(x.km)} km` : hm(x.min)}</span>
                <ChevronRight size={16} className="shrink-0 text-nebel" />
              </button>
            );
          })}
        </div>
      )}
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
  unconfirmed: 'Bitte bestätige zuerst deine E-Mail – der Link liegt in deinem Postfach.',
  rate: 'Zu viele Versuche. Bitte warte einen Moment.',
  network: 'Keine Verbindung zum Server. Prüfe dein Internet.',
  disabled: 'Registrierungen sind gerade deaktiviert.',
  server: 'Der Server hat nicht geantwortet. Bitte versuche es erneut.',
  agb: 'Bitte akzeptiere AGB und Datenschutzerklärung.',
  invite: 'Dieser Einladungscode ist ungültig.',
};
/** Pflicht-Checkbox AGB/Datenschutz (Registrierung per E-Mail und Apple). */
function AgreeRow({ agree, setAgree, onOpen, error }) {
  return (
    <div className="mt-4">
      <label className="flex cursor-pointer items-start gap-2.5 px-1 text-left text-f14 leading-snug text-grau">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="peer sr-only" />
        <span aria-hidden className={`mt-[1px] flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-gold ${agree ? 'border-obsidian bg-obsidian text-white' : error ? 'border-rot bg-white' : 'border-[rgba(22,22,24,.25)] bg-white'}`}>{agree && <Check size={13} strokeWidth={3} />}</span>
        <span>Ich akzeptiere die <button type="button" onClick={() => onOpen('agb')} className="font-semibold text-obsidian underline decoration-[rgba(22,22,24,.25)] underline-offset-2">AGB</button> und die <button type="button" onClick={() => onOpen('privacy')} className="font-semibold text-obsidian underline decoration-[rgba(22,22,24,.25)] underline-offset-2">Datenschutzerklärung</button> und bin mindestens 18 Jahre alt.</span>
      </label>
      {error && <p role="alert" className="mt-1.5 px-1 text-f12 font-medium text-rot">{error}</p>}
    </div>
  );
}
function AppleSheet({ open, onClose, onDone }) {
  const existing = useMemo(() => (open ? ds.appleAccount() : null), [open]);
  const [name, setName] = useState('');
  const [phase, setPhase] = useState('form');
  const [err, setErr] = useState(null); const [shake, setShake] = useState(0);
  const t = useRef(0);
  useEffect(() => { if (open) { setName(existing ? existing.name : ''); setPhase('form'); setErr(null); } return () => clearTimeout(t.current); }, [open, existing]);
  const go = () => {
    if (!existing && name.trim().length < 2) { setErr('Wie dürfen wir dich nennen?'); setShake((s) => s + 1); return; }
    setPhase('scan');
    t.current = setTimeout(async () => {
      try { const b = await ds.continueWithApple({ name: name.trim() }); setPhase('ok'); t.current = setTimeout(() => onDone(b), 650); }
      catch (e) { setPhase('form'); setErr(AUTH_ERR[e.code] || 'Das hat nicht geklappt. Bitte versuche es erneut.'); setShake((s) => s + 1); }
    }, 1100);
  };
  return (
    <Sheet open={open} onClose={onClose} size="auto" label="Mit Apple anmelden" header={
      <div className="flex items-center justify-between px-4 pb-1 pt-1">
        <span className="flex items-center gap-1.5 text-f16 font-semibold"><AppleLogo size={15} /> Mit Apple anmelden</span>
        <IconBtn label="Abbrechen" onClick={onClose} size={32} tone="soft"><X size={16} /></IconBtn>
      </div>
    }>
      <div className="flex flex-col items-center px-6 pb-2 pt-4 text-center">
        <AppIcon size={64} />
        <AnimatePresence mode="wait">
          {phase === 'form' ? (
            <motion.div key="f" className="w-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="mt-4 text-f16 font-semibold tracking-[-0.01em]">{existing ? `Weiter als ${existing.name || 'du'}?` : `Account für ${APP_NAME} mit deiner Apple-ID erstellen`}</p>
              {!existing && (
                <>
                  <Field className="mt-5 text-left" label="Vorname" value={name} onChange={(e) => { setName(e.target.value); setErr(null); }} error={err} shake={shake}
                    autoComplete="given-name" placeholder="Dein Vorname" maxLength={24} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} />
                  <div className="card mt-3 flex items-center gap-3 rounded-[16px] px-4 py-3 text-left">
                    <EyeOff size={17} className="text-graphit" />
                    <span className="flex-1"><span className="block text-f14 font-medium">E-Mail-Adresse verbergen</span><span className="text-f12 text-grau">Weiterleitung über eine private Relay-Adresse</span></span>
                    <Check size={17} className="bold text-gold" />
                  </div>
                </>
              )}
              <Press onClick={go} className="ink mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
                <AppleLogo size={16} color="#fff" /> {existing ? `Weiter als ${existing.name || 'du'}` : 'Fortfahren'}
              </Press>
            </motion.div>
          ) : (
            <motion.div key="s" className="flex flex-col items-center py-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.span className="relative flex h-[76px] w-[76px] items-center justify-center" animate={phase === 'scan' ? { scale: [1, 1.06, 1] } : { scale: 1 }} transition={{ duration: 0.9, repeat: phase === 'scan' ? Infinity : 0 }}>
                {phase === 'ok' ? <CircleCheck size={64} className="text-salbei" /> : <ScanFace size={64} className="text-gold" />}
              </motion.span>
              <p className="mt-3 text-f16 font-medium">{phase === 'ok' ? 'Fertig' : 'Face ID'}</p>
            </motion.div>
          )}
        </AnimatePresence>
        <p className="mt-4 text-f12 leading-snug text-grau">Simulierter Ablauf im Prototyp – in der App-Store-Version übernimmt das „Mit Apple anmelden“ von iOS.</p>
      </div>
    </Sheet>
  );
}

/** true, wenn die Person über einen persönlichen Link hier ist (Freundes-Pass, Club, Duell, offene Hälfte) */
const cameByInvite = () => {
  try { return /[?&](add|club|duel|haelfte)=[^&]{3,}/.test(location.search) || !!localStorage.getItem(DUEL_KEY) || linkCode.da(); } catch { return false; }
};
function AuthScreen({ onAuthed, restoring = false }) {
  const [needCode] = useState(() => REQUIRE_INVITE_CODE && !cameByInvite());
  const [view, setView] = useState('start');
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState({}); const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false); const [apple, setApple] = useState(false);
  const [agree, setAgree] = useState(false); const [code, setCode] = useState(''); const [legal, setLegal] = useState(null);
  const cardCtl = useShake(shake);
  const fail = (e) => { setErr(e); setShake((s) => s + 1); };
  /** Pflichtangaben vor jeder Registrierung (E-Mail oder Apple). Wer über einen Einladungslink kommt, braucht keinen Code. */
  const gate = () => {
    if (needCode && !INVITE_CODES.some((c) => c.toLowerCase() === code.trim().toLowerCase())) { fail({ invite: AUTH_ERR.invite }); return false; }
    if (!agree) { fail({ agb: AUTH_ERR.agb }); return false; }
    return true;
  };
  const startApple = async () => {
    if (!IS_NATIVE) return;
    SoundEngine.unlock();
    if (!gate()) return;
    if (!ds.cloud) { setApple(true); return; }
    setBusy(true);
    try { await ds.signInWithApple(); } catch (x) { setBusy(false); fail({ apple: AUTH_ERR[x.code] || AUTH_ERR.server }); }
  };
  const submit = async (e) => {
    e.preventDefault(); if (busy) return;
    const mail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { fail({ email: AUTH_ERR.email }); return; }
    if (view === 'register' && (pw.length < 8 || !/\d/.test(pw))) { fail({ pw: AUTH_ERR.password }); return; }
    if (view === 'login' && !pw) { fail({ pw: 'Bitte gib dein Passwort ein.' }); return; }
    if (view === 'register' && !gate()) return;
    setBusy(true);
    try {
      const b = view === 'register' ? await ds.register({ email: mail, password: pw }) : await ds.login({ email: mail, password: pw });
      if (b && b.uid) Analytics.identify(b.uid);
      Analytics.track(view === 'register' ? EV.SIGNUP_COMPLETED : EV.LOGIN_COMPLETED, { method: 'email' });
      onAuthed(b);
    } catch (x) {
      setBusy(false);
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
  const invite = needCode && (
    <Field className="mt-3" label="Einladungscode" value={code} autoCapitalize="characters" spellCheck={false} placeholder="Code eingeben"
      onChange={(e) => { setCode(e.target.value.slice(0, 32)); setErr({}); }} error={err.invite} />
  );
  return (
    <div className="ambient absolute inset-0 flex flex-col overflow-y-auto noscroll px-5" style={{ paddingTop: 'calc(var(--top) + 40px)', paddingBottom: 'calc(var(--bot) + 18px)' }}>
      <motion.div className="flex flex-col items-center text-center" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
        <AppIcon size={78} />
        <Wordmark height={22} className="mt-6" />
        <p className="serif mt-3 text-f28 leading-[1.08] text-graphit">{BRAND.TAGLINE_LINES.map((l, i) => <span key={i} className="block">{l}</span>)}</p>
      </motion.div>
      <div className="min-h-[24px] flex-1" />
      <motion.div layout animate={cardCtl} transition={{ layout: { duration: 0.45, ease: EASE } }} className="card rim rounded-[32px] p-5">
        <AnimatePresence mode="wait" initial={false}>
          {view === 'start' ? (
            <motion.div key="start" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <p className="text-center text-f16 font-medium leading-snug text-graphit">{BRAND.CLAIM}</p>
              <Press onClick={startApple} disabled={busy || restoring || !IS_NATIVE} aria-describedby={IS_NATIVE ? undefined : 'apple-ios'} className="mt-4 flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-obsidian text-f16 font-semibold text-white disabled:opacity-45 shadow-[0_10px_24px_-10px_rgba(22,22,24,.6)]">
                {busy || restoring ? <Loader2 size={18} className="spin" /> : <><AppleLogo size={17} color="#fff" /> Mit Apple fortfahren</>}
              </Press>
              {!IS_NATIVE && <p id="apple-ios" className="mt-1.5 text-center text-f12 font-medium text-grau">In der iOS-App verfügbar</p>}
              {err.apple && <p role="alert" className="mt-1.5 px-1 text-center text-f12 font-medium text-rot">{err.apple}</p>}
              <Press onClick={() => go('register')} className="card mt-3 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
                <Mail size={18} /> Mit E-Mail registrieren
              </Press>
              {invite}
              <AgreeRow agree={agree} setAgree={(v) => { setAgree(v); setErr({}); }} onOpen={setLegal} error={err.agb} />
              <button type="button" onClick={() => go('login')} className="tap mx-auto mt-3 block py-1 text-f14 text-grau">Bereits einen Account? <span className="font-semibold text-obsidian">Anmelden</span></button>
            </motion.div>
          ) : view === 'confirm' ? (
            <motion.div key="confirm" className="text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <span className="ink mx-auto flex h-12 w-12 items-center justify-center rounded-full"><Mail size={20} /></span>
              <p className="serif mt-3 text-f28 leading-[1.05]">Fast geschafft.</p>
              <p className="mt-2 text-f14 leading-relaxed text-grau">Wir haben dir einen Bestätigungslink an <b className="font-semibold text-obsidian">{email.trim()}</b> geschickt. Tippe darauf und melde dich danach hier an.</p>
              <Press onClick={() => go('login')} className="ink mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">Zur Anmeldung <ArrowRight size={18} /></Press>
            </motion.div>
          ) : (
            <motion.form key={view} onSubmit={submit} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <div className="mb-4 flex items-center gap-2">
                <IconBtn label="Zurück" onClick={() => go('start')} size={34} tone="soft"><ChevronLeft size={18} /></IconBtn>
                <h2 className="text-f20 font-semibold tracking-[-0.02em]">{view === 'register' ? 'Account erstellen' : 'Willkommen zurück'}</h2>
              </div>
              <Field label="E-Mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@beispiel.de"
                value={email} onChange={(e) => { setEmail(e.target.value); setErr({}); }} error={err.email} />
              {err.exists && <button type="button" onClick={() => go('login')} className="tap mt-1 px-1 text-f14 font-semibold text-gold">Stattdessen anmelden</button>}
              <Field className="mt-3" label="Passwort" type={show ? 'text' : 'password'} autoComplete={view === 'register' ? 'new-password' : 'current-password'} placeholder={view === 'register' ? 'Mindestens 8 Zeichen' : 'Dein Passwort'}
                value={pw} onChange={(e) => { setPw(e.target.value); setErr({}); }} error={err.pw} hint={view === 'register' ? 'Mindestens 8 Zeichen, davon eine Zahl.' : undefined}
                right={<button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Passwort verbergen' : 'Passwort anzeigen'} className="tap flex h-[40px] w-[40px] items-center justify-center rounded-full text-grau">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>} />
              {view === 'register' && invite}
              {view === 'register' && <AgreeRow agree={agree} setAgree={(v) => { setAgree(v); setErr({}); }} onOpen={setLegal} error={err.agb} />}
              <Press type="submit" disabled={busy} className="ink mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
                {busy ? <Loader2 size={18} className="spin" /> : view === 'register' ? 'Account erstellen' : 'Anmelden'}
              </Press>
              <button type="button" onClick={() => go(view === 'register' ? 'login' : 'register')} className="tap mx-auto mt-3.5 block py-1 text-f14 text-grau">
                {view === 'register' ? <>Bereits einen Account? <span className="font-semibold text-obsidian">Anmelden</span></> : <>Noch kein Account? <span className="font-semibold text-obsidian">Registrieren</span></>}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
      <p className="mt-4 px-4 text-center text-f12 leading-snug text-grau">{ds.cloud ? 'Konto, Profil und Chats werden verschlüsselt übertragen und geräteübergreifend synchronisiert.' : 'Demo-Modus: Deine Daten bleiben auf diesem Gerät.'}</p>
      <AppleSheet open={apple} onClose={() => setApple(false)} onDone={(b) => { setApple(false); onAuthed(b); }} />
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
    </div>
  );
}

const WIZ = [
  { t: 'Wer bist du?', s: 'Name, Alter und Stadt. Ein Foto kann warten.' },
  { t: 'Dein Sport.', s: 'Wähl alles aus, was du machst.' },
  { t: 'Zwei Sätze über dich.', s: 'Kuratierte Prompts – ehrlich schlägt perfekt.' },
  { t: 'Verbinde deinen Rhythmus.', s: 'Schritte, Distanz und Läufe aus Apple Health – mit oder ohne Smartwatch.' },
  { t: `Wie möchtest du ${APP_NAME} nutzen?`, s: 'Sichtbarkeit – du bestimmst, wer dich sieht.' },
];
function Wizard({ profile, setProfile, onFinish, onExit, notify }) {
  const { uid } = useApp() || {};
  const wStep = clamp(profile.step || 1, 1, 5);
  const step = wStep === 3 || wStep === 4 ? 5 : wStep; // Zero-Friction: Name/Stadt → Sport → Modus · Foto & Prompts kommen später
  const pos = [1, 2, 5].indexOf(step) + 1;
  const [uState, setUState] = useState('idle');
  const [dir, setDir] = useState(1);
  const [err, setErr] = useState({}); const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const body = useRef(null);
  const promptCtl = useShake(err.prompts ? shake : 0);
  const set = (patch) => { setProfile(patch); setErr({}); };
  const prompts = profile.prompts.length >= 2 ? profile.prompts : [{ q: PROMPTS[0].q, a: '' }, { q: PROMPTS[2].q, a: '' }];
  const go = (n) => {
    if (n > step) Analytics.track(EV.ONBOARDING_STEP_COMPLETED, { step });
    setDir(n > step ? 1 : -1); setProfile({ step: n }); setErr({}); if (body.current) body.current.scrollTop = 0;
  };
  const fail = (e) => { setErr(e); setShake((s) => s + 1); };
  const nextStep = async () => {
    if (step === 1) {
      const e = {};
      if (profile.name.trim().length < 2) e.name = 'Bitte gib deinen Vornamen ein.';
      if (!USERNAME_RE.test(profile.username || '')) e.username = 'Wähle deinen @Benutzernamen (3–20 Zeichen: a–z, 0–9, . und _).';
      else if (uState === 'taken') e.username = `@${profile.username} ist bereits vergeben.`;
      else if (uState === 'checking') e.username = 'Einen Moment – die Verfügbarkeit wird noch geprüft.';
      const age = Number(profile.age);
      if (!Number.isFinite(age) || age < 18 || age > 99) e.age = `${APP_NAME} ist ab 18 Jahren.`;
      if (profile.city.trim().length < 2) e.city = 'Wo trainierst du? Stadt eingeben oder Standort nutzen.';
      if (Object.keys(e).length) { fail(e); return; }
      if (!profile.coords) {
        setBusy(true);
        const c = await Geo.geocodeCity(profile.city.trim());
        setBusy(false);
        if (c) setProfile({ coords: { lat: c.lat, lng: c.lng } });
      }
      go(2); return;
    }
    if (step === 2) { if (!profile.sports.length) { fail({ sports: 'Wähle mindestens eine Sportart.' }); return; } go(5); return; }
    if (step === 3) {
      const e = {}; prompts.forEach((p, i) => { if (p.a.trim().length < 3) e[`p${i}`] = true; });
      if (Object.keys(e).length) { fail({ ...e, prompts: 'Beantworte beide Prompts mit ein paar Worten.' }); return; }
      setProfile({ prompts: prompts.map((p) => ({ q: p.q, a: p.a.trim() })) }); go(4); return;
    }
    if (step === 4) { go(5); return; }
    onFinish();
  };
  const W = WIZ[step - 1];
  const setPrompt = (i, v) => { const next = prompts.slice(); next[i] = v; set({ prompts: next }); };
  return (
    <div className="ambient absolute inset-0 flex flex-col">
      <div className="shrink-0 px-5" style={{ paddingTop: 'calc(var(--top) + 6px)' }}>
        <div className="flex h-[40px] items-center gap-2">
          {step > 1 ? <IconBtn label="Zurück" onClick={() => go(step === 5 ? 2 : step - 1)} size={36} tone="card"><ChevronLeft size={19} /></IconBtn>
            : <IconBtn label="Abmelden" onClick={onExit} size={36} tone="card"><X size={17} /></IconBtn>}
          <span className="tnum flex-1 text-f14 font-semibold text-grau">Schritt {pos} von 3</span>
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <span key={i} className="h-[4px] flex-1 overflow-hidden rounded-full bg-[rgba(22,22,24,.1)]">
              <motion.span className="block h-full w-full origin-left rounded-full bg-obsidian" initial={false} animate={{ scaleX: i <= pos ? 1 : 0 }} transition={{ duration: 0.5, ease: EASE }} />
            </span>
          ))}
        </div>
      </div>
      <div ref={body} className="noscroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-6">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div key={step} custom={dir} initial={{ opacity: 0, x: dir * 36 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -36 }} transition={{ duration: 0.26, ease: EASE }}>
            <h1 className="serif mt-6 text-f40 leading-[1.02]">{W.t}</h1>
            <p className="mb-6 mt-2 text-f14 leading-snug text-grau">{W.s}</p>
            {step === 1 && (
              <div className="flex flex-col gap-4">
                <Field label="Vorname" value={profile.name} onChange={(e) => set({ name: e.target.value.slice(0, 24) })} error={err.name} shake={err.name ? shake : 0} autoComplete="given-name" placeholder="Dein Vorname" />
                <UsernameField value={profile.username || ''} uid={uid} onChange={(v) => set({ username: v })} onStatus={setUState} error={err.username} shake={err.username ? shake : 0} />
                <Field label="Alter" type="number" inputMode="numeric" min={18} max={99} value={profile.age} onChange={(e) => set({ age: e.target.value.replace(/\D/g, '').slice(0, 2) })} error={err.age} shake={err.age ? shake : 0} placeholder="z. B. 29" />
                <CityField city={profile.city} error={err.city} shake={err.city ? shake : 0} notify={notify} onPick={(v) => set(v)} />
              </div>
            )}
            {step === 2 && (
              <div>
                <SportPace kurz p={profile} set={set} />
                {err.sports && <p role="alert" className="mt-3 px-1 text-f14 font-medium text-rot">{err.sports}</p>}
              </div>
            )}
            {step === 3 && (
              <motion.div className="flex flex-col gap-3" animate={promptCtl}>
                {prompts.map((p, i) => <PromptEditor key={i} idx={i} value={p} exclude={prompts[1 - i].q} error={err[`p${i}`]} onChange={(v) => setPrompt(i, v)} />)}
                {err.prompts && <p role="alert" className="px-1 text-f14 font-medium text-rot">{err.prompts}</p>}
              </motion.div>
            )}
            {step === 4 && <WatchHub bare value={profile.watch} onConnect={(w) => set({ watch: w })} />}
            {step === 5 && <ModePicker value={profile.mode} onChange={(m) => set({ mode: m })} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="relative z-[2] shrink-0 px-5 pt-2" style={{ paddingBottom: 'calc(max(env(safe-area-inset-bottom), var(--bot)) + 14px)' }}>
        <Press onClick={nextStep} disabled={busy} className="ink flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
          {busy ? <Loader2 size={18} className="spin" /> : step === 5 ? `${APP_NAME} starten` : <>Weiter <ArrowRight size={18} /></>}
        </Press>
        {step === 4 && !profile.watch && <p className="mt-2 text-center text-f12 text-grau">Kann jederzeit später verbunden werden</p>}
      </div>
    </div>
  );
}
const withNames = (ids = []) => ids.map((id) => FACES[id] || (byId(id) || {}).name).filter(Boolean);
const liveLabel = (s) => {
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
function EventPassSheet({ s, onClose }) {
  const { profile, saveToCalendar, notify } = useApp();
  const last = useRef(s); if (s) last.current = s; const p = s || last.current;
  return (
    <Sheet open={!!s} onClose={onClose} title="Event-Pass" subtitle="Beim Treffpunkt vorzeigen">
      {p && (
        <div className="px-5 pt-1">
          <GlassTiltCard className="rounded-[26px]">
          <motion.div initial={{ y: 24, rotateX: 8, opacity: 0 }} animate={{ y: 0, rotateX: 0, opacity: 1 }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }} style={{ transformPerspective: 900 }}
            className="overflow-hidden rounded-[26px] bg-white shadow-[0_1px_2px_rgba(22,22,24,.08),0_24px_50px_-20px_rgba(22,22,24,.35)]">
            <div className="relative overflow-hidden bg-obsidian px-5 pb-5 pt-4 text-white">
              <div aria-hidden className="absolute -right-10 -top-16 h-[180px] w-[180px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(223,217,205,.28), rgba(223,217,205,0) 70%)' }} />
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
              <span className="absolute inset-x-5 top-1/2 border-t-[1.5px] border-dashed border-[rgba(22,22,24,.14)]" />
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
        <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] bg-sand"><S.icon size={19} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-f16 font-semibold tracking-[-0.01em]">{s.title}</p>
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
function PlannedSheet({ open, onClose }) {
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
            <Press onClick={() => { onClose(); setTab('community'); }} className="ink mt-5 flex h-[46px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><MapIcon size={16} /> Runs entdecken</Press>
          </div>
        )}
        {past.length > 0 && <p className="mt-3 px-1 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Vergangen</p>}
        {past.map((s) => <SessionRow key={s.id} s={s} past />)}
      </div>
    </Sheet>
  );
}

/** Live Activity: kompakte Pille für die nächste bestätigte Session, klappt per Tap auf */
function LiveActivity({ s }) {
  const [open, setOpen] = useState(false);
  const now = useNow(30000);
  const S = SPORTS[s.sport] || SPORTS.run;
  const names = withNames(s.with);
  const running = s.start <= now;
  return (
    <motion.div layout initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ layout: { duration: 0.45, ease: EASE }, default: spring }}
      className="relative mx-4 mt-4 overflow-hidden bg-obsidian text-white shadow-[0_18px_36px_-18px_rgba(22,22,24,.7)]" style={{ borderRadius: 28 }}>
      <motion.button layout="position" type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2.5 py-2.5 pl-2.5 pr-3.5 text-left">
        <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-white/[0.12]"><S.icon size={16} /></span>
        <span className="min-w-0 flex-1 truncate text-f14 font-semibold">{liveLabel(s)}</span>
        <span className="flex shrink-0 items-center gap-1.5 text-f12 font-semibold text-sand"><LiveDot size={6} /> {running ? 'Läuft' : 'Bestätigt'}</span>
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
            <p className="mt-3 text-f14 font-semibold">{s.title}</p>
            <p className="mt-0.5 text-f12 text-white/60">{longWhen(s.start)}{s.pace ? ` · ${s.pace}` : ''}</p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-f12 text-white/60"><MapPin size={12} /> {s.place}{names.length ? ` · mit ${names.slice(0, 2).join(' & ')}` : ''}</p>
            <div className="mt-3.5"><EventActions s={s} dark /></div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ── Sport-Hub: Clubs, Races & Gyms in der Nähe (Supabase + OpenStreetMap) ───────────────── */
/** App-weiter Zustand: Clubs, eigene Mitgliedschaften/Anfragen, OSM-Fill, offenes ClubSheet */
function useClubHub({ uid, at, active, notify }) {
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
      if (c.cat === 'race' && c.date && c.date < today) return; // abgelaufene Races ausblenden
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

function ClubCard({ c, m, onOpen }) {
  const S = SPORTS[c.sport] || SPORTS.run;
  const where = [c.city, c.away != null ? fmtDist(c.away) : ''].filter(Boolean).join(' · ');
  const kind = c.source === 'auto' ? c.pace : c.cat === 'gym' ? S.short : CLUB_CATS[c.cat];
  return (
    <button type="button" onClick={onOpen} aria-label={`${c.name} öffnen`}
      className="tap relative h-[196px] w-[272px] shrink-0 snap-start overflow-hidden rounded-[28px] bg-linie text-left shadow-[0_14px_30px_-18px_rgba(22,22,24,.45)]">
      <Photo id={clubImg(c)} className="absolute inset-0" />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(22,22,24,.3) 0%,rgba(22,22,24,0) 36%,rgba(22,22,24,.82) 100%)' }} />
      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <span className="glass-ph flex h-[26px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-f12 font-semibold">
          {c.cat === 'race' && c.date ? <><Trophy size={12} /> {raceIn(c.date)}</> : <><S.icon size={12} /> {kind}</>}
        </span>
        <span className="glass-ph block h-[26px] max-w-[150px] truncate rounded-full px-2.5 text-f12 font-semibold leading-[26px]">{c.price}</span>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
        <div className="min-w-0 text-white">
          <p className="line-clamp-2 text-f16 font-semibold leading-[1.15]">{c.name}</p>
          <p className="mt-0.5 truncate text-f12 text-white/80">{where || 'In deiner Nähe'}</p>
          {c.schedule && <p className="truncate text-f12 text-white/65">{c.schedule}</p>}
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

const CLUB_FILTERS = [
  { id: 'all', label: 'Alle', test: () => true },
  { id: 'run', label: 'Run Clubs', test: (c) => c.cat === 'run_club' },
  { id: 'race', label: 'Races', test: (c) => c.cat === 'race' },
  { id: 'gym', label: 'HYROX & Gym', test: (c) => c.cat === 'gym' || c.sport === 'hybrid' },
  { id: 'private', label: 'Privat', test: (c) => c.priv || c.mode === 'request' },
];
const clubSport = (c, f) => !f || f === 'all' || f === 'terr' || (f === 'hyrox' ? c.sport === 'hybrid' || c.sport === 'strength' || c.cat === 'gym' : c.sport === f);
function ClubHub({ sport = 'all' }) {
  const { hub, profile } = useApp();
  const flt = CLUB_FILTERS[0]; // eine Filterleiste: der Sportfilter oben gilt auch für Clubs
  const list = useMemo(() => hub.all.filter((c) => flt.test(c) && clubSport(c, sport)).slice(0, 30), [hub.all, flt, sport]);
  return (
    <>
      <div className="mb-3 mt-9 flex items-end justify-between gap-3 px-5">
        <div className="min-w-0">
          <h2 className="text-f20 font-semibold tracking-[-0.022em]">Communities & Events</h2>
          <p className="mt-0.5 truncate text-f14 text-grau">Clubs, Races & Gyms nahe {profile.city || 'dir'}</p>
        </div>
        <Press scale={0.94} onClick={() => hub.setCreating(true)} aria-label="Club gründen" className="card flex h-[34px] shrink-0 items-center gap-1 rounded-full px-3.5 text-f14 font-semibold"><Plus size={15} /> Club</Press>
      </div>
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
  const text = `${c.name} auf ${APP_NAME} – komm mit!`;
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

function ClubSheet() {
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
  else if (isIn) primary = state(<Check size={18} className="bold" />, ext ? 'Du bist dabei' : 'Dabei', 'bg-sand text-salbei');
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
    <Sheet open={open} onClose={() => hub.open(null)} title={c.name} subtitle={sub} bodyClass="pb-[190px]"
      footer={(
        <div className="flex flex-col gap-2 px-4 pt-2">
          {gate && !owner && !isIn && <p className="flex items-center gap-2 rounded-[18px] bg-sand px-3.5 py-2.5 text-f14 text-graphit"><Lock size={14} className="shrink-0 text-grau" /><span><span className="font-semibold">Türsteher</span> · {gateLabel(gate)}</span></p>}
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
        {c.desc && <p className="mt-4 px-1 text-f14 leading-relaxed text-graphit">{c.desc}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <ClubFact icon={CalendarDays} label="Termin" value={c.schedule || '–'} sub={c.date ? raceIn(c.date) : ''} />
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
  <div className="flex items-center justify-between gap-3 border-b border-[rgba(22,22,24,.06)] px-4 py-3 last:border-b-0">
    <span className="min-w-0"><span className="block text-f16 font-semibold">{title}</span><span className="block text-f12 leading-snug text-grau">{sub}</span></span>
    <Switch on={on} onChange={onChange} label={title} disabled={disabled} />
  </div>
);
function CreateClubSheet() {
  const { hub, home, origin, notify, training: tr, profile } = useApp();
  const blank = () => ({ gate: null, cat: 'run_club', name: '', sport: 'run', schedule: '', date: '', place: '', pace: '', price: 'Kostenlos', perk: '', web: '', ig: '', desc: '', request: false, priv: false, external: false });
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
        schedule: (date ? new Date(date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : f.schedule.trim()).slice(0, 120), date,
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

function PeopleCard() {
  const { data, profile, requestFriend, peersVer } = useApp();
  const list = useMemo(() => [...PEERS.values()].filter((p) => p && p.candidate && !(data.friends || {})[p.id] && !(data.blocked || {})[p.id]).slice(0, 12), [data.friends, data.blocked, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length) return null;
  return (
    <>
      <SectionTitle>In deiner Nähe</SectionTitle>
      <div className="card rim mx-4 rounded-[28px] py-4">
        <div className="px-4">
          <p className="text-f16 font-semibold">Neue Leute</p>
          <p className="text-f12 text-grau">Echte {APP_NAME}-Mitglieder{profile.city ? ` · ${profile.city}` : ''}</p>
        </div>
        <div className="noscroll mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4">
          {list.map((p) => {
            const S = sportOf((p.sports || [])[0]);
            return (
              <div key={p.id} className="flex w-[64px] shrink-0 snap-start flex-col items-center">
                <div className="relative">
                  <span className="block rounded-full bg-[rgba(22,22,24,.08)] p-[2px]"><Avatar src={(p.photos || [])[0]} name={p.name} size={56} ring /></span>
                  <Press scale={0.85} onClick={() => requestFriend(p)} aria-label={`${p.name} als Freund:in hinzufügen`}
                    className="absolute -bottom-1 -right-1 flex h-[24px] w-[24px] items-center justify-center rounded-full border-2 border-white bg-obsidian text-white">
                    <Plus size={12} className="bold" />
                  </Press>
                </div>
                <p className="mt-2 max-w-full truncate text-f12 font-semibold">{firstName(p.name) || p.name}{p.age ? `, ${p.age}` : ''}</p>
                <p className="flex items-center gap-1 text-f12 text-grau"><S.icon size={10} /> {S.short}</p>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

/* ── Signature-Intro: 0,8 s Alabaster-Ruhe (1× pro App-Start, Tap überspringt). Marke & Claim ausschließlich aus brand.js ── */
const SPLASH_KEY = 'cadence.v2.splash';
const SPRING_EASE = [0.22, 1, 0.36, 1];
function BrandSplash() {
  const layer = useContext(LayerCtx); const reduce = useReducedMotion();
  const [on, setOn] = useState(() => { try { if (sessionStorage.getItem(SPLASH_KEY)) return false; sessionStorage.setItem(SPLASH_KEY, '1'); return true; } catch { return false; } });
  useEffect(() => { if (!on) return undefined; const t = setTimeout(() => setOn(false), reduce ? 500 : 800); return () => clearTimeout(t); }, [on, reduce]);
  if (!layer) return null;
  return createPortal(
    <AnimatePresence>
      {on && (
        <motion.div key="splash" role="presentation" onClick={() => setOn(false)} className="pointer-events-auto absolute inset-0 z-[140] flex items-center justify-center overflow-hidden"
          style={{ background: '#FBF9F4' }} initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: reduce ? 0.2 : 0.38, ease: SPRING_EASE } }}>
          <motion.span aria-hidden className="absolute h-[340px] w-[340px] rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(223,217,205,.55) 0%, rgba(234,223,200,.35) 42%, rgba(251,249,244,0) 70%)', willChange: 'transform, opacity' }}
            initial={{ scale: reduce ? 1 : 0.9, opacity: 0 }} animate={reduce ? { opacity: 0.8 } : { scale: [0.9, 1.04, 1], opacity: [0, 0.9, 0.75] }} transition={{ duration: 0.8, ease: SPRING_EASE }} />
          <div className="relative flex flex-col items-center">
            <motion.div initial={{ opacity: 0, y: reduce ? 0 : 10, scale: reduce ? 1 : 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: reduce ? 0.2 : 0.6, ease: SPRING_EASE }}>
              <Wordmark height={40} />
            </motion.div>
            <motion.p className="serif mt-4 max-w-[260px] text-center text-f20 leading-snug text-graphit" initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0.05 : 0.16, duration: reduce ? 0.2 : 0.55, ease: SPRING_EASE }}>
              {(BRAND.TAGLINE_LINES || [BRAND.TAGLINE]).map((l) => <span key={l} className="block">{l}</span>)}
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    layer,
  );
}

/* ── Community: leere Bereiche ruhig in EINER Karte bündeln ── */
function QuietCard({ rows }) {
  if (!rows.length) return null;
  return (
    <section data-torque="" className="card rim relative rounded-[24px] px-4 py-1" aria-label="Noch ruhig in deiner Nähe">
      {rows.map((r) => {
        const I = r.icon;
        return (
          <div key={r.k} className="flex items-center gap-3 border-t hair py-2.5 first:border-t-0">
            <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-sand text-salbei"><I size={15} /></span>
            <span className="min-w-0 flex-1 text-f14 leading-snug text-grau">{r.t}</span>
            <Press onClick={r.on} className="soft flex h-[32px] shrink-0 items-center gap-1 rounded-full px-3 text-f12 font-semibold"><Plus size={13} /> {r.b}</Press>
          </div>
        );
      })}
    </section>
  );
}

/* ── Matches gesperrt: Neugier statt Formular ── */
function MatchTeaser({ onOpen, count = 0 }) {
  const { profile } = useApp();
  const live = num0(count) > 0; const city = (profile.city || '').trim();
  return (
    <section data-noswipe="" className="relative mt-4 h-[460px] overflow-hidden rounded-[32px] bg-linie" aria-label="Matches freischalten">
      <div className="absolute -inset-5" style={{ filter: 'blur(8px) saturate(1.08)', transform: 'translateZ(0)' }}><Photo id={typeof window !== 'undefined' && window.CADENCE_LOCAL_IMAGES ? P.sunsetRun : `https://images.unsplash.com/photo-${P.sunsetRun}?auto=format&fit=crop&w=1400&q=82`} eager pos="50% 40%" className="absolute inset-0" /></div>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(251,249,244,.05) 25%, rgba(22,22,24,.35) 100%)' }} />
      <div className="absolute inset-x-4 bottom-4 rounded-[26px] border border-white/60 p-5" style={{ background: '#FBF9F4' }}>
        {live ? <span className="inline-flex items-center gap-1.5 rounded-full bg-linie px-2.5 py-1 text-f12 font-semibold uppercase tracking-[0.1em] text-salbei"><LiveDot size={6} /> {city || 'In deiner Nähe'} · Aktiv</span>
          : <span className="inline-flex items-center gap-1.5 rounded-full bg-champagner px-2.5 py-1 text-f12 font-semibold uppercase tracking-[0.1em] text-gold"><Leaf size={11} aria-hidden /> {city ? `${city} · ` : ''}Founding Beta</span>}
        <h2 className="mt-3 text-f28 font-bold leading-[1.08] tracking-[-0.03em] [text-wrap:balance]">{live ? 'Athlet:innen in deiner Nähe' : 'Sei von Anfang an dabei'}</h2>
        <p className="mt-1.5 text-f14 leading-snug text-graphit">{live ? '1 Foto + 2 kurze Antworten – in 30 Sek. freischalten.' : `Sichere dir deinen Platz unter den ersten Athlet:innen in ${city || 'deiner Stadt'}.`}</p>
        <Press onClick={onOpen} className="ink mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{live ? 'Jetzt freischalten' : 'Platz sichern'} <ArrowRight size={16} /></Press>
      </div>
    </section>
  );
}

function HomeTab() {
  const { upcoming } = useApp();
  return <TaktTab termin={upcoming ? <LiveActivity key={upcoming.id} s={upcoming} /> : null} />;
}

/* ────────────────────────────────────────────────────────────────────────────
   20 · TAB 2 — COMMUNITY: Leaflet-Karte (CARTO), Standort, Suche, Pins, Sessions erstellen
   ──────────────────────────────────────────────────────────────────────────── */
const BEARING_ADJ = { Norden: 'nördlich', Nordosten: 'nordöstlich', Osten: 'östlich', 'Südosten': 'südöstlich', 'Süden': 'südlich', 'Südwesten': 'südwestlich', Westen: 'westlich', Nordwesten: 'nordwestlich' };
const placeOf = (ev, origin) => ev.place || `Treffpunkt ${fmtDist(haversine(origin, ev))} ${BEARING_ADJ[bearingName(origin, ev)]}`;
const MAP_FILTERS = [
  { id: 'all', label: 'Alle' }, { id: 'run', label: 'Laufen', icon: Footprints }, { id: 'hyrox', label: 'HYROX / Kraft', icon: Dumbbell },
  { id: 'bike', label: 'Rad', icon: Bike }, { id: 'trail', label: 'Trail', icon: Mountain },
  ...(CLOUD ? [{ id: 'terr', label: 'Reviere', icon: Hexagon }] : []),
];
const NEARBY_KM = 15;
const matchFilter = (ev, f) => f === 'all' || (f === 'hyrox' ? ev.sport === 'hybrid' || ev.sport === 'strength' : ev.sport === f);

/* Stilisierte Ersatzkarte (Canvas-GridLayer), falls keine Kartenkacheln geladen werden können.
   Deterministisch in Weltkoordinaten (Zoom 16) – Straßenraster, Hauptstraßen, Parks und Flüsse. */
function drawStylizedTile(ctx, { x, y, z }, size, r) {
  const s = 2 ** (16 - z); const x0 = x * size * s, y0 = y * size * s, span = size * s;
  ctx.setTransform(r / s, 0, 0, r / s, (-x0 * r) / s, (-y0 * r) / s);
  ctx.fillStyle = '#F1EEE7'; ctx.fillRect(x0, y0, span, span);
  const CELL = 1400;
  const i0 = Math.floor(x0 / CELL) - 1, i1 = Math.floor((x0 + span) / CELL) + 1;
  const j0 = Math.floor(y0 / CELL) - 1, j1 = Math.floor((y0 + span) / CELL) + 1;
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      const rnd = mulberry32(hashStr(`${i}:${j}`)); const kind = rnd();
      const ox = i * CELL, oy = j * CELL;
      if (kind < 0.13) {
        ctx.fillStyle = '#DFD9CD'; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(ox + 80, oy + 80, CELL - 160, CELL - 160, 140); else ctx.rect(ox + 80, oy + 80, CELL - 160, CELL - 160);
        ctx.fill();
        if (z >= 14) { ctx.strokeStyle = '#F1EEE7'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ox + 140, oy + CELL * 0.7); ctx.bezierCurveTo(ox + CELL * 0.4, oy + CELL * 0.2, ox + CELL * 0.6, oy + CELL * 0.9, ox + CELL - 140, oy + CELL * 0.35); ctx.stroke(); }
        continue;
      }
      if (z < 13) continue;
      const ang = (rnd() - 0.5) * 0.9; const gap = 115 + Math.floor(rnd() * 60);
      ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, CELL, CELL); ctx.clip();
      ctx.translate(ox + CELL / 2, oy + CELL / 2); ctx.rotate(ang);
      if (z >= 15) {
        ctx.fillStyle = '#DFD9CD';
        for (let a = -CELL; a < CELL; a += gap) for (let b = -CELL; b < CELL; b += gap) {
          const h = hashStr(`${i}:${j}:${a}:${b}`) % 100; if (h < 18) continue;
          ctx.fillRect(a + 14, b + 14, gap - 28, gap - 28);
        }
      }
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(9, 0.9 * s); ctx.beginPath();
      for (let k = -CELL; k <= CELL; k += gap) { ctx.moveTo(-CELL, k); ctx.lineTo(CELL, k); ctx.moveTo(k, -CELL); ctx.lineTo(k, CELL); }
      ctx.stroke(); ctx.restore();
    }
  }
  const major = (w, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
    for (let i = i0; i <= i1; i++) { ctx.moveTo(i * CELL, y0 - 10); ctx.lineTo(i * CELL, y0 + span + 10); }
    for (let j = j0; j <= j1; j++) { ctx.moveTo(x0 - 10, j * CELL); ctx.lineTo(x0 + span + 10, j * CELL); }
    ctx.stroke();
  };
  major(Math.max(26, 2.6 * s), '#DFD9CD'); major(Math.max(18, 1.6 * s), '#FFFFFF');
  const P_RIV = 9000; const k0 = Math.floor(y0 / P_RIV) - 1, k1 = Math.floor((y0 + span) / P_RIV) + 1;
  ctx.strokeStyle = '#F1EEE7'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(170, 2.8 * s);
  for (let k = k0; k <= k1; k++) {
    if (hashStr(`r${k}`) % 3 === 0) continue;
    ctx.beginPath();
    for (let px = x0 - 400, n = 0; px <= x0 + span + 400; px += span / 28, n++) {
      const py = k * P_RIV + 4500 + 900 * Math.sin(px / 2600 + k * 1.7) + 320 * Math.sin(px / 870 + k);
      if (n === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}
function stylizedLayer(L) {
  const Layer = L.GridLayer.extend({
    createTile(coords) {
      const tile = document.createElement('canvas'); const size = this.getTileSize().x; const r = Math.min(2, window.devicePixelRatio || 1);
      tile.width = size * r; tile.height = size * r;
      try { drawStylizedTile(tile.getContext('2d'), coords, size, r); } catch { /* leere Kachel */ }
      return tile;
    },
  });
  return new Layer({ tileSize: 256, minZoom: 10, maxZoom: 19, keepBuffer: 2, updateWhenZooming: false });
}

/** Pin als React-Portal im Leaflet-Marker: Sport-Icon + Teilnehmerzahl; ausgewählt hebt er sich an */
function MarkerPin({ item, selected }) {
  if (item.kind === 'club') {
    const S = sportOf(item.sport);
    return (
      <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2">
        <div className="flex h-[28px] max-w-[150px] items-center gap-1 rounded-full border border-[rgba(22,22,24,.75)] bg-[rgba(251,249,244,.96)] pl-1 pr-2.5 text-f12 font-semibold text-obsidian shadow-[0_6px_14px_-6px_rgba(22,22,24,.35)]">
          <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full bg-obsidian text-white"><S.icon size={11} /></span>
          <span className="truncate">{item.title}</span>
        </div>
      </div>
    );
  }
  if (item.kind === 'spot') {
    return (
      <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2" title="Läufer-Spot">
        <div className="flex h-[26px] items-center gap-1 rounded-full border border-white bg-[rgba(241,238,231,.92)] px-2 text-f12 font-semibold text-salbei shadow-[0_6px_14px_-6px_rgba(22,22,24,.35)]">
          <Footprints size={11} /> {item.count}
        </div>
      </div>
    );
  }
  const S = SPORTS[item.sport] || SPORTS.run;
  return (
    <div className="absolute left-0 top-0" style={{ transform: 'translate(-50%, -100%)' }}>
      <motion.div className="flex flex-col items-center" style={{ transformOrigin: '50% 100%' }}
        initial={item.fresh ? { y: -40, opacity: 0 } : false} animate={{ y: selected ? -10 : 0, scale: selected ? 1.12 : 1, opacity: 1 }} transition={spring}>
        <span className={`pin flex h-[34px] items-center gap-1.5 rounded-full pl-[5px] pr-2.5 text-f12 font-semibold ${selected ? 'pin-sel' : ''}`}>
          <span className={`flex h-[24px] w-[24px] items-center justify-center rounded-full ${selected ? 'bg-white/[0.14]' : item.mine ? 'bg-obsidian text-white' : 'bg-sand'}`}><S.icon size={13} /></span>
          <span className="tnum">{item.going}</span>
          {item.joined && <Check size={12} className={`bold ${selected ? 'text-sand' : 'text-salbei'}`} />}
        </span>
        <svg width="12" height="7" viewBox="0 0 12 7" className="-mt-px" aria-hidden="true"><path d="M0 0h12L7.2 5.8a1.6 1.6 0 0 1-2.4 0Z" fill={selected ? C.ink : '#F1EEE7'} /></svg>
      </motion.div>
      <motion.span className="absolute left-1/2 top-full -ml-[7px] -mt-[3px] block h-[6px] w-[14px] rounded-[50%] bg-[rgba(22,22,24,.22)]" animate={{ scale: selected ? 1.5 : 1, opacity: selected ? 0.6 : 1 }} transition={spring} aria-hidden="true" />
    </div>
  );
}

const pinLabel = (it) => (it.kind === 'club' ? `${it.title}, ${CLUB_CATS[it.cat] || 'Club'} – Details öffnen` : `${it.title}, ${shortWhen(it.start)}, ${it.going} dabei${it.joined ? ', du bist dabei' : ''}`);
function LeafletMap({ home, user, approx, items, selectedId, onSelect, onMoveEnd, apiRef, onStatus, hexes }) {
  const box = useRef(null); const hexLayer = useRef(null);
  const mapRef = useRef(null); const LRef = useRef(null);
  const markers = useRef(new Map()); const userM = useRef(null);
  const [els, setEls] = useState(() => new Map());
  const [ready, setReady] = useState(false);
  const cb = useRef({}); cb.current = { onSelect, onMoveEnd, onStatus };
  // Clustering: nahe Pins verschmelzen beim Herauszoomen zu ruhigen Zahlen-Bubbles (Mitglieder werden nur ausgeblendet)
  const clusters = useRef([]);
  const itemsRef = useRef(items); itemsRef.current = items;
  const selRef = useRef(selectedId); selRef.current = selectedId;
  const recluster = useRef(() => {});
  recluster.current = () => {
    const L = LRef.current, map = mapRef.current; if (!L || !map) return;
    clusters.current.forEach((m) => map.removeLayer(m)); clusters.current = [];
    const z = map.getZoom(); const sel = selRef.current; const hidden = new Set();
    if (z < 15) {
      const pts = itemsRef.current.filter((it) => it.kind !== 'spot' && it.id !== sel && markers.current.has(it.id))
        .map((it) => ({ it, p: map.project([it.lat, it.lng], z) }))
        .sort((a, b) => Number(!!(b.it.mine || b.it.joined)) - Number(!!(a.it.mine || a.it.joined)));
      const R = 44;
      for (const a of pts) {
        if (hidden.has(a.it.id)) continue;
        const group = pts.filter((b) => !hidden.has(b.it.id) && Math.abs(b.p.x - a.p.x) < R && Math.abs(b.p.y - a.p.y) < R);
        if (group.length < 2) continue;
        group.forEach((g) => hidden.add(g.it.id));
        const n = group.length; const s = n < 10 ? 40 : n < 25 ? 46 : 52;
        const lat = group.reduce((t, g) => t + g.it.lat, 0) / n, lng = group.reduce((t, g) => t + g.it.lng, 0) / n;
        const m = L.marker([lat, lng], { icon: L.divIcon({ className: 'cad-marker', html: `<div class="cad-cluster" style="--s:${esc(s)}px">${esc(n)}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] }), keyboard: true, zIndexOffset: 300 });
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          map.flyToBounds(L.latLngBounds(group.map((g) => [g.it.lat, g.it.lng])), { maxZoom: Math.min(17, Math.max(15, z + 2)), duration: 0.7, paddingTopLeft: [30, 150], paddingBottomRight: [30, 210] });
        });
        m.addTo(map);
        const el = m.getElement(); if (el) el.setAttribute('aria-label', `${n} Sessions – zum Vergrößern tippen`);
        clusters.current.push(m);
      }
    }
    for (const [id, rec] of markers.current) {
      const el = rec.m.getElement(); if (el) el.classList.toggle('cad-hidden', hidden.has(id) || (rec.spot && z < 12.5));
    }
  };
  useEffect(() => {
    const pins = markers.current;
    let dead = false; let ro = null; let moveT = 0; let failT = 0; let raf = 0;
    loadLeaflet().then((L) => {
      if (dead || !box.current) return;
      LRef.current = L;
      const map = L.map(box.current, { preferCanvas: true, zoomControl: false, attributionControl: false, minZoom: 4, maxZoom: 19, zoomSnap: 0.5, worldCopyJump: true, fadeAnimation: false, zoomAnimation: true });
      mapRef.current = map;
      map.setView([home.lat, home.lng], 13);
      const attr = L.control.attribution({ prefix: false, position: 'topright' }).addTo(map);
      let fallbackOn = false;
      const fallback = () => {
        if (fallbackOn || dead) return; fallbackOn = true;
        map.eachLayer((l) => { if (l instanceof L.TileLayer) map.removeLayer(l); });
        box.current && box.current.classList.remove('soft-tiles');
        map.setMinZoom(10); if (map.getZoom() < 11) map.setZoom(12);
        stylizedLayer(L).addTo(map);
        attr.addAttribution('Stilisierte Karte · Kartenkacheln nicht erreichbar');
        cb.current.onStatus('stylized');
      };
      if (SANDBOXED) fallback();
      else {
        box.current.classList.add('soft-tiles');
        // OSM-Standardkacheln (kein API-Key). Retina: Kacheln eine Stufe feiner, maxNativeZoom hält Zoom 19 gefüllt.
        const tl = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19, maxNativeZoom: 19, detectRetina: true, keepBuffer: 4, updateWhenIdle: false, updateWhenZooming: false,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-Mitwirkende',
        });
        if (L.Browser.retina) { tl.options.maxZoom = 19; tl.options.maxNativeZoom = 18; }
        let loaded = 0, failed = 0;
        tl.on('tileload', () => { loaded++; if (loaded === 1) cb.current.onStatus('tiles'); });
        tl.on('tileerror', () => { failed++; if (!loaded && failed >= 4) fallback(); });
        tl.addTo(map);
        failT = setTimeout(() => { if (!loaded) fallback(); }, 6000);
      }
      map.on('click', () => cb.current.onSelect(null));
      map.on('zoomend', () => recluster.current());
      map.on('moveend', () => {
        clearTimeout(moveT);
        moveT = setTimeout(() => { const c = map.getCenter(); cb.current.onMoveEnd({ lat: c.lat, lng: ((c.lng + 540) % 360) - 180, zoom: map.getZoom() }); }, 280);
      });
      ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => map.invalidateSize({ pan: false })); });
      ro.observe(box.current);
      apiRef.current = {
        flyTo: (p, z = 14) => map.flyTo([p.lat, p.lng], Math.max(z, map.getMinZoom()), { duration: 0.9 }),
        center: () => { const c = map.getCenter(); return { lat: c.lat, lng: ((c.lng + 540) % 360) - 180 }; },
        invalidate: () => map.invalidateSize(true),
        reveal: (p) => {
          const pt = map.latLngToContainerPoint([p.lat, p.lng]); const size = map.getSize();
          const dy = pt.y > size.y - 330 || pt.y < 150 ? pt.y - size.y * 0.42 : 0;
          const dx = pt.x < 40 || pt.x > size.x - 40 ? pt.x - size.x / 2 : 0;
          if (dx || dy) map.panBy([dx, dy], { duration: 0.5 });
        },
      };
      setReady(true);
      if (!SANDBOXED || fallbackOn) cb.current.onStatus(fallbackOn ? 'stylized' : 'loading-tiles');
    }).catch(() => { if (!dead) cb.current.onStatus('error'); });
    return () => {
      dead = true; clearTimeout(moveT); clearTimeout(failT); cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
      pins.clear(); clusters.current = []; userM.current = null; apiRef.current = null; hexLayer.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Pins synchronisieren (nur hinzufügen/entfernen, was sich geändert hat)
  useEffect(() => {
    const L = LRef.current, map = mapRef.current; if (!ready || !L || !map) return;
    const want = new Map(items.map((it) => [it.id, it]));
    let changed = false;
    for (const [id, rec] of markers.current) if (!want.has(id)) { map.removeLayer(rec.m); markers.current.delete(id); changed = true; }
    for (const [id, it] of want) {
      const rec = markers.current.get(id);
      if (rec) {
        if (rec.lat !== it.lat || rec.lng !== it.lng) { rec.m.setLatLng([it.lat, it.lng]); rec.lat = it.lat; rec.lng = it.lng; }
        const el = it.kind !== 'spot' && rec.m.getElement(); if (el) el.setAttribute('aria-label', pinLabel(it));
        continue;
      }
      const spot = it.kind === 'spot';
      const m = L.marker([it.lat, it.lng], { icon: L.divIcon({ className: 'cad-marker', html: '', iconSize: [0, 0], iconAnchor: [0, 0] }), keyboard: !spot, zIndexOffset: spot ? -200 : 0 });
      m.on('click', (e) => { L.DomEvent.stopPropagation(e); cb.current.onSelect(spot ? null : id); });
      m.addTo(map);
      const el = m.getElement();
      if (el) { if (spot) el.setAttribute('aria-hidden', 'true'); else el.setAttribute('aria-label', pinLabel(it)); }
      markers.current.set(id, { m, lat: it.lat, lng: it.lng, spot });
      changed = true;
    }
    if (changed) setEls(new Map([...markers.current].map(([id, r]) => [id, r.m.getElement()])));
    recluster.current();
  }, [items, ready]);
  useEffect(() => {
    if (!ready) return undefined;
    recluster.current();
    const rec = selectedId && markers.current.get(selectedId);
    if (rec) rec.m.setZIndexOffset(1000);
    return () => { if (rec) rec.m.setZIndexOffset(0); };
  }, [selectedId, ready]);
  // Territorium: Hex-Reviere als ruhige Tinten-Flächen (Canvas-Renderer, nicht interaktiv)
  useEffect(() => {
    const L = LRef.current, map = mapRef.current; if (!ready || !L || !map) return;
    if (!hexLayer.current) hexLayer.current = L.layerGroup().addTo(map);
    const g = hexLayer.current; g.clearLayers();
    (Array.isArray(hexes) ? hexes : []).slice(0, 600).forEach((h) => {
      if (!h || !Number.isInteger(h.q) || !Number.isInteger(h.r)) return;
      const st = h.mine ? { color: '#161618', weight: 1.6, opacity: 0.75, fillColor: '#161618', fillOpacity: 0.2 }
        : h.friend ? { color: '#686C72', weight: 1.2, opacity: 0.55, fillColor: '#8E9298', fillOpacity: 0.14, dashArray: '4 4' }
          : { color: '#161618', weight: 1, opacity: 0.22, fillColor: '#161618', fillOpacity: 0.05 };
      L.polygon(hexPolygon(h.q, h.r), { ...st, interactive: false, smoothFactor: 0.5 }).addTo(g);
    });
  }, [hexes, ready]);
  // Blauer Standort-Punkt mit Puls-Halo
  useEffect(() => {
    const L = LRef.current, map = mapRef.current; if (!ready || !L || !map || !user) return;
    const icon = L.divIcon({ className: 'cad-marker', html: `${approx ? '' : '<span class="udot-halo halo"></span>'}<span class="udot" style="${approx ? 'opacity:.55' : ''}"></span>`, iconSize: [20, 20], iconAnchor: [10, 10] });
    if (!userM.current) userM.current = L.marker([user.lat, user.lng], { icon, interactive: false, keyboard: false, zIndexOffset: 600 }).addTo(map);
    else { userM.current.setLatLng([user.lat, user.lng]); userM.current.setIcon(icon); }
  }, [user, approx, ready]);
  const byId = useMemo(() => new Map(items.map((it) => [it.id, it])), [items]);
  return (
    <div className="absolute inset-0 isolate" style={{ '--map-t': 'calc(var(--top) + 100px)' }}>
      <div ref={box} className="absolute inset-0" role="application" aria-label="Karte mit Runs und Sessions in deiner Nähe" />
      {[...els].map(([id, el]) => { const it = byId.get(id); return it && el ? createPortal(<MarkerPin item={it} selected={id === selectedId} />, el, id) : null; })}
    </div>
  );
}

function PeopleStack({ ids, size = 28, max = 4 }) {
  const extra = Math.max(0, ids.length - max);
  return (
    <span className="flex items-center">
      <span className="flex -space-x-2">{ids.slice(0, max).map((id) => { const p = PEERS.get(id); return <Avatar key={id} src={p ? p.photos[0] : faceSrc(id)} name={p ? p.name : FACES[id] || ''} size={size} ring />; })}</span>
      {extra > 0 && <span className="tnum ml-1.5 text-f12 font-semibold text-grau">+{extra}</span>}
    </span>
  );
}

/** Vorschaukarte nach Tap auf einen Pin: Avatare, Pace-Gruppe, Coffee-Tag, 1-Tap „Dabei“ */
function PreviewCard({ ev, onClose, onOpen }) {
  const { joinEvent } = useApp();
  const S = SPORTS[ev.sport] || SPORTS.run;
  return (
    <motion.div className="card frost rim pointer-events-auto mx-3 rounded-[28px] p-3.5" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.4, ease: EASE }}
      drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(e, i) => { if (i.offset.y > 60) onClose(); }}>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 text-left">
        <span className="relative h-[58px] w-[58px] shrink-0 overflow-hidden rounded-[16px] bg-linie"><Photo id={ev.img} className="absolute inset-0" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-f12 font-semibold text-grau"><S.icon size={12} /> {S.label}{ev.mine && ' · Deine Session'}</span>
          <span className="block truncate text-f16 font-semibold tracking-[-0.015em]">{ev.title}</span>
          <span className="block truncate text-f12 text-grau">{shortWhen(ev.start)} · {fmtDist(ev.away)} entfernt</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-nebel" />
      </button>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-sand px-2.5 py-1 text-f12 font-semibold">{ev.pace}</span>
        <span className="rounded-full bg-sand px-2.5 py-1 text-f12 font-semibold">{ev.level}</span>
        {ev.coffee && <span className="flex items-center gap-1 rounded-full bg-sand px-2.5 py-1 text-f12 font-semibold text-gold">{ev.drink === 'matcha' ? <><Leaf size={12} /> Post-Run-Matcha</> : <><Coffee size={12} /> Post-Run-Coffee</>}</span>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2"><PeopleStack ids={ev.people} size={28} /><span className="tnum text-f12 text-grau">{ev.going}/{ev.max}</span></span>
        <Press data-ticket="Dabei" onClick={() => joinEvent(ev)} disabled={ev.joined} className={`flex h-[40px] shrink-0 items-center gap-1.5 rounded-full px-5 text-f14 font-semibold ${ev.joined ? 'bg-sand text-salbei' : 'ink'}`}>
          {ev.joined ? <><Check size={15} className="bold" /> Dabei</> : 'Dabei'}
        </Press>
      </div>
    </motion.div>
  );
}

/** Detailansicht eines Events (Sheet) mit Zusage und den drei Ökosystem-Aktionen */
function EventSheet({ ev, onClose }) {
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
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(22,22,24,0) 40%,rgba(22,22,24,.65))' }} />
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
        {e.coffee && <p className="mt-1.5 flex items-center gap-1.5 px-1 text-f14 text-gold">{e.drink === 'matcha' ? <Leaf size={13} /> : <Coffee size={13} />} Danach gemeinsam {e.drink === 'matcha' ? 'Matcha' : 'Kaffee'}</p>}
        <div className="mt-4 flex items-center justify-between px-1">
          <PeopleStack ids={e.people} size={32} max={5} />
          <span className="tnum text-f14 font-medium text-grau">{going} von {e.max} dabei</span>
        </div>
        <div className="mt-4">
          {joined ? (
            <div className="flex gap-2">
              <span className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-sand text-f16 font-semibold text-salbei"><CircleCheck size={18} /> {mine ? 'Du bist Host' : 'Du bist dabei'}</span>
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
                      <span className={`absolute -bottom-0.5 -right-0.5 flex h-[19px] w-[19px] items-center justify-center rounded-full border-2 border-white ${sent ? 'bg-salbei text-white' : 'bg-obsidian text-white'}`}>{sent ? <Check size={10} strokeWidth={3.5} /> : <Plus size={11} strokeWidth={3} />}</span>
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
function CreateEventSheet({ at, onClose, onCreate }) {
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
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return { i, label: i === 0 ? 'Heute' : i === 1 ? 'Morgen' : `${WD[d.getDay()]} ${d.getDate()}.` }; });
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

function EventListRow({ ev, onOpen }) {
  const { joinEvent } = useApp();
  const S = SPORTS[ev.sport] || SPORTS.run;
  return (
    <div data-torque="" className="card relative flex items-center gap-3 rounded-[24px] p-3">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="relative h-[64px] w-[64px] shrink-0 overflow-hidden rounded-[18px] bg-linie"><Photo id={ev.img} className="absolute inset-0" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-f12 font-semibold text-grau"><S.icon size={12} /> {shortWhen(ev.start)}</span>
          <span className="block truncate text-f16 font-semibold tracking-[-0.01em]">{ev.title}</span>
          <span className="block truncate text-f12 text-grau">{fmtDist(ev.away)} entfernt · {ev.pace}{ev.coffee ? (ev.drink === 'matcha' ? ' · Matcha' : ' · Coffee') : ''}</span>
        </span>
      </button>
      <Press data-ticket="Dabei" onClick={() => joinEvent(ev)} disabled={ev.joined} aria-label={ev.joined ? 'Zugesagt' : `Bei ${ev.title} dabei sein`}
        className={`flex h-[36px] shrink-0 items-center gap-1 rounded-full px-3.5 text-f14 font-semibold ${ev.joined ? 'bg-sand text-salbei' : 'ink'}`}>
        {ev.joined ? <Check size={14} className="bold" /> : 'Dabei'}
      </Press>
    </div>
  );
}

/** Von außen gesetzter Karten-Filter (z. B. Revier-Wache → Reviere-Ansicht) */
const mapIntent = { filter: null };
function CommunityTab({ active }) {
  const { profile, data, events: userEvents, saveUserEvent, joinEvent, openEvent, notify, origin, setOrigin, home, uid, setData, openFriends, friendReqs, refreshEvents, hub, openLive } = useApp();
  const [view, setView] = useState(() => (mapIntent.filter ? 'map' : 'list')); // Community zuerst: Clubs, Pact-Tipps, Sessions
  const [filter, setFilter] = useState(() => { const f = mapIntent.filter; mapIntent.filter = null; return f || 'all'; });
  useEffect(() => {
    const on = () => { if (mapIntent.filter) { setFilter(mapIntent.filter); mapIntent.filter = null; setView('map'); } };
    window.addEventListener('cad:map', on);
    return () => window.removeEventListener('cad:map', on);
  }, []);
  useEffect(() => { if (view !== 'map' && filter === 'terr') setFilter('all'); }, [view, filter]); // Reviere gibt es nur auf der Karte
  const [sel, setSel] = useState(null);
  const [status, setStatus] = useState('loading');
  const [areas, setAreas] = useState(() => [areaKey(origin.pos || home)]);
  const [draft, setDraft] = useState(false);
  const [createAt, setCreateAt] = useState(null);
  const [q, setQ] = useState(''); const [searchOpen, setSearchOpen] = useState(false);
  const [results, setResults] = useState(null); const [searching, setSearching] = useState(false);
  const [fresh, setFresh] = useState(null);
  const api = useRef(null);
  const areaCache = useRef(new Map());
  const pace = profile.pace || 330;
  const getArea = useCallback((key) => {
    const k = `${key}|${pace}|${dayKey()}`;
    if (!areaCache.current.has(k)) areaCache.current.set(k, genArea(key, pace));
    return areaCache.current.get(k);
  }, [pace]);
  // Standort einmalig anfragen; Fallback: Wohnort (nach spätestens 4 s)
  const locate = useCallback(async (fly) => {
    try {
      const pos = await Geo.locate(4000);
      setOrigin({ pos: { lat: pos.lat, lng: pos.lng }, approx: false });
      setAreas((a) => [...new Set([areaKey(pos), ...a])].slice(0, 8));
      if (api.current) api.current.flyTo(pos, 14);
      return true;
    } catch {
      setOrigin((o) => ({ ...o, approx: !o.pos || o.approx }));
      if (fly && api.current) { api.current.flyTo(home, 13); notify(`Kein Standortzugriff – zeige ${home.city || 'Wohnort'}`, MapPin); }
      return false;
    }
  }, [home, notify, setOrigin]);
  useEffect(() => { if (!origin.asked) { setOrigin((o) => ({ ...o, asked: true })); locate(false); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (active && api.current) requestAnimationFrame(() => api.current && api.current.invalidate()); if (!active) { setDraft(false); setSearchOpen(false); } }, [active]);
  // Cloud: echte Sessions aller Nutzer:innen beim Öffnen und jede Minute aktualisieren
  useEffect(() => {
    if (!active || !ds.cloud) return undefined;
    refreshEvents(); const t = setInterval(refreshEvents, 60000);
    return () => clearInterval(t);
  }, [active, refreshEvents]);
  const me = origin.pos || home;
  const all = useMemo(() => {
    const now = Date.now(); const seen = new Set(); const out = []; const gen = [];
    const joined = data.joined || {}; const blocked = data.blocked || {};
    const push = (ev) => {
      if (seen.has(ev.id) || ev.start + (ev.dur || 60) * 60000 < now || blocked[ev.host]) return;
      // keine doppelten Demo-Sessions (gleicher Titel) in direkter Nachbarschaft
      if (ev.generated && gen.some((g) => g.title === ev.title && haversine(g, ev) < 8)) return;
      seen.add(ev.id); if (ev.generated) gen.push(ev);
      const isJoined = !!joined[ev.id];
      out.push({ ...ev, away: haversine(me, ev), joined: isJoined, mine: ev.host === uid, going: (ev.going || 1) + (isJoined && ev.host !== uid ? 1 : 0), fresh: ev.id === fresh });
    };
    areas.forEach((k) => getArea(k).events.forEach(push));
    userEvents.forEach(push);
    return out;
  }, [areas, getArea, userEvents, data.joined, data.blocked, me, uid, fresh]);
  const spots = useMemo(() => areas.flatMap((k) => getArea(k).spots).map((s) => ({ ...s, kind: 'spot' })), [areas, getArea]);
  const shown = useMemo(() => all.filter((e) => matchFilter(e, filter)), [all, filter]);
  const hubAll = hub && Array.isArray(hub.all) ? hub.all : null;
  const clubPins = useMemo(() => (hubAll || []).filter((c) => c && Number.isFinite(c.lat) && Number.isFinite(c.lng) && haversine(me, c) <= 60).slice(0, 80)
    .map((c) => ({ id: `club:${c.id}`, kind: 'club', sport: c.sport, title: c.name, cat: c.cat, lat: c.lat, lng: c.lng })), [hubAll, me]);
  const items = useMemo(() => [...shown, ...(filter === 'all' || filter === 'run' ? spots : []), ...clubPins.filter((c) => filter === 'all' || (filter !== 'today' && matchFilter(c, filter)))], [shown, spots, filter, clubPins]);
  const [hexes, setHexes] = useState([]);
  const terrAt = me && Number.isFinite(me.lat) && Number.isFinite(me.lng) ? `${me.lat.toFixed(2)},${me.lng.toFixed(2)}` : '';
  useEffect(() => {
    if (!CLOUD || !uid || !active || !terrAt) return undefined;
    let off = false; let last = 0;
    const [la, ln] = terrAt.split(',').map(Number);
    const load = () => { if (Date.now() - last < 20000) return; last = Date.now(); ds.territoriesNear(la, ln, 8).then((l) => { if (!off && Array.isArray(l)) setHexes(l); }).catch(() => {}); };
    load();
    const again = () => { last = 0; load(); };
    window.addEventListener('cad:terr', again);
    return () => { off = true; window.removeEventListener('cad:terr', again); };
  }, [uid, active, terrAt]);
  const list = useMemo(() => shown.filter((e) => e.away <= NEARBY_KM).sort((a, b) => a.start - b.start || a.away - b.away), [shown]);
  const selEv = sel ? all.find((e) => e.id === sel) : null;
  useEffect(() => { if (sel && !shown.find((e) => e.id === sel)) setSel(null); }, [shown, sel]);
  const onMoveEnd = useCallback((c) => { if (c.zoom >= 11) setAreas((a) => (a.includes(areaKey(c)) ? a : [areaKey(c), ...a].slice(0, 8))); }, []);
  const select = useCallback((id) => {
    if (id && String(id).startsWith('club:')) { Haptics.tap(); if (hub) hub.open(String(id).slice(5)); return; }
    setSel(id); if (!id) return;
    Haptics.tap();
    const ev = all.find((e) => e.id === id); if (ev && api.current) api.current.reveal(ev);
  }, [all, hub]);
  const runSearch = async (e) => {
    e && e.preventDefault();
    const term = q.trim(); if (term.length < 2) return;
    // Eingebaute Städteliste trifft sofort; Nominatim ergänzt danach
    const exact = Geo.findCity(term);
    if (exact && norm(exact.name).startsWith(norm(term))) { goTo({ ...exact, detail: 'Schnellauswahl' }); return; }
    const offline = Geo.suggest(term);
    if (offline.length) setResults(offline);
    setSearching(true);
    const online = await Geo.search(term);
    setSearching(false);
    const merged = [...offline, ...(online || []).filter((r) => !offline.some((o) => norm(o.name) === norm(r.name)))];
    setResults(merged.length ? merged.slice(0, 6) : []);
  };
  const goTo = (r) => {
    setSearchOpen(false); setResults(null); setQ(r.name);
    setAreas((a) => [areaKey(r), ...a.filter((k) => k !== areaKey(r))].slice(0, 8));
    if (view !== 'map') setView('map');
    requestAnimationFrame(() => api.current && api.current.flyTo(r, 13.5));
  };
  const startCreate = () => { setSel(null); setView('map'); setDraft(true); Haptics.tap(); };
  const create = async (f) => {
    const at = createAt; setCreateAt(null); setDraft(false);
    const ev = {
      id: CLOUD ? uuid() : newId('e_'), host: uid, hostName: profile.name, hostPhoto: profile.photos[0] || null, sport: f.sport, title: f.title, lat: at.lat, lng: at.lng,
      start: f.start, dur: f.sport === 'bike' ? 120 : 60, pace: f.paceLabel, level: 'Alle Level', dist: f.dist, max: f.max, going: 1, coffee: f.coffee, drink: f.drink === 'matcha' ? 'matcha' : 'coffee',
      people: [], img: SPORT_IMG[f.sport] || SPORT_IMG.run, desc: `${f.title} – erstellt von ${firstName(profile.name)}. ${f.coffee ? `Danach gemeinsam ${f.drink === 'matcha' ? 'Matcha' : 'Kaffee'}.` : ''}`.trim(), place: f.place ? `Treffpunkt: ${f.place}` : '', createdAt: Date.now(),
    };
    const ok = await saveUserEvent(ev);
    if (!ok) return;
    setData((d) => ({ ...d, hosted: (d.hosted || 0) + 1 }));
    setFresh(ev.id);
    if (!matchFilter(ev, filter)) setFilter('all'); // z. B. „Heute“ aktiv, Session liegt in der Zukunft
    joinEvent({ ...ev, place: ev.place || placeOf(ev, me) }, { silent: true });
    fx.sync(); notify('Session ist live auf der Karte', MapPin);
    setTimeout(() => { setSel(ev.id); if (api.current) api.current.flyTo(ev, 15); }, 120);
  };
  const statusChip = status === 'stylized' ? 'Stilisierte Karte' : origin.approx ? `Ungefährer Standort · ${home.city || 'Wohnort'}` : null;
  return (
    <div className="absolute inset-0 overflow-hidden bg-sand">
      <div className={`absolute inset-0 transition-opacity duration-300 ${view === 'map' ? 'opacity-100' : 'pointer-events-none opacity-0'}`} aria-hidden={view !== 'map'}>
        <LeafletMap home={home} user={me} approx={!!origin.approx} items={items} selectedId={sel} onSelect={select} onMoveEnd={onMoveEnd} apiRef={api} onStatus={setStatus} hexes={hexes} />
        <AnimatePresence>
          {(status === 'loading' || status === 'loading-tiles') && (
            <motion.div key="sk" className="skel absolute inset-0 flex items-center justify-center" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }}>
              <span className="chrome relative z-[1] flex items-center gap-2 rounded-full px-4 py-2 text-f14 font-medium text-grau"><Loader2 size={15} className="spin" /> Karte wird geladen …</span>
            </motion.div>
          )}
        </AnimatePresence>
        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
            <MapIcon size={30} className="text-nebel" />
            <p className="mt-3 text-f16 font-semibold">Karte nicht verfügbar</p>
            <p className="mt-1 text-f14 text-grau">Ohne Internet kann die Karte nicht geladen werden. Alle Runs findest du in der Liste.</p>
            <Press onClick={() => setView('list')} className="ink mt-4 flex h-[42px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><List size={16} /> Zur Liste</Press>
          </div>
        )}
        <AnimatePresence>
          {draft && (
            <motion.div key="draft" className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="-mt-[46px] flex flex-col items-center" initial={{ y: -30 }} animate={{ y: 0 }} transition={spring}>
                <span className="ink flex h-[40px] items-center gap-1.5 rounded-full px-3.5 text-f14 font-semibold"><Plus size={15} /> Treffpunkt</span>
                <span className="h-[14px] w-[2px] rounded-full bg-obsidian" />
                <span className="h-[8px] w-[8px] rounded-full border-2 border-white bg-obsidian shadow" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {view === 'list' && (
        <div className="noscroll absolute inset-0 overflow-y-auto px-4" style={{ paddingTop: 'calc(var(--top) + 118px)', paddingBottom: 'calc(var(--bot) + 104px)' }}>
          <div className="-mx-4 mb-8"><ClubHub sport={filter} /></div>
          <div className="flex items-baseline justify-between px-1 pb-3">
            <h1 className="text-f28 font-bold tracking-[-0.03em]">In deiner Nähe</h1>
            <span className="tnum text-f14 text-grau">{list.length} Sessions · {NEARBY_KM} km</span>
          </div>
          <div className="flex flex-col gap-2.5">
            {list.map((ev) => <EventListRow key={ev.id} ev={ev} onOpen={() => openEvent(ev)} />)}
            <QuietCard rows={[
              !list.length && { k: 's', icon: CalendarPlus, t: `Keine Session in ${NEARBY_KM} km`, b: 'Erstellen', on: () => setCreateAt(me) },
            ].filter(Boolean)} />
          </div>
          <div className="-mx-4 mt-2"><PeopleCard /></div>
        </div>
      )}
      {/* Kopfbereich: Suche, Ansicht, Filter */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[20] px-3" style={{ paddingTop: 'calc(var(--top) + 4px)', ...(view === 'list' ? { background: '#FBF9F4', borderBottom: '1px solid rgba(22,22,24,.06)' } : {}) }}>
        <div className="flex items-center gap-2">
          <form onSubmit={runSearch} className="chrome rim searchbox pointer-events-auto flex h-[46px] flex-1 items-center gap-2 rounded-full pl-4 pr-1.5" role="search">
            <Search size={17} className="shrink-0 text-grau" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setResults(null); }} onFocus={() => setSearchOpen(true)} placeholder="Stadt oder Ort suchen"
              aria-label="Stadt oder Ort suchen" enterKeyHint="search" className="h-full min-w-0 flex-1 bg-transparent text-f16 outline-none" />
            {searchOpen && <button type="button" onClick={() => { setSearchOpen(false); setResults(null); }} className="tap shrink-0 px-2 text-f14 font-medium text-grau">Abbrechen</button>}
          </form>
          <IconBtn label={friendReqs ? `Freunde finden · ${friendReqs} neue Anfragen` : 'Freunde finden'} className="pointer-events-auto relative" size={46} onClick={() => openFriends()}>
            <UserPlus size={19} />
            {friendReqs > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-gold px-1 text-f12 font-bold text-white">{friendReqs}</span>}
          </IconBtn>
          <IconBtn label={view === 'map' ? 'Als Liste anzeigen' : 'Karte anzeigen'} className="pointer-events-auto" size={46} onClick={() => { setView((v) => (v === 'map' ? 'list' : 'map')); setSel(null); setDraft(false); }}>
            {view === 'map' ? <List size={19} /> : <MapIcon size={19} />}
          </IconBtn>
        </div>
        <AnimatePresence>
          {searchOpen && (
            <motion.div key="res" className="card pointer-events-auto mt-2 overflow-hidden rounded-[22px]" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25, ease: EASE }}>
              <button type="button" onClick={() => { setSearchOpen(false); locate(true); }} className="tap flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-gold text-white"><Navigation size={15} /></span>
                <span className="text-f16 font-medium">Mein Standort</span>
              </button>
              {(results || Geo.suggest(q)).map((r) => (
                <button key={`${r.name}${r.lat}`} type="button" onClick={() => goTo(r)} className="tap flex w-full items-center gap-3 border-t hair px-4 py-3 text-left">
                  <span className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-sand"><MapPin size={15} /></span>
                  <span className="min-w-0"><span className="block truncate text-f16 font-medium">{r.name}</span><span className="block truncate text-f12 text-grau">{r.detail}</span></span>
                </button>
              ))}
              {q.trim().length >= 2 && !results && (
                <button type="button" onClick={runSearch} className="tap flex w-full items-center gap-3 border-t hair px-4 py-3 text-left text-f14 font-medium text-gold">
                  {searching ? <Loader2 size={16} className="spin" /> : <Search size={16} />} „{q.trim()}“ suchen
                </button>
              )}
              {results && !results.length && <p className="border-t hair px-4 py-3 text-f14 text-grau">Kein Ort gefunden{SANDBOXED ? ' – in der Vorschau ist nur die Offline-Ortsliste verfügbar' : ''}.</p>}
            </motion.div>
          )}
        </AnimatePresence>
        {!searchOpen && (
          <div className="noscroll pointer-events-auto -mx-3 mt-2 flex gap-2 overflow-x-auto px-3 pb-2">
            {MAP_FILTERS.filter((f) => view === 'map' || f.id !== 'terr').map((f) => <Chip key={f.id} small active={filter === f.id} icon={f.id === 'terr' ? f.icon : undefined} onClick={() => setFilter(f.id)} className={filter === f.id ? '' : 'chrome'}>{f.label}</Chip>)}
          </div>
        )}
      </div>
      {/* Unterer Bereich: Status, Zentrieren, Vorschau / Erstellen */}
      {view === 'map' && (
        <div className="pointer-events-none absolute inset-x-0 z-[20]" style={{ bottom: 'calc(var(--bot) + 80px)' }}>
          <div className="mb-2.5 flex items-end justify-between px-3">
            <span className="min-w-0">{statusChip && !draft && <span className="chrome flex h-[30px] max-w-[230px] items-center gap-1.5 truncate rounded-full px-3 text-f12 font-medium text-grau"><Info size={13} className="shrink-0" /> <span className="truncate">{statusChip}</span></span>}</span>
            <span className="flex items-center gap-2">
              <IconBtn label="Auf meinen Standort zentrieren" className="pointer-events-auto" size={46} onClick={() => locate(true)}><LocateFixed size={19} /></IconBtn>
            </span>
          </div>
          <AnimatePresence mode="wait">
            {draft ? (
              <motion.div key="d" className="pointer-events-auto flex gap-2 px-3" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                <Press onClick={() => setDraft(false)} className="card flex h-[52px] items-center rounded-full px-5 text-f16 font-semibold">Abbrechen</Press>
                <Press onClick={() => setCreateAt(api.current ? api.current.center() : me)} className="ink flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Check size={17} className="bold" /> Treffpunkt hier</Press>
              </motion.div>
            ) : selEv ? (
              <PreviewCard key={`p${selEv.id}`} ev={selEv} onClose={() => setSel(null)} onOpen={() => openEvent(selEv)} />
            ) : filter === 'terr' ? (
              <TerritoryLegend key="t" hexes={hexes} />
            ) : (
              <motion.div key="c" className="flex justify-center" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                <Press onClick={startCreate} className="ink pointer-events-auto flex h-[48px] items-center gap-2 rounded-full px-5 text-f16 font-semibold"><Plus size={18} /> Session erstellen</Press>
              </motion.div>
            )}
          </AnimatePresence>
          {draft && <p className="mt-2 text-center text-f12 font-medium text-grau">Verschiebe die Karte, um den Treffpunkt zu wählen</p>}
        </div>
      )}
      <CreateEventSheet at={createAt} onClose={() => setCreateAt(null)} onCreate={create} />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   21 · NACHRICHTEN — Mini-Match-Leiste, Liste, iMessage-Chat mit Session-Vorschlägen
   ──────────────────────────────────────────────────────────────────────────── */
const lastMsg = (msgs) => (msgs && msgs.length ? msgs[msgs.length - 1] : null);
const msgPreview = (m, name) => {
  if (!m) return 'Ihr habt euch gematcht – sag Hallo!';
  if (m.type === 'proposal') return `${m.from === 'me' ? 'Du' : name}: Session · ${WD[new Date(m.session.start).getDay()]} ${timeStr(m.session.start)}`;
  if (m.type === 'system') return m.text;
  return `${m.from === 'me' ? 'Du: ' : ''}${m.text}`;
};
/** Chat-Partner:innen = Matches + angenommene Freundschaften (ohne Blockierte). */
const chatIds = (data) => {
  const ids = new Set(Object.keys(data.matches || {}));
  Object.entries(data.friends || {}).forEach(([id, f]) => { if (f.status === 'accepted') ids.add(id); });
  Object.keys(data.kontakte || {}).forEach((id) => ids.add(id));
  const bl = data.blocked || {};
  return [...ids].filter((id) => !bl[id] && byId(id));
};
const chatSince = (data, id) => ((data.matches || {})[id] || (data.friends || {})[id] || {}).at || 0;
const isUnread = (data, id) => { const m = lastMsg(data.chats[id]); return !!m && m.from !== 'me' && m.type !== 'system' && m.ts > ((data.reads || {})[id] || 0); };

function MatchBar({ ids, onOpen }) {
  return (
    <div className="noscroll flex gap-3.5 overflow-x-auto px-4 pb-1 pt-1">
      {ids.map((id) => {
        const p = byId(id);
        return (
          <button key={id} type="button" onClick={() => onOpen(id)} className="tap flex w-[52px] shrink-0 flex-col items-center gap-1.5" aria-label={`Chat mit ${p.name} starten`}>
            <span className="relative rounded-full p-[3px]" style={{ background: 'linear-gradient(160deg,rgba(255,255,255,.95),rgba(255,255,255,.5))', boxShadow: '0 6px 14px -6px rgba(22,22,24,.3), inset 0 0 0 .5px rgba(22,22,24,.06)' }}>
              <Avatar src={p.photos[0]} name={p.name} size={44} />
              {p.online && <span className="absolute bottom-[2px] right-[2px] h-[11px] w-[11px] rounded-full border-2 border-white bg-salbei" />}
            </span>
            <span className="w-full truncate text-center text-f12 font-medium">{p.name}</span>
          </button>
        );
      })}
    </div>
  );
}

function ProposalCard({ m, partner, onAccept }) {
  const s = m.session; const S = SPORTS[s.sport] || SPORTS.run;
  const mine = m.from === 'me'; const ok = m.status === 'accepted';
  const d = new Date(s.start);
  return (
    <div className={`w-[248px] overflow-hidden rounded-[22px] ${mine ? 'bg-obsidian text-white' : 'card'}`}>
      <div className="px-4 pb-3 pt-3.5">
        <span className={`flex items-center gap-1.5 text-f12 font-semibold uppercase tracking-[0.08em] ${mine ? 'text-white/55' : 'text-grau'}`}><S.icon size={12} /> Session-Vorschlag</span>
        <p className="serif mt-1 text-f28 leading-[1.02]">{WDL[d.getDay()]} · {timeStr(d)}</p>
        <p className={`mt-1 text-f14 font-medium ${mine ? 'text-white/85' : 'text-graphit'}`}>{s.title}</p>
        <p className={`mt-0.5 flex items-center gap-1 truncate text-f12 ${mine ? 'text-white/55' : 'text-grau'}`}><MapPin size={11} /> {s.place}</p>
      </div>
      <div className={`border-t px-3 py-2.5 ${mine ? 'border-white/10' : 'hair'}`}>
        {ok ? (
          <span className={`flex h-[36px] items-center justify-center gap-1.5 rounded-full text-f14 font-semibold ${mine ? 'bg-white/10 text-sand' : 'bg-sand text-salbei'}`}><CircleCheck size={15} /> Bestätigt</span>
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
function ChatView({ id, bodyRef, pact = false }) {
  const { data, profile, acceptProposal, typing, openPass, sessions } = useApp();
  const p = byId(id);
  const msgs = data.chats[id] || [];
  const c = compat(profile, p);
  const isTyping = !!typing[id];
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
        <Avatar src={p.photos[0]} name={p.name} size={64} />
        <p className="mt-2 flex items-center gap-1.5 text-f16 font-semibold">{p.name}{p.age ? `, ${p.age}` : ''}</p>
        <p className="text-f12 text-grau">{c.score} % Rhythmus-Match · {sharedLine(profile, p)}</p>
      </div>
      {!msgs.length && <ActionFirst id={id} p={p} autoPact={pact} />}
      {msgs.map((m, i) => {
        const dk = new Date(m.ts).toDateString();
        const sep = dk !== lastDay; lastDay = dk;
        const mine = m.from === 'me';
        const next = msgs[i + 1]; const tail = !next || next.from !== m.from;
        const session = m.type === 'proposal' && m.status === 'accepted' ? sessions.find((s) => s.ref === `${id}:${m.id}`) : null;
        return (
          <React.Fragment key={m.id}>
            {sep && <p className="my-3 text-center text-f12 font-medium text-grau">{dayDiff(m.ts) === 0 ? 'Heute' : dayDiff(m.ts) === -1 ? 'Gestern' : `${WDL[new Date(m.ts).getDay()]}, ${new Date(m.ts).getDate()}. ${MON[new Date(m.ts).getMonth()]}`} {timeStr(m.ts)}</p>}
            {m.type === 'system' ? (
              <p className="my-2 text-center text-f12 text-grau">{m.text}</p>
            ) : (
              <motion.div className={`flex ${mine ? 'justify-end' : 'justify-start'} ${tail ? 'mb-2' : 'mb-[3px]'}`} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.3, ease: EASE }}>
                {m.type === 'proposal' ? (
                  <div className="flex flex-col items-end gap-1.5" style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                    <ProposalCard m={m} partner={p} onAccept={() => acceptProposal(id, m.id)} />
                    {session && <button type="button" onClick={() => openPass(session)} className="tap flex items-center gap-1 px-2 text-f12 font-semibold text-gold"><Ticket size={13} /> Event-Pass öffnen</button>}
                  </div>
                ) : (
                  <span data-torque="" className={`relative max-w-[78%] whitespace-pre-wrap break-words px-3.5 py-2 text-f16 leading-[1.3] ${mine ? 'bg-obsidian text-white' : 'chrome text-obsidian'}`}
                    style={{ borderRadius: 20, borderBottomRightRadius: mine && tail ? 6 : 20, borderBottomLeftRadius: !mine && tail ? 6 : 20 }}>
                    {m.context && <span className={`mb-1 block border-l-2 pl-2 text-f12 ${mine ? 'border-white/30 text-white/65' : 'border-[rgba(22,22,24,.2)] text-grau'}`}>{m.context}</span>}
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
            <span className="chrome flex h-[34px] items-center gap-1 rounded-[18px] rounded-bl-[6px] px-3.5" aria-label={`${p.name} schreibt`}>
              <span className="dot1 h-[6px] w-[6px] rounded-full bg-nebel" /><span className="dot2 h-[6px] w-[6px] rounded-full bg-nebel" /><span className="dot3 h-[6px] w-[6px] rounded-full bg-nebel" />
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* Action-First: leere Match-Chats starten mit einem Plan statt mit „Hey, wie geht's?" */
const DRINKS = { coffee: { label: 'Coffee', de: 'Kaffee' }, matcha: { label: 'Matcha', de: 'Matcha' } };
const drinkOf = (t) => { const x = String(t || ''); return /matcha/i.test(x) ? 'matcha' : /kaffee|coffee/i.test(x) ? 'coffee' : /smoothie/i.test(x) ? 'smoothie' : /frühstück|croissant/i.test(x) ? 'breakfast' : /route/i.test(x) ? 'route' : null; };
const FILL = {
  coffee: { title: 'Kaffee', sub: 'Frisch gebrüht' },
  matcha: { title: 'Matcha', sub: 'Frisch aufgeschäumt', top: '#F1EEE7', bot: '#5E7158', foam: '#F1EEE7', straw: '#5E7158', ice: true },
  smoothie: { title: 'Smoothie', sub: 'Frisch gemixt', top: '#F1EEE7', bot: '#D70015', foam: '#F1EEE7', straw: '#D70015', ice: false },
  breakfast: { title: 'Frühstück', sub: 'Frisch aus dem Ofen' },
  route: { title: 'Route', sub: 'Gewinner:in wählt die Strecke' },
};
const sundayIdea = (drink) => ({ sport: 'run', title: `Sunday Run + ${(DRINKS[drink] || DRINKS.coffee).label}`, start: nextWeekday(0, 9, 30).getTime(), dur: 90, km: 6 });
const duelText = (name) => `Revier-Duell, ${name || 'du'}: Wer holt diese Woche mehr Zonen in unserem Viertel? Wer verliert, gibt Kaffee oder Matcha aus.`;
function DrinkToggle({ value, onChange, text = '', className = '' }) {
  return (
    <span role="radiogroup" aria-label="Danach: Kaffee oder Matcha" className={`flex shrink-0 rounded-full bg-sand p-[3px] ${className}`}>
      {['coffee', 'matcha'].map((k) => (
        <button key={k} type="button" role="radio" aria-checked={value === k}
          onClick={(e) => { e.stopPropagation(); if (value === k) return; onChange(k); Scenes.play({ type: 'drink', kind: k, text }); }}
          className={`tap h-[28px] rounded-full px-2.5 text-f12 font-semibold ${value === k ? 'bg-white text-obsidian shadow-[0_1px_3px_rgba(22,22,24,.12)]' : 'text-grau'}`}>{DRINKS[k].label}</button>
      ))}
    </span>
  );
}
function ActionFirst({ id, p, autoPact = false }) {
  const { sendText, proposeSession } = useApp();
  const [pact, setPact] = useState(false);
  const [drink, setDrink] = useState('coffee');
  useEffect(() => { if (autoPact) setPact(true); }, [autoPact]);
  const last = useRef(0);
  const once = (kind, fn) => () => { if (Date.now() - last.current < 800) return; last.current = Date.now(); Haptics.tap(); Analytics.track(EV.ICEBREAKER_TAPPED, { kind, drink }); fn(); };
  const name = firstName(p.name) || 'du';
  const D = DRINKS[drink];
  const row = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand text-obsidian';
  return (
    <div className="mb-4 px-1">
      <p className="text-center text-f12 font-semibold uppercase tracking-[0.12em] text-grau">Weniger schreiben. Mehr erleben.</p>
      <div className="mt-3 flex flex-col gap-2">
        <div className="card flex items-center gap-2 rounded-[22px] p-3.5">
          <Press scale={0.97} onClick={once('sunday_run', () => { proposeSession(id, sundayIdea(drink)); Scenes.play({ type: 'drink', kind: drink, text: `Sunday Run + ${D.label} vorgeschlagen` }); })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <span className={row}>{drink === 'matcha' ? <Leaf size={18} /> : <Coffee size={18} />}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-f14 font-semibold leading-snug">Sunday Run + {D.label}</span><span className="block truncate text-f12 text-grau">So · 9:30 · 6 km, danach {D.de}</span></span>
          </Press>
          <DrinkToggle value={drink} onChange={setDrink} text="Für den Sunday Run" />
        </div>
        {[[Sparkles, '7-Tage-Duo-Pact starten', '7 Tage gemeinsam durchziehen', once('duo_pact', () => setPact(true))],
          [Swords, 'Revier-Duell herausfordern', 'Wer holt diese Woche mehr Zonen?', once('revier_duel', () => sendText(id, duelText(name)))]].map(([I, t, sub, fn]) => (
          <Press key={t} scale={0.97} onClick={fn} className="card flex items-center gap-3 rounded-[22px] p-3.5 text-left">
            <span className={row}><I size={18} /></span>
            <span className="min-w-0 flex-1"><span className="block text-f14 font-semibold leading-snug">{t}</span><span className="block truncate text-f12 text-grau">{sub}</span></span>
            <ArrowRight size={16} className="shrink-0 text-nebel" />
          </Press>
        ))}
      </div>
      <PactSheet open={pact} onClose={() => setPact(false)} vs={p} />
    </div>
  );
}

/* ── Signature-Szenen: Pact besiegelt · Türsteher · Kaffee/Matcha-Füllung (tap to dismiss, reduced motion) ── */
const Scenes = (() => { const l = new Set(); return { play: (x) => l.forEach((f) => f(x)), on: (f) => { l.add(f); return () => { l.delete(f); }; } }; })();
let sceneSeq = 0;
function DrinkFill({ kind = 'coffee', size = 44 }) {
  const reduce = useReducedMotion(); const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const F = FILL[kind] || FILL.coffee;
  const T = reduce ? { duration: 0 } : { duration: 1.2, ease: EASE };
  const steam = (xs, y0) => xs.map((x, i) => (
    <motion.path key={x} d={`M${x} ${y0} c-3 -4 3 -6 0 -10 s3 -6 0 -9`} stroke="#DFD9CD" strokeWidth="1.4" strokeLinecap="round"
      initial={{ opacity: 0, y: 4 }} animate={reduce ? { opacity: 0.7, y: 0 } : { opacity: [0, 0.85, 0], y: [4, -5] }}
      transition={reduce ? { duration: 0 } : { delay: 0.8 + i * 0.28, duration: 1.3, repeat: Infinity, repeatDelay: 0.15 }} />
  ));
  const box = { width: size, height: size * 1.25, viewBox: '0 0 64 80', fill: 'none', 'aria-hidden': 'true', className: 'shrink-0' };
  if (kind === 'breakfast') return (
    <svg {...box}>
      <defs>
        <radialGradient id={`bw${uid}`}><stop offset="0" stopColor="#EADFC8" stopOpacity=".9" /><stop offset="1" stopColor="#EADFC8" stopOpacity="0" /></radialGradient>
        <linearGradient id={`bc${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#EADFC8" /><stop offset="1" stopColor="#8A6A2F" /></linearGradient>
      </defs>
      <motion.circle cx="32" cy="52" r="28" fill={`url(#bw${uid})`} initial={{ opacity: reduce ? 0.8 : 0 }} animate={{ opacity: 0.8 }} transition={{ delay: reduce ? 0 : 0.5, duration: reduce ? 0 : 0.8 }} />
      <ellipse cx="32" cy="64" rx="26" ry="7" fill="#F1EEE7" stroke="#DFD9CD" strokeWidth="1.4" />
      <motion.g initial={{ y: reduce ? 0 : -16, opacity: reduce ? 1 : 0 }} animate={{ y: 0, opacity: 1 }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }}>
        <path d="M11 56 C 15 40, 49 40, 53 56 C 47 51, 41 53, 32 59 C 23 53, 17 51, 11 56 Z" fill={`url(#bc${uid})`} stroke="#8A6A2F" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M23 46 L26.5 56 M32 43.5 V58 M41 46 L37.5 56" stroke="#8A6A2F" strokeOpacity=".55" strokeWidth="1.1" strokeLinecap="round" />
      </motion.g>
      {steam([26, 38], 38)}
    </svg>
  );
  if (kind === 'route') return (
    <svg {...box}>
      <rect x="6" y="10" width="52" height="62" rx="12" fill="#F1EEE7" />
      <path d="M6 44 H58 M30 10 V72" stroke="#DFD9CD" strokeWidth="1.2" />
      <circle cx="16" cy="62" r="3.2" fill="#161618" />
      <motion.path d="M16 62 C 24 48, 12 40, 28 34 S 46 30, 46 22" stroke="#161618" strokeWidth="2.2" strokeLinecap="round"
        initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={T} />
      <motion.path d="M46 6 c-4.4 0 -7.5 3.2 -7.5 7.3 c0 5.3 7.5 11.7 7.5 11.7 s7.5 -6.4 7.5 -11.7 c0 -4.1 -3.1 -7.3 -7.5 -7.3 z" fill="#5E7158"
        initial={{ y: reduce ? 0 : -10, opacity: reduce ? 1 : 0 }} animate={{ y: 0, opacity: 1 }} transition={reduce ? { duration: 0 } : { delay: 1.0, type: 'spring', stiffness: 420, damping: 18 }} />
      <circle cx="46" cy="13.3" r="2.4" fill="#FBF9F4" />
    </svg>
  );
  const glassy = kind === 'matcha' || kind === 'smoothie';
  const glass = 'M14 18 H50 L46 72 Q45.5 75 42.5 75 H21.5 Q18.5 75 18 72 Z';
  const cup = 'M11 32 H49 V58 Q49 72 35 72 H25 Q11 72 11 58 Z';
  return (
    <svg {...box}>
      <defs>
        <clipPath id={`dc${uid}`}><path d={glassy ? glass : cup} /></clipPath>
        <linearGradient id={`dg${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={glassy ? F.top : '#8A6A2F'} /><stop offset="1" stopColor={glassy ? F.bot : '#8A6A2F'} /></linearGradient>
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
              <motion.path d="M-8 38 q6 -3 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V42 H-8 Z" fill="#EADFC8"
                animate={reduce ? undefined : { x: [0, -12] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }} />
            </>
          )}
        </motion.g>
        {glassy && !reduce && <motion.path d="M0 80 L7 80 L17 12 L10 12 Z" fill="rgba(255,255,255,.4)" initial={{ x: -18, opacity: 0 }} animate={{ x: 54, opacity: [0, 1, 0] }} transition={{ delay: 1.0, duration: 0.9, ease: EASE }} />}
      </g>
      {glassy ? (
        <>
          <path d={glass} stroke="#8E9298" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M39 5 L34 44" stroke={F.straw} strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d={cup} stroke="#8E9298" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M49 40 h4 a7 7 0 0 1 0 14 h-4" stroke="#8E9298" strokeWidth="1.6" />
          <path d="M5 76 H55" stroke="#DFD9CD" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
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
function GateBarrier({ ok, reduce }) {
  const d = (v) => (reduce ? 0 : v);
  return (
    <motion.div className="relative h-[120px] w-[204px]" animate={ok || reduce ? undefined : { x: [0, -12, 11, -8, 6, -3, 0] }} transition={{ delay: 0.25, duration: 0.5, ease: 'easeOut' }}>
      {ok && <motion.span aria-hidden className="absolute left-1/2 top-1/2 -ml-[120px] -mt-[120px] h-[240px] w-[240px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(241,238,231,.6), rgba(223,217,205,0) 68%)' }}
        initial={{ opacity: 0, scale: reduce ? 1 : 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: d(0.55), duration: d(0.8), ease: EASE }} />}
      <span className="absolute bottom-[8px] left-[12px] right-[12px] h-[6px] rounded-full bg-[rgba(22,22,24,.10)]" />
      <span className="absolute bottom-[14px] left-[24px] h-[78px] w-[14px] rounded-[7px] bg-obsidian" />
      <span className="absolute bottom-[14px] right-[26px] h-[64px] w-[10px] rounded-[5px] bg-linie" />
      <motion.span className="absolute left-[31px] top-[34px] h-[12px] w-[152px] origin-left rounded-full" style={{ background: 'repeating-linear-gradient(90deg,#161618 0 16px,#FBF9F4 16px 30px)', boxShadow: '0 0 0 1.5px #161618' }}
        initial={{ rotate: 0 }} animate={{ rotate: ok ? -78 : 0 }} transition={{ delay: d(0.35), duration: d(0.9), ease: EASE }} />
      <span className="absolute left-[22px] top-[31px] h-[18px] w-[18px] rounded-full bg-obsidian ring-4 ring-papier" />
    </motion.div>
  );
}

function SceneHost() {
  const layer = useContext(LayerCtx); const reduce = useReducedMotion();
  const { openLive } = useApp();
  const [sc, setSc] = useState(null);
  useEffect(() => Scenes.on((x) => { sceneSeq += 1; setSc({ ...x, k: sceneSeq }); }), []);
  useEffect(() => {
    if (!sc) return undefined;
    const gate = sc.type === 'gate';
    const hz = setTimeout(() => {
      if (gate) { if (sc.ok) Haptics.success(); else Haptics.error(); } else if (sc.type === 'seal') Haptics.impact(); else Haptics.tap();
    }, reduce || sc.type === 'drink' ? 0 : gate ? (sc.ok ? 700 : 250) : sc.type === 'seal' ? 380 : 520);
    const dur = sc.type === 'drink' ? 1900 : sc.type === 'seal' ? 1950 : gate ? (sc.ok ? 1700 : 0) : 1850; // abgewiesen: bleibt stehen (CTA)
    const t = dur ? setTimeout(() => setSc(null), dur) : 0;
    return () => { clearTimeout(hz); clearTimeout(t); };
  }, [sc, reduce]);
  if (!layer) return null;
  const close = () => setSc(null);
  const d = (v) => (reduce ? 0 : v);
  const glass = { background: 'rgba(251,249,244,.96)' };
  return createPortal(
    <AnimatePresence>
      {sc && sc.type === 'drink' && (
        <motion.div key={sc.k} className="pointer-events-none absolute inset-x-0 z-[130] flex justify-center px-6" style={{ bottom: 'calc(var(--bot) + 96px)' }}
          initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
          <button type="button" onClick={close} aria-label="Schließen" className="chrome rim pointer-events-auto flex items-center gap-3.5 rounded-[26px] py-3 pl-3.5 pr-5 text-left">
            <DrinkFill kind={sc.kind} size={42} />
            <span className="min-w-0"><span className="block text-f16 font-semibold">{(FILL[sc.kind] || FILL.coffee).title}</span><span className="block max-w-[210px] truncate text-f12 text-grau">{sc.text || (FILL[sc.kind] || FILL.coffee).sub}</span></span>
          </button>
        </motion.div>
      )}
      {sc && sc.type === 'seal' && (
        <motion.div key={sc.k} role="status" aria-live="polite" onClick={close} className="pointer-events-auto absolute inset-0 z-[130] flex flex-col items-center justify-center px-8 text-center" style={glass}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          <div className="relative h-[132px] w-[132px]">
            <motion.span aria-hidden className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, rgba(241,238,231,.6), rgba(223,217,205,0) 70%)' }}
              initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1.5, opacity: 0.75 }} transition={{ delay: d(0.35), duration: d(0.9), ease: EASE }} />
            <motion.span className="absolute inset-[10px] flex items-center justify-center rounded-full bg-papier shadow-[0_24px_44px_-20px_rgba(22,22,24,.45),inset_0_0_0_1px_rgba(255,255,255,.9)]"
              initial={reduce ? false : { scale: 1.6, opacity: 0, rotate: -16 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 26, delay: 0.12 }}>
              <svg width="112" height="112" viewBox="0 0 112 112" className="absolute inset-0" aria-hidden="true">
                <motion.circle cx="56" cy="56" r="49" stroke="#F1EEE7" strokeWidth="2.2" fill="none" transform="rotate(-90 56 56)" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: d(0.3), duration: d(0.7), ease: EASE }} />
              </svg>
              <Signature size={36} className="text-salbei" />
            </motion.span>
          </div>
          <motion.p className="serif mt-7 text-f40 leading-none" initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(0.5), duration: 0.6, ease: EASE }}>Pact besiegelt</motion.p>
          <motion.p className="mt-2.5 text-f16 text-graphit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.65) }}>{sc.sub}</motion.p>
          {sc.who && <motion.p className="mt-1 text-f12 text-grau" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.75) }}>Startet, sobald {sc.who} gegenzeichnet</motion.p>}
        </motion.div>
      )}
      {sc && sc.type === 'gate' && (
        <motion.div key={sc.k} role={sc.ok ? 'status' : 'alertdialog'} aria-live="assertive" aria-label={sc.ok ? 'Zutritt gewährt' : 'Kein Zutritt'} onClick={close}
          className="pointer-events-auto absolute inset-0 z-[130] flex flex-col items-center justify-center px-8 text-center" style={glass}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          <GateBarrier ok={sc.ok} reduce={reduce} />
          <motion.p className={`mt-6 text-f12 font-semibold uppercase tracking-[0.14em] ${sc.ok ? 'text-salbei' : 'text-grau'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.3) }}>Türsteher · {sc.club}</motion.p>
          <motion.p className={`serif mt-2 leading-[1.08] ${sc.ok ? 'text-f40' : 'text-f28'}`} initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(sc.ok ? 0.6 : 0.45), duration: 0.6, ease: EASE }}>{sc.ok ? 'Zutritt gewährt' : sc.line}</motion.p>
          <motion.p className="mt-2 text-f16 text-graphit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.7) }}>{sc.ok ? (sc.ask ? 'Deine Anfrage geht jetzt an den Club' : 'Willkommen im Club') : sc.meta}</motion.p>
          {!sc.ok && (
            <motion.div className="mt-5 w-full max-w-[290px]" onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(0.8), duration: 0.5, ease: EASE }}>
              <div className="h-[8px] overflow-hidden rounded-full bg-[rgba(22,22,24,.08)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamp(num0(sc.progress), 0, 1) * 100)}>
                <motion.div className="h-full origin-left rounded-full bg-salbei" initial={{ scaleX: reduce ? clamp(num0(sc.progress), 0, 1) : 0 }} animate={{ scaleX: clamp(num0(sc.progress), 0, 1) }} transition={{ delay: d(0.95), duration: d(0.8), ease: EASE }} />
              </div>
              <p className="tnum mt-1.5 text-right text-f12 text-grau">{Math.round(clamp(num0(sc.progress), 0, 1) * 100)} % geschafft</p>
              <Press onClick={() => { close(); setTimeout(openLive, reduce ? 0 : 380); }} className="ink mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={16} /> Jetzt erlaufen</Press>
              <button type="button" onClick={close} className="tap mt-1 h-[40px] w-full text-f14 font-semibold text-grau">Später</button>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    layer,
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
    <div className="border-t hair bg-[rgba(251,249,244,.92)] px-3 pt-2">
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
          className="mb-[3px] flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[rgba(22,22,24,.07)] text-obsidian">
          <Plus size={20} />
        </motion.button>
        <div className="flex min-h-[44px] flex-1 items-end rounded-[22px] border border-[rgba(22,22,24,.1)] bg-white pl-3.5 pr-1 transition-colors focus-within:border-[rgba(22,22,24,.32)]">
          <textarea ref={ta} value={text} rows={1} onChange={(e) => setText(e.target.value.slice(0, 600))} placeholder={`Nachricht an ${p.name}`} aria-label="Nachricht"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            className="max-h-[110px] flex-1 resize-none bg-transparent py-[11px] text-f16 leading-[1.3] outline-none" />
          <Press scale={0.88} onClick={send} disabled={!text.trim()} aria-label="Senden"
            className={`mb-[4px] flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full transition-colors ${text.trim() ? 'bg-obsidian text-white' : 'bg-[rgba(22,22,24,.08)] text-grau'}`}>
            <ArrowUp size={18} className="bold" />
          </Press>
        </div>
      </div>
    </div>
  );
}

function MessagesSheet({ open, chatId, propose = false, pact = false, draft = '', onClose, onChat }) {
  const { data, profile, setTab, markRead, openFriends, openUserActions, friendReqs } = useApp();
  const body = useRef(null);
  const ids = useMemo(() => chatIds(data).sort((a, b) => {
    const la = lastMsg(data.chats[a]), lb = lastMsg(data.chats[b]);
    return (lb ? lb.ts : chatSince(data, b)) - (la ? la.ts : chatSince(data, a));
  }), [data]);
  const hasFriends = ids.some((x) => ((data.friends || {})[x] || {}).status === 'accepted');
  const last = useRef(chatId); if (open) last.current = chatId; const id = open ? chatId : last.current;
  useEffect(() => { if (open && id) markRead(id); }, [open, id, data.chats, markRead]);
  const p = id ? byId(id) : null;
  const dating = profile.mode === 'dating';
  return (
    <Sheet open={open} onClose={onClose} label={p ? `Chat mit ${p.name}` : 'Nachrichten'} bodyRef={body}
      header={p ? (
        <div className="flex items-center gap-2 px-3 pb-2">
          <IconBtn label="Zurück zu allen Nachrichten" onClick={() => onChat(null)} size={36} tone="soft"><ChevronLeft size={19} /></IconBtn>
          <Avatar src={p.photos[0]} name={p.name} size={36} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="flex items-center gap-1.5 truncate text-f16 font-semibold">{p.name}</p>
            <p className="flex items-center gap-1 truncate text-f12 text-grau">{p.online ? <><LiveDot size={6} still /> Aktiv</> : p.dist != null ? `${fmtDist(p.dist)} entfernt` : p.username ? `@${p.username}` : p.city}</p>
          </div>
          <IconBtn label={`Optionen für ${p.name}`} onClick={() => openUserActions(p)} size={34} tone="soft"><Ellipsis size={18} /></IconBtn>
          <IconBtn label="Schließen" onClick={onClose} size={34} tone="soft"><X size={17} /></IconBtn>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-4 pb-2">
          <h2 className="flex-1 text-f28 font-bold tracking-[-0.03em]">Nachrichten</h2>
          <IconBtn label={friendReqs ? `Freunde finden · ${friendReqs} neue Anfragen` : 'Freunde finden'} onClick={() => openFriends()} size={34} tone="soft" className="relative">
            <UserPlus size={17} />
            {friendReqs > 0 && <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-gold px-1 text-f12 font-bold text-white">{friendReqs}</span>}
          </IconBtn>
          <IconBtn label="Schließen" onClick={onClose} size={34} tone="soft"><X size={17} /></IconBtn>
        </div>
      )}
      footer={p ? <Composer id={id} initialTray={propose} draft={draft} /> : undefined}>
      <AnimatePresence mode="popLayout" initial={false}>
        {p ? (
          <motion.div key={`c-${id}`} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} transition={{ duration: 0.36, ease: EASE }}>
            <ChatView id={id} bodyRef={body} pact={pact} />
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} transition={{ duration: 0.36, ease: EASE }}>
            {ids.length ? (
              <>
                <p className="px-4 pb-2 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">{dating ? 'Matches' : 'Trainingspartner'}{hasFriends ? ' & Freund:innen' : ''}</p>
                <MatchBar ids={ids} onOpen={onChat} />
                <div className="mt-3 px-2">
                  {ids.map((cid) => {
                    const q = byId(cid); const m = lastMsg(data.chats[cid]); const un = isUnread(data, cid);
                    return (
                      <button key={cid} type="button" onClick={() => onChat(cid)} className="tap flex w-full items-center gap-3 rounded-[20px] px-2 py-2.5 text-left">
                        <Avatar src={q.photos[0]} name={q.name} size={52} />
                        <div className="min-w-0 flex-1 border-b hair pb-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className={`truncate text-f16 ${un ? 'font-bold' : 'font-semibold'}`}>{q.name}</span>
                            <span className="shrink-0 text-f12 text-grau">{chatTime(m ? m.ts : chatSince(data, cid))}</span>
                          </div>
                          <p className={`mt-0.5 line-clamp-2 text-f14 leading-snug ${un ? 'font-medium text-obsidian' : 'text-grau'}`}>{msgPreview(m, q.name)}</p>
                        </div>
                        {un && <span className="h-[10px] w-[10px] shrink-0 rounded-full bg-gold" aria-label="Ungelesen" />}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="mx-4 mt-6 flex flex-col items-center rounded-[28px] px-6 py-10 text-center card">
                <ChatGlyph size={34} className="text-nebel" />
                <p className="serif mt-3 text-f28 leading-[1.05]">Noch keine Matches.</p>
                <p className="mt-2 text-f14 text-grau">Sobald jemand deinen Rhythmus teilt, könnt ihr hier schreiben und Sessions planen.</p>
                <Press onClick={() => { onClose(); setTab('matches'); }} className="ink mt-5 flex h-[46px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><MetroIcon size={17} /> Profile entdecken</Press>
                <Press onClick={() => openFriends()} className="card mt-2.5 flex h-[44px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><UserPlus size={16} /> Freunde per @Name finden</Press>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   22 · TAB 3 — MATCHES: 4 kuratierte Profile pro Tag, Filter, Rhythmus-Match, Match-Moment
   ──────────────────────────────────────────────────────────────────────────── */
const DEFAULT_FILTERS = { radius: 10, sport: 'all', pace: [210, 480] };
/** Ende der letzten eigenen Aktivität (ms) – Basis für Afterglow & 48-h-Hinweis */
function lastActivityEnd(acts) {
  return (acts || []).reduce((m, a) => { const st = +(a && a.start); if (!Number.isFinite(st)) return m; const e = st + Math.max(0, num0(a.min)) * 60000; return e > m ? e : m; }, 0);
}

/** Sweat-Rank: echte Aktivität (48 h) + Athlete-Index + Pace-Match. Kein Pay-to-Win, kein Boost-Kauf. */
function sweatOf(p, c, now = Date.now()) {
  const at = num0(p.activeAt); const age = at > 0 ? now - at : Infinity;
  const live = age >= 0 && age < 30 * 60000; const fresh = age >= 0 && age < 48 * 3600000;
  const km = Math.max(0, p.weekKm != null ? num0(p.weekKm) : num0(parseFloat(String(p.weekly || '').replace(',', '.'))));
  const score = (live ? 15 : 0) + (fresh ? (km > 0 ? 35 : 10) : 0) + Math.min(20, km) + num0(c) * 0.3;
  return { score: Number.isFinite(score) ? score : 0, live, fresh, km };
}
function SweatRow({ p, me, now }) {
  const c = compat(me, p).score; const s = sweatOf(p, c, now);
  const chip = 'flex h-[30px] shrink-0 items-center gap-1 rounded-full px-3 text-f12 font-semibold';
  return (
    <div className="mb-4 flex max-h-[30px] flex-wrap gap-1.5 overflow-hidden" aria-label="Sweat-Rank">
      {s.live && <span className={`${chip} bg-linie text-salbei`}><Zap size={13} /> Live-Energie</span>}
      {s.fresh && !s.live && <span className={`${chip} bg-linie text-salbei`}>Aktiv in 48 h</span>}
      {s.km > 0 && <span className={`${chip} tnum bg-sand text-grau`}>{de(s.km)} km/W</span>}
      <span className={`${chip} tnum bg-sand text-grau`}>{num0(c)} % Match</span>
    </div>
  );
}

function dailyProfiles(profile, data, now = Date.now()) {
  const key = dayKey(now);
  const f = { ...DEFAULT_FILTERS, ...(data.filters || {}) };
  const likes = data.likes || {}, passes = data.passes || {}, matches = data.matches || {}, blocked = data.blocked || {};
  // Cloud: echte Profile aus Supabase · Demo-Modus: kuratierte Demo-Community
  const base = CLOUD ? [...PEERS.values()].filter((p) => p.candidate) : POOL;
  const pool = base.filter((p) => !blocked[p.id] && Array.isArray(p.photos) && p.photos.some(Boolean)) // Matching nur mit mind. 1 Profilfoto
    .filter((p) => (profile.mode === 'dating' ? p.dating : true)) // Dating-Modus: nur Menschen, die selbst daten
    .filter((p) => { const m = matches[p.id]; return !m || (m.day === key && m.via !== 'seed'); })
    .filter((p) => { const l = likes[p.id]; return !l || l.day === key; })
    .filter((p) => { const s = passes[p.id]; return !s || s.day === key || now - s.at > 3 * 86400000; });
  const fits = pool.filter((p) => p.dist <= f.radius && (f.sport === 'all' || p.sports.includes(f.sport)) && p.pace >= f.pace[0] && p.pace <= f.pace[1])
    .map((p) => { const c = compat(profile, p).score; return { p, c, s: sweatOf(p, c, now).score }; })
    .sort((a, b) => b.s - a.s || b.c - a.c || num0(a.p.dist) - num0(b.p.dist)).map((x) => x.p); // Sweat-Rank statt Pay-to-Win
  let todays = fits.slice(0, 4);
  const mutual = fits.find((p) => p.pulseYou) || fits.find((p) => p.likesYou); // Puls zuerst
  if (mutual && !todays.includes(mutual)) todays = [todays[0], mutual, ...todays.slice(1, 3)].filter(Boolean);
  const done = (p) => (likes[p.id] && likes[p.id].day === key) || (passes[p.id] && passes[p.id].day === key);
  return { todays, remaining: todays.filter((p) => !done(p)), total: fits.length, filters: f };
}

function LikeButton({ onClick, label }) {
  return (
    <Press scale={0.86} onClick={onClick} aria-label={label} title={label}
      className="chrome rim absolute bottom-3.5 right-3.5 z-[2] flex h-[46px] w-[46px] items-center justify-center rounded-full text-obsidian">
      <Heart size={20} />
    </Press>
  );
}
function PromptCard({ p, onLike }) {
  return (
    <div className="card rim relative rounded-[28px] px-5 pb-6 pt-5">
      <p className="pr-12 text-f14 font-medium text-grau">{p.q}</p>
      <p className="serif mt-2 pr-10 text-f28 leading-[1.08]">{p.a}</p>
      {onLike && <LikeButton onClick={onLike} label="Diesen Prompt liken" />}
    </div>
  );
}
/** fit: Höhe aus dem Größen-Container (Matches-Scroller), damit das Titelbild nie unter den Aktionsbuttons endet */
function PhotoBlock({ id, onLike, children, tall = false, fit = false, pos = '50% 30%', name }) {
  return (
    <div className={`relative overflow-hidden rounded-[30px] bg-linie shadow-[0_18px_36px_-24px_rgba(22,22,24,.5)] ${fit ? '' : tall ? 'aspect-[4/5]' : 'aspect-[5/6]'}`}
      style={fit ? { height: 'min(125cqw, max(300px, calc(100cqh - 46px)))' } : undefined}>
      {id ? <Photo id={id} className="absolute inset-0" pos={pos} /> : (
        <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'linear-gradient(150deg,#DFD9CD,#DFD9CD)' }}><span className="serif text-f40 text-grau/70">{initials(name)}</span></div>
      )}
      {children}
      {onLike && <LikeButton onClick={onLike} label="Dieses Foto liken" />}
    </div>
  );
}
/** Hinge-artiger Profil-Flow: Fotos, Prompts, verifizierte Daten */
function ProfileFlow({ p, me, mode, onLike, onMore, preview = false, fit = false }) {
  const prompts = p.prompts.filter((x) => mode === 'dating' || !(x.dating || isDatingQ(x.q)));
  const c = preview ? null : compat(me, p);
  const shared = p.sports.filter((s) => (me.sports || []).includes(s));
  const like = (item) => (onLike ? () => onLike(item) : undefined);
  const blocks = [
    <PhotoBlock key="h" id={p.photos[0]} name={p.name} tall fit={fit} onLike={like({ kind: 'photo', id: p.photos[0] })}>
      <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(22,22,24,0) 45%,rgba(22,22,24,.75) 100%)' }} />
      {c && <span className="absolute left-3.5 top-3.5 flex h-[30px] items-center gap-1.5 rounded-full bg-white/95 px-3 text-f12 font-semibold shadow-[0_6px_16px_-8px_rgba(22,22,24,.5)]"><Activity size={13} /> {c.score} % Rhythmus-Match</span>}
      {onMore && <button type="button" onClick={onMore} aria-label={`Optionen für ${p.name}: melden oder blockieren`} className="glass-ph tap absolute right-3.5 top-3.5 z-[2] flex h-[32px] w-[32px] items-center justify-center rounded-full"><Ellipsis size={18} /></button>}
      <div className="glass-ph absolute bottom-3.5 left-3.5 right-[70px] rounded-[22px] px-3.5 py-3">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-f28 font-semibold leading-none tracking-[-0.02em]">{p.name}{p.age ? `, ${p.age}` : ''}</span>
          
        </div>
        <p className="mt-1 truncate text-f14 text-white/80">{p.label}{p.dist != null ? ` · ${fmtDist(p.dist)} entfernt` : p.city ? ` · ${p.city}` : ''}</p>
        {c && <p className="mt-1.5 flex items-center gap-1.5 text-f12 font-medium"><Activity size={12} className="shrink-0" /><span className="truncate">{sharedLine(me, p)}</span></p>}
      </div>
    </PhotoBlock>,
  ];
  if (prompts[0]) blocks.push(<PromptCard key="p0" p={prompts[0]} onLike={like({ kind: 'prompt', p: prompts[0] })} />);
  blocks.push(
    <div key="st" className="card rim rounded-[26px] px-4 py-3.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-f12 font-semibold text-grau"><Activity size={14} /> {p.watch === null ? 'Selbst angegeben' : 'Aus Apple Health gelesen'}</span>
        <span className="text-f12 text-grau">letzte 4 Wochen</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[['Woche', p.weekly], ['Ø-Pace', `${paceStr(p.pace)} /km`], ['Ziel', p.goal]].map(([k, v]) => (
          <div key={k} className="min-w-0"><span className="block text-f12 text-grau">{k}</span><span className="tnum block text-f14 font-semibold leading-tight [overflow-wrap:anywhere]">{v}</span></div>
        ))}
      </div>
    </div>,
  );
  if (p.photos[1]) blocks.push(<PhotoBlock key="ph1" id={p.photos[1]} onLike={like({ kind: 'photo', id: p.photos[1] })} />);
  if (prompts[1]) blocks.push(<PromptCard key="p1" p={prompts[1]} onLike={like({ kind: 'prompt', p: prompts[1] })} />);
  blocks.push(
    <div key="b" className="flex flex-wrap gap-2 px-1">
      {p.basics.map(([I, t]) => <span key={t} className="card flex h-[34px] items-center gap-1.5 rounded-full px-3 text-f14 text-graphit"><I size={14} /> {t}</span>)}
      {p.sports.map((s) => (
        <span key={s} className={`flex h-[34px] items-center gap-1.5 rounded-full px-3 text-f14 ${shared.includes(s) && !preview ? 'ink font-semibold' : 'card text-graphit'}`}>{shared.includes(s) && !preview && <Sparkles size={12} />}{SPORTS[s].label}</span>
      ))}
    </div>,
  );
  if (p.photos[2]) blocks.push(<PhotoBlock key="ph2" id={p.photos[2]} onLike={like({ kind: 'photo', id: p.photos[2] })} />);
  if (prompts[2]) blocks.push(<PromptCard key="p2" p={prompts[2]} onLike={like({ kind: 'prompt', p: prompts[2] })} />);
  return (
    <div className="flex flex-col gap-3.5">
      {blocks.map((b, i) => <motion.div key={b.key} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: 0.7, ease: EASE, delay: i < 2 ? i * 0.08 : 0 }}>{b}</motion.div>)}
    </div>
  );
}

function CommentSheet({ ctx, onClose, onSend, dating }) {
  const last = useRef(ctx); if (ctx) last.current = ctx; const c = ctx || last.current;
  const [text, setText] = useState('');
  useEffect(() => { if (ctx) setText(''); }, [ctx]);
  return (
    <Sheet open={!!ctx} onClose={onClose} size="auto" title={c ? `${dating ? 'Like' : 'Anfrage'} an ${c.profile.name}` : ''}
      left={c ? <Avatar src={c.profile.photos[0]} name={c.profile.name} size={32} /> : null}>
      {c && (
        <form className="px-4" onSubmit={(e) => { e.preventDefault(); onSend(text.trim()); }}>
          {c.kind === 'prompt' ? (
            <div className="card rounded-[22px] px-4 py-3.5"><p className="text-f12 text-grau">{c.p.q}</p><p className="serif mt-1 text-f20 leading-[1.1]">{c.p.a}</p></div>
          ) : (
            <div className="relative h-[150px] overflow-hidden rounded-[22px] bg-linie"><Photo id={c.id} className="absolute inset-0" pos="50% 30%" /></div>
          )}
          <div className="noscroll -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
            {(c.kind === 'prompt' ? ['Erzähl mir mehr!', 'Klingt nach meinem Sonntag.', 'Wann ist der nächste Lauf?'] : ['Wo ist das?', 'Starkes Bild!', 'Lust auf eine Session?']).map((q) => <Chip key={q} small onClick={() => setText(q)}>{q}</Chip>)}
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 300))} rows={2} aria-label="Kommentar" placeholder="Kommentar hinzufügen (optional)" className="field mt-3" />
          <Press type="submit" className="ink mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">
            {dating ? <Heart size={17} /> : <Send size={17} />} {text.trim() ? 'Mit Kommentar senden' : dating ? 'Like senden' : 'Anfrage senden'}
          </Press>
        </form>
      )}
    </Sheet>
  );
}

function FilterSheet({ open, onClose }) {
  const { data, setData, profile } = useApp();
  const f = { ...DEFAULT_FILTERS, ...(data.filters || {}) };
  const set = (patch) => setData((d) => ({ ...d, filters: { ...DEFAULT_FILTERS, ...(d.filters || {}), ...patch } }));
  const { total } = dailyProfiles(profile, data);
  return (
    <Sheet open={open} onClose={onClose} size="auto" title="Filter" subtitle={`${total} ${total === 1 ? 'Profil passt' : 'Profile passen'}`}
      right={<button type="button" onClick={() => setData((d) => ({ ...d, filters: null }))} className="tap px-2 text-f14 font-semibold text-gold">Zurücksetzen</button>}>
      <div className="flex flex-col gap-3 px-4">
        <div className="card rounded-[22px] p-4">
          <div className="flex items-baseline justify-between"><span className="text-f14 font-semibold text-grau">Umkreis</span><span className="tnum text-f16 font-semibold">{f.radius} km</span></div>
          <Slider value={f.radius} min={1} max={25} step={1} onChange={(v) => set({ radius: v })} label="Umkreis" valueText={`${f.radius} Kilometer`} />
        </div>
        <div className="card rounded-[22px] p-4">
          <p className="mb-2.5 text-f14 font-semibold text-grau">Sportart</p>
          <div className="flex flex-wrap gap-2">
            <Chip small active={f.sport === 'all'} onClick={() => set({ sport: 'all' })}>Alle</Chip>
            {SPORT_KEYS.map((k) => <Chip key={k} small active={f.sport === k} icon={SPORTS[k].icon} onClick={() => set({ sport: k })}>{SPORTS[k].short}</Chip>)}
          </div>
        </div>
        <div className="card rounded-[22px] p-4">
          <div className="flex items-baseline justify-between"><span className="text-f14 font-semibold text-grau">Pace</span><span className="tnum text-f16 font-semibold">{paceStr(f.pace[0])} – {paceStr(f.pace[1])} /km</span></div>
          <RangeSlider lo={f.pace[0]} hi={f.pace[1]} min={210} max={480} step={5} label="Pace" fmt={(v) => `${paceStr(v)} pro Kilometer`} onChange={(v) => set({ pace: v })} />
          <div className="flex justify-between text-f12 text-grau"><span>3:30</span><span>8:00</span></div>
        </div>
        <Press onClick={onClose} className="ink mt-1 flex h-[52px] w-full items-center justify-center rounded-full text-f16 font-semibold">{total ? `${Math.min(4, total)} Profile für heute zeigen` : 'Fertig'}</Press>
      </div>
    </Sheet>
  );
}

/** Match-Moment: zwei geneigte Porträtkarten im weißen Glasrahmen, verbunden durch eine feine Rhythmus-Welle. */
function MatchCard({ src, name, side }) {
  const reduce = useReducedMotion();
  return (
    <motion.span className="relative block rounded-[28px] bg-white/80 p-[5px] shadow-[0_30px_50px_-24px_rgba(22,22,24,.55),0_2px_8px_rgba(22,22,24,.08)] ring-1 ring-white"
      initial={{ x: side * 130, opacity: 0, rotate: side * 12 }} animate={{ x: 0, opacity: 1, rotate: side * 6 }} transition={reduce ? { duration: 0 } : { duration: 0.95, ease: EASE, delay: 0.1 }}>
      <span className="relative block h-[172px] w-[126px] overflow-hidden rounded-[23px] bg-linie">
        {src ? <Photo id={src} className="absolute inset-0" pos="50% 30%" eager /> : (
          <span className="absolute inset-0 flex items-center justify-center" style={{ background: 'linear-gradient(150deg,#DFD9CD,#DFD9CD)' }}><span className="serif text-f40 text-grau/70">{initials(name)}</span></span>
        )}
      </span>
    </motion.span>
  );
}
function MatchOverlay({ p, onAction, onClose }) {
  const { profile } = useApp();
  const layer = useContext(LayerCtx);
  const reduce = useReducedMotion();
  const [drink, setDrink] = useState('coffee');
  useEffect(() => { if (!p) return undefined; setDrink('coffee'); const t = setTimeout(() => Haptics.success(), reduce ? 0 : 1500); return () => clearTimeout(t); }, [p, reduce]);
  if (!layer) return null;
  const c = p ? compat(profile, p) : null;
  const d = (v) => (reduce ? 0 : v);
  const icon = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand text-obsidian';
  return createPortal(
    <AnimatePresence>
      {p && (
        <motion.div key="mo" role="dialog" aria-modal="true" aria-label="Rhythmus-Match" className="ambient pointer-events-auto absolute inset-0 z-[90] flex flex-col items-center justify-center overflow-y-auto px-7 text-center"
          style={{ paddingTop: 'var(--top)', paddingBottom: 'calc(var(--bot) + 8px)' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          <motion.span aria-hidden className="pointer-events-none absolute left-1/2 top-[30%] -ml-[170px] -mt-[170px] h-[340px] w-[340px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(241,238,231,.5), rgba(223,217,205,0) 66%)' }}
            initial={{ opacity: 0, scale: reduce ? 1 : 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: d(1.0), duration: d(0.8), ease: EASE }} />
          <div className="relative flex shrink-0 items-center justify-center gap-[38px]">
            <svg aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-[1] -ml-[170px] -mt-[22px]" width="340" height="44" viewBox="0 0 340 44" fill="none">
              <motion.path d="M2 22 C 30 10, 50 34, 78 22 S 126 10, 146 22 L 156 22 L 162 9 L 170 37 L 177 4 L 184 33 L 190 22 L 196 22 C 216 10, 238 34, 262 22 S 310 10, 338 22"
                stroke="#5E7158" strokeOpacity=".85" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
                initial={{ pathLength: reduce ? 1 : 0, opacity: reduce ? 1 : 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: d(0.6), duration: d(0.95), ease: EASE }} />
            </svg>
            <MatchCard src={profile.photos[0]} name={profile.name} side={-1} />
            <MatchCard src={p.photos[0]} name={p.name} side={1} />
          </div>
          <motion.p className="tnum mt-8 text-f12 font-semibold uppercase tracking-[0.14em] text-salbei" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.15) }}>{c.score} % · {sharedLine(profile, p)}</motion.p>
          <motion.h3 className="serif mt-2 text-f40 leading-none" initial={{ opacity: 0, y: reduce ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(1.2), duration: 0.7, ease: EASE }}>Rhythmus-Match.</motion.h3>
          <motion.p className="mt-2.5 text-f14 leading-snug text-graphit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.35) }}>Du und {firstName(p.name) || p.name} habt euch gegenseitig ausgewählt.</motion.p>
          <motion.div className="mt-6 flex w-full flex-col gap-2" initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(1.8), duration: 0.5, ease: EASE }}>
            <div className="card flex items-center gap-2 rounded-[22px] p-3">
              <Press scale={0.97} onClick={() => onAction('sunday_run', drink)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className={icon}>{drink === 'matcha' ? <Leaf size={18} /> : <Coffee size={18} />}</span>
                <span className="min-w-0 truncate text-f14 font-semibold">Sunday Run + {DRINKS[drink].label}</span>
              </Press>
              <DrinkToggle value={drink} onChange={setDrink} text="Für den Sunday Run" />
            </div>
            {[[Sparkles, '7-Tage-Duo-Pact starten', 'duo_pact'], [Swords, 'Revier-Duell herausfordern', 'revier_duel']].map(([I, t, k]) => (
              <Press key={k} scale={0.97} onClick={() => onAction(k)} className="card flex items-center gap-3 rounded-[22px] p-3 text-left">
                <span className={icon}><I size={18} /></span>
                <span className="min-w-0 flex-1 truncate text-f14 font-semibold">{t}</span>
                <ArrowRight size={16} className="shrink-0 text-nebel" />
              </Press>
            ))}
            <button type="button" onClick={onClose} className="tap mt-1 h-[42px] w-full text-center text-f14 font-semibold text-grau">Weiter entdecken</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    layer,
  );
}

function EmptyDay({ total, onFilters, onFriends }) {
  const now = useNow(1000);
  const ms = Math.max(0, next8().getTime() - now);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="card rim mt-4 flex flex-col items-center rounded-[32px] px-6 py-10 text-center">
      <MetronomeA size={64} swing={1} />
      {total ? (
        <>
          <p className="serif mt-6 text-f28 leading-[1.05]">Dein Rhythmus für heute ist komplett.</p>
          <p className="mt-3 text-f14 leading-relaxed text-grau">Neue Profile um 08:00 Uhr – kuratiert nach Pace, Zielen und Sportarten.</p>
          <div className="mt-6 flex items-end gap-1.5" aria-label={`Noch ${h} Stunden, ${m} Minuten`}>
            {[[h, 'Std.'], [m, 'Min.'], [s, 'Sek.']].map(([v, l], i) => (
              <React.Fragment key={l}>
                {i > 0 && <span className="pb-6 text-f28 font-light text-grau">:</span>}
                <span className="flex flex-col items-center"><span className="tnum flex h-[58px] w-[62px] items-center justify-center rounded-[18px] bg-sand text-f28 font-semibold tracking-[-0.02em]">{pad2(v)}</span><span className="mt-1.5 text-f12 font-medium text-grau">{l}</span></span>
              </React.Fragment>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="serif mt-6 text-f28 leading-[1.05]">{CLOUD ? 'Noch niemand in deinem Rhythmus.' : 'Keine Profile für diese Filter.'}</p>
          <p className="mt-3 text-f14 leading-relaxed text-grau">{CLOUD ? 'Erweitere Umkreis oder Pace-Bereich – oder lade Freund:innen per @Name ein. Neue Profile erscheinen hier automatisch.' : `Erweitere Umkreis oder Pace-Bereich – ${APP_NAME} kuratiert dann sofort neu.`}</p>
          <Press onClick={onFilters} className="ink mt-6 flex h-[46px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><SlidersHorizontal size={16} /> Filter anpassen</Press>
          {CLOUD && onFriends && <Press onClick={() => onFriends()} className="card mt-2.5 flex h-[44px] items-center gap-2 rounded-full px-5 text-f14 font-semibold"><UserPlus size={16} /> Freunde finden</Press>}
        </>
      )}
    </motion.div>
  );
}
const PULS_ON = false;
function FeedInfo({ stale, onClose }) {
  const reduce = useReducedMotion();
  return (
    <motion.div role="dialog" aria-label="So funktioniert der Feed" initial={{ opacity: 0, y: reduce ? 0 : -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: EASE }}
      className="card rim relative mt-3 rounded-[22px] p-4 pr-11 text-f14 leading-snug text-graphit">
      <button type="button" onClick={onClose} aria-label="Schließen" className="tap absolute right-2 top-2 h-8 w-8 rounded-full text-nebel"><X size={15} className="mx-auto" /></button>
      <p className="flex items-center gap-1.5 font-semibold"><Footprints size={14} /> Kein Pay-to-Win</p>
      <p className="mt-0.5 text-grau">{stale ? 'Dein letztes Training ist über 48 h her. ' : ''}Der Feed sortiert nach echter Bewegung. Geh 15 Min raus, um wieder nach oben zu steigen.</p>
      {PULS_ON && <p className="mt-3 flex items-center gap-1.5 font-semibold"><Zap size={14} /> Puls mit Scout-XP</p>}
      {PULS_ON && <p className="mt-0.5 text-grau">Ein Puls setzt dich in den Anfragen nach oben – der Preis hängt von Aktivität & Rang des Profils ab, nicht von Likes.</p>}
      <p className="mt-3 flex items-center gap-1.5 font-semibold"><Heart size={14} /> Connect</p>
      <p className="mt-0.5 text-grau">Ein Like pro Profil. Wenn ihr euch beide wollt, öffnet sich der Chat.</p>
    </motion.div>
  );
}

function MatchesTab({ active }) {
  const { profile, data, daily, like, pass, focusId, clearFocus, openUserActions, openFriends, openLive, setTab, setProfile, notify } = useApp();
  const [filters, setFilters] = useState(false);
  const [info, setInfo] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const actList = data && data.activities;
  const lastEnd = useMemo(() => lastActivityEnd(actList), [actList]);
  const [now, setNow] = useState(() => Date.now());
  const since = now - lastEnd;
  const glow = lastEnd > 0 && since > -3600000 && since < 30 * 60000; // Afterglow: 30 Min nach dem Training
  const stale = !lastEnd || since > 48 * 3600000;
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    if (!glow) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active, glow, lastEnd]);
  const left = clamp(30 * 60000 - Math.max(0, since), 0, 30 * 60000);
  const glowClock = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
  const [comment, setComment] = useState(null);
  const [dir, setDir] = useState('skip');
  const [burst, setBurst] = useState(0);
  const scroller = useRef(null);
  const { todays, remaining } = daily;
  const [focus, setFocus] = useState(null);
  useEffect(() => {
    if (!focusId) return;
    if (remaining.some((p) => p.id === focusId)) setFocus(focusId);
    clearFocus();
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [focusId]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = remaining.find((p) => p.id === focus) || remaining[0] || null;
  const idx = current ? todays.findIndex((p) => p.id === current.id) : todays.length;
  const dating = profile.mode === 'dating';
  const locked = !(profile.photos || []).some(Boolean) || (profile.prompts || []).filter((x) => x && typeof x.a === 'string' && x.a.trim().length >= 3).length < 2; // Freischalt-Card sichtbar
  const wasLocked = useRef(locked);
  useEffect(() => { if (wasLocked.current && !locked) Analytics.track(EV.MATCHES_UNLOCKED, { mode: dating ? 'dating' : 'sport' }); wasLocked.current = locked; }, [locked]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleMode = () => { const m = dating ? 'sport' : 'dating'; setProfile({ mode: m }); Haptics.tap(); notify(m === 'dating' ? 'Modus: Sport & Dating' : 'Modus: Nur Sport', Users); };
  const after = (d) => { setDir(d); setFocus(null); requestAnimationFrame(() => scroller.current && scroller.current.scrollTo({ top: 0, behavior: 'smooth' })); };
  const doLike = (p, note, ctx) => { setBurst((b) => b + 1); like(p, note, ctx); after('like'); };
  const doPass = (p) => { Haptics.tap(); pass(p); after('skip'); };
  return (
    <>
      <div ref={scroller} className="noscroll absolute inset-0 overflow-y-auto overscroll-contain px-4" style={{ containerType: 'size', paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 300px)' }}>
        <div className="flex items-end justify-between gap-3 px-1">
          <div className="min-w-0">
            <div className="mb-1.5 flex min-w-0 items-center gap-2 text-f14 font-medium text-grau">
              <Press scale={0.95} onClick={toggleMode} aria-label={`Modus wechseln – aktuell ${dating ? 'Sport & Dating' : 'Nur Sport'}`} className="card rim flex h-[30px] shrink-0 items-center gap-1 rounded-full px-3 text-f12 font-semibold text-graphit">{dating ? 'Sport & Dating' : 'Nur Sport'} ⇄</Press>
              {glow ? <span className="truncate font-semibold text-salbei">Live-Energie</span> : todays.length > 0 && !locked ? <span className="tnum truncate">{Math.min(idx + 1, todays.length)} von {todays.length}</span> : null}
            </div>
            <h1 className="truncate text-f40 font-bold leading-[1.05] tracking-[-0.035em]">{dating ? 'Matches' : 'Trainingspartner'}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 pb-0.5"><IconBtn label="So funktioniert der Feed" onClick={() => setInfo((o) => !o)} tone="card"><Info size={18} /></IconBtn><IconBtn label="Filter" onClick={() => setFilters(true)} tone="card"><SlidersHorizontal size={18} /></IconBtn></div>
        </div>
        <AnimatePresence>{info && <FeedInfo key="info" stale={stale} onClose={() => setInfo(false)} />}</AnimatePresence>
        {locked && <MatchTeaser count={todays.length} onOpen={() => setUnlockOpen(true)} />}
        <div className="mt-4">
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            {locked ? null : current ? (
              <motion.div key={current.id} custom={dir}
                variants={{ enter: { opacity: 0, y: 36, scale: 0.98 }, center: { opacity: 1, y: 0, scale: 1 }, exit: (d) => (d === 'like' ? { opacity: 0, y: -46, scale: 1.02 } : { opacity: 0, x: -80, rotate: -2 }) }}
                initial="enter" animate="center" exit="exit" transition={{ duration: 0.45, ease: EASE }}>
                <div className="relative">
                  <SweatRow p={current} me={profile} now={now} />
                  <ProfileFlow p={current} me={profile} mode={profile.mode} fit onLike={(c) => setComment({ ...c, profile: current })} onMore={() => openUserActions(current)} />
                </div>
              </motion.div>
            ) : (
              <EmptyDay key="empty" total={todays.length} onFilters={() => setFilters(true)} onFriends={openFriends} />
            )}
          </AnimatePresence>
        </div>
      </div>
      <AnimatePresence>
        {burst > 0 && active && (
          <motion.div key={burst} className="pointer-events-none absolute inset-0 z-[55] flex items-center justify-center" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.8, delay: 0.25 }}>
            <Shockwave3D />
            <motion.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: [0.3, 1.2, 1.05], opacity: [0, 1, 1] }} transition={{ duration: 0.5, ease: EASE }}
              className="chrome rim flex h-[108px] w-[108px] items-center justify-center rounded-full"><Heart size={44} className="fill-obsidian text-obsidian" /></motion.span>
          </motion.div>
        )}
      </AnimatePresence>
      {!current && !locked && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[49]" style={{ height: 'calc(var(--bot) + 96px)', background: 'linear-gradient(rgba(251,249,244,0), rgba(251,249,244,.96) 28px, #FBF9F4)' }} />}
      {current && !locked && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[49]" style={{ height: `calc(var(--bot) + 182px)`, background: 'linear-gradient(rgba(251,249,244,0), rgba(251,249,244,.97) 30px, #FBF9F4 44px)' }} />}
      {current && !locked && (
        <div className="pointer-events-none absolute inset-x-0 z-[50] flex items-center justify-between px-6" style={{ bottom: 'calc(var(--bot) + 88px)' }}>
          <Press scale={0.88} onClick={() => doPass(current)} aria-label={`${current.name} überspringen`} className="card rim pointer-events-auto flex h-[60px] w-[60px] items-center justify-center rounded-full"><X size={24} /></Press>
          <Press scale={0.94} onClick={() => doLike(current)} className="ink pointer-events-auto flex h-[60px] items-center gap-2 rounded-full px-7 text-f16 font-semibold tracking-[0.06em]">
            {dating ? <>CONNECT <Heart size={18} /></> : <>TRAINIEREN <MetroIcon size={18} /></>}
          </Press>
        </div>
      )}
      <Sheet open={unlockOpen && locked} onClose={() => setUnlockOpen(false)} title="Matches freischalten" subtitle="1 Foto + 2 kurze Antworten">
        <div className="px-4 pb-4"><UnlockCard /></div>
      </Sheet>
      <FilterSheet open={filters} onClose={() => setFilters(false)} />
      <CommentSheet ctx={comment} dating={dating} onClose={() => setComment(null)} onSend={(text) => { const c = comment; setComment(null); doLike(c.profile, text, c); }} />
    </>
  );
}

function PersonRow({ p, children, onOpen }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <button type="button" onClick={onOpen} disabled={!onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Avatar src={p.photos[0]} name={p.name} size={46} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate text-f16 font-semibold">{p.name}</span>
          <span className="block truncate text-f12 text-grau">{p.username ? `@${p.username}` : ''}{p.city ? `${p.username ? ' · ' : ''}${p.city}` : ''}</span>
        </span>
      </button>
      {children}
    </div>
  );
}

/** „Freunde finden“: Live-Suche nach @username oder Name, Anfragen, Freundesliste, eigener Pass. */
function FriendsSheet({ open, query = '', onClose }) {
  const { uid, profile, data, requestFriend, respondFriend, openChat, openUserActions, notify } = useApp();
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pass, setPass] = useState(false);
  useEffect(() => { if (open) { setQ(query || ''); setPass(false); } }, [open, query]);
  const blocked = data.blocked || {};
  useEffect(() => {
    const t = q.trim();
    if (t.replace(/^@/, '').length < 2) { setRes(null); setBusy(false); return undefined; }
    let off = false; setBusy(true);
    const tm = setTimeout(() => {
      ds.searchProfiles(uid, t, profile)
        .then((list) => { if (!off) { setRes(list.filter((p) => p.id !== uid)); setBusy(false); } })
        .catch(() => { if (!off) { setRes([]); setBusy(false); } });
    }, 250);
    return () => { off = true; clearTimeout(tm); };
  }, [q, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const friends = data.friends || {};
  const ids = (pred) => Object.keys(friends).filter((id) => pred(friends[id]) && !blocked[id] && byId(id));
  const incoming = ids((f) => f.status === 'pending' && f.dir === 'in');
  const accepted = ids((f) => f.status === 'accepted');
  const chatWith = (id) => { onClose(); setTimeout(() => openChat(id), 260); };
  const action = (p) => {
    const f = friends[p.id];
    if (f && f.status === 'accepted') return <Press onClick={() => chatWith(p.id)} className="card flex h-[34px] items-center gap-1.5 rounded-full px-3.5 text-f14 font-semibold"><Send size={14} /> Chat</Press>;
    if (f && f.dir === 'in') return <Press onClick={() => respondFriend(p.id, true)} className="ink flex h-[34px] items-center rounded-full px-3.5 text-f14 font-semibold">Annehmen</Press>;
    if (f) return <span className="flex h-[34px] items-center gap-1 rounded-full bg-[rgba(22,22,24,.06)] px-3.5 text-f14 font-semibold text-grau"><Clock size={13} /> Angefragt</span>;
    return <Press onClick={() => requestFriend(p)} className="ink flex h-[34px] items-center gap-1.5 rounded-full px-3.5 text-f14 font-semibold"><UserPlus size={14} /> Adden</Press>;
  };
  const more = (p) => <IconBtn label={`Optionen für ${p.name}`} onClick={() => openUserActions(p)} size={32} tone="soft"><Ellipsis size={17} /></IconBtn>;
  const list = (res || []).filter((p) => !blocked[p.id]);
  return (
    <Sheet open={open} onClose={onClose} title="Freunde finden" subtitle="Per @Benutzername oder Name">
      <div className="px-4">
        <div className="chrome rim searchbox flex h-[46px] items-center gap-2 rounded-full pl-4 pr-1.5" role="search">
          <Search size={17} className="shrink-0 text-grau" />
          <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 40))} placeholder="@benutzername oder Name" aria-label="Personen suchen" enterKeyHint="search"
            autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-full min-w-0 flex-1 bg-transparent text-f16 outline-none" />
          {busy ? <Loader2 size={16} className="spin mr-2.5 shrink-0 text-nebel" /> : q && <button type="button" onClick={() => setQ('')} aria-label="Suche leeren" className="tap flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full text-grau"><X size={16} /></button>}
        </div>
      </div>
      {res !== null ? (
        <div className="card mx-4 mt-3 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(22,22,24,.07)]">
          {list.map((p) => <PersonRow key={p.id} p={p}>{action(p)}{more(p)}</PersonRow>)}
          {!list.length && !busy && <p className="px-4 py-6 text-center text-f14 text-grau">Niemand gefunden. Prüfe die Schreibweise des @Namens.</p>}
          {!list.length && busy && <div className="flex items-center gap-3 px-4 py-3"><Skeleton className="h-[46px] w-[46px] rounded-full" /><Skeleton className="h-[14px] w-[50%] rounded-full" /></div>}
        </div>
      ) : (
        <>
          {incoming.length > 0 && (
            <section className="mt-5">
              <p className="mb-2 flex items-center gap-2 px-5 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Anfragen <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1 text-f12 font-bold text-white">{incoming.length}</span></p>
              <div className="card mx-4 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(22,22,24,.07)]">
                {incoming.map((id) => {
                  const p = byId(id);
                  return (
                    <PersonRow key={id} p={p}>
                      <Press onClick={() => respondFriend(id, true)} className="ink flex h-[34px] items-center rounded-full px-3.5 text-f14 font-semibold">Annehmen</Press>
                      <Press onClick={() => respondFriend(id, false)} aria-label={`Anfrage von ${p.name} ablehnen`} className="flex h-[34px] items-center rounded-full px-2.5 text-f14 font-semibold text-grau">Ablehnen</Press>
                    </PersonRow>
                  );
                })}
              </div>
            </section>
          )}
          <section className="mt-5">
            <p className="mb-2 px-5 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Deine Freund:innen{accepted.length ? ` · ${accepted.length}` : ''}</p>
            <div className="card mx-4 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(22,22,24,.07)]">
              {accepted.map((id) => { const p = byId(id); return <PersonRow key={id} p={p} onOpen={() => chatWith(id)}>{action(p)}{more(p)}</PersonRow>; })}
              {!accepted.length && <p className="px-4 py-5 text-f14 leading-snug text-grau">Noch keine Freund:innen. Suche nach einem @Namen oder teile deinen Pass – angenommene Freund:innen erscheinen sofort in deinen Chats.</p>}
            </div>
          </section>
          <section className="mt-5 px-4">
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
            ) : <p className="px-1 text-f14 text-grau">Lege in deinem Profil einen @Benutzernamen fest, damit andere dich finden.</p>}
          </section>
        </>
      )}
    </Sheet>
  );
}

const REPORT_REASONS = [
  { id: 'fake', label: 'Fake-Profil', sub: 'Gibt sich als jemand anderes aus', icon: UserRound },
  { id: 'spam', label: 'Spam', sub: 'Werbung, Links oder Massennachrichten', icon: Mail },
  { id: 'abuse', label: 'Unangemessenes Verhalten', sub: 'Belästigung, Beleidigung oder anstößige Inhalte', icon: Flag },
];
/** iOS-Aktionsmenü „•••“ für fremde Profile: Melden (→ reports) und Blockieren (→ blocks). */
function UserActionsSheet({ target, onClose }) {
  const { reportUser, blockUser } = useApp();
  const last = useRef(target); if (target) last.current = target; const p = target || last.current;
  const [view, setView] = useState('menu');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (target) { setView('menu'); setBusy(false); } }, [target]);
  if (!p) return <Sheet open={false} onClose={onClose} />;
  const report = async (reason) => { setBusy(true); const ok = await reportUser(p, reason); setBusy(false); if (ok) setView('reported'); };
  const block = async () => { setBusy(true); const ok = await blockUser(p); setBusy(false); if (ok) onClose(); };
  const title = { menu: p.name, report: `${p.name} melden`, block: `${p.name} blockieren?`, reported: 'Danke für deine Meldung' }[view];
  return (
    <Sheet open={!!target} onClose={onClose} size="auto" title={title} subtitle={view === 'menu' && p.username ? `@${p.username}` : undefined}
      left={<Avatar src={p.photos[0]} name={p.name} size={32} />}>
      <div className="px-4">
        {view === 'menu' && (
          <>
            <div className="card overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(22,22,24,.07)]">
              <SettingRow icon={Flag} title="Nutzer melden" sub="Fake-Profil, Spam oder unangemessenes Verhalten" onClick={() => setView('report')} />
              <SettingRow icon={Ban} title="Nutzer blockieren" sub="Verschwindet überall: Matches, Suche, Karte, Chat" danger onClick={() => setView('block')} />
            </div>
            <Press onClick={onClose} className="card mt-3 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Abbrechen</Press>
          </>
        )}
        {view === 'report' && (
          <>
            <p className="mb-3 px-1 text-f14 leading-snug text-grau">Warum meldest du dieses Profil? Meldungen sind anonym und werden innerhalb von 24 Stunden geprüft.</p>
            <div className="card overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(22,22,24,.07)]">
              {REPORT_REASONS.map((r) => <SettingRow key={r.id} icon={r.icon} title={r.label} sub={r.sub} onClick={busy ? undefined : () => report(r.id)} />)}
            </div>
            <Press onClick={() => setView('menu')} className="card mt-3 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={17} className="spin" /> : 'Zurück'}</Press>
          </>
        )}
        {view === 'reported' && (
          <>
            <p className="mb-4 px-1 text-f14 leading-relaxed text-graphit">Wir prüfen die Meldung innerhalb von 24 Stunden und entfernen Inhalte, die gegen unsere Richtlinien verstoßen. Möchtest du {p.name} zusätzlich blockieren?</p>
            <Press onClick={block} disabled={busy} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rot text-f16 font-semibold text-white">{busy ? <Loader2 size={17} className="spin" /> : <><Ban size={17} /> Auch blockieren</>}</Press>
            <Press onClick={onClose} className="card mt-2.5 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Fertig</Press>
          </>
        )}
        {view === 'block' && (
          <>
            <p className="mb-4 px-1 text-f14 leading-relaxed text-graphit">{p.name} kann dich nicht mehr finden oder anschreiben. Ihr verschwindet gegenseitig aus Matches, Suche, Karte und Chats. Die Person wird nicht benachrichtigt.</p>
            <Press onClick={block} disabled={busy} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rot text-f16 font-semibold text-white">{busy ? <Loader2 size={17} className="spin" /> : <><Ban size={17} /> Blockieren</>}</Press>
            <Press onClick={() => setView('menu')} className="card mt-2.5 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">Abbrechen</Press>
          </>
        )}
      </div>
    </Sheet>
  );
}
/* ── Signature-Bausteine: Liquid-Glass-Tilt, Zahlen-Roller, Hold-to-Kudos, Rhythmus-Signatur, Pass-Stempel, Story-Card ─────────────── */
/** Lichtreflex + max. ±3° Tilt über CSS-Variablen (--mx/--my/--rx/--ry) – 0 React-Re-Renders bei Pointer-Move */
function GlassTiltCard({ children, className = '', touch = 'pan-y' }) {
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
const hexPolygon = (q, r) => {
  const cx = HEX_M * (Math.sqrt(3) * q + Math.sqrt(3) / 2 * r), cy = HEX_M * (3 / 2 * r);
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return fromMerc(cx + HEX_M * Math.cos(a), cy + HEX_M * Math.sin(a));
  });
};

/* Gym-PRs: geschätztes 1RM (Epley) */
const PR_LIFTS = ['Bankdrücken', 'Kniebeuge', 'Kreuzheben', 'Schulterdrücken', 'Klimmzüge', 'Rudern'];
/* Freischalt-Card: Foto + 2 Prompts erst im Matching – Aufwand ist der Türsteher */
function UnlockCard({ className = '' }) {
  const { uid, profile, setProfile, notify } = useApp();
  const dating = profile.mode === 'dating';
  const input = useRef(null); const [busy, setBusy] = useState(false);
  const hasPhoto = (profile.photos || []).some(Boolean);
  const done = (profile.prompts || []).filter((x) => x && typeof x.a === 'string' && x.a.trim().length >= 3);
  const [prompts, setPrompts] = useState(() => {
    const base = done.slice(0, 2).map((x) => ({ q: x.q, a: x.a }));
    const defs = (dating ? [PROMPTS[8], PROMPTS[9], PROMPTS[0]] : [PROMPTS[0], PROMPTS[7], PROMPTS[1]]).map((x) => x.q);
    defs.forEach((q) => { if (base.length < 2 && !base.some((b) => b.q === q)) base.push({ q, a: '' }); });
    return base;
  });
  const [err, setErr] = useState('');
  if (hasPhoto && done.length >= 2) return null;
  const onFile = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f || busy) return;
    setBusy(true);
    try { const url = await uploadProfilePhoto(f, uid); setProfile({ photos: [url] }); Analytics.track(EV.PHOTO_UPLOADED, { where: 'unlock' }); notify('Foto gespeichert', CircleCheck); } catch (x) { notify(photoErr(x), Camera); } finally { setBusy(false); }
  };
  const ready = prompts.every((x) => x.a.trim().length >= 3);
  const save = () => {
    if (!ready) { setErr('Beantworte beide Prompts mit mindestens 3 Zeichen.'); return; }
    setErr(''); setProfile({ prompts: prompts.map((x) => ({ q: x.q, a: x.a.trim().slice(0, 140) })) });
    Analytics.track(EV.PROFILE_UNLOCKED, { photo: hasPhoto, mode: dating ? 'dating' : 'sport' });
    notify(hasPhoto ? 'Profil freigeschaltet – du bist im Matching' : 'Prompts gespeichert – fehlt nur noch ein Foto', CircleCheck);
  };
  return (
    <section className={`card rim rounded-[30px] p-[18px] ${className}`} aria-label="Profil freischalten">
      <p className="text-f12 font-semibold uppercase tracking-[0.12em] text-grau">Profil freischalten · {(hasPhoto ? 1 : 0) + Math.min(2, done.length)} von 3</p>
      <h2 className="mt-1.5 text-f28 font-bold leading-[1.1] tracking-[-0.03em]">1 Foto + 2 kurze Antworten → Matches freischalten</h2>
      <p className="mt-1.5 text-f14 leading-snug text-grau">Dauert eine Minute. Erst dann siehst du Profile – und andere sehen dich.</p>
      {!hasPhoto && (
        <Press onClick={() => input.current && input.current.click()} disabled={busy} className="soft mt-4 flex h-[48px] w-full items-center justify-center gap-2 rounded-full text-f14 font-semibold">
          {busy ? <Loader2 size={17} className="spin" /> : <Camera size={17} />} Foto hinzufügen
        </Press>
      )}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onFile} />
      {done.length < 2 && (
        <div className="mt-3 flex flex-col gap-2.5">
          {prompts.map((x, i) => <PromptEditor key={i} idx={i} value={x} exclude={prompts[1 - i].q} onChange={(v) => setPrompts((ps) => ps.map((o, j) => (j === i ? { q: v.q, a: String(v.a || '').slice(0, 140) } : o)))} />)}
          {err && <p role="alert" className="px-1 text-f14 font-medium text-rot">{err}</p>}
          <Press onClick={save} className="ink flex h-[48px] items-center justify-center gap-2 rounded-full text-f14 font-semibold">Antworten speichern <ArrowRight size={17} /></Press>
        </div>
      )}
    </section>
  );
}

/* Hold-to-Sign: Tinte füllt den Button per clip-path, Unterschrift zeichnet sich per stroke-dashoffset */
function HoldToSign({ label, onSign, disabled = false, className = '' }) {
  const ref = useRef(null); const t = useRef(0); const [busy, setBusy] = useState(false);
  useEffect(() => () => clearTimeout(t.current), []);
  const fire = async () => {
    const el = ref.current; if (!el) return;
    el.classList.remove('holding'); el.classList.add('signed'); Haptics.success(); setBusy(true); sealWax(el);
    try { await onSign(); setTimeout(() => { if (ref.current) ref.current.classList.remove('signed'); }, 1200); } catch { if (ref.current) ref.current.classList.remove('signed'); } finally { if (ref.current) setBusy(false); }
  };
  const down = (e) => {
    if (disabled || busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = ref.current; if (!el) return;
    Haptics.tap(); el.classList.add('holding'); clearTimeout(t.current);
    t.current = setTimeout(() => { t.current = 0; fire(); }, 1000);
  };
  const up = () => { if (!t.current) return; clearTimeout(t.current); t.current = 0; if (ref.current) ref.current.classList.remove('holding'); };
  return (
    <button ref={ref} type="button" disabled={disabled || busy} aria-label={`${label} – gedrückt halten`}
      onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0 && !disabled && !busy) fire(); }}
      className={`sign relative flex h-[56px] w-full select-none items-center justify-center overflow-hidden rounded-full bg-[rgba(22,22,24,.07)] text-f16 font-semibold text-obsidian disabled:opacity-50 ${className}`}>
      <span className="flex items-center gap-2"><Signature size={18} /> {label}</span>
      <svg className="sign-ring" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="11.5" fill="none" stroke="rgba(241,238,231,.32)" strokeWidth="2.5" /><circle className="r" pathLength="1" cx="15" cy="15" r="11.5" fill="none" stroke="#F1EEE7" strokeWidth="2.5" strokeLinecap="round" transform="rotate(-90 15 15)" /></svg>
      <span className="sign-ink absolute inset-0 flex items-center justify-center gap-2 bg-obsidian text-white" aria-hidden="true">
        {busy ? <Loader2 size={18} className="spin" /> : <Signature size={18} />} {label}
        <svg className="pointer-events-none absolute bottom-[9px] left-1/2 h-[10px] w-[120px] -translate-x-1/2" viewBox="0 0 120 10" fill="none"><path className="sign-path" pathLength="1" d="M2 7c10-8 16 4 24-1s10-5 16 0 12 2 18-2 10 4 18 1 14-4 22-1 10 2 18-1" stroke="rgba(255,255,255,.75)" strokeWidth="1.4" strokeLinecap="round" /></svg>
      </span>
    </button>
  );
}

/* Pacts: verbindliche 1v1-Wetten unter Freund:innen (Supabase, RLS + Status-Trigger) */
const PACT_TYPES = [{ value: 'sessions', label: 'Sessions' }, { value: 'km', label: 'Kilometer' }, { value: 'steps', label: 'Schritte' }];
const PACT_PRESETS = { sessions: [2, 3, 4, 5], km: [10, 20, 30, 50], steps: [50000, 70000, 100000] };
const DUEL_LINK = 'link';
const pactVal = (type, v) => (type === 'km' ? `${de(num0(v))} km` : type === 'steps' ? `${Math.round(num0(v)).toLocaleString('de-DE')} Schritte` : `${Math.round(num0(v))} ${Math.round(num0(v)) === 1 ? 'Session' : 'Sessions'}`);
function usePacts({ uid, active, notify }) {
  const [list, setList] = useState([]); const [prog, setProg] = useState({});
  const who = useRef(uid); who.current = uid; const busy = useRef(false); const cb = useRef(notify); cb.current = notify;
  const refresh = useCallback(async () => {
    if (!CLOUD || !uid || !active || busy.current) return;
    busy.current = true;
    try {
      let l = await ds.listPacts(uid).catch(() => null); if (!l || who.current !== uid) return;
      const due = l.filter((p) => p.status === 'active' && p.ends <= Date.now());
      if (due.length) { await Promise.all(due.map((p) => ds.setPactStatus(p.id, 'completed').catch(() => null))); l = l.map((p) => (due.includes(p) ? { ...p, status: 'completed' } : p)); }
      setList(l);
      const need = l.filter((p) => p.status === 'active' || (p.status === 'completed' && Date.now() - p.ends < 7 * 86400000)).slice(0, 6);
      const res = await Promise.all(need.map((p) => ds.pactProgress(p.id).then((v) => [p.id, v]).catch(() => null)));
      if (who.current === uid) setProg(Object.fromEntries(res.filter(Boolean)));
    } finally { busy.current = false; }
  }, [uid, active]);
  useEffect(() => { setList([]); setProg({}); }, [uid]);
  useEffect(() => {
    if (!CLOUD || !uid || !active) return undefined;
    refresh();
    const iv = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 120000);
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVis); };
  }, [uid, active, refresh]);
  const act = useCallback(async (fn, ok) => {
    try { await fn(); if (ok) cb.current(ok, CircleCheck); } catch (e) { cb.current(e && e.code === 'network' ? 'Keine Verbindung – bitte erneut versuchen' : 'Das hat gerade nicht geklappt', Info); throw e; } finally { refresh(); }
  }, [refresh]);
  const create = useCallback((f) => act(() => ds.createPact(uid, f), 'Pact unterschrieben · wartet auf Gegenzeichnung')
    .then(() => Analytics.track(EV.PACT_CREATED, { type: String(f.type || 'sessions'), days: num0(f.days), via: 'friend' })), [act, uid]);
  const accept = useCallback((id) => act(() => ds.setPactStatus(id, 'active'), 'Pact gilt – ab jetzt zählt jede Einheit').then(() => Analytics.track(EV.PACT_ACCEPTED)), [act]);
  const decline = useCallback((id) => act(() => ds.setPactStatus(id, 'declined'), 'Pact abgelehnt').then(() => Analytics.track(EV.PACT_DECLINED)), [act]);
  const remove = useCallback((id) => {
    setList((l) => (Array.isArray(l) ? l.filter((p) => p && p.id !== id) : l)); // sofort raus, refresh() korrigiert bei Fehler
    return act(() => ds.deletePact(id), 'Pact zurückgezogen');
  }, [act]);
  return useMemo(() => ({ list, prog, refresh, create, accept, decline, remove }), [list, prog, refresh, create, accept, decline, remove]);
}
function PactSheet({ open, onClose, vs = null, hero = null }) {
  const { pacts, friendIds, peersVer, sendText } = useApp();
  const [opp, setOpp] = useState(null); const [type, setType] = useState('sessions'); const [target, setTarget] = useState(3);
  const [days, setDays] = useState(7); const [stake, setStake] = useState(PACT_STAKES[0]); const [own, setOwn] = useState('');
  const { notify } = useApp();
  const [invite, setInvite] = useState(null); const [pub, setPub] = useState(false);
  const friends = useMemo(() => friendIds.map((id) => byId(id)).filter(Boolean), [friendIds, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const vsId = vs && vs.id ? vs.id : null; const vsName = vs ? firstName(vs.name) || vs.name || '' : '';
  const vsFriend = !!vsId && friendIds.includes(vsId);
  useEffect(() => { if (open) { setInvite(null); setPub(false); setOpp((o) => vsId || o || (friends[0] && friends[0].id) || DUEL_LINK); } }, [open, friends, vsId]);
  const st = (own.trim() || stake).slice(0, 80);
  const title = `${pactVal(type, target)} in ${days} Tagen`;
  const sign = async () => {
    if (!opp || !(target > 0)) throw new Error('form');
    if (vsId && opp === vsId && !vsFriend) {
      // Match ist (noch) keine Freundschaft: Pact-Challenge direkt in den Chat – Annahme macht euch zu Freund:innen und startet den Pact
      let code = null;
      try { code = await ds.createDuelInvite({ type, target, days, stake: st, title }); } catch (e) { notify(e && e.code === 'network' ? 'Keine Verbindung – bitte erneut versuchen' : 'Pact konnte nicht gesendet werden', Info); throw e; }
      if (!code) { notify('Pact konnte nicht gesendet werden', Info); throw new Error('invite'); }
      Analytics.track(EV.DUEL_LINK_CREATED, { type, days });
      sendText(vsId, `Pact-Challenge: ${title} · Einsatz: ${st}. Nimmst du an? ${appUrl()}?duel=${code}`);
      Scenes.play({ type: 'seal', sub: `${days} Tage laufen`, who: vsName });
      onClose(); return;
    }
    if (opp === DUEL_LINK) {
      let code = null;
      try { code = await ds.createDuelInvite({ type, target, days, stake: st, title }); } catch (e) { notify(e && e.code === 'network' ? 'Keine Verbindung – bitte erneut versuchen' : 'Duell-Link konnte nicht erstellt werden', Info); throw e; }
      if (!code) { notify('Duell-Link konnte nicht erstellt werden', Info); throw new Error('invite'); }
      Analytics.track(EV.DUEL_LINK_CREATED, { type, days });
      setInvite({ url: `${appUrl()}?duel=${code}`, text: `Ich fordere dich heraus: ${title} · Einsatz: ${st}. Nimmst du an?` });
      return;
    }
    await pacts.create({ opp, type, target, days, stake: st, title, pub });
    Scenes.play({ type: 'seal', sub: `${days} Tage laufen`, who: firstName((byId(opp) || {}).name) });
    { const k = drinkOf(st); if (k) setTimeout(() => notify(`Einsatz: ${st}`, k === 'route' ? Route : Coffee), 2100); }
    onClose();
  };
  const shareInvite = async () => {
    if (!invite) return;
    if (navigator.share) {
      try { await navigator.share({ title: APP_NAME, text: invite.text, url: invite.url }); Analytics.track(EV.PROFILE_LINK_SHARED, { via: 'duel' }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    notify((await copyText(`${invite.text} ${invite.url}`)) ? 'Duell-Link kopiert' : invite.url, Copy);
  };
  return (
    <Sheet open={open} onClose={onClose} size="auto" title="Neuer Pact" subtitle="Verbindlich · 1 gegen 1 · nur echte Trainings zählen">
      <div className="px-5">
        {!invite && hero}
        {invite ? (
          <div className="pb-2" data-duel-ready="1">
            <div className="rounded-[22px] bg-sand p-4">
              <p className="flex items-center gap-2 text-f16 font-semibold"><Swords size={16} /> Duell-Link bereit</p>
              <p className="mt-1 text-f14 leading-snug text-graphit">{title} · {st}</p>
              <p className="mt-2 break-all rounded-[14px] bg-white px-3 py-2 text-f12 text-grau">{invite.url}</p>
            </div>
            <p className="mt-3 text-f12 leading-snug text-grau">Gilt 7 Tage und nur für eine Person. Wer annimmt, wird automatisch deine Freund:in – der Pact startet sofort.</p>
            <Press onClick={shareInvite} className="ink mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Share size={17} /> Link teilen</Press>
            <button type="button" onClick={onClose} className="tap mt-2 h-[40px] w-full text-center text-f14 font-semibold text-grau">Fertig</button>
          </div>
        ) : (
          <>
            <p className="text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Gegen</p>
            {vsId ? (
              <div className="mt-2 flex">
                <span className="ink flex items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-f14 font-semibold"><Avatar src={(vs.photos || [])[0]} name={vs.name} size={28} />{vsName}</span>
              </div>
            ) : (<>
            {!friends.length && <p className="mt-1 text-f14 leading-snug text-grau">Noch keine Freund:innen hier? Fordere per Link heraus – wer annimmt, wird automatisch deine Freund:in.</p>}
            <div className="noscroll -mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1">
              <Press scale={0.95} onClick={() => setOpp(DUEL_LINK)} aria-pressed={opp === DUEL_LINK}
                className={`flex h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-f14 font-semibold ${opp === DUEL_LINK ? 'ink' : 'card'}`}><Swords size={15} /> Per Link</Press>
              {friends.map((p) => (
                <Press key={p.id} scale={0.95} onClick={() => setOpp(p.id)} aria-pressed={opp === p.id}
                  className={`flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-f14 font-semibold ${opp === p.id ? 'ink' : 'card'}`}>
                  <Avatar src={(p.photos || [])[0]} name={p.name} size={28} />{firstName(p.name) || p.name}
                </Press>
              ))}
            </div>
            </>)}
            <p className="mt-4 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Ziel</p>
            <Segmented className="mt-2" value={type} onChange={(v) => { setType(v); setTarget(PACT_PRESETS[v][1]); }} label="Pact-Art" options={PACT_TYPES} />
            <div className="mt-2 flex flex-wrap gap-1.5">{PACT_PRESETS[type].map((v) => <Chip key={v} small active={target === v} onClick={() => setTarget(v)}>{pactVal(type, v)}</Chip>)}</div>
            <div className="mt-2 flex gap-1.5">{[3, 7, 14].map((d) => <Chip key={d} small active={days === d} onClick={() => setDays(d)}>{d} Tage</Chip>)}</div>
            <p className="mt-4 text-f12 font-semibold uppercase tracking-[0.06em] text-grau">Einsatz</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{PACT_STAKES.map((s) => <Chip key={s} small active={!own.trim() && stake === s} onClick={() => { setStake(s); setOwn(''); const k = drinkOf(s); if (k) Scenes.play({ type: 'drink', kind: k, text: s }); }}>{s.replace('Verlierer ', '')}</Chip>)}</div>
            <Field className="mt-2" label="Eigener Einsatz (optional)" value={own} onChange={(e) => setOwn(e.target.value.slice(0, 80))} placeholder="z. B. Verlierer putzt die Laufschuhe" />
            {opp && opp !== DUEL_LINK && !(vsId && opp === vsId && !vsFriend) && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-[20px] bg-sand px-4 py-3">
                <span className="min-w-0"><span className="block text-f14 font-semibold">Öffentlich tippen lassen</span><span className="block text-f12 leading-snug text-grau">Vorname, Ziel & Fortschritt für die Community – erst wenn die Gegenseite annimmt</span></span>
                <Switch on={pub} onChange={setPub} label="Öffentlich tippen lassen" />
              </div>
            )}
            <div className="mt-4 rounded-[20px] bg-sand px-4 py-3 text-f14 leading-snug text-graphit">
              <span className="font-semibold">{title}</span> gegen {opp === DUEL_LINK ? 'die Person, die deinen Link annimmt' : (vsId && opp === vsId ? vsName : firstName((byId(opp) || {}).name)) || 'deine:n Freund:in'} · {st}
            </div>
            <HoldToSign className="mt-4" label={vsId && opp === vsId ? `Halten · Pact an ${vsName} senden` : opp === DUEL_LINK ? 'Halten · Duell-Link erstellen' : 'Halten zum Unterschreiben'} disabled={!opp} onSign={sign} />
            <p className="mt-2 text-center text-f12 text-grau">Zählt ab der Annahme · sichtbar sind nur Summen, keine einzelnen Trainings</p>
          </>
        )}
      </div>
    </Sheet>
  );
}
const DUEL_KEY = 'cadence.v2.duel';
/** Eingeladene Person: Herausforderung aus einem Duell-Link ansehen und annehmen */
function DuelInviteSheet({ duel, onClose }) {
  const { pacts, notify } = useApp();
  const accept = async () => {
    if (!duel) return;
    try { await ds.redeemDuel(duel.code); } catch (e) {
      const m = String((e && e.reason) || '');
      notify(/already used/.test(m) ? 'Dieser Duell-Link wurde schon angenommen' : /expired/.test(m) ? 'Dieser Duell-Link ist abgelaufen' : e && e.code === 'network' ? 'Keine Verbindung – bitte erneut versuchen' : 'Annehmen hat nicht geklappt', Info);
      if (/already used|expired|not found/.test(m)) onClose(false);
      throw e;
    }
    Analytics.track(EV.DUEL_LINK_REDEEMED, { type: String(duel.target_type || 'sessions'), days: num0(duel.days) });
    notify(`Pact gilt – du gegen ${firstName(duel.inviter_name) || duel.inviter_name}`, Swords);
    if (pacts) pacts.refresh();
    onClose(true);
  };
  return (
    <Sheet open={!!duel} onClose={() => onClose(false)} size="auto" title="Herausforderung" subtitle={duel ? `${duel.inviter_name} fordert dich heraus` : ''}>
      {duel && (
        <div className="px-5 pb-2" data-duel-invite="1">
          <div className="rounded-[22px] bg-sand p-4">
            <p className="text-f16 font-semibold tracking-[-0.01em]">{pactVal(duel.target_type, duel.target_value)} in {num0(duel.days)} Tagen</p>
            <p className="mt-1 text-f14 text-graphit">Einsatz: {duel.stake}</p>
          </div>
          <p className="mt-3 text-f12 leading-snug text-grau">Mit dem Annehmen werdet ihr Freund:innen und der Pact startet sofort. Es zählen nur echte Trainings; sichtbar sind nur Summen.</p>
          <HoldToSign className="mt-4" label="Halten zum Annehmen" onSign={accept} />
          <button type="button" onClick={() => onClose(false)} className="tap mt-2 h-[40px] w-full text-center text-f14 font-semibold text-grau">Nicht jetzt</button>
        </div>
      )}
    </Sheet>
  );
}
function TerritoryLegend({ hexes }) {
  const { openLive } = useApp();
  const mine = hexes.filter((h) => h.mine).length; const fr = hexes.filter((h) => h.friend).length;
  return (
    <motion.div className="pointer-events-auto mx-3" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
      <div className="chrome rounded-[24px] p-4">
        <p className="flex items-center gap-1.5 text-f14 font-semibold"><Hexagon size={15} /> Reviere in deiner Nähe</p>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          {[['Deine', mine], ['Freund:innen', fr], ['Gesamt', hexes.length]].map(([k, v]) => (
            <div key={k} className="rounded-[16px] bg-[rgba(22,22,24,.05)] py-2"><span className="tnum block text-f20 font-semibold">{v}</span><span className="text-f12 text-grau">{k}</span></div>
          ))}
        </div>
        <p className="mt-2 text-f12 leading-snug text-grau">Jede Live-GPS-Strecke sichert 350-m-Felder. Start & Ziel (je 400 m) bleiben privat, Fremde sehen keine Namen.</p>
        <Press onClick={openLive} className="ink mt-3 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-f14 font-semibold"><Play size={16} /> Revier-Lauf starten</Press>
      </div>
    </motion.div>
  );
}

const selfView = (profile, tr) => ({
  id: 'me', name: profile.name || 'Du', age: profile.age, label: profile.sports.map((s) => SPORTS[s].label).slice(0, 2).join(' & ') || 'Sportler:in', sports: profile.sports, pace: profile.pace,
  dist: null, city: profile.city, photos: profile.photos.length ? profile.photos : [null], prompts: profile.prompts, watch: profile.watch,
  weekly: `${de(tr.weekKm)} km`, goal: profile.goal.type === 'km' ? `${profile.goal.value} km/Woche` : `${profile.goal.value}×/Woche`,
  basics: [[Activity, `Pace ${paceStr(profile.pace)} /km`], [Target, goalStr(profile.goal)], [MapPin, profile.city || '—']],
});

/** So sehen dich andere */
function ProfilVorschau() {
  const { profile, training } = useApp(); const self = useMemo(() => selfView(profile, training), [profile, training]);
  return <div className="px-4 pt-1"><ProfileFlow p={self} me={profile} mode={profile.mode} preview /></div>;
}

/* ────────────────────────────────────────────────────────────────────────────
   24 · APP — Phasen (Intro · Anmeldung · Assistent · App), Zustand, Persistenz, Simulation
   ──────────────────────────────────────────────────────────────────────────── */
const REPLIES = [
  'Klingt gut! Welche Pace schwebt dir vor?',
  'Sehr gern. Ich bin diese Woche ziemlich flexibel.',
  'Haha, genau mein Humor. Schick mir einfach einen Vorschlag über das Plus.',
  'Perfekt. Und danach Kaffee?',
  'Bin dabei – sag einfach, wann.',
];
const MEET = ['Parkeingang Nord', 'Brücke am Fluss', 'Stadion-Vorplatz', 'Uferpromenade', 'Café am Markt', 'Waldparkplatz'];
function chatSession(me, partnerId, idea) {
  const home = me.coords || DEFAULT_CENTER;
  const rnd = mulberry32(hashStr(`${partnerId}:${idea.title}:${idea.start}`));
  const pos = destination(home, 0.8 + rnd() * 1.6, rnd() * 360);
  return { ...idea, id: newId('p_'), short: idea.km ? `${idea.km} km` : idea.title, lat: pos.lat, lng: pos.lng, place: MEET[Math.floor(rnd() * MEET.length)], pace: idea.sport === 'run' || idea.sport === 'trail' ? `${paceStr((me.pace || 330) + 15)} /km` : 'Locker' };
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
  componentDidCatch(error, info) { try { console.error(APP_NAME, error, info && info.componentStack); } catch { /* ignore */ } }
  reset() {
    try { Object.keys(localStorage).filter((k) => k.startsWith('cadence.v2.')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
    location.reload();
  }
  render() {
    if (!this.state.error) return this.props.children;
    const msg = String((this.state.error && this.state.error.message) || this.state.error).slice(0, 160);
    const btn = { height: 50, borderRadius: 999, border: 0, fontSize: 16, fontWeight: 600, width: '100%', cursor: 'pointer' };
    return (
      <div role="alert" style={{ position: 'fixed', inset: 0, background: C.bg, color: C.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px 28px', textAlign: 'center', fontFamily: '-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif' }}>
        <p style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em', margin: 0 }}>Kurz aus dem Takt.</p>
        <p style={{ fontSize: 14, color: '#686C72', margin: '8px 0 0', maxWidth: 320, lineHeight: 1.4 }}>{APP_NAME} ist auf einen Fehler gestoßen. Deine Daten in der Cloud sind sicher.</p>
        <p style={{ fontSize: 12, color: '#686C72', margin: '10px 0 0', maxWidth: 320, wordBreak: 'break-word' }}>{msg}</p>
        <div style={{ marginTop: 22, width: '100%', maxWidth: 320, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" onClick={() => location.reload()} style={{ ...btn, background: C.ink, color: '#fff' }}>Neu laden</button>
          <button type="button" onClick={() => this.reset()} style={{ ...btn, background: 'rgba(22,22,24,.06)', color: C.ink }}>Lokalen Cache zurücksetzen</button>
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
  const [phase, setPhase] = useState(initialPhase);
  const [launch, setLaunch] = useState(initialPhase !== 'intro' && initialPhase !== 'app'); // Launch-Intro bei jedem Start (Onboarding nur für Neue)
  const [uid, setUid] = useState(boot.uid);
  const [profile, setProfileState] = useState(boot.profile);
  const [data, setDataState] = useState(boot.data);
  const [events, setEvents] = useState(boot.events);
  const [tab, setTabState] = useState('home');
  const [visited, setVisited] = useState(() => new Set(['home']));
  const [toast, setToast] = useState(null);
  const [stack, setStack] = useState([]);
  const [layer, setLayer] = useState(null);
  const [chat, setChat] = useState({ open: false, id: null });
  const [liveOpen, setLiveOpen] = useState(false);
  const [workout, setWorkout] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [eventSheet, setEventSheet] = useState(null);
  const [planned, setPlanned] = useState(false);
  const [watchSheet, setWatchSheet] = useState(false);
  const [match, setMatch] = useState(null);
  const [hCode, setHCode] = useState(() => linkCode.nimm()); // Link ?haelfte=…
  const hZu = () => { linkCode.weg(); setHCode(null); };
  useEffect(() => {
    let standalone = false; try { standalone = !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; } catch { /* alte Browser */ }
    Analytics.register({ native: IS_NATIVE, standalone, brand: BRAND.KEY });
    Analytics.track(EV.APP_OPENED, { logged_in: !!boot.uid, phase: initialPhase });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (uid) Analytics.identify(uid); }, [uid]);
  const [typing, setTyping] = useState({});
  const [focusId, setFocusId] = useState(null);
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
    setToast({ id: Date.now() + Math.random(), text, icon });
    toastT.current = setTimeout(() => setToast(null), 2800);
  }, []);
  const onStoreError = useCallback((e) => {
    if (!e) return;
    if (e.code === 'quota') notify('Speicher voll – entferne ein Foto', Camera);
    else if (e.code === 'dating') { const p = profileRef.current; if (p) { const back = p.mode === 'dating' ? 'sport' : 'dating'; profileRef.current = { ...p, mode: back }; setProfileState(profileRef.current); } notify('Dating konnte gerade nicht geändert werden', Heart); }
    else if (e.code === 'username') { if (phaseRef.current === 'app') notify('Dieser @Benutzername ist bereits vergeben', AtSign); }
    else if (e.code === 'network' && Date.now() - netT.current > 30000) { netT.current = Date.now(); notify('Offline – Änderungen werden synchronisiert, sobald du wieder online bist', Info); }
  }, [notify]);
  const flush = useCallback(() => {
    const id = uidRef.current; if (!id) return;
    clearTimeout(saveT.current.p); clearTimeout(saveT.current.d); saveT.current = { p: 0, d: 0 };
    if (profileRef.current) ds.updateProfile(id, profileRef.current).catch(onStoreError);
    if (dataRef.current) ds.saveData(id, dataRef.current).catch(onStoreError);
  }, [onStoreError]);
  const setProfile = useCallback((patch) => {
    const cur = profileRef.current; if (!cur) return;
    const next = { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) };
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
  const enter = useCallback((b) => {
    clearSim(); PEERS.clear();
    uidRef.current = b.uid; profileRef.current = b.profile; dataRef.current = b.data;
    setUid(b.uid); setProfileState(b.profile); setDataState(b.data);
    setEvents(ds.snapshot().events);
    setTabState('home'); setVisited(new Set(['home'])); setChat({ open: false, id: null }); setOriginState({ pos: null, approx: true, asked: false });
    setPhase(b.profile.onboarded ? 'app' : 'wizard');
  }, []);
  const signOut = useCallback(async () => {
    flush(); clearSim();
    await ds.logout();
    // Profil & Daten bleiben bis zur nächsten Anmeldung im Speicher, damit der ausblendende App-Screen
    // sauber weiterrendert; ohne uid wird nichts mehr gespeichert.
    uidRef.current = null; setUid(null); PEERS.clear();
    setChat({ open: false, id: null }); setTicket(null); setEventSheet(null); setPlanned(false); setWatchSheet(false); setMatch(null); setFriendsSheet({ open: false, q: '' }); setUserActions(null); setWorkout(null); setLiveOpen(false);
    setPhase('auth');
  }, [flush]);
  /** Account & alle Daten löschen (Cloud: Storage-Dateien + RPC delete_own_account) – danach abgemeldet. */
  const deleteAccount = useCallback(async () => {
    const id = uidRef.current; if (!id) return false;
    clearTimeout(saveT.current.p); clearTimeout(saveT.current.d); saveT.current = { p: 0, d: 0 };
    try { await ds.deleteAccount(id); } catch { notify('Löschen fehlgeschlagen – bitte erneut versuchen', Trash2); return false; }
    clearSim(); uidRef.current = null; setUid(null); PEERS.clear();
    setChat({ open: false, id: null }); setTicket(null); setEventSheet(null); setPlanned(false); setWatchSheet(false); setMatch(null); setFriendsSheet({ open: false, q: '' }); setUserActions(null); setWorkout(null); setLiveOpen(false);
    setPhase('auth'); notify('Account und alle Daten wurden gelöscht', Trash2);
    return true;
  }, [notify]);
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
    setTabState('home'); setPhase('app');
  };

  /* ── Navigation & Sheets ─────────────────────────────────────────────── */
  const setTab = useCallback((t) => {
    setTabState((cur) => { if (cur !== t) fx.tick(); return t; });
    setVisited((v) => (v.has(t) ? v : new Set([...v, t])));
  }, []);
  const peekTabs = useCallback((ids) => setVisited((v) => (ids.every((t) => v.has(t)) ? v : new Set([...v, ...ids]))), []);
  const openChat = useCallback((id = null, opts = {}) => setChat({ open: true, id, propose: !!opts.propose, pact: !!opts.pact, draft: typeof opts.draft === 'string' ? opts.draft.slice(0, 300) : '' }), []);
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
      desc: `${s.pace ? `Pace: ${s.pace}\n` : ''}Check-in-Code: ${s.code || checkCode(s.id)}\n${APP_NAME} – ${BRAND.TAGLINE}` });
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
        if (/full/.test(String(e && e.message))) { setData((d) => { const j = { ...(d.joined || {}) }; delete j[ev.id]; return { ...d, joined: j, sessions: (d.sessions || []).filter((x) => x.ref !== ev.id) }; }); notify('Diese Session ist leider schon voll', Info); }
        else notify('Keine Verbindung – Zusage wird nicht synchronisiert', Info);
      });
    }
    if (!opts.silent) { fx.sync(); notify(`Du bist dabei · ${ev.title}`, CalendarCheck); }
    if (opts.openPass) setTimeout(() => setTicket(s), 260);
  }, [home, notify, setData]);
  const leaveEvent = useCallback((evId) => {
    setData((d) => { const j = { ...(d.joined || {}) }; delete j[evId]; return { ...d, joined: j, sessions: (d.sessions || []).filter((s) => s.ref !== evId) }; });
    if (CLOUD && /^[0-9a-f-]{36}$/.test(evId)) ds.joinSession(evId, false).catch(() => {});
    notify('Abgesagt', X);
  }, [notify, setData]);
  /** Cloud: echte Sessions aller Nutzer:innen laden (inkl. Teilnehmer-Avataren); eigene Zusagen landen im Kalender. */
  const refreshEvents = useCallback(async () => {
    if (!CLOUD || !uidRef.current) return;
    try {
      const list = await ds.listEvents(); setEvents(list);
      const me = uidRef.current;
      list.filter((e) => e.participants.includes(me) && !(dataRef.current.joined || {})[e.id]).forEach((e) => joinEvent(e, { silent: true, local: true }));
      const missing = [...new Set(list.flatMap((e) => e.people))].filter((x) => !PEERS.has(x)).slice(0, 60);
      if (missing.length) { await ds.fetchPeers(missing, profileRef.current); setPeersVer((v) => v + 1); }
    } catch { /* offline: Cache bleibt */ }
  }, [joinEvent]);
  const saveUserEvent = useCallback(async (ev) => {
    try { setEvents(await ds.saveEvent(ev)); return true; } catch (e) { onStoreError(e); return false; }
  }, [onStoreError]);
  const deleteUserEvent = useCallback(async (id) => {
    try { setEvents(await ds.deleteEvent(id)); } catch (e) { onStoreError(e); }
    setData((d) => { const j = { ...(d.joined || {}) }; delete j[id]; return { ...d, joined: j, sessions: (d.sessions || []).filter((s) => s.ref !== id) }; });
    notify('Session gelöscht', Trash2);
  }, [notify, onStoreError, setData]);

  /* ── Chat ────────────────────────────────────────────────────────────── */
  const commitMessage = useCallback(async (chatId, msg) => {
    const id = uidRef.current; if (!id) return;
    if (CLOUD) { // optimistisch anzeigen, dann in Supabase speichern (Realtime liefert sie dem Gegenüber)
      if (msg.type !== 'accept') setData((d) => ({ ...applyMessage(d, id, chatId, { ...msg, pending: true }), reads: { ...d.reads, [chatId]: msg.ts } }));
      const mark = (patch) => setData((d) => ({ ...d, chats: { ...d.chats, [chatId]: (d.chats[chatId] || []).map((x) => (x.id === msg.id ? { ...x, ...patch } : x)) } }));
      try { await ds.sendMessage(id, chatId, msg); if (uidRef.current === id) mark({ pending: false }); }
      catch { if (uidRef.current === id) { mark({ pending: false, failed: true }); notify('Nachricht nicht gesendet – keine Verbindung', Send); } }
      return;
    }
    flush();
    try {
      const stored = await ds.sendMessage(id, chatId, msg);
      if (uidRef.current !== id) return;
      setData((d) => ({ ...d, chats: { ...d.chats, [chatId]: stored.chats[chatId] }, reads: msg.from === 'me' ? { ...d.reads, [chatId]: msg.ts } : d.reads }));
    } catch (e) { onStoreError(e); }
  }, [flush, onStoreError, setData, notify]);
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
      sessions: [...(d.sessions || []).filter((x) => x.ref !== s.ref), s],
    }));
    fx.sync(); notify(`Bestätigt: ${liveLabel(s)}`, CalendarCheck);
    return p;
  }, [notify, setData]);
  const acceptProposal = useCallback((chatId, mid) => {
    const m = (dataRef.current.chats[chatId] || []).find((x) => x.id === mid); if (!m || m.status === 'accepted') return;
    confirm(chatId, mid, m.session);
    if (CLOUD) { commitMessage(chatId, { id: msgId(), from: 'me', type: 'accept', ref: mid, ts: Date.now() }); return; }
    reply(chatId, `Top, ist eingetragen. Bis ${WDL[new Date(m.session.start).getDay()]}!`, 1300);
  }, [confirm, reply, commitMessage]);
  const sendProposal = useCallback((chatId, s) => {
    const msg = { id: msgId(), from: 'me', type: 'proposal', session: s, status: 'pending', ts: Date.now() };
    commitMessage(chatId, msg);
    if (CLOUD) return; // echte Zusage kommt per Realtime
    later(() => setTyping((t) => ({ ...t, [chatId]: true })), 700);
    later(() => { setTyping((t) => ({ ...t, [chatId]: false })); confirm(chatId, msg.id, s); }, 2300);
    later(() => commitMessage(chatId, { id: msgId(), from: chatId, type: 'text', text: `Bin dabei! ${WDL[new Date(s.start).getDay()]} um ${timeStr(s.start)} passt perfekt.`, ts: Date.now() }), 2600);
  }, [commitMessage, later, confirm]);
  const proposeSession = useCallback((chatId, idea) => sendProposal(chatId, chatSession(profileRef.current, chatId, idea)), [sendProposal]);
  /** Freund:in mit 1 Tap zu einer Session einladen (als Session-Vorschlag im Chat). */
  const inviteToSession = useCallback((fid, s) => {
    sendProposal(fid, { id: newId('p_'), sport: s.sport, title: s.title, short: /km/.test(s.dist || '') ? s.dist : s.title, start: s.start, dur: s.dur || 60, lat: s.lat, lng: s.lng, place: s.place || '', pace: s.pace || '' });
    const p = byId(fid); fx.tick(); notify(`Einladung an ${p ? p.name : 'deine Freund:in'} gesendet`, Send);
  }, [sendProposal, notify]);

  /* ── Matches ─────────────────────────────────────────────────────────── */
  const like = useCallback((p, note, ctx) => {
    const day = dayKey(); const now = Date.now();
    const context = ctx && ctx.kind === 'prompt' ? ctx.p.a : ctx && ctx.kind === 'photo' ? 'Zu deinem Foto' : null;
    setData((d) => ({ ...d, likes: { ...d.likes, [p.id]: { at: now, day, note: note || null } } }));
    if (CLOUD) { // Like in Supabase; ein Trigger legt bei Gegenseitigkeit das Match an
      ds.like(uidRef.current, p.id, note, context).then((r) => {
        if (r.matched) { setData((d) => ({ ...d, matches: { ...d.matches, [p.id]: { at: r.at || Date.now(), day, via: 'like' } } })); fx.match(); setMatch(p); socialLoad.current(false); }
        else notify(profileRef.current.mode === 'dating' ? `Like an ${p.name} gesendet` : `Trainingsanfrage an ${p.name} gesendet`, profileRef.current.mode === 'dating' ? Heart : Send);
      }).catch(() => notify('Keine Verbindung – Like nicht gesendet', Heart));
      return;
    }
    const first = note ? [{ id: newId('m_'), from: 'me', type: 'text', text: note, context, ts: now }] : [];
    const makeMatch = () => setData((d) => ({ ...d, matches: { ...d.matches, [p.id]: { at: Date.now(), day, via: 'like' } }, chats: { ...d.chats, [p.id]: d.chats[p.id] || first } }));
    if (p.likesYou) {
      later(() => { makeMatch(); fx.match(); setMatch(p); }, 420);
    } else {
      notify(profileRef.current.mode === 'dating' ? `Like an ${p.name} gesendet` : `Trainingsanfrage an ${p.name} gesendet`, profileRef.current.mode === 'dating' ? Heart : Send);
      if (hashStr(`${p.id}:${uidRef.current}`) % 2 === 0) {
        later(() => {
          makeMatch();
          commitMessage(p.id, { id: newId('m_'), from: p.id, type: 'text', text: `Hey! Danke für ${note ? 'deine Nachricht' : 'dein Like'} – wie wär’s mit einer gemeinsamen Session?`, ts: Date.now() });
          fx.match(); notify(`Neues Match mit ${p.name}`, Heart);
        }, 9000);
      }
    }
  }, [later, notify, setData, commitMessage]);
  const pass = useCallback((p) => setData((d) => ({ ...d, passes: { ...d.passes, [p.id]: { at: Date.now(), day: dayKey() } } })), [setData]);

  /* ── Freunde, Melden, Blockieren ─────────────────────────────────────── */
  const respondFriend = useCallback(async (pid, accept) => {
    const id = uidRef.current; if (!id) return;
    setData((d) => { const f = { ...(d.friends || {}) }; if (accept) f[pid] = { ...(f[pid] || {}), status: 'accepted', dir: 'in', at: Date.now() }; else delete f[pid]; return { ...d, friends: f }; });
    const p = byId(pid);
    if (accept) { fx.sync(); notify(`Du und ${p ? p.name : 'deine Freund:in'} seid jetzt befreundet`, UserCheck); Analytics.track(EV.FRIEND_REQUEST_ACCEPTED); }
    if (CLOUD) { try { await ds.respondFriend(id, pid, accept); } catch { notify('Keine Verbindung – bitte erneut versuchen', Info); socialLoad.current(false); } }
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
      } catch {
        setData((d) => { const f = { ...(d.friends || {}) }; delete f[p.id]; return { ...d, friends: f }; });
        notify('Anfrage nicht gesendet – keine Verbindung', UserPlus);
      }
      return;
    }
    later(() => { // Demo-Modus: die Demo-Person nimmt nach kurzer Zeit an
      setData((d) => ((d.friends || {})[p.id] ? { ...d, friends: { ...d.friends, [p.id]: { status: 'accepted', dir: 'out', at: Date.now() } } } : d));
      fx.match(); notify(`${p.name} hat deine Anfrage angenommen`, UserCheck);
    }, 3200);
  }, [later, notify, respondFriend, setData]);
  const reportUser = useCallback(async (p, reason) => {
    try { await ds.report(uidRef.current, p.id, reason); notify('Meldung gesendet · danke!', Flag); return true; }
    catch { notify('Meldung nicht gesendet – keine Verbindung', Flag); return false; }
  }, [notify]);
  const blockUser = useCallback(async (p) => {
    try { await ds.block(uidRef.current, p.id); } catch { notify('Blockieren fehlgeschlagen – keine Verbindung', Ban); return false; }
    setData((d) => { const f = { ...(d.friends || {}) }; delete f[p.id]; return { ...d, blocked: { ...(d.blocked || {}), [p.id]: true }, friends: f }; });
    setChat((c) => (c.id === p.id ? { open: false, id: null } : c));
    setMatch((m) => (m && m.id === p.id ? null : m));
    notify(`${p.name} ist blockiert`, Ban);
    return true;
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
        const newMatch = Object.keys(s.matches).find((pid) => !(before.matches || {})[pid]);
        const newReq = Object.keys(s.friends).find((pid) => s.friends[pid].dir === 'in' && s.friends[pid].status === 'pending' && !(before.friends || {})[pid]);
        const accepted = Object.keys(s.friends).find((pid) => s.friends[pid].status === 'accepted' && (before.friends || {})[pid] && before.friends[pid].status !== 'accepted');
        if (newMatch && byId(newMatch)) { fx.match(); setMatch(byId(newMatch)); }
        else if (newReq && byId(newReq)) notify(`Freundschaftsanfrage von ${byId(newReq).name}`, UserPlus);
        else if (accepted && byId(accepted)) notify(`${byId(accepted).name} hat deine Anfrage angenommen`, UserCheck);
      }
      setData((d) => {
        const chats = { ...s.chats };
        Object.entries(d.chats || {}).forEach(([cid, list]) => {
          const extra = (list || []).filter((m) => m.pending && !(chats[cid] || []).some((r) => r.id === m.id));
          if (extra.length) chats[cid] = [...(chats[cid] || []), ...extra].sort((a, b) => a.ts - b.ts);
        });
        return { ...d, matches: s.matches, friends: s.friends, blocked: s.blocked, likes: { ...d.likes, ...s.likes }, chats, sessions: [...(d.sessions || []).filter((x) => x.kind !== 'chat'), ...s.chatSessions] };
      });
      setPeersVer((v) => v + 1);
    } catch { /* offline: Cache bleibt */ }
  };
  const onRemoteMessage = useRef(() => {});
  onRemoteMessage.current = (row) => {
    const me = uidRef.current; if (!me || !row || !dataRef.current) return;
    const peer = row.sender_id === me ? row.receiver_id : row.sender_id;
    if ((dataRef.current.blocked || {})[peer]) return;
    const m = msgFromRow(row, me);
    setData((d) => applyMessage({ ...d, chats: { ...d.chats, [peer]: (d.chats[peer] || []).map((x) => (x.id === m.id ? { ...x, pending: false } : x)) } }, me, peer, m));
    if (row.sender_id === me) return;
    taktSignal('nachricht');
    const show = () => {
      const p = byId(peer); if (!p) return;
      if (m.type === 'accept') { fx.sync(); notify(`${p.name} hat zugesagt · im Kalender`, CalendarCheck); return; }
      if (!(chatRef.current.open && chatRef.current.id === peer)) notify(`${p.name}: ${m.type === 'proposal' ? 'Session-Vorschlag' : m.text}`, m.type === 'proposal' ? CalendarPlus : Send);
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
      if (b === undefined) return; // offline: Cache weiterverwenden
      if (b === null) { if (uidRef.current) signOut(); return; }
      if (b.uid !== uidRef.current) { enter(b); return; }
      profileRef.current = b.profile; setProfileState(b.profile); // gleiche Person: Stand aus der Cloud übernehmen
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
  // Deep Link ?duel=CODE → bis nach Registrierung/Login merken, dann Vorschau; Annehmen macht euch zu Freund:innen und startet den Pact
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
    let off = false;
    const drop = () => { try { localStorage.removeItem(DUEL_KEY); } catch { /* privater Modus */ } };
    ds.duelPreview(code).then((p) => {
      if (off) return;
      if (!p) { drop(); notify('Duell-Link nicht gefunden', Info); return; }
      if (p.own) { drop(); notify('Das ist dein eigener Duell-Link – teile ihn mit deinem Gegenüber', Swords); return; }
      if (p.used || p.expired) { drop(); notify(p.used ? 'Dieser Duell-Link wurde schon angenommen' : 'Dieser Duell-Link ist abgelaufen', Info); return; }
      Analytics.track(EV.DUEL_LINK_OPENED, { type: String(p.target_type || 'sessions'), days: num0(p.days) });
      setDuel({ ...p, code });
    }).catch(() => {});
    return () => { off = true; };
  }, [phase, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const closeDuel = useCallback((accepted) => {
    try { localStorage.removeItem(DUEL_KEY); } catch { /* privater Modus */ }
    setDuel(null);
    if (accepted) { socialLoad.current(false); }
  }, []);
  // Deep Link ?club=CODE (Einladungs-/Teilen-Link) → nach dem Login direkt das ClubSheet öffnen
  useEffect(() => {
    if (phase !== 'app' || typeof location === 'undefined') return;
    const sp = new URLSearchParams(location.search); const code = (sp.get('club') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80); if (!code) return;
    sp.delete('club'); history.replaceState(null, '', `${location.pathname}${sp.toString() ? `?${sp}` : ''}${location.hash}`);
    hub.openCode(code).then((ok) => { if (!ok) notify('Einladung nicht gefunden', Info); });
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  /* ── Aktivitäten: Apple Health (iOS-App) · .GPX & manuell (Web) → lokal + Supabase ── */
  const [hk, setHk] = useState(null);
  const addActivities = useCallback(async (list, opts = {}) => {
    const id = uidRef.current; if (!id || !dataRef.current || !list || !list.length) return 0;
    const have = new Map((dataRef.current.activities || []).map((x) => [x.id, x]));
    const fresh = list.filter((x) => { const o = have.get(x.id); return !o || o.km !== x.km || o.min !== x.min || (x.hr && o.hr !== x.hr); }).map((x) => ({ ...x, synced: false }));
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
      } catch (e) { if (!opts.silent) notify('Auf diesem Gerät gespeichert – Sync folgt, sobald die Verbindung steht', Info); onStoreError(e); }
    }
    return fresh.length;
  }, [notify, onStoreError, setData]);
  // Cloud: offene Aktivitäten hochladen, eigene Aktivitäten (auch von anderen Geräten) holen
  const syncActs = useCallback(async () => {
    const id = uidRef.current; if (!CLOUD || !id || !dataRef.current) return;
    const pending = (dataRef.current.activities || []).filter((x) => x.synced === false);
    try {
      if (pending.length) await ds.saveActivities(id, pending);
      const remote = await ds.listActivities(id);
      if (uidRef.current !== id || !remote) return;
      const done = new Set(pending.map((x) => x.id));
      setData((d) => {
        const m = new Map((d.activities || []).map((x) => [x.id, done.has(x.id) ? { ...x, synced: true } : x]));
        remote.forEach((x) => { const o = m.get(x.id); if (!o || o.synced !== false) m.set(x.id, x); });
        return { ...d, activities: [...m.values()].sort((a, b) => b.start - a.start).slice(0, 500) };
      });
    } catch { /* offline oder Tabelle „activities“ fehlt noch: lokal bleibt alles erhalten */ }
  }, [setData]);
  useEffect(() => {
    if (!CLOUD || !uid || phase !== 'app') return undefined;
    syncActs();
    const onVis = () => { if (document.visibilityState === 'visible') syncActs(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [uid, phase, syncActs]);
  // iOS-App: Apple Health beim Start, bei Rückkehr in die App und alle 15 min lesen
  const hkBusy = useRef(false);
  const hkSync = useCallback(async (manual = false) => {
    if (!IS_NATIVE || hkBusy.current || !uidRef.current || !profileRef.current || !profileRef.current.watch) return;
    hkBusy.current = true;
    try {
      const h = await HealthBridge.read();
      if (!h) throw new Error('unavailable');
      setHk(h);
      await addActivities(h.workouts.map((w) => withAnalysis(w, profileRef.current, null)), { silent: true });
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
  const daily = useMemo(() => (profile && data ? dailyProfiles(profile, data, now) : { todays: [], remaining: [], total: 0 }), [profile, data, now, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const unread = useMemo(() => (data ? chatIds(data).filter((id) => isUnread(data, id)).length : 0), [data, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const friendIds = useMemo(() => (data ? Object.keys(data.friends || {}).filter((id) => data.friends[id].status === 'accepted' && !(data.blocked || {})[id] && byId(id)) : []), [data, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const friendReqs = useMemo(() => (data ? Object.keys(data.friends || {}).filter((id) => data.friends[id].status === 'pending' && data.friends[id].dir === 'in' && !(data.blocked || {})[id]).length : 0), [data]);
  // Belegte Stunden: Anfang und Ende stempelt der Server
  const stunden = useStunden({ uid, active: phase === 'app', setData, notify });
  const haelften = useHaelften({ uid, active: phase === 'app', notify });
  // Menschen, mit denen ihr eine Hälfte teilt, dürfen euch schreiben (Treffpunkt klären)
  useEffect(() => {
    const k = {}; haelften.liste.forEach((h) => { const id = h.meine ? h.mitId : h.dabei ? h.vonId : null; if (id && h.status === 'taken') k[id] = { art: 'training', at: h.start }; });
    const ids = Object.keys(k); if (JSON.stringify((dataRef.current || {}).kontakte || {}) !== JSON.stringify(k)) setData((d) => ({ ...d, kontakte: k }));
    const fehlt = [...new Set([...ids, ...haelften.liste.map((h) => h.vonId).filter(Boolean)])].filter((id) => id !== uid && !PEERS.has(id)); if (fehlt.length && ds.cloud) ds.fetchPeers(fehlt, profileRef.current).then(() => setPeersVer((v) => v + 1)).catch(() => {});
  }, [haelften.liste]); // eslint-disable-line react-hooks/exhaustive-deps
  // Pacts: verbindliche 1v1-Wetten (Supabase)
  const pacts = usePacts({ uid, active: phase === 'app', notify });
  const pactWait = ((pacts && pacts.list) || EMPTY_LIST).some((p) => p.status === 'pending' && p.opponent === uid);

  const ctx = {
    uid, profile, data, events, setProfile, setData, notify, training, sessions, upcoming, daily, typing, home, origin, setOrigin,
    tab, setTab, openChat, markRead, openPass: setTicket, openEvent: setEventSheet, openPlanned: () => setPlanned(true), openWatch: () => setWatchSheet(true),
    focusId, clearFocus: () => setFocusId(null), focusMatch: (id) => { setFocusId(id); setTab('matches'); },
    joinEvent, leaveEvent, saveUserEvent, deleteUserEvent, saveToCalendar, sendText, proposeSession, acceptProposal, like, pass,
    signOut, switchTo,
    peersVer, friendIds, friendReqs, openFriends: (q = '') => setFriendsSheet({ open: true, q }), requestFriend, respondFriend,
    openUserActions: setUserActions, reportUser, blockUser, inviteToSession, refreshEvents, deleteAccount, addActivities, hk, hkSync, hub,
    openLive: () => setLiveOpen(true), openWorkout: setWorkout, stunden, haelften, pacts,
  };

  const depth = stack.length;
  // Hintergrund bei offenem Sheet nur abdunkeln (opacity) – kein Skalieren des ganzen DOMs; folgt beim Ziehen dem Finger
  const sunk = depth > 0;
  const sinkMv = useMotionValue(0);
  useEffect(() => { const c = animate(sinkMv, sunk ? 1 : 0, SHEET_IN); return () => c.stop(); }, [sunk, sinkMv]);
  const rootDim = useTransform([sinkMv, sheetPull], ([s, p]) => Math.max(0, 0.22 * s * (1 - p)));
  const surfaceRadius = compact ? 0 : 28;
  const introDone = (patch) => { ds.setDevice({ introSeen: true, ...patch }); setPhase('auth'); };
  const showStatus = !compact;
  return (
    <PhoneFrame compact={compact} scale={scale}>
      <GlobalStyles />
      <div ref={probe} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 w-0" style={{ height: 'var(--top)' }} />
      <SheetCtx.Provider value={sheetCtx}>
        <LayerCtx.Provider value={layer}>
          <AppCtx.Provider value={ctx}>
            <motion.div className="absolute inset-0 overflow-hidden" style={{ borderRadius: surfaceRadius }}>
              <AnimatePresence mode="wait" initial={false}>
                {phase === 'intro' && (
                  <motion.div key="intro" className="absolute inset-0" exit={{ opacity: 0, scale: 1.06, transition: { duration: 0.55, ease: EASE } }}>
                    <TaktStart onLogin={() => introDone()} onDone={(start) => introDone({ start })} />
                  </motion.div>
                )}
                {phase === 'auth' && (
                  <motion.div key="auth" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.45, ease: EASE } }}>
                    <AuthScreen onAuthed={enter} restoring={restoring} />
                  </motion.div>
                )}
                {phase === 'wizard' && profile && (
                  <motion.div key="wizard" className="absolute inset-0" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, scale: 1.08, transition: { duration: 0.55, ease: EASE } }} transition={{ duration: 0.45, ease: EASE }}>
                    <Wizard profile={profile} setProfile={setProfile} onFinish={finishOnboarding} onExit={signOut} notify={notify} />
                  </motion.div>
                )}
                {phase === 'app' && profile && data && (
                  <motion.div key="app" data-warp-root="" className="ambient absolute inset-0" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7, ease: EASE }}>
                    <TorqueLayer />
                    <SwipeTabs tab={tab} tabs={TAB_IDS} onTab={setTab} onPeek={peekTabs}>
                      {TAB_IDS.map((t) => visited.has(t) && (
                        <TabPane key={t} id={t} active={tab === t}>
                          {t === 'home' && <HomeTab />}
                          {t === 'community' && <CommunityTab active={tab === 'community'} />}
                          {t === 'matches' && <MatchesTab active={tab === 'matches'} />}
                          {t === 'profile' && <ProfilTab Vorschau={ProfilVorschau} />}
                        </TabPane>
                      ))}
                    </SwipeTabs>
                    {tab !== 'community' && <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[40]" style={{ height: 'calc(var(--top) + 6px)', background: 'linear-gradient(rgba(251,249,244,.94), rgba(251,249,244,.6) 60%, rgba(251,249,244,0))' }} />}
                    <TabBar tab={tab} onTab={setTab} unread={unread} pactWait={pactWait} onChat={() => openChat(null)} />
                  </motion.div>
                )}
              </AnimatePresence>
              <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-[70] bg-black" style={{ opacity: rootDim }} />
              <AnimatePresence>{launch && phase !== 'intro' && <LaunchIntro key="launch" onDone={() => setLaunch(false)} />}</AnimatePresence>
            </motion.div>
            <AnimatePresence>{hCode && phase !== 'wizard' && !(launch && phase === 'app') && (
              <motion.div key="haelfte" className="absolute inset-0 z-[990]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }}>
                <HaelfteSeite key={phase === 'app' ? 'app' : 'gast'} code={hCode} angemeldet={phase === 'app'} onZu={phase === 'app' ? hZu : null} onKonto={hZu} onFertig={() => haelften.lade()} />
              </motion.div>
            )}</AnimatePresence>
            <div ref={setLayer} className="pointer-events-none absolute inset-0 z-[1000]" />
            {phase === 'app' && profile && data && (
              <>
                <MessagesSheet open={chat.open} chatId={chat.id} propose={!!chat.propose} pact={!!chat.pact} draft={chat.draft || ''} onClose={() => setChat((c) => ({ ...c, open: false }))} onChat={(id) => setChat({ open: true, id })} />
                <EventSheet ev={eventSheet} onClose={() => setEventSheet(null)} />
                <PlannedSheet open={planned} onClose={() => setPlanned(false)} />
                <EventPassSheet s={ticket} onClose={() => setTicket(null)} />
                <Sheet open={watchSheet} onClose={() => setWatchSheet(false)} title="Watch" subtitle="Verbinde deinen Rhythmus">
                  <div className="px-5 pt-2">
                    <WatchHub value={profile.watch} onConnect={(w) => { setProfile({ watch: w }); notify('Apple Health aktiv', Watch); }} onDisconnect={() => { setProfile({ watch: null }); notify('Apple Health getrennt', Watch); }} />
                    {IS_NATIVE && profile.watch && <Press onClick={() => hkSync(true)} className="soft mt-4 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-f14 font-semibold"><RotateCcw size={16} /> Jetzt synchronisieren{hk ? ` · ${timeStr(hk.at)}` : ''}</Press>}
                    <ActivityLogger />
                  </div>
                </Sheet>
                <MatchOverlay p={match} onClose={() => setMatch(null)} onAction={(kind, drink) => {
                  const p = match; setMatch(null); if (!p) return;
                  Haptics.tap(); Analytics.track(EV.ICEBREAKER_TAPPED, { kind, where: 'match', drink: drink || 'none' });
                  if (kind === 'sunday_run') { proposeSession(p.id, sundayIdea(drink)); Scenes.play({ type: 'drink', kind: drink, text: `Sunday Run + ${(DRINKS[drink] || DRINKS.coffee).label} vorgeschlagen` }); }
                  if (kind === 'revier_duel') sendText(p.id, duelText(firstName(p.name)));
                  setTimeout(() => openChat(p.id, kind === 'duo_pact' ? { pact: true } : {}), 280);
                }} />
                <FriendsSheet open={friendsSheet.open} query={friendsSheet.q} onClose={() => setFriendsSheet((f) => ({ ...f, open: false }))} />
                <DuelInviteSheet duel={duel} onClose={closeDuel} />
                <UserActionsSheet target={userActions} onClose={() => setUserActions(null)} />
                <ClubSheet />
                <CreateClubSheet />
                <LiveSessionSheet open={liveOpen} onClose={() => setLiveOpen(false)} />
                <WorkoutSheet act={workout} onClose={() => setWorkout(null)} />
                <SceneHost />
                <BrandSplash />
              </>
            )}
            <Toast toast={toast} depth={depth} />
          </AppCtx.Provider>
        </LayerCtx.Provider>
      </SheetCtx.Provider>
      {showStatus && <StatusBar light={depth > 0} />}
      {showStatus && <span aria-hidden className="absolute left-1/2 top-[11px] z-[1201] h-[36px] w-[124px] -translate-x-1/2 rounded-full bg-black" />}
      {showStatus && <span aria-hidden className={`pointer-events-none absolute bottom-[8px] left-1/2 z-[1201] h-[5px] w-[136px] -translate-x-1/2 rounded-full transition-colors duration-300 ${depth > 0 ? 'bg-black/80' : 'bg-obsidian/85'}`} />}
    </PhoneFrame>
  );
}
