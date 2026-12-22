/* Die nächste Stunde versprechen: per Nadel oder per Knopf. Bleibt auf dem Gerät, niemand bekommt sie ungefragt zu sehen. */
import React, { useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { SPORTS, WD, pad2, startOfDay } from '../core/basis.jsx';
import { Chip, Press, Sheet, Slider, useApp } from '../ui/kit.jsx';
import { vorschlag } from './einheiten.ts';

const TAG = 86400000;
const uhr = (min) => `${pad2(Math.floor(min / 60))}:${pad2(min % 60)}`;
export const tagText = (ms, jetzt = Date.now()) => { const n = Math.round((startOfDay(ms) - startOfDay(jetzt)) / TAG); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `${WD[new Date(ms).getDay()]}, ${new Date(ms).getDate()}.`; };
export const wannText = (ms) => { const d = new Date(ms); return `${tagText(ms)}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };

/** Tag und Uhrzeit wählen. value = Zeitpunkt in ms */
export function WannWahl({ value, onChange, tage = 7 }) {
  const d = new Date(value); const min = d.getHours() * 60 + d.getMinutes(); const tag0 = startOfDay(Date.now());
  const setze = (tag, m) => { const x = new Date(tag); x.setHours(0, m, 0, 0); onChange(x.getTime()); };
  return (
    <div>
      <div className="noscroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Tag">
        {Array.from({ length: tage }, (_, i) => { const x = new Date(tag0); x.setDate(x.getDate() + i); const t = +startOfDay(x.getTime()); return <Chip key={i} active={+startOfDay(value) === t} onClick={() => setze(t, min)}>{tagText(t)}</Chip>; })}
      </div>
      <div className="mt-5 flex items-baseline justify-between"><span className="text-f14 text-grau">Uhrzeit</span><span className="tnum text-f28 font-bold tracking-[-0.03em]">{uhr(min)}</span></div>
      <Slider value={min} min={5 * 60} max={23 * 60} step={15} label="Uhrzeit" valueText={uhr(min)} onChange={(m) => setze(startOfDay(value), m)} />
    </div>
  );
}

export function NaechsteStunde({ open, onClose, einheiten }) {
  const { profile, data, setData, saveToCalendar } = useApp();
  const alt = data.versprechen; const meine = (profile.sports || []).filter((s) => SPORTS[s]); const [wann, setWann] = useState(0); const [sport, setSport] = useState('run');
  useEffect(() => { if (open) { setWann(alt && alt.start > Date.now() ? alt.start : vorschlag(einheiten)); setSport((alt && alt.sport) || meine[0] || 'run'); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const zuFrueh = wann < Date.now() + 60000;
  const merke = () => { const v = { id: `v_${wann}`, start: wann, sport }; setData((d) => ({ ...d, versprechen: v })); return v; };
  return (
    <Sheet open={open} onClose={onClose} title="Deine nächste Stunde" subtitle="Zehn Minuten vorher spannt sich die Nadel" size="auto"
      footer={(
        <div className="flex gap-2 px-5 pt-2">
          <Press onClick={() => { const v = merke(); saveToCalendar({ id: v.id, title: SPORTS[sport].label, start: v.start, dur: 60, place: '' }); onClose(); }} disabled={zuFrueh} aria-label="Versprechen und in den Kalender" className="soft flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full disabled:opacity-40"><CalendarPlus size={19} /></Press>
          <Press onClick={() => { merke(); onClose(); }} disabled={zuFrueh} className="ink h-[52px] flex-1 rounded-full text-f16 font-semibold">{zuFrueh ? 'Liegt schon hinter dir' : 'Versprechen'}</Press>
        </div>
      )}>
      <div className="px-5 pb-4 pt-1">
        {wann > 0 && <WannWahl value={wann} onChange={setWann} />}
        {meine.length > 1 && <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Sportart">{meine.map((s) => <Chip key={s} icon={SPORTS[s].icon} active={sport === s} onClick={() => setSport(s)}>{SPORTS[s].label}</Chip>)}</div>}
        {alt && alt.start > Date.now() - 3600000 && <button type="button" onClick={() => { setData((d) => ({ ...d, versprechen: null })); onClose(); }} className="tap mt-5 w-full py-2 text-center text-f14 font-medium text-grau">Doch nicht</button>}
      </div>
    </Sheet>
  );
}
