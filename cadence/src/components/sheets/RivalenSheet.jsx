/* Blatt hinter der Rivalen-Waage: Tag X von 7, Zeit bis zum Reveal und der Vergleich. Wer es ist, weiß nur der Server. */
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Flag, Loader2, UserPlus } from 'lucide-react';
import { EASE, de, useNow } from '../../core/basis.jsx';
import { Haptics, SoundEngine, fx } from '../../core/fx.js';
import { HoldToSign } from '../../ui/HoldToSign.jsx';
import { LiveDot, Press, Sheet, useApp } from '../../ui/kit.jsx';
import { bringeMit } from '../../zweiter/Zweiter.jsx';
import { Umschlag } from '../../zweiter/Umschlag.jsx';
import { oeffnetAm, rivaleKopf, standSatz } from '../../zweiter/zweiter.ts';
import { Perle } from '../LiquidGlassDefs.jsx';
import { zeitText } from '../stage/GlasWelle.jsx';
import { Countdown } from './teile.jsx';

/** Links du, rechts dein Rivale. Wer vorn liegt, steht dunkel da. */
function Vergleich({ ich, er, name }) {
  const z = [['Workouts', ich.units, er.units, (v, s) => <>{v}<span className="text-f16 text-nebel">/{s.word}</span></>], ['Aktive Zeit', ich.minutes, er.minutes, (v) => zeitText(v)], ['Ø Coach-Note', ich.note, er.note, (v) => (v > 0 ? de(v) : '–')], ['Trainingstage', ich.tage, er.tage, (v) => v]].filter(([, a, b]) => a != null && b != null);
  const kugel = (hell) => <span aria-hidden className="relative block h-[44px] w-[44px]"><span className="absolute left-1/2 top-1/2"><Perle r={20} hell={hell} /></span></span>;
  return (
    <div data-vergleich="">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center pb-4"><span className="flex flex-col items-center gap-1.5">{kugel(false)}<span className="text-f16 font-semibold">Du</span></span><span className="w-[104px]" /><span className="flex min-w-0 flex-col items-center gap-1.5">{kugel(true)}<span className="max-w-full truncate text-f16 font-semibold" translate={name ? 'no' : undefined}>{name || 'Rivale'}</span></span></div>
      <dl>{z.map(([k, a, b, f]) => <div key={k} className="grid grid-cols-[1fr_auto_1fr] items-baseline border-t hair py-3 text-center"><dd className={`serif tnum text-f24 leading-none ${a >= b ? '' : 'text-nebel'}`}>{f(a, ich)}</dd><dt className="w-[104px] text-f12 text-grau">{k}</dt><dd className={`serif tnum text-f24 leading-none ${b >= a ? '' : 'text-nebel'}`}>{f(b, er)}</dd></div>)}</dl>
    </div>
  );
}
export function RivalenSheet({ open, onClose }) {
  const { zweiter, stunden, profile, notify } = useApp(); const now = useNow(60000); const r = zweiter.jetzt; const [text, setText] = useState(''); const [zeig, setZeig] = useState(false); const [frag, setFrag] = useState(null);
  useEffect(() => { if (open) { setText(''); setZeig(false); setFrag(null); } }, [open]);
  if (!r) return <Sheet open={false} onClose={onClose} />;
  const wer = r.name || 'Dein Rivale'; const kopf = rivaleKopf(r.seit, r.bis, now);
  return (
    <Sheet open={open} onClose={onClose} title={kopf.titel} subtitle={r.name ? <><span translate="no">{r.name}</span> und du</> : 'Anonym bis zum Reveal'}>
      <div className="px-6 pb-6 pt-3" data-rivalen-blatt="">
        <p className="mb-4 text-center text-f14 text-grau">Reveal in</p>
        <Countdown ende={r.bis} label="Zeit bis zum Reveal" />
        <div className="mt-9"><Vergleich ich={r.ich} er={r.andere} name={r.name} /></div>
        <p className="border-t hair pt-4 text-center text-f16 leading-snug text-graphit">{standSatz(r)}</p>
        {r.laeuft && <p className="mt-2 flex items-center justify-center gap-2 text-f14 text-grau" role="status"><LiveDot size={7} /> <span>{`${wer} trainiert gerade`}</span></p>}
        <div className="mx-auto mt-10 w-[56%]"><Umschlag siegel={(r.ich.sealed ? 1 : 0) + (r.andere.sealed ? 1 : 0)} /></div>
        <p className="serif mt-6 text-center text-f24 leading-[1.18]">{r.frage}</p>
        {r.ich.sealed ? (
          <div className="mt-3 text-center">
            <p className="text-f14 text-grau">Deine Antwort ist versiegelt. {r.andere.sealed ? `${wer} hat auch geantwortet.` : `${wer} hat noch nicht geantwortet.`}</p>
            {zeig && <p className="mt-3 rounded-[18px] bg-dunst px-4 py-3 text-left text-f16 leading-snug [overflow-wrap:anywhere]" translate="no">{r.antwort}</p>}
            <div className="mt-2 flex justify-center gap-5"><button type="button" onClick={() => setZeig((x) => !x)} className="tap h-[44px] text-f14 font-medium text-grau">{zeig ? 'Verbergen' : 'Ansehen'}</button><button type="button" onClick={() => { fx.tick(); zweiter.versiegle(r.id, ''); }} className="tap h-[44px] text-f14 font-medium text-grau">Zurückziehen</button></div>
          </div>
        ) : (
          <div className="mt-4">
            <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 240))} rows={3} aria-label={r.frage} placeholder="Deine Antwort" className="w-full resize-none rounded-[20px] border border-linie bg-weiss px-4 py-3 text-f16 leading-snug outline-none focus:border-graphit" />
            <p className="tnum mb-3 text-right text-f12 text-grau">{text.length} / 240</p>
            <HoldToSign label="Halten zum Versiegeln" disabled={text.trim().length < 3} onSign={async () => { const ok = await zweiter.versiegle(r.id, text.trim()); if (!ok) throw new Error('siegel'); }} />
          </div>
        )}
        <p className="mt-5 text-center text-f14 leading-snug text-grau">Reveal am {oeffnetAm(r.bis)}, wenn ihr beide euer Ziel schafft und geantwortet habt.</p>
        <div className="mt-7 border-t hair">
          {!r.name && <button type="button" onClick={() => bringeMit(profile, notify)} className="tap flex h-[54px] w-full items-center gap-3 border-b hair text-left text-f16"><UserPlus size={18} className="text-grau" /><span className="flex-1">Lieber jemanden herausfordern</span><ChevronRight size={16} className="text-nebel" /></button>}
          {!r.name && <button type="button" onClick={async () => { if (frag !== 'melden') { setFrag('melden'); return; } if (await zweiter.melde(r.id)) { notify('Gemeldet. Dieses Paar gibt es nicht mehr.', Flag); onClose(); } }} className="tap flex h-[54px] w-full items-center gap-3 border-b hair text-left text-f16"><Flag size={18} className="text-grau" /><span className="flex-1">{frag === 'melden' ? 'Wirklich melden? Nochmal tippen' : 'Melden und beenden'}</span></button>}
          <button type="button" onClick={async () => { if (frag !== 'aus') { setFrag('aus'); return; } if (await stunden.setPrefs({ rival_on: false })) onClose(); }} className="tap flex h-[54px] w-full items-center text-left text-f16 text-grau">{frag === 'aus' ? 'Wirklich ausschalten? Nochmal tippen' : 'Rivalen ausschalten'}</button>
        </div>
      </div>
    </Sheet>
  );
}

/** Die Woche ist vorbei: Umschlag auf oder zu */
export function RevealSheet({ open, onClose }) {
  const { zweiter, openChat } = useApp(); const l = zweiter.letzte; const [auf, setAuf] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { if (!open || !l) { setAuf(false); return undefined; } const t = setTimeout(() => { setAuf(true); if (l.offen) { SoundEngine.matchPulse(); Haptics.success(); } }, 700); return () => clearTimeout(t); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!l) return <Sheet open={false} onClose={onClose} />;
  const weg = async () => { onClose(); setTimeout(() => zweiter.weglegen(l.id), 320); };
  return (
    <Sheet open={open} onClose={onClose} title={l.offen ? 'Reveal' : 'Kein Reveal'} >
      <div className="flex min-h-full flex-col px-5 pb-4">
        <div className={`mx-auto w-[74%] ${l.offen ? 'mt-[24%]' : 'mt-6'}`}><Umschlag offen={l.offen && auf} siegel={l.offen ? 2 : 1}>{l.offen && <span className="serif text-f24 leading-none">{l.name}</span>}</Umschlag></div>
        {l.offen ? (
          <motion.div className="mt-7" initial={false} animate={{ opacity: auf ? 1 : 0, y: auf ? 0 : 14 }} transition={{ duration: 0.7, delay: auf ? 1.1 : 0, ease: EASE }} aria-hidden={!auf}>
            <p className="text-center text-f14 text-grau">{l.frage}</p>
            <p className="serif mt-4 text-center text-f24 leading-[1.12] [overflow-wrap:anywhere]" translate={l.andereAntwort ? 'no' : undefined}>„{l.andereAntwort || 'Zurückgezogen.'}“</p><p className="mt-2 text-center text-f14 text-grau">{l.name}</p>
            {l.antwort && <p className="mt-6 rounded-[18px] bg-dunst px-4 py-3 text-f14 leading-snug text-graphit [overflow-wrap:anywhere]"><span className="text-grau">Du: </span><span translate="no">{l.antwort}</span></p>}
          </motion.div>
        ) : <><p className="serif mt-8 text-center text-f24 leading-[1.1]">{l.gehalten ? 'Du hast dein Ziel geschafft.' : 'Diese Woche hat es nicht ganz gereicht.'}</p><p className="mt-3 text-center text-f14 leading-snug text-grau">{l.gehalten ? 'Für den Reveal braucht es beide. Neue Woche, neuer Rivale.' : 'Neue Woche, neuer Rivale.'}</p></>}
        <div className="mt-auto pt-8">
          {l.offen && (l.peer ? <Press onClick={() => { onClose(); setTimeout(() => openChat(l.peer), 320); }} className="ink rauch h-[54px] w-full rounded-full text-f16 font-semibold">{l.name} schreiben</Press>
            : <Press disabled={busy || l.gefragt} onClick={async () => { setBusy(true); await zweiter.kontakt(l.id); setBusy(false); }} className="ink rauch flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : l.gefragt ? `Wartet auf ${l.name}` : 'In Kontakt bleiben'}</Press>)}
          {l.offen && !l.peer && <p className="mt-2 text-center text-f12 text-grau">{l.name} erfährt es erst, wenn ihr beide wollt. Nach 7 Tagen wird alles gelöscht.</p>}
          <button type="button" onClick={weg} className="tap mt-1 h-[48px] w-full text-f16 font-medium text-grau">Weglegen</button>
        </div>
      </div>
    </Sheet>
  );
}
