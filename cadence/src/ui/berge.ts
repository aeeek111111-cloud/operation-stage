/* Die Landschaft hinter dem A: Himmel, Wolken, vier Bergketten im Nebel, nur Grautöne.
   Die Grundform bleibt gleich, jede „saat“ verschiebt sie ein wenig. Einmal gerechnet, danach ein stilles Bild. */
export type Landschaft = { breite: number; hoehe: number; /** wo die Berge anfangen, 0 = oben, 1 = unten */ basis: number; saat: number };

/** kleiner, gleichmäßiger Zufall: gleiche Saat, gleiche Berge */
export function zufall(saat: number): () => number {
  let a = saat >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const KETTEN = 4; const WELLEN = 6;
/** Kammlinie je Kette in Anteilen der Höhe */
export function kaemme(n: number, basis: number, saat: number): Float32Array[] {
  const fest = zufall(20261222); const neu = zufall(saat);
  return Array.from({ length: KETTEN }, (_, i) => {
    const k = new Float32Array(n).fill(basis + i * (1 - basis) * 0.215);
    for (let q = 1; q <= WELLEN; q += 1) {
      const phase = fest() * Math.PI * 2 + (neu() - 0.5) * 2.2; const hub = ((0.034 - i * 0.003) / q ** 1.2) * (0.75 + neu() * 0.5);
      for (let x = 0; x < n; x += 1) k[x] += Math.sin((x / n) * Math.PI * 2 * q * (0.55 + i * 0.13) + phase) * hub;
    }
    return k;
  });
}
/* Grauwerte: Kamm und Nebel im Tal. Hinten hell, vorne schwarz */
const FELS = [178, 124, 66, 20]; const NEBEL = [222, 190, 128, 20];
const HIMMEL: [number, number][] = [[0, 252], [0.13, 238], [0.4, 254], [0.72, 246], [1, 238]];
const glatt = (t: number) => t * t * (3 - 2 * t);

export function male(c: HTMLCanvasElement, { breite, hoehe, basis, saat }: Landschaft) {
  c.width = breite; c.height = hoehe; const g = c.getContext('2d'); if (!g) return;
  const bild = g.createImageData(breite, hoehe); const d = new Uint32Array(bild.data.buffer); const k = kaemme(breite, basis, saat); const z = zufall(saat + 7);
  // Wolken: weiches Rauschen aus einem groben Gitter, waagerecht gestreckt
  const gx = 7; const gy = 30; const gitter = Float32Array.from({ length: (gx + 1) * (gy + 1) }, () => z()); const korn = Float32Array.from({ length: 1021 }, () => z() - 0.5);
  const spalte = new Int32Array(breite); const anteil = new Float32Array(breite);
  for (let x = 0; x < breite; x += 1) { const u = (x / breite) * gx; spalte[x] = Math.min(gx - 1, u | 0); anteil[x] = glatt(u - spalte[x]); }
  let s = 0; let p = 0;
  for (let y = 0; y < hoehe; y += 1) {
    const v = y / hoehe; while (s < HIMMEL.length - 2 && v > HIMMEL[s + 1][0]) s += 1;
    const [v0, g0] = HIMMEL[s]; const [v1, g1] = HIMMEL[s + 1]; const grund = g0 + (g1 - g0) * glatt(Math.min(1, Math.max(0, (v - v0) / (v1 - v0))));
    const w = v * gy; const r = Math.min(gy - 1, w | 0); const f = glatt(w - r); const a = r * (gx + 1); const b = a + gx + 1; const dichte = 14 * Math.exp(-(((v - basis * 0.62) / 0.24) ** 2));
    for (let x = 0; x < breite; x += 1, p += 1) {
      let i = KETTEN - 1; while (i >= 0 && v < k[i][x]) i -= 1;
      let h: number;
      if (i < 0) { const q = spalte[x]; const t = anteil[x]; const o = gitter[a + q] * (1 - t) + gitter[a + q + 1] * t; const m = gitter[b + q] * (1 - t) + gitter[b + q + 1] * t; const wolke = o * (1 - f) + m * f; h = grund - Math.max(0, wolke - 0.45) * dichte; }
      else { const t = Math.min(1, (v - k[i][x]) / 0.12); h = FELS[i] + (NEBEL[i] - FELS[i]) * glatt(t) * 0.8; const kante = (v - k[i][x]) * hoehe; if (kante < 1) { const da = i ? FELS[i - 1] + (NEBEL[i - 1] - FELS[i - 1]) * glatt(Math.min(1, (v - k[i - 1][x]) / 0.12)) * 0.8 : grund; h = da + (h - da) * kante; } }
      h = (h + korn[(p * 7 + y * 13) % 1021] * 1.6 + 0.5) | 0; if (h > 255) h = 255;
      d[p] = 0xff000000 | (Math.min(255, h + (h < 252 ? 2 : 0)) << 16) | (h << 8) | h;
    }
  }
  g.putImageData(bild, 0, 0);
}
