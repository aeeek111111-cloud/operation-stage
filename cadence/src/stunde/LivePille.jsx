/* Der Knopf auf Heute, solange ein Workout läuft: pulsierender Punkt, Sportart, laufende Uhr. Ein Tipp holt es zurück. */
import { useNow, clockStr, sportWort } from '../core/basis.jsx';
import { LiveDot, Press, useApp } from '../ui/kit.jsx';
import { useLive } from './liveStand.js';

/** Läuft es auf diesem Handy, zählt dessen Uhr. Nach einem Neustart zählt der Start, den der Server kennt. */
export function LivePille() {
  const { stunden, openLive } = useApp(); const live = useLive(); useNow(1000); const o = stunden.offen; if (!live && !(o && o.start)) return null;
  const sport = live ? live.sport : o.sport; const sek = live ? live.sek : Math.max(0, (Date.now() + stunden.versatz - o.start) / 1000); const pause = !!live && live.pause;
  return (
    <Press onClick={openLive} data-live-pille="" aria-label={`Laufendes Workout öffnen: ${sportWort(sport)}`} className="ink rauch flex h-[56px] w-full items-center gap-3 rounded-full pl-6 pr-6 text-f16 font-medium">
      <span className="flex w-[9px] shrink-0 justify-center"><LiveDot size={8} color="#FFFFFF" still={pause} /></span>
      <span className="min-w-0 flex-1 truncate text-left">{sportWort(sport)}{pause && <span className="text-silber"> · <span>Pausiert</span></span>}</span>
      <span className="serif tnum shrink-0 text-f24 leading-none">{clockStr(sek)}</span>
    </Press>
  );
}
