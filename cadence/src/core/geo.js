/* Standort und Städtesuche */
import { CITIES, haversine, norm } from './basis.jsx';
import { sprache } from '../lib/i18n.js';

const inFrame = (() => { try { return window.self !== window.top; } catch { return true; } })();
/* In der Claude-Vorschau (Offline-Build im iframe) sind externe Hosts gesperrt: dort gar nicht erst anfragen. */
export const SANDBOXED = inFrame && typeof window !== 'undefined' && !!window.CADENCE_LOCAL_IMAGES;
const geoAllowed = () => {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return false;
  try { const fp = document.permissionsPolicy || document.featurePolicy; return !fp || fp.allowsFeature('geolocation'); } catch { return true; }
};
export const Geo = {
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
      const j = await Geo.nominatim(`search?format=jsonv2&limit=5&accept-language=${sprache()}&q=${encodeURIComponent(q)}`);
      return j.map((r) => { const parts = String(r.display_name || '').split(','); return { name: r.name || parts[0], detail: parts.slice(1, 3).join(',').trim(), lat: +r.lat, lng: +r.lon }; });
    } catch { return null; }
  },
  /** Ein Ort mit Land, für eingetragene Events */
  async finde(q) {
    const r = (j) => j && j[0] && { lat: +j[0].lat, lng: +j[0].lon, land: String((j[0].address || {}).country_code || '').toUpperCase() };
    try { const p = r(await Geo.nominatim(`search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(q)}`)); return p && p.land ? p : null; } catch { return null; }
  },
  /** Land eines Punkts als Kürzel. Der Punkt geht nur auf rund 10 km gerundet raus und wird gemerkt. */
  async land(lat, lng) {
    const k = `${lat.toFixed(1)},${lng.toFixed(1)}`; const KEY = 'cadence.v2.land';
    try { const m = JSON.parse(localStorage.getItem(KEY) || 'null'); if (m && m.k === k) return m.l; } catch { /* privater Modus */ }
    try { const j = await Geo.nominatim(`reverse?format=jsonv2&zoom=5&lat=${lat.toFixed(1)}&lon=${lng.toFixed(1)}`); const l = String((j.address || {}).country_code || '').toUpperCase(); if (!/^[A-Z]{2}$/.test(l)) return null; try { localStorage.setItem(KEY, JSON.stringify({ k, l })); } catch { /* voll */ } return l; } catch { return null; }
  },
  /** Name der Stadt. Dein Punkt geht nur auf rund 1 km gerundet raus. */
  async reverse(lat, lng) {
    try {
      const j = await Geo.nominatim(`reverse?format=jsonv2&zoom=10&accept-language=${sprache()}&lat=${lat.toFixed(2)}&lon=${lng.toFixed(2)}`);
      const a = j.address || {}; return a.city || a.town || a.village || a.municipality || a.county || null;
    } catch { return null; }
  },
  async street(lat, lng) {
    try {
      const j = await Geo.nominatim(`reverse?format=jsonv2&zoom=17&accept-language=${sprache()}&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`);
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
