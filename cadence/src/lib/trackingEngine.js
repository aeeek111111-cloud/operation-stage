/* Messen ohne Sportuhr: GPS-Filter, Auto-Pause, Tempo, Kilometer-Zeiten, Höhenmeter, Bewegungs-Check.
   Reine Rechnung ohne Oberfläche. Eine Einheit ist ein einfaches Objekt, das jede Funktion fortschreibt. */

import { leseSaetze, packeSaetze, tonnage } from './kraft.js';

/** Höchstes glaubwürdiges Tempo in m/s. Nur diese Sportarten haben eine Strecke. */
export const STRECKE = { run: 12, trail: 12, walk: 7, hike: 7, bike: 28, row: 8 };
export const MAX_UNGENAU = 25; // Meter
const FENSTER_TEMPO = 20000; // Tempo über die letzten 20 aktiven Sekunden
const ZU_FUSS = new Set(['run', 'trail', 'walk', 'hike']);
/** Steile Wege geht man langsam: dort erst bei fast völligem Stillstand pausieren. */
const still = (sport) => (sport === 'hike' || sport === 'trail' ? { v: 0.35, s: 10, los: 0.6 } : { v: 0.6, s: 5, los: 1 });
/** Wie schnell sich die Richtung ändern kann (m/s): steuert, wie stark der Filter glättet. */
const UNRUHE = { run: 3, trail: 3, walk: 1.6, hike: 1.6, bike: 7, row: 3 };
const zahl = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function meter(a, b) {
  const r = Math.PI / 180; const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const neueEinheit = (sport, t0 = Date.now(), active = 0, jetzt = Date.now()) => ({
  sport, vmax: STRECKE[sport] || 12, t0, active, runFrom: jetzt, dist: 0, last: null, rej: 0, hist: [], cur: 0, top: 0, lastMove: 0, distSteps: 0, trk: [],
  m: { n: 0, avg: 9.81, armed: true, last: 0, on: false },
  hand: false, auto: false, autoAus: false, pauseVon: null, pausiert: 0, roh: null, fen: [], splits: [], letzterSplit: 0,
  hoch: { h: null, tief: null, t: 0, n: 0, auf: 0 }, saetze: 0, stempel: [], satzLog: [], mot: { sek: 0, akt: 0, nr: -1, spitze: 0 }, tritt: [], punkte: 0,
});

/* ── Zeit ─────────────────────────────────────────────────────────────── */
export const aktivMs = (s, jetzt = Date.now()) => s.active + (s.runFrom ? Math.max(0, jetzt - s.runFrom) : 0);
export const pauseMs = (s, jetzt = Date.now()) => s.pausiert + (s.pauseVon ? Math.max(0, jetzt - s.pauseVon) : 0);
const halt = (s, ab) => { if (!s.runFrom) return; s.active += Math.max(0, ab - s.runFrom); s.runFrom = null; s.pauseVon = ab; s.cur = 0; s.hist = []; };
const lauf = (s, ab) => { if (s.runFrom) return; if (s.pauseVon) s.pausiert += Math.max(0, ab - s.pauseVon); s.pauseVon = null; s.runFrom = ab; };

export function pausiere(s, jetzt = Date.now()) { halt(s, jetzt); s.hand = true; s.auto = false; }
/** Tippt jemand trotz Auto-Pause auf Weiter (Laufband), bleibt sie für diese Einheit aus. */
export function weiter(s, jetzt = Date.now()) { if (s.auto) s.autoAus = true; lauf(s, jetzt); s.hand = false; s.auto = false; s.last = null; s.fen = []; s.roh = null; }
/** Beim Beenden bleibt die Uhr stehen. Die Zeit im Beenden-Fenster ist weder Training noch Pause. */
export function friere(s, jetzt = Date.now()) { if (s.runFrom) halt(s, jetzt); s.pausiert = pauseMs(s, jetzt); s.pauseVon = null; s.hand = true; s.auto = false; }

/* ── Zählen ───────────────────────────────────────────────────────────── */
/** Ein Satz, eine Station, eine Runde mehr (d = 1) oder zurück (d = -1). Jeder Tipp merkt sich die aktive Zeit, daraus liest der Coach die Pausen. satz = { label, w, reps } oder null.
    zeit = false: nachträglich gezählt (am Ende), dann gibt es keinen Zeitpunkt. */
export function zaehleSatz(s, d, satz = null, jetzt = Date.now(), zeit = true) {
  if (d > 0) {
    s.saetze += 1; if (!zeit) return; const t = Math.round(aktivMs(s, jetzt) / 1000); s.stempel.push(t); if (s.stempel.length > 500) s.stempel.shift();
    if (satz) { s.satzLog.push({ label: satz.label, w: satz.w, reps: satz.reps, t }); if (s.satzLog.length > 60) s.satzLog.shift(); } return;
  }
  if (!s.saetze) return; s.saetze -= 1; if (s.stempel.length <= s.saetze) return; const t = s.stempel.pop(); const l = s.satzLog[s.satzLog.length - 1]; if (l && l.t === t) s.satzLog.pop();
}
/** Sekunden von Tipp zu Tipp, höchstens 80. Doppelte Tipper (unter 5 Sekunden) zählen nicht als Pause. */
export const intervalle = (s) => s.stempel.slice(1).map((x, i) => x - s.stempel[i]).filter((x) => x >= 5).slice(0, 80);

/* ── Strecke ──────────────────────────────────────────────────────────── */
const merke = (s, p, t) => { if (s.trk.length >= 20000) return; const l = s.trk.length ? s.trk[s.trk.length - 1][3] : 0; s.trk.push([p.lat, p.lng, s.dist, Math.max(l, aktivMs(s, t))]); };
const tritte = (s, t, ms) => s.tritt.filter((x) => t - x < ms).length;

/** Tempo im Fenster der letzten `sek` Sekunden. null = noch zu wenig Punkte. */
function fensterTempo(s, sek) {
  const f = s.fen; const e = f[f.length - 1]; if (!e) return null;
  let i = f.length - 1; while (i > 0 && e.t - f[i].t < sek * 1000) i -= 1;
  const a = f[i]; const dt = (e.t - a.t) / 1000; if (dt < sek) return null;
  const teil = f.slice(i); const mitV = teil.filter((x) => x.v != null);
  // Das Tempo aus dem Sensor (Doppler) ist im Stand viel ruhiger als der Weg zwischen zwei Punkten
  const v = mitV.length >= teil.length * 0.7 ? mitV.reduce((m, x) => m + x.v, 0) / mitV.length : meter(a, e) / dt;
  return { v, ab: a };
}
function hoehe(s, c, t) {
  if (!Number.isFinite(c.altitude) || !(c.altitudeAccuracy > 0 && c.altitudeAccuracy <= 15) || !s.runFrom) return;
  const h = s.hoch; const dt = h.t ? Math.min(60, (t - h.t) / 1000) : 0; h.t = t; h.n += 1;
  h.h = h.h == null ? c.altitude : h.h + (c.altitude - h.h) * (1 - Math.exp(-dt / 12));
  if (h.tief == null || h.h < h.tief) h.tief = h.h;
  else if (h.h - h.tief >= 4) { h.auf += h.h - h.tief; h.tief = h.h; } // erst ab 4 m am Stück, sonst zählt das Rauschen
}
function dazu(s, p, d, t, schritt) {
  const a0 = s.trk.length ? s.trk[s.trk.length - 1][3] : aktivMs(s, s.last.t); const a1 = Math.max(a0, aktivMs(s, t)); const vor = s.dist;
  s.dist += d; const v = d / Math.max(0.5, (t - s.last.t) / 1000); const st = schritt ? schritt(s.sport, v) : 0; if (st > 0) s.distSteps += d / st;
  for (let k = Math.floor(vor / 1000) + 1; k * 1000 <= s.dist; k += 1) {
    const bei = a0 + ((k * 1000 - vor) / d) * (a1 - a0); s.splits.push(Math.max(1, Math.round((bei - s.letzterSplit) / 1000))); s.letzterSplit = bei;
  }
  s.last = p; s.lastMove = t; merke(s, p, t);
  s.hist.push({ a: a1, d: s.dist }); while (s.hist.length > 2 && a1 - s.hist[1].a >= FENSTER_TEMPO) s.hist.shift();
  const h0 = s.hist[0]; const span = (a1 - h0.a) / 1000;
  if (span >= 5) { const roh = Math.min(s.vmax, (s.dist - h0.d) / span); s.cur = s.cur > 0 ? s.cur + (roh - s.cur) * 0.4 : roh; if (span >= 8) s.top = Math.max(s.top, roh); }
}

/** Ein GPS-Punkt. Antwort: 'ok' · 'schwach' (zu ungenau) · 'sprung' (unmöglich) */
export function gpsPunkt(s, pos, schritt, jetzt = Date.now()) {
  const c = pos.coords; const t = Math.abs(zahl(pos.timestamp, 0) - jetzt) < 10000 ? pos.timestamp : jetzt;
  if (!(c.accuracy <= MAX_UNGENAU)) return 'schwach';
  const z = { lat: c.latitude, lng: c.longitude, t, acc: Math.max(1, c.accuracy) };
  if (s.roh) {
    const dt = (t - s.roh.t) / 1000; if (dt < 0.5) return 'ok';
    if (meter(s.roh, z) / dt > s.vmax) { s.rej += 1; if (s.rej < 4) return 'sprung'; s.last = null; s.fen = []; s.hist = []; s.roh = null; } // viermal gleich: Es war der alte Punkt, der falsch lag
  }
  s.rej = 0; s.punkte += 1;
  // Glätten (Kalman): je ungenauer der Punkt, desto weniger zieht er
  const r = s.roh; const v0 = r ? r.P + ((t - r.t) / 1000) * (UNRUHE[s.sport] || 3) ** 2 : 0; const K = r ? v0 / (v0 + z.acc * z.acc) : 1;
  const p = r ? { lat: r.glatt.lat + (z.lat - r.glatt.lat) * K, lng: r.glatt.lng + (z.lng - r.glatt.lng) * K, t, acc: z.acc } : z;
  const luecke = r ? (t - r.t) / 1000 : 0;
  s.roh = { ...z, P: r ? (1 - K) * v0 : z.acc * z.acc, glatt: { lat: p.lat, lng: p.lng } };
  hoehe(s, c, t);
  if (luecke > 15) s.fen = [];
  s.fen.push({ lat: p.lat, lng: p.lng, t, v: Number.isFinite(c.speed) && c.speed >= 0 && c.speed <= s.vmax ? c.speed : null });
  while (s.fen.length > 2 && t - s.fen[1].t > 16000) s.fen.shift();
  if (s.hand) { s.last = p; return 'ok'; }
  const g = still(s.sport); const geht = ZU_FUSS.has(s.sport) && tritte(s, t, 5000) >= 6; // Schritte schlagen GPS (Laufband, Tunnel)
  if (s.auto) {
    const f = fensterTempo(s, 2.5);
    if (geht || (f && f.v >= g.los)) { const ab = f ? f.ab : p; lauf(s, Math.max(ab.t, s.pauseVon || 0)); s.auto = false; s.last = { lat: ab.lat, lng: ab.lng, t: ab.t, acc: z.acc }; } else return 'ok';
  } else if (!s.autoAus && !geht) {
    const f = fensterTempo(s, g.s);
    if (f && f.v < g.v) { halt(s, Math.max(f.ab.t, s.runFrom)); s.auto = true; return 'ok'; }
    // Lücke (Handy gesperrt), an deren Ende man noch an derselben Stelle ist: Das war eine Pause
    if (luecke > 20 && s.last && meter(s.last, p) / luecke < g.v) { const von = Math.max(s.last.t, s.runFrom); halt(s, von); lauf(s, t); s.last = p; return 'ok'; }
  }
  if (!s.last) { s.last = p; merke(s, p, t); return 'ok'; }
  const d = meter(s.last, p);
  if (d >= Math.max(3, Math.min(s.last.acc, p.acc) * 0.5)) dazu(s, p, d, t, schritt); // darunter ist es Zittern: Anker bleibt
  return 'ok';
}
/** Aktuelles Tempo in m/s, geglättet über 20 Sekunden. 0 = steht oder noch unbekannt. */
export const tempo = (s, jetzt = Date.now()) => (s.runFrom && jetzt - s.lastMove < 12000 ? s.cur : 0);

/* ── Bewegungssensor ──────────────────────────────────────────────────── */
/** Zählt Schritte und merkt sich pro Sekunde, ob sich das Handy überhaupt bewegt hat. */
export function bewegung(s, e, jetzt = Date.now()) {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  const m = s.m; const g = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z); if (!Number.isFinite(g)) return;
  m.on = true; m.avg += (g - m.avg) * 0.02;
  const ab = g - m.avg; const b = s.mot; const nr = Math.floor(jetzt / 1000);
  if (nr !== b.nr) { if (b.nr >= 0 && !s.hand) { b.sek += 1; if (b.spitze > 0.5) b.akt += 1; } b.nr = nr; b.spitze = 0; }
  b.spitze = Math.max(b.spitze, Math.abs(ab));
  if (m.armed && ab > 1.4 && jetzt - m.last > 250) { m.last = jetzt; m.armed = false; s.tritt.push(jetzt); if (s.tritt.length > 24) s.tritt.shift(); if (s.runFrom) m.n += 1; } else if (ab < 0.2) m.armed = true;
}

/* ── Ergebnis und Sicherung ───────────────────────────────────────────── */
/** Nur was wirklich da ist: Zeiten zwischen den Tipps, geloggte Sätze, gemessene Schritte pro Minute */
function zusatz(s, aktiv) {
  const iv = intervalle(s); const log = packeSaetze(s.satzLog); const spm = s.m.on && aktiv >= 600 && s.mot.sek >= aktiv * 0.8 ? Math.round(s.m.n / (aktiv / 60)) : 0;
  return { ...(iv.length ? { intervalle: iv } : {}), ...(log ? { satzLog: log, tonnage: tonnage(s.satzLog) } : {}), ...(spm >= 60 ? { spm } : {}) };
}
/** Alles, was am Ende gemessen wurde. bew = Anteil der Sekunden mit Bewegung (null = kein Sensor). */
export function messwerte(s, jetzt = Date.now()) {
  const aktiv = Math.round(aktivMs(s, jetzt) / 1000);
  return {
    v: 1, aktiv, pause: Math.round(pauseMs(s, jetzt) / 1000), splits: s.splits.slice(0, 100), hoehe: s.hoch.n >= 30 && s.dist > 200 ? Math.round(s.hoch.auf) : null,
    saetze: s.saetze, ...zusatz(s, aktiv), bew: s.mot.sek >= Math.max(20, aktiv * 0.5) ? Math.round((s.mot.akt / s.mot.sek) * 100) / 100 : null, gps: s.punkte > 5,
  };
}
export const extra = (s, jetzt = Date.now()) => ({ p: Math.round(pauseMs(s, jetzt)), sp: s.splits, ls: s.letzterSplit, auf: s.hoch.auf, hn: s.hoch.n, sz: s.saetze, ms: s.mot.sek, ma: s.mot.akt, pk: s.punkte, aa: s.autoAus, st: s.stempel, sl: packeSaetze(s.satzLog) });
export function ausExtra(x) {
  if (!x || typeof x !== 'object') return {};
  const n = (v, max = 1e9) => Math.min(max, Math.max(0, zahl(v)));
  return {
    pausiert: n(x.p, 432e5), splits: (Array.isArray(x.sp) ? x.sp : []).map((v) => n(v, 86400)).filter((v) => v > 0).slice(0, 500), letzterSplit: n(x.ls), saetze: Math.round(n(x.sz, 500)), stempel: (Array.isArray(x.st) ? x.st : []).map((v) => Math.round(n(v, 172800))).slice(-500), satzLog: leseSaetze(x.sl), punkte: n(x.pk), autoAus: !!x.aa,
    hoch: { h: null, tief: null, t: 0, n: n(x.hn), auf: n(x.auf, 20000) }, mot: { sek: n(x.ms), akt: n(x.ma), nr: -1, spitze: 0 },
  };
}
