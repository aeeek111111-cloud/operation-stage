/* Der stille Zweite: ein echter Mensch, sieben Tage, ein Umschlag. Wer es ist, weiß nur der Server. */
import { WDL } from '../core/basis.jsx';

export interface Seite { units: number; minutes: number; word: number; prozent: number; min7: number; units7: number; sealed: boolean }
interface Runde { id: string; seit: number; bis: number; frage: string; antwort: string; ich: Seite; andere: Seite; laeuft: boolean; name: string }
interface Ergebnis { id: string; frage: string; gehalten: boolean; offen: boolean; ich: Seite; antwort: string; andereAntwort: string; name: string; gefragt: boolean; peer: string | null }
interface ZweiterStand { an: boolean; grund: string; neu: boolean; jetzt: Runde | null; letzte: Ergebnis | null }

type Roh = Record<string, unknown> | null | undefined;
const z = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0); const s = (v: unknown, n = 240) => (typeof v === 'string' ? v.slice(0, n) : '');
const seite = (r: Roh): Seite => ({ units: z(r?.units), minutes: z(r?.minutes), word: Math.max(1, z(r?.word)), prozent: Math.min(130, Math.max(0, z(r?.prozent))), min7: z(r?.min7), units7: z(r?.units7), sealed: r?.sealed === true });

export function standAus(r: Roh): ZweiterStand {
  const j = r?.jetzt as Roh; const l = r?.letzte as Roh;
  return {
    an: r?.an !== false, grund: s(r?.grund, 30), neu: r?.neu === true,
    jetzt: j ? { id: s(j.id), seit: Date.parse(s(j.seit)), bis: Date.parse(s(j.bis)), frage: s(j.frage), antwort: s(j.antwort), ich: seite(j.ich as Roh), andere: seite(j.andere as Roh), laeuft: j.laeuft === true, name: s(j.name, 24) } : null,
    letzte: l ? { id: s(l.id), frage: s(l.frage), gehalten: l.gehalten === true, offen: l.offen === true, ich: seite(l.ich as Roh), antwort: s(l.antwort), andereAntwort: s(l.andere_antwort), name: s(l.name, 24), gefragt: l.gefragt === true, peer: s(l.peer, 40) || null } : null,
  };
}
/** „Tag 4 von 7 · Reveal am Sonntag“ */
export const tagVon = (seit: number, bis: number, jetzt = Date.now()) => `Tag ${Math.min(7, Math.max(1, Math.floor((jetzt - seit) / 86400000) + 1))} von 7 · Reveal ${bis - jetzt < 20 * 3600000 && new Date(bis).getDate() === new Date(jetzt).getDate() ? 'heute' : `am ${WDL[new Date(bis).getDay()]}`}`;
export const oeffnetAm = (bis: number) => { const d = new Date(bis); return `${WDL[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`; };
/** Ein Satz zum Stand. Lobt nicht und schimpft nicht. */
export function standSatz(r: Runde): string {
  const wer = r.name || 'Dein Rivale'; const a = Math.max(0, r.ich.word - r.ich.units); const b = Math.max(0, r.andere.word - r.andere.units);
  if (!a && !b) return 'Ihr habt es beide geschafft.'; if (!a) return `Du bist durch. ${wer} fehlen noch ${b}.`; if (!b) return `${wer} ist durch. Dir ${a === 1 ? 'fehlt noch ein Workout' : `fehlen noch ${a} Workouts`}.`;
  if (a === b) return a === 1 ? 'Gleichstand: je ein Workout fehlt.' : `Gleichstand: je ${a} Workouts fehlen.`;
  return `Dir ${a === 1 ? 'fehlt noch ein Workout' : `fehlen noch ${a}`}, ${r.name ? wer : 'deinem Rivalen'} ${b === 1 ? 'noch eins' : `noch ${b}`}.`;
}
export function zweiterFehler(e: unknown): string {
  const c = String((e as { code?: string } | null)?.code || ''); const m = String((e as Error | null)?.message || '');
  if (c === 'update') return 'Das Datenbank-Update fehlt noch.'; if (c === 'netz') return 'Keine Verbindung.'; if (/no contacts/.test(m)) return 'Ohne Links, Nummern und Namen aus anderen Apps. Der Reveal kommt am Ende.';
  if (/second gone/.test(m)) return 'Diese Runde ist schon vorbei.'; if (/already used/.test(m)) return 'Diesen Link hat schon jemand angenommen.'; if (/expired/.test(m)) return 'Dieser Link ist abgelaufen.'; if (/own invite/.test(m)) return 'Das ist dein eigener Link.'; if (/not found/.test(m)) return 'Diesen Link gibt es nicht mehr.';
  return 'Das hat gerade nicht geklappt.';
}
