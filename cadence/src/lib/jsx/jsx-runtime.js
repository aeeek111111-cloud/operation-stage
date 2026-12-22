/* Unser eigenes React-Zeichnen: übersetzt Texte und Beschriftungen, bevor sie im Bild landen. Auf Deutsch ist es ein reiner Durchreicher.
   Texte von Menschen (Nachrichten, Antworten, Namen von Clubs) tragen translate="no" und bleiben unberührt. */
import * as React from 'react/jsx-runtime';
import { sprache, t } from '../i18n.js';

const ATTR = ['aria-label', 'placeholder', 'title', 'alt', 'aria-valuetext'];
const istText = (x) => typeof x === 'string' || typeof x === 'number';
/** Benachbarte Textstücke gehören zu einem Satz („Noch “ 5 „ Minuten“) und werden zusammen übersetzt. Die Plätze bleiben gleich, damit nichts neu aufgebaut wird. */
function kinder(c) {
  let neu = null;
  for (let i = 0; i < c.length; i += 1) {
    const x = c[i];
    if (Array.isArray(x)) { const y = kinder(x); if (y !== x) { neu = neu || c.slice(); neu[i] = y; } continue; }
    if (!istText(x)) continue;
    let e = i + 1; while (e < c.length && istText(c[e])) e += 1;
    const ganz = c.slice(i, e).join(''); let u = t(ganz);
    if (u !== ganz) { neu = neu || c.slice(); neu[i] = u; for (let k = i + 1; k < e; k += 1) neu[k] = ''; } else if (e - i > 1) for (let k = i; k < e; k += 1) { u = typeof c[k] === 'string' ? t(c[k]) : c[k]; if (u !== c[k]) { neu = neu || c.slice(); neu[k] = u; } }
    i = e - 1;
  }
  return neu || c;
}
function wandle(type, p) {
  if (sprache() === 'de' || typeof type === 'function' || !p || p.translate === 'no') return p;
  let n = p; const setze = (k, v) => { if (n === p) n = { ...p }; n[k] = v; }; const c = p.children;
  if (typeof c === 'string') { const u = t(c); if (u !== c) setze('children', u); } else if (Array.isArray(c)) { const u = kinder(c); if (u !== c) setze('children', u); }
  for (const a of ATTR) if (typeof p[a] === 'string') { const u = t(p[a]); if (u !== p[a]) setze(a, u); }
  return n;
}
export const Fragment = React.Fragment;
export const jsx = (type, p, key) => React.jsx(type, wandle(type, p), key);
export const jsxs = (type, p, key) => React.jsxs(type, wandle(type, p), key);
