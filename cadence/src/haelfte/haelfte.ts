/* Die offene Hälfte: ein Ticket für zwei. Der Link funktioniert ohne App und ohne Konto. */
import { loc, wahl } from '../lib/i18n.js';
import { SPORTS, WDL, pad2, appUrl } from '../core/basis.jsx';

type Kreis = 'link' | 'circle' | 'women' | 'city';
interface Haelfte {
  id: string; code: string; sport: string; title: string; start: number; kreis: Kreis; status: 'open' | 'taken' | 'off';
  meine: boolean; dabei: boolean; von: string; vonId: string | null; stadt: string; ort: string; mit: string; mitId: string | null; darf: boolean;
}
type Roh = Record<string, unknown>;
const s = (v: unknown, n = 80) => (typeof v === 'string' ? v.slice(0, n) : '');

export const haelfteAus = (r: Roh): Haelfte => ({
  id: s(r.id), code: s(r.code, 12), sport: s(r.sport, 24), title: s(r.title, 60), start: Date.parse(s(r.starts_at)), kreis: (['circle', 'women', 'city'].includes(s(r.audience)) ? r.audience : 'link') as Kreis,
  status: (['taken', 'off'].includes(s(r.status)) ? r.status : 'open') as Haelfte['status'], meine: r.mine === true, dabei: r.dabei === true, von: s(r.von, 24) || 'Jemand', vonId: s(r.von_id, 40) || null,
  stadt: s(r.stadt), ort: s(r.place), mit: s(r.mit, 24), mitId: s(r.mit_id, 40) || null, darf: r.darf === true,
});
export const CODE = /^[a-z0-9]{12}$/;
export const haelfteLink = (code: string) => `${appUrl()}?haelfte=${code}`;
export const sportText = (h: { title: string; sport: string }) => h.title || (SPORTS as Record<string, { label: string }>)[h.sport]?.label || 'Training';
/** „Dienstag, 19 Uhr“ oder „Dienstag, 19:30 Uhr“ */
export const zeitText = (ms: number) => { const d = new Date(ms); const h = `${d.getHours()}${d.getMinutes() ? `:${pad2(d.getMinutes())}` : ''}`; return `${WDL[d.getDay()]}, ${wahl(`${h} Uhr`, `${d.getHours()}:${pad2(d.getMinutes())}`, `${d.getHours()}h${d.getMinutes() ? pad2(d.getMinutes()) : ''}`)}`; };
export const datumText = (ms: number) => new Date(ms).toLocaleDateString(loc(), { day: 'numeric', month: 'long' });
export const KREISE: { id: Kreis; label: string; text: string }[] = [
  { id: 'link', label: 'Wer den Link hat', text: 'Auch ohne App und ohne Konto.' },
  { id: 'circle', label: 'Nur Freunde', text: 'Erscheint bei deinen Freunden.' },
  { id: 'women', label: 'Nur Frauen', text: 'Nur Konten, die sich als Frau eingetragen haben. Das beruht auf ihrer eigenen Angabe.' },
  { id: 'city', label: 'Meine Stadt', text: 'Menschen in deiner Nähe mit mindestens einem Workout.' },
];

/* Zusage ohne Konto: Der Schlüssel liegt nur auf diesem Handy */
const GAST = 'cadence.v2.haelfte'; const OFFEN = 'cadence.v2.haelfte.code';
export interface Gast { code: string; key: string; name: string }
export const gast = {
  lies(): Gast | null { try { const g = JSON.parse(localStorage.getItem(GAST) || 'null'); return g && CODE.test(g.code) && typeof g.key === 'string' ? g : null; } catch { return null; } },
  setze(g: Gast | null) { try { if (g) localStorage.setItem(GAST, JSON.stringify(g)); else localStorage.removeItem(GAST); } catch { /* privater Modus */ } },
  schluessel: () => { const a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join(''); },
};
/** Code aus dem Link merken, bis er beantwortet ist (überlebt die Anmeldung) */
export const linkCode = {
  nimm(): string | null {
    try {
      const sp = new URLSearchParams(location.search); const c = (sp.get('haelfte') || '').toLowerCase();
      if (CODE.test(c)) { localStorage.setItem(OFFEN, c); sp.delete('haelfte'); history.replaceState(null, '', `${location.pathname}${sp.toString() ? `?${sp}` : ''}${location.hash}`); return c; }
      const alt = localStorage.getItem(OFFEN); return alt && CODE.test(alt) ? alt : null;
    } catch { return null; }
  },
  weg() { try { localStorage.removeItem(OFFEN); } catch { /* privater Modus */ } },
  da: () => { try { return !!localStorage.getItem(OFFEN) || !!localStorage.getItem(GAST); } catch { return false; } },
};
export function haelfteFehler(e: unknown): string {
  const m = String((e as Error | null)?.message || ''); const c = String((e as { code?: string } | null)?.code || '');
  if (c === 'update') return 'Das geht gerade noch nicht. Schau später noch mal rein.'; if (c === 'netz') return 'Keine Verbindung.';
  if (/half taken/.test(m)) return 'Jemand war schneller. Der Platz ist weg.'; if (/half gone/.test(m)) return 'Dieses Workout ist schon vorbei.'; if (/own half/.test(m)) return 'Das ist dein eigener Link.';
  if (/half not for you/.test(m)) return 'Dieser Platz ist für einen kleineren Kreis gedacht.'; if (/half needs proof/.test(m)) return 'Dafür brauchst du erst ein eigenes Workout.'; if (/half needs account/.test(m)) return 'Dafür brauchst du ein Konto.';
  if (/name missing/.test(m)) return 'Schreib deinen Vornamen dazu.'; if (/too many halves/.test(m)) return 'Fünf offene Plätze sind genug. Warte, bis eine vergeben ist.'; if (/bad time/.test(m)) return 'Wähl eine Zeit in den nächsten 60 Tagen.';
  if (/women only/.test(m)) return 'Das gibt es nur für Frauen.'; if (/city too small/.test(m)) return 'In deiner Stadt sind noch zu wenige aktiv.';
  return 'Das hat gerade nicht geklappt.';
}
