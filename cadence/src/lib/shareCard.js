/* Die Coach-Note als Bild für die Story: 1080 × 1920, große Serif-Note auf klarem Glas. */
import { Check, Info } from 'lucide-react';
import { BRAND } from '../../brand.js';
import { APP_NAME, de, hm, num0, sportWort } from '../core/basis.jsx';
import orca from '../orca/orca-klein.webp';
import { loc, sprache, t } from './i18n.js';
import { zaehlTitel } from './zaehlwort.js';

const W = 1080; const H = 1920; const SERIF = 'Newsreader, Georgia, serif'; const SANS = '-apple-system, "SF Pro Display", Inter, "Helvetica Neue", Arial, sans-serif';
const TINTE = '#111113'; const GRAU = '#58585E'; const NEBEL = '#96969C';
const uhr = (x) => { const s = Math.round(x); const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h` : `${m}:${String(s % 60).padStart(2, '0')}`; };
/** Was auf der Karte steht. c = Ergebnis des Coachs */
export function karteAct(act, c) {
  const x = act.tele || {}; const cal = num0(act.cal) || num0(act.kcal);
  return {
    key: `${act.id}|${c.score}|${c.summary}|${sprache()}`, note: de(c.score), wort: c.wort, satz: c.summary, sport: t(sportWort(act.sport)), tag: new Date(act.start).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' }),
    zahlen: [[t('Aktive Zeit'), uhr(x.aktiv || act.min * 60)], act.km >= 0.2 && [t('Strecke'), `${de(act.km, 2)} km`], x.saetze > 0 && !(act.km >= 0.2) && [zaehlTitel(act.sport), String(x.saetze)], cal > 0 && [t('Kalorien'), `~${cal.toLocaleString(loc())}`]].filter(Boolean),
  };
}
export function karteWoche(b, c) {
  const tag = (d) => new Date(d).toLocaleDateString(loc(), { day: 'numeric', month: 'long' });
  return { key: `w${b.von}|${c.score}|${b.n}|${sprache()}`, note: de(c.score), wort: c.wort, satz: c.summary, sport: t('Meine Woche'), tag: `${tag(b.von)} – ${tag(b.bis - 1)}`, zahlen: [[t('Aktive Zeit'), hm(b.min)], [t('Workouts'), String(b.n)], b.kcal > 0 && [t('Kalorien'), `~${b.kcal.toLocaleString(loc())}`]].filter(Boolean) };
}
/** Zeilen umbrechen, höchstens max. Passt nicht alles, endet sie mit dem letzten ganzen Satz oder mit … */
export function umbruch(mass, text, breite, max) {
  const zeilen = []; let z = '';
  for (const w of String(text).split(/\s+/).filter(Boolean)) { const n = z ? `${z} ${w}` : w; if (z && mass(n) > breite) { zeilen.push(z); z = w; } else z = n; }
  if (z) zeilen.push(z); if (zeilen.length <= max) return zeilen;
  const kurz = zeilen.slice(0, max); const ganz = kurz.join(' '); const p = Math.max(ganz.lastIndexOf('. '), ganz.endsWith('.') ? ganz.length - 1 : -1);
  if (p > ganz.length * 0.4) return umbruch(mass, ganz.slice(0, p + 1), breite, max); kurz[max - 1] = `${kurz[max - 1].replace(/[.,;:]?$/, '')} …`; return kurz;
}
const rund = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
function scheibe(g, x, y, w, h, r) {
  g.save(); g.shadowColor = 'rgba(17,17,19,.13)'; g.shadowBlur = 90; g.shadowOffsetY = 44; rund(g, x, y, w, h, r); g.fillStyle = '#FFFFFF'; g.fill(); g.restore();
  g.save(); rund(g, x, y, w, h, r); g.clip();
  const v = g.createLinearGradient(0, y, 0, y + h); v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.05, 'rgba(236,236,240,1)'); v.addColorStop(0.3, 'rgba(246,246,248,1)'); v.addColorStop(0.94, 'rgba(251,251,252,1)'); v.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = v; g.fillRect(x, y, w, h);
  for (const [a, b] of [[x, x + 60], [x + w, x + w - 60]]) { const s = g.createLinearGradient(a, 0, b, 0); s.addColorStop(0, 'rgba(17,17,19,.07)'); s.addColorStop(1, 'rgba(17,17,19,0)'); g.fillStyle = s; g.fillRect(Math.min(a, b), y, 60, h); }
  g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.95)'; rund(g, x + 4, y + 4, w - 8, h - 8, r - 4); g.stroke(); g.restore();
  g.lineWidth = 2; g.strokeStyle = 'rgba(17,17,19,.17)'; rund(g, x, y, w, h, r); g.stroke();
}
const orcaBild = () => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = orca; });
export function zeichne(cv, d, tier = null) {
  cv.width = W; cv.height = H; const g = cv.getContext('2d'); const M = W / 2;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#FFFFFF'); bg.addColorStop(0.55, '#F3F3F6'); bg.addColorStop(1, '#E4E4E9'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const text = (s, x, y, font, farbe, breite = 860) => { g.font = font; g.fillStyle = farbe; let f = font; let n = Number(/(\d+)px/.exec(font)[1]); while (g.measureText(s).width > breite && n > 20) { n -= 2; f = font.replace(/\d+px/, `${n}px`); g.font = f; } g.fillText(s, x, y); };
  // Oberer und unterer Rand bleiben frei: Dort liegen in Stories die Knöpfe
  text(d.sport, M, 300, `400 68px ${SERIF}`, TINTE); text(d.tag, M, 362, `400 36px ${SANS}`, GRAU);
  scheibe(g, 90, 430, 900, 1010, 96);
  g.font = `400 330px ${SERIF}`; const wn = g.measureText(d.note).width; g.font = `400 104px ${SERIF}`; const wz = g.measureText(' / 10').width; const x0 = M - (wn + wz) / 2;
  g.textAlign = 'left'; g.font = `400 330px ${SERIF}`; g.fillStyle = TINTE; g.fillText(d.note, x0, 776); g.font = `400 104px ${SERIF}`; g.fillStyle = NEBEL; g.fillText(' / 10', x0 + wn, 776); g.textAlign = 'center';
  text(d.wort, M, 928, `400 64px ${SERIF}`, '#3A3A3F', 780);
  g.font = `400 38px ${SANS}`; g.fillStyle = GRAU; umbruch((s) => g.measureText(s).width, d.satz, 740, 5).forEach((z, i) => g.fillText(z, M, 1008 + i * 52));
  const n = d.zahlen.length; const b = 760 / Math.max(1, n); g.fillStyle = 'rgba(17,17,19,.1)'; g.fillRect(160, 1272, 760, 2);
  d.zahlen.forEach(([k, v], i) => { const x = 160 + b * (i + 0.5); text(v, x, 1356, `600 50px ${SANS}`, TINTE, b - 24); text(k, x, 1402, `400 28px ${SANS}`, GRAU, b - 24); });
  if (tier) g.drawImage(tier, M - 74, 1474, 148, 148);
  g.font = `400 40px ${SERIF}`; g.fillStyle = GRAU; g.fillText(APP_NAME, M, 1672);
}
let merk = { key: '', bild: null };
/** Schon beim Anzeigen der Note rechnen: iOS öffnet das Teilen-Menü nur direkt nach dem Tippen. */
export function bereiteBild(karte) {
  const { key } = karte; if (merk.key === key) return merk.bild;
  const bild = (async () => {
    try { await Promise.all([document.fonts.load('400 330px Newsreader', '8,4 / 10'), document.fonts.load('600 50px Inter', '12')]); } catch { /* dann Georgia */ }
    const cv = document.createElement('canvas'); zeichne(cv, karte, await orcaBild()); return new Promise((ok, no) => { cv.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/png'); });
  })(); bild.catch(() => { if (merk.key === key) merk = { key: '', bild: null }; }); merk = { key, bild }; return bild;
}
export async function teileNote(karte, notify) {
  try {
    const blob = await bereiteBild(karte); const name = `${BRAND.SLUG}-note.png`; let file = null; try { file = new File([blob], name, { type: 'image/png' }); } catch { file = null; }
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); notify('Bild gespeichert', Check);
  } catch { notify('Das Bild konnte nicht erstellt werden', Info); }
}
