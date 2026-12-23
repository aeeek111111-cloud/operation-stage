/* .GPX lesen: Strecke, aktive Zeit, Pausen, Kilometer-Zeiten und Höhenmeter aus den Trackpunkten. Danach weiß der Coach so viel wie nach einem Live-Workout. */
import { hashStr, haversine } from '../core/basis.jsx';

const SPORT = [[/^1$|bik|cycl|rad|velo|vélo/, 'bike'], [/swim|schwimm|nat/, 'swim'], [/trail/, 'trail'], [/hik|wander|randon/, 'hike'], [/walk|geh|marche/, 'walk'], [/row|ruder|aviron|paddl/, 'row']];
/** Stehen heißt: langsamer als 0,5 m/s oder eine Lücke von über 20 Sekunden ohne echte Strecke */
export function werteSpur(p) {
  let km = 0; let aktiv = 0; let pause = 0; const splits = []; let naechster = 1; let seit = 0; let auf = 0; let basis = null; const mitZeit = p.length > 1 && p.every((x) => Number.isFinite(x.t)) && p[p.length - 1].t > p[0].t;
  for (let i = 1; i < p.length; i += 1) {
    const d = haversine(p[i - 1], p[i]); const dt = mitZeit ? Math.max(0, (p[i].t - p[i - 1].t) / 1000) : 0; const v = dt > 0 ? (d * 1000) / dt : 0; km += d;
    if (mitZeit) { if (v < 0.5 || (dt > 20 && v < 0.8)) pause += dt; else aktiv += dt; }
    while (km >= naechster && mitZeit) { const u = d > 0 ? (km - naechster) / d : 0; const t = aktiv - (v < 0.5 ? 0 : dt * u); splits.push(Math.round(t - seit)); seit = t; naechster += 1; }
    if (Number.isFinite(p[i].h)) { if (basis == null) basis = Number.isFinite(p[0].h) ? p[0].h : p[i].h; if (p[i].h > basis + 3) { auf += p[i].h - basis; basis = p[i].h; } else if (p[i].h < basis) basis = p[i].h; } // unter 3 Metern ist es Rauschen
  }
  return { km, aktiv: Math.round(aktiv), pause: Math.round(pause), splits: splits.slice(0, 200), hoehe: Math.round(auf), mitHoehe: basis != null, mitZeit };
}
export function leseGpx(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml'); if (doc.getElementsByTagName('parsererror').length) throw new Error('parse');
  let pts = Array.from(doc.getElementsByTagName('trkpt')); if (pts.length < 2) pts = Array.from(doc.getElementsByTagName('rtept')); if (pts.length < 2) throw new Error('empty');
  const feld = (p, n) => { const e = p.getElementsByTagName(n)[0]; return e ? e.textContent : ''; };
  const p = pts.map((x) => ({ lat: parseFloat(x.getAttribute('lat')), lng: parseFloat(x.getAttribute('lon')), t: Date.parse(feld(x, 'time')), h: parseFloat(feld(x, 'ele')) })).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng));
  const s = werteSpur(p); if (!(s.km >= 0.05)) throw new Error('empty'); if (!s.mitZeit) throw new Error('zeit');
  const type = feld(doc, 'type').trim().toLowerCase(); const sport = (SPORT.find(([re]) => re.test(type)) || [0, 'run'])[1]; const start = p[0].t; const km = Math.round(s.km * 100) / 100;
  return { id: `gpx:${hashStr(`${start}:${s.km.toFixed(3)}`)}`, sport, start, km, min: Math.min(2880, Math.max(1, Math.round(s.aktiv / 60))), kcal: null, source: 'gpx', tele: { aktiv: s.aktiv, pause: s.pause, splits: s.splits, gps: 1, ...(s.mitHoehe ? { hoehe: s.hoehe } : {}) } };
}
