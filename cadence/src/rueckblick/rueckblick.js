/* Wochenrückblick: was im Film steht, wann er erscheint und wie er geladen wird. Der Film selbst liegt in src/film. */
import { de, hm, sportWort } from '../core/basis.jsx';
import { loc, t, wahl } from '../lib/i18n.js';
import { montag } from '../lib/wochenBild.js';

const KEY = 'cadence.v2.rueckblick';
/** Sonntag ab 17 Uhr bis Dienstagabend. Gibt die Woche zurück (0 = laufende, −1 = letzte) oder null */
export function fenster(jetzt = Date.now()) { const d = new Date(jetzt); const tag = d.getDay(); if (tag === 0 && d.getHours() >= 17) return 0; return tag === 1 || tag === 2 ? -1 : null; }
export const gesehen = { lies: () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } }, setze: (von) => { try { localStorage.setItem(KEY, String(von)); } catch { /* privater Modus */ } } };
export const wocheVon = (w) => montag(Date.now(), w);

const lang = (m) => { const M = Math.round(m); const st = Math.floor(M / 60); return st ? (M % 60 ? wahl(`${st} Std. ${M % 60} Min.`, `${st} h ${M % 60} min`, `${st} h ${String(M % 60).padStart(2, '0')}`) : wahl(`${st} Std.`, `${st} h`, `${st} h`)) : `${M} ${wahl('Min.', 'min', 'min')}`; };
/** Der eine Satz unter der Zahl: ehrlich, aber immer das Beste, was die Woche hergibt */
function satz(b, vor, ziel) {
  const plus = b.min - vor.min; const mehr = vor.min > 0 && plus >= 5 ? wahl(`${lang(plus)} mehr als letzte Woche.`, `${lang(plus)} more than last week.`, `${lang(plus)} de plus que la semaine dernière.`) : '';
  if (b.n >= ziel) return `${wahl('Ziel geschafft.', 'Goal reached.', 'Objectif atteint.')}${mehr ? ` ${mehr}` : ` ${wahl(`${b.n} von ${ziel} Workouts.`, `${b.n} of ${ziel} workouts.`, `${b.n} séances sur ${ziel}.`)}`}`;
  if (mehr) return mehr; const beste = [...b.einheiten].sort((x, y) => y.note - x.note)[0];
  if (beste && beste.note >= 6) return wahl(`Beste Note: ${de(beste.note)}.`, `Best score: ${de(beste.note)}.`, `Meilleure note : ${de(beste.note)}.`);
  return b.konstanz > 1 ? wahl(`An ${b.konstanz} Tagen trainiert.`, `Trained on ${b.konstanz} days.`, `${b.konstanz} jours d’entraînement.`) : wahl('Der Anfang ist gemacht.', 'It’s a start.', 'C’est un début.');
}
const zeitraum = (von, bis) => { const a = new Date(von); const e = new Date(bis - 1); const gleich = a.getMonth() === e.getMonth(); const f = (d, m) => d.toLocaleDateString(loc(), m ? { day: 'numeric', month: 'long' } : { day: 'numeric' }); return gleich ? `${f(a)}${loc().startsWith('de') ? '.' : ''}–${f(e, true)}` : `${f(a, true)} – ${f(e, true)}`; };
/** bild und vor kommen aus wochenBild(). Alles fertig übersetzt, der Film kennt keine Sprache. */
export function filmDaten(bild, vor, ziel) {
  const gross = (x) => x.charAt(0).toUpperCase() + x.slice(1); const kcal = Math.round(bild.kcal);
  return {
    key: `${bild.von}|${bild.min}|${bild.n}|${bild.note}|${ziel}|${loc()}`, titel: wahl('Meine Woche', 'My week', 'Ma semaine'), wann: zeitraum(bild.von, bild.bis), einheit: wahl({ h: 'Std.', m: 'Min.' }, { h: 'h', m: 'min' }, { h: 'h', m: 'min' }), satz: satz(bild, vor, ziel),
    werte: [[t('Workouts'), String(bild.n)], bild.note > 0 && [t('Ø Note'), de(bild.note)], kcal > 0 ? [t('Kalorien'), kcal.toLocaleString(loc())] : [t('Trainingstage'), String(bild.konstanz)]].filter(Boolean),
    tage: bild.tage.map((x) => { const d = new Date(x.ab); return { i: x.i, min: x.min, hoehe: x.hoehe, zukunft: x.zukunft, heute: false, kurz: d.toLocaleDateString(loc(), { weekday: 'short' }).replace('.', ''), name: gross(d.toLocaleDateString(loc(), { weekday: 'long' })), text: x.min > 0 ? `${t(sportWort(x.sport))}${x.einheiten.length > 1 ? ` +${x.einheiten.length - 1}` : ''} · ${x.min < 60 ? lang(x.min) : hm(x.min)}` : '' }; }),
  };
}
let holt = null;
/** Lädt film.js einmal. Klappt es nicht, darf der nächste Versuch neu laden. */
export function ladeFilm() {
  if (window.OrcalooFilm) return Promise.resolve(window.OrcalooFilm); if (holt) return holt;
  holt = new Promise((ok, no) => { const s = document.createElement('script'); s.src = process.env.FILM; s.onload = () => (window.OrcalooFilm ? ok(window.OrcalooFilm) : no(new Error('film'))); s.onerror = () => { s.remove(); no(new Error('netz')); }; document.head.appendChild(s); }); holt.catch(() => { holt = null; }); return holt;
}
let merk = { key: '', video: null };
export const videoMerk = { lies: (key) => (merk.key === key ? merk.video : null), setze: (key, video) => { merk = { key, video }; } };
/** Teilen-Menü des iPhones. Dort steht Instagram, danach „Story“. Geht das nicht, wird die Datei gesichert. */
export async function teile(blob, name, typ) {
  const f = new File([blob], name, { type: typ });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return 'geteilt'; } catch (e) { if (e && e.name === 'AbortError') return 'zu'; } }
  const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); return 'gesichert';
}
