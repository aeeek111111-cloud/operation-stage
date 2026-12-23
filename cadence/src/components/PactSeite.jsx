/* Die Einladung zu einem Pact, wie sie hinter dem Link steht */
import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { ds } from '../core/backend.js';
import { useNow } from '../core/basis.jsx';
import { Haptics, SoundEngine } from '../core/fx.js';
import { EINSAETZE, regel, letzterTag, pactAus, pactFehler, pactZeile } from '../lib/pacts.js';
import { IconBtn, Press, Wordmark } from '../ui/kit.jsx';
import { Punkte } from './sheets/teile.jsx';

/** Die Einladung: ohne App und ohne Konto ansehbar. Mitmachen geht mit Konto, weil jedes Workout geprüft wird. */
export function PactSeite({ code, angemeldet, onZu, onKonto, onFertig }) {
  const [p, setP] = useState(undefined); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const now = useNow(30000);
  const ruf = async (tun) => { const r = await ds.rpc('pact_link', { p_code: code, p_do: tun }); setP(r ? pactAus(r) : null); return r; };
  useEffect(() => { ruf('sehen').catch((e) => { setP(null); setErr(pactFehler(e)); }); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  const ja = async () => { SoundEngine.unlock(); setBusy(true); setErr(''); try { if (await ruf('ja')) { SoundEngine.impact(); Haptics.impact(); onFertig(); } } catch (e) { setErr(pactFehler(e)); Haptics.error(); } finally { setBusy(false); } };
  const kopf = <div className="flex h-[40px] shrink-0 items-center justify-between px-5"><Wordmark height={14} />{onZu && <IconBtn label="Schließen" onClick={onZu} size={36}><X size={17} /></IconBtn>}</div>;
  return (
    <div className="ambient absolute inset-0 flex flex-col overflow-y-auto" style={{ paddingTop: 'calc(var(--top) + 8px)', paddingBottom: 'calc(var(--bot) + 18px)' }}>
      {kopf}
      {p === undefined ? <div className="grid flex-1 place-items-center text-grau"><Loader2 size={22} className="spin" /></div> : p === null ? (
        <div className="flex flex-1 flex-col justify-center px-6 text-center"><h1 className="serif text-f34 leading-[1.04]">Diesen Pact gibt es nicht mehr.</h1>{err && <p className="mt-3 text-f14 text-grau">{err}</p>}<Press onClick={onZu || onKonto} className="ink mt-8 h-[54px] w-full rounded-full text-f16 font-semibold">{onZu ? 'Schließen' : 'Eigenen Pact starten'}</Press></div>
      ) : (
        <div className="flex flex-1 flex-col px-5 pt-[7vh]">
          <p className="px-1 text-f16 text-grau">{p.dabei ? 'Du bist dabei.' : p.von ? `${p.von} lädt dich in einen Pact ein.` : 'Du bist in einen Pact eingeladen.'}</p>
          <h1 className="serif mt-1 px-1 text-f48 leading-[1] [overflow-wrap:anywhere]"><span translate={EINSAETZE.includes(p.einsatz) ? undefined : 'no'}>{p.einsatz}</span></h1>
          <p className="mt-3 px-1 text-f16 leading-snug text-graphit">{p.ziel === 1 ? 'Wer kein Workout schafft, lädt ein.' : `Wer keine ${p.ziel} Workouts schafft, lädt ein.`}</p>
          <div className="glaskarte mt-6 rounded-[28px] p-5">
            <p className="tnum text-f14 text-grau">{p.beginn > now ? pactZeile(p, now) : <>{pactZeile(p, now)}<span className="text-nebel"> · </span>bis {letzterTag(p.ende)}</>}</p>
            {p.leute.map((x, i) => <p key={i} className="flex items-center gap-3 pt-3 text-f16"><span className="min-w-0 flex-1 truncate font-medium" translate="no">{x.name}</span><Punkte n={Math.min(x.n, p.ziel)} ziel={p.ziel} /><span className="tnum w-7 text-right text-grau">{Math.min(x.n, p.ziel)}/{p.ziel}</span></p>)}
          </div>
          <p className="mt-3 px-1 text-f12 leading-snug text-grau">{regel()}</p>
          <div className="mt-auto pt-8">
            {err && <p role="alert" className="mb-2 text-center text-f14 text-rot">{err}</p>}
            {p.dabei ? <Press onClick={onZu} className="ink rauch h-[56px] w-full rounded-full text-f16 font-semibold">Zu meinem Pact</Press>
              : p.voll ? <p className="text-center text-f16 text-grau">Dieser Pact ist voll, sechs sind genug.</p>
                : <Press disabled={busy} onClick={angemeldet ? ja : onKonto} className="ink rauch flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Ich mache mit'}</Press>}
            {!angemeldet && !p.voll && <p className="mt-3 text-center text-f12 text-grau">Zum Mitmachen brauchst du ein Konto.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
