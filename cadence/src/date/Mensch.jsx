/* Karte und Profil eines Menschen hinter der Wand. Kein Prozentwert, kein Herz, kein Wischen. */
import { useEffect, useState } from 'react';
import { Ellipsis, Loader2, ShieldCheck, X } from 'lucide-react';
import { buergText, ruf, rufLang } from '../runden/runden.ts';
import { sportOf } from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { IconBtn, Press, Sheet, useApp } from '../ui/kit.jsx';
import { einheitenAus } from '../takt/einheiten.ts';
import { WannWahl } from '../takt/NaechsteStunde.jsx';
import { vorschlag } from '../takt/einheiten.ts';
import { nahText, rhythmus, suchtText, wannDate } from './dates.ts';

/** Ohne Foto (oder wenn es nicht lädt) steht der Anfangsbuchstabe groß auf dunklem Grund, wie beim Avatar. Große Bilder werden dann flacher. hoch = der Buchstabe rückt nach oben, weil unten der Name steht. */
export function Bild({ src, name, className = '', hoch = false }) {
  const [kaputt, setKaputt] = useState(null); const da = src && kaputt !== src; const gross = className.includes('w-full');
  return <span className={`relative block overflow-hidden ${da ? 'bg-linie' : ''} ${da ? className : className.replace('aspect-[4/5]', 'aspect-[16/11]')}`} style={da ? undefined : { background: 'linear-gradient(165deg, #3A3A3F, #111113 78%)' }}>{da ? <img src={src} alt={name} loading="lazy" onError={() => setKaputt(src)} className="absolute inset-0 h-full w-full object-cover" /> : <span className={`absolute inset-x-0 top-0 grid place-items-center ${hoch ? 'h-[62%]' : 'h-full'}`}><span className={`serif leading-none text-white ${gross ? 'text-f72' : 'text-f24'}`} translate="no">{(name || '?').charAt(0).toUpperCase()}</span></span>}</span>;
}
export function MenschKarte({ m, onClick }) {
  return (
    <button type="button" onClick={onClick} className="tap card rim block w-full overflow-hidden rounded-[28px] text-left" aria-label={`${m.name}, ${m.age}, ${nahText(m)} · ${ruf(m.minutes, m.kept, m.von)}`}>
      <span className="relative block"><Bild hoch src={m.photos[0]} name={m.name} className="aspect-[4/5] w-full" /><span className="absolute inset-x-0 bottom-0 h-[46%]" style={{ background: 'linear-gradient(180deg, rgba(17,17,19,0), rgba(17,17,19,.72))' }} />
        <span className="absolute inset-x-5 bottom-4 text-white"><span className="serif block text-f34 leading-tight">{m.name}, {m.age}</span><span className="block text-f14 text-white/80">{nahText(m)}</span></span></span>
      <span className="block px-5 py-4"><span className="tnum block text-f16 font-medium">{rufLang(m.minutes, m.kept, m.von)}</span>{m.sucht && <span className="mt-0.5 block text-f14 text-graphit">Sucht: <span>{suchtText(m.sucht)}</span></span>}{m.buergen > 0 && <span className="mt-1 flex items-center gap-1.5 text-f14 text-graphit"><ShieldCheck size={15} /> {buergText(m.buergen)}</span>}</span>
    </button>
  );
}
/** Tag und Uhrzeit anbieten. Jeder trainiert für sich, zur selben Zeit. */
export function StundeAnbieten({ m, alt = null, onFertig, text = 'Workout-Date senden' }) {
  const { data, dates } = useApp(); const [wann, setWann] = useState(() => alt || vorschlag(einheitenAus(data))); const [busy, setBusy] = useState(false); const frueh = wann < Date.now() + 16 * 60000;
  return (
    <div>
      <WannWahl value={wann} onChange={setWann} tage={14} />
      <Press disabled={busy || frueh} onClick={async () => { setBusy(true); const ok = await dates.biete(m.id, wann); setBusy(false); if (ok) { fx.sync(); onFertig(wann); } }} className="ink rauch mt-5 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : frueh ? 'Das ist zu bald' : text}</Press>
      <p className="tnum mt-2 text-center text-f12 text-grau">{wannDate(wann)} · gilt drei Tage</p>
    </div>
  );
}
/** fuss: eigener Fuß statt der Date-Knöpfe (Freunde finden) */
export function MenschSheet({ m, onClose, nurSehen = false, fuss = null }) {
  const { dates, takt, openUserActions, notify, openLive } = useApp(); const [zeit, setZeit] = useState(false); useEffect(() => { setZeit(false); }, [m]);
  if (!m) return <Sheet open={false} onClose={onClose} />; const ich = takt; const fehlt = Math.max(0, 3 - dates.tage);
  return (
    <Sheet open={!!m} onClose={onClose} title={`${m.name}, ${m.age}`} subtitle={nahText(m)} right={nurSehen ? undefined : <span className="flex gap-2"><IconBtn label={`${m.name} melden oder blockieren`} onClick={() => openUserActions({ ...m, username: '' })} size={34} tone="soft"><Ellipsis size={18} /></IconBtn><IconBtn label="Schließen" onClick={onClose} size={34} tone="soft"><X size={17} /></IconBtn></span>}
      footer={fuss || (nurSehen || zeit ? undefined : (
        <div className="px-5 pt-2">
          {dates.stufe < 2 ? <><p className="mb-2 text-center text-f14 text-grau">{fehlt === 1 ? 'Noch ein Tag' : `Noch ${fehlt} Tage`} mit Workout, dann kannst du Workout-Dates senden.</p><Press onClick={() => { onClose(); setTimeout(openLive, 320); }} className="ink rauch h-[54px] w-full rounded-full text-f16 font-semibold">Workout starten</Press></>
            : !m.offen ? <p className="py-3 text-center text-f14 leading-snug text-grau">{`${m.name} braucht erst 3 Trainingstage. Dann kannst du ein Workout-Date senden.`}</p>
              : dates.offene >= 3 ? <p className="py-3 text-center text-f14 leading-snug text-grau">Drei Anfragen sind offen. Warte auf eine Antwort.</p>
                : <Press onClick={() => setZeit(true)} className="ink rauch h-[54px] w-full rounded-full text-f16 font-semibold">Workout-Date senden</Press>}
        </div>
      ))}>
      <div className="px-5 pb-5 pt-1.5">
        {zeit ? (
          <div className="pt-2"><p className="serif text-f24 leading-[1.08]">Wann trainiert ihr?</p><p className="mb-5 mt-2 text-f14 leading-snug text-grau">Jeder in seinem Gym, zur selben Zeit. Danach öffnet sich der Chat.</p><StundeAnbieten m={m} onFertig={() => { notify(`${m.name} hat deine Anfrage`); onClose(); }} /><button type="button" onClick={() => setZeit(false)} className="tap mt-1 h-[44px] w-full text-f14 font-medium text-grau">Zurück</button></div>
        ) : (
          <>
            <Bild src={m.photos[0]} name={m.name} className="aspect-[4/5] w-full rounded-[26px]" />
            {m.satz && <p className="serif mt-6 text-center text-f18 leading-snug text-obsidian">{m.satz}</p>}
            <div className="mt-6 border-y hair py-4 text-center"><p className="serif text-f24 leading-tight">{rufLang(m.minutes, m.kept, m.von)}</p>{m.buergen > 0 && <p className="mt-1 flex items-center justify-center gap-1.5 text-f14 text-graphit"><ShieldCheck size={15} /> {buergText(m.buergen)}</p>}</div>
            {m.sucht && <p className="mt-4 text-f16 text-graphit">Sucht: <span className="font-medium text-obsidian">{suchtText(m.sucht)}</span></p>}
            {!nurSehen && <p className="mt-4 text-f16 font-medium">{rhythmus(ich, m)}</p>}
            <div className="mt-3 flex flex-wrap gap-2">{m.sports.map((x) => { const S = sportOf(x); return <span key={x} className="flex h-[34px] items-center gap-1.5 rounded-full bg-dunst px-3 text-f14"><S.icon size={14} /> {S.short}</span>; })}</div>
            {m.prompts.map((x, i) => <div key={`${x.q}-${i}`} className="mt-6"><p className="text-f14 text-grau">{x.q}</p><p className="serif mt-1 text-f24 leading-[1.12] [overflow-wrap:anywhere]" translate="no">{x.a}</p></div>)}
            {m.photos.slice(1, 3).map((x) => <Bild key={x} src={x} name={m.name} className="mt-6 aspect-[4/5] w-full rounded-[26px]" />)}
          </>
        )}
      </div>
    </Sheet>
  );
}
