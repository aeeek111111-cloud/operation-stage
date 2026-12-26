import React from 'react';
import { createRoot } from 'react-dom/client';
import { absturz } from './src/core/melder.js';

/* Notnetz außerhalb von React: Bleibt #root nach einem Fehler leer (oder hängt am Boot-Platzhalter),
   erscheint eine sichtbare Fehlerseite statt einer weißen Seite. App.jsx wird erst danach geladen,
   damit auch Fehler beim Modulstart hier landen. */
const root = document.getElementById('root');
let shown = false;
function fatal(err, wait = 6) {
  const msg = String((err && err.message) || err || '').slice(0, 200);
  if (shown || /ResizeObserver loop/i.test(msg)) return;
  setTimeout(() => {
    const first = root && root.firstElementChild;
    if (shown || (first && first.id !== 'boot')) return; // UI steht → nichts überlagern
    if (first && wait > 0) { fatal(err, wait - 1); return; } // React mountet evtl. noch
    shown = true;
    const el = (tag, css, text) => { const n = document.createElement(tag); n.style.cssText = css; if (text) n.textContent = text; return n; };
    const box = el('div', 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 28px;text-align:center;background:#FBF9F4;color:#161618;font-family:-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif');
    box.id = 'cad-fatal';
    box.setAttribute('role', 'alert');
    const btn = 'width:100%;max-width:320px;height:50px;margin-top:10px;border:0;border-radius:999px;font:600 15.5px -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;cursor:pointer';
    const reload = el('button', `${btn};margin-top:22px;background:#161618;color:#fff`, 'Neu laden');
    const reset = el('button', `${btn};background:rgba(22,22,24,.06);color:#161618`, 'Hilft das nicht: App zurücksetzen');
    reload.onclick = () => location.reload();
    reset.onclick = () => {
      try { Object.keys(localStorage).filter((k) => k.startsWith('cadence.v2.')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
      location.reload();
    };
    box.append(
      el('p', 'margin:0;font-size:20px;font-weight:600;letter-spacing:-.02em', 'Kurz untergetaucht.'),
      el('p', 'margin:8px 0 0;max-width:320px;font-size:14px;line-height:1.4;color:#686C72', 'Orcaloo konnte nicht starten. Lade neu, deine Workouts und Chats sind gespeichert.'),
      reload,
      reset,
    );
    document.body.appendChild(box);
  }, 250);
}
window.onerror = (message, _src, _line, _col, error) => { absturz(error || message); fatal(error || message); };
window.addEventListener('unhandledrejection', (e) => { absturz(e.reason); fatal(e.reason); });

const los = () => import('./App.jsx').then(({ default: App }) => createRoot(root).render(<App />)).catch((e) => { absturz(e, 'Start'); fatal(e, 0); });
/* Der Start-Bildschirm steht schon im HTML. Erst zwei Bilder zeichnen lassen, dann rechnen: So ist seine Bewegung beim Grafikchip und läuft weiter, während hier die App startet. */
let an = false; const einmal = () => { if (!an) { an = true; los(); } };
/* Baut jemand die App unsichtbar in seine Seite ein, um dich auf unsere Knöpfe tippen zu lassen, zeigt sie dort nichts außer einem Link. */
const gerahmt = (() => { try { return window.self !== window.top; } catch { return true; } })() && !window.CADENCE_LOCAL_IMAGES;
if (gerahmt) { const a = document.createElement('a'); a.href = location.href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Orcaloo'; a.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#FBFBFC;color:#111113;font:600 17px -apple-system,system-ui,sans-serif'; const st = document.getElementById('start'); if (st) st.remove(); root.replaceChildren(a); }
else if (document.getElementById('start')) { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(einmal))); setTimeout(einmal, 250); } else einmal();
