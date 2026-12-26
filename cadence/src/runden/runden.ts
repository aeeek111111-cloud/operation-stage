/* Runden: Form der Daten und Texte. Wer dabei ist, ob sie steht und wer wen wiedersehen will, entscheidet der Server. */
import { loc } from '../lib/i18n.js';
import { WDL, appUrl, dayDiff, pad2, tagMonat, mitTag } from '../core/basis.jsx';

type Roh = Record<string, unknown> | null | undefined;
export type Art = 'friend' | 'partner' | 'date';
export interface Platz { id: string; ich: boolean; gast: boolean; uid: string | null; name: string; foto: string; fest: boolean; min: number; kept: number; von: number; buergen: number; mit: string; wahl: Art | null; treffer: Art | null }
export interface Runde { id: string; event: boolean; ganz: boolean; sport: string; title: string; start: number; dur: number; stadt: string; frauen: boolean; n: number; frei: number; level: number | null; stand: 'offen' | 'steht' | 'aus' | 'vorbei'; dabei: boolean; fest: boolean; fragen: boolean; ort: string; ortVonMir: boolean; code: string; leute: Platz[] }

const z = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0); const s = (v: unknown, k = 80) => (typeof v === 'string' ? v.slice(0, k) : ''); const l = (v: unknown): Roh[] => (Array.isArray(v) ? v : []);
const art = (v: unknown): Art | null => (v === 'friend' || v === 'partner' || v === 'date' ? v : null);
const platzAus = (r: Roh): Platz => ({ id: s(r?.id), ich: r?.ich === true, gast: r?.gast === true, uid: s(r?.uid) || null, name: s(r?.name, 24) || 'Jemand', foto: /^https:/.test(s(r?.foto, 500)) ? s(r?.foto, 500) : '', fest: r?.fest === true, min: z(r?.minutes), kept: z((r?.word as Roh)?.kept), von: z((r?.word as Roh)?.of), buergen: z(r?.buergen), mit: s(r?.von, 24), wahl: art(r?.wahl), treffer: art(r?.treffer) });
export const rundeAus = (r: Roh): Runde => ({
  // Runden zu einem Event erkennt man am Slot: ev = nur der Tag steht fest, et = mit Uhrzeit
  id: s(r?.id), event: /^e[vt][0-9a-f]{22}$/.test(s(r?.slot, 24)), ganz: /^ev[0-9a-f]{22}$/.test(s(r?.slot, 24)), sport: s(r?.sport, 24), title: s(r?.title), start: Date.parse(s(r?.starts_at)), dur: z(r?.dur) || 60, stadt: s(r?.stadt), frauen: r?.frauen === true, n: z(r?.n), frei: z(r?.frei), level: r?.level == null ? null : z(r?.level),
  stand: (['steht', 'aus', 'vorbei'].includes(s(r?.stand)) ? s(r?.stand) : 'offen') as Runde['stand'], dabei: r?.dabei === true, fest: r?.fest === true, fragen: r?.fragen === true, ort: s(r?.ort), ortVonMir: r?.ort_von_mir === true, code: s(r?.code, 12), leute: l(r?.leute).map(platzAus),
});
export interface GastRunde { ganz: boolean; title: string; sport: string; start: number; dur: number; stadt: string; von: string; n: number; frauen: boolean; dabei: boolean; name: string; ort: string; fest: boolean; fragen: boolean; frei: boolean }
export const gastAus = (r: Roh): GastRunde => ({ ganz: /^ev[0-9a-f]{22}$/.test(s(r?.slot, 24)), title: s(r?.title), sport: s(r?.sport, 24), start: Date.parse(s(r?.starts_at)), dur: z(r?.dur) || 60, stadt: s(r?.stadt), von: s(r?.von, 24), n: z(r?.n), frauen: r?.frauen === true, dabei: r?.dabei === true, name: s(r?.name, 24), ort: s(r?.ort), fest: r?.fest === true, fragen: r?.fragen === true, frei: r?.frei === true });

export const tagText = (ms: number, jetzt = Date.now()) => { const n = dayDiff(ms, jetzt); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n > 7 ? mitTag(ms, tagMonat(ms)) : WDL[new Date(ms).getDay()]; };
export const uhrText = (ms: number) => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
/** Uhrzeit einer Runde, leer wenn der Veranstalter sie erst nennt */
export const uhrVon = (r: { start: number; ganz: boolean }) => (r.ganz ? '' : uhrText(r.start));
export const wannRunde = (r: { start: number; ganz: boolean }, jetzt = Date.now()) => `${tagText(r.start, jetzt)}${r.ganz ? '' : `, ${uhrText(r.start)}`}`;
export const LEVEL = ['', 'Einstieg', 'Regelmäßig', 'Ambitioniert'];
/** „14 Std. · 90 % verlässlich“. Eine Quote gibt es erst ab drei Zusagen, vorher sagt sie nichts aus. */
export const stdText = (min: number) => { const h = Math.max(0, z(min)) / 60; if (h > 0 && h < 1) return `${Math.max(1, Math.round(h * 60))} Min.`; return `${(h < 10 ? Math.floor(h * 10 + 1e-6) / 10 : Math.floor(h)).toLocaleString(loc())} Std.`; };
export const quote = (kept: number, von: number) => (von >= 3 ? Math.round((kept / von) * 100) : null);
export const ruf = (min: number, kept: number, von: number) => { const q = quote(kept, von); return min < 5 && !von ? 'Neu dabei' : `${stdText(min)}${q == null ? '' : ` · ${q} % verlässlich`}`; };
/** Dieselbe Zeile für Karten und Profile, wo sonst niemand weiß, was die Stunden bedeuten */
export const rufLang = (min: number, kept: number, von: number) => { const q = quote(kept, von); return min < 5 && !von ? 'Neu dabei' : `${stdText(min)} trainiert${q == null ? '' : ` · ${q} % verlässlich`}`; };
export const buergText = (n: number) => (n > 0 ? `Verbürgt von ${n} ${n === 1 ? 'Trainingspartner' : 'Trainingspartnern'}` : '');
export const standText = (r: Pick<Runde, 'stand' | 'n'>) => (r.stand === 'steht' ? 'Findet statt' : r.stand === 'aus' ? 'Fällt aus, zu wenige' : r.stand === 'vorbei' ? 'Vorbei' : r.n ? `${r.n}/4 · ab 3 Personen bestätigt` : 'Sei der Erste');
export const ARTEN: { id: Art; label: string }[] = [{ id: 'friend', label: 'Freund' }, { id: 'partner', label: 'Sportpartner' }, { id: 'date', label: 'Date' }];
export const TREFFER: Record<Art, string> = { friend: 'Ihr seid jetzt Freunde', partner: 'Ihr trainiert wieder zusammen', date: 'Ihr wollt beide ein Date' };

/* Gast ohne Konto: ein Schlüssel, der nur auf diesem Handy liegt. Gilt für Runden und Tap-Ins. */
const KEY = 'cadence.v2.gast'; const LINK = 'cadence.v2.runde.code'; const CODE = /^[a-z0-9]{12}$/;
export const gastKonto = {
  lies(): { key: string; name: string } | null { try { const g = JSON.parse(localStorage.getItem(KEY) || 'null'); return g && typeof g.key === 'string' && g.key.length >= 16 ? g : null; } catch { return null; } },
  hol(name = ''): { key: string; name: string } { const alt = gastKonto.lies(); const a = new Uint8Array(18); if (!alt) crypto.getRandomValues(a); const g = { key: alt ? alt.key : Array.from(a, (x) => x.toString(16).padStart(2, '0')).join(''), name: name || (alt ? alt.name : '') }; try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* privater Modus */ } return g; },
  weg() { try { localStorage.removeItem(KEY); } catch { /* privater Modus */ } },
};
/** Code aus ?name=… holen und die Adresse aufräumen */
export function ausAdresse(name: string): string | null {
  try { const sp = new URLSearchParams(location.search); const c = (sp.get(name) || '').toLowerCase(); if (!sp.has(name)) return null; sp.delete(name); history.replaceState(null, '', `${location.pathname}${sp.toString() ? `?${sp}` : ''}${location.hash}`); return CODE.test(c) ? c : null; } catch { return null; }
}
export const rundeLink = {
  nimm(): string | null { const c = ausAdresse('runde'); try { if (c) localStorage.setItem(LINK, c); const a = c || localStorage.getItem(LINK); return a && CODE.test(a) ? a : null; } catch { return c; } },
  weg() { try { localStorage.removeItem(LINK); } catch { /* privater Modus */ } },
  da: () => { try { return !!localStorage.getItem(LINK) || !!gastKonto.lies(); } catch { return false; } },
  url: (code: string) => `${appUrl()}?runde=${code}`,
};
export function rundeFehler(e: unknown): string {
  const m = String((e as Error | null)?.message || ''); const c = String((e as { code?: string } | null)?.code || '');
  if (c === 'update') return 'Das geht gerade noch nicht. Schau später noch mal rein.'; if (c === 'netz') return 'Keine Verbindung.';
  const T: [RegExp, string][] = [[/round full/, 'Der letzte Platz ist gerade weg.'], [/round gone/, 'Diese Runde gibt es nicht mehr.'], [/too many seats/, 'Drei Plätze gleichzeitig sind genug.'], [/women only/, 'Diese Runde ist nur für Frauen, mit Konto.'], [/link used/, 'Diesen Link hat schon jemand benutzt.'], [/name missing/, 'Schreib deinen Vornamen dazu.'],
    [/place set/, 'Den Treffpunkt hat schon jemand festgelegt.'], [/no contacts/, 'Nur den Ort, ohne Links und Nummern.'], [/date off/, 'Dafür muss Date eingeschaltet sein.'], [/not now/, 'Das geht gerade nicht.'], [/tap expired/, 'Der Code ist abgelaufen. Lass dir einen neuen zeigen.'], [/own tap/, 'Das ist dein eigener Code.'], [/not trained together/, 'Bürgen geht erst nach einem gemeinsam bestätigten Training.']];
  return (T.find(([r]) => r.test(m)) || [null, 'Das hat gerade nicht geklappt.'])[1];
}
