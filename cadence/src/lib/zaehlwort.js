/* Was man bei welcher Sportart zählt. Eine Stelle für alle Seiten, damit HYROX nirgends „Sätze“ hat. */
import { sprache } from './i18n.js';

const NR = { de: 0, en: 1, fr: 2 };
const VIELE = { strength: ['Sätze', 'sets', 'séries'], hybrid: ['Stationen', 'stations', 'ateliers'], climb: ['Routen', 'routes', 'voies'], martial: ['Runden', 'rounds', 'rounds'], tennis: ['Sätze', 'sets', 'sets'], swim: ['Bahnen', 'laps', 'longueurs'] };
const EINS = { strength: ['Satz', 'Set', 'Série'], hybrid: ['Station', 'Station', 'Atelier'], climb: ['Route', 'Route', 'Voie'], martial: ['Runde', 'Round', 'Round'], tennis: ['Satz', 'Set', 'Set'], swim: ['Bahn', 'Lap', 'Longueur'] };
/** „Sätze“, „Stationen“, „Routen“ … oder null, wo es nichts zu zählen gibt */
export const zaehlWort = (sport, l = sprache()) => (VIELE[sport] ? VIELE[sport][NR[l] || 0] : null);
export const einWort = (sport, l = sprache()) => (EINS[sport] ? EINS[sport][NR[l] || 0] : null);
/** Dritter Fall, nur im Deutschen anders: „zwischen den Sätzen“ */
export const zaehlWem = (sport, l = sprache()) => { const w = zaehlWort(sport, l); return w && l === 'de' && !w.endsWith('n') ? `${w}n` : w; };
/** Als Überschrift über einer Zahl: „Stationen“, „Sets“, „Ateliers“ */
export const zaehlTitel = (sport, l = sprache()) => { const w = zaehlWort(sport, l) || zaehlWort('strength', l); return w.charAt(0).toUpperCase() + w.slice(1); };
