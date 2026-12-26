/* Abgang des Start-Bildschirms (start.mjs). Die App ruft startBereit(), sobald sie zum ersten Mal steht: Der Schriftzug geht, der Orca gleitet auf seinen Platz
   und „Heute“ blendet darunter ein. Der ganze Ablauf wird auf einmal an den Grafikchip übergeben, damit ihn nichts mehr aufhält, was die App gerade rechnet. */
import klein from './orca-klein.webp';
import mini from './orca-mini.webp';
import { ZEIT } from './zeiten.js';

/** Kritisch gedämpfte Feder wie in iOS: startet weich, wird nie hektisch, kommt ohne Nachwackeln an. antwort in ms, 0 bis 1 über die Dauer d */
export const federweg = (antwort, d) => { const x = (t) => { const u = ((2 * Math.PI) / antwort) * t; return 1 - (1 + u) * Math.exp(-u); }; const e = x(d); return (p) => (p >= 1 ? 1 : x(p * d) / e); };
const html = () => document.documentElement;
const weg = () => { const e = document.getElementById('start'); if (e) e.remove(); html().classList.remove('orca-fliegt'); };
/** Er landet kräftig und tritt dann in die Kopfzeile zurück (.orca-leise). Nur nach einem Flug, nicht bei jedem Wechsel auf „Heute“. */
const gelandet = () => { html().classList.add('orca-gelandet'); weg(); setTimeout(() => html().classList.remove('orca-gelandet'), 1400); };

/** Wo landet der Orca? Nur dort, wo sein Platz wirklich zu sehen ist und kein Blatt darüber liegt. */
function platz() {
  for (const e of document.querySelectorAll('[data-orca-ziel]')) {
    const r = e.getBoundingClientRect(); const x = r.left + r.width / 2; const y = r.top + r.height / 2; if (r.width < 8 || x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) continue;
    const o = document.elementFromPoint(x, y); if (o && (o.contains(e) || e.contains(o))) return { x, y, b: r.width };
  }
  return null;
}

function abgang(e) {
  const jetzt = performance.now() - (window.__start || performance.now()); const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches; const raus = e.dataset.eilig ? 0 : ruhig ? 480 : ZEIT.raus;
  const halt = Math.max(0, raus - jetzt); const flug = ruhig ? 260 : ZEIT.ende - ZEIT.raus; const ganz = halt + flug; const bahnen = [];
  /** Erst stehen bleiben, dann bewegen, von Anteil v bis n des Flugs. kurve: Name fürs CSS oder eine Feder */
  const lauf = (el, bild, kurve, v = 0, n = 1) => {
    if (!el) return; const stufen = typeof kurve === 'function' ? 22 : 1; const k = [{ ...bild(0), offset: 0 }];
    for (let i = 0; i <= stufen; i += 1) k.push({ ...bild(stufen > 1 ? kurve(i / stufen) : i), offset: Math.min(1, (halt + flug * (v + (n - v) * (i / stufen))) / ganz), easing: stufen > 1 || i ? 'linear' : kurve });
    k.push({ ...bild(1), offset: 1 }); bahnen.push(el.animate(k, { duration: ganz, fill: 'forwards' }));
  };
  const $ = (s) => e.querySelector(s); e.style.pointerEvents = 'none'; const z = ruhig ? null : platz(); e.style.pointerEvents = 'auto'; const o = $('.sx').getBoundingClientRect();
  lauf($('.sw'), (p) => ({ opacity: 1 - p }), 'ease-out', 0, 0.42); lauf($('.si'), (p) => ({ opacity: 1 - p }), 'ease-out', 0, 0.42);
  if (z) {
    const k = z.b / o.width; const x = z.x - (o.left + o.width / 2); const y = z.y - (o.top + o.height / 2); const hoch = federweg(255, flug);
    // Zur Seite einen Hauch schneller als nach oben: So kommt er am Rand hoch und streift weder „Heute · Bereit“ noch das Datum
    lauf($('.sx'), (p) => ({ transform: `translate3d(${(x * p).toFixed(2)}px,0,0)` }), federweg(240, flug)); lauf($('.sy'), (p) => ({ transform: `translate3d(0,${(y * p).toFixed(2)}px,0)` }), hoch); lauf($('.ss'), (p) => ({ transform: `scale(${(1 + (k - 1) * p).toFixed(5)})` }), hoch);
    // Unterwegs übernimmt dasselbe kleine Bild, das auch in der Kopfzeile steht. Darum sieht man die Übergabe nicht.
    const i = new Image(); i.alt = ''; i.style.opacity = '0'; i.src = z.b <= 32 ? mini : klein; $('.ss').appendChild(i); lauf(i, (p) => ({ opacity: p }), 'linear', 0.3, 0.7); lauf($('.se > img'), (p) => ({ opacity: 1 - p }), 'linear', 0.7, 0.74);
  } else { lauf($('.ss'), (p) => ({ opacity: 1 - p, transform: `scale(${ruhig ? 1 : 1 + 0.04 * p})` }), 'ease-out', 0, 0.75); }
  // „Heute“ erscheint erst, wenn der Orca an den Texten vorbei ist
  lauf($('.sg'), (p) => ({ opacity: 1 - p }), 'cubic-bezier(.45,0,.55,1)', ruhig ? 0 : 0.48, 1);
  const frei = setTimeout(() => { e.style.pointerEvents = 'none'; }, halt); // ab hier gehört jeder Tipp der App
  e.addEventListener('pointerdown', () => { clearTimeout(frei); e.style.pointerEvents = 'none'; bahnen.forEach((b) => { if (b.currentTime < halt) b.currentTime = halt; }); }, { once: true });
  const schluss = () => { clearTimeout(not); (z ? gelandet : weg)(); }; const not = setTimeout(schluss, ganz + 700); Promise.all(bahnen.map((b) => b.finished)).then(schluss, schluss);
}

let gerufen = false;
/** Einmal rufen, wenn der erste Bildschirm der App gezeichnet ist */
export function startBereit() {
  if (gerufen) return; gerufen = true; const e = document.getElementById('start');
  // Beim Neuladen in derselben Sitzung wartet er unsichtbar. Er zeigt sich nur, wenn es länger dauert, damit nie eine weiße Seite steht.
  if (!e || e.dataset.still) { if (e) e.remove(); const r = document.getElementById('root'); if (r && r.animate) r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' }); return; }
  e.addEventListener('pointerdown', () => { e.dataset.eilig = '1'; }, { once: true });
  requestAnimationFrame(() => requestAnimationFrame(() => { try { abgang(e); } catch { weg(); } }));
}
