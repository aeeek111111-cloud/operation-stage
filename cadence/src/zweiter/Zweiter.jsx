/* Jemanden herausfordern und eine Herausforderung annehmen. Das Blatt zur laufenden Woche liegt in src/components/sheets/RivalenSheet.jsx */
import { t } from '../lib/i18n.js';
import { useState } from 'react';
import { Copy, Loader2 } from 'lucide-react';
import { APP_NAME, appUrl, copyText } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { Press, Sheet, useApp } from '../ui/kit.jsx';
import { wortVon } from '../takt/einheiten.ts';
import { Umschlag } from './Umschlag.jsx';
import { zweiterFehler } from './zweiter.ts';

export async function bringeMit(profile, notify) {
  let code = null; try { code = await ds.createDuelInvite({ title: 'Dein Rivale', type: 'sessions', target: wortVon(profile), stake: '–', days: 7 }); } catch (e) { notify(zweiterFehler(e)); return; }
  if (!code) { notify('Der Link konnte nicht erstellt werden'); return; }
  const url = `${appUrl()}?duel=${code}`; const text = t('Sieben Tage, du gegen mich. Machst du mit?');
  if (navigator.share) { try { await navigator.share({ title: APP_NAME, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  notify((await copyText(`${text} ${url}`)) ? 'Link kopiert. Er gilt 7 Tage für eine Person.' : 'Link konnte nicht kopiert werden', Copy);
}

/** Link ?duel=…: Jemand möchte dich als Zweiten */
export function EinladungSheet({ duel, onClose }) {
  const { zweiter, notify } = useApp(); const [busy, setBusy] = useState(false); const name = duel ? duel.inviter_name : '';
  const ja = async () => { setBusy(true); const ok = await zweiter.nimmAn(duel.code); setBusy(false); if (ok) { fx.sync(); notify(`${name} ist jetzt dein Rivale`); onClose(true); } };
  return (
    <Sheet open={!!duel} onClose={() => onClose(false)} size="auto" title={`${name} fordert dich heraus`} subtitle="Sieben Tage">
      <div className="px-5 pb-3">
        <div className="mx-auto mt-2 w-[60%]"><Umschlag siegel={0} /></div>
        <p className="mt-6 text-f16 leading-snug text-graphit">Schafft ihr beide euer Wochenziel und seid neugierig, seht ihr nach sieben Tagen, wer es war.</p>
        <p className="mt-2 text-f14 leading-snug text-grau">Ihr werdet Freunde und seht nur Workouts und Stunden, nie einen Ort.</p>
        <Press onClick={ja} disabled={busy} className="ink mt-5 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Annehmen'}</Press>
        <button type="button" onClick={() => onClose(false)} className="tap mt-1 h-[44px] w-full text-f14 font-medium text-grau">Nicht jetzt</button>
      </div>
    </Sheet>
  );
}
