/* Der gemeinsame Speicher der App soll nur dann als „neu“ gelten, wenn sich darin wirklich etwas geändert hat.
   Vorher rechnete jedes Öffnen eines Blatts alle Ansichten neu, auch die unsichtbaren. Funktionen behalten ihre Adresse und rufen immer die neueste Fassung. */
import { useRef } from 'react';

const glatt = (v) => !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
export function stabilisierer() {
  let alt = null; let akt = null; const huelle = new Map();
  const ruf = (k, u) => { const key = u == null ? k : `${k}\u0000${u}`; let f = huelle.get(key); if (!f) { f = u == null ? (...a) => akt[k](...a) : (...a) => akt[k][u](...a); huelle.set(key, f); } return f; };
  const innen = (k, v, w) => { // eine Ebene tief: Hooks liefern { Stand, Funktionen }
    if (Object.is(v, w) || !glatt(v)) return v;
    const neu = {}; let gleich = glatt(w); let n = 0;
    for (const u of Object.keys(v)) { neu[u] = typeof v[u] === 'function' ? ruf(k, u) : v[u]; n += 1; if (gleich && !Object.is(neu[u], w[u])) gleich = false; }
    return gleich && Object.keys(w).length === n ? w : neu;
  };
  return (neu) => {
    akt = neu; const aus = {}; let gleich = !!alt;
    for (const k of Object.keys(neu)) { const w = alt ? alt[k] : undefined; aus[k] = typeof neu[k] === 'function' ? ruf(k) : innen(k, neu[k], w); if (gleich && !Object.is(aus[k], w)) gleich = false; }
    if (!gleich || Object.keys(alt).length !== Object.keys(aus).length) alt = aus;
    return alt;
  };
}
export const useStabil = (neu) => { const s = useRef(null); if (!s.current) s.current = stabilisierer(); return s.current(neu); };
