/* Jemanden herausfordern und eine Herausforderung annehmen. Das Blatt zur laufenden Woche liegt in src/components/sheets/RivalenSheet.jsx */
import { t } from '../lib/i18n.js';
import { Fragment, useState } from 'react';
import { Loader2, Swords } from 'lucide-react';
import { appUrl } from '../core/basis.jsx';
import { PEERS, ds } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { Avatar, Press, Sheet, useApp } from '../ui/kit.jsx';
import { wortVon } from '../takt/einheiten.ts';
import { zweiterFehler } from './zweiter.ts';

export async function rivaleEinladung(profile, notify) {
  let code = null; try { code = await ds.createDuelInvite({ title: 'Dein Rivale', type: 'sessions', target: wortVon(profile), stake: '–', days: 7 }); } catch (e) { notify(zweiterFehler(e)); return null; }
  if (!code) { notify('Der Link konnte nicht erstellt werden'); return null; }
  const url = `${appUrl()}?duel=${code}`; const text = t('Sieben Tage, du gegen mich. Machst du mit?');
  return { art: 'rivale', code, titel: '7 Tage, du gegen mich', text, url, einer: true };
}
export async function bringeMit(profile, notify, ladeEin) { const e = await rivaleEinladung(profile, notify); if (e) ladeEin(e); }

/** Link ?duel=…: Jemand möchte dich als Zweiten */
export function EinladungSheet({ duel, von = null, onClose }) {
  const { zweiter, notify, profile } = useApp(); const p = von ? PEERS.get(von) : null; const [busy, setBusy] = useState(false); const name = duel ? duel.inviter_name : '';
  const ja = async () => { setBusy(true); const ok = await zweiter.nimmAn(duel.code); setBusy(false); if (ok) { fx.sync(); notify(`${name} ist jetzt dein Rivale`); onClose(true); } };
  return (
    <Sheet open={!!duel} onClose={() => onClose(false)} size="auto" title={`${name} fordert dich heraus`} subtitle="Sieben Tage">
      <div className="px-5 pb-3">
        <div className="mt-5 flex items-center justify-center gap-6">
          {[[name, p && p.photos && p.photos[0], 'no'], ['Du', (profile.photos || [])[0]]].map(([wer, foto, tr], i) => <Fragment key={i}>{i > 0 && <Swords size={24} className="mb-7 shrink-0 text-grau" />}<span className="flex w-[96px] flex-col items-center gap-2"><Avatar src={foto} name={i ? profile.name : name} size={88} /><span className="max-w-full truncate text-f16 font-semibold" translate={tr}>{wer}</span></span></Fragment>)}
        </div>
        <p className="mt-6 text-f16 leading-snug text-graphit">Sieben Tage lang seht ihr, wer von euch mehr trainiert.</p>
        <p className="mt-2 text-f14 leading-snug text-grau">Ihr werdet Freunde und seht nur Workouts und Stunden, nie einen Ort.</p>
        <Press onClick={ja} disabled={busy} className="ink rauch mt-5 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Annehmen'}</Press>
        <button type="button" onClick={() => onClose(false)} className="tap mt-1 h-[44px] w-full text-f14 font-medium text-grau">Nicht jetzt</button>
      </div>
    </Sheet>
  );
}
