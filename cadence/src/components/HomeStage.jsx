/* Die Bühne auf „Heute“: drei Skulpturen aus Glas, die frei im Weiß stehen. Wischen wechselt, langes Drücken macht daraus Kacheln, die man umsortiert wie auf dem iPhone. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Hand, Plus } from 'lucide-react';
import { de, useNow } from '../core/basis.jsx';
import { Haptics, fx } from '../core/fx.js';
import { sprache } from '../lib/i18n.js';
import { EINSAETZE, besserNaechste, eigeneWorkouts, ergebnis, laedtEin, pactZeile } from '../lib/pacts.js';
import { Z, binde, schiedsrichter } from '../lib/gestureArbitrator.js';
import { FEDERN, clamp, feder, reducedMotion, rubberBand, zielSeite } from '../lib/springPhysics.js';
import { actCal } from '../training/analyse.js';
import { beispielWoche, buehne, ordneBuehne, wochenBild } from '../lib/wochenBild.js';
import { noteVon } from '../lib/workoutCoach.js';
import { Press, useApp } from '../ui/kit.jsx';
import { wortVon } from '../takt/einheiten.ts';
import { rivaleKopf } from '../zweiter/zweiter.ts';
import { bringeMit } from '../zweiter/Zweiter.jsx';
import { GlasWelle, TagesKopf, zeitText } from './stage/GlasWelle.jsx';
import { Kacheln } from './stage/Kacheln.jsx';
import { PactBogen } from './stage/PactBogen.jsx';
import { RivalenWaage } from './stage/RivalenWaage.jsx';

const LEER = { units: 0, word: 3 };
/** Eine Woche, eine Zählung: Kopfzeile, Glasband und Zahlen-Seite lesen dasselbe */
export function useWoche(woche = 0) {
  const { data, profile } = useApp(); const now = useNow(60000); const acts = data.activities || []; const tag = new Date(now).toDateString();
  return useMemo(() => wochenBild(data, { woche, note: (a) => noteVon(a, acts), kcal: (a) => actCal(a, profile.body) }), [data.activities, data.stunden, profile.body, tag, woche]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** „4,2 Std. · Ø 8,1“ oder ein ruhiger Satz */
export const wochenText = (b, da = true) => (b.n ? <><span className="tnum">{zeitText(b.min)}</span>{b.note > 0 && <span className="tnum"> · Ø {de(b.note)}</span>}</> : da ? 'Woche · noch leer' : 'Woche · lädt');

/** lang = eigener Einsatz mit vielen Buchstaben: kleiner, damit er in eine Zeile passt und die Skulptur ihren Platz behält */
const Titel = ({ children, unter, lang = false }) => <div className={`${lang ? 'px-5' : 'px-8'} text-center`}><h2 className={`serif line-clamp-2 -mb-[3px] -mt-1 pb-[3px] pt-1 leading-[1.2] [overflow-wrap:anywhere] ${lang ? 'text-f18' : 'text-f24'}`}>{children}</h2><p className="tnum mt-1 text-f14 leading-[1.35] text-grau">{unter}</p></div>;

/** „1 Workout zählt nicht“: nur, wenn die eigene Woche mehr Workouts hat als der Pact, und nur mit Grund */
function useNichtGezaehlt(p) {
  const { data } = useApp(); const now = useNow(60000); const acts = data.activities || [];
  return useMemo(() => { const ich = p && p.beginn <= now && p.ende > now && p.leute.find((x) => x.ich); if (!ich) return 0; const l = eigeneWorkouts(acts, p, (a) => noteVon(a, acts)); const mit = l.filter((x) => x.grund).length; const alt = l.filter((x) => now - x.start - x.min * 60000 > 600000).length; return Math.max(mit, alt - ich.n); }, [acts, p, now]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** Solange der Server noch nicht geantwortet hat: der Umriss, keine Frage */
const Geruest = ({ rund = false }) => <div className="flex h-full flex-col items-center justify-center pb-4" data-geruest="" aria-busy="true"><span className="h-[26px] w-[128px] rounded-full bg-dunst" /><span className="mt-3 h-[14px] w-[176px] rounded-full bg-dunst" /><span className={`mt-9 border-[14px] border-dunst ${rund ? 'h-[214px] w-[214px] rounded-full' : 'h-0 w-[260px] rounded-full border-y-[7px]'}`} /></div>;
function PactAnsicht({ p, bereit, laeuft, fertig, k, W, H, aktiv, griff, onAuf, onNeu, nicht = 0, onNicht }) {
  const now = useNow(30000); sprache();
  if (!p && !bereit) return <Geruest rund />;
  if (!p) return (
    <div className="flex h-full flex-col items-center justify-center px-6 pb-4 text-center">
      <h2 className="serif text-f28 leading-[1.12]">{besserNaechste() ? 'Worum geht’s nächste Woche?' : 'Worum geht’s diese Woche?'}</h2><p className="mt-2 text-f14 text-grau">Wer das Ziel verfehlt, lädt ein.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-2.5" role="group" aria-label="Einsatz wählen">{EINSAETZE.map((x) => <Press key={x} onClick={() => onNeu(x)} className="soft klar flex h-[48px] items-center rounded-full px-6 text-f16 font-semibold">{x}</Press>)}</div>
      <Press onClick={() => onNeu('eigen')} className="mt-3 flex h-[44px] items-center gap-1.5 rounded-full px-5 text-f16 font-medium text-grau"><Plus size={16} /> Eigenes Ziel</Press>
    </div>
  );
  const e = fertig ? ergebnis(p) : null; const luft = Math.round(clamp((H - 372) * 0.34, 0, 34)); const rest = Math.max(0, Math.round((H - 58 - luft - 300 * k) / 2));
  return (
    <div className="relative flex h-full flex-col justify-center" style={{ gap: luft, paddingBottom: nicht ? 34 : 0 }}>
      <Titel lang={!fertig && p.einsatz.length > 26} unter={fertig ? <>Letzte Woche · <span translate={EINSAETZE.includes(p.einsatz) ? undefined : 'no'}>{p.einsatz}</span></> : pactZeile(p, now)}>{fertig ? laedtEin(e) : <span translate={EINSAETZE.includes(p.einsatz) ? undefined : 'no'}>{p.einsatz}</span>}</Titel>
      <PactBogen key={p.id} ref={griff} p={p} laeuft={laeuft} vorbei={fertig} k={k} W={W} hoch={luft - 2} tief={rest} aktiv={aktiv} onAuf={onAuf} />
      {nicht > 0 && <button type="button" onClick={onNicht} data-nicht={nicht} className="tap absolute inset-x-6 bottom-0 flex h-[36px] [@media(max-height:600px)]:hidden items-center justify-center gap-1 text-f14 text-grau"><span className="truncate">{nicht === 1 ? '1 Workout zählt nicht' : `${nicht} Workouts zählen nicht`}</span><span aria-hidden>·</span><span className="shrink-0 font-medium text-graphit">Grund ansehen</span></button>}
    </div>
  );
}
function RivalenAnsicht({ r, bereit, letzte, k, W, H, aktiv, griff, onAuf, onFinde, onIch, grund }) {
  // Noch kein Rivale? Dann ist dein erster Gegner deine letzte Woche. Echte Zahlen, niemand erfunden.
  const { data, profile } = useApp(); const diese = useWoche(0); const davor = useWoche(-1); const ziel = wortVon(profile); const frueher = Math.max(davor.n, new Set((data.vorab || []).filter((x) => x.start >= davor.von && x.start < davor.bis).map((x) => new Date(x.start).toDateString())).size); const selbst = !r && !letzte && (diese.n > 0 || frueher > 0);
  const now = useNow(60000); if (!r && !letzte && !bereit) return <Geruest />; const kopf = selbst ? { titel: 'Du gegen letzte Woche', unter: diese.n > frueher ? 'Du liegst vorn' : diese.n === frueher ? 'Gleichstand' : frueher - diese.n === 1 ? 'Noch 1 Workout bis zum Gleichstand' : `Noch ${frueher - diese.n} Workouts bis zum Gleichstand` } : r ? rivaleKopf(r.seit, r.bis, now) : letzte ? { titel: letzte.offen ? 'Reveal' : 'Kein Reveal', unter: letzte.offen ? 'Dein Umschlag ist offen' : 'Neue Woche, neuer Rivale' } : { titel: 'Dein Rivale', unter: grund === 'erst_trainieren' ? 'Ab deinem ersten Workout' : 'Sieben Tage, ein Unbekannter auf deinem Level' };
  return (
    <div className="flex h-full flex-col justify-center pb-3" style={{ gap: clamp((H - 250) * 0.42, 6, 40) }}>
      <Titel unter={kopf.unter}>{kopf.titel}</Titel>
      <div>
        <RivalenWaage ref={griff} ich={r ? r.ich : selbst ? { units: diese.n, word: ziel } : LEER} er={r ? r.andere : selbst ? { units: frueher, word: ziel } : LEER} leer={!r && !selbst} nameEr={r && r.name ? r.name : selbst ? 'Vorwoche' : 'Rivale'} k={k} W={W} aktiv={aktiv} onAuf={r || letzte ? onAuf : selbst ? onIch : onFinde} />
        {!r && !letzte && <div className="mt-6 flex justify-center"><Press onClick={onFinde} className="soft klar flex h-[48px] items-center rounded-full px-6 text-f16 font-semibold">Jemanden herausfordern</Press></div>}
      </div>
    </div>
  );
}
const PUNKT = <span aria-hidden className="mx-[7px] text-nebel max-[389px]:mx-[5px] max-[359px]:mx-[3px]">·</span>;
function WochenAnsicht({ bild, k, W, H, aktiv, griff, onAuf, onNote }) {
  const { data, profile, geladen } = useApp(); const neu = geladen.acts && !bild.n && !(data.activities || []).length && !(data.stunden || []).length; const tagHeute = bild.heute; const probe = useMemo(() => (neu ? beispielWoche(profile.sports) : null), [neu, profile.sports, tagHeute]); // eslint-disable-line react-hooks/exhaustive-deps
  const oben = clamp((H - 380) * 0.2, 0, 22); const [tag, setTag] = useState(Math.max(0, bild.heute)); const z = bild.tage[tag] || bild.tage[0];
  return (
    <div className="flex h-full flex-col justify-between" style={{ paddingTop: oben }}>
      {probe ? <div className="px-6" data-beispiel=""><h2 className="serif text-f24 leading-[1.25]">So sieht deine Woche aus.</h2><p className="mt-1 text-f14 leading-[1.4] text-grau">Ein Beispiel. Ab deinem ersten Workout ist es deine.</p></div> : <TagesKopf tag={z} />}
      <div className={probe ? 'opacity-60' : undefined}><GlasWelle key={probe ? 'beispiel' : 'echt'} ref={griff} bild={probe || bild} k={k} W={W} H={H - oben - 58 - 54} aktiv={aktiv} onAuf={probe ? () => onAuf(null, 'woche') : onAuf} onTag={setTag} /></div>
      <div className="mx-6 flex h-[52px] shrink-0 items-center border-y hair text-f16 max-[389px]:text-f14 max-[359px]:mx-5 max-[359px]:text-f14" data-woche="">
        <button type="button" onClick={() => onAuf(null, 'woche')} className="tap flex h-full min-w-0 items-center text-left"><span className="tnum truncate">Woche{bild.n ? <>{PUNKT}{zeitText(bild.min)}{PUNKT}{bild.arten.length === 1 ? '1 Sportart' : `${bild.arten.length} Sportarten`}</> : <>{PUNKT}{geladen.acts ? 'noch leer' : 'lädt'}</>}</span></button>
        {bild.note > 0 && <button type="button" onClick={onNote} aria-label={`Durchschnitt ${de(bild.note)} von 10. Coach-Analyse öffnen`} className="tap tnum flex h-full min-w-[72px] flex-1 shrink-0 items-center whitespace-nowrap">{PUNKT}Ø {de(bild.note)}</button>}
      </div>
    </div>
  );
}

const SORT = 'cadence.v2.sortierhinweis';
export function HomeStage({ bild, aktiv = true, onPact, onRivale, onWoche, onNote, onNeu, onAnsicht }) {
  const { pacts, zweiter, profile, notify, ladeEin } = useApp(); const still = reducedMotion(); const box = useRef(null); const bahn = useRef(null); const [mass, setMass] = useState({ W: 393, H: 414 }); const { W } = mass; const hoehe = mass.H - 22; const [wahl, setWahl] = useState(buehne.lies); const [ansicht, setAnsicht] = useState(null); const [wackel, setWackel] = useState(false); const [gesehen, setGesehen] = useState(() => new Set());
  const p = pacts.letzte || pacts.da || pacts.bald; const fertig = !!pacts.letzte; const nicht = useNichtGezaehlt(fertig ? null : p); const unten = nicht ? 34 : 0; const r = zweiter.jetzt; const l = zweiter.letzte;
  // Bis der Server geantwortet hat, gilt, was beim letzten Mal vorn war. So springt nichts.
  const bereit = pacts.bereit && zweiter.bereit; const merk = useRef(buehne.zuletzt()); const reihung = ordneBuehne({ pact: bereit ? !!p : merk.current === 'pact', rivale: bereit ? !!(r || l) : merk.current === 'rivale', rivaleDa: zweiter.an !== false, wahl }); const { reihe } = reihung;
  const jetzt = ansicht && reihe.includes(ansicht) ? ansicht : reihe[0]; const i = reihe.indexOf(jetzt);
  useEffect(() => { if (bereit) buehne.merkeStart(reihe[0]); }, [bereit, reihe[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setGesehen((s) => (s.has(jetzt) ? s : new Set([...s, jetzt]))); if (onAnsicht) onAnsicht(jetzt); }, [jetzt]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => setGesehen(new Set(reihe)), 1600); return () => clearTimeout(t); }, [reihe.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const e = box.current; if (!e) return undefined; const m = () => { const b = Math.max(280, e.clientWidth); const h = Math.max(300, e.clientHeight); setMass((x) => (x.W === b && Math.abs(x.H - h) < 1 ? x : { W: b, H: h })); }; m(); const o = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(m) : null; if (o) o.observe(e); return () => o && o.disconnect(); }, []);
  // Beim zweiten Öffnen einmal verraten, dass sich die drei Ansichten sortieren lassen
  useEffect(() => {
    if (!aktiv || !bereit || reihe.length < 2) return undefined; let n = 0; try { n = Number(localStorage.getItem(SORT)) || 0; } catch { return undefined; } if (n >= 2) return undefined;
    const h = setTimeout(() => { try { localStorage.setItem(SORT, String(n + 1)); } catch { /* privater Modus */ } if (n === 1) notify('Halte gedrückt, um zu sortieren', Hand); }, 5000); return () => clearTimeout(h);
  }, [aktiv, bereit]); // eslint-disable-line react-hooks/exhaustive-deps
  /* ── Wischen mit Schwung ─ */
  const z = useRef({}); z.current = { reihe, i, W, jetzt, wackel }; const kachel = useRef(null);
  const griffe = { pact: useRef(null), rivale: useRef(null), woche: useRef(null) }; const S = useRef(null); if (!S.current) S.current = { x: feder(0, FEDERN.seite), reihe: '' }; const st = S.current;
  const zeichne = () => { const b = bahn.current; if (!b) return; b.style.transform = `translate3d(${(-st.x.x).toFixed(2)}px,0,0)`; const breit = z.current.W || 393; for (let j = 0; j < b.children.length; j += 1) b.children[j].style.opacity = clamp(1.3 - 1.36 * Math.abs(st.x.x / breit - j), 0, 1).toFixed(3); };
  // Dem Finger folgt das Skript. Das Einrasten danach ist ein CSS-Übergang auf dem Grafikchip, damit es auch im Stromsparmodus nicht ruckelt.
  const weich = (an) => { const b = bahn.current; if (!b) return; const u = an ? '.44s cubic-bezier(.32,.72,0,1)' : ''; b.style.transition = u && `transform ${u}`; for (const c of b.children) c.style.transition = u && `opacity ${u}`; };
  const fahre = (ziel) => { const b = bahn.current; st.x.release(0); st.x.set(ziel); st.x.awake = false; if (!b) return; void b.offsetWidth; weich(true); zeichne(); };
  const greif = () => { const b = bahn.current; if (b && b.style.transition) { const m = new DOMMatrix(getComputedStyle(b).transform); st.x.set(-m.m41); weich(false); zeichne(); } st.x.grab(); };
  useLayoutEffect(() => { const ziel = i * W; const key = `${reihe.join()}|${W}`; if (still || st.reihe !== key) { st.reihe = key; weich(false); st.x.set(ziel); st.x.awake = false; zeichne(); } else if (!st.x.held && st.x.x !== ziel) fahre(ziel); }, [i, W, reihe.join(), wackel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = box.current; if (!el) return undefined; let ab = 0; const g = () => griffe[z.current.jetzt].current; let raf = 0;
    const a = schiedsrichter({
      start: (e) => { const h = g(); if (h && h.ab) h.ab(e); el.classList.add('beruehrt'); },
      bewegt: (e) => {
        if (e.z === Z.OBJECT_DRAG || e.z === Z.WAVE_SCRUB) { const h = g(); if (h) h.zieh(e); return; }
        if (e.z === Z.LONG_PRESS_WIGGLE) { if (kachel.current) kachel.current.fuehre(z.current.jetzt, e); return; } // derselbe Finger zieht gleich weiter
        if (e.z !== Z.HORIZONTAL_SWIPE) return; const { reihe: q, i: k, W: b } = z.current; if (!st.x.held) { greif(); ab = st.x.x + e.dx; }
        let x = ab - e.dx; const max = (q.length - 1) * b; if (x < 0) x = rubberBand(x, b); else if (x > max) x = max + rubberBand(x - max, b); st.x.move(x); zeichne(); void k;
      },
      ende: (e) => {
        el.classList.remove('beruehrt'); if (e.z === Z.LONG_PRESS_WIGGLE) { if (kachel.current) kachel.current.lass(); return; } if (e.z === Z.OBJECT_DRAG || e.z === Z.WAVE_SCRUB) { const h = g(); if (h) h.lass(e); return; }
        if (e.z !== Z.HORIZONTAL_SWIPE) return; const { reihe: q, i: k, W: b } = z.current; const n = e.abbruch ? k : zielSeite({ seite: k, weg: -(st.x.x - k * b), v: e.vx, breite: b, n: q.length }); fahre(n * b); if (n !== k) { Haptics.micro(); setAnsicht(q[n]); }
      },
      lang: () => { Haptics.tap('medium'); setWackel(true); },
    });
    const licht = (e) => { if (raf || still) return; raf = requestAnimationFrame(() => { raf = 0; const r0 = el.getBoundingClientRect(); el.style.setProperty('--n', clamp(((e.clientX - r0.left) / r0.width) * 2 - 1, -1, 1).toFixed(3)); }); }; const ruhe = () => el.style.setProperty('--n', '0');
    const was = (e) => { if (z.current.wackel) return null; const o = e.target.closest && e.target.closest('[data-objekt]'); if (o) return { ziel: 'objekt', was: o.dataset.objekt }; const h = g(); return { ziel: e.target.closest && e.target.closest('[data-band]') && h && h.trifft && h.trifft({ x: e.clientX, y: e.clientY }) ? 'band' : '' }; };
    const los = binde(el, a, was); el.addEventListener('pointermove', licht, { passive: true }); el.addEventListener('pointerleave', ruhe); el.addEventListener('pointerup', ruhe);
    return () => { los(); cancelAnimationFrame(raf); el.removeEventListener('pointermove', licht); el.removeEventListener('pointerleave', ruhe); el.removeEventListener('pointerup', ruhe); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const an = (x) => aktiv && !wackel && x === jetzt;
  const inhalt = (x) => (x === 'pact' ? <PactAnsicht p={p} bereit={pacts.bereit} fertig={fertig} laeuft={!!pacts.da} k={clamp(Math.min((hoehe - unten - 64) / 304, W / 378), 0.62, 1.08)} W={W} H={hoehe - unten} nicht={nicht} onNicht={() => onPact(p, false, true)} aktiv={an('pact')} griff={griffe.pact} onAuf={() => onPact(p, fertig)} onNeu={onNeu} />
    : x === 'rivale' ? <RivalenAnsicht r={r} bereit={zweiter.bereit} letzte={l} grund={zweiter.grund} k={1} W={W} H={hoehe} aktiv={an('rivale')} griff={griffe.rivale} onAuf={onRivale} onIch={() => onWoche(null, 'woche')} onFinde={() => bringeMit(profile, notify, ladeEin)} />
      : <WochenAnsicht bild={bild} k={clamp((hoehe - 130) / 322, 0.5, 1.06)} W={W} H={hoehe} aktiv={an('woche')} griff={griffe.woche} onAuf={onWoche} onNote={onNote} />);
  const name = { pact: 'Pact', rivale: 'Rivale', woche: 'Tag & Woche' };
  const fertigSortiert = (neu, aus) => { buehne.merke(neu, aus); setWahl({ reihe: neu, aus }); setAnsicht(null); st.reihe = ''; setWackel(false); fx.tick(); };
  return (
    <section className={`buehne relative mt-1 min-h-[310px] flex-1 ${aktiv && !wackel ? '' : 'ruht'}`} data-noswipe="" aria-label="Deine Woche in Glas" ref={box}>
      {/* Die Skulptur bleibt im Wackel-Modus unsichtbar stehen: Der Finger, der sie gedrückt hält, gehört noch ihr.
          Nie „visible“ setzen, sonst scheint sie durch, sobald ein anderer Tab offen ist. */}
      <motion.div className="absolute inset-x-0 top-0 overflow-x-clip" aria-hidden={wackel} style={{ height: hoehe, overflowY: 'visible', pointerEvents: wackel ? 'none' : undefined, visibility: wackel ? 'hidden' : undefined, transitionProperty: 'visibility', transitionDuration: '0s', transitionDelay: wackel ? '.26s' : '0s' }} initial={false} animate={wackel ? { opacity: 0, scale: 0.86 } : { opacity: 1, scale: 1 }} transition={wackel ? { duration: 0.22 } : { type: 'spring', stiffness: 300, damping: 24 }}>
        <div ref={bahn} className="absolute inset-0" style={{ willChange: 'transform' }}>
          {reihe.map((x, j) => <div key={x} role="group" aria-roledescription="Ansicht" aria-label={name[x]} aria-hidden={x !== jetzt} data-ansicht={x} className="absolute inset-y-0" style={{ left: j * W, width: W, visibility: Math.abs(j - i) > 1 ? 'hidden' : undefined, pointerEvents: x === jetzt ? undefined : 'none' }} {...(x === jetzt ? {} : { inert: '' })}>{gesehen.has(x) && inhalt(x)}</div>)}
        </div>
      </motion.div>
      <AnimatePresence initial={false}>
        {wackel && <Kacheln key="kacheln" ref={kachel} reihung={reihung} hoehe={hoehe} W={W} stand={{ pact: p, fertig, rivale: r, woche: bild }} onFertig={fertigSortiert} />}
      </AnimatePresence>
      {!wackel && reihe.length > 1 && (
        <div className="absolute inset-x-0 bottom-0 flex h-[22px] items-end justify-center" role="tablist" aria-label="Ansicht wechseln">
          {reihe.map((x) => <button key={x} type="button" role="tab" aria-selected={x === jetzt} aria-label={name[x]} onClick={() => setAnsicht(x)} className="pfx flex h-[22px] items-end px-px"><span className="relative block h-[5px] w-[14px]"><span className="absolute left-[4.5px] top-0 h-[5px] w-[5px] rounded-full bg-[rgba(17,17,19,.18)] transition-opacity duration-300" style={{ opacity: x === jetzt ? 0 : 1 }} /><span className="absolute inset-0 rounded-full bg-[rgba(17,17,19,.72)]" style={{ opacity: x === jetzt ? 1 : 0, transform: `scaleX(${x === jetzt ? 1 : 0.36})`, transition: 'opacity .25s, transform .4s var(--feder)' }} /></span></button>)}
        </div>
      )}
    </section>
  );
}

