/* Zwei leise Helfer: Absturzberichte und eine Zählung, an welcher Stelle Leute aufhören.
   Beides ohne Namen, ohne Kennung und ohne etwas auf dem Handy zu speichern. Darum braucht es keine Erlaubnis und keinen Cookie-Hinweis.
   Hängt nur an cloud.js: So meldet sich die App auch dann, wenn sie gar nicht erst startet. */
import { BAU, CLOUD, SUPABASE_ANON_KEY, SUPABASE_URL } from './cloud.js';

let wo = 'start'; const gezaehlt = new Set(); const gemeldet = new Set();
/** In welchem Teil der App du gerade bist, zum Beispiel „heute“ oder „chat“ */
export const ort = (x) => { wo = String(x || 'start').slice(0, 40); };
export const wohin = () => wo;
/** „iPhone 26.2 · 430x932 · App“. Kein Name, keine Seriennummer. */
export function geraet() {
  try {
    const u = navigator.userAgent || ''; const v = (u.match(/OS (\d+[_.]\d+)/) || u.match(/Version\/(\d+\.\d+)/) || u.match(/Chrome\/(\d+)/) || [])[1] || '?';
    const c = window.Capacitor; const app = !!(c && c.isNativePlatform && c.isNativePlatform());
    return `${/iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : 'Computer'} ${v.replace('_', '.')} · ${window.innerWidth}x${window.innerHeight} · ${app ? 'App' : 'Web'}`;
  } catch { return ''; }
}
export const info = () => ({ wo, version: BAU, geraet: geraet() });
const ruf = (name, koerper) => {
  if (!CLOUD || window.CADENCE_LOCAL_IMAGES) return;
  try { fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(koerper) }).catch(() => {}); } catch { /* darf nie stören */ }
};
// Kein Netz, abgebrochene Anfragen und fremde Skripte sind keine Abstürze
const HARMLOS = /ResizeObserver loop|Load failed|Failed to fetch|NetworkError|network connection|AbortError|aborted|cancelled|Script error\.?$|The operation timed out|JWT|rate limit/i;
/** Einen Fehler melden: höchstens 5 pro Start, jeder nur einmal */
export function absturz(fehler, stelle = '') {
  try {
    const m = String((fehler && fehler.message) || fehler || '').slice(0, 300); if (m.length < 3 || HARMLOS.test(m) || gemeldet.has(m) || gemeldet.size >= 5) return;
    gemeldet.add(m); const s = String((fehler && fehler.stack) || '').split('\n').filter((z) => !z.includes(m)).slice(0, 12).map((z) => z.trim().replace(/\(?(https?|capacitor|file):\/\/[^\s)]*?([^/\s)]*)\)?$/, '$2')).join(' | ');
    ruf('absturz', { p: { ...info(), meldung: m, stapel: `${stelle ? `${stelle} | ` : ''}${s}`.slice(0, 1500) } });
  } catch { /* der Melder selbst darf nie stören */ }
}
/** Zählt einen Schritt, pro Start höchstens einmal. Gesendet wird nur das Wort, zum Beispiel „karte2“. */
export const schritt = (name) => { if (!name || gezaehlt.has(name)) return; gezaehlt.add(name); ruf('schritt', { p_schritt: name }); };
