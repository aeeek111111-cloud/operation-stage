/* AVRAN Analytics – schlanker, typisierter PostHog-Wrapper (ohne SDK, ohne Cookies).
 *
 * Grundsätze
 *  · Aus, solange kein Projekt-Key gesetzt ist (ANALYTICS_CONFIG.key leer → jede Funktion ist ein No-op).
 *  · Opt-in: Es wird erst gesendet, wenn die Person in den Einstellungen zugestimmt hat (DSGVO Art. 6 (1) a).
 *  · Keine personenbezogenen Daten: keine Namen, E-Mails, Koordinaten, Freitexte oder URLs mit Parametern.
 *    Eigenschaften werden per Whitelist auf Zahlen, Booleans und kurze Kennungen (≤ 40 Zeichen) reduziert.
 *  · distinct_id = zufällige Geräte-ID; nach dem Login die pseudonyme Supabase-UUID ($identify verknüpft beide).
 *  · Versand gebündelt (alle 10 s, ab 20 Events oder beim Verlassen) per fetch keepalive an den EU-Host.
 *
 * Konfiguration: Projekt-Key (phc_…) unten eintragen. Für Tests kann ein Key vor dem Laden der App über
 * globalThis.AVRAN_ANALYTICS = { key, host } gesetzt werden.
 */

export const ANALYTICS_CONFIG = { key: '', host: 'https://eu.i.posthog.com' };

/** Event-Taxonomie: eine Quelle für alle Event-Namen (snake_case, Objekt_Verb) */
export const EV = Object.freeze({
  APP_OPENED: 'app_opened',
  SIGNUP_COMPLETED: 'signup_completed',
  LOGIN_COMPLETED: 'login_completed',
  ONBOARDING_COMPLETED: 'onboarding_completed',
  ONBOARDING_STEP_COMPLETED: 'onboarding_step_completed',
  PERMISSION_RESULT: 'permission_result',
  GPS_SESSION_STARTED: 'gps_session_started',
  FIRST_GPS_RUN_STARTED: 'first_gps_run_started',
  GPS_SESSION_FINISHED: 'gps_session_finished',
  ACTIVITY_SAVED: 'activity_saved',
  TERRITORY_CLAIMED: 'territory_claimed',
  TERRITORY_REJECTED: 'territory_rejected',
  TERRITORY_WATCH_VIEWED: 'territory_watch_viewed',
  TERRITORY_WATCH_CTA: 'territory_watch_cta',
  INDEX_VIEWED: 'index_viewed',
  TIER_UNLOCKED: 'tier_unlocked',
  PACT_CREATED: 'pact_created',
  PACT_ACCEPTED: 'pact_accepted',
  PACT_DECLINED: 'pact_declined',
  DUEL_LINK_CREATED: 'duel_link_created',
  DUEL_LINK_OPENED: 'duel_link_opened',
  DUEL_LINK_REDEEMED: 'duel_link_redeemed',
  FRIEND_REQUEST_SENT: 'friend_request_sent',
  FRIEND_REQUEST_ACCEPTED: 'friend_request_accepted',
  STORY_SHARED: 'story_shared',
  PROFILE_LINK_SHARED: 'profile_link_shared',
  PHOTO_UPLOADED: 'photo_uploaded',
  ANALYTICS_CONSENT: 'analytics_consent',
  PROFILE_UNLOCKED: 'profile_unlocked',
  MATCHES_UNLOCKED: 'matches_unlocked',
  ICEBREAKER_TAPPED: 'icebreaker_tapped',
  CLUB_GATE_CHECKED: 'club_gate_checked',
  PACT_TIP: 'pact_tip',
  PACT_COMMENT: 'pact_comment',
  DAY_PULSE: 'day_pulse',
  XP_PULSE_SENT: 'xp_pulse_sent',
  XP_DEMAND_INFO_OPENED: 'xp_demand_info_opened',
  PACT_STAKE_PLACED: 'pact_stake_placed',
  CLUB_VIP_PASS_USED: 'club_vip_pass_used',
});

const KEY_CONSENT = 'cadence.v2.analytics';
const KEY_ANON = 'cadence.v2.anid';
const MAX_QUEUE = 200;

const cfg = (() => {
  const o = (typeof globalThis !== 'undefined' && globalThis.AVRAN_ANALYTICS) || {};
  const key = typeof o.key === 'string' && /^phc_[A-Za-z0-9]{20,80}$/.test(o.key) ? o.key : ANALYTICS_CONFIG.key;
  const host = typeof o.host === 'string' && /^https:\/\/[a-z0-9.-]+$/i.test(o.host) ? o.host : ANALYTICS_CONFIG.host;
  return { key, host };
})();

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* privater Modus */ } },
};
const rid = () => {
  try { if (crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID(); } catch { /* alte Browser */ }
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
};
const ID_RE = /^[a-z0-9_.:-]{1,40}$/i;
/** Whitelist: nur Zahlen, Booleans und kurze Kennungen – alles andere wird verworfen */
function clean(props) {
  const out = {};
  if (!props || typeof props !== 'object') return out;
  for (const [k, v] of Object.entries(props)) {
    if (!ID_RE.test(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.round(v * 100) / 100;
    else if (typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string' && ID_RE.test(v)) out[k] = v;
  }
  return out;
}

let queue = [];
let timer = null;
let distinct = null;
let superProps = {};

const enabled = () => !!cfg.key;
const consent = () => ls.get(KEY_CONSENT);
const active = () => enabled() && consent() === 'granted';
const anonId = () => {
  let id = ls.get(KEY_ANON);
  if (!id) { id = rid(); ls.set(KEY_ANON, id); }
  return id;
};

function flush(useKeepalive = false) {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!queue.length || !active()) return;
  const batch = queue.splice(0, queue.length);
  const body = JSON.stringify({ api_key: cfg.key, batch });
  try {
    fetch(`${cfg.host}/batch/`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, keepalive: useKeepalive && body.length < 60000, credentials: 'omit' })
      .catch(() => { /* offline: Events verfallen bewusst, kein Retry-Sturm */ });
  } catch { /* fetch nicht verfügbar */ }
}
function schedule() {
  if (queue.length >= 20) { flush(); return; }
  if (!timer) timer = setTimeout(() => flush(), 10000);
}
let wired = false;
function wire() {
  if (wired || typeof document === 'undefined') return;
  wired = true;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
  window.addEventListener('pagehide', () => flush(true));
}
function push(event, props) {
  if (!active()) return;
  wire();
  if (queue.length >= MAX_QUEUE) queue.shift();
  queue.push({ event, timestamp: new Date().toISOString(), properties: { distinct_id: distinct || anonId(), $lib: 'avran-web', ...superProps, ...props } });
  schedule();
}

export const Analytics = {
  /** true, wenn ein Projekt-Key konfiguriert ist (nur dann zeigt die App den Schalter) */
  get enabled() { return enabled(); },
  /** 'granted' | 'denied' | null (noch nicht gefragt) */
  get consent() { return enabled() ? consent() : null; },
  /** Feste Eigenschaften für jedes Event (z. B. Plattform, Marke) – werden ebenfalls bereinigt */
  register(props) { superProps = { ...superProps, ...clean(props) }; },
  setConsent(granted) {
    if (!enabled()) return;
    if (granted) {
      ls.set(KEY_CONSENT, 'granted');
      push(EV.ANALYTICS_CONSENT, { granted: true });
    } else {
      queue = []; ls.set(KEY_CONSENT, 'denied'); ls.set(KEY_ANON, null);
    }
  },
  identify(uid) {
    if (!uid || typeof uid !== 'string' || uid === distinct) return;
    const anon = anonId();
    distinct = uid;
    push('$identify', { $anon_distinct_id: anon });
  },
  reset() { flush(); distinct = null; ls.set(KEY_ANON, null); },
  track(event, props) {
    if (typeof event !== 'string' || !ID_RE.test(event)) return;
    push(event, clean(props));
  },
  flush,
};

/** Grobe Klassen statt exakter Werte (Datensparsamkeit): z. B. 7,3 km → '5-10' */
export function bucket(v, edges) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 'na';
  for (let i = 0; i < edges.length; i++) if (n < edges[i]) return i === 0 ? `lt${edges[0]}` : `${edges[i - 1]}-${edges[i]}`;
  return `gte${edges[edges.length - 1]}`;
}
