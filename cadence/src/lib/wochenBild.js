/* Deine Woche von Montag bis Sonntag, für alle Sportarten. Eine Zählung für alles: Kopfzeile, Glasband, Tages-Kopf und Zahlen-Seite lesen dieselbe Liste.
   Reine Rechnung ohne Oberfläche (tests/stage.test.ts). */
const zahl = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const rund = (v) => Math.round(v * 10) / 10;

/** Montag 0 Uhr der Woche, in der jetzt liegt. plus = Wochen weiter. Rechnet über Kalendertage, damit die Zeitumstellung nichts verschiebt. */
export function montag(jetzt = Date.now(), plus = 0) { const d = new Date(jetzt); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + plus * 7).getTime(); }

/** Alle echten Workouts: erst die mit Auswertung, dann belegte Stunden ohne Auswertung (anderes Gerät). Überschneidungen zählen einmal. */
export function alleEinheiten(data) {
  const l = ((data && data.activities) || []).filter((a) => a && zahl(a.start) > 0 && zahl(a.min) >= 1).map((a) => ({ id: String(a.id), start: a.start, min: Math.min(1440, zahl(a.min)), sport: a.sport || 'other', act: a }));
  ((data && data.stunden) || []).forEach((h) => {
    const min = Math.min(1440, zahl(h && (h.min ?? h.minuten))); const start = zahl(h && h.start); if (!h || !h.ende || start <= 0 || min < 1) return;
    const doppelt = l.some((x) => { const t = Math.min(start + min * 60000, x.start + x.min * 60000) - Math.max(start, x.start); return t > 0.5 * 60000 * Math.min(min, x.min) || Math.abs(x.start - start) < 90000; });
    if (!doppelt) l.push({ id: `h_${h.id || start}`, start, min, sport: h.sport || 'other', act: { id: `h_${h.id || start}`, sport: h.sport || 'other', start, min, km: 0, source: 'gps' } });
  });
  return l.sort((a, b) => a.start - b.start);
}
/** Höhe des Bergs in Punkten: Dauer mal Anstrengung, oben abflachend. Auch eine Minute hebt das Band ein wenig. */
export const bergHoehe = (last) => { if (!(last > 0)) return 0; const u = 1.06 * last; return 10 + u / (1 + (u / 115) ** 4) ** 0.25; };
const nachZeit = (l, k) => { const m = new Map(); l.forEach((x) => m.set(x[k], (m.get(x[k]) || 0) + x.min)); return [...m.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]); };
const mittel = (l) => { const x = l.filter((v) => v > 0); return x.length ? rund(x.reduce((a, b) => a + b, 0) / x.length) : 0; };

/** note(act) und kcal(act) kommen von außen. woche = 0 ist die laufende. */
export function wochenBild(data, { jetzt = Date.now(), woche = 0, note = () => 0, kcal = () => 0 } = {}) {
  const von = montag(jetzt, woche); const bis = montag(jetzt, woche + 1); const heute0 = new Date(jetzt); heute0.setHours(0, 0, 0, 0);
  const alle = alleEinheiten(data).filter((x) => x.start >= von && x.start < bis && x.start <= jetzt + 60000).map((x) => ({ ...x, note: note(x.act), kcal: Math.round(kcal(x.act)), rpe: (x.act.tele && x.act.tele.rpe) || null, km: zahl(x.act.km) }));
  const tage = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(von); const ab = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime(); const zu = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime();
    const l = alle.filter((x) => x.start >= ab && x.start < zu); const last = l.reduce((s, x) => s + (x.min * (x.rpe || 5.5)) / 6, 0);
    return { i, ab, heute: ab === heute0.getTime(), zukunft: ab > heute0.getTime(), einheiten: l, min: l.reduce((s, x) => s + x.min, 0), kcal: l.reduce((s, x) => s + x.kcal, 0), note: mittel(l.map((x) => x.note)), sport: nachZeit(l, 'sport')[0] || null, hoehe: bergHoehe(last) };
  });
  const min = alle.reduce((s, x) => s + x.min, 0); const arten = nachZeit(alle, 'sport');
  return { von, bis, tage, heute: tage.findIndex((t) => t.heute), einheiten: alle, n: alle.length, min, kcal: alle.reduce((s, x) => s + x.kcal, 0), arten, note: mittel(alle.map((x) => x.note)), konstanz: tage.filter((t) => t.min >= 5).length };
}
/** Wer noch nie trainiert hat, sieht statt einer leeren Seite eine Beispielwoche mit den eigenen Sportarten. Sie wird nirgends gespeichert oder gezählt. */
export function beispielWoche(sports = [], jetzt = Date.now()) {
  const von = new Date(montag(jetzt)); const am = (i, h) => new Date(von.getFullYear(), von.getMonth(), von.getDate() + i, h).getTime(); const a = sports[0] || 'run'; const b = sports[1] || (a === 'strength' ? 'run' : 'strength'); const heute = (new Date(jetzt).getDay() + 6) % 7;
  const bild = wochenBild({ activities: [[0, a, 40, 5], [2, b, 55, 7], [5, a, 65, 6]].map(([i, sport, min, rpe]) => ({ id: `b${i}`, sport, min, start: am(i, 18), tele: { rpe } })) }, { jetzt: montag(jetzt, 1) - 1000 });
  return { ...bild, heute, tage: bild.tage.map((t) => ({ ...t, heute: t.i === heute, zukunft: t.i > heute })), beispiel: true };
}
/** Anteile als ganze Prozent, die zusammen immer genau 100 ergeben: Der größte Rest wird zuerst aufgerundet */
export function ganzeProzent(l) {
  const u = l.map((x) => Math.floor(x * 100 + 1e-9)); let fehlt = 100 - u.reduce((a, b) => a + b, 0);
  l.map((x, i) => [x * 100 - u[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (fehlt > 0) { u[i] += 1; fehlt -= 1; } }); return u;
}
/** Aufschlüsselung nach Sportart: Zeit, Anteil, Kalorien, Schnitte und das, was zur Sportart passt */
export function nachSport(einheiten) {
  const ges = einheiten.reduce((s, x) => s + x.min, 0) || 1;
  const zeilen = nachZeit(einheiten, 'sport').map((sport) => {
    const l = einheiten.filter((x) => x.sport === sport); const min = l.reduce((s, x) => s + x.min, 0); const km = l.reduce((s, x) => s + x.km, 0); const mitKm = l.filter((x) => x.km >= 0.3); const kmMin = mitKm.reduce((s, x) => s + ((x.act.tele && x.act.tele.aktiv) || x.min * 60) / 60, 0); const kmS = mitKm.reduce((s, x) => s + x.km, 0);
    return { sport, n: l.length, min, anteil: min / ges, kcal: l.reduce((s, x) => s + x.kcal, 0), rpe: mittel(l.map((x) => x.rpe)), note: mittel(l.map((x) => x.note)), km: rund(km), pace: kmS > 0 ? Math.round((kmMin * 60) / kmS) : null, saetze: l.reduce((s, x) => s + zahl(x.act.tele && x.act.tele.saetze), 0) };
  });
  const p = ganzeProzent(zeilen.map((z) => z.anteil)); return zeilen.map((z, i) => ({ ...z, prozent: p[i] }));
}
/** Runs von Tagen ohne Workout zusammenfassen: [{ von, bis }], damit „Do–So“ statt vier Namen dasteht. Heute bleibt für sich. */
export function luecken(tage) { const l = []; tage.forEach((t) => { if (t.min > 0) return; const z = l[l.length - 1]; if (z && z.bis === t.i - 1 && !t.heute && !tage[z.bis].heute) z.bis = t.i; else l.push({ von: t.i, bis: t.i }); }); return l; }
/** Wo die Tage auf dem Band sitzen (0 bis 1). Trainierte Tage bekommen Platz, freie Tage rücken zusammen, wie im Vorbild. */
export function tagPlaetze(tage) {
  const w = tage.map((t) => (t.min > 0 ? 1 : t.heute ? 0.72 : t.zukunft ? 0.28 : 0.5)); const s = w.reduce((a, b) => a + b, 0); let x = 0; return w.map((g) => { const m = x + g / 2; x += g; return m / s; });
}

/* ── Welche Ansicht zuerst? ───────────────────────────────────────────── */
export const ANSICHTEN = ['pact', 'rivale', 'woche'];
/** wahl = { reihe, aus } aus dem Speicher oder null. Ohne eigene Wahl: laufender Pact, dann Rivale, dann Woche. „Tag & Woche“ ist immer da. */
export function ordneBuehne({ pact = false, rivale = false, rivaleDa = true, wahl = null } = {}) {
  const gibt = (a) => a !== 'rivale' || rivaleDa;
  if (wahl && Array.isArray(wahl.reihe)) {
    const reihe = [...new Set([...wahl.reihe, ...ANSICHTEN])].filter((a) => ANSICHTEN.includes(a)); const aus = (Array.isArray(wahl.aus) ? wahl.aus : []).filter((a) => a !== 'woche');
    return { reihe: reihe.filter((a) => gibt(a) && !aus.includes(a)), alle: reihe.filter(gibt), aus, eigen: true };
  }
  const erst = pact ? 'pact' : rivale ? 'rivale' : 'woche'; const reihe = [erst, ...ANSICHTEN.filter((a) => a !== erst)].filter(gibt); return { reihe, alle: reihe, aus: [], eigen: false };
}
const KEY = 'cadence.v2.buehne';
export const buehne = {
  lies() { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); return x && Array.isArray(x.reihe) ? x : null; } catch { return null; } },
  merke(reihe, aus) { try { localStorage.setItem(KEY, JSON.stringify({ reihe, aus })); } catch { /* privater Modus */ } },
  /** Was beim letzten Mal vorn war, damit beim Öffnen nichts springt, bevor der Server antwortet */
  zuletzt() { try { return localStorage.getItem(`${KEY}.start`) || ''; } catch { return ''; } }, merkeStart(a) { try { localStorage.setItem(`${KEY}.start`, a); } catch { /* privater Modus */ } },
};
