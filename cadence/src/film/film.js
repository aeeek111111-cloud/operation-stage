/* Der Wochenrückblick als Film. Ein einziger Zug: Das Glasband der Woche ist das Wasser, der Orca springt über jeden Tag mit Workout, hinter ihm bleibt eine Perle liegen.
   Am Ende springt er heraus, dreht sich ein und wird zum Logo. Dieselbe Zeichnung läuft in der App und wird Bild für Bild zum Video (video.js).
   Maße in Film-Punkten: 1080 × 1920. Oben 250 und unten 300 bleiben frei, dort liegen in Stories die Knöpfe. */
import { WORT } from '../orca/wort.js';
import { GlasBand, RAND, TIEFE, auf } from '../components/stage/glasBand.js';
import { tagPlaetze } from '../lib/wochenBild.js';
import atlas from './orca-atlas.webp';
import band from '../design/glas/band.webp'; import perle from '../design/glas/welle-perle.webp'; import licht from '../design/glas/welle-perle-licht.webp'; import matt from '../design/glas/perle-matt.webp';
import { LAENGE, OrcaKoerper, RING, RING_BREITE, haltung, klemm, mix, ringWeg } from './orcaKoerper.js';

export const B = 1080; export const H = 1920;
const TINTE = '#111113'; const GRAU = '#58585E'; const NEBEL = '#96969C'; const SERIF = 'Heim, Newsreader, Georgia, serif'; const SANS = '-apple-system, "SF Pro Text", Inter, "Helvetica Neue", Arial, sans-serif';
const S0 = Math.sin(0.72257); const C0 = Math.cos(0.72257);
const weich = (a, b, v) => { const t = klemm((v - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };            // Kamera: ohne Ruck an und aus
const aus = (a, b, v) => { const t = klemm((v - a) / (b - a)); return 1 - (1 - t) ** 4; };                                   // Schrift: kommt schnell, setzt sich sanft
const zufall = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

const NAH = 4.2; const FERN = B / 393;                       // Maßstab des Glases unterwegs und am Ende
const Y_NAH = 1150; const Y_FERN = 1048;                     // Grundlinie des Bandes
const WEITE = 246; const FREI = 70;                          // Abstand der Tage unterwegs, in Punkten des Bandes
const SPRUNG = 440; const K_NAH = 0.3;                     // halbe Sprungweite in Film-Punkten, Maßstab des Orcas unterwegs
const RINGORT = [540, 394]; const K_FERN = 330 / RING_BREITE;

const lade = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
/** Tropfen aus klarem Glas */
function tropfenBild() {
  const c = document.createElement('canvas'); c.width = 96; c.height = 96; const g = c.getContext('2d'); const v = g.createRadialGradient(48, 48, 18, 48, 48, 46); v.addColorStop(0, 'rgba(210,214,222,.16)'); v.addColorStop(0.72, 'rgba(150,156,168,.3)'); v.addColorStop(0.93, 'rgba(52,54,62,.78)'); v.addColorStop(1, 'rgba(52,54,62,0)');
  g.fillStyle = v; g.beginPath(); g.arc(48, 48, 47, 0, 7); g.fill(); const w = g.createRadialGradient(33, 30, 1, 33, 30, 17); w.addColorStop(0, 'rgba(255,255,255,1)'); w.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = w; g.fillRect(0, 0, 96, 96); const u = g.createRadialGradient(61, 66, 1, 61, 66, 20); u.addColorStop(0, 'rgba(255,255,255,.75)'); u.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = u; g.fillRect(0, 0, 96, 96); return c;
}

export class Film {
  /** d = siehe daten() in src/rueckblick/rueckblick.js */
  static async neu(d, { rand = 60 } = {}) {
    const f = new Film(); f.d = d; f.sichtbar = B + 2 * rand; const bild = await lade(atlas);
    try { await Promise.all([document.fonts.load('400 180px Heim', '0123 Std.'), document.fonts.load('400 40px Inter', 'Montag'), document.fonts.load('600 40px Inter', '12')]); } catch { /* dann Georgia */ }
    f.band = new GlasBand(document.createElement('canvas'), { band, perle, licht, matt }, null); f.band.lauf.stop(); f.band.wecke = () => {}; f.band.lauf = { wake() {}, stop() {} }; f.band.ruhig = false;
    for (let i = 0; i < 200 && !f.band.bereit; i += 1) await new Promise((r) => { setTimeout(r, 15); });
    try { f.orca = new OrcaKoerper(bild, 900); } catch { f.orca = null; }
    f.tropfen = tropfenBild(); f.wort = new Path2D(WORT.pfad); f.plan(); f.anfang(); return f;
  }
  /** Das Drehbuch. Hängt nur davon ab, wie viele Tage du trainiert hast */
  plan() {
    const { tage } = this.d; const da = tage.filter((x) => x.min > 0).map((x) => x.i); const erst = da[0]; const letzt = da[da.length - 1]; let x = 0; const lauf = (i) => { let a = i; let b = i; while (a > 0 && !(tage[a - 1].min > 0)) a -= 1; while (b < 6 && !(tage[b + 1].min > 0)) b += 1; return b - a + 1; }; // viele freie Tage am Stück ziehen schnell vorbei
    this.nah = tage.map((q) => { const b = q.min > 0 ? WEITE : Math.min(FREI, 120 / lauf(q.i)); x += b; return x - b / 2; }); this.fern = tagPlaetze(tage).map((q) => 10 + q * 373); // Punkte auf dem Band
    this.da = da; const v = da.length > 5 ? 1330 : da.length > 3 ? 1210 : 1080; this.v = v; const px = (p) => p * NAH; const A = 1.75; // hier taucht er zum ersten Mal auf
    this.spr = da.map((i) => { const m = px(this.nah[i]); const h = tage[i].hoehe * 0.6 * NAH; return { i, x: m, a: m - SPRUNG, b: m + SPRUNG, h: Math.max(560, h + 330), g: 0 }; });
    // Kopf: waagerecht gleichmäßig schnell, wie bei jedem Wurf. Die Höhe macht die Schwerkraft.
    this.x0 = this.spr[0].a; this.zeitBei = (q) => A + (q - this.x0) / v; this.kopfX = (t) => this.x0 + (t - A) * v;
    const L = LAENGE * K_NAH; this.ende = this.zeitBei(this.spr[this.spr.length - 1].b) + (L * 0.45) / v;                  // der letzte Sprung ist fast ganz weg
    this.auf = [this.ende - 0.35, this.ende + 1.05];                                                                    // Kamera zieht auf
    this.salto = [this.ende + 0.32, this.ende + 2.55]; this.steht = this.salto[1]; this.dauer = this.steht + 3.4; this.poster = this.dauer - 0.4;
    this.start = px(this.nah[erst]) - 640; void letzt;
    this.tagZeit = this.spr.map((s) => this.zeitBei(s.x)); this.ereignisse = [...this.spr.flatMap((s) => [{ t: this.zeitBei(s.a), art: 'auf' }, { t: this.zeitBei(s.x), art: 'perle' }, { t: this.zeitBei(s.b), art: 'ab' }]), { t: this.salto[0] + 0.28, art: 'auf' }, { t: this.steht - 0.25, art: 'logo' }].sort((p, q) => p.t - q.t);
    // Weg des Kopfes durch alle Sprünge, dazwischen unter Wasser
    const st = []; const n = this.spr.length; this.hoch = (X) => {
      for (let j = 0; j < n; j += 1) { const s = this.spr[j]; if (X >= s.a && X <= s.b) { const u = (X - s.x) / SPRUNG; return s.h * (1 - u * u); } }
      let a = -Infinity; let sa = 0; let b = Infinity; let sb = 0; this.spr.forEach((s) => { const g = (2 * s.h) / SPRUNG; if (s.b < X && s.b > a) { a = s.b; sa = g; } if (s.a > X && s.a < b) { b = s.a; sb = g; } });
      const tief = (u, g, l) => -g * u * Math.exp(-u / l) - 90 * klemm(u / 60); if (a === -Infinity) return tief(b - X, sb, 120); if (b === Infinity) return tief(X - a, sa, 120);
      const g = b - a; const u = (X - a) / g; return -(sa * (1 - u) + sb * u) * g * u * (1 - u) - 60 * Math.sin(Math.PI * u);
    };
    const von = this.x0 - 1500; const bis = this.spr[n - 1].b + 1400; let l = 0; let y0 = this.hoch(von); for (let X = von; X <= bis; X += 6) { const y = this.hoch(X); if (X > von) l += Math.hypot(6, y - y0); y0 = y; st.push([X, y, l]); } this.st = st; this.von = von;
    // Salto: von der Fluke des Logos rückwärts eine Runde, dann senkrecht ins Wasser
    this.ring = ringWeg([[420, 1 / 362, 1 / 400], [1050, 1 / 400, 1 / 520], [560, 1 / 520, 1 / 2600], [6000, 1 / 9000, 1 / 9000]]);
  }
  wegBei(l) { const { st } = this; let a = 0; let b = st.length - 1; if (l <= 0) return [st[0][0], st[0][1]]; while (b - a > 1) { const m = (a + b) >> 1; if (st[m][2] < l) a = m; else b = m; } const u = klemm((l - st[a][2]) / (st[b][2] - st[a][2] || 1)); return [mix(st[a][0], st[b][0], u), mix(st[a][1], st[b][1], u)]; }
  strecke(X) { const f = klemm((X - this.von) / 6, 0, this.st.length - 1.001); const i = Math.floor(f); return mix(this.st[i][2], this.st[i + 1][2], f - i); }

  anfang() {
    this.t = 0; const b = this.band; const { tage } = this.d; b.p = []; b.W = 393; b.k = 1; b.H = 216; b.dpr = NAH; b.breit = this.sichtbar / FERN; b.fein = 0.72; b.wahl = -1; b.c.width = Math.round((b.breit + 2 * RAND) * NAH); b.c.height = Math.round(b.H * NAH); b.zeit = 0; b.saite.u.fill(0); b.saite.v.fill(0);
    b.daten(tage.map((x) => ({ ...x, min: 0, hoehe: 0, heute: false })), tagPlaetze(tage), false); b.gross = 17.2; b.setze = () => {}; b.y0 = 216 - 62; b.m = 0.36; b.licht.set(0);
    b.p.forEach((q) => { q.h.set(0); q.r.set(0); q.min = 0; q.wart = 0; }); this.kam = this.start; this.perlen = []; this.tr = []; this.spritz = new Set(); this.lagen(0); b.m = (S0 * Math.sin(0.32812)) / Math.cos(0.32812);
  }
  /** Kamera und Band für den Zeitpunkt t */
  lagen(t) {
    const b = this.band; const z = weich(this.auf[0], this.auf[1], t); this.z = z; this.s = Math.exp(mix(Math.log(NAH), Math.log(FERN), z)); this.yB = mix(Y_NAH, Y_FERN, z); this.camP = mix(this.kam / NAH, 196.5, z);  // Punkt des Bandes in der Bildmitte
    b.p.forEach((q, i) => { q.P = mix(this.nah[i], this.fern[i], z); q.X = (q.P + 0.5 * TIEFE * S0) / C0; }); b.W = mix(this.nah[6] + 200, 393, z); b.schub = this.camP - this.sichtbar / 2 / this.s;
    // beim ersten Mal zieht sich das Band von links ins Bild
    const e = aus(0.15, 1.75, t); b.sicht = Math.max(0.02, mix(0, this.sichtbar / this.s + 2 * RAND, e) / (b.breit + 2 * RAND)) + (t > 1.75 ? 1 : 0); this.p = 0;
  }
  /** Oberfläche des Bandes (Mitte) an der Film-Stelle x, in Film-Punkten */
  wasser(x) { const b = this.band; const f = b.f; if (!f) return this.yB; const u = ((x - 540) / this.s + this.camP + 0.5 * TIEFE * S0) / C0; return this.yB + (auf(u, TIEFE / 2, f.hoch(u) + 4)[1]) * this.s; }
  platsch(X, art, t) {
    const n = art === 'gross' ? 20 : 11; const kraft = art === 'gross' ? 1.35 : 1; const p = this.kopfPlatz(X); const b = this.band; const u = klemm(((X + 0.5 * TIEFE * S0) / C0 + RAND / C0) / ((b.W + 2 * RAND + TIEFE * S0) / C0)); b.saite.stoss(u, (art === 'ab' ? -210 : 170) * kraft, 0.02); void p;
    for (let i = 0; i < n; i += 1) { const w = (zufall(i + t * 13) - 0.5) * 1.5 + (art === 'ab' ? 0.28 : 0.1); const v = (330 + 560 * zufall(i * 3 + t * 7)) * kraft; this.tr.push({ X: X + (zufall(i + 5) - 0.5) * 16, y: 0, vx: (Math.sin(w) * v) / this.s, vy: Math.cos(w) * v, r: 4 + 15 * zufall(i * 7 + t) ** 2.2, t }); }
  }
  kopfPlatz(X) { return X; }
  /** Physik bis zum Zeitpunkt t rechnen, in festen Schritten. Darum sieht jeder Durchlauf gleich aus, auch im Video. */
  setze(t) {
    if (t < this.t - 0.02) this.anfang(); const dt = 1 / 120; const b = this.band; const { tage } = this.d;
    while (this.t < t) {
      const a = this.t; this.t += dt; const j = this.t; const ziel = klemm(this.kopfX(j) + 215, this.start, this.spr[this.spr.length - 1].x + 330); this.kam += (ziel - this.kam) * (1 - Math.exp(-dt * 5.2)); this.lagen(j); const f = mix(0.6, 0.66, this.z);
      this.spr.forEach((s, k) => { const q = b.p[s.i]; const da = this.tagZeit[k]; if (j > da - 0.62) q.h.to(tage[s.i].hoehe * f); if (a < da && j >= da) { q.min = tage[s.i].min; q.r.to(1); this.perlen.push({ i: s.i, t: j }); }
        for (const [X, art] of [[s.a, 'auf'], [s.b, 'ab']]) { const zt = this.zeitBei(X); if (a < zt && j >= zt) this.platsch(X / NAH, art, zt); } });
      const g = this.salto[0] + 0.3; if (a < g && j >= g && this.orca) { const X = this.saltoX(); this.platsch((X - 540) / this.s + this.camP, 'gross', g); }
      b.schritt2(dt); this.tr = this.tr.filter((q) => { q.X += q.vx * dt; q.vy -= 1750 * dt; q.y += q.vy * dt; if (q.y < 0 && q.vy < 0) { b.saite.stoss(klemm(((q.X + 14) / C0 + 61) / ((b.W + 2 * RAND + 28) / C0)), -q.r * 1.6, 0.012); return false; } return j - q.t < 3; });
    }
  }
  saltoX() { const p = this.ring(-2600); return RINGORT[0] + (p[0] - RING[0]) * K_FERN; }

  /* ── Malen ── */
  text(g, s, x, y, gr, { farbe = TINTE, serif = false, dick = 400, a = 1, platz = 'center', breite = 900 } = {}) { if (a <= 0.003) return; g.globalAlpha = a; g.textAlign = platz; g.fillStyle = farbe; const f = (n) => `${dick} ${n}px ${serif ? SERIF : SANS}`; g.font = f(gr); const w = g.measureText(s).width; if (w > breite) g.font = f((gr * breite) / w); g.fillText(s, x, y); g.globalAlpha = 1; }
  /** „3 Std. 40“: Ziffern groß und gleich breit, damit beim Zählen nichts zittert. Einheiten klein daneben */
  zeit(g, min, x, y, gr, a) {
    const { h, m } = this.d.einheit; const M = Math.round(min); const st = Math.floor(M / 60); const teile = st ? [[String(st), h], [String(M % 60).padStart(2, '0'), m]] : [[String(M), m]]; const klein = gr * 0.36; const F = `400 ${gr}px ${SERIF}`; const f = `400 ${klein}px ${SERIF}`; g.textAlign = 'left'; g.font = F; const z = g.measureText('0').width * 0.985; g.font = f; let b = 0; const l = teile.map(([n, u]) => { const w = n.length * z; const e = g.measureText(u).width; b += w + gr * 0.075 + e; return [n, u, w, e]; }); b += (teile.length - 1) * gr * 0.17;
    let q = x - b / 2; g.globalAlpha = a; l.forEach(([n, u, w, e]) => { g.font = F; g.fillStyle = TINTE; for (const k of n) { g.fillText(k, q + (z - g.measureText(k).width) / 2, y); q += z; } g.font = f; g.fillStyle = GRAU; g.fillText(u, q + gr * 0.075, y); q += gr * 0.075 + e + gr * 0.17; void w; }); g.globalAlpha = 1;
  }
  /** Schrift steigt aus dem Wasser: unten abgeschnitten, bis sie ganz da ist */
  steigt(g, y, e, hoch, male) { if (e <= 0) return; g.save(); g.beginPath(); g.rect(-900, y - hoch, B + 1800, hoch * 1.32); g.clip(); g.translate(0, (1 - e) * hoch * 1.25); male(); g.restore(); }
  ueber(g, malen) { const r = this.sichtbar / 2 - B / 2 + 40; g.save(); g.beginPath(); g.moveTo(-r, -500); for (let x = -r; x <= B + r; x += 10) g.lineTo(x, this.wasser(x)); g.lineTo(B + r, -500); g.closePath(); g.clip(); malen(); g.restore(); }
  orcaMalen(g, P, k, o) { // P in Orca-Einheiten, Lage in Film-Punkten über (ox, oy)
    let a = Infinity; let b = -Infinity; let c = Infinity; let d = -Infinity; P.forEach((p) => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); const m = [(a + b) / 2, (c + d) / 2]; const px = this.orca.px; this.orca.male(P, k, m, o); g.drawImage(this.orca.c, o.x + m[0] * k - px / 2, o.y + m[1] * k - px / 2);
  }
  zeichne(g, { grund = true, rand = 0 } = {}) {
    const { t, d, band: b, s, z } = this; if (grund) { const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, '#FFFFFF'); v.addColorStop(0.5, '#FBFBFC'); v.addColorStop(1, '#F3F3F6'); g.fillStyle = v; g.fillRect(-rand, -400, B + 2 * rand, H + 800); }
    g.textBaseline = 'alphabetic'; g.imageSmoothingQuality = 'high'; b.male();
    // Titel in der Welt: steht am Anfang still, dann zieht die Kamera an ihm vorbei
    const tx = 540 + (this.start - this.kam); const weg = 1 - weich(this.auf[0], this.auf[0] + 0.3, t);
    if (tx > -900 && z < 1) { this.steigt(g, 830, aus(0.55, 1.6, t) * 1, 190, () => { this.text(g, d.titel, tx, 830, 160, { serif: true, breite: 960, a: weg }); }); this.text(g, d.wann, tx, 916, 44, { farbe: GRAU, a: aus(1.0, 1.9, t) * weg }); }
    // Schilder der Tage im Schlussbild
    const L = aus(this.auf[1] - 0.25, this.auf[1] + 0.7, t); if (L > 0) b.p.forEach((q, i) => { const x = 540 + (this.fern[i] - this.camP) * s; this.text(g, d.tage[i].kurz, x, Y_FERN + 104, 32, { farbe: d.tage[i].min > 0 ? TINTE : NEBEL, dick: d.tage[i].min > 0 ? 600 : 400, a: L }); });
    g.drawImage(b.c, 540 + (b.schub - RAND - this.camP) * s, this.yB - b.y0 * s, (b.breit + 2 * RAND) * s, b.H * s);
    // Orca
    if (this.orca && t < this.ende + 0.25) this.ueber(g, () => {
      const X = this.kopfX(t); const l = this.strecke(X); const k = K_NAH; const P = haltung((S) => { const p = this.wegBei(l + (S - 0) * k); return [p[0] / k, -p[1] / k]; }, 0, 0.2, t * 7.5); const y = this.grundBei(X);
      this.orcaMalen(g, P, k, { x: 540 - this.kam * (s / NAH), y, flosse: 0.2 * Math.sin(t * 6) + 0.08 });
    });
    if (this.orca && t > this.salto[0]) {
      const x = klemm((t - this.salto[0]) / (this.salto[1] - this.salto[0])); const e = 1 - (1 - x) ** 2.15; const st = 6300; const h = LAENGE - st * (1 - e); const ruhe = weich(0.72, 1, x); const P = haltung(this.ring, h, mix(0.42, 0.035, ruhe), h * 0.0041 + t * 1.5); const at = t - this.steht; const gl = klemm((at + 0.15) / 1.15);
      const malen = () => this.orcaMalen(g, P, K_FERN, { x: RINGORT[0] - RING[0] * K_FERN, y: RINGORT[1] - RING[1] * K_FERN, flosse: mix(0.26, 0.045, ruhe) * Math.sin(t * mix(5, 1.5, ruhe)) + 0.1 * (1 - ruhe), glanz: gl > 0 && gl < 1 ? mix(120, 1500, gl * gl * (3 - 2 * gl)) : -9999 });
      if (x < 0.8) this.ueber(g, malen); else malen();
    }
    // Tropfen
    this.tr.forEach((q) => { const x = 540 + (q.X - this.camP) * s; if (x < -400 || x > B + 400) return; const y = this.wasser(x) - q.y; const r = q.r * klemm((t - q.t) * 14 + 0.3); g.globalAlpha = klemm((3 - (t - q.t)) * 3); g.drawImage(this.tropfen, x - r, y - r, 2 * r, 2 * r); }); g.globalAlpha = 1;
    this.zahlen(g);
  }
  grundBei() { return this.yB + 4; }
  zahlen(g) {
    const { t, d, z } = this; const { spr, tagZeit } = this; let sum = 0; let akt = -1; spr.forEach((q, k) => { sum += d.tage[q.i].min * aus(tagZeit[k] - 0.05, tagZeit[k] + 0.75, t); if (t > tagZeit[k] - 0.18) akt = k; }); const e = aus(tagZeit[0] - 0.25, tagZeit[0] + 0.6, t);
    if (e > 0) this.steigt(g, mix(1452, 1336, z), e, 200, () => this.zeit(g, sum, 540, mix(1452, 1336, z), mix(210, 192, z), 1));
    if (akt >= 0 && z < 0.4) { const q = d.tage[spr[akt].i]; const w = aus(tagZeit[akt] + (akt ? -0.12 : 0.12), tagZeit[akt] + (akt ? 0.35 : 0.6), t) * (1 - weich(this.auf[0], this.auf[0] + 0.35, t)); this.text(g, q.name, 540, 1546 + (1 - w) * 14, 46, { a: w, dick: 600 }); this.text(g, q.text, 540, 1606 + (1 - w) * 14, 42, { farbe: GRAU, a: w }); }
    // Schlussbild
    const p = this.auf[1]; this.text(g, d.satz, 540, 1402 + (1 - aus(p, p + 0.8, t)) * 18, 42, { farbe: GRAU, a: aus(p, p + 0.8, t), breite: 880 });
    const n = d.werte.length; const br = 840 / Math.max(1, n); d.werte.forEach(([k, v], i) => { const a = aus(p + 0.25 + i * 0.14, p + 1.05 + i * 0.14, t); const x = 540 - 420 + br * (i + 0.5); this.text(g, v, x, 1506 + (1 - a) * 20, 62, { serif: true, a, breite: br - 30 }); this.text(g, k, x, 1550 + (1 - a) * 20, 30, { farbe: GRAU, a, breite: br - 24 }); if (i) { g.globalAlpha = 0.12 * a; g.fillStyle = TINTE; g.fillRect(x - br / 2 - 1, 1462, 2, 88); g.globalAlpha = 1; } });
    const w = aus(this.steht - 0.5, this.steht + 0.6, t); if (w > 0) { const [x0, y0, wb] = WORT.kasten; const k = 236 / wb; this.text(g, d.titel, 540, 626, 62, { serif: true, a: w }); g.save(); g.globalAlpha = w; g.translate(540 - (x0 + wb / 2) * k, 1650); g.scale(k, k); g.fillStyle = TINTE; g.strokeStyle = TINTE; g.lineWidth = 8; void y0; g.fill(this.wort); g.stroke(this.wort); g.restore(); this.text(g, d.wann, 540, 672, 32, { farbe: GRAU, a: w }); }
  }
  weg() { this.band.weg(); if (this.orca) this.orca.weg(); }
}
