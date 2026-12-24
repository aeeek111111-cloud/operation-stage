/* Nach dem ersten Workout, nie vorher: Wer hier noch niemanden kennt, holt eine Person dazu. Ein Pact ist der Grund, warum sie wirklich kommt. */
import { useState } from 'react';
import { Loader2, Share } from 'lucide-react';
import { fx } from '../core/fx.js';
import { EINSAETZE, besserNaechste, pactEinladung } from '../lib/pacts.js';
import { OrcaBild } from '../orca/Orca.jsx';
import { Chip, Press, Sheet, useApp } from '../ui/kit.jsx';
import { wortVon } from '../takt/einheiten.ts';
import { perLink } from './Einladen.jsx';

const KEY = 'cadence.v2.erste'; export const ersteMerken = (uid) => { try { localStorage.setItem(KEY, uid || ''); } catch { /* privater Modus */ } };
export const ersteFaellig = (uid) => { try { return !!uid && localStorage.getItem(KEY) === uid; } catch { return false; } }; const weg = () => { try { localStorage.removeItem(KEY); } catch { /* privater Modus */ } };
export function ErsteEinladung({ open, onClose }) {
  const { pacts, notify, profile } = useApp(); const ziel = wortVon(profile); const [e, setE] = useState('Kaffee'); const [busy, setBusy] = useState(false); const zu = () => { weg(); onClose(); };
  const los = async () => { setBusy(true); const p = pacts.da || pacts.bald || await pacts.neu(e, ziel, besserNaechste()); setBusy(false); if (!p) return; fx.sync(); await perLink(pactEinladung(p), notify); zu(); };
  return (
    <Sheet open={open} onClose={zu} size="auto" title="Hol eine Person dazu">
      <div className="px-5 pb-3 pt-1 text-center" data-erste="">
        <OrcaBild size={104} className="mx-auto" />
        <p className="mx-auto mt-4 max-w-[300px] text-f16 leading-snug text-graphit">{`${ziel} Workouts in einer Woche. Wer es nicht schafft, lädt ein. Zu zweit bleibt man dran.`}</p>
        <div className="mt-6 flex justify-center gap-2" role="group" aria-label="Einsatz wählen">{EINSAETZE.map((x) => <Chip key={x} active={e === x} onClick={() => setE(x)}>{x}</Chip>)}</div>
        <Press disabled={busy} onClick={los} className="ink rauch mt-6 flex h-[56px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Share size={18} /> Einladung schicken</>}</Press>
        <button type="button" onClick={zu} className="tap mt-1 h-[46px] w-full text-f14 font-medium text-grau">Erst mal allein</button>
      </div>
    </Sheet>
  );
}
