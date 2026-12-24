/* Skulptur 3 · Sieben Tage als Glasband: Jeder trainierte Tag hebt das Band zu einem Berg, egal in welcher Sportart. */
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { WD, de, sportWort } from '../../core/basis.jsx';
import { Haptics } from '../../core/fx.js';
import { t, wahl } from '../../lib/i18n.js';
import { clamp } from '../../lib/springPhysics.js';
import { luecken, tagPlaetze } from '../../lib/wochenBild.js';
import { TEXTUR } from '../LiquidGlassDefs.jsx';
import { GlasBand, RAND } from './glasBand.js';

const wt = (i) => WD[(i + 1) % 7].replace('.', '');
export const minText = (m) => (m >= 600 ? wahl(`${Math.floor(m / 60)} Std.`, `${Math.floor(m / 60)} h`, `${Math.floor(m / 60)} h`) : `${Math.round(m)} Min.`);
export const zeitText = (m) => (m < 60 ? `${Math.round(m)} Min.` : `${(Math.floor((m / 60) * 10 + 1e-6) / 10).toLocaleString(wahl('de-DE', 'en-GB', 'fr-FR'))} Std.`);
let messer = null; const breite = (s) => { try { if (!messer) messer = document.createElement('canvas').getContext('2d'); messer.font = '400 14px -apple-system, BlinkMacSystemFont, Inter, sans-serif'; return messer.measureText(s).width; } catch { return s.length * 7.4; } };

/** Kopf über dem Band: der Tag unter dem Finger, sonst heute */
export function TagesKopf({ tag }) {
  const wann = tag.heute ? 'Heute' : wt(tag.i); const sport = tag.sport ? sportWort(tag.sport) : ''; const n = tag.einheiten.length;
  return (
    <div className="px-6" aria-live="polite" data-tageskopf="">
      <h2 className="serif tnum truncate text-f24 leading-[1.25]">{t(wann)}<span> · </span>{tag.min > 0 ? minText(tag.min) : tag.heute ? 'Bereit' : tag.zukunft ? 'Kommt noch' : 'Frei'}</h2>
      <p className="tnum mt-1 h-[22px] truncate text-f14 leading-[1.4] text-grau">{tag.min > 0 ? <>{sport}{n > 1 && <> +{n - 1}</>}{tag.note > 0 && <> · Note {de(tag.note)}</>}{tag.kcal > 0 && <> · {tag.kcal} kcal</>}</> : tag.heute ? 'Noch kein Workout heute' : tag.zukunft ? 'Noch offen' : 'Kein Workout'}</p>
    </div>
  );
}

export const GlasWelle = forwardRef(function GlasWelle({ bild, k = 1, W = 393, H = 270, aktiv = true, onAuf, onTag }, ref) {
  const c = useRef(null); const band = useRef(null); const nah = useRef([]); const schild = useRef([]); const [, neu] = useState(0); const tage = bild.tage; const heute = Math.max(0, bild.heute); const plaetze = useMemo(() => tagPlaetze(tage), [tage]); const frei = useMemo(() => luecken(tage), [tage]);
  // Schilder: Der gewählte Tag steht immer ganz da, Nachbarn werden kurz, wenn es eng wird
  const [sel, setSel] = useState(heute); const lage = useRef({});
  const setze = (perlen) => {
    nah.current = perlen; const da = []; const reihe = tage.map((x) => x.i).filter((i) => tage[i].min > 0).sort((a, b) => (b === sel) - (a === sel) || (b === heute) - (a === heute) || tage[b].hoehe - tage[a].hoehe);
    const frei_ = (r) => !da.some((q) => r.x < q.x + q.b + 7 && r.x + r.b + 7 > q.x && r.y < q.y + 17 && r.y + 17 > q.y) && !perlen.some((q) => q.R > 2 && q.i !== r.i && Math.hypot(clamp(q.x, r.x, r.x + r.b) - q.x, clamp(q.y, r.y, r.y + 16) - q.y) < q.R + 2);
    reihe.forEach((i) => { const q = perlen[i]; const e = schild.current[i]; if (!q || !e) return; const lang = `${wt(i)} · ${t(sportWort(tage[i].sport))}`; let best = null; for (const [txt, dy] of [[lang, 0], [lang, -15], [wt(i), 0], [wt(i), -15], [wt(i), -30]]) { const b = breite(txt); const r = { i, txt, b, x: clamp(q.x - b / 2, 14, W - 14 - b), y: q.y - q.R - 24 + dy }; if (frei_(r)) { best = r; break; } best = best || r; } da.push(best); const l = lage.current[i]; if (!l || l !== best.txt) { lage.current[i] = best.txt; e.textContent = best.txt; } e.style.transform = `translate3d(${best.x.toFixed(1)}px,${Math.max(0, best.y).toFixed(1)}px,0)`; e.style.opacity = clamp((q.R / 19.5 / k - 0.55) * 3, 0, 1).toFixed(2); });
    frei.forEach((l, j) => { const e = schild.current[`f${j}`]; if (!e) return; const a = perlen[l.von]; const b = perlen[l.bis]; if (!a || !b) return; const heut = l.von === l.bis && tage[l.von].heute; const y = heut ? Math.min(a.oy - 40 * k, a.y - a.R - 20) : Math.min(a.oy, b.oy) - 26; const br = breite(e.textContent); const L = Math.max(14, (a.ab ?? 0) + 7); const R = Math.min(W - 14, (b.zu ?? W) - 5); const passt = heut || R - L >= br; const r = { i: -1, x: heut || !passt ? clamp((heut && a.R > 2 ? a.x : (a.ox + b.ox) / 2) - br / 2, 14, W - 14 - br) : clamp((a.ox + b.ox) / 2 - br / 2, L, R - br), y, b: br }; e.style.transform = `translate3d(${r.x.toFixed(1)}px,${y.toFixed(1)}px,0)`; const ok = passt && frei_(r); e.style.opacity = ok ? 1 : 0; if (ok) da.push(r); });
  };
  const ruf = useRef(setze); ruf.current = setze;
  useEffect(() => { let b = null; try { b = new GlasBand(c.current, TEXTUR, (p) => ruf.current(p.map((q, i) => { q.i = i; return q; }))); } catch (e) { console.warn('Glasband', e); return undefined; } band.current = b; b.zeige(aktiv); neu((n) => n + 1); return () => { b.weg(); band.current = null; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const erst = useRef(true); const bereit = !!band.current;
  useLayoutEffect(() => { if (band.current) band.current.groesse(W, H, k); }, [W, H, k, bereit]);
  useLayoutEffect(() => { if (band.current) { band.current.daten(tage, plaetze, erst.current); erst.current = false; band.current.waehle(sel); } }, [tage, plaetze, bereit]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (band.current) band.current.zeige(aktiv); }, [aktiv, bereit]);
  useEffect(() => { setSel(heute); }, [heute]);
  useEffect(() => { if (band.current) band.current.waehle(sel); if (onTag) onTag(sel); }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const naechster = (x) => { let b = -1; let d = 1e9; nah.current.forEach((q, i) => { const e = Math.abs((q.R > 2 ? q.x : q.ox) - x); if (e < d) { d = e; b = i; } }); return b; };
  const lokal = (e) => { const r = c.current.getBoundingClientRect(); return [(e.x - r.left) * ((W + 2 * RAND) / r.width) - RAND, (e.y - r.top) * (H / r.height)]; };
  useImperativeHandle(ref, () => ({
    /** Liegt der Finger auf dem Band oder einer Perle? */
    trifft(e) { const [x, y] = lokal(e); const b = band.current; if (!b || !nah.current.length) return false; const i = naechster(x); const q = nah.current[i]; if (!q) return false; const u = Math.min(...nah.current.map((p) => (p.R > 2 ? p.y - p.R : p.oy))); const linie = b.y0; return y > u - 16 && y < linie + 34 * k && (Math.hypot(q.x - x, q.y - y) < 60 * k || y > Math.min(q.oy, linie) - 70 * k); },
    ab(e) { const [x] = lokal(e); if (band.current) band.current.neige((x / W) * 2 - 1); },
    zieh(e) { const [x] = lokal(e); if (band.current) band.current.druecke(x, e.vx); const i = naechster(x); if (i >= 0 && i !== sel) { setSel(i); Haptics.micro(); } },
    lass() { if (band.current) band.current.los(); setSel(heute); },
  }), [sel, heute, W, H, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const auf = (e) => { const [x, y] = e.clientX ? lokal({ x: e.clientX, y: e.clientY }) : [-99, -99]; const i = nah.current.findIndex((q) => q.R > 2 && q.min > 0 && Math.hypot(q.x - x, q.y - y) < q.R + 13); if (band.current && x > -90) band.current.tippe(x); onAuf(i >= 0 ? i : null); };
  const sagt = tage.filter((x) => x.min > 0).map((x) => `${wt(x.i)} ${t(sportWort(x.sport))} ${x.min} Min.`).join(', ');
  return (
    <button type="button" onClick={auf} data-band="" className="pfx relative block w-full overflow-visible" style={{ height: H }} aria-label={`Tag und Woche öffnen. ${sagt || 'Noch kein Workout diese Woche'}`}>
      <canvas ref={c} aria-hidden className="pointer-events-none absolute top-0" style={{ left: -RAND, width: W + 2 * RAND, height: H }} />
      <span aria-hidden className="pointer-events-none absolute left-0 top-0 text-f14 leading-[17px]">
        {tage.map((x) => x.min > 0 && <span key={x.i} ref={(e) => { schild.current[x.i] = e; lage.current[x.i] = null; }} translate="no" className={`absolute left-0 top-0 whitespace-nowrap ${x.i === sel ? 'text-obsidian' : 'text-graphit'}`} style={{ opacity: 0 }} />)}
        {frei.map((l, j) => <span key={`f${l.von}`} ref={(e) => { schild.current[`f${j}`] = e; }} translate="no" className="absolute left-0 top-0 whitespace-nowrap text-grau" style={{ opacity: 0 }}>{l.von === l.bis ? (tage[l.von].heute ? wahl('Heute', 'Today', 'Auj.') : wt(l.von)) : `${wt(l.von)}–${wt(l.bis)}`}</span>)}
      </span>
    </button>
  );
});
