/* Lichtbrechung für schwebendes Glas (Leiste, runde Knöpfe, Hinweise): Aus Größe und Rundung entsteht einmal eine Karte,
   die jedem Bildpunkt sagt, wohin das Glas ihn schiebt. Gewölbter Rand wie bei Apple, Brechung nach Snellius (n = 1,5).
   Das kann nur Chromium (Android, Chrome). Safari darf den Hintergrund nicht verbiegen und bekommt dieselbe Trübung ohne Biegung. */
import { useEffect, type RefObject } from 'react';

/** Kann der Browser den Hintergrund selbst verbiegen? Nur Chromium. Safari meldet Ja und zeigt dann nichts, deshalb die Kennung. */
const BIEGT = typeof navigator !== 'undefined' && /Chrom(e|ium)\//.test(navigator.userAgent) && typeof document !== 'undefined';
if (BIEGT) document.documentElement.classList.add('lg-svg');

/** Verschiebung nach innen in px, je nach Abstand d zur Kante. rand = Breite der Wölbung, dicke = Höhe des Glases */
export function biegung(d: number, rand: number, dicke: number, luft = 6): number {
  const u = 1 - Math.max(0, Math.min(1, d / rand)); const innen = Math.max(1 - u ** 4, 2e-3); const steig = ((u ** 3 / innen ** 0.75) * dicke) / rand;
  const ein = Math.atan(steig); const aus = Math.asin(Math.sin(ein) / 1.5); return Math.tan(ein - aus) * (dicke * innen ** 0.25 + luft);
}
/** Abstand zur Kante eines runden Rechtecks (innen positiv) und Richtung nach außen */
export function kante(x: number, y: number, b: number, h: number, r: number): [number, number, number] {
  const qx = Math.abs(x - b / 2) - (b / 2 - r); const qy = Math.abs(y - h / 2) - (h / 2 - r); const sx = Math.sign(x - b / 2) || 1; const sy = Math.sign(y - h / 2) || 1;
  if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; return [r - l, (qx / l) * sx, (qy / l) * sy]; }
  return qx > qy ? [r - qx, sx, 0] : [r - qy, 0, sy];
}
const fertig = new Map<string, string>(); let halter: SVGSVGElement | null = null;
function filter(b: number, h: number, r: number): string {
  const k = `${b}x${h}x${r}`; const da = fertig.get(k); if (da) return da; if (fertig.size > 150) return '';                // dann reicht die Trübung
  const rand = Math.min(15, h * 0.36); const dicke = rand * 0.95; const max = biegung(0.4, rand, dicke) || 1; const c = document.createElement('canvas'); c.width = b; c.height = h; const g = c.getContext('2d'); if (!g) return '';
  const bild = g.createImageData(b, h); for (let y = 0; y < h; y += 1) for (let x = 0; x < b; x += 1) { const [d, ax, ay] = kante(x + 0.5, y + 0.5, b, h, r); const s = d <= 0 ? 0 : Math.min(1, biegung(d, rand, dicke) / max); const o = (y * b + x) * 4; bild.data[o] = 128 - 127 * ax * s; bild.data[o + 1] = 128 - 127 * ay * s; bild.data[o + 2] = 128; bild.data[o + 3] = 255; }
  g.putImageData(bild, 0, 0); if (!halter) { halter = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); halter.setAttribute('width', '0'); halter.setAttribute('height', '0'); halter.setAttribute('aria-hidden', 'true'); halter.style.position = 'absolute'; document.body.append(halter); }
  const id = `lg${fertig.size + 1}`; const t = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  t.innerHTML = `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="${h > 50 ? 7 : 5}" result="u"/><feImage href="${c.toDataURL()}" x="0" y="0" width="${b}" height="${h}" preserveAspectRatio="none" result="k"/><feDisplacementMap in="u" in2="k" scale="${(max * 2).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="v"/><feColorMatrix in="v" type="saturate" values="1.85"/></filter>`;
  halter.append(t); fertig.set(k, `url(#${id})`); return `url(#${id})`;
}
/** Hängt die passende Linse an ein schwebendes Glas und zieht sie nach, wenn sich seine Größe ändert */
export function useLinse(ref: RefObject<HTMLElement | null>, an = true) {
  useEffect(() => {
    const el = ref.current; if (!BIEGT || !an || !el || typeof ResizeObserver === 'undefined') return undefined;
    const setze = () => { const b = el.offsetWidth; const h = el.offsetHeight; if (b < 20 || h < 20) return; const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || h / 2, h / 2, b / 2); try { const f = filter(b, h, Math.round(r)); if (f) el.style.setProperty('--linse', f); else el.style.removeProperty('--linse'); } catch { /* bleibt bei der Trübung */ } };
    const ro = new ResizeObserver(setze); ro.observe(el); return () => ro.disconnect();
  }, [an]); // eslint-disable-line react-hooks/exhaustive-deps
}
