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
import React, { useState, useEffect, useRef, useMemo, useCallback, useId, useContext, memo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion, useDragControls, useAnimationControls, useMotionValue, useSpring, useTransform, animate, motionValue } from 'framer-motion';
import qrcode from 'qrcode-generator';
import { BRAND } from './brand.js';
import { Analytics, EV, bucket } from './analytics.js';
import { AthleticTwin5D, PactOrbit5D, MiniConstellation, MiniPactRings } from './src/components/AthleticTwin5D.jsx';
import SpatialHome3D from './src/components/SpatialHome3D.jsx';
import FlutedGlass3D from './src/components/FlutedGlass3D.jsx';
import { SwipeTabs, TabPane, LiquidPill, TorqueLayer, HoldDial, TorqueSwipe, Shockwave3D, warp, driveTabPill } from './src/components/SpatialMotion.jsx';
import { Avran5DField, shockFrom } from './src/components/avran-fx/Avran5DField.tsx';
import { LiquidGlass5D } from './src/components/avran-fx/LiquidGlass5D.tsx';
import { ChatOrb5D } from './src/components/avran-fx/ChatOrb5D.tsx';
import { AvranProvider, gateLive } from './src/avran/bridge.tsx';
import { HeroGenome, StreakRow, useZen, AvranSheets, ForgeStage } from './src/components/genome/AvranHome.tsx';
import { ProfileGlass } from './src/components/profile/ProfileGlass.tsx';
import { CityVessel } from './src/components/community/CityVessel.tsx';
import { PactLevel, Kintsugi } from './src/components/chat/PactLevel.tsx';
import { VibeVeil, ResonanceOrb, useVibeFirst, setVibeFirst } from './src/components/matches/MatchFx.tsx';
import { HexTerrain3D } from './src/components/revier/HexTerrain3D.tsx';
import { PaceHorizon } from './src/components/training/PaceHorizon.tsx';
import { clearLive, readLive, saveLive } from './src/training/liveStore.ts';
import { splitGlass, sealWax } from './src/components/avran-fx/fxMoments.ts';
import {
  House, Users, UserRound, Watch, Plus, Check, X, ChevronRight, ChevronLeft, ChevronDown, MapPin, LocateFixed,
  Clock, CalendarDays, CalendarPlus, Activity, Heart, Send, BadgeCheck, Footprints, Dumbbell, Bike, Timer,
  Mountain, Trophy, Zap, Sparkles, Pencil, TrendingUp, Route, Search, Lock, ShieldCheck, Medal, Target, Coffee, Leaf, MessageCircle, Eye,
  EyeOff, Waves, SlidersHorizontal, Map as MapIcon, List, Ticket, LogOut, ArrowLeftRight, RotateCcw,
  Volume2, Camera, Trash2, Mail, ArrowRight, HeartPulse, Sunrise, Loader2, Info, Navigation, Minus, Hourglass,
  CircleCheck, UserPlus, ScanFace, Copy, ArrowUp, CalendarCheck, Ellipsis, Share, QrCode, Flag, Ban, AtSign, FileText, UserCheck, Euro,
  PersonStanding, Crown, HandHeart, Pause, Play, Square,
  Hexagon, Signature, Gift, Sailboat, TreePine, MountainSnow, Flower2, Swords, Goal, Dribbble, Volleyball,
} from 'lucide-react';

/* ────────────────────────────────────────────────────────────────────────────
   0 · BACKEND-KONFIGURATION
   Beide Werte gesetzt → Supabase (Cloud, geräteübergreifend). Beide leer ("") → lokaler Demo-Modus.
   Der Publishable/Anon-Key ist für den Browser bestimmt; geschützt wird über Row Level Security (supabase.sql).
   ──────────────────────────────────────────────────────────────────────────── */
const SUPABASE_URL = process.env.CAD_URL || "https://tjyhqmadpuxvghuepexp.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__ZD5kavcIoh89te6NKpr9A_WMpPp36c";
/** Optional: Registrierung nur mit Einladungscode (Prüfung im Client; Codes ohne Beachtung der Groß-/Kleinschreibung). */
const REQUIRE_INVITE_CODE = true;
const INVITE_CODES = ['CADENCE-BETA', `${BRAND.APP_NAME}-BETA`];
/** Sichtbarer App-Name (zentral in brand.js) */
const APP_NAME = BRAND.APP_NAME;
const CLOUD = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
/** supabase-js v2 als ESM vom CDN (versioniert); zweite Quelle als Ausweichweg. */
const SUPABASE_ESM = process.env.CAD_ESM ? [process.env.CAD_ESM] : ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm', 'https://esm.sh/@supabase/supabase-js@2.120.0'];
/** Native Hülle (Capacitor/iOS): Plugins nur dort – im Web bleiben alle Aufrufe stumm. */
const IS_NATIVE = (() => {
  try { const Cap = typeof window !== 'undefined' && window.Capacitor; return !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform()); } catch { return false; }
})();
const capPlugins = {};
function capPlugin(name) {
  if (!IS_NATIVE) return null;
  if (capPlugins[name]) return capPlugins[name];
  try {
    const Cap = window.Capacitor;
    const p = (Cap.Plugins && Cap.Plugins[name]) || (typeof Cap.registerPlugin === 'function' ? Cap.registerPlugin(name) : null);
    if (p) capPlugins[name] = p;
    return p || null;
  } catch { return null; }
}
/** Native Haptik (Capacitor Haptics): 'light' | 'medium' | 'success'. Im Web → false, der Aufrufer nutzt seinen Fallback. */
function triggerHaptic(type = 'light') {
  const H = capPlugin('Haptics'); if (!H) return false;
  try {
    const r = type === 'success' ? H.notification({ type: 'SUCCESS' }) : type === 'error' ? H.notification({ type: 'ERROR' }) : H.impact({ style: type === 'medium' ? 'MEDIUM' : 'LIGHT' });
    if (r && typeof r.catch === 'function') r.catch(() => {});
    return true;
  } catch { return false; }
}
/** HTML-Escaping für jeden dynamischen String, der als rohes HTML in den DOM geht (Leaflet-Icons). JSX escapt selbst. */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
/** Nur https-Bild-URLs ohne Sonderzeichen (fremde Profile, Sessions). */
const safeUrl = (u) => typeof u === 'string' && /^https:\/\/[^\s"'()<>\\]+$/.test(u);

/* ────────────────────────────────────────────────────────────────────────────
   1 · FOTOS (Unsplash, ruhige cineastische Sport-Ästhetik)
   ──────────────────────────────────────────────────────────────────────────── */
const P = {
  // Porträts
  sarah: '1544005313-94ddf0286df2', lena: '1548690312-e3b507d8c110', mia: '1534528741775-53994a69daeb',
  clara: '1438761681033-6461ffad8d80', nora: '1494790108377-be9c29b29330', emma: '1580489944761-15a19d654956',
  jule: '1517841905240-472988babdf9', noah: '1559166631-ef208440c75a', lukas: '1539571696357-5a69c17a67c6',
  ben: '1599566150163-29194dcaad36', tom: '1507003211169-0a1dd7228f2d', amir: '1500648767791-00dcc994a43e',
  leon: '1506794778202-cad84cf45f1d', sofia: '1524504388940-b1c1722653e1', kai: '1552058544-f2b08422138a',
  lea: '1529626455594-4ff0802cfb7e',
  // Szenen für Profile
  trailHill: '1530143311094-34d807799e8f', valley: '1470071459604-3b5ec3a7fe05', overhead: '1541534741688-6078c6bfb5c5',
  barbellBack: '1574680096145-d05b474e2155', court: '1595435934249-5df7ed86e1c0', clay: '1554068865-24cecd4e34b8',
  coastRide: '1541625602330-2277a4c46182', openWater: '1438029071396-1e831a7fa6d8', boxJumps: '1536922246289-88c42f957773',
  barbellLegs: '1517838277536-f5f99be501cd', streetRun: '1571008887538-b36bb32f4571', sunsetRun: '1594882645126-14020914d58d',
  cable: '1571731956672-f2b94d7dd0cb', grip: '1549060279-7e168fcee0c2', deadlift: '1517836357463-d25dfeac3438',
  ropes: '1434596922112-19c563067271', trackAerial: '1502904550040-7534597429ae', gravel: '1486218119243-13883505764c',
  forestRide: '1534787238916-9ba6764efd4f', spin: '1520877880798-5ee004e3f11e', hikers: '1501554728187-ce583db33af7',
  mist: '1448375240586-882707db888b', row: '1583454110551-21f2fa2afe61', pullups: '1526506118085-60ce8714f8c5',
  // Communities & Events
  runSunrise: '1513593771513-7b58b6c4af38', forest: '1441974231531-c6227db76b6e', hybrid: '1534438327276-14e5300c3a48',
  peloton: '1517649763962-0c623066013b', nightRun: '1552674605-db6ffd4facb5', tennis: '1622279457486-62dcc4a431d6',
  marathon: '1452626038306-9aae5e071dd3', dumbbells: '1576678927484-cc907957088c', track: '1461896836934-ffe607ba8211',
  stairs: '1476480862126-209bfaa8edc8', duskRun: '1502224562085-639556652f33', pool: '1519315901367-f34ff9154487',
};
/** Bild-URL: Unsplash-ID, eigenes Foto (data:/blob:) oder lokaler Ordner (window.CADENCE_LOCAL_IMAGES). */
const ph = (id, tier = 'p') => {
  if (!id) return '';
  if (/^(data:|blob:|https?:)/.test(id)) return id;
  const local = typeof window !== 'undefined' && window.CADENCE_LOCAL_IMAGES;
  if (local) return `${local}${id}${tier === 'a' ? '-a' : ''}.jpg`;
  return tier === 'a'
    ? `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=faces&w=240&h=240&q=70`
    : `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=72`;
};

/* ────────────────────────────────────────────────────────────────────────────
   2 · MARKE & DESIGN-TOKENS
   ──────────────────────────────────────────────────────────────────────────── */
/* Wortmarke aus dem Original-Logo (Vektor, pro Buchstabe). Das „A“ ist in Körper und Nadel zerlegt,
   damit die Metronom-Nadel um ihren Drehpunkt schwingen kann (Drehpunkt = Mitte der Achse). */
const WM_H = 440, WM_X = BRAND.WORDMARK.x0, WM_W = BRAND.WORDMARK.w;
const WM = BRAND.WORDMARK.letters;
const A_BODY = "M525 12C516 18 490 63 477 95C476 97 473 105 471 111C463 129 455 149 453 158C452 160 449 169 446 179C443 188 439 200 437 206C435 212 432 221 430 227C429 232 424 245 421 255C418 265 415 275 415 276C414 278 411 289 407 302C403 315 398 327 397 331C396 334 395 340 394 344C389 360 381 379 374 391C372 394 370 397 370 398C368 403 359 411 352 415C346 417 345 419 348 422L349 424L424 424C418 418 414 410 412 398C411 397 410 395 410 394C406 382 406 369 412 349C413 345 414 340 414 339C415 337 423 307 428 291C430 287 431 281 432 277C433 274 437 260 442 246C446 233 450 219 451 217C455 202 472 151 477 138C484 119 487 114 489 108C491 104 493 100 493 98C497 89 508 68 510 67C511 66 511 66 513 69C525 88 541 124 553 159C556 167 558 171 559 172C560 172 561 171 564 169C568 164 574 161 580 157C586 155 589 154 595 153C598 153 600 153 600 152C601 151 597 139 593 129C577 90 571 77 559 54C554 46 550 38 549 37C548 34 537 17 536 15C533 11 528 10 525 12ZM623 232C616 240 607 245 596 246L590 246 588 248L585 250 586 254C587 255 588 261 590 266C592 272 593 276 593 277C593 278 594 281 595 285C597 292 604 313 608 326C609 330 610 334 611 336C611 338 613 344 615 351C620 371 621 377 621 387C621 396 621 400 619 404C616 409 611 412 605 414C600 416 598 419 601 422L602 423 653 423L705 423 706 422C707 421 707 418 706 417C706 416 703 415 701 414C699 413 695 410 694 409C691 407 684 399 684 398C684 397 683 395 681 392C676 384 673 376 665 351C664 345 662 339 661 336C660 333 658 327 657 322C649 298 643 279 643 277C642 275 633 243 630 234C628 231 628 229 627 229C627 229 625 230 623 232";
const A_NEEDLE = "M453 423C454 423 455 421 463 410C469 402 472 398 472 397C472 396 477 389 482 381C488 373 496 361 500 355C504 349 509 343 510 341C511 340 512 338 512 337C512 337 515 332 524 319C538 299 552 278 553 277C553 276 556 271 560 266C563 261 570 251 574 244L583 232 589 232C596 233 600 232 606 229C614 225 619 218 623 206C625 199 625 188 623 182C622 180 622 177 622 177C622 177 625 172 628 167C632 162 636 156 636 155C637 153 645 143 653 131C668 108 674 100 676 96C677 95 681 89 685 83C696 67 698 63 696 62C695 61 693 61 691 63C689 65 681 75 651 112C645 120 634 133 628 141C623 148 617 155 617 156C614 159 609 166 608 166C608 166 605 167 601 167C593 167 587 169 581 172C565 182 558 201 565 215L566 218 563 222C558 228 534 258 528 265C525 269 522 273 521 274C520 275 519 277 519 277C519 277 516 282 512 286C504 297 500 302 490 313C486 318 480 325 477 329C474 333 472 336 472 337C472 337 468 341 464 346C461 351 455 358 452 362C449 366 442 375 436 382C430 390 425 396 424 397C424 399 417 406 417 406L403 424Z";
const A_PIVOT = [592.75, 199.75];
const A_BOX = { x: 340, y: 6, w: 372, h: 424 }; // Begrenzungsrahmen des „A“ in Wortmarken-Koordinaten
const WM_MASK = `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${WM_X} 0 ${WM_W} ${WM_H}">${WM.map((l) => (l.d ? `<path d="${l.d}"/>` : '')).join('')}<path d="${A_BODY}"/><path d="${A_NEEDLE}"/></svg>`)}")`;

const C = {
  bg: '#FBF9F4', bg2: '#F2EFE7', ink: '#161618', ink2: '#3D4148', mute: '#686C72', faint: '#8E9298',
  hair: 'rgba(24,26,29,.08)', sand: '#E9DECB', sage: '#D3DCCB', sageInk: '#5E7158', green: '#34C759', blue: '#0A84FF',
};
const EASE = [0.22, 1, 0.36, 1]; // iOS-Sheet-Kurve
const spring = { type: 'spring', stiffness: 420, damping: 36 };

/* ────────────────────────────────────────────────────────────────────────────
   3 · INHALTE (Sportarten, Uhren, Prompts, Profile, Communities, Event-Vorlagen)
   ──────────────────────────────────────────────────────────────────────────── */
const TennisIcon = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={`lucide ${className}`} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M5.2 5.8c3.4 3.4 3.4 9 0 12.4M18.8 5.8c-3.4 3.4-3.4 9 0 12.4" />
  </svg>
);
const SPORTS = {
  run: { label: 'Laufen', short: 'Laufen', icon: Footprints },
  trail: { label: 'Trail', short: 'Trail', icon: Mountain },
  hike: { label: 'Wandern', short: 'Wandern', icon: TreePine },
  bike: { label: 'Radfahren', short: 'Rad', icon: Bike },
  swim: { label: 'Schwimmen', short: 'Schwimmen', icon: Waves },
  row: { label: 'Rudern & Paddeln', short: 'Rudern', icon: Sailboat },
  hybrid: { label: 'Hybrid/Hyrox', short: 'Hybrid', icon: Zap },
  strength: { label: 'Krafttraining', short: 'Kraft', icon: Dumbbell },
  climb: { label: 'Bouldern & Klettern', short: 'Klettern', icon: MountainSnow },
  yoga: { label: 'Yoga & Pilates', short: 'Yoga', icon: Flower2 },
  martial: { label: 'Kampfsport', short: 'Kampfsport', icon: Swords },
  football: { label: 'Fußball', short: 'Fußball', icon: Goal },
  basketball: { label: 'Basketball', short: 'Basketball', icon: Dribbble },
  volleyball: { label: 'Volleyball', short: 'Volleyball', icon: Volleyball },
  tennis: { label: 'Tennis & Padel', short: 'Tennis', icon: TennisIcon },
};
const SPORT_KEYS = Object.keys(SPORTS);

const WATCHES = [
  { id: 'apple', name: 'Apple Watch', sub: 'Apple Health & Apple Watch' },
  { id: 'garmin', name: 'Garmin', sub: 'Garmin Connect' },
  { id: 'xiaomi', name: 'Xiaomi', sub: 'Mi Fitness' },
  { id: 'whoop', name: 'Whoop', sub: 'Strain & Recovery' },
  { id: 'coros', name: 'Coros', sub: 'Coros App' },
  { id: 'polar', name: 'Polar', sub: 'Polar Flow' },
];
const watchName = (id) => (WATCHES.find((w) => w.id === id) || {}).name || '';

const PROMPTS = [
  { q: 'Mein perfekter Sonntag beginnt mit …' },
  { q: 'Mein nächstes großes Ziel …' },
  { q: 'Gemeinsames Warm-up oder direkt loslaufen?' },
  { q: 'Nach dem Training findest du mich …' },
  { q: 'Meine unpopulärste Trainingsmeinung …' },
  { q: 'Die schönste Strecke in meiner Stadt …' },
  { q: 'Das motiviert mich auf dem letzten Kilometer …' },
  { q: 'Grüne Flagge bei Trainingspartnern …' },
  { q: 'Du hast mich sofort überzeugt, wenn deine Pace …', dating: true },
  { q: 'Mein perfektes Date nach einem langen Lauf …', dating: true },
];
const isDatingQ = (q) => !!PROMPTS.find((x) => x.q === q && x.dating);

/* Kein Demo-Pool mehr: Personen kommen ausschließlich aus Supabase (PEERS). */
const POOL = [];
/** Echte Profile aus Supabase im selben Format wie POOL; byId löst zuerst dort auf. */
const PEERS = new Map();
POOL.forEach((p) => { p.username = `${p.id}.${p.sports[0]}`; });
const byId = (id) => (id && PEERS.get(id)) || POOL.find((p) => p.id === id);

/* Sport-Hub: echte Run Clubs, Races 2026/27 und HYROX-/FitX-Gyms – Spiegel von supabase.sql §10.
   Offline-/Demo-Fallback, bis die Clubs aus Supabase geladen sind (keine erfundenen Platzhalter). */
const CLUB_CATS = { run_club: 'Run Club', race: 'Race', gym: 'Gym & Kurs', community: 'Verein' };
const CLUB_MODES = ['open', 'request', 'external'];
const CLUB_SEED = [
  ["oace-club-koeln", "OACE Club Köln", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Iron&Soul", "Köln", 50.9205, 6.929, "oace.club", ""],
  ["oace-club-duesseldorf", "OACE Club Düsseldorf", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Café DAILYDOSE", "Düsseldorf", 51.221, 6.779, "oace.club", ""],
  ["oace-club-berlin", "OACE Club Berlin", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Mindspace", "Berlin", 52.5268, 13.4013, "oace.club", ""],
  ["oace-club-hamburg", "OACE Club Hamburg", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Maora Matcha", "Hamburg", 53.556, 9.968, "oace.club", ""],
  ["oace-club-muenchen", "OACE Club München", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Daily Matcha", "München", 48.1372, 11.5755, "oace.club", ""],
  ["oace-club-frankfurt", "OACE Club Frankfurt", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Braky Café", "Frankfurt am Main", 50.115, 8.688, "oace.club", ""],
  ["oace-club-muenster", "OACE Club Münster", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "LunaVia Manufaktur", "Münster", 51.9625, 7.625, "oace.club", ""],
  ["runclub42", "RUNCLUB42", "run_club", "run", "Do · 18:00", null, "Alle Level", "Kostenlos", "open", "Ottenbrucher Bahnhof", "Wuppertal", 51.2611, 7.1253, "runclub42", ""],
  ["wuppertal-running-club", "Wuppertal Running Club", "run_club", "run", "Mi · 18:30", null, "Alle Level", "Kostenlos", "open", "Mirker Bahnhof", "Wuppertal", 51.2673, 7.1517, "wtalrunning", ""],
  ["pace-chasers-wuppertal", "Pace Chasers Wuppertal", "run_club", "run", "So · 10:00", null, "5–6 km + Kaffee", "Kostenlos", "open", "Xafé Elberfeld", "Wuppertal", 51.2565, 7.145, "pacechaserswuppertal", ""],
  ["first-miles-running-club", "First Miles Running Club", "run_club", "run", "Mo · 18:00", null, "Alle Level", "Kostenlos", "open", "Bahnhof Varresbeck", "Wuppertal", 51.256, 7.102, "firstmilescrew", ""],
  ["bunert-lauftreff", "Bunert Lauftreff", "run_club", "run", "Sa · 09:00", null, "5:00–6:00 /km", "Kostenlos", "open", "Friedrich-Ebert-Straße", "Wuppertal", 51.2555, 7.1365, "bunertwuppertal", ""],
  ["tal-tiger-runclub", "Tal Tiger Runclub", "run_club", "run", "So · 11:00", null, "Alle Level", "Kostenlos", "open", "Mirker Bahnhof", "Wuppertal", 51.2673, 7.1517, "taltiger.wpt", ""],
  ["social-run-cologne", "Social Run Cologne", "run_club", "run", "So · 09:30", null, "Alle Level", "Kostenlos", "open", "Sporthochschule", "Köln", 50.9367, 6.8755, "socialruncgn", ""],
  ["sunday-running-club", "Sunday Running Club", "run_club", "run", "So · 10:00", null, "Social Run", "Kostenlos", "open", "Another Cotton Lab", "Düsseldorf", 51.22, 6.7745, "", ""],
  ["paus-run-club", "PAUS Run Club", "run_club", "run", "Sa · 10:00", null, "Locker", "Kostenlos", "open", "Zeit für Brot", "Düsseldorf", 51.2265, 6.78, "", ""],
  ["bridge-runners-duesseldorf", "Bridge Runners Düsseldorf", "run_club", "run", "So · 10:00", null, "Long Run", "Kostenlos", "open", "Theodor-Heuss-Brücke", "Düsseldorf", 51.24, 6.7675, "", ""],
  ["hy-pe-collective", "hy:pe collective", "run_club", "run", "Wöchentlich", null, "Social Run", "Kostenlos", "open", "Kaiserstraße 28", "Düsseldorf", 51.231, 6.782, "", ""],
  ["then-n-there-by-afew", "THEN 'N' THERE by AFEW", "run_club", "run", "Wöchentlich", null, "Community Run", "Kostenlos", "open", "Jacobistraße 2", "Düsseldorf", 51.229, 6.786, "", ""],
  ["kraft-runners-berlin", "KRAFT Runners Berlin", "run_club", "run", "Di · 19:00", null, "Alle Level", "Kostenlos", "open", "Berlin-Mitte", "Berlin", 52.525, 13.395, "kraftrunners", ""],
  ["midnight-runners-berlin", "Midnight Runners Berlin", "run_club", "run", "Mi · 19:00", null, "10 km · 5 Stops", "Kostenlos", "open", "Berlin-Mitte", "Berlin", 52.5205, 13.409, "", ""],
  ["adidas-runners-hamburg", "Adidas Runners Hamburg", "run_club", "run", "Di & Do · 19:00", null, "Pace-Gruppen", "Kostenlos", "open", "Alster", "Hamburg", 53.565, 10.003, "runnershamburg", ""],
  ["social-run-club-hamburg", "Social Run Club Hamburg", "run_club", "run", "Sa · 15:00", null, "5 km · Good Vibes", "Kostenlos", "open", "Ballindamm", "Hamburg", 53.5525, 9.9955, "socialrun.club", ""],
  ["salty-sports-club-muenchen", "Salty Sports Club München", "run_club", "run", "So · 10:00", null, "Social Run", "Kostenlos", "open", "", "München", 48.144, 11.585, "saltysportsclub", ""],
  ["salty-sports-club-hamburg", "Salty Sports Club Hamburg", "run_club", "run", "So · 10:00", null, "Social Run", "Kostenlos", "open", "", "Hamburg", 53.559, 9.985, "saltysportsclub", ""],
  ["bad-habits-run-club", "Bad Habits Run Club", "run_club", "run", "Do · 19:00", null, "Alle Level", "Kostenlos", "open", "Asphaltgold Store", "Frankfurt am Main", 50.114, 8.679, "badhabitsrunclub", ""],
  ["social-sports-club-dresden", "Social Sports Club Dresden", "run_club", "run", "So · 10:00", null, "Social Run", "Kostenlos", "open", "", "Dresden", 51.0504, 13.7373, "socialsportsclub.de", ""],
  ["hyrox-frankfurt-2026", "HYROX Frankfurt", "race", "hybrid", "10.–13.12.2026", "2026-12-10T09:00:00Z", "8 km + 8 Workouts", "ab ca. 75–119 €", "external", "Messe Frankfurt", "Frankfurt am Main", 50.1117, 8.647, "", "https://hyrox.com"],
  ["hyrox-koeln-fibo-2027", "HYROX Köln (FIBO)", "race", "hybrid", "08.–11.04.2027", "2027-04-08T09:00:00Z", "8 km + 8 Workouts", "ab ca. 84–129 €", "external", "Koelnmesse Halle 10.1", "Köln", 50.9466, 6.984, "", "https://hyrox.com"],
  ["athx-berlin-2027", "ATHX Berlin", "race", "hybrid", "14.–15.08.2027", "2027-08-14T09:00:00Z", "Hybrid-Wettkampf", "ca. 90–130 €", "external", "Arena Berlin", "Berlin", 52.4966, 13.4535, "", "https://athxgames.com"],
  ["ironman-70-3-kraichgau-2027", "IRONMAN 70.3 Kraichgau", "race", "swim", "23.05.2027", "2027-05-23T07:00:00Z", "1,9 · 90 · 21,1 km", "ab ca. 360 €", "external", "Hardtsee Ubstadt-Weiher", "Kraichgau", 49.17, 8.613, "", "https://www.ironman.com/races/im703-kraichgau"],
  ["ironman-hamburg-2027", "IRONMAN Hamburg", "race", "swim", "06.06.2027", "2027-06-06T06:30:00Z", "3,8 · 180 · 42,2 km", "ab ca. 680 €", "external", "Jungfernstieg", "Hamburg", 53.553, 9.9925, "", "https://www.ironman.com"],
  ["ironman-european-championship-frankfurt-2027", "IRONMAN European Championship Frankfurt", "race", "swim", "27.06.2027", "2027-06-27T06:30:00Z", "3,8 · 180 · 42,2 km", "ab ca. 700 €", "external", "Langener Waldsee / Römerberg", "Frankfurt am Main", 50.1106, 8.682, "", "https://www.ironman.com"],
  ["datev-challenge-roth-2027", "DATEV Challenge Roth", "race", "swim", "04.07.2027", "2027-07-04T06:30:00Z", "3,8 · 180 · 42,2 km", "ab ca. 690 €", "external", "Main-Donau-Kanal", "Roth", 49.2456, 11.091, "", "https://www.challenge-roth.com"],
  ["ironman-70-3-leipzig-2027", "IRONMAN 70.3 Leipzig", "race", "swim", "08.08.2027", "2027-08-08T07:00:00Z", "1,9 · 90 · 21,1 km", "ab ca. 360 €", "external", "", "Leipzig", 51.3397, 12.3731, "", "https://www.ironman.com"],
  ["ironman-70-3-duisburg-2027", "IRONMAN 70.3 Duisburg", "race", "swim", "29.08.2027", "2027-08-29T07:00:00Z", "1,9 · 90 · 21,1 km", "ab ca. 360 €", "external", "Sportpark Wedau", "Duisburg", 51.404, 6.779, "", "https://www.ironman.com"],
  ["koeln-triathlon-2027", "Köln Triathlon", "race", "swim", "05.09.2027", "2027-09-05T08:00:00Z", "Mitteldistanz / Olympisch", "ca. 95–260 €", "external", "Fühlinger See", "Köln", 51.022, 6.933, "", "https://www.carglass-koeln-triathlon.de"],
  ["ironman-70-3-erkner-2027", "IRONMAN 70.3 Erkner", "race", "swim", "12.09.2027", "2027-09-12T07:00:00Z", "1,9 · 90 · 21,1 km", "ab ca. 360 €", "external", "Dämeritzsee", "Erkner", 52.425, 13.735, "", "https://www.ironman.com"],
  ["berliner-halbmarathon-2027", "Berliner Halbmarathon", "race", "run", "04.04.2027", "2027-04-04T09:00:00Z", "21,1 km", "ab ca. 75 €", "external", "Straße des 17. Juni", "Berlin", 52.5145, 13.36, "", "https://www.generali-berliner-halbmarathon.de"],
  ["hannover-marathon-2027", "Hannover Marathon", "race", "run", "11.04.2027", "2027-04-11T09:00:00Z", "10 km · HM · Marathon", "ca. 35–105 €", "external", "Neues Rathaus", "Hannover", 52.3667, 9.7383, "", "https://www.marathon-hannover.de"],
  ["uniper-duesseldorf-marathon-2027", "Uniper Düsseldorf Marathon", "race", "run", "18.04.2027", "2027-04-18T08:00:00Z", "HM · Marathon · Staffel", "ca. 65–125 €", "external", "Rheinpromenade", "Düsseldorf", 51.2265, 6.771, "", "https://www.duesseldorf-marathon.de"],
  ["haspa-marathon-hamburg-2027", "Haspa Marathon Hamburg", "race", "run", "25.04.2027", "2027-04-25T08:30:00Z", "HM · Marathon", "ca. 75–135 €", "external", "Karolinenstraße", "Hamburg", 53.562, 9.975, "", "https://www.haspa-marathon-hamburg.de"],
  ["15-schwebebahn-lauf-wuppertal-2027", "15. Schwebebahn-Lauf Wuppertal", "race", "run", "13.06.2027", "2027-06-13T09:15:00Z", "5 km · 10 km · 21,1 km", "ca. 20–45 €", "external", "Opernhaus / B7", "Wuppertal", 51.27, 7.195, "", "https://schwebebahn-lauf.de"],
  ["bmw-berlin-marathon-2027", "BMW BERLIN-MARATHON", "race", "run", "26.09.2027", "2027-09-26T09:15:00Z", "42,195 km", "ca. 200 € (Losverfahren)", "external", "Straße des 17. Juni", "Berlin", 52.5145, 13.36, "", "https://www.bmw-berlin-marathon.com"],
  ["generali-koeln-marathon-2027", "Generali Köln Marathon", "race", "run", "03.10.2027", "2027-10-03T09:00:00Z", "HM · Marathon", "ca. 75–140 €", "external", "Ottoplatz / Dom", "Köln", 50.9405, 6.9745, "", "https://generali-koeln-marathon.de"],
  ["bremen-marathon-2027", "Bremen Marathon", "race", "run", "03.10.2027", "2027-10-03T09:30:00Z", "10 km · HM · Marathon", "ca. 30–95 €", "external", "Marktplatz", "Bremen", 53.0758, 8.8072, "", "https://www.swb-marathon.de"],
  ["mainova-frankfurt-marathon-2027", "Mainova Frankfurt Marathon", "race", "run", "31.10.2027", "2027-10-31T10:00:00Z", "42,195 km", "ca. 100–145 €", "external", "Festhalle", "Frankfurt am Main", 50.1122, 8.6497, "", "https://www.frankfurt-marathon.com"],
  ["25-roentgenlauf-remscheid-2027", "25. Röntgenlauf Remscheid", "race", "trail", "31.10.2027", "2027-10-31T08:30:00Z", "5 km · 10 km · HM · M · 63,3 km Ultra", "ca. 14–50 €", "external", "Sportzentrum Hackenberg, Lennep", "Remscheid", 51.189, 7.258, "", "https://www.roentgenlauf.de"],
  ["fitx-classx-remscheid", "FitX ClassX Remscheid", "gym", "strength", "Täglich", null, "37 Live-Kurse/Woche · body x · hix · functional x · fatburn x · yogilatix · tour de x", "Im FitX-Abo enthalten", "external", "FitX Studio Remscheid", "Remscheid", 51.179, 7.193, "", "https://www.fitx.de/fitnesskurse"],
  ["fitx-classx-wuppertal-langerfeld", "FitX ClassX Wuppertal-Langerfeld", "gym", "strength", "Täglich", null, "37 Live-Kurse/Woche · body x · hix · functional x · fatburn x · yogilatix · tour de x", "Im FitX-Abo enthalten", "external", "FitX Wuppertal-Langerfeld", "Wuppertal", 51.279, 7.241, "", "https://www.fitx.de/fitnesskurse"],
  ["fitx-classx-koeln-duesseldorf", "FitX ClassX Köln & Düsseldorf", "gym", "strength", "Täglich", null, "Live-Kurse mit Coaches · body x · hix · functional x · fatburn x · yogilatix", "Im FitX-Abo enthalten", "external", "FitX Studios NRW", "Köln", 50.9375, 6.9603, "", "https://www.fitx.de/fitnesskurse"],
  ["crossfit-wuppertal-hyrox-gym", "CrossFit Wuppertal · HYROX Gym", "gym", "hybrid", "Wöchentlich", null, "Offizielles HYROX Training", "Mitgliedschaft / Drop-in", "external", "Solinger Str. 38b", "Wuppertal", 51.244, 7.13, "", "https://crossfitwuppertal.de/hyrox-wuppertal/"],
  ["skill-cologne-hyrox-gym", "SKILL Cologne · HYROX Gym", "gym", "hybrid", "Wöchentlich", null, "Offizielles HYROX Gym", "Mitgliedschaft / Drop-in", "external", "Herzogstr. 16", "Köln", 50.9395, 6.95, "", "https://www.skill-cologne.de"],
  ["iron-soul-koeln", "Iron&Soul Köln", "gym", "hybrid", "Täglich", null, "Functional, Kraft & HYROX", "Mitgliedschaft / Tageskarte", "external", "Weyerstraßerweg 10A", "Köln", 50.9205, 6.929, "", ""],
  ["rheingym-koeln-hyrox-area", "RheinGym Köln · HYROX Area", "gym", "hybrid", "Täglich", null, "330 m² Turf & HYROX Equipment", "Mitgliedschaft / Tageskarte", "external", "Kölner Str. 60", "Köln", 50.93, 6.98, "", ""],
  ["die-krafthalle-koeln-hyrox-partner", "Die Krafthalle Köln · HYROX Partner", "gym", "hybrid", "Wöchentlich", null, "30 m Sprintbahn & Athletik", "Mitgliedschaft / Drop-in", "external", "Köln-Porz", "Köln", 50.883, 7.056, "", ""],
  ["beat81-koeln", "BEAT81 Köln", "gym", "hybrid", "Täglich", null, "HIIT & Endurance Workouts", "Abo / Urban Sports Club", "external", "Hans-Sachs-Str. 18", "Köln", 50.948, 6.92, "", "https://www.beat81.com"],
].map(([slug, name, cat, sport, schedule, date, pace, price, mode, place, city, lat, lng, ig, web]) => ({
  id: `seed-${slug}`, slug, name, cat, sport, desc: '', schedule, date: date ? Date.parse(date) : null, pace, price, mode, place, city, lat, lng, ig, web,
  priv: false, code: slug, source: 'curated', creator: null,
}));
const clubStr = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
/** Supabase-Zeile → Club (jedes Feld geprüft; Links nur https) */
function clubFromRow(r) {
  if (!r || typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  const num = (x) => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
  const date = r.event_date ? Date.parse(r.event_date) : NaN;
  return {
    id: r.id, slug: clubStr(r.slug, 80), name: clubStr(r.name, 80), cat: CLUB_CATS[r.category] ? r.category : 'community', sport: SPORTS[r.sport] ? r.sport : 'run',
    desc: clubStr(r.description, 600), schedule: clubStr(r.schedule, 120), date: Number.isFinite(date) ? date : null, pace: clubStr(r.pace_info, 120),
    price: clubStr(r.price_info, 60) || 'Kostenlos', mode: CLUB_MODES.includes(r.join_mode) ? r.join_mode : 'open', place: clubStr(r.meeting_point, 120), city: clubStr(r.city, 80),
    lat: num(r.lat), lng: num(r.lng), ig: /^[A-Za-z0-9._]{1,30}$/.test(r.instagram || '') ? r.instagram : '', web: safeUrl(r.website) ? r.website : '',
    priv: r.is_private === true, code: /^[a-z0-9-]{6,80}$/.test(r.invite_code || '') ? r.invite_code : '', source: ['curated', 'user', 'auto'].includes(r.source) ? r.source : 'user',
    creator: typeof r.creator_id === 'string' ? r.creator_id : null, perk: clubStr(r.pass_perk, 80),
  };
}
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
const raceIn = (ts) => { const d = Math.round((startOfDay(ts).getTime() - startOfDay(Date.now()).getTime()) / 86400000); return d <= 0 ? 'Heute' : d === 1 ? 'Morgen' : `in ${int(d)} Tagen`; };

/* Keine erfundenen Gesichter mehr: Hosts & Teilnehmer stammen aus Supabase. */
const FACES = {};

const SPORT_IMG = { run: P.runSunrise, hybrid: P.hybrid, strength: P.dumbbells, bike: P.peloton, tennis: P.tennis, swim: P.pool, trail: P.forest, hike: P.hikers, row: P.row, climb: P.grip, yoga: P.mist, martial: P.ropes, football: P.track, basketball: P.court, volleyball: P.court };

/* Offline-Ortstabelle (Fallback, wenn keine Geocoding-Anfrage möglich ist) */
const CITIES = {
  Berlin: [52.52, 13.405], Hamburg: [53.5511, 9.9937], 'München': [48.1351, 11.582], 'Köln': [50.9375, 6.9603],
  'Frankfurt am Main': [50.1109, 8.6821], Stuttgart: [48.7758, 9.1829], 'Düsseldorf': [51.2277, 6.7735], Leipzig: [51.3397, 12.3731],
  Dortmund: [51.5136, 7.4653], Essen: [51.4556, 7.0116], Bremen: [53.0793, 8.8017], Dresden: [51.0504, 13.7373],
  Hannover: [52.3759, 9.732], 'Nürnberg': [49.4521, 11.0767], Duisburg: [51.4344, 6.7623], Bochum: [51.4818, 7.2162],
  Wuppertal: [51.2562, 7.1508], Bielefeld: [52.0302, 8.5325], Bonn: [50.7374, 7.0982], 'Münster': [51.9607, 7.6261],
  Karlsruhe: [49.0069, 8.4037], Mannheim: [49.4875, 8.466], Augsburg: [48.3705, 10.8978], Wiesbaden: [50.0782, 8.2398],
  Mainz: [49.9929, 8.2473], Freiburg: [47.999, 7.8421], Heidelberg: [49.3988, 8.6724], Kiel: [54.3233, 10.1228],
  'Lübeck': [53.8655, 10.6866], Rostock: [54.0924, 12.0991], Potsdam: [52.3906, 13.0645], Regensburg: [49.0134, 12.1016],
  'Würzburg': [49.7913, 9.9534], Erfurt: [50.9848, 11.0299], Magdeburg: [52.1205, 11.6276], 'Saarbrücken': [49.2402, 6.9969],
  Aachen: [50.7753, 6.0839], Braunschweig: [52.2689, 10.5268], Ulm: [48.4011, 9.9876], 'Osnabrück': [52.2799, 8.0472],
  'Göttingen': [51.5413, 9.9158], Remscheid: [51.1787, 7.1897], Solingen: [51.1652, 7.0671], Leverkusen: [51.0459, 7.0192],
  Gelsenkirchen: [51.5177, 7.0857], 'Mönchengladbach': [51.1805, 6.4428], Chemnitz: [50.8278, 12.9214], 'Halle (Saale)': [51.4825, 11.9697],
  Krefeld: [51.3388, 6.5853], Oberhausen: [51.4963, 6.8638], Kassel: [51.3127, 9.4797], Hagen: [51.3671, 7.4633], Hamm: [51.6739, 7.815],
  'Mülheim an der Ruhr': [51.4275, 6.8825], Ludwigshafen: [49.4774, 8.4452], Oldenburg: [53.1435, 8.2146], Herne: [51.5369, 7.2009],
  Neuss: [51.2042, 6.6879], Darmstadt: [49.8728, 8.6512], Paderborn: [51.7189, 8.7575], Ingolstadt: [48.7665, 11.4258],
  'Offenbach am Main': [50.0956, 8.7761], 'Fürth': [49.4771, 10.9887], Heilbronn: [49.1427, 9.2109], Pforzheim: [48.8922, 8.6946],
  Wolfsburg: [52.4227, 10.7865], Bottrop: [51.5236, 6.9285], Reutlingen: [48.4914, 9.2043], Bremerhaven: [53.5396, 8.5809],
  Koblenz: [50.3569, 7.589], Recklinghausen: [51.6141, 7.1979], 'Bergisch Gladbach': [50.9918, 7.1366], Erlangen: [49.5897, 11.0039],
  Jena: [50.9271, 11.5892], Trier: [49.7499, 6.6371], Siegen: [50.8748, 8.0243], Hildesheim: [52.1508, 9.9511], Cottbus: [51.7563, 14.3329],
  Schwerin: [53.6355, 11.4012], Velbert: [51.3399, 7.0434], Ratingen: [51.2973, 6.8494], Witten: [51.4436, 7.3526], Moers: [51.4516, 6.6408],
  'Gütersloh': [51.9032, 8.3858], Iserlohn: [51.3755, 7.6957], Konstanz: [47.6603, 9.1758], 'Tübingen': [48.5216, 9.0576],
  Bamberg: [49.8988, 10.9028], Bayreuth: [49.9456, 11.5713], Passau: [48.5665, 13.4312], Flensburg: [54.7937, 9.4469],
  'Lüneburg': [53.2464, 10.4115], Marburg: [50.8021, 8.7667], 'Gießen': [50.5841, 8.6784], Fulda: [50.5558, 9.6808], Rosenheim: [47.8571, 12.1181],
  Wien: [48.2082, 16.3738], Graz: [47.0707, 15.4395], Linz: [48.3069, 14.2858],
  Salzburg: [47.8095, 13.055], Innsbruck: [47.2692, 11.4041], 'Zürich': [47.3769, 8.5417], Basel: [47.5596, 7.5886],
  Bern: [46.948, 7.4474], Genf: [46.2044, 6.1432], Luzern: [47.0502, 8.3093], Amsterdam: [52.3676, 4.9041],
  Kopenhagen: [55.6761, 12.5683], Paris: [48.8566, 2.3522], London: [51.5074, -0.1278], Barcelona: [41.3874, 2.1686],
  Mailand: [45.4642, 9.19], Rom: [41.9028, 12.4964], Prag: [50.0755, 14.4378], Stockholm: [59.3293, 18.0686],
  Lissabon: [38.7223, -9.1393], 'New York': [40.7128, -74.006],
};
const DEFAULT_CENTER = { lat: 52.52, lng: 13.405, city: 'Berlin' };

/* ────────────────────────────────────────────────────────────────────────────
   4 · HILFSFUNKTIONEN (Format, Zeit, Geo, Zufall, Matching, Trainingsdaten)
   ──────────────────────────────────────────────────────────────────────────── */
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const de = (n, dec = 1) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const int = (n) => Math.round(n).toLocaleString('de-DE');
const pad2 = (n) => String(n).padStart(2, '0');
const paceStr = (s) => { const r = Math.round(s); return `${Math.floor(r / 60)}:${pad2(r % 60)}`; };
const hm = (min) => (min >= 60 ? `${Math.floor(min / 60)}:${pad2(Math.round(min % 60))} h` : `${Math.round(min)} min`);
const timeStr = (d) => { const x = new Date(d); return `${pad2(x.getHours())}:${pad2(x.getMinutes())}`; };
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const dayDiff = (d, ref = Date.now()) => Math.round((startOfDay(d) - startOfDay(ref)) / 86400000);
const fullWhen = (d) => { const n = dayDiff(d); const x = new Date(d); return `${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `${WDL[x.getDay()]}, ${x.getDate()}. ${MON[x.getMonth()]}`} · ${timeStr(x)}`; };
const shortWhen = (d) => { const n = dayDiff(d); const x = new Date(d); return `${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : WD[x.getDay()]} ${timeStr(x)}`; };
const longWhen = (d) => { const x = new Date(d); const n = dayDiff(x); return `${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : WDL[x.getDay()]} · ${timeStr(x)}`; };
const longDate = (d = new Date()) => `${WDL[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`;
const chatTime = (ts) => { const n = dayDiff(ts); const x = new Date(ts); return n === 0 ? timeStr(x) : n === -1 ? 'Gestern' : n > -7 ? WDL[x.getDay()] : `${x.getDate()}.${x.getMonth() + 1}.`; };
const countdown = (ms) => {
  if (ms <= 60000) return 'jetzt';
  const m = Math.round(ms / 60000); if (m < 60) return `in ${m} Min.`;
  const h = Math.floor(m / 60); if (h < 24) return `in ${h} Std.${m % 60 ? ` ${m % 60} Min.` : ''}`;
  const d = Math.round(h / 24); return d === 1 ? 'in 1 Tag' : `in ${d} Tagen`;
};
/* Tages-Matches wechseln um 08:00 Uhr */
const dayKey = (t = Date.now()) => { const d = new Date(t - 8 * 3600000); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const next8 = () => { const now = new Date(); const t = new Date(now); t.setHours(8, 0, 0, 0); if (t <= now) t.setDate(t.getDate() + 1); return t; };
const nextWeekday = (wd, h, m = 0) => {
  const now = new Date(); const t = new Date(now); t.setHours(h, m, 0, 0);
  let add = (wd - now.getDay() + 7) % 7; if (add === 0 && t <= now) add = 7; t.setDate(t.getDate() + add); return t;
};
const newId = (p = '') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const initials = (name = '') => name.trim().split(/\s+/).map((s) => s[0]).join('').slice(0, 2).toUpperCase() || '·';
const firstName = (name = '') => name.trim().split(/\s+/)[0] || '';

/* Deterministischer Zufall (gleiches Gebiet → gleiche Events, kein Springen beim Scrollen) */
const hashStr = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* Geo: Haversine-Distanz, Zielpunkt, Himmelsrichtung */
const R_EARTH = 6371;
const toRad = (d) => (d * Math.PI) / 180;
function haversine(a, b) {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
}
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
const fmtDist = (km) => (km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${de(km, km < 10 ? 1 : 0)} km`);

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

/* Trainingswerte ausschließlich aus echten Aktivitäten (Apple Health, .GPX-Import, manuell eingetragen) – keine erfundenen Werte. */
const RUN_SPORTS = new Set(['run', 'trail']);
const isRun = (a) => RUN_SPORTS.has(a.sport) && a.km > 0.3 && a.min > 0;
/* Live-Training, Workout-Analyse & Monats-Rivalität: deterministische Engine direkt im Code (keine API, keine erfundenen Werte). */
const WALK_SPORT = { label: 'Gehen', short: 'Gehen', icon: PersonStanding };
const sportOf = (k) => SPORTS[k] || (k === 'walk' ? WALK_SPORT : SPORTS.hybrid);
const FOOT = new Set(['run', 'trail', 'walk', 'hike']);
const NO_STRIDE = new Set(['bike', 'swim', 'tennis', 'row', 'yoga', 'climb']);
/** Schrittlänge in m: Gehen fest, Laufen aus der Geschwindigkeit über die Pace-Cadence (wie trainingFrom) */
const strideM = (sport, v) => {
  if (NO_STRIDE.has(sport)) return 0;
  if (sport === 'walk' || sport === 'hike') return sport === 'hike' ? 0.7 : 0.74;
  if (sport === 'hybrid' || sport === 'strength') return 0.78;
  if (!(v > 0.8)) return sport === 'trail' ? 0.9 : 1.0;
  const cad = clamp(212 - 1000 / v / 9.5, 150, 188);
  return clamp((v * 60) / cad, 0.6, 1.9);
};
const estSteps = (a) => {
  if (+a.steps > 0) return Math.round(+a.steps);
  if (!FOOT.has(a.sport) || !(a.km > 0)) return 0;
  const st = strideM(a.sport, a.min > 0 ? (a.km * 1000) / (a.min * 60) : 0);
  return st > 0 ? Math.round((a.km * 1000) / st) : 0;
};
const monthKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; };
const clockStr = (sec) => { const s = Math.max(0, Math.floor(sec)); const h = Math.floor(s / 3600); return h ? `${h}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}` : `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`; };
/** Monats-Kennzahlen für die Rivalität: km (alle Sportarten), Schritte (Aktivitäten bzw. Apple Health), schnellste Lauf-Pace (≥ 1 km) & Top-Speed zu Fuß */
function monthFrom(acts, hk, now = Date.now()) {
  const m0 = new Date(now); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  const list = (acts || []).filter((a) => a && a.source !== 'manual' && Number.isFinite(a.start) && a.start >= m0.getTime() && a.start <= now + 60000);
  const km = list.reduce((s, a) => s + Math.max(0, +a.km || 0), 0);
  const actSteps = list.reduce((s, a) => s + estSteps(a), 0);
  const hkSteps = hk && Array.isArray(hk.stepDays) ? hk.stepDays.filter((d) => d && d.t >= m0.getTime()).reduce((s, d) => s + Math.max(0, +d.v || 0), 0) : 0;
  const runs = list.filter((a) => isRun(a) && a.km >= 1);
  const paces = runs.map((a) => (a.min * 60) / a.km).filter((p) => p >= 150 && p <= 1200);
  const speeds = list.filter((a) => FOOT.has(a.sport)).map((a) => Math.max(+a.maxKmh || 0, isRun(a) ? (a.km / a.min) * 60 : 0)).filter((v) => v > 0 && v <= 40);
  return {
    key: monthKey(now), km: Math.round(km * 10) / 10, steps: Math.round(Math.max(actSteps, hkSteps)),
    bestPace: paces.length ? Math.round(Math.min(...paces)) : null, maxKmh: speeds.length ? Math.round(Math.max(...speeds) * 10) / 10 : 0,
  };
}
const EFFORT_ZONES = [
  { max: 2.9, name: 'Sehr locker · Regeneration', tone: '#6E8A66' }, { max: 4.9, name: 'Locker · Grundlage', tone: '#6E8A66' },
  { max: 7.4, name: 'Tempo · Aerobe Schwelle', tone: '#C98A2E' }, { max: 10, name: 'Hoch · Leistungsreiz', tone: '#C2502D' },
];
const effortZone = (e) => EFFORT_ZONES.find((z) => e <= z.max) || EFFORT_ZONES[3];
/** Coach-Engine: Anstrengung 1–10 aus Herzfrequenz (falls vorhanden) oder Pace relativ zum eigenen Schnitt + Dauer; dazu 2 ehrliche Sätze. */
function analyzeWorkout(a, profile, tr) {
  const sp = a.sport; const km = Math.max(0, +a.km || 0); const min = Math.max(0, +a.min || 0);
  const pace = km >= 0.2 && min > 0 ? (min * 60) / km : null;
  const kmh = km > 0 && min > 0 ? (km / min) * 60 : 0;
  const steps = estSteps(a); const maxKmh = +a.maxKmh || 0;
  const hr = +a.hr >= 40 && +a.hr <= 230 ? Math.round(+a.hr) : null;
  const age = parseInt(profile && profile.age, 10) || 30; const hrMax = Math.round(208 - 0.7 * age);
  const base = (tr && tr.hasPace ? tr.avgPace : profile && profile.pace) || 330;
  const runLike = sp === 'run' || sp === 'trail';
  let e;
  if (hr) e = 2 + ((hr / hrMax) - 0.55) * 20;
  else if (runLike && pace) e = 5 + ((base / pace) - 1) * 18 + (sp === 'trail' ? 0.8 : 0);
  else if (sp === 'walk') e = 2 + clamp(kmh - 4.5, 0, 3) * 0.8;
  else if (sp === 'bike' && kmh > 0) e = 3.5 + (kmh - 20) * 0.18;
  else e = { hybrid: 6, strength: 5, swim: 5.5, tennis: 5.5, hike: 4.5, row: 6, climb: 6, yoga: 3, martial: 7, football: 6.5, basketball: 6.5, volleyball: 5 }[sp] || 5;
  e += clamp((min - 45) / 30, -1.2, 2.2) * 0.8;
  const effort = Number.isFinite(+a.rpe) && +a.rpe >= 1 ? clamp(Math.round(+a.rpe * 10) / 10, 1, 10) : clamp(Math.round(e * 10) / 10, 1, 10);
  const zone = effortZone(effort);
  const tail = `${maxKmh > 0 ? `, Top-Speed ${de(maxKmh)} km/h` : ''}${steps > 0 && sp !== 'walk' ? `, ${steps.toLocaleString('de-DE')} Schritte` : ''}`;
  const hrTxt = hr ? ` Ø-Puls ${hr} bpm (${Math.round((hr / hrMax) * 100)} % deines geschätzten Maximalpulses).` : '';
  let s1;
  if (runLike && pace) {
    const d = Math.round(base - pace);
    s1 = Math.abs(d) < 8 ? `Mit ${paceStr(pace)} /km liefst du ziemlich genau deinen Schnitt von ${paceStr(base)} /km${tail}.`
      : d > 0 ? `Mit ${paceStr(pace)} /km warst du ${d} s/km schneller als dein Schnitt (${paceStr(base)} /km)${tail}.`
        : `Mit ${paceStr(pace)} /km bliebst du ${-d} s/km ruhiger als dein Schnitt (${paceStr(base)} /km)${tail}.`;
  } else if (sp === 'walk' && km > 0) s1 = `${de(km)} km Gehen mit Ø ${de(kmh)} km/h${steps ? ` und ${steps.toLocaleString('de-DE')} Schritten` : ''}.`;
  else if (sp === 'bike' && km > 0) s1 = `Ø ${de(kmh)} km/h über ${de(km)} km${maxKmh > 0 ? `, in der Spitze ${de(maxKmh)} km/h` : ''}.`;
  else s1 = `${hm(min)} ${sportOf(sp).label}${km > 0 ? ` über ${de(km)} km` : ''}${steps > 0 ? ` mit ${steps.toLocaleString('de-DE')} Schritten` : ''}.${a.prLabel && num0(a.prWeight) > 0 ? ` Top-Satz: ${a.prLabel} ${kgStr(a.prWeight)} × ${Math.round(num0(a.prReps)) || 1}.` : ''}`;
  const s2 = effort >= 8 ? 'Starker Reiz: Gönn dir 48 Stunden locker oder Pause, bevor die nächste harte Einheit kommt.'
    : effort >= 6.5 ? 'Morgen bewusst locker bleiben – 30 bis 40 Minuten in Zone 2 festigen die Form, ohne Ermüdung aufzustapeln.'
      : effort >= 4.5 ? 'Solide Basis: Die nächste Einheit darf ein kurzer Tempoblock sein, zum Beispiel 4 × 4 Minuten zügig.'
        : sp === 'walk' ? 'Gehen zählt: Für mehr Reiz baue beim nächsten Mal drei bis vier zügige Minuten-Blöcke ein.'
          : 'Ideal zur Erholung – morgen ist Raum für eine Qualitätseinheit oder einen längeren Lauf.';
  const note = (a.note && typeof a.note === 'string' ? a.note : `${s1}${hrTxt} ${s2}`).slice(0, 600);
  return { effort, zone, note, pace, kmh, steps, maxKmh, hr, km, min };
}
const withAnalysis = (a, profile, tr) => {
  const r = analyzeWorkout(a, profile, tr);
  return { ...a, steps: r.steps, rpe: r.effort, note: r.note, cal: actCal(a, profile && profile.body), rec: recoveryHours(r.effort) };
};
function trainingFrom(profile, acts, hk) {
  const goal = profile.goal || { type: 'km', value: 42 };
  const sessionsGoal = goal.type === 'sessions' ? goal.value : clamp(Math.round(goal.value / 8), 2, 7);
  const kmGoal = goal.type === 'km' ? goal.value : goal.value * 7;
  const now = Date.now(); const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  const dayIdx = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return 29 - Math.round((d0 - d) / 86400000); };
  const list = (acts || []).filter((x) => x && Number.isFinite(x.start) && x.start <= now + 60000);
  const km = Array(30).fill(0), mins = Array(30).fill(0), paces = Array.from({ length: 30 }, () => []);
  list.forEach((x) => {
    const i = dayIdx(x.start); if (i < 0 || i > 29) return;
    km[i] += Math.max(0, +x.km || 0); mins[i] += Math.max(0, +x.min || 0);
    if (isRun(x)) paces[i].push((x.min * 60) / x.km);
  });
  // Apple Health: Tagesdistanz (auch Garmin, Whoop & Co. über Health) gewinnt, wenn sie größer ist
  const hkDays = hk && Array.isArray(hk.days) ? hk.days.slice(-7) : [];
  hkDays.forEach((v, j) => { const i = 30 - hkDays.length + j; if (+v > km[i]) km[i] = +v; });
  const month = km.map((v) => Math.round(v * 10) / 10);
  const week = month.slice(-7);
  const weekKm = Math.round(week.reduce((s, v) => s + v, 0) * 10) / 10;
  const sessions = list.filter((x) => dayIdx(x.start) >= 23).length;
  const today = month[29];
  const dailyTarget = Math.round((kmGoal / Math.max(3, sessionsGoal)) * 10) / 10;
  const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
  const paceDays = paces.slice(-14).map((p) => (p.length ? Math.round(mean(p)) : null));
  const hasPace = paceDays.some((v) => v != null);
  let last = paceDays.find((v) => v != null) || profile.pace || 330;
  const pace14 = paceDays.map((v) => { if (v != null) last = v; return last; });
  const cadOf = (p) => clamp(Math.round(212 - p / 9.5), 150, 188); // aus der Pace geschätzt (Health liefert keine Lauf-Cadence)
  const cad14 = pace14.map(cadOf);
  const p14 = paces.slice(-14).flat();
  const avgPace = p14.length ? Math.round(mean(p14)) : profile.pace || 330;
  const minutes = Math.round(mins.slice(-7).reduce((s, v) => s + v, 0));
  const zoneMix = [0.07, 0.14, 0.22, 0.4, 0.17];
  const zones = [
    { z: 'Z5', name: 'Maximal', bpm: '172–186' }, { z: 'Z4', name: 'Schwelle', bpm: '158–171' }, { z: 'Z3', name: 'Tempo', bpm: '145–157' },
    { z: 'Z2', name: 'Grundlage', bpm: '128–144' }, { z: 'Z1', name: 'Regeneration', bpm: '< 128' },
  ].map((z, i) => ({ ...z, min: Math.round(minutes * zoneMix[i]) }));
  const fmtT = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(Math.round(s % 60))}` : `${Math.floor(s / 60)}:${pad2(Math.round(s % 60))}`);
  const ago = (ts) => { const dd = 29 - dayIdx(ts); return dd <= 0 ? 'heute' : dd === 1 ? 'gestern' : dd < 14 ? `vor ${dd} Tagen` : `vor ${Math.round(dd / 7)} Wochen`; };
  const fresh = (ts) => now - ts < 7 * 86400000;
  const runs = list.filter(isRun);
  const best = (dist) => {
    const c = runs.filter((x) => x.km >= dist * 0.98); if (!c.length) return null;
    const x = c.reduce((m, y) => (y.min / y.km < m.min / m.km ? y : m));
    return { val: fmtT(((x.min * 60) / x.km) * dist), when: ago(x.start), fresh: fresh(x.start) };
  };
  const long = runs.reduce((m, x) => (!m || x.km > m.km ? x : m), null);
  const rec = (icon, name, r) => ({ icon, name, val: r ? r.val : '–', when: r ? r.when : 'noch offen', fresh: !!(r && r.fresh) });
  const records = [
    rec(Timer, '5 km', best(5)), rec(Timer, '10 km', best(10)), rec(Medal, 'Halbmarathon', best(21.0975)),
    rec(Route, 'Längster Lauf', long && { val: `${de(long.km)} km`, when: ago(long.start), fresh: fresh(long.start) }),
  ];
  return {
    month, week, weekKm, sessions, today, dailyTarget, kmGoal, sessionsGoal, pace14, cad14, avgPace, avgCad: cadOf(avgPace), minutes, zones, records,
    activeToday: Math.round(mins[29]), paceDelta: pace14[0] - pace14[13], cadDelta: cad14[13] - cad14[0],
    hasData: list.length > 0 || weekKm > 0, hasPace, hasHr: false,
  };
}

function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const ro = new ResizeObserver(() => setW(el.offsetWidth));
    ro.observe(el); setW(el.offsetWidth);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}
function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}
/* iOS-Tastatur: wie weit verdeckt sie den Bildschirm? */
function useKeyboardInset(active) {
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const vv = typeof window !== 'undefined' && window.visualViewport;
    if (!active || !vv) { setKb(0); return undefined; }
    const f = () => setKb(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    vv.addEventListener('resize', f, { passive: true }); vv.addEventListener('scroll', f, { passive: true }); f();
    return () => { vv.removeEventListener('resize', f); vv.removeEventListener('scroll', f); };
  }, [active]);
  return kb;
}
const inFrame = (() => { try { return window.self !== window.top; } catch { return true; } })();
/* In der Claude-Vorschau (Offline-Build im iframe) sind externe Hosts gesperrt: dort gar nicht erst anfragen. */
const SANDBOXED = inFrame && typeof window !== 'undefined' && !!window.CADENCE_LOCAL_IMAGES;
const geoAllowed = () => {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return false;
  try { const fp = document.permissionsPolicy || document.featurePolicy; return !fp || fp.allowsFeature('geolocation'); } catch { return true; }
};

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

/** iCalendar-Datei (RFC 5545) für Apple Kalender & Co. */
function buildICS({ id, title, start, dur = 60, place = '', lat, lng, desc = '' }) {
  const dt = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const fold = (line) => {
    const out = []; let cur = ''; let bytes = 0;
    for (const ch of line) {
      const b = new TextEncoder().encode(ch).length;
      if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
      cur += ch; bytes += b;
    }
    out.push(cur); return out.join('\r\n ');
  };
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP_NAME}//Sessions//DE`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${id}@cadence.app`, `DTSTAMP:${dt(Date.now())}`, `DTSTART:${dt(start)}`, `DTEND:${dt(start + dur * 60000)}`,
    `SUMMARY:${esc(title)}`, `LOCATION:${esc(place)}`, ...(lat != null ? [`GEO:${lat.toFixed(5)};${lng.toFixed(5)}`] : []),
    `DESCRIPTION:${esc(desc)}`, 'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }
}
const appleMapsUrl = (lat, lng, q) => `https://maps.apple.com/?ll=${lat.toFixed(5)},${lng.toFixed(5)}&q=${encodeURIComponent(q)}&z=16`;

/* Passwort-Hash: PBKDF2 (WebCrypto) mit Salt; ohne sicheren Kontext ein iteriertes SHA-256 (kompakte Implementierung). */
const sha256 = (() => {
  const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const r = (x, k) => (x >>> k) | (x << (32 - k));
  return (bytes) => {
    const l = bytes.length, n = ((l + 9 + 63) >> 6) << 6; const m = new Uint8Array(n); m.set(bytes); m[l] = 0x80;
    const dv = new DataView(m.buffer); dv.setUint32(n - 4, (l * 8) >>> 0); dv.setUint32(n - 8, Math.floor(l / 0x20000000));
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const W = new Uint32Array(64);
    for (let o = 0; o < n; o += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3); const s1 = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
    }
    const out = new Uint8Array(32); const ov = new DataView(out.buffer); H.forEach((v, i) => ov.setUint32(i * 4, v)); return out;
  };
})();
const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function hashPassword(pw, saltB64, algo) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder().encode(pw);
  const subtle = typeof crypto !== 'undefined' && crypto.subtle;
  if (subtle && algo !== 'sha256x') {
    const key = await subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveBits']);
    const bits = await subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, key, 256);
    return { algo: 'pbkdf2', salt: b64(salt), hash: b64(new Uint8Array(bits)) };
  }
  let h = new Uint8Array([...salt, ...enc]);
  for (let i = 0; i < 4000; i++) h = sha256(new Uint8Array([...h, ...salt]));
  return { algo: 'sha256x', salt: b64(salt), hash: b64(h) };
}

/* ────────────────────────────────────────────────────────────────────────────
   6 · DATASERVICE — Accounts, Profile, Likes, Matches, Chats & Events
   Lokal im localStorage (mit Speicher-Fallback). Alle öffentlichen Methoden sind async
   und bilden die spätere Backend-Schnittstelle (z. B. Supabase) ab.
   ──────────────────────────────────────────────────────────────────────────── */
class StoreError extends Error { constructor(code) { super(code); this.code = code; } }
class AuthError extends Error { constructor(code) { super(code); this.code = code; } }
class LocalStore {
  constructor(prefix) {
    this.prefix = prefix; this.mem = new Map();
    this.ok = (() => { try { const k = `${prefix}__probe`; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch { return false; } })();
  }
  get(k, fallback = null) {
    try { const raw = this.ok ? localStorage.getItem(this.prefix + k) : this.mem.get(k); return raw == null ? fallback : JSON.parse(raw); } catch { return fallback; }
  }
  set(k, v) {
    const raw = JSON.stringify(v);
    if (!this.ok) { this.mem.set(k, raw); return; }
    try { localStorage.setItem(this.prefix + k, raw); } catch (e) {
      if (e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014)) throw new StoreError('quota');
      this.mem.set(k, raw);
    }
  }
  remove(k) { try { if (this.ok) localStorage.removeItem(this.prefix + k); } catch { /* ignore */ } this.mem.delete(k); }
}
const EMPTY_PROFILE = () => ({
  name: '', age: '', city: '', coords: null, photos: [], sports: [], pace: 330, goal: { type: 'km', value: 10 },
  prompts: [], watch: null, mode: 'sport', sounds: true, onboarded: false, step: 0, username: '', body: {}, tier: 'bronze',
});
/** Gespeicherte Werte über Defaults legen – null/undefined und falsche Typen (Array/Objekt) behalten den Default. */
function withDefaults(base, src) {
  const o = { ...base };
  if (!src || typeof src !== 'object') return o;
  Object.keys(src).forEach((k) => {
    const v = src[k]; const b = base[k];
    if (v == null) return;
    if (Array.isArray(b) && !Array.isArray(v)) return;
    if (b && typeof b === 'object' && !Array.isArray(b) && (typeof v !== 'object' || Array.isArray(v))) return;
    o[k] = v;
  });
  return o;
}
const EMPTY_DATA = () => ({
  communities: [], people: [], joined: {}, likes: {}, passes: {}, matches: {}, chats: {}, reads: {}, sessions: [],
  filters: null, hosted: 0, seeded: false, friends: {}, blocked: {}, activities: [],
});
class DataService {
  constructor(store) { this.s = store; }
  _accounts() { return this.s.get('accounts', {}); }
  _data(uid) { return withDefaults(EMPTY_DATA(), this.s.get(`data.${uid}`, {})); }
  _bundle(uid) { return { uid, account: this._accounts()[uid], profile: { ...withDefaults(EMPTY_PROFILE(), this.s.get(`profile.${uid}`, {})), id: uid }, data: this._data(uid) }; }
  _activate(uid) {
    const acc = this._accounts(); acc[uid] = { ...acc[uid], lastLogin: Date.now() }; this.s.set('accounts', acc);
    this.s.set('session', { uid }); return this._bundle(uid);
  }
  /** Synchroner Start-Snapshot, damit der erste Frame ohne Flackern rendert. */
  snapshot() {
    const session = this.s.get('session', null); const acc = this._accounts();
    const uid = session && acc[session.uid] ? session.uid : null;
    return { ...(uid ? this._bundle(uid) : { uid: null, account: null, profile: null, data: null }), device: this.s.get('device', {}), events: this.s.get('events', []) };
  }
  async listAccounts() {
    return Object.values(this._accounts()).sort((a, b) => (b.lastLogin || 0) - (a.lastLogin || 0)).map((a) => {
      const p = this.s.get(`profile.${a.id}`, {}) || {};
      return { id: a.id, provider: a.provider, email: a.email, name: p.name || '', photo: (p.photos || [])[0] || null, onboarded: !!p.onboarded };
    });
  }
  async register({ email = '', password = '', provider = 'email', name = '' }) {
    const accounts = this._accounts(); const mail = email.trim().toLowerCase();
    if (provider === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) throw new AuthError('email');
      if (password.length < 8 || !/\d/.test(password)) throw new AuthError('password');
      if (Object.values(accounts).some((a) => a.provider === 'email' && a.email === mail)) throw new AuthError('exists');
    }
    const uid = newId('u_');
    const cred = provider === 'email' ? await hashPassword(password) : {};
    accounts[uid] = { id: uid, provider, email: mail || null, createdAt: Date.now(), lastLogin: Date.now(), ...cred };
    this.s.set(`profile.${uid}`, { ...EMPTY_PROFILE(), name: name.trim() });
    this.s.set(`data.${uid}`, EMPTY_DATA());
    this.s.set('accounts', accounts);
    if (provider === 'apple') this.s.set('device', { ...this.s.get('device', {}), appleId: uid });
    return this._activate(uid);
  }
  async login({ email = '', password = '' }) {
    const mail = email.trim().toLowerCase();
    const acc = Object.values(this._accounts()).find((a) => a.provider === 'email' && a.email === mail);
    if (!acc) throw new AuthError('credentials');
    const h = await hashPassword(password, acc.salt, acc.algo);
    if (h.hash !== acc.hash) throw new AuthError('credentials');
    return this._activate(acc.id);
  }
  /** Simulierter „Mit Apple fortfahren“-Flow: ein Apple-Account pro Gerät, 1 Tap beim nächsten Mal. */
  async continueWithApple({ name = '' } = {}) {
    const dev = this.s.get('device', {});
    if (dev.appleId && this._accounts()[dev.appleId]) return this._activate(dev.appleId);
    return this.register({ provider: 'apple', name });
  }
  appleAccount() { const dev = this.s.get('device', {}); const a = dev.appleId && this._accounts()[dev.appleId]; return a ? { id: a.id, name: (this.s.get(`profile.${a.id}`, {}) || {}).name || '' } : null; }
  async switchAccount(uid, { password = '' } = {}) {
    const acc = this._accounts()[uid]; if (!acc) throw new AuthError('missing');
    if (acc.provider === 'email') { const h = await hashPassword(password, acc.salt, acc.algo); if (h.hash !== acc.hash) throw new AuthError('credentials'); }
    return this._activate(uid);
  }
  async logout() { this.s.remove('session'); }
  async updateProfile(uid, profile) { const { id: _id, ...rest } = profile; this.s.set(`profile.${uid}`, rest); return profile; }
  async saveData(uid, data) { this.s.set(`data.${uid}`, data); return data; }
  async sendMessage(uid, chatId, msg) {
    const d = this._data(uid); const next = { ...d, chats: { ...d.chats, [chatId]: [...(d.chats[chatId] || []), msg] } };
    this.s.set(`data.${uid}`, next); return next;
  }
  /* ── Social (lokaler Demo-Modus: Demo-Community statt Server) ─────────── */
  get cloud() { return false; }
  async restore() { return undefined; }
  onAuth() { return () => {}; }
  subscribe() { return () => {}; }
  async loadSocial() { return null; }
  async joinSession() { return true; }
  async listActivities() { return null; }
  async saveActivities() { return true; }
  async syncStats() { return true; }
  async listPings() { return null; }
  async addPing() { return null; }
  async deletePings() { return true; }
  async toggleKudos() { return null; }
  async refreshStreaks() { return null; }
  async peerMonths() { return 0; }
  async uploadPhoto(uid, dataUrl) { return dataUrl; }
  async removePhoto() { return true; }
  async usernameFree(uid, name) {
    if (POOL.some((p) => p.username === name)) return false;
    return !Object.keys(this._accounts()).some((id) => id !== uid && (this.s.get(`profile.${id}`, {}) || {}).username === name);
  }
  async searchProfiles(uid, q) {
    const t = norm(q.replace(/^@/, '')); if (t.length < 2) return [];
    return POOL.filter((p) => p.username.startsWith(t.replace(/ /g, '')) || norm(p.name).includes(t)).slice(0, 12);
  }
  async block() { return true; }
  async report(uid, peer, reason, details = '') { this.s.set('reports', [...this.s.get('reports', []), { uid, peer, reason, details, at: Date.now() }]); return true; }
  async deleteAccount(uid) {
    const acc = this._accounts(); delete acc[uid]; this.s.set('accounts', acc);
    this.s.remove(`profile.${uid}`); this.s.remove(`data.${uid}`); this.s.remove('session');
    const dev = this.s.get('device', {}); if (dev.appleId === uid) this.s.set('device', { ...dev, appleId: null });
  }
  async listEvents() { return this.s.get('events', []); }
  async saveEvent(evt) { const list = [...this.s.get('events', []).filter((e) => e.id !== evt.id), evt]; this.s.set('events', list); return list; }
  async deleteEvent(id) { const list = this.s.get('events', []).filter((e) => e.id !== id); this.s.set('events', list); return list; }
  /* ── Sport-Hub (lokaler Demo-Modus: kuratierte Einträge + eigene Clubs auf dem Gerät) ── */
  async listClubs() { return [...CLUB_SEED, ...this.s.get('clubs', [])]; }
  async myClubs(uid) { return { mem: this.s.get(`clubmem.${uid}`, {}), clubs: [] }; }
  async joinClub(uid, c, status) {
    if (c.source === 'auto' && !this.s.get('clubs', []).some((x) => x.id === c.id)) this.s.set('clubs', [...this.s.get('clubs', []), c]);
    this.s.set(`clubmem.${uid}`, { ...this.s.get(`clubmem.${uid}`, {}), [c.id]: { status, role: c.creator === uid ? 'owner' : 'member' } });
    return c.id;
  }
  async leaveClub(uid, id) { const m = { ...this.s.get(`clubmem.${uid}`, {}) }; delete m[id]; this.s.set(`clubmem.${uid}`, m); return true; }
  async createClub(uid, f) {
    const c = { ...f, id: newId('club_'), slug: '', source: 'user', creator: uid, code: newId().replace(/[^a-z0-9]/g, '').slice(0, 10) };
    this.s.set('clubs', [...this.s.get('clubs', []), c]);
    await this.joinClub(uid, c, 'accepted');
    return c;
  }
  async deleteClub(uid, id) { this.s.set('clubs', this.s.get('clubs', []).filter((c) => c.id !== id)); return this.leaveClub(uid, id); }
  async clubMembers(id, uid) { const m = this.s.get(`clubmem.${uid}`, {})[id]; return m ? [{ user: uid, status: m.status, role: m.role, at: 0 }] : []; }
  async setClubMember() { return true; }
  async removeClubMember() { return true; }
  async clubByCode(code) { return (await this.listClubs()).find((c) => c.code === code) || null; }
  device() { return this.s.get('device', {}); }
  async setDevice(patch) { const d = { ...this.s.get('device', {}), ...patch }; this.s.set('device', d); return d; }
}

/* ────────────────────────────────────────────────────────────────────────────
   CLOUD-BACKEND (Supabase) — gleiche Schnittstelle wie DataService, plus Social-Funktionen.
   Der lokale Store dient als Cache: flackerfreier Start (snapshot) und Offline-Fallback.
   ──────────────────────────────────────────────────────────────────────────── */
const uuid = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  const b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const msgId = () => (CLOUD ? uuid() : newId('m_'));
/** Adresse der App (GitHub Pages/Browser). In Capacitor stattdessen ein Deep Link (z. B. cadence://auth) registrieren. */
const appUrl = () => (typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '');
const USERNAME_RE = /^[a-z0-9._]{3,20}$/;
const cleanUsername = (s) => String(s || '').toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '').slice(0, 20);
const roundCoord = (v) => Math.round(v * 100) / 100; // ~1 km: kein exakter Wohnort in der Cloud
const profileToRow = (uid, p) => ({
  id: uid, username: USERNAME_RE.test(p.username || '') ? p.username : null, name: (p.name || '').trim().slice(0, 40), // halbfertige Eingaben nicht speichern
  age: Number(p.age) >= 18 && Number(p.age) <= 99 ? Number(p.age) : null, city: (p.city || '').slice(0, 80),
  lat: p.coords ? roundCoord(p.coords.lat) : null, lng: p.coords ? roundCoord(p.coords.lng) : null,
  photos: (p.photos || []).filter((x) => /^https:/.test(x || '')), sports: p.sports || [], pace: p.pace || 330, goal: p.goal || null,
  prompts: (p.prompts || []).filter((x) => !isDatingQ(x.q)).map((x) => ({ q: x.q, a: x.a })), watch: p.watch || null,
  onboarded: !!p.onboarded,
}); // week_km, month_*, highest_tier & last_workout_at rechnet nur der Server (Trigger auf activities)
/** Dating-Fragen liegen hinter der Wand (Tabelle dating_profiles) */
const datingPrompts = (p) => ((p && p.prompts) || []).filter((x) => isDatingQ(x.q)).map((x) => ({ q: x.q, a: x.a }));
const cleanPrompts = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x.q === 'string' && typeof x.a === 'string').map((x) => ({ q: x.q.slice(0, 120), a: x.a.slice(0, 300) }));
/** Körperdaten → profile_body (RLS: nur die eigene Person) */
const bodyToRow = (uid, b) => {
  if (!b || typeof b !== 'object' || !Object.keys(b).length) return null;
  const h = Math.round(num0(b.height_cm)); const w = Math.round(num0(b.weight_kg) * 10) / 10; const hr = Math.round(num0(b.resting_hr));
  return { user_id: uid, height_cm: h >= 100 && h <= 250 ? h : null, weight_kg: w >= 30 && w <= 300 ? w : null, sex: ['male', 'female', 'diverse'].includes(b.sex) ? b.sex : 'male',
    resting_hr: hr >= 35 && hr <= 110 ? hr : null, goal_focus: ['endurance', 'strength', 'hybrid', 'definition'].includes(b.goal_focus) ? b.goal_focus : 'hybrid' };
};
const bodyFromRow = (r) => (r ? { height_cm: r.height_cm ? String(r.height_cm) : '', weight_kg: r.weight_kg != null ? String(Number(r.weight_kg)) : '', sex: r.sex || 'male', resting_hr: r.resting_hr ? String(r.resting_hr) : '', goal_focus: r.goal_focus || 'hybrid' } : null);
const profileFromRow = (r) => ({
  name: r.name || '', age: r.age ? String(r.age) : '', city: r.city || '', coords: r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : null,
  photos: Array.isArray(r.photos) ? r.photos : [], sports: (Array.isArray(r.sports) ? r.sports : []).filter((s) => SPORTS[s]), pace: r.pace || 330,
  goal: r.goal && typeof r.goal === 'object' && r.goal.type ? r.goal : { type: 'km', value: 10 },
  prompts: Array.isArray(r.prompts) ? r.prompts.filter((x) => x && typeof x.q === 'string' && typeof x.a === 'string') : [], mode: 'sport', watch: r.watch || null, username: r.username || '', onboarded: !!r.onboarded,
  tier: typeof r.highest_tier === 'string' ? r.highest_tier : 'bronze',
});
/** Monats-Summen fürs 1v1 (Freund:innen sehen nur diese Zahlen, nie Rohdaten) */
const monthFromRow = (r) => ({ key: typeof r.month_key === 'string' ? r.month_key : '', km: Number(r.month_km) || 0, steps: Number(r.month_steps) || 0, pace: Number(r.month_best_pace) > 0 ? Number(r.month_best_pace) : null, kmh: Number(r.month_max_kmh) || 0 });
/** status_pings-Zeile → Ping (Spontan-Status oder geteiltes Training) */
const pingFromRow = (r) => {
  if (!r || typeof r.id !== 'string' || typeof r.user_id !== 'string') return null;
  const exp = Date.parse(r.expires_at); const at = Date.parse(r.created_at);
  if (!Number.isFinite(exp) || !Number.isFinite(at)) return null;
  return { id: r.id, uid: r.user_id, sport: typeof r.sport === 'string' ? r.sport.slice(0, 24) : 'run', label: typeof r.label === 'string' ? r.label.slice(0, 140) : '', kind: r.kind === 'workout' ? 'workout' : 'plan',
    effort: r.effort == null ? null : Number(r.effort), kudos: Array.isArray(r.kudos_ids) ? r.kudos_ids.filter((x) => typeof x === 'string') : [], at, exp,
    photo: typeof r.photo_url === 'string' && r.photo_url.startsWith(`${SUPABASE_URL}/storage/v1/object/public/proofs/`) && r.photo_url.length <= 300 ? r.photo_url : '' };
};
/** Supabase-Profil → Personen-Objekt im POOL-Format (Matches, Chats, Suche). */
function peerFromRow(r, me) {
  const sports = (r.sports || []).filter((s) => SPORTS[s]);
  const pace = r.pace || 330; const goal = r.goal || { type: 'km', value: 10 };
  const photos = (Array.isArray(r.photos) ? r.photos : []).filter(safeUrl);
  const here = me && me.coords;
  return {
    id: r.id, remote: true, name: r.name || APP_NAME, age: r.age || '', username: r.username || '',
    label: sports.map((s) => SPORTS[s].label).slice(0, 2).join(' & ') || 'Sportler:in', sports: sports.length ? sports : ['run'], pace,
    dist: here && r.lat != null ? Math.round(haversine(here, { lat: r.lat, lng: r.lng }) * 10) / 10 : null, city: r.city || '',
    photos: photos.length ? photos : [null], prompts: (Array.isArray(r.prompts) ? r.prompts : []).filter((x) => x && typeof x.q === 'string' && typeof x.a === 'string').map((x) => ({ q: x.q.slice(0, 120), a: x.a.slice(0, 300) })), watch: r.watch || null,
    weekly: `${de(Number(r.week_km) || 0)} km`, goal: goalStr(goal), dating: false, online: !!r.updated_at && Date.now() - Date.parse(r.updated_at) < 15 * 60000,
    activeAt: Date.parse(r.last_workout_at) || 0, weekKm: Number(r.week_km) || 0, tier: typeof r.highest_tier === 'string' ? r.highest_tier : null,
    likesYou: false, tags: [], basics: [[Activity, `Pace ${paceStr(pace)} /km`], [Target, goalStr(goal)], [MapPin, r.city || '—']], month: monthFromRow(r),
  };
}
/** Session-Vorschlag aus einer fremden Nachricht: nur erwartete Felder, typgeprüft. */
function cleanSession(s) {
  if (!s || typeof s !== 'object') return null;
  const num = (v, dflt) => (Number.isFinite(+v) ? +v : dflt);
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const start = num(s.start, NaN); if (!Number.isFinite(start)) return null;
  return {
    id: str(s.id, 64) || newId('p_'), sport: SPORTS[s.sport] ? s.sport : 'run', title: str(s.title, 80) || 'Session', short: str(s.short, 40), start,
    dur: clamp(num(s.dur, 60), 10, 720), km: s.km == null ? undefined : clamp(num(s.km, 0), 0, 500),
    lat: clamp(num(s.lat, 0), -90, 90), lng: clamp(num(s.lng, 0), -180, 180), place: str(s.place, 80), pace: str(s.pace, 32),
  };
}
function msgFromRow(r, me) {
  const p = r.payload && typeof r.payload === 'object' ? r.payload : {};
  const base = { id: r.id, from: r.sender_id === me ? 'me' : r.sender_id, ts: Date.parse(r.created_at) || Date.now() };
  if (r.kind === 'proposal') { const s = cleanSession(p.session); return s ? { ...base, type: 'proposal', session: s, status: 'pending' } : { ...base, type: 'text', text: 'Session-Vorschlag', context: null }; }
  if (r.kind === 'accept') return { ...base, type: 'accept', ref: typeof p.ref === 'string' ? p.ref.slice(0, 64) : '' };
  return { ...base, type: 'text', text: String(r.body || ''), context: typeof p.context === 'string' ? p.context.slice(0, 140) : null };
}
const chatSessionFor = (uid, chatId, m) => ({ ...m.session, id: `s_${chatId}_${m.id}`, kind: 'chat', ref: `${chatId}:${m.id}`, with: [chatId], code: checkCode(`${uid}:${chatId}:${m.id}`), createdAt: m.ts });
/** Wendet eine Nachricht auf data an (Duplikate per id, Zusagen setzen den Vorschlag auf „bestätigt“ und tragen die Session ein). */
function applyMessage(d, uid, chatId, m) {
  const list = d.chats[chatId] || [];
  if (m.type === 'accept') {
    const prop = list.find((x) => x.id === m.ref);
    if (!prop || prop.status === 'accepted') return d;
    const s = chatSessionFor(uid, chatId, prop);
    return { ...d, chats: { ...d.chats, [chatId]: list.map((x) => (x.id === m.ref ? { ...x, status: 'accepted' } : x)) }, sessions: [...(d.sessions || []).filter((x) => x.ref !== s.ref), s] };
  }
  if (list.some((x) => x.id === m.id)) return d;
  return { ...d, chats: { ...d.chats, [chatId]: [...list, m].sort((a, b) => a.ts - b.ts) } };
}
const evFromRow = (r, me) => {
  const others = (r.participants || []).filter((p) => p !== r.host_id);
  return {
    id: r.id, cloud: true, host: r.host_id, hostName: (r.host && r.host.name) || '', hostPhoto: r.host && Array.isArray(r.host.photos) && safeUrl(r.host.photos[0]) ? r.host.photos[0] : null,
    sport: SPORTS[r.sport] ? r.sport : 'run', title: r.title, lat: r.lat, lng: r.lng, start: Date.parse(r.start_at), dur: r.dur_min || 60, pace: r.pace || '', level: r.level || 'Alle Level',
    dist: r.dist || '', max: r.max_people || 12, going: 1 + others.filter((p) => p !== me).length, coffee: !!r.coffee, drink: /matcha/i.test(String(r.description || '')) ? 'matcha' : 'coffee', participants: r.participants || [],
    people: [r.host_id, ...others].slice(0, 6), img: SPORT_IMG[r.sport] || SPORT_IMG.run, desc: r.description || '', place: r.place || '', createdAt: Date.parse(r.created_at) || Date.now(),
  };
};

class CloudBackend extends DataService {
  constructor(store) { super(store); this.sbP = null; this.uid = null; this.lastRow = ''; }
  get cloud() { return true; }
  client() {
    if (!this.sbP) {
      this.sbP = (async () => {
        let err = null;
        for (const url of SUPABASE_ESM) {
          try {
            const mod = await import(/* webpackIgnore: true */ url);
            return mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
          } catch (e) { err = e; }
        }
        throw err || new Error('supabase');
      })().catch((e) => { this.sbP = null; throw e; });
    }
    return this.sbP;
  }
  _err(e) {
    const m = String((e && (e.message || e.error_description || e.msg)) || e || '').toLowerCase();
    if ((e && e.status === 429) || /rate limit|too many/.test(m)) return new AuthError('rate');
    if (/invalid login|invalid credentials/.test(m)) return new AuthError('credentials');
    if (/not confirmed/.test(m)) return new AuthError('unconfirmed');
    if (/already registered|already exists/.test(m)) return new AuthError('exists');
    if (/password/.test(m)) return new AuthError('password');
    if (/email/.test(m) && /invalid|valid/.test(m)) return new AuthError('email');
    if (/signups? not allowed|disabled/.test(m)) return new AuthError('disabled');
    if (/fetch|network|load failed|import|offline/.test(m)) return new AuthError('network');
    return new AuthError('server');
  }
  _bundle(uid) {
    const sess = this.s.get('cloud.session', {}) || {};
    return { uid, account: { id: uid, provider: sess.provider || 'email', email: sess.email || null }, profile: { ...withDefaults(EMPTY_PROFILE(), this.s.get(`profile.${uid}`, {})), id: uid }, data: this._data(uid) };
  }
  snapshot() {
    const sess = this.s.get('cloud.session', null); const uid = sess && sess.uid ? sess.uid : null;
    if (uid) this.uid = uid;
    return { ...(uid ? this._bundle(uid) : { uid: null, account: null, profile: null, data: null }), device: this.s.get('device', {}), events: this.s.get('cloud.events', []) };
  }
  async _enter(user) {
    const sb = await this.client(); const uid = user.id;
    const { data: row, error } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle();
    if (error) throw this._err(error);
    const cached = this.s.get(`profile.${uid}`, null) || {};
    const meta = user.user_metadata || {};
    const dirty = !!this.s.get(`cloud.dirty.${uid}`, false); // offline geänderte Profildaten haben Vorrang
    const profile = row ? (dirty ? { ...EMPTY_PROFILE(), ...profileFromRow(row), ...cached } : { ...EMPTY_PROFILE(), ...cached, ...profileFromRow(row) })
      : { ...EMPTY_PROFILE(), ...cached, name: cached.name || meta.name || meta.full_name || '' };
    if (!row || dirty) {
      const ins = await sb.from('profiles').upsert(profileToRow(uid, profile));
      if (ins.error && !row) throw this._err(ins.error);
      if (!ins.error) this.s.remove(`cloud.dirty.${uid}`);
    }
    this.lastRow = JSON.stringify(profileToRow(uid, profile));
    const dq = await sb.from('dating_profiles').select('user_id,paused,prompts').eq('user_id', uid).maybeSingle();
    if (!dq.error) {
      profile.mode = dq.data && !dq.data.paused ? 'dating' : 'sport';
      if (dq.data) profile.prompts = [...profile.prompts.filter((x) => !isDatingQ(x.q)), ...cleanPrompts(dq.data.prompts)];
    }
    this.lastDating = this._datingKey(profile);
    if (!dirty) { const bq = await sb.from('profile_body').select('height_cm,weight_kg,sex,resting_hr,goal_focus').eq('user_id', uid).maybeSingle(); const bd = !bq.error && bodyFromRow(bq.data); if (bd) profile.body = bd; }
    this.lastBody = JSON.stringify(bodyToRow(uid, profile.body));
    this.s.set(`profile.${uid}`, profile);
    this.s.set('cloud.session', { uid, email: user.email || null, provider: (user.app_metadata && user.app_metadata.provider) || 'email' });
    this.uid = uid;
    return this._bundle(uid);
  }
  /** Start: Supabase-Sitzung prüfen (auch Rückkehr von Apple oder vom Bestätigungslink).
      Bundle = angemeldet · null = abgemeldet · undefined = offline (Cache bleibt aktiv). */
  async restore() {
    let sb; try { sb = await this.client(); } catch { return undefined; }
    const { data, error } = await sb.auth.getSession();
    if (error) return undefined;
    if (!data || !data.session) { this.s.remove('cloud.session'); this.uid = null; return null; }
    try { return await this._enter(data.session.user); } catch { return undefined; }
  }
  onAuth(cb) {
    let sub = null; let off = false;
    this.client().then((sb) => { if (!off) sub = sb.auth.onAuthStateChange((event) => cb(event)).data.subscription; }).catch(() => {});
    return () => { off = true; if (sub) sub.unsubscribe(); };
  }
  async register({ email = '', password = '', name = '' }) {
    let sb; try { sb = await this.client(); } catch { throw new AuthError('network'); }
    const mail = email.trim().toLowerCase();
    const { data, error } = await sb.auth.signUp({ email: mail, password, options: { emailRedirectTo: appUrl(), data: { name: name.trim() } } });
    if (error) throw this._err(error);
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new AuthError('exists');
    if (!data.session) throw new AuthError('confirm'); // E-Mail-Bestätigung im Supabase-Projekt aktiv
    return this._enter(data.session.user);
  }
  async login({ email = '', password = '' }) {
    let sb; try { sb = await this.client(); } catch { throw new AuthError('network'); }
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) throw this._err(error);
    return this._enter(data.user);
  }
  /** Sign in with Apple (Web: OAuth-Weiterleitung). Capacitor: nativer Dialog → sb.auth.signInWithIdToken({ provider: 'apple', token }). */
  async signInWithApple() {
    let sb; try { sb = await this.client(); } catch { throw new AuthError('network'); }
    const { error } = await sb.auth.signInWithOAuth({ provider: 'apple', options: { redirectTo: appUrl() } });
    if (error) throw this._err(error);
  }
  appleAccount() { return null; }
  async listAccounts() {
    const b = this.uid ? this._bundle(this.uid) : null; if (!b) return [];
    return [{ id: b.uid, provider: b.account.provider, email: b.account.email, name: b.profile.name, photo: b.profile.photos[0] || null, onboarded: b.profile.onboarded }];
  }
  async switchAccount(uid) { if (uid !== this.uid) throw new AuthError('missing'); return this._bundle(uid); }
  async logout() {
    this.s.remove('cloud.session'); this.uid = null; this.lastRow = '';
    try { const sb = await this.client(); await sb.auth.signOut({ scope: 'local' }); } catch { /* offline */ }
  }
  async updateProfile(uid, profile) {
    await super.updateProfile(uid, profile);
    const row = profileToRow(uid, profile); const key = JSON.stringify(row);
    const bRow = bodyToRow(uid, profile.body); const bKey = JSON.stringify(bRow);
    if (bRow && bKey !== this.lastBody) { try { const sb0 = await this.client(); const { error: be } = await sb0.from('profile_body').upsert(bRow); if (!be) this.lastBody = bKey; } catch { /* offline – nächster Versuch beim nächsten Speichern */ } }
    await this._syncDating(uid, profile);
    if (key === this.lastRow) return profile;
    let sb; try { sb = await this.client(); } catch { this.s.set(`cloud.dirty.${uid}`, true); throw new AuthError('network'); }
    const { error } = await sb.from('profiles').upsert(row);
    if (error && error.code === '23505') { // @username vergeben: restliche Felder trotzdem speichern
      const { username: _u, ...rest } = row; const r2 = await sb.from('profiles').upsert(rest);
      if (r2.error) this.s.set(`cloud.dirty.${uid}`, true); else this.s.remove(`cloud.dirty.${uid}`);
      throw new AuthError('username');
    }
    if (error) { this.s.set(`cloud.dirty.${uid}`, true); throw this._err(error); }
    this.s.remove(`cloud.dirty.${uid}`); this.lastRow = key; return profile;
  }
  _datingKey(p) { return p && p.mode === 'dating' ? JSON.stringify(datingPrompts(p)) : ''; }
  /** Dating ein/aus: eigene Zeile hinter der Wand. „Nur Sport“ löscht sie, es bleibt keine Spur. */
  async _syncDating(uid, profile) {
    const key = this._datingKey(profile); if (key === this.lastDating) return;
    const sb = await this.client(); let error = null;
    if (profile.mode === 'dating') {
      const u = await sb.from('dating_profiles').update({ paused: false, prompts: datingPrompts(profile) }).eq('user_id', uid).select('user_id'); error = u.error;
      if (!error && !(u.data || []).length) error = (await sb.from('dating_profiles').insert({ user_id: uid, prompts: datingPrompts(profile) })).error;
    } else if (this.lastDating !== undefined) error = (await sb.from('dating_profiles').delete().eq('user_id', uid)).error;
    if (error) throw new AuthError('dating');
    this.lastDating = key;
  }
  async sendMessage(uid, chatId, msg) {
    const sb = await this.client();
    const kind = msg.type === 'proposal' || msg.type === 'accept' ? msg.type : 'text';
    const payload = msg.type === 'proposal' ? { session: msg.session } : msg.type === 'accept' ? { ref: msg.ref } : msg.context ? { context: msg.context } : null;
    const { error } = await sb.from('messages').insert({ id: msg.id, sender_id: uid, receiver_id: chatId, kind, body: (msg.text || '').slice(0, 4000), payload });
    if (error) throw this._err(error);
    return msg;
  }
  async fetchPeers(ids, me) {
    const want = [...new Set(ids)].filter((id) => id && /^[0-9a-f-]{36}$/.test(id)); if (!want.length) return [];
    const sb = await this.client();
    const { data, error } = await sb.from('profiles').select('*').in('id', want);
    if (error) throw this._err(error);
    return data.map((r) => { const p = { ...(PEERS.get(r.id) || {}), ...peerFromRow(r, me) }; PEERS.set(r.id, p); return p; });
  }
  /** Lädt Matches, Freundschaften, Likes, Chats, Blockliste und Kandidat:innen in einem Durchgang. */
  async loadSocial(uid, me) {
    const sb = await this.client();
    const pair = `user_a.eq.${uid},user_b.eq.${uid}`;
    const [m, f, l, inc, msgs, bl, cand, dat] = await Promise.all([
      sb.from('matches').select('*').or(pair),
      sb.from('friendships').select('*').or(`requester_id.eq.${uid},addressee_id.eq.${uid}`),
      sb.from('likes').select('liked_id,created_at').eq('liker_id', uid),
      sb.from('likes').select('liker_id,note').eq('liked_id', uid),
      sb.from('messages').select('*').or(`sender_id.eq.${uid},receiver_id.eq.${uid}`).order('created_at', { ascending: false }).limit(800),
      sb.rpc('my_block_list'),
      sb.rpc('people_near', { p_limit: 150 }).then((r) => (r.error ? sb.from('profiles').select('*').eq('onboarded', true).neq('id', uid).order('updated_at', { ascending: false }).limit(150) : r)),
      sb.from('dating_profiles').select('user_id,prompts').neq('user_id', uid).limit(300),
    ]);
    const fail = [m, f, l, inc, msgs, bl, cand].find((x) => x.error); if (fail) throw this._err(fail.error);
    const blocked = {}; (bl.data || []).forEach((x) => { blocked[typeof x === 'string' ? x : x.my_block_list || x.id] = true; });
    const matches = {}; m.data.forEach((x) => { const peer = x.user_a === uid ? x.user_b : x.user_a; const at = Date.parse(x.created_at); matches[peer] = { at, day: dayKey(at), via: 'like' }; });
    const friends = {}; f.data.forEach((x) => { const out = x.requester_id === uid; friends[out ? x.addressee_id : x.requester_id] = { status: x.status, dir: out ? 'out' : 'in', at: Date.parse(x.created_at) }; });
    const likes = {}; l.data.forEach((x) => { const at = Date.parse(x.created_at); likes[x.liked_id] = { at, day: dayKey(at) }; });
    const likedBy = new Set(inc.data.map((x) => x.liker_id));
    const pulsedBy = new Set(inc.data.filter((x) => typeof x.note === 'string' && x.note.startsWith('⚡ Puls')).map((x) => x.liker_id));
    let d = { chats: {}, sessions: [] };
    msgs.data.slice().reverse().forEach((r) => { const peer = r.sender_id === uid ? r.receiver_id : r.sender_id; d = applyMessage(d, uid, peer, msgFromRow(r, uid)); });
    cand.data.forEach((r) => { PEERS.set(r.id, { ...peerFromRow(r, me), candidate: true }); });
    const missing = [...Object.keys(matches), ...Object.keys(friends), ...Object.keys(d.chats)].filter((id) => !PEERS.has(id));
    if (missing.length) await this.fetchPeers(missing, me);
    const daters = new Map((dat.error ? [] : dat.data || []).map((x) => [x.user_id, cleanPrompts(x.prompts)])); // leer, wenn man selbst nicht datet
    PEERS.forEach((p, id) => { p.likesYou = likedBy.has(id); p.pulseYou = pulsedBy.has(id); p.dating = daters.has(id); if (p.dating) p.prompts = [...p.prompts.filter((x) => !isDatingQ(x.q)), ...daters.get(id)]; });
    return { matches, friends, likes, blocked, chats: d.chats, chatSessions: d.sessions };
  }
  subscribe(uid, h) {
    let ch = null; let sbRef = null; let off = false;
    this.client().then((sb) => {
      if (off) return; sbRef = sb;
      const on = (table, filter, fn, event = '*') => { ch = ch.on('postgres_changes', { event, schema: 'public', table, filter }, fn); };
      ch = sb.channel(`cadence-${uid}`);
      on('messages', `receiver_id=eq.${uid}`, (p) => h.message(p.new), 'INSERT');
      on('messages', `sender_id=eq.${uid}`, (p) => h.message(p.new), 'INSERT');
      on('friendships', `addressee_id=eq.${uid}`, () => h.social('friend'));
      on('friendships', `requester_id=eq.${uid}`, () => h.social('friend'));
      on('matches', `user_a=eq.${uid}`, () => h.social('match'), 'INSERT');
      on('matches', `user_b=eq.${uid}`, () => h.social('match'), 'INSERT');
      ch.subscribe();
    }).catch(() => {});
    return () => { off = true; if (ch && sbRef) sbRef.removeChannel(ch); };
  }
  async usernameFree(uid, name) {
    const sb = await this.client();
    const { data, error } = await sb.from('profiles').select('id').eq('username', name).limit(1);
    if (error) throw this._err(error);
    return !data.length || data[0].id === uid;
  }
  async searchProfiles(uid, q, me) {
    const t = q.trim().replace(/^@/, '').toLowerCase().replace(/[^a-z0-9._ \u00c0-\u024f-]/g, '').trim().slice(0, 30);
    if (t.length < 2) return [];
    const sb = await this.client();
    const { data, error } = await sb.from('profiles').select('*').or(`username.ilike.${t.replace(/ /g, '')}%,name.ilike.%${t.replace(/ /g, '%')}%`).neq('id', uid).limit(20);
    if (error) throw this._err(error);
    return data.map((r) => { const p = { ...(PEERS.get(r.id) || {}), ...peerFromRow(r, me) }; PEERS.set(r.id, p); return p; });
  }
  async like(uid, peer, note, context) {
    const sb = await this.client();
    const row = { liker_id: uid, liked_id: peer, note: note ? note.slice(0, 500) : null, context: note && context ? String(context).slice(0, 140) : null };
    const { error } = await sb.from('likes').upsert(row, { onConflict: 'liker_id,liked_id', ignoreDuplicates: true });
    if (error) throw this._err(error);
    if (row.note && row.note.startsWith('⚡ Puls')) { // bestehendes Like auf Priorität hochstufen statt die Notiz zu verlieren
      const { error: ue } = await sb.rpc('upgrade_like_note', { peer, note: row.note });
      if (ue) throw this._err(ue);
    }
    const { data } = await sb.from('matches').select('created_at').or(`and(user_a.eq.${uid},user_b.eq.${peer}),and(user_a.eq.${peer},user_b.eq.${uid})`).maybeSingle();
    return { matched: !!data, at: data ? Date.parse(data.created_at) : null };
  }
  async requestFriend(uid, peer) {
    const sb = await this.client();
    const { error } = await sb.from('friendships').insert({ requester_id: uid, addressee_id: peer, status: 'pending' });
    if (!error) return 'pending';
    if (error.code === '23505') { // Es gibt schon eine Anfrage – kam sie von der anderen Seite, wird sie angenommen.
      const r = await sb.from('friendships').update({ status: 'accepted' }).eq('requester_id', peer).eq('addressee_id', uid).select();
      if (!r.error && r.data && r.data.length) return 'accepted';
      return 'pending';
    }
    throw this._err(error);
  }
  async respondFriend(uid, peer, accept) {
    const sb = await this.client();
    const q = accept ? sb.from('friendships').update({ status: 'accepted' }) : sb.from('friendships').delete();
    const { error } = await q.eq('requester_id', peer).eq('addressee_id', uid);
    if (error) throw this._err(error);
  }
  async block(uid, peer) {
    const sb = await this.client();
    const { error } = await sb.from('blocks').upsert({ blocker_id: uid, blocked_id: peer }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true });
    if (error) throw this._err(error);
    await sb.from('friendships').delete().or(`and(requester_id.eq.${uid},addressee_id.eq.${peer}),and(requester_id.eq.${peer},addressee_id.eq.${uid})`);
  }
  async report(uid, peer, reason, details = '') {
    const sb = await this.client();
    const { error } = await sb.from('reports').insert({ reporter_id: uid, reported_id: peer, reason, details: details.slice(0, 500) });
    if (error) throw this._err(error);
  }
  async uploadPhoto(uid, dataUrl) {
    const sb = await this.client();
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${uid}/${Date.now()}.jpg`;
    const { error } = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
    if (error) throw this._err(error);
    return sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  }
  async removePhoto(uid, url) {
    const m = String(url || '').match(/\/avatars\/(.+)$/); if (!m || !m[1].startsWith(`${uid}/`)) return;
    const sb = await this.client(); await sb.storage.from('avatars').remove([decodeURIComponent(m[1])]);
  }
  async deleteAccount(uid) {
    const sb = await this.client();
    for (const bucket of ['avatars', 'proofs']) {
      try {
        for (let i = 0; i < 20; i += 1) { // blockweise, bis der eigene Ordner leer ist
          const { data } = await sb.storage.from(bucket).list(uid, { limit: 100 }); if (!data || !data.length) break;
          const { error: re } = await sb.storage.from(bucket).remove(data.map((f) => `${uid}/${f.name}`)); if (re) break;
        }
      } catch { /* weiter */ }
    }
    const { error } = await sb.rpc('delete_own_account');
    if (error) throw this._err(error);
    try { await sb.auth.signOut({ scope: 'local' }); } catch { /* Sitzung ist bereits ungültig */ }
    this.s.remove('cloud.session'); this.s.remove(`profile.${uid}`); this.s.remove(`data.${uid}`); this.uid = null;
  }
  async listEvents() {
    const sb = await this.client();
    const { data, error } = await sb.from('sessions').select('*, host:profiles(name,photos)').gte('start_at', new Date(Date.now() - 4 * 3600000).toISOString()).order('start_at').limit(300);
    if (error) throw this._err(error);
    const list = data.map((r) => evFromRow(r, this.uid));
    this.s.set('cloud.events', list); return list;
  }
  async saveEvent(ev) {
    const sb = await this.client();
    const { error } = await sb.from('sessions').upsert({
      id: ev.id, host_id: this.uid, title: ev.title.slice(0, 80), sport: ev.sport, start_at: new Date(ev.start).toISOString(), dur_min: ev.dur || 60,
      lat: ev.lat, lng: ev.lng, place: ev.place || '', pace: ev.pace || '', level: ev.level || 'Alle Level', dist: ev.dist || '', max_people: ev.max || 12,
      coffee: !!ev.coffee, description: (ev.desc || '').slice(0, 500), participants: [this.uid],
    });
    if (error) throw this._err(error);
    return this.listEvents();
  }
  async deleteEvent(id) {
    const sb = await this.client();
    const { error } = await sb.from('sessions').delete().eq('id', id);
    if (error) throw this._err(error);
    return this.listEvents();
  }
  async joinSession(id, on) {
    const sb = await this.client();
    const { error } = await sb.rpc(on ? 'join_session' : 'leave_session', { sid: id });
    if (error) throw new Error(error.message || 'rpc');
    return true;
  }
  /** Eigene Aktivitäten (RLS: nur eigene Zeilen) der letzten 35 Tage. */
  async listActivities(uid) {
    const sb = await this.client();
    const { data, error } = await sb.from('activities').select('ext_id,sport,start_at,km,minutes,kcal,source,steps,max_kmh,avg_hr,rpe_effort,analysis_note,pr_label,pr_weight,pr_reps,calories_kcal,recovery_hours').eq('user_id', uid)
      .or(`start_at.gte."${new Date(Date.now() - 95 * 86400000).toISOString()}",pr_weight.gt.0`).order('start_at', { ascending: false }).limit(800);
    if (error) throw this._err(error);
    return (data || []).map((r) => ({
      id: r.ext_id, sport: typeof r.sport === 'string' ? r.sport.slice(0, 24) : 'other', start: Date.parse(r.start_at), km: Number(r.km) || 0, min: Number(r.minutes) || 0,
      kcal: r.kcal == null ? null : Number(r.kcal), source: r.source, synced: true, steps: Number(r.steps) || 0, maxKmh: Number(r.max_kmh) || 0,
      hr: r.avg_hr == null ? null : Number(r.avg_hr), rpe: r.rpe_effort == null ? null : Number(r.rpe_effort), note: typeof r.analysis_note === 'string' ? r.analysis_note.slice(0, 600) : '',
      prLabel: typeof r.pr_label === 'string' ? r.pr_label.slice(0, 40) : '', prWeight: r.pr_weight == null ? null : Number(r.pr_weight), prReps: r.pr_reps == null ? null : Number(r.pr_reps),
      cal: Number(r.calories_kcal) || 0, rec: Number(r.recovery_hours) || 0,
    })).filter((x) => Number.isFinite(x.start));
  }
  async saveActivities(uid, list) {
    if (!list.length) return true;
    const sb = await this.client();
    const { error } = await sb.from('activities').upsert(list.map((x) => ({
      user_id: uid, ext_id: String(x.id).slice(0, 120), sport: String(x.sport || 'run').slice(0, 24), start_at: new Date(x.start).toISOString(),
      km: clamp(Math.round((+x.km || 0) * 100) / 100, 0, 1000), minutes: clamp(Math.round(+x.min || 0), 0, 2880),
      kcal: x.kcal == null ? null : clamp(Math.round(+x.kcal || 0), 0, 20000), source: ['manual', 'gpx', 'health', 'gps'].includes(x.source) ? x.source : 'manual',
      steps: clamp(Math.round(+x.steps || 0), 0, 500000), max_kmh: clamp(Math.round((+x.maxKmh || 0) * 10) / 10, 0, 150),
      avg_hr: +x.hr >= 30 && +x.hr <= 240 ? Math.round(+x.hr) : null, rpe_effort: +x.rpe >= 1 && +x.rpe <= 10 ? Math.round(+x.rpe * 10) / 10 : null,
      analysis_note: typeof x.note === 'string' ? x.note.slice(0, 600) : '',
      pr_label: typeof x.prLabel === 'string' ? x.prLabel.trim().slice(0, 40) : '', pr_weight: num0(x.prWeight) > 0 && num0(x.prWeight) <= 1000 ? Math.round(num0(x.prWeight) * 10) / 10 : null,
      pr_reps: num0(x.prReps) >= 1 && num0(x.prReps) <= 100 ? Math.round(num0(x.prReps)) : null,
      calories_kcal: clamp(Math.round(num0(x.cal)), 0, 20000), recovery_hours: clamp(Math.round(num0(x.rec)) || 12, 0, 96),
    })), { onConflict: 'user_id,ext_id' });
    if (error) throw this._err(error);
    return true;
  }
  /** Kennzahlen (Wochen-km, Monat, Rang, letztes Training) rechnet der Server aus echten Aktivitäten – hier nur das Zeitfenster auffrischen. */
  async syncStats() {
    const sb = await this.client();
    const { error } = await sb.rpc('refresh_my_stats');
    if (error) throw this._err(error);
    return true;
  }
  /* ── Freunde-Puls (status_pings), Kudos & Duo-Flammen (friend_streaks) ── */
  async listPings() {
    const sb = await this.client();
    const { data, error } = await sb.from('status_pings').select('id,user_id,sport,label,kind,effort,kudos_ids,expires_at,created_at,photo_url')
      .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(80);
    if (error) throw this._err(error);
    return (data || []).map(pingFromRow).filter(Boolean);
  }
  async addPing(uid, p) {
    const sb = await this.client();
    const { data, error } = await sb.from('status_pings').insert({
      user_id: uid, sport: String(p.sport || 'run').slice(0, 24), label: String(p.label || '').slice(0, 140), kind: p.kind === 'workout' ? 'workout' : 'plan',
      effort: +p.effort >= 1 && +p.effort <= 10 ? Math.round(+p.effort * 10) / 10 : null, expires_at: new Date(Date.now() + clamp(+p.ttl || 0, 60000, 60 * 3600000)).toISOString(),
      ...(p.photo ? { photo_url: String(p.photo).slice(0, 300) } : {}),
    }).select('id,user_id,sport,label,kind,effort,kudos_ids,expires_at,created_at,photo_url').single();
    if (error) throw this._err(error);
    return pingFromRow(data);
  }
  async deletePings(uid, kind) {
    const sb = await this.client();
    const { error } = await sb.from('status_pings').delete().eq('user_id', uid).eq('kind', kind === 'workout' ? 'workout' : 'plan');
    if (error) throw this._err(error);
    return true;
  }
  async toggleKudos(pid) {
    const sb = await this.client();
    const { data, error } = await sb.rpc('toggle_ping_kudos', { pid });
    if (error) throw this._err(error);
    return Array.isArray(data) ? data.filter((x) => typeof x === 'string') : null;
  }
  /* ── Territorium (Hex-Reviere), Pacts & Proof-Fotos ── */
  async claimTerritory(h, sport) {
    const sb = await this.client();
    const { data, error } = await sb.rpc('claim_territory', { p_hex_id: h.id, p_q: h.q, p_r: h.r, p_lat: h.lat, p_lng: h.lng, p_points: clamp(Math.round(num0(h.pts)) || 1, 1, 50), p_sport: String(sport || 'run').slice(0, 24) });
    if (error) throw this._err(error);
    return data && typeof data === 'object' ? data : null;
  }
  async territoriesNear(lat, lng, km = 8) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    const sb = await this.client();
    const { data, error } = await sb.rpc('territories_near', { p_lat: lat, p_lng: lng, p_km: km });
    if (error) throw this._err(error);
    return (Array.isArray(data) ? data : []).filter((x) => x && Number.isInteger(x.q) && Number.isInteger(x.r))
      .map((x) => ({ id: String(x.hex_id), q: x.q, r: x.r, mine: x.is_mine === true, friend: x.is_friend === true, owner: typeof x.owner_name === 'string' ? x.owner_name.slice(0, 60) : '', score: Number(x.score) || 0, takeovers: Number(x.takeovers) || 0, at: Date.parse(x.updated_at) || 0 }));
  }
  /* Revier-Wache: gehaltene, bald verfallende und verlorene Reviere */
  async territoryWatch() {
    const sb = await this.client();
    const { data, error } = await sb.rpc('territory_watch');
    if (error) throw this._err(error);
    return data && typeof data === 'object' ? data : null;
  }
  /* Duell-Link: Pact-Einladung für Menschen, die noch nicht befreundet sind */
  async createDuelInvite(f) {
    const sb = await this.client();
    const { data, error } = await sb.rpc('create_duel_invite', {
      p_title: String(f.title || 'Pact').slice(0, 80), p_target_type: ['sessions', 'km', 'steps'].includes(f.type) ? f.type : 'sessions',
      p_target_value: clamp(num0(f.target) || 1, 1, 1000000), p_stake: String(f.stake || '').slice(0, 80) || PACT_STAKES[0], p_days: clamp(Math.round(num0(f.days)) || 7, 1, 31),
    });
    if (error) throw this._err(error);
    return typeof data === 'string' && /^[a-f0-9]{12}$/.test(data) ? data : null;
  }
  async duelPreview(code) {
    const sb = await this.client();
    const { data, error } = await sb.rpc('duel_invite_preview', { p_code: code });
    if (error) throw this._err(error);
    return Array.isArray(data) && data[0] ? data[0] : null;
  }
  async redeemDuel(code) {
    const sb = await this.client();
    const { data, error } = await sb.rpc('redeem_duel_invite', { p_code: code });
    if (error) { const x = this._err(error); x.reason = String(error.message || ''); throw x; }
    return typeof data === 'string' ? data : null;
  }
  async listPacts(uid) {
    const sb = await this.client();
    const { data, error } = await sb.from('pacts').select('*').or(`creator_id.eq.${uid},opponent_id.eq.${uid}`).neq('status', 'declined').order('created_at', { ascending: false }).limit(30);
    if (error) throw this._err(error);
    return (data || []).map(pactFromRow).filter(Boolean);
  }
  async createPact(uid, f) {
    const sb = await this.client();
    const days = clamp(Math.round(num0(f.days)) || 7, 1, 30);
    const { error } = await sb.from('pacts').insert({
      creator_id: uid, opponent_id: f.opp, title: String(f.title || '').slice(0, 80) || 'Pact', target_type: ['sessions', 'km', 'steps'].includes(f.type) ? f.type : 'sessions',
      target_value: clamp(num0(f.target), 1, 1000000), stake: String(f.stake || '').slice(0, 80) || 'Verlierer zahlt Kaffee', ends_at: new Date(Date.now() + days * 86400000).toISOString(),
      ...(f.pub ? { is_public: true } : {}),
    });
    if (error) throw this._err(error);
    return true;
  }
  async setPactStatus(id, status) {
    const sb = await this.client();
    const { error } = await sb.from('pacts').update({ status }).eq('id', id);
    if (error) throw this._err(error);
    return true;
  }
  async deletePact(id) {
    const sb = await this.client();
    const { error } = await sb.from('pacts').delete().eq('id', id);
    if (error) throw this._err(error);
    return true;
  }
  async pactProgress(pid) {
    const sb = await this.client();
    const { data, error } = await sb.rpc('pact_progress', { pid });
    if (error) throw this._err(error);
    const out = {};
    (Array.isArray(data) ? data : []).forEach((x) => { if (x && typeof x.user_id === 'string') out[x.user_id] = { sessions: Number(x.sessions) || 0, km: Number(x.km) || 0, steps: Number(x.steps) || 0 }; });
    return out;
  }
  /* Pact-Tipp: öffentliche Pacts, Tipps & Kommentare (RLS: alle lesen, eigene schreiben) */
  async publicPacts() {
    const sb = await this.client();
    const { data, error } = await sb.rpc('public_pacts');
    if (error) throw this._err(error);
    return (Array.isArray(data) ? data : []).map(tipSubjectFromRow).filter(Boolean);
  }
  async pactTips(pids) {
    if (!pids.length) return [];
    const sb = await this.client();
    const { data, error } = await sb.from('pact_tips').select('pact_id,subject_id,user_id,vote').in('pact_id', pids.slice(0, 40)).limit(2000);
    if (error) throw this._err(error);
    return (data || []).filter((x) => x && typeof x.user_id === 'string' && (x.vote === 'pass' || x.vote === 'fail'));
  }
  async myTipCount(uid) {
    const sb = await this.client();
    const { count, error } = await sb.from('pact_tips').select('pact_id', { count: 'exact', head: true }).eq('user_id', uid);
    if (error) throw this._err(error);
    return num0(count);
  }
  async tipPact(uid, pid, sid, vote) {
    const sb = await this.client();
    const { error } = await sb.from('pact_tips').upsert({ pact_id: pid, subject_id: sid, user_id: uid, vote: vote === 'fail' ? 'fail' : 'pass' }, { onConflict: 'pact_id,subject_id,user_id' });
    if (error) throw this._err(error);
    return true;
  }
  async pactComments(pids) {
    if (!pids.length) return [];
    const sb = await this.client();
    const { data, error } = await sb.from('pact_comments').select('id,pact_id,subject_id,user_id,author_name,body,created_at').in('pact_id', pids.slice(0, 40)).order('created_at', { ascending: false }).limit(300);
    if (error) throw this._err(error);
    return (data || []).map(tipCommentFromRow).filter(Boolean).reverse();
  }
  async addPactComment(pid, sid, body) {
    const sb = await this.client();
    const { data, error } = await sb.from('pact_comments').insert({ pact_id: pid, subject_id: sid, body: String(body || '').trim().slice(0, 280) }).select('id,pact_id,subject_id,user_id,author_name,body,created_at').single();
    if (error) throw this._err(error);
    return tipCommentFromRow(data);
  }
  async deletePactComment(id) {
    const sb = await this.client();
    const { error } = await sb.from('pact_comments').delete().eq('id', id);
    if (error) throw this._err(error);
    return true;
  }
  async uploadProof(uid, blob) {
    const sb = await this.client();
    const path = `${uid}/${uuid()}.jpg`;
    const { error } = await sb.storage.from('proofs').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
    if (error) throw this._err(error);
    return sb.storage.from('proofs').getPublicUrl(path).data.publicUrl; // dient nur als Kennung, angezeigt wird über proofSrc()
  }
  /** Kurzlebiger Link zum Trainingsfoto (1 h). Nur du und Freund:innen bekommen einen. */
  async proofSrc(url) {
    const m = String(url || '').match(/\/proofs\/([0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80})$/); if (!m) return null;
    this.proofs = this.proofs || new Map(); const hit = this.proofs.get(m[1]); if (hit && hit.exp > Date.now()) return hit.src;
    const sb = await this.client(); const { data, error } = await sb.storage.from('proofs').createSignedUrl(m[1], 3600);
    if (error || !data) return null;
    this.proofs.set(m[1], { src: data.signedUrl, exp: Date.now() + 50 * 60000 }); return data.signedUrl;
  }
  /** Zündet/verlängert gemeinsame Wochen-Flammen serverseitig und liefert alle brennenden: { freundId: { weeks, lit } } */
  async refreshStreaks() {
    const sb = await this.client();
    const { data, error } = await sb.rpc('refresh_friend_streaks');
    if (error) throw this._err(error);
    const out = {};
    (data || []).forEach((r) => { if (r && typeof r.friend_id === 'string' && r.weeks > 0) out[r.friend_id] = { weeks: Math.min(999, r.weeks | 0), lit: !!r.lit_this_week }; });
    return out;
  }
  /** Nur Monats-/Wochen-Summen der Freund:innen nachladen (leicht, für die Rivalität) */
  async peerMonths(ids) {
    const want = [...new Set(ids)].filter((id) => id && /^[0-9a-f-]{36}$/.test(id)); if (!want.length) return 0;
    const sb = await this.client();
    const { data, error } = await sb.from('profiles').select('id,week_km,month_key,month_km,month_steps,month_best_pace,month_max_kmh').in('id', want);
    if (error) throw this._err(error);
    (data || []).forEach((r) => { const p = PEERS.get(r.id); if (p) PEERS.set(r.id, { ...p, month: monthFromRow(r), weekly: `${de(Number(r.week_km) || 0)} km` }); });
    return (data || []).length;
  }
  /* ── Sport-Hub: Clubs (RLS: öffentliche, eigene, mit Mitgliedschaft), Beitritte und Anfragen ── */
  async listClubs() {
    const sb = await this.client();
    const { data, error } = await sb.from('clubs').select('*').neq('source', 'auto').order('created_at').limit(600);
    if (error) throw this._err(error);
    const list = (data || []).map(clubFromRow).filter(Boolean);
    this.s.set('cloud.clubs', list); return list;
  }
  async myClubs(uid) {
    const sb = await this.client();
    const { data, error } = await sb.from('club_members').select('club_id,status,role,joined_at,club:clubs(*)').eq('user_id', uid).limit(600);
    if (error) throw this._err(error);
    const mem = {}; const clubs = [];
    (data || []).forEach((r) => {
      if (typeof r.club_id !== 'string') return;
      const at = Date.parse(r.joined_at);
      mem[r.club_id] = { status: r.status === 'pending' ? 'pending' : 'accepted', role: r.role === 'owner' ? 'owner' : 'member', at: Number.isFinite(at) ? at : null };
      const c = clubFromRow(r.club); if (c) clubs.push(c);
    });
    return { mem, clubs };
  }
  /** Seed- und OSM-Einträge auf die echte Zeile abbilden; OSM-Orte werden dabei einmalig als neutrale „auto“-Einträge angelegt. */
  async _clubId(c) {
    if (/^[0-9a-f-]{36}$/.test(c.id)) return c.id;
    const sb = await this.client();
    if (c.source === 'auto') {
      const { error } = await sb.from('clubs').upsert({
        slug: c.slug, name: c.name, category: c.cat, sport: c.sport, schedule: c.schedule, pace_info: c.pace, price_info: c.price, join_mode: 'open',
        meeting_point: c.place, city: c.city, lat: c.lat, lng: c.lng, source: 'auto',
      }, { onConflict: 'slug', ignoreDuplicates: true });
      if (error) throw this._err(error);
    }
    const { data, error } = await sb.from('clubs').select('id').eq('slug', c.slug).maybeSingle();
    if (error) throw this._err(error);
    if (!data) throw new AuthError('server');
    return data.id;
  }
  async joinClub(uid, c, status) {
    const id = await this._clubId(c);
    const sb = await this.client();
    const { error } = await sb.from('club_members').insert({ club_id: id, user_id: uid, status, role: 'member' });
    if (error && error.code !== '23505') throw this._err(error);
    return id;
  }
  async leaveClub(uid, id) {
    const sb = await this.client();
    const { error } = await sb.from('club_members').delete().eq('club_id', id).eq('user_id', uid);
    if (error) throw this._err(error);
    return true;
  }
  async createClub(uid, f) {
    const sb = await this.client();
    const { data, error } = await sb.from('clubs').insert({
      name: f.name, category: f.cat, sport: f.sport, description: f.desc, schedule: f.schedule, event_date: f.date ? new Date(f.date).toISOString() : null,
      pace_info: f.pace, price_info: f.price, join_mode: f.mode, meeting_point: f.place, city: f.city, lat: f.lat, lng: f.lng, instagram: f.ig, website: f.web,
      is_private: f.priv, source: 'user', creator_id: uid, pass_perk: String(f.perk || '').slice(0, 80),
    }).select('*').single();
    if (error) throw this._err(error);
    return clubFromRow(data);
  }
  async deleteClub(uid, id) {
    const sb = await this.client();
    const { error } = await sb.from('clubs').delete().eq('id', id).eq('creator_id', uid);
    if (error) throw this._err(error);
    return true;
  }
  async clubMembers(id) {
    if (!/^[0-9a-f-]{36}$/.test(id)) return [];
    const sb = await this.client();
    const { data, error } = await sb.from('club_members').select('user_id,status,role,joined_at').eq('club_id', id).order('joined_at').limit(300);
    if (error) throw this._err(error);
    return (data || []).filter((r) => typeof r.user_id === 'string')
      .map((r) => ({ user: r.user_id, status: r.status === 'pending' ? 'pending' : 'accepted', role: r.role === 'owner' ? 'owner' : 'member', at: Date.parse(r.joined_at) || 0 }));
  }
  async setClubMember(id, user) {
    const sb = await this.client();
    const { error } = await sb.from('club_members').update({ status: 'accepted' }).eq('club_id', id).eq('user_id', user);
    if (error) throw this._err(error);
    return true;
  }
  async removeClubMember(id, user) {
    const sb = await this.client();
    const { error } = await sb.from('club_members').delete().eq('club_id', id).eq('user_id', user);
    if (error) throw this._err(error);
    return true;
  }
  async clubByCode(code) {
    const sb = await this.client();
    const { data, error } = await sb.rpc('get_club_by_invite', { code });
    if (error) throw this._err(error);
    return clubFromRow(Array.isArray(data) ? data[0] : data);
  }
}
const ds = CLOUD ? new CloudBackend(new LocalStore('cadence.v2.')) : new DataService(new LocalStore('cadence.v2.'));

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
   7 · SOUND & HAPTIK — genau vier Signature-Sounds, Web Audio API
   Master ≤ 0,08 · nur Sinus & warmes Dreieck · 15 ms Attack · organisches Ausklingen
   ──────────────────────────────────────────────────────────────────────────── */
const SoundEngine = (() => {
  let ctx = null, master = null, enabled = true;
  const ensure = () => {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    if (!ctx) {
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return null; }
      master = ctx.createGain(); master.gain.value = 0.07;
      const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 7000; tone.Q.value = 0.4;
      master.connect(tone); tone.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  const voice = (c, { f, t, type = 'sine', peak = 0.5, attack = 0.015, decay = 0.6, glide }) => {
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + attack + decay * 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + attack + decay + 0.05);
  };
  const play = (fn) => { if (!enabled) return; const c = ensure(); if (!c) return; try { fn(c, c.currentTime + 0.012); } catch { /* still */ } };
  return {
    setEnabled(v) { enabled = !!v; },
    /** Beim ersten Tap: AudioContext erzeugen/fortsetzen (Autoplay-Regeln, iOS). */
    unlock() {
      const c = ensure(); if (!c) return;
      try { const b = c.createBuffer(1, 1, 22050); const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch { /* ignore */ }
    },
    get running() { return !!ctx && ctx.state === 'running'; },
    /** 1 · Warmer, luftiger Glas-/Marimba-Akkord beim Einblenden der Wortmarke (~900 ms) */
    introChime() {
      play((c, t) => {
        [329.63, 415.3, 493.88, 622.25, 739.99].forEach((f, i) => {
          const tt = t + i * 0.045;
          voice(c, { f, t: tt, peak: 0.15, decay: 0.95 });
          voice(c, { f: f * 2, t: tt, type: 'triangle', peak: 0.03, decay: 0.42 });
          voice(c, { f: f * 4, t: tt, peak: 0.016, decay: 0.2 });
        });
      });
    },
    /** 2 · Ultraleises, gedämpftes „Tock“ wie die Digital Crown (Tabs & Modus-Switch) */
    crownTick() { play((c, t) => { voice(c, { f: 196, t, type: 'triangle', peak: 0.26, attack: 0.006, decay: 0.018, glide: 150 }); }); },
    /** 3 · Kristallklarer 2-Noten-Aufwärts-Chime (Watch verbunden, Session bestätigt) */
    watchSync() {
      play((c, t) => {
        [[987.77, 0], [1318.51, 0.11]].forEach(([f, d]) => { voice(c, { f, t: t + d, peak: 0.19, decay: 0.6 }); voice(c, { f: f * 2, t: t + d, peak: 0.025, decay: 0.24 }); });
      });
    },
    /** 4 · Weicher Doppel-Impuls (Herzschlag) mit hauchzartem Schimmer-Oberton („Gleicher Rhythmus.“) */
    matchPulse() {
      play((c, t) => {
        [[0, 0.5], [0.27, 0.36]].forEach(([d, p]) => voice(c, { f: 120, t: t + d, peak: p, decay: 0.22, glide: 84 }));
        voice(c, { f: 2637, t: t + 0.2, peak: 0.03, attack: 0.08, decay: 1.1 });
        voice(c, { f: 2641.5, t: t + 0.22, peak: 0.026, attack: 0.09, decay: 1.0 });
      });
    },
    /** 5 · Stufen-Aufstieg: kurzer Sub-Boom + metallischer Klick */
    impact() {
      play((c, t) => {
        voice(c, { f: 62, t, peak: 0.85, attack: 0.008, decay: 0.55, glide: 38 });
        voice(c, { f: 124, t, type: 'triangle', peak: 0.16, attack: 0.006, decay: 0.22, glide: 74 });
        voice(c, { f: 3520, t: t + 0.012, type: 'triangle', peak: 0.05, attack: 0.002, decay: 0.05 });
        voice(c, { f: 5274, t: t + 0.02, peak: 0.028, attack: 0.002, decay: 0.09 });
      });
    },
  };
})();
/* Haptik: Android über navigator.vibrate, iOS 18+ über einen versteckten System-Switch */
const Haptics = (() => {
  let enabled = true; let label = null;
  const ios = () => {
    try {
      if (!label) {
        label = document.createElement('label'); label.setAttribute('aria-hidden', 'true'); label.style.display = 'none';
        const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); label.appendChild(i); document.head.appendChild(label);
      }
      label.click();
    } catch { /* ignore */ }
  };
  const buzz = (p, kind = 'light') => { if (!enabled) return; if (triggerHaptic(kind)) return; if (typeof navigator !== 'undefined' && navigator.vibrate) { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; /* ohne erste Nutzer-Geste blockt der Browser */ try { navigator.vibrate(p); } catch { /* ignore */ } } else ios(); };
  const vib = (p) => { if (typeof navigator === 'undefined' || !navigator.vibrate) return false; if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return true; try { navigator.vibrate(p); } catch { /* ignore */ } return true; };
  return {
    setEnabled(v) { enabled = !!v; }, tap: (kind) => buzz(8, kind || 'light'), pulse: () => buzz([12, 90, 12], 'success'), success: () => buzz([10, 60, 16], 'success'),
    /** Aufbau-Rumpeln: nativ ein Impuls, Web ein durchgehendes Muster */
    rumble: (p) => { if (!enabled) return; if (triggerHaptic('medium')) return; if (!vib(p)) ios(); },
    /** Mikro-Impuls (nativ/iOS-Switch); im Web übernimmt das laufende rumble-Muster */
    micro: () => { if (!enabled) return; if (triggerHaptic('light')) return; if (!(typeof navigator !== 'undefined' && navigator.vibrate)) ios(); },
    /** Abweisung: kurzes, knackiges Fehler-Muster */
    error: () => { if (!enabled) return; if (triggerHaptic('error')) return; if (!vib([28, 40, 28, 40, 60])) { ios(); setTimeout(ios, 90); setTimeout(ios, 180); } },
    /** Kräftiger Doppel-Einschlag */
    impact: () => { if (!enabled) return; if (triggerHaptic('success')) { setTimeout(() => triggerHaptic('medium'), 90); return; } if (!vib([90, 35, 140])) { ios(); setTimeout(ios, 120); } },
  };
})();
const fx = {
  tick() { SoundEngine.crownTick(); Haptics.tap(); },
  sync() { SoundEngine.watchSync(); Haptics.tap('medium'); },
  match() { SoundEngine.matchPulse(); Haptics.pulse(); },
  chime() { SoundEngine.introChime(); },
};

/* ────────────────────────────────────────────────────────────────────────────
   8 · ORT & KARTE: Geolocation, Nominatim (OpenStreetMap), Leaflet-Loader
   ──────────────────────────────────────────────────────────────────────────── */
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const Geo = {
  findCity(q) {
    const n = norm(String(q).split(/[,(/]|\s-\s|-(?=[A-ZÄÖÜ])/)[0]);
    if (!n) return null;
    for (const [name, [lat, lng]] of Object.entries(CITIES)) {
      const k = norm(name);
      if (k === n || k.startsWith(`${n} `) || n.startsWith(`${k} `)) return { name, lat, lng };
    }
    return null;
  },
  suggest(q) {
    const n = norm(q); if (n.length < 2) return [];
    return Object.entries(CITIES).filter(([name]) => norm(name).startsWith(n)).slice(0, 5).map(([name, [lat, lng]]) => ({ name, lat, lng, detail: 'Schnellauswahl' }));
  },
  nearestCity(lat, lng) {
    let best = null;
    for (const [name, [a, b]] of Object.entries(CITIES)) { const d = haversine({ lat, lng }, { lat: a, lng: b }); if (!best || d < best.d) best = { name, lat: a, lng: b, d }; }
    return best;
  },
  _last: 0, _cache: new Map(),
  /** Nominatim-Nutzungsregeln: höchstens 1 Anfrage pro Sekunde, Ergebnisse werden zwischengespeichert, keine Autovervollständigung. */
  async nominatim(path) {
    if (SANDBOXED) throw new Error('offline');
    const url = `https://nominatim.openstreetmap.org/${path}`;
    if (Geo._cache.has(url)) return Geo._cache.get(url);
    const wait = Math.max(0, Geo._last + 1100 - Date.now()); Geo._last = Date.now() + wait;
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = setTimeout(() => ctl && ctl.abort(), 6000);
    try {
      const res = await fetch(url, { signal: ctl && ctl.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`http ${res.status}`);
      const j = await res.json(); Geo._cache.set(url, j); return j;
    } finally { clearTimeout(tm); }
  },
  async search(q) {
    try {
      const j = await Geo.nominatim(`search?format=jsonv2&limit=5&accept-language=de&q=${encodeURIComponent(q)}`);
      return j.map((r) => { const parts = String(r.display_name || '').split(','); return { name: r.name || parts[0], detail: parts.slice(1, 3).join(',').trim(), lat: +r.lat, lng: +r.lon }; });
    } catch { return null; }
  },
  async reverse(lat, lng) {
    try {
      const j = await Geo.nominatim(`reverse?format=jsonv2&zoom=10&accept-language=de&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`);
      const a = j.address || {}; return a.city || a.town || a.village || a.municipality || a.county || null;
    } catch { return null; }
  },
  async street(lat, lng) {
    try {
      const j = await Geo.nominatim(`reverse?format=jsonv2&zoom=17&accept-language=de&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`);
      const a = j.address || {}; return a.road || a.pedestrian || a.footway || a.path || a.park || a.leisure || a.neighbourhood || null;
    } catch { return null; }
  },
  async geocodeCity(name) {
    const off = Geo.findCity(name); if (off) return off;
    const r = await Geo.search(name); return r && r[0] ? { name: r[0].name, lat: r[0].lat, lng: r[0].lng } : null;
  },
  locate(timeout = 4000) {
    return new Promise((resolve, reject) => {
      if (!geoAllowed()) { reject(new Error('unsupported')); return; }
      let done = false;
      const t = setTimeout(() => { if (!done) { done = true; reject(new Error('timeout')); } }, timeout);
      try {
        navigator.geolocation.getCurrentPosition(
          (p) => { if (done) return; done = true; clearTimeout(t); resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); },
          (e) => { if (done) return; done = true; clearTimeout(t); reject(e); },
          { enableHighAccuracy: true, timeout, maximumAge: 120000 },
        );
      } catch (e) { done = true; clearTimeout(t); reject(e); }
    });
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

/* ────────────────────────────────────────────────────────────────────────────
   9 · GLOBALE STYLES — helles Liquid Glass, Typografie, Keyframes
   Animationen laufen ausschließlich über transform & opacity (60 fps).
   ──────────────────────────────────────────────────────────────────────────── */
const CSS = `
.cad{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display",Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;color:${C.ink};letter-spacing:-.011em;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;text-size-adjust:100%}
:where(.cad) :where(h1,h2,.disp){font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",Inter,system-ui,sans-serif}
:where(.cad) *{box-sizing:border-box;min-width:0}
:where(.cad) button{cursor:pointer;-webkit-user-select:none;user-select:none;touch-action:manipulation}
:where(.cad) button:disabled{cursor:default}
:where(.cad) :where(input,textarea,select){font:inherit;color:inherit}
:where(.cad) :where(:focus-visible){outline:2px solid rgba(10,132,255,.6);outline-offset:2px}
.cad .searchbox:focus-within{box-shadow:0 0 0 3px rgba(10,132,255,.24),0 8px 24px -8px rgba(24,26,29,.12)}
.cad :focus:not(:focus-visible){outline:none}
.serif{font-family:"Instrument Serif",ui-serif,"New York",Georgia,serif;font-weight:400;letter-spacing:-.012em;text-wrap:balance}
.tnum{font-variant-numeric:tabular-nums}
:where(.cad) svg.lucide{stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
:where(.cad) svg.lucide:is([width="11"],[width="12"]){stroke-width:2.8}
:where(.cad) svg.lucide:is([width="13"],[width="14"]){stroke-width:2.5}
:where(.cad) svg.lucide:is([width="15"],[width="16"]){stroke-width:2.25}
:where(.cad) svg.lucide:is([width="17"],[width="18"]){stroke-width:2.05}
:where(.cad) svg.lucide:is([width="19"],[width="20"]){stroke-width:1.85}
:where(.cad) svg.lucide:is([width="21"],[width="22"]){stroke-width:1.68}
.cad svg.lucide.bold{stroke-width:3}
.ambient{background:radial-gradient(130% 62% at -8% -12%,rgba(233,222,203,.72),rgba(233,222,203,0) 58%),radial-gradient(110% 55% at 108% 2%,rgba(211,220,203,.62),rgba(211,220,203,0) 56%),radial-gradient(140% 70% at 50% 118%,rgba(233,222,203,.42),rgba(233,222,203,0) 62%),${C.bg}}
.card{background:rgba(255,255,255,.94);border:1px solid rgba(20,22,25,.06);box-shadow:0 1px 2px rgba(24,26,29,.04),0 10px 28px -14px rgba(24,26,29,.16)}
.chrome{background:rgba(255,255,255,.94);border:1px solid rgba(20,22,25,.06);box-shadow:0 1px 2px rgba(24,26,29,.05),0 8px 22px -12px rgba(24,26,29,.18)}
.glass-nav{background:rgba(255,255,255,.72);-webkit-backdrop-filter:blur(12px) saturate(170%);backdrop-filter:blur(12px) saturate(170%);border:1px solid rgba(255,255,255,.85);box-shadow:0 1px 2px rgba(24,26,29,.05),0 10px 26px -12px rgba(24,26,29,.22),inset 0 1px 0 rgba(255,255,255,.9)}
.glass-ph{background:rgba(24,26,29,.46);border:1px solid rgba(255,255,255,.2);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.22)}
:where(.rim){position:relative}
.rim::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(150deg,#fff,rgba(255,255,255,.3) 30%,rgba(255,255,255,0) 56%,rgba(255,255,255,.8));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.ink{background:linear-gradient(180deg,#2B2E33,${C.ink});color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 1px 1px rgba(24,26,29,.18),0 10px 24px -10px rgba(24,26,29,.55)}
.ink:disabled{background:#D9D7D1;color:#9A9EA4;box-shadow:none}
.soft{background:rgba(24,26,29,.05);color:${C.ink}}
.sheet{background:linear-gradient(180deg,#FCFBF8,${C.bg} 140px);box-shadow:0 -1px 0 rgba(255,255,255,.9),0 -20px 60px -24px rgba(0,0,0,.45)}
.hair{border-color:rgba(24,26,29,.08)}
.frost{}
.photo{filter:saturate(.86) contrast(1.02)}
.noscroll{scrollbar-width:none}.noscroll::-webkit-scrollbar{display:none}
.tap{transition:scale .42s var(--spring-bounce,cubic-bezier(.34,1.32,.64,1)),opacity .18s}.tap:active{scale:.97;transition-duration:.06s}
:where(.skel){position:relative}
.skel{overflow:hidden;background:#ECE9E2}
.skel::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(255,255,255,0) 20%,rgba(255,255,255,.7) 50%,rgba(255,255,255,0) 80%);transform:translateX(-100%);animation:cadShimmer 1.35s ease-in-out infinite}
.skel.done::after{display:none}
@keyframes cadShimmer{to{transform:translateX(100%)}}
.wm-shine-fast::after{animation-duration:.55s;animation-delay:.08s}
.gtilt{transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .35s cubic-bezier(.22,1,.36,1)}
.gtilt::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:6;background:radial-gradient(circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,.42),transparent 62%);opacity:var(--gl,0);transition:opacity .45s ease}
.kring{transform:rotate(-90deg);transform-origin:50% 50%}
.kburst{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
.kburst i{position:absolute;left:-2.5px;top:-2.5px;width:5px;height:5px;border-radius:50%;background:#161618;opacity:0;transform:rotate(var(--a)) translateY(-10px)}
.kburst.go i{animation:cadKb .56s cubic-bezier(.22,1,.36,1) forwards}
@keyframes cadKb{0%{opacity:.9;transform:rotate(var(--a)) translateY(-12px) scale(1)}100%{opacity:0;transform:rotate(var(--a)) translateY(-28px) scale(.35)}}
.flame-pop{animation:cadFp .6s cubic-bezier(.34,1.32,.64,1)}
@keyframes cadFp{0%{transform:scale(1)}40%{transform:scale(1.3)}100%{transform:scale(1)}}
.rsig{transform-box:fill-box;transform-origin:50% 50%;animation:cadBreath 4.8s ease-in-out infinite}
@keyframes cadBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.14)}}
.stamp{border:1.5px solid rgba(24,26,29,.82);background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.9),rgba(243,241,236,.9));box-shadow:inset 0 0 0 4px rgba(251,249,244,.9),inset 0 0 0 5px rgba(24,26,29,.28),inset 0 1px 0 rgba(255,255,255,.7),0 1px 0 rgba(255,255,255,.8),0 8px 18px -12px rgba(24,26,29,.35)}
.stamp-empty{border-style:dashed;border-color:rgba(24,26,29,.22);box-shadow:none;background:transparent}
@media (prefers-reduced-motion:reduce){.kburst.go i,.flame-pop,.rsig{animation:none}.gtilt{transform:none}}
.metal{background:linear-gradient(135deg,#EDECE8 0%,#CFCEC9 24%,#F6F5F1 46%,#BDBCB7 72%,#E6E5E0 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.85),inset 0 -1px 0 rgba(24,26,29,.12),0 14px 30px -18px rgba(24,26,29,.45)}
.metal::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:repeating-linear-gradient(90deg,rgba(255,255,255,.08) 0 1px,rgba(24,26,29,.022) 1px 2px)}
.metal>*{position:relative}
.metal-num{text-shadow:0 1px 0 rgba(255,255,255,.75),0 -1px 0 rgba(24,26,29,.12)}
.scrub-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:cadDraw 1s cubic-bezier(.22,1,.36,1) .1s forwards}
@keyframes cadDraw{to{stroke-dashoffset:0}}
.sign{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation}
.sign-ink{clip-path:inset(0 100% 0 0);transition:clip-path .28s cubic-bezier(.22,1,.36,1)}
.sign.holding .sign-ink{clip-path:inset(0 0 0 0);transition:clip-path 1s linear}
.sign.signed .sign-ink{clip-path:inset(0 0 0 0);transition:none}
.sign-path{stroke-dasharray:1;stroke-dashoffset:1}
.sign.signed .sign-path{stroke-dashoffset:0;transition:stroke-dashoffset .7s cubic-bezier(.22,1,.36,1)}
.seg-pill{transition:transform .46s cubic-bezier(.34,1.36,.64,1)}
.seg-pill.seg-drag{--seg-s:1.035;transition:transform .08s linear}
.ptr-ind{opacity:var(--pp,0)}
.met-needle{transform-origin:13px 22.5px;transform:rotate(calc((var(--pp,0) - .5) * 56deg))}
.ptr-busy .met-needle{animation:cadMet .46s ease-in-out infinite alternate}
@keyframes cadMet{from{transform:rotate(-24deg)}to{transform:rotate(24deg)}}
.ptr-on .ptr-body{transform:translate3d(0,var(--pull,0px),0)}
.ptr-rel .ptr-body{transition:transform .45s cubic-bezier(.22,1,.36,1)}
.pcard{position:relative;overflow:hidden;isolation:isolate}
.pm-bronze::before,.pm-silber::before,.pm-gold::before,.pm-platin::before,.pm-titan::before,.pm-obsidian::before,.pm-apex::before,.pm-platin::after,.pm-titan::after,.pm-obsidian::after{content:"";position:absolute;pointer-events:none;z-index:1}
.pm-bronze::before,.pm-silber::before,.pm-gold::before{inset:0;border-radius:inherit;background:radial-gradient(120% 75% at 16% 0%,rgba(255,255,255,.62),transparent 62%)}
.pm-platin::before{inset:0;border-radius:inherit;background:linear-gradient(158deg,rgba(255,255,255,.8) 0%,rgba(255,255,255,0) 40%)}
.pm-platin::after,.pm-obsidian::after{inset:-10% -70%;transform:translateX(-62%);animation:cadSweep 6.5s cubic-bezier(.45,0,.2,1) infinite}
.pm-platin::after{background:linear-gradient(115deg,transparent 42%,rgba(255,255,255,.6) 49%,rgba(214,226,244,.4) 52%,transparent 58%)}
.pm-titan::before{inset:0;border-radius:inherit;background:repeating-linear-gradient(0deg,rgba(255,255,255,.03) 0 1px,transparent 1px 3px)}
.pm-titan::after{inset:0;border-radius:inherit;background:linear-gradient(180deg,rgba(255,255,255,.07),transparent 42%)}
.pm-obsidian::before{inset:0;border-radius:inherit;background:linear-gradient(118deg,transparent 34%,rgba(196,220,255,.07) 34% 35%,transparent 35% 58%,rgba(196,220,255,.07) 58% 58.8%,transparent 58.8%),linear-gradient(62deg,transparent 66%,rgba(196,220,255,.07) 66% 66.8%,transparent 66.8%),radial-gradient(90% 60% at 12% 0%,rgba(156,194,248,.2),transparent 62%);box-shadow:inset 0 1px 0 rgba(196,220,255,.4),inset 0 0 0 1px rgba(165,198,245,.2)}
.pm-obsidian::after{background:linear-gradient(115deg,transparent 44%,rgba(196,220,255,.16) 50%,transparent 56%);animation-duration:8.5s}
.pm-apex::before{inset:0;border-radius:inherit;background:radial-gradient(80% 55% at 86% 0%,rgba(232,199,122,.13),transparent 65%)}
@keyframes cadSweep{0%,58%{transform:translateX(-62%)}100%{transform:translateX(62%)}}
.apex-rim{position:relative;padding:1px;border-radius:29px;overflow:hidden;isolation:isolate}
.apex-rim::before{content:"";position:absolute;left:50%;top:50%;width:170%;aspect-ratio:1;margin:-85% 0 0 -85%;z-index:-1;background:conic-gradient(from 0deg,#1B160D 0deg,#5C4A25 50deg,#E8C77A 92deg,#FFF6D8 106deg,#C9A24E 124deg,#1B160D 190deg,#1B160D 250deg,#8A6F32 300deg,#F3D892 330deg,#1B160D 360deg);animation:cadSpin 14s linear infinite}
@keyframes cadSpin{to{transform:rotate(360deg)}}
.pcard-wm{opacity:.12;filter:drop-shadow(0 1px 0 rgba(255,255,255,.16)) drop-shadow(0 -1px 0 rgba(0,0,0,.75))}
.tier-lock{background:linear-gradient(150deg,rgba(255,255,255,.78),rgba(234,232,227,.72));box-shadow:inset 0 0 0 1px rgba(24,26,29,.08),inset 0 1px 0 rgba(255,255,255,.9);-webkit-backdrop-filter:blur(10px) saturate(.4);backdrop-filter:blur(10px) saturate(.4)}
.tu-stage{position:relative;width:100%;max-width:360px}
.tu-fx,.tu-parts{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
.tu-fx span{position:absolute;left:-160px;top:-160px;width:320px;height:320px;border-radius:50%;border:1px solid rgba(255,255,255,.5);opacity:0}
.tu-tense span{animation:cadTense .65s cubic-bezier(.5,0,.75,0) both}
@keyframes cadTense{0%{opacity:0;transform:scale(1.75)}35%{opacity:.5}100%{opacity:.75;transform:scale(.6)}}
.tu-wave span{animation:cadWave .95s cubic-bezier(.16,1,.3,1) both}
@keyframes cadWave{0%{opacity:.65;transform:scale(.55)}100%{opacity:0;transform:scale(2.4)}}
.tu-p{position:absolute;left:-3.5px;top:-1.25px;width:7px;height:2.5px;border-radius:2px;opacity:0;will-change:transform,opacity}
.tu-shake{animation:cadShake .65s linear both}
@keyframes cadShake{0%{transform:translate3d(0,0,0) rotate(0)}8%{transform:translate3d(-.8px,.4px,0) rotate(-.3deg)}16%{transform:translate3d(1.2px,-.6px,0) rotate(.5deg)}24%{transform:translate3d(-1.8px,.9px,0) rotate(-.8deg)}32%{transform:translate3d(2.5px,-1.2px,0) rotate(1.1deg)}40%{transform:translate3d(-3.2px,1.6px,0) rotate(-1.4deg)}48%{transform:translate3d(4px,-2px,0) rotate(1.8deg)}56%{transform:translate3d(-4.8px,2.4px,0) rotate(-2.1deg)}64%{transform:translate3d(5.6px,-2.8px,0) rotate(2.4deg)}72%{transform:translate3d(-6.4px,3.2px,0) rotate(-2.7deg)}80%{transform:translate3d(7px,-3.5px,0) rotate(2.9deg)}88%{transform:translate3d(-7.6px,3.8px,0) rotate(-3.1deg)}100%{transform:translate3d(8px,-4px,0) rotate(3.2deg)}}
.tu-slam{animation:cadSlam .6s both}
@keyframes cadSlam{0%{opacity:.4;transform:scale(1.18) rotate(-2.5deg);animation-timing-function:cubic-bezier(.3,0,.5,1)}12%{opacity:1}38%{transform:scale(.95) rotate(1.8deg);animation-timing-function:cubic-bezier(.4,0,.4,1)}68%{transform:scale(1.03) rotate(-.8deg);animation-timing-function:cubic-bezier(.4,0,.3,1)}100%{opacity:1;transform:scale(1) rotate(0)}}
.tu-tilt{position:relative;transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .75s cubic-bezier(.22,1.4,.36,1);will-change:transform}
.tu-tilt.drag{transition:transform .07s linear}
.tu-sweep{position:relative;overflow:hidden;border-radius:29px}
.tu-sweep::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:5;background:linear-gradient(110deg,transparent 34%,rgba(255,255,255,.55) 48%,rgba(255,250,235,.25) 52%,transparent 66%);transform:translateX(-130%)}
.tu-sweep.go::after{animation:cadSweepOnce .9s cubic-bezier(.22,1,.36,1) .05s forwards}
@keyframes cadSweepOnce{to{transform:translateX(130%)}}
.tu-glare{position:absolute;left:50%;top:50%;width:140%;aspect-ratio:1;margin:-70% 0 0 -70%;border-radius:50%;pointer-events:none;z-index:6;background:radial-gradient(circle,rgba(255,255,255,.3),transparent 55%);opacity:var(--go,0);transform:translate3d(var(--gx,0%),var(--gy,0%),0);transition:transform .75s cubic-bezier(.22,1.4,.36,1),opacity .4s}
.tu-tilt.drag .tu-glare{transition:transform .07s linear,opacity .2s}
.tu-rise{animation:cadRise .55s cubic-bezier(.22,1,.36,1) both}
@keyframes cadRise{from{opacity:0;transform:translate3d(0,14px,0)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.pm-platin::after,.pm-obsidian::after,.apex-rim::before,.tu-shake,.tu-slam,.tu-tense span,.tu-wave span,.tu-sweep.go::after,.tu-rise{animation:none}.tu-fx,.tu-parts{display:none}.tu-tilt,.tu-glare{transition:none}}
@media (prefers-reduced-motion:reduce){.scrub-draw{animation:none;stroke-dashoffset:0}.ptr-on .ptr-body{transform:none}.ptr-busy .met-needle{animation:none}.seg-pill,.seg-pill.seg-drag{transition:none}}
.cmp-clip{clip-path:inset(0 calc(100% - var(--split)) 0 0);-webkit-clip-path:inset(0 calc(100% - var(--split)) 0 0)}
.cmp-handle{transform:translateX(var(--split))}
.cmp[data-anim='1'] .cmp-clip{transition:clip-path .38s cubic-bezier(.22,1,.36,1),-webkit-clip-path .38s cubic-bezier(.22,1,.36,1)}
.cmp[data-anim='1'] .cmp-handle{transition:transform .38s cubic-bezier(.22,1,.36,1)}
@keyframes cadPing{0%{transform:scale(1);opacity:.7}75%,100%{transform:scale(2.6);opacity:0}}
@keyframes cadHalo{0%{transform:scale(.6);opacity:.55}100%{transform:scale(3.2);opacity:0}}
@keyframes cadSpin{to{transform:rotate(360deg)}}
@keyframes cadBlink{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-2px)}}
@keyframes cadFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.ping{animation:cadPing 2s cubic-bezier(0,0,.2,1) infinite}
.halo{animation:cadHalo 2.4s cubic-bezier(0,0,.2,1) infinite}
.spin{animation:cadSpin .9s linear infinite}
.dot1,.dot2,.dot3{animation:cadBlink 1.2s infinite}.dot2{animation-delay:.15s}.dot3{animation-delay:.3s}
.wm-shine{-webkit-mask:${WM_MASK} center/100% 100% no-repeat;mask:${WM_MASK} center/100% 100% no-repeat;overflow:hidden}
.wm-shine::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(255,255,255,0) 35%,rgba(255,255,255,.85) 50%,rgba(255,255,255,0) 65%);transform:translateX(-100%);animation:cadShimmer 1.6s cubic-bezier(.45,0,.2,1) .1s forwards}
.cad input[type=range]{-webkit-appearance:none;appearance:none;height:32px;background:transparent;width:100%;margin:0}
.cad input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:4px;background:linear-gradient(90deg,${C.ink} var(--p,50%),rgba(24,26,29,.12) var(--p,50%))}
.cad input[type=range]::-moz-range-track{height:4px;border-radius:4px;background:rgba(24,26,29,.12)}
.cad input[type=range]::-moz-range-progress{height:4px;border-radius:4px;background:${C.ink}}
.cad input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-12px;border-radius:50%;background:#fff;box-shadow:0 0 0 .5px rgba(0,0,0,.06),0 3px 8px rgba(0,0,0,.15),0 3px 1px rgba(0,0,0,.06)}
.cad input[type=range]::-moz-range-thumb{width:28px;height:28px;border:0;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.15),0 3px 1px rgba(0,0,0,.06)}
.cad .dual input[type=range]{position:absolute;inset:0;pointer-events:none}
.cad .dual input[type=range]::-webkit-slider-runnable-track{background:transparent}
.cad .dual input[type=range]::-moz-range-track{background:transparent}
.cad .dual input[type=range]::-moz-range-progress{background:transparent}
.cad .dual input[type=range]::-webkit-slider-thumb{pointer-events:auto}
.cad .dual input[type=range]::-moz-range-thumb{pointer-events:auto}
.field{width:100%;height:52px;border-radius:16px;padding:0 16px;font-size:16px;background:rgba(255,255,255,.82);border:1px solid rgba(24,26,29,.09);box-shadow:inset 0 1px 2px rgba(24,26,29,.03);transition:border-color .2s,box-shadow .2s;outline:none}
.field:focus{border-color:rgba(24,26,29,.28);box-shadow:0 0 0 4px rgba(24,26,29,.06)}
.field.err{border-color:rgba(255,59,48,.55);box-shadow:0 0 0 4px rgba(255,59,48,.08)}
textarea.field{height:auto;padding:13px 16px;line-height:1.4;resize:none}
.cad input::placeholder,.cad textarea::placeholder{color:#686C72}
.cad select{-webkit-appearance:none;appearance:none}
.cad .leaflet-container{background:#EEEBE4;font:inherit;outline:0;-webkit-tap-highlight-color:transparent}
.cad .leaflet-tile-pane{will-change:transform}
.cad .soft-tiles .leaflet-tile-pane{filter:grayscale(.55) brightness(1.06) contrast(.92) sepia(.08)}
.cad .leaflet-control-attribution{background:rgba(255,255,255,.86)!important;border-radius:9px;margin:0 10px 0 0!important;padding:2px 7px!important;font-size:9.5px;line-height:1.5;color:${C.mute}}
.cad .leaflet-control-attribution a{color:${C.ink2};text-decoration:none}
.cad .leaflet-top{top:var(--map-t,0px)}
.cad .cad-marker{background:none;border:0;outline:0}
.cad .cad-marker:focus-visible .pin{box-shadow:0 0 0 3px rgba(10,132,255,.55),0 8px 18px -6px rgba(24,26,29,.32)}
.pin{background:linear-gradient(180deg,#fff,#F3F1EB);color:${C.ink};border:1px solid #fff;box-shadow:0 1px 1px rgba(24,26,29,.1),0 8px 18px -6px rgba(24,26,29,.32),inset 0 -1px 0 rgba(24,26,29,.05)}
.pin-sel{background:${C.ink};color:#fff;border-color:${C.ink};box-shadow:0 14px 26px -8px rgba(24,26,29,.6)}
.udot{position:relative;display:block;width:20px;height:20px;border-radius:50%;background:${C.blue};border:3px solid #fff;box-shadow:0 2px 8px rgba(10,132,255,.5),0 0 0 .5px rgba(0,0,0,.08)}
.udot-halo{position:absolute;display:block;left:50%;top:50%;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:rgba(10,132,255,.32)}
.cad .cad-hidden{visibility:hidden!important;pointer-events:none!important}
.cad-cluster{position:absolute;left:0;top:0;width:var(--s);height:var(--s);transform:translate(-50%,-50%);border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;
  font:600 14px/1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.01em;color:${C.ink};
  background:radial-gradient(120% 120% at 30% 15%,rgba(255,255,255,.97),rgba(246,244,238,.94));
  box-shadow:0 0 0 5px rgba(255,255,255,.38),0 0 0 5.5px rgba(24,26,29,.06),0 10px 22px -10px rgba(24,26,29,.5),inset 0 0 0 .5px rgba(24,26,29,.08);transition:transform .25s}
.cad-cluster:active{transform:translate(-50%,-50%) scale(.92)}
.cad .cad-marker:focus-visible .cad-cluster{box-shadow:0 0 0 3px rgba(10,132,255,.55),0 10px 22px -10px rgba(24,26,29,.5)}
.cad{--spring-ios:cubic-bezier(.22,1,.36,1);--spring-bounce:cubic-bezier(.34,1.32,.64,1);overscroll-behavior-y:contain;touch-action:manipulation}
:where(.cad button:not(.pfx)){transition:scale .42s var(--spring-bounce),background-color .2s,color .2s,border-color .2s,box-shadow .2s,opacity .2s}
:where(.cad button:not(.pfx):not(:disabled):active){scale:.97;transition-duration:.06s}
@media (max-width:767px){.cad-full{width:100%;max-width:100vw;min-height:100dvh}}
@media (prefers-reduced-motion:reduce){.ping,.halo,.skel::after,.wm-shine::after,.dot1,.dot2,.dot3{animation:none}}
.dp-ring .r{stroke-dasharray:1;stroke-dashoffset:1}
.dp.holding .dp-ring .r{stroke-dashoffset:0;transition:stroke-dashoffset 1s linear}
.dp-wave{position:absolute;inset:0;border-radius:9999px;border:1.5px solid rgba(94,113,88,.45);opacity:0;pointer-events:none}
.dp.holding .dp-wave{animation:dpwave 1s ease-out infinite}
.dp.holding .dp-wave.w2{animation-delay:.33s}
.dp.holding .dp-wave.w3{animation-delay:.66s}
@keyframes dpwave{from{transform:scale(1);opacity:.7}to{transform:scale(1.9);opacity:0}}
@media (prefers-reduced-motion:reduce){.dp.holding .dp-wave{animation:none}}
.sign-ring{position:absolute;right:13px;top:50%;width:30px;height:30px;margin-top:-15px;z-index:2;pointer-events:none;opacity:0;transition:opacity .2s}
.sign-ring .r{stroke-dasharray:1;stroke-dashoffset:1}
.sign.holding .sign-ring,.sign.signed .sign-ring{opacity:1}
.sign.holding .sign-ring .r{stroke-dashoffset:0;transition:stroke-dashoffset 1s linear}
.sign.signed .sign-ring .r{stroke-dashoffset:0}
.sign.holding .sign-ring{animation:signpulse .5s ease-in-out infinite alternate}
@keyframes signpulse{from{transform:scale(1)}to{transform:scale(1.1)}}
@media (prefers-reduced-motion:reduce){.sign.holding .sign-ring{animation:none}}
`;
const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap';
/** Globale Styles; lädt Inter (Fallback außerhalb von Apple-Geräten) & Instrument Serif nur, wenn die Seite sie nicht schon einbindet. */
function GlobalStyles() {
  useEffect(() => {
    if (document.querySelector('link[data-cad-fonts]')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS_URL; l.setAttribute('data-cad-fonts', '');
    document.head.appendChild(l);
  }, []);
  return <style>{CSS}</style>;
}

/* ────────────────────────────────────────────────────────────────────────────
   10 · KONTEXTE: Overlay-Ebene, Sheet-Stapel, App-Zustand
   ──────────────────────────────────────────────────────────────────────────── */
const LayerCtx = React.createContext(null);
const SheetCtx = React.createContext({ stack: [], push() {}, pop() {} });
const AppCtx = React.createContext(null);
const useApp = () => useContext(AppCtx);
const EMPTY_LIST = []; const EMPTY_OBJ = {};
/** Hält neue 5D-Effekte isoliert: scheitert einer auf einem Gerät, bleibt die App bedienbar (mit Fallback). */
class FxBoundary extends React.Component {
  constructor(p) { super(p); this.state = { err: false }; }
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(e) { try { console.warn('5D-Effekt pausiert:', (e && e.message) || e); } catch { /* ignore */ } }
  render() { return this.state.err ? (this.props.fallback ?? null) : this.props.children; }
}

/* ────────────────────────────────────────────────────────────────────────────
   11 · PRIMITIVE BAUSTEINE
   ──────────────────────────────────────────────────────────────────────────── */
const Press = React.forwardRef(function Press({ className = '', children, scale = 0.985, type = 'button', onClick, ...rest }, ref) {
  const click = onClick ? (e) => { Haptics.tap('light'); onClick(e); } : undefined;
  return (
    <motion.button ref={ref} type={type} whileTap={{ scale }} transition={{ type: 'spring', stiffness: 420, damping: 32 }} className={`pfx ${className}`} onClick={click} {...rest}>
      {children}
    </motion.button>
  );
});

/** Foto mit Shimmer-Platzhalter; lädt lazy & asynchron dekodiert. */
function Photo({ id, tier = 'p', className = '', alt = '', pos, eager = false }) {
  const src = ph(id, tier);
  const [state, setState] = useState({ src, ok: false, err: false });
  if (state.src !== src) setState({ src, ok: false, err: false });
  return (
    <span className={`skel ${state.ok || state.err ? 'done' : ''} block overflow-hidden ${className}`} aria-hidden={alt ? undefined : true}>
      {src && !state.err && (
        <img
          ref={(el) => { if (el && el.complete && el.naturalWidth && !state.ok) setState((s) => ({ ...s, ok: true })); }}
          src={src} alt={alt} draggable={false} decoding="async" loading={eager ? 'eager' : 'lazy'}
          onLoad={() => setState((s) => ({ ...s, ok: true }))} onError={() => setState((s) => ({ ...s, err: true }))}
          className={`photo absolute inset-0 h-full w-full select-none object-cover transition-opacity duration-500 ${state.ok ? 'opacity-100' : 'opacity-0'}`}
          style={pos ? { objectPosition: pos } : undefined}
        />
      )}
    </span>
  );
}
function Avatar({ src, name = '', size = 36, className = '', ring = false }) {
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${ring ? 'ring-2 ring-white' : ''} ${className}`}
      style={{ width: size, height: size, background: src ? undefined : 'linear-gradient(145deg,#EFE6D6,#D9DFD2)' }}>
      {src ? <Photo id={src} tier="a" className="absolute inset-0" /> : <span className="font-semibold text-[#5E6168]" style={{ fontSize: size * 0.36 }}>{initials(name)}</span>}
    </span>
  );
}
const faceSrc = (id) => (P[id] ? P[id] : null);
function Switch({ on, onChange, label, disabled = false }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 ${on ? 'bg-[#34C759]' : 'bg-[rgba(120,120,128,.16)]'} ${disabled ? 'opacity-50' : ''}`}>
      <motion.span className="absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,.15),0_3px_1px_rgba(0,0,0,.06),0_0_0_.5px_rgba(0,0,0,.04)]"
        animate={{ x: on ? 20 : 0 }} transition={spring} />
    </button>
  );
}

/* Segmented Control: die Auswahl-Pille gleitet per Prozent-Translation (skalierungsfest) */
function Segmented({ options, value, onChange, small = false, className = '', label }) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  const n = Math.max(1, options.length);
  const box = useRef(null); const pill = useRef(null); const drag = useRef(null); const raf = useRef(0); const quiet = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // Magnetisch: Pille folgt dem Finger (Ref-Style, 0 Re-Renders) und rastet mit Feder am nächsten Segment ein
  const down = (e) => { if (n < 2 || (e.pointerType === 'mouse' && e.button !== 0)) return; drag.current = { x0: e.clientX, id: e.pointerId, on: false }; };
  const move = (e) => {
    const d = drag.current; const b = box.current; const pl = pill.current; if (!d || !b || !pl) return;
    if (!d.on) { if (Math.abs(e.clientX - d.x0) < 6) return; d.on = true; try { b.setPointerCapture(d.id); } catch { /* ältere Browser */ } pl.classList.add('seg-drag'); }
    const rc = b.getBoundingClientRect(); const w = Math.max(1, (rc.width - 4) / n);
    const x = clamp(e.clientX - rc.left - 2 - w / 2, -6, (n - 1) * w + 6);
    cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => { if (pill.current) pill.current.style.setProperty('--seg-x', `${x.toFixed(1)}px`); });
  };
  const up = (e) => {
    const d = drag.current; drag.current = null; if (!d || !d.on) return;
    cancelAnimationFrame(raf.current); quiet.current = Date.now();
    const pl = pill.current; if (pl) { pl.classList.remove('seg-drag'); pl.style.removeProperty('--seg-x'); }
    const b = box.current; if (!b) return;
    const rc = b.getBoundingClientRect(); const j = clamp(Math.floor(((e.clientX - rc.left) / Math.max(1, rc.width)) * n), 0, n - 1);
    if (options[j] && options[j].value !== value) { Haptics.tap(); onChange(options[j].value); }
  };
  const cancel = () => { drag.current = null; const pl = pill.current; if (pl) { pl.classList.remove('seg-drag'); pl.style.removeProperty('--seg-x'); } };
  return (
    <div ref={box} className={`relative flex rounded-full bg-[rgba(118,118,128,.12)] p-[2px] ${className}`} role="radiogroup" aria-label={label} style={{ touchAction: 'pan-y' }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
      <span ref={pill} aria-hidden className="seg-pill absolute bottom-[2px] left-[2px] top-[2px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,.12),0_3px_1px_rgba(0,0,0,.04),0_0_0_.5px_rgba(0,0,0,.04)]"
        style={{ width: `calc((100% - 4px) / ${n})`, transform: `translateX(var(--seg-x, ${i * 100}%)) scale(var(--seg-s, 1))` }} />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value}
          onClick={() => { if (Date.now() - quiet.current < 350) return; if (o.value !== value) onChange(o.value); }}
          className={`relative z-[1] flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 font-semibold transition-colors duration-200 ${small ? 'h-[28px] text-[12.5px]' : 'h-[34px] text-[13.5px]'} ${o.value === value ? 'text-[#161618]' : 'text-[#6C7178]'}`}>
          {o.icon && <o.icon size={small ? 13 : 15} />}{o.label}
        </button>
      ))}
    </div>
  );
}

function Chip({ active, onClick, icon: I, children, className = '', small = false, ...rest }) {
  return (
    <Press scale={0.95} onClick={onClick} aria-pressed={active} {...rest}
      className={`flex shrink-0 items-center gap-1.5 rounded-full font-medium transition-colors duration-200 ${small ? 'h-[32px] px-3 text-[12.5px]' : 'h-[38px] px-3.5 text-[13.5px]'} ${active ? 'ink' : 'card text-[#3D4148]'} ${className}`}>
      {I && <I size={small ? 13 : 15} />}{children}
    </Press>
  );
}

const LiveDot = ({ size = 8, color = C.green, still = false }) => (
  <span className="relative inline-flex shrink-0" style={{ width: size, height: size }} aria-hidden="true">
    {!still && <span className="ping absolute inset-0 rounded-full" style={{ background: color }} />}
    <span className="relative inline-block rounded-full" style={{ width: size, height: size, background: color, boxShadow: `0 0 0 2px rgba(255,255,255,.9), 0 0 10px ${color}` }} />
  </span>
);

/** Markenneutrale Status-Pille: „Health aktiv“ mit grünem Licht */
function WatchPill({ watch, onClick, className = '' }) {
  const on = IS_NATIVE && !!watch;
  return (
    <Press scale={0.95} onClick={onClick} aria-label={on ? `Health aktiv: ${watchName(watch)}` : 'Health verbinden'}
      className={`chrome flex h-[34px] shrink-0 items-center gap-2 rounded-full pl-3 pr-3.5 text-[12.5px] font-semibold ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        {on ? (
          <motion.span key="on" className="flex items-center gap-2" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <LiveDot size={7} /> Health aktiv
          </motion.span>
        ) : (
          <motion.span key="off" className="flex items-center gap-2 text-[#5E6168]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <span className="h-[7px] w-[7px] rounded-full bg-[#B9BCC1]" /> Health verbinden
          </motion.span>
        )}
      </AnimatePresence>
    </Press>
  );
}

const IconBtn = ({ children, onClick, label, className = '', size = 40, tone = 'chrome', ...rest }) => (
  <Press scale={0.92} onClick={onClick} aria-label={label} title={label} {...rest}
    className={`${tone} flex shrink-0 items-center justify-center rounded-full text-[#161618] ${className}`} style={{ width: size, height: size }}>
    {children}
  </Press>
);

const SectionTitle = ({ children, action, onAction, sub }) => (
  <div className="mb-3 mt-9 flex items-end justify-between gap-3 px-5">
    <div className="min-w-0">
      <h2 className="text-[21px] font-semibold tracking-[-0.022em]">{children}</h2>
      {sub && <p className="mt-0.5 text-[13px] text-[#686C72]">{sub}</p>}
    </div>
    {action && (
      <button type="button" onClick={onAction} className="tap flex shrink-0 items-center gap-0.5 pb-0.5 text-[14px] font-medium text-[#6C7178]">
        {action}<ChevronRight size={16} />
      </button>
    )}
  </div>
);

/** Formularfeld mit Label, Fehlertext und Shake bei Fehlern */
const SHAKE = { x: [0, -10, 9, -7, 6, -3, 2, 0], transition: { duration: 0.45, ease: 'easeOut' } };
/** Shake-Animation, ausgelöst über einen Zähler (ohne das Feld neu zu mounten → Fokus bleibt) */
function useShake(n) {
  const ctl = useAnimationControls();
  useEffect(() => { if (n) ctl.start(SHAKE); }, [n, ctl]);
  return ctl;
}
function Field({ label, error, shake = 0, right, left, as = 'input', className = '', hint, ...props }) {
  const El = as;
  const id = useId();
  const ctl = useShake(shake);
  return (
    <motion.div className={className} animate={ctl}>
      {label && <label htmlFor={id} className="mb-1.5 block px-1 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[#686C72]">{label}</label>}
      <div className="relative">
        <El id={id} aria-invalid={!!error} aria-describedby={error ? `${id}e` : undefined} className={`field ${error ? 'err' : ''} ${right ? 'pr-12' : ''}`} style={left ? { paddingLeft: 34 } : undefined} {...props} />
        {left && <div className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[16px] font-semibold text-[#686C72]">{left}</div>}
        {right && <div className="absolute inset-y-0 right-1.5 flex items-center">{right}</div>}
      </div>
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p key="e" id={`${id}e`} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1.5 px-1 text-[12.5px] font-medium text-[#D70015]">{error}</motion.p>
        ) : hint ? (
          <motion.p key="h" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-1.5 px-1 text-[12.5px] text-[#686C72]">{hint}</motion.p>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

/** iOS-Slider (Track zeigt den Fortschritt über eine CSS-Variable) */
function Slider({ value, min, max, step = 1, onChange, label, valueText }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={valueText}
      onChange={(e) => onChange(Number(e.target.value))} style={{ '--p': `${p}%` }} />
  );
}
/** Doppel-Slider für Bereiche (z. B. Pace von–bis) */
function RangeSlider({ lo, hi, min, max, step = 5, onChange, label, fmt = (v) => v }) {
  const pl = ((lo - min) / (max - min)) * 100, pr = ((hi - min) / (max - min)) * 100;
  return (
    <div className="dual relative h-[32px]">
      <span className="absolute inset-x-0 top-1/2 h-[4px] -translate-y-1/2 rounded-full bg-[rgba(24,26,29,.12)]" />
      <span className="absolute top-1/2 h-[4px] -translate-y-1/2 rounded-full bg-[#161618]" style={{ left: `${pl}%`, right: `${100 - pr}%` }} />
      <input type="range" min={min} max={max} step={step} value={lo} aria-label={`${label} von`} aria-valuetext={fmt(lo)}
        onChange={(e) => onChange([Math.min(Number(e.target.value), hi - step), hi])} />
      <input type="range" min={min} max={max} step={step} value={hi} aria-label={`${label} bis`} aria-valuetext={fmt(hi)}
        onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo + step)])} />
    </div>
  );
}

const Skeleton = ({ className = '', style }) => <span className={`skel block ${className}`} style={style} aria-hidden="true" />;

/* ────────────────────────────────────────────────────────────────────────────
   12 · SHEETS — iOS-Physik: der Screen darunter skaliert auf 0,95, Radius 28, Dim.
   Gestapelte Sheets rücken nach hinten. Griff & Kopfzeile ziehen zum Schließen.
   ──────────────────────────────────────────────────────────────────────────── */
const SHEET_IN = { duration: 0.26, ease: [0.22, 1, 0.36, 1] };
const SHEET_OUT = { duration: 0.26, ease: [0.22, 1, 0.36, 1] };
/** 0 = Sheet offen, 1 = ganz heruntergezogen – koppelt den Hintergrund (0,95 → 1) an den Finger. */
const sheetPull = motionValue(0);
const PULL_SPRING = { type: 'spring', stiffness: 420, damping: 38 };
const SHEET_VARIANTS = { out: (v) => ({ y: '100%', transition: v ? { type: 'spring', stiffness: 520, damping: 46, velocity: v, restDelta: 1 } : SHEET_OUT }) };
function Sheet({ open, onClose, label, title, subtitle, left, right, header, footer, children, size = 'large', bodyRef, bodyClass = '', closeLabel = 'Schließen' }) {
  const layer = useContext(LayerCtx);
  const { stack, push, pop } = useContext(SheetCtx);
  const id = useId();
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const openedAt = useRef(0);
  const panelRef = useRef(null);
  const controls = useDragControls();
  const dragOut = useRef(0);
  useEffect(() => {
    if (!open) return undefined;
    openedAt.current = performance.now(); dragOut.current = 0;
    const prev = document.activeElement;
    push(id, () => closeRef.current());
    const t = setTimeout(() => panelRef.current && panelRef.current.focus({ preventScroll: true }), 60);
    return () => { clearTimeout(t); pop(id); if (prev && typeof prev.focus === 'function' && document.contains(prev)) prev.focus({ preventScroll: true }); };
  }, [open, id, push, pop]);
  const idx = stack.indexOf(id);
  const lastIdx = useRef(0); if (idx >= 0) lastIdx.current = idx;
  const level = idx >= 0 ? idx : lastIdx.current;
  const covered = idx >= 0 && idx < stack.length - 1;
  const kb = useKeyboardInset(open && idx >= 0 && !covered);
  const dismiss = () => { if (performance.now() - openedAt.current > 380) closeRef.current(); };
  const startDrag = (e) => { if (e.target.closest('button,a,input,textarea,select,[data-nodrag]')) return; controls.start(e); };
  // Pull-to-dismiss auch aus dem Inhalt: ganz oben + Zug nach unten → das Sheet folgt dem Finger (wie iOS)
  useEffect(() => {
    const panel = panelRef.current; const body = panel && panel.querySelector('[data-sheet-body]');
    if (!open || !body) return undefined;
    let sx = 0, sy = 0, armed = false, decided = false, dragging = false, pe = null;
    const onPointer = (e) => { if (e.pointerType !== 'mouse') pe = e; };
    const onStart = (e) => {
      armed = false; decided = false; dragging = false;
      if (e.touches.length !== 1) return;
      const t = e.target;
      if (t.closest && t.closest('input,textarea,select,[contenteditable],[data-nodrag],.leaflet-container')) return;
      for (let n = t; n && n !== panel; n = n.parentNode) if (n.scrollTop > 0) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; armed = true;
    };
    const onMove = (e) => {
      if (dragging) { if (e.cancelable) e.preventDefault(); return; }
      if (!armed || decided) return;
      const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
      decided = true;
      if (dy > Math.abs(dx) && pe && e.cancelable) { dragging = true; e.preventDefault(); controls.start(pe); }
    };
    const onEnd = () => { armed = false; dragging = false; };
    const L = [['pointerdown', onPointer, { passive: true }], ['pointermove', onPointer, { passive: true }], ['touchstart', onStart, { passive: true }],
      ['touchmove', onMove, { passive: false }], ['touchend', onEnd, { passive: true }], ['touchcancel', onEnd, { passive: true }]];
    L.forEach(([n, f, o]) => body.addEventListener(n, f, o));
    return () => L.forEach(([n, f]) => body.removeEventListener(n, f));
  }, [open, layer, controls]);
  const offset = 8 + level * 10;
  const h = `calc(100% - var(--top) - ${offset + kb}px)`;
  if (!layer) return null;
  return createPortal(
    <AnimatePresence custom={dragOut.current}>
      {open && (
        <React.Fragment key="s">
          <motion.div className="pointer-events-auto absolute inset-0" style={{ zIndex: 10 + level * 2 }} onClick={dismiss}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-hidden="true" />
          <motion.div ref={panelRef} role="dialog" aria-modal="true" aria-label={label || title} tabIndex={-1}
            className="sheet pointer-events-auto absolute inset-x-0 flex flex-col overflow-hidden rounded-t-[30px] outline-none"
            style={{ zIndex: 11 + level * 2, bottom: kb, transformOrigin: '50% 0%', ...(size === 'large' ? { height: h } : { maxHeight: h }) }}
            initial={{ y: '100%' }} animate={{ y: 0, scale: covered ? 0.94 : 1 }} exit="out" variants={SHEET_VARIANTS} custom={dragOut.current} transition={SHEET_IN}
            drag="y" dragControls={controls} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.03, bottom: 0.8 }}
            onDrag={(e, info) => { if (stack.length <= 1) sheetPull.set(clamp(info.offset.y / 340, 0, 1)); }}
            onDragEnd={(e, info) => {
              animate(sheetPull, 0, PULL_SPRING);
              if (info.offset.y > 90 || info.velocity.y > 500) { dragOut.current = Math.max(1, info.velocity.y); closeRef.current(); }
            }}>
            <div className="shrink-0 touch-none" onPointerDown={startDrag}>
              <div className="flex justify-center pb-1 pt-2"><span className="h-[5px] w-9 rounded-full bg-[rgba(24,26,29,.16)]" /></div>
              {header || ((title || left) && (
                <div className="flex min-h-[48px] items-center gap-2 px-4 pb-2 pt-1">
                  {left}
                  <div className="min-w-0 flex-1">
                    {title && <h2 className="truncate text-[19px] font-semibold tracking-[-0.02em]">{title}</h2>}
                    {subtitle && <p className="truncate text-[12.5px] text-[#686C72]">{subtitle}</p>}
                  </div>
                  {right !== undefined ? right : <IconBtn label={closeLabel} onClick={() => closeRef.current()} size={34} tone="soft"><X size={17} /></IconBtn>}
                </div>
              ))}
            </div>
            <div ref={bodyRef} data-sheet-body="" className={`noscroll min-h-0 flex-1 overflow-y-auto overscroll-contain ${bodyClass}`} style={footer ? undefined : { paddingBottom: 'calc(var(--bot) + 18px)' }}>{children}</div>
            {footer && <div className="shrink-0" style={{ paddingBottom: kb ? 8 : 'calc(var(--bot) + 8px)' }}>{footer}</div>}
            <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-black" initial={false} animate={{ opacity: covered ? 0.1 : 0 }} transition={SHEET_IN} />
          </motion.div>
        </React.Fragment>
      )}
    </AnimatePresence>,
    layer,
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   13 · MARKE: Metronom-A (Nadel schwingt um ihre Achse), Wortmarke, Icons
   ──────────────────────────────────────────────────────────────────────────── */
const A_BODY_PATHS = A_BODY;
/** Nadel-Schwingung per rAF: Keyframes mit kurzem Halt an den Umkehrpunkten (Uhrwerk-Charakter) */
function swingNeedle(el, { frames = [0, 14, 14, -14, -14, 0], times = [0, 0.21, 0.31, 0.62, 0.72, 1], duration = 1700, onDone } = {}) {
  if (!el) return () => {};
  let raf = 0; let t0 = 0;
  const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
  const step = (now) => {
    if (!t0) t0 = now;
    const p = Math.min(1, (now - t0) / duration);
    let i = 0; while (i < times.length - 2 && p > times[i + 1]) i++;
    const span = times[i + 1] - times[i] || 1;
    const a = frames[i] + (frames[i + 1] - frames[i]) * ease(clamp((p - times[i]) / span, 0, 1));
    el.setAttribute('transform', `rotate(${a.toFixed(2)} ${A_PIVOT[0]} ${A_PIVOT[1]})`);
    if (p < 1) raf = requestAnimationFrame(step); else if (onDone) onDone();
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
function MetronomeA({ size = 40, swing = 0, color = C.ink, className = '', onSwingEnd, swingOpts }) {
  const needle = useRef(null);
  const reduce = useReducedMotion();
  const endRef = useRef(onSwingEnd); endRef.current = onSwingEnd;
  const optsRef = useRef(swingOpts); optsRef.current = swingOpts;
  useEffect(() => {
    if (!swing) return undefined;
    if (reduce) { if (endRef.current) endRef.current(); return undefined; }
    return swingNeedle(needle.current, { ...optsRef.current, onDone: () => endRef.current && endRef.current() });
  }, [swing, reduce]);
  return (
    <svg viewBox={`${A_BOX.x} ${A_BOX.y} ${A_BOX.w} ${A_BOX.h}`} height={size} width={(size * A_BOX.w) / A_BOX.h} className={className} aria-hidden="true">
      <path d={A_BODY_PATHS} fill={color} fillRule="evenodd" />
      <g ref={needle}><path d={A_NEEDLE} fill={color} /></g>
    </svg>
  );
}
function Wordmark({ height = 18, color = C.ink, className = '' }) {
  return (
    <svg viewBox={`${WM_X} 0 ${WM_W} ${WM_H}`} height={height} width={(height * WM_W) / WM_H} className={className} role="img" aria-label={APP_NAME}>
      {WM.map((l, i) => (l.d ? <path key={i} d={l.d} fill={color} fillRule="evenodd" /> : null))}
      <path d={A_BODY_PATHS} fill={color} fillRule="evenodd" /><path d={A_NEEDLE} fill={color} />
    </svg>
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
        <motion.span key={`ring${i}`} className="pointer-events-none absolute h-[120px] w-[120px] rounded-full" style={{ border: '1px solid rgba(24,26,29,0.10)' }}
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
/** Akt 1: das Metronom-A erscheint groß, schwingt zweimal und gleitet in die volle Wortmarke. */
function IntroWordmark({ height = 44, stage = 0, onSwingEnd }) {
  const k = height / WM_H; const W = WM_W * k; const S = 2.7;
  const slotW = A_BOX.w * k, slotH = A_BOX.h * k;
  const sx = (A_BOX.x - WM_X + A_BOX.w / 2) * k, sy = (A_BOX.y + A_BOX.h / 2) * k;
  const big = { w: slotW * S, h: slotH * S };
  const AI = WM.findIndex((l) => !l.d);
  return (
    <div className="relative" style={{ width: W, height }} role="img" aria-label={APP_NAME}>
      {WM.map((l, i) => {
        if (!l.d) return null;
        const vx = l.x0 - 6, vw = l.x1 - l.x0 + 12;
        const dir = i < AI ? -1 : 1;
        return (
          <motion.svg key={i} viewBox={`${vx} 0 ${vw} ${WM_H}`} width={vw * k} height={height} className="absolute top-0" style={{ left: (vx - WM_X) * k, overflow: 'visible' }}
            initial={{ opacity: 0, x: -dir * 14 }} animate={stage >= 3 ? { opacity: 1, x: 0 } : { opacity: 0, x: -dir * 14 }}
            transition={{ duration: 0.9, ease: EASE, delay: stage >= 3 ? 0.18 + Math.abs(i - AI) * 0.06 : 0 }}>
            <path d={l.d} fill={C.ink} fillRule="evenodd" />
          </motion.svg>
        );
      })}
      <motion.div className="absolute" style={{ left: W / 2 - big.w / 2, top: height / 2 - big.h / 2, width: big.w, height: big.h }}
        initial={{ opacity: 0, scale: 0.86, x: 0, y: 6 }}
        animate={stage >= 3 ? { opacity: 1, scale: 1 / S, x: sx - W / 2, y: sy - height / 2 } : stage >= 1 ? { opacity: 1, scale: 1, x: 0, y: 0 } : { opacity: 0, scale: 0.86, x: 0, y: 6 }}
        transition={stage >= 3 ? { duration: 1.05, ease: EASE } : { duration: 0.9, ease: EASE }}>
        <MetronomeA size={big.h} swing={stage === 2 ? 1 : 0} onSwingEnd={onSwingEnd} />
      </motion.div>
      {stage >= 4 && <div className="wm-shine pointer-events-none absolute inset-0" />}
    </div>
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
const AppleLogo = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 17 20" fill={color} aria-hidden="true">
    <path d="M14.06 10.62c-.02-2.35 1.92-3.48 2.01-3.54-1.1-1.6-2.8-1.82-3.4-1.85-1.45-.15-2.82.85-3.56.85-.73 0-1.86-.83-3.06-.81-1.58.02-3.03.92-3.84 2.33-1.64 2.84-.42 7.04 1.18 9.34.78 1.13 1.71 2.4 2.93 2.35 1.18-.05 1.62-.76 3.04-.76 1.42 0 1.82.76 3.06.74 1.27-.02 2.07-1.15 2.84-2.28.9-1.31 1.27-2.58 1.29-2.65-.03-.01-2.47-.95-2.49-3.75ZM11.72 3.72c.65-.79 1.09-1.88.97-2.97-.94.04-2.07.62-2.74 1.41-.6.7-1.13 1.81-.99 2.88 1.05.08 2.12-.53 2.76-1.32Z" />
  </svg>
);
function AppIcon({ size = 76 }) {
  return (
    <span className="relative inline-flex items-center justify-center overflow-hidden" style={{ width: size, height: size, borderRadius: size * 0.2237,
      background: 'radial-gradient(120% 90% at 20% 0%, #FFFFFF 0%, #F4F1EA 45%, #E9E3D7 100%)',
      boxShadow: '0 1px 1px rgba(24,26,29,.06), 0 12px 28px -10px rgba(24,26,29,.28), inset 0 1px 0 #fff, inset 0 -1px 0 rgba(24,26,29,.06)' }}>
      <MetronomeA size={size * 0.56} />
    </span>
  );
}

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
      <span className="tnum w-[62px] text-center text-[16.5px] font-semibold tracking-[-0.01em]">{d.getHours()}:{pad2(d.getMinutes())}</span>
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
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(42% 46% at 50% 54%, rgba(24,26,29,.10), rgba(24,26,29,0) 70%)' }} />
      <div className="relative shrink-0" style={{ width: fw, height: fh, transform: `scale(${scale})` }}>
        {[[118, 32], [174, 62], [246, 62]].map(([t, h], i) => <span key={i} aria-hidden className="absolute -left-[3px] w-[4px] rounded-l-[2px]" style={{ top: t, height: h, background: 'linear-gradient(90deg,#B9B4AA,#E6E2DA,#A49F95)' }} />)}
        <span aria-hidden className="absolute -right-[3px] top-[204px] h-[96px] w-[4px] rounded-r-[2px]" style={{ background: 'linear-gradient(270deg,#B9B4AA,#E6E2DA,#A49F95)' }} />
        <div className="absolute inset-0 rounded-[68px] p-[3px]"
          style={{ background: 'linear-gradient(145deg,#ECE8E0 0%,#BDB8AE 24%,#D9D4CB 52%,#A9A399 78%,#EFEBE4 100%)', boxShadow: '0 1px 2px rgba(24,26,29,.12), 0 40px 80px -30px rgba(24,26,29,.45), 0 80px 140px -60px rgba(24,26,29,.35)' }}>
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
              <t.icon size={23} className={A ? 'text-[#161618]' : 'text-[#868A91]'} />
              <span className={`text-[10px] font-semibold tracking-[-0.005em] ${A ? 'text-[#161618]' : 'text-[#868A91]'}`}>{t.label}</span>
            </button>
          );
        })}
      </nav>
      <ChatOrb5D onOpen={onChat} pact={pactWait} label={unread ? `Nachrichten, ${unread} ungelesen` : pactWait ? 'Nachrichten, ein Pact wartet' : 'Nachrichten'}
        className="glass-nav rim pointer-events-auto relative flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-full text-[#161618]">
        <ChatGlyph size={26} />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span key="d" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring}
              className="absolute right-[14px] top-[14px] h-[10px] w-[10px] rounded-full border-2 border-white bg-[#0A84FF]" />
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
            className="chrome rim flex max-w-full items-center gap-2.5 rounded-[22px] py-2 pl-2 pr-4 text-[13.5px] font-semibold">
            <span className="ink flex h-7 w-7 shrink-0 items-center justify-center rounded-full">{toast.icon ? <toast.icon size={14} /> : <Check size={14} className="bold" />}</span>
            <span className="line-clamp-2 leading-[1.25]">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   15 · INTRO IN 4 AKTEN · WATCH-HUB · MODUS-WAHL
   ──────────────────────────────────────────────────────────────────────────── */
/** Horizontale Wischgeste (ohne Bibliothek) */
function useSwipe({ onLeft, onRight, min = 50 }) {
  const start = useRef(null); const at = useRef(0);
  return {
    handlers: {
      onPointerDown: (e) => { start.current = { x: e.clientX, y: e.clientY }; },
      onPointerUp: (e) => {
        const s = start.current; start.current = null; if (!s) return;
        const dx = e.clientX - s.x, dy = e.clientY - s.y;
        if (Math.abs(dx) > min && Math.abs(dx) > Math.abs(dy) * 1.4) { at.current = Date.now(); if (dx < 0 && onLeft) onLeft(); if (dx > 0 && onRight) onRight(); }
      },
    },
    /** true direkt nach einer Wischgeste → den folgenden Klick ignorieren */
    recent: () => Date.now() - at.current < 450,
  };
}
const ActDots = ({ act, total = 4 }) => (
  <div className="flex items-center justify-center gap-1.5" aria-label={`Akt ${act} von ${total}`}>
    {Array.from({ length: total }, (_, i) => (
      <motion.span key={i} className="h-[6px] rounded-full bg-[#161618]" animate={{ width: i + 1 === act ? 18 : 6, opacity: i + 1 === act ? 0.9 : 0.18 }} transition={spring} />
    ))}
  </div>
);

/* Akt 2: drei schwebende Glas-Karten mit 3D-Parallax */
function PaceRingCard() {
  return (
    <div className="card frost rim flex h-full flex-col rounded-[26px] p-4">
      <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#686C72]">Dein Rhythmus</span>
      <div className="relative mx-auto mt-2 h-[104px] w-[104px]">
        <svg viewBox="0 0 104 104" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="52" cy="52" r="44" fill="none" stroke={C.sage} strokeWidth="9" />
          <motion.circle cx="52" cy="52" r="44" fill="none" stroke={C.ink} strokeWidth="9" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 0.74 }} transition={{ duration: 1.6, ease: EASE, delay: 0.5 }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tnum text-[26px] font-semibold leading-none tracking-[-0.03em]">5:24</span>
          <span className="mt-0.5 text-[11px] text-[#686C72]">/km Ø-Pace</span>
        </div>
      </div>
      <span className="mt-auto flex items-center gap-1 text-[11.5px] font-medium text-[#5E7158]"><TrendingUp size={12} /> 14 s schneller</span>
    </div>
  );
}
function VerifiedCard() {
  return (
    <div className="card frost rim flex h-full flex-col items-center rounded-[26px] p-4 text-center">
      <span className="chrome flex h-[28px] items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold"><LiveDot size={6} /> Health aktiv</span>
      <span className="mt-4 flex h-[58px] w-[58px] items-center justify-center rounded-full bg-[#F1EEE7]"><BadgeCheck size={30} className="text-[#161618]" /></span>
      <span className="mt-3 text-[15px] font-semibold tracking-[-0.01em]">Echtes Tempo</span>
      <span className="mt-1 text-[11.5px] leading-snug text-[#686C72]">Pace & Cadence direkt von deiner Uhr</span>
    </div>
  );
}
function InviteCard() {
  return (
    <div className="card frost rim flex h-full flex-col items-end rounded-[26px] p-4 text-right">
      <div className="flex flex-row-reverse items-center gap-2">
        <Avatar src={P.lena} name="Lena" size={34} />
        <span className="leading-tight"><span className="block text-[12.5px] font-semibold">Lena</span><span className="text-[10.5px] text-[#686C72]">94 % Match</span></span>
      </div>
      <span className="mt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#686C72]">Einladung</span>
      <span className="serif mt-0.5 whitespace-nowrap text-[22px] leading-[1.02]">Sa · 09:00</span>
      <span className="mt-1 whitespace-nowrap text-[12px] text-[#3D4148]">6 km + Kaffee</span>
      <span className="ink mt-auto flex h-[32px] items-center justify-center gap-1 self-end rounded-full px-3.5 text-[12px] font-semibold"><Check size={13} className="bold" /> Zusagen</span>
    </div>
  );
}
function FanCard({ c, i, sx, sy }) {
  const rotY = useTransform(sx, (v) => v * 12 * c.z);
  const rotX = useTransform(sy, (v) => -v * 9 * c.z);
  const px = useTransform(sx, (v) => v * 16 * c.z);
  const py = useTransform(sy, (v) => v * 10 * c.z);
  return (
    <motion.div className="absolute left-1/2 top-1/2 -ml-[82px] -mt-[106px] h-[212px] w-[164px]" style={{ zIndex: c.zi }}
      initial={{ x: 0, y: 30, rotate: 0, scale: 0.82, opacity: 0 }} animate={{ x: c.x, y: c.y, rotate: c.r, scale: c.s, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 170, damping: 20, delay: 0.15 + i * 0.12 }}>
      <motion.div className="h-full w-full" style={{ rotateY: rotY, rotateX: rotX, x: px, y: py, transformPerspective: 900 }}>
        <div className="h-full w-full" style={{ animation: `cadFloat ${5 + i}s ease-in-out ${i * 0.7}s infinite` }}>{c.el}</div>
      </motion.div>
    </motion.div>
  );
}
function FanStage() {
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 110, damping: 18 }), sy = useSpring(my, { stiffness: 110, damping: 18 });
  const move = (e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set(clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1)); my.set(clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1)); };
  const cards = [
    { key: 'pace', x: -112, y: 16, r: -8, s: 0.92, z: 0.6, zi: 1, el: <PaceRingCard /> },
    { key: 'invite', x: 112, y: 22, r: 8, s: 0.92, z: 0.75, zi: 2, el: <InviteCard /> },
    { key: 'watch', x: 0, y: -18, r: 0, s: 1, z: 1, zi: 3, el: <VerifiedCard /> },
  ];
  const box = useRef(null); const [k, setK] = useState(1);
  useEffect(() => { // schmale Screens: Fächer passt sich der Breite an
    const el = box.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setK(Math.min(1, el.clientWidth / 410)));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="relative h-[300px] w-full" onPointerMove={move} onPointerLeave={() => { mx.set(0); my.set(0); }} aria-hidden="true">
      <div className="absolute inset-0" style={{ transform: `scale(${k})` }}>
        {cards.map((c, i) => <FanCard key={c.key} c={c} i={i} sx={sx} sy={sy} />)}
      </div>
    </div>
  );
}

/** Akt 3 / Wizard-Schritt 4: Health verbinden — Apple Health & Apple Watch hervorgehoben */
function BrandTile({ id, size = 44 }) {
  if (id === 'apple') {
    return (
      <span className="relative flex shrink-0 items-center justify-center rounded-[12px] bg-white shadow-[0_1px_2px_rgba(24,26,29,.1),inset_0_0_0_.5px_rgba(24,26,29,.08)]" style={{ width: size, height: size }}>
        <Heart size={Math.round(size * 0.5)} className="fill-[#FF375F] text-[#FF375F]" />
      </span>
    );
  }
  return (
    <span className="flex shrink-0 items-center justify-center rounded-[12px] bg-[#EFEBE3] text-[15px] font-bold text-[#3D4148] shadow-[inset_0_0_0_.5px_rgba(24,26,29,.06)]" style={{ width: size, height: size }}>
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
          <span className={`block font-semibold tracking-[-0.01em] ${featured ? 'text-[16px]' : 'text-[15px]'}`}>{featured ? 'Apple Health & Apple Watch' : w.name}</span>
          <span className="block truncate text-[12.5px] text-[#686C72]">{featured ? 'Empfohlen · Pace, Cadence & Herzfrequenz' : w.sub}</span>
        </span>
        <span className={`flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full border transition-colors ${on ? 'border-[#161618] bg-[#161618] text-white' : 'border-[rgba(24,26,29,.2)]'}`}>
          {on && <Check size={13} className="bold" />}
        </span>
      </button>
    );
  };
  const head = !bare && (
    <div className="mb-5 px-1">
      <h2 className="serif text-[38px] leading-[1.02]">Verbinde deinen Rhythmus.</h2>
      <p className="mt-2 text-[14.5px] leading-snug text-[#5E6168]">{APP_NAME} liest Pace, Cadence und Herzfrequenz direkt von deiner Uhr.</p>
    </div>
  );
  if (!IS_NATIVE) {
    return (
      <div className="relative">
        {head}
        <div className="card rim flex items-start gap-3 rounded-[24px] p-4">
          <BrandTile id="apple" size={48} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-[16px] font-semibold tracking-[-0.01em]"><span className="h-[8px] w-[8px] shrink-0 rounded-full bg-[#B9BCC1]" /> Health verbinden</span>
            <span className="mt-1 block text-[13px] leading-snug text-[#6C7178]">Keine Smartwatch nötig – Apple Health synchronisiert Schritte, Distanz und Läufe direkt über dein iPhone sowie automatisch über Apple Watch, Garmin, Xiaomi, Whoop & Strava (Live-Sync in der iOS-App).</span>
          </span>
        </div>
        {onLater && !bare && <Press onClick={onLater} className="ink mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">Weiter <ArrowRight size={18} /></Press>}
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
              style={{ background: 'radial-gradient(circle, rgba(52,199,89,.55), rgba(52,199,89,0) 68%)' }}
              initial={{ scale: 0.3, opacity: 1 }} animate={{ scale: 4.2, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 1.2, ease: EASE }} />
          )}
        </AnimatePresence>
        {phase === 'done' && sel === value ? (
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={spring}
            className="card relative flex h-[54px] items-center justify-center gap-2.5 rounded-full text-[15.5px] font-semibold">
            <LiveDot size={9} /> Health aktiv <span className="font-normal text-[#686C72]">· {watchName(value)}</span>
          </motion.div>
        ) : (
          <Press onClick={connect} disabled={phase === 'connecting'} className="ink relative flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">
            {phase === 'connecting' ? <><Loader2 size={18} className="spin" /> Verbinde mit {watchName(sel)} …</> : <><Watch size={18} /> Verbinden</>}
          </Press>
        )}
      </div>
      {err && <p role="alert" className="mt-2 px-1 text-center text-[12.5px] font-medium text-[#D70015]">{err}</p>}
      {onLater && phase !== 'done' && (
        <button type="button" onClick={onLater} className="tap mx-auto mt-3 block px-4 py-2 text-[14px] font-medium text-[#6C7178]">Später verbinden</button>
      )}
      {onDisconnect && value && phase === 'done' && (
        <button type="button" onClick={onDisconnect} className="tap mx-auto mt-3 block px-4 py-2 text-[14px] font-medium text-[#D70015]">Verbindung trennen</button>
      )}
      <p className="mt-3 flex items-start gap-1.5 px-1 text-[11.5px] leading-snug text-[#686C72]"><Lock size={12} className="mt-[1px] shrink-0" /> Nur Lesezugriff auf Trainings, Distanz, Kalorien & Herzfrequenz. Garmin, Whoop, Coros, Polar & Xiaomi kommen über Apple Health.</p>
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
      <p className="px-1 text-[15px] font-semibold">Aktivität eintragen</p>
      <div className="card rim mt-2 rounded-[24px] p-4">
        <div className="noscroll -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {LOG_SPORTS.map((id) => <Chip key={id} small active={sport === id} icon={sportOf(id).icon} onClick={() => { setSport(id); setErr(''); }}>{sportOf(id).short}</Chip>)}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Field label="Kilometer" value={km} inputMode="decimal" placeholder="0,0" onChange={(e) => { setKm(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7)); setErr(''); }} />
          <Field label="Minuten" value={min} inputMode="numeric" placeholder="45" onChange={(e) => { setMin(e.target.value.replace(/\D/g, '').slice(0, 4)); setErr(''); }} />
        </div>
        {(sport === 'strength' || sport === 'hybrid') && (
          <div className="mt-3 rounded-[18px] bg-[#F3F1EC] p-3">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#686C72]"><Medal size={13} /> Gym-PR (optional)</p>
            <div className="noscroll -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">{PR_LIFTS.map((l) => <Chip key={l} small active={pr.label === l} onClick={() => { setPr((p) => ({ ...p, label: p.label === l ? '' : l })); setErr(''); }}>{l}</Chip>)}</div>
            <Field className="mt-2" label="Übung" value={pr.label} placeholder="z. B. Bankdrücken" onChange={(e) => { setPr((p) => ({ ...p, label: e.target.value.slice(0, 40) })); setErr(''); }} />
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <Field label="Gewicht (kg)" value={pr.w} inputMode="decimal" placeholder="80" onChange={(e) => { setPr((p) => ({ ...p, w: e.target.value.replace(/[^\d.,]/g, '').slice(0, 6) })); setErr(''); }} />
              <Field label="Wiederholungen" value={pr.reps} inputMode="numeric" placeholder="5" onChange={(e) => { setPr((p) => ({ ...p, reps: e.target.value.replace(/\D/g, '').slice(0, 3) })); setErr(''); }} />
            </div>
          </div>
        )}
        <p className="mt-3 flex items-center gap-1.5 px-1 text-[12px] text-[#686C72]"><Info size={13} className="shrink-0" /> Manuell geloggt · XP & Pacts zählen nur mit GPS</p>
        {err && <p role="alert" className="mt-2 px-1 text-[12.5px] font-medium text-[#D70015]">{err}</p>}
        <Press onClick={save} disabled={busy} className="ink mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-[15.5px] font-semibold">
          {busy ? <Loader2 size={18} className="spin" /> : <><Plus size={18} /> Aktivität speichern</>}
        </Press>
        <input ref={file} type="file" className="hidden" onChange={onGpx} />
        <Press onClick={() => file.current && file.current.click()} disabled={busy} className="soft mt-2 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold">
          <Route size={16} /> .GPX-Lauf importieren
        </Press>
      </div>
      {recent.length > 0 && (
        <div className="card rim mt-3 rounded-[24px] px-4 py-1">
          {recent.map((x, i) => {
            const S = sportOf(x.sport);
            return (
              <button type="button" key={x.id} onClick={() => openWorkout(x)} aria-label={`Analyse: ${S.label}`} className={`tap flex w-full items-center gap-3 py-2.5 text-left ${i ? 'border-t hair' : ''}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#F1EEE7]"><S.icon size={16} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{x.sport === 'walk' ? 'Gehen' : S.label}{x.source === 'gpx' ? ' · GPX' : x.source === 'health' ? ' · Apple Health' : x.source === 'gps' ? ' · Live-GPS' : ''}{x.rpe ? ` · ${de(x.rpe)}/10` : ''}</span>
                  <span className="text-[12px] text-[#686C72]">{new Date(x.start).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}{CLOUD && x.synced === false ? ' · wird synchronisiert' : ''}</span>
                </span>
                <span className="tnum text-[14.5px] font-semibold">{x.km ? `${de(x.km)} km` : hm(x.min)}</span>
                <ChevronRight size={16} className="shrink-0 text-[#8E9298]" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Akt 4 / Wizard-Schritt 5: Sichtbarkeit */
const MODES = [
  { id: 'sport', title: 'Nur Sport & Community', sub: 'Trainingspartner, Runs und Events in deiner Nähe.', icon: Users },
  { id: 'dating', title: 'Sport & Dating', sub: 'Zusätzlich Menschen kennenlernen – im gleichen Rhythmus.', icon: Heart },
];
function ModePicker({ value, onChange }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Sichtbarkeit">
        {MODES.map((m) => {
          const on = value === m.id;
          return (
            <Press key={m.id} scale={0.97} role="radio" aria-checked={on} onClick={() => { if (!on) { fx.tick(); onChange(m.id); } }}
              className={`card rim relative flex min-h-[188px] flex-col rounded-[28px] p-4 text-left transition-shadow duration-300 ${on ? 'shadow-[0_0_0_2px_#161618,0_18px_40px_-18px_rgba(24,26,29,.45)]' : ''}`}>
              <span className={`flex h-[44px] w-[44px] items-center justify-center rounded-full transition-colors duration-300 ${on ? 'bg-[#161618] text-white' : 'bg-[#F1EEE7] text-[#161618]'}`}><m.icon size={21} /></span>
              <span className="mt-auto pt-4 text-[17px] font-semibold leading-[1.15] tracking-[-0.02em]">{m.title}</span>
              <span className="mt-1.5 text-[12.5px] leading-snug text-[#6C7178]">{m.sub}</span>
              <AnimatePresence>
                {on && (
                  <motion.span key="c" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring}
                    className="absolute right-3.5 top-3.5 flex h-[24px] w-[24px] items-center justify-center rounded-full bg-[#34C759] text-white"><Check size={13} className="bold" /></motion.span>
                )}
              </AnimatePresence>
            </Press>
          );
        })}
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-[13px] text-[#686C72]"><ArrowLeftRight size={13} /> Jederzeit mit einem Tap änderbar</p>
    </div>
  );
}

/** Das Intro: Akt 1 (Metronom & Wortmarke) · Akt 2 (Glas-Karten) · Akt 3 (Watch) · Akt 4 (Modus).
    Beim ersten Start folgen auf Akt 2 Anmeldung und Profil-Assistent (dessen Schritte 4 & 5 = Akt 3 & 4). */
function Intro({ replay = false, soundsOn = true, onDone, onSkip, profile, setProfile }) {
  const [act, setAct] = useState(1);
  const [stage, setStage] = useState(0);
  const [needTap, setNeedTap] = useState(false);
  const timers = useRef([]);
  const later = useCallback((fn, ms) => { timers.current.push(setTimeout(fn, ms)); }, []);
  useEffect(() => {
    const auto = replay || !soundsOn || SoundEngine.running;
    later(() => setStage(1), 250);
    if (auto) later(() => setStage((s) => (s < 2 ? 2 : s)), 1100);
    else later(() => setNeedTap(true), 1200);
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const begin = () => { SoundEngine.unlock(); setNeedTap(false); setStage((s) => (s < 2 ? 2 : s)); };
  const onSwingEnd = useCallback(() => {
    setStage(3);
    later(() => fx.chime(), 420);
    later(() => setStage(4), 1250);
    later(() => setStage(5), 2500);
  }, [later]);
  const next = () => {
    if (act === 1) { if (stage < 2) begin(); else if (stage >= 4) setAct(2); return; }
    if (act === 2) { if (replay) setAct(3); else onDone(); return; }
    if (act === 3) { setAct(4); return; }
    onDone();
  };
  const prev = () => { if (act === 2) setAct(1); else if (act === 3) setAct(2); else if (act === 4) setAct(3); };
  const swipe = useSwipe({ onLeft: () => { if (act <= 2) next(); }, onRight: prev });
  const tap = () => { if (!swipe.recent()) next(); };
  const skip = () => { SoundEngine.unlock(); if (replay) onDone(); else onSkip(); };
  return (
    <div className="ambient absolute inset-0 overflow-hidden" {...swipe.handlers}>
      <div className="absolute inset-x-0 z-[5] flex items-center justify-between px-5" style={{ top: 'calc(var(--top) + 6px)' }}>
        <span className="h-[34px]">{act >= 3 && <WatchPill watch={profile && profile.watch} onClick={() => setAct(3)} />}</span>
        <button type="button" onClick={skip} className="tap h-[34px] px-2 text-[14px] font-medium text-[#686C72]">{replay ? 'Schließen' : 'Überspringen'}</button>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {act === 1 && (
          <motion.button key="a1" type="button" onClick={tap} aria-label={stage < 2 ? 'Intro starten' : 'Weiter'}
            className="absolute inset-0 flex flex-col items-center justify-center" exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.45, ease: EASE } }}>
            <div className="-mt-10 flex flex-col items-center">
              <IntroWordmark height={46} stage={stage} onSwingEnd={onSwingEnd} />
              <motion.p className="serif mt-7 text-center text-[30px] leading-[1.06]" initial={{ opacity: 0, y: 10 }} animate={stage >= 4 ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }} transition={{ duration: 0.9, ease: EASE }}>
                {BRAND.TAGLINE_LINES.map((l, i) => <span key={i} className="block">{l}</span>)}
              </motion.p>
            </div>
            <div className="absolute inset-x-0 flex flex-col items-center gap-4" style={{ bottom: 'calc(var(--bot) + 34px)' }}>
              <AnimatePresence mode="wait">
                {needTap && stage < 2 && (
                  <motion.span key="t" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="chrome flex h-[40px] items-center gap-2 rounded-full px-4 text-[13.5px] font-medium text-[#3D4148]">
                    <Volume2 size={15} /> Zum Starten tippen
                  </motion.span>
                )}
                {stage >= 5 && (
                  <motion.span key="n" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-1 text-[13.5px] font-medium text-[#686C72]">
                    Tippen oder wischen <ChevronRight size={15} />
                  </motion.span>
                )}
              </AnimatePresence>
              <ActDots act={1} />
            </div>
          </motion.button>
        )}
        {act === 2 && (
          <motion.div key="a2" className="absolute inset-0 flex flex-col" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.5, ease: EASE }}>
            <div className="flex justify-center" style={{ paddingTop: 'calc(var(--top) + 58px)' }}><Wordmark height={17} /></div>
            <div className="flex min-h-0 flex-1 items-center"><FanStage /></div>
            <div className="px-7 text-center">
              {['Echte Reviere.', 'Echtes Tempo.', 'Echte Rivalen.'].map((l, i) => (
                <motion.p key={l} className="serif text-[31px] leading-[1.08]" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.45 + i * 0.18 }}>{l}</motion.p>
              ))}
            </div>
            <div className="mt-7 flex flex-col items-center gap-4 px-6" style={{ paddingBottom: 'calc(var(--bot) + 22px)' }}>
              <Press onClick={next} className="ink flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">
                {replay ? 'Weiter' : 'Los geht’s'} <ArrowRight size={18} />
              </Press>
              <ActDots act={2} />
            </div>
          </motion.div>
        )}
        {act === 3 && (
          <motion.div key="a3" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            <motion.div className="sheet absolute inset-x-0 bottom-0 flex flex-col rounded-t-[32px]" style={{ top: 'calc(var(--top) + 56px)' }}
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={SHEET_IN}>
              <div className="flex justify-center pt-2"><span className="h-[5px] w-9 rounded-full bg-[rgba(24,26,29,.16)]" /></div>
              <div className="noscroll flex-1 overflow-y-auto px-5 pt-4">
                <WatchHub value={profile && profile.watch} onConnect={(w) => setProfile({ watch: w })} onLater={() => setAct(4)} />
              </div>
              <div className="flex flex-col items-center gap-3 px-5 pt-3" style={{ paddingBottom: 'calc(var(--bot) + 18px)' }}>
                {profile && profile.watch && <Press onClick={next} className="ink flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">Weiter <ArrowRight size={18} /></Press>}
                <ActDots act={3} />
              </div>
            </motion.div>
          </motion.div>
        )}
        {act === 4 && (
          <motion.div key="a4" className="absolute inset-0 flex flex-col px-5" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, scale: 1.08, transition: { duration: 0.5, ease: EASE } }} transition={{ duration: 0.5, ease: EASE }}
            style={{ paddingTop: 'calc(var(--top) + 64px)', paddingBottom: 'calc(var(--bot) + 22px)' }}>
            <h2 className="serif text-[40px] leading-[1.02]">Wie möchtest du {APP_NAME} nutzen?</h2>
            <p className="mt-2 text-[14.5px] text-[#5E6168]">Du bestimmst, wer dich sieht.</p>
            <div className="mt-7"><ModePicker value={profile ? profile.mode : 'sport'} onChange={(m) => setProfile({ mode: m })} /></div>
            <div className="mt-auto flex flex-col items-center gap-4">
              <Press onClick={next} className="ink flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">{APP_NAME} starten</Press>
              <ActDots act={4} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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
      <label className="flex cursor-pointer items-start gap-2.5 px-1 text-left text-[13px] leading-snug text-[#5E6168]">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="peer sr-only" />
        <span aria-hidden className={`mt-[1px] flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#0A84FF] ${agree ? 'border-[#161618] bg-[#161618] text-white' : error ? 'border-[#D70015] bg-white' : 'border-[rgba(24,26,29,.25)] bg-white'}`}>{agree && <Check size={13} strokeWidth={3} />}</span>
        <span>Ich akzeptiere die <button type="button" onClick={() => onOpen('agb')} className="font-semibold text-[#161618] underline decoration-[rgba(24,26,29,.25)] underline-offset-2">AGB</button> und die <button type="button" onClick={() => onOpen('privacy')} className="font-semibold text-[#161618] underline decoration-[rgba(24,26,29,.25)] underline-offset-2">Datenschutzerklärung</button> und bin mindestens 18 Jahre alt.</span>
      </label>
      {error && <p role="alert" className="mt-1.5 px-1 text-[12.5px] font-medium text-[#D70015]">{error}</p>}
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
        <span className="flex items-center gap-1.5 text-[15px] font-semibold"><AppleLogo size={15} /> Mit Apple anmelden</span>
        <IconBtn label="Abbrechen" onClick={onClose} size={32} tone="soft"><X size={16} /></IconBtn>
      </div>
    }>
      <div className="flex flex-col items-center px-6 pb-2 pt-4 text-center">
        <AppIcon size={64} />
        <AnimatePresence mode="wait">
          {phase === 'form' ? (
            <motion.div key="f" className="w-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="mt-4 text-[17px] font-semibold tracking-[-0.01em]">{existing ? `Weiter als ${existing.name || 'du'}?` : `Account für ${APP_NAME} mit deiner Apple-ID erstellen`}</p>
              {!existing && (
                <>
                  <Field className="mt-5 text-left" label="Vorname" value={name} onChange={(e) => { setName(e.target.value); setErr(null); }} error={err} shake={shake}
                    autoComplete="given-name" placeholder="Dein Vorname" maxLength={24} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} />
                  <div className="card mt-3 flex items-center gap-3 rounded-[16px] px-4 py-3 text-left">
                    <EyeOff size={17} className="text-[#3D4148]" />
                    <span className="flex-1"><span className="block text-[14px] font-medium">E-Mail-Adresse verbergen</span><span className="text-[12px] text-[#686C72]">Weiterleitung über eine private Relay-Adresse</span></span>
                    <Check size={17} className="bold text-[#0A84FF]" />
                  </div>
                </>
              )}
              <Press onClick={go} className="ink mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">
                <AppleLogo size={16} color="#fff" /> {existing ? `Weiter als ${existing.name || 'du'}` : 'Fortfahren'}
              </Press>
            </motion.div>
          ) : (
            <motion.div key="s" className="flex flex-col items-center py-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.span className="relative flex h-[76px] w-[76px] items-center justify-center" animate={phase === 'scan' ? { scale: [1, 1.06, 1] } : { scale: 1 }} transition={{ duration: 0.9, repeat: phase === 'scan' ? Infinity : 0 }}>
                {phase === 'ok' ? <CircleCheck size={64} className="text-[#34C759]" /> : <ScanFace size={64} className="text-[#0A84FF]" />}
              </motion.span>
              <p className="mt-3 text-[15px] font-medium">{phase === 'ok' ? 'Fertig' : 'Face ID'}</p>
            </motion.div>
          )}
        </AnimatePresence>
        <p className="mt-4 text-[11.5px] leading-snug text-[#686C72]">Simulierter Ablauf im Prototyp – in der App-Store-Version übernimmt das „Mit Apple anmelden“ von iOS.</p>
      </div>
    </Sheet>
  );
}

/** true, wenn die Person über einen persönlichen Link hier ist (Freundes-Pass, Club, Duell, offene Hälfte) */
const cameByInvite = () => {
  try { return /[?&](add|club|duel|haelfte)=[^&]{3,}/.test(location.search) || !!localStorage.getItem(DUEL_KEY); } catch { return false; }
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
        <p className="serif mt-3 text-[24px] leading-[1.08] text-[#3D4148]">{BRAND.TAGLINE_LINES.map((l, i) => <span key={i} className="block">{l}</span>)}</p>
      </motion.div>
      <div className="min-h-[24px] flex-1" />
      <motion.div layout animate={cardCtl} transition={{ layout: { duration: 0.45, ease: EASE } }} className="card rim rounded-[32px] p-5">
        <AnimatePresence mode="wait" initial={false}>
          {view === 'start' ? (
            <motion.div key="start" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <p className="text-center text-[15px] font-medium leading-snug text-[#3D4148]">{BRAND.CLAIM}</p>
              <Press onClick={startApple} disabled={busy || restoring || !IS_NATIVE} aria-describedby={IS_NATIVE ? undefined : 'apple-ios'} className="mt-4 flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#161618] text-[16px] font-semibold text-white disabled:opacity-45 shadow-[0_10px_24px_-10px_rgba(24,26,29,.6)]">
                {busy || restoring ? <Loader2 size={18} className="spin" /> : <><AppleLogo size={17} color="#fff" /> Mit Apple fortfahren</>}
              </Press>
              {!IS_NATIVE && <p id="apple-ios" className="mt-1.5 text-center text-[11.5px] font-medium text-[#686C72]">In der iOS-App verfügbar</p>}
              {err.apple && <p role="alert" className="mt-1.5 px-1 text-center text-[12.5px] font-medium text-[#D70015]">{err.apple}</p>}
              <Press onClick={() => go('register')} className="card mt-3 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">
                <Mail size={18} /> Mit E-Mail registrieren
              </Press>
              {invite}
              <AgreeRow agree={agree} setAgree={(v) => { setAgree(v); setErr({}); }} onOpen={setLegal} error={err.agb} />
              <button type="button" onClick={() => go('login')} className="tap mx-auto mt-3 block py-1 text-[14px] text-[#6C7178]">Bereits einen Account? <span className="font-semibold text-[#161618]">Anmelden</span></button>
            </motion.div>
          ) : view === 'confirm' ? (
            <motion.div key="confirm" className="text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <span className="ink mx-auto flex h-12 w-12 items-center justify-center rounded-full"><Mail size={20} /></span>
              <p className="serif mt-3 text-[30px] leading-[1.05]">Fast geschafft.</p>
              <p className="mt-2 text-[14px] leading-relaxed text-[#5E6168]">Wir haben dir einen Bestätigungslink an <b className="font-semibold text-[#161618]">{email.trim()}</b> geschickt. Tippe darauf und melde dich danach hier an.</p>
              <Press onClick={() => go('login')} className="ink mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">Zur Anmeldung <ArrowRight size={18} /></Press>
            </motion.div>
          ) : (
            <motion.form key={view} onSubmit={submit} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <div className="mb-4 flex items-center gap-2">
                <IconBtn label="Zurück" onClick={() => go('start')} size={34} tone="soft"><ChevronLeft size={18} /></IconBtn>
                <h2 className="text-[19px] font-semibold tracking-[-0.02em]">{view === 'register' ? 'Account erstellen' : 'Willkommen zurück'}</h2>
              </div>
              <Field label="E-Mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@beispiel.de"
                value={email} onChange={(e) => { setEmail(e.target.value); setErr({}); }} error={err.email} />
              {err.exists && <button type="button" onClick={() => go('login')} className="tap mt-1 px-1 text-[13px] font-semibold text-[#0A84FF]">Stattdessen anmelden</button>}
              <Field className="mt-3" label="Passwort" type={show ? 'text' : 'password'} autoComplete={view === 'register' ? 'new-password' : 'current-password'} placeholder={view === 'register' ? 'Mindestens 8 Zeichen' : 'Dein Passwort'}
                value={pw} onChange={(e) => { setPw(e.target.value); setErr({}); }} error={err.pw} hint={view === 'register' ? 'Mindestens 8 Zeichen, davon eine Zahl.' : undefined}
                right={<button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Passwort verbergen' : 'Passwort anzeigen'} className="tap flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#6C7178]">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>} />
              {view === 'register' && invite}
              {view === 'register' && <AgreeRow agree={agree} setAgree={(v) => { setAgree(v); setErr({}); }} onOpen={setLegal} error={err.agb} />}
              <Press type="submit" disabled={busy} className="ink mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">
                {busy ? <Loader2 size={18} className="spin" /> : view === 'register' ? 'Account erstellen' : 'Anmelden'}
              </Press>
              <button type="button" onClick={() => go(view === 'register' ? 'login' : 'register')} className="tap mx-auto mt-3.5 block py-1 text-[14px] text-[#6C7178]">
                {view === 'register' ? <>Bereits einen Account? <span className="font-semibold text-[#161618]">Anmelden</span></> : <>Noch kein Account? <span className="font-semibold text-[#161618]">Registrieren</span></>}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
      <p className="mt-4 px-4 text-center text-[11.5px] leading-snug text-[#686C72]">{ds.cloud ? 'Konto, Profil und Chats werden verschlüsselt übertragen und geräteübergreifend synchronisiert.' : 'Demo-Modus: Deine Daten bleiben auf diesem Gerät.'}</p>
      <AppleSheet open={apple} onClose={() => setApple(false)} onDone={(b) => { setApple(false); onAuthed(b); }} />
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   17 · PROFIL-ASSISTENT (5 Schritte) — Basics · Sport & Rhythmus · Prompts · Watch · Sichtbarkeit
   ──────────────────────────────────────────────────────────────────────────── */
const paceLabel = (s) => (s < 270 ? 'Ambitioniert' : s < 330 ? 'Zügig' : s < 390 ? 'Locker' : 'Genussläufer');
const goalStr = (g) => (g.type === 'km' ? `${g.value} km pro Woche` : `${g.value} ${g.value === 1 ? 'Session' : 'Sessions'} pro Woche`);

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
        <div key={i} className={`${cls} bg-[#ECE9E2]`}>
          <Photo id={src} className="absolute inset-0" eager />
          {i > 0 && <button type="button" onClick={() => onChange([src, ...photos.filter((_, j) => j !== i)])} className="glass-ph tap absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-[11px] font-semibold">Als Hauptfoto</button>}
          {i === 0 && <span className="glass-ph absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-[11px] font-semibold">Hauptfoto</span>}
          <button type="button" aria-label={last ? 'Letztes Foto – mindestens 1 Profilfoto erforderlich' : 'Foto entfernen'} aria-disabled={last} onClick={() => drop(i)} className={`glass-ph tap absolute right-2 top-2 flex h-[30px] w-[30px] items-center justify-center rounded-full ${last ? 'opacity-40' : ''}`}><X size={15} /></button>
        </div>
      );
    }
    const first = i === photos.length;
    if (busy && first) {
      return (
        <div key={i} className={cls} role="status">
          <Skeleton className="absolute inset-0" />
          <span className="absolute inset-0 flex items-center justify-center text-[12px] font-medium text-[#686C72]">{big ? 'Wird optimiert …' : ''}</span>
        </div>
      );
    }
    return (
      <button key={i} type="button" onClick={() => input.current && input.current.click()} disabled={busy || !first}
        className={`${cls} tap flex flex-col items-center justify-center gap-1.5 border-[1.5px] border-dashed border-[rgba(24,26,29,.16)] bg-white/50 text-[#686C72] ${first ? '' : 'opacity-60'}`}
        aria-label="Foto hinzufügen">
        {big ? <Camera size={26} /> : <Plus size={20} />}
        {big && <span className="text-[12.5px] font-medium">Foto hinzufügen</span>}
      </button>
    );
  };
  return (
    <div>
      <div className="grid h-[236px] grid-cols-[1.45fr_1fr] grid-rows-2 gap-2.5">{[0, 1, 2].map((i) => slot(i, i === 0))}</div>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <p className="mt-2 px-1 text-[12px] text-[#686C72]">{photos.length === 1 ? 'Mindestens 1 Profilfoto erforderlich – zum Ersetzen erst ein neues hochladen. ' : !photos.length ? 'Mindestens 1 Foto ist Pflicht. ' : ''}Fotos werden auf deinem Gerät auf max. 900 px verkleinert{ds.cloud ? ' und sicher hochgeladen' : ''}.</p>
    </div>
  );
}

function CityField({ city, onPick, error, shake, notify }) {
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
        right={<button type="button" onClick={locate} disabled={busy} aria-label="Aktuellen Standort verwenden" className="tap flex h-[40px] w-[40px] items-center justify-center rounded-full bg-[#F1EEE7] text-[#161618]">{busy ? <Loader2 size={17} className="spin" /> : <LocateFixed size={18} />}</button>} />
      {sugg.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 px-1">
          {sugg.map((s) => <Chip key={s.name} small icon={MapPin} onClick={() => { setQ(s.name); onPick({ city: s.name, coords: { lat: s.lat, lng: s.lng } }); }}>{s.name}</Chip>)}
        </div>
      )}
    </div>
  );
}

function SportPace({ p, set }) {
  const toggle = (k) => set({ sports: p.sports.includes(k) ? p.sports.filter((s) => s !== k) : [...p.sports, k] });
  const g = p.goal;
  return (
    <div>
      <p className="mb-2 px-1 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[#686C72]">Sportarten</p>
      <div className="flex flex-wrap gap-2">
        {SPORT_KEYS.map((k) => <Chip key={k} active={p.sports.includes(k)} icon={SPORTS[k].icon} onClick={() => toggle(k)}>{SPORTS[k].label}</Chip>)}
      </div>
      <div className="card mt-5 rounded-[24px] p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] font-semibold text-[#686C72]">Wohlfühl-Pace</span>
          <span className="text-[12px] font-medium text-[#5E7158]">{paceLabel(p.pace)}</span>
        </div>
        <p className="tnum mt-1 text-[34px] font-semibold leading-none tracking-[-0.03em]">{paceStr(p.pace)}<span className="ml-1 text-[15px] font-medium text-[#686C72]">/km</span></p>
        <div className="mt-3"><Slider value={p.pace} min={210} max={480} step={5} onChange={(v) => set({ pace: v })} label="Pace" valueText={`${paceStr(p.pace)} pro Kilometer`} /></div>
        <div className="flex justify-between text-[11.5px] text-[#686C72]"><span>3:30</span><span>8:00 /km</span></div>
      </div>
      <div className="card mt-3 rounded-[24px] p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-semibold text-[#686C72]">Wochenziel</span>
          <Segmented small className="w-[160px]" label="Einheit des Wochenziels" value={g.type}
            onChange={(t) => set({ goal: t === 'km' ? { type: 'km', value: 42 } : { type: 'sessions', value: 4 } })}
            options={[{ value: 'km', label: 'Kilometer' }, { value: 'sessions', label: 'Sessions' }]} />
        </div>
        <p className="tnum mt-2 text-[26px] font-semibold tracking-[-0.03em]">{goalStr(g)}</p>
        <div className="mt-2">
          {g.type === 'km'
            ? <Slider value={g.value} min={5} max={120} step={1} onChange={(v) => set({ goal: { type: 'km', value: v } })} label="Kilometer pro Woche" valueText={`${g.value} Kilometer`} />
            : <Slider value={g.value} min={1} max={14} step={1} onChange={(v) => set({ goal: { type: 'sessions', value: v } })} label="Sessions pro Woche" valueText={`${g.value} Sessions`} />}
        </div>
      </div>
    </div>
  );
}

function PromptEditor({ value, onChange, idx, exclude, error }) {
  const options = PROMPTS.filter((p) => p.q !== exclude);
  return (
    <div className="card rounded-[24px] p-3.5">
      <div className="relative rounded-[14px] bg-[#F3F1EC] focus-within:ring-2 focus-within:ring-[rgba(24,26,29,.18)]">
        <p aria-hidden="true" className="min-h-[42px] py-[11px] pl-3.5 pr-9 text-[14px] font-semibold leading-[1.35]">{value.q}</p>
        <select value={value.q} onChange={(e) => onChange({ ...value, q: e.target.value })} aria-label={`Prompt ${idx + 1} auswählen`}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-[14px] opacity-0">
          {options.map((p) => <option key={p.q} value={p.q}>{p.q}{p.dating ? ' (nur Dating)' : ''}</option>)}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#8E9298]" />
      </div>
      <textarea value={value.a} onChange={(e) => onChange({ ...value, a: e.target.value.slice(0, 140) })} rows={3} maxLength={140} aria-label={`Antwort auf: ${value.q}`}
        placeholder="Deine Antwort …" className={`serif mt-2.5 w-full resize-none bg-transparent px-1 text-[22px] leading-[1.15] outline-none ${error ? 'placeholder:text-[#D70015]/60' : ''}`} />
      <div className="flex justify-between px-1 text-[11.5px] text-[#686C72]"><span>{isDatingQ(value.q) ? 'Nur im Dating-Modus sichtbar' : 'Für alle sichtbar'}</span><span className="tnum">{value.a.length}/140</span></div>
    </div>
  );
}

const WIZ = [
  { t: 'Erzähl uns von dir.', s: 'Name, Alter und Stadt – in 30 Sekunden startklar. Foto & Prompts folgen im Matching.' },
  { t: 'Dein Sport & Rhythmus.', s: 'Wir matchen dich nach Pace, Sportart und Wochenziel.' },
  { t: 'Zwei Sätze über dich.', s: 'Kuratierte Prompts – ehrlich schlägt perfekt.' },
  { t: 'Verbinde deinen Rhythmus.', s: 'Schritte, Distanz und Läufe aus Apple Health – mit oder ohne Smartwatch.' },
  { t: `Wie möchtest du ${APP_NAME} nutzen?`, s: 'Sichtbarkeit – du bestimmst, wer dich sieht.' },
];
/** @username mit Live-Verfügbarkeitsprüfung (debounced) gegen die Profile. */
function UsernameField({ value, onChange, uid, onStatus, error, shake, current = '' }) {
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
        right={<span className="flex h-[40px] w-[40px] items-center justify-center">{st === 'checking' ? <Loader2 size={16} className="spin text-[#8E9298]" /> : st === 'free' || st === 'own' ? <CircleCheck size={19} className="text-[#6E8A66]" /> : st === 'taken' ? <X size={18} className="text-[#D70015]" /> : null}</span>} />
      {!error && hint && <p aria-live="polite" className={`mt-1.5 px-1 text-[12.5px] font-medium ${st === 'free' ? 'text-[#5E7A56]' : st === 'taken' ? 'text-[#D70015]' : 'text-[#686C72]'}`}>{hint}</p>}
    </div>
  );
}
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
          <span className="tnum flex-1 text-[13px] font-semibold text-[#686C72]">Schritt {pos} von 3</span>
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <span key={i} className="h-[4px] flex-1 overflow-hidden rounded-full bg-[rgba(24,26,29,.1)]">
              <motion.span className="block h-full w-full origin-left rounded-full bg-[#161618]" initial={false} animate={{ scaleX: i <= pos ? 1 : 0 }} transition={{ duration: 0.5, ease: EASE }} />
            </span>
          ))}
        </div>
      </div>
      <div ref={body} className="noscroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-6">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div key={step} custom={dir} initial={{ opacity: 0, x: dir * 36 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -36 }} transition={{ duration: 0.26, ease: EASE }}>
            <h1 className="serif mt-6 text-[38px] leading-[1.02]">{W.t}</h1>
            <p className="mb-6 mt-2 text-[14.5px] leading-snug text-[#5E6168]">{W.s}</p>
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
                <SportPace p={profile} set={set} />
                {err.sports && <p role="alert" className="mt-3 px-1 text-[13px] font-medium text-[#D70015]">{err.sports}</p>}
                <p className="mb-2 mt-7 text-[16px] font-semibold">Körperdaten <span className="text-[13px] font-medium text-[#686C72]">(Privat – nur für deine Berechnungen)</span></p>
                <BodyDataForm p={profile} set={set} />
              </div>
            )}
            {step === 3 && (
              <motion.div className="flex flex-col gap-3" animate={promptCtl}>
                {prompts.map((p, i) => <PromptEditor key={i} idx={i} value={p} exclude={prompts[1 - i].q} error={err[`p${i}`]} onChange={(v) => setPrompt(i, v)} />)}
                {err.prompts && <p role="alert" className="px-1 text-[13px] font-medium text-[#D70015]">{err.prompts}</p>}
              </motion.div>
            )}
            {step === 4 && <WatchHub bare value={profile.watch} onConnect={(w) => set({ watch: w })} />}
            {step === 5 && <ModePicker value={profile.mode} onChange={(m) => set({ mode: m })} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="relative z-[2] shrink-0 px-5 pt-2" style={{ paddingBottom: 'calc(max(env(safe-area-inset-bottom), var(--bot)) + 14px)' }}>
        <Press onClick={nextStep} disabled={busy} className="ink flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">
          {busy ? <Loader2 size={18} className="spin" /> : step === 5 ? `${APP_NAME} starten` : <>Weiter <ArrowRight size={18} /></>}
        </Press>
        {step === 4 && !profile.watch && <p className="mt-2 text-center text-[12px] text-[#686C72]">Kann jederzeit später verbunden werden</p>}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   18 · APPLE-ÖKOSYSTEM: Kalender (.ics), Karten, Event-Pass (Wallet-Stil), Live Activity
   ──────────────────────────────────────────────────────────────────────────── */
const checkCode = (id) => { const h = hashStr(`cadence:${id}`).toString(36).toUpperCase().padStart(7, '0'); return `${h.slice(0, 3)}-${h.slice(3, 7)}`; };
const greeting = (h = new Date().getHours()) => (h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Guten Tag' : h < 22 ? 'Guten Abend' : 'Gute Nacht');
const withNames = (ids = []) => ids.map((id) => FACES[id] || (byId(id) || {}).name).filter(Boolean);
const liveLabel = (s) => {
  const d = new Date(s.start); const names = withNames(s.with);
  return `${WD[d.getDay()]} ${timeStr(d)} · ${s.short || s.title}${s.kind === 'chat' && names[0] ? ` mit ${names[0]}` : ''}`;
};

const QR = memo(function QR({ text, size = 172, label = 'QR-Code für den Check-in' }) {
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

/** Die drei Aktionen jeder Session: Kalender · Karten · Event-Pass */
function EventActions({ s, dark = false, onPass }) {
  const { saveToCalendar, openPass } = useApp();
  const tile = `tap flex h-[74px] flex-col items-center justify-center gap-1.5 rounded-[18px] px-1 text-center text-[11.5px] font-semibold leading-tight ${dark ? 'bg-white/[0.1] text-white' : 'card text-[#161618]'}`;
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
      <span className="block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#686C72]">{k}</span>
      <span className="mt-0.5 block truncate text-[14.5px] font-semibold">{v}</span>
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
            className="overflow-hidden rounded-[26px] bg-white shadow-[0_1px_2px_rgba(24,26,29,.08),0_24px_50px_-20px_rgba(24,26,29,.35)]">
            <div className="relative overflow-hidden bg-[#161618] px-5 pb-5 pt-4 text-white">
              <div aria-hidden className="absolute -right-10 -top-16 h-[180px] w-[180px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(211,220,203,.28), rgba(211,220,203,0) 70%)' }} />
              <div className="relative flex items-center justify-between">
                <Wordmark height={13} color="#fff" />
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/60">Event-Pass</span>
              </div>
              <p className="serif relative mt-5 text-[30px] leading-[1.02]">{p.title}</p>
              <p className="relative mt-1.5 text-[13.5px] text-white/70">{fullWhen(p.start)}</p>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 px-5 pb-4 pt-4">
              <PassField k="Teilnehmer" v={profile.name || 'Du'} />
              <PassField k="Pace-Gruppe" v={p.pace || '—'} />
              <div className="col-span-2"><PassField k="Treffpunkt" v={p.place || 'Siehe Karte'} /></div>
              <PassField k="Start" v={timeStr(p.start)} />
              <PassField k="Dauer" v={hm(p.dur || 60)} />
            </div>
            <div className="relative h-[22px]" aria-hidden="true">
              <span className="absolute -left-[11px] top-0 h-[22px] w-[22px] rounded-full bg-[#FBF9F4]" />
              <span className="absolute -right-[11px] top-0 h-[22px] w-[22px] rounded-full bg-[#FBF9F4]" />
              <span className="absolute inset-x-5 top-1/2 border-t-[1.5px] border-dashed border-[rgba(24,26,29,.14)]" />
            </div>
            <div className="flex flex-col items-center px-5 pb-6 pt-2">
              <QR text={`${APP_NAME}:CHECKIN:${p.code}:${p.id}`} />
              <span className="tnum mt-3 font-mono text-[17px] font-semibold tracking-[0.22em]">{p.code}</span>
              <span className="mt-1 text-[12px] text-[#686C72]">Check-in-Code</span>
            </div>
          </motion.div>
          </GlassTiltCard>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Press onClick={async () => notify((await copyText(p.code)) ? 'Check-in-Code kopiert' : 'Kopieren nicht möglich', Copy)} className="card flex h-[50px] items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><Copy size={16} /> Code kopieren</Press>
            <Press onClick={() => saveToCalendar(p)} className="ink flex h-[50px] items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><CalendarPlus size={16} /> In Kalender</Press>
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
        <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] bg-[#F1EEE7]"><S.icon size={19} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15.5px] font-semibold tracking-[-0.01em]">{s.title}</p>
          <p className="mt-0.5 text-[12.5px] text-[#686C72]">{longWhen(s.start)} · {countdown(s.start - Date.now())}</p>
          <p className="mt-0.5 truncate text-[12.5px] text-[#686C72]">{s.place}</p>
        </div>
        <div className="flex -space-x-2">{(s.with || []).slice(0, 3).map((id) => <Avatar key={id} src={faceSrc(id)} name={FACES[id]} size={26} ring />)}</div>
      </div>
      {names.length > 0 && <p className="mt-2 text-[12.5px] text-[#5E6168]">Mit {names.slice(0, 3).join(', ')}{names.length > 3 ? ` +${names.length - 3}` : ''}</p>}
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
            <CalendarDays size={30} className="text-[#8E9298]" />
            <p className="serif mt-3 text-[28px] leading-[1.05]">Noch nichts geplant.</p>
            <p className="mt-2 text-[14px] leading-snug text-[#6C7178]">Sag bei einem Run in deiner Nähe zu oder schlag im Chat eine Session vor.</p>
            <Press onClick={() => { onClose(); setTab('community'); }} className="ink mt-5 flex h-[46px] items-center gap-2 rounded-full px-5 text-[14.5px] font-semibold"><MapIcon size={16} /> Runs entdecken</Press>
          </div>
        )}
        {past.length > 0 && <p className="mt-3 px-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">Vergangen</p>}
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
      className="relative mx-4 mt-4 overflow-hidden bg-[#161618] text-white shadow-[0_18px_36px_-18px_rgba(24,26,29,.7)]" style={{ borderRadius: 28 }}>
      <motion.button layout="position" type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2.5 py-2.5 pl-2.5 pr-3.5 text-left">
        <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-white/[0.12]"><S.icon size={16} /></span>
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{liveLabel(s)}</span>
        <span className="flex shrink-0 items-center gap-1.5 text-[12px] font-semibold text-[#7BE495]"><LiveDot size={6} /> {running ? 'Läuft' : 'Bestätigt'}</span>
      </motion.button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="x" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.12 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }} className="px-4 pb-4">
            <div className="flex items-end justify-between gap-3 pt-1">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-white/55">{running ? 'Gerade aktiv' : 'Beginnt'}</p>
                <p className="tnum text-[30px] font-semibold leading-none tracking-[-0.03em]">{running ? 'Jetzt' : countdown(s.start - now)}</p>
              </div>
              <div className="flex -space-x-2">{(s.with || []).slice(0, 3).map((id) => <Avatar key={id} src={faceSrc(id)} name={FACES[id]} size={30} className="ring-2 ring-[#161618]" />)}</div>
            </div>
            <p className="mt-3 text-[14px] font-semibold">{s.title}</p>
            <p className="mt-0.5 text-[12.5px] text-white/60">{longWhen(s.start)}{s.pace ? ` · ${s.pace}` : ''}</p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-[12.5px] text-white/60"><MapPin size={12} /> {s.place}{names.length ? ` · mit ${names.slice(0, 2).join(' & ')}` : ''}</p>
            <div className="mt-3.5"><EventActions s={s} dark /></div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   19 · TAB 1 — HOME („Heute“): Ringe, Pace-Kurve, Communities, Rhythmus-Match
   ──────────────────────────────────────────────────────────────────────────── */
const RING_COLORS = [['#4A4E55', '#0D0E10'], ['#DCC39C', '#B08D5B'], ['#9DB094', '#5E7158']];


/* ── Live-Training: echtes GPS ohne Smartwatch (Distanz, Pace, km/h, Top-Speed, Schritte) ─────────────── */
/* Live-Sportarten: Label & Icon kommen aus SPORTS (eine Quelle, keine Dubletten) */
const LIVE_SPORTS = [['run', 12], ['walk', 12], ['trail', 12], ['hike', 12], ['bike', 28], ['row', 8], ['hybrid', 12], ['strength', 12]]
  .map(([id, vmax]) => ({ id, vmax, label: sportOf(id).short, icon: sportOf(id).icon }));
const GPS_TXT = { idle: '', search: 'GPS wird gesucht …', ok: 'GPS aktiv', weak: 'GPS-Signal schwach', denied: 'Standort nicht freigegeben', off: 'Kein GPS – Zeit & Schritte laufen' };
/** Bildschirm-Sperre verhindern, solange das Training läuft (sauber freigeben, auch bei schnellen Wechseln). */
const wakeLock = {
  async on(ref) {
    if (typeof navigator === 'undefined' || !navigator.wakeLock || ref.current) return;
    ref.current = 'pending';
    try {
      const l = await navigator.wakeLock.request('screen');
      if (ref.current !== 'pending') { l.release().catch(() => {}); return; }
      ref.current = l;
      if (l.addEventListener) l.addEventListener('release', () => { if (ref.current === l) ref.current = null; });
    } catch { if (ref.current === 'pending') ref.current = null; }
  },
  off(ref) { const l = ref.current; ref.current = null; if (l && l !== 'pending' && l.release) l.release().catch(() => {}); },
};
const trkPush = (s, p, t) => { if (!s.trk || s.trk.length >= 20000) return; const last = s.trk.length ? s.trk[s.trk.length - 1][3] : 0; s.trk.push([p.lat, p.lng, s.dist, Math.max(last, s.active + (t - s.runFrom))]); };
const liveSteps = (s) => (NO_STRIDE.has(s.sport) ? 0 : s.m.on && (s.sport === 'hybrid' || s.dist < 50) ? s.m.n : Math.round(s.distSteps));
function LiveSessionSheet({ open, onClose }) {
  const { uid, profile, data: appData, training: tr, addActivities, openWorkout, notify, pulse, friendIds, peersVer } = useApp();
  const [ghostOn, setGhostOn] = useState(false); const [ghostId, setGhostId] = useState(null);
  const ghosts = useMemo(() => {
    const out = [];
    friendIds.forEach((id) => {
      const p = byId(id); if (!p) return;
      const ping = pulse.pings.find((x) => x.uid === id && x.kind === 'workout' && /\d{1,2}:\d{2} \/km/.test(x.label));
      const mm = ping ? ping.label.match(/(\d{1,2}):(\d{2}) \/km/) : null;
      const pace = mm ? (+mm[1] * 60) + +mm[2] : p.month && p.month.pace ? p.month.pace : null;
      if (pace >= 150 && pace <= 1200) out.push({ id, name: firstName(p.name) || p.name, pace, src: mm ? 'letztes Training' : 'Monats-Bestpace' });
    });
    out.push({ id: 'goal', name: 'Ziel-Pace', pace: clamp(num0(profile.pace) || 330, 150, 1200), src: 'dein Profil' });
    return out.slice(0, 6);
  }, [friendIds, pulse.pings, profile.pace, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const ghost = ghostOn ? ghosts.find((x) => x.id === ghostId) || ghosts[0] || null : null;
  const [sport, setSport] = useState(() => (profile.sports.includes('run') || !profile.sports.includes('bike') ? 'run' : 'bike'));
  const [phase, setPhase] = useState('pick');
  const [paused, setPaused] = useState(false);
  const [gps, setGps] = useState('idle');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);
  const [saved, setSaved] = useState(null);
  const S = useRef(null); const watchId = useRef(null); const lock = useRef(null); const motionFn = useRef(null); const starting = useRef(false);
  const stopSensors = useCallback(() => {
    if (watchId.current != null && typeof navigator !== 'undefined' && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (motionFn.current) { window.removeEventListener('devicemotion', motionFn.current); motionFn.current = null; }
    wakeLock.off(lock);
  }, []);
  useEffect(() => stopSensors, [stopSensors]);
  useEffect(() => {
    if (phase !== 'live') return undefined;
    let n = 0;
    const keep = () => saveLive(uid, S.current); // überlebt Absturz, Anruf und Neuladen
    const t = setInterval(() => { setTick((x) => x + 1); n += 1; if (n % (S.current && S.current.trk.length > 3000 ? 15 : 5) === 0) keep(); }, 1000);
    const onVis = () => { if (document.visibilityState === 'visible') wakeLock.on(lock); else keep(); };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('pagehide', keep);
    keep();
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', keep); };
  }, [phase, uid]);
  useEffect(() => { // Training von vorhin gefunden → anbieten
    if (!open || phase !== 'pick' || S.current) return;
    const r = readLive(uid); if (r) { setSaved(r); setPhase('recover'); }
  }, [open, phase, uid]);
  const onPos = useCallback((pos) => {
    const s = S.current; if (!s) return;
    const c = pos.coords; const t = pos.timestamp || Date.now();
    if (!(c.accuracy <= 40)) { setGps('weak'); return; } // Jitter-Schutz: ungenaue Punkte verwerfen
    setGps('ok');
    const p = { lat: c.latitude, lng: c.longitude, t, acc: c.accuracy };
    if (!s.runFrom || !s.last) { s.last = p; s.rej = 0; if (s.runFrom) trkPush(s, p, t); return; } // pausiert: kein Weg zählen
    const dt = (t - s.last.t) / 1000; if (dt < 0.5) return;
    const d = haversine(s.last, p) * 1000; const v = d / dt;
    if (v > s.vmax) { s.rej += 1; if (s.rej >= 4) { s.last = p; s.rej = 0; } return; } // unmöglicher Sprung
    s.rej = 0;
    if (d < Math.max(3, Math.min(s.last.acc, p.acc) * 0.5)) return; // Stillstand / Drift: Anker bleibt
    s.dist += d; const st = strideM(s.sport, v); if (st > 0) s.distSteps += d / st;
    s.last = p; s.lastMove = t; trkPush(s, p, t);
    s.hist.push({ t, d: s.dist }); while (s.hist.length > 2 && t - s.hist[0].t > 30000) s.hist.shift();
    const h0 = s.hist[0]; const span = (t - h0.t) / 1000;
    const vw = span >= 4 ? (s.dist - h0.d) / span : v;
    s.cur = Number.isFinite(c.speed) && c.speed >= 0 && c.speed <= s.vmax && c.accuracy <= 20 ? c.speed : vw;
    if (span >= 8) s.top = Math.max(s.top, Math.min(vw, s.vmax));
  }, []);
  const start = async (from = null) => {
    if (S.current || starting.current) return;
    starting.current = true;
    let motionOk = false; const sportId = from ? from.sport : sport;
    if (sportId !== 'bike') {
      try {
        const DM = typeof window !== 'undefined' ? window.DeviceMotionEvent : null;
        if (DM && typeof DM.requestPermission === 'function') motionOk = (await DM.requestPermission()) === 'granted'; else motionOk = !!DM;
      } catch { motionOk = false; }
    }
    const meta = LIVE_SPORTS.find((x) => x.id === sportId) || LIVE_SPORTS[0];
    const now = Date.now();
    S.current = { sport: sportId, vmax: meta.vmax, t0: now, active: 0, runFrom: now, dist: 0, last: null, rej: 0, hist: [], cur: 0, top: 0, lastMove: 0, distSteps: 0, trk: [], m: { n: 0, avg: 9.81, armed: true, last: 0, on: false } };
    if (from) Object.assign(S.current, from.state);
    if (motionOk) {
      const fn = (e) => {
        const s = S.current; const a = e.accelerationIncludingGravity; if (!s || !a || a.x == null) return;
        const m = s.m; const g = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z); if (!Number.isFinite(g)) return;
        m.on = true; m.avg += (g - m.avg) * 0.02;
        if (!s.runFrom) return;
        const dev = g - m.avg; const t = e.timeStamp || performance.now();
        if (m.armed && dev > 1.4 && t - m.last > 250) { m.n += 1; m.last = t; m.armed = false; } else if (dev < 0.2) m.armed = true;
      };
      window.addEventListener('devicemotion', fn); motionFn.current = fn;
    }
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setGps('search');
      try {
        watchId.current = navigator.geolocation.watchPosition(onPos, (err) => {
          const denied = !!(err && err.code === 1); setGps(denied ? 'denied' : 'weak');
          if (denied) Analytics.track(EV.PERMISSION_RESULT, { kind: 'location', granted: false });
        }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
      } catch { setGps('off'); }
    } else setGps('off');
    wakeLock.on(lock);
    starting.current = false;
    fx.sync(); setPaused(false); setConfirm(false); setPhase('live');
    setSaved(null);
    Analytics.track(EV.GPS_SESSION_STARTED, { sport: sportId, motion: motionOk, resumed: !!from });
    if (!((appData && appData.activities) || []).some((a) => a && a.source !== 'manual')) Analytics.track(EV.FIRST_GPS_RUN_STARTED, { sport });
  };
  const togglePause = () => {
    const s = S.current; if (!s) return;
    const now = Date.now();
    if (s.runFrom) { s.active += now - s.runFrom; s.runFrom = null; s.cur = 0; setPaused(true); } else { s.runFrom = now; s.last = null; setPaused(false); }
    fx.tick();
  };
  const reset = () => { stopSensors(); clearLive(uid); S.current = null; setSaved(null); setPhase('pick'); setConfirm(false); setPaused(false); setGps('idle'); };
  /** Gefundenes Training ohne Weiterlaufen abschließen */
  const saveOld = () => { if (!saved) return; S.current = { ...saved.state, sport: saved.sport, runFrom: null, m: { ...saved.state.m } }; finish(); };
  const finish = async () => {
    const s = S.current; if (!s || busy) return;
    if (s.runFrom) { s.active += Date.now() - s.runFrom; s.runFrom = null; }
    const secs = s.active / 1000; const km = Math.round(s.dist / 10) / 100;
    if (secs < 60 && km < 0.05) { reset(); onClose(); notify('Unter einer Minute – nichts gespeichert', Info); return; }
    const act = withAnalysis({
      id: newId('g_'), sport: s.sport, start: s.t0, km, min: clamp(Math.round(secs / 60), 1, 2880), kcal: null, source: 'gps',
      steps: liveSteps(s), maxKmh: Math.round(s.top * 36) / 10, hr: null,
    }, profile, tr);
    const curve = curveFromTrack(s.trk); if (curve) curveStore.set(uid, act.id, curve);
    const chk = CLOUD && GPS_CLAIM.has(s.sport) && s.dist > 900 ? trackCheck(s.trk, s.sport) : null;
    const hx = chk && chk.ok ? hexesFromTrack(s.trk, s.sport, privZone.get(uid)) : [];
    setBusy(true);
    try { await addActivities([act], { label: `${sportOf(act.sport).label} gespeichert${km ? ` · ${de(km)} km` : ''}` }); } finally { setBusy(false); }
    Analytics.track(EV.GPS_SESSION_FINISHED, { sport: s.sport, km: bucket(km, [1, 3, 5, 10, 21, 42]), min: bucket(secs / 60, [10, 20, 30, 60, 120]), hexes: hx.length, plausible: chk ? chk.ok : true });
    if (chk && !chk.ok) Analytics.track(EV.TERRITORY_REJECTED, { sport: s.sport, share: chk.share, avg_over: chk.avg > (AVG_CAP[s.sport] || 45) });
    if (hx.length) claimHexes(hx, s.sport, uid, notify);
    else if (CLOUD && GPS_CLAIM.has(s.sport) && s.dist <= 900 && km >= 0.05) setTimeout(() => notify(`Reviere zählen ab 1 km Strecke – diesmal ${de(km, 2)} km`, Hexagon), 1200);
    else if (chk && !chk.ok) setTimeout(() => notify(chk.avg > (AVG_CAP[s.sport] || 45) ? `Keine Reviere: Ø ${de(Math.round(chk.avg * 10) / 10)} km/h ist für ${sportOf(s.sport).label} unrealistisch` : `Keine Reviere: ${Math.round(chk.share * 100)} % der Strecke schneller als ${SPEED_CAP[s.sport]} km/h`, Info), 1200);
    reset(); onClose();
    setTimeout(() => openWorkout(act), 320);
  };
  const s = S.current;
  const now = Date.now();
  const secs = s ? (s.active + (s.runFrom ? now - s.runFrom : 0)) / 1000 : 0;
  const km = s ? s.dist / 1000 : 0;
  const moving = s && s.runFrom && now - s.lastMove < 12000;
  const cur = moving ? s.cur : 0;
  const bike = (s ? s.sport : sport) === 'bike';
  const tiles = s ? [
    { k: 'Kilometer', v: de(km, 2), u: 'km' },
    bike ? { k: 'Aktuell', v: de(cur * 3.6), u: 'km/h' } : { k: 'Aktuelle Pace', v: cur > 0.5 && 1000 / cur < 1200 ? paceStr(1000 / cur) : '–:–', u: '/km' },
    bike ? { k: 'Ø-Tempo', v: secs > 0 ? de((km / secs) * 3600) : '0,0', u: 'km/h' } : { k: 'Ø-Pace', v: km >= 0.05 && secs / km < 3600 ? paceStr(secs / km) : '–:–', u: '/km' },
    bike ? null : { k: 'Tempo', v: de(cur * 3.6), u: 'km/h' },
    { k: 'Kalorien', v: calcActivityCalories({ sport: s.sport, km, min: secs / 60 }, profile.body).toLocaleString('de-DE'), u: 'kcal' },
    { k: 'Top-Speed', v: de(s.top * 3.6), u: 'km/h' },
    bike ? null : { k: 'Schritte', v: liveSteps(s).toLocaleString('de-DE'), u: '' },
  ].filter(Boolean) : [];
  const meta = LIVE_SPORTS.find((x) => x.id === (s ? s.sport : sport)) || LIVE_SPORTS[0];
  return (
    <Sheet open={open} onClose={() => (phase === 'live' ? setConfirm(true) : onClose())} title={phase === 'live' ? meta.label : phase === 'recover' ? 'Dein Training ist noch da' : 'Training starten'}
      subtitle={phase === 'live' ? (paused ? 'Pausiert' : GPS_TXT[gps] || 'Läuft') : phase === 'recover' ? 'Die App wurde mittendrin geschlossen' : 'Echtes GPS – auch ohne Smartwatch'}
      right={phase === 'live' ? null : undefined}>
      {phase === 'recover' && saved ? (
        <div className="px-5 pt-2" data-recover="1">
          <div className="card rim rounded-[24px] p-4">
            <p className="text-[14px] font-semibold">{sportOf(saved.sport).label} · {shortWhen(saved.state.t0)}</p>
            <p className="tnum mt-1 text-[34px] font-semibold leading-none tracking-[-0.03em]">{de(saved.state.dist / 1000, 2)} km</p>
            <p className="tnum mt-1 text-[13px] text-[#686C72]">{clockStr(saved.state.active / 1000)} aufgezeichnet</p>
          </div>
          <Press onClick={() => start(saved)} className="ink mt-4 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold"><Play size={18} /> Weiter trainieren</Press>
          <Press onClick={saveOld} disabled={busy} className="soft mt-2 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Check size={18} /> So speichern</>}</Press>
          <Press onClick={() => { reset(); onClose(); }} className="mt-1 flex h-[44px] w-full items-center justify-center rounded-full text-[14px] font-semibold text-[#D70015]">Verwerfen</Press>
        </div>
      ) : phase !== 'live' ? (
        <div className="px-5 pt-2">
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Sportart">
            {LIVE_SPORTS.map((x) => {
              const on = sport === x.id;
              return (
                <Press key={x.id} scale={0.95} role="radio" aria-checked={on} onClick={() => { if (!on) { fx.tick(); setSport(x.id); } }}
                  className={`flex h-[78px] flex-col items-center justify-center gap-1.5 rounded-[20px] text-[12px] font-semibold ${on ? 'ink' : 'card rim text-[#3D4148]'}`}>
                  <x.icon size={20} />{x.label}
                </Press>
              );
            })}
          </div>
          <div className="card rim mt-4 rounded-[24px] p-4 text-[13px] leading-snug text-[#5E6168]">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-[#161618]"><Navigation size={15} /> Live-GPS mit Jitter-Schutz</p>
            <p className="mt-1">Kilometer, aktuelle & Ø-Pace, km/h, Top-Speed und Schritte in Echtzeit – direkt vom iPhone, ohne Uhr. Stehenbleiben erzeugt keine Kilometer. Das Display bleibt während des Trainings an.</p>
          </div>
          <div className="card rim mt-3 rounded-[24px] p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0"><span className="block text-[14px] font-semibold">Gegen Freund laufen (Ghost)</span>
                <span className="block truncate text-[12px] text-[#686C72]">{ghost ? `${ghost.name} · ${paceStr(ghost.pace)} /km · ${ghost.src}` : 'Live-Vorsprung gegen echtes Tempo'}</span></span>
              <Switch on={ghostOn} onChange={(v) => { Haptics.tap(); setGhostOn(v); }} label="Gegen Freund laufen (Ghost)" />
            </div>
            {ghostOn && <div className="noscroll -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1">{ghosts.map((g) => <Chip key={g.id} small active={!!ghost && ghost.id === g.id} onClick={() => setGhostId(g.id)}>{g.name} · {paceStr(g.pace)}</Chip>)}</div>}
          </div>
          <Press onClick={() => start()} className="ink mt-5 flex h-[58px] w-full items-center justify-center gap-2 rounded-full text-[17px] font-semibold"><Play size={19} /> Start</Press>
        </div>
      ) : (
        <div className="relative px-5 pt-1">
          <FxBoundary><PaceHorizon pace={!bike && cur > 0.5 && 1000 / cur < 1200 ? 1000 / cur : 0} target={num0(profile.pace)} paused={paused} spm={!bike && secs > 20 ? liveSteps(s) / (secs / 60) : 0} /></FxBoundary>
          <p className="tnum text-[68px] font-semibold leading-none tracking-[-0.045em]" aria-live="off">{clockStr(secs)}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#686C72]">{paused ? <><Pause size={12} /> Pausiert</> : <><LiveDot size={6} /> Dauer</>}</p>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            {tiles.map((x) => (
              <div key={x.k} className="card rim rounded-[22px] px-3.5 py-3">
                <span className="block text-[12px] text-[#686C72]">{x.k}</span>
                <span className="tnum block text-[30px] font-semibold leading-tight tracking-[-0.03em]">{x.k === 'Kilometer' ? <RollingNumber value={x.v} /> : x.v}{x.u && <span className="ml-1 text-[13px] font-medium text-[#686C72]">{x.u}</span>}</span>
              </div>
            ))}
          </div>
          {ghost && (() => {
            const pace = Math.max(60, num0(ghost.pace) || 330);
            const diff = km * 1000 - (secs * 1000) / pace; const m = Math.round(Math.abs(Number.isFinite(diff) ? diff : 0)); const ahead = !(diff < 0);
            const pct = clamp((Number.isFinite(diff) ? diff : 0) / 200, -1, 1) * 44;
            return (
              <div className="card rim mt-2.5 rounded-[22px] px-3.5 py-3">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="tnum truncate font-semibold">{ahead ? `+${m} m vor` : `−${m} m hinter`} {ghost.name}</span>
                  <span className="tnum shrink-0 text-[12px] text-[#686C72]">Ghost {paceStr(pace)} /km</span>
                </div>
                <div className="relative mt-2 h-[10px] overflow-hidden rounded-full bg-[rgba(24,26,29,.07)]">
                  <span className="absolute inset-y-0 left-1/2 w-px bg-[rgba(24,26,29,.25)]" />
                  <div className="absolute inset-0" style={{ transform: `translateX(${pct.toFixed(2)}%)`, transition: 'transform 900ms cubic-bezier(.22,1,.36,1)' }}>
                    <span className={`absolute left-1/2 top-1/2 h-[10px] w-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full ${ahead ? 'bg-[#161618]' : 'bg-[#C2502D]'}`} />
                  </div>
                </div>
              </div>
            );
          })()}
          {!ghost && <button type="button" onClick={() => { Haptics.tap(); setGhostOn(true); }} className="tap mt-2.5 text-[12.5px] font-semibold text-[#686C72]">+ Ghost-Pacer zuschalten</button>}
          {gps === 'denied' && <p className="mt-3 rounded-[14px] bg-[#FDF3E7] px-3 py-2 text-[12.5px] text-[#8A5A1F]">Ohne Standortfreigabe zählen nur Zeit und Bewegungssensor-Schritte. Freigabe in den iOS-Einstellungen.</p>}
          <div className="mt-6 flex items-center justify-center gap-5">
            <Press scale={0.92} onClick={togglePause} aria-label={paused ? 'Weiter' : 'Pause'} className="soft flex h-[76px] w-[76px] items-center justify-center rounded-full">{paused ? <Play size={28} /> : <Pause size={28} />}</Press>
            <Press scale={0.92} onClick={() => setConfirm(true)} aria-label="Beenden" className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#D70015] text-white shadow-[0_12px_26px_-12px_rgba(215,0,21,.7)]"><Square size={24} fill="currentColor" /></Press>
          </div>
          <p className="mt-2 text-center text-[12px] text-[#686C72]">{paused ? 'Weiter' : 'Pause'} · Beenden</p>
          <AnimatePresence>
            {confirm && (
              <motion.div key="confirm" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.28, ease: EASE }}
                className="card rim mt-5 rounded-[26px] p-4">
                <p className="text-[16px] font-semibold">Training beenden?</p>
                <p className="mt-0.5 text-[13px] text-[#686C72]">{de(km, 2)} km · {clockStr(secs)} – wird gespeichert und analysiert.</p>
                <Press onClick={finish} disabled={busy} className="ink mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-[15.5px] font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Check size={18} /> Speichern & analysieren</>}</Press>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Press onClick={() => setConfirm(false)} className="soft flex h-[44px] items-center justify-center rounded-full text-[14px] font-semibold">Weiter trainieren</Press>
                  <Press onClick={() => { reset(); onClose(); }} className="flex h-[44px] items-center justify-center rounded-full text-[14px] font-semibold text-[#D70015]">Verwerfen</Press>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </Sheet>
  );
}

/* ── Workout-Analyse nach jedem Training (Live-GPS, .GPX, manuell, Apple Health) ─────────────── */
const pulseLabel = (a, r) => {
  const parts = [];
  if (r.km > 0) parts.push(`${de(r.km)} km`);
  if (r.pace && (a.sport === 'run' || a.sport === 'trail' || a.sport === 'walk') && r.pace < 1800) parts.push(`${paceStr(r.pace)} /km`);
  else if (a.sport === 'bike' && r.kmh > 0) parts.push(`Ø ${de(r.kmh)} km/h`);
  if (!r.km || a.sport === 'walk') { if (r.steps > 0) parts.push(`${r.steps.toLocaleString('de-DE')} Schritte`); else parts.push(hm(r.min)); }
  parts.push(`Anstrengung ${de(r.effort)}`);
  return parts.join(' · ').slice(0, 140);
};
function WorkoutSheet({ act, onClose }) {
  const { uid, data, profile, training: tr, pulse, notify } = useApp();
  const last = useRef(act); if (act) last.current = act; const a = act || last.current;
  const r = useMemo(() => (a ? analyzeWorkout(a, profile, tr) : null), [a, profile, tr]);
  const [busy, setBusy] = useState(false);
  const [proof, setProof] = useState(null); const pick = useRef(null);
  const aid = a ? a.id : null;
  const curve = useMemo(() => (aid ? curveStore.get(uid, aid) : null), [uid, aid]);
  useEffect(() => { setProof(null); }, [aid]);
  useEffect(() => () => { if (proof) URL.revokeObjectURL(proof.url); }, [proof]);
  const prev = useMemo(() => (a && a.prLabel ? prBoard(((data && data.activities) || []).filter((x) => x && x.id !== a.id && x.start < a.start && String(x.prLabel || '').toLowerCase() === String(a.prLabel).toLowerCase()))[0] || null : null), [a, data]);
  if (!a || !r) return <Sheet open={false} onClose={onClose} />;
  const S = sportOf(a.sport);
  const done = pulse.shared.has(a.id);
  const share = async () => { if (busy || done) return; setBusy(true); try { await pulse.shareWorkout(a, r, proof && proof.blob); } finally { setBusy(false); } };
  const onPick = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const blob = await compressProof(f); setProof({ blob, url: URL.createObjectURL(blob) }); } catch { notify('Dieses Foto konnte nicht gelesen werden', Info); }
  };
  const tiles = [
    r.km > 0 && { k: 'Distanz', v: de(r.km, 2), u: 'km' },
    { k: 'Dauer', v: hm(r.min).replace(/ (h|min)$/, ''), u: r.min >= 60 ? 'h' : 'min' },
    r.pace && a.sport !== 'bike' && r.pace < 1800 && { k: 'Ø-Pace', v: paceStr(r.pace), u: '/km' },
    r.kmh > 0 && { k: 'Ø-Tempo', v: de(r.kmh), u: 'km/h' },
    r.maxKmh > 0 && { k: 'Top-Speed', v: de(r.maxKmh), u: 'km/h' },
    r.steps > 0 && { k: 'Schritte', v: r.steps.toLocaleString('de-DE'), u: '' },
    r.hr && { k: 'Ø-Puls', v: String(r.hr), u: 'bpm' },
    { k: 'Kalorien', v: actCal(a, profile.body).toLocaleString('de-DE'), u: 'kcal' },
    { k: 'Belastung', v: de(r.effort), u: '/10' },
    { k: 'Erholung', v: String(num0(a.rec) > 0 ? Math.round(num0(a.rec)) : recoveryHours(r.effort)), u: 'Std.' },
  ].filter(Boolean);
  const src = a.source === 'gps' ? 'Live-GPS' : a.source === 'gpx' ? '.GPX' : a.source === 'health' ? 'Apple Health' : 'Manuell';
  return (
    <Sheet open={!!act} onClose={onClose} size="auto" title={`${a.sport === 'walk' ? 'Gehen' : S.label} · Analyse`}
      subtitle={`${new Date(a.start).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })} · ${timeStr(a.start)} · ${src}`}>
      <div className="px-5 pt-1">
        <FxBoundary><ForgeStage runId={String(a.id)} open={!!act} /></FxBoundary>
        <div className="card rim rounded-[26px] p-4">
          <div className="flex items-end justify-between gap-3">
            <div className="leading-tight">
              <span className="block text-[12px] text-[#686C72]">Anstrengung</span>
              <span className="tnum text-[44px] font-semibold leading-none tracking-[-0.04em]">{de(r.effort)}<span className="text-[17px] font-medium text-[#686C72]"> / 10</span></span>
            </div>
            <span className="mb-1 rounded-full px-2.5 py-1 text-[12px] font-semibold" style={{ background: `${r.zone.tone}1F`, color: r.zone.tone }}>{r.zone.name}</span>
          </div>
          <div className="mt-3 flex gap-[3px]" role="meter" aria-valuemin={1} aria-valuemax={10} aria-valuenow={r.effort} aria-label={`Anstrengung ${de(r.effort)} von 10`}>
            {Array.from({ length: 10 }, (_, i) => {
              const fill = clamp(r.effort - i, 0, 1);
              return <span key={i} className="relative h-[8px] flex-1 overflow-hidden rounded-full bg-[rgba(24,26,29,.08)]"><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${fill * 100}%`, background: r.zone.tone }} /></span>;
            })}
          </div>
          <div className="mt-1 flex justify-between text-[10.5px] text-[#686C72]"><span>1 · locker</span><span>10 · maximal</span></div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {tiles.map((x) => (
            <div key={x.k} className="card rim rounded-[20px] px-3 py-2.5">
              <span className="block truncate text-[11.5px] text-[#686C72]">{x.k}</span>
              <span className="tnum block truncate text-[19px] font-semibold tracking-[-0.02em]">{x.v}{x.u && <span className="ml-0.5 text-[11px] font-medium text-[#686C72]">{x.u}</span>}</span>
            </div>
          ))}
        </div>
        {curve && <ScrubCurve curve={curve} bike={a.sport === 'bike'} />}
        {a.prLabel && num0(a.prWeight) > 0 && (
          <div className="card rim mt-3 flex items-center gap-3 rounded-[22px] p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#161618] text-white"><Medal size={18} /></span>
            <span className="min-w-0 flex-1"><span className="block truncate text-[14.5px] font-semibold">{a.prLabel} · {kgStr(a.prWeight)} × {Math.round(num0(a.prReps)) || 1}</span>
              <span className="text-[12px] text-[#686C72]">e1RM {kgStr(e1rm(a.prWeight, a.prReps))}{num0((profile.body || {}).weight_kg) > 30 ? ` · ${de(e1rm(a.prWeight, a.prReps) / num0(profile.body.weight_kg), 2)}× KG` : ''}{prev ? ` · bisher ${kgStr(prev.v)}` : ''}</span></span>
            <span className="shrink-0 rounded-full bg-[rgba(24,26,29,.07)] px-2.5 py-1 text-[11.5px] font-semibold">{!prev ? 'Erster Eintrag' : e1rm(a.prWeight, a.prReps) > prev.v ? 'Neuer PR' : 'Gespeichert'}</span>
          </div>
        )}
        <div className="mt-3 rounded-[22px] bg-[#F3F1EC] p-4">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#686C72]"><Sparkles size={13} /> Coach</p>
          <p className="mt-1.5 text-[14.5px] leading-[1.45] text-[#2B2E33]">{r.note}</p>
        </div>
        {CLOUD && !done && (
          <div className="mt-4 flex items-center gap-3">
            <input ref={pick} type="file" accept="image/*" className="hidden" onChange={onPick} />
            {proof ? (
              <>
                <img src={proof.url} alt="Proof-Vorschau" className="h-[56px] w-[56px] shrink-0 rounded-[16px] object-cover" />
                <span className="min-w-0 flex-1 text-[13px] leading-snug text-[#5E6168]">Foto wird mit dem Puls geteilt · ohne Standort-Daten</span>
                <IconBtn label="Foto entfernen" size={34} tone="soft" onClick={() => setProof(null)}><X size={15} /></IconBtn>
              </>
            ) : (
              <Press onClick={() => pick.current && pick.current.click()} className="soft flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><Camera size={16} /> Foto als Proof anhängen</Press>
            )}
          </div>
        )}
        {CLOUD && (
          <Press onClick={share} disabled={busy || done} className={`mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15.5px] font-semibold ${done ? 'soft text-[#5E7158]' : 'ink'}`}>
            {busy ? <Loader2 size={18} className="spin" /> : done ? <><CircleCheck size={18} /> Unter „Heute aktiv“ geteilt</> : <><Users size={17} /> Im Freunde-Puls teilen</>}
          </Press>
        )}
        <Press onClick={() => exportStoryCard({
          file: 'training', kicker: `${a.sport === 'walk' ? 'Gehen' : S.label} · ${new Date(a.start).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}`,
          title: r.km > 0 ? `${de(r.km, 2)} km` : hm(r.min), subtitle: r.zone.name,
          stats: [r.pace && a.sport !== 'bike' && r.pace < 1800 ? ['Pace', `${paceStr(r.pace)}`] : ['Tempo', `${de(r.kmh)} km/h`], ['Dauer', hm(r.min)], ['Anstrengung', `${de(r.effort)}/10`]],
          tr, username: profile.username,
        }, notify)} className="soft mt-2 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><Share size={16} /> Story-Card teilen</Press>
      </div>
    </Sheet>
  );
}

/* ── Duo-Flammen, Spontan-Status („Heute aktiv“) & Freunde-Puls ─────────────── */
const PING_TTL = { plan: 12 * 3600000, workout: 48 * 3600000 };
const agoStr = (ts, now = Date.now()) => { const m = Math.max(0, Math.round((now - ts) / 60000)); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : 'gestern'; };
const isWeekend = (t = Date.now()) => { const d = new Date(t).getDay(); return d === 0 || d === 6; };
function usePulse({ uid, active, notify, getFriends, onPeers }) {
  const [pings, setPings] = useState([]);
  const [streaks, setStreaks] = useState({});
  const [shared, setShared] = useState(() => new Set());
  const cb = useRef({}); cb.current = { getFriends, onPeers, notify };
  const busy = useRef(false); const lastAt = useRef(0); const who = useRef(uid); who.current = uid;
  const key = `cadence.v2.shared.${uid}`;
  useEffect(() => {
    setPings([]); setStreaks({}); lastAt.current = 0;
    let s = []; try { s = JSON.parse(localStorage.getItem(key) || '[]'); } catch { s = []; }
    setShared(new Set(Array.isArray(s) ? s.slice(-200) : []));
  }, [key]);
  const refresh = useCallback(async (force = false) => {
    if (!CLOUD || !uid || !active || busy.current || (!force && Date.now() - lastAt.current < 45000)) return;
    busy.current = true; lastAt.current = Date.now();
    try {
      const [p, st] = await Promise.all([ds.listPings().catch(() => null), ds.refreshStreaks().catch(() => null)]);
      if (who.current !== uid) return;
      if (p) setPings(p);
      if (st) setStreaks(st);
      const f = cb.current.getFriends();
      if (f.length) { const n = await ds.peerMonths(f).catch(() => 0); if (n && who.current === uid) cb.current.onPeers(); }
    } finally { busy.current = false; }
  }, [uid, active]);
  useEffect(() => {
    if (!CLOUD || !uid || !active) return undefined;
    refresh(true);
    const iv = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 180000);
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVis); };
  }, [uid, active, refresh]);
  const setPlan = useCallback(async ({ sport, label }) => {
    const text = String(label || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!CLOUD || !uid || !text) return false;
    try {
      await ds.deletePings(uid, 'plan');
      const row = await ds.addPing(uid, { sport, label: text, kind: 'plan', effort: null, ttl: PING_TTL.plan });
      if (who.current === uid && row) setPings((ps) => [row, ...ps.filter((x) => !(x.uid === uid && x.kind === 'plan'))]);
      fx.sync(); cb.current.notify('Status geteilt · 12 Std. sichtbar für Freund:innen', CircleCheck); return true;
    } catch { cb.current.notify('Status konnte nicht geteilt werden', Info); return false; }
  }, [uid]);
  const clearPlan = useCallback(async () => {
    if (!CLOUD || !uid) return;
    setPings((ps) => ps.filter((x) => !(x.uid === uid && x.kind === 'plan')));
    try { await ds.deletePings(uid, 'plan'); } catch { refresh(true); }
  }, [uid, refresh]);
  const shareWorkout = useCallback(async (a, r, photo) => {
    if (!CLOUD || !uid || !a || !r) return false;
    try {
      let url = '';
      if (photo) { try { url = await ds.uploadProof(uid, photo); Analytics.track(EV.PHOTO_UPLOADED, { kind: 'proof' }); } catch { cb.current.notify('Foto-Upload fehlgeschlagen – bitte erneut versuchen', Info); return false; } }
      const row = await ds.addPing(uid, { sport: a.sport, label: pulseLabel(a, r), kind: 'workout', effort: r.effort, ttl: PING_TTL.workout, photo: url });
      if (who.current !== uid) return false;
      if (row) setPings((ps) => [row, ...ps]);
      setShared((s) => { const n = new Set(s); n.add(a.id); try { localStorage.setItem(`cadence.v2.shared.${uid}`, JSON.stringify([...n].slice(-200))); } catch { /* privater Modus */ } return n; });
      fx.sync(); cb.current.notify('Unter „Heute aktiv“ geteilt', CircleCheck); refresh(true); return true;
    } catch { cb.current.notify('Teilen fehlgeschlagen – bitte erneut versuchen', Info); return false; }
  }, [uid, refresh]);
  const kudos = useCallback(async (pid) => {
    if (!CLOUD || !uid) return;
    setPings((ps) => ps.map((x) => (x.id === pid ? { ...x, kudos: x.kudos.includes(uid) ? x.kudos.filter((k) => k !== uid) : [...x.kudos, uid] } : x)));
    fx.tick();
    try { const ids = await ds.toggleKudos(pid); if (Array.isArray(ids) && who.current === uid) setPings((ps) => ps.map((x) => (x.id === pid ? { ...x, kudos: ids } : x))); } catch { refresh(true); }
  }, [uid, refresh]);
  return useMemo(() => ({ pings, streaks, shared, refresh, setPlan, clearPlan, shareWorkout, kudos }), [pings, streaks, shared, refresh, setPlan, clearPlan, shareWorkout, kudos]);
}
/** Dezentes Flammen-Badge (🔥 X Wo.) für gemeinsame Wochen-Streaks */
function StreakBadge({ id }) {
  const app = useApp();
  const s = app && app.pulse ? app.pulse.streaks[id] : null;
  if (!s) return null;
  return (
    <span data-flame="" className={`tnum inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-[1px] text-[11px] font-semibold ${s.lit ? 'bg-[#FFF0E3] text-[#A4501C]' : 'bg-[#F1EEE7] text-[#686C72]'}`}
      role="img" aria-label={`Gemeinsame Flamme: ${s.weeks} ${s.weeks === 1 ? 'Woche' : 'Wochen'}${s.lit ? '' : ', diese Woche noch offen'}`}>🔥 {s.weeks} Wo.</span>
  );
}
function planPresets(profile) {
  const d = new Date(Date.now() + 40 * 60000); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() <= 30 ? 30 : 60);
  const day = (x) => (x.getDate() !== new Date().getDate() ? 'Morgen ' : '');
  const fmt = (x) => `${day(x)}${pad2(x.getHours())}:${pad2(x.getMinutes())}`;
  const later = new Date(d.getTime() + 60 * 60000);
  const main = profile.sports.find((s) => s !== 'strength' && s !== 'hybrid') || 'run';
  return [
    { sport: main, label: `${fmt(d)} · ${SPORTS[main].label}` },
    { sport: 'strength', label: `${fmt(later)} · Gym` },
    { sport: 'walk', label: `${fmt(d)} · Spaziergang` },
  ];
}
function PulseCard({ hideEmpty = false, onEmpty, startEdit = false, onDone }) {
  const { uid, profile, pulse, friendIds, openChat, openFriends, peersVer } = useApp();
  const [edit, setEdit] = useState(startEdit); const [txt, setTxt] = useState(''); const [busy, setBusy] = useState(false);
  const now = useNow(60000);
  const presets = useMemo(() => planPresets(profile), [profile, edit, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = pulse.pings.find((x) => x.uid === uid && x.kind === 'plan' && x.exp > now);
  const plans = useMemo(() => pulse.pings.filter((x) => x.kind === 'plan' && x.uid !== uid && x.exp > now && byId(x.uid)), [pulse.pings, uid, now, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const feed = useMemo(() => pulse.pings.filter((x) => x.kind === 'workout' && x.exp > now && (x.uid === uid || byId(x.uid))).slice(0, 8), [pulse.pings, uid, now, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const isEmpty = CLOUD && !mine && !plans.length && !feed.length;
  useEffect(() => { if (onEmpty) onEmpty(isEmpty); }, [isEmpty]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!CLOUD || (hideEmpty && isEmpty && !edit)) return null;
  const set = async (p) => { if (busy) return; setBusy(true); const ok = await pulse.setPlan(p); setBusy(false); if (ok) { setEdit(false); setTxt(''); if (onDone) onDone(); } };
  const main = profile.sports.find((s) => s !== 'strength' && s !== 'hybrid') || 'run';
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 }} className="card rim mx-4 mt-4 rounded-[30px] p-[18px]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[15px] font-semibold"><LiveDot size={6} still={!plans.length} /> Heute aktiv</span>
        {!mine && <Press scale={0.95} onClick={() => setEdit((e) => !e)} aria-expanded={edit} className={`flex h-[32px] items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold ${edit ? 'soft' : 'ink'}`}>{edit ? <><X size={13} /> Abbrechen</> : <><Plus size={13} /> Status setzen</>}</Press>}
      </div>
      {mine && (
        <div className="mt-3 flex items-center gap-2.5 rounded-[18px] bg-[#F3F1EC] px-3 py-2.5">
          {React.createElement(sportOf(mine.sport).icon, { size: 16, className: 'shrink-0' })}
          <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{mine.label}</span><span className="text-[11.5px] text-[#686C72]">Dein Status · noch {Math.max(1, Math.round((mine.exp - now) / 3600000))} Std. sichtbar</span></span>
          <IconBtn label="Status entfernen" onClick={() => pulse.clearPlan()} size={30} tone="soft"><X size={14} /></IconBtn>
        </div>
      )}
      <AnimatePresence initial={false}>
        {edit && !mine && (
          <motion.div key="edit" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
            <div className="noscroll -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {presets.map((p) => <Chip key={p.label} small icon={sportOf(p.sport).icon} disabled={busy} onClick={() => set(p)}>{p.label}</Chip>)}
            </div>
            <div className="mt-2 flex items-end gap-2">
              <div className="min-w-0 flex-1"><Field label="Eigener Status" value={txt} maxLength={80} placeholder="z. B. 18:30 · 7 km locker am Rhein" onChange={(e) => setTxt(e.target.value.slice(0, 80))} /></div>
              <Press onClick={() => set({ sport: main, label: txt })} disabled={busy || !txt.trim()} className="ink mb-[2px] flex h-[48px] shrink-0 items-center justify-center rounded-full px-4 text-[14px] font-semibold">{busy ? <Loader2 size={16} className="spin" /> : 'Teilen'}</Press>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {plans.length > 0 && (
        <div className="mt-2">
          {plans.map((x) => {
            const p = byId(x.uid);
            return (
              <div key={x.id} className="flex items-center gap-2.5 border-t hair py-2.5 first:border-t-0">
                <Avatar src={p.photos[0]} name={p.name} size={36} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="flex items-center gap-1.5 truncate text-[14px] font-semibold">{firstName(p.name) || p.name}<StreakBadge id={x.uid} /></span>
                  <span className="block truncate text-[12.5px] text-[#5E6168]">{x.label}</span>
                </span>
                <Press scale={0.94} onClick={() => openChat(x.uid, { draft: `Bin dabei: ${x.label} 🙌` })} className="ink flex h-[32px] shrink-0 items-center rounded-full px-3 text-[12.5px] font-semibold">Bin dabei</Press>
              </div>
            );
          })}
        </div>
      )}
      <div className="my-3.5 h-px bg-[rgba(24,26,29,.07)]" />
      <p className="flex items-center gap-1.5 text-[13px] font-semibold"><HeartPulse size={14} /> Heute aktiv</p>
      {feed.length ? feed.map((x) => {
        const me = x.uid === uid; const p = me ? null : byId(x.uid); const on = x.kudos.includes(uid); const I = sportOf(x.sport).icon;
        return (
          <div key={x.id} data-pulse-row="" className="flex items-center gap-2.5 py-2">
            <Avatar src={me ? profile.photos[0] : p.photos[0]} name={me ? profile.name : p.name} size={36} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="flex items-center gap-1.5 truncate text-[13.5px] font-semibold">{me ? 'Du' : firstName(p.name) || p.name}{!me && <StreakBadge id={x.uid} />}<I size={13} className="shrink-0 text-[#8E9298]" /><span className="text-[11.5px] font-normal text-[#686C72]">{agoStr(x.at, now)}</span></span>
              <span className="tnum block truncate text-[12.5px] text-[#5E6168]">{x.label}</span>
            </span>
            {me ? <span className="tnum shrink-0 text-[12px] text-[#686C72]">{x.kudos.length ? `${x.kudos.length}× Respekt` : ''}</span>
              : <KudosButton on={on} count={x.kudos.length} onFire={(celebrate, el) => {
                pulse.kudos(x.id);
                if (celebrate && el) { const row = el.closest('[data-pulse-row]'); const f = row && row.querySelector('[data-flame]'); if (f) { f.classList.remove('flame-pop'); void f.offsetWidth; f.classList.add('flame-pop'); } }
              }} />}
          </div>
        );
      }) : (
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="text-[12.5px] leading-snug text-[#686C72]">{friendIds.length ? 'Abgeschlossene Trainings deiner Freund:innen erscheinen hier – gib Respekt mit einem Tap.' : 'Sobald Freund:innen trainieren, siehst du hier ihre Trainings und Pläne.'}</p>
          {!friendIds.length && <Press onClick={() => openFriends()} className="soft flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold"><UserPlus size={14} /> Finden</Press>}
        </div>
      )}
    </motion.section>
  );
}

/* ── Monats-Rivalität: 1v1 mit echten Freund:innen (Kilometer, Schritte, Schnelligkeit) ─────────────── */
const RIVAL_CATS = [{ value: 'km', label: 'Kilometer' }, { value: 'steps', label: 'Schritte' }, { value: 'speed', label: 'Schnelligkeit' }];
const ZERO_MONTH = { km: 0, steps: 0, bestPace: null, maxKmh: 0 };
function RivalryCard({ className = '' }) {
  const { profile, month, friendIds, openFriends, pulse, peersVer, training: tr, notify } = useApp();
  const [cat, setCat] = useState('km');
  const key = month ? month.key : monthKey();
  const rows = useMemo(() => {
    const me = { id: 'me', name: 'Du', photo: profile.photos[0], m: month || ZERO_MONTH };
    const fr = friendIds.map((id) => {
      const p = byId(id); if (!p) return null;
      const pm = p.month && p.month.key === key ? p.month : null;
      return { id, name: firstName(p.name) || p.name, photo: p.photos[0], m: pm ? { km: pm.km, steps: pm.steps, bestPace: pm.pace, maxKmh: pm.kmh } : ZERO_MONTH };
    }).filter(Boolean);
    return [me, ...fr];
  }, [profile.photos, month, friendIds, key, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const val = (r) => (cat === 'km' ? r.m.km : cat === 'steps' ? r.m.steps : r.m.bestPace ? 3600 / r.m.bestPace : 0);
  const sorted = rows.slice().sort((a, b) => (cat === 'speed' ? ((a.m.bestPace || 1e9) - (b.m.bestPace || 1e9)) || (b.m.maxKmh - a.m.maxKmh) : val(b) - val(a)));
  const rank = sorted.findIndex((r) => r.id === 'me');
  const me = sorted[rank]; const opp = sorted.length > 1 ? sorted[rank === 0 ? 1 : rank - 1] : null;
  const fmt = (r) => (cat === 'km' ? `${de(r.m.km)} km` : cat === 'steps' ? Math.round(r.m.steps).toLocaleString('de-DE') : r.m.bestPace ? `${paceStr(r.m.bestPace)} /km` : '–');
  const sub = (r) => (cat === 'speed' && r.m.maxKmh > 0 ? `Top ${de(r.m.maxKmh)} km/h` : '');
  let gap = '';
  if (opp) {
    if (cat === 'speed') {
      if (!me.m.bestPace) gap = 'Lauf mindestens 1 km, um in die Tempo-Wertung zu kommen';
      else if (!opp.m.bestPace) gap = rank === 0 ? 'Du führst – noch hat niemand sonst eine Lauf-Pace' : '';
      else { const d = Math.abs(me.m.bestPace - opp.m.bestPace); gap = rank === 0 ? (d ? `Du führst mit ${d} s/km Vorsprung` : 'Gleichstand – der nächste Lauf entscheidet') : `Noch ${d} s/km schneller bis Platz ${rank}`; }
    } else {
      const d = Math.abs(val(me) - val(opp)); const v = cat === 'km' ? `${de(d)} km` : `${Math.round(d).toLocaleString('de-DE')} Schritte`;
      gap = rank === 0 ? (d > 0 ? `Du führst mit ${v} Vorsprung` : 'Gleichstand – der nächste Lauf entscheidet') : `Noch ${v} bis Platz ${rank}`;
    }
  }
  const maxV = Math.max(val(me), opp ? val(opp) : 0, 0.0001);
  const open = isWeekend() ? friendIds.filter((id) => pulse.streaks[id] && !pulse.streaks[id].lit).map((id) => firstName((byId(id) || {}).name || '')).filter(Boolean) : [];
  const monthName = new Date().toLocaleDateString('de-DE', { month: 'long' });
  const catLabel = (RIVAL_CATS.find((c) => c.value === cat) || RIVAL_CATS[0]).label;
  const story = () => exportStoryCard({
    dark: true, file: 'rivalitaet', kicker: `Monats-Rivalität · ${monthName}`, title: fmt(me), subtitle: opp ? `${catLabel} · Platz ${rank + 1} von ${sorted.length}` : catLabel,
    stats: opp ? [['Du', fmt(me)], [opp.name, fmt(opp)]] : [['Kilometer', de(me.m.km)], ['Schritte', Math.round(me.m.steps).toLocaleString('de-DE')], ['Bestpace', me.m.bestPace ? paceStr(me.m.bestPace) : '–']],
    tr, username: profile.username,
  }, notify);
  const bar = (r, lead) => (
    <div key={r.id} className="flex items-center gap-2.5">
      <Avatar src={r.photo} name={r.name} size={30} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-[13px]">
          <span className="flex min-w-0 items-center gap-1 truncate font-semibold">{r.name}{lead && <Crown size={13} className="shrink-0 text-[#C98A2E]" aria-label="Führt" />}{r.id !== 'me' && <StreakBadge id={r.id} />}</span>
          <span className="tnum shrink-0 font-semibold"><RollingNumber value={fmt(r)} />{sub(r) && <span className="ml-1 text-[11px] font-medium text-[#686C72]">{sub(r)}</span>}</span>
        </div>
        <div className="mt-1 h-[8px] overflow-hidden rounded-full bg-[rgba(24,26,29,.07)]">
          <motion.div className="h-full rounded-full" style={{ background: r.id === 'me' ? '#161618' : '#B9BCC1' }} initial={false} animate={{ width: `${clamp(val(r) / maxV, 0, 1) * 100}%` }} transition={{ duration: 0.6, ease: EASE }} />
        </div>
      </div>
    </div>
  );
  return (
    <GlassTiltCard className={`rounded-[30px] ${className}`}>
    <section className="card rim rounded-[30px] p-[18px]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[15px] font-semibold"><Trophy size={15} /> Monats-Rivalität</span>
        <span className="text-[12px] capitalize text-[#686C72]">{monthName}</span>
      </div>
      <Segmented small value={cat} onChange={setCat} label="Kategorie" options={RIVAL_CATS} className="mt-3" />
      {opp ? (
        <>
          <div className="mt-4 flex flex-col gap-3">{[me, opp].sort((a, b) => sorted.indexOf(a) - sorted.indexOf(b)).map((r) => bar(r, sorted[0].id === r.id && val(r) > 0))}</div>
          {gap && <p className="mt-3 rounded-[14px] bg-[#F3F1EC] px-3 py-2 text-[12.5px] font-medium text-[#3D4148]">{gap}</p>}
          {sorted.length > 2 && (
            <div className="mt-3">
              {sorted.slice(0, 6).map((r, i) => (
                <div key={r.id} className={`flex items-center gap-2.5 py-1.5 text-[13px] ${r.id === 'me' ? 'font-semibold' : ''}`}>
                  <span className="tnum w-5 text-center text-[12px] text-[#686C72]">{i + 1}</span>
                  <Avatar src={r.photo} name={r.name} size={24} />
                  <span className="flex min-w-0 flex-1 items-center gap-1 truncate">{r.name}{r.id !== 'me' && <StreakBadge id={r.id} />}</span>
                  <span className="tnum shrink-0"><RollingNumber value={fmt(r)} /></span>
                </div>
              ))}
              {rank >= 6 && <p className="tnum mt-1 text-[12px] text-[#686C72]">Du: Platz {rank + 1} · {fmt(me)}</p>}
            </div>
          )}
          {open.length > 0 && <p className="mt-3 text-[12.5px] leading-snug text-[#8A5A1F]">🔥 Noch diese Woche aktiv werden, um eure Flamme mit {open.slice(0, 3).join(', ')} zu halten.</p>}
        </>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[['Kilometer', `${de(me.m.km)}`], ['Schritte', Math.round(me.m.steps).toLocaleString('de-DE')], ['Bestpace', me.m.bestPace ? paceStr(me.m.bestPace) : '–']].map(([k, v]) => (
              <div key={k} className="rounded-[18px] bg-[#F3F1EC] px-3 py-2.5"><span className="block text-[11.5px] text-[#686C72]">{k}</span><span className="tnum text-[18px] font-semibold">{v}</span></div>
            ))}
          </div>
          <Press onClick={() => openFriends()} className="ink mt-3 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><AtSign size={16} /> Freund:in per @Name herausfordern</Press>
        </>
      )}
      <Press onClick={story} className="soft mt-3 flex h-[40px] w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-semibold"><Share size={15} /> Story-Card teilen</Press>
    </section>
    </GlassTiltCard>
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
  const { led } = useXp(); const vip = vipUntil(led, c.id) - Date.now();
  const where = [c.city, c.away != null ? fmtDist(c.away) : ''].filter(Boolean).join(' · ');
  const kind = c.source === 'auto' ? c.pace : c.cat === 'gym' ? S.short : CLUB_CATS[c.cat];
  return (
    <button type="button" onClick={onOpen} aria-label={`${c.name} öffnen`}
      className="tap relative h-[196px] w-[272px] shrink-0 snap-start overflow-hidden rounded-[28px] bg-[#E6E2DA] text-left shadow-[0_14px_30px_-18px_rgba(24,26,29,.45)]">
      <Photo id={clubImg(c)} className="absolute inset-0" />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(24,26,29,.3) 0%,rgba(24,26,29,0) 36%,rgba(24,26,29,.82) 100%)' }} />
      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <span className="glass-ph flex h-[26px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-semibold">
          {c.cat === 'race' && c.date ? <><Trophy size={12} /> {raceIn(c.date)}</> : <><S.icon size={12} /> {kind}</>}
        </span>
        <span className="glass-ph block h-[26px] max-w-[150px] truncate rounded-full px-2.5 text-[11.5px] font-semibold leading-[26px]">{c.price}</span>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
        <div className="min-w-0 text-white">
          <p className="line-clamp-2 text-[17px] font-semibold leading-[1.15]">{c.name}</p>
          <p className="mt-0.5 truncate text-[12px] text-white/80">{where || 'In deiner Nähe'}</p>
          {c.schedule && <p className="truncate text-[12px] text-white/65">{c.schedule}</p>}
          {vip > 0 && <span className="tnum mt-1.5 inline-flex h-[22px] items-center gap-1 rounded-full bg-[#EADFC8] px-2 text-[11px] font-semibold text-[#4F3D1C]"><Hourglass size={11} /> VIP-Probezeit · {Math.ceil(vip / 3600000)} h</span>}
        </div>
        {m ? (
          <span className={`flex h-[30px] shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold ${m.status === 'pending' ? 'glass-ph' : 'bg-white text-[#161618]'}`}>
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
          <h2 className="text-[21px] font-semibold tracking-[-0.022em]">Communities & Events</h2>
          <p className="mt-0.5 truncate text-[13px] text-[#686C72]">Clubs, Races & Gyms nahe {profile.city || 'dir'}</p>
        </div>
        <Press scale={0.94} onClick={() => hub.setCreating(true)} aria-label="Club gründen" className="card flex h-[34px] shrink-0 items-center gap-1 rounded-full px-3.5 text-[13.5px] font-semibold"><Plus size={15} /> Club</Press>
      </div>
      <div className="noscroll flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-6 -mb-6">
        {list.map((c, i) => (i === 0
          ? <GlassTiltCard key={c.id} className="shrink-0 snap-start rounded-[28px]" touch="pan-x pan-y"><ClubCard c={c} m={hub.mine[c.id]} onOpen={() => hub.open(c.id)} /></GlassTiltCard>
          : <ClubCard key={c.id} c={c} m={hub.mine[c.id]} onOpen={() => hub.open(c.id)} />))}
        {!list.length && (
          <div className="card flex h-[196px] w-full shrink-0 flex-col items-center justify-center gap-1.5 rounded-[28px] px-6 text-center">
            <p className="text-[15px] font-semibold">Hier ist noch nichts</p>
            <p className="text-[12.5px] leading-snug text-[#686C72]">Gründe deinen eigenen Club – offen, auf Anfrage oder privat per Einladungslink.</p>
            <Press onClick={() => hub.setCreating(true)} className="ink mt-2 flex h-[38px] items-center gap-1.5 rounded-full px-4 text-[13.5px] font-semibold"><Plus size={15} /> Club gründen</Press>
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
    <span className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#686C72]"><I size={13} /> {label}</span>
    <span className="mt-1 line-clamp-3 break-words text-[14.5px] font-semibold leading-snug">{value}</span>
    {sub && <span className="mt-0.5 text-[11.5px] leading-snug text-[#686C72]">{sub}</span>}
    {href && <a href={href} target="_blank" rel="noopener noreferrer" className="mt-auto pt-1.5 text-[12.5px] font-semibold" style={{ color: C.blue }}>In Karten öffnen</a>}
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
  const { led } = useXp();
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
  const vipLeft = Math.max(0, vipUntil(led, c.id) - Date.now());
  const doJoin = act(async () => {
    if (gate && !owner && !ext && !vipLeft) {
      const g = gateCheck(gate, tr, profile);
      Analytics.track(EV.CLUB_GATE_CHECKED, { type: gate.type, ok: g.ok });
      const onVip = () => (ask ? hub.join(c, 'pending').then(() => notify('Anfrage gesendet · VIP-Probezeit läuft', Send)) : hub.join(c, 'accepted').then(() => fx.sync()));
      Scenes.play({ type: 'gate', club: c.name, ask, ...g, gtype: gate.type, clubId: c.id, onVip });
      if (!g.ok) return;
    }
    if (ext) { await hub.join(c, 'accepted'); setBanner(true); fx.sync(); notify('Du bist dabei', CircleCheck); }
    else if (ask && !owner) { await hub.join(c, 'pending'); notify('Anfrage gesendet', Send); }
    else { await hub.join(c, 'accepted'); fx.sync(); if (!gate) notify(`Willkommen bei ${c.name}`, Users); }
  });
  const doLeave = act(async () => { await hub.leave(c); notify(isPending ? 'Anfrage zurückgezogen' : ext ? 'Ausgetragen' : 'Ausgetreten', Users); });
  const doDelete = act(async () => { if (!del) { setDel(true); return; } await hub.remove(c); notify('Club gelöscht', Trash2); });
  const big = 'flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold';
  const state = (icon, text, tone) => <div className={`${big} ${tone}`} role="status">{icon}{text}</div>;
  let primary;
  if (owner) primary = <Press onClick={() => shareClub(c, notify)} disabled={!c.code} className={`ink ${big}`}><Share size={17} /> {c.priv ? 'Einladungslink teilen' : 'Club teilen'}</Press>;
  else if (isIn) primary = state(<Check size={18} className="bold" />, ext ? 'Du bist dabei' : 'Dabei', 'bg-[#E9EFE5] text-[#4E6248]');
  else if (isPending) primary = state(<Hourglass size={17} />, 'Anfrage gesendet · wartet auf Freigabe', 'soft !text-[15px]');
  else if (ext) primary = <Press onClick={doJoin} disabled={busy} className={`ink ${big}`}>{busy ? <Loader2 size={18} className="spin" /> : <><Ticket size={17} /> Teilnehmen & Anmelden</>}</Press>;
  else if (ask) primary = <Press onClick={doJoin} disabled={busy} className={`ink ${big}`}>{busy ? <Loader2 size={18} className="spin" /> : <><UserPlus size={17} /> Beitritt anfragen</>}</Press>;
  else primary = <Press onClick={doJoin} disabled={busy} className={`ink ${big}`}>{busy ? <Loader2 size={18} className="spin" /> : <><Users size={17} /> Beitreten</>}</Press>;
  const link = !ext && (c.ig || c.web) ? (
    <a href={c.ig ? igUrl : c.web} target="_blank" rel="noopener noreferrer" className="soft flex h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 truncate rounded-full px-4 text-[14.5px] font-semibold">
      {c.ig ? <><AtSign size={15} /> {c.ig} auf Instagram ↗</> : 'Website öffnen ↗'}
    </a>
  ) : null;
  const share = !owner && c.code ? <Press scale={0.94} onClick={() => shareClub(c, notify)} aria-label="Club teilen" className={`soft flex h-[46px] items-center justify-center gap-1.5 rounded-full px-4 text-[14.5px] font-semibold ${link ? '' : 'flex-1'}`}><Share size={16} /> Teilen</Press> : null;
  const sub = [c.source === 'auto' ? c.pace : CLUB_CATS[c.cat], c.city, c.away != null ? fmtDist(c.away) : ''].filter(Boolean).join(' · ');
  return (
    <Sheet open={open} onClose={() => hub.open(null)} title={c.name} subtitle={sub} bodyClass="pb-[190px]"
      footer={(
        <div className="flex flex-col gap-2 px-4 pt-2">
          {gate && !owner && !isIn && <p className="flex items-center gap-2 rounded-[18px] bg-[#F1EEE7] px-3.5 py-2.5 text-[13px] text-[#3D4148]"><Lock size={14} className="shrink-0 text-[#5E6168]" /><span><span className="font-semibold">Türsteher</span> · {gateLabel(gate)}</span></p>}
          {gate && vipLeft > 0 && <p className="tnum flex items-center gap-2 rounded-[18px] bg-[#EADFC8] px-3.5 py-2.5 text-[13px] text-[#4F3D1C]"><Hourglass size={14} className="shrink-0" /><span><span className="font-semibold">VIP-Probezeit · noch {Math.ceil(vipLeft / 3600000)} Std.</span> · Ziel: {gateLabel(gate)}</span></p>}
          {primary}
          {(link || share) && <div className="flex gap-2">{link}{share}</div>}
          {owner ? (
            <button type="button" onClick={doDelete} className="tap h-[36px] text-[13.5px] font-semibold text-[#D70015]">{del ? 'Wirklich löschen? Nochmal tippen' : 'Club löschen'}</button>
          ) : (isIn || isPending) ? (
            <button type="button" onClick={doLeave} disabled={busy} className="tap h-[36px] text-[13.5px] font-semibold text-[#6C7178]">{isPending ? 'Anfrage zurückziehen' : ext ? 'Austragen' : 'Austreten'}</button>
          ) : null}
        </div>
      )}>
      <div className="px-4 pb-4">
        <div className="relative h-[168px] overflow-hidden rounded-[26px] bg-[#E6E2DA]">
          <Photo id={clubImg(c)} className="absolute inset-0" eager />
          <span className="glass-ph absolute left-3 top-3 flex h-[28px] items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold">
            {c.cat === 'race' && c.date ? <><Trophy size={13} /> {raceIn(c.date)}</> : <><S.icon size={13} /> {S.label}</>}
          </span>
          {(c.priv || c.mode === 'request') && <span className="glass-ph absolute right-3 top-3 flex h-[28px] items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold"><Lock size={12} /> {c.priv ? 'Privat' : 'Auf Anfrage'}</span>}
        </div>
        <AnimatePresence initial={false}>
          {ext && (banner || isIn) && (
            <motion.div key="reg" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.26, ease: EASE }} role="status"
              className="mt-4 rounded-[24px] bg-[#161618] p-4 text-white">
              <p className="flex items-center gap-2 text-[15.5px] font-semibold"><CircleCheck size={18} /> {official ? 'Letzter Schritt: offizielle Anmeldung' : `Du bist in ${APP_NAME} eingetragen`}</p>
              <p className="mt-1 text-[12.5px] leading-snug text-white/70">{official ? `In ${APP_NAME} sehen alle, dass du dabei bist. Deinen Start- bzw. Kursplatz sicherst du direkt beim Veranstalter.` : 'Buchung, Preise und Zeiten direkt vor Ort beim Anbieter.'}</p>
              {official && <a href={official} target="_blank" rel="noopener noreferrer" className="mt-3 flex h-[48px] items-center justify-center rounded-full bg-white px-4 text-center text-[14.5px] font-semibold text-[#161618]">{officialLabel}</a>}
            </motion.div>
          )}
        </AnimatePresence>
        {c.desc && <p className="mt-4 px-1 text-[14.5px] leading-relaxed text-[#3D4148]">{c.desc}</p>}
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
              {accepted.slice(0, 5).map((x) => { const p = who(x.user); return <Avatar key={x.user} src={(p.photos || [])[0]} name={p.name || '?'} size={30} className="ring-2 ring-[#FBF9F4]" />; })}
            </div>
          )}
          <p className="text-[13.5px] leading-snug text-[#6C7178]">{accepted.length ? `${int(accepted.length)} aus ${APP_NAME} ${ext ? 'sind dabei' : 'im Club'}` : `Noch niemand aus ${APP_NAME} dabei – sei die erste Person.`}</p>
        </div>
        {owner && (
          <div className="mt-6">
            <p className="mb-2 px-1 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[#686C72]">Offene Anfragen ({pending.length})</p>
            {pending.length ? pending.map((x) => {
              const p = who(x.user);
              return (
                <div key={x.user} className="card mb-2 flex items-center gap-3 rounded-[20px] p-3">
                  <Avatar src={(p.photos || [])[0]} name={p.name || '?'} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{p.name || `${APP_NAME}-Mitglied`}</p>
                    {p.username && <p className="truncate text-[12.5px] text-[#686C72]">@{p.username}</p>}
                  </div>
                  <Press scale={0.94} onClick={act(async () => { await hub.reject(c, x.user); notify('Anfrage abgelehnt', X); })} className="soft flex h-[34px] shrink-0 items-center rounded-full px-3 text-[13px] font-semibold">Ablehnen</Press>
                  <Press scale={0.94} onClick={act(async () => { await hub.accept(c, x.user); fx.sync(); notify(`${p.name || 'Neues Mitglied'} ist jetzt dabei`, UserCheck); })} className="ink flex h-[34px] shrink-0 items-center rounded-full px-3 text-[13px] font-semibold">Annehmen</Press>
                </div>
              );
            }) : <p className="px-1 text-[13px] text-[#686C72]">Keine offenen Anfragen.</p>}
          </div>
        )}
      </div>
    </Sheet>
  );
}

const CLUB_KINDS = [{ id: 'run_club', label: 'Run Club' }, { id: 'race', label: 'Race / Event' }, { id: 'gym', label: 'Gym / Kurs' }, { id: 'community', label: 'Community' }];
const ClubSwitch = ({ title, sub, on, onChange, disabled = false }) => (
  <div className="flex items-center justify-between gap-3 border-b border-[rgba(24,26,29,.06)] px-4 py-3 last:border-b-0">
    <span className="min-w-0"><span className="block text-[15px] font-semibold">{title}</span><span className="block text-[12.5px] leading-snug text-[#686C72]">{sub}</span></span>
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
  const label = 'mb-2 px-1 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[#686C72]';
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
      footer={<div className="px-4 pt-2"><Press onClick={submit} disabled={busy} className="ink flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Plus size={18} /> Club erstellen</>}</Press></div>}>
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
            <span className="min-w-0"><span className="block text-[15px] font-semibold">Türsteher aktivieren</span><span className="block text-[12.5px] leading-snug text-[#686C72]">Eintrittsbedingung · geprüft mit echten Trainingsdaten</span></span>
            <Switch on={!!f.gate} onChange={(v) => set({ gate: v ? { type: 'km', value: 20 } : null })} label="Türsteher aktivieren" />
          </div>
          {f.gate && (
            <>
              <Segmented className="mt-3" value={f.gate.type} onChange={(t) => set({ gate: { type: t, value: GATE_PRESETS[t][1] } })} label="Eintrittsbedingung" options={GATE_TYPES} />
              <div className="mt-2 flex flex-wrap gap-1.5">{GATE_PRESETS[f.gate.type].map((v) => <Chip key={v} small active={f.gate.value === v} onClick={() => set({ gate: { ...f.gate, value: v } })}>{gatePreset({ type: f.gate.type, value: v })}</Chip>)}</div>
              <Press onClick={() => Scenes.play({ type: 'gate', club: f.name.trim() || 'Dein Club', ...gateCheck(f.gate, tr, profile) })} className="soft mt-3 flex h-[42px] w-full items-center justify-center gap-2 rounded-full text-[14px] font-semibold"><Lock size={15} /> Türsteher an mir testen</Press>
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
          <p className="text-[15px] font-semibold">Neue Leute</p>
          <p className="text-[12px] text-[#686C72]">Echte {APP_NAME}-Mitglieder{profile.city ? ` · ${profile.city}` : ''}</p>
        </div>
        <div className="noscroll mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4">
          {list.map((p) => {
            const S = sportOf((p.sports || [])[0]);
            return (
              <div key={p.id} className="flex w-[64px] shrink-0 snap-start flex-col items-center">
                <div className="relative">
                  <span className="block rounded-full bg-[rgba(24,26,29,.08)] p-[2px]"><Avatar src={(p.photos || [])[0]} name={p.name} size={56} ring /></span>
                  <Press scale={0.85} onClick={() => requestFriend(p)} aria-label={`${p.name} als Freund:in hinzufügen`}
                    className="absolute -bottom-1 -right-1 flex h-[24px] w-[24px] items-center justify-center rounded-full border-2 border-white bg-[#161618] text-white">
                    <Plus size={12} className="bold" />
                  </Press>
                </div>
                <p className="mt-2 max-w-full truncate text-[12.5px] font-semibold">{firstName(p.name) || p.name}{p.age ? `, ${p.age}` : ''}</p>
                <p className="flex items-center gap-1 text-[11px] text-[#686C72]"><S.icon size={10} /> {S.short}</p>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function ChallengeCard({ onOpen }) {
  const { profile, training: tr } = useApp();
  const g = profile.goal;
  const val = g.type === 'km' ? tr.weekKm : tr.sessions;
  const p = Math.min(1, val / g.value);
  const daysLeft = 7 - ((new Date().getDay() + 6) % 7) - 1;
  return (
    <Press scale={0.985} onClick={onOpen} className="card rim mx-4 mt-3 block w-[calc(100%-32px)] rounded-[28px] p-4 text-left">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[15px] font-semibold"><Trophy size={17} /> Rhythm Week</span>
        <span className="text-[12px] text-[#686C72]">noch {daysLeft} {daysLeft === 1 ? 'Tag' : 'Tage'}</span>
      </div>
      <p className="mt-1 text-[13px] text-[#6C7178]">Schaffe dein Wochenziel – {goalStr(g)}.</p>
      <div className="mt-3 h-[8px] overflow-hidden rounded-full bg-[rgba(24,26,29,.08)]">
        <motion.span className="block h-full origin-left rounded-full bg-[#161618]" initial={{ scaleX: 0 }} animate={{ scaleX: p }} transition={{ duration: 1.2, ease: EASE, delay: 0.3 }} />
      </div>
      <p className="tnum mt-2 text-[12.5px] font-medium">{g.type === 'km' ? `${de(val)} von ${g.value} km` : `${val} von ${g.value} Sessions`} · {Math.round(p * 100)} %</p>
    </Press>
  );
}
function ChallengeSheet({ open, onClose }) {
  const { profile, training: tr, friendIds, peersVer } = useApp();
  const g = profile.goal;
  const goal = Math.max(1, num0(tr.kmGoal) || 1);
  const kmOf = (s) => { const v = parseFloat(String(s || '').replace(/[^\d,.]/g, '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };
  const rows = useMemo(() => [{ id: 'me', name: profile.name || 'Du', src: profile.photos[0], km: num0(tr.weekKm), me: true },
    ...friendIds.map((id) => { const p = byId(id); return p ? { id, name: p.name, src: (p.photos || [])[0], km: kmOf(p.weekly) } : null; }).filter(Boolean)]
    .sort((a, b) => b.km - a.km), [profile.name, profile.photos, tr.weekKm, friendIds, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title="Rhythm Week" subtitle={`Wochenziel: ${goalStr(g)}`} size="auto">
      <div className="px-4">
        {rows.map((r, i) => (
          <div key={r.id} className={`flex items-center gap-3 rounded-[18px] px-3 py-2.5 ${r.me ? 'bg-white shadow-[0_6px_18px_-10px_rgba(24,26,29,.3)]' : ''}`}>
            <span className="tnum w-5 text-[14px] font-semibold text-[#686C72]">{i + 1}</span>
            <Avatar src={r.src} name={r.name} size={38} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-[14.5px] font-semibold">{r.name}{r.me && ' (du)'}{!r.me && <StreakBadge id={r.id} />}</p>
              <div className="mt-1.5 h-[6px] overflow-hidden rounded-full bg-[rgba(24,26,29,.08)]">
                <motion.span className="block h-full origin-left rounded-full" style={{ background: r.me ? C.ink : '#9DB094' }} initial={{ scaleX: 0 }} animate={{ scaleX: clamp(r.km / goal, 0, 1) }} transition={{ duration: 0.9, ease: EASE, delay: 0.1 + i * 0.06 }} />
              </div>
            </div>
            <span className="tnum w-16 text-right text-[13.5px] font-semibold">{de(r.km)} km</span>
          </div>
        ))}
        <p className="mt-4 px-2 text-[12.5px] leading-snug text-[#686C72]">{rows.length > 1 ? `Echte Wochen-Kilometer deiner Freund:innen aus ${APP_NAME} – gemessen an deinem Wochenziel.` : 'Füge Freund:innen per @Name hinzu, um sie in deiner Rhythm Week zu sehen.'}</p>
      </div>
    </Sheet>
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
            style={{ background: 'radial-gradient(circle, rgba(211,220,203,.55) 0%, rgba(234,223,200,.35) 42%, rgba(251,249,244,0) 70%)', willChange: 'transform, opacity' }}
            initial={{ scale: reduce ? 1 : 0.9, opacity: 0 }} animate={reduce ? { opacity: 0.8 } : { scale: [0.9, 1.04, 1], opacity: [0, 0.9, 0.75] }} transition={{ duration: 0.8, ease: SPRING_EASE }} />
          <div className="relative flex flex-col items-center">
            <motion.div initial={{ opacity: 0, y: reduce ? 0 : 10, scale: reduce ? 1 : 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: reduce ? 0.2 : 0.6, ease: SPRING_EASE }}>
              <Wordmark height={40} />
            </motion.div>
            <motion.p className="serif mt-4 max-w-[260px] text-center text-[18px] leading-snug text-[#3D4148]" initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }}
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
            <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#F3F1EC] text-[#5E7158]"><I size={15} /></span>
            <span className="min-w-0 flex-1 text-[13.5px] leading-snug text-[#5E6168]">{r.t}</span>
            <Press onClick={r.on} className="soft flex h-[32px] shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold"><Plus size={13} /> {r.b}</Press>
          </div>
        );
      })}
    </section>
  );
}

/* ── Home: EINE Liquid-Glass-Card – links das Living Genome (echte Trainings), rechts Kennzahlen + Streak, darunter Ruhetag + 1 CTA ── */
function HomeHero({ fresh }) {
  const { profile, training: tr, openLive, openWatch, hk } = useApp();
  const { stack } = useContext(SheetCtx);
  const zen = useZen();
  const g = profile.goal && num0(profile.goal.value) > 0 ? profile.goal : { type: 'km', value: 20 };
  const km = g.type === 'km';
  const week = km ? num0(tr.weekKm) : num0(tr.sessions);
  const today = num0(tr.today); const daily = num0(tr.dailyTarget) || 1;
  const hasPace = !!tr.hasPace && num0(tr.avgPace) > 0; const tPace = num0(profile.pace) || 0;
  const connected = IS_NATIVE && !!profile.watch;
  const steps = connected && hk && hk.today && hk.today.steps ? hk.today.steps.toLocaleString('de-DE') : '';
  const rows = [
    { key: 'today', label: 'Heute', val: de(fresh ? 0 : today), goal: `${de(daily)} km`, p: fresh ? 0 : today / daily },
    { key: 'week', label: 'Wochenziel', val: km ? de(fresh ? 0 : week) : String(fresh ? 0 : week), goal: km ? `${de(num0(g.value))} km` : `${num0(g.value)} Sessions`, p: fresh ? 0 : week / num0(g.value) },
    { key: 'pace', label: 'Ø-Pace', val: hasPace && !fresh ? paceStr(tr.avgPace) : '–', goal: '/km', p: hasPace && !fresh && tPace ? tPace / num0(tr.avgPace) : 0 },
  ].map((r) => ({ ...r, p: clamp(Number.isFinite(r.p) ? r.p : 0, 0, 1) }));
  const tips = {
    today: `Heute ${rows[0].val} von ${rows[0].goal} · ${Math.round(rows[0].p * 100)} %${rows[0].p < 1 ? ` · noch ${de(Math.max(0, daily - (fresh ? 0 : today)))} km` : ' · Tagesziel erreicht'}`,
    week: km ? `Letzte 7 Tage ${rows[1].val} von ${rows[1].goal} · ${Math.round(rows[1].p * 100)} %` : `Letzte 7 Tage ${rows[1].val} von ${rows[1].goal}`,
    pace: hasPace && !fresh ? `Ø-Pace ${paceStr(tr.avgPace)} /km${tPace ? ` · Ziel ${paceStr(tPace)} /km` : ''}` : 'Ø-Pace erscheint nach dem ersten Lauf mit Zeit',
  };
  return (
    <div className="av-hero-wrap">
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}
      data-orbit-card="" className={`card rim lg5 rounded-[32px] p-[18px] ${zen ? 'avh-zen' : ''}`}>
      <span className="lg5-tint" aria-hidden /><span className="lg5-sheen" aria-hidden />
      {IS_NATIVE && (
        <div className="relative -mt-0.5 mb-2 flex justify-end">
          {connected ? <span className="flex items-center gap-1.5 text-[11.5px] text-[#686C72]"><LiveDot size={6} /> Apple Health{steps ? ` · ${steps} Schritte` : ''}</span>
            : <button type="button" onClick={openWatch} className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#686C72]"><span className="h-[6px] w-[6px] rounded-full bg-[#B9BCC1]" /> Health verbinden</button>}
        </div>
      )}
      <div className="avh-grid relative">
        <FxBoundary fallback={<SpatialHome3D rings={rows} colors={RING_COLORS} size={126} ghost={fresh} rhythm={num0(tr.sessions)} />}>
          <HeroGenome active={!stack.length} />
        </FxBoundary>
        <div className="avh-metrics">
          {rows.map((r, i) => (
            <div key={r.key} className="flex items-center gap-2.5" data-stat={tips[r.key]}>
              <span className="h-[26px] w-[4px] shrink-0 rounded-full" style={{ background: `linear-gradient(${RING_COLORS[i][0]},${RING_COLORS[i][1]})` }} />
              <div className="min-w-0 leading-tight">
                <span className="block text-[11.5px] font-medium text-[#686C72]">{r.label}</span>
                <span className="tnum whitespace-nowrap text-[17px] font-semibold tracking-[-0.01em]">{r.val}<span className="text-[12.5px] font-medium text-[#686C72]">{r.key === 'pace' ? ` ${r.goal}` : ` / ${r.goal}`}</span></span>
              </div>
            </div>
          ))}
          <FxBoundary><StreakRow /></FxBoundary>
        </div>
      </div>
      <DayPulseCard compact bar className="relative mt-4" />
      <Press onClick={(e) => warp(e && e.currentTarget, openLive)} className="ink avh-cta relative mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15.5px] font-semibold text-white"><Play size={16} className="fill-current" /> {fresh ? 'Ersten 1-km-Lauf starten' : 'Training starten'}</Press>
    </motion.section>
    </div>
  );
}
/* ── „Dein 2. sportliches Ich“: räumlicher Zwilling im Index-Sheet (lazy – Home lädt ihn nicht) ── */
const pactStakeShort = (stake) => (FILL[drinkOf(stake)] || {}).title || String(stake || '').replace(/^Verlierer(:in)?\s*(zahlt|wählt)?\s*/i, '');
/* 5D-Pact-Orbit: Salbei = du, Gold = Gegner:in; jede Session ein Knoten (nur echte Pact-Daten) */
function PactOrbitBox({ className = '' }) {
  const { uid, pacts } = useApp();
  const list = (pacts && pacts.list) || [];
  const p = list.find((x) => x.status === 'active') || list.find((x) => x.status === 'pending') || null;
  const prog = p && pacts && pacts.prog ? pacts.prog[p.id] : null;
  const data = useMemo(() => {
    if (!p) return null;
    const other = p.creator === uid ? p.opponent : p.creator; const pr = prog || {}; const a = pr[uid] || {}, b = pr[other] || {};
    return { vs: firstName((byId(other) || {}).name) || 'Freund:in', stake: pactStakeShort(p.stake), type: p.type, target: num0(p.target), pending: p.status === 'pending',
      mine: num0(a[p.type]), theirs: num0(b[p.type]), sesMine: num0(a.sessions), sesTheirs: num0(b.sessions) };
  }, [p, prog, uid]);
  return (
    <div className={`relative h-[230px] overflow-hidden rounded-[26px] bg-[#0D0E10] ${className}`}>
      <PactOrbit5D data={data} />
    </div>
  );
}
const capName = (n) => `${String(n || '').charAt(0)}${String(n || '').slice(1).toLowerCase()}`;
function IndexTwin({ onStart }) {
  const { uid, data, profile, training: tr, pacts } = useApp();
  const layer = useContext(LayerCtx);
  const acts = data && data.activities;
  const [terr, setTerr] = useState(null); // Reviere nur aus der Cloud (territory_watch) – lokal ehrlich „–“
  useEffect(() => {
    if (!CLOUD || !uid) return undefined;
    let off = false;
    ds.territoryWatch().then((x) => { if (!off && x) setTerr(x); }).catch(() => {});
    return () => { off = true; };
  }, [uid]);
  const idx = useMemo(() => calcAthleteIndex(acts, profile), [acts, profile]);
  const T = tierOf(idx.score); const ti = TIER_IDS.indexOf(T.id); const NT = INDEX_TIERS[ti + 1] || null;
  const avg = tr && tr.hasPace ? num0(tr.avgPace) : 0;
  const nextKm = useMemo(() => { // kleinster GPS-Lauf heute, der den nächsten Rang freischaltet (echte Index-Formel)
    if (!NT) return null; // Binärsuche über 0,5-km-Schritte: ≤ 8 statt bis zu 120 Index-Berechnungen
    const p = avg || num0(profile.pace) || 330; const base = Array.isArray(acts) ? acts : []; const at = Date.now() - 60000;
    const ok = (i) => { const k = i * 0.5; return tierRank(tierOf(calcAthleteIndex([...base, { id: 'sim', sport: 'run', start: at, km: k, min: (k * p) / 60, source: 'gps' }], profile).score).id) > ti; };
    if (!ok(120)) return null;
    let lo = 1, hi = 120;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (ok(mid)) hi = mid; else lo = mid + 1; }
    return lo * 0.5;
  }, [acts, profile, ti, NT, avg]);
  const twin = useMemo(() => {
    const days = new Set((acts || []).map((a) => (a && Number.isFinite(+a.start) ? ymdOf(new Date(+a.start)) : null)).filter(Boolean));
    const rest = new Set(readRest(uid)); const any = (i) => days.has(ymdBack(i)) || rest.has(ymdBack(i));
    let streak = 0; for (let i = any(0) ? 0 : 1; i < 400 && any(i); i += 1) streak += 1;
    let restDays7 = 0; for (let i = 0; i < 7; i += 1) if (rest.has(ymdBack(i)) && !days.has(ymdBack(i))) restDays7 += 1;
    const list = (pacts && pacts.list) || []; const prog = (pacts && pacts.prog) || {};
    const ver = (acts || []).filter((a) => a && (a.sport === 'run' || a.sport === 'trail') && VERIFIED_SRC.has(a.source) && num0(a.km) > 0 && Number.isFinite(+a.start)).sort((a, b) => +b.start - +a.start);
    const bestOver = (km) => ver.reduce((m, a) => { if (num0(a.km) < km || num0(a.min) <= 0) return m; const s = (num0(a.min) * 60) / num0(a.km); return m && m <= s ? m : s; }, 0);
    const back = (i) => { const x = new Date(); x.setDate(x.getDate() - i); return x; };
    const wd = (x) => x.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '').toUpperCase(); const dm = (x) => `${x.getDate()}.${x.getMonth() + 1}.`;
    const SRC = { gps: 'Live-GPS', gpx: 'GPX', health: 'Apple Health', healthkit: 'Apple Health', watch: 'Watch' };
    const graph = {
      runs: ver.slice(0, 5).map((a) => { const x = new Date(+a.start); return { date: `${wd(x)} ${dm(x)}`, km: num0(a.km), pace: num0(a.min) > 0 ? (num0(a.min) * 60) / num0(a.km) : 0, src: SRC[a.source] || 'verifiziert' }; }),
      pacts: list.filter((x) => x.status === 'active').slice(0, 2).map((x) => {
        const o = x.creator === uid ? x.opponent : x.creator; const me = (prog[x.id] || {})[uid] || {};
        return { vs: firstName((byId(o) || {}).name) || 'Freund:in', stake: pactStakeShort(x.stake), type: x.type, mine: num0(me[x.type]), target: num0(x.target), sesMine: num0(me.sessions) };
      }),
      reviere: terr ? num0(terr.held) : null, fading: terr ? num0(terr.fading) : 0,
      ms: { first1k: ver.some((a) => num0(a.km) >= 1), km5: { done: ver.some((a) => num0(a.km) >= 5), pace: bestOver(5) }, km10: ver.some((a) => num0(a.km) >= 10), half: ver.some((a) => num0(a.km) >= 21.1),
        firstPact: { done: list.some((x) => x.status === 'active' || x.status === 'completed') } },
      days: [6, 5, 4, 3, 2, 1, 0].map((i) => { const x = back(i); const k = ymdOf(x); return { label: wd(x), date: dm(x), on: days.has(k), rest: rest.has(k) && !days.has(k) }; }),
    };
    const nextLine = !NT ? 'Höchster Rang erreicht.' : nextKm && nextKm <= 15 ? `Noch ${de(nextKm)} km mit GPS bis Rang ${capName(NT.name)}` : nextKm ? `Für ${capName(NT.name)} zählt jetzt Regelmäßigkeit – mehr aktive Tage & Wochen` : idx.gateHint ? `${capName(NT.name)}: ${idx.gateHint.replace(/^[A-Z]+:\s*/, '')}` : `Für ${capName(NT.name)} zählen jetzt aktive Tage & Wochen`;
    return {
      score: idx.score, tierId: T.id, tierName: capName(T.name), tierAccent: T.dark ? '#121314' : T.accent, nextTierName: NT ? capName(NT.name) : '', nextKm: nextKm && nextKm <= 15 ? nextKm : null, gateHint: idx.gateHint, nextLine,
      pillars: idx.pillars, verifiedRatio: idx.verifiedRatio, gps30: idx.verified30, km30: idx.km30, activeWeeks12: idx.activeWeeks12, bestPace: idx.bestPace,
      weekKm: tr ? tr.weekKm : 0, avgPace: avg, streak, restDays7, graph,
    };
  }, [acts, uid, pacts, idx, T, NT, nextKm, tr, avg, terr]);
  return (
    <div className="relative mb-3 h-[min(420px,56vh)] overflow-hidden rounded-[28px] bg-[#0D0E10]">
      <AthleticTwin5D data={twin} portal={layer} mark={<Wordmark height={14} color="#F4F2EC" />} claim={BRAND.TAGLINE} onStartRun={onStart} />
    </div>
  );
}
function HomeBento() {
  const { uid, data, profile, pacts, openLive } = useApp(); const reduce = useReducedMotion();
  const [sheet, setSheet] = useState(null);
  const acts = data && data.activities;
  const idx = useMemo(() => calcAthleteIndex(acts, profile), [acts, profile]);
  const T = tierOf(idx.score);
  const list = (pacts && pacts.list) || [];
  const act = list.find((p) => p.status === 'active') || list.find((p) => p.status === 'pending') || null;
  const other = act ? (act.creator === uid ? act.opponent : act.creator) : null;
  const oname = other ? firstName((byId(other) || {}).name) || 'Freund:in' : '';
  const stake = act ? ((FILL[drinkOf(act.stake)] || {}).title || String(act.stake || '').replace(/^Verlierer(:in)?\s*/i, '')) : '';
  const tile = 'card rim tap relative flex min-h-[128px] flex-col rounded-[26px] p-4 text-left';
  return (
    <>
      <div className="mx-4 mt-3 grid grid-cols-2 gap-3">
        <LiquidGlass5D as="button" type="button" onClick={() => setSheet('index')} className={tile} aria-label={`Athleten-Index ${idx.score}, Rang ${T.name}`}>
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#686C72]">Athleten-Index</span>
          <MiniConstellation score={idx.score} className="pointer-events-none absolute right-[14px] top-[34px]" />
          <span className="tnum mt-auto text-[26px] font-bold leading-none tracking-[-0.03em]">{pad2(idx.score)}<span className="ml-1.5 text-[14px] font-semibold tracking-normal text-[#5E6168]">· {T.name.charAt(0)}{T.name.slice(1).toLowerCase()}</span></span>
          <span className="mt-3 block h-[6px] overflow-hidden rounded-full bg-[#ECE9E2]">
            <motion.span className="block h-full origin-left rounded-full bg-[#8FA486]" initial={{ scaleX: 0 }} animate={{ scaleX: clamp(idx.score / 100, 0.02, 1) }} transition={{ duration: reduce ? 0 : 0.9, ease: EASE, delay: reduce ? 0 : 0.35 }} />
          </span>
        </LiquidGlass5D>
        <LiquidGlass5D as="button" type="button" onClick={() => setSheet(act ? 'pacts' : 'new')} className={tile} aria-label={act ? `Aktiver Pact gegen ${oname}` : 'Pact starten'}>
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#686C72]">{act ? (act.status === 'pending' ? 'Pact wartet' : 'Aktiver Pact') : 'Pact'}</span>
          <MiniPactRings active={!!act && act.status === 'active'} className="pointer-events-none absolute right-[14px] top-[34px]" />
          {act ? (
            <span className="mt-auto"><span className="block truncate text-[17px] font-bold tracking-[-0.02em]">Du vs. {oname}</span><span className="mt-1 block truncate text-[12.5px] text-[#5E6168]">{stake || act.title}</span></span>
          ) : (
            <span className="mt-auto"><span className="flex items-center gap-1 text-[17px] font-bold tracking-[-0.02em]"><Plus size={17} /> Pact starten</span><span className="mt-1 block text-[12.5px] text-[#5E6168]">Verlierer zahlt Matcha</span></span>
          )}
        </LiquidGlass5D>
      </div>
      <Sheet open={sheet === 'index'} onClose={() => setSheet(null)} title="Athleten-Index" subtitle="Rang aus echten Trainings" size="auto">
        <div className="px-4 pb-4"><IndexTwin onStart={() => { setSheet(null); setTimeout(openLive, reduce ? 0 : 380); }} /><AthleteIndexCard watch /></div>
      </Sheet>
      <Sheet open={sheet === 'pacts'} onClose={() => setSheet(null)} title="Pacts" subtitle="Deine laufenden Duelle" size="auto">
        <div className="px-4 pb-4"><PactOrbitBox className="mb-3" /><PactsCard /></div>
      </Sheet>
      <PactSheet open={sheet === 'new'} onClose={() => setSheet(null)} hero={<PactOrbitBox className="mb-4" />} />
    </>
  );
}

/* ── Matches gesperrt: Neugier statt Formular ── */
function MatchTeaser({ onOpen, count = 0 }) {
  const { profile } = useApp();
  const live = num0(count) > 0; const city = (profile.city || '').trim();
  return (
    <section data-noswipe="" className="relative mt-4 h-[460px] overflow-hidden rounded-[32px] bg-[#E6E2DA]" aria-label="Matches freischalten">
      <div className="absolute -inset-5" style={{ filter: 'blur(8px) saturate(1.08)', transform: 'translateZ(0)' }}><Photo id={typeof window !== 'undefined' && window.CADENCE_LOCAL_IMAGES ? P.sunsetRun : `https://images.unsplash.com/photo-${P.sunsetRun}?auto=format&fit=crop&w=1400&q=82`} eager pos="50% 40%" className="absolute inset-0" /></div>
      <FlutedGlass3D src={ph(typeof window !== 'undefined' && window.CADENCE_LOCAL_IMAGES ? P.sunsetRun : `https://images.unsplash.com/photo-${P.sunsetRun}?auto=format&fit=crop&w=1400&q=82`)} pos="50% 40%" />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(251,249,244,.05) 25%, rgba(24,26,29,.35) 100%)' }} />
      <div className="absolute inset-x-4 bottom-4 rounded-[26px] border border-white/60 p-5" style={{ background: 'rgba(251,249,244,.74)', backdropFilter: 'blur(22px) saturate(1.4)', WebkitBackdropFilter: 'blur(22px) saturate(1.4)' }}>
        {live ? <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D3DCCB] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#3F5239]"><LiveDot size={6} /> {city || 'In deiner Nähe'} · Aktiv</span>
          : <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EADFC8] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4F3D1C]"><Leaf size={11} aria-hidden /> {city ? `${city} · ` : ''}Founding Beta</span>}
        <h2 className="mt-3 text-[26px] font-bold leading-[1.08] tracking-[-0.03em] [text-wrap:balance]">{live ? 'Athlet:innen in deiner Nähe' : 'Sei von Anfang an dabei'}</h2>
        <p className="mt-1.5 text-[14px] leading-snug text-[#3D4148]">{live ? '1 Foto + 2 kurze Antworten – in 30 Sek. freischalten.' : `Sichere dir deinen Platz unter den ersten Athlet:innen in ${city || 'deiner Stadt'}.`}</p>
        <Press onClick={onOpen} className="ink mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold">{live ? 'Jetzt freischalten' : 'Platz sichern'} <ArrowRight size={16} /></Press>
      </div>
    </section>
  );
}

function HomeTab() {
  const { profile, data, sessions, openPlanned, setTab, upcoming, pulse, pacts, friendIds, training } = useApp();
  const [challenge, setChallenge] = useState(false);
  const scroller = useRef(null);
  usePullRefresh(scroller, () => Promise.all([pulse.refresh(true), pacts ? pacts.refresh() : null]));
  const fresh = !((data && data.activities) || []).length; // vor dem ersten Training: Home bleibt ruhig
  const planned = sessions.filter((s) => s.start + (s.dur || 60) * 60000 > Date.now()).length;
  return (
    <div ref={scroller} className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 128px)' }}>
      <MetronomePull />
      <div className="ptr-body">
      <div className="flex items-center gap-2 px-4">
        <Press scale={0.92} onClick={() => setTab('profile')} aria-label="Zum Profil" className="rounded-full"><Avatar src={profile.photos[0]} name={profile.name} size={40} ring /></Press>
        <div className="flex-1" />
        <IconBtn label={planned ? `Geplant: ${planned} Sessions` : 'Geplant'} onClick={openPlanned} className="relative">
          <CalendarDays size={19} />
          {planned > 0 && <span className="tnum absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#161618] px-1 text-[10px] font-bold text-white">{planned}</span>}
        </IconBtn>
      </div>
      <div className="mt-5 px-5">
        <p className="text-[14px] font-medium text-[#686C72]">{greeting()}, {firstName(profile.name) || 'du'} · {longDate()}</p>
        <h1 className="text-[36px] font-bold leading-[1.05] tracking-[-0.035em]">Heute</h1>
      </div>
      <AnimatePresence>{upcoming && <LiveActivity key={upcoming.id} s={upcoming} />}</AnimatePresence>
      <HomeHero fresh={fresh} />
      <HomeBento />
      {!fresh && (
        <>
          <ProofStrip />
          <TerritoryWatchCard compact className="mx-4 mt-3" />
          {(friendIds || []).length > 0 && num0(training && (profile.goal && profile.goal.type === 'sessions' ? training.sessions : training.weekKm)) > 0 && <ChallengeCard onOpen={() => setChallenge(true)} />}
        </>
      )}
      <div data-glint="" className="relative mx-auto mt-12 flex w-fit flex-col items-center gap-2 rounded-[22px] px-6 py-2 text-[#686C72]">
        <Wordmark height={11} color="#A7ABB1" />
        <p className="serif text-[17px]">{BRAND.TAGLINE}</p>
      </div>
      </div>
      <ChallengeSheet open={challenge} onClose={() => setChallenge(false)} />
    </div>
  );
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
        ctx.fillStyle = '#DDE6D3'; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(ox + 80, oy + 80, CELL - 160, CELL - 160, 140); else ctx.rect(ox + 80, oy + 80, CELL - 160, CELL - 160);
        ctx.fill();
        if (z >= 14) { ctx.strokeStyle = '#F4F1EA'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ox + 140, oy + CELL * 0.7); ctx.bezierCurveTo(ox + CELL * 0.4, oy + CELL * 0.2, ox + CELL * 0.6, oy + CELL * 0.9, ox + CELL - 140, oy + CELL * 0.35); ctx.stroke(); }
        continue;
      }
      if (z < 13) continue;
      const ang = (rnd() - 0.5) * 0.9; const gap = 115 + Math.floor(rnd() * 60);
      ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, CELL, CELL); ctx.clip();
      ctx.translate(ox + CELL / 2, oy + CELL / 2); ctx.rotate(ang);
      if (z >= 15) {
        ctx.fillStyle = '#E7E2D8';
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
  major(Math.max(26, 2.6 * s), '#E3DCCF'); major(Math.max(18, 1.6 * s), '#FFFFFF');
  const P_RIV = 9000; const k0 = Math.floor(y0 / P_RIV) - 1, k1 = Math.floor((y0 + span) / P_RIV) + 1;
  ctx.strokeStyle = '#CADDE3'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(170, 2.8 * s);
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
        <div className="flex h-[28px] max-w-[150px] items-center gap-1 rounded-full border border-[rgba(24,26,29,.75)] bg-[rgba(251,249,244,.96)] pl-1 pr-2.5 text-[11.5px] font-semibold text-[#161618] shadow-[0_6px_14px_-6px_rgba(24,26,29,.35)]">
          <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full bg-[#161618] text-white"><S.icon size={11} /></span>
          <span className="truncate">{item.title}</span>
        </div>
      </div>
    );
  }
  if (item.kind === 'spot') {
    return (
      <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2" title="Läufer-Spot">
        <div className="flex h-[26px] items-center gap-1 rounded-full border border-white bg-[rgba(233,239,229,.92)] px-2 text-[11px] font-semibold text-[#4E6248] shadow-[0_6px_14px_-6px_rgba(24,26,29,.35)]">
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
        <span className={`pin flex h-[34px] items-center gap-1.5 rounded-full pl-[5px] pr-2.5 text-[12.5px] font-semibold ${selected ? 'pin-sel' : ''}`}>
          <span className={`flex h-[24px] w-[24px] items-center justify-center rounded-full ${selected ? 'bg-white/[0.14]' : item.mine ? 'bg-[#161618] text-white' : 'bg-[#F1EEE7]'}`}><S.icon size={13} /></span>
          <span className="tnum">{item.going}</span>
          {item.joined && <Check size={12} className={`bold ${selected ? 'text-[#7BE495]' : 'text-[#34C759]'}`} />}
        </span>
        <svg width="12" height="7" viewBox="0 0 12 7" className="-mt-px" aria-hidden="true"><path d="M0 0h12L7.2 5.8a1.6 1.6 0 0 1-2.4 0Z" fill={selected ? C.ink : '#F3F1EB'} /></svg>
      </motion.div>
      <motion.span className="absolute left-1/2 top-full -ml-[7px] -mt-[3px] block h-[6px] w-[14px] rounded-[50%] bg-[rgba(24,26,29,.22)]" animate={{ scale: selected ? 1.5 : 1, opacity: selected ? 0.6 : 1 }} transition={spring} aria-hidden="true" />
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
        : h.friend ? { color: '#5E6369', weight: 1.2, opacity: 0.55, fillColor: '#7E838A', fillOpacity: 0.14, dashArray: '4 4' }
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
      {extra > 0 && <span className="tnum ml-1.5 text-[12px] font-semibold text-[#686C72]">+{extra}</span>}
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
        <span className="relative h-[58px] w-[58px] shrink-0 overflow-hidden rounded-[16px] bg-[#E6E2DA]"><Photo id={ev.img} className="absolute inset-0" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#686C72]"><S.icon size={12} /> {S.label}{ev.mine && ' · Deine Session'}</span>
          <span className="block truncate text-[16.5px] font-semibold tracking-[-0.015em]">{ev.title}</span>
          <span className="block truncate text-[12.5px] text-[#6C7178]">{shortWhen(ev.start)} · {fmtDist(ev.away)} entfernt</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-[#8E9298]" />
      </button>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-[#F1EEE7] px-2.5 py-1 text-[11.5px] font-semibold">{ev.pace}</span>
        <span className="rounded-full bg-[#F1EEE7] px-2.5 py-1 text-[11.5px] font-semibold">{ev.level}</span>
        {ev.coffee && <span className="flex items-center gap-1 rounded-full bg-[#F3EADB] px-2.5 py-1 text-[11.5px] font-semibold text-[#8A6A3D]">{ev.drink === 'matcha' ? <><Leaf size={12} /> Post-Run-Matcha</> : <><Coffee size={12} /> Post-Run-Coffee</>}</span>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2"><PeopleStack ids={ev.people} size={28} /><span className="tnum text-[12px] text-[#686C72]">{ev.going}/{ev.max}</span></span>
        <Press data-ticket="Dabei" onClick={() => joinEvent(ev)} disabled={ev.joined} className={`flex h-[40px] shrink-0 items-center gap-1.5 rounded-full px-5 text-[14px] font-semibold ${ev.joined ? 'bg-[#E9EFE5] text-[#4E6248]' : 'ink'}`}>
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
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#686C72]"><S.icon size={14} /> {S.label}{mine ? ' · Deine Session' : ''}</span>
        <IconBtn label="Schließen" onClick={onClose} size={34} tone="soft"><X size={17} /></IconBtn>
      </div>
    }>
      <div className="px-4">
        <div className="relative h-[180px] overflow-hidden rounded-[26px] bg-[#E6E2DA]">
          <Photo id={e.img} className="absolute inset-0" />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(24,26,29,0) 40%,rgba(24,26,29,.65))' }} />
          <div className="absolute bottom-3 left-4 right-4 text-white">
            <p className="text-[12.5px] font-medium text-white/80">{fullWhen(e.start)}</p>
            <p className="serif text-[30px] leading-[1.02]">{e.title}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[[/km/.test(e.dist || '') ? 'Distanz' : 'Dauer', e.dist || `${e.dur || 60} min`],
            e.sport === 'run' || e.sport === 'trail' ? ['Pace-Gruppe', e.pace] : e.sport === 'bike' ? ['Tempo', e.pace] : ['Freie Plätze', String(Math.max(0, (e.max || 0) - going))],
            ['Level', e.level]].map(([k, v]) => (
            <div key={k} className="card rounded-[18px] px-2 py-2.5"><span className="block text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">{k}</span><span className="mt-0.5 block truncate text-[13.5px] font-semibold">{v}</span></div>
          ))}
        </div>
        <div className="card mt-3 flex items-center gap-3 rounded-[20px] p-3">
          <Avatar src={host.src} name={host.name} size={40} />
          <div className="min-w-0 flex-1"><p className="text-[12px] text-[#686C72]">Host</p><p className="truncate text-[15px] font-semibold">{host.name}</p></div>
          {e.away != null && <span className="flex items-center gap-1 text-[12.5px] text-[#6C7178]"><MapPin size={13} /> {fmtDist(e.away)}</span>}
        </div>
        <p className="mt-3 px-1 text-[14.5px] leading-relaxed text-[#3D4148]">{e.desc}</p>
        <p className="mt-2 flex items-center gap-1.5 px-1 text-[13px] text-[#6C7178]"><Navigation size={13} /> {place}</p>
        {e.coffee && <p className="mt-1.5 flex items-center gap-1.5 px-1 text-[13px] text-[#8A6A3D]">{e.drink === 'matcha' ? <Leaf size={13} /> : <Coffee size={13} />} Danach gemeinsam {e.drink === 'matcha' ? 'Matcha' : 'Kaffee'}</p>}
        <div className="mt-4 flex items-center justify-between px-1">
          <PeopleStack ids={e.people} size={32} max={5} />
          <span className="tnum text-[13px] font-medium text-[#6C7178]">{going} von {e.max} dabei</span>
        </div>
        <div className="mt-4">
          {joined ? (
            <div className="flex gap-2">
              <span className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-[#E9EFE5] text-[15.5px] font-semibold text-[#4E6248]"><CircleCheck size={18} /> {mine ? 'Du bist Host' : 'Du bist dabei'}</span>
              {!mine && <Press onClick={() => leaveEvent(e.id)} className="card flex h-[52px] items-center rounded-full px-5 text-[14.5px] font-semibold text-[#D70015]">Absagen</Press>}
            </div>
          ) : (
            <Press data-ticket="Dabei" onClick={() => joinEvent({ ...e, place })} className="ink flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold"><Check size={18} className="bold" /> Dabei sein</Press>
          )}
        </div>
        <div className="mt-3"><EventActions s={asSession} onPass={joined ? undefined : () => joinEvent({ ...e, place }, { openPass: true })} /></div>
        {friendIds.length > 0 && e.start > Date.now() && (
          <div className="mt-5">
            <p className="mb-2 px-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">Freund:innen einladen</p>
            <div className="noscroll -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
              {friendIds.map((fid) => {
                const p = byId(fid); if (!p) return null; const sent = invited.includes(fid);
                return (
                  <button key={fid} type="button" disabled={sent} onClick={() => { inviteToSession(fid, { ...asSession, place }); setInvited((x) => [...x, fid]); }}
                    className="tap flex w-[60px] shrink-0 flex-col items-center gap-1" aria-label={sent ? `${p.name} eingeladen` : `${p.name} zur Session einladen`}>
                    <span className="relative"><Avatar src={p.photos[0]} name={p.name} size={46} />
                      <span className={`absolute -bottom-0.5 -right-0.5 flex h-[19px] w-[19px] items-center justify-center rounded-full border-2 border-white ${sent ? 'bg-[#34C759] text-white' : 'bg-[#161618] text-white'}`}>{sent ? <Check size={10} strokeWidth={3.5} /> : <Plus size={11} strokeWidth={3} />}</span>
                    </span>
                    <span className="w-full truncate text-center text-[11.5px] font-medium">{sent ? 'Eingeladen' : p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {mine && <button type="button" onClick={() => { deleteUserEvent(e.id); onClose(); }} className="tap mx-auto mt-4 flex items-center gap-1.5 px-4 py-2 text-[14px] font-medium text-[#D70015]"><Trash2 size={15} /> Session löschen</button>}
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
      footer={<div className="px-4 pt-2"><Press onClick={submit} className="ink flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold"><MapPin size={18} /> Session veröffentlichen</Press></div>}>
      <div className="flex flex-col gap-4 px-4 pb-4">
        <Field label="Titel" value={f.title} onChange={(e) => set({ title: e.target.value.slice(0, 40) })} error={err && err.includes('Titel') ? err : null} shake={shake} placeholder="z. B. Sunrise Run" />
        <div>
          <p className="mb-2 px-1 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[#686C72]">Sport</p>
          <div className="flex flex-wrap gap-2">{SPORT_KEYS.map((k) => <Chip key={k} small active={f.sport === k} icon={SPORTS[k].icon} onClick={() => set({ sport: k, dist: k === 'run' || k === 'trail' ? '8 km' : k === 'bike' ? '40 km' : '60 min' })}>{SPORTS[k].short}</Chip>)}</div>
        </div>
        {paceBased && (
          <div className="card rounded-[22px] p-4">
            <div className="flex items-baseline justify-between"><span className="text-[13px] font-semibold text-[#686C72]">Pace-Gruppe</span><span className="tnum text-[17px] font-semibold">{paceStr(f.pace - 10)}–{paceStr(f.pace + 10)} /km</span></div>
            <Slider value={f.pace} min={220} max={470} step={5} onChange={(v) => set({ pace: v })} label="Pace-Gruppe" valueText={`${paceStr(f.pace)} pro Kilometer`} />
          </div>
        )}
        <div>
          <p className="mb-2 px-1 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[#686C72]">Wann</p>
          <div className="noscroll -mx-4 flex gap-2 overflow-x-auto px-4">{days.map((d) => <Chip key={d.i} small active={f.day === d.i} onClick={() => set({ day: d.i })}>{d.label}</Chip>)}</div>
          <div className="mt-3 flex gap-3">
            <Field className="flex-1" label="Uhrzeit" type="time" value={f.time} onChange={(e) => set({ time: e.target.value })} error={err && !err.includes('Titel') ? err : null} shake={err && !err.includes('Titel') ? shake : 0} />
            <Field className="flex-1" label={paceBased || f.sport === 'bike' ? 'Distanz' : 'Dauer'} value={f.dist} onChange={(e) => set({ dist: e.target.value.slice(0, 16) })} />
          </div>
        </div>
        <Field label="Treffpunkt (optional)" value={f.place} onChange={(e) => set({ place: e.target.value.slice(0, 48) })} placeholder="z. B. Am Brunnen, Haupteingang" />
        <div className="card flex items-center justify-between rounded-[20px] px-4 py-3">
          <span><span className="block text-[15px] font-semibold">Teilnehmer</span><span className="text-[12.5px] text-[#686C72]">inklusive dir</span></span>
          <span className="flex items-center gap-3">
            <IconBtn label="Weniger" tone="soft" size={34} onClick={() => set({ max: Math.max(2, f.max - 1) })}><Minus size={16} /></IconBtn>
            <span className="tnum w-6 text-center text-[17px] font-semibold">{f.max}</span>
            <IconBtn label="Mehr" tone="soft" size={34} onClick={() => set({ max: Math.min(40, f.max + 1) })}><Plus size={16} /></IconBtn>
          </span>
        </div>
        <div className="card flex items-center justify-between rounded-[20px] px-4 py-3">
          <span className="flex items-center gap-2.5">{f.drink === 'matcha' ? <Leaf size={18} /> : <Coffee size={18} />}<span><span className="block text-[15px] font-semibold">Danach: Kaffee oder Matcha</span><span className="text-[12.5px] text-[#686C72]">Danach gemeinsam {f.drink === 'matcha' ? 'Matcha' : 'Kaffee'}</span></span></span>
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
        <span className="relative h-[64px] w-[64px] shrink-0 overflow-hidden rounded-[18px] bg-[#E6E2DA]"><Photo id={ev.img} className="absolute inset-0" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-[11.5px] font-semibold text-[#686C72]"><S.icon size={12} /> {shortWhen(ev.start)}</span>
          <span className="block truncate text-[15.5px] font-semibold tracking-[-0.01em]">{ev.title}</span>
          <span className="block truncate text-[12.5px] text-[#6C7178]">{fmtDist(ev.away)} entfernt · {ev.pace}{ev.coffee ? (ev.drink === 'matcha' ? ' · Matcha' : ' · Coffee') : ''}</span>
        </span>
      </button>
      <Press data-ticket="Dabei" onClick={() => joinEvent(ev)} disabled={ev.joined} aria-label={ev.joined ? 'Zugesagt' : `Bei ${ev.title} dabei sein`}
        className={`flex h-[36px] shrink-0 items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold ${ev.joined ? 'bg-[#E9EFE5] text-[#4E6248]' : 'ink'}`}>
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
  const [pactEmpty, setPactEmpty] = useState(false); const [pulseEmpty, setPulseEmpty] = useState(false); const [quiet, setQuiet] = useState(null);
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
  const [terr3d, setTerr3d] = useState(false);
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
    <div className="absolute inset-0 overflow-hidden bg-[#EEEBE4]">
      <div className={`absolute inset-0 transition-opacity duration-300 ${view === 'map' ? 'opacity-100' : 'pointer-events-none opacity-0'}`} aria-hidden={view !== 'map'}>
        <LeafletMap home={home} user={me} approx={!!origin.approx} items={items} selectedId={sel} onSelect={select} onMoveEnd={onMoveEnd} apiRef={api} onStatus={setStatus} hexes={hexes} />
        {view === 'map' && <PactSheet open={quiet === 'pact'} onClose={() => setQuiet(null)} />}
        {terr3d && view === 'map' && me && Number.isFinite(me.lat) && <FxBoundary><HexTerrain3D hexes={hexes} center={latLngToHex(me.lat, me.lng)} onClose={() => setTerr3d(false)} onRun={() => { setTerr3d(false); openLive(); }} onChallenge={() => { setTerr3d(false); setQuiet('pact'); }} /></FxBoundary>}
        <AnimatePresence>
          {(status === 'loading' || status === 'loading-tiles') && (
            <motion.div key="sk" className="skel absolute inset-0 flex items-center justify-center" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }}>
              <span className="chrome relative z-[1] flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-[#5E6168]"><Loader2 size={15} className="spin" /> Karte wird geladen …</span>
            </motion.div>
          )}
        </AnimatePresence>
        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
            <MapIcon size={30} className="text-[#8E9298]" />
            <p className="mt-3 text-[15px] font-semibold">Karte nicht verfügbar</p>
            <p className="mt-1 text-[13px] text-[#686C72]">Ohne Internet kann die Karte nicht geladen werden. Alle Runs findest du in der Liste.</p>
            <Press onClick={() => setView('list')} className="ink mt-4 flex h-[42px] items-center gap-2 rounded-full px-5 text-[14px] font-semibold"><List size={16} /> Zur Liste</Press>
          </div>
        )}
        <AnimatePresence>
          {draft && (
            <motion.div key="draft" className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="-mt-[46px] flex flex-col items-center" initial={{ y: -30 }} animate={{ y: 0 }} transition={spring}>
                <span className="ink flex h-[40px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold"><Plus size={15} /> Treffpunkt</span>
                <span className="h-[14px] w-[2px] rounded-full bg-[#161618]" />
                <span className="h-[8px] w-[8px] rounded-full border-2 border-white bg-[#161618] shadow" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {view === 'list' && (
        <div className="noscroll absolute inset-0 overflow-y-auto px-4" style={{ paddingTop: 'calc(var(--top) + 118px)', paddingBottom: 'calc(var(--bot) + 104px)' }}>
          <div className="mb-4"><FxBoundary><CommunityVessel /></FxBoundary></div>
          <div className="-mx-4 mb-8"><ClubHub sport={filter} /><PactTipFeed className="mt-6" hideEmpty onEmpty={setPactEmpty} /></div>
          <div className="flex items-baseline justify-between px-1 pb-3">
            <h1 className="text-[28px] font-bold tracking-[-0.03em]">In deiner Nähe</h1>
            <span className="tnum text-[13px] text-[#686C72]">{list.length} Sessions · {NEARBY_KM} km</span>
          </div>
          <div className="flex flex-col gap-2.5">
            {list.map((ev) => <EventListRow key={ev.id} ev={ev} onOpen={() => openEvent(ev)} />)}
            <QuietCard rows={[
              !list.length && { k: 's', icon: CalendarPlus, t: `Keine Session in ${NEARBY_KM} km`, b: 'Erstellen', on: () => setCreateAt(me) },
              pactEmpty && { k: 'p', icon: Swords, t: 'Kein öffentlicher Pact', b: 'Pact', on: () => setQuiet('pact') },
              pulseEmpty && { k: 'a', icon: HeartPulse, t: 'Heute noch niemand aktiv', b: 'Status', on: () => setQuiet('pulse') },
            ].filter(Boolean)} />
          </div>
          <div className="-mx-4 mt-2"><PulseCard hideEmpty onEmpty={setPulseEmpty} /><PeopleCard /></div>
          <PactSheet open={quiet === 'pact'} onClose={() => setQuiet(null)} />
          <Sheet open={quiet === 'pulse'} onClose={() => setQuiet(null)} title="Heute aktiv" subtitle="Zeig, wann du trainierst" size="auto"><PulseCard startEdit onDone={() => setQuiet(null)} /></Sheet>
        </div>
      )}
      {/* Kopfbereich: Suche, Ansicht, Filter */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[20] px-3" style={{ paddingTop: 'calc(var(--top) + 4px)', ...(view === 'list' ? { background: 'rgba(251,249,244,.94)', backdropFilter: 'blur(18px) saturate(1.3)', WebkitBackdropFilter: 'blur(18px) saturate(1.3)', borderBottom: '1px solid rgba(24,26,29,.06)' } : {}) }}>
        <div className="flex items-center gap-2">
          <form onSubmit={runSearch} className="chrome rim searchbox pointer-events-auto flex h-[46px] flex-1 items-center gap-2 rounded-full pl-4 pr-1.5" role="search">
            <Search size={17} className="shrink-0 text-[#6C7178]" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setResults(null); }} onFocus={() => setSearchOpen(true)} placeholder="Stadt oder Ort suchen"
              aria-label="Stadt oder Ort suchen" enterKeyHint="search" className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
            {searchOpen && <button type="button" onClick={() => { setSearchOpen(false); setResults(null); }} className="tap shrink-0 px-2 text-[14px] font-medium text-[#6C7178]">Abbrechen</button>}
          </form>
          <IconBtn label={friendReqs ? `Freunde finden · ${friendReqs} neue Anfragen` : 'Freunde finden'} className="pointer-events-auto relative" size={46} onClick={() => openFriends()}>
            <UserPlus size={19} />
            {friendReqs > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#0A84FF] px-1 text-[10px] font-bold text-white">{friendReqs}</span>}
          </IconBtn>
          <IconBtn label={view === 'map' ? 'Als Liste anzeigen' : 'Karte anzeigen'} className="pointer-events-auto" size={46} onClick={() => { setView((v) => (v === 'map' ? 'list' : 'map')); setSel(null); setDraft(false); }}>
            {view === 'map' ? <List size={19} /> : <MapIcon size={19} />}
          </IconBtn>
        </div>
        <AnimatePresence>
          {searchOpen && (
            <motion.div key="res" className="card pointer-events-auto mt-2 overflow-hidden rounded-[22px]" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25, ease: EASE }}>
              <button type="button" onClick={() => { setSearchOpen(false); locate(true); }} className="tap flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#0A84FF] text-white"><Navigation size={15} /></span>
                <span className="text-[15px] font-medium">Mein Standort</span>
              </button>
              {(results || Geo.suggest(q)).map((r) => (
                <button key={`${r.name}${r.lat}`} type="button" onClick={() => goTo(r)} className="tap flex w-full items-center gap-3 border-t hair px-4 py-3 text-left">
                  <span className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#F1EEE7]"><MapPin size={15} /></span>
                  <span className="min-w-0"><span className="block truncate text-[15px] font-medium">{r.name}</span><span className="block truncate text-[12px] text-[#686C72]">{r.detail}</span></span>
                </button>
              ))}
              {q.trim().length >= 2 && !results && (
                <button type="button" onClick={runSearch} className="tap flex w-full items-center gap-3 border-t hair px-4 py-3 text-left text-[14.5px] font-medium text-[#0A84FF]">
                  {searching ? <Loader2 size={16} className="spin" /> : <Search size={16} />} „{q.trim()}“ suchen
                </button>
              )}
              {results && !results.length && <p className="border-t hair px-4 py-3 text-[13.5px] text-[#686C72]">Kein Ort gefunden{SANDBOXED ? ' – in der Vorschau ist nur die Offline-Ortsliste verfügbar' : ''}.</p>}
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
            <span className="min-w-0">{statusChip && !draft && <span className="chrome flex h-[30px] max-w-[230px] items-center gap-1.5 truncate rounded-full px-3 text-[11.5px] font-medium text-[#5E6168]"><Info size={13} className="shrink-0" /> <span className="truncate">{statusChip}</span></span>}</span>
            <span className="flex items-center gap-2">
              <IconBtn label={terr3d ? '3D-Revier schließen' : 'Reviere in 3D'} className="pointer-events-auto" size={46} onClick={() => setTerr3d((v) => !v)}><Hexagon size={19} /></IconBtn>
              <IconBtn label="Auf meinen Standort zentrieren" className="pointer-events-auto" size={46} onClick={() => locate(true)}><LocateFixed size={19} /></IconBtn>
            </span>
          </div>
          <AnimatePresence mode="wait">
            {draft ? (
              <motion.div key="d" className="pointer-events-auto flex gap-2 px-3" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                <Press onClick={() => setDraft(false)} className="card flex h-[52px] items-center rounded-full px-5 text-[15px] font-semibold">Abbrechen</Press>
                <Press onClick={() => setCreateAt(api.current ? api.current.center() : me)} className="ink flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold"><Check size={17} className="bold" /> Treffpunkt hier</Press>
              </motion.div>
            ) : selEv ? (
              <PreviewCard key={`p${selEv.id}`} ev={selEv} onClose={() => setSel(null)} onOpen={() => openEvent(selEv)} />
            ) : filter === 'terr' ? (
              <TerritoryLegend key="t" hexes={hexes} />
            ) : (
              <motion.div key="c" className="flex justify-center" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                <Press onClick={startCreate} className="ink pointer-events-auto flex h-[48px] items-center gap-2 rounded-full px-5 text-[15px] font-semibold"><Plus size={18} /> Session erstellen</Press>
              </motion.div>
            )}
          </AnimatePresence>
          {draft && <p className="mt-2 text-center text-[12.5px] font-medium text-[#5E6168]">Verschiebe die Karte, um den Treffpunkt zu wählen</p>}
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
            <span className="relative rounded-full p-[3px]" style={{ background: 'linear-gradient(160deg,rgba(255,255,255,.95),rgba(255,255,255,.5))', boxShadow: '0 6px 14px -6px rgba(24,26,29,.3), inset 0 0 0 .5px rgba(24,26,29,.06)' }}>
              <Avatar src={p.photos[0]} name={p.name} size={44} />
              {p.online && <span className="absolute bottom-[2px] right-[2px] h-[11px] w-[11px] rounded-full border-2 border-white bg-[#34C759]" />}
            </span>
            <span className="w-full truncate text-center text-[11.5px] font-medium">{p.name}</span>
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
    <div className={`w-[248px] overflow-hidden rounded-[22px] ${mine ? 'bg-[#161618] text-white' : 'card'}`}>
      <div className="px-4 pb-3 pt-3.5">
        <span className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] ${mine ? 'text-white/55' : 'text-[#686C72]'}`}><S.icon size={12} /> Session-Vorschlag</span>
        <p className="serif mt-1 text-[25px] leading-[1.02]">{WDL[d.getDay()]} · {timeStr(d)}</p>
        <p className={`mt-1 text-[13.5px] font-medium ${mine ? 'text-white/85' : 'text-[#3D4148]'}`}>{s.title}</p>
        <p className={`mt-0.5 flex items-center gap-1 truncate text-[12px] ${mine ? 'text-white/55' : 'text-[#686C72]'}`}><MapPin size={11} /> {s.place}</p>
      </div>
      <div className={`border-t px-3 py-2.5 ${mine ? 'border-white/10' : 'hair'}`}>
        {ok ? (
          <span className={`flex h-[36px] items-center justify-center gap-1.5 rounded-full text-[13.5px] font-semibold ${mine ? 'bg-white/10 text-[#7BE495]' : 'bg-[#E9EFE5] text-[#4E6248]'}`}><CircleCheck size={15} /> Bestätigt</span>
        ) : mine ? (
          <span className="flex h-[36px] items-center justify-center gap-1.5 text-[13px] font-medium text-white/60"><Hourglass size={14} /> Wartet auf {partner.name}</span>
        ) : (
          <Press onClick={onAccept} className="ink flex h-[36px] w-full items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold"><Check size={15} className="bold" /> Zusagen</Press>
        )}
      </div>
    </div>
  );
}

/* ── 5D-Brücken: echte App-Daten → Glas-Komponenten ── */
function VibeSwitch() {
  const on = useVibeFirst();
  return (
    <Press scale={0.95} onClick={() => { setVibeFirst(!on); Haptics.micro(); }} aria-pressed={on} aria-label={on ? 'Vibe First ausschalten' : 'Vibe First: Fotos erst freiwischen'}
      className={`flex h-[30px] shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold ${on ? 'ink' : 'card rim text-[#3D4148]'}`}>
      <Waves size={13} /> Vibe First
    </Press>
  );
}
function ChatPact({ peer }) {
  const { uid, pacts, typing } = useApp();
  const list = (pacts && pacts.list) || EMPTY_LIST;
  const p = list.find((x) => (x.status === 'active' || x.status === 'pending') && ((x.creator === uid && x.opponent === peer) || (x.opponent === uid && x.creator === peer)));
  if (!p) return null;
  const pr = ((pacts && pacts.prog) || EMPTY_OBJ)[p.id] || {}; const a = pr[uid] || {}, b = pr[peer] || {};
  return <PactLevel vs={firstName((byId(peer) || {}).name) || 'Freund:in'} stake={pactStakeShort(p.stake)} mine={num0(a[p.type])} theirs={num0(b[p.type])} target={num0(p.target)} type={p.type} pending={p.status === 'pending'} typing={!!(typing && typing[peer])} />;
}
const kmOfLabel = (t) => { const m = String(t || '').match(/(\d+(?:[.,]\d+)?)\s*km/i); return m ? parseFloat(m[1].replace(',', '.')) || 0 : 0; };
function CommunityVessel() {
  const { uid, profile, data, pulse, peersVer } = useApp();
  const now = useNow(60000);
  const pearls = useMemo(() => {
    const d0 = new Date(now); d0.setHours(0, 0, 0, 0); const t0 = d0.getTime();
    const mine = ((data && data.activities) || []).filter((a) => a && +a.start >= t0 && +a.start <= now + 60000).map((a) => ({
      id: `a:${a.id}`, who: 'Du', km: num0(a.km), run: a.sport === 'run' || a.sport === 'trail',
      label: `${sportOf(a.sport).label}${num0(a.km) ? ` · ${de(num0(a.km))} km` : ''}${num0(a.min) ? ` · ${hm(num0(a.min))}` : ''}`,
    }));
    const theirs = (((pulse && pulse.pings) || EMPTY_LIST)).filter((x) => x && x.kind === 'workout' && x.uid !== uid && x.exp > now && byId(x.uid)).map((x) => ({
      id: `p:${x.id}`, who: firstName(byId(x.uid).name) || byId(x.uid).name, km: kmOfLabel(x.label), run: x.sport === 'run' || x.sport === 'trail', label: String(x.label || sportOf(x.sport).label),
    }));
    return [...mine, ...theirs].slice(0, 40);
  }, [data, pulse, uid, now, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  return <CityVessel pearls={pearls} place={(profile.city || '').trim()} />;
}

function ChatView({ id, bodyRef, pact = false }) {
  const { uid, data, profile, acceptProposal, typing, openPass, sessions } = useApp();
  const p = byId(id);
  const msgs = data.chats[id] || [];
  const pz = useMemo(() => xpLedger(uid).filter((e) => e.k === 'pulse' && e.peer === id).pop(), [uid, id]);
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
        <p className="mt-2 flex items-center gap-1.5 text-[16px] font-semibold">{p.name}{p.age ? `, ${p.age}` : ''}</p>
        <p className="text-[12.5px] text-[#686C72]">{c.score} % Rhythmus-Match · {sharedLine(profile, p)}</p>
        {pz ? <p className="tnum mt-2 inline-flex items-center gap-1 rounded-full bg-[#EADFC8] px-2.5 py-1 text-[11.5px] font-semibold text-[#4F3D1C]"><Zap size={12} /> Mit {Math.abs(pz.amt)} XP Priorität gesendet</p>
          : p.pulseYou ? <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#EADFC8] px-2.5 py-1 text-[11.5px] font-semibold text-[#4F3D1C]"><Zap size={12} /> Hat dir einen Puls gesendet</p> : null}
      </div>
      <FxBoundary><ChatPact peer={id} /></FxBoundary>
      {!msgs.length && <ActionFirst id={id} p={p} autoPact={pact} />}
      {msgs.map((m, i) => {
        const dk = new Date(m.ts).toDateString();
        const sep = dk !== lastDay; lastDay = dk;
        const mine = m.from === 'me';
        const next = msgs[i + 1]; const tail = !next || next.from !== m.from;
        const session = m.type === 'proposal' && m.status === 'accepted' ? sessions.find((s) => s.ref === `${id}:${m.id}`) : null;
        return (
          <React.Fragment key={m.id}>
            {sep && <p className="my-3 text-center text-[11.5px] font-medium text-[#686C72]">{dayDiff(m.ts) === 0 ? 'Heute' : dayDiff(m.ts) === -1 ? 'Gestern' : `${WDL[new Date(m.ts).getDay()]}, ${new Date(m.ts).getDate()}. ${MON[new Date(m.ts).getMonth()]}`} {timeStr(m.ts)}</p>}
            {m.type === 'system' ? (
              <p className="my-2 text-center text-[12px] text-[#686C72]">{m.text}</p>
            ) : (
              <motion.div className={`flex ${mine ? 'justify-end' : 'justify-start'} ${tail ? 'mb-2' : 'mb-[3px]'}`} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.3, ease: EASE }}>
                {m.type === 'proposal' ? (
                  <div className="flex flex-col items-end gap-1.5" style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                    <ProposalCard m={m} partner={p} onAccept={() => acceptProposal(id, m.id)} />
                    {session && <button type="button" onClick={() => openPass(session)} className="tap flex items-center gap-1 px-2 text-[12px] font-semibold text-[#0A84FF]"><Ticket size={13} /> Event-Pass öffnen</button>}
                  </div>
                ) : (
                  <span data-torque="" className={`relative max-w-[78%] whitespace-pre-wrap break-words px-3.5 py-2 text-[15.5px] leading-[1.3] ${mine ? 'bg-[#161618] text-white' : 'chrome text-[#161618]'}`}
                    style={{ borderRadius: 20, borderBottomRightRadius: mine && tail ? 6 : 20, borderBottomLeftRadius: !mine && tail ? 6 : 20 }}>
                    {m.context && <span className={`mb-1 block border-l-2 pl-2 text-[12.5px] ${mine ? 'border-white/30 text-white/65' : 'border-[rgba(24,26,29,.2)] text-[#686C72]'}`}>{m.context}</span>}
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
              <span className="dot1 h-[6px] w-[6px] rounded-full bg-[#7E838A]" /><span className="dot2 h-[6px] w-[6px] rounded-full bg-[#7E838A]" /><span className="dot3 h-[6px] w-[6px] rounded-full bg-[#7E838A]" />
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
  matcha: { title: 'Matcha', sub: 'Frisch aufgeschäumt', top: '#B9C8AE', bot: '#8EA283', foam: '#EEF1E6', straw: '#5E7158', ice: true },
  smoothie: { title: 'Smoothie', sub: 'Frisch gemixt', top: '#E3B0A6', bot: '#B5717A', foam: '#F5E7DD', straw: '#8C4F59', ice: false },
  breakfast: { title: 'Frühstück', sub: 'Frisch aus dem Ofen' },
  route: { title: 'Route', sub: 'Gewinner:in wählt die Strecke' },
};
const sundayIdea = (drink) => ({ sport: 'run', title: `Sunday Run + ${(DRINKS[drink] || DRINKS.coffee).label}`, start: nextWeekday(0, 9, 30).getTime(), dur: 90, km: 6 });
const duelText = (name) => `Revier-Duell, ${name || 'du'}: Wer holt diese Woche mehr Zonen in unserem Viertel? Wer verliert, gibt Kaffee oder Matcha aus.`;
function DrinkToggle({ value, onChange, text = '', className = '' }) {
  return (
    <span role="radiogroup" aria-label="Danach: Kaffee oder Matcha" className={`flex shrink-0 rounded-full bg-[#F3F1EC] p-[3px] ${className}`}>
      {['coffee', 'matcha'].map((k) => (
        <button key={k} type="button" role="radio" aria-checked={value === k}
          onClick={(e) => { e.stopPropagation(); if (value === k) return; onChange(k); Scenes.play({ type: 'drink', kind: k, text }); }}
          className={`tap h-[28px] rounded-full px-2.5 text-[12px] font-semibold ${value === k ? 'bg-white text-[#161618] shadow-[0_1px_3px_rgba(24,26,29,.12)]' : 'text-[#686C72]'}`}>{DRINKS[k].label}</button>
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
  const row = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3F1EC] text-[#161618]';
  return (
    <div className="mb-4 px-1">
      <p className="text-center text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#686C72]">Weniger schreiben. Mehr erleben.</p>
      <div className="mt-3 flex flex-col gap-2">
        <div className="card flex items-center gap-2 rounded-[22px] p-3.5">
          <Press scale={0.97} onClick={once('sunday_run', () => { proposeSession(id, sundayIdea(drink)); Scenes.play({ type: 'drink', kind: drink, text: `Sunday Run + ${D.label} vorgeschlagen` }); })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <span className={row}>{drink === 'matcha' ? <Leaf size={18} /> : <Coffee size={18} />}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-[14.5px] font-semibold leading-snug">Sunday Run + {D.label}</span><span className="block truncate text-[12.5px] text-[#686C72]">So · 9:30 · 6 km, danach {D.de}</span></span>
          </Press>
          <DrinkToggle value={drink} onChange={setDrink} text="Für den Sunday Run" />
        </div>
        {[[Sparkles, '7-Tage-Duo-Pact starten', '7 Tage gemeinsam durchziehen', once('duo_pact', () => setPact(true))],
          [Swords, 'Revier-Duell herausfordern', 'Wer holt diese Woche mehr Zonen?', once('revier_duel', () => sendText(id, duelText(name)))]].map(([I, t, sub, fn]) => (
          <Press key={t} scale={0.97} onClick={fn} className="card flex items-center gap-3 rounded-[22px] p-3.5 text-left">
            <span className={row}><I size={18} /></span>
            <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-semibold leading-snug">{t}</span><span className="block truncate text-[12.5px] text-[#686C72]">{sub}</span></span>
            <ArrowRight size={16} className="shrink-0 text-[#8E9298]" />
          </Press>
        ))}
      </div>
      <PactSheet open={pact} onClose={() => setPact(false)} vs={p} />
    </div>
  );
}

/* ── Signature-Szenen: Pact besiegelt · Afterglow-Zündung · Kaffee/Matcha-Füllung (tap to dismiss, reduced motion) ── */
const Scenes = (() => { const l = new Set(); return { play: (x) => l.forEach((f) => f(x)), on: (f) => { l.add(f); return () => { l.delete(f); }; } }; })();
let sceneSeq = 0;
function DrinkFill({ kind = 'coffee', size = 44 }) {
  const reduce = useReducedMotion(); const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const F = FILL[kind] || FILL.coffee;
  const T = reduce ? { duration: 0 } : { duration: 1.2, ease: EASE };
  const steam = (xs, y0) => xs.map((x, i) => (
    <motion.path key={x} d={`M${x} ${y0} c-3 -4 3 -6 0 -10 s3 -6 0 -9`} stroke="#B9B2A8" strokeWidth="1.4" strokeLinecap="round"
      initial={{ opacity: 0, y: 4 }} animate={reduce ? { opacity: 0.7, y: 0 } : { opacity: [0, 0.85, 0], y: [4, -5] }}
      transition={reduce ? { duration: 0 } : { delay: 0.8 + i * 0.28, duration: 1.3, repeat: Infinity, repeatDelay: 0.15 }} />
  ));
  const box = { width: size, height: size * 1.25, viewBox: '0 0 64 80', fill: 'none', 'aria-hidden': 'true', className: 'shrink-0' };
  if (kind === 'breakfast') return (
    <svg {...box}>
      <defs>
        <radialGradient id={`bw${uid}`}><stop offset="0" stopColor="#F3D9A8" stopOpacity=".9" /><stop offset="1" stopColor="#F3D9A8" stopOpacity="0" /></radialGradient>
        <linearGradient id={`bc${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E9B872" /><stop offset="1" stopColor="#C98B45" /></linearGradient>
      </defs>
      <motion.circle cx="32" cy="52" r="28" fill={`url(#bw${uid})`} initial={{ opacity: reduce ? 0.8 : 0 }} animate={{ opacity: 0.8 }} transition={{ delay: reduce ? 0 : 0.5, duration: reduce ? 0 : 0.8 }} />
      <ellipse cx="32" cy="64" rx="26" ry="7" fill="#F3F1EC" stroke="#C9C4BA" strokeWidth="1.4" />
      <motion.g initial={{ y: reduce ? 0 : -16, opacity: reduce ? 1 : 0 }} animate={{ y: 0, opacity: 1 }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }}>
        <path d="M11 56 C 15 40, 49 40, 53 56 C 47 51, 41 53, 32 59 C 23 53, 17 51, 11 56 Z" fill={`url(#bc${uid})`} stroke="#A8763E" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M23 46 L26.5 56 M32 43.5 V58 M41 46 L37.5 56" stroke="#A8763E" strokeOpacity=".55" strokeWidth="1.1" strokeLinecap="round" />
      </motion.g>
      {steam([26, 38], 38)}
    </svg>
  );
  if (kind === 'route') return (
    <svg {...box}>
      <rect x="6" y="10" width="52" height="62" rx="12" fill="#F3F1EC" />
      <path d="M6 44 H58 M30 10 V72" stroke="#E6E1D8" strokeWidth="1.2" />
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
        <linearGradient id={`dg${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={glassy ? F.top : '#6B4632'} /><stop offset="1" stopColor={glassy ? F.bot : '#4A2F22'} /></linearGradient>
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
              <motion.path d="M-8 38 q6 -3 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V42 H-8 Z" fill="#C9A27C"
                animate={reduce ? undefined : { x: [0, -12] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }} />
            </>
          )}
        </motion.g>
        {glassy && !reduce && <motion.path d="M0 80 L7 80 L17 12 L10 12 Z" fill="rgba(255,255,255,.4)" initial={{ x: -18, opacity: 0 }} animate={{ x: 54, opacity: [0, 1, 0] }} transition={{ delay: 1.0, duration: 0.9, ease: EASE }} />}
      </g>
      {glassy ? (
        <>
          <path d={glass} stroke="#9AA39A" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M39 5 L34 44" stroke={F.straw} strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d={cup} stroke="#8E9298" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M49 40 h4 a7 7 0 0 1 0 14 h-4" stroke="#8E9298" strokeWidth="1.6" />
          <path d="M5 76 H55" stroke="#C9C4BA" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

/* Club-Türsteher: Eintrittsbedingung im Beschreibungstext („Türsteher: …“) – keine DB-Migration nötig */
const GATE_TYPES = [{ value: 'km', label: 'Wochen-km' }, { value: 'pace', label: 'Pace-Limit' }, { value: 'tier', label: 'Mindest-Rang' }];
const GATE_PRESETS = { km: [10, 20, 30], pace: [360, 330, 300], tier: ['silber', 'gold', 'apex'] };
const GATE_RE = /Türsteher:\s*(?:mind\.\s*(\d{1,3})\s*km\/Woche|Pace unter (\d{1,2}):([0-5]\d)\s*\/km|mind\.\s*Rang\s+(Silber|Gold|Apex))/i;
const tierLabel = (id) => { const t = INDEX_TIERS.find((x) => x.id === id) || INDEX_TIERS[0]; return t.name.charAt(0) + t.name.slice(1).toLowerCase(); };
function clubGate(desc) {
  const m = GATE_RE.exec(String(desc || '')); if (!m) return null;
  if (m[1]) return { type: 'km', value: clamp(+m[1], 1, 500) };
  if (m[2]) return { type: 'pace', value: +m[2] * 60 + +m[3] };
  return { type: 'tier', value: m[4].toLowerCase() };
}
const gatePreset = (g) => (g.type === 'km' ? `${g.value} km` : g.type === 'pace' ? `unter ${paceStr(g.value)}` : tierLabel(g.value));
const gateLabel = (g) => (g.type === 'km' ? `mind. ${g.value} km/Woche` : g.type === 'pace' ? `Pace unter ${paceStr(g.value)} /km` : `mind. Rang ${tierLabel(g.value)}`);
/** Prüft echte Daten: Wochen-km (7 Tage), Ø-Pace aus Läufen (14 Tage), höchster Index-Rang */
function gateCheck(g, tr, profile) {
  if (!g) return { ok: true, progress: 1, line: '', meta: '' };
  if (g.type === 'km') {
    const have = Math.max(0, num0(tr && tr.weekKm));
    return { ok: have >= g.value, progress: clamp(have / g.value, 0, 1), line: `Heute nicht. Dir fehlen noch ${de(Math.max(0.1, g.value - have))} km diese Woche.`, meta: `${de(have)} von ${g.value} km · letzte 7 Tage` };
  }
  if (g.type === 'pace') {
    const have = tr && tr.hasPace ? num0(tr.avgPace) : 0;
    return { ok: have > 0 && have <= g.value, progress: have > 0 ? clamp(g.value / have, 0, 1) : 0, line: `Erst unter ${paceStr(g.value)}er Pace.`, meta: have > 0 ? `Dein Schnitt: ${paceStr(have)} /km · 14 Tage` : 'Noch kein Lauf mit Pace in den letzten 14 Tagen' };
  }
  const r = tierRank(profile && profile.tier), need = tierRank(g.value);
  return { ok: r >= need, progress: clamp((r + 1) / (need + 1), 0, 1), line: `Erst ab Rang ${tierLabel(g.value)}.`, meta: `Dein Rang: ${tierLabel(TIER_IDS[r] || 'bronze')}` };
}
function GateBarrier({ ok, reduce }) {
  const d = (v) => (reduce ? 0 : v);
  return (
    <motion.div className="relative h-[120px] w-[204px]" animate={ok || reduce ? undefined : { x: [0, -12, 11, -8, 6, -3, 0] }} transition={{ delay: 0.25, duration: 0.5, ease: 'easeOut' }}>
      {ok && <motion.span aria-hidden className="absolute left-1/2 top-1/2 -ml-[120px] -mt-[120px] h-[240px] w-[240px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(169,188,159,.6), rgba(211,220,203,0) 68%)' }}
        initial={{ opacity: 0, scale: reduce ? 1 : 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: d(0.55), duration: d(0.8), ease: EASE }} />}
      <span className="absolute bottom-[8px] left-[12px] right-[12px] h-[6px] rounded-full bg-[rgba(24,26,29,.10)]" />
      <span className="absolute bottom-[14px] left-[24px] h-[78px] w-[14px] rounded-[7px] bg-[#161618]" />
      <span className="absolute bottom-[14px] right-[26px] h-[64px] w-[10px] rounded-[5px] bg-[#C9C4BA]" />
      <motion.span className="absolute left-[31px] top-[34px] h-[12px] w-[152px] origin-left rounded-full" style={{ background: 'repeating-linear-gradient(90deg,#161618 0 16px,#FBF9F4 16px 30px)', boxShadow: '0 0 0 1.5px #161618' }}
        initial={{ rotate: 0 }} animate={{ rotate: ok ? -78 : 0 }} transition={{ delay: d(0.35), duration: d(0.9), ease: EASE }} />
      <span className="absolute left-[22px] top-[31px] h-[18px] w-[18px] rounded-full bg-[#161618] ring-4 ring-[#FBF9F4]" />
    </motion.div>
  );
}

function SceneHost() {
  const layer = useContext(LayerCtx); const reduce = useReducedMotion();
  const { uid, data, openLive } = useApp(); const { xp, spend } = useXp();
  const [sc, setSc] = useState(null);
  useEffect(() => Scenes.on((x) => { sceneSeq += 1; setSc({ ...x, k: sceneSeq }); }), []);
  const acts = data && data.activities;
  useEffect(() => { // Afterglow-Zündung: einmal pro Training, sobald das 30-Min-Fenster läuft
    const end = lastActivityEnd(acts); const since = Date.now() - end;
    if (!end || since < -3600000 || since >= 30 * 60000) return;
    const key = `cadence.v2.glow.${uid || 'local'}`;
    try { if (localStorage.getItem(key) === String(end)) return; localStorage.setItem(key, String(end)); } catch { return; }
    Scenes.play({ type: 'glow', clock: mmss(30 * 60000 - Math.max(0, since)) });
  }, [acts, uid]);
  useEffect(() => {
    if (!sc) return undefined;
    const gate = sc.type === 'gate';
    const hz = setTimeout(() => {
      if (gate) { if (sc.ok) Haptics.success(); else Haptics.error(); } else if (sc.type === 'seal' || sc.type === 'puls') Haptics.impact(); else if (sc.type === 'glow') Haptics.success(); else Haptics.tap();
    }, reduce || sc.type === 'drink' || sc.type === 'puls' ? 0 : gate ? (sc.ok ? 700 : 250) : sc.type === 'seal' ? 380 : 520);
    const dur = sc.type === 'drink' ? 1900 : sc.type === 'puls' ? 1900 : sc.type === 'seal' ? 1950 : gate ? (sc.ok ? (sc.vip ? 2600 : 1700) : 0) : 1850; // abgewiesen: bleibt stehen (CTA)
    const t = dur ? setTimeout(() => setSc(null), dur) : 0;
    return () => { clearTimeout(hz); clearTimeout(t); };
  }, [sc, reduce]);
  if (!layer) return null;
  const close = () => setSc(null);
  const d = (v) => (reduce ? 0 : v);
  const vipGo = () => {
    if (!sc || !sc.clubId) return;
    if (!spend(VIP_COST, { k: 'vip', club: sc.clubId, until: Date.now() + 48 * 3600000 })) { Haptics.error(); return; }
    Analytics.track(EV.CLUB_VIP_PASS_USED, { type: sc.gtype || 'none' });
    const go = sc.onVip; sceneSeq += 1; setSc({ ...sc, ok: true, vip: true, k: sceneSeq });
    if (typeof go === 'function') Promise.resolve().then(go).catch(() => {});
  };
  const glass = { background: 'rgba(251,249,244,.62)', backdropFilter: 'blur(22px) saturate(1.4)', WebkitBackdropFilter: 'blur(22px) saturate(1.4)' };
  return createPortal(
    <AnimatePresence>
      {sc && sc.type === 'drink' && (
        <motion.div key={sc.k} className="pointer-events-none absolute inset-x-0 z-[130] flex justify-center px-6" style={{ bottom: 'calc(var(--bot) + 96px)' }}
          initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
          <button type="button" onClick={close} aria-label="Schließen" className="chrome rim pointer-events-auto flex items-center gap-3.5 rounded-[26px] py-3 pl-3.5 pr-5 text-left">
            <DrinkFill kind={sc.kind} size={42} />
            <span className="min-w-0"><span className="block text-[15px] font-semibold">{(FILL[sc.kind] || FILL.coffee).title}</span><span className="block max-w-[210px] truncate text-[12.5px] text-[#5E6168]">{sc.text || (FILL[sc.kind] || FILL.coffee).sub}</span></span>
          </button>
        </motion.div>
      )}
      {sc && sc.type === 'seal' && (
        <motion.div key={sc.k} role="status" aria-live="polite" onClick={close} className="pointer-events-auto absolute inset-0 z-[130] flex flex-col items-center justify-center px-8 text-center" style={glass}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          <div className="relative h-[132px] w-[132px]">
            <motion.span aria-hidden className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, rgba(169,188,159,.6), rgba(211,220,203,0) 70%)' }}
              initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1.5, opacity: 0.75 }} transition={{ delay: d(0.35), duration: d(0.9), ease: EASE }} />
            <motion.span className="absolute inset-[10px] flex items-center justify-center rounded-full bg-[#FBF9F4] shadow-[0_24px_44px_-20px_rgba(24,26,29,.45),inset_0_0_0_1px_rgba(255,255,255,.9)]"
              initial={reduce ? false : { scale: 1.6, opacity: 0, rotate: -16 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 26, delay: 0.12 }}>
              <svg width="112" height="112" viewBox="0 0 112 112" className="absolute inset-0" aria-hidden="true">
                <motion.circle cx="56" cy="56" r="49" stroke="#A9BC9F" strokeWidth="2.2" fill="none" transform="rotate(-90 56 56)" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: d(0.3), duration: d(0.7), ease: EASE }} />
              </svg>
              <Signature size={36} className="text-[#5E7158]" />
            </motion.span>
          </div>
          <motion.p className="serif mt-7 text-[38px] leading-none" initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(0.5), duration: 0.6, ease: EASE }}>Pact besiegelt</motion.p>
          <motion.p className="mt-2.5 text-[15px] text-[#3D4148]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.65) }}>{sc.sub}</motion.p>
          {sc.who && <motion.p className="mt-1 text-[12.5px] text-[#686C72]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.75) }}>Startet, sobald {sc.who} gegenzeichnet</motion.p>}
        </motion.div>
      )}
      {sc && sc.type === 'puls' && (
        <motion.div key={sc.k} role="status" aria-live="polite" onClick={close} className="pointer-events-auto absolute inset-0 z-[130] flex flex-col items-center justify-center overflow-hidden px-8 text-center" style={glass}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          <div className="relative flex h-[120px] w-[120px] items-center justify-center">
            {!reduce && [0, 0.2, 0.4].map((dl, i) => (
              <motion.span key={dl} aria-hidden className="absolute inset-0 rounded-full" style={{ border: `2px solid ${i === 1 ? '#C9A962' : '#8FA486'}` }}
                initial={{ scale: 0.4, opacity: 0.9 }} animate={{ scale: 3.2, opacity: 0 }} transition={{ delay: dl, duration: 1.2, ease: [0.2, 0.7, 0.3, 1] }} />
            ))}
            <motion.span className="relative flex h-[84px] w-[84px] items-center justify-center rounded-full text-[#161618]" style={{ background: 'radial-gradient(circle at 35% 30%, #EADFC8, #C9A962 58%, #8FA486)' }}
              initial={{ scale: reduce ? 1 : 0.5 }} animate={{ scale: reduce ? 1 : [0.5, 1.12, 1] }} transition={{ duration: 0.55, ease: EASE }}><Zap size={34} /></motion.span>
          </div>
          <motion.p className="serif mt-8 text-[34px] leading-[1.08]" initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(0.35), duration: 0.5, ease: EASE }}>Direkter Puls gesendet</motion.p>
          <motion.p className="tnum mt-2 text-[15px] text-[#3D4148]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.5) }}>{sc.price} XP eingesetzt · Du stehst ganz oben{sc.name ? ` bei ${sc.name}` : ''}</motion.p>
        </motion.div>
      )}
      {sc && sc.type === 'gate' && (
        <motion.div key={sc.k} role={sc.ok ? 'status' : 'alertdialog'} aria-live="assertive" aria-label={sc.ok ? 'Zutritt gewährt' : 'Kein Zutritt'} onClick={close}
          className="pointer-events-auto absolute inset-0 z-[130] flex flex-col items-center justify-center px-8 text-center" style={glass}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          <GateBarrier ok={sc.ok} reduce={reduce} />
          <motion.p className={`mt-6 text-[12px] font-semibold uppercase tracking-[0.14em] ${sc.ok ? 'text-[#5E7158]' : 'text-[#686C72]'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.3) }}>Türsteher · {sc.club}</motion.p>
          <motion.p className={`serif mt-2 leading-[1.08] ${sc.ok && !sc.vip ? 'text-[38px]' : sc.vip ? 'text-[32px]' : 'text-[28px]'}`} initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(sc.ok ? 0.6 : 0.45), duration: 0.6, ease: EASE }}>{sc.vip ? 'VIP-Probezeit aktiv' : sc.ok ? 'Zutritt gewährt' : sc.line}</motion.p>
          <motion.p className="mt-2 text-[15px] text-[#3D4148]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.7) }}>{sc.vip ? `48h · ${sc.gtype === 'km' ? 'Hol dir die fehlenden km' : 'Erfüll das Ziel in der Zeit'}` : sc.ok ? (sc.ask ? 'Deine Anfrage geht jetzt an den Club' : 'Willkommen im Club') : sc.meta}</motion.p>
          {!sc.ok && (
            <motion.div className="mt-5 w-full max-w-[290px]" onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, y: reduce ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(0.8), duration: 0.5, ease: EASE }}>
              <div className="h-[8px] overflow-hidden rounded-full bg-[rgba(24,26,29,.08)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamp(num0(sc.progress), 0, 1) * 100)}>
                <motion.div className="h-full origin-left rounded-full bg-[#5E7158]" initial={{ scaleX: reduce ? clamp(num0(sc.progress), 0, 1) : 0 }} animate={{ scaleX: clamp(num0(sc.progress), 0, 1) }} transition={{ delay: d(0.95), duration: d(0.8), ease: EASE }} />
              </div>
              <p className="tnum mt-1.5 text-right text-[12px] text-[#686C72]">{Math.round(clamp(num0(sc.progress), 0, 1) * 100)} % geschafft</p>
              <Press onClick={() => { close(); setTimeout(openLive, reduce ? 0 : 380); }} className="ink mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold"><Play size={16} /> Jetzt erlaufen</Press>
              {VIP_ON && sc.clubId && (
                <>
                  <Press onClick={vipGo} disabled={xp < VIP_COST} className="tnum mt-2 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#EADFC8] px-4 text-[#4F3D1C] disabled:opacity-50"><Ticket size={16} /><span className="text-left leading-tight"><span className="block text-[14px] font-semibold">Mit {VIP_COST} XP VIP-Einlass</span><span className="block text-[11.5px] opacity-80">48h Probezeit</span></span></Press>
                  {xp < VIP_COST && <p className="tnum mt-1 text-[12px] text-[#686C72]">Noch {VIP_COST - xp} XP nötig</p>}
                </>
              )}
              <button type="button" onClick={close} className="tap mt-1 h-[40px] w-full text-[13.5px] font-semibold text-[#5E6168]">Später</button>
            </motion.div>
          )}
        </motion.div>
      )}
      {sc && sc.type === 'glow' && (
        <motion.div key={sc.k} role="status" aria-live="polite" onClick={close} className="pointer-events-auto absolute inset-0 z-[130] flex flex-col items-center justify-center overflow-hidden px-8 text-center" style={{ background: 'rgba(251,249,244,.72)' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.4 } }}>
          <motion.span aria-hidden className="absolute inset-x-0 -bottom-[20%] h-[140%]" style={{ background: 'linear-gradient(to top, rgba(211,220,203,.98) 0%, rgba(233,228,218,.9) 45%, rgba(251,249,244,0) 100%)' }}
            initial={reduce ? false : { y: '70%' }} animate={{ y: '0%' }} transition={{ duration: 1.4, ease: EASE }} />
          <motion.div className="relative" initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.7, ease: EASE }}>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/60 text-[#5E7158]"><Zap size={24} /></span>
            <p className="mt-5 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#5E7158]">Afterglow aktiv</p>
            <p className="tnum serif mt-1 text-[64px] leading-none text-[#161618]">{sc.clock}</p>
            <p className="mt-3 text-[15px] text-[#3D4148]">Du steigst im Sweat-Rank nach oben</p>
          </motion.div>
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
    <div className="border-t hair bg-[rgba(252,251,248,.92)] px-3 pt-2">
      <AnimatePresence initial={false}>
        {tray && (
          <motion.div key="tray" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.28, ease: EASE }} className="noscroll -mx-3 mb-2 flex gap-2.5 overflow-x-auto px-3 pb-1">
            {!ideas.length && <p className="px-1 py-3 text-[13.5px] text-[#686C72]">Alle Vorschläge sind schon in deinem Kalender.</p>}
            {ideas.map((s) => {
              const S = SPORTS[s.sport] || SPORTS.run; const d = new Date(s.start);
              return (
                <Press key={s.title + s.start} scale={0.97} onClick={() => { proposeSession(id, s); setTray(false); }} className="card flex w-[210px] shrink-0 flex-col rounded-[20px] p-3 text-left">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#686C72]"><S.icon size={12} /> Session vorschlagen</span>
                  <span className="mt-1 text-[15px] font-semibold tracking-[-0.01em]">{WDL[d.getDay()]} · {timeStr(d)}</span>
                  <span className="truncate text-[13px] text-[#5E6168]">{s.title}</span>
                </Press>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex items-end gap-2">
        <motion.button type="button" onClick={() => setTray((t) => !t)} aria-expanded={tray} aria-label="Session vorschlagen" animate={{ rotate: tray ? 45 : 0 }} transition={spring}
          className="mb-[3px] flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[rgba(24,26,29,.07)] text-[#161618]">
          <Plus size={20} />
        </motion.button>
        <div className="flex min-h-[44px] flex-1 items-end rounded-[22px] border border-[rgba(24,26,29,.1)] bg-white pl-3.5 pr-1 transition-colors focus-within:border-[rgba(24,26,29,.32)]">
          <textarea ref={ta} value={text} rows={1} onChange={(e) => setText(e.target.value.slice(0, 600))} placeholder={`Nachricht an ${p.name}`} aria-label="Nachricht"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            className="max-h-[110px] flex-1 resize-none bg-transparent py-[11px] text-[16px] leading-[1.3] outline-none" />
          <Press scale={0.88} onClick={send} disabled={!text.trim()} aria-label="Senden"
            className={`mb-[4px] flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full transition-colors ${text.trim() ? 'bg-[#161618] text-white' : 'bg-[rgba(24,26,29,.08)] text-[#686C72]'}`}>
            <ArrowUp size={18} className="bold" />
          </Press>
        </div>
      </div>
    </div>
  );
}

function MessagesSheet({ open, chatId, propose = false, pact = false, draft = '', onClose, onChat }) {
  const { data, profile, setTab, markRead, openFriends, openUserActions, friendReqs, pulse } = useApp();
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
            <p className="flex items-center gap-1.5 truncate text-[16px] font-semibold">{p.name}<StreakBadge id={p.id} /></p>
            {pulse.streaks[p.id] && !pulse.streaks[p.id].lit && isWeekend()
              ? <p className="truncate text-[12px] text-[#8A5A1F]">Noch diese Woche aktiv werden, um eure 🔥-Flamme zu halten</p>
              : <p className="flex items-center gap-1 truncate text-[12px] text-[#686C72]">{p.online ? <><LiveDot size={6} still /> Aktiv</> : p.dist != null ? `${fmtDist(p.dist)} entfernt` : p.username ? `@${p.username}` : p.city}</p>}
          </div>
          <IconBtn label={`Optionen für ${p.name}`} onClick={() => openUserActions(p)} size={34} tone="soft"><Ellipsis size={18} /></IconBtn>
          <IconBtn label="Schließen" onClick={onClose} size={34} tone="soft"><X size={17} /></IconBtn>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-4 pb-2">
          <h2 className="flex-1 text-[26px] font-bold tracking-[-0.03em]">Nachrichten</h2>
          <IconBtn label={friendReqs ? `Freunde finden · ${friendReqs} neue Anfragen` : 'Freunde finden'} onClick={() => openFriends()} size={34} tone="soft" className="relative">
            <UserPlus size={17} />
            {friendReqs > 0 && <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-[#0A84FF] px-1 text-[9.5px] font-bold text-white">{friendReqs}</span>}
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
                <p className="px-4 pb-2 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">{dating ? 'Matches' : 'Trainingspartner'}{hasFriends ? ' & Freund:innen' : ''}</p>
                <MatchBar ids={ids} onOpen={onChat} />
                <div className="mt-3 px-2">
                  {ids.map((cid) => {
                    const q = byId(cid); const m = lastMsg(data.chats[cid]); const un = isUnread(data, cid);
                    return (
                      <button key={cid} type="button" onClick={() => onChat(cid)} className="tap flex w-full items-center gap-3 rounded-[20px] px-2 py-2.5 text-left">
                        <Avatar src={q.photos[0]} name={q.name} size={52} />
                        <div className="min-w-0 flex-1 border-b hair pb-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className={`truncate text-[16px] ${un ? 'font-bold' : 'font-semibold'}`}>{q.name}</span>
                            <span className="shrink-0 text-[12px] text-[#686C72]">{chatTime(m ? m.ts : chatSince(data, cid))}</span>
                          </div>
                          <p className={`mt-0.5 line-clamp-2 text-[13.5px] leading-snug ${un ? 'font-medium text-[#161618]' : 'text-[#686C72]'}`}>{msgPreview(m, q.name)}</p>
                        </div>
                        {un && <span className="h-[10px] w-[10px] shrink-0 rounded-full bg-[#0A84FF]" aria-label="Ungelesen" />}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="mx-4 mt-6 flex flex-col items-center rounded-[28px] px-6 py-10 text-center card">
                <ChatGlyph size={34} className="text-[#8E9298]" />
                <p className="serif mt-3 text-[28px] leading-[1.05]">Noch keine Matches.</p>
                <p className="mt-2 text-[14px] text-[#6C7178]">Sobald jemand deinen Rhythmus teilt, könnt ihr hier schreiben und Sessions planen.</p>
                <Press onClick={() => { onClose(); setTab('matches'); }} className="ink mt-5 flex h-[46px] items-center gap-2 rounded-full px-5 text-[14.5px] font-semibold"><MetroIcon size={17} /> Profile entdecken</Press>
                <Press onClick={() => openFriends()} className="card mt-2.5 flex h-[44px] items-center gap-2 rounded-full px-5 text-[14px] font-semibold"><UserPlus size={16} /> Freunde per @Name finden</Press>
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
const mmss = (ms) => { const v = Math.max(0, num0(ms)); return `${Math.floor(v / 60000)}:${String(Math.floor(v / 1000) % 60).padStart(2, '0')}`; };

/** Sweat-Rank: echte Aktivität (48 h) + Athlete-Index + Pace-Match. Kein Pay-to-Win, kein Boost-Kauf. */
function sweatOf(p, c, now = Date.now()) {
  const at = num0(p.activeAt); const age = at > 0 ? now - at : Infinity;
  const live = age >= 0 && age < 30 * 60000; const fresh = age >= 0 && age < 48 * 3600000;
  const km = Math.max(0, p.weekKm != null ? num0(p.weekKm) : num0(parseFloat(String(p.weekly || '').replace(',', '.'))));
  const tier = TIER_IDS.includes(p.tier) ? p.tier : null;
  const score = (live ? 15 : 0) + (fresh ? (km > 0 ? 35 : 10) : 0) + Math.min(20, km) + (tier ? tierRank(tier) * 4 : 0) + num0(c) * 0.3;
  return { score: Number.isFinite(score) ? score : 0, live, fresh, km, tier };
}
function SweatRow({ p, me, now }) {
  const c = compat(me, p).score; const s = sweatOf(p, c, now);
  const T = s.tier && INDEX_TIERS.find((t) => t.id === s.tier);
  const chip = 'flex h-[30px] shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold';
  return (
    <div className="mb-4 flex max-h-[30px] flex-wrap gap-1.5 overflow-hidden" aria-label="Sweat-Rank">
      {s.live && <span className={`${chip} bg-[#D3DCCB] text-[#5E7158]`}><Zap size={13} /> Live-Energie</span>}
      {s.fresh && !s.live && <span className={`${chip} bg-[#D3DCCB] text-[#5E7158]`}>Aktiv in 48 h</span>}
      {s.km > 0 && <span className={`${chip} tnum bg-[#F3F1EC] text-[#5E6168]`}>{de(s.km)} km/W</span>}
      {T && <span className={`${chip} bg-[#F3F1EC] text-[#5E6168]`}>{T.name.charAt(0)}{T.name.slice(1).toLowerCase()}</span>}
      <span className={`${chip} tnum bg-[#F3F1EC] text-[#5E6168]`}>{num0(c)} % Match</span>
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
      className="chrome rim absolute bottom-3.5 right-3.5 z-[2] flex h-[46px] w-[46px] items-center justify-center rounded-full text-[#161618]">
      <Heart size={20} />
    </Press>
  );
}
function PromptCard({ p, onLike }) {
  return (
    <div className="card rim relative rounded-[28px] px-5 pb-6 pt-5">
      <p className="pr-12 text-[13.5px] font-medium text-[#686C72]">{p.q}</p>
      <p className="serif mt-2 pr-10 text-[29px] leading-[1.08]">{p.a}</p>
      {onLike && <LikeButton onClick={onLike} label="Diesen Prompt liken" />}
    </div>
  );
}
/** fit: Höhe aus dem Größen-Container (Matches-Scroller), damit das Titelbild nie unter den Aktionsbuttons endet */
function PhotoBlock({ id, onLike, children, tall = false, fit = false, pos = '50% 30%', name }) {
  return (
    <div className={`relative overflow-hidden rounded-[30px] bg-[#E6E2DA] shadow-[0_18px_36px_-24px_rgba(24,26,29,.5)] ${fit ? '' : tall ? 'aspect-[4/5]' : 'aspect-[5/6]'}`}
      style={fit ? { height: 'min(125cqw, max(300px, calc(100cqh - 46px)))' } : undefined}>
      {id ? <Photo id={id} className="absolute inset-0" pos={pos} /> : (
        <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'linear-gradient(150deg,#EFE6D6,#D9DFD2)' }}><span className="serif text-[96px] text-[#5E6168]/70">{initials(name)}</span></div>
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
      {!preview && <FxBoundary><VibeVeil id={String(p.id)} /></FxBoundary>}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(24,26,29,0) 45%,rgba(24,26,29,.75) 100%)' }} />
      {c && <span className="absolute left-3.5 top-3.5 flex h-[30px] items-center gap-1.5 rounded-full bg-white/95 px-3 text-[12px] font-semibold shadow-[0_6px_16px_-8px_rgba(24,26,29,.5)]"><Activity size={13} /> {c.score} % Rhythmus-Match</span>}
      {onMore && <button type="button" onClick={onMore} aria-label={`Optionen für ${p.name}: melden oder blockieren`} className="glass-ph tap absolute right-3.5 top-3.5 z-[2] flex h-[32px] w-[32px] items-center justify-center rounded-full"><Ellipsis size={18} /></button>}
      <div className="glass-ph absolute bottom-3.5 left-3.5 right-[70px] rounded-[22px] px-3.5 py-3">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[24px] font-semibold leading-none tracking-[-0.02em]">{p.name}{p.age ? `, ${p.age}` : ''}</span>
          
        </div>
        <p className="mt-1 truncate text-[13px] text-white/80">{p.label}{p.dist != null ? ` · ${fmtDist(p.dist)} entfernt` : p.city ? ` · ${p.city}` : ''}</p>
        {c && <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium"><Activity size={12} className="shrink-0" /><span className="truncate">{sharedLine(me, p)}</span></p>}
      </div>
    </PhotoBlock>,
  ];
  if (prompts[0]) blocks.push(<PromptCard key="p0" p={prompts[0]} onLike={like({ kind: 'prompt', p: prompts[0] })} />);
  blocks.push(
    <div key="st" className="card rim rounded-[26px] px-4 py-3.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#5E6168]"><Activity size={14} /> {p.watch === null ? 'Selbst angegeben' : 'Aus Apple Health gelesen'}</span>
        <span className="text-[11.5px] text-[#686C72]">letzte 4 Wochen</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[['Woche', p.weekly], ['Ø-Pace', `${paceStr(p.pace)} /km`], ['Ziel', p.goal]].map(([k, v]) => (
          <div key={k} className="min-w-0"><span className="block text-[11px] text-[#686C72]">{k}</span><span className="tnum block text-[14px] font-semibold leading-tight [overflow-wrap:anywhere]">{v}</span></div>
        ))}
      </div>
      {c && <FxBoundary><ResonanceOrb mine={num0(me.pace)} theirs={num0(p.pace)} score={c.score} name={firstName(p.name) || p.name} /></FxBoundary>}
    </div>,
  );
  if (p.photos[1]) blocks.push(<PhotoBlock key="ph1" id={p.photos[1]} onLike={like({ kind: 'photo', id: p.photos[1] })} />);
  if (prompts[1]) blocks.push(<PromptCard key="p1" p={prompts[1]} onLike={like({ kind: 'prompt', p: prompts[1] })} />);
  blocks.push(
    <div key="b" className="flex flex-wrap gap-2 px-1">
      {p.basics.map(([I, t]) => <span key={t} className="card flex h-[34px] items-center gap-1.5 rounded-full px-3 text-[13px] text-[#3D4148]"><I size={14} /> {t}</span>)}
      {p.sports.map((s) => (
        <span key={s} className={`flex h-[34px] items-center gap-1.5 rounded-full px-3 text-[13px] ${shared.includes(s) && !preview ? 'ink font-semibold' : 'card text-[#3D4148]'}`}>{shared.includes(s) && !preview && <Sparkles size={12} />}{SPORTS[s].label}</span>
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
        <form className="px-4" onSubmit={(e) => { e.preventDefault(); const tk = e.currentTarget.querySelector('.card, .relative'); splitGlass(tk, text.trim() || (c.kind === 'prompt' ? c.p.a : (dating ? 'Like' : 'Anfrage'))); onSend(text.trim()); }}>
          {c.kind === 'prompt' ? (
            <div className="card rounded-[22px] px-4 py-3.5"><p className="text-[12px] text-[#686C72]">{c.p.q}</p><p className="serif mt-1 text-[22px] leading-[1.1]">{c.p.a}</p></div>
          ) : (
            <div className="relative h-[150px] overflow-hidden rounded-[22px] bg-[#E6E2DA]"><Photo id={c.id} className="absolute inset-0" pos="50% 30%" /></div>
          )}
          <div className="noscroll -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
            {(c.kind === 'prompt' ? ['Erzähl mir mehr!', 'Klingt nach meinem Sonntag.', 'Wann ist der nächste Lauf?'] : ['Wo ist das?', 'Starkes Bild!', 'Lust auf eine Session?']).map((q) => <Chip key={q} small onClick={() => setText(q)}>{q}</Chip>)}
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 300))} rows={2} aria-label="Kommentar" placeholder="Kommentar hinzufügen (optional)" className="field mt-3" />
          <Press type="submit" className="ink mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">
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
      right={<button type="button" onClick={() => setData((d) => ({ ...d, filters: null }))} className="tap px-2 text-[14px] font-semibold text-[#0A84FF]">Zurücksetzen</button>}>
      <div className="flex flex-col gap-3 px-4">
        <div className="card rounded-[22px] p-4">
          <div className="flex items-baseline justify-between"><span className="text-[13px] font-semibold text-[#686C72]">Umkreis</span><span className="tnum text-[17px] font-semibold">{f.radius} km</span></div>
          <Slider value={f.radius} min={1} max={25} step={1} onChange={(v) => set({ radius: v })} label="Umkreis" valueText={`${f.radius} Kilometer`} />
        </div>
        <div className="card rounded-[22px] p-4">
          <p className="mb-2.5 text-[13px] font-semibold text-[#686C72]">Sportart</p>
          <div className="flex flex-wrap gap-2">
            <Chip small active={f.sport === 'all'} onClick={() => set({ sport: 'all' })}>Alle</Chip>
            {SPORT_KEYS.map((k) => <Chip key={k} small active={f.sport === k} icon={SPORTS[k].icon} onClick={() => set({ sport: k })}>{SPORTS[k].short}</Chip>)}
          </div>
        </div>
        <div className="card rounded-[22px] p-4">
          <div className="flex items-baseline justify-between"><span className="text-[13px] font-semibold text-[#686C72]">Pace</span><span className="tnum text-[17px] font-semibold">{paceStr(f.pace[0])} – {paceStr(f.pace[1])} /km</span></div>
          <RangeSlider lo={f.pace[0]} hi={f.pace[1]} min={210} max={480} step={5} label="Pace" fmt={(v) => `${paceStr(v)} pro Kilometer`} onChange={(v) => set({ pace: v })} />
          <div className="flex justify-between text-[11.5px] text-[#686C72]"><span>3:30</span><span>8:00</span></div>
        </div>
        <Press onClick={onClose} className="ink mt-1 flex h-[52px] w-full items-center justify-center rounded-full text-[16px] font-semibold">{total ? `${Math.min(4, total)} Profile für heute zeigen` : 'Fertig'}</Press>
      </div>
    </Sheet>
  );
}

/** Match-Moment: zwei geneigte Porträtkarten im weißen Glasrahmen, verbunden durch eine feine Rhythmus-Welle. */
function MatchCard({ src, name, side }) {
  const reduce = useReducedMotion();
  return (
    <motion.span className="relative block rounded-[28px] bg-white/80 p-[5px] shadow-[0_30px_50px_-24px_rgba(24,26,29,.55),0_2px_8px_rgba(24,26,29,.08)] ring-1 ring-white backdrop-blur-md"
      initial={{ x: side * 130, opacity: 0, rotate: side * 12 }} animate={{ x: 0, opacity: 1, rotate: side * 6 }} transition={reduce ? { duration: 0 } : { duration: 0.95, ease: EASE, delay: 0.1 }}>
      <span className="relative block h-[172px] w-[126px] overflow-hidden rounded-[23px] bg-[#E6E2DA]">
        {src ? <Photo id={src} className="absolute inset-0" pos="50% 30%" eager /> : (
          <span className="absolute inset-0 flex items-center justify-center" style={{ background: 'linear-gradient(150deg,#EFE6D6,#D9DFD2)' }}><span className="serif text-[52px] text-[#5E6168]/70">{initials(name)}</span></span>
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
  const icon = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3F1EC] text-[#161618]';
  return createPortal(
    <AnimatePresence>
      {p && (
        <motion.div key="mo" role="dialog" aria-modal="true" aria-label="Rhythmus-Match" className="ambient pointer-events-auto absolute inset-0 z-[90] flex flex-col items-center justify-center overflow-y-auto px-7 text-center"
          style={{ paddingTop: 'var(--top)', paddingBottom: 'calc(var(--bot) + 8px)' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          <motion.span aria-hidden className="pointer-events-none absolute left-1/2 top-[30%] -ml-[170px] -mt-[170px] h-[340px] w-[340px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(169,188,159,.5), rgba(211,220,203,0) 66%)' }}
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
          <motion.p className="tnum mt-8 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#5E7158]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.15) }}>{c.score} % · {sharedLine(profile, p)}</motion.p>
          <motion.h3 className="serif mt-2 text-[42px] leading-none" initial={{ opacity: 0, y: reduce ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(1.2), duration: 0.7, ease: EASE }}>Rhythmus-Match.</motion.h3>
          <motion.p className="mt-2.5 text-[14.5px] leading-snug text-[#3D4148]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.35) }}>Du und {firstName(p.name) || p.name} habt euch gegenseitig ausgewählt.</motion.p>
          <motion.div className="mt-6 flex w-full flex-col gap-2" initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(1.8), duration: 0.5, ease: EASE }}>
            <div className="card flex items-center gap-2 rounded-[22px] p-3">
              <Press scale={0.97} onClick={() => onAction('sunday_run', drink)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className={icon}>{drink === 'matcha' ? <Leaf size={18} /> : <Coffee size={18} />}</span>
                <span className="min-w-0 truncate text-[14.5px] font-semibold">Sunday Run + {DRINKS[drink].label}</span>
              </Press>
              <DrinkToggle value={drink} onChange={setDrink} text="Für den Sunday Run" />
            </div>
            {[[Sparkles, '7-Tage-Duo-Pact starten', 'duo_pact'], [Swords, 'Revier-Duell herausfordern', 'revier_duel']].map(([I, t, k]) => (
              <Press key={k} scale={0.97} onClick={() => onAction(k)} className="card flex items-center gap-3 rounded-[22px] p-3 text-left">
                <span className={icon}><I size={18} /></span>
                <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">{t}</span>
                <ArrowRight size={16} className="shrink-0 text-[#8E9298]" />
              </Press>
            ))}
            <button type="button" onClick={onClose} className="tap mt-1 h-[42px] w-full text-center text-[14px] font-semibold text-[#5E6168]">Weiter entdecken</button>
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
          <p className="serif mt-6 text-[33px] leading-[1.05]">Dein Rhythmus für heute ist komplett.</p>
          <p className="mt-3 text-[14.5px] leading-relaxed text-[#6C7178]">Neue Profile um 08:00 Uhr – kuratiert nach Pace, Zielen und Sportarten.</p>
          <div className="mt-6 flex items-end gap-1.5" aria-label={`Noch ${h} Stunden, ${m} Minuten`}>
            {[[h, 'Std.'], [m, 'Min.'], [s, 'Sek.']].map(([v, l], i) => (
              <React.Fragment key={l}>
                {i > 0 && <span className="pb-6 text-[26px] font-light text-[#686C72]">:</span>}
                <span className="flex flex-col items-center"><span className="tnum flex h-[58px] w-[62px] items-center justify-center rounded-[18px] bg-[#F3F1EC] text-[30px] font-semibold tracking-[-0.02em]">{pad2(v)}</span><span className="mt-1.5 text-[11px] font-medium text-[#686C72]">{l}</span></span>
              </React.Fragment>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="serif mt-6 text-[33px] leading-[1.05]">{CLOUD ? 'Noch niemand in deinem Rhythmus.' : 'Keine Profile für diese Filter.'}</p>
          <p className="mt-3 text-[14.5px] leading-relaxed text-[#6C7178]">{CLOUD ? 'Erweitere Umkreis oder Pace-Bereich – oder lade Freund:innen per @Name ein. Neue Profile erscheinen hier automatisch.' : `Erweitere Umkreis oder Pace-Bereich – ${APP_NAME} kuratiert dann sofort neu.`}</p>
          <Press onClick={onFilters} className="ink mt-6 flex h-[46px] items-center gap-2 rounded-full px-5 text-[14.5px] font-semibold"><SlidersHorizontal size={16} /> Filter anpassen</Press>
          {CLOUD && onFriends && <Press onClick={() => onFriends()} className="card mt-2.5 flex h-[44px] items-center gap-2 rounded-full px-5 text-[14px] font-semibold"><UserPlus size={16} /> Freunde finden</Press>}
        </>
      )}
    </motion.div>
  );
}

/* ── Scout-XP: ein lokales Wallet. Verdient (abgeleitet): Training, Tages-Puls, Pact-Tipps · Ausgaben & Gewinne: Ledger in localStorage ── */
const XP_KEY = (uid) => `cadence.v2.xp.${uid || 'local'}`;
const XP_TIPS = (uid) => `cadence.v2.xptips.${uid || 'local'}`;
const XP_SNAP = (uid) => `cadence.v2.xpsnap.${uid || 'local'}`;
const VIP_COST = 120;
const PULS_ON = false; // Nachfrage-Puls pausiert (Quiet Luxury)
const VIP_ON = false; // Türsteher-VIP pausiert: Zutritt nur erlaufen
const XP_START = 100; // faires Startguthaben
const XpBus = (() => { const l = new Set(); let v = 0; return { ping: () => { v += 1; l.forEach((f) => f(v)); }, on: (f) => { l.add(f); return () => { l.delete(f); }; } }; })();
const lsJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
const xpLedger = (uid) => { const v = lsJson(XP_KEY(uid), []); return Array.isArray(v) ? v.filter((e) => e && typeof e.k === 'string' && Number.isFinite(e.amt)) : []; };
const xpOfAct = (a) => (a && a.source !== 'manual' && (num0(a.min) >= 10 || num0(a.km) >= 1) ? Math.min(30, 10 + Math.round(num0(a.km))) : 0);
const setTipCount = (uid, n) => { try { localStorage.setItem(XP_TIPS(uid), String(Math.max(0, Math.floor(num0(n))))); } catch { /* privater Modus */ } XpBus.ping(); };
function xpBalance(uid, acts, led = xpLedger(uid)) {
  const earned = XP_START + (acts || []).reduce((s, a) => s + xpOfAct(a), 0) + readRest(uid).length * 15 + Math.max(0, Math.floor(num0(lsJson(XP_TIPS(uid), 0)))) * 10;
  const v = earned + led.reduce((s, e) => s + e.amt, 0);
  return Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
}
const xpAdd = (uid, e) => { const l = [...xpLedger(uid), { ...e, at: Date.now() }].slice(-2000); try { localStorage.setItem(XP_KEY(uid), JSON.stringify(l)); } catch { return false; } XpBus.ping(); return true; };
const vipUntil = (led, cid) => led.reduce((m, e) => (e.k === 'vip' && e.club === cid && num0(e.until) > m ? num0(e.until) : m), 0);
function useXp() {
  const { uid, data } = useApp(); const acts = data && data.activities;
  const [v, setV] = useState(0);
  useEffect(() => XpBus.on(setV), []);
  const led = useMemo(() => xpLedger(uid), [uid, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const xp = useMemo(() => xpBalance(uid, acts, led), [uid, acts, led]);
  const spend = useCallback((amt, e) => (xpBalance(uid, acts) >= amt ? xpAdd(uid, { ...e, amt: -amt }) : false), [uid, acts]);
  return { xp, led, spend };
}
/* Wetten auflösen ohne Server-Ergebnis: Schnappschuss bei jedem Laden. „Zieht durch“ gewinnt, sobald das Ziel sichtbar erreicht ist;
   nach Ablauf zählt nur ein Schnappschuss aus den letzten 2 Std. – sonst gibt es den Einsatz zurück. */
function settleStakes(uid, list, now = Date.now()) {
  const led = xpLedger(uid); const closed = new Set(led.filter((e) => e.k === 'settle').map((e) => e.key));
  const open = led.filter((e) => e.k === 'stake' && !closed.has(e.key)); if (!open.length) return;
  const snaps = lsJson(XP_SNAP(uid), {}) || {};
  list.forEach((s) => { if (open.some((e) => e.key === s.key)) snaps[s.key] = { at: now, have: num0(s.done[s.type]), target: num0(s.target) }; });
  open.forEach((e) => {
    const sn = snaps[e.key]; const reached = !!sn && sn.target > 0 && sn.have >= sn.target; const ends = num0(e.ends);
    let res = null;
    if (e.vote === 'pass' && reached) res = 'win';
    else if (now > ends) res = sn && sn.at >= ends - 2 * 3600000 ? ((reached ? 'pass' : 'fail') === e.vote ? 'win' : 'lost') : 'refund';
    if (!res) return;
    xpAdd(uid, { k: 'settle', key: e.key, res, amt: res === 'win' ? num0(e.win) : res === 'refund' ? Math.abs(e.amt) : 0 });
    delete snaps[e.key];
  });
  try { localStorage.setItem(XP_SNAP(uid), JSON.stringify(snaps)); } catch { /* privater Modus */ }
}
function XpChip({ className = '', onInfo }) {
  const { xp } = useXp(); const reduce = useReducedMotion();
  const mv = useMotionValue(xp); const txt = useTransform(mv, (x) => String(Math.max(0, Math.round(num0(x)))));
  const prev = useRef(xp); const born = useRef(Date.now()); const [delta, setDelta] = useState(null);
  useEffect(() => {
    const d = xp - prev.current; prev.current = xp;
    if (!d) return undefined;
    if (Date.now() - born.current > 1500) setDelta({ d, k: Date.now() });
    if (reduce) { mv.set(xp); return undefined; }
    const c = animate(mv, xp, { duration: Math.min(1.2, 0.45 + Math.abs(d) / 250), ease: EASE });
    return () => c.stop();
  }, [xp, reduce, mv]);
  return (
    <span role="status" aria-label={`${xp} Scout-XP`} className={`tnum relative inline-flex h-[30px] shrink-0 items-center gap-1 rounded-full bg-[#D3DCCB] px-3 text-[12.5px] font-semibold text-[#3F5239] ${className}`}>
      <Zap size={13} aria-hidden /><motion.span aria-hidden>{txt}</motion.span><span aria-hidden>XP</span>{onInfo && <Info size={12} aria-hidden className="ml-0.5 opacity-70" />}
      {onInfo && <button type="button" onClick={onInfo} aria-label="Was sind Scout-XP?" className="absolute inset-0 rounded-full" />}
      <AnimatePresence>
        {delta && (
          <motion.span key={delta.k} aria-hidden className={`pointer-events-none absolute -top-1 right-2 text-[12.5px] font-bold ${delta.d > 0 ? 'text-[#5E7158]' : 'text-[#874A2E]'}`}
            initial={{ y: 0, opacity: 0 }} animate={{ y: reduce ? 0 : -26, opacity: [0, 1, 0] }} transition={{ duration: 1.2, ease: EASE }} onAnimationComplete={() => setDelta(null)}>
            {delta.d > 0 ? `+${delta.d}` : `−${Math.abs(delta.d)}`}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
/* Nachfrage-Puls: Preis aus Aktivität, Rang & Live-Energie (Sweat-Rank) – bewusst NICHT aus Likes */
const PULS_TIERS = [
  { id: 'normal', lo: 0, hi: 35, min: 50, max: 70, name: 'Normale Nachfrage', label: 'Normal', bg: '#F3F1EC', fg: '#3D4148' },
  { id: 'gefragt', lo: 35, hi: 60, min: 100, max: 140, name: 'Gefragt', label: '↗ Gefragt', bg: '#D3DCCB', fg: '#3F5239' },
  { id: 'hoch', lo: 60, hi: 85, min: 160, max: 210, name: 'Hohe Nachfrage', label: '⚡ Hohe Nachfrage', bg: '#EADFC8', fg: '#5A4520' },
  { id: 'top', lo: 85, hi: 120, min: 240, max: 300, name: 'Extrem gefragt', label: '✦ Extrem gefragt', bg: '#161618', fg: '#E3CC94' },
];
function pulsPrice(p, c, now = Date.now()) {
  const s = sweatOf(p, c, now);
  const T = [...PULS_TIERS].reverse().find((t) => s.score >= t.lo) || PULS_TIERS[0];
  const f = clamp((s.score - T.lo) / (T.hi - T.lo), 0, 1);
  const raw = Math.round((T.min + f * (T.max - T.min)) / 5) * 5;
  const price = Number.isFinite(raw) ? raw : 50;
  const TN = s.tier && INDEX_TIERS.find((t) => t.id === s.tier);
  const parts = [s.live && 'Live-Energie', s.fresh && 'aktiv in 48 h', s.km > 0 && `${de(s.km)} km/Woche`, TN && `Rang ${TN.name.charAt(0)}${TN.name.slice(1).toLowerCase()}`, `${num0(c)} % Match`].filter(Boolean);
  return { price, T, parts };
}
function PulsBar({ p, me, now, liked, onSent, onLive, onTips }) {
  const { xp, spend } = useXp(); const reduce = useReducedMotion();
  const q = useMemo(() => pulsPrice(p, compat(me, p).score, now), [p, me, now]);
  const [hint, setHint] = useState(false); const [info, setInfo] = useState(false); const [hold, setHold] = useState(false);
  const t = useRef(0);
  useEffect(() => { setHint(false); setInfo(false); }, [p.id]);
  useEffect(() => () => clearTimeout(t.current), []);
  const sent = !!(liked && typeof liked.note === 'string' && liked.note.startsWith('⚡ Puls'));
  const enough = !sent && xp >= q.price; const miss = Math.max(0, q.price - xp);
  const short = () => { setInfo(false); setHint(true); Haptics.error(); };
  const fire = () => {
    if (!spend(q.price, { k: 'pulse', peer: p.id })) { short(); return; }
    Analytics.track(EV.XP_PULSE_SENT, { price: q.price, tier: q.T.id }); onSent(q);
  };
  const stop = () => { clearTimeout(t.current); setHold(false); };
  const down = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (sent) return;
    if (!enough) { short(); return; }
    setInfo(false); setHint(false); setHold(true); Haptics.micro(); clearTimeout(t.current);
    t.current = setTimeout(() => { setHold(false); fire(); }, 600);
  };
  const key = (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (sent) return; if (enough) fire(); else short(); };
  const openInfo = () => { const nx = !info; setHint(false); setInfo(nx); if (nx) Analytics.track(EV.XP_DEMAND_INFO_OPENED, { tier: q.T.id, price: q.price }); };
  return (
    <div className="pointer-events-none absolute inset-x-0 z-[50] flex flex-col items-center gap-2 px-5" style={{ bottom: 'calc(var(--bot) + 158px)' }}>
      <AnimatePresence>
        {(hint || info) && (
          <motion.div key={hint ? 'hint' : 'info'} role={hint ? 'alert' : 'dialog'} aria-label={hint ? 'Zu wenig XP' : `Warum genau ${q.price} XP?`}
            initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: EASE }}
            className="chrome rim pointer-events-auto w-full max-w-[360px] rounded-[22px] p-3.5 text-[13px] leading-snug text-[#3D4148]">
            {hint ? (
              <>
                <p><span className="font-semibold">{q.T.name} ({q.price} XP)</span> · Dir fehlen noch <span className="tnum font-semibold">{miss} XP</span> – lauf 1 Runde oder setz auf Pacts.</p>
                <div className="mt-2.5 flex items-center gap-2">
                  <Press onClick={() => { setHint(false); onLive(); }} className="ink flex h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold"><Play size={14} /> Live-GPS</Press>
                  <Press onClick={() => { setHint(false); onTips(); }} className="soft flex h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold"><Target size={14} /> Pact-Tipp</Press>
                  <button type="button" onClick={() => setHint(false)} aria-label="Schließen" className="tap ml-auto h-[36px] w-[36px] rounded-full text-[#8E9298]"><X size={15} className="mx-auto" /></button>
                </div>
              </>
            ) : (
              <>
                <p className="font-semibold">Warum genau {q.price} XP?</p>
                <dl className="tnum mt-1.5 space-y-0.5">
                  <div className="flex justify-between"><dt>Basis</dt><dd>50 XP</dd></div>
                  <div className="flex justify-between"><dt>Nachfrage & Aktivität</dt><dd>+{q.price - 50} XP</dd></div>
                  <div className="flex justify-between border-t border-[rgba(24,26,29,.1)] pt-1 font-semibold"><dt>{q.T.name}</dt><dd>= {q.price} XP</dd></div>
                </dl>
                <p className="mt-2 text-[12px] text-[#5E6168]">Aus {q.parts.join(' · ')}. Berechnet aus Aktivität, Rang und Live-Energie – nicht aus Likes. Gleiche Regel für alle.</p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="pointer-events-auto flex items-center gap-2">
        <button type="button" onPointerDown={down} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onKeyDown={key} onContextMenu={(e) => e.preventDefault()}
          aria-label={`Puls an ${p.name} für ${q.price} XP senden – gedrückt halten`} aria-disabled={!enough}
          className="relative flex h-[48px] select-none items-center gap-2 overflow-hidden rounded-full pl-4 pr-5 text-left shadow-[0_10px_24px_-14px_rgba(24,26,29,.5)]"
          style={{ background: q.T.bg, color: q.T.fg, opacity: enough ? 1 : 0.75, touchAction: 'none', WebkitTouchCallout: 'none' }}>
          <motion.span aria-hidden className="absolute inset-0 origin-left" style={{ background: q.T.id === 'top' ? 'rgba(227,204,148,.24)' : 'rgba(24,26,29,.1)' }}
            initial={false} animate={{ scaleX: hold ? 1 : 0 }} transition={{ duration: hold && !reduce ? 0.6 : 0.15, ease: 'linear' }} />
          <Zap size={17} className="relative" aria-hidden />
          <span className="relative leading-tight">
            <span className="tnum block text-[14.5px] font-semibold">Puls · {q.price} XP</span>
            <span className="block text-[11.5px] opacity-80">{sent ? 'Puls bereits gesendet' : enough ? `${q.T.label} · halten` : `${q.T.label} · noch ${miss} XP`}</span>
          </span>
        </button>
        <button type="button" onClick={openInfo} aria-expanded={info} aria-label={`Warum genau ${q.price} XP?`} className="chrome rim tap flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#5E6168]"><Info size={17} /></button>
      </div>
    </div>
  );
}
function FeedInfo({ stale, onClose }) {
  const reduce = useReducedMotion();
  return (
    <motion.div role="dialog" aria-label="So funktioniert der Feed" initial={{ opacity: 0, y: reduce ? 0 : -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: EASE }}
      className="card rim relative mt-3 rounded-[22px] p-4 pr-11 text-[13px] leading-snug text-[#3D4148]">
      <button type="button" onClick={onClose} aria-label="Schließen" className="tap absolute right-2 top-2 h-8 w-8 rounded-full text-[#8E9298]"><X size={15} className="mx-auto" /></button>
      <p className="flex items-center gap-1.5 font-semibold"><Footprints size={14} /> Kein Pay-to-Win</p>
      <p className="mt-0.5 text-[#5E6168]">{stale ? 'Dein letztes Training ist über 48 h her. ' : ''}Der Feed sortiert nach echter Bewegung. Geh 15 Min raus, um wieder nach oben zu steigen.</p>
      {PULS_ON && <p className="mt-3 flex items-center gap-1.5 font-semibold"><Zap size={14} /> Puls mit Scout-XP</p>}
      {PULS_ON && <p className="mt-0.5 text-[#5E6168]">Ein Puls setzt dich in den Anfragen nach oben – der Preis hängt von Aktivität & Rang des Profils ab, nicht von Likes.</p>}
      <p className="mt-3 flex items-center gap-1.5 font-semibold"><Heart size={14} /> Connect</p>
      <p className="mt-0.5 text-[#5E6168]">Ein Like pro Profil. Wenn ihr euch beide wollt, öffnet sich der Chat.</p>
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
  const doPuls = (p, q) => { Scenes.play({ type: 'puls', price: q.price, name: firstName(p.name) }); like(p, `⚡ Puls · ${q.price} XP`); after('like'); };
  const goTips = () => { setTab('community'); setTimeout(() => { const el = document.getElementById('pact-tipp'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 380); };
  return (
    <>
      <div ref={scroller} className="noscroll absolute inset-0 overflow-y-auto overscroll-contain px-4" style={{ containerType: 'size', paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 300px)' }}>
        {glow ? (
          <div role="status" className="mb-4 flex items-center gap-3 rounded-[24px] bg-[#D3DCCB] px-4 py-3 text-[#5E7158]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/55"><Zap size={17} /></span>
            <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug">Afterglow aktiv<span className="block text-[12px] opacity-80">Frisch vom Training – der beste Moment für ein Match</span></span>
            <span className="tnum shrink-0 text-[17px] font-bold tracking-[-0.02em]" aria-label={`Noch ${glowClock} Minuten`}>{glowClock}</span>
          </div>
        ) : null}
        <div className="flex items-end justify-between gap-3 px-1">
          <div className="min-w-0">
            <div className="mb-1.5 flex min-w-0 items-center gap-2 text-[13px] font-medium text-[#686C72]">
              <Press scale={0.95} onClick={toggleMode} aria-label={`Modus wechseln – aktuell ${dating ? 'Sport & Dating' : 'Nur Sport'}`} className="card rim flex h-[30px] shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold text-[#3D4148]">{dating ? 'Sport & Dating' : 'Nur Sport'} ⇄</Press>
              {!locked && <VibeSwitch />}
              {glow ? <span className="truncate font-semibold text-[#5E7158]">Live-Energie</span> : todays.length > 0 && !locked ? <span className="tnum truncate">{Math.min(idx + 1, todays.length)} von {todays.length}</span> : null}
            </div>
            <h1 className="truncate text-[34px] font-bold leading-[1.05] tracking-[-0.035em]">{dating ? 'Matches' : 'Trainingspartner'}</h1>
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
              className="chrome rim flex h-[108px] w-[108px] items-center justify-center rounded-full"><Heart size={44} className="fill-[#161618] text-[#161618]" /></motion.span>
          </motion.div>
        )}
      </AnimatePresence>
      {!current && !locked && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[49]" style={{ height: 'calc(var(--bot) + 96px)', background: 'linear-gradient(rgba(251,249,244,0), rgba(251,249,244,.96) 28px, #FBF9F4)' }} />}
      {current && !locked && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[49]" style={{ height: `calc(var(--bot) + ${PULS_ON ? 226 : 182}px)`, background: 'linear-gradient(rgba(251,249,244,0), rgba(251,249,244,.97) 30px, #FBF9F4 44px)' }} />}
      {current && !locked && (
        <div className="pointer-events-none absolute inset-x-0 z-[50] flex items-center justify-between px-6" style={{ bottom: 'calc(var(--bot) + 88px)' }}>
          <Press scale={0.88} onClick={() => doPass(current)} aria-label={`${current.name} überspringen`} className="card rim pointer-events-auto flex h-[60px] w-[60px] items-center justify-center rounded-full"><X size={24} /></Press>
          <Press scale={0.94} onClick={() => doLike(current)} className="ink pointer-events-auto flex h-[60px] items-center gap-2 rounded-full px-7 text-[15px] font-semibold tracking-[0.06em]">
            {dating ? <>CONNECT <Heart size={18} /></> : <>TRAINIEREN <MetroIcon size={18} /></>}
          </Press>
        </div>
      )}
      {PULS_ON && current && active && !locked && <PulsBar p={current} me={profile} now={now} liked={data.likes && data.likes[current.id]} onSent={(q) => doPuls(current, q)} onLive={openLive} onTips={goTips} />}
      <Sheet open={unlockOpen && locked} onClose={() => setUnlockOpen(false)} title="Matches freischalten" subtitle="1 Foto + 2 kurze Antworten">
        <div className="px-4 pb-4"><UnlockCard /></div>
      </Sheet>
      <FilterSheet open={filters} onClose={() => setFilters(false)} />
      <CommentSheet ctx={comment} dating={dating} onClose={() => setComment(null)} onSend={(text) => { const c = comment; setComment(null); doLike(c.profile, text, c); }} />
    </>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   22b · SOCIAL — Freunde finden (@username), Freundes-Pass, Melden & Blockieren, AGB & Datenschutz
   ──────────────────────────────────────────────────────────────────────────── */
const profileLink = (username) => `${appUrl()}?add=${encodeURIComponent(username)}`;
/** Eigenes Profil teilen: iOS-Teilen-Dialog, sonst Link in die Zwischenablage. */
async function shareProfile(profile, notify) {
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
function AddPass({ profile }) {
  return (
    <div className="overflow-hidden rounded-[26px] bg-white shadow-[0_1px_2px_rgba(24,26,29,.08),0_24px_50px_-20px_rgba(24,26,29,.35)]">
      <div className="relative overflow-hidden bg-[#161618] px-5 pb-4 pt-4 text-white">
        <div aria-hidden className="absolute -right-10 -top-16 h-[180px] w-[180px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(211,220,203,.28), rgba(211,220,203,0) 70%)' }} />
        <div className="relative flex items-center justify-between">
          <Wordmark height={12} color="#fff" />
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/60">Freundes-Pass</span>
        </div>
        <div className="relative mt-4 flex items-center gap-3">
          <Avatar src={profile.photos[0]} name={profile.name} size={46} />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-[18px] font-semibold">{profile.name || 'Du'}</p>
            <p className="truncate text-[13.5px] text-white/65">@{profile.username}</p>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-center px-5 pb-5 pt-4">
        <QR text={profileLink(profile.username)} size={160} label={`QR-Code, um @${profile.username} auf ${APP_NAME} zu adden`} />
        <span className="mt-2.5 text-center text-[12px] text-[#686C72]">Mit der iPhone-Kamera scannen, um dich zu adden</span>
      </div>
    </div>
  );
}

function PersonRow({ p, children, onOpen }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <button type="button" onClick={onOpen} disabled={!onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Avatar src={p.photos[0]} name={p.name} size={46} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate text-[15.5px] font-semibold">{p.name}<StreakBadge id={p.id} /></span>
          <span className="block truncate text-[12.5px] text-[#686C72]">{p.username ? `@${p.username}` : ''}{p.city ? `${p.username ? ' · ' : ''}${p.city}` : ''}</span>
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
    if (f && f.status === 'accepted') return <Press onClick={() => chatWith(p.id)} className="card flex h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold"><Send size={14} /> Chat</Press>;
    if (f && f.dir === 'in') return <Press onClick={() => respondFriend(p.id, true)} className="ink flex h-[34px] items-center rounded-full px-3.5 text-[13px] font-semibold">Annehmen</Press>;
    if (f) return <span className="flex h-[34px] items-center gap-1 rounded-full bg-[rgba(24,26,29,.06)] px-3.5 text-[13px] font-semibold text-[#686C72]"><Clock size={13} /> Angefragt</span>;
    return <Press onClick={() => requestFriend(p)} className="ink flex h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold"><UserPlus size={14} /> Adden</Press>;
  };
  const more = (p) => <IconBtn label={`Optionen für ${p.name}`} onClick={() => openUserActions(p)} size={32} tone="soft"><Ellipsis size={17} /></IconBtn>;
  const list = (res || []).filter((p) => !blocked[p.id]);
  return (
    <Sheet open={open} onClose={onClose} title="Freunde finden" subtitle="Per @Benutzername oder Name">
      <div className="px-4">
        <div className="chrome rim searchbox flex h-[46px] items-center gap-2 rounded-full pl-4 pr-1.5" role="search">
          <Search size={17} className="shrink-0 text-[#6C7178]" />
          <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 40))} placeholder="@benutzername oder Name" aria-label="Personen suchen" enterKeyHint="search"
            autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
          {busy ? <Loader2 size={16} className="spin mr-2.5 shrink-0 text-[#8E9298]" /> : q && <button type="button" onClick={() => setQ('')} aria-label="Suche leeren" className="tap flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full text-[#686C72]"><X size={16} /></button>}
        </div>
      </div>
      {res !== null ? (
        <div className="card mx-4 mt-3 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(24,26,29,.07)]">
          {list.map((p) => <PersonRow key={p.id} p={p}>{action(p)}{more(p)}</PersonRow>)}
          {!list.length && !busy && <p className="px-4 py-6 text-center text-[14px] text-[#686C72]">Niemand gefunden. Prüfe die Schreibweise des @Namens.</p>}
          {!list.length && busy && <div className="flex items-center gap-3 px-4 py-3"><Skeleton className="h-[46px] w-[46px] rounded-full" /><Skeleton className="h-[14px] w-[50%] rounded-full" /></div>}
        </div>
      ) : (
        <>
          {incoming.length > 0 && (
            <section className="mt-5">
              <p className="mb-2 flex items-center gap-2 px-5 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">Anfragen <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#0A84FF] px-1 text-[10.5px] font-bold text-white">{incoming.length}</span></p>
              <div className="card mx-4 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(24,26,29,.07)]">
                {incoming.map((id) => {
                  const p = byId(id);
                  return (
                    <PersonRow key={id} p={p}>
                      <Press onClick={() => respondFriend(id, true)} className="ink flex h-[34px] items-center rounded-full px-3.5 text-[13px] font-semibold">Annehmen</Press>
                      <Press onClick={() => respondFriend(id, false)} aria-label={`Anfrage von ${p.name} ablehnen`} className="flex h-[34px] items-center rounded-full px-2.5 text-[13px] font-semibold text-[#686C72]">Ablehnen</Press>
                    </PersonRow>
                  );
                })}
              </div>
            </section>
          )}
          <section className="mt-5">
            <p className="mb-2 px-5 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">Deine Freund:innen{accepted.length ? ` · ${accepted.length}` : ''}</p>
            <div className="card mx-4 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(24,26,29,.07)]">
              {accepted.map((id) => { const p = byId(id); return <PersonRow key={id} p={p} onOpen={() => chatWith(id)}>{action(p)}{more(p)}</PersonRow>; })}
              {!accepted.length && <p className="px-4 py-5 text-[14px] leading-snug text-[#686C72]">Noch keine Freund:innen. Suche nach einem @Namen oder teile deinen Pass – angenommene Freund:innen erscheinen sofort in deinen Chats.</p>}
            </div>
          </section>
          <section className="mt-5 px-4">
            {profile.username ? (
              <>
                <div className="flex gap-2.5">
                  <Press onClick={() => shareProfile(profile, notify)} className="ink flex h-[48px] flex-1 items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><Share size={16} /> @{profile.username} teilen</Press>
                  <Press onClick={() => setPass((v) => !v)} aria-expanded={pass} className="card flex h-[48px] items-center justify-center gap-2 rounded-full px-4 text-[14.5px] font-semibold"><QrCode size={16} /> Pass</Press>
                </div>
                <AnimatePresence initial={false}>
                  {pass && <motion.div key="pass" className="mt-3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.35, ease: EASE }}><AddPass profile={profile} /></motion.div>}
                </AnimatePresence>
              </>
            ) : <p className="px-1 text-[13px] text-[#686C72]">Lege in deinem Profil einen @Benutzernamen fest, damit andere dich finden.</p>}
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
            <div className="card overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(24,26,29,.07)]">
              <SettingRow icon={Flag} title="Nutzer melden" sub="Fake-Profil, Spam oder unangemessenes Verhalten" onClick={() => setView('report')} />
              <SettingRow icon={Ban} title="Nutzer blockieren" sub="Verschwindet überall: Matches, Suche, Karte, Chat" danger onClick={() => setView('block')} />
            </div>
            <Press onClick={onClose} className="card mt-3 flex h-[50px] w-full items-center justify-center rounded-full text-[15px] font-semibold">Abbrechen</Press>
          </>
        )}
        {view === 'report' && (
          <>
            <p className="mb-3 px-1 text-[13.5px] leading-snug text-[#5E6168]">Warum meldest du dieses Profil? Meldungen sind anonym und werden innerhalb von 24 Stunden geprüft.</p>
            <div className="card overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(24,26,29,.07)]">
              {REPORT_REASONS.map((r) => <SettingRow key={r.id} icon={r.icon} title={r.label} sub={r.sub} onClick={busy ? undefined : () => report(r.id)} />)}
            </div>
            <Press onClick={() => setView('menu')} className="card mt-3 flex h-[50px] w-full items-center justify-center rounded-full text-[15px] font-semibold">{busy ? <Loader2 size={17} className="spin" /> : 'Zurück'}</Press>
          </>
        )}
        {view === 'reported' && (
          <>
            <p className="mb-4 px-1 text-[14px] leading-relaxed text-[#3D4148]">Wir prüfen die Meldung innerhalb von 24 Stunden und entfernen Inhalte, die gegen unsere Richtlinien verstoßen. Möchtest du {p.name} zusätzlich blockieren?</p>
            <Press onClick={block} disabled={busy} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#D70015] text-[16px] font-semibold text-white">{busy ? <Loader2 size={17} className="spin" /> : <><Ban size={17} /> Auch blockieren</>}</Press>
            <Press onClick={onClose} className="card mt-2.5 flex h-[50px] w-full items-center justify-center rounded-full text-[15px] font-semibold">Fertig</Press>
          </>
        )}
        {view === 'block' && (
          <>
            <p className="mb-4 px-1 text-[14px] leading-relaxed text-[#3D4148]">{p.name} kann dich nicht mehr finden oder anschreiben. Ihr verschwindet gegenseitig aus Matches, Suche, Karte und Chats. Die Person wird nicht benachrichtigt.</p>
            <Press onClick={block} disabled={busy} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#D70015] text-[16px] font-semibold text-white">{busy ? <Loader2 size={17} className="spin" /> : <><Ban size={17} /> Blockieren</>}</Press>
            <Press onClick={() => setView('menu')} className="card mt-2.5 flex h-[50px] w-full items-center justify-center rounded-full text-[15px] font-semibold">Abbrechen</Press>
          </>
        )}
      </div>
    </Sheet>
  );
}

/* AGB & Datenschutz (App Store Guideline 1.2 & 5.1) – formatierte Info-Sheets */
const LEGAL_WHO = BRAND.LEGAL_RESPONSIBLE ? BRAND.LEGAL_RESPONSIBLE : `Betreiber von ${APP_NAME} – Name und ladungsfähige Anschrift werden vor dem öffentlichen Start ergänzt.`;
const LEGAL_MAIL = BRAND.SUPPORT_EMAIL ? `Kontakt: ${BRAND.SUPPORT_EMAIL}.` : 'Eine Kontakt-E-Mail wird vor dem öffentlichen Start ergänzt.';
const LEGAL = {
  agb: {
    title: 'AGB', subtitle: 'Nutzungsbedingungen · Stand Dezember 2026',
    sections: [
      ['Anbieter', `${LEGAL_WHO} ${LEGAL_MAIL}`],
      ['Geltungsbereich', `${APP_NAME} hilft dir, Trainingspartner:innen, Sessions und Communitys in deinem Tempo zu finden. Mit der Registrierung akzeptierst du diese Bedingungen.`],
      ['Konto & Mindestalter', 'Die Nutzung ist ab 18 Jahren erlaubt. Mach wahrheitsgemäße Angaben, nutze nur ein Konto und halte deine Zugangsdaten geheim.'],
      ['Null Toleranz', 'Belästigende, diskriminierende, sexuell explizite, gewaltverherrlichende oder illegale Inhalte sind verboten – ebenso Fake-Profile, Spam und Werbung. Verstöße führen zur Entfernung der Inhalte und zum dauerhaften Ausschluss.'],
      ['Melden & Blockieren', 'Über „•••“ kannst du jedes Profil melden oder blockieren. Wir prüfen Meldungen innerhalb von 24 Stunden, entfernen beanstandete Inhalte und sperren verantwortliche Konten.'],
      ['Sessions & Sicherheit', `Gemeinsame Trainings finden eigenverantwortlich statt. Triff dich an öffentlichen Orten und achte auf deine Gesundheit – ${APP_NAME} ersetzt keine ärztliche Beratung.`],
      ['Deine Inhalte', `Du bist für deine Fotos und Texte verantwortlich und erlaubst ${APP_NAME}, sie zum Betrieb der App anzuzeigen. Lade nur Fotos hoch, an denen du die Rechte hast.`],
      ['Kündigung', 'Du kannst dein Konto jederzeit unter Profil → Einstellungen → „Account & alle Daten löschen“ entfernen.'],
      ['Haftung & Recht', 'Wir haften nur für Vorsatz und grobe Fahrlässigkeit, soweit gesetzlich zulässig. Es gilt deutsches Recht.'],
    ],
  },
  privacy: {
    title: 'Datenschutz', subtitle: 'Datenschutzerklärung · Stand Dezember 2026',
    sections: [
      ['Verantwortlich', `${LEGAL_WHO} ${LEGAL_MAIL}${BRAND.LEGAL_CONTACT_NOTE ? ` ${BRAND.LEGAL_CONTACT_NOTE}` : ''}`],
      ['Welche Daten', 'Konto (E-Mail-Adresse oder Apple-ID), Profil (Vorname, @Benutzername, Alter, Stadt, Fotos, Sportarten, Pace, Wochenziel, Prompts, Sichtbarkeit), Aktivität (Likes, Matches, Freundschaften, Nachrichten, Sessions) sowie Meldungen und Blockierungen.'],
      ['Zweck & Rechtsgrundlage', 'Bereitstellung der App und Vermittlung von Trainingspartner:innen (Art. 6 Abs. 1 lit. b DSGVO); Sicherheit der Community und Bearbeitung von Meldungen (Art. 6 Abs. 1 lit. f DSGVO).'],
      ['Standort', 'Dein genauer Standort wird nur auf deinem Gerät für die Karte genutzt. In deinem Profil speichern wir höchstens deine Stadt und einen auf rund 1 km gerundeten Punkt.'],
      ['Reviere', 'Nach einer GPS-Einheit speichern wir nur die Mittelpunkte der 350-m-Felder, die du gesichert hast – nie die Spur. Die ersten und letzten 400 m sowie deine Privatzone (nur auf deinem Gerät gespeichert) werden nie beansprucht. Deinen Namen an einem Revier sehen nur du und deine Freund:innen.'],
      ['Dating', 'Ob du datest, sehen nur Menschen, die selbst im Dating-Bereich sind. Für alle anderen sieht dein Profil gleich aus. Schaltest du Dating aus, wird dein Eintrag dort gelöscht.'],
      ['Trainingsfotos', 'Trainingsfotos sehen nur du und bestätigte Freund:innen, höchstens 60 Stunden lang. Die Links zu den Bildern laufen nach einer Stunde ab. Löschst du dein Konto, werden alle Fotos mitgelöscht.'],
      ['Fotos', 'Profilfotos speichern wir verkleinert im Cloud-Speicher; sie sind für angemeldete Nutzer:innen sichtbar. Fotos zu einem Training (Proof) verschwinden nach 48 Stunden aus dem Feed.'],
      ['Aktivitäts- & Gesundheitsdaten', 'Trainings (Sportart, Distanz, Dauer, Pace, Herzfrequenz-Zonen, falls vorhanden) speichern wir, um Wochenziel, Athleten-Index, Reviere und Pacts zu berechnen. Daten aus Apple Health liest die App nur nach deiner ausdrücklichen Freigabe (Art. 9 Abs. 2 lit. a DSGVO); du kannst sie jederzeit in iOS widerrufen.'],
      ['Sport & Dating', 'Im Modus „Sport & Dating“ zeigen wir dein Profil auch Menschen, die Dating-Kontakte suchen. Den Modus wählst du selbst und kannst ihn jederzeit auf „Nur Sport“ stellen. Likes, Matches und Nachrichten sehen nur die Beteiligten.'],
      ['Analyse (optional)', 'Nur mit deiner Zustimmung in den Einstellungen senden wir pseudonyme Nutzungsereignisse (ohne Namen, E-Mail, Koordinaten oder Texte) an PostHog (EU-Server). Widerruf jederzeit.'],
      ['Hosting & Empfänger', CLOUD
        ? 'Konto, Profile, Fotos und Nachrichten werden bei Supabase (Datenbank, Authentifizierung, Speicher) verarbeitet. Karte: OpenStreetMap/CARTO · Ortssuche: Nominatim (OpenStreetMap Foundation). Keine Werbung, kein Verkauf von Daten.'
        : 'Im Demo-Modus bleiben alle Daten im Speicher deines Browsers. Karte: OpenStreetMap/CARTO · Ortssuche: Nominatim (OpenStreetMap Foundation).'],
      ['Sichtbarkeit', 'Dein Profil (ohne E-Mail-Adresse) ist für angemeldete Nutzer:innen sichtbar. Nachrichten sehen nur die Beteiligten. Blockierte Personen sehen dich nicht mehr.'],
      ['Speicherdauer & Löschung', '„Account & alle Daten löschen“ entfernt Konto, Profil, Fotos, Nachrichten, Likes, Matches, Freundschaften und Sessions sofort und endgültig.'],
      ['Deine Rechte', 'Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch sowie Beschwerde bei einer Datenschutz-Aufsichtsbehörde.'],
    ],
  },
};
function LegalSheet({ doc, onClose }) {
  const last = useRef(doc); if (doc) last.current = doc; const d = LEGAL[doc || last.current];
  return (
    <Sheet open={!!doc} onClose={onClose} title={d ? d.title : ''} subtitle={d ? d.subtitle : undefined}>
      {d && (
        <div className="px-5 pb-2">
          {d.sections.map(([h, t], i) => (
            <section key={h} className={i ? 'mt-5' : 'mt-1'}>
              <h3 className="text-[15px] font-semibold tracking-[-0.01em]"><span className="tnum text-[#686C72]">{i + 1}.</span> {h}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#3D4148]">{t}</p>
            </section>
          ))}
        </div>
      )}
    </Sheet>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   23 · TAB 4 — PROFIL: Statistik (aus der Watch) & Profil-Editor mit Einstellungen
   ──────────────────────────────────────────────────────────────────────────── */
const ZONE_RAMP = ['#161618', '#3D4148', '#6C7178', '#9DB094', '#C9D5C1'];
function PerformanceChart({ tr }) {
  const [range, setRange] = useState('week');
  const [sel, setSel] = useState(null);
  const ref = useRef(null); const w = useWidth(ref);
  const data = range === 'week' ? tr.week : tr.month;
  const n = data.length, h = 172, padT = 26, padB = 22;
  const total = data.reduce((a, b) => a + b, 0), active = data.filter((v) => v > 0).length, avg = total / n;
  const max = Math.max(1, ...data) * 1.12;
  const gap = range === 'week' ? 12 : 3, bw = w ? (w - gap * (n - 1)) / n : 0;
  const yOf = (v) => padT + (1 - v / max) * (h - padT - padB);
  const base = h - padB;
  useEffect(() => setSel(null), [range]);
  const pick = (e) => { const r = e.currentTarget.getBoundingClientRect(); const s = r.width / w; setSel(clamp(Math.floor(((e.clientX - r.left) / s) / (bw + gap)), 0, n - 1)); };
  const label = (i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return range === 'week' ? WD[d.getDay()] : `${d.getDate()}.`; };
  return (
    <section className="card rim mt-3 rounded-[28px] p-4">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-[15px] font-semibold">Leistung</p><p className="text-[12px] text-[#686C72]">Distanz pro Tag · {range === 'week' ? 'letzte 7 Tage' : 'letzte 30 Tage'}</p></div>
        <Segmented small value={range} onChange={setRange} label="Zeitraum" options={[{ value: 'week', label: 'Woche' }, { value: 'month', label: 'Monat' }]} className="w-[138px] shrink-0" />
      </div>
      <div className="mt-3 flex items-baseline gap-2"><span className="tnum text-[28px] font-semibold tracking-[-0.02em]">{de(total)}</span><span className="text-[14px] text-[#686C72]">km · {active} Einheiten · <span className="inline-flex items-center gap-1"><svg width="14" height="2" aria-hidden="true"><line x1="0" x2="14" y1="1" y2="1" stroke="#161618" strokeOpacity=".45" strokeDasharray="3 2" /></svg>Ø {de(avg)} km</span></span></div>
      <div ref={ref} className="relative mt-1 w-full" style={{ height: h }}>
        {w > 0 && (
          <svg width={w} height={h} className="absolute inset-0 touch-none" onPointerDown={pick} onPointerMove={(e) => e.buttons && pick(e)} role="img" aria-label={`Distanz pro Tag, insgesamt ${de(total)} Kilometer`}>
            <line x1="0" x2={w} y1={base + 0.5} y2={base + 0.5} stroke="#161618" strokeOpacity=".12" />
            <line x1="0" x2={w} y1={yOf(avg)} y2={yOf(avg)} stroke="#161618" strokeOpacity=".35" strokeDasharray="3 4" />
            {data.map((v, i) => {
              const x = i * (bw + gap); const y = v > 0 ? yOf(v) : base - 2; const bh = base - y; const on = sel === i; const today = i === n - 1;
              const fill = on || (sel == null && today) ? '#161618' : v > 0 ? '#B9BDB3' : '#E4E1DA';
              return (
                <g key={`${range}-${i}`}>
                  <motion.rect x={x} width={bw} rx={Math.min(4, bw / 2)} fill={fill} fillOpacity={sel != null && !on ? 0.5 : 1} initial={{ y: base, height: 0 }} animate={{ y, height: bh }} transition={{ duration: 0.8, ease: EASE, delay: i * (range === 'week' ? 0.05 : 0.012) }} />
                  {v > 0 && <rect x={x} y={base - Math.min(4, bh)} width={bw} height={Math.min(4, bh)} fill={fill} fillOpacity={sel != null && !on ? 0.5 : 1} />}
                  {(range === 'week' || (n - 1 - i) % 7 === 0) && <text x={x + bw / 2} y={h - 5} textAnchor="middle" fontSize="10.5" fill={today ? '#161618' : '#686C72'} fontWeight={today ? 600 : 400}>{label(i)}</text>}
                </g>
              );
            })}
          </svg>
        )}
        {sel != null && w > 0 && (
          <div className="chrome pointer-events-none absolute rounded-[12px] px-2.5 py-1 text-center text-[12px] font-semibold" style={{ left: clamp(sel * (bw + gap) + bw / 2 - 46, 0, w - 92), top: Math.max(0, yOf(data[sel]) - 34), width: 92 }}>
            <span className="tnum">{data[sel] > 0 ? `${de(data[sel])} km` : 'Ruhetag'}</span>
          </div>
        )}
      </div>
    </section>
  );
}
function HRZones({ tr }) {
  const total = Math.max(1, tr.zones.reduce((a, z) => a + z.min, 0)); const top = Math.max(1, ...tr.zones.map((z) => z.min));
  const [sel, setSel] = useState(3);
  const notes = ['Maximale Belastung – kurze Sprints und Finishs.', 'Schwellentraining verschiebt deine Laktatgrenze nach oben.', 'Tempoläufe: zügig, aber kontrolliert.', `Grundlage: ${Math.round((tr.zones[3].min / total) * 100)} % deiner Zeit – die Basis für jedes Ziel.`, 'Regeneration: lockere Läufe und Mobility.'];
  return (
    <section className="card rim mt-3 rounded-[28px] p-4">
      <p className="text-[15px] font-semibold">Herzfrequenz-Zonen</p>
      <p className="text-[12px] text-[#686C72]">Letzte 7 Tage · {hm(total)} Training</p>
      <div className="mt-3 flex flex-col gap-1">
        {tr.zones.map((z, i) => {
          const pct = Math.round((z.min / total) * 100); const on = sel === i;
          return (
            <button key={z.z} type="button" onClick={() => setSel(i)} aria-pressed={on} className={`rounded-[16px] px-2.5 py-2 text-left transition-colors ${on ? 'bg-[#F3F1EC]' : ''}`}>
              <span className="flex items-baseline justify-between gap-2 text-[12.5px]">
                <span><span className="tnum mr-2 font-semibold">{z.z}</span>{z.name}<span className="ml-1.5 text-[#686C72]">{z.bpm} bpm</span></span>
                <span className="tnum shrink-0 text-[#5E6168]">{hm(z.min)} · {pct} %</span>
              </span>
              <span className="mt-1.5 block h-[6px] overflow-hidden rounded-full bg-[rgba(24,26,29,.06)]">
                <motion.span className="block h-full origin-left rounded-full" style={{ background: ZONE_RAMP[i], width: `${(z.min / top) * 100}%` }} initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1, ease: EASE, delay: i * 0.06 }} />
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 px-2.5 text-[12.5px] leading-snug text-[#6C7178]">{notes[sel]}</p>
    </section>
  );
}
function Badge3D({ b }) {
  const [flip, setFlip] = useState(false);
  return (
    <button type="button" onClick={() => b.on && setFlip((f) => !f)} className="flex flex-col items-center gap-2" style={{ perspective: 700 }} aria-label={b.on ? `${b.title}: ${b.back}` : `${b.title}: noch gesperrt – ${b.hint}`}>
      <motion.div className="relative h-[84px] w-[84px]" style={{ transformStyle: 'preserve-3d' }} animate={{ rotateY: flip ? 180 : 0 }} whileTap={{ scale: 0.94 }} transition={{ type: 'spring', stiffness: 180, damping: 18 }}>
        <div className="absolute inset-0 rounded-full" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', background: b.on ? 'conic-gradient(from 210deg,#D9D3C7,#FFFFFF 18%,#CFC8BA 34%,#F4F1EA 52%,#BDB5A6 68%,#FFFFFF 84%,#D9D3C7)' : '#ECE9E2', boxShadow: b.on ? '0 14px 24px -12px rgba(24,26,29,.45), inset 0 0 0 1px rgba(255,255,255,.8)' : 'inset 0 0 0 1px rgba(24,26,29,.06)' }}>
          <div className={`absolute inset-[7px] flex items-center justify-center rounded-full ${b.on ? 'bg-[#161618] text-white' : 'bg-[#E4E1DA] text-[#686C72]'}`} style={b.on ? { boxShadow: 'inset 0 2px 6px rgba(255,255,255,.18), inset 0 -6px 12px rgba(0,0,0,.5)' } : undefined}>
            {b.on ? <b.icon size={28} /> : <Lock size={20} />}
          </div>
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center rounded-full bg-[#161618] px-2.5 text-center text-white" style={{ transform: 'rotateY(180deg)', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
          <span className="text-[10.5px] font-semibold leading-tight">{b.back}</span>
        </div>
      </motion.div>
      <span className="text-center text-[12px] font-semibold leading-tight">{b.title}</span>
      {!b.on && <span className="-mt-1.5 text-center text-[10.5px] leading-tight text-[#686C72]">{b.hint}</span>}
    </button>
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
/** Mechanischer Zahlen-Roller: Ziffern rollen per translateY ein (Baseline bleibt dank Platzhalter-Ziffer exakt) */
const ROLL_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
function RollingNumber({ value, className = '' }) {
  const reduce = useReducedMotion();
  const s = value == null || (typeof value === 'number' && !Number.isFinite(value)) ? '–' : String(value);
  const chars = [...s];
  return (
    <span className={`tnum ${className}`} aria-label={s}>
      {chars.map((ch, i) => {
        const k = chars.length - i;
        if (!/[0-9]/.test(ch)) return <span key={`c${k}`} aria-hidden="true">{ch}</span>;
        return (
          <span key={`d${k}`} aria-hidden="true" className="relative inline-block" style={{ clipPath: 'inset(0 0 0 0)', lineHeight: '1.12em' }}>
            <span style={{ visibility: 'hidden' }}>{ch}</span>
            <span className="absolute left-0 top-0 flex w-full flex-col items-center" style={{ transform: `translateY(-${(+ch * 1.12).toFixed(2)}em)`, transition: reduce ? 'none' : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
              {ROLL_DIGITS.map((x) => <span key={x} style={{ height: '1.12em', lineHeight: '1.12em' }}>{x}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}
/** Hold-to-Kudos: Tap gibt Respekt sofort; 450 ms Halten füllt den Tinten-Ring, Haptik + 6-Partikel-Impuls */
const KUDOS_LEN = 2 * Math.PI * 17;
function KudosButton({ on, count, onFire }) {
  const btn = useRef(null); const ring = useRef(null); const burst = useRef(null);
  const timer = useRef(0); const down = useRef(false); const held = useRef(false);
  const onRef = useRef(on); onRef.current = on; const fireRef = useRef(onFire); fireRef.current = onFire;
  const setRing = (p, ms) => { const c = ring.current; if (!c) return; c.style.transition = ms ? `stroke-dashoffset ${ms}ms linear` : 'stroke-dashoffset 240ms cubic-bezier(.22,1,.36,1)'; c.style.strokeDashoffset = String(KUDOS_LEN * (1 - p)); };
  const clear = () => { if (timer.current) { clearTimeout(timer.current); timer.current = 0; } };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const fire = (hold) => {
    const celebrate = hold && !onRef.current;
    if (celebrate) {
      Haptics.success();
      const b = burst.current; if (b) { b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
    }
    fireRef.current(celebrate, btn.current);
  };
  const start = (e) => {
    if (e.button > 0) return;
    down.current = true; held.current = false; clear(); setRing(1, 450);
    timer.current = setTimeout(() => { timer.current = 0; if (!down.current) return; held.current = true; fire(true); }, 450);
  };
  const end = (cancel) => { if (!down.current) return; down.current = false; clear(); setRing(0); if (!held.current && !cancel) fire(false); };
  return (
    <span className="relative flex shrink-0 items-center gap-1">
      <button ref={btn} type="button" aria-pressed={on} aria-label={on ? 'Respekt zurücknehmen' : 'Respekt geben (halten für Extra-Respekt)'}
        onPointerDown={start} onPointerUp={() => end(false)} onPointerCancel={() => end(true)} onPointerLeave={() => end(true)}
        onClick={(e) => { if (e.detail === 0) fire(false); }} onContextMenu={(e) => e.preventDefault()}
        className={`relative flex h-[36px] w-[36px] select-none items-center justify-center rounded-full ${on ? 'ink' : 'soft'}`} style={{ WebkitTouchCallout: 'none', touchAction: 'manipulation' }}>
        <svg viewBox="0 0 40 40" className="kring pointer-events-none absolute -inset-[2px] h-[40px] w-[40px]" aria-hidden="true">
          <circle ref={ring} cx="20" cy="20" r="17" fill="none" stroke="#161618" strokeWidth="1.6" strokeLinecap="round" strokeDasharray={KUDOS_LEN} strokeDashoffset={KUDOS_LEN} />
        </svg>
        <HandHeart size={15} />
        <span ref={burst} className="kburst" aria-hidden="true">{[0, 60, 120, 180, 240, 300].map((a) => <i key={a} style={{ '--a': `${a}deg` }} />)}</span>
      </button>
      <span className="tnum min-w-[10px] text-[12.5px] font-semibold text-[#3D4148]">{count > 0 ? count : ''}</span>
    </span>
  );
}
/** Rhythmus-Signatur: 3 deterministische Kurven aus echten 30-Tage-km, Wochenziel, Konstanz, Pace & Trainingszeit */
function rhythmPaths(tr, W = 340, H = 64) {
  const km = (tr && Array.isArray(tr.month) ? tr.month : []).map(num0);
  const has = km.some((v) => v > 0); const maxK = Math.max(1, ...km, 1);
  const week = num0(tr && tr.weekKm); const goal = Math.max(1, num0(tr && tr.kmGoal) || 1);
  const cons = clamp(num0(tr && tr.sessions) / Math.max(1, num0(tr && tr.sessionsGoal) || 1), 0, 1.5);
  const pace = num0(tr && tr.avgPace) || 330; const rough = clamp(num0(tr && tr.minutes) / 300, 0, 1);
  const amp = has ? 0.2 + 0.34 * clamp(week / goal, 0, 1.4) : 0.1;
  const freq = has ? 2.2 + cons * 2.4 : 1.6; const phase = ((pace % 60) / 60) * Math.PI * 2;
  const N = 72;
  return [0, 1, 2].map((k) => {
    let d = '';
    for (let i = 0; i <= N; i++) {
      const t = i / N; const j = km.length ? Math.min(km.length - 1, Math.floor(t * km.length)) : -1;
      const e = has && j >= 0 ? 0.55 + 0.9 * (km[j] / maxK) : 1;
      const w = Math.sin(t * Math.PI * 2 * freq + phase + k * 0.7) + (has ? rough * 0.28 * Math.sin(t * Math.PI * 2 * freq * 2.3 + k) : 0);
      const y = H / 2 - w * amp * (H / 2) * e * (1 - k * 0.16) * Math.sin(Math.PI * t);
      d += `${i ? 'L' : 'M'}${((t * W)).toFixed(1)},${(Number.isFinite(y) ? y : H / 2).toFixed(1)}`;
    }
    return d;
  });
}
function RhythmCard({ tr, className = '' }) {
  const paths = useMemo(() => rhythmPaths(tr), [tr]);
  const has = !!(tr && tr.hasData);
  return (
    <section className={`card rim rounded-[28px] px-4 pb-3 pt-3.5 ${className}`}>
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-semibold">Rhythmus-Signatur</p>
        <span className="text-[12px] text-[#686C72]">{has ? '30 Tage · aus deinen Trainings' : 'Atmet ruhig – bis zum ersten Training'}</span>
      </div>
      <svg viewBox="0 0 340 64" className="mt-1 block h-[64px] w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
        <g className="rsig">{paths.map((d, i) => <path key={i} d={d} fill="none" stroke="#161618" strokeOpacity={[1, 0.35, 0.12][i]} strokeWidth={[1.6, 1.2, 1][i]} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}</g>
      </svg>
    </section>
  );
}
/** Dein Marken-Pass (BRAND): geprägte Tinten-Stempel für jeden echten Club/Race mit bestätigter Mitgliedschaft */
function PassStamps() {
  const { hub } = useApp();
  const list = useMemo(() => Object.keys(hub.mine || {}).filter((id) => hub.mine[id] && hub.mine[id].status === 'accepted')
    .map((id) => { const c = hub.byId(id); return c ? { c, at: hub.mine[id].at } : null; }).filter(Boolean).slice(0, 24), [hub]);
  const mon = (t) => (Number.isFinite(t) ? new Date(t).toLocaleDateString('de-DE', { month: 'short', year: 'numeric' }) : '');
  if (!list.length) return null; // leerer Pass wird erst mit dem ersten Club sichtbar
  return (
    <section className="mt-5">
      <p className="mb-2 px-5 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">Dein {APP_NAME}-Pass{list.length ? ` · ${list.length}` : ''}</p>
      <div className="noscroll flex gap-3 overflow-x-auto px-4 pb-2">
        {list.map(({ c, at }) => {
          const race = c.cat === 'race'; const rot = (hashStr(c.id) % 11) - 5; const m = mon(race ? c.date : at);
          return (
            <button key={c.id} type="button" onClick={() => hub.open(c.id)} aria-label={`${c.name} öffnen`}
              className={`stamp tap flex shrink-0 flex-col items-center justify-center px-3 text-center text-[#161618] ${race ? 'h-[96px] w-[148px] rounded-[30px]' : 'h-[104px] w-[104px] rounded-full'}`}
              style={{ transform: `rotate(${rot}deg)` }}>
              <span className="text-[8.5px] font-bold uppercase tracking-[0.18em] opacity-70">{race ? 'Race' : CLUB_CATS[c.cat] || 'Club'}</span>
              <span className="serif mt-0.5 line-clamp-2 text-[13.5px] leading-[1.05]">{c.name}</span>
              <span className="mt-1 truncate text-[9.5px] font-semibold uppercase tracking-[0.1em] opacity-70">{[c.city, m].filter(Boolean).join(' · ')}</span>
            </button>
          );
        })}
        {!list.length && (
          <div className="flex items-center gap-3 px-1">
            <span className="stamp stamp-empty flex h-[84px] w-[84px] shrink-0 items-center justify-center rounded-full text-center text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#686C72]">Erster<br />Stempel</span>
            <span className="text-[12.5px] leading-snug text-[#686C72]">Tritt einem Club bei oder melde dich zu einem Race an – jeder bestätigte Beitritt prägt hier einen Stempel.</span>
          </div>
        )}
      </div>
    </section>
  );
}
/* ────────────────────────────────────────────────────────────────────────────
   SIGNATURE 2 — Territorium, Pacts, Athleten-Index, Proof-Streifen, Local Rewards, Plus-Abo, 120-Hz-Physik
   ──────────────────────────────────────────────────────────────────────────── */
/* Territorium: 350-m-Hex-Reviere (Web-Mercator, axiale Koordinaten – identisch zur Server-Funktion claim_territory) */
const HEX_M = 350;
const toMerc = (lat, lng) => [(lng * Math.PI / 180) * 6378137, Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI / 180) / 2)) * 6378137];
const fromMerc = (x, y) => [(2 * Math.atan(Math.exp(y / 6378137)) - Math.PI / 2) * 180 / Math.PI, (x / 6378137) * 180 / Math.PI];
const latLngToHex = (lat, lng) => {
  const [x, y] = toMerc(lat, lng);
  const qf = (Math.sqrt(3) / 3 * x - y / 3) / HEX_M, rf = (2 / 3 * y) / HEX_M;
  let q = Math.round(qf), r = Math.round(rf); const s = Math.round(-qf - rf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds2 = Math.abs(s - (-qf - rf));
  if (dq > dr && dq > ds2) q = -r - s; else if (dr > ds2) r = -q - s;
  return { q, r, id: `${q}:${r}` };
};
const hexCenter = (q, r) => fromMerc(HEX_M * (Math.sqrt(3) * q + Math.sqrt(3) / 2 * r), HEX_M * (3 / 2 * r));
const hexPolygon = (q, r) => {
  const cx = HEX_M * (Math.sqrt(3) * q + Math.sqrt(3) / 2 * r), cy = HEX_M * (3 / 2 * r);
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return fromMerc(cx + HEX_M * Math.cos(a), cy + HEX_M * Math.sin(a));
  });
};
const GPS_CLAIM = new Set(['run', 'walk', 'trail', 'hike', 'bike', 'row']);
/** Tempo-Grenzen je Sportart in km/h, gemittelt über ≥ 10 s aktive Zeit: schneller = Fahrzeug, E-Scooter oder GPS-Sprung */
const SPEED_CAP = { run: 26, trail: 24, walk: 14, hike: 14, bike: 60, row: 25 };
/** Ø-Tempo der ganzen Einheit in km/h: darüber ist sie für die Sportart unrealistisch (Lauf 21 ≈ Marathon-Weltrekord; fängt E-Scooter & Co.) */
const AVG_CAP = { run: 21, trail: 19, walk: 10, hike: 10, bike: 45, row: 20 };
/** Anti-Cheat: markiert jeden Spur-Abschnitt über der Sport-Grenze; > 15 % der Strecke oder Ø-Tempo über AVG_CAP → keine Reviere für diese Einheit */
function trackCheck(trk, sport) {
  const n = Array.isArray(trk) ? trk.length : 0; const bad = new Uint8Array(n);
  const cap = (SPEED_CAP[sport] || 30) / 3.6; let all = 0, over = 0, j = 0;
  for (let i = 1; i < n; i++) {
    const dt = (num0(trk[i][3]) - num0(trk[j][3])) / 1000;
    if (dt < 10 && i < n - 1) continue;
    const dd = num0(trk[i][2]) - num0(trk[j][2]);
    if (dd > 0) { all += dd; if (!(dt > 0) || dd / dt > cap) { over += dd; bad.fill(1, j + 1, i + 1); } }
    j = i;
  }
  const secs = n > 1 ? (num0(trk[n - 1][3]) - num0(trk[0][3])) / 1000 : 0;
  const avg = secs > 0 ? (all / secs) * 3.6 : 0; const fast = avg > (AVG_CAP[sport] || 45);
  const share = fast ? 1 : all > 0 ? over / all : 0;
  return { ok: share <= 0.15, share, bad, avg };
}
/** Privatzone (z. B. Zuhause): Mittelpunkt + Radius nur auf diesem Gerät – Reviere darin werden nie beansprucht */
const privZone = {
  key: (uid) => `cadence.v2.privzone.${uid || 'local'}`,
  get(uid) {
    try { const z = JSON.parse(localStorage.getItem(privZone.key(uid)) || 'null'); return z && Number.isFinite(z.lat) && Number.isFinite(z.lng) && z.r > 0 ? z : null; } catch { return null; }
  },
  set(uid, z) {
    try { if (z) localStorage.setItem(privZone.key(uid), JSON.stringify({ lat: z.lat, lng: z.lng, r: z.r })); else localStorage.removeItem(privZone.key(uid)); } catch { /* privater Modus */ }
  },
};
/** Reviere aus der GPS-Spur [lat, lng, Meter kumuliert, aktive ms]: Meter je Hex; erste & letzte 400 m bleiben privat (Start/Ziel ≈ Zuhause),
 *  Abschnitte über der Tempo-Grenze zählen nicht, Hexe in der Privatzone (Radius + eine Hex-Breite Puffer) werden nie beansprucht. */
function hexesFromTrack(trk, sport, zone) {
  if (!Array.isArray(trk) || trk.length < 2) return [];
  const total = num0(trk[trk.length - 1][2]); if (!(total > 900)) return [];
  const chk = trackCheck(trk, sport); if (!chk.ok) return [];
  const acc = new Map();
  for (let i = 1; i < trk.length; i++) {
    const [lat, lng, d] = trk[i]; const seg = num0(d) - num0(trk[i - 1][2]);
    if (chk.bad[i] || !(seg > 0) || d < 400 || d > total - 400 || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const h = latLngToHex(lat, lng); const cur = acc.get(h.id);
    if (cur) cur.m += seg; else acc.set(h.id, { ...h, m: seg });
  }
  return [...acc.values()].filter((h) => h.m >= 60).map((h) => {
    const [lat, lng] = hexCenter(h.q, h.r);
    return { ...h, lat, lng, pts: clamp(Math.round(h.m / 100), 1, 50) };
  }).filter((h) => !zone || haversine(zone, h) * 1000 > zone.r + HEX_M).sort((a, b) => b.m - a.m).slice(0, 40);
}
/** Gesicherte Reviere nach dem Training (im Hintergrund, max. 3 parallel) */
async function claimHexes(hexes, sport, uid, notify) {
  if (!CLOUD || !uid || !Array.isArray(hexes) || !hexes.length) return;
  let held = 0, taken = 0; let i = 0;
  const worker = async () => {
    while (i < hexes.length) {
      const h = hexes[i++];
      try { const row = await ds.claimTerritory(h, sport); if (row && row.owner_id === uid) { held += 1; if (row.takeovers > 0 && row.score === h.pts) taken += 1; } } catch { /* einzelnes Feld überspringen */ }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (held) notify(`${held} ${held === 1 ? 'Revier' : 'Reviere'} gesichert${taken ? ` · ${taken} erobert` : ''}`, Hexagon);
  Analytics.track(EV.TERRITORY_CLAIMED, { sport, tried: hexes.length, held, taken });
  try { window.dispatchEvent(new CustomEvent('cad:terr')); } catch { /* alte Browser */ }
}
/** Scrub-Kurve aus der GPS-Spur: ~96 geglättete Tempo-Punkte [km, km/h] */
function curveFromTrack(trk, n = 96) {
  if (!Array.isArray(trk) || trk.length < 6) return null;
  const total = num0(trk[trk.length - 1][2]); if (!(total >= 300)) return null;
  const step = total / n; const T = []; let j = 0;
  for (let i = 0; i <= n; i++) {
    const d = i * step;
    while (j < trk.length - 2 && trk[j + 1][2] < d) j++;
    const a = trk[j], b = trk[j + 1]; const f = b[2] > a[2] ? clamp((d - a[2]) / (b[2] - a[2]), 0, 1) : 0;
    T.push(num0(a[3]) + (num0(b[3]) - num0(a[3])) * f);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const i0 = Math.max(0, i - 2), i1 = Math.min(n, i + 3); const dt = (T[i1] - T[i0]) / 1000;
    const v = dt > 0 ? (((i1 - i0) * step) / dt) * 3.6 : 0;
    out.push([Math.round(((i + 0.5) * step) / 10) / 100, Math.round(clamp(Number.isFinite(v) ? v : 0, 0, 80) * 10) / 10]);
  }
  return out;
}
const curveStore = {
  key: (uid) => `cadence.v2.curves.${uid || 'local'}`,
  get(uid, id) { try { const m = JSON.parse(localStorage.getItem(this.key(uid)) || '{}'); const c = m && m[id]; return Array.isArray(c) && c.length >= 4 ? c : null; } catch { return null; } },
  set(uid, id, c) {
    try {
      const m = JSON.parse(localStorage.getItem(this.key(uid)) || '{}') || {}; m[id] = c;
      const keys = Object.keys(m); keys.slice(0, Math.max(0, keys.length - 30)).forEach((k) => { delete m[k]; });
      localStorage.setItem(this.key(uid), JSON.stringify(m));
    } catch { /* Speicher voll / privater Modus */ }
  },
};

/* Gym-PRs: geschätztes 1RM (Epley) */
const PR_LIFTS = ['Bankdrücken', 'Kniebeuge', 'Kreuzheben', 'Schulterdrücken', 'Klimmzüge', 'Rudern'];
const kgStr = (v) => `${String(Math.round(num0(v) * 10) / 10).replace('.', ',')} kg`;
const e1rm = (w, reps) => { const W = num0(w); const R = clamp(Math.round(num0(reps)) || 1, 1, 30); return W > 0 ? (R === 1 ? W : W * (1 + R / 30)) : 0; };
function prBoard(acts) {
  const best = new Map();
  (acts || []).forEach((a) => {
    if (!a || !a.prLabel || !(num0(a.prWeight) > 0)) return;
    const k = String(a.prLabel).trim().slice(0, 40); const v = e1rm(a.prWeight, a.prReps);
    const cur = best.get(k.toLowerCase());
    if (!cur || v > cur.v) best.set(k.toLowerCase(), { label: k, v, w: num0(a.prWeight), reps: Math.round(num0(a.prReps)) || 1, at: a.start, id: a.id });
  });
  return [...best.values()].sort((a, b) => b.v - a.v);
}
function GymPRCard({ acts }) {
  const list = useMemo(() => prBoard(acts).slice(0, 5), [acts]);
  if (!list.length) return null;
  return (
    <div className="card rim mt-3 rounded-[26px] p-4">
      <p className="flex items-center gap-1.5 text-[15px] font-semibold"><Medal size={15} /> Gym-PRs</p>
      <p className="text-[12px] text-[#686C72]">Bester Satz je Übung · geschätztes 1RM (Epley)</p>
      <div className="mt-2">
        {list.map((p, i) => (
          <div key={p.label} className={`flex items-center gap-3 py-2 ${i ? 'border-t hair' : ''}`}>
            <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{p.label}</span>
              <span className="text-[12px] text-[#686C72]">{kgStr(p.w)} × {p.reps} · {new Date(p.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}</span></span>
            <span className="tnum text-[17px] font-semibold tracking-[-0.02em]">{kgStr(p.v)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Prestige-Index (Hard-Challenge, 7 Stufen) ─────────────────────────────── */
const INDEX_TIERS = [
  { id: 'bronze', name: 'BRONZE', min: 0, max: 19, dark: false, bg: 'linear-gradient(145deg,#F5F1EB 0%,#EAE2D7 55%,#DFD4C5 100%)', border: 'rgba(138,108,82,0.26)', accent: '#7D5D43', bar: '#8C6B4F', badge: 'Stufe I' },
  { id: 'silber', name: 'SILBER', min: 20, max: 39, dark: false, bg: 'linear-gradient(145deg,#F9FAFC 0%,#EFF2F6 55%,#E2E7EF 100%)', border: 'rgba(105,118,136,0.26)', accent: '#475569', bar: '#64748B', badge: 'Stufe II' },
  { id: 'gold', name: 'GOLD', min: 40, max: 59, dark: false, bg: 'linear-gradient(145deg,#FBF9F2 0%,#F3ECDB 55%,#E8DEC3 100%)', border: 'rgba(156,130,72,0.32)', accent: '#8A6F32', bar: '#A38642', badge: 'Stufe III' },
  { id: 'platin', name: 'PLATIN', min: 60, max: 74, dark: false, bg: 'linear-gradient(145deg,#FFFFFF 0%,#F2F5FA 50%,#E4EAF3 100%)', border: 'rgba(116,134,162,0.40)', accent: '#1E293B', bar: '#334155', badge: 'Stufe IV' },
  { id: 'titan', name: 'TITAN', min: 75, max: 87, dark: true, bg: 'linear-gradient(145deg,#2E323A 0%,#21252C 55%,#181B21 100%)', border: 'rgba(216,224,236,0.24)', accent: '#DDE3EC', bar: '#C8D2E0', badge: 'Stufe V' },
  { id: 'obsidian', name: 'OBSIDIAN', min: 88, max: 95, dark: true, bg: 'linear-gradient(145deg,#0E121B 0%,#151D2E 48%,#090C12 100%)', border: 'rgba(165,198,245,0.42)', accent: '#C4DCFF', bar: '#9CC2F8', badge: 'Stufe VI' },
  { id: 'apex', name: 'APEX', min: 96, max: 100, dark: true, bg: 'linear-gradient(145deg,#070708 0%,#16120B 48%,#050506 100%)', border: 'rgba(232,199,122,0.68)', accent: '#F3D892', bar: '#E8C77A', badge: 'End-Level' },
];
const TIER_IDS = INDEX_TIERS.map((t) => t.id);
const tierRank = (id) => Math.max(0, TIER_IDS.indexOf(id));
const tierOf = (score) => INDEX_TIERS.find((t) => num0(score) >= t.min && num0(score) <= t.max) || INDEX_TIERS[0];
const VERIFIED_SRC = new Set(['gps', 'health', 'healthkit', 'gpx', 'watch']);
const actT = (a) => (a && Number.isFinite(+a.start) ? +a.start : NaN);
/** Hard-Challenge-Index 0–100 (4 Säulen à 0–100, Mittelwert) inkl. Verifizierungs- & Langzeit-Gates; APEX nur mit allen 4 Säulen ≥ 92 */
const calcAthleteIndex = (activities = [], profile = {}) => {
  const now = Date.now(), dayMs = 86400000;
  const list = (Array.isArray(activities) ? activities : []).filter((a) => a && Number.isFinite(actT(a)) && actT(a) <= now + 60000);
  const in30 = list.filter((a) => now - actT(a) <= 30 * dayMs); const in90 = list.filter((a) => now - actT(a) <= 90 * dayMs);
  const kmOf = (a) => Math.max(0, num0(a.km)); const minOf = (a) => Math.max(0, num0(a.min));
  const fin = (x) => (Number.isFinite(x) ? x : 0);
  const km30 = in30.reduce((s, a) => s + kmOf(a), 0); const hrs30 = in30.reduce((s, a) => s + minOf(a) / 60, 0);
  const effLoad = km30 + hrs30 * 7.5;
  // 1) Volumen (0–100): 520 Einheiten (~520 km oder ~69 Std. in 30 Tagen) für 100
  const vol = fin(Math.round(Math.min(100, 100 * Math.pow(Math.min(1, effLoad / 520), 0.72))));
  // 2) Konstanz (0–100): 12 aktive Wochen (90 T.) + 25 aktive Tage (30 T.)
  const weekKey = (t) => { const y = new Date(t).getUTCFullYear(); return `${y}-${Math.floor((t - Date.UTC(y, 0, 1)) / (7 * dayMs))}`; };
  const activeWeeks12 = new Set(in90.map((a) => weekKey(actT(a)))).size;
  const activeDays30 = new Set(in30.map((a) => new Date(actT(a)).toISOString().slice(0, 10))).size;
  const consistency = fin(Math.round(Math.min(100, 60 * Math.min(1, activeWeeks12 / 12) + 40 * Math.min(1, activeDays30 / 25))));
  // 3) Leistung (0–100): Ultra-Distanz (50 km+), 5-km+-Tempo (sub 3:35 /km) oder Gym-Relativkraft (2,0× KG)
  const maxKm = in90.reduce((m, a) => Math.max(m, kmOf(a)), 0);
  const distPts = maxKm >= 50 ? 100 : maxKm >= 42 ? 88 : maxKm >= 21 ? 62 : maxKm >= 10 ? 36 : maxKm > 0 ? Math.min(32, maxKm * 3.2) : 0;
  const paceOf = (a) => (kmOf(a) > 0 && minOf(a) > 0 ? (minOf(a) * 60) / kmOf(a) : 0);
  const fastRuns = in90.filter((a) => (a.sport === 'run' || a.sport === 'trail') && kmOf(a) >= 5 && paceOf(a) >= 180 && paceOf(a) <= 540);
  const bestPace = fastRuns.length ? Math.min(...fastRuns.map(paceOf)) : 0;
  const pacePts = bestPace ? Math.max(0, Math.min(100, ((450 - bestPace) / (450 - 215)) * 100)) : 0;
  const body = (profile && profile.body) || {};
  const bw = num0(body.weight_kg) > 30 ? num0(body.weight_kg) : 75;
  const bestRel = fin(in90.reduce((m, a) => Math.max(m, e1rm(a.prWeight, a.prReps) / bw), 0));
  const strPts = bestRel > 0 ? Math.min(100, Math.max(0, ((bestRel - 0.5) / 1.5) * 100)) : 0;
  const performance = fin(Math.round(Math.max(distPts, pacePts, strPts)));
  const perfBy = performance <= 0 ? 'dist' : strPts >= distPts && strPts >= pacePts ? 'str' : pacePts >= distPts ? 'pace' : 'dist';
  // 4) Intensität (0–100): 14 harte Einheiten + 3 Sportarten in 30 Tagen
  const hard30 = in30.filter((a) => num0(a.rpe) >= 7.5 || kmOf(a) >= 15 || minOf(a) >= 75).length;
  const sports30 = new Set(in30.map((a) => a.sport).filter(Boolean)).size;
  const intensity = fin(Math.round(Math.min(100, 76 * Math.min(1, hard30 / 14) + 24 * Math.min(1, sports30 / 3))));
  // Verifizierungs-Quote (Live-GPS, Apple Health, GPX vs. manuell)
  const verified30 = in30.filter((a) => VERIFIED_SRC.has(String(a.source || '').toLowerCase())).length;
  const verifiedRatio = in30.length ? verified30 / in30.length : 0;
  let raw = Math.round((vol + consistency + performance + intensity) / 4); let gateHint = '';
  const minPillar = Math.min(vol, consistency, performance, intensity);
  if (raw >= 60 && verifiedRatio < 0.5) { raw = 59; gateHint = 'PLATIN: 50 % GPS/Watch'; }
  else if (raw >= 88 && (verifiedRatio < 0.8 || activeWeeks12 < 8)) { raw = 87; gateHint = 'OBSIDIAN: 80 % verif. · 8 Wo.'; }
  else if (raw >= 96 && (minPillar < 92 || activeWeeks12 < 10 || verifiedRatio < 0.85)) { raw = 95; gateHint = 'APEX: alle 4 Werte ≥ 92 · 10 Wo.'; }
  const score = Math.max(0, Math.min(100, Number.isFinite(raw) ? raw : 0));
  return {
    score, gateHint, verifiedRatio, verified30, n30: in30.length, n90: in90.length, activeWeeks12, activeDays30, hard30, sports30,
    km30: Math.round(km30 * 10) / 10, hrs30: Math.round(hrs30 * 10) / 10, maxKm: Math.round(maxKm * 10) / 10, bestPace, bestRel, perfBy,
    pillars: { vol, consistency, performance, intensity },
  };
};

/* ── Physiologie-Engine (Mifflin-St Jeor, Karvonen, MET, Daniels-VO2max) ───── */
const SPORT_MET = {
  run: 9.8, trail: 10.5, walk: 3.8, hike: 6.0, bike: 7.5, swim: 8.3, row: 7.0, strength: 5.5, hybrid: 9.5, calisthenics: 6.5, climb: 7.5,
  combat: 9.0, martial: 9.0, basketball: 8.0, padel: 6.5, tennis: 7.3, football: 8.5, volleyball: 4.5, yoga: 3.0, mobility: 3.0,
};
const calcPhysiology = (p = {}) => {
  const w = num0(p.weight_kg) > 30 ? num0(p.weight_kg) : 0;
  const h = num0(p.height_cm) > 100 ? num0(p.height_cm) : 0;
  const age = num0(p.age) > 12 ? num0(p.age) : 24;
  const sex = ['male', 'female', 'diverse'].includes(p.sex) ? p.sex : 'male';
  const rhr = num0(p.resting_hr) >= 35 && num0(p.resting_hr) <= 110 ? num0(p.resting_hr) : 60;
  const hrMax = Math.round(208 - 0.7 * age);
  const hrr = Math.max(40, hrMax - rhr);
  const zones = [
    { z: 'Z1', label: 'Regeneration', min: Math.round(rhr + hrr * 0.5), max: Math.round(rhr + hrr * 0.6) },
    { z: 'Z2', label: 'Grundlage', min: Math.round(rhr + hrr * 0.6), max: Math.round(rhr + hrr * 0.7) },
    { z: 'Z3', label: 'Tempo', min: Math.round(rhr + hrr * 0.7), max: Math.round(rhr + hrr * 0.8) },
    { z: 'Z4', label: 'Schwelle', min: Math.round(rhr + hrr * 0.8), max: Math.round(rhr + hrr * 0.9) },
    { z: 'Z5', label: 'Maximal', min: Math.round(rhr + hrr * 0.9), max: hrMax },
  ];
  const bmr = w && h ? Math.round(10 * w + 6.25 * h - 5 * age + (sex === 'female' ? -161 : sex === 'diverse' ? -78 : 5)) : null;
  const tdee = bmr ? Math.round(bmr * 1.55) : null;
  const bmi = w && h ? Number((w / ((h / 100) ** 2)).toFixed(1)) : null;
  return { ready: Boolean(w && h), w, h, age, sex, rhr, hrMax, zones, bmr, tdee, bmi };
};
const calcActivityCalories = (act, body) => {
  const w = num0(body && body.weight_kg) > 30 ? num0(body.weight_kg) : 74;
  const km = Math.max(0, num0(act && act.km)); const mins = Math.max(0, num0(act && act.min));
  const sp = (act && act.sport) || 'run';
  if ((sp === 'run' || sp === 'trail') && km > 0) return Math.round(w * km * 1.036);
  if ((sp === 'walk' || sp === 'hike') && km > 0) return Math.round(w * km * 0.74);
  const met = SPORT_MET[sp] || 6.5;
  return mins > 0 ? Math.round(met * w * (mins / 60)) : 0;
};
const recoveryHours = (effort) => Math.round(Math.min(72, Math.max(8, (num0(effort) || 5) * 4.8)));
const actCal = (a, body) => (num0(a && a.kcal) > 0 ? Math.round(num0(a.kcal)) : num0(a && a.cal) > 0 ? Math.round(num0(a.cal)) : calcActivityCalories(a, body));
/** VO2max nach Daniels/Gilbert aus dem besten Lauf ≥ 1,5 km (90 Tage), begrenzt auf 28–80 */
function estVo2max(acts, now = Date.now()) {
  let best = 0;
  (acts || []).forEach((a) => {
    if (!a || a.sport !== 'run' || !(now - actT(a) <= 90 * 86400000)) return;
    const km = num0(a.km), t = num0(a.min); if (km < 1.5 || t <= 0) return;
    const pace = (t * 60) / km; if (pace < 150 || pace > 600) return;
    const v = (km * 1000) / t; const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v;
    const pct = 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
    const x = pct > 0 ? vo2 / pct : 0; if (Number.isFinite(x) && x > best) best = x;
  });
  return best ? Math.round(clamp(best, 28, 80) * 10) / 10 : null;
}
const bodyOf = (profile) => ({ ...((profile && profile.body) || {}), age: profile && profile.age });

const BODY_FOCI = [['endurance', 'Ausdauer'], ['strength', 'Kraft'], ['hybrid', 'Hybrid'], ['definition', 'Definition']];
/** Körperdaten (privat, nur Berechnungen) – live mit Grundumsatz, Tagesbedarf & Max-Puls */
function BodyDataForm({ p, set }) {
  const b = p && p.body && typeof p.body === 'object' ? p.body : {};
  const put = (patch) => set({ body: { ...b, ...patch } });
  const ph = calcPhysiology({ ...b, age: p && p.age });
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-start gap-1.5 rounded-[16px] bg-[#F3F1EC] px-3 py-2.5 text-[12.5px] leading-snug text-[#5E6168]"><Lock size={13} className="mt-[2px] shrink-0" /> Bleibt privat – wird nie öffentlich im Profil angezeigt, nur für Kalorien, Belastung & Zonen genutzt.</p>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Größe (cm)" inputMode="numeric" value={b.height_cm || ''} placeholder="178" onChange={(e) => put({ height_cm: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
        <Field label="Gewicht (kg)" inputMode="decimal" value={b.weight_kg || ''} placeholder="74" onChange={(e) => put({ weight_kg: e.target.value.replace(',', '.').replace(/[^\d.]/g, '').slice(0, 5) })} />
      </div>
      <Segmented value={['male', 'female', 'diverse'].includes(b.sex) ? b.sex : 'male'} onChange={(v) => put({ sex: v })} label="Geschlecht" options={[{ value: 'male', label: 'Männlich' }, { value: 'female', label: 'Weiblich' }, { value: 'diverse', label: 'Divers' }]} />
      <Field label="Ruhepuls (optional, bpm)" inputMode="numeric" value={b.resting_hr || ''} placeholder="58" onChange={(e) => put({ resting_hr: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
      <div>
        <p className="mb-1.5 px-1 text-[12px] font-semibold text-[#686C72]">Trainingsfokus</p>
        <div className="flex flex-wrap gap-1.5">{BODY_FOCI.map(([v, l]) => <Chip key={v} small active={(b.goal_focus || 'hybrid') === v} onClick={() => put({ goal_focus: v })}>{l}</Chip>)}</div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[['Grundumsatz', ph.bmr ? ph.bmr.toLocaleString('de-DE') : '–', 'kcal'], ['Tagesbedarf', ph.tdee ? ph.tdee.toLocaleString('de-DE') : '–', 'kcal'], ['Max-Puls', String(ph.hrMax), 'bpm']].map(([k, v, u]) => (
          <div key={k} className="rounded-[16px] bg-[rgba(24,26,29,.05)] px-2 py-2.5"><span className="tnum block text-[17px] font-semibold">{v}<span className="ml-0.5 text-[10.5px] font-medium text-[#686C72]">{u}</span></span><span className="text-[11px] text-[#686C72]">{k}</span></div>
        ))}
      </div>
    </div>
  );
}

/** Prestige-Karte: Quiet-Luxury-Material je Stufe (Satin · Liquid Glass · gebürstetes Titan · Eis-Rauchglas · Sovereign Noir) */
function PrestigeCard({ idx, tier, score, big = false, details = false }) {
  const t = tier || INDEX_TIERS[0]; const apex = t.id === 'apex';
  const ink = t.dark ? '#F4F1EA' : '#161618';
  const P4 = idx && idx.pillars ? idx.pillars : { vol: 0, consistency: 0, performance: 0, intensity: 0 };
  const rows = [['Volumen', P4.vol], ['Konstanz', P4.consistency], ['Leistung', P4.performance], ['Intensität', P4.intensity]];
  const sc = clamp(Math.round(num0(Number.isFinite(score) ? score : idx ? idx.score : 0)), 0, 100);
  const card = (
    <section className={`pcard pm-${t.id} rounded-[28px] ${big ? 'p-[22px]' : 'p-[18px]'}`}
      style={{ background: t.bg, color: ink, boxShadow: `inset 0 0 0 1px ${t.border}, inset 0 1px 0 rgba(255,255,255,${t.dark ? 0.08 : 0.8}), 0 16px 32px -20px rgba(24,26,29,${t.dark ? 0.6 : 0.3})` }}>
      {apex && <MetronomeA size={big ? 190 : 150} color={t.accent} className="pcard-wm pointer-events-none absolute -bottom-6 -right-4" />}
      <div className="relative z-[2] flex items-start gap-4">
        <div className="shrink-0">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em]" style={{ opacity: 0.58 }}>Athleten-Index</p>
          <p className={`tnum mt-1 font-semibold leading-[0.9] tracking-[-0.05em] ${big ? 'text-[76px]' : 'text-[64px]'}`}
            style={{ color: apex ? t.accent : undefined, textShadow: apex ? '0 0 24px rgba(243,216,146,.30), 0 1px 0 rgba(0,0,0,.6)' : t.dark ? '0 1px 0 rgba(0,0,0,.55)' : '0 1px 0 rgba(255,255,255,.8)' }}><RollingNumber value={String(sc).padStart(2, '0')} /></p>
          <p className="mt-1.5 text-[12px] font-bold uppercase tracking-[0.18em]" style={{ color: t.accent }}>{t.name}</p>
          <p className="text-[11px] font-medium" style={{ opacity: 0.58 }}>{t.badge}</p>
        </div>
        <div className="min-w-0 flex-1 pt-1">
          {rows.map(([l, v]) => (
            <div key={l} className="mb-[7px]">
              <div className="flex justify-between text-[11px] font-semibold"><span style={{ opacity: 0.6 }}>{l}</span><span className="tnum">{clamp(Math.round(num0(v)), 0, 100)}</span></div>
              <div className="mt-[3px] h-[3px] overflow-hidden rounded-full" style={{ background: t.dark ? 'rgba(255,255,255,.13)' : 'rgba(24,26,29,.10)' }}>
                <span className="block h-full origin-left rounded-full" style={{ background: t.bar || t.accent, transform: `scaleX(${clamp(num0(v) / 100, 0, 1)})`, transition: 'transform .9s cubic-bezier(.22,1,.36,1)' }} />
              </div>
            </div>
          ))}
          {details && <p className="mt-1 flex items-center justify-end gap-0.5 text-[11.5px] font-semibold" style={{ opacity: 0.66 }}>Details <ChevronRight size={13} /></p>}
        </div>
      </div>
    </section>
  );
  return apex ? <div className="apex-rim">{card}</div> : card;
}

function AthleteIndexCard({ className = '', watch = false }) {
  const { uid, data, profile, setProfile } = useApp();
  const [open, setOpen] = useState(false); const [unlock, setUnlock] = useState(null);
  const acts = data && data.activities;
  const idx = useMemo(() => calcAthleteIndex(acts, profile), [acts, profile]);
  const tier = tierOf(idx.score);
  useEffect(() => {
    if (!watch || !uid || !idx.n90) return;
    let stored = 'bronze'; try { stored = localStorage.getItem(`cadence.v2.tier.${uid}`) || 'bronze'; } catch { /* privater Modus */ }
    const best = tierRank(profile.tier) > tierRank(stored) ? profile.tier : stored;
    if (tierRank(tier.id) > tierRank(best)) { setUnlock(tier.id); Analytics.track(EV.TIER_UNLOCKED, { tier: tier.id, score: idx.score }); }
  }, [watch, uid, tier.id, idx.n90]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) Analytics.track(EV.INDEX_VIEWED, { tier: tier.id, score: idx.score }); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const closeUnlock = () => {
    const id = unlock; setUnlock(null);
    if (!id) return;
    try { localStorage.setItem(`cadence.v2.tier.${uid}`, id); } catch { /* privater Modus */ }
    if (tierRank(id) > tierRank(profile.tier)) setProfile({ tier: id });
  };
  const onKey = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true); } };
  return (
    <>
      <GlassTiltCard className={`rounded-[28px] ${className}`}>
        <div role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={onKey} aria-label={`Athleten-Index ${idx.score} von 100, Stufe ${tier.name} – Details öffnen`} className="cursor-pointer rounded-[28px] outline-none">
          <PrestigeCard idx={idx} tier={tier} details />
        </div>
      </GlassTiltCard>
      <IndexDetailSheet open={open} onClose={() => setOpen(false)} idx={idx} tier={tier} />
      <AnimatePresence>{unlock && <TierUnlockOverlay key={unlock} tierId={unlock} idx={idx} onClose={closeUnlock} />}</AnimatePresence>
    </>
  );
}

const n1 = (x) => { const v = num0(x); return de(v, Number.isInteger(v) ? 0 : 1); };
const SHAKE_X = [0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translate3d(${x}px,0,0)` }));
function IndexDetailSheet({ open, onClose, idx, tier }) {
  const { profile, setProfile, data, notify } = useApp();
  const reduce = useReducedMotion();
  const [show, setShow] = useState(null); const [editBody, setEditBody] = useState(false); const [info, setInfo] = useState(false);
  useEffect(() => { if (!open) setInfo(false); }, [open]);
  const acts = (data && data.activities) || [];
  const now = Date.now();
  const body = profile.body || {};
  const ph = calcPhysiology(bodyOf(profile));
  const next = INDEX_TIERS[tierRank(tier.id) + 1] || null;
  const toNext = next ? Math.max(0, next.min - idx.score) : 0;
  const prog = next ? clamp((idx.score - tier.min) / Math.max(1, next.min - tier.min), 0, 1) : 1;
  const kcal7 = acts.filter((a) => Number.isFinite(actT(a)) && now - actT(a) <= 7 * 86400000).reduce((s, a) => s + actCal(a, body), 0);
  const recLeft = acts.reduce((m, a) => {
    if (!Number.isFinite(actT(a)) || now - actT(a) > 4 * 86400000) return m;
    const rec = num0(a.rec) > 0 ? num0(a.rec) : recoveryHours(a.rpe); const end = actT(a) + Math.max(0, num0(a.min)) * 60000;
    return Math.max(m, rec - (now - end) / 3600000);
  }, 0);
  const vo2 = estVo2max(acts, now);
  const bw = num0(body.weight_kg) > 30 ? num0(body.weight_kg) : 0;
  const relBest = bw ? prBoard(acts).reduce((m, x) => Math.max(m, x.v / bw), 0) : 0;
  const P4 = idx.pillars;
  const perf = idx.perfBy === 'str' && num0(idx.bestRel) > 0 ? `${de(num0(idx.bestRel), 2)}× KG` : idx.perfBy === 'pace' && num0(idx.bestPace) > 0 ? `Pace ${paceStr(idx.bestPace)} /km` : `Best ${n1(idx.maxKm)} km`;
  const pillars = [
    ['Volumen', P4.vol, `${n1(idx.km30)} km · ${n1(idx.hrs30)} Std.`],
    ['Konstanz', P4.consistency, `${num0(idx.activeWeeks12)}/12 Wo. · ${num0(idx.activeDays30)} ${idx.activeDays30 === 1 ? 'Tag' : 'Tage'}`],
    ['Leistung', P4.performance, perf],
    ['Intensität', P4.intensity, `${num0(idx.hard30)} hart · ${num0(idx.sports30)} ${idx.sports30 === 1 ? 'Sport' : 'Sportarten'}`],
  ];
  const unlocked = Math.max(tierRank(tier.id), tierRank(profile.tier));
  const denied = (e, t) => {
    Haptics.tap(); notify(`Erreiche ${t.min} Punkte zum Freischalten`, Lock);
    const el = e.currentTarget; if (!reduce && el && typeof el.animate === 'function') el.animate(SHAKE_X, { duration: 340, easing: 'ease-out' });
  };
  const head = (
    <span className="flex items-center gap-1.5">
      <IconBtn label="Info zum Athleten-Index" onClick={() => setInfo((v) => !v)} size={34} tone="soft" aria-expanded={info}><Info size={16} /></IconBtn>
      <IconBtn label="Schließen" onClick={onClose} size={34} tone="soft"><X size={17} /></IconBtn>
    </span>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Athleten-Index" right={head}>
      <div className="relative px-4 pb-4">
        <AnimatePresence>
          {info && (
            <motion.button type="button" key="info" onClick={() => setInfo(false)} aria-label="Info schließen"
              initial={reduce ? false : { opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.18 }}
              className="ink absolute right-4 top-0 z-20 w-[248px] origin-top-right rounded-[20px] px-4 py-3 text-left text-[12.5px] leading-snug shadow-[0_18px_40px_-18px_rgba(24,26,29,.7)]">
              <span className="block">· 4 Werte je 0–100, Index = Mittelwert</span>
              <span className="mt-1 block">· Nur echte Einheiten der letzten 30–90 Tage</span>
              <span className="mt-1 block">· Hohe Stufen brauchen GPS-/Watch-Belege</span>
            </motion.button>
          )}
        </AnimatePresence>
        <GlassTiltCard className="rounded-[28px]"><PrestigeCard idx={idx} tier={tier} big /></GlassTiltCard>
        <div className="mt-3 px-1">
          <div className="flex justify-between text-[12.5px] font-semibold"><span>{next ? `Noch ${toNext} bis ${next.name}` : 'Höchste Stufe'}</span><span className="tnum text-[#686C72]">{idx.score}/100</span></div>
          <div className="mt-1.5 h-[4px] overflow-hidden rounded-full bg-[rgba(24,26,29,.08)]"><span className="block h-full origin-left rounded-full bg-[#161618]" style={{ transform: `scaleX(${prog})`, transition: 'transform .9s cubic-bezier(.22,1,.36,1)' }} /></div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 px-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(24,26,29,.06)] px-3 py-1.5 text-[12.5px] font-semibold"><ShieldCheck size={14} /> Verifiziert · <span className="tnum">{Math.round(clamp(num0(idx.verifiedRatio), 0, 1) * 100)} %</span></span>
          {idx.gateHint && <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(194,80,45,.08)] px-3 py-1.5 text-[12.5px] font-semibold text-[#8A3A1E]"><Lock size={13} /> {idx.gateHint}</span>}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {pillars.map(([k, v, f]) => (
            <div key={k} className="card rim rounded-[20px] px-3.5 py-3">
              <div className="flex items-baseline justify-between gap-2"><span className="text-[12.5px] font-semibold text-[#5E6168]">{k}</span><span className="tnum text-[21px] font-semibold leading-none tracking-[-0.02em]">{clamp(Math.round(num0(v)), 0, 100)}</span></div>
              <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-[rgba(24,26,29,.08)]"><span className="block h-full origin-left rounded-full bg-[#161618]" style={{ transform: `scaleX(${clamp(num0(v) / 100, 0, 1)})`, transition: 'transform .9s cubic-bezier(.22,1,.36,1)' }} /></div>
              <p className="mt-1.5 truncate text-[11.5px] text-[#686C72]">{f}</p>
            </div>
          ))}
        </div>
        <div className="card rim mt-3 rounded-[24px] p-4">
          <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-[14.5px] font-semibold"><HeartPulse size={15} /> Körper & Physiologie</span>
            <button type="button" onClick={() => setEditBody((v) => !v)} className="tap text-[12.5px] font-semibold text-[#686C72]">{editBody || !ph.ready ? 'Schließen' : 'Bearbeiten'}</button></div>
          {(editBody || !ph.ready) && <div className="mt-3"><BodyDataForm p={profile} set={setProfile} /></div>}
          {ph.ready && !editBody && (
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[['Grundumsatz', ph.bmr.toLocaleString('de-DE'), 'kcal'], ['Tagesbedarf', ph.tdee.toLocaleString('de-DE'), 'kcal'], ['Aktiv · 7 T.', Math.round(num0(kcal7)).toLocaleString('de-DE'), 'kcal'],
                ['Erholung', recLeft > 0.5 ? String(Math.round(recLeft)) : 'erholt', recLeft > 0.5 ? 'Std.' : ''], ['VO2max', vo2 ? de(vo2) : '—', vo2 ? 'ml/kg' : ''], ['Relativkraft', relBest ? `${de(relBest, 2)}×` : '—', relBest ? 'KG' : '']].map(([k, v, u]) => (
                <div key={k} className="rounded-[16px] bg-[rgba(24,26,29,.05)] px-1.5 py-2.5"><span className="tnum block truncate text-[16px] font-semibold">{v}{u && <span className="ml-0.5 text-[10px] font-medium text-[#686C72]">{u}</span>}</span><span className="text-[11px] text-[#686C72]">{k}</span></div>
              ))}
            </div>
          )}
          <p className="mt-3 text-[12.5px] font-semibold">Puls-Zonen <span className="font-medium text-[#686C72]">· Max {ph.hrMax} · Ruhe {ph.rhr}</span></p>
          {ph.zones.map((z, i) => (
            <div key={z.z} className="mt-1.5 flex items-center gap-2.5 text-[12.5px]">
              <span className="w-7 font-semibold">{z.z}</span>
              <span className="h-[6px] flex-1 overflow-hidden rounded-full bg-[rgba(24,26,29,.07)]"><span className="block h-full origin-left rounded-full bg-[#161618]" style={{ transform: `scaleX(${0.2 + i * 0.2})`, opacity: 0.35 + i * 0.16 }} /></span>
              <span className="w-[86px] text-[#686C72]">{z.label}</span>
              <span className="tnum w-[70px] text-right font-semibold">{z.min}–{z.max}</span>
            </div>
          ))}
        </div>
        <p className="mb-2 mt-5 px-1 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">Stufen</p>
        <div className="noscroll -mx-4 flex snap-x gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1" data-nodrag>
          {INDEX_TIERS.map((t) => {
            const got = tierRank(t.id) <= unlocked; const cur = t.id === tier.id;
            return got ? (
              <button key={t.id} type="button" data-tier={t.id} onClick={() => { Haptics.tap(); setShow(t.id); }} aria-label={`${t.name} – Aufstieg erneut ansehen`}
                className={`tap relative h-[78px] w-[112px] shrink-0 snap-start overflow-hidden rounded-[18px] px-3 py-2.5 text-left ${cur ? 'ring-2 ring-[#161618] ring-offset-2 ring-offset-[#FBF9F4]' : ''}`}
                style={{ background: t.bg, color: t.dark ? '#F4F1EA' : '#161618', boxShadow: `inset 0 0 0 1px ${t.border}` }}>
                <span className="block text-[11.5px] font-bold tracking-[0.14em]" style={{ color: t.accent }}>{t.name}</span>
                <span className="block text-[10.5px] opacity-70">ab {t.min}</span>
                <span className="absolute bottom-2 left-3 text-[10px] font-semibold opacity-80">{cur ? 'Aktuell' : 'Erreicht'}</span>
              </button>
            ) : (
              <button key={t.id} type="button" data-tier={t.id} data-locked="true" onClick={(e) => denied(e, t)} aria-label={`${t.name} gesperrt – ab ${t.min} Punkten`}
                className="tier-lock relative h-[78px] w-[112px] shrink-0 snap-start overflow-hidden rounded-[18px] px-3 py-2.5 text-left text-[#8C9096]">
                <Lock size={14} />
                <span className="mt-1.5 block text-[11.5px] font-bold tracking-[0.14em]">{t.name}</span>
                <span className="block text-[10.5px]">ab {t.min}</span>
              </button>
            );
          })}
        </div>
      </div>
      <AnimatePresence>{show && <TierUnlockOverlay key={show} tierId={show} idx={idx} onClose={() => setShow(null)} />}</AnimatePresence>
    </Sheet>
  );
}

const TU_PARTS = 20;
/** Level-up: Aufbau (Wackeln + Spannungsringe) → Einschlag (Feder, Druckwellen, Metall-Partikel, Lichtsweep) → greifbare 3D-Karte */
function TierUnlockOverlay({ tierId, idx, onClose }) {
  const { profile, training: tr, notify } = useApp();
  const reduce = !!useReducedMotion();
  const t = INDEX_TIERS.find((x) => x.id === tierId) || INDEX_TIERS[0];
  const prev = INDEX_TIERS[Math.max(0, tierRank(t.id) - 1)];
  const [phase, setPhase] = useState(reduce ? 2 : 0);
  const cb = useRef(onClose); cb.current = onClose;
  const stage = useRef(null); const tilt = useRef(null); const parts = useRef([]); const drag = useRef(null);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') cb.current(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  // Choreografie + eskalierende Haptik (0–650 ms Aufbau, 650 ms Einschlag, ab 1250 ms interaktiv)
  useEffect(() => {
    if (reduce) { setPhase(2); Haptics.success(); return undefined; }
    const T = []; const at = (ms, fn) => T.push(setTimeout(fn, ms));
    Haptics.rumble([18, 90, 22, 75, 28, 60, 36, 45, 55]);
    [120, 260, 380, 480, 560].forEach((ms) => at(ms, Haptics.micro));
    at(650, () => { setPhase(1); try { SoundEngine.impact(); } catch { /* still */ } });
    at(660, Haptics.impact);
    at(1250, () => setPhase(2));
    return () => T.forEach(clearTimeout);
  }, [reduce]);
  // Metall-Partikel: vx/vy, Luftwiderstand 0,95, leichte Gravitation, Rotation – nur transform/opacity
  const fired = phase >= 1;
  useEffect(() => {
    if (!fired || reduce) return undefined;
    const els = parts.current.filter(Boolean); const box = stage.current && stage.current.getBoundingClientRect();
    if (!els.length) return undefined;
    const hw = box && box.width > 0 ? box.width / 2 : 170, hh = box && box.height > 0 ? box.height / 2 : 100;
    const ps = els.map((el, i) => {
      const ang = (i / els.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const cx = Math.cos(ang), cy = Math.sin(ang);
      const k = Math.min(hw / Math.max(1e-3, Math.abs(cx)), hh / Math.max(1e-3, Math.abs(cy)));
      const sp = 5 + Math.random() * 6.5;
      return { el, x: cx * k, y: cy * k, vx: cx * sp, vy: cy * sp - 1.6, r: Math.random() * 360, vr: (Math.random() - 0.5) * 26, life: 0, ttl: 850 + Math.random() * 650 };
    });
    let raf = 0; let last = performance.now();
    const step = (now) => {
      const dt = Math.min(48, Math.max(0, num0(now - last))); last = now; const f = dt / 16.667; const air = Math.pow(0.95, f); let alive = 0;
      for (const p of ps) {
        if (p.life >= p.ttl) continue;
        p.life += dt;
        if (p.life >= p.ttl) { p.el.style.opacity = '0'; continue; }
        alive++;
        p.vx *= air; p.vy = p.vy * air + 0.22 * f; p.x += p.vx * f; p.y += p.vy * f; p.r += p.vr * f;
        p.el.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0) rotate(${p.r.toFixed(0)}deg)`;
        p.el.style.opacity = clamp((1 - p.life / p.ttl) * 1.4, 0, 1).toFixed(2);
      }
      if (alive) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [fired, reduce]);
  // Phase 3: Karte greifen & kippen (±14°), Lichtreflex über CSS-Variablen – keine Re-Renders
  const setVars = (el, rx, ry, gx, gy, go) => { el.style.setProperty('--rx', `${rx.toFixed(2)}deg`); el.style.setProperty('--ry', `${ry.toFixed(2)}deg`); el.style.setProperty('--gx', `${gx.toFixed(1)}%`); el.style.setProperty('--gy', `${gy.toFixed(1)}%`); el.style.setProperty('--go', String(go)); };
  const onMove = (e) => {
    const r = drag.current; const el = tilt.current; if (!r || !el || !(r.width > 0) || !(r.height > 0)) return;
    const nx = clamp((num0(e.clientX) - r.left) / r.width, 0, 1) * 2 - 1, ny = clamp((num0(e.clientY) - r.top) / r.height, 0, 1) * 2 - 1;
    setVars(el, -ny * 14, nx * 14, nx * 22, ny * 22, 1);
  };
  const onDown = (e) => {
    const el = tilt.current; if (phase < 2 || reduce || !el) return;
    drag.current = el.getBoundingClientRect(); el.classList.add('drag');
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    onMove(e);
  };
  const onUp = () => { const el = tilt.current; drag.current = null; if (!el) return; el.classList.remove('drag'); setVars(el, 0, 0, 0, 0, 0); };
  const score = tierOf(idx.score).id === t.id ? idx.score : t.min;
  const share = () => exportStoryCard({
    dark: t.dark, file: `index-${t.id}`, kicker: 'Athleten-Index · Neue Stufe', title: t.name, subtitle: `${score} / 100 · ${t.badge}`,
    stats: [['Volumen', `${idx.pillars.vol}/100`], ['Konstanz', `${idx.pillars.consistency}/100`], ['Leistung', `${idx.pillars.performance}/100`]], tr, username: profile.username,
  }, notify);
  const shown = phase === 0 ? prev : t;
  return createPortal(
    <motion.div className="fixed inset-0 z-[400] flex flex-col items-center justify-center px-6 text-center" role="dialog" aria-modal="true" aria-label={`Freigeschaltet: ${t.name}`}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.3 }}
      style={{ background: 'rgba(10,11,14,.78)', backdropFilter: 'blur(22px) saturate(1.2)', WebkitBackdropFilter: 'blur(22px) saturate(1.2)' }}>
      <div ref={stage} className="tu-stage">
        <div className={`tu-fx ${phase === 0 ? 'tu-tense' : 'tu-wave'}`} aria-hidden="true">
          <span style={phase === 0 ? undefined : { borderColor: t.accent }} />
          <span style={phase === 0 ? { animationDelay: '.08s' } : { borderColor: t.border, animationDelay: '.12s' }} />
        </div>
        {!reduce && <div className="tu-parts" aria-hidden="true">{Array.from({ length: TU_PARTS }, (_, i) => <i key={i} ref={(el) => { parts.current[i] = el; }} className="tu-p" style={{ background: `linear-gradient(90deg,${t.accent},${t.bar || t.accent})` }} />)}</div>}
        <div className={phase === 0 && !reduce ? 'tu-shake' : phase === 1 ? 'tu-slam' : ''}>
          <div ref={tilt} className="tu-tilt" style={{ touchAction: phase >= 2 ? 'none' : 'auto', cursor: phase >= 2 ? 'grab' : 'default' }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onLostPointerCapture={onUp}>
            <div className={`tu-sweep ${phase >= 1 ? 'go' : ''}`}>
              <PrestigeCard idx={idx} tier={shown} score={phase === 0 ? clamp(num0(idx.score), shown.min, shown.max) : score} big />
              <span className="tu-glare" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
      <div className={`relative mt-8 flex w-full max-w-[360px] flex-col items-center ${phase >= 2 ? 'tu-rise' : 'pointer-events-none opacity-0'}`} aria-hidden={phase < 2}>
        <p className="text-[11.5px] font-bold uppercase tracking-[0.3em] text-white/55">Freigeschaltet</p>
        <h2 className="mt-1 text-[40px] font-bold leading-none tracking-[0.16em]" style={{ color: t.dark ? t.accent : '#FBF9F4' }}>{t.name}</h2>
        <div className="mt-7 flex w-full flex-col gap-2.5">
          <Press onClick={share} className="flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-white/10 text-[15px] font-semibold text-white" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.22)' }}><Share size={16} /> Als Story teilen</Press>
          <Press onClick={onClose} className="flex h-[50px] w-full items-center justify-center rounded-full bg-[#FBF9F4] text-[15px] font-semibold text-[#161618]">Weiter</Press>
        </div>
      </div>
    </motion.div>,
    document.body,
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
      <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#686C72]">Profil freischalten · {(hasPhoto ? 1 : 0) + Math.min(2, done.length)} von 3</p>
      <h2 className="mt-1.5 text-[24px] font-bold leading-[1.1] tracking-[-0.03em]">1 Foto + 2 kurze Antworten → Matches freischalten</h2>
      <p className="mt-1.5 text-[13.5px] leading-snug text-[#5E6168]">Dauert eine Minute. Erst dann siehst du Profile – und andere sehen dich.</p>
      {!hasPhoto && (
        <Press onClick={() => input.current && input.current.click()} disabled={busy} className="soft mt-4 flex h-[48px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold">
          {busy ? <Loader2 size={17} className="spin" /> : <Camera size={17} />} Foto hinzufügen
        </Press>
      )}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onFile} />
      {done.length < 2 && (
        <div className="mt-3 flex flex-col gap-2.5">
          {prompts.map((x, i) => <PromptEditor key={i} idx={i} value={x} exclude={prompts[1 - i].q} onChange={(v) => setPrompts((ps) => ps.map((o, j) => (j === i ? { q: v.q, a: String(v.a || '').slice(0, 140) } : o)))} />)}
          {err && <p role="alert" className="px-1 text-[13px] font-medium text-[#D70015]">{err}</p>}
          <Press onClick={save} className="ink flex h-[48px] items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold">Antworten speichern <ArrowRight size={17} /></Press>
        </div>
      )}
    </section>
  );
}

function PhotoNudge({ className = '' }) {
  const { uid, profile, setProfile, notify } = useApp();
  const input = useRef(null); const [busy, setBusy] = useState(false);
  if ((profile.photos || []).length) return null;
  const onFile = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f || busy) return;
    setBusy(true);
    try { const url = await uploadProfilePhoto(f, uid); setProfile({ photos: [url] }); notify('Profilfoto gespeichert – du bist jetzt im Matching sichtbar', CircleCheck); } catch (x) { notify(photoErr(x), Camera); } finally { setBusy(false); }
  };
  return (
    <div className={`ink flex items-center gap-3 rounded-[26px] p-4 shadow-[0_18px_36px_-22px_rgba(24,26,29,.7)] ${className}`}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10"><Camera size={20} /></span>
      <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-semibold leading-snug">Lade mindestens 1 Foto hoch</span><span className="block text-[12.5px] leading-snug text-white/70">Erst dann bist du im Matching sichtbar.</span></span>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <Press onClick={() => input.current && input.current.click()} disabled={busy} className="flex h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-[#FBF9F4] px-3.5 text-[13.5px] font-semibold text-[#161618]">{busy ? <Loader2 size={15} className="spin" /> : <><Plus size={15} /> Foto</>}</Press>
    </div>
  );
}

/* Proof-Fotos: Kamera/Galerie → max. 1080 px JPEG (EXIF & GPS-Metadaten fallen beim Neu-Kodieren weg) */
async function compressProof(file) {
  if (!file || !/^image\//.test(file.type || '') || file.size > 30 * 1024 * 1024) throw new Error('type');
  let src = null;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {
    src = await new Promise((res, rej) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('decode')); }; im.src = u; });
  }
  const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
  if (!(w0 > 0 && h0 > 0)) throw new Error('decode');
  const k = Math.min(1, 1080 / Math.max(w0, h0)); const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'); if (!ctx) throw new Error('canvas');
  ctx.drawImage(src, 0, 0, w, h); if (src.close) src.close();
  let q = 0.82; let blob = null;
  for (let i = 0; i < 4; i++) { blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', q)); if (blob && blob.size <= 900 * 1024) break; q -= 0.14; }
  if (!blob) throw new Error('encode');
  return blob;
}
/** Trainingsfoto: holt sich einen kurzlebigen Link, statt eine öffentliche Adresse zu zeigen */
function ProofImg({ url, alt = '', className = '' }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { let off = false; if (ds.proofSrc) ds.proofSrc(url).then((s) => { if (!off) setSrc(s); }).catch(() => {}); return () => { off = true; }; }, [url]);
  return src ? <img src={src} alt={alt} loading="lazy" decoding="async" className={className} /> : <span aria-hidden className={`skel done ${className}`} />;
}
function ProofStrip() {
  const { uid, pulse, data, openWorkout, peersVer } = useApp();
  const [open, setOpen] = useState(null);
  const now = Date.now();
  const list = useMemo(() => pulse.pings.filter((x) => x.kind === 'workout' && x.photo && x.exp > now && (x.uid === uid || byId(x.uid))).slice(0, 12), [pulse.pings, uid, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const latest = useMemo(() => ((data && data.activities) || []).filter((a) => a && now - a.start < 48 * 3600000 && !pulse.shared.has(a.id)).sort((a, b) => b.start - a.start)[0] || null, [data, pulse.shared]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!CLOUD || (!list.length && !latest)) return null;
  const who = (x) => (x.uid === uid ? 'Du' : firstName((byId(x.uid) || {}).name) || 'Freund:in');
  const cur = open && list.find((x) => x.id === open);
  return (
    <>
      <SectionTitle sub="Echte Fotos deiner Freund:innen · 48 Std.">Proof</SectionTitle>
      <div className="noscroll flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1">
        {latest && (
          <button type="button" onClick={() => openWorkout(latest)} className="stamp-empty tap flex h-[132px] w-[100px] shrink-0 snap-start flex-col items-center justify-center gap-1.5 rounded-[22px] border-[1.5px] px-2 text-center text-[#686C72]">
            <Camera size={19} /><span className="text-[11.5px] font-semibold leading-tight">Proof zum letzten Training</span>
          </button>
        )}
        {list.map((x) => (
          <button key={x.id} type="button" onClick={() => setOpen(x.id)} aria-label={`Proof von ${who(x)}: ${x.label}`}
            className="tap relative h-[132px] w-[100px] shrink-0 snap-start overflow-hidden rounded-[22px] bg-[#E9E6DF] shadow-[0_10px_22px_-14px_rgba(24,26,29,.45)]">
            <ProofImg url={x.photo} className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[rgba(24,26,29,.72)] to-transparent px-2 pb-2 pt-6 text-left text-white">
              <span className="block truncate text-[11.5px] font-semibold">{who(x)}</span>
              <span className="block truncate text-[10px] opacity-80">{agoStr(x.at, now)}</span>
            </span>
          </button>
        ))}
      </div>
      <Sheet open={!!cur} onClose={() => setOpen(null)} size="auto" title={cur ? `Proof · ${who(cur)}` : 'Proof'} subtitle={cur ? `${cur.label} · ${agoStr(cur.at, now)}` : ''}>
        {cur && (
          <div className="px-5">
            <ProofImg url={cur.photo} alt={`Trainingsfoto: ${cur.label}`} className="max-h-[62vh] w-full rounded-[24px] object-cover" />
            {cur.uid !== uid && <div className="mt-3 flex justify-end"><KudosButton on={cur.kudos.includes(uid)} count={cur.kudos.length} onFire={() => pulse.kudos(cur.id)} /></div>}
          </div>
        )}
      </Sheet>
    </>
  );
}

/* Scrubbare Analyse-Kurve: 0 React-Renders beim Ziehen (Ref-Styles + textContent) */
function ScrubCurve({ curve, bike }) {
  const reduce = useReducedMotion();
  const line = useRef(null); const dot = useRef(null); const lab = useRef(null); const svg = useRef(null); const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const W = 320, H = 96;
  const geo = useMemo(() => {
    const pts = (Array.isArray(curve) ? curve : []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (pts.length < 4) return null;
    const vs = pts.map((p) => p[1]); const lo = Math.min(...vs), hi = Math.max(...vs); const span = Math.max(0.5, hi - lo);
    const xy = pts.map((p, i) => [(i / (pts.length - 1)) * W, H - 10 - ((p[1] - lo) / span) * (H - 24)]);
    const d = xy.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
    return { pts, xy, d, area: `${d} L${W} ${H} L0 ${H} Z`, avg: vs.reduce((s, v) => s + v, 0) / vs.length };
  }, [curve]);
  if (!geo) return null;
  const fmt = (v) => (bike ? `${de(v)} km/h` : v > 0.6 && 3600 / v < 1800 ? `${paceStr(3600 / v)} /km` : '–:–');
  const idle = `Ø ${fmt(geo.avg)} · ziehen zum Erkunden`;
  const at = (clientX) => {
    const el = svg.current; if (!el) return;
    const r = el.getBoundingClientRect(); const f = clamp((clientX - r.left) / Math.max(1, r.width), 0, 1);
    const i = clamp(Math.round(f * (geo.pts.length - 1)), 0, geo.pts.length - 1); const [x, y] = geo.xy[i]; const p = geo.pts[i];
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      if (line.current) { line.current.style.transform = `translateX(${x.toFixed(1)}px)`; line.current.style.opacity = '1'; }
      if (dot.current) { dot.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; dot.current.style.opacity = '1'; }
      if (lab.current) lab.current.textContent = `${de(p[0], 2)} km · ${fmt(p[1])}`;
    });
  };
  const leave = () => {
    cancelAnimationFrame(raf.current);
    if (line.current) line.current.style.opacity = '0'; if (dot.current) dot.current.style.opacity = '0';
    if (lab.current) lab.current.textContent = idle;
  };
  return (
    <div className="card rim mt-3 rounded-[24px] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[14px] font-semibold">{bike ? 'Tempo-Verlauf' : 'Pace-Verlauf'}</p>
        <p ref={lab} className="tnum truncate text-[12px] text-[#686C72]" aria-live="polite">{idle}</p>
      </div>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="mt-2 block h-[96px] w-full select-none" style={{ touchAction: 'pan-y' }} role="img" aria-label={`${bike ? 'Tempo' : 'Pace'}-Verlauf über die Strecke`}
        onPointerDown={(e) => at(e.clientX)} onPointerMove={(e) => at(e.clientX)} onPointerLeave={leave} onPointerCancel={leave}>
        <path d={geo.area} fill="rgba(24,26,29,.06)" />
        <path d={geo.d} fill="none" stroke="#161618" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" pathLength="1" className={reduce ? '' : 'scrub-draw'} />
        <line ref={line} x1="0" x2="0" y1="4" y2={H} stroke="rgba(24,26,29,.35)" strokeWidth="1" style={{ opacity: 0 }} />
        <circle ref={dot} cx="0" cy="0" r="4.5" fill="#161618" stroke="#FBF9F4" strokeWidth="2" style={{ opacity: 0 }} />
      </svg>
      <div className="mt-1 flex justify-between text-[10.5px] text-[#686C72]"><span>Start</span><span>{de(geo.pts[geo.pts.length - 1][0], 1)} km</span></div>
    </div>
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
      className={`sign relative flex h-[56px] w-full select-none items-center justify-center overflow-hidden rounded-full bg-[rgba(24,26,29,.07)] text-[15.5px] font-semibold text-[#161618] disabled:opacity-50 ${className}`}>
      <span className="flex items-center gap-2"><Signature size={18} /> {label}</span>
      <svg className="sign-ring" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="11.5" fill="none" stroke="rgba(169,188,159,.32)" strokeWidth="2.5" /><circle className="r" pathLength="1" cx="15" cy="15" r="11.5" fill="none" stroke="#A9BC9F" strokeWidth="2.5" strokeLinecap="round" transform="rotate(-90 15 15)" /></svg>
      <span className="sign-ink absolute inset-0 flex items-center justify-center gap-2 bg-[#161618] text-white" aria-hidden="true">
        {busy ? <Loader2 size={18} className="spin" /> : <Signature size={18} />} {label}
        <svg className="pointer-events-none absolute bottom-[9px] left-1/2 h-[10px] w-[120px] -translate-x-1/2" viewBox="0 0 120 10" fill="none"><path className="sign-path" pathLength="1" d="M2 7c10-8 16 4 24-1s10-5 16 0 12 2 18-2 10 4 18 1 14-4 22-1 10 2 18-1" stroke="rgba(255,255,255,.75)" strokeWidth="1.4" strokeLinecap="round" /></svg>
      </span>
    </button>
  );
}

/* Pacts: verbindliche 1v1-Wetten unter Freund:innen (Supabase, RLS + Status-Trigger) */
const PACT_TYPES = [{ value: 'sessions', label: 'Sessions' }, { value: 'km', label: 'Kilometer' }, { value: 'steps', label: 'Schritte' }];
const PACT_PRESETS = { sessions: [2, 3, 4, 5], km: [10, 20, 30, 50], steps: [50000, 70000, 100000] };
const PACT_STAKES = ['Verlierer zahlt Kaffee', 'Verlierer zahlt Matcha', 'Verlierer zahlt Smoothie', 'Verlierer zahlt Frühstück', 'Verlierer wählt die nächste Route'];
const DUEL_LINK = 'link';
const pactVal = (type, v) => (type === 'km' ? `${de(num0(v))} km` : type === 'steps' ? `${Math.round(num0(v)).toLocaleString('de-DE')} Schritte` : `${Math.round(num0(v))} ${Math.round(num0(v)) === 1 ? 'Session' : 'Sessions'}`);
const tipSubjectFromRow = (r) => {
  if (!r || typeof r.pact_id !== 'string' || typeof r.subject_id !== 'string') return null;
  const ends = Date.parse(r.ends_at); if (!Number.isFinite(ends)) return null;
  return {
    key: `${r.pact_id}:${r.subject_id}`, pid: r.pact_id, sid: r.subject_id, name: String(r.subject_name || 'Athlet:in').slice(0, 40), photo: safeUrl(r.subject_photo) ? r.subject_photo : null,
    title: String(r.title || '').slice(0, 80), type: ['sessions', 'km', 'steps'].includes(r.target_type) ? r.target_type : 'sessions', target: Math.max(0, num0(r.target_value)),
    stake: String(r.stake || '').slice(0, 80), ends, done: { sessions: num0(r.sessions), km: num0(r.km), steps: num0(r.steps) },
  };
};
const tipCommentFromRow = (r) => (r && typeof r.id === 'string' && typeof r.user_id === 'string' && typeof r.body === 'string'
  ? { id: r.id, pid: r.pact_id, sid: r.subject_id, user: r.user_id, name: String(r.author_name || 'Athlet:in').slice(0, 40), body: r.body.slice(0, 280), at: Date.parse(r.created_at) || Date.now() } : null);
const pactFromRow = (r) => {
  if (!r || typeof r.id !== 'string' || typeof r.creator_id !== 'string' || typeof r.opponent_id !== 'string') return null;
  const ends = Date.parse(r.ends_at); const starts = Date.parse(r.starts_at);
  if (!Number.isFinite(ends)) return null;
  return {
    id: r.id, creator: r.creator_id, opponent: r.opponent_id, title: String(r.title || '').slice(0, 80), type: ['sessions', 'km', 'steps'].includes(r.target_type) ? r.target_type : 'sessions',
    target: Math.max(0, Number(r.target_value) || 0), stake: String(r.stake || '').slice(0, 80), status: ['pending', 'active', 'completed', 'declined'].includes(r.status) ? r.status : 'pending',
    starts: Number.isFinite(starts) ? starts : Date.now(), ends, pub: r.is_public === true,
  };
};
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
            <div className="rounded-[22px] bg-[#F3F1EC] p-4">
              <p className="flex items-center gap-2 text-[15px] font-semibold"><Swords size={16} /> Duell-Link bereit</p>
              <p className="mt-1 text-[13.5px] leading-snug text-[#3D4148]">{title} · {st}</p>
              <p className="mt-2 break-all rounded-[14px] bg-white px-3 py-2 text-[12.5px] text-[#5E6168]">{invite.url}</p>
            </div>
            <p className="mt-3 text-[12.5px] leading-snug text-[#5E6168]">Gilt 7 Tage und nur für eine Person. Wer annimmt, wird automatisch deine Freund:in – der Pact startet sofort.</p>
            <Press onClick={shareInvite} className="ink mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold"><Share size={17} /> Link teilen</Press>
            <button type="button" onClick={onClose} className="tap mt-2 h-[40px] w-full text-center text-[13.5px] font-semibold text-[#5E6168]">Fertig</button>
          </div>
        ) : (
          <>
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#6E7278]">Gegen</p>
            {vsId ? (
              <div className="mt-2 flex">
                <span className="ink flex items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-[13.5px] font-semibold"><Avatar src={(vs.photos || [])[0]} name={vs.name} size={28} />{vsName}</span>
              </div>
            ) : (<>
            {!friends.length && <p className="mt-1 text-[13px] leading-snug text-[#5E6168]">Noch keine Freund:innen hier? Fordere per Link heraus – wer annimmt, wird automatisch deine Freund:in.</p>}
            <div className="noscroll -mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1">
              <Press scale={0.95} onClick={() => setOpp(DUEL_LINK)} aria-pressed={opp === DUEL_LINK}
                className={`flex h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold ${opp === DUEL_LINK ? 'ink' : 'card'}`}><Swords size={15} /> Per Link</Press>
              {friends.map((p) => (
                <Press key={p.id} scale={0.95} onClick={() => setOpp(p.id)} aria-pressed={opp === p.id}
                  className={`flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13.5px] font-semibold ${opp === p.id ? 'ink' : 'card'}`}>
                  <Avatar src={(p.photos || [])[0]} name={p.name} size={28} />{firstName(p.name) || p.name}
                </Press>
              ))}
            </div>
            </>)}
            <p className="mt-4 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">Ziel</p>
            <Segmented className="mt-2" value={type} onChange={(v) => { setType(v); setTarget(PACT_PRESETS[v][1]); }} label="Pact-Art" options={PACT_TYPES} />
            <div className="mt-2 flex flex-wrap gap-1.5">{PACT_PRESETS[type].map((v) => <Chip key={v} small active={target === v} onClick={() => setTarget(v)}>{pactVal(type, v)}</Chip>)}</div>
            <div className="mt-2 flex gap-1.5">{[3, 7, 14].map((d) => <Chip key={d} small active={days === d} onClick={() => setDays(d)}>{d} Tage</Chip>)}</div>
            <p className="mt-4 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">Einsatz</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{PACT_STAKES.map((s) => <Chip key={s} small active={!own.trim() && stake === s} onClick={() => { setStake(s); setOwn(''); const k = drinkOf(s); if (k) Scenes.play({ type: 'drink', kind: k, text: s }); }}>{s.replace('Verlierer ', '')}</Chip>)}</div>
            <Field className="mt-2" label="Eigener Einsatz (optional)" value={own} onChange={(e) => setOwn(e.target.value.slice(0, 80))} placeholder="z. B. Verlierer putzt die Laufschuhe" />
            {opp && opp !== DUEL_LINK && !(vsId && opp === vsId && !vsFriend) && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-[20px] bg-[#F3F1EC] px-4 py-3">
                <span className="min-w-0"><span className="block text-[14px] font-semibold">Öffentlich tippen lassen</span><span className="block text-[12px] leading-snug text-[#686C72]">Vorname, Ziel & Fortschritt für die Community – erst wenn die Gegenseite annimmt</span></span>
                <Switch on={pub} onChange={setPub} label="Öffentlich tippen lassen" />
              </div>
            )}
            <div className="mt-4 rounded-[20px] bg-[#F3F1EC] px-4 py-3 text-[13.5px] leading-snug text-[#3D4148]">
              <span className="font-semibold">{title}</span> gegen {opp === DUEL_LINK ? 'die Person, die deinen Link annimmt' : (vsId && opp === vsId ? vsName : firstName((byId(opp) || {}).name)) || 'deine:n Freund:in'} · {st}
            </div>
            <HoldToSign className="mt-4" label={vsId && opp === vsId ? `Halten · Pact an ${vsName} senden` : opp === DUEL_LINK ? 'Halten · Duell-Link erstellen' : 'Halten zum Unterschreiben'} disabled={!opp} onSign={sign} />
            <p className="mt-2 text-center text-[11.5px] text-[#6E7278]">Zählt ab der Annahme · sichtbar sind nur Summen, keine einzelnen Trainings</p>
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
          <div className="rounded-[22px] bg-[#F3F1EC] p-4">
            <p className="text-[17px] font-semibold tracking-[-0.01em]">{pactVal(duel.target_type, duel.target_value)} in {num0(duel.days)} Tagen</p>
            <p className="mt-1 text-[13.5px] text-[#3D4148]">Einsatz: {duel.stake}</p>
          </div>
          <p className="mt-3 text-[12.5px] leading-snug text-[#5E6168]">Mit dem Annehmen werdet ihr Freund:innen und der Pact startet sofort. Es zählen nur echte Trainings; sichtbar sind nur Summen.</p>
          <HoldToSign className="mt-4" label="Halten zum Annehmen" onSign={accept} />
          <button type="button" onClick={() => onClose(false)} className="tap mt-2 h-[40px] w-full text-center text-[13.5px] font-semibold text-[#5E6168]">Nicht jetzt</button>
        </div>
      )}
    </Sheet>
  );
}
/* ── Pact-Tipp: öffentliche Community-Tipps & Kommentare (nur echte, öffentlich freigegebene Pacts) ── */
const TIP = { pass: { label: 'Zieht durch', bar: '#8FA486', soft: '#D3DCCB', ink: '#3F5239', on: '#5E7158' }, fail: { label: 'Knickt ein', bar: '#C98B6B', soft: '#F1DED3', ink: '#874A2E', on: '#B0664A' } };
const tipLeft = (s) => {
  const have = num0(s.done[s.type]); const left = Math.max(0, s.target - have);
  if (left <= 0) return 'Ziel erreicht';
  if (s.type === 'km') return `braucht noch ${de(left)} km`;
  if (s.type === 'steps') return `braucht noch ${Math.round(left).toLocaleString('de-DE')} Schritte`;
  return `braucht noch ${Math.ceil(left)} ${Math.ceil(left) === 1 ? 'Session' : 'Sessions'}`;
};
const tipEnds = (ends, now = Date.now()) => { const h = Math.max(0, Math.round((ends - now) / 3600000)); return h >= 48 ? `noch ${Math.round(h / 24)} Tage` : h >= 1 ? `noch ${h} Std.` : 'endet gleich'; };
function PactTipFeed({ className = '', hideEmpty = false, onEmpty }) {
  const { uid, data, profile, notify } = useApp();
  const [newPact, setNewPact] = useState(false);
  const [subs, setSubs] = useState(null); const [tips, setTips] = useState([]); const [comments, setComments] = useState([]);
  const { xp, led, spend } = useXp();
  const load = useCallback(async () => {
    if (!CLOUD || !uid || typeof ds.publicPacts !== 'function') { setSubs([]); return; }
    try {
      const list = await ds.publicPacts(); const pids = [...new Set(list.map((x) => x.pid))];
      const [t, c, n] = await Promise.all([ds.pactTips(pids), ds.pactComments(pids), ds.myTipCount(uid)]);
      setSubs(list); setTips(t); setComments(c); setTipCount(uid, n); settleStakes(uid, list);
    } catch { setSubs((x) => x || []); }
  }, [uid]);
  useEffect(() => { load(); }, [load]);
  const blocked = (data && data.blocked) || {};
  const list = (subs || []).filter((x) => !blocked[x.sid]);
  const pEmpty = subs !== null && !list.length;
  useEffect(() => { if (onEmpty) onEmpty(pEmpty); }, [pEmpty]); // eslint-disable-line react-hooks/exhaustive-deps
  const tipOf = (pid, sid, user) => { const t = tips.find((x) => x.pact_id === pid && x.subject_id === sid && x.user_id === user); return t ? t.vote : null; };
  const vote = async (sub, v) => {
    if (!uid || sub.sid === uid) return false;
    const prev = tipOf(sub.pid, sub.sid, uid); if (prev === v) return false;
    const before = tips;
    setTips((ts) => [...ts.filter((x) => !(x.pact_id === sub.pid && x.subject_id === sub.sid && x.user_id === uid)), { pact_id: sub.pid, subject_id: sub.sid, user_id: uid, vote: v }]);
    if (!prev) setTipCount(uid, num0(lsJson(XP_TIPS(uid), 0)) + 1);
    Analytics.track(EV.PACT_TIP, { vote: v, first: !prev });
    try { await ds.tipPact(uid, sub.pid, sub.sid, v); } catch { setTips(before); if (!prev) setTipCount(uid, num0(lsJson(XP_TIPS(uid), 0)) - 1); notify('Tipp konnte nicht gespeichert werden', Info); return false; }
    return !prev;
  };
  const send = async (sub, text) => {
    const body = String(text || '').trim().slice(0, 280); if (!body || !uid) return;
    const tmp = { id: `tmp_${Date.now()}`, pid: sub.pid, sid: sub.sid, user: uid, name: firstName(profile.name) || 'Du', body, at: Date.now(), pending: true };
    setComments((cs) => [...cs, tmp]); Haptics.tap(); Analytics.track(EV.PACT_COMMENT, { len: body.length });
    try { const row = await ds.addPactComment(sub.pid, sub.sid, body); setComments((cs) => cs.map((c) => (c.id === tmp.id ? (row || { ...tmp, pending: false }) : c))); } catch (e) {
      setComments((cs) => cs.filter((c) => c.id !== tmp.id)); notify(/rate limit/.test(String(e && e.message)) ? 'Kurz durchatmen – zu viele Kommentare in kurzer Zeit' : 'Kommentar konnte nicht gesendet werden', Info);
    }
  };
  const stakeOf = (key) => {
    const st = led.filter((e) => e.k === 'stake' && e.key === key).pop(); if (!st) return null;
    const se = led.find((e) => e.k === 'settle' && e.key === key);
    return { amt: Math.abs(st.amt), win: num0(st.win), vote: st.vote, res: se ? se.res : null };
  };
  const placeStake = (sub, amt) => {
    const v = tipOf(sub.pid, sub.sid, uid); if (!v || sub.sid === uid || stakeOf(sub.key)) return false;
    const win = amt >= 50 ? 115 : 45;
    if (!spend(amt, { k: 'stake', key: sub.key, vote: v, win, ends: sub.ends })) { notify(`Dir fehlen noch ${Math.max(0, amt - xp)} XP`, Info); return false; }
    Haptics.impact(); Analytics.track(EV.PACT_STAKE_PLACED, { amt, vote: v }); return true;
  };
  const oracle = (u) => (u === uid ? xp >= 150 : tips.filter((t) => t.user_id === u).length * 10 >= 150);
  const remove = async (c) => {
    const before = comments; setComments((cs) => cs.filter((x) => x.id !== c.id));
    try { await ds.deletePactComment(c.id); } catch { setComments(before); notify('Löschen hat nicht geklappt', Info); }
  };
  if (subs === null || (hideEmpty && !list.length)) return null;
  return (
    <section id="pact-tipp" className={className} aria-label="Pact-Tipp">
      <div className="flex items-end justify-between gap-3 px-5">
        <div className="min-w-0"><h2 className="text-[22px] font-bold tracking-[-0.025em]">Pact-Tipp</h2><p className="text-[13px] text-[#686C72]">Öffentliche Pacts · tipp mit, kommentier mit</p></div>
        <XpChip className="mb-0.5" />
      </div>
      {!list.length ? (
        <div className="card rim mx-4 mt-3 flex items-center gap-3 rounded-[22px] px-4 py-3">
          <span className="min-w-0 flex-1 text-[13.5px] text-[#5E6168]">Gerade kein öffentlicher Pact</span>
          <Press onClick={() => setNewPact(true)} className="ink flex h-[36px] shrink-0 items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold"><Plus size={14} /> Pact starten</Press>
        </div>
      ) : (
        <div className="noscroll mt-3 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-1">
          {list.map((sub) => (
            <TipCard key={sub.key} sub={sub} uid={uid} mine={tipOf(sub.pid, sub.sid, uid)} tips={tips.filter((t) => t.pact_id === sub.pid && t.subject_id === sub.sid)}
              comments={comments.filter((c) => c.pid === sub.pid && c.sid === sub.sid && !blocked[c.user])} voteOf={(user) => tipOf(sub.pid, sub.sid, user)}
              onVote={(v) => vote(sub, v)} onSend={(t) => send(sub, t)} onDelete={remove}
              xp={xp} stake={stakeOf(sub.key)} onStake={(a) => placeStake(sub, a)} oracle={oracle} />
          ))}
        </div>
      )}
      <PactSheet open={newPact} onClose={() => setNewPact(false)} />
    </section>
  );
}
function TipCard({ sub, uid, mine, tips, comments, voteOf, onVote, onSend, onDelete, xp = 0, stake = null, onStake, oracle }) {
  const reduce = useReducedMotion();
  const ctl = { pass: useAnimationControls(), fail: useAnimationControls() };
  const [burst, setBurst] = useState(null); const [open, setOpen] = useState(false); const [text, setText] = useState('');
  const self = sub.sid === uid;
  const pass = tips.filter((t) => t.vote === 'pass').length; const total = tips.length; const share = total ? pass / total : 0;
  const pct = Math.round(share * 100);
  const drink = (FILL[drinkOf(sub.stake)] || {}).title;
  const chips = ['Keine Ausreden.', `${drink && drink !== 'Route' ? drink : 'Matcha'} geht auf dich.`, 'Zieh durch!'];
  const tap = async (v) => {
    if (self) return;
    if (!reduce) ctl[v].start({ scale: [0.9, 1.08, 1], transition: { duration: 0.45, ease: EASE } });
    Haptics.tap(); setTimeout(() => Haptics.tap('medium'), 110);
    const first = await onVote(v);
    if (first) setBurst({ v, k: Date.now() });
  };
  const submit = (t) => { const v = String(t || '').trim(); if (!v) return; onSend(v); setText(''); setOpen(true); };
  const [kick, setKick] = useState(null);
  const doStake = (a) => { if (onStake && onStake(a)) setKick({ a, k: Date.now() }); };
  const RES = { win: `Gewonnen · +${stake && stake.win} XP`, lost: `Einsatz verloren · ${stake && stake.amt} XP`, refund: `Einsatz erstattet · ${stake && stake.amt} XP` };
  return (
    <article className="card w-[88%] max-w-[360px] shrink-0 snap-center rounded-[28px] p-4">
      <div className="flex items-center gap-3">
        <Avatar src={sub.photo} name={sub.name} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{sub.name} · {sub.title}</p>
          <p className="truncate text-[12.5px] text-[#5E6168]">{tipLeft(sub)} · {tipEnds(sub.ends)}</p>
        </div>
      </div>
      <p className="mt-2 truncate text-[12.5px] text-[#686C72]">Einsatz: {sub.stake.replace(/^Verlierer(:in)?\s*/i, '')}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {['pass', 'fail'].map((v) => {
          const C = TIP[v]; const on = mine === v;
          return (
            <div key={v} className="relative">
              <motion.button type="button" animate={ctl[v]} whileTap={reduce || self ? undefined : { scale: 0.94 }} onClick={() => tap(v)} disabled={self} aria-pressed={on}
                className="h-[46px] w-full rounded-full text-[14.5px] font-semibold disabled:opacity-50" style={{ background: on ? C.on : C.soft, color: on ? '#FFFFFF' : C.ink }}>
                {C.label}
              </motion.button>
              <AnimatePresence>
                {burst && burst.v === v && (
                  <motion.span key={burst.k} aria-hidden className="pointer-events-none absolute inset-x-0 -top-1 text-center text-[12px] font-bold" style={{ color: C.ink }}
                    initial={{ y: 0, opacity: 0 }} animate={{ y: reduce ? 0 : -30, opacity: [0, 1, 0] }} transition={{ duration: 0.9, ease: EASE }} onAnimationComplete={() => setBurst(null)}>+10 Scout-XP</motion.span>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
      <div className="mt-3 h-[8px] overflow-hidden rounded-full" style={{ background: total ? TIP.fail.bar : '#E9E4DA' }} role="img" aria-label={total ? `${pct} Prozent zieht durch, ${100 - pct} Prozent knickt ein, ${total} Stimmen` : 'Noch keine Tipps'}>
        <motion.div className="h-full origin-left" style={{ background: TIP.pass.bar }} initial={false} animate={{ scaleX: total ? share : 0 }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 24 }} />
      </div>
      <p className="tnum mt-1.5 flex justify-between text-[12px] text-[#686C72]">
        <span>{total ? `${pct} % · ${100 - pct} %` : self ? 'Das bist du – die Community tippt' : 'Sei der erste Tipp'}</span><span>{total} {total === 1 ? 'Stimme' : 'Stimmen'}</span>
      </p>
      <AnimatePresence initial={false}>
        {mine && !self && !stake && (
          <motion.div key="stake" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: reduce ? 0 : 0.3, ease: EASE }} className="overflow-hidden">
            <p className="mt-3 text-[12px] font-semibold text-[#5E6168]">XP auf „{TIP[mine].label}“ setzen?</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {[[20, 45], [50, 115]].map(([a, w]) => (
                <Press key={a} onClick={() => doStake(a)} disabled={xp < a} aria-label={`${a} XP setzen, möglicher Gewinn ${w} XP`}
                  className="tnum flex h-[46px] flex-col items-center justify-center rounded-[18px] bg-[#EADFC8] px-2 leading-tight text-[#4F3D1C] disabled:opacity-45"><span className="text-[13px] font-semibold">{a} XP setzen</span><span className="text-[11.5px] opacity-80">→ {w} XP</span></Press>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {stake && (
        <div className="relative mt-3">
          <p className="tnum inline-flex rounded-full bg-[#EADFC8] px-3 py-1.5 text-[12px] font-semibold text-[#4F3D1C]">{stake.res ? RES[stake.res] : `Dein Einsatz: ${stake.amt} XP · mögl. Gewinn: ${stake.win} XP`}</p>
          <AnimatePresence>
            {kick && (
              <motion.span key={kick.k} aria-hidden className="pointer-events-none absolute left-3 -top-1 text-[12.5px] font-bold text-[#874A2E]"
                initial={{ y: 0, opacity: 0 }} animate={{ y: reduce ? 0 : -26, opacity: [0, 1, 0] }} transition={{ duration: 1, ease: EASE }} onAnimationComplete={() => setKick(null)}>−{kick.a}</motion.span>
            )}
          </AnimatePresence>
        </div>
      )}
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="tap mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-[#3D4148]">
        <MessageCircle size={15} /> {comments.length} {comments.length === 1 ? 'Kommentar' : 'Kommentare'}<ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="thread" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: reduce ? 0 : 0.28, ease: EASE }} className="overflow-hidden">
            <ul className="mt-2 flex max-h-[220px] flex-col overflow-y-auto">
              <AnimatePresence initial={false}>
                {comments.map((c) => {
                  const v = voteOf(c.user);
                  return (
                    <motion.li key={c.id} layout={!reduce} initial={reduce ? false : { opacity: 0, x: 18 }} animate={{ opacity: c.pending ? 0.6 : 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.28, ease: EASE }} className="flex gap-2.5 py-1.5">
                      <span className="mt-[6px] h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: v ? TIP[v].on : '#D5D2CB' }} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="text-[12.5px] font-semibold">{c.user === uid ? 'Du' : c.name}</span>
                        {oracle && oracle(c.user) && <span className="ml-1 inline-flex h-[17px] items-center rounded-full px-1.5 align-[1px] text-[10.5px] font-semibold text-[#4F3D1C]" style={{ background: 'linear-gradient(90deg,#EADFC8,#D3DCCB)' }}>Orakel</span>}
                        <span className="text-[11.5px] text-[#686C72]"> · {v ? `tippt „${TIP[v].label}“` : 'ohne Tipp'} · {agoStr(c.at)}</span>
                        <span className="block break-words text-[13.5px] leading-snug text-[#3D4148]">{c.body}</span>
                      </span>
                      {!c.pending && (c.user === uid || self) && <button type="button" onClick={() => onDelete(c)} aria-label="Kommentar löschen" className="tap mt-0.5 h-6 w-6 shrink-0 rounded-full text-[#8E9298]"><X size={13} className="mx-auto" /></button>}
                    </motion.li>
                  );
                })}
              </AnimatePresence>
              {!comments.length && <li className="py-1.5 text-[13px] text-[#686C72]">Noch still hier. Mach den Anfang.</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {chips.map((t) => <Chip key={t} small onClick={() => submit(t)}>{t}</Chip>)}
      </div>
      <form className="mt-2 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value.slice(0, 280))} placeholder="Öffentlich kommentieren …" aria-label={`Kommentar zu ${sub.name}`} maxLength={280}
          className="h-[40px] min-w-0 flex-1 rounded-full bg-[#F3F1EC] px-4 text-[14px] outline-none placeholder:text-[#8E9298]" />
        <Press onClick={() => submit(text)} disabled={!text.trim()} aria-label="Senden" className="ink flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full disabled:opacity-40"><Send size={16} /></Press>
      </form>
    </article>
  );
}

/* ── Tages-Puls: Ruhetag bewusst sichern (localStorage). Serie = Tage mit Training oder Tages-Puls; max. 2 Ruhetage in Folge ── */
const ymdOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const ymdBack = (i) => { const d = new Date(); d.setDate(d.getDate() - i); return ymdOf(d); };
const restKey = (uid) => `cadence.v2.restpulse.${uid || 'local'}`;
const readRest = (uid) => { try { const v = JSON.parse(localStorage.getItem(restKey(uid)) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)).slice(-120) : []; } catch { return []; } };
function DayPulseCard({ className = '', compact = false, bar = false }) {
  const { uid, data, openLive } = useApp();
  const reduce = useReducedMotion();
  const [rest, setRest] = useState(() => readRest(uid));
  const [just, setJust] = useState(false);
  const ref = useRef(null); const timers = useRef([]); const dial = useRef(null);
  useEffect(() => { setRest(readRest(uid)); }, [uid]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const acts = data && data.activities;
  const actDays = useMemo(() => new Set((acts || []).map((a) => (a && Number.isFinite(+a.start) ? ymdOf(new Date(+a.start)) : null)).filter(Boolean)), [acts]);
  const today = ymdBack(0);
  if (actDays.has(today)) return null; // heute schon trainiert → kein Ruhetag
  const restSet = new Set(rest);
  const any = (k) => actDays.has(k) || restSet.has(k);
  let before = 0; for (let i = 1; i < 400 && any(ymdBack(i)); i += 1) before += 1;
  const pulsed = restSet.has(today);
  const streak = pulsed ? before + 1 : before;
  const restOnly = (i) => restSet.has(ymdBack(i)) && !actDays.has(ymdBack(i));
  const capped = !pulsed && restOnly(1) && restOnly(2);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const finish = () => {
    clear(); const el = ref.current; if (el) el.classList.remove('holding'); dial.current?.snap();
    const next = [...rest.filter((x) => x !== today), today].slice(-120);
    try { localStorage.setItem(restKey(uid), JSON.stringify(next)); } catch { /* privater Modus */ }
    setRest(next); setJust(true); Haptics.success(); XpBus.ping(); Analytics.track(EV.DAY_PULSE, { streak: before + 1 });
    try { window.dispatchEvent(new CustomEvent('avran:rest')); shockFrom(ref.current, 'obsidian'); } catch { /* alte Browser */ }
  };
  const down = (e) => {
    if (pulsed || capped || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = ref.current; if (!el) return;
    clear(); el.classList.add('holding'); dial.current?.charge(1000);
    Haptics.rumble([10, 200, 12, 150, 14, 110, 16, 80, 18, 60, 22]);
    [240, 430, 590, 720, 830, 920].forEach((t) => timers.current.push(setTimeout(() => Haptics.micro(), t)));
    timers.current.push(setTimeout(finish, 1000));
  };
  const up = () => {
    if (!timers.current.length) return;
    clear(); if (ref.current) ref.current.classList.remove('holding'); dial.current?.release();
    try { if (navigator.vibrate) navigator.vibrate(0); } catch { /* ignore */ }
  };
  return (
    <section ref={ref} className={`dp relative overflow-hidden ${bar ? 'rounded-full bg-[#F3F1EC] py-1.5 pl-1.5 pr-4' : compact ? 'card rim rounded-[22px] px-3 py-2.5' : 'card rim rounded-[30px] p-[18px]'} ${className}`} aria-label="Ruhetag sichern">
      {just && !reduce && <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2" style={{ background: 'linear-gradient(90deg, rgba(211,220,203,0), rgba(211,220,203,.95), rgba(211,220,203,0))' }}
        initial={{ x: '0%' }} animate={{ x: '320%' }} transition={{ duration: 0.8, ease: EASE }} />}
      <div className={`relative flex items-center ${bar ? 'gap-3' : 'gap-4'}`}>
        <button type="button" disabled={pulsed || capped} aria-label={pulsed ? 'Ruhetag gesichert' : 'Ruhetag sichern – gedrückt halten'}
          onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => { if (e.detail === 0 && !pulsed && !capped) finish(); }}
          className={`sign relative flex shrink-0 items-center justify-center rounded-full text-[#3F5239] disabled:cursor-default ${bar ? 'h-[34px] w-[34px] bg-white' : compact ? 'h-[44px] w-[44px] bg-[#F3F1EC]' : 'h-[64px] w-[64px] bg-[#F3F1EC]'}`}>
          <span className="dp-wave" /><span className="dp-wave w2" /><span className="dp-wave w3" />
          <HoldDial ref={dial} done={pulsed} />
          {pulsed ? (
            <motion.span initial={just && !reduce ? { scale: 0.2, opacity: 0, rotate: -20 } : false} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 620, damping: 20 }}><Check size={bar ? 17 : compact ? 21 : 28} className="bold" /></motion.span>
          ) : <Activity size={bar ? 16 : compact ? 19 : 24} className={bar ? 'text-[#7F9877]' : undefined} />}
        </button>
        <div className="min-w-0 flex-1">
          {bar ? (
            <p className="truncate text-[14px] font-semibold">{pulsed ? 'Ruhetag gesichert' : capped ? 'Heute zählt Bewegung' : 'Ruhetag sichern'}{!pulsed && !capped && <span className="font-normal text-[#686C72]"> · 1 s halten</span>}</p>
          ) : compact ? (
            <p className="text-[14px] font-semibold leading-snug">{pulsed ? 'Ruhetag gesichert · Serie lebt' : capped ? 'Heute zählt Bewegung' : 'Ruhetag? Hier sichern'}
              <span className="block text-[12px] font-normal text-[#686C72]">{pulsed ? 'Morgen wieder bewegen' : capped ? 'Zwei Ruhetage in Folge' : '1 Sekunde gedrückt halten'}</span></p>
          ) : (<>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#686C72]">{pulsed ? 'Ruhetag gesichert' : capped ? 'Zwei Ruhetage in Folge' : 'Ruhetag?'}</p>
          <p className="mt-0.5 text-[16px] font-semibold leading-snug">{pulsed ? 'Ruhetag gesichert · Serie lebt' : capped ? 'Heute zählt Bewegung' : 'Regeneration zählt · Ruhetag sichern'}</p>
          <p className="mt-0.5 text-[12.5px] text-[#686C72]">{pulsed ? 'Morgen wieder bewegen' : capped ? 'Die Serie braucht heute ein Training.' : '1 Sekunde halten'}</p>
          </>)}
        </div>
        {bar ? <span className="tnum shrink-0 text-[13.5px] font-semibold text-[#3D4148]">{streak} {streak === 1 ? 'Tag' : 'Tage'}</span> : (
        <div className="shrink-0 text-right">
          <span className={`relative block overflow-hidden font-bold tracking-[-0.02em] ${compact ? 'h-[24px] text-[20px] leading-[24px]' : 'h-[30px] text-[26px] leading-[30px]'}`}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={streak} className="tnum block" initial={reduce ? false : { y: '100%', opacity: 0 }} animate={{ y: '0%', opacity: 1 }} exit={reduce ? { opacity: 0 } : { y: '-100%', opacity: 0 }} transition={{ duration: 0.18, ease: [0.2, 0.9, 0.3, 1.2] }}>{streak}</motion.span>
            </AnimatePresence>
          </span>
          <span className="block text-[11.5px] text-[#686C72]">{streak === 1 ? 'Tag' : 'Tage'}</span>
        </div>)}
      </div>
      {capped && !compact && <Press onClick={openLive} className="ink relative mt-3 flex h-[44px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><Play size={15} /> Training starten</Press>}
    </section>
  );
}

function PactsCard({ className = '' }) {
  const { uid, pacts, friendIds } = useApp();
  const [sheet, setSheet] = useState(false);
  if (!CLOUD || !pacts) return null;
  const now = Date.now();
  const list = pacts.list.filter((p) => p.status === 'pending' || p.status === 'active' || (p.status === 'completed' && now - p.ends < 7 * 86400000)).slice(0, 4);
  const name = (id) => (id === uid ? 'Du' : firstName((byId(id) || {}).name) || 'Freund:in');
  const valOf = (p, id) => { const v = (pacts.prog[p.id] || {})[id]; return v ? num0(v[p.type]) : 0; };
  return (
    <section className={`card rim rounded-[30px] p-[18px] ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[15px] font-semibold"><Signature size={16} /> Pacts</span>
        <Press onClick={() => setSheet(true)} className="soft flex h-[32px] items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold"><Plus size={14} /> {friendIds.length ? 'Neuer Pact' : 'Herausfordern'}</Press>
      </div>
      {!list.length && <p className="mt-2 text-[13px] leading-snug text-[#5E6168]">{friendIds.length ? 'Wette verbindlich gegen eine:n Freund:in – Sessions, Kilometer oder Schritte. Per Halten unterschrieben, gewertet aus echten Trainings.' : 'Fordere jemanden per Link heraus – Sessions, Kilometer oder Schritte. Gewertet wird nur echtes Training.'}</p>}
      {list.map((p) => {
        const mine = p.creator === uid; const other = mine ? p.opponent : p.creator;
        if (p.status === 'pending') {
          return (
            <div key={p.id} className="mt-3 rounded-[22px] bg-[#F3F1EC] p-3.5">
              <p className="text-[14px] font-semibold">{p.title}</p>
              <p className="text-[12.5px] text-[#686C72]">{mine ? `Wartet auf ${name(other)}` : `${name(other)} fordert dich heraus`} · {p.stake}</p>
              {p.pub && <p className="mt-0.5 text-[12px] font-medium text-[#4E6248]">Öffentlicher Pact · Vorname, Ziel & Fortschritt sieht die Community</p>}
              {mine ? <button type="button" onClick={() => pacts.remove(p.id).catch(() => {})} className="tap mt-2 text-[12.5px] font-semibold text-[#686C72]">Zurückziehen</button> : (
                <div className="mt-2.5">
                  <HoldToSign label="Halten zum Gegenzeichnen" onSign={() => pacts.accept(p.id)} />
                  <button type="button" onClick={() => pacts.decline(p.id).catch(() => {})} className="tap mt-2 w-full text-center text-[12.5px] font-semibold text-[#686C72]">Ablehnen</button>
                </div>
              )}
            </div>
          );
        }
        const a = valOf(p, uid), b = valOf(p, other); const T = Math.max(1e-6, p.target);
        const left = Math.max(0, p.ends - now); const dLeft = Math.ceil(left / 86400000);
        const result = p.status === 'completed' ? (a >= T && b >= T ? 'Beide geschafft – Pact erfüllt' : a === b ? 'Unentschieden' : a > b ? `Du gewinnst · ${p.stake.replace('Verlierer ', `${name(other)} `)}` : `${name(other)} gewinnt · ${p.stake.replace('Verlierer ', 'Du ')}`) : null;
        return (
          <div key={p.id} className="mt-3 rounded-[22px] bg-[#F3F1EC] p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate text-[14px] font-semibold">{p.title}</p>
              <span className="tnum shrink-0 text-[12px] text-[#686C72]">{result ? 'beendet' : dLeft <= 1 ? 'letzter Tag' : `noch ${dLeft} Tage`}</span>
            </div>
            {[[uid, a], [other, b]].map(([id, v]) => (
              <div key={id} className="mt-2">
                <div className="flex justify-between text-[12px]"><span className="font-semibold">{name(id)}</span><span className="tnum text-[#5E6168]">{pactVal(p.type, v)}</span></div>
                <div className="mt-1 h-[6px] overflow-hidden rounded-full bg-[rgba(24,26,29,.08)]"><span className="block h-full origin-left rounded-full" style={{ background: id === uid ? '#8FB399' : '#D6BE8A', transform: `scaleX(${clamp(v / T, 0, 1)})`, transition: 'transform .9s cubic-bezier(.22,1,.36,1)' }} /></div>
              </div>
            ))}
            <p className="mt-2 text-[12px] text-[#686C72]">{result || p.stake}</p>
            {p.status === 'completed' && p.stake && a !== b && !(a >= T && b >= T) && <FxBoundary><Kintsugi uid={uid} id={String(p.id)} /></FxBoundary>}
          </div>
        );
      })}
      <PactSheet open={sheet} onClose={() => setSheet(false)} />
    </section>
  );
}

/* Local Rewards: echte, vom Club hinterlegte Vorteile für Pass-Inhaber:innen */
function LocalRewards() {
  const { hub } = useApp();
  const list = useMemo(() => (hub.all || []).filter((c) => c && c.perk && ((hub.mine[c.id] && hub.mine[c.id].status === 'accepted') || (c.away != null && c.away <= 25)))
    .sort((a, b) => Number(!!(hub.mine[b.id])) - Number(!!(hub.mine[a.id])) || (a.away || 0) - (b.away || 0)).slice(0, 8), [hub]);
  if (!list.length) return null; // ohne Partner kein leerer Kasten
  return (
    <div className="mx-4 mt-3 rounded-[22px] border border-[rgba(24,26,29,.08)] px-4 py-3">
      <p className="flex items-center gap-1.5 text-[13px] font-semibold"><Gift size={14} /> Local Rewards</p>
      {list.length ? list.map((c) => {
        const m = hub.mine[c.id] && hub.mine[c.id].status === 'accepted';
        return (
          <button key={c.id} type="button" onClick={() => hub.open(c.id)} className="tap flex w-full items-center gap-3 py-2 text-left">
            <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-semibold">{c.perk}</span>
              <span className="block truncate text-[11.5px] text-[#686C72]">{c.name} · {m ? 'für dich freigeschaltet' : c.away != null ? `bei Beitritt · ${fmtDist(c.away)}` : 'bei Beitritt'}</span></span>
            <ChevronRight size={15} className="shrink-0 text-[#8E9298]" />
          </button>
        );
      }) : (
        <p className="mt-1 text-[12px] leading-snug text-[#686C72]">Noch keine Vorteile in deiner Nähe. Clubs, Gyms & Races können beim Anlegen einen Vorteil für Pass-Inhaber:innen hinterlegen – er erscheint dann hier.</p>
      )}
    </div>
  );
}
/* Plus-Abo (BRAND.APP_PLUS_NAME): ruhige Vorschau, keine Zahlung, keine Pop-ups – nur eine lokale Vormerkung */
function PlusPreview() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem('cadence.v2.plus') === '1'; } catch { return false; } });
  const set = (v) => { setOn(v); try { localStorage.setItem('cadence.v2.plus', v ? '1' : '0'); } catch { /* privater Modus */ } };
  return (
    <section className="metal relative mx-4 mt-6 overflow-hidden rounded-[26px] p-[18px] text-[#161618]">
      <div className="flex items-center justify-between">
        <p className="text-[17px] font-semibold tracking-[-0.01em]">{APP_NAME}<span className="align-super text-[12px]">+</span></p>
        <span className="rounded-full bg-[rgba(24,26,29,.08)] px-2 py-[2px] text-[10.5px] font-bold uppercase tracking-[0.12em] opacity-70">Vorschau</span>
      </div>
      {[['Ghost-Bibliothek', 'Gegen jede eigene Bestzeit laufen'], ['Revier-Historie', 'Wer dein Hex wann erobert hat'], ['Tiefen-Analyse', 'Splits, Zonen & Formkurve']].map(([t, s]) => (
        <p key={t} className="mt-2 text-[13px] leading-snug"><span className="font-semibold">{t}</span><span className="opacity-60"> · {s}</span></p>
      ))}
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-[rgba(24,26,29,.1)] pt-3">
        <span className="text-[12px] leading-snug opacity-70">Kein Abo, keine Zahlung – nur eine Vormerkung auf diesem Gerät.</span>
        <Switch on={on} onChange={set} label={`Bei Start von ${BRAND.APP_PLUS_NAME} erinnern`} />
      </div>
    </section>
  );
}

/* Metronom-Pull-to-Refresh: CSS-Variablen per rAF (0 React-Renders während der Geste) */
function usePullRefresh(ref, onRefresh) {
  const cb = useRef(onRefresh); cb.current = onRefresh;
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    let y0 = null, pull = 0, busy = false, armed = false, raf = 0, timer = 0, dead = false;
    const set = (p) => {
      pull = p; cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { el.style.setProperty('--pull', `${p.toFixed(1)}px`); el.style.setProperty('--pp', clamp(p / 72, 0, 1).toFixed(3)); });
    };
    const start = (e) => {
      if (busy || el.scrollTop > 0 || !e.touches || e.touches.length !== 1) { y0 = null; return; }
      y0 = e.touches[0].clientY; armed = false; el.classList.remove('ptr-rel');
    };
    const move = (e) => {
      if (y0 == null || busy) return;
      const dy = e.touches[0].clientY - y0;
      if (dy <= 0 || el.scrollTop > 0) { if (pull) set(0); el.classList.remove('ptr-on'); return; }
      if (e.cancelable) e.preventDefault();
      el.classList.add('ptr-on');
      const p = Math.min(118, dy * 0.42);
      if (!armed && p >= 72) { armed = true; Haptics.tap(); } else if (armed && p < 72) armed = false;
      set(p);
    };
    const end = async () => {
      if (y0 == null) return; y0 = null; el.classList.add('ptr-rel');
      if (armed && !busy) {
        busy = true; set(54); el.classList.add('ptr-busy'); const t0 = Date.now();
        try { await cb.current(); } catch { /* Fehler meldet der jeweilige Dienst */ }
        if (dead) return;
        timer = setTimeout(() => { el.classList.remove('ptr-busy'); set(0); busy = false; timer = setTimeout(() => el.classList.remove('ptr-on'), 450); }, Math.max(0, 900 - (Date.now() - t0)));
      } else { set(0); timer = setTimeout(() => { if (!busy) el.classList.remove('ptr-on'); }, 450); }
      armed = false;
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
    return () => {
      dead = true; cancelAnimationFrame(raf); clearTimeout(timer);
      el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end);
    };
  }, [ref]);
}
const MetronomePull = () => (
  <div className="ptr-ind pointer-events-none absolute left-1/2 z-[2] -translate-x-1/2" style={{ top: 'calc(var(--top) + 2px)' }} aria-hidden="true">
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none">
      <path d="M8 27h10L15 3.5h-4L8 27Z" stroke="#161618" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M9.4 20.5h7.2" stroke="#161618" strokeWidth="1.2" strokeLinecap="round" opacity=".45" />
      <g className="met-needle"><path d="M13 22.5V7" stroke="#161618" strokeWidth="1.6" strokeLinecap="round" /><circle cx="13" cy="11" r="1.8" fill="#161618" /></g>
    </svg>
  </div>
);

/* Territorium-Legende (Karte, Filter „Reviere“) */
/** Revier-Wache: gehaltene Reviere, bald angreifbare Felder (14-Tage-Regel) und Verluste der letzten 7 Tage */
function TerritoryWatchCard({ className = '', compact = false }) {
  const { uid, openLive, setTab } = useApp();
  const [w, setW] = useState(null);
  const seen = useRef(false);
  useEffect(() => {
    if (!CLOUD || !uid) return undefined;
    let off = false; let t = null;
    const load = () => ds.territoryWatch().then((x) => { if (!off && x) setW(x); }).catch(() => {});
    load();
    const on = () => { clearTimeout(t); t = setTimeout(load, 800); };
    const onVis = () => { if (document.visibilityState === 'visible') on(); };
    window.addEventListener('cad:terr', on); document.addEventListener('visibilitychange', onVis);
    return () => { off = true; clearTimeout(t); window.removeEventListener('cad:terr', on); document.removeEventListener('visibilitychange', onVis); };
  }, [uid]);
  const held = num0(w && w.held), fading = num0(w && w.fading), lost = num0(w && w.lost_7d);
  const state = !w ? null : lost ? 'lost' : fading ? 'fading' : held ? 'safe' : 'empty';
  useEffect(() => { if (state && !seen.current) { seen.current = true; Analytics.track(EV.TERRITORY_WATCH_VIEWED, { state, held, fading, lost }); } }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!CLOUD || !state) return null;
  const by = w.last_loss && typeof w.last_loss.by === 'string' ? w.last_loss.by.slice(0, 40) : '';
  const fadeMs = w.next_fade ? new Date(w.next_fade).getTime() : NaN;
  const days = Number.isFinite(fadeMs) ? Math.max(0, Math.ceil((fadeMs - Date.now()) / 86400000)) : null;
  const inDays = days == null ? '' : days === 0 ? 'heute' : days === 1 ? 'morgen' : `in ${days} Tagen`;
  const go = (kind) => {
    Analytics.track(EV.TERRITORY_WATCH_CTA, { kind, state });
    if (kind === 'map') { mapIntent.filter = 'terr'; setTab('community'); try { window.dispatchEvent(new CustomEvent('cad:map')); } catch { /* alte Browser */ } } else openLive();
  };
  const copy = {
    empty: ['Noch kein Revier', 'Jeder Live-Lauf ab 1 km sichert die 350-m-Felder auf deiner Strecke. Start & Ziel bleiben privat.', 'Erstes Revier sichern'],
    lost: [`${lost} ${lost === 1 ? 'Revier' : 'Reviere'} verloren`, `${by ? `Zuletzt an ${by}` : 'In den letzten 7 Tagen'} – ein Lauf durch dein altes Revier holt es zurück.`, 'Zurückerobern'],
    fading: [`${fading} ${fading === 1 ? 'Revier wird' : 'Reviere werden'} angreifbar`, `Das erste ${inDays}. Ein Lauf durch dein Revier setzt die 14 Tage zurück.`, 'Reviere verteidigen'],
    safe: ['Alle Reviere gehalten', `Nächstes Feld wird ${inDays} angreifbar. Jede Runde stärkt deine Felder.`, null],
  }[state];
  if (compact && state === 'empty') return null; // keine Null-Daten-Kästen auf Home
  if (compact) {
    const extra = lost ? `${lost} verloren` : fading ? `${fading} angreifbar` : '';
    return (
      <button type="button" onClick={() => go(state === 'empty' ? 'live' : 'map')} aria-label="Revier-Wache öffnen" data-watch={state}
        className={`card rim tap flex h-[56px] w-[calc(100%-2rem)] items-center gap-2.5 rounded-[22px] px-4 text-left ${className}`}>
        <Hexagon size={16} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">Revier-Wache · <span className="tnum">{held ? `${held} ${held === 1 ? 'Zone' : 'Zonen'} aktiv` : 'noch kein Revier'}</span></span>
        {extra && <span className={`shrink-0 text-[12.5px] font-semibold ${lost ? 'text-[#D70015]' : 'text-[#B25E09]'}`}>{extra}</span>}
        <ChevronRight size={16} className="shrink-0 text-[#8E9298]" />
      </button>
    );
  }
  return (
    <section className={`card rim rounded-[30px] p-[18px] ${className}`} aria-label="Revier-Wache" data-watch={state}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[15px] font-semibold"><Hexagon size={16} /> Revier-Wache</span>
        {held > 0 && <span className="tnum text-[13px] font-semibold text-[#5E6168]">{held} {held === 1 ? 'Revier' : 'Reviere'}</span>}
      </div>
      <p className="mt-2 flex items-center gap-2 text-[17px] font-semibold tracking-[-0.01em]">
        {(state === 'lost' || state === 'fading') && <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${state === 'lost' ? 'bg-[#D70015]' : 'bg-[#B25E09]'}`} />}
        {copy[0]}
      </p>
      <p className="mt-1 text-[13px] leading-snug text-[#5E6168]">{copy[1]}</p>
      <div className="mt-3 flex gap-2">
        {copy[2] && <Press onClick={() => go('run')} className="ink flex h-[42px] flex-1 items-center justify-center gap-2 rounded-full text-[14px] font-semibold"><Play size={15} /> {copy[2]}</Press>}
        {state !== 'empty' && <Press onClick={() => go('map')} className={`soft flex h-[42px] items-center justify-center gap-1.5 rounded-full px-4 text-[14px] font-semibold ${copy[2] ? '' : 'flex-1'}`}><MapIcon size={15} /> Karte</Press>}
      </div>
    </section>
  );
}
function TerritoryLegend({ hexes }) {
  const { openLive } = useApp();
  const mine = hexes.filter((h) => h.mine).length; const fr = hexes.filter((h) => h.friend).length;
  return (
    <motion.div className="pointer-events-auto mx-3" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
      <div className="chrome rounded-[24px] p-4">
        <p className="flex items-center gap-1.5 text-[14.5px] font-semibold"><Hexagon size={15} /> Reviere in deiner Nähe</p>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          {[['Deine', mine], ['Freund:innen', fr], ['Gesamt', hexes.length]].map(([k, v]) => (
            <div key={k} className="rounded-[16px] bg-[rgba(24,26,29,.05)] py-2"><span className="tnum block text-[19px] font-semibold">{v}</span><span className="text-[11px] text-[#686C72]">{k}</span></div>
          ))}
        </div>
        <p className="mt-2 text-[12px] leading-snug text-[#686C72]">Jede Live-GPS-Strecke sichert 350-m-Felder. Start & Ziel (je 400 m) bleiben privat, Fremde sehen keine Namen.</p>
        <Press onClick={openLive} className="ink mt-3 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><Play size={16} /> Revier-Lauf starten</Press>
      </div>
    </motion.div>
  );
}
/** Story-Card (1080×1920) per Offscreen-Canvas → natives Teilen-Menü bzw. PNG-Download */
function canvasRound(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
async function exportStoryCard(spec, notify) {
  try {
    if (typeof document === 'undefined') return false;
    if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('120px "Instrument Serif"').catch(() => null), new Promise((r) => setTimeout(r, 800))]);
    const W = 1080, H = 1920; const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); if (!ctx) throw new Error('canvas');
    const dark = !!spec.dark; const ink = dark ? '#FBF9F4' : '#161618'; const sub = dark ? 'rgba(251,249,244,.6)' : 'rgba(24,26,29,.55)';
    const bg = ctx.createLinearGradient(0, 0, W, H);
    (dark ? ['#2B2E33', '#161618', '#0E0F11'] : ['#FCFBF8', '#FBF9F4', '#E9E5DC']).forEach((c, i) => bg.addColorStop(i / 2, c));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.78, H * 0.2, 0, W * 0.78, H * 0.2, 700);
    glow.addColorStop(0, dark ? 'rgba(211,220,203,.18)' : 'rgba(255,255,255,.95)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    // Glas-Panel
    canvasRound(ctx, 72, 380, W - 144, 1180, 72);
    ctx.fillStyle = dark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.62)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = dark ? 'rgba(255,255,255,.14)' : 'rgba(24,26,29,.08)'; ctx.stroke();
    // Wortmarke + großes Metronom-A als Wasserzeichen
    const wmH = 62; const k = wmH / WM_H; const wmW = WM_W * k;
    ctx.save(); ctx.translate((W - wmW) / 2, 170); ctx.scale(k, k); ctx.translate(-WM_X, 0); ctx.fillStyle = ink;
    WM.forEach((l) => { if (l.d) ctx.fill(new Path2D(l.d), 'evenodd'); }); ctx.fill(new Path2D(A_BODY_PATHS), 'evenodd'); ctx.fill(new Path2D(A_NEEDLE)); ctx.restore();
    const ak = 520 / A_BOX.h;
    ctx.save(); ctx.globalAlpha = dark ? 0.06 : 0.05; ctx.translate(W - 72 - A_BOX.w * ak - 30, 420); ctx.scale(ak, ak); ctx.translate(-A_BOX.x, -A_BOX.y);
    ctx.fillStyle = ink; ctx.fill(new Path2D(A_BODY_PATHS), 'evenodd'); ctx.fill(new Path2D(A_NEEDLE)); ctx.restore();
    const sans = '-apple-system, "SF Pro Display", Inter, "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = sub; ctx.font = `600 34px ${sans}`; ctx.fillText(String(spec.kicker || '').toUpperCase().slice(0, 40), 150, 520);
    ctx.fillStyle = ink; ctx.font = `400 168px "Instrument Serif", Georgia, serif`; ctx.fillText(String(spec.title || '').slice(0, 14), 144, 720);
    if (spec.subtitle) { ctx.fillStyle = sub; ctx.font = `500 40px ${sans}`; ctx.fillText(String(spec.subtitle).slice(0, 40), 150, 800); }
    const stats = (spec.stats || []).slice(0, 3); const colW = (W - 300) / Math.max(1, stats.length);
    stats.forEach(([label, val], i) => {
      const x = 150 + i * colW;
      ctx.fillStyle = sub; ctx.font = `600 30px ${sans}`; ctx.fillText(String(label).toUpperCase().slice(0, 16), x, 940);
      ctx.fillStyle = ink; ctx.font = `600 70px ${sans}`; ctx.fillText(String(val).slice(0, 10), x, 1030);
    });
    // Rhythmus-Signatur
    const sig = rhythmPaths(spec.tr, 780, 220);
    ctx.save(); ctx.translate(150, 1160); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    sig.forEach((d, i) => { ctx.globalAlpha = [1, 0.35, 0.12][i]; ctx.lineWidth = [4, 3, 2.5][i]; ctx.strokeStyle = ink; ctx.stroke(new Path2D(d)); });
    ctx.restore();
    ctx.fillStyle = sub; ctx.font = `500 30px ${sans}`; ctx.fillText('Rhythmus-Signatur · 30 Tage', 150, 1470);
    ctx.textAlign = 'center';
    if (spec.username) { ctx.fillStyle = ink; ctx.font = `600 44px ${sans}`; ctx.fillText(`@${spec.username}`, W / 2, 1700); }
    ctx.fillStyle = sub; ctx.font = `400 44px "Instrument Serif", Georgia, serif`; ctx.fillText(BRAND.TAGLINE, W / 2, 1780);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    if (!blob) throw new Error('blob');
    const name = `${BRAND.SLUG}-${spec.file || 'story'}.png`;
    let file = null; try { file = new File([blob], name, { type: 'image/png' }); } catch { file = null; }
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: APP_NAME }); Analytics.track(EV.STORY_SHARED, { kind: String(spec.file || 'story'), via: 'share' }); return true; } catch (e) { if (e && e.name === 'AbortError') return false; }
    }
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    if (notify) notify('Story-Card als PNG gespeichert', Check);
    Analytics.track(EV.STORY_SHARED, { kind: String(spec.file || 'story'), via: 'download' });
    return true;
  } catch { if (notify) notify('Story-Card konnte nicht erstellt werden', Info); return false; }
}

/* ── Trainings-Säulen als Image-Accordion: reines Flex-Grow per CSS-Transition, keine layout-Projektion ─────────────── */
const num0 = (v) => (Number.isFinite(+v) ? +v : 0);
function PillarAccordion({ tr, profile }) {
  const [on, setOn] = useState(0);
  const g = (profile && profile.goal) || { type: 'km', value: 42 };
  const week = num0(tr && tr.weekKm); const sess = num0(tr && tr.sessions); const sGoal = Math.max(1, num0(tr && tr.sessionsGoal) || 1);
  const mins = num0(tr && tr.minutes); const hasPace = !!(tr && tr.hasPace) && num0(tr.avgPace) > 0;
  const kmGoal = g.type === 'km' ? Math.max(1, num0(g.value)) : Math.max(1, num0(tr && tr.kmGoal) || 1);
  const items = [
    { k: 'Distanz', img: P.streetRun, v: de(week), u: 'km', s: `${Math.round(clamp((week / kmGoal) * 100, 0, 999))} % vom Wochenziel` },
    { k: 'Tempo', img: P.trackAerial, v: hasPace ? paceStr(tr.avgPace) : '–', u: '/km', s: hasPace ? 'Ø-Pace · 14 Tage' : 'Noch kein Lauf mit Pace' },
    { k: 'Konstanz', img: P.runSunrise, v: String(sess), u: `/ ${sGoal}`, s: `${sess === 1 ? 'Einheit' : 'Einheiten'} in 7 Tagen` },
    { k: 'Intensität', img: P.ropes, v: hm(mins).replace(/ (h|min)$/, ''), u: mins >= 60 ? 'h' : 'min', s: 'Trainingszeit diese Woche' },
  ];
  return (
    <section className="mt-3 flex h-[210px] gap-1.5 overflow-hidden rounded-[28px]" style={{ contain: 'layout paint' }} aria-label="Trainings-Säulen">
      {items.map((x, i) => {
        const act = i === on;
        return (
          <button key={x.k} type="button" aria-pressed={act} aria-label={`${x.k}: ${x.v} ${x.u}`}
            onClick={() => { if (!act) { Haptics.tap(); setOn(i); } }}
            className="relative min-w-0 overflow-hidden rounded-[22px] text-left"
            style={{ flexGrow: act ? 3.4 : 1, flexBasis: 0, transition: 'flex-grow 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
            <Photo id={x.img} className="absolute inset-0" />
            <span aria-hidden className="absolute inset-0" style={{ background: act ? 'linear-gradient(180deg,rgba(24,26,29,.05),rgba(24,26,29,.72))' : 'rgba(24,26,29,.42)' }} />
            <span className="absolute bottom-3 left-3 right-3 text-white"
              style={{ opacity: act ? 1 : 0, transform: `translateY(${act ? 0 : 8}px)`, transition: 'opacity 260ms ease 140ms, transform 360ms cubic-bezier(0.22, 1, 0.36, 1) 120ms' }}>
              <span className="block text-[11.5px] font-semibold uppercase tracking-[0.08em] opacity-80">{x.k}</span>
              <span className="tnum block text-[30px] font-semibold leading-tight tracking-[-0.03em]">{x.v}<span className="ml-1 text-[13px] font-medium opacity-80">{x.u}</span></span>
              <span className="block truncate text-[12px] opacity-80">{x.s}</span>
            </span>
            <span aria-hidden className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold text-white [writing-mode:vertical-rl] rotate-180"
              style={{ opacity: act ? 0 : 0.9, transition: 'opacity 200ms ease' }}>{x.k}</span>
          </button>
        );
      })}
    </section>
  );
}

/* ── Vorher/Nachher: Ist-Stand vs. Wochenziel – Ziehen setzt nur --split (0 React-Re-Renders) ─────────────── */
function GoalCompare({ tr, profile }) {
  const card = useRef(null); const drag = useRef(null);
  const g = (profile && profile.goal) || { type: 'km', value: 42 };
  const isKm = g.type !== 'sessions';
  const cur = isKm ? num0(tr && tr.weekKm) : num0(tr && tr.sessions); const goal = Math.max(1, num0(g.value));
  const hasPace = !!(tr && tr.hasPace) && num0(tr.avgPace) > 0; const tPace = num0(profile && profile.pace) || 330;
  const pct = Math.round(clamp((cur / goal) * 100, 0, 999));
  const setSplit = (v, anim = false) => {
    const el = card.current; if (!el) return;
    el.dataset.anim = anim ? '1' : '0';
    el.style.setProperty('--split', `${clamp(v, 0, 100)}%`);
  };
  const fromX = (x) => { const r = drag.current; if (!r || !(r.width > 0)) return; setSplit(((x - r.left) / r.width) * 100); };
  const down = (e) => { const el = card.current; if (!el) return; drag.current = el.getBoundingClientRect(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } fromX(e.clientX); };
  const move = (e) => { if (drag.current) fromX(e.clientX); };
  const up = () => { drag.current = null; };
  const side = (dark, label, val, unit, sub, sub2) => (
    <div className={`absolute inset-0 flex flex-col justify-between p-4 ${dark ? 'ink' : 'bg-[#F3F1EC] text-[#161618]'} ${dark ? '' : 'items-end text-right'}`}>
      <span className={`text-[11.5px] font-semibold uppercase tracking-[0.08em] ${dark ? 'text-white/70' : 'text-[#686C72]'}`}>{label}</span>
      <div>
        <span className="tnum block text-[38px] font-semibold leading-none tracking-[-0.04em]">{val}<span className={`ml-1 text-[14px] font-medium ${dark ? 'text-white/70' : 'text-[#686C72]'}`}>{unit}</span></span>
        <span className={`mt-1 block text-[12.5px] ${dark ? 'text-white/75' : 'text-[#5E6168]'}`}>{sub}</span>
        <span className={`tnum block text-[12.5px] ${dark ? 'text-white/75' : 'text-[#5E6168]'}`}>{sub2}</span>
      </div>
    </div>
  );
  return (
    <section className="card rim mt-3 rounded-[28px] p-3">
      <div className="flex items-center justify-between px-1 pb-2">
        <p className="text-[15px] font-semibold">Wochenziel vs. Aktuell</p>
        <span className="tnum text-[12px] text-[#686C72]">{pct} % erreicht</span>
      </div>
      <div ref={card} className="cmp relative h-[164px] select-none overflow-hidden rounded-[22px]" style={{ '--split': '50%', touchAction: 'pan-y' }} data-anim="0">
        {side(false, 'Ziel', isKm ? de(goal, 0) : String(goal), isKm ? 'km' : 'Sessions', 'pro Woche', `Ziel-Pace ${paceStr(tPace)} /km`)}
        <div className="cmp-clip absolute inset-0">
          {side(true, 'Aktuell', isKm ? de(cur) : String(cur), isKm ? 'km' : 'Sessions', cur > 0 ? 'letzte 7 Tage' : 'Starte dein erstes Training', hasPace ? `Ø-Pace ${paceStr(tr.avgPace)} /km` : 'Noch keine Lauf-Pace')}
        </div>
        <div className="cmp-handle pointer-events-none absolute inset-0">
          <div className="absolute inset-y-0 left-0 w-px -translate-x-1/2 bg-white/80 shadow-[0_0_0_.5px_rgba(24,26,29,.15)]" />
          <div role="slider" aria-label="Vergleich verschieben" aria-valuemin={0} aria-valuemax={100} aria-valuenow={50} tabIndex={0}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            onKeyDown={(e) => { if (e.key === 'ArrowLeft') setSplit(15, true); if (e.key === 'ArrowRight') setSplit(85, true); }}
            className="pointer-events-auto absolute left-0 top-1/2 flex h-[44px] w-[26px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/70 bg-white/85 shadow-[0_6px_16px_-6px_rgba(24,26,29,.45)]"
            style={{ touchAction: 'none' }}>
            <span className="h-[18px] w-[2px] rounded-full bg-[#161618]/40" />
          </div>
        </div>
      </div>
      <div className="mt-2 flex justify-between px-1">
        <button type="button" onClick={() => { Haptics.tap(); setSplit(85, true); }} className="tap rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-[#161618]">← Aktuell</button>
        <button type="button" onClick={() => { Haptics.tap(); setSplit(15, true); }} className="tap rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-[#161618]">Ziel →</button>
      </div>
    </section>
  );
}

function StatsView() {
  const { profile, training: tr, data, sessions, openWatch, openLive, hub } = useApp();
  if (!(IS_NATIVE && profile.watch) && !tr.hasData) {
    return (
      <>
      <div data-torque="" className="card rim relative mx-4 mt-4 flex flex-col items-center rounded-[28px] px-6 py-9 text-center">
        <Watch size={30} className="text-[#8E9298]" />
        <p className="serif mt-3 text-[28px] leading-[1.05]">{IS_NATIVE ? 'Deine Statistik wartet auf deine Uhr.' : 'Deine Statistik startet mit deinem ersten GPS-Lauf.'}</p>
        <p className="mt-2 text-[14px] text-[#6C7178]">{IS_NATIVE ? 'Verbinde Apple Health, um Kilometer, Pace und Trainingszeit zu sehen.' : 'Starte deinen ersten GPS-Lauf – nur echte Läufe zählen für Rang, Pacts und Reviere.'}</p>
        <Press onClick={IS_NATIVE ? openWatch : openLive} className="ink mt-5 flex h-[46px] items-center gap-2 rounded-full px-5 text-[14.5px] font-semibold">{IS_NATIVE ? <><Watch size={16} /> Health verbinden</> : <><Play size={16} /> Ersten GPS-Lauf starten</>}</Press>
      </div>
      <RhythmCard tr={tr} className="mx-4 mt-3" />
      <div className="px-4"><PillarAccordion tr={tr} profile={profile} /><GoalCompare tr={tr} profile={profile} /></div>
      </>
    );
  }
  const g = profile.goal;
  const kpis = [
    { label: 'Wochen-km', val: de(tr.weekKm), unit: 'km', delta: g.type === 'km' ? `${Math.round((tr.weekKm / g.value) * 100)} % vom Ziel` : `${tr.sessions} Einheiten`, icon: Route },
    { label: 'Trainingszeit', val: hm(tr.minutes).replace(' h', '').replace(' min', ''), unit: tr.minutes >= 60 ? 'h' : 'min', delta: `${tr.sessions} Einheiten`, icon: Timer },
    { label: 'Ø-Pace', val: tr.hasPace ? paceStr(tr.avgPace) : '–', unit: '/km', delta: tr.hasPace ? `${Math.max(0, tr.paceDelta)} s schneller` : 'noch kein Lauf', icon: Activity },
    { label: 'Ø-Cadence', val: tr.hasPace ? String(tr.avgCad) : '–', unit: 'spm', delta: 'aus der Pace geschätzt', icon: Footprints },
  ];
  const matched = Object.keys(data.matches || {}).length;
  const early = sessions.some((s) => new Date(s.start).getHours() < 8);
  const badges = [
    { id: 'first', title: 'Erste Session', icon: Footprints, on: sessions.length > 0, back: 'Erste gemeinsame Session geplant', hint: 'Sag bei einem Run zu' },
    { id: 'host', title: 'Host', icon: MapPin, on: (data.hosted || 0) > 0, back: `${data.hosted || 0} Session${(data.hosted || 0) === 1 ? '' : 's'} erstellt`, hint: 'Erstelle eine Session' },
    { id: 'club', title: 'Community', icon: Users, on: hub.count > 0, back: `${hub.count} Club${hub.count === 1 ? '' : 's'} beigetreten`, hint: 'Tritt einem Club bei' },
    { id: 'match', title: 'Gleicher Takt', icon: Heart, on: matched > 0, back: `${matched} Match${matched === 1 ? '' : 'es'}`, hint: 'Finde ein Match' },
    { id: 'early', title: 'Frühaufsteher', icon: Sunrise, on: early, back: 'Session vor 8 Uhr', hint: 'Plane eine Session vor 8 Uhr' },
    { id: 'goal', title: 'Wochenziel', icon: Target, on: (g.type === 'km' ? tr.weekKm : tr.sessions) >= g.value, back: 'Wochenziel erreicht', hint: 'Schaffe dein Wochenziel' },
  ];
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="px-4">
      <RhythmCard tr={tr} className="mt-4" />
      <FxBoundary><ProfileGlass /></FxBoundary>
      <RivalryCard className="mt-3" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        {kpis.map((k) => (
          <div key={k.label} data-torque="" className="card rim relative rounded-[24px] p-3.5">
            <span className="flex items-center gap-1.5 text-[12px] text-[#686C72]"><k.icon size={13} /> {k.label}</span>
            <span className="tnum mt-1 block text-[27px] font-semibold leading-tight tracking-[-0.02em]">{k.val}<span className="ml-1 text-[13px] font-medium text-[#686C72]">{k.unit}</span></span>
            <span className="mt-0.5 flex items-center gap-1 text-[11.5px] text-[#5E7158]"><TrendingUp size={11} /> {k.delta}</span>
          </div>
        ))}
      </div>
      <PillarAccordion tr={tr} profile={profile} />
      <GoalCompare tr={tr} profile={profile} />
      <GymPRCard acts={data && data.activities} />
      <PerformanceChart tr={tr} />
      {tr.hasHr && <HRZones tr={tr} />}
      <section data-torque="" className="card rim relative mt-3 rounded-[28px] p-4">
        <p className="text-[15px] font-semibold">Persönliche Rekorde</p>
        <div className="mt-2">
          {tr.records.map((r, i) => (
            <div key={r.name} className={`flex items-center gap-3 py-2.5 ${i ? 'border-t hair' : ''}`}>
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#F1EEE7]"><r.icon size={16} /></span>
              <span className="flex-1"><span className="block text-[14.5px] font-medium">{r.name}</span><span className="text-[12px] text-[#686C72]">{r.when}</span></span>
              {r.fresh && <span className="rounded-full bg-[#161618] px-2 py-0.5 text-[10.5px] font-bold text-white">NEU</span>}
              <span className="tnum text-[17px] font-semibold">{r.val}</span>
            </div>
          ))}
        </div>
      </section>
      <section data-torque="" className="card rim relative mt-3 rounded-[28px] p-4 pb-5">
        <p className="text-[15px] font-semibold">Abzeichen</p>
        <p className="text-[12px] text-[#686C72]">Tippe auf ein Abzeichen für Details.</p>
        <div className="mt-4 grid grid-cols-3 gap-x-2 gap-y-5">{badges.map((b) => <Badge3D key={b.id} b={b} />)}</div>
      </section>
    </motion.div>
  );
}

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
        right={busy ? <Loader2 size={17} className="spin text-[#6E7278]" /> : <Switch on={!!z} label="Privatzone" onChange={toggle} />} />
      {z ? (
        <div className="flex gap-2 px-4 pb-3" role="group" aria-label="Radius der Privatzone">
          {[500, 1000].map((r) => (
            <Press key={r} onClick={() => save({ ...z, r })} aria-pressed={z.r === r}
              className={`h-[34px] flex-1 rounded-full text-[13px] font-semibold ${z.r === r ? 'bg-[#161618] text-white' : 'bg-[#F1EEE7] text-[#3A3D42]'}`}>{r >= 1000 ? '1 km' : `${r} m`}</Press>
          ))}
        </div>
      ) : null}
    </div>
  );
}
const SettingRow = ({ icon: I, title, sub, right, onClick, danger }) => {
  const inner = (
    <>
      <span className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] ${danger ? 'bg-[#FDE8E7] text-[#D70015]' : 'bg-[#F1EEE7]'}`}><I size={17} /></span>
      <span className="min-w-0 flex-1 text-left"><span className={`block text-[15px] font-medium ${danger ? 'text-[#D70015]' : ''}`}>{title}</span>{sub && <span className="block truncate text-[12.5px] text-[#686C72]">{sub}</span>}</span>
      {right !== undefined ? right : onClick ? <ChevronRight size={17} className="text-[#8E9298]" /> : null}
    </>
  );
  return onClick
    ? <button type="button" onClick={onClick} className="tap flex w-full items-center gap-3 px-4 py-3">{inner}</button>
    : <div className="flex w-full items-center gap-3 px-4 py-3">{inner}</div>;
};
const Group = ({ title, children }) => (
  <section className="mt-6">
    {title && <p className="mb-2 px-5 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#686C72]">{title}</p>}
    <div className="card mx-4 overflow-hidden rounded-[24px] [&>*+*]:border-t [&>*+*]:border-[rgba(24,26,29,.07)]">{children}</div>
  </section>
);

const selfView = (profile, tr) => ({
  id: 'me', name: profile.name || 'Du', age: profile.age, label: profile.sports.map((s) => SPORTS[s].label).slice(0, 2).join(' & ') || 'Sportler:in', sports: profile.sports, pace: profile.pace,
  dist: null, city: profile.city, photos: profile.photos.length ? profile.photos : [null], prompts: profile.prompts, watch: profile.watch,
  weekly: `${de(tr.weekKm)} km`, goal: profile.goal.type === 'km' ? `${profile.goal.value} km/Woche` : `${profile.goal.value}×/Woche`,
  basics: [[Activity, `Pace ${paceStr(profile.pace)} /km`], [Target, goalStr(profile.goal)], [MapPin, profile.city || '—']],
});

function AccountsSheet({ open, onClose }) {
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
                <span className="min-w-0 flex-1"><span className="block truncate text-[15.5px] font-semibold">{a.name || 'Ohne Namen'}</span><span className="flex items-center gap-1 truncate text-[12.5px] text-[#686C72]">{a.provider === 'apple' ? <><AppleLogo size={11} /> Apple-ID</> : a.email}</span></span>
                {a.id === uid ? <span className="flex items-center gap-1 text-[12.5px] font-semibold text-[#34C759]"><Check size={14} className="bold" /> Aktiv</span> : <ChevronRight size={17} className="text-[#8E9298]" />}
              </button>
              {pwFor === a.id && (
                <form className="flex items-start gap-2 px-4 pb-3" onSubmit={(e) => { e.preventDefault(); pick(a); }}>
                  <Field className="flex-1" type="password" autoComplete="current-password" placeholder="Passwort" value={pw} onChange={(e) => { setPw(e.target.value); setErr(null); }} error={err} shake={shake} autoFocus />
                  <Press type="submit" disabled={busy} className="ink flex h-[52px] items-center rounded-full px-4 text-[14.5px] font-semibold">{busy ? <Loader2 size={16} className="spin" /> : 'Wechseln'}</Press>
                </form>
              )}
            </div>
          ))}
        </div>
        <Press onClick={() => { onClose(); signOut(); }} className="card mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold"><UserPlus size={17} /> Anderen Account hinzufügen</Press>
      </div>
    </Sheet>
  );
}

function MyProfileView({ onPreview, onAccounts }) {
  const { uid, profile, setProfile, notify, openWatch, replayIntro, signOut, deleteAccount } = useApp();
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
        <Press onClick={onPreview} className="card mt-3 flex h-[48px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><Eye size={17} /> So sehen dich andere</Press>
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
      <Group title="Watch & Sichtbarkeit">
        <SettingRow icon={Watch} title={IS_NATIVE && profile.watch ? 'Health aktiv' : 'Health verbinden'} sub={IS_NATIVE ? (profile.watch ? 'Apple Health · live' : 'Apple Watch, Garmin, Whoop & Co.') : 'Live-Sync in der iOS-App · hier eintragen & .GPX'} onClick={openWatch}
          right={IS_NATIVE && profile.watch ? <span className="flex items-center gap-2"><LiveDot size={7} /><ChevronRight size={17} className="text-[#8E9298]" /></span> : undefined} />
        <PrivacyZoneRow uid={uid} notify={notify} />
        <div className="p-4">
          <ModePicker value={profile.mode} onChange={(m) => { setProfile({ mode: m }); notify(m === 'dating' ? 'Sport & Dating aktiv' : 'Nur Sport & Community aktiv', m === 'dating' ? Heart : Users); }} />
        </div>
      </Group>
      <Group title="Einstellungen">
        <SettingRow icon={Volume2} title="Subtile App-Sounds" sub="Vier leise Signature-Sounds" right={<Switch on={profile.sounds !== false} label="Subtile App-Sounds" onChange={(v) => { setProfile({ sounds: v }); SoundEngine.setEnabled(v); if (v) { SoundEngine.unlock(); fx.sync(); } }} />} />
        {Analytics.enabled ? <AnalyticsConsentRow /> : null}
        <SettingRow icon={RotateCcw} title="Intro erneut abspielen" onClick={() => { SoundEngine.unlock(); replayIntro(); }} />
        <SettingRow icon={ArrowLeftRight} title="Account wechseln" onClick={onAccounts} />
        <SettingRow icon={LogOut} title="Abmelden" danger onClick={() => setEditing('logout')} right={null} />
      </Group>
      <Group title="Rechtliches">
        <SettingRow icon={FileText} title="AGB" sub="Nutzungsbedingungen & Community-Regeln" onClick={() => setLegal('agb')} />
        <SettingRow icon={ShieldCheck} title="Datenschutz" sub={`Welche Daten ${APP_NAME} nutzt – und wofür`} onClick={() => setLegal('privacy')} />
      </Group>
      <div className="mt-6 px-4">
        <Press onClick={() => setEditing('delete')} className="flex h-[50px] w-full items-center justify-center gap-2 rounded-full border border-[rgba(215,0,21,.16)] bg-[#FDEDED] text-[15px] font-semibold text-[#D70015]"><Trash2 size={17} /> Account & alle Daten löschen</Press>
      </div>
      <p className="mt-4 px-6 text-center text-[11.5px] leading-snug text-[#686C72]">{ds.cloud ? 'Profil, Fotos, Chats und Sessions werden verschlüsselt übertragen und geräteübergreifend synchronisiert. Dein genauer Standort verlässt dein Gerät nicht.' : `Demo-Modus: ${APP_NAME} speichert Profil, Fotos, Chats und Sessions lokal auf diesem Gerät. Passwörter nur als gesalzener PBKDF2-Hash.`}</p>
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
      <Sheet open={editing === 'delete'} onClose={() => { if (!deleting) setEditing(null); }} size="auto" title="Account endgültig löschen?" subtitle="Profil, Fotos, Chats, Matches, Freundschaften und Sessions werden sofort und unwiderruflich gelöscht.">
        <div className="flex flex-col gap-2.5 px-4">
          <Press disabled={deleting} onClick={async () => { setDeleting(true); const ok = await deleteAccount(); setDeleting(false); if (ok) setEditing(null); }}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#D70015] text-[16px] font-semibold text-white">{deleting ? <Loader2 size={18} className="spin" /> : <><Trash2 size={17} /> Endgültig löschen</>}</Press>
          <Press disabled={deleting} onClick={() => setEditing(null)} className="card flex h-[50px] w-full items-center justify-center rounded-full text-[15px] font-semibold">Abbrechen</Press>
        </div>
      </Sheet>
      <Sheet open={editing === 'logout'} onClose={() => setEditing(null)} size="auto" title="Abmelden?" subtitle={ds.cloud ? `Deine Daten bleiben in deinem ${APP_NAME}-Konto gespeichert.` : 'Deine Daten bleiben auf diesem Gerät gespeichert.'}>
        <div className="flex flex-col gap-2.5 px-4">
          <Press onClick={() => { setEditing(null); signOut(); }} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#D70015] text-[16px] font-semibold text-white"><LogOut size={17} /> Abmelden</Press>
          <Press onClick={() => setEditing(null)} className="card flex h-[50px] w-full items-center justify-center rounded-full text-[15px] font-semibold">Abbrechen</Press>
        </div>
      </Sheet>
    </motion.div>
  );
}

function ProfileTab() {
  const { profile, training, openWatch, notify } = useApp();
  const [view, setView] = useState('stats');
  const [preview, setPreview] = useState(false);
  const [accounts, setAccounts] = useState(false);
  const [pass, setPass] = useState(false); const [xpInfo, setXpInfo] = useState(false);
  const self = useMemo(() => selfView(profile, training), [profile, training]);
  return (
    <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 104px)' }}>
      <div className="flex items-center justify-between gap-2 px-4">
        <span className="flex items-center gap-1.5"><XpChip onInfo={() => setXpInfo(true)} /><span className="flex h-[30px] items-center whitespace-nowrap rounded-full bg-[#F3F1EC] px-2.5 text-[12.5px] font-semibold text-[#3D4148]" aria-label="Rang"><Trophy size={12} aria-hidden className="mr-1 text-[#8A6A3B]" />{((INDEX_TIERS.find((t) => t.id === profile.tier) || INDEX_TIERS[0]).name).charAt(0)}{((INDEX_TIERS.find((t) => t.id === profile.tier) || INDEX_TIERS[0]).name).slice(1).toLowerCase()}</span></span>
        <WatchPill watch={profile.watch} onClick={openWatch} />
      </div>
      <Sheet open={xpInfo} onClose={() => setXpInfo(false)} title="Scout-XP" subtitle="Für Pact-Tipps & Orakel-Rang" size="auto">
        <div className="px-5 pb-2 text-[14px] leading-relaxed text-[#3D4148]">
          <p><b className="font-semibold">Verdienen:</b> GPS-Trainings (bis 30 XP), gesicherte Ruhetage und richtige Pact-Tipps.</p>
          <p className="mt-2"><b className="font-semibold">Einsetzen:</b> Setz XP auf deinen Tipp in öffentlichen Pacts – liegst du richtig, gibt’s mehr zurück. Ab 150 XP aus Tipps wirst du Orakel.</p>
          <p className="mt-2 text-[12.5px] text-[#686C72]">Beta: Scout-XP sind Spielpunkte ohne Geldwert und werden auf diesem Gerät gespeichert.</p>
        </div>
      </Sheet>
      <PhotoNudge className="mx-4 mt-2" />
      <div className="mt-2 flex flex-col items-center px-5 text-center">
        <span className="rounded-full bg-white p-[3px] shadow-[0_16px_32px_-16px_rgba(24,26,29,.45)]"><Avatar src={profile.photos[0]} name={profile.name} size={96} /></span>
        <h1 className="mt-3 flex items-center justify-center gap-2 text-[28px] font-bold tracking-[-0.03em]">{profile.name || 'Dein Profil'}{profile.age ? `, ${profile.age}` : ''}</h1>
        {profile.username && (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="text-[15px] font-semibold text-[#3D4148]">@{profile.username}</span>
            <IconBtn label="Profil teilen" onClick={() => shareProfile(profile, notify)} size={30} tone="soft"><Share size={14} /></IconBtn>
            <IconBtn label="Freundes-Pass mit QR-Code" onClick={() => setPass(true)} size={30} tone="soft"><QrCode size={14} /></IconBtn>
          </div>
        )}
        <p className="mt-0.5 flex items-center gap-1.5 text-[14px] text-[#686C72]"><MapPin size={14} /> {profile.city || 'Ort fehlt'} · {paceStr(profile.pace)} /km · {profile.mode === 'dating' ? 'Sport & Dating' : 'Nur Sport'}</p>
      </div>
      <PassStamps />
      <LocalRewards />
      <div className="mt-5 px-4"><Segmented value={view} onChange={setView} label="Profilbereich" options={[{ value: 'stats', label: 'Statistik', icon: TrendingUp }, { value: 'me', label: 'Profil', icon: Pencil }]} /></div>
      <div className={view === 'stats' ? '' : 'hidden'}><StatsView /></div>
      <div className={view === 'me' ? '' : 'hidden'}><MyProfileView onPreview={() => setPreview(true)} onAccounts={() => setAccounts(true)} />{CLOUD && <PlusPreview />}</div>
      <Sheet open={preview} onClose={() => setPreview(false)} title="So sehen dich andere" subtitle={profile.mode === 'dating' ? 'Sport & Dating' : 'Nur Sport & Community'}>
        <div className="px-4 pt-1"><ProfileFlow p={self} me={profile} mode={profile.mode} preview /></div>
      </Sheet>
      <AccountsSheet open={accounts} onClose={() => setAccounts(false)} />
      <Sheet open={pass} onClose={() => setPass(false)} size="auto" title="Freundes-Pass" subtitle="Zum schnellen Adden scannen lassen">
        {profile.username && (
          <div className="px-5">
            <AddPass profile={profile} />
            <Press onClick={() => shareProfile(profile, notify)} className="ink mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold"><Share size={16} /> Link teilen</Press>
          </div>
        )}
      </Sheet>
    </div>
  );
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
    const btn = { height: 50, borderRadius: 999, border: 0, fontSize: 15.5, fontWeight: 600, width: '100%', cursor: 'pointer' };
    return (
      <div role="alert" style={{ position: 'fixed', inset: 0, background: C.bg, color: C.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px 28px', textAlign: 'center', fontFamily: '-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif' }}>
        <p style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', margin: 0 }}>Kurz aus dem Takt.</p>
        <p style={{ fontSize: 14.5, color: '#6C7178', margin: '8px 0 0', maxWidth: 320, lineHeight: 1.4 }}>{APP_NAME} ist auf einen Fehler gestoßen. Deine Daten in der Cloud sind sicher.</p>
        <p style={{ fontSize: 12, color: '#686C72', margin: '10px 0 0', maxWidth: 320, wordBreak: 'break-word' }}>{msg}</p>
        <div style={{ marginTop: 22, width: '100%', maxWidth: 320, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" onClick={() => location.reload()} style={{ ...btn, background: C.ink, color: '#fff' }}>Neu laden</button>
          <button type="button" onClick={() => this.reset()} style={{ ...btn, background: 'rgba(24,26,29,.06)', color: C.ink }}>Lokalen Cache zurücksetzen</button>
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
  const pulseRef = useRef(null);
  const [ticket, setTicket] = useState(null);
  const [eventSheet, setEventSheet] = useState(null);
  const [planned, setPlanned] = useState(false);
  const [watchSheet, setWatchSheet] = useState(false);
  const [match, setMatch] = useState(null);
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
    setProfile({ onboarded: true, step: 5 });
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
      try { window.dispatchEvent(new CustomEvent('avran:forge', { detail: { ids: fresh.map((x) => String(x.id)), km: fresh.reduce((t, x) => t + Math.max(0, +x.km || 0), 0) } })); } catch { /* alte Browser */ }
    }
    Analytics.track(EV.ACTIVITY_SAVED, { count: fresh.length, source: String(fresh[0].source || 'manual'), sport: String(fresh[0].sport || 'run') });
    if (CLOUD) {
      try {
        await ds.saveActivities(id, fresh);
        const ids = new Set(fresh.map((x) => x.id));
        if (uidRef.current === id) setData((d) => ({ ...d, activities: (d.activities || []).map((x) => (ids.has(x.id) ? { ...x, synced: true } : x)) }));
        if (pulseRef.current) pulseRef.current.refresh(true); // Duo-Flammen serverseitig neu prüfen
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
  // Monats-Kennzahlen für die Rivalität (aus echten Aktivitäten + Apple-Health-Schritten)
  const month = useMemo(() => (profile && data ? monthFrom(data.activities, IS_NATIVE && profile.watch ? hk : null, now) : null), [data && data.activities, hk, profile && profile.watch, now - (now % 3600000)]); // eslint-disable-line react-hooks/exhaustive-deps
  // Wochen-km + Monats-Summen ins eigene Profil (Supabase) – andere sehen nur diese Zahlen
  const weekKm = training ? training.weekKm : null; const statsSent = useRef('');
  const statsKey = weekKm == null ? '' : `${uid}:${weekKm}${month ? `:${month.key}:${month.km}:${month.steps}:${month.bestPace}:${month.maxKmh}` : ''}`;
  useEffect(() => {
    if (!CLOUD || !uid || weekKm == null || phase !== 'app' || statsSent.current === statsKey) return undefined;
    const t = setTimeout(() => { ds.syncStats(uid, weekKm, month).then(() => { statsSent.current = statsKey; }).catch(() => {}); }, 1500);
    return () => clearTimeout(t);
  }, [uid, weekKm, phase, statsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const sessions = useMemo(() => (data ? [...(data.sessions || [])].sort((a, b) => a.start - b.start) : []), [data]);
  const upcoming = useMemo(() => sessions.find((s) => s.start + (s.dur || 60) * 60000 > now) || null, [sessions, now]);
  const daily = useMemo(() => (profile && data ? dailyProfiles(profile, data, now) : { todays: [], remaining: [], total: 0 }), [profile, data, now, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const unread = useMemo(() => (data ? chatIds(data).filter((id) => isUnread(data, id)).length : 0), [data, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const friendIds = useMemo(() => (data ? Object.keys(data.friends || {}).filter((id) => data.friends[id].status === 'accepted' && !(data.blocked || {})[id] && byId(id)) : []), [data, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const friendReqs = useMemo(() => (data ? Object.keys(data.friends || {}).filter((id) => data.friends[id].status === 'pending' && data.friends[id].dir === 'in' && !(data.blocked || {})[id]).length : 0), [data]);
  // Freunde-Puls, Kudos & Duo-Flammen (Supabase) + Monats-Summen der Freund:innen
  const pulse = usePulse({
    uid, active: phase === 'app', notify, getFriends: () => friendIds,
    onPeers: () => setPeersVer((v) => v + 1),
  });
  pulseRef.current = pulse;
  // Pacts: verbindliche 1v1-Wetten (Supabase)
  const pacts = usePacts({ uid, active: phase === 'app', notify });
  /* AVRAN-Brücke: echte Index-, Pact- und Revier-Daten für das Living Genome (nur lesen) */
  const [terrWatch, setTerrWatch] = useState(null);
  useEffect(() => {
    if (!CLOUD || !uid || phase !== 'app') { setTerrWatch(null); return undefined; }
    let off = false;
    const load = () => ds.territoryWatch().then((x) => { if (!off && x) setTerrWatch({ held: num0(x.held), fading: num0(x.fading) }); }).catch(() => {});
    load(); window.addEventListener('cad:terr', load);
    return () => { off = true; window.removeEventListener('cad:terr', load); };
  }, [uid, phase]);
  const avActs = data && data.activities;
  const avIdx = useMemo(() => {
    if (!profile) return null;
    const x = calcAthleteIndex(avActs, profile); const T = tierOf(x.score); const t30 = Date.now() - 30 * 86400000;
    const strength30 = (avActs || []).filter((a) => a && (a.sport === 'strength' || a.sport === 'hybrid') && +a.start >= t30).length;
    return { score: x.score, tier: T.id, label: capName(T.name), pillars: x.pillars, strength30 };
  }, [avActs, profile]);
  const pactList = (pacts && pacts.list) || EMPTY_LIST; const pactProg = (pacts && pacts.prog) || EMPTY_OBJ;
  const avPact = useMemo(() => {
    const p = pactList.find((x) => x.status === 'active') || pactList.find((x) => x.status === 'pending') || null;
    if (!p || !uid) return null;
    const other = p.creator === uid ? p.opponent : p.creator; const pr = pactProg[p.id] || {}; const a = pr[uid] || {}, b = pr[other] || {};
    return { id: String(p.id), vs: firstName((byId(other) || {}).name) || 'Freund:in', stake: pactStakeShort(p.stake), pending: p.status === 'pending', type: p.type, target: num0(p.target), mine: num0(a[p.type]), theirs: num0(b[p.type]) };
  }, [pactList, pactProg, uid, peersVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const pactWait = pactList.some((p) => p.status === 'pending' && p.opponent === uid);

  const ctx = {
    uid, profile, data, events, setProfile, setData, notify, training, sessions, upcoming, daily, typing, home, origin, setOrigin,
    tab, setTab, openChat, markRead, openPass: setTicket, openEvent: setEventSheet, openPlanned: () => setPlanned(true), openWatch: () => setWatchSheet(true),
    focusId, clearFocus: () => setFocusId(null), focusMatch: (id) => { setFocusId(id); setTab('matches'); },
    joinEvent, leaveEvent, saveUserEvent, deleteUserEvent, saveToCalendar, sendText, proposeSession, acceptProposal, like, pass,
    signOut, switchTo, replayIntro: () => { flush(); setPhase('replay'); },
    peersVer, friendIds, friendReqs, openFriends: (q = '') => setFriendsSheet({ open: true, q }), requestFriend, respondFriend,
    openUserActions: setUserActions, reportUser, blockUser, inviteToSession, refreshEvents, deleteAccount, addActivities, hk, hkSync, hub,
    openLive: () => gateLive(uid, () => setLiveOpen(true)), openWorkout: setWorkout, pulse, pacts, month,
  };

  const avInput = { app: ctx, Sheet, index: avIdx, pact: avPact, revier: terrWatch, startLive: () => setLiveOpen(true) };
  const depth = stack.length;
  // Hintergrund bei offenem Sheet nur abdunkeln (opacity) – kein Skalieren des ganzen DOMs; folgt beim Ziehen dem Finger
  const sunk = depth > 0;
  const sinkMv = useMotionValue(0);
  useEffect(() => { const c = animate(sinkMv, sunk ? 1 : 0, SHEET_IN); return () => c.stop(); }, [sunk, sinkMv]);
  const rootDim = useTransform([sinkMv, sheetPull], ([s, p]) => Math.max(0, 0.22 * s * (1 - p)));
  const surfaceRadius = compact ? 0 : 28;
  const introDone = (next) => { ds.setDevice({ introSeen: true }); setPhase(next); };
  const showStatus = !compact;
  return (
    <PhoneFrame compact={compact} scale={scale}>
      <GlobalStyles />
      <div ref={probe} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 w-0" style={{ height: 'var(--top)' }} />
      <SheetCtx.Provider value={sheetCtx}>
        <LayerCtx.Provider value={layer}>
          <AppCtx.Provider value={ctx}>
          <AvranProvider input={avInput}>
            <motion.div className="absolute inset-0 overflow-hidden" style={{ borderRadius: surfaceRadius }}>
              <AnimatePresence mode="wait" initial={false}>
                {(phase === 'intro' || phase === 'replay') && (
                  <motion.div key="intro" className="absolute inset-0" exit={{ opacity: 0, scale: 1.06, transition: { duration: 0.55, ease: EASE } }}>
                    <Intro replay={phase === 'replay'} soundsOn={!profile || profile.sounds !== false} profile={profile} setProfile={setProfile}
                      onSkip={() => introDone('auth')} onDone={() => { if (phase === 'replay') { setTabState('home'); setPhase('app'); } else introDone('auth'); }} />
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
                    <FxBoundary><Avran5DField /></FxBoundary>
                    <SwipeTabs tab={tab} tabs={TAB_IDS} onTab={setTab} onPeek={peekTabs}>
                      {TAB_IDS.map((t) => visited.has(t) && (
                        <TabPane key={t} id={t} active={tab === t}>
                          {t === 'home' && <HomeTab />}
                          {t === 'community' && <CommunityTab active={tab === 'community'} />}
                          {t === 'matches' && <MatchesTab active={tab === 'matches'} />}
                          {t === 'profile' && <ProfileTab />}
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
                    {IS_NATIVE && profile.watch && <Press onClick={() => hkSync(true)} className="soft mt-4 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold"><RotateCcw size={16} /> Jetzt synchronisieren{hk ? ` · ${timeStr(hk.at)}` : ''}</Press>}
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
                <FxBoundary><AvranSheets /></FxBoundary>
                <WorkoutSheet act={workout} onClose={() => setWorkout(null)} />
                <SceneHost />
                <BrandSplash />
              </>
            )}
            <Toast toast={toast} depth={depth} />
          </AvranProvider>
          </AppCtx.Provider>
        </LayerCtx.Provider>
      </SheetCtx.Provider>
      {showStatus && <StatusBar light={depth > 0} />}
      {showStatus && <span aria-hidden className="absolute left-1/2 top-[11px] z-[1201] h-[36px] w-[124px] -translate-x-1/2 rounded-full bg-black" />}
      {showStatus && <span aria-hidden className={`pointer-events-none absolute bottom-[8px] left-1/2 z-[1201] h-[5px] w-[136px] -translate-x-1/2 rounded-full transition-colors duration-300 ${depth > 0 ? 'bg-black/80' : 'bg-[#161618]/85'}`} />}
    </PhoneFrame>
  );
}
