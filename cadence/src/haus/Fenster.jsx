/* Karte unter dem Haus: alles über das gewählte Fenster */

import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { fmtDist } from '../core/basis.jsx';
import { Haptics } from '../core/fx.js';
import { IconBtn, Press, useApp } from '../ui/kit.jsx';
import { PLAETZE, TAGE, fensterSatz, fensterText, stundeVon, tagVon } from './haus.ts';

/** Zwölf Plätze: gefüllt ist vergeben, Gold ist deiner */
function Plaetze({ n, ich }) {
  return (
    <span className="flex items-center gap-[5px]" role="img" aria-label={`${n} von ${PLAETZE} Stammplätzen vergeben${ich ? ', einer gehört dir' : ''}`}>
      {Array.from({ length: PLAETZE }, (_, i) => <span key={i} className={`h-[16px] w-[9px] rounded-[3px] ${ich && i === 0 ? 'bg-gold' : i < n ? 'bg-obsidian' : 'bg-linie'}`} />)}
    </span>
  );
}
/** Deine letzten fünf Termine in diesem Fenster, der jüngste rechts */
const Wochen = ({ wochen }) => (
  <span className="flex gap-1.5" role="img" aria-label={`Deine letzten fünf Wochen: ${wochen.filter(Boolean).length} gehalten`}>
    {[...wochen].reverse().map((x, i) => <span key={i} className={`h-[8px] flex-1 rounded-full ${x ? 'bg-gold' : 'bg-linie'}`} />)}
  </span>
);

export function FensterKarte({ win, onWahl, clubs, onVersprechen }) {
  const { haus, hub } = useApp(); const m = haus.meine.find((x) => x.win === win); const n = haus.plaetze[win] || 0; const leute = (haus.namen[win] || []).filter((x) => x.platz).map((x) => x.name);
  const weiter = (d) => { Haptics.tap(); onWahl((win + d + 168) % 168); };
  return (
    <section className="card rim mx-4 mt-3 rounded-[28px] p-5" aria-label={fensterText(win)}>
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-f20 font-semibold tracking-[-0.022em]" aria-live="polite">{fensterText(win)}</h2>
        <IconBtn label="Eine Stunde früher" size={36} tone="soft" onClick={() => weiter(-1)}><ChevronLeft size={18} /></IconBtn><IconBtn label="Eine Stunde später" size={36} tone="soft" onClick={() => weiter(1)}><ChevronRight size={18} /></IconBtn>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3"><Plaetze n={n} ich={!!(m && m.platz)} /><span className="tnum text-f14 text-grau">{n} von {PLAETZE}</span></div>
      <p className="mt-3 text-f14 leading-snug text-graphit">{fensterSatz(haus, win)}</p>
      {m && m.n > 0 && <div className="mt-3"><Wochen wochen={m.wochen} /></div>}
      {leute.length > 0 && <p className="mt-3 text-f14 leading-snug text-grau">Stammplatz: {leute.slice(0, 4).join(', ')}{leute.length > 4 ? ` und ${leute.length - 4} weitere` : ''}</p>}
      {clubs.length > 0 && (
        <div className="mt-3 border-t hair pt-1">
          {clubs.slice(0, 3).map((c) => (
            <button key={c.id} type="button" onClick={() => hub.open(c.id)} className="tap flex min-h-[48px] w-full items-center gap-3 text-left">
              <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-sand text-salbei"><Users size={15} /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-f14 font-semibold">{c.name}</span><span className="block truncate text-f12 text-grau">{[c.schedule, c.city, c.away != null ? fmtDist(c.away) : ''].filter(Boolean).join(' · ')}</span></span><ChevronRight size={16} className="shrink-0 text-nebel" />
            </button>
          ))}
          {clubs.length > 3 && <p className="pb-1 text-f12 text-grau">und {clubs.length - 3} weitere Clubs</p>}
        </div>
      )}
      <Press onClick={() => onVersprechen(win)} className="ink mt-4 flex h-[52px] w-full items-center justify-center rounded-full text-f16 font-semibold">{TAGE[tagVon(win)]}, {stundeVon(win)} Uhr versprechen</Press>
      <p className="mt-2 text-center text-f12 text-grau">30 Minuten früher oder später zählt mit.</p>
    </section>
  );
}
