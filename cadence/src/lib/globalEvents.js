/* Sport-Events weltweit: Form der Daten, Sortierung nach Nähe, Datum in Ortszeit, Karten-Links und das Lesen eingefügter Posts.
   Reine Rechnung ohne Oberfläche. */
import { loc, sprache, t, wahl } from './i18n.js';

const s = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : ''); const z = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const griff = (v) => (/^[A-Za-z0-9._]{1,30}$/.test(s(v, 40)) ? v : '');
/** Ein Instagram- oder TikTok-Profil zeigen wir nur, wenn es als echt bestätigt ist (social_verified) oder ein Mitglied es selbst eingetragen hat. Geratene Namen führen ins Leere. */
const bestaetigt = (r) => r.social === true || r.sicher !== true;
export const eventAus = (r) => ({
  id: s(r.id, 60), spot: r.art === 'spot', title: s(r.title, 90), sport: s(r.sport, 24) || 'run', start: r.start ? Date.parse(r.start) : null, ende: r.ende ? Date.parse(r.ende) : null, ganz: r.ganz !== false, tbc: r.tbc === true, tz: s(r.tz, 60) || 'Europe/Berlin',
  stadt: s(r.stadt, 80), land: /^[A-Z]{2}$/.test(r.land) ? r.land : '', adresse: s(r.adresse, 160), ca: r.ca === true, lat: z(r.lat), lng: z(r.lng), ig: bestaetigt(r) ? griff(r.ig) : '', tt: bestaetigt(r) ? griff(r.tt) : '', url: /^https:\/\//.test(s(r.url, 300)) ? s(r.url, 300) : '', text: s(r.text, 400),
  sicher: r.sicher === true, meins: r.meins === true, n: z(r.n), dabei: r.dabei === true, runde: s(r.runde, 60) || null, suchen: z(r.suchen),
});

/* ── Ort und Nähe ─────────────────────────────────────────────────────── */
export const NAH = 120; // Kilometer
export const weg = (a, b) => { const r = Math.PI / 180; const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); };
/** Land ohne Anfrage schätzen: das des nächsten Events. Die genaue Antwort holt useSportEvents später nach. */
export const landNahe = (alle, hier) => { let b = null; for (const e of alle) { const d = weg(hier, e); if (!b || d < b.d) b = { d, land: e.land }; } return b ? b.land : 'DE'; };
export function landName(cc) { try { return new Intl.DisplayNames([loc()], { type: 'region', style: cc === 'HK' || loc() !== 'fr-FR' ? 'short' : 'long' }).of(cc) || cc; } catch { return cc; } }
/** „Paris · Frankreich“, bei Stadtstaaten nur einmal */
export const ort = (e, trenner = ' · ') => { const stadt = t(e.stadt); const land = e.land ? landName(e.land) : ''; return land && land !== stadt ? `${stadt}${trenner}${land}` : stadt; };
/** Die Filter unter „Events“. Jeder zeigt genau seine Sportart: HYROX nur, wo HYROX drinsteckt, Trail nur echte Trail-Läufe. */
export const EVENT_FILTER = [['all', 'Alle'], ['run', 'Laufen'], ['trail', 'Trail'], ['hyrox', 'HYROX'], ['tri', 'Triathlon']];
export const passt = (e, f) => (f === 'all' ? true : f === 'hyrox' ? /hyrox/i.test(e.title) : f === 'run' ? e.sport === 'run' && !/hyrox|trail/i.test(e.title) : e.sport === f);
/** bereich: nah · land · welt. Termine nach Datum, Treffpunkte nach Entfernung. */
export function ordne(alle, { bereich, hier, land, sport = 'all' }) {
  const mit = alle.map((e) => ({ ...e, weg: weg(hier, e) })).filter((e) => passt(e, sport) && (bereich === 'welt' || (bereich === 'land' ? e.land === land : e.weg <= NAH)));
  return { termine: mit.filter((e) => !e.spot).sort((a, b) => a.start - b.start || a.weg - b.weg), orte: mit.filter((e) => e.spot).sort((a, b) => a.weg - b.weg) };
}

/* ── Datum, immer in der Ortszeit des Events ──────────────────────────── */
const fmt = (tz, o) => { try { return new Intl.DateTimeFormat(loc(), { timeZone: tz, ...o }); } catch { return new Intl.DateTimeFormat(loc(), o); } };
const gross = (x) => x.charAt(0).toUpperCase() + x.slice(1);
export function wann(e, lang = false) {
  if (e.spot || !e.start) return wahl('Jederzeit', 'Any time', 'À tout moment');
  if (e.tbc) return `${gross(fmt(e.tz, { month: 'long', year: 'numeric' }).format(e.start))} · ${wahl('Tag folgt', 'day to be announced', 'jour à confirmer')}`;
  const o = lang ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
  const mehr = e.ende && e.ende - e.start > 86400000; let d;
  if (mehr) { const f = fmt(e.tz, { day: 'numeric', month: lang ? 'long' : 'short', year: 'numeric' }); try { d = f.formatRange(e.start, e.ende); } catch { d = `${f.format(e.start)} – ${f.format(e.ende)}`; } } else d = fmt(e.tz, o).format(e.start);
  return gross(d) + (e.ganz ? '' : ` · ${fmt(e.tz, { hour: '2-digit', minute: '2-digit' }).format(e.start)}`);
}
export const tagMonatKurz = (e) => (e.start && !e.tbc ? { tag: fmt(e.tz, { day: 'numeric' }).format(e.start).replace('.', ''), monat: fmt(e.tz, { month: 'short' }).format(e.start).replace('.', '') } : { tag: '?', monat: e.start ? fmt(e.tz, { month: 'short' }).format(e.start).replace('.', '') : '' });

/* ── Karten und Profile ───────────────────────────────────────────────── */
/** Adresse statt Koordinate, damit die Navigation den richtigen Eingang findet */
const ziel = (e) => encodeURIComponent(e.ca ? `${e.title}, ${e.stadt}` : [e.adresse, e.stadt].filter((x, i, l) => x && !(i && l[0].includes(x))).join(', ') || `${e.lat},${e.lng}`);
export const karten = (e) => ({ apple: `https://maps.apple.com/?${e.ca ? `ll=${e.lat},${e.lng}&` : ''}q=${ziel(e)}`, google: `https://www.google.com/maps/search/?api=1&query=${ziel(e)}` });
export const istApple = () => typeof navigator !== 'undefined' && /iPhone|iPad|Macintosh/.test(navigator.userAgent);
export const profil = { ig: (h) => `https://www.instagram.com/${h}/`, tt: (h) => `https://www.tiktok.com/@${h}` };
export const seite = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

/* ── Zeitzone eines Landes (für eigene Events) ────────────────────────── */
const TZ = { DE: 'Europe/Berlin', AT: 'Europe/Vienna', CH: 'Europe/Zurich', FR: 'Europe/Paris', MC: 'Europe/Monaco', IT: 'Europe/Rome', ES: 'Europe/Madrid', PT: 'Europe/Lisbon', NL: 'Europe/Amsterdam', BE: 'Europe/Brussels', LU: 'Europe/Luxembourg', GB: 'Europe/London', IE: 'Europe/Dublin', DK: 'Europe/Copenhagen', SE: 'Europe/Stockholm', NO: 'Europe/Oslo', FI: 'Europe/Helsinki', PL: 'Europe/Warsaw', CZ: 'Europe/Prague', GR: 'Europe/Athens', TR: 'Europe/Istanbul', JP: 'Asia/Tokyo', KR: 'Asia/Seoul', CN: 'Asia/Shanghai', HK: 'Asia/Hong_Kong', SG: 'Asia/Singapore', TH: 'Asia/Bangkok', AE: 'Asia/Dubai', IN: 'Asia/Kolkata', ZA: 'Africa/Johannesburg', MA: 'Africa/Casablanca', BR: 'America/Sao_Paulo', NZ: 'Pacific/Auckland' };
export function zone(land, lng = 0) {
  if (TZ[land]) return TZ[land];
  if (land === 'US' || land === 'CA') return lng < -115 ? 'America/Los_Angeles' : lng < -101 ? 'America/Denver' : lng < -86 ? 'America/Chicago' : 'America/New_York';
  if (land === 'MX') return 'America/Mexico_City'; if (land === 'AU') return lng < 130 ? 'Australia/Perth' : 'Australia/Sydney';
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'Europe/Berlin'; }
}

/* ── Einen Post lesen, ganz ohne KI ───────────────────────────────────── */
const MONATE = [['jan', 'januar', 'january', 'janvier', 'janv'], ['feb', 'februar', 'february', 'fevrier', 'fevr', 'fev'], ['mar', 'marz', 'maerz', 'march', 'mars', 'mrz'], ['apr', 'april', 'avril', 'avr'], ['mai', 'may'], ['jun', 'juni', 'june', 'juin'], ['jul', 'juli', 'july', 'juillet', 'juil'], ['aug', 'august', 'aout'], ['sep', 'sept', 'september', 'septembre'], ['okt', 'oct', 'oktober', 'october', 'octobre'], ['nov', 'november', 'novembre'], ['dez', 'dec', 'dezember', 'december', 'decembre']];
const TAGE = [['sonntag', 'sunday', 'dimanche'], ['montag', 'monday', 'lundi'], ['dienstag', 'tuesday', 'mardi'], ['mittwoch', 'wednesday', 'mercredi'], ['donnerstag', 'thursday', 'jeudi'], ['freitag', 'friday', 'vendredi'], ['samstag', 'saturday', 'samedi', 'sonnabend']];
const SPORTWORTE = [['hybrid', /hyrox|hybrid|deka/], ['tri', /triathlon|ironman/], ['trail', /trail/], ['bike', /\b(rad|bike|ride|cycling|velo|rennrad|gravel|sortie velo)\b/], ['swim', /schwimm|swim|natation/], ['strength', /kraft|gym|strength|calisthenics|muscu/], ['yoga', /yoga|pilates/], ['tennis', /tennis|padel/], ['climb', /boulder|klettern|climb|escalade/], ['football', /fussball|football|soccer|\bfoot\b/], ['basketball', /basketball|basket/], ['volleyball', /volley/], ['martial', /boxen|boxing|\bmma\b|kampfsport|boxe/], ['hike', /wander|hike|hiking|randonnee/], ['run', /\blauf|\brun|running|marathon|\b(5|10|21) ?k(m)?\b|course|jog/]];
const klar = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const zwei = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${zwei(m)}-${zwei(d)}` : null; };
function datumAus(k, heute) {
  const h = new Date(heute); const jahr = h.getFullYear(); const start = iso(jahr, h.getMonth() + 1, h.getDate());
  const naechstes = (m, d, y) => { const j = y ? (y < 100 ? 2000 + y : y) : jahr; const a = iso(j, m, d); return a && !y && a < start ? iso(j + 1, m, d) : a; };
  let m = /\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/.exec(k); if (m) return iso(+m[1], +m[2], +m[3]);
  const mon = (w) => MONATE.findIndex((l) => l.includes(w.replace('.', ''))) + 1; const W = '[a-z]{3,9}\\.?';
  for (const x of k.matchAll(new RegExp(`\\b(\\d{1,2})(?:\\.|st|nd|rd|th|er)?(?:\\s*(?:-|–|&|und|and|et|bis)\\s*\\d{1,2}\\.?)?\\s+(?:de |of )?(${W})(?:,?\\s+(20\\d\\d))?`, 'g'))) { const n = mon(x[2]); if (n) { const a = naechstes(n, +x[1], x[3] ? +x[3] : 0); if (a) return a; } }
  for (const x of k.matchAll(new RegExp(`\\b(${W})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(20\\d\\d))?`, 'g'))) { const n = mon(x[1]); if (n) { const a = naechstes(n, +x[2], x[3] ? +x[3] : 0); if (a) return a; } }
  m = /\b(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?![\d:])/.exec(k); if (m && +m[2] <= 12 && +m[1] <= 31) { const a = naechstes(+m[2], +m[1], m[3] ? +m[3] : 0); if (a) return a; }
  const plus = (n) => { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + n); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  if (/\b(heute|today|tonight|ce soir|aujourd'?hui)\b/.test(k)) return plus(0); if (/\b(morgen|tomorrow|demain)\b/.test(k)) return plus(1);
  const w = TAGE.findIndex((l) => l.some((t) => new RegExp(`\\b${t}\\b`).test(k))); return w < 0 ? null : plus(((w - h.getDay() + 7) % 7) || 7);
}
function uhrAus(k) {
  let m = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/.exec(k); if (m && +m[1] <= 12) return `${zwei((+m[1] % 12) + (m[3] === 'pm' ? 12 : 0))}:${m[2] || '00'}`;
  m = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(k) || /\b([01]?\d|2[0-3])h([0-5]\d)?\b/.exec(k) || /\b([01]?\d|2[0-3])(?:[.:]([0-5]\d))?\s*uhr\b/.exec(k); return m ? `${zwei(+m[1])}:${m[2] || '00'}` : null;
}
/** Caption oder Link → Entwurf. Was nicht drinsteht, bleibt leer und wird im Formular ergänzt. */
export function leseText(roh, { handle = '', staedte = [], heute = Date.now() } = {}) {
  const link = (/https?:\/\/[^\s]*(?:instagram|tiktok)\.com\/[^\s)]*/i.exec(roh) || [''])[0].replace(/^http:/, 'https:').replace(/[?#].*$/, ''); const tt = /tiktok/i.test(link);
  const text = roh.replace(/https?:\/\/\S+/g, ' '); const k = klar(text); const zeilen = text.replace(/([.!?])\s{2,}/g, '$1\n').split('\n').map((x) => x.trim()).filter(Boolean);
  const an = (/(?:^|[^\w.])@([A-Za-z0-9._]{2,30})/.exec(text) || [])[1]; const von = (handle.replace(/^@/, '').trim() || (tt && (/@([A-Za-z0-9._]{2,30})/.exec(link) || [])[1]) || an || '').replace(/\.$/, '');
  const ort = zeilen.map((x) => /(?:📍|🗺️?|(?:treffpunkt|meeting ?point|where|ort|lieu|rdv|rendez-vous|start|départ|meet|location|adresse)\s*[:：])\s*(.+)/iu.exec(x)).find(Boolean); let adresse = ort ? ort[1].replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/#\S+/g, '').trim().slice(0, 160) : '';
  const stadt = staedte.filter((c) => c.length > 2).sort((a, b) => b.length - a.length).find((c) => new RegExp(`(^|[^a-z])${klar(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(k)) || '';
  if (adresse && stadt && klar(adresse) === klar(stadt)) adresse = '';
  const sauber = (x) => x.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/#\S+/g, '').replace(/@[\w.]+/g, '').replace(/\s+/g, ' ').replace(/^[\s:–|•*-]+|[\s:–|•*!-]+$/g, '').trim();
  const title = (zeilen.map(sauber).find((x) => x.length > 3 && !/^\d{1,2}[.:/]/.test(x) && !/^(wann|when|quand|treffpunkt|where|wo|ort)\b/i.test(x)) || '').replace(/^([^]*?[.!?])\s[^]*$/, '$1').slice(0, 60).trim();
  const treffer = SPORTWORTE.find(([, r]) => r.test(k));
  return { title, sport: treffer ? treffer[0] : 'run', tag: datumAus(k, heute), uhr: uhrAus(k), adresse, stadt, ig: tt ? '' : von, tt: tt ? von : '', url: link, nurLink: !!link && k.replace(/[^a-z]/g, '').length < 12, [sprache()]: '' };
}
