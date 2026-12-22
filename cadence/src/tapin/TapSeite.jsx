/* Was sich öffnet, wenn du den QR-Code scannst */
import { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { ds } from '../core/backend.js';
import { SoundEngine, fx } from '../core/fx.js';
import { Field, Press, Wordmark } from '../ui/kit.jsx';
import { ausAdresse, gastKonto, rundeFehler } from '../runden/runden.ts';

/** Der Scan muss sofort beim Server ankommen, noch bevor sich jemand anmeldet. Das Ticket gilt danach 15 Minuten. */
export function tapAusAdresse() { const c = ausAdresse('tap'); return c ? ds.rpc('tapin_scan', { p_code: c }).then((r) => ({ ...r }), (e) => ({ fehler: rundeFehler(e) })) : null; }

export function TapSeite({ scan, angemeldet, onZu, onKonto, onFertig }) {
  const [t, setT] = useState(null); const [ende, setEnde] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const g = gastKonto.lies(); const [name, setName] = useState((g && g.name) || ''); const lief = useRef(false);
  useEffect(() => { let off = false; scan.then((r) => { if (!off) setT(r); }); return () => { off = true; }; }, [scan]);
  const los = async () => { if (!angemeldet && name.trim().length < 2) { setErr('Schreib deinen Vornamen dazu.'); return; } setBusy(true); setErr(''); try { const k = angemeldet ? null : gastKonto.hol(name.trim()); const r = await ds.rpc('tapin_done', { p_ticket: t.ticket, ...(k ? { p_name: k.name, p_key: k.key } : {}) }); setEnde(r); SoundEngine.unlock(); fx.match(); if (onFertig) onFertig(); } catch (e) { setErr(rundeFehler(e)); } finally { setBusy(false); } };
  useEffect(() => { if (angemeldet && t && t.ticket && !lief.current) { lief.current = true; los(); } }, [angemeldet, t]); // eslint-disable-line react-hooks/exhaustive-deps
  const fehler = (t && t.fehler) || (angemeldet && err);
  return (
    <div className="ambient absolute inset-0 flex flex-col px-6" style={{ paddingTop: 'calc(var(--top) + 8px)', paddingBottom: 'calc(var(--bot) + 18px)' }}>
      <div className="flex h-[40px] items-center"><Wordmark height={14} /></div>
      <div className="flex flex-1 flex-col justify-center text-center">
        {ende ? <><span className="ink mx-auto grid h-[92px] w-[92px] place-items-center rounded-full"><Check size={38} /></span><h1 className="serif mt-7 text-f34 leading-[1.04]">Tap-In mit {ende.mit}</h1><p className="mx-auto mt-3 max-w-[300px] text-f16 leading-snug text-grau">{ende.bestaetigt ? 'Eure Stunde ist gemeinsam bestätigt.' : angemeldet ? 'Zählt als gemeinsam, sobald ihr beide mindestens 20 Minuten gespeichert habt.' : `${ende.mit} sieht, dass du dabei warst.`}</p></>
          : fehler ? <h1 className="serif text-f24 leading-[1.12]">{fehler}</h1> : !t || angemeldet ? <Loader2 size={26} className="spin mx-auto text-grau" />
            : <><h1 className="serif text-f34 leading-[1.04]">Trainiert mit {t.von}?</h1><div className="mt-8 text-left"><Field label="Dein Vorname" value={name} onChange={(e) => { setName(e.target.value.slice(0, 24)); setErr(''); }} error={err} autoComplete="given-name" /></div></>}
      </div>
      {ende || fehler ? <><Press onClick={onZu} className="ink h-[56px] w-full rounded-full text-f16 font-semibold">Fertig</Press>{ende && !angemeldet && <Press onClick={onKonto} className="soft mt-2 h-[52px] w-full rounded-full text-f16 font-semibold">Konto anlegen</Press>}</> : t && !angemeldet && <Press disabled={busy} onClick={los} className="ink flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Tap-In'}</Press>}
    </div>
  );
}
