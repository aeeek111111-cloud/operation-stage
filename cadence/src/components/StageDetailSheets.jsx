/* Die Blätter hinter den drei Skulpturen. Alle nutzen dieselbe Mechanik aus ui/kit.jsx: Schwung zum Schließen, Gummiband nach oben, der Hintergrund tritt auf 0,96 zurück. */
import { useApp } from '../ui/kit.jsx';
import { PactErgebnis, PactSheet, PactStart } from './sheets/PactSheet.jsx';
import { RevealSheet, RivalenSheet } from './sheets/RivalenSheet.jsx';
import { WochenSheet } from './sheets/WochenSheet.jsx';

/** blatt = { art: 'pact' | 'ergebnis' | 'neu' | 'rivale' | 'woche', … } oder null */
export function StageDetailSheets({ blatt, onBlatt }) {
  const { pacts, zweiter, openWorkout } = useApp(); const zu = () => onBlatt(null); const art = blatt ? blatt.art : ''; const frisch = blatt && blatt.p ? [pacts.da, pacts.bald, pacts.letzte].find((x) => x && x.id === blatt.p.id) || blatt.p : null;
  return (
    <>
      <PactSheet open={art === 'pact'} p={art === 'pact' ? frisch : null} zeigMich={!!(blatt && blatt.ich)} onClose={zu} onCoach={openWorkout} />
      <PactErgebnis open={art === 'ergebnis'} p={art === 'ergebnis' ? frisch : null} onClose={zu} onNeu={(wie) => onBlatt({ art: 'neu', wie })} onCoach={openWorkout} />
      <PactStart open={art === 'neu'} was={blatt && blatt.was} wie={blatt && blatt.wie} onClose={zu} />
      <RivalenSheet open={art === 'rivale' && !zweiter.letzte} onClose={zu} />
      <RevealSheet open={art === 'rivale' && !!zweiter.letzte} onClose={zu} />
      <WochenSheet open={art === 'woche'} teil={blatt && blatt.teil} tag={blatt ? blatt.tag : null} onClose={zu} onCoach={openWorkout} />
    </>
  );
}
