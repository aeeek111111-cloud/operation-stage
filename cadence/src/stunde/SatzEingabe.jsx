/* Gewicht mitschreiben, freiwillig und mit einer Hand: Übung antippen, Gewicht und Wiederholungen stehen schon da, „+ Satz“ schreibt mit. */
import { useMemo, useState } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { fx } from '../core/fx.js';
import { letzterSatz, letztesMal, letzteUebungen } from '../lib/kraft.js';
import { kgStr } from '../training/analyse.js';
import { Aufklapp, Chip, Field, Press } from '../ui/kit.jsx';
import { Reihe } from '../ui/Reihe.jsx';
import { kurz } from '../core/basis.jsx';

const lies = (x) => { const v = parseFloat(String(x).replace(',', '.')); return Number.isFinite(v) ? v : 0; }; const zeig = (v) => String(v).replace('.', ',');
function Regler({ name, wert, schritt, min, max, komma = false, onWert }) {
  const [text, setText] = useState(null); const setze = (v) => { setText(null); onWert(Math.min(max, Math.max(min, Math.round(v * 100) / 100))); };
  const knopf = (d, I, wort) => <Press scale={0.92} onClick={() => { fx.tick(); setze(wert + d * schritt(wert, d)); }} disabled={d < 0 ? wert <= min : wert >= max} aria-label={`${name}: ${wort}`} className="soft grid h-[44px] w-[44px] shrink-0 place-items-center rounded-full disabled:opacity-40"><I size={17} /></Press>;
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-center text-f12 text-grau">{name}</p>
      <div className="flex items-center gap-1">{knopf(-1, Minus, 'weniger')}
        <input value={text ?? zeig(wert)} inputMode={komma ? 'decimal' : 'numeric'} aria-label={name} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value.replace(komma ? /[^\d.,]/g : /\D/g, '').slice(0, komma ? 6 : 3))} onBlur={() => { if (text !== null) setze(text === '' ? wert : lies(text)); }} className="serif tnum h-[44px] w-0 min-w-0 flex-1 bg-transparent text-center text-f24 outline-none" />
        {knopf(1, Plus, 'mehr')}</div>
    </div>
  );
}

/** satz = { label, w, reps } oder null. log = Sätze der laufenden Einheit */
export function SatzEingabe({ acts, log, satz, onSatz }) {
  const [auf, setAuf] = useState(!!satz); const [frei, setFrei] = useState(false); const namen = useMemo(() => letzteUebungen(acts), [acts]);
  const nimm = (label) => { const l = letzterSatz(acts, label, log); onSatz({ label, w: l ? l.w : 20, reps: l ? l.reps : 8 }); };
  const eigen = !!satz && !namen.some((x) => x.toLowerCase() === satz.label.toLowerCase()); const meine = satz ? log.filter((x) => x.label.toLowerCase() === satz.label.trim().toLowerCase()) : []; const letzter = meine[meine.length - 1]; const davor = satz && satz.label.trim() ? letztesMal(acts, satz.label) : null;
  return (
    <div className="mb-5" data-satz={satz ? satz.label : ''}>
      <button type="button" onClick={() => { fx.tick(); if (auf) { onSatz(null); setFrei(false); } setAuf(!auf); }} aria-expanded={auf} className="tap mx-auto flex h-[44px] items-center gap-1 px-3 text-f14 font-medium text-grau">{auf ? 'Ohne Gewicht zählen' : 'Gewicht mitschreiben'} <ChevronDown size={15} className={`transition-transform duration-300 ${auf ? 'rotate-180' : ''}`} /></button>
      <Aufklapp auf={auf} className="-mx-5 px-5">
        <div className="pb-1 pt-1">
          <Reihe rand={20} role="group" aria-label="Übung">{namen.map((x) => <Chip key={x} small active={!!satz && !frei && satz.label.toLowerCase() === x.toLowerCase()} onClick={() => { setFrei(false); nimm(x); }}>{x}</Chip>)}<Chip small active={frei || eigen} onClick={() => { setFrei(true); onSatz({ label: '', w: satz ? satz.w : 20, reps: satz ? satz.reps : 8 }); }}><Plus size={13} className="mr-1 inline" />Eigene Übung</Chip></Reihe>
          {(frei || eigen) && <Field className="mt-3" label="Übung" value={satz ? satz.label : ''} placeholder="z. B. Beinpresse" onChange={(e) => onSatz({ ...(satz || { w: 20, reps: 8 }), label: kurz(e.target.value, 40) })} />}
          {davor && <p className="tnum mt-3 text-center text-f14 text-graphit" data-letztes="">{`Letztes Mal: ${davor.w > 0 ? `${kgStr(davor.w)} × ${davor.reps}` : `${davor.reps} ×`}`}</p>}
          {satz && <div className="mt-4 grid grid-cols-2 gap-4"><Regler name="Kilo" komma wert={satz.w} min={0} max={1000} schritt={(v, d) => (v < 20 || (v === 20 && d < 0) ? 1 : 2.5)} onWert={(w) => onSatz({ ...satz, w })} /><Regler name="Wiederholungen" wert={satz.reps} min={1} max={100} schritt={() => 1} onWert={(reps) => onSatz({ ...satz, reps })} /></div>}
          {satz && <p className="tnum mt-2.5 h-[18px] truncate text-center text-f12 leading-[18px] text-grau">{letzter ? `${meine.length === 1 ? '1 Satz' : `${meine.length} Sätze`} · zuletzt ${letzter.w > 0 ? kgStr(letzter.w) : '0 kg'} × ${letzter.reps}` : satz.w > 0 ? '' : '0 kg heißt: nur dein Körpergewicht'}</p>}
        </div>
      </Aufklapp>
    </div>
  );
}
