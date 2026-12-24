/* Tastatur auf dem iPhone. Safari schiebt beim Antippen eines Feldes die ganze Seite hoch und lässt sie manchmal so stehen, auch wenn die Tastatur längst zu ist.
   Hier passiert das nicht: Felder bekommen den Fokus, ohne dass die Seite rutscht. Das Blatt oder die Seite (data-tasten) macht der Tastatur selbst Platz und holt das Feld ins Bild.
   Rutscht die Seite doch, kommt sie sofort zurück. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const TEXT = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=date]):not([type=button]):not([type=submit]),textarea,[contenteditable=true]';
export const istTextfeld = (e) => !!e && typeof e.matches === 'function' && e.matches(TEXT);
const sicht = () => (typeof window !== 'undefined' ? window.visualViewport : null);
/** Wie viel die Tastatur vom unteren Rand verdeckt */
export function tastaturHoehe() { const v = sicht(); if (!v || v.scale > 1.02) return 0; const h = Math.round(window.innerHeight - v.height - Math.max(0, v.offsetTop)); return h > 60 ? h : 0; } // Unter 60 ist es keine Tastatur, sondern eine Leiste von Safari
const verrutscht = () => { const v = sicht(); const d = document.documentElement; return window.scrollY > 0 || d.scrollTop > 0 || document.body.scrollTop > 0 || (!!v && v.scale <= 1.02 && v.offsetTop > 0.5); };
export function geradeRuecken() { if (typeof window === 'undefined' || !verrutscht()) return; window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; }

/** Wie weit muss b rollen, damit ein Feld im sichtbaren Teil steht? Passt die ganze Gruppe (data-gruppe, etwa das Formular mit seinem Knopf) hinein, zeigt es gleich alles. */
function abstand(e, b) {
  const s = b.getBoundingClientRect(); const oben = s.top + 14; const blatt = b.closest('.sheet'); const wird = blatt ? Math.max(0, (parseFloat(blatt.style.paddingBottom) || 0) - (parseFloat(getComputedStyle(blatt).paddingBottom) || 0)) : 0; // das Blatt schrumpft gerade noch: gleich mit dem Endstand rechnen
  const unten = s.bottom - wird - (Number(b.dataset.kb) || parseFloat(getComputedStyle(b).paddingBottom) || 0) - 14; // unten endet das Sichtbare dort, wo der Platz für die Tastatur beginnt
  const f = e.getBoundingClientRect(); const g = e.closest('[data-gruppe]'); const G = g && g.getBoundingClientRect(); const passt = !!G && G.height <= unten - oben; const r = passt ? G : f;
  let d = r.bottom > unten ? Math.min(r.bottom - unten, r.top - oben) : r.top < oben ? r.top - oben : 0; if (G && !passt) d = Math.max(d, Math.min(G.bottom - unten, f.top - 36 - oben)); // zu groß für den Platz: dann so weit hoch, dass unter dem Feld möglichst viel zu sehen ist
  return d;
}
/** Holt ein Feld in den sichtbaren Teil seines Blatts */
export function zeigeFeld(e) {
  if (!e || !e.isConnected) return; const b = e.closest('[data-sheet-body],[data-tasten]'); if (!b || b.dataset.rollt) return; const d = abstand(e, b); if (Math.abs(d) > 1) b.scrollBy({ top: d, behavior: 'smooth' });
}

/** Fehlt etwas, kommt die erste offene Stelle ins Bild, auch wenn die Seite gerade noch von der Tastatur zurückrollt */
export function zeigeFehler(e) {
  const b = e && e.closest('[data-sheet-body],[data-tasten]'); if (!b || b.querySelector('[aria-invalid="true"]') !== e) return;
  zeigeFeld(e); setTimeout(() => zeigeFeld(e), 380);
}

/* Das iPhone meldet die Höhe der Tastatur oft erst, wenn sie schon ganz oben ist. Darum merkt sich die App die letzte Höhe und schiebt das Blatt sofort mit hoch. Stimmt sie nicht, wird sie gleich danach berichtigt. */
const MERK = 'cadence.v2.tastatur'; let merk = 0; try { merk = Number(localStorage.getItem(MERK)) || (typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches ? (window.innerHeight > 760 ? 380 : 300) : 0); } catch { /* ohne Speicher */ } // beim allerersten Mal geschätzt
const merke = (h) => { if (h < 160 || h === merk || h > window.innerHeight * 0.7) return; merk = h; try { localStorage.setItem(MERK, String(h)); } catch { /* ohne Speicher */ } };

/** Einmal für die ganze App */
export function useTastatur() {
  useEffect(() => {
    const v = sicht(); const uhren = new Set(); const spaeter = (f, ms) => { const t = setTimeout(() => { uhren.delete(t); f(); }, ms); uhren.add(t); };
    const feld = () => (istTextfeld(document.activeElement) ? document.activeElement : null); const ordne = geradeRuecken;
    // Der Fokus kommt vor Safari und mit preventScroll. Danach setzt Safari nur noch den Cursor an die angetippte Stelle.
    const drauf = (e) => { const z = e.target && e.target.closest ? e.target.closest(`${TEXT},label`) : null; if (!z) return; const f = z.tagName === 'LABEL' ? z.control : z; if (istTextfeld(f) && !f.disabled && document.activeElement !== f && (z.tagName !== 'LABEL' || e.type === 'click')) f.focus({ preventScroll: true }); };
    // Während die Tastatur kommt, geht das Feld Bild für Bild mit an seinen Platz. Ein Finger auf dem Schirm hat Vorrang.
    let folgt = 0; const lass = () => cancelAnimationFrame(folgt);
    const folge = () => { lass(); const t0 = performance.now(); let alt = t0; const bild = (t) => { const e = feld(); const b = e && e.closest('[data-sheet-body],[data-tasten]'); if (b && !b.dataset.rollt) { const d = abstand(e, b); if (Math.abs(d) > 1) b.scrollTop += Math.sign(d) * Math.max(1, Math.abs(d) * (1 - Math.exp(-Math.max(8, t - alt) / 70))); } alt = t; if (t - t0 < 640) folgt = requestAnimationFrame(bild); }; folgt = requestAnimationFrame(bild); };
    const rein = (e) => { if (!istTextfeld(e.target)) return; ordne(); if (merk || tastaturHoehe()) folge(); [60, 260, 420, 800].forEach((ms) => spaeter(() => { ordne(); if (ms > 700) zeigeFeld(feld()); }, ms)); };
    const raus = () => { [0, 60, 200, 420, 800].forEach((ms) => spaeter(ordne, ms)); };
    // Kommt unter dem Feld etwas dazu (Vorschläge, ein Fehler), rückt es mit ins Bild
    const tippt = () => { [90, 420].forEach((ms) => spaeter(() => zeigeFeld(feld()), ms)); };
    const groesse = () => { ordne(); spaeter(() => zeigeFeld(feld()), 340); };
    document.addEventListener('mousedown', drauf, true); document.addEventListener('click', drauf, true); document.addEventListener('focusin', rein); document.addEventListener('focusout', raus); document.addEventListener('input', tippt); document.addEventListener('touchmove', lass, { passive: true }); window.addEventListener('scroll', ordne, { passive: true });
    if (v) { v.addEventListener('resize', groesse); v.addEventListener('scroll', ordne); }
    return () => { lass(); document.removeEventListener('touchmove', lass); uhren.forEach(clearTimeout); document.removeEventListener('mousedown', drauf, true); document.removeEventListener('click', drauf, true); document.removeEventListener('focusin', rein); document.removeEventListener('focusout', raus); document.removeEventListener('input', tippt); window.removeEventListener('scroll', ordne); if (v) { v.removeEventListener('resize', groesse); v.removeEventListener('scroll', ordne); } };
  }, []);
}

/** Höhe der Tastatur, solange aktiv. Ein Blatt lässt unten so viel Platz. blatt = Ref auf das Blatt, dessen Felder zählen */
export function useTastaturHoehe(aktiv, blatt) {
  const [h, setH] = useState(0);
  useEffect(() => {
    const v = sicht(); if (!aktiv || !v) { setH(0); return undefined; } let t = 0; const mein = (e) => istTextfeld(e) && !!blatt.current && blatt.current.contains(e);
    const miss = () => { clearTimeout(t); const x = tastaturHoehe(); if (x) merke(x); setH(x); };
    const rein = (e) => { if (!mein(e.target)) return; clearTimeout(t); if (merk && !tastaturHoehe() && navigator.maxTouchPoints > 0) { setH(merk); t = setTimeout(miss, 900); } };
    const raus = () => { clearTimeout(t); t = setTimeout(() => { if (!istTextfeld(document.activeElement)) { setH(0); t = setTimeout(miss, 700); } }, 30); };
    v.addEventListener('resize', miss); document.addEventListener('focusin', rein); document.addEventListener('focusout', raus); miss();
    return () => { clearTimeout(t); v.removeEventListener('resize', miss); document.removeEventListener('focusin', rein); document.removeEventListener('focusout', raus); };
  }, [aktiv, blatt]);
  return h;
}

/** Eine ganze Seite macht der Tastatur Platz: Der Aufbau rückt zusammen, und das Feld kommt ins Bild. Beides ist eine einzige Bewegung, gleichzeitig mit der Tastatur. r = die rollende Seite mit zwei Kindern: Inhalt und Platz darunter */
export function useSeitenPlatz(r, kb) {
  const lauf = useRef(0); const war = useRef(0); const vorher = useRef(0);
  useLayoutEffect(() => {
    const b = r.current; if (!b || (!kb && !war.current)) return undefined; const [i, p] = b.children; cancelAnimationFrame(lauf.current); const h0 = i.offsetHeight; const s0 = b.scrollTop; if (!war.current && !b.dataset.rollt) vorher.current = s0; const voll = b.clientHeight; const e = document.activeElement;
    i.style.minHeight = kb ? `calc(100% - ${kb}px)` : '100%'; p.style.height = `${Math.max(kb, war.current)}px`; if (kb) b.dataset.kb = kb; else delete b.dataset.kb; const h1 = i.offsetHeight; const ende = () => { delete b.dataset.rollt; i.style.minHeight = kb ? `calc(100% - ${kb}px)` : '100%'; p.style.height = `${kb}px`; war.current = kb; };
    const s1 = kb ? Math.max(0, Math.min(h1 + kb - voll, b.scrollTop + (istTextfeld(e) && b.contains(e) ? abstand(e, b) : 0))) : Math.max(0, Math.min(vorher.current, h1 - voll)); // danach steht die Seite wieder wie vor dem Tippen
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) { ende(); b.scrollTop = s1; return undefined; }
    const setze = (q) => { i.style.minHeight = `${h0 + (h1 - h0) * q}px`; b.scrollTop = s0 + (s1 - s0) * q; }; b.dataset.rollt = '1'; setze(0); let t0 = 0;
    const bild = (t) => { if (!t0) t0 = t; const x = Math.min(1, (t - t0) / 300); setze(1 - (1 - x) ** 3); if (x < 1) lauf.current = requestAnimationFrame(bild); else { ende(); b.scrollTop = s1; } };
    lauf.current = requestAnimationFrame(bild); return undefined;
  }, [kb]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(lauf.current), []);
}
