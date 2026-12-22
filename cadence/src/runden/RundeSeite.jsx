/* „Bring a Friend“: dieselbe Seite mit und ohne Konto. Ein Vorname reicht. */
import { useEffect, useState } from 'react';
import { CalendarPlus, Check, Loader2, MapPin, X } from 'lucide-react';
import { ds } from '../core/backend.js';
import { sportOf } from '../core/basis.jsx';
import { Haptics, SoundEngine, fx } from '../core/fx.js';
import { Field, IconBtn, Press, Wordmark } from '../ui/kit.jsx';
import { inKalender } from './teile.jsx';
import { gastAus, gastKonto, rundeFehler, tagText, uhrText } from './runden.ts';

export function RundeSeite({ code, angemeldet, onZu, onKonto, onFertig }) {
  const g0 = gastKonto.lies(); const [r, setR] = useState(undefined); const [name, setName] = useState((g0 && g0.name) || ''); const [err, setErr] = useState(''); const [shake, setShake] = useState(0); const [busy, setBusy] = useState(false);
  const ruf = async (tun) => { const g = angemeldet ? null : tun === 'ja' ? gastKonto.hol(name.trim()) : gastKonto.lies(); const x = await ds.rpc('round_link', { p_code: code, p_do: tun, ...(g ? { p_name: g.name, p_key: g.key } : {}) }); setR(x ? gastAus(x) : null); return x; };
  useEffect(() => { ruf('sehen').catch((e) => { setR(null); setErr(rundeFehler(e)); }); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  const tu = async (tun) => { if (tun === 'ja' && !angemeldet && name.trim().length < 2) { setErr('Schreib deinen Vornamen dazu.'); setShake((s) => s + 1); return; } SoundEngine.unlock(); setBusy(true); setErr(''); try { await ruf(tun); if (tun === 'nein') fx.tick(); else { SoundEngine.impact(); Haptics.impact(); } if (onFertig) onFertig(); } catch (e) { setErr(rundeFehler(e)); Haptics.error(); } finally { setBusy(false); } };
  const S = r ? sportOf(r.sport) : null;
  return (
    <div className="ambient absolute inset-0 flex flex-col overflow-y-auto" style={{ paddingTop: 'calc(var(--top) + 8px)', paddingBottom: 'calc(var(--bot) + 18px)' }}>
      <div className="flex h-[40px] shrink-0 items-center justify-between px-5"><Wordmark height={14} />{onZu && <IconBtn label="Schließen" onClick={onZu} size={36}><X size={17} /></IconBtn>}</div>
      {r === undefined ? <div className="grid flex-1 place-items-center text-grau"><Loader2 size={22} className="spin" /></div> : r === null || (!r.dabei && !r.frei) ? (
        <div className="flex flex-1 flex-col justify-center px-6 text-center"><h1 className="serif text-f40 leading-[1.04]">{r ? 'Dieser Platz ist schon weg.' : 'Diese Runde gibt es nicht mehr.'}</h1>{err && <p className="mt-3 text-f14 text-grau">{err}</p>}<Press onClick={onZu || onKonto} className="ink mt-8 h-[54px] w-full rounded-full text-f16 font-semibold">{onZu ? 'Schließen' : 'Eigene Runde finden'}</Press></div>
      ) : (
        <div className="flex flex-1 flex-col px-6 pt-[10vh]">
          <S.icon size={26} /><p className="mt-5 text-f16 text-grau">{r.dabei ? 'Du bist dabei.' : `${r.von} nimmt dich mit.`}</p>
          <h1 className="serif tnum mt-1 text-f56 leading-[.98]">{tagText(r.start)}<span className="block text-grau">{uhrText(r.start)}</span></h1>
          <p className="mt-4 text-f20">{r.title}</p><p className="mt-1 flex items-center gap-1.5 text-f16 text-grau"><MapPin size={16} /> {r.ort || (r.dabei ? `${r.stadt}, Treffpunkt folgt hier` : r.stadt)}</p>
          <div className="mt-auto pt-10">
            {r.dabei ? (
              <>
                {r.fragen && <Press disabled={busy} onClick={() => tu('fest')} className="ink mb-2 flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Ja, ich komme'}</Press>}
                {r.fest && <p className="mb-3 flex items-center justify-center gap-1.5 text-f14 text-gruen"><Check size={16} /> Bestätigt</p>}
                <Press onClick={() => inKalender(r)} className="soft flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><CalendarPlus size={18} /> In den Kalender</Press>
                {!r.fest && !r.fragen && <p className="mt-3 text-center text-f12 text-grau">Öffne diesen Link am Tag vorher nochmal und bestätige kurz.</p>}
                {!angemeldet && <Press onClick={onKonto} className="soft mt-2 h-[52px] w-full rounded-full text-f16 font-semibold">Konto anlegen</Press>}
                <button type="button" disabled={busy} onClick={() => tu('nein')} className="tap mt-1 h-[46px] w-full text-f14 font-medium text-grau">Doch nicht</button>
              </>
            ) : r.frauen && !angemeldet ? <><p className="text-center text-f14 text-grau">Diese Runde ist nur für Frauen, mit Konto.</p><Press onClick={onKonto} className="ink mt-4 h-[56px] w-full rounded-full text-f16 font-semibold">Konto anlegen</Press></> : (
              <>
                {!angemeldet && <Field label="Dein Vorname" value={name} onChange={(e) => { setName(e.target.value.slice(0, 24)); setErr(''); }} error={err} shake={shake} autoComplete="given-name" />}{angemeldet && err && <p role="alert" className="mb-2 text-center text-f14 text-rot">{err}</p>}
                <Press disabled={busy} onClick={() => tu('ja')} className="ink mt-4 flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Platz sichern'}</Press>
                {!angemeldet && <p className="mt-3 text-center text-f12 text-grau">Ohne Konto, ohne App.</p>}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
