/* Der Wochenrückblick in der App: Film im Vollbild, danach mit einer Taste in die Story */
import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, RotateCcw, Share, X } from 'lucide-react';
import { BRAND } from '../../brand.js';
import { EASE } from '../core/basis.jsx';
import { Haptics, SoundEngine } from '../core/fx.js';
import { reducedMotion } from '../lib/springPhysics.js';
import { IconBtn, LayerCtx, Press, useApp } from '../ui/kit.jsx';
import { useWoche } from '../components/HomeStage.jsx';
import { wortVon } from '../takt/einheiten.ts';
import { filmDaten, gesehen, ladeFilm, teile, videoMerk } from './rueckblick.js';

const OBEN = 222; const UNTEN = 1672; // dazwischen liegt alles Wichtige des Films
function Buehne({ w, onClose }) {
  const { profile, notify } = useApp(); const bild = useWoche(w); const vor = useWoche(w - 1); const [d] = useState(() => filmDaten(bild, vor, wortVon(profile))); const [von] = useState(bild.von);
  const c = useRef(null); const film = useRef(null); const [stand, setStand] = useState('laedt'); const [lauf, setLauf] = useState(0); const [video, setVideo] = useState(() => videoMerk.lies(d.key)); const [prozent, setProzent] = useState(null); const [teilt, setTeilt] = useState(false); const sprung = useRef(false); const ruht = useRef(false); const stopp = useRef(false); const [aus, setAus] = useState(false); // aus = Film abgebrochen, das Bild reicht
  // Film abspielen
  useEffect(() => {
    let aus = false; let id = 0; let alt = 0; let t = 0; let n = 0; let gemeldet = 0; setStand('laedt');
    (async () => {
      try {
        const F = await ladeFilm(); if (aus) return; const e = c.current; const W = e.offsetWidth; const Hh = e.offsetHeight; const top = e.parentElement.querySelector('[data-oben]').offsetHeight; const unten = 178; const k = Math.min(W / F.B, (Hh - top - unten) / (UNTEN - OBEN)); const y = top + (Hh - top - unten - (UNTEN - OBEN) * k) / 2 - OBEN * k; const q = Math.min(window.devicePixelRatio || 1, 1.15 / k);
        const f = await F.Film.neu(d, { rand: Math.max(60, (W / k - F.B) / 2 + 20) }); if (aus) { f.weg(); return; } film.current = f; e.width = Math.round(W * q); e.height = Math.round(Hh * q); const g = e.getContext('2d'); const lage = [q * k, 0, 0, q * k, q * (W / 2 - 540 * k), q * y]; const ruhig = reducedMotion(); if (ruhig) t = f.dauer; setStand('laeuft'); gesehen.setze(von);
        const schritt = (jetzt) => {
          if (aus) return; id = requestAnimationFrame(schritt); if (ruht.current) { alt = 0; return; } const dt = alt ? Math.min(0.05, (jetzt - alt) / 1000) : 0; alt = jetzt; t += dt; if (sprung.current) { sprung.current = false; if (t < f.steht) t = f.steht + 0.7; } n += 1; if (t > f.dauer && n % 2) return;
          f.setze(ruhig ? f.dauer : t); g.setTransform(...lage); f.zeichne(g, { rand: 600 });
          while (gemeldet < f.ereignisse.length && f.ereignisse[gemeldet].t <= t) { const x = f.ereignisse[gemeldet]; gemeldet += 1; if (t - x.t > 0.25) continue; if (x.art === 'perle') { SoundEngine.crownTick(); Haptics.tap(); } else if (x.art === 'ab') Haptics.tap('light'); else if (x.art === 'logo') { SoundEngine.matchPulse(); Haptics.success(); } }
          if (t > f.steht + 0.5) setStand((s) => (s === 'laeuft' ? 'steht' : s));
        };
        id = requestAnimationFrame(schritt);
      } catch (e) { if (!aus) setStand(e && e.message === 'netz' ? 'netz' : 'fehler'); }
    })();
    return () => { aus = true; cancelAnimationFrame(id); if (film.current) { film.current.weg(); film.current = null; } };
  }, [lauf]); // eslint-disable-line react-hooks/exhaustive-deps
  // Steht das Schlussbild, rechnet das Handy den Film als Video. Vorher nicht, sonst würde es ruckeln.
  useEffect(() => {
    if (stand !== 'steht' || video || aus) return undefined; let weg = false; stopp.current = false; const h = setTimeout(async () => {
      try { const F = await ladeFilm(); if (weg || !(await F.videoGeht())) return; ruht.current = true; setProzent(0); const b = await F.zuVideo(d, { fertig: (p) => { if (!weg) setProzent(Math.round(p * 100)); }, halt: () => weg || stopp.current }); if (b) { videoMerk.setze(d.key, b); if (!weg) setVideo(b); } } catch (e) { console.warn('Rückblick-Video', e); } finally { ruht.current = false; if (!weg) setProzent(null); }
    }, 900);
    return () => { weg = true; ruht.current = false; clearTimeout(h); };
  }, [stand, video, aus]); // eslint-disable-line react-hooks/exhaustive-deps
  const bildDatei = async () => { const F = await ladeFilm(); const f = film.current; if (!f) throw new Error('film'); const x = document.createElement('canvas'); x.width = F.B; x.height = F.H; const g = x.getContext('2d'); if (f.t < f.poster) f.setze(f.poster); f.zeichne(g); return new Promise((ok, no) => { x.toBlob((b) => (b ? ok(b) : no(new Error('bild'))), 'image/jpeg', 0.95); }); };
  const gib = async (alsVideo) => { if (teilt) return; setTeilt(true); try { const r = alsVideo ? await teile(video, `${BRAND.SLUG}-woche.mp4`, 'video/mp4') : await teile(await bildDatei(), `${BRAND.SLUG}-woche.jpg`, 'image/jpeg'); if (r === 'gesichert') notify('Gesichert. Jetzt in Instagram hochladen.'); } catch { notify('Das hat gerade nicht geklappt.'); } finally { setTeilt(false); } };
  const fertig = stand === 'steht'; const baut = prozent !== null && !video;
  return (
    <motion.div role="dialog" aria-modal="true" aria-label="Wochenrückblick" data-rueckblick={stand} className="pointer-events-auto absolute inset-0 z-[70] overflow-hidden bg-papier" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
      <span className="absolute left-0 top-0 w-0" style={{ height: 'calc(var(--top) + 46px)' }} data-oben="" />
      <canvas ref={c} aria-hidden onClick={() => { if (stand === 'laeuft') sprung.current = true; }} className="absolute inset-0 h-full w-full transition-opacity duration-500" style={{ opacity: stand === 'laeuft' || fertig ? 1 : 0 }} />
      <p className="sr-only" aria-live="polite">{`${d.titel}, ${d.wann}. ${d.werte.map(([a, b]) => `${a} ${b}`).join(', ')}. ${d.satz}`}</p>
      <div className="absolute right-4" style={{ top: 'calc(var(--top) + 4px)' }}><IconBtn label="Schließen" onClick={onClose} size={40} tone="soft"><X size={18} /></IconBtn></div>
      {stand === 'laedt' && <div className="absolute inset-0 grid place-items-center"><Loader2 size={24} className="spin text-nebel" /></div>}
      {(stand === 'netz' || stand === 'fehler') && <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center"><p className="serif text-f28 leading-[1.14]">{stand === 'netz' ? 'Keine Verbindung.' : 'Dein Rückblick lädt gerade nicht.'}</p><Press onClick={() => setLauf((x) => x + 1)} className="ink rauch mt-6 h-[52px] rounded-full px-8 text-f16 font-semibold">Nochmal</Press></div>}
      <AnimatePresence>{fertig && (
        <motion.div key="teilen" className="absolute inset-x-0 bottom-0 px-6" style={{ paddingBottom: 'calc(var(--bot) + 18px)' }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: EASE }}>
          <Press disabled={teilt || baut} onClick={() => gib(!!video)} aria-live="polite" className={`${baut ? 'soft' : 'ink rauch'} flex h-[56px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold`}>{baut ? <span className="tnum">{`Dein Film wird fertig · ${prozent} %`}</span> : <><Share size={18} /> In Story teilen</>}</Press>
          <div className="mt-1 flex items-center justify-center gap-2 text-f14 font-medium text-grau">{(video || baut) && <button type="button" disabled={teilt} onClick={() => gib(false)} className="tap h-[44px] px-4">Nur als Bild</button>}{baut && <button type="button" onClick={() => { stopp.current = true; setAus(true); setProzent(null); }} className="tap h-[44px] px-4">Abbrechen</button>}{!baut && <button type="button" onClick={() => { setAus(false); setLauf((x) => x + 1); }} className="tap flex h-[44px] items-center gap-1.5 px-4"><RotateCcw size={14} /> Nochmal</button>}</div>
          <p className="text-center text-f14 text-graphit">Tipp auf Instagram, dann auf Story.</p>
        </motion.div>)}</AnimatePresence>
    </motion.div>
  );
}
/** offen = Woche (0, −1, …) oder null */
export function Rueckblick({ offen, onClose }) { const layer = useContext(LayerCtx); if (!layer) return null; return createPortal(<AnimatePresence>{offen !== null && <Buehne key="r" w={offen} onClose={onClose} />}</AnimatePresence>, layer); }
