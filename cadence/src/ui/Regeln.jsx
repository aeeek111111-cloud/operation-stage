/* Die Bedingungen, kurz und mit Haken: erfüllt oder noch offen. Dieselbe Liste vor dem Schloss, beim Auswählen und wenn niemand da ist. */
import { Check } from 'lucide-react';

/** l = [[Text, erfüllt?]] · erfüllt: true = Haken, false = offen, null = gilt immer */
export const Regeln = ({ l, titel = null, className = '' }) => (
  <div className={`text-left ${className}`} data-regeln="">
    {titel && <p className="mb-1.5 text-f14 font-semibold">{titel}</p>}
    <ul>{l.filter(Boolean).map(([t, ok]) => (
      <li key={t} className="flex items-start gap-3 border-t hair py-2.5 first:border-t-0"><span aria-hidden className={`mt-[1px] grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full ${ok ? 'bg-obsidian text-white' : ok === false ? 'border border-[rgba(17,17,19,.28)]' : ''}`}>{ok ? <Check size={11} strokeWidth={3} /> : ok === null ? <span className="h-[5px] w-[5px] rounded-full bg-nebel" /> : null}</span><span className="text-f14 leading-snug text-graphit">{t}{ok === false && <span className="text-grau"> · fehlt noch</span>}</span></li>))}</ul>
  </div>
);
