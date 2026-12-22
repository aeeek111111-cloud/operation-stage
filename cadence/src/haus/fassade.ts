/* Zeichnet das Haus: ein dunkler Block aus Obsidian mit warmen Fenstern. Das Bild steht still, nur Lichter gehen an und aus. */
import tokens from '../design/tokens.json';
import { TAGE_KURZ } from './haus';

const F = tokens.farben as Record<string, string>;
const rgb = (f: string) => (f[0] === '#' ? [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16)) : (f.match(/\d+/g) || []).slice(0, 3).map(Number));
const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
const mit = (hex: string, a: number) => `rgba(${rgb(hex).join(',')},${a})`;
/** Immer gleiche Streuung je Fenster, damit kein Fenster wie das andere aussieht */
const streu = (i: number, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

interface Plan { b: number; h: number; x: number; y: number; breite: number; hoehe: number; sp: number; ze: number; fb: number; fh: number; fuss: number }
/** Grundriss für eine Breite in Pixeln. Oben 23 Uhr, unten 0 Uhr: Das Stockwerk ist die Stunde. */
export function grundriss(b: number): Plan {
  const x = 40, breite = b - x - 30, ze = 15, y = 66, hoehe = ze * 24 + 18, sp = (breite - 14) / 7;
  return { b, h: y + hoehe + 40, x, y, breite, hoehe, sp, ze, fb: Math.round(sp * 0.74), fh: 9, fuss: y + hoehe };
}
export const fensterBox = (p: Plan, w: number) => { const t = Math.floor(w / 24), s = w % 24; return { x: p.x + 7 + p.sp * t + (p.sp - p.fb) / 2, y: p.y + 9 + p.ze * (23 - s) + (p.ze - p.fh) / 2, b: p.fb, h: p.fh }; };
/** Fingerspitze → Fenster (oder keins) */
export function fensterBei(p: Plan, x: number, y: number): number | null {
  const t = Math.floor((x - p.x - 7) / p.sp), z = Math.floor((y - p.y - 9) / p.ze); if (t < -0.5 || t > 6 || z < -1 || z > 24) return null;
  return Math.max(0, Math.min(6, t)) * 24 + (23 - Math.max(0, Math.min(23, z)));
}

function himmel(c: CanvasRenderingContext2D, p: Plan, std: number) {
  const g = c.createLinearGradient(0, 0, 0, p.h); const nacht = std >= 21 || std < 5, daemmer = (std >= 17 && std < 21) || (std >= 5 && std < 8);
  const f = nacht ? [F.obsidian, mix(F.obsidian, F.graphit, 0.7), mix(F.graphit, F.champagner, 0.22)] : daemmer ? [F.graphit, mix(F.graphit, F.nebel, 0.7), mix(F.nebel, F.champagner, 0.85)] : [mix(F.nebel, F.sand, 0.55), F.sand, F.champagner];
  g.addColorStop(0, f[0]); g.addColorStop(0.55, f[1]); g.addColorStop(0.93, f[2]); g.addColorStop(1, mix(f[2], F.graphit, nacht ? 0.5 : 0.18)); c.fillStyle = g; c.fillRect(0, 0, p.b, p.h);
  if (nacht) for (let i = 0; i < 26; i += 1) { c.fillStyle = mit(F.papier, 0.12 + streu(i, 3) * 0.4); const r = 0.5 + streu(i, 4) * 0.6; c.beginPath(); c.arc(streu(i, 1) * p.b, streu(i, 2) * p.y * 1.15, r, 0, 7); c.fill(); }
  return nacht || daemmer;
}
const kasten = (c: CanvasRenderingContext2D, x: number, y: number, b: number, h: number, r: number) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, b, h, r); else c.rect(x, y, b, h); };   // iOS 15 kennt keine runden Ecken

/** Alles, was sich nie bewegt: Himmel, Block, dunkle Fenster, Dachschrift, Beschriftung */
export function maleHaus(c: CanvasRenderingContext2D, p: Plan, o: { name: string; stunde: number; tag: number; schrift: string }) {
  const dunkel = himmel(c, p, o.stunde); const { x, y, breite: b, hoehe: h } = p; const T = 13;
  // Boden und Schatten
  c.fillStyle = mit(F.obsidian, dunkel ? 0.42 : 0.2); c.fillRect(0, p.fuss, p.b, p.h - p.fuss); const s = c.createLinearGradient(0, p.fuss, 0, p.fuss + 26); s.addColorStop(0, mit(F.obsidian, 0.5)); s.addColorStop(1, mit(F.obsidian, 0)); c.fillStyle = s; c.fillRect(0, p.fuss, p.b, 26);
  // Seitenwand: gibt dem Block Tiefe
  c.beginPath(); c.moveTo(x + b, y - 4); c.lineTo(x + b + T, y + 5); c.lineTo(x + b + T, p.fuss); c.lineTo(x + b, p.fuss); c.closePath(); const w = c.createLinearGradient(x + b, 0, x + b + T, 0); w.addColorStop(0, mix(F.obsidian, F.graphit, 0.1)); w.addColorStop(1, mix(F.obsidian, F.graphit, 0.55)); c.fillStyle = w; c.fill();
  // Front mit Lichtkante links
  const g = c.createLinearGradient(x, y, x + b, p.fuss); g.addColorStop(0, mix(F.obsidian, F.graphit, 0.62)); g.addColorStop(0.35, mix(F.obsidian, F.graphit, 0.16)); g.addColorStop(1, F.obsidian); c.fillStyle = g; c.fillRect(x, y, b, h);
  c.fillStyle = mit(F.papier, 0.3); c.fillRect(x, y, 0.75, h); c.fillStyle = mit(F.papier, 0.16); c.fillRect(x, y, b, 0.75);
  // Dachkante
  c.fillStyle = mix(F.obsidian, F.graphit, 0.8); c.fillRect(x - 3, y - 5, b + 6, 5); c.fillStyle = mit(F.papier, 0.28); c.fillRect(x - 3, y - 5, b + 6, 0.75); c.fillStyle = mix(F.obsidian, F.graphit, 0.35); c.beginPath(); c.moveTo(x + b + 3, y - 5); c.lineTo(x + b + T + 3, y + 3); c.lineTo(x + b + T + 3, y + 8); c.lineTo(x + b + 3, y); c.closePath(); c.fill();
  // Dachschrift: der Name der Stadt, auf Stützen. Buchstabe für Buchstabe, weil Safari auf der Leinwand keinen Buchstabenabstand kennt.
  const name = o.name.toUpperCase(); let gr = 22; const soll = b - 26; const setze = () => { c.font = `700 ${gr}px ${o.schrift}`; return [...name].reduce((s, z) => s + c.measureText(z).width + gr * 0.16, 0); }; let mw = setze(); while (mw > soll && gr > 9) { gr -= 0.5; mw = setze(); }
  c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const tx = x + (b - mw) / 2 + gr * 0.08, ty = y - 14; c.fillStyle = mit(dunkel ? F.nebel : F.graphit, 0.75);
  for (let k = 0; k <= 10; k += 1) c.fillRect(tx + ((mw - gr * 0.16) * k) / 10 - 0.5, ty + 1, 1, 9); c.fillRect(tx - 4, ty + 3, mw - gr * 0.16 + 8, 1);
  if (dunkel) { c.shadowColor = mit(F.champagner, 0.75); c.shadowBlur = 14; } c.fillStyle = dunkel ? F.papier : F.obsidian; let bx = tx; for (const z of name) { c.fillText(z, bx, ty); bx += c.measureText(z).width + gr * 0.16; } c.shadowBlur = 0; c.shadowColor = 'transparent';
  // dunkle Fenster: Laibung, Glas, Sims
  for (let i = 0; i < 168; i += 1) {
    const f = fensterBox(p, i); c.fillStyle = mit(F.obsidian, 0.85); kasten(c, f.x, f.y, f.b, f.h, 1.5); c.fill(); const gl = c.createLinearGradient(f.x, f.y, f.x + f.b, f.y + f.h); const a = 0.05 + streu(i) * 0.07; gl.addColorStop(0, mit(F.nebel, a + 0.05)); gl.addColorStop(0.5, mit(F.nebel, a * 0.4)); gl.addColorStop(1, mit(F.nebel, a)); c.fillStyle = gl; c.fill();
    c.fillStyle = mit(F.papier, 0.13); c.fillRect(f.x - 1, f.y + f.h, f.b + 2, 0.75);
  }
  // Beschriftung: links die Stunde, unten der Tag. Jetzt ist golden.
  const hell = dunkel ? F.papier : F.obsidian; c.font = `500 12px ${o.schrift}`; c.textBaseline = 'middle'; c.textAlign = 'right';
  [0, 3, 6, 9, 12, 15, 18, 21].filter((k) => Math.abs(k - o.stunde) > 1).concat(o.stunde).forEach((k) => { const f = fensterBox(p, k); const jetzt = k === o.stunde; c.fillStyle = jetzt ? (dunkel ? F.champagner : F.gold) : mit(hell, 0.62); c.font = `${jetzt ? 700 : 500} 12px ${o.schrift}`; c.fillText(String(k), x - 9, f.y + f.h / 2 + 0.5); });
  c.textAlign = 'center'; TAGE_KURZ.forEach((k, i) => { const f = fensterBox(p, i * 24); const heute = i === o.tag; c.font = `${heute ? 700 : 500} 12px ${o.schrift}`; c.fillStyle = heute ? F.champagner : mit(F.papier, 0.72); c.fillText(k, f.x + f.b / 2, p.fuss + 19); });
}

/** Weicher Schein, einmal gemalt und dann nur noch gestempelt */
export function malScheine(dpr: number) {
  return [mix(F.gold, F.champagner, 0.18), F.salbei].map((farbe) => { const k = document.createElement('canvas'); k.width = 96 * dpr; k.height = 60 * dpr; const c = k.getContext('2d')!; c.scale(dpr, dpr); c.translate(48, 30); c.scale(1.6, 1); const g = c.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, mit(farbe, 0.95)); g.addColorStop(0.38, mit(farbe, 0.36)); g.addColorStop(1, mit(farbe, 0)); c.fillStyle = g; c.fillRect(-30, -30, 60, 60); return k; });
}
const KRAFT = [0, 0.62, 0.95, 1, 1]; const HELL = [0, 0.12, 0.5, 0.8, 1]; const SCHEIN = [0, 0.1, 0.42, 0.7, 1];
export interface Licht { stufe: number[]; an: Float32Array; club: Set<number>; meine: { win: number; platz: boolean }[]; jetzt: number; live: boolean }
/** Die Lichter. „an“ sagt je Fenster, wie weit es schon angegangen ist (0 bis 1). */
export function maleLichter(c: CanvasRenderingContext2D, p: Plan, l: Licht, scheine: HTMLCanvasElement[]) {
  const st = (i: number) => (i === l.jetzt && l.live ? 4 : l.stufe[i]);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 168; i += 1) { const s = st(i); const k = l.an[i]; const nurClub = !s && l.club.has(i); if (!k || (!s && !nurClub)) continue; const f = fensterBox(p, i); c.globalAlpha = k * (nurClub ? 0.42 : SCHEIN[s]); c.drawImage(scheine[nurClub ? 1 : 0], f.x + f.b / 2 - 48, f.y + f.h / 2 - 30, 96, 60); }
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  for (let i = 0; i < 168; i += 1) {
    const s = st(i); const k = l.an[i]; const club = l.club.has(i); if (!k || (!s && !club)) continue; const f = fensterBox(p, i);
    c.globalAlpha = k * (s ? KRAFT[s] : 0.6); const ton = Math.min(1, HELL[s] + (streu(i, 7) - 0.5) * 0.14); const g = c.createLinearGradient(0, f.y, 0, f.y + f.h); g.addColorStop(0, s ? mix(F.gold, s === 4 ? F.weiss : F.champagner, ton) : mix(F.salbei, F.papier, 0.35)); g.addColorStop(1, s ? mix(F.gold, F.champagner, ton * 0.86) : F.salbei); c.fillStyle = g; kasten(c, f.x, f.y, f.b, f.h, 1.5); c.fill(); if (s >= 2) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = k * 0.2; c.fillStyle = F.gold; c.fill(); c.globalCompositeOperation = 'source-over'; }
    c.globalAlpha = k; if (s >= 2) { c.fillStyle = mit(F.gold, 0.35); if (streu(i, 9) > 0.45) c.fillRect(f.x + f.b * (0.3 + streu(i, 11) * 0.4), f.y, 1, f.h); }   // Fensterkreuz
    if (club) { c.fillStyle = mix(F.salbei, F.papier, 0.25); c.fillRect(f.x, f.y + f.h + 1, f.b, 1.75); }                                                                    // grüner Sims: Club-Termin
  }
  c.globalAlpha = 1;
  l.meine.forEach((m) => { const f = fensterBox(p, m.win); c.strokeStyle = F.weiss; c.lineWidth = m.platz ? 1.75 : 1; c.globalAlpha = m.platz ? 1 : 0.7; if (!m.platz) c.setLineDash([3, 2.5]); kasten(c, f.x - 2.25, f.y - 2.25, f.b + 4.5, f.h + 4.5, 3.5); c.stroke(); c.setLineDash([]); }); c.globalAlpha = 1;
}
