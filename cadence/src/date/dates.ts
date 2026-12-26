/* Date: Tür in drei Stufen, Angebote statt Likes, die erste Stunde. Diese Datei formt nur, was der Server freigibt. */
import { WDL, pad2 } from '../core/basis.jsx';
import { wahl } from '../lib/i18n.js';
import { satzAndere } from '../stunde/stunden.ts';

export interface Mensch { id: string; name: string; age: number; city: string; photos: string[]; sports: string[]; prompts: { q: string; a: string }[]; minutes: number; min7: number; units7: number; kept: number; von: number; offen: boolean; buergen: number; satz: string; sucht: string; nah: number | null }
export interface Stunde { minutes: number; effort: number | null; sport: string; laeuft: boolean; start: number }
interface Verabredung { id: string; vonMir: boolean; at: number; ja: boolean; mensch: Mensch; chat: boolean; chatAb: number; ichDa: boolean; andereDa: boolean; meine: Stunde | null; andere: Stunde | null; gesehen: boolean }
interface DateStand { bereit: boolean; tage: number; stufe: 0 | 1 | 2; drin: boolean; offen: boolean; ort: boolean; welle: number; vorschau: number | null; offene: number; ich: { gender: string; seeks: string[]; hidden: boolean; satz: string; sucht: string; fest: boolean; km: number; ab: number; bis: number } | null; kontakte: { id: string; name: string; at: number }[]; liste: Verabredung[]; menschen: Mensch[] }

type Roh = Record<string, unknown> | null | undefined;
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0); const s = (v: unknown, k = 200) => (typeof v === 'string' ? v.slice(0, k) : ''); const l = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const LEER: DateStand = { bereit: false, tage: 0, stufe: 0, drin: false, offen: true, ort: true, welle: 0, vorschau: null, offene: 0, ich: null, kontakte: [], liste: [], menschen: [] };
/** Die eine Date-Frage. Sie steht nur hinter der Wand. */
export const DATE_FRAGE = 'Mein perfektes Date nach einem langen Lauf …';

/** Freiwillig, steht auf der Karte. Jeder soll vorher wissen, woran er ist. */
export const SUCHT: [string, string][] = [['fest', 'Etwas Festes'], ['locker', 'Etwas Lockeres'], ['offen', 'Mal schauen']];
export const suchtText = (k: string) => (SUCHT.find(([x]) => x === k) || ['', ''])[1];
export const menschAus = (r: Roh): Mensch => ({
  id: s(r?.id), name: s(r?.name, 24) || 'Jemand', age: n(r?.age), city: s(r?.city, 40), photos: l(r?.photos).filter((x): x is string => typeof x === 'string' && /^https:/.test(x)), sports: l(r?.sports).filter((x): x is string => typeof x === 'string'),
  prompts: l(r?.prompts).map((x) => ({ q: s((x as Roh)?.q, 120), a: s((x as Roh)?.a, 300) })).filter((x) => x.q && x.a), minutes: n(r?.minutes), min7: n(r?.min7), units7: n(r?.units7), kept: n((r?.word as Roh)?.kept), von: n((r?.word as Roh)?.of), offen: r?.offen === true, buergen: n(r?.buergen), satz: satzAndere(s(r?.satz, 160)), sucht: SUCHT.some(([k]) => k === r?.sucht) ? s(r?.sucht, 10) : '', nah: r?.nah == null ? null : n(r?.nah),
});
const stundeAus = (r: Roh): Stunde | null => (r ? { minutes: n(r.minutes), effort: r.effort == null ? null : n(r.effort), sport: s(r.sport, 24), laeuft: r.laeuft === true, start: Date.parse(s(r.start)) } : null);
export function standAus(r: Roh, menschen: unknown): DateStand {
  const ich = r?.ich as Roh;
  return {
    bereit: true, tage: n(r?.tage), stufe: (n(r?.stufe) >= 2 ? 2 : n(r?.stufe) >= 1 ? 1 : 0), drin: r?.drin === true, offen: r?.offen !== false, ort: r?.ort !== false, welle: Math.max(0, Math.min(4, n(r?.welle))), vorschau: r?.vorschau == null ? null : n(r?.vorschau), offene: n(r?.offene),
    ich: ich ? { gender: s(ich.gender, 1), seeks: l(ich.seeks).filter((x): x is string => typeof x === 'string'), hidden: ich.hidden === true, sucht: s(ich.sucht, 10), fest: ich.fest === true, km: n(ich.km), ab: n(ich.alter_ab), bis: n(ich.alter_bis), satz: s((l(ich.prompts)[0] as Roh)?.a, 300) } : null,
    kontakte: l(r?.kontakte).map((x) => ({ id: s((x as Roh)?.id), name: s((x as Roh)?.name, 24), at: Date.parse(s((x as Roh)?.at)) })),
    liste: l(r?.liste).map((y) => { const x = y as Roh; return { id: s(x?.id), vonMir: x?.von_mir === true, at: Date.parse(s(x?.at)), ja: x?.status === 'yes', mensch: menschAus(x?.mensch as Roh), chat: x?.chat === true, chatAb: Date.parse(s(x?.chat_ab)), ichDa: x?.ich_da === true, andereDa: x?.andere_da === true, meine: stundeAus(x?.meine_stunde as Roh), andere: stundeAus(x?.andere_stunde as Roh), gesehen: x?.gesehen === true }; }),
    menschen: l(menschen).map((x) => menschAus(x as Roh)),
  };
}
/** Vergleicht nur den Rhythmus der letzten 7 Tage. Kein Prozentwert, keine Wertung. */
export function rhythmus(ich: { units7: number; min7: number }, m: { units7: number; min7: number }): string {
  if (!m.units7) return 'Diese Woche noch ruhig.'; if (!ich.units7) return `${m.units7} ${m.units7 === 1 ? 'Workout' : 'Workouts'} in 7 Tagen.`;
  const u = m.units7 / ich.units7; const t = m.min7 / Math.max(1, ich.min7); const o = u > 1.25; const s2 = u < 0.8; const la = t > 1.25; const k = t < 0.8;
  if (o && k) return 'Öfter als du, dafür kürzer.'; if (s2 && la) return 'Seltener als du, dafür länger.'; if (o) return 'Gerade öfter dran als du.'; if (s2) return 'Gerade seltener dran als du.'; if (la) return 'Gleich oft, aber länger.'; if (k) return 'Gleich oft, aber kürzer.';
  return 'Ihr trainiert gerade fast gleich viel.';
}
export const nahText = (m: Mensch) => [m.city, m.nah == null ? '' : m.nah > 250 ? 'über 250 km' : `unter ${m.nah} km`].filter(Boolean).join(' · ');
export const wortText = (m: { kept: number; von: number }) => (m.von ? `hält ${m.kept} von ${m.von}` : '');
export const wannDate = (ms: number) => { const d = new Date(ms); return `${WDL[d.getDay()]}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
/** Im Satz: „Samstag um 14:07 Uhr“ */
export const tagUhr = (ms: number) => { const d = new Date(ms); const z = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; return `${WDL[d.getDay()]} ${wahl(`um ${z} Uhr`, `at ${z}`, `à ${z}`)}`; };
type Phase = 'vorher' | 'tuer' | 'da' | 'laeuft' | 'warten' | 'rueckblick' | 'vorbei';
/** In welchem Moment der ersten Stunde sind wir? */
export function phaseVon(v: Verabredung, jetzt = Date.now()): Phase {
  if (v.meine?.laeuft) return 'laeuft';
  if (v.meine && !v.meine.laeuft) return v.andere && !v.andere.laeuft && v.andere.minutes >= 5 && v.meine.minutes >= 5 ? 'rueckblick' : v.andere?.laeuft ? 'warten' : jetzt > v.at + 5 * 3600000 ? 'vorbei' : 'warten';
  if (jetzt > v.at + 90 * 60000) return 'vorbei'; if (jetzt < v.at - 30 * 60000) return 'vorher';
  return v.ichDa ? 'da' : 'tuer';
}
export function dateFehler(e: unknown): string {
  const c = String((e as { code?: string } | null)?.code || ''); const m = String((e as Error | null)?.message || '');
  if (c === 'update') return 'Das geht gerade noch nicht. Schau später noch mal rein.'; if (c === 'netz') return 'Keine Verbindung.'; if (c === '42501' || /row-level/.test(m)) return 'Date öffnet sich nach deinem ersten Workout.';
  if (/door closed/.test(m)) return 'Dafür brauchst du drei Tage mit Workout.'; if (/too many offers/.test(m)) return 'Drei offene Angebote sind genug. Warte auf eine Antwort.'; if (/already dated/.test(m)) return 'Ihr seid schon verabredet.'; if (/not possible/.test(m)) return 'Das geht mit dieser Person gerade nicht.';
  if (/offer gone/.test(m)) return 'Dieses Angebot ist abgelaufen.'; if (/bad time/.test(m)) return 'Wähl eine Zeit in den nächsten 14 Tagen.'; if (/not now/.test(m)) return 'Einchecken geht ab 30 Minuten vor eurem Workout-Date.';
  return 'Das hat gerade nicht geklappt.';
}
