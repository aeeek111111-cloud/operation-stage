/* Ansicht 1 · Takt: das Metronom, ein Satz, ein Knopf. */
import React, { useContext, useMemo, useState } from 'react';
import { CalendarDays, Play } from 'lucide-react';
import { longDate, useNow } from '../core/basis.jsx';
import { SoundEngine, Haptics, fx } from '../core/fx.js';
import { Avatar, IconBtn, Press, Sheet, SheetCtx, useApp } from '../ui/kit.jsx';
import { useTabActive } from '../components/SpatialMotion.jsx';
import { Metronom } from './Metronom.tsx';
import { NaechsteStunde, wannText } from './NaechsteStunde.jsx';
import { einheitenAus, wortVon } from './einheiten.ts';
import { nadelVon, taktAus, taktSatz, wocheText, wortNadel } from './taktMath.ts';

export function WortWahl({ value, onChange }) {
  return (
    <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Einheiten pro Woche">
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <Press key={n} role="radio" aria-checked={value === n} onClick={() => { fx.tick(); onChange(n); }} className={`tnum flex h-[48px] items-center justify-center rounded-full text-f16 font-semibold ${value === n ? 'ink' : 'soft'}`}>{n}</Press>
      ))}
    </div>
  );
}

const Legende = ({ hell, titel, wert, onClick, label }) => {
  const T = onClick ? 'button' : 'div';
  return (
    <T type={onClick ? 'button' : undefined} onClick={onClick} aria-label={label} className={`flex min-w-0 flex-1 items-center gap-2.5 text-left ${onClick ? 'tap' : ''}`}>
      <span aria-hidden className={`h-[34px] w-[3px] shrink-0 rotate-[14deg] rounded-full ${hell ? 'bg-nebel' : 'bg-gold'}`} />
      <span className="min-w-0"><span className="block truncate text-f12 text-grau">{titel}</span><span className="tnum block truncate text-f16 font-semibold tracking-[-0.01em]">{wert}</span></span>
    </T>
  );
};

export function TaktTab({ termin = null, children = null }) {
  const { profile, data, setProfile, setTab, sessions, openPlanned, openLive } = useApp();
  const { stack } = useContext(SheetCtx); const vorn = useTabActive(); const now = useNow(15000);
  const [sheet, setSheet] = useState(null); const [zieht, setZieht] = useState(false);
  const einheiten = useMemo(() => einheitenAus(data), [data.activities, data.vorab, data.stunden]); // eslint-disable-line react-hooks/exhaustive-deps
  const takt = useMemo(() => taktAus(einheiten, now), [einheiten, now - (now % 600000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const wort = wortVon(profile); const v = data.versprechen && data.versprechen.start > now - 45 * 60000 ? data.versprechen : null;
  const inMin = v ? (v.start - now) / 60000 : null; const bald = inMin != null && inMin <= 10 && inMin > -5;
  const zustand = useMemo(() => ({ eigene: nadelVon(takt.stunden7, takt.proWoche), zweite: wortNadel(wort), bald }), [takt, wort, bald]);
  const geplant = sessions.filter((s) => s.start + (s.dur || 60) * 60000 > now).length; const wochen = wocheText(takt.stunden7);
  return (
    <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 116px)' }}>
      <div className="flex items-center gap-2 px-5">
        <p className="min-w-0 flex-1 truncate text-f14 font-medium text-grau">{longDate()}</p>
        <IconBtn label={geplant ? `Geplant: ${geplant}` : 'Geplant'} onClick={openPlanned} className="relative"><CalendarDays size={19} />{geplant > 0 && <span className="tnum absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-obsidian px-1 text-f12 font-bold text-white">{geplant}</span>}</IconBtn>
        <Press scale={0.92} onClick={() => setTab('profile')} aria-label="Zum Profil" className="rounded-full"><Avatar src={profile.photos[0]} name={profile.name} size={40} ring /></Press>
      </div>
      {termin}
      <Metronom greifbar hoert aktiv={vorn && !stack.length} zustand={zustand} hoehe="min(46vh, 380px)" className="mt-1"
        label={`Metronom: ${wochen} in den letzten 7 Tagen, ${takt.einheiten7} Einheiten. Dein Wort: ${wort} Einheiten pro Woche.`}
        onZug={setZieht} onKlick={() => { SoundEngine.impact(); Haptics.impact(); }} onVersprochen={() => setSheet('stunde')} />
      <div className="px-6 text-center">
        <p className="tnum text-f40 font-bold leading-none tracking-[-0.04em]">{wochen}</p>
        <p className="mx-auto mt-2 max-w-[300px] text-f16 leading-snug text-grau" aria-live="polite">{zieht ? 'Zieh weiter, bis es klickt: Damit versprichst du deine nächste Stunde.' : taktSatz({ ...takt, wort, inMin })}</p>
      </div>
      <div className="mx-5 mt-5 flex gap-4 border-t hair pt-4">
        <Legende titel="Du, letzte 7 Tage" wert={`${takt.einheiten7} ${takt.einheiten7 === 1 ? 'Einheit' : 'Einheiten'}`} />
        <Legende hell titel="Zweite Nadel: dein Wort" wert={`${wort}-mal pro Woche`} onClick={() => setSheet('wort')} label={`Dein Wort: ${wort} Einheiten pro Woche. Ändern`} />
      </div>
      <div className="px-5">
        <Press onClick={openLive} className="ink mt-5 flex h-[56px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={17} className="fill-current" /> Training starten</Press>
        <button type="button" onClick={() => setSheet('stunde')} className="tap mt-2 flex min-h-[44px] w-full items-center justify-center text-f14 font-medium text-grau">{v ? <>Versprochen:&nbsp;<span className="tnum font-semibold text-obsidian">{wannText(v.start)}</span></> : 'Nächste Stunde versprechen'}</button>
      </div>
      {children}
      <NaechsteStunde open={sheet === 'stunde'} onClose={() => setSheet(null)} einheiten={einheiten} />
      <Sheet open={sheet === 'wort'} onClose={() => setSheet(null)} title="Dein Wort" subtitle="So oft willst du pro Woche trainieren" size="auto">
        <div className="px-5 pb-4 pt-2">
          <WortWahl value={wort} onChange={(n) => setProfile((p) => ({ goal: { ...(p.goal || { type: 'km', value: 10 }), wort: n } }))} />
          <p className="mt-4 text-f14 leading-snug text-grau">Die zweite Nadel zeigt dein Versprechen an dich selbst. Schlägt deine goldene Nadel genauso weit aus, hast du es gehalten.</p>
        </div>
      </Sheet>
    </div>
  );
}
