/* Bausteine der Detail-Blätter: große Zahlen, Zeilen, laufende Uhr. Keine Kästen, nur Weiß, Haarlinien und Serif. */
import { ChevronRight } from 'lucide-react';
import { WD, de, hm, pad2, sportOf, sportWort, timeStr, useNow } from '../../core/basis.jsx';

/** Läuft jede Sekunde weiter: „1 Tage 18 Std. 42 Min. 07 Sek.“ */
export function Countdown({ ende, label }) {
  const now = useNow(1000); const s = Math.max(0, Math.floor((ende - now) / 1000)); const teile = [[Math.floor(s / 86400), 'Tage'], [Math.floor((s % 86400) / 3600), 'Std.'], [Math.floor((s % 3600) / 60), 'Min.'], [s % 60, 'Sek.']];
  return (
    <div role="timer" aria-label={label} data-countdown={ende} className="mx-auto grid max-w-[320px] grid-cols-4">
      {teile.map(([v, n], i) => <span key={n} className="text-center"><span className="serif tnum block text-f48 leading-none max-[374px]:text-f34">{i ? pad2(v) : v}</span><span className="mt-1.5 block text-f12 text-grau">{n}</span></span>)}
    </div>
  );
}
export const Zahl = ({ k, v, u, onClick, label }) => {
  const El = onClick ? 'button' : 'div';
  return <El type={onClick ? 'button' : undefined} onClick={onClick} aria-label={label} className={`min-w-0 border-t hair py-3 text-left ${onClick ? 'tap' : ''}`}><span className="block text-f12 text-grau">{k}</span><span className="tnum mt-0.5 flex items-center gap-1 truncate text-f18">{v}{u && <span className="text-f14 text-grau">{u}</span>}{onClick && <ChevronRight size={15} className="ml-auto shrink-0 text-nebel" />}</span></El>;
};
/** Ein Workout als Zeile. Antippen öffnet immer dieselbe Coach-Seite. */
export function EinheitZeile({ x, onClick, tag = true, uhr = true, grund = null }) {
  const S = sportOf(x.sport); const wann = tag ? `${WD[new Date(x.start).getDay()].replace('.', '')} · ` : '';
  return (
    <li className="border-t hair"><button type="button" onClick={onClick} data-einheit={x.id} aria-label={`${sportWort(x.sport)}, Note ${x.note == null ? '–' : de(x.note)}. Coach-Analyse öffnen`} className="tap flex min-h-[58px] w-full items-center gap-3 text-left">
      <S.icon size={18} strokeWidth={1.7} className="shrink-0 text-grau" />
      <span className="min-w-0 flex-1"><span className="block truncate text-f16">{wann}{sportWort(x.sport)}</span><span className="tnum block truncate text-f12 text-grau">{uhr && <>{timeStr(x.start)} · </>}{hm(x.min)}{x.km > 0 && ` · ${de(x.km)} km`}{grund && <> · {grund}</>}</span></span>
      <span className="serif tnum text-f18">{x.note == null ? '–' : de(x.note)}</span><ChevronRight size={16} className="shrink-0 text-nebel" />
    </button></li>
  );
}
/** Erreicht oder offen: eine kleine Perle je Workout statt eines Balkens */
export const Punkte = ({ n, ziel }) => <span aria-hidden className="flex gap-[5px]">{Array.from({ length: ziel }, (_, i) => <span key={i} className={`h-[9px] w-[9px] rounded-full ${i < n ? 'perlpunkt' : 'border border-[rgba(17,17,19,.2)]'}`} />)}</span>;
