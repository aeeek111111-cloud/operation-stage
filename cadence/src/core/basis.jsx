/* Grundlagen: Konfiguration, Datum, Zahlen, Orte und Sportarten. Keine Oberfläche, keine Daten. */
import { useState, useEffect } from 'react';
import { BRAND } from '../../brand.js';
import { listen, loc, wahl } from '../lib/i18n.js';
import {
  Footprints, Dumbbell, Bike, Mountain, Zap, Waves, PersonStanding, Sailboat, TreePine, MountainSnow, Flower2, Swords, Goal,
  Dribbble, Volleyball, Medal,
} from 'lucide-react';


/* ────────────────────────────────────────────────────────────────────────────
   0 · BACKEND-KONFIGURATION
   Beide Werte gesetzt → Supabase (Cloud, geräteübergreifend). Beide leer ("") → lokaler Demo-Modus.
   Der Publishable/Anon-Key ist für den Browser bestimmt; geschützt wird über Row Level Security (supabase.sql).
   ──────────────────────────────────────────────────────────────────────────── */
export const SUPABASE_URL = process.env.CAD_URL || "https://tjyhqmadpuxvghuepexp.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable__ZD5kavcIoh89te6NKpr9A_WMpPp36c";
/** Sichtbarer App-Name (zentral in brand.js) */
export const APP_NAME = BRAND.APP_NAME;
export const CLOUD = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
/** supabase-js v2 als ESM vom CDN (versioniert); zweite Quelle als Ausweichweg. */
export const SUPABASE_ESM = process.env.CAD_ESM ? [process.env.CAD_ESM] : ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm', 'https://esm.sh/@supabase/supabase-js@2.120.0'];
/** Native Hülle (Capacitor/iOS): Plugins nur dort – im Web bleiben alle Aufrufe stumm. */
export const IS_NATIVE = (() => {
  try { const Cap = typeof window !== 'undefined' && window.Capacitor; return !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform()); } catch { return false; }
})();
/** HTML-Escaping für jeden dynamischen String, der als rohes HTML in den DOM geht (Leaflet-Icons). JSX escapt selbst. */
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
/** Nur https-Bild-URLs ohne Sonderzeichen (fremde Profile, Sessions). */
export const safeUrl = (u) => typeof u === 'string' && /^https:\/\/[^\s"'()<>\\]+$/.test(u);
export const EASE = [0.22, 1, 0.36, 1]; // iOS-Sheet-Kurve
export const spring = { type: 'spring', stiffness: 420, damping: 36 };

/* ────────────────────────────────────────────────────────────────────────────
   3 · INHALTE (Sportarten, Uhren, Prompts, Profile, Communities, Event-Vorlagen)
   ──────────────────────────────────────────────────────────────────────────── */
const TennisIcon = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={`lucide ${className}`} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M5.2 5.8c3.4 3.4 3.4 9 0 12.4M18.8 5.8c-3.4 3.4-3.4 9 0 12.4" />
  </svg>
);
export const SPORTS = {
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
export const SPORT_KEYS = Object.keys(SPORTS);
export const raceIn = (ts) => { const d = Math.round((startOfDay(ts).getTime() - startOfDay(Date.now()).getTime()) / 86400000); return d <= 0 ? 'Heute' : d === 1 ? 'Morgen' : `in ${int(d)} Tagen`; };

/* Offline-Ortstabelle (Fallback, wenn keine Geocoding-Anfrage möglich ist) */
export const CITIES = {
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
export const DEFAULT_CENTER = { lat: 52.52, lng: 13.405, city: 'Berlin' };

/* ────────────────────────────────────────────────────────────────────────────
   4 · HILFSFUNKTIONEN (Format, Zeit, Geo, Zufall, Matching, Trainingsdaten)
   ──────────────────────────────────────────────────────────────────────────── */
export const WD = listen(['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']);
/** „Do, 8. April“, auf Französisch „Jeu. 8 avril“ */
export const mitTag = (d, rest) => { const w = WD[new Date(d).getDay()]; return wahl(`${w}, ${rest}`, `${w}, ${rest}`, `${w.charAt(0).toUpperCase()}${w.slice(1)} ${rest}`); };
export const WDL = listen(['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'], ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']);
export const MON = listen(['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']);
/** „3. März“ · „3 March“ · „3 mars“ */
export const tagMonat = (d) => { const x = new Date(d); return wahl(`${x.getDate()}. ${MON[x.getMonth()]}`, `${x.getDate()} ${MON[x.getMonth()]}`, `${x.getDate() === 1 ? '1er' : x.getDate()} ${MON[x.getMonth()]}`); };
/** „3.12.“ · „3/12“ */
export const tagKurz = (d) => { const x = new Date(d); return wahl(`${x.getDate()}.${x.getMonth() + 1}.`, `${x.getDate()}/${x.getMonth() + 1}`, `${x.getDate()}/${x.getMonth() + 1}`); };
/** Tag im Monat: „3.“ · „3“ */
export const tagNr = (d) => { const n = new Date(d).getDate(); return wahl(`${n}.`, `${n}`, `${n}`); };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const de = (n, dec = 1) => Number(n).toLocaleString(loc(), { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const int = (n) => Math.round(n).toLocaleString(loc());
export const pad2 = (n) => String(n).padStart(2, '0');
export const paceStr = (s) => { const r = Math.round(s); return `${Math.floor(r / 60)}:${pad2(r % 60)}`; };
export const hm = (min) => (min >= 60 ? `${Math.floor(min / 60)}:${pad2(Math.round(min % 60))} h` : `${Math.round(min)} min`);
export const timeStr = (d) => { const x = new Date(d); return `${pad2(x.getHours())}:${pad2(x.getMinutes())}`; };
export const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const dayDiff = (d, ref = Date.now()) => Math.round((startOfDay(d) - startOfDay(ref)) / 86400000);
export const fullWhen = (d) => { const n = dayDiff(d); const x = new Date(d); return `${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `${WDL[x.getDay()]}, ${tagMonat(x)}`} · ${timeStr(x)}`; };
export const shortWhen = (d) => { const n = dayDiff(d); const x = new Date(d); return `${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : WD[x.getDay()]} ${timeStr(x)}`; };
export const longWhen = (d) => { const x = new Date(d); const n = dayDiff(x); return `${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : WDL[x.getDay()]} · ${timeStr(x)}`; };
export const longDate = (d = new Date()) => `${WDL[d.getDay()]}, ${tagMonat(d)}`;
export const chatTime = (ts) => { const n = dayDiff(ts); const x = new Date(ts); return n === 0 ? timeStr(x) : n === -1 ? 'Gestern' : n > -7 ? WDL[x.getDay()] : tagKurz(x); };
export const countdown = (ms) => {
  if (ms <= 60000) return 'jetzt';
  const m = Math.round(ms / 60000); if (m < 60) return `in ${m} Min.`;
  const h = Math.floor(m / 60); if (h < 24) return `in ${h} Std.${m % 60 ? ` ${m % 60} Min.` : ''}`;
  const d = Math.round(h / 24); return d === 1 ? 'in 1 Tag' : `in ${d} Tagen`;
};
/* Der Tag wechselt um 08:00 Uhr */
export const dayKey = (t = Date.now()) => { const d = new Date(t - 8 * 3600000); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
export const newId = (p = '') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const initials = (name = '') => name.trim().split(/\s+/).map((s) => s[0]).join('').slice(0, 2).toUpperCase() || '·';
export const firstName = (name = '') => name.trim().split(/\s+/)[0] || '';

/* Deterministischer Zufall (gleiches Gebiet → gleiche Events, kein Springen beim Scrollen) */
export const hashStr = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* Geo: Haversine-Distanz, Zielpunkt, Himmelsrichtung */
export const R_EARTH = 6371;
export const toRad = (d) => (d * Math.PI) / 180;
export function haversine(a, b) {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
}
export const fmtDist = (km) => (km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${de(km, km < 10 ? 1 : 0)} km`);
/* Live-Training, Workout-Analyse & Monats-Rivalität: deterministische Engine direkt im Code (keine API, keine erfundenen Werte). */
const WALK_SPORT = { label: 'Gehen', short: 'Gehen', icon: PersonStanding };
const MEHR_SPORT = { walk: WALK_SPORT, tri: { label: 'Triathlon', short: 'Triathlon', icon: Medal } }; // nicht wählbar im Profil, aber bei Events
export const sportOf = (k) => SPORTS[k] || MEHR_SPORT[k] || SPORTS.hybrid;
/** Kurzer Name für Schilder: „Mi · Kraft“, „Di · HYROX“ */
export const sportWort = (k) => (k === 'hybrid' ? 'HYROX' : k === 'other' ? 'Workout' : k === 'walk' ? 'Gehen' : sportOf(k).short);
export const clockStr = (sec) => { const s = Math.max(0, Math.floor(sec)); const h = Math.floor(s / 3600); return h ? `${h}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}` : `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`; };

export function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const ro = new ResizeObserver(() => setW(el.offsetWidth));
    ro.observe(el); setW(el.offsetWidth);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}
/* iOS-Tastatur: wie weit verdeckt sie den Bildschirm? */
export function useKeyboardInset(active) {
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

/** iCalendar-Datei (RFC 5545) für Apple Kalender & Co. */
export function buildICS({ id, title, start, dur = 60, place = '', lat, lng, desc = '', tagVorher = false }) {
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
    `DESCRIPTION:${esc(desc)}`, ...(tagVorher ? ['BEGIN:VALARM', 'TRIGGER:-PT23H', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${title}: bitte bestätigen`)}`, 'END:VALARM'] : []), 'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
export function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }
}
export const appleMapsUrl = (lat, lng, q) => `https://maps.apple.com/?ll=${lat.toFixed(5)},${lng.toFixed(5)}&q=${encodeURIComponent(q)}&z=16`;

/* ────────────────────────────────────────────────────────────────────────────
   CLOUD-BACKEND (Supabase) — gleiche Schnittstelle wie DataService, plus Social-Funktionen.
   Der lokale Store dient als Cache: flackerfreier Start (snapshot) und Offline-Fallback.
   ──────────────────────────────────────────────────────────────────────────── */
export const uuid = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  const b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
/** Adresse der App (GitHub Pages/Browser). In Capacitor stattdessen ein Deep Link (z. B. cadence://auth) registrieren. */
/** In der iPhone-App zeigen geteilte Links auf die Webseite, nicht auf die App-interne Adresse. */
const WEB = 'https://aeeek111111-cloud.github.io/operation-stage/cadence/';
export const appUrl = () => (IS_NATIVE ? WEB : typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '');

/* ────────────────────────────────────────────────────────────────────────────
   8 · ORT & KARTE: Geolocation, Nominatim (OpenStreetMap), Leaflet-Loader
   ──────────────────────────────────────────────────────────────────────────── */
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/* ── Trainings-Säulen als Image-Accordion: reines Flex-Grow per CSS-Transition, keine layout-Projektion ─────────────── */
export const num0 = (v) => (Number.isFinite(+v) ? +v : 0);
