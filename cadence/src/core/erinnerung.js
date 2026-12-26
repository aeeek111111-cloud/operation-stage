/* Erinnerungen: eine am nächsten Tag, eine nach drei Tagen Funkstille, mehr nie. Nur in der iPhone-App und nur nach deinem Ja.
   Geplant wird direkt auf dem Handy. Der Server weiß davon nichts, und auf dem Sperrbildschirm steht nie ein Name. */
import { IS_NATIVE } from './basis.jsx';
import { erinnerungsPlan } from '../lib/erinnerungsPlan.js';

const KEY = 'cadence.v2.erinnern'; const TAG = 86400000;
const lies = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const merk = (x) => { try { localStorage.setItem(KEY, x); } catch { /* privater Modus */ } };
const mitteilung = () => { try { const c = window.Capacitor; return (IS_NATIVE && c && c.Plugins && c.Plugins.LocalNotifications) || null; } catch { return null; } };

const weg = async () => { const p = mitteilung(); if (p) { try { await p.cancel({ notifications: [{ id: 1 }, { id: 2 }] }); } catch { /* nichts geplant */ } } };
export const erinnerung = {
  /** Gibt es hier überhaupt Mitteilungen? Im Browser nicht. */
  da: () => !!mitteilung(),
  an: () => lies() === 'an',
  /** Angeboten wird sie höchstens dreimal, danach steht sie nur noch in den Einstellungen */
  anbieten: () => !!mitteilung() && !/^(an|aus|3)$/.test(lies()),
  gezeigt: () => { const x = lies(); if (!/^(an|aus|3)$/.test(x)) merk(String(Math.min(3, (Number(x) || 0) + 1))); },
  /** Fragt das iPhone. 'ja' | 'nein' | 'gesperrt' (früher abgelehnt, dann fragt iOS kein zweites Mal) */
  async frage() {
    const p = mitteilung(); if (!p) return 'nein';
    try { const vorher = await p.checkPermissions(); if (vorher.display === 'denied') { merk('aus'); return 'gesperrt'; } const r = vorher.display === 'granted' ? vorher : await p.requestPermissions(); const ja = r.display === 'granted'; merk(ja ? 'an' : 'aus'); return ja ? 'ja' : 'nein'; } catch { return 'nein'; }
  },
  async aus() { merk('aus'); await weg(); },
  /** Bei jedem Öffnen und nach jedem Workout neu geplant. So stimmt die Zahl, und wer da war, wird nicht genervt. */
  async plane(x) {
    const p = mitteilung(); if (!p || lies() !== 'an') return;
    await weg(); try { await p.schedule({ notifications: erinnerungsPlan(x).map((n) => ({ id: n.id, title: 'Orcaloo', body: n.text, schedule: { at: n.at } })) }); } catch { /* Erlaubnis in den iPhone-Einstellungen entzogen */ }
  },
  /** Beim Abmelden und Löschen: Auf diesem Handy erinnert nichts mehr */
  async ende() { await weg(); },
};

/** Apples eigenes Bewertungsfenster. Erst ab dem zweiten gezählten Workout und höchstens alle 120 Tage. Ob es erscheint, entscheidet Apple. */
const BKEY = 'cadence.v2.bewertet';
export function bewerten(gezaehlt) {
  try {
    const c = window.Capacitor; const p = IS_NATIVE && c && c.Plugins && c.Plugins.Bewertung; if (!p || gezaehlt < 2) return false;
    if (Date.now() - (Number(localStorage.getItem(BKEY)) || 0) < 120 * TAG) return false;
    localStorage.setItem(BKEY, String(Date.now())); Promise.resolve(p.fragen()).catch(() => {}); return true;
  } catch { return false; }
}
