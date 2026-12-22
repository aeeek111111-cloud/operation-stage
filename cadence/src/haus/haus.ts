/* Das Haus: 168 Fenster, eins für jede Stunde der Woche. Fenster 0 = Montag 0 Uhr, 167 = Sonntag 23 Uhr. */
export const TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const TAGE_KURZ = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const PLAETZE = 12;

export const tagVon = (w: number) => Math.floor(w / 24);
export const stundeVon = (w: number) => w % 24;
export const fensterText = (w: number) => `${TAGE[tagVon(w)]}, ${stundeVon(w)} Uhr`;
export const fensterVon = (ms: number) => { const d = new Date(ms); return ((d.getDay() + 6) % 7) * 24 + d.getHours(); };
/** Nächster Beginn dieses Fensters. Läuft es gerade, dann in einer Woche. */
export function naechsterBeginn(w: number, jetzt = Date.now()): number {
  const d = new Date(jetzt); const vor = (tagVon(w) - ((d.getDay() + 6) % 7) + 7) % 7;
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + vor, stundeVon(w), 0, 0, 0);
  if (x.getTime() < jetzt + 5 * 60000) x.setDate(x.getDate() + 7);
  return x.getTime();
}
/** „Di & Do · 19:00“, „Mo–Fr 6:30“, „Täglich · 07:00“ → Fenster. Ohne Tag und Uhrzeit oder mit Datum: nichts erfinden. */
export function clubFenster(plan: string): number[] {
  const p = String(plan || ''); const zeit = p.match(/(?:^|[^\d.])([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d|\.)/); if (!zeit || /\d{4}|\d\.\s*[–-]/.test(p)) return [];
  const tage = new Set<number>(); const nr = (s: string) => TAGE_KURZ.findIndex((k) => k.toLowerCase() === s.slice(0, 2).toLowerCase()); const T = '(Mo(?:ntags?)?|Di(?:enstags?)?|Mi(?:ttwochs?)?|Do(?:nnerstags?)?|Fr(?:eitags?)?|Sa(?:mstags?)?|So(?:nntags?)?)';
  if (/täglich/i.test(p)) TAGE.forEach((_, i) => tage.add(i));
  let rest = p.replace(new RegExp(`\\b${T}\\s*(?:–|-|bis)\\s*${T}\\b`, 'g'), (_, a: string, b: string) => { for (let i = nr(a), k = 0; k < 7; i = (i + 1) % 7, k += 1) { tage.add(i); if (i === nr(b)) break; } return ' '; });
  rest = rest.replace(new RegExp(`\\b${T}\\b`, 'g'), (_, a: string) => { tage.add(nr(a)); return ' '; });
  return [...tage].sort((a, b) => a - b).map((t) => t * 24 + Number(zeit[1]));
}

interface Meins { win: number; n: number; genau: number; wochen: boolean[]; platz: boolean }
interface Name { name: string; gruender: boolean; platz: boolean }
interface Haus { bereit: boolean; fehlt: boolean; eigen: boolean; name: string; stadt: string; aktiv: number; ab: number; jetzt: number; licht: number[]; frauen: number[] | null; plaetze: Record<number, number>; gruender: Record<number, number>; namen: Record<number, Name[]>; meine: Meins[]; neu: { art: 'platz' | 'gruender'; win: number; at: number } | null }
type Roh = Record<string, unknown> | null | undefined;
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0); const s = (v: unknown, k = 60) => (typeof v === 'string' ? v.slice(0, k) : '');
const lichter = (v: unknown): number[] | null => (Array.isArray(v) && v.length === 168 ? v.map((x) => Math.max(0, Math.min(4, n(x)))) : null);
const zahlen = (v: unknown): Record<number, number> => Object.fromEntries(Object.entries((v as Record<string, unknown>) || {}).map(([k, x]) => [Number(k), n(x)]));
export const LEER: Haus = { bereit: false, fehlt: false, eigen: false, name: 'Deutschland', stadt: '', aktiv: 0, ab: 30, jetzt: 0, licht: Array(168).fill(0), frauen: null, plaetze: {}, gruender: {}, namen: {}, meine: [], neu: null };

export function hausAus(r: Roh): Haus {
  return {
    bereit: true, fehlt: false, eigen: r?.eigen === true, name: s(r?.name) || 'Deutschland', stadt: s(r?.stadt), aktiv: n(r?.aktiv), ab: n(r?.ab) || 30, jetzt: n(r?.jetzt),
    licht: lichter(r?.licht) || LEER.licht, frauen: lichter(r?.frauen), plaetze: zahlen(r?.plaetze), gruender: zahlen(r?.gruender),
    namen: Object.fromEntries(Object.entries((r?.namen as Record<string, unknown>) || {}).map(([k, l]) => [Number(k), (Array.isArray(l) ? l : []).map((x) => ({ name: s(x?.name, 24) || 'Jemand', gruender: x?.gruender === true, platz: x?.platz === true }))])),
    meine: (Array.isArray(r?.meine) ? r.meine : []).map((x) => ({ win: n(x?.win), n: n(x?.n), genau: n(x?.genau), wochen: (Array.isArray(x?.wochen) ? x.wochen : []).map((y: unknown) => y === true), platz: x?.platz === true })), neu: null,
  };
}
/** Was wir dir als „deine Fenster“ zeigen: Stammplätze zuerst, dann worauf du gerade zusteuerst. Nachbarfenster desselben Trainings zählen nicht doppelt. */
export function deineFenster(h: Haus, hoechstens = 6): Meins[] {
  const out: Meins[] = []; const nah = (a: number, b: number) => [0, 1, 167].includes((a - b + 168) % 168);
  [...h.meine].filter((x) => x.genau > 0).sort((a, b) => Number(b.platz) - Number(a.platz) || b.n - a.n || b.genau - a.genau || a.win - b.win).forEach((x) => { if (x.platz || !out.some((y) => nah(x.win, y.win))) out.push(x); });
  return out.slice(0, hoechstens);
}
/** Ein Satz über das gewählte Fenster. Sagt, was wahr ist, und was als Nächstes möglich ist. */
export function fensterSatz(h: Haus, w: number): string {
  const m = h.meine.find((x) => x.win === w); const g = h.gruender[w] || 0; const voll = (h.plaetze[w] || 0) >= PLAETZE; const name = (h.namen[w] || []).find((x) => x.gruender)?.name;
  if (m?.platz) return g === 2 ? 'Dein Stammplatz. Und du hast dieses Fenster zuerst angemacht.' : 'Hier gehört dir ein Stammplatz.';
  if (m && m.n > 0 && !voll) { const fehlt = Math.max(1, 4 - m.n); return `${m.n} von 5 Wochen. Noch ${fehlt === 1 ? 'eine' : fehlt}, dann gehört dir hier ein Platz.`; }
  if (voll) return 'Alle Plätze sind vergeben. Wer nicht mehr kommt, macht Platz.';
  if (!g) return 'Hier war noch nie Licht. Wer es zuerst anmacht, bleibt für immer Gründer.';
  return `${g === 2 ? 'Du hast dieses Fenster zuerst angemacht.' : name ? `${name} hat dieses Fenster zuerst angemacht.` : 'Dieses Fenster ist gegründet.'} In 4 von 5 Wochen hier, und ein Platz gehört dir.`;
}
/** Dein eigenes Licht brennt sofort, auch wenn der Server die Lichter der anderen nur alle zehn Minuten zählt. */
export function mitDeinen(licht: number[], starts: number[], jetzt = Date.now()): number[] {
  const out = [...licht]; starts.forEach((s) => { const alt = jetzt - s; const w = fensterVon(s); if (alt >= 0 && alt < 7 * 86400000) out[w] = Math.max(out[w], 2); else if (alt < 28 * 86400000) out[w] = Math.max(out[w], 1); }); return out;
}
export const stadtFehlt = (h: Haus) => Math.max(1, h.ab - h.aktiv);
