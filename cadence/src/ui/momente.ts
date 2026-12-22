/* Zwei kurze Momente aus reinem DOM: das Ticket reißt an der Naht, das Obsidian-Siegel stempelt.
   Kein Layout, kein React-Zustand. Wer Bewegung reduziert hat, sieht nichts davon. */
import tokens from '../design/tokens.json';

const F = tokens.farben;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const MOMENTE_CSS = `
#mom-ebene{position:fixed;inset:0;z-index:1003;pointer-events:none}
.mom-haelfte{position:fixed;display:flex;align-items:center;justify-content:center;border-radius:18px;font:600 16px/1.2 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:${F.papier};background:linear-gradient(160deg,${F.graphit},${F.obsidian});box-shadow:0 14px 30px -14px rgba(22,22,24,.6)}
.mom-haelfte.is-l{clip-path:polygon(0 0,52% 0,48% 20%,52% 40%,48% 60%,52% 80%,48% 100%,0 100%)}
.mom-haelfte.is-r{clip-path:polygon(52% 0,100% 0,100% 100%,48% 100%,52% 80%,48% 60%,52% 40%,48% 20%)}
.mom-siegel{position:fixed;display:grid;place-items:center;border-radius:50%;background:radial-gradient(circle at 34% 28%,${F.graphit},${F.obsidian} 60%);box-shadow:inset 0 2px 3px rgba(255,255,255,.18),0 12px 26px -10px rgba(22,22,24,.6)}
.mom-siegel::before{content:"";position:absolute;inset:6px;border-radius:50%;border:1px solid rgba(234,223,200,.45)}
.mom-siegel i{font:400 40px/1 "Instrument Serif",ui-serif,Georgia,serif;font-style:normal;color:${F.champagner}}
`;

function ebene(): HTMLElement {
  let host = document.getElementById('mom-ebene');
  if (!host) {
    host = document.createElement('div');
    host.id = 'mom-ebene';
    host.setAttribute('aria-hidden', 'true');
    document.body.appendChild(host);
  }
  return host;
}

/** Das Ticket über dem Knopf reißt in zwei Hälften. */
export function reissTicket(el: Element | null | undefined, text = '') {
  if (!el || typeof document === 'undefined' || reduced()) return;
  const r = el.getBoundingClientRect();
  if (r.width < 20) return;
  const host = ebene();
  const [a, b] = (['l', 'r'] as const).map((side) => {
    const d = document.createElement('div');
    d.className = `mom-haelfte is-${side}`;
    Object.assign(d.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    d.textContent = text;
    host.appendChild(d);
    return d;
  });
  const o = { duration: 900, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' as FillMode };
  a.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-26px,18px) rotate(-7deg)', opacity: 0 }], o).onfinish = () => a.remove();
  b.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(30px,-10px) rotate(6deg)', opacity: 0 }], o).onfinish = () => b.remove();
}

/** Das Siegel stempelt in die Mitte des Knopfs. */
export function sealWax(el: Element | null | undefined) {
  if (!el || typeof document === 'undefined' || reduced()) return;
  const r = el.getBoundingClientRect();
  const s = document.createElement('div');
  const size = Math.min(84, r.height * 1.5);
  s.className = 'mom-siegel';
  Object.assign(s.style, { left: `${r.left + r.width / 2 - size / 2}px`, top: `${r.top + r.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
  s.innerHTML = '<i>A</i>';
  ebene().appendChild(s);
  s.animate(
    [
      { transform: 'scale(1.9) rotate(-14deg)', opacity: 0 }, { transform: 'scale(.94) rotate(2deg)', opacity: 1, offset: 0.4 },
      { transform: 'none', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1, offset: 0.85 }, { transform: 'scale(1.04)', opacity: 0 },
    ],
    { duration: 1500, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' },
  ).onfinish = () => s.remove();
}
