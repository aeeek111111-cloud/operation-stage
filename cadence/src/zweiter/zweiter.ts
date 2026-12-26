/* Der stille Zweite: ein echter Mensch, sieben Tage, ein Umschlag. Wer es ist, weiß nur der Server. */
import { WDL, tagKurz } from '../core/basis.jsx';
import { wahl } from '../lib/i18n.js';

export interface Seite { units: number; minutes: number; word: number; prozent: number; min7: number; units7: number; sealed: boolean; note: number | null; tage: number | null }
interface Runde { id: string; seit: number; bis: number; frage: string; ice: string; will: boolean; antwort: string; ich: Seite; andere: Seite; laeuft: boolean; name: string }
interface Ergebnis { id: string; frage: string; ice: string; gehalten: boolean; offen: boolean; ich: Seite; antwort: string; andereAntwort: string; name: string; gefragt: boolean; peer: string | null }
interface ZweiterStand { an: boolean; grund: string; neu: boolean; jetzt: Runde | null; letzte: Ergebnis | null }

type Roh = Record<string, unknown> | null | undefined;
const z = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0); const s = (v: unknown, n = 240) => (typeof v === 'string' ? v.slice(0, n) : '');
const seite = (r: Roh): Seite => ({ units: z(r?.units), minutes: z(r?.minutes), word: Math.max(1, z(r?.word)), prozent: Math.min(130, Math.max(0, z(r?.prozent))), min7: z(r?.min7), units7: z(r?.units7), sealed: r?.sealed === true, note: r?.note == null ? null : z(r.note), tage: r?.tage == null ? null : z(r.tage) });

export function standAus(r: Roh): ZweiterStand {
  const j = r?.jetzt as Roh; const l = r?.letzte as Roh;
  return {
    an: r?.an !== false, grund: s(r?.grund, 30), neu: r?.neu === true,
    jetzt: j ? { id: s(j.id), seit: Date.parse(s(j.seit)), bis: Date.parse(s(j.bis)), frage: s(j.frage), ice: s(j.ice), will: j.will === true, antwort: s(j.antwort), ich: seite(j.ich as Roh), andere: seite(j.andere as Roh), laeuft: j.laeuft === true, name: s(j.name, 24) } : null,
    letzte: l ? { id: s(l.id), frage: s(l.frage), ice: s(l.ice), gehalten: l.gehalten === true, offen: l.offen === true, ich: seite(l.ich as Roh), antwort: s(l.antwort), andereAntwort: s(l.andere_antwort), name: s(l.name, 24), gefragt: l.gefragt === true, peer: s(l.peer, 40) || null } : null,
  };
}
const tagNr = (seit: number, jetzt: number) => Math.min(7, Math.max(1, Math.floor((jetzt - seit) / 86400000) + 1));
const reveal = (bis: number, jetzt: number) => `Reveal ${bis - jetzt < 20 * 3600000 && new Date(bis).getDate() === new Date(jetzt).getDate() ? 'heute' : `am ${WDL[new Date(bis).getDay()]}`}`;
/** Über der Waage: „Tag 4 von 7“, darunter „Rivale · Reveal am Sonntag“ */
export const rivaleKopf = (seit: number, bis: number, jetzt = Date.now()) => ({ titel: `Tag ${tagNr(seit, jetzt)} von 7`, unter: `Rivale · ${reveal(bis, jetzt)}` });
export const oeffnetAm = (bis: number) => { const d = new Date(bis); return `${WDL[d.getDay()]}, ${tagKurz(d)}`; };
/** Ein Satz zum Stand. Lobt nicht und schimpft nicht. */
export function standSatz(r: Runde): string {
  const wer = r.name || 'Dein Rivale'; const a = Math.max(0, r.ich.word - r.ich.units); const b = Math.max(0, r.andere.word - r.andere.units);
  const ein = (n: number) => wahl(n === 1 ? 'ein Workout' : `${n} Workouts`, n === 1 ? 'one workout' : `${n} workouts`, n === 1 ? 'une séance' : `${n} séances`);
  const en = r.name || 'your rival'; const En = r.name || 'Your rival'; const fr = r.name || 'ton rival'; const Fr = r.name || 'Ton rival';
  if (!a && !b) return wahl('Ihr habt es beide geschafft.', 'You both made it.', 'Vous avez réussi tous les deux.');
  if (!a) return wahl(`Du bist durch. ${wer} fehlen noch ${b}.`, `You’re done. ${En} has ${b} to go.`, `C’est bon pour toi. Il reste ${ein(b)} à ${fr}.`);
  if (!b) return wahl(`${wer} ist durch. Dir ${a === 1 ? 'fehlt noch ein Workout' : `fehlen noch ${a} Workouts`}.`, `${En} is done. You have ${ein(a)} to go.`, `${Fr} a terminé. Il te reste ${ein(a)}.`);
  if (a === b) return wahl(a === 1 ? 'Gleichstand: je ein Workout fehlt.' : `Gleichstand: je ${a} Workouts fehlen.`, `Tied: ${ein(a)} to go each.`, `Égalité\u00A0: encore ${ein(a)} chacun.`);
  return wahl(`Dir ${a === 1 ? 'fehlt noch ein Workout' : `fehlen noch ${a}`}, ${r.name ? wer : 'deinem Rivalen'} ${b === 1 ? 'noch eins' : `noch ${b}`}.`, `You have ${ein(a)} to go, ${en} has ${b === 1 ? 'one' : b}.`, `Il te reste ${ein(a)}, et ${b === 1 ? 'une' : b} à ${fr}.`);
}
export function zweiterFehler(e: unknown): string {
  const c = String((e as { code?: string } | null)?.code || ''); const m = String((e as Error | null)?.message || '');
  if (c === 'update') return 'Das geht gerade noch nicht. Schau später noch mal rein.'; if (c === 'netz') return 'Keine Verbindung.'; if (/no contacts/.test(m)) return 'Ohne Links, Nummern und Namen aus anderen Apps. Der Reveal kommt am Ende.';
  if (/second gone/.test(m)) return 'Diese Runde ist schon vorbei.'; if (/already used/.test(m)) return 'Diesen Link hat schon jemand angenommen.'; if (/expired/.test(m)) return 'Dieser Link ist abgelaufen.'; if (/own invite/.test(m)) return 'Das ist dein eigener Link.'; if (/not found/.test(m)) return 'Diesen Link gibt es nicht mehr.';
  return 'Das hat gerade nicht geklappt.';
}
