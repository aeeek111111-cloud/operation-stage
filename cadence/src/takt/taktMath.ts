/* Vom Training zur Bewegung. Nichts daran ist Deko:
   Ausschlag = Stunden der letzten 7 Tage · Tempo = Einheiten pro Woche (Schnitt aus 4 Wochen). */

export interface Einheit {
  /** Beginn, ms */
  start: number;
  /** Dauer in Minuten */
  min: number;
}
export interface Takt {
  stunden7: number;
  einheiten7: number;
  proWoche: number;
}
/** Eine Nadel: Ausschlag in Radiant, Dauer eines Hin und Her in Sekunden */
export interface Nadel {
  ausschlag: number;
  dauer: number;
}

const TAG = 86400000;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const gut = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export const ausschlagVon = (stunden: number) => clamp(0.05 + 0.045 * Math.max(0, gut(stunden)), 0.05, 0.42);
export const dauerVon = (proWoche: number) => clamp(2.9 - 0.24 * Math.max(0, gut(proWoche)), 1.2, 2.9);
export const nadelVon = (stunden: number, proWoche: number): Nadel => ({ ausschlag: ausschlagVon(stunden), dauer: dauerVon(proWoche) });

/** Einheiten unter 20 Minuten zählen nicht, eine Einheit höchstens 4 Stunden. */
export function taktAus(list: readonly Einheit[] | null | undefined, jetzt = Date.now()): Takt {
  let m7 = 0; let n7 = 0; let n28 = 0; let erst = jetzt;
  for (const e of list || []) {
    const start = gut(e && e.start); const min = clamp(gut(e && e.min), 0, 240); const alter = jetzt - start;
    if (min < 20 || alter < -60000 || alter > 28 * TAG) continue;
    n28 += 1; erst = Math.min(erst, start);
    if (alter <= 7 * TAG) { n7 += 1; m7 += min; }
  }
  // Wer erst seit ein paar Tagen dabei ist, wird nicht durch vier leere Wochen geteilt
  const wochen = clamp((jetzt - erst) / (7 * TAG), 1, 4);
  return { stunden7: Math.round(m7 / 6) / 10, einheiten7: n7, proWoche: Math.round((n28 / wochen) * 10) / 10 };
}

/** Dein eigenes Wort als zweite Nadel: so viele Einheiten pro Woche hast du dir versprochen (je eine Stunde). */
export const wortNadel = (wort: number): Nadel => nadelVon(wort, wort);

/** „1.204 h“ */
export const stundenText = (h: number) => { const x = Math.max(0, gut(h)); return `${(x < 10 ? Math.floor(x * 10) / 10 : Math.floor(x)).toLocaleString('de-DE')} h`; };
/** „3,5 h“ für die laufende Woche */
export const wocheText = (h: number) => `${(Math.round(Math.max(0, gut(h)) * 10) / 10).toLocaleString('de-DE')} h`;

/** Der eine Satz unter dem Metronom. Sagt nur, was wirklich ist. */
export function taktSatz(t: { stunden7: number; einheiten7: number; wort: number; laeuft?: boolean; inMin?: number | null }): string {
  if (t.laeuft) return 'Deine Stunde läuft.';
  if (t.inMin != null && t.inMin >= 0 && t.inMin <= 10) return t.inMin < 1 ? 'Deine Stunde beginnt jetzt.' : `In ${Math.ceil(t.inMin)} Minuten beginnt deine Stunde.`;
  if (!t.einheiten7) return 'Noch keine Stunde in den letzten 7 Tagen.';
  const rest = Math.max(0, t.wort - t.einheiten7);
  if (!rest) return `Wort gehalten: ${t.einheiten7} von ${t.wort} Einheiten.`;
  return rest === 1 ? 'Noch eine Einheit, dann hast du dein Wort gehalten.' : `Noch ${rest} Einheiten bis zu deinem Wort.`;
}
