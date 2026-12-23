/* Der Orca als Bild (Menü, Kopfzeilen, App-Zeichen) und als Intro. Das Schwimmen selbst rechnet motor.js. */
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import atlas from './atlas.webp';
import klein from './orca-klein.webp';
import D from './orca.json';
import { orcaMotor } from './motor.js';
import wort from './wort.webp';
import wortKlein from './wort-klein.webp';

export const OrcaBild = ({ size = 40, className = '', ziel = false, style }) => <img src={klein} alt="" width={size} height={size} draggable={false} data-orca-ziel={ziel ? '' : undefined} className={`block shrink-0 select-none ${className}`} style={{ width: size, height: size, ...style }} />;
/** Schriftzug aus dem Logo. Klein und in Kopfzeilen die kräftigere Fassung, damit man ihn lesen kann. */
export const OrcaWort = ({ height = 30, hell = false, glas = false, className = '' }) => <img src={glas ? wort : wortKlein} alt="Orcaloo" draggable={false} className={`block shrink-0 select-none ${className}`} style={{ height, width: height * (720 / 204), filter: hell ? 'brightness(0) invert(1)' : undefined }} />;
export const TabOrca = ({ size = 24, className = '' }) => <OrcaBild size={size + 4} className="-m-[2px] transition-opacity duration-300" style={{ opacity: /obsidian/.test(className) ? 1 : 0.5 }} />;

const HEUTE = () => new Date().toDateString(); const MERK = 'orcaloo.intro';
/** Einmal am Tag das große Intro, sonst (z. B. beim Aktualisieren) die kurze Runde. ?intro zeigt immer das große. */
const welches = () => { try { if (/[?&]intro\b/.test(location.search)) return 'lang'; return localStorage.getItem(MERK) === HEUTE() ? 'kurz' : 'lang'; } catch { return 'lang'; } };
export const orcaRuf = () => { try { window.dispatchEvent(new CustomEvent('orca-intro')); } catch { /* alte Browser */ } };

/* Läuft im eigenen Thread, wenn der Browser das kann. Sonst dieselbe Schleife auf der Seite. */
function schleife(M, canvas, bild, opt, melde) {
  const m = M(canvas, D_(), bild, opt); if (!m) { melde('fehler'); return () => {}; }
  let t = 0, alt = 0, tempo = 1, raus = 0, aus = false, gehalten = false, wortDa = false, erste = true;
  function D_() { return opt.D; }
  const naechst = typeof requestAnimationFrame === 'function' ? (f) => requestAnimationFrame(f) : (f) => setTimeout(() => f(performance.now()), 16);
  const lauf = (jetzt) => {
    if (aus) return; const d = alt ? Math.min(0.05, (jetzt - alt) / 1000) : 0; alt = jetzt; t += d * (raus ? 1 : tempo);
    m.zeichne(t); if (erste) { erste = false; melde('da'); }
    if (!wortDa && t > m.wort) { wortDa = true; melde('wort'); }
    if (!gehalten && t > m.halt) { gehalten = true; tempo = 1; melde('halt'); }
    if (raus && t > raus) { aus = true; melde('fertig'); return; }
    naechst(lauf);
  };
  naechst(lauf);
  return (n) => { if (n.eil) tempo = 3.6; else if (n.geh) { const [x, y, b] = n.geh; const dauer = b ? 0.85 : 0.6; m.geh(x, y, b, t, dauer); raus = t + dauer; } else if (n.aus) { aus = true; m.ende(); } };
}

function starte(canvas, opt, melde) {
  opt.D = D; let zu = () => {};
  const hier = async () => { const b = await (await fetch(atlas)).blob(); const i = await createImageBitmap(b, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }).catch(() => createImageBitmap(b)); zu = schleife(orcaMotor, canvas, i, opt, melde); };
  let fern = false; try { fern = typeof OffscreenCanvas !== 'undefined' && !!canvas.transferControlToOffscreen && !!new OffscreenCanvas(1, 1).getContext('webgl2'); } catch { /* dann hier */ }
  if (!fern) { hier().catch(() => melde('fehler')); return (n) => zu(n); }
  const text = `const M=${orcaMotor.toString()};const S=${schleife.toString()};let zu;onmessage=async(e)=>{const n=e.data;if(!n.c){if(zu)zu(n);return}try{const b=await(await fetch(n.atlas)).blob();const i=await createImageBitmap(b,{premultiplyAlpha:'premultiply',colorSpaceConversion:'none'}).catch(()=>createImageBitmap(b));zu=S(M,n.c,i,n.opt,(x)=>postMessage(x))}catch(x){postMessage('fehler')}}`;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' })); const w = new Worker(url); w.onmessage = (e) => melde(e.data); w.onerror = () => melde('fehler');
  const c = canvas.transferControlToOffscreen(); w.postMessage({ c, opt, atlas }, [c]);
  return (n) => { w.postMessage(n); if (n.aus) { setTimeout(() => w.terminate(), 200); URL.revokeObjectURL(url); } };
}

function Intro({ art, bereit, onWeg }) {
  const box = useRef(null); const lein = useRef(null); const ruf = useRef(() => {}); const [da, setDa] = useState(false); const [satz, setSatz] = useState(0); const [geht, setGeht] = useState(false); const [still, setStill] = useState(false); const [platz, setPlatz] = useState(null);
  const lage = useRef({ halt: false, raus: false, weg: false }); const fertig = useRef(onWeg); fertig.current = onWeg; const bereitR = useRef(bereit); bereitR.current = bereit;
  const schluss = () => { const l = lage.current; if (l.weg) return; l.weg = true; document.documentElement.classList.remove('orca-fliegt'); requestAnimationFrame(() => requestAnimationFrame(() => fertig.current())); };
  const raus = () => {
    const l = lage.current; if (l.raus || !l.halt || !bereitR.current) return; l.raus = true; setGeht(true); setSatz(0);
    const b = box.current.getBoundingClientRect(); const f = b.width / box.current.offsetWidth || 1;
    const z = [...document.querySelectorAll('[data-orca-ziel]')].map((e) => e.getBoundingClientRect()).find((r) => r.width > 8 && r.top >= b.top - 4 && r.bottom <= b.bottom + 4 && r.left >= b.left - 4 && r.right <= b.right + 4);
    ruf.current({ geh: z ? [(z.left + z.width / 2 - b.left) / f, (z.top + z.height / 2 - b.top) / f, z.width / f] : [0, 0, 0] });
  };
  const rausR = useRef(raus); rausR.current = raus;
  useEffect(() => { rausR.current(); }, [bereit]);
  useEffect(() => {
    const W = box.current.offsetWidth, H = box.current.offsetHeight, dpr = Math.min(2.5, window.devicePixelRatio || 1); const c = lein.current; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); document.documentElement.classList.add('orca-fliegt');
    setPlatz(H / 2 - H * 0.045 + (1490 - 770) * (Math.min(W * 0.62, 330, H * 0.36) / 1187));
    const ersatz = () => { if (lage.current.weg || lage.current.halt) return; setStill(true); setDa(true); document.documentElement.classList.remove('orca-fliegt'); setTimeout(schluss, 1300); };
    const melde = (n) => { if (n === 'da') { setDa(true); try { localStorage.setItem(MERK, HEUTE()); } catch { /* privat */ } } else if (n === 'wort') setSatz(1); else if (n === 'halt') { lage.current.halt = true; rausR.current(); } else if (n === 'fertig') schluss(); else if (n === 'fehler') ersatz(); };
    let da_ = false; const uhr = setTimeout(() => { if (!da_) ersatz(); }, 3500); const notaus = setTimeout(() => { bereitR.current = true; lage.current.halt = true; rausR.current(); setTimeout(schluss, 1600); }, 11000);
    try { ruf.current = starte(c, { w: W, h: H, dpr, art }, (n) => { if (n === 'da') da_ = true; melde(n); }); } catch { ersatz(); }
    return () => { clearTimeout(uhr); clearTimeout(notaus); ruf.current({ aus: 1 }); document.documentElement.classList.remove('orca-fliegt'); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={box} data-splash="" data-orca-art={art} role="presentation" onPointerDown={() => ruf.current({ eil: 1 })} className="absolute inset-0 z-[1195] overflow-hidden" style={{ background: geht && !still ? 'transparent' : '#FBFBFC', pointerEvents: geht ? 'none' : 'auto', touchAction: 'none' }}>
      <canvas ref={lein} aria-hidden="true" className="absolute inset-0 h-full w-full" style={{ opacity: da && !still ? 1 : 0, transition: 'opacity .12s' }} />
      {still && <div className="absolute inset-0 flex flex-col items-center justify-center pb-[9%]"><OrcaBild size={190} /><OrcaWort height={66} glas className="mt-1" /></div>}
      {art === 'lang' && platz && <p className="serif pointer-events-none absolute inset-x-6 text-center text-f20 text-graphit" style={{ top: platz + 26, opacity: satz, transform: satz ? 'none' : `translate3d(0,${geht ? 0 : 10}px,0)`, transition: geht ? 'opacity .25s' : 'opacity .8s, transform .9s cubic-bezier(.22,1,.36,1)' }}>Keiner trainiert allein.</p>}
    </div>
  );
}

/** Intro beim Öffnen. Nach längerer Pause nur ganz kurz das Zeichen. */
export function OrcaStart({ bereit = true }) {
  const ruhig = useReducedMotion(); const [art, setArt] = useState(() => (ruhig ? 'still' : welches())); const [n, setN] = useState(0);
  useEffect(() => { const f = () => { setN((x) => x + 1); setArt(ruhig ? 'still' : 'lang'); }; window.addEventListener('orca-intro', f); return () => window.removeEventListener('orca-intro', f); }, [ruhig]);
  useEffect(() => {
    let weg = 0; const f = () => { if (document.hidden) weg = Date.now(); else if (weg && Date.now() - weg > 30000 && !document.querySelector('[role="dialog"]')) setArt((a) => a || 'still'); };
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f);
  }, []);
  useEffect(() => { if (art !== 'still') return undefined; const t = setTimeout(() => setArt(''), 850); return () => clearTimeout(t); }, [art]);
  if (!art) return null;
  if (art === 'still') return <div data-splash="" role="presentation" className="orca-still pointer-events-none absolute inset-0 z-[1195] flex flex-col items-center justify-center pb-[9%]" style={{ background: '#FBFBFC' }}><OrcaBild size={150} /><OrcaWort height={52} glas className="mt-1" /></div>;
  return <Intro key={n} art={art} bereit={bereit} onWeg={() => setArt('')} />;
}
