/* Was man sieht, wenn man auf den Link tippt: mit oder ohne Konto dieselbe Seite. */
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarPlus, Loader2, X } from 'lucide-react';
import { BRAND } from '../../brand.js';
import { APP_NAME, EASE, buildICS, downloadFile } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { SoundEngine, Haptics, fx } from '../core/fx.js';
import { Field, IconBtn, Press, Wordmark } from '../ui/kit.jsx';
import { Glas } from './Glas.jsx';
import { datumText, gast, haelfteAus, haelfteFehler, sportText, zeitText } from './haelfte.ts';

export const kalender = (h) => downloadFile(`${BRAND.SLUG}-${new Date(h.start).toISOString().slice(0, 10)}.ics`, buildICS({ id: h.code, title: `${sportText(h)} mit ${h.meine ? h.mit || 'deiner zweiten Hälfte' : h.von}`, start: h.start, dur: 60, place: h.ort || '', desc: 'Drückt beide auf Start, dann ist die Stunde zu zweit belegt.' }), 'text/calendar;charset=utf-8');

export function HaelfteSeite({ code, angemeldet = false, onZu, onKonto, onFertig }) {
  const g0 = gast.lies(); const [h, setH] = useState(undefined); const [name, setName] = useState((g0 && g0.name) || ''); const [err, setErr] = useState(''); const [shake, setShake] = useState(0); const [busy, setBusy] = useState(false); const [da, setDa] = useState(!!(g0 && g0.code === code));
  useEffect(() => { let off = false; ds.rpc('half_preview', { p_code: code }).then((r) => { if (off) return; const x = r ? haelfteAus(r) : null; setH(x); if (x && x.dabei) setDa(true); }).catch((e) => { if (!off) { setH(null); setErr(haelfteFehler(e)); } }); return () => { off = true; }; }, [code]);
  const zusagen = async () => {
    if (!angemeldet && name.trim().length < 2) { setErr('Schreib deinen Vornamen dazu.'); setShake((s) => s + 1); return; }
    SoundEngine.unlock(); setBusy(true); setErr('');
    try {
      const key = gast.schluessel(); const r = haelfteAus(await ds.rpc('take_half', angemeldet ? { p_code: code } : { p_code: code, p_name: name.trim(), p_key: key }));
      if (!angemeldet) gast.setze({ code, key, name: name.trim() });
      setH((x) => ({ ...x, ...r, von: r.von || x.von })); setDa(true); SoundEngine.impact(); Haptics.impact(); if (onFertig) onFertig(r);
    } catch (e) { setErr(haelfteFehler(e)); Haptics.error(); } finally { setBusy(false); }
  };
  const absagen = async () => { const g = gast.lies(); setBusy(true); try { await ds.rpc('leave_half', angemeldet ? { p_code: code } : { p_code: code, p_key: g && g.key }); gast.setze(null); setDa(false); fx.tick(); setH((x) => ({ ...x, status: 'open', darf: true })); if (onFertig) onFertig(null); } catch (e) { setErr(haelfteFehler(e)); } finally { setBusy(false); } };
  const ich = da ? (angemeldet ? 'Du' : name || (g0 && g0.name) || 'Du') : 'Du?';
  return (
    <div className="ambient absolute inset-0 flex flex-col overflow-y-auto" style={{ paddingTop: 'calc(var(--top) + 8px)', paddingBottom: 'calc(var(--bot) + 18px)' }}>
      <div className="flex h-[40px] shrink-0 items-center justify-between px-5"><Wordmark height={14} />{onZu && <IconBtn label="Schließen" onClick={onZu} size={36} tone="card"><X size={17} /></IconBtn>}</div>
      {h === undefined ? <div className="flex flex-1 items-center justify-center text-grau"><Loader2 size={22} className="spin" /></div> : h === null || (h.status !== 'open' && !da) ? (
        <div className="flex flex-1 flex-col justify-center px-6 text-center">
          <h1 className="serif text-f40 leading-[1.02]">{h ? 'Diese Hälfte ist schon vergeben.' : 'Diese Hälfte gibt es nicht mehr.'}</h1><p className="mx-auto mt-3 max-w-[290px] text-f16 leading-snug text-grau">{err || 'Frag nach einem neuen Link oder verschick selbst eine Hälfte.'}</p>
          <Press onClick={onKonto || onZu} className="ink mx-auto mt-8 h-[52px] rounded-full px-8 text-f16 font-semibold">{angemeldet ? 'Zu deinem Takt' : `${APP_NAME} ansehen`}</Press>
        </div>
      ) : (
        <motion.div className="flex flex-1 flex-col px-6" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
          <div className="mx-auto mt-[4vh] w-full max-w-[340px]"><Glas zu={da} links={{ oben: sportText(h), name: h.von }} rechts={{ oben: da ? 'dabei' : 'frei', name: ich }} /></div>
          <h1 className="serif mt-7 text-center text-f40 leading-[1.02]">{da ? 'Abgemacht.' : `${h.von} sucht die zweite Hälfte.`}</h1>
          <p className="mt-3 text-center text-f20 font-semibold tracking-[-0.02em]">{zeitText(h.start)}</p>
          <p className="mt-1 text-center text-f14 text-grau">{[datumText(h.start), sportText(h), da && h.ort ? h.ort : h.stadt].filter(Boolean).join(' · ')}</p>
          <div className="mt-auto pt-8">
            {da ? (
              <>
                <Press onClick={() => kalender(h)} className="ink flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><CalendarPlus size={18} /> In den Kalender</Press>
                {!angemeldet && <><p className="mt-5 text-center text-f14 leading-snug text-grau">Mit Konto drückt ihr beide auf Start, und die Stunde zählt für euch zu zweit.{h.ort === '' ? ` Den Treffpunkt sagt dir ${h.von}.` : ''}</p><Press onClick={onKonto} className="soft mt-3 h-[50px] w-full rounded-full text-f16 font-semibold">Konto anlegen</Press></>}
                {angemeldet && <Press onClick={onZu} className="soft mt-2 h-[50px] w-full rounded-full text-f16 font-semibold">Zu deinem Takt</Press>}
                <button type="button" onClick={absagen} disabled={busy} className="tap mt-1 h-[44px] w-full text-f14 font-medium text-grau">Doch nicht</button>
              </>
            ) : h.darf || (!angemeldet && h.kreis === 'link') ? (
              <>
                {!angemeldet && <Field label="Dein Vorname" value={name} onChange={(e) => { setName(e.target.value.slice(0, 24)); setErr(''); }} error={err} shake={shake} autoComplete="given-name" placeholder="Damit klar ist, wer kommt" />}
                {angemeldet && err && <p role="alert" className="mb-2 text-center text-f14 font-medium text-rot">{err}</p>}
                <Press onClick={zusagen} disabled={busy} className="ink mt-4 flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Ich bin dabei'}</Press>
                {!angemeldet && <p className="mt-3 text-center text-f12 text-grau">Kein Konto nötig. {h.von} sieht nur deinen Vornamen.</p>}
              </>
            ) : (
              <><p className="text-center text-f16 leading-snug text-grau">{angemeldet ? 'Diese Hälfte ist für einen kleineren Kreis gedacht.' : 'Für diese Hälfte brauchst du ein Konto.'}</p><Press onClick={angemeldet ? onZu : onKonto} className="ink mt-4 h-[52px] w-full rounded-full text-f16 font-semibold">{angemeldet ? 'Verstanden' : 'Konto anlegen'}</Press></>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
