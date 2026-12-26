/* Datenzugriff: lokaler Speicher und Supabase hinter derselben Schnittstelle */
import { sprache } from '../lib/i18n.js';
import { schlank } from '../lib/kraft.js';
import {
  SUPABASE_URL, SUPABASE_ANON_KEY, APP_NAME, CLOUD, heil, kurz, safeUrl, SPORTS, clamp, dayKey, newId, hashStr,
  appUrl, norm, num0,
} from './basis.jsx';

export const PROMPTS = [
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
export const PEERS = new Map();
POOL.forEach((p) => { p.username = `${p.id}.${p.sports[0]}`; });
export const byId = (id) => (id && PEERS.get(id)) || POOL.find((p) => p.id === id);

/* Sport-Hub: echte Run Clubs, Races 2026/27 und HYROX-/FitX-Gyms – Spiegel von supabase.sql §10.
   Offline-/Demo-Fallback, bis die Clubs aus Supabase geladen sind (keine erfundenen Platzhalter). */
export const CLUB_CATS = { run_club: 'Run Club', race: 'Race', gym: 'Gym & Kurs', community: 'Verein' };
const CLUB_MODES = ['open', 'request', 'external'];
export const CLUB_SEED = [
  ["oace-club-koeln", "OACE Club Köln", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Iron&Soul", "Köln", 50.9205, 6.929, ""],
  ["oace-club-duesseldorf", "OACE Club Düsseldorf", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Café DAILYDOSE", "Düsseldorf", 51.221, 6.779, ""],
  ["oace-club-berlin", "OACE Club Berlin", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Mindspace", "Berlin", 52.5268, 13.4013, ""],
  ["oace-club-hamburg", "OACE Club Hamburg", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Maora Matcha", "Hamburg", 53.556, 9.968, ""],
  ["oace-club-muenchen", "OACE Club München", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Daily Matcha", "München", 48.1372, 11.5755, ""],
  ["oace-club-frankfurt", "OACE Club Frankfurt", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "Braky Café", "Frankfurt am Main", 50.115, 8.688, ""],
  ["oace-club-muenster", "OACE Club Münster", "run_club", "run", "Do · 18:30", null, "6 km · ~6:30 /km", "Kostenlos", "open", "LunaVia Manufaktur", "Münster", 51.9625, 7.625, ""],
  ["runclub42", "RUNCLUB42", "run_club", "run", "Do · 18:00", null, "Alle Level", "Kostenlos", "open", "Ottenbrucher Bahnhof", "Wuppertal", 51.2611, 7.1253, ""],
  ["wuppertal-running-club", "Wuppertal Running Club", "run_club", "run", "Mi · 18:30", null, "Alle Level", "Kostenlos", "open", "Mirker Bahnhof", "Wuppertal", 51.2673, 7.1517, ""],
  ["pace-chasers-wuppertal", "Pace Chasers Wuppertal", "run_club", "run", "So · 10:00", null, "5–6 km + Kaffee", "Kostenlos", "open", "Xafé Elberfeld", "Wuppertal", 51.2565, 7.145, ""],
  ["first-miles-running-club", "First Miles Running Club", "run_club", "run", "Mo · 18:00", null, "Alle Level", "Kostenlos", "open", "Bahnhof Varresbeck", "Wuppertal", 51.256, 7.102, ""],
  ["bunert-lauftreff", "Bunert Lauftreff", "run_club", "run", "Sa · 09:00", null, "5:00–6:00 /km", "Kostenlos", "open", "Friedrich-Ebert-Straße", "Wuppertal", 51.2555, 7.1365, ""],
  ["tal-tiger-runclub", "Tal Tiger Runclub", "run_club", "run", "So · 11:00", null, "Alle Level", "Kostenlos", "open", "Mirker Bahnhof", "Wuppertal", 51.2673, 7.1517, ""],
  ["social-run-cologne", "Social Run Cologne", "run_club", "run", "So · 09:30", null, "Alle Level", "Kostenlos", "open", "Sporthochschule", "Köln", 50.9367, 6.8755, ""],
  ["sunday-running-club", "Sunday Running Club", "run_club", "run", "So · 10:00", null, "Social Run", "Kostenlos", "open", "Another Cotton Lab", "Düsseldorf", 51.22, 6.7745, ""],
  ["paus-run-club", "PAUS Run Club", "run_club", "run", "Sa · 10:00", null, "Locker", "Kostenlos", "open", "Zeit für Brot", "Düsseldorf", 51.2265, 6.78, ""],
  ["bridge-runners-duesseldorf", "Bridge Runners Düsseldorf", "run_club", "run", "So · 10:00", null, "Long Run", "Kostenlos", "open", "Theodor-Heuss-Brücke", "Düsseldorf", 51.24, 6.7675, ""],
  ["hy-pe-collective", "hy:pe collective", "run_club", "run", "Wöchentlich", null, "Social Run", "Kostenlos", "open", "Kaiserstraße 28", "Düsseldorf", 51.231, 6.782, ""],
  ["then-n-there-by-afew", "THEN 'N' THERE by AFEW", "run_club", "run", "Wöchentlich", null, "Community Run", "Kostenlos", "open", "Jacobistraße 2", "Düsseldorf", 51.229, 6.786, ""],
  ["kraft-runners-berlin", "KRAFT Runners Berlin", "run_club", "run", "Di · 19:00", null, "Alle Level", "Kostenlos", "open", "Berlin-Mitte", "Berlin", 52.525, 13.395, ""],
  ["midnight-runners-berlin", "Midnight Runners Berlin", "run_club", "run", "Mi · 19:00", null, "10 km · 5 Stops", "Kostenlos", "open", "Berlin-Mitte", "Berlin", 52.5205, 13.409, ""],
  ["adidas-runners-hamburg", "Adidas Runners Hamburg", "run_club", "run", "Di & Do · 19:00", null, "Pace-Gruppen", "Kostenlos", "open", "Alster", "Hamburg", 53.565, 10.003, ""],
  ["social-run-club-hamburg", "Social Run Club Hamburg", "run_club", "run", "Sa · 15:00", null, "5 km · Good Vibes", "Kostenlos", "open", "Ballindamm", "Hamburg", 53.5525, 9.9955, ""],
  ["salty-sports-club-muenchen", "Salty Sports Club München", "run_club", "run", "So · 10:00", null, "Social Run", "Kostenlos", "open", "", "München", 48.144, 11.585, ""],
  ["salty-sports-club-hamburg", "Salty Sports Club Hamburg", "run_club", "run", "So · 10:00", null, "Social Run", "Kostenlos", "open", "", "Hamburg", 53.559, 9.985, ""],
  ["bad-habits-run-club", "Bad Habits Run Club", "run_club", "run", "Do · 19:00", null, "Alle Level", "Kostenlos", "open", "Asphaltgold Store", "Frankfurt am Main", 50.114, 8.679, ""],
  ["social-sports-club-dresden", "Social Sports Club Dresden", "run_club", "run", "So · 10:00", null, "Social Run", "Kostenlos", "open", "", "Dresden", 51.0504, 13.7373, ""],
  ["hyrox-frankfurt-2026", "HYROX Frankfurt", "race", "hybrid", "10.–13.12.2026", "2026-12-10T09:00:00Z", "8 km + 8 Workouts", "ab ca. 75–119 €", "external", "Messe Frankfurt", "Frankfurt am Main", 50.1117, 8.647, "https://hyrox.com"],
  ["hyrox-koeln-fibo-2027", "HYROX Köln (FIBO)", "race", "hybrid", "08.–11.04.2027", "2027-04-08T09:00:00Z", "8 km + 8 Workouts", "ab ca. 84–129 €", "external", "Koelnmesse Halle 10.1", "Köln", 50.9466, 6.984, "https://hyrox.com"],
  ["athx-berlin-2027", "ATHX Berlin", "race", "hybrid", "14.–15.08.2027", "2027-08-14T09:00:00Z", "Hybrid-Wettkampf", "ca. 90–130 €", "external", "Arena Berlin", "Berlin", 52.4966, 13.4535, "https://athxgames.com"],
  ["ironman-70-3-kraichgau-2027", "IRONMAN 70.3 Kraichgau", "race", "swim", "23.05.2027", "2027-05-23T07:00:00Z", "1,9 · 90 · 21,1 km", "ab ca. 360 €", "external", "Hardtsee Ubstadt-Weiher", "Kraichgau", 49.17, 8.613, "https://www.ironman.com/races/im703-kraichgau"],
  ["ironman-hamburg-2027", "IRONMAN Hamburg", "race", "swim", "06.06.2027", "2027-06-06T06:30:00Z", "3,8 · 180 · 42,2 km", "ab ca. 680 €", "external", "Jungfernstieg", "Hamburg", 53.553, 9.9925, "https://www.ironman.com"],
  ["ironman-european-championship-frankfurt-2027", "IRONMAN European Championship Frankfurt", "race", "swim", "27.06.2027", "2027-06-27T06:30:00Z", "3,8 · 180 · 42,2 km", "ab ca. 700 €", "external", "Langener Waldsee / Römerberg", "Frankfurt am Main", 50.1106, 8.682, "https://www.ironman.com"],
  ["datev-challenge-roth-2027", "DATEV Challenge Roth", "race", "swim", "04.07.2027", "2027-07-04T06:30:00Z", "3,8 · 180 · 42,2 km", "ab ca. 690 €", "external", "Main-Donau-Kanal", "Roth", 49.2456, 11.091, "https://www.challenge-roth.com"],
  ["ironman-70-3-leipzig-2027", "IRONMAN 70.3 Leipzig", "race", "swim", "08.08.2027", "2027-08-08T07:00:00Z", "1,9 · 90 · 21,1 km", "ab ca. 360 €", "external", "", "Leipzig", 51.3397, 12.3731, "https://www.ironman.com"],
  ["ironman-70-3-duisburg-2027", "IRONMAN 70.3 Duisburg", "race", "swim", "29.08.2027", "2027-08-29T07:00:00Z", "1,9 · 90 · 21,1 km", "ab ca. 360 €", "external", "Sportpark Wedau", "Duisburg", 51.404, 6.779, "https://www.ironman.com"],
  ["koeln-triathlon-2027", "Köln Triathlon", "race", "swim", "05.09.2027", "2027-09-05T08:00:00Z", "Mitteldistanz / Olympisch", "ca. 95–260 €", "external", "Fühlinger See", "Köln", 51.022, 6.933, "https://www.carglass-koeln-triathlon.de"],
  ["ironman-70-3-erkner-2027", "IRONMAN 70.3 Erkner", "race", "swim", "12.09.2027", "2027-09-12T07:00:00Z", "1,9 · 90 · 21,1 km", "ab ca. 360 €", "external", "Dämeritzsee", "Erkner", 52.425, 13.735, "https://www.ironman.com"],
  ["berliner-halbmarathon-2027", "Berliner Halbmarathon", "race", "run", "04.04.2027", "2027-04-04T09:00:00Z", "21,1 km", "ab ca. 75 €", "external", "Straße des 17. Juni", "Berlin", 52.5145, 13.36, "https://www.generali-berliner-halbmarathon.de"],
  ["hannover-marathon-2027", "Hannover Marathon", "race", "run", "11.04.2027", "2027-04-11T09:00:00Z", "10 km · HM · Marathon", "ca. 35–105 €", "external", "Neues Rathaus", "Hannover", 52.3667, 9.7383, "https://www.marathon-hannover.de"],
  ["uniper-duesseldorf-marathon-2027", "Uniper Düsseldorf Marathon", "race", "run", "18.04.2027", "2027-04-18T08:00:00Z", "HM · Marathon · Staffel", "ca. 65–125 €", "external", "Rheinpromenade", "Düsseldorf", 51.2265, 6.771, "https://www.duesseldorf-marathon.de"],
  ["haspa-marathon-hamburg-2027", "Haspa Marathon Hamburg", "race", "run", "25.04.2027", "2027-04-25T08:30:00Z", "HM · Marathon", "ca. 75–135 €", "external", "Karolinenstraße", "Hamburg", 53.562, 9.975, "https://www.haspa-marathon-hamburg.de"],
  ["15-schwebebahn-lauf-wuppertal-2027", "15. Schwebebahn-Lauf Wuppertal", "race", "run", "13.06.2027", "2027-06-13T09:15:00Z", "5 km · 10 km · 21,1 km", "ca. 20–45 €", "external", "Opernhaus / B7", "Wuppertal", 51.27, 7.195, "https://schwebebahn-lauf.de"],
  ["bmw-berlin-marathon-2027", "BMW BERLIN-MARATHON", "race", "run", "26.09.2027", "2027-09-26T09:15:00Z", "42,195 km", "ca. 200 € (Losverfahren)", "external", "Straße des 17. Juni", "Berlin", 52.5145, 13.36, "https://www.bmw-berlin-marathon.com"],
  ["generali-koeln-marathon-2027", "Generali Köln Marathon", "race", "run", "03.10.2027", "2027-10-03T09:00:00Z", "HM · Marathon", "ca. 75–140 €", "external", "Ottoplatz / Dom", "Köln", 50.9405, 6.9745, "https://generali-koeln-marathon.de"],
  ["bremen-marathon-2027", "Bremen Marathon", "race", "run", "03.10.2027", "2027-10-03T09:30:00Z", "10 km · HM · Marathon", "ca. 30–95 €", "external", "Marktplatz", "Bremen", 53.0758, 8.8072, "https://www.swb-marathon.de"],
  ["mainova-frankfurt-marathon-2027", "Mainova Frankfurt Marathon", "race", "run", "31.10.2027", "2027-10-31T10:00:00Z", "42,195 km", "ca. 100–145 €", "external", "Festhalle", "Frankfurt am Main", 50.1122, 8.6497, "https://www.frankfurt-marathon.com"],
  ["25-roentgenlauf-remscheid-2027", "25. Röntgenlauf Remscheid", "race", "trail", "31.10.2027", "2027-10-31T08:30:00Z", "5 km · 10 km · HM · M · 63,3 km Ultra", "ca. 14–50 €", "external", "Sportzentrum Hackenberg, Lennep", "Remscheid", 51.189, 7.258, "https://www.roentgenlauf.de"],
  ["fitx-classx-remscheid", "FitX ClassX Remscheid", "gym", "strength", "Täglich", null, "37 Live-Kurse/Woche · body x · hix · functional x · fatburn x · yogilatix · tour de x", "Im FitX-Abo enthalten", "external", "FitX Studio Remscheid", "Remscheid", 51.179, 7.193, "https://www.fitx.de/fitnesskurse"],
  ["fitx-classx-wuppertal-langerfeld", "FitX ClassX Wuppertal-Langerfeld", "gym", "strength", "Täglich", null, "37 Live-Kurse/Woche · body x · hix · functional x · fatburn x · yogilatix · tour de x", "Im FitX-Abo enthalten", "external", "FitX Wuppertal-Langerfeld", "Wuppertal", 51.279, 7.241, "https://www.fitx.de/fitnesskurse"],
  ["fitx-classx-koeln-duesseldorf", "FitX ClassX Köln & Düsseldorf", "gym", "strength", "Täglich", null, "Live-Kurse mit Coaches · body x · hix · functional x · fatburn x · yogilatix", "Im FitX-Abo enthalten", "external", "FitX Studios NRW", "Köln", 50.9375, 6.9603, "https://www.fitx.de/fitnesskurse"],
  ["crossfit-wuppertal-hyrox-gym", "CrossFit Wuppertal · HYROX Gym", "gym", "hybrid", "Wöchentlich", null, "Offizielles HYROX Training", "Mitgliedschaft / Drop-in", "external", "Solinger Str. 38b", "Wuppertal", 51.244, 7.13, "https://crossfitwuppertal.de/hyrox-wuppertal/"],
  ["skill-cologne-hyrox-gym", "SKILL Cologne · HYROX Gym", "gym", "hybrid", "Wöchentlich", null, "Offizielles HYROX Gym", "Mitgliedschaft / Drop-in", "external", "Herzogstr. 16", "Köln", 50.9395, 6.95, "https://www.skill-cologne.de"],
  ["iron-soul-koeln", "Iron&Soul Köln", "gym", "hybrid", "Täglich", null, "Functional, Kraft & HYROX", "Mitgliedschaft / Tageskarte", "external", "Weyerstraßerweg 10A", "Köln", 50.9205, 6.929, ""],
  ["rheingym-koeln-hyrox-area", "RheinGym Köln · HYROX Area", "gym", "hybrid", "Täglich", null, "330 m² Turf & HYROX Equipment", "Mitgliedschaft / Tageskarte", "external", "Kölner Str. 60", "Köln", 50.93, 6.98, ""],
  ["die-krafthalle-koeln-hyrox-partner", "Die Krafthalle Köln · HYROX Partner", "gym", "hybrid", "Wöchentlich", null, "30 m Sprintbahn & Athletik", "Mitgliedschaft / Drop-in", "external", "Köln-Porz", "Köln", 50.883, 7.056, ""],
  ["beat81-koeln", "BEAT81 Köln", "gym", "hybrid", "Täglich", null, "HIIT & Endurance Workouts", "Abo / Urban Sports Club", "external", "Hans-Sachs-Str. 18", "Köln", 50.948, 6.92, "https://www.beat81.com"],
].map(([slug, name, cat, sport, schedule, date, pace, price, mode, place, city, lat, lng, web]) => ({
  id: `seed-${slug}`, slug, name, cat, sport, desc: '', schedule, date: date ? Date.parse(date) : null, pace, price, mode, place, city, lat, lng, ig: '', web,
  priv: false, code: slug, source: 'curated', creator: null,
}));
export const clubStr = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
/** Supabase-Zeile → Club (jedes Feld geprüft; Links nur https) */
function clubFromRow(r) {
  if (!r || typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  const num = (x) => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
  const date = r.event_date ? Date.parse(r.event_date) : NaN;
  return {
    id: r.id, slug: clubStr(r.slug, 80), name: clubStr(r.name, 80), cat: CLUB_CATS[r.category] ? r.category : 'community', sport: SPORTS[r.sport] ? r.sport : 'run',
    desc: clubStr(r.description, 600), schedule: clubStr(r.schedule, 120), date: Number.isFinite(date) ? date : null, pace: clubStr(r.pace_info, 120),
    price: clubStr(r.price_info, 60) || 'Kostenlos', mode: CLUB_MODES.includes(r.join_mode) ? r.join_mode : 'open', place: clubStr(r.meeting_point, 120), city: clubStr(r.city, 80),
    lat: num(r.lat), lng: num(r.lng), ig: (r.social_verified === true || r.source === 'user') && /^[A-Za-z0-9._]{1,30}$/.test(r.instagram || '') ? r.instagram : '', // sonst führt der Link ins Leere
    echt: r.social_verified === true, web: safeUrl(r.website) ? r.website : '',
    priv: r.is_private === true, code: /^[a-z0-9-]{6,80}$/.test(r.invite_code || '') ? r.invite_code : '', source: ['curated', 'user', 'auto'].includes(r.source) ? r.source : 'user',
    creator: typeof r.creator_id === 'string' ? r.creator_id : null, perk: clubStr(r.pass_perk, 80),
  };
}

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
   6 · DATASERVICE — Accounts, Profile, Chats & Events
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
  /** Alles, was zu einem Konto gehört, egal unter welchem Namen es liegt */
  tilge(teil) { try { if (this.ok) Object.keys(localStorage).filter((k) => k.startsWith(this.prefix) && k.includes(teil)).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } [...this.mem.keys()].filter((k) => k.includes(teil)).forEach((k) => this.mem.delete(k)); }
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
export const EMPTY_DATA = () => ({
  communities: [], people: [], joined: {}, likes: {}, passes: {}, matches: {}, chats: {}, reads: {}, sessions: [],
  filters: null, hosted: 0, seeded: false, friends: {}, blocked: {}, activities: [],
  stunden: [], kontakte: {}, vorab: [], versprechen: null, // Takt: beim Start angetippte Trainings und die nächste versprochene Stunde (nur auf diesem Gerät)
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
  async coach() { return null; }
  async importPost() { return null; }
  async uploadPhoto(uid, dataUrl) { return dataUrl; }
  async removePhoto() { return true; }
  /** Eigener Kanal: Fehlt die Tabelle noch, laufen Chat und Freunde trotzdem weiter */
  klopfen(uid, fn) {
    let ch = null; let sbRef = null; let off = false;
    this.client().then((sb) => { if (off) return; sbRef = sb; ch = sb.channel(`klopfen-${uid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'pulse', filter: `user_id=eq.${uid}` }, fn); ch.subscribe(); }).catch(() => {});
    return () => { off = true; if (ch && sbRef) sbRef.removeChannel(ch); };
  }
  async usernameFree(uid, name) {
    if (POOL.some((p) => p.username === name)) return false;
    return !Object.keys(this._accounts()).some((id) => id !== uid && (this.s.get(`profile.${id}`, {}) || {}).username === name);
  }
  async searchProfiles(uid, q) {
    const t = norm(q.replace(/^@/, '')); if (t.length < 2) return [];
    return POOL.filter((p) => p.username.startsWith(t.replace(/ /g, '')) || norm(p.name).includes(t)).slice(0, 12);
  }
  async block() { return true; }
  async unblock() { return true; }
  async listBlocks() { return []; }
  async deleteActivity() { return true; }
  async changePassword() { return true; }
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
  async rpc() { const e = new Error('demo'); e.code = 'demo'; throw e; }
  async liste() { return []; }
  device() { return this.s.get('device', {}); }
  async setDevice(patch) { const d = { ...this.s.get('device', {}), ...patch }; this.s.set('device', d); return d; }
}
export const USERNAME_RE = /^[a-z0-9._]{3,20}$/;
/* Coach-Spalten (supabase/migrations/precision_events_i18n.sql). Fehlen sie noch, läuft alles ohne sie weiter. */
const COACH_SPALTEN = ',coach_score,coach_word,coach_text,coach_by,telemetry';
const coachAus = (r) => (r.coach_score == null ? {} : {
  score: Number(r.coach_score), wort: String(r.coach_word || '').slice(0, 40), coach: String(r.coach_text || '').slice(0, 600), von: r.coach_by === 'ki' ? 'ki' : 'regel', tele: r.telemetry && typeof r.telemetry === 'object' ? r.telemetry : null,
});
const coachEin = (x) => ({
  coach_score: x.score >= 1 && x.score <= 10 ? Math.round(x.score * 10) / 10 : null, coach_word: x.score ? String(x.wort || '').slice(0, 40) : null, coach_text: x.score ? String(x.coach || '').slice(0, 600) : null,
  coach_by: x.score ? (x.von === 'ki' ? 'ki' : 'regel') : null, telemetry: x.score && x.tele ? schlank(x.tele) : null,
});
const roundCoord = (v) => Math.round(v * 100) / 100; // ~1 km: kein exakter Wohnort in der Cloud
const profileToRow = (uid, p) => ({
  id: uid, username: USERNAME_RE.test(p.username || '') ? p.username : null, name: kurz((p.name || '').trim(), 40), // halbfertige Eingaben nicht speichern
  age: Number(p.age) >= 18 && Number(p.age) <= 99 ? Number(p.age) : null, city: kurz(p.city || '', 80),
  lat: p.coords ? roundCoord(p.coords.lat) : null, lng: p.coords ? roundCoord(p.coords.lng) : null,
  photos: (p.photos || []).filter((x) => /^https:/.test(x || '')), sports: p.sports || [], pace: p.pace || 330, goal: p.goal || null,
  prompts: (p.prompts || []).filter((x) => !isDatingQ(x.q)).map((x) => ({ q: x.q, a: x.a })), watch: p.watch || null,
  onboarded: !!p.onboarded,
});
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
/** Supabase-Profil → Personen-Objekt im POOL-Format (Matches, Chats, Suche). knapp: Ihr kennt euch noch nicht, es gibt nur Vorname, Hauptfoto und Sport. */
function peerFromRow(r) {
  const knapp = r.stufe === 1;
  const sports = (r.sports || []).filter((s) => SPORTS[s]);
  const pace = r.pace || 330; const goal = r.goal || { type: 'km', value: 10 };
  const photos = (Array.isArray(r.photos) ? r.photos : []).filter(safeUrl);
  return {
    id: r.id, remote: true, name: r.name || APP_NAME, age: r.age || '', username: r.username || '',
    label: sports.map((s) => SPORTS[s].label).slice(0, 2).join(' & ') || 'Sportler:in', sports: sports.length || knapp ? sports : ['run'], pace, city: r.city || '', knapp,
    photos: photos.length ? photos : [null], prompts: (Array.isArray(r.prompts) ? r.prompts : []).filter((x) => x && typeof x.q === 'string' && typeof x.a === 'string').map((x) => ({ q: kurz(x.q, 120), a: kurz(x.a, 300) })),
    goal: knapp ? '' : goalStr(goal), dating: false,
  };
}
const UUID = /^[0-9a-f-]{36}$/;
/** Session-Vorschlag aus einer fremden Nachricht: nur erwartete Felder, typgeprüft. */
function cleanSession(s) {
  if (!s || typeof s !== 'object') return null;
  const num = (v, dflt) => (Number.isFinite(+v) ? +v : dflt);
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const start = num(s.start, NaN); if (!Number.isFinite(start)) return null;
  return {
    id: str(s.id, 64) || newId('p_'), sport: SPORTS[s.sport] ? s.sport : 'run', title: str(s.title, 80) || 'Workout', short: str(s.short, 40), start,
    dur: clamp(num(s.dur, 60), 10, 720), km: s.km == null ? undefined : clamp(num(s.km, 0), 0, 500),
    lat: clamp(num(s.lat, 0), -90, 90), lng: clamp(num(s.lng, 0), -180, 180), place: str(s.place, 80), pace: str(s.pace, 32), ev: UUID.test(s.ev || '') ? s.ev : undefined,
  };
}
export function msgFromRow(r, me) {
  const p = r.payload && typeof r.payload === 'object' ? r.payload : {};
  const base = { id: r.id, from: r.sender_id === me ? 'me' : r.sender_id, ts: Date.parse(r.created_at) || Date.now(), ...(UUID.test(p.statt || '') ? { statt: p.statt } : {}) };
  if (p.antwort && ['ja', 'nein', 'weg'].includes(p.antwort.art) && UUID.test(p.antwort.ref || '')) return { ...base, type: 'antwort', art: p.antwort.art, ref: p.antwort.ref, text: String(r.body || '') };
  if (r.kind === 'proposal') { const s = cleanSession(p.session); return s ? { ...base, type: 'proposal', session: s, status: 'pending' } : { ...base, type: 'text', text: 'Workout-Vorschlag', context: null }; }
  if (r.kind === 'accept') return { ...base, type: 'accept', ref: typeof p.ref === 'string' ? p.ref.slice(0, 64) : '' };
  const e = p.einladung; if (e && ['pact', 'rivale', 'club', 'event', 'termin'].includes(e.art) && /^[A-Za-z0-9-]{1,80}$/.test(e.code || '')) return { ...base, type: 'einladung', text: String(r.body || ''), einladung: { art: e.art, code: e.code, titel: String(e.titel || '').slice(0, 80) } };
  return { ...base, type: 'text', text: String(r.body || ''), context: typeof p.context === 'string' ? p.context.slice(0, 140) : null };
}
const chatSessionFor = (uid, chatId, m) => ({ ...m.session, id: `s_${chatId}_${m.id}`, kind: 'chat', ref: `${chatId}:${m.id}`, with: [chatId], code: checkCode(`${uid}:${chatId}:${m.id}`), createdAt: m.ts });
/** Fertigtexte aus Funktionen, die es nicht mehr gibt (Revier-Duell, alter Duell-Link). Sie liegen noch in der Datenbank, gehören aber in keinen Chat und keine Vorschau. */
const veraltet = (m) => !!m && m.type === 'text' && /^(Revier-Duell, .{0,80}: Wer holt diese Woche mehr Zonen|Pact-Challenge: [\s\S]*[?&]duel=)/.test(m.text || '');
/** Wendet eine Nachricht auf data an (Duplikate per id, Zusagen setzen den Vorschlag auf „bestätigt“ und tragen die Session ein). */
export function applyMessage(d, uid, chatId, m) {
  let list = d.chats[chatId] || []; const setze = (id, status) => list.map((x) => (x.id === id ? { ...x, status } : x));
  if (m.type === 'accept') {
    const prop = list.find((x) => x.id === m.ref);
    if (!prop || prop.status !== 'pending' || prop.from === m.from) return d; // zusagen kann nur, wer gefragt wurde, und nur solange die Frage offen ist
    if (prop.session.ev) return { ...d, chats: { ...d.chats, [chatId]: setze(m.ref, 'accepted') } }; // steht schon als Event im Kalender
    const s = chatSessionFor(uid, chatId, prop);
    return { ...d, chats: { ...d.chats, [chatId]: list.map((x) => (x.id === m.ref ? { ...x, status: 'accepted' } : x)) }, sessions: [...(d.sessions || []).filter((x) => x.ref !== s.ref), s] };
  }
  if (veraltet(m) || list.some((x) => x.id === m.id)) return d;
  let sessions = d.sessions || [];
  if (m.type === 'antwort') { // „Kann nicht“ sagt der Gefragte, zurückziehen der Fragende, absagen nach der Zusage beide
    const ein = list.find((x) => x.id === m.ref && x.type === 'einladung');
    if (ein) { if (ein.status || ein.from === m.from || m.art === 'weg') return d; return { ...d, chats: { ...d.chats, [chatId]: [...setze(m.ref, m.art), m].sort((a, b) => a.ts - b.ts) } }; }
    const prop = list.find((x) => x.id === m.ref && x.type === 'proposal'); const zu = prop && prop.status === 'accepted';
    if (!prop || m.art === 'ja' || !(zu ? m.art === 'weg' : prop.status === 'pending' && (m.art === 'nein') === (prop.from !== m.from))) return d;
    list = setze(m.ref, zu ? 'abgesagt' : m.art); if (zu) sessions = sessions.filter((x) => x.ref !== `${chatId}:${m.ref}`); m = { ...m, zu };
  } else if (m.statt) { const alt = list.find((x) => x.id === m.statt); if (alt && alt.from !== m.from && (alt.type === 'einladung' ? !alt.status : alt.status === 'pending')) list = setze(m.statt, 'statt'); }
  return { ...d, sessions, chats: { ...d.chats, [chatId]: [...list, m].sort((a, b) => a.ts - b.ts) } };
}
const evFromRow = (r, me) => {
  const others = (r.participants || []).filter((p) => p !== r.host_id);
  return {
    id: r.id, cloud: true, host: r.host_id, hostName: (r.host && r.host.name) || '', hostPhoto: r.host && Array.isArray(r.host.photos) && safeUrl(r.host.photos[0]) ? r.host.photos[0] : null,
    sport: SPORTS[r.sport] ? r.sport : 'run', title: r.title, lat: r.lat, lng: r.lng, start: Date.parse(r.start_at), dur: r.dur_min || 60, pace: r.pace || '', level: r.level || 'Alle Level',
    dist: r.dist || '', max: r.max_people || 12, going: others.length || !(r.n > 1) ? 1 + others.filter((p) => p !== me).length : r.n, /* wer nicht dabei ist, bekommt nur die Zahl */ coffee: !!r.coffee, drink: /matcha/i.test(String(r.description || '')) ? 'matcha' : 'coffee', participants: r.participants || [],
    people: [r.host_id, ...others].slice(0, 6), desc: r.description || '', place: r.place || '', createdAt: Date.parse(r.created_at) || Date.now(),
  };
};

const serverFehler = (e) => Object.assign(new Error(e.message || 'server'), {
  code: /^(PGRST202|PGRST205|42883|42P01)$/.test(e.code || '') ? 'update' : /rate limit|too many/i.test(e.message || '') || e.status === 429 ? 'rate' : /fetch|network|load failed|offline/i.test(e.message || '') ? 'netz' : e.code || 'server',
});
class CloudBackend extends DataService {
  constructor(store) { super(store); this.sbP = null; this.uid = null; this.lastRow = ''; }
  get cloud() { return true; }
  client() {
    if (!this.sbP) {
      this.sbP = (async () => {
        // Fest eingebaut statt von einem fremden Server geladen: Niemand kann uns dort anderen Code unterschieben. CAD_ESM gibt es nur in Testbuilds.
        const { createClient } = process.env.CAD_ESM ? await import(process.env.CAD_ESM) : await import('@supabase/supabase-js');
        // pkce: Ein Link mit fertigen Schlüsseln in der Adresse meldet niemanden an. So kann dir keiner ein fremdes Konto unterschieben.
        return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
          global: { fetch: (u, o) => fetch(u, o && typeof o.body === 'string' ? { ...o, body: heil(o.body) } : o) },
        });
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
    const dq = await sb.from('dating_profiles').select('user_id,paused').eq('user_id', uid).maybeSingle();
    // Eingeschaltet ist Date, wenn es den Eintrag gibt oder du es auf diesem Gerät gewählt hast. Im normalen Profil steht es nie.
    profile.mode = !dq.error && dq.data && !dq.data.paused ? 'dating' : cached.mode === 'dating' ? 'dating' : 'sport';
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
  async register({ email = '', password = '', name = '', einwilligung = '' }) {
    let sb; try { sb = await this.client(); } catch { throw new AuthError('network'); }
    const mail = email.trim().toLowerCase();
    const { data, error } = await sb.auth.signUp({ email: mail, password, options: { emailRedirectTo: appUrl(), data: { name: name.trim(), ...(einwilligung ? { einwilligung_gesundheit: einwilligung } : {}) } } });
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
  /** ueberall: auch jedes andere Handy fliegt raus, zum Beispiel wenn eins weg ist */
  async logout(ueberall = false) {
    const uid = this.uid || (this.s.get('cloud.session', {}) || {}).uid;
    this.s.remove('cloud.session'); this.uid = null; this.lastRow = '';
    // Auf dem Handy bleiben keine Chats, keine fremden Namen und Fotos. Nur was noch nicht beim Server ist, wartet auf die nächste Anmeldung.
    if (uid) {
      const d = this.s.get(`data.${uid}`, null); const wartet = Object.fromEntries(Object.entries((d && d.chats) || {}).map(([k, l]) => [k, (l || []).filter((m) => m.pending || m.failed)]).filter(([, l]) => l.length));
      if (d) this.s.set(`data.${uid}`, { ...d, chats: wartet, people: [], matches: {}, friends: {}, blocked: {}, kontakte: {}, communities: [], sessions: (d.sessions || []).filter((x) => x.kind !== 'chat') });
      if (!this.s.get(`cloud.dirty.${uid}`, false)) this.s.remove(`profile.${uid}`); this.s.remove('cloud.events'); this.s.remove('pactstand');
    }
    try { const sb = await this.client(); await sb.auth.signOut({ scope: ueberall ? 'global' : 'local' }); } catch { /* offline */ }
  }
  async updateProfile(uid, profile) {
    await super.updateProfile(uid, profile);
    const row = profileToRow(uid, profile); const key = JSON.stringify(row);
    const bRow = bodyToRow(uid, profile.body); const bKey = JSON.stringify(bRow);
    if (bRow && bKey !== this.lastBody) { try { const sb0 = await this.client(); const { error: be } = await sb0.from('profile_body').upsert(bRow); if (!be) this.lastBody = bKey; } catch { /* offline – nächster Versuch beim nächsten Speichern */ } }
    if (key === this.lastRow) return profile;
    let sb; try { sb = await this.client(); } catch { this.s.set(`cloud.dirty.${uid}`, true); throw new AuthError('network'); }
    // Nur schicken, was sich hier geändert hat. Sonst überschreibt ein zweites Handy mit altem Stand, was du auf dem ersten gerade geändert hast.
    const alt = this.lastRow ? JSON.parse(this.lastRow) : null; const teil = alt && alt.id === uid ? Object.fromEntries(Object.entries(row).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(alt[k]))) : null; const sende = (r) => (teil ? sb.from('profiles').update(r).eq('id', uid) : sb.from('profiles').upsert(r));
    const { error } = await sende(teil || row);
    if (error && error.code === '23505') { // @username vergeben: restliche Felder trotzdem speichern
      const { username: _u, ...rest } = teil || row; const r2 = Object.keys(rest).length ? await sende(rest) : {};
      if (r2.error) this.s.set(`cloud.dirty.${uid}`, true); else this.s.remove(`cloud.dirty.${uid}`);
      throw new AuthError('username');
    }
    if (error) { this.s.set(`cloud.dirty.${uid}`, true); throw this._err(error); }
    this.s.remove(`cloud.dirty.${uid}`); this.lastRow = key; return profile;
  }
  /** Server-Funktion aufrufen. code 'update' = die Migration lief noch nicht, 'netz' = offline */
  async rpc(name, args = {}) {
    let sb; try { sb = await this.client(); } catch (e) { throw Object.assign(new Error('offline'), { code: 'netz', cause: e }); }
    const { data, error } = await sb.rpc(name, args);
    if (error) throw serverFehler(error);
    return data;
  }
  /** Eigene Zeilen einer Tabelle lesen (die Rechte prüft der Server) */
  async liste(table, spalten, { order, limit = 500, gte } = {}) {
    let sb; try { sb = await this.client(); } catch (e) { throw Object.assign(new Error('offline'), { code: 'netz', cause: e }); }
    let q = sb.from(table).select(spalten); if (gte) q = q.gte(gte[0], gte[1]); if (order) q = q.order(order, { ascending: false });
    const { data, error } = await q.limit(limit);
    if (error) throw serverFehler(error);
    return data || [];
  }
  async sendMessage(uid, chatId, msg) {
    const sb = await this.client();
    const kind = msg.type === 'proposal' || msg.type === 'accept' ? msg.type : 'text';
    const kern = msg.type === 'proposal' ? { session: msg.session } : msg.type === 'accept' ? { ref: msg.ref } : msg.type === 'antwort' ? { antwort: { ref: msg.ref, art: msg.art } } : msg.type === 'einladung' ? { einladung: msg.einladung } : msg.context ? { context: msg.context } : null; const payload = msg.statt ? { ...kern, statt: msg.statt } : kern;
    const { error } = await sb.from('messages').insert({ id: msg.id, sender_id: uid, receiver_id: chatId, kind, body: kurz(msg.text || '', 4000), payload });
    if (error && error.code !== '23505') throw this._err(error); // schon da: der erste Versuch kam doch an
    return msg;
  }
  /** Menschen, mit denen du zu tun hast. Der Server entscheidet, wie viel du siehst, und Fremde liefert er gar nicht. */
  async fetchPeers(ids) {
    const want = [...new Set(ids)].filter((id) => id && /^[0-9a-f-]{36}$/.test(id)).slice(0, 300); if (!want.length) return [];
    return this._menschen(await this._neu('people', { p_ids: want }, (sb) => sb.from('profiles').select('*').in('id', want)));
  }
  _menschen(l) { return (l || []).filter((r) => r && r.id).map((r) => { const p = { ...(PEERS.get(r.id) || {}), ...peerFromRow(r) }; PEERS.set(r.id, p); return p; }); }
  /** Neue Server-Funktion. Läuft das Datenbank-Update noch nicht, gilt der alte Weg. */
  async _neu(name, args, alt) {
    const sb = await this.client(); let r = await sb.rpc(name, args);
    if (r.error && /^(PGRST202|42883)$/.test(r.error.code || '')) r = await alt(sb);
    if (r.error) throw this._err(r.error); return r.data;
  }
  /** Lädt Freundschaften, alte Matches, Chats und Blockliste in einem Durchgang. */
  async loadSocial(uid) {
    const sb = await this.client();
    const pair = `user_a.eq.${uid},user_b.eq.${uid}`;
    const [m, f, msgs, bl] = await Promise.all([
      sb.from('matches').select('*').or(pair),
      sb.from('friendships').select('*').or(`requester_id.eq.${uid},addressee_id.eq.${uid}`),
      sb.from('messages').select('*').or(`sender_id.eq.${uid},receiver_id.eq.${uid}`).order('created_at', { ascending: false }).limit(800),
      sb.rpc('my_block_list'),
    ]);
    const fail = [m, f, msgs, bl].find((x) => x.error); if (fail) throw this._err(fail.error);
    const blocked = {}; (bl.data || []).forEach((x) => { blocked[typeof x === 'string' ? x : x.my_block_list || x.id] = true; });
    const matches = {}; m.data.forEach((x) => { const peer = x.user_a === uid ? x.user_b : x.user_a; const at = Date.parse(x.created_at); matches[peer] = { at, day: dayKey(at), via: 'like' }; });
    const friends = {}; f.data.forEach((x) => { const out = x.requester_id === uid; friends[out ? x.addressee_id : x.requester_id] = { status: x.status, dir: out ? 'out' : 'in', at: Date.parse(x.created_at) }; });
    let d = { chats: {}, sessions: [] };
    msgs.data.slice().reverse().forEach((r) => { const peer = r.sender_id === uid ? r.receiver_id : r.sender_id; d = applyMessage(d, uid, peer, msgFromRow(r, uid)); });
    // Wer eben erst Freund wurde oder dich anfragt, ist noch knapp gemerkt: Dann kommt jetzt das ganze Profil
    const nah = (id) => matches[id] || (friends[id] && (friends[id].status === 'accepted' || friends[id].dir === 'in'));
    const missing = [...Object.keys(matches), ...Object.keys(friends), ...Object.keys(d.chats)].filter((id) => !PEERS.has(id) || (PEERS.get(id).knapp && nah(id)));
    if (missing.length) await this.fetchPeers(missing);
    return { matches, friends, blocked, chats: d.chats, chatSessions: d.sessions };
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
      ch.subscribe();
    }).catch(() => {});
    return () => { off = true; if (ch && sbRef) sbRef.removeChannel(ch); };
  }
  /** Eigener Kanal: Fehlt die Tabelle noch, laufen Chat und Freunde trotzdem weiter */
  klopfen(uid, fn) {
    let ch = null; let sbRef = null; let off = false;
    this.client().then((sb) => { if (off) return; sbRef = sb; ch = sb.channel(`klopfen-${uid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'pulse', filter: `user_id=eq.${uid}` }, fn); ch.subscribe(); }).catch(() => {});
    return () => { off = true; if (ch && sbRef) sbRef.removeChannel(ch); };
  }
  async usernameFree(uid, name) {
    const r = await this._neu('username_free', { p_name: name }, (sb) => sb.from('profiles').select('id').eq('username', name).limit(1));
    return typeof r === 'boolean' ? r : !r.length || r[0].id === uid;
  }
  async searchProfiles(uid, q) {
    const t = q.trim().replace(/^@/, '').toLowerCase().replace(/[%*\\(),"]/g, '').trim().slice(0, 30);
    if (t.length < 2) return [];
    return this._menschen(await this._neu('people_search', { p_q: t }, (sb) => sb.from('profiles').select('*').or(`username.ilike.${t.replace(/ /g, '')}%,name.ilike.%${t.replace(/ /g, '%')}%`).neq('id', uid).limit(20)));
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
  async unblock(uid, peer) {
    const sb = await this.client(); const { error } = await sb.from('blocks').delete().eq('blocker_id', uid).eq('blocked_id', peer); if (error) throw this._err(error);
  }
  /** Wen ich blockiert habe. Ohne Datenbank-Update nur die Kennungen */
  async listBlocks(uid) {
    try { return (await this.rpc('my_blocks')) || []; } catch (e) { if (e.code !== 'update') throw e; }
    const sb = await this.client(); const { data, error } = await sb.from('blocks').select('blocked_id').eq('blocker_id', uid); if (error) throw this._err(error); return (data || []).map((x) => ({ id: x.blocked_id }));
  }
  async deleteActivity(uid, id) {
    const sb = await this.client(); const { error } = await sb.from('activities').delete().eq('user_id', uid).eq('ext_id', String(id).slice(0, 120)); if (error) throw this._err(error);
  }
  /** Erst das alte Passwort prüfen, dann das neue setzen */
  async changePassword(alt, neu) {
    let sb; try { sb = await this.client(); } catch { throw new AuthError('network'); }
    const { data } = await sb.auth.getUser(); const mail = data && data.user && data.user.email; if (!mail) throw new AuthError('server');
    const a = await sb.auth.signInWithPassword({ email: mail, password: alt }); if (a.error) throw this._err(a.error);
    const b = await sb.auth.updateUser({ password: neu }); if (b.error) throw this._err(b.error);
  }
  /** Passwort vergessen: Code per Mail. Der Server antwortet immer gleich, egal ob es das Konto gibt. */
  async passwortCode(email) {
    let sb; try { sb = await this.client(); } catch { throw new AuthError('network'); }
    const { error } = await sb.auth.resetPasswordForEmail(email.toLowerCase()); if (error) { const e = this._err(error); if (e.code === 'rate' || e.code === 'network') throw e; }
  }
  async passwortNeu(email, code, neu) {
    let sb; try { sb = await this.client(); } catch { throw new AuthError('network'); }
    const { data, error } = await sb.auth.verifyOtp({ email: email.toLowerCase(), token: code, type: 'recovery' }); if (error || !data || !data.user) { const e = this._err(error); throw e.code === 'network' || e.code === 'rate' ? e : new AuthError('code'); }
    const r = await sb.auth.updateUser({ password: neu }); if (r.error && !/different from the old/i.test(r.error.message || '')) throw this._err(r.error);
    try { await sb.auth.signOut({ scope: 'others' }); } catch { /* andere Geräte fliegen spätestens nach einer Stunde raus */ }
    return this._enter(data.user);
  }
  async report(uid, peer, reason, details = '') {
    const sb = await this.client();
    const { error } = await sb.from('reports').insert({ reporter_id: uid, reported_id: peer, reason, details: kurz(details, 500) });
    if (error) throw this._err(error);
  }
  async uploadPhoto(uid, dataUrl) {
    const sb = await this.client();
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${uid}/${Date.now()}.jpg`;
    const { error } = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '86400', upsert: false }); // einen Tag: Ein gelöschtes Foto soll nicht monatelang in Zwischenspeichern liegen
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
    this.s.remove('cloud.session'); this.uid = null; this.s.tilge(uid); ['cloud.events', 'erste', 'finden', 'pactstand', 'born', 'gast', 'erinnern', 'bewertet'].forEach((k) => this.s.remove(k)); // auch auf diesem Handy bleibt nichts
  }
  async listEvents() {
    const data = await this._neu('treffen_liste', {}, (sb) => sb.from('sessions').select('*, host:profiles(name,photos)').gte('start_at', new Date(Date.now() - 4 * 3600000).toISOString()).order('start_at').limit(300));
    const list = (data || []).map((r) => evFromRow(r, this.uid));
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
    const lies = (mehr) => sb.from('activities').select(`ext_id,sport,start_at,km,minutes,kcal,source,steps,max_kmh,avg_hr,rpe_effort,analysis_note,pr_label,pr_weight,pr_reps,calories_kcal,recovery_hours${mehr}`).eq('user_id', uid)
      .or(`start_at.gte."${new Date(Date.now() - 95 * 86400000).toISOString()}",pr_weight.gt.0`).order('start_at', { ascending: false }).limit(800);
    let { data, error } = await lies(this._ohneCoach ? '' : COACH_SPALTEN);
    if (error && error.code === '42703' && !this._ohneCoach) { this._ohneCoach = true; ({ data, error } = await lies('')); } // Datenbank noch ohne Coach-Spalten
    if (error) throw this._err(error);
    return (data || []).map((r) => ({
      ...coachAus(r), id: r.ext_id, sport: typeof r.sport === 'string' ? r.sport.slice(0, 24) : 'other', start: Date.parse(r.start_at), km: Number(r.km) || 0, min: Number(r.minutes) || 0,
      kcal: r.kcal == null ? null : Number(r.kcal), source: r.source, synced: true, steps: Number(r.steps) || 0, maxKmh: Number(r.max_kmh) || 0,
      hr: r.avg_hr == null ? null : Number(r.avg_hr), rpe: r.rpe_effort == null ? null : Number(r.rpe_effort), note: typeof r.analysis_note === 'string' ? r.analysis_note.slice(0, 600) : '',
      prLabel: typeof r.pr_label === 'string' ? r.pr_label.slice(0, 40) : '', prWeight: r.pr_weight == null ? null : Number(r.pr_weight), prReps: r.pr_reps == null ? null : Number(r.pr_reps),
      cal: Number(r.calories_kcal) || 0, rec: Number(r.recovery_hours) || 0,
    })).filter((x) => Number.isFinite(x.start));
  }
  async saveActivities(uid, list) {
    if (!list.length) return true;
    const sb = await this.client();
    const schreib = (mitCoach) => sb.from('activities').upsert(list.map((x) => ({
      ...(mitCoach ? coachEin(x) : {}), user_id: uid, ext_id: String(x.id).slice(0, 120), sport: String(x.sport || 'run').slice(0, 24), start_at: new Date(x.start).toISOString(),
      km: clamp(Math.round((+x.km || 0) * 100) / 100, 0, 1000), minutes: clamp(Math.round(+x.min || 0), 0, 2880),
      kcal: x.kcal == null ? null : clamp(Math.round(+x.kcal || 0), 0, 20000), source: ['manual', 'gpx', 'health', 'gps'].includes(x.source) ? x.source : 'manual',
      steps: clamp(Math.round(+x.steps || 0), 0, 500000), max_kmh: clamp(Math.round((+x.maxKmh || 0) * 10) / 10, 0, 150),
      avg_hr: +x.hr >= 30 && +x.hr <= 240 ? Math.round(+x.hr) : null, rpe_effort: +x.rpe >= 1 && +x.rpe <= 10 ? Math.round(+x.rpe * 10) / 10 : null,
      analysis_note: typeof x.note === 'string' ? x.note.slice(0, 600) : '',
      pr_label: typeof x.prLabel === 'string' ? x.prLabel.trim().slice(0, 40) : '', pr_weight: num0(x.prWeight) > 0 && num0(x.prWeight) <= 1000 ? Math.round(num0(x.prWeight) * 10) / 10 : null,
      pr_reps: num0(x.prReps) >= 1 && num0(x.prReps) <= 100 ? Math.round(num0(x.prReps)) : null,
      calories_kcal: clamp(Math.round(num0(x.cal)), 0, 20000), recovery_hours: clamp(Math.round(num0(x.rec)) || 12, 0, 96),
    })), { onConflict: 'user_id,ext_id' });
    let { error } = await schreib(!this._ohneCoach);
    if (error && ['PGRST204', '42703'].includes(error.code) && !this._ohneCoach) { this._ohneCoach = true; ({ error } = await schreib(false)); }
    if (error) throw this._err(error);
    return true;
  }
  /** KI-Coach (Edge Function analyze-workout). null = nicht eingerichtet, kein Netz oder zu langsam, dann gilt das Regelwerk. */
  async coach(t) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
    const sb = await this.client();
    const antwort = sb.functions.invoke('analyze-workout', { body: { ...t, lang: sprache() } }).then(({ data, error }) => (error ? null : data)).catch(() => null);
    return Promise.race([antwort, new Promise((r) => { setTimeout(() => r(null), 8000); })]);
  }
  /** Post auslesen lassen (Edge Function import-social-event). null = nicht eingerichtet oder zu langsam, dann liest die App selbst. */
  async importPost(p) {
    const sb = await this.client();
    const antwort = sb.functions.invoke('import-social-event', { body: p }).then(({ data, error }) => (error ? null : data)).catch(() => null);
    return Promise.race([antwort, new Promise((r) => { setTimeout(() => r(null), 25000); })]);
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
    const r = await this._neu('club_people', { p_club: id }, (sb) => sb.from('club_members').select('user_id,status,role,joined_at').eq('club_id', id).order('joined_at').limit(300));
    const l = (Array.isArray(r) ? r : (r && r.leute) || []).filter((x) => typeof x.user_id === 'string')
      .map((x) => ({ user: x.user_id, status: x.status === 'pending' ? 'pending' : 'accepted', role: x.role === 'owner' ? 'owner' : 'member', at: Date.parse(x.joined_at) || 0 }));
    return Object.assign(l, { n: r && Number.isFinite(r.n) ? r.n : l.filter((x) => x.status === 'accepted').length }); // n zählt alle, auch wenn du die Gesichter als Fremder nicht siehst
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
export const ds = CLOUD ? new CloudBackend(new LocalStore('cadence.v2.')) : new DataService(new LocalStore('cadence.v2.'));
const goalStr = (g) => (g.type === 'km' ? `${g.value} km pro Woche` : `${g.value} ${g.value === 1 ? 'Workout' : 'Workouts'} pro Woche`);

/* ────────────────────────────────────────────────────────────────────────────
   18 · APPLE-ÖKOSYSTEM: Kalender (.ics), Karten, Event-Pass (Wallet-Stil), Live Activity
   ──────────────────────────────────────────────────────────────────────────── */
export const checkCode = (id) => { const h = hashStr(`cadence:${id}`).toString(36).toUpperCase().padStart(7, '0'); return `${h.slice(0, 3)}-${h.slice(3, 7)}`; };
const PACT_STAKES = ['Verlierer zahlt Kaffee', 'Verlierer zahlt Matcha', 'Verlierer zahlt Smoothie', 'Verlierer zahlt Frühstück', 'Verlierer wählt die nächste Route'];
