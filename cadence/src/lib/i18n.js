/* Deutsch, Englisch, Französisch. Der Code bleibt deutsch geschrieben, src/lib/jsx übersetzt beim Zeichnen mit dem Wörterbuch texte.json.
   Für Text außerhalb von React (Teilen, Kalender, Bilder) gibt es t(). */
import { useSyncExternalStore } from 'react';
import WOERTER from './texte.json' with { type: 'json' };

export const SPRACHEN = [{ id: 'de', kurz: 'DE', name: 'Deutsch' }, { id: 'en', kurz: 'EN', name: 'English' }, { id: 'fr', kurz: 'FR', name: 'Français' }];
const KEY = 'cadence.v2.lang'; const LOC = { de: 'de-DE', en: 'en-GB', fr: 'fr-FR' }; const gueltig = (l) => (LOC[l] ? l : null);

/** ?lang=… schlägt die gespeicherte Wahl, die schlägt den Browser. Fremde Sprachen bekommen Englisch. */
function erkenne() {
  if (typeof window === 'undefined') return 'de';
  try {
    const u = new URL(window.location.href); const l = gueltig((u.searchParams.get('lang') || '').slice(0, 2).toLowerCase());
    if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); window.history.replaceState(null, '', u.pathname + u.search + u.hash); }
    if (l) { try { localStorage.setItem(KEY, l); } catch { /* privater Modus */ } return l; }
  } catch { /* alte Browser */ }
  try { const l = gueltig(localStorage.getItem(KEY)); if (l) return l; } catch { /* privater Modus */ }
  const b = String((navigator.languages && navigator.languages[0]) || navigator.language || '').slice(0, 2).toLowerCase();
  return b === 'de' || b === 'fr' ? b : 'en';
}
let aktuell = erkenne(); const hoerer = new Set();
const zeige = () => { if (typeof document !== 'undefined') document.documentElement.lang = aktuell; }; zeige();
export const sprache = () => aktuell;
export const loc = () => LOC[aktuell];
export function setzeSprache(l) { if (!gueltig(l) || l === aktuell) return; aktuell = l; speicher.clear(); fertig.clear(); try { localStorage.setItem(KEY, l); } catch { /* privater Modus */ } zeige(); hoerer.forEach((f) => f()); }
export const useSprache = () => useSyncExternalStore((f) => { hoerer.add(f); return () => hoerer.delete(f); }, sprache, sprache);
/** Eine von drei Fassungen */
export const wahl = (de, en, fr) => (aktuell === 'fr' ? fr : aktuell === 'en' ? en : de);
/** Liste, die immer in der aktuellen Sprache antwortet (Wochentage, Monate) */
export const listen = (de, en, fr) => new Proxy(de, { get: (_, k) => { const l = wahl(de, en, fr); const v = l[k]; return typeof v === 'function' ? v.bind(l) : v; } });

/* ── Übersetzen ───────────────────────────────────────────────────────── */
const MEHRERE = /[A-Za-zäöüß”“)…%][.!?] [A-ZÄÖÜ„]/; // mehr als ein Satz (Datum wie „4. Apr.“ zählt nicht)
let genau = null; let muster = null; const speicher = new Map(); const fertig = new Set();
function baue() {
  genau = new Map(); muster = [];
  for (const [de, en, fr] of WOERTER) {
    if (!/\{\d\}/.test(de)) { genau.set(de, [en, fr]); continue; }
    const nr = []; const re = de.split(/(\{\d\})/).map((x) => { const m = /^\{(\d)\}$/.exec(x); if (m) { nr.push(+m[1]); return '(.*?)'; } return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('');
    muster.push({ re: new RegExp(`^${re}$`, 's'), nr, aus: [en, fr], n: de.replace(/\{\d\}/g, '').length, w: de.split(/\{\d\}/).reduce((a, b) => (b.length > a.length ? b : a), ''), punkt: de.includes(' · '), komma: de.includes(', '), saetze: /[A-Za-zäöüß”“)…%][.!?] [A-ZÄÖÜ„{]|\{\d\} [A-ZÄÖÜ„]/.test(de) });
  }
  muster.sort((a, b) => b.n - a.n); // das genaueste Muster zuerst
}
function suche(s, tief) {
  const i = aktuell === 'fr' ? 1 : 0; const g = genau.get(s); if (g) return g[i];
  const ende = /[^.][.!?]$/.test(s) ? s.slice(-1) : ''; const kurz = ende ? s.slice(0, -1) : ''; const ohne = ende && genau.get(kurz); if (ohne) return ohne[i] + ende;
  // „ · “ und Satzenden trennen stärker als jedes Muster: erst zerlegen, dann die Teile übersetzen
  const punkt = s.includes(' · '); const komma = s.includes(', '); const saetze = MEHRERE.test(s);
  for (const m of muster) {
    if (!s.includes(m.w) || (punkt && !m.punkt) || (saetze && !m.saetze)) continue;
    if (m.n < 8 && (s.length > 48 || (komma && !m.komma))) continue; // „{0} und {1}“ soll keine fremden Sätze anfassen
    let x = m.re.exec(s); let rest = ''; if (!x && ende) { x = m.re.exec(kurz); rest = ende; } if (!x) continue;
    if (m.n < 8 && x.slice(1).some((a) => /(^|\s)[a-zäöüß]{2,}/.test(a) && kern(a, tief + 1) === a)) continue; // … nur zwischen Namen, Zahlen und Bekanntem
    // {0} Wert · {0l} mitten im Satz klein (Französisch immer, Englisch nur Today und Co.) · {0h} immer klein
    return m.aus[i].replace(/\{(\d)([lh])?\}/g, (_, n, art) => { const a = x[m.nr.indexOf(+n) + 1]; if (!a) return ''; let u = tief < 5 ? kern(a, tief + 1) : a; if (!i && /^\d+,\d{1,2}$/.test(u)) u = u.replace(',', '.'); return !/^\p{Lu}{2}/u.test(u) && (art === 'h' || (art === 'l' && (i || /^(Today|Tomorrow|Yesterday)\b/.test(u)))) ? u.charAt(0).toLowerCase() + u.slice(1) : u; }) + rest; // Wörter in Großbuchstaben wie HYROX bleiben, wie sie sind
  }
  if (!punkt && saetze && tief < 5) { const l = s.match(/[^]+?(?:[A-Za-zäöüß”“)…%][.!?](?= [A-ZÄÖÜ„])|$)/g) || [s]; const u = l.map((x) => (x.trim() ? kern(x, tief + 1) : x)); if (u.some((x, k) => x !== l[k])) return u.join(''); }
  for (const tr of [' · ', ', ', ': ', ' + ']) if (s.includes(tr)) { const l = s.split(tr); const u = l.map((x) => (x.trim() ? kern(x, tief + 1) : x)); if (tief < 5 && u.some((x, k) => x !== l[k])) return u.join(tr); }
  return s;
}
function kern(s, tief) {
  if (s.length > 1200 || !/[A-Za-zÄÖÜäöüß]{2}/.test(s)) return s;
  const alt = speicher.get(s); if (alt !== undefined) return alt;
  const vor = /^\s*/.exec(s)[0]; const nach = /\s*$/.exec(s)[0]; const mitte = s.trim(); const r = suche(mitte, tief); const aus = r === mitte ? s : vor + r + nach;
  if (tief > 3) return aus; if (speicher.size > 4000) speicher.clear(); speicher.set(s, aus); return aus;
}
/** Worte von Menschen: gehen unverändert durch, auch in Hinweisen und Vorschauen */
export const roh = (s) => `\u2060${s}`;
/** Deutscher Text → aktuelle Sprache. Unbekanntes bleibt, wie es ist. Schon Übersetztes wird nicht noch einmal übersetzt. */
export function t(s) {
  if (aktuell === 'de' || typeof s !== 'string' || !s || s[0] === '\u2060') return s;
  if (!genau) baue(); if (fertig.has(s)) return s;
  const r = kern(s, 0); if (r !== s) { if (fertig.size > 4000) fertig.clear(); fertig.add(r); } return r;
}
