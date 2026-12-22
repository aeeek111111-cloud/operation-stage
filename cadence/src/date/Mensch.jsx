/* Karte und Profil eines Menschen hinter der Wand. Kein Prozentwert, kein Herz, kein Wischen. */
import React, { useEffect, useState } from 'react';
import { Ellipsis, Loader2, MapPin, X } from 'lucide-react';
import { sportOf } from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { IconBtn, Press, Sheet, useApp } from '../ui/kit.jsx';
import { einheitenAus } from '../takt/einheiten.ts';
import { stundenText } from '../takt/taktMath.ts';
import { WannWahl } from '../takt/NaechsteStunde.jsx';
import { vorschlag } from '../takt/einheiten.ts';
import { nahText, rhythmus, wannDate, wortText } from './dates.ts';

export function Bild({ src, name, className = '' }) {
  const [kaputt, setKaputt] = useState(false);
  return <span className={`relative block overflow-hidden bg-linie ${className}`}>{src && !kaputt ? <img src={src} alt={name} loading="lazy" onError={() => setKaputt(true)} className="absolute inset-0 h-full w-full object-cover" /> : <span className="absolute inset-0 grid place-items-center"><span className="serif text-f40 text-nebel">{(name || '?').charAt(0)}</span></span>}</span>;
}
export function MenschKarte({ m, ich, onClick }) {
  return (
    <button type="button" onClick={onClick} className="tap card rim block w-full overflow-hidden rounded-[28px] text-left" aria-label={`${m.name}, ${m.age}, ${nahText(m)}. ${rhythmus(ich, m)}`}>
      <span className="relative block"><Bild src={m.photos[0]} name={m.name} className="aspect-[4/5] w-full" /><span className="absolute inset-x-0 bottom-0 h-[46%]" style={{ background: 'linear-gradient(180deg, rgba(22,22,24,0), rgba(22,22,24,.72))' }} />
        <span className="absolute inset-x-5 bottom-4 text-white"><span className="block text-f28 font-bold leading-tight tracking-[-0.03em]">{m.name}, {m.age}</span><span className="block text-f14 text-white/80">{nahText(m)}</span></span></span>
      <span className="block px-5 py-4"><span className="block text-f16 font-medium">{rhythmus(ich, m)}</span><span className="tnum mt-0.5 block text-f14 text-grau">{[stundenText(m.minutes / 60) + ' belegt', wortText(m), m.offen ? '' : 'noch neu hier'].filter(Boolean).join(' · ')}</span></span>
    </button>
  );
}
/** Tag und Uhrzeit anbieten. Jeder trainiert für sich, zur selben Zeit. */
export function StundeAnbieten({ m, alt = null, onFertig, text = 'Anbieten' }) {
  const { data, dates } = useApp(); const [wann, setWann] = useState(() => alt || vorschlag(einheitenAus(data))); const [busy, setBusy] = useState(false); const frueh = wann < Date.now() + 16 * 60000;
  return (
    <div>
      <WannWahl value={wann} onChange={setWann} tage={14} />
      <Press disabled={busy || frueh} onClick={async () => { setBusy(true); const ok = await dates.biete(m.id, wann); setBusy(false); if (ok) { fx.sync(); onFertig(wann); } }} className="ink mt-5 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : frueh ? 'Das ist zu bald' : `${wannDate(wann)} ${text.toLowerCase()}`}</Press>
      <p className="mt-2 text-center text-f12 leading-snug text-grau">Jeder trainiert da, wo er immer trainiert, nur zur selben Zeit. Das Angebot gilt drei Tage.</p>
    </div>
  );
}
export function MenschSheet({ m, onClose, nurSehen = false }) {
  const { dates, takt, openUserActions, notify, openLive } = useApp(); const [zeit, setZeit] = useState(false); useEffect(() => { setZeit(false); }, [m]);
  if (!m) return <Sheet open={false} onClose={onClose} />; const ich = takt; const fehlt = Math.max(0, 3 - dates.tage);
  return (
    <Sheet open={!!m} onClose={onClose} title={`${m.name}, ${m.age}`} subtitle={nahText(m)} right={nurSehen ? undefined : <span className="flex gap-2"><IconBtn label={`${m.name} melden oder blockieren`} onClick={() => openUserActions({ ...m, username: '' })} size={34} tone="soft"><Ellipsis size={18} /></IconBtn><IconBtn label="Schließen" onClick={onClose} size={34} tone="soft"><X size={17} /></IconBtn></span>}
      footer={nurSehen || zeit ? undefined : (
        <div className="px-5 pt-2">
          {dates.stufe < 2 ? <><p className="mb-2 text-center text-f14 text-grau">{fehlt === 1 ? 'Noch ein Tag' : `Noch ${fehlt} Tage`} mit einer belegten Einheit, dann kannst du Stunden anbieten.</p><Press onClick={() => { onClose(); setTimeout(openLive, 320); }} className="ink h-[54px] w-full rounded-full text-f16 font-semibold">Training starten</Press></>
            : !m.offen ? <p className="py-3 text-center text-f14 leading-snug text-grau">{m.name} ist noch neu hier. Nach drei Tagen mit einer Einheit kannst du eine Stunde anbieten.</p>
              : dates.offene >= 3 ? <p className="py-3 text-center text-f14 leading-snug text-grau">Du hast drei offene Angebote. Warte auf eine Antwort, dann geht es weiter.</p>
                : <Press onClick={() => setZeit(true)} className="ink h-[54px] w-full rounded-full text-f16 font-semibold">Eine Stunde anbieten</Press>}
        </div>
      )}>
      <div className="px-5 pb-5">
        {zeit ? (
          <div className="pt-2"><p className="serif text-f28 leading-[1.08]">Wann trainiert ihr zusammen?</p><p className="mb-5 mt-2 text-f14 leading-snug text-grau">Ihr checkt gemeinsam ein, legt das Handy weg und trainiert jeder für sich. Danach öffnet sich euer Chat.</p><StundeAnbieten m={m} onFertig={() => { notify(`${m.name} hat dein Angebot`); onClose(); }} /><button type="button" onClick={() => setZeit(false)} className="tap mt-1 h-[44px] w-full text-f14 font-medium text-grau">Zurück</button></div>
        ) : (
          <>
            <Bild src={m.photos[0]} name={m.name} className="aspect-[4/5] w-full rounded-[26px]" />
            {m.satz && <p className="serif mt-6 text-center text-f20 leading-snug text-gold">{m.satz}</p>}
            <div className="mt-6 grid grid-cols-3 gap-2 border-y hair py-4 text-center">{[[stundenText(m.minutes / 60), 'belegt'], [String(m.units7), 'in 7 Tagen'], [m.von ? `${m.kept} von ${m.von}` : '–', 'Wort gehalten']].map(([a, b]) => <div key={b}><span className="tnum block text-f20 font-bold tracking-[-0.02em]">{a}</span><span className="text-f12 text-grau">{b}</span></div>)}</div>
            <p className="mt-4 text-f16 font-medium">{rhythmus(ich, m)}</p>
            <div className="mt-3 flex flex-wrap gap-2">{m.sports.map((x) => { const S = sportOf(x); return <span key={x} className="flex h-[34px] items-center gap-1.5 rounded-full bg-sand px-3 text-f14"><S.icon size={14} /> {S.short}</span>; })}</div>
            {m.prompts.map((x) => <div key={x.q} className="mt-6"><p className="text-f14 text-grau">{x.q}</p><p className="serif mt-1 text-f28 leading-[1.12] [overflow-wrap:anywhere]">{x.a}</p></div>)}
            {m.photos.slice(1, 3).map((x) => <Bild key={x} src={x} name={m.name} className="mt-6 aspect-[4/5] w-full rounded-[26px]" />)}
            {m.city && <p className="mt-6 flex items-center justify-center gap-1.5 text-f14 text-grau"><MapPin size={14} /> {nahText(m)}</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}
