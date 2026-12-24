/* Tap-In: Handschlag per QR-Code. Jeder Code lebt 30 Sekunden und gilt genau einmal. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, ShieldCheck } from 'lucide-react';
import { appUrl, spring } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { QR } from '../profil/Einstellungen.jsx';
import { Press, Sheet, useApp } from '../ui/kit.jsx';
import { rundeFehler } from '../runden/runden.ts';

/** So lange gilt der Code noch: eine feine Linie läuft um die Karte und zieht sich zurück */
const Restzeit = ({ k }) => (
  <svg viewBox="0 0 290 290" className="pointer-events-none absolute inset-0 h-full w-full" fill="none" aria-hidden="true" data-restzeit="">
    <path d="M145 1H256A33 33 0 0 1 289 34V256A33 33 0 0 1 256 289H34A33 33 0 0 1 1 256V34A33 33 0 0 1 34 1H145" pathLength="1" stroke="#111113" strokeWidth="2" strokeLinecap="round" strokeDasharray="1 1.02" style={{ strokeDashoffset: -(1 - k), opacity: k > 0.004 ? 1 : 0, transition: 'stroke-dashoffset .32s linear, opacity .2s' }} />
  </svg>
);

export function TapInSheet({ open, onClose }) {
  const { kreis, runden, stunden } = useApp(); const [code, setCode] = useState(null); const [stand, setStand] = useState(null); const [err, setErr] = useState(''); const [bis, setBis] = useState(0); const [rest, setRest] = useState(30); const lebt = useRef(false);
  const neu = useCallback(async () => { try { const r = await ds.rpc('tapin_new'); if (!lebt.current) return; setStand(null); setErr(''); setCode(r.code); setBis(Date.now() + r.sek * 1000); } catch (e) { if (lebt.current) setErr(rundeFehler(e)); } }, []);
  useEffect(() => { lebt.current = open; if (open) { setCode(null); setStand(null); setErr(''); neu(); } return () => { lebt.current = false; }; }, [open, neu]);
  const fertig = !!stand && stand.stand === 'fertig';
  useEffect(() => {
    if (!open || !code || fertig) return undefined; let zu = false; let n = 0;
    const t = setInterval(async () => {
      const r = Math.ceil((bis - Date.now()) / 1000); setRest(Math.max(0, r)); n += 1; const scan = stand && stand.stand === 'scan';
      if (n % 5 === 0 || r === 0) { try { const x = await ds.rpc('tapin_state', { p_code: code }); if (zu || !x) return; if (x.stand !== 'offen') setStand(x); if (x.stand === 'fertig') { fx.match(); stunden.lade(); kreis.lade(); runden.lade(); return; } } catch { return; } }
      if ((r <= -2 && !scan) || r < -600) { clearInterval(t); if (!zu) neu(); }
    }, 300);
    return () => { zu = true; clearInterval(t); };
  }, [open, code, bis, fertig, stand && stand.stand]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = fertig && stand.mit_id ? kreis.von(stand.mit_id) : null;
  return (
    <Sheet open={open} onClose={onClose} title="Partner-Scan" subtitle="Lass deinen Trainingspartner scannen" size="auto">
      <div className="px-5 pb-4 pt-2">
        <AnimatePresence mode="wait" initial={false}>
          {fertig ? (
            <motion.div key="ok" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className="py-6 text-center">
              <span className="ink mx-auto grid h-[84px] w-[84px] place-items-center rounded-full"><Check size={34} /></span>
              <p className="serif mt-6 text-f34 leading-[1.04]">{stand.mit || 'Dabei'}</p>
              <p className="mt-2 text-f16 leading-snug text-grau">{stand.bestaetigt ? 'Gemeinsam bestätigt.' : stand.gast ? 'War als Gast dabei.' : 'Zählt als gemeinsam, sobald ihr beide euer Workout gespeichert habt.'}</p>
              {p && p.n > 0 && !p.buerge && <Press onClick={() => kreis.buerge(p.id, true)} className="soft mt-6 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><ShieldCheck size={18} /> Für {stand.mit} bürgen</Press>}
              <Press onClick={neu} className="ink rauch mt-2 h-[52px] w-full rounded-full text-f16 font-semibold">Noch jemand</Press>
            </motion.div>
          ) : (
            <motion.div key="qr" exit={{ opacity: 0, scale: 0.94 }} className="text-center">
              <div className="relative mx-auto w-full max-w-[290px]">
                <div className="card grid aspect-square w-full place-items-center rounded-[34px] p-6">{err ? <p className="px-4 text-f16 text-grau">{err}</p> : !code ? <Loader2 size={24} className="spin text-nebel" /> : stand && stand.stand === 'scan' ? <p className="serif text-f24 leading-tight">Gescannt.<span className="block text-grau">Gleich da …</span></p> : <QR text={`${appUrl()}?tap=${code}`} size={232} label="QR-Code für den Partner-Scan" />}</div>
                {code && !err && <Restzeit k={stand && stand.stand === 'scan' ? 0 : rest / 30} />}
              </div>
              <p className="tnum mt-3 text-f14 text-grau">{err ? <button type="button" onClick={neu} className="tap h-[40px] px-3 font-medium text-obsidian">Nochmal versuchen</button> : `Neu in ${rest} Sekunden · geht auch ohne Konto`}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Sheet>
  );
}
