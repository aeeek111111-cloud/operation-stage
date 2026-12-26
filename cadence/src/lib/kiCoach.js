/* Schalter für den KI-Coach. Aus, bis man ihn selbst einschaltet, denn dabei verlassen Messwerte die App. */
import { BRAND } from '../../brand.js';

const KEY = 'cadence.v2.kiCoach';
export const kiAn = () => { try { return BRAND.KI_DA && localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setzeKi = (an) => { try { if (an) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* privater Modus */ } };
