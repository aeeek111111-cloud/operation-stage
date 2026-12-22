/* Die nächste Stunde versprechen: per Nadel oder per Knopf. Allein bleibt sie auf dem Gerät, zu zweit wird daraus ein Ticket. */
import { useEffect, useState } from 'react';
import { CalendarPlus, Loader2 } from 'lucide-react';
import { SPORTS, WD, pad2, startOfDay } from '../core/basis.jsx';
import { Chip, Field, Press, Segmented, Sheet, Slider, Switch, useApp } from '../ui/kit.jsx';
import { teileHaelfte } from '../haelfte/Haelften.jsx';
import { KREISE } from '../haelfte/haelfte.ts';
import { vorschlag } from './einheiten.ts';

const TAG = 86400000;
const uhr = (min) => `${pad2(Math.floor(min / 60))}:${pad2(min % 60)}`;
const tagText = (ms, jetzt = Date.now()) => { const n = Math.round((startOfDay(ms) - startOfDay(jetzt)) / TAG); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `${WD[new Date(ms).getDay()]}, ${new Date(ms).getDate()}.`; };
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

function KreisWahl({ value, onChange }) {
  const { haelften, stunden } = useApp(); const k = KREISE.find((x) => x.id === value); const zuKlein = value === 'city' && !haelften.stadtOffen; const angabe = value === 'women' && stunden.prefs.woman !== true;
  return (
    <div>
      <p className="mb-2 text-f14 font-medium text-graphit">Wer darf dazukommen?</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Wer darf dazukommen?">{KREISE.map((x) => <Chip key={x.id} active={value === x.id} onClick={() => onChange(x.id)}>{x.label}</Chip>)}</div>
      <p className="mt-2.5 text-f14 leading-snug text-grau">{zuKlein ? `Geht ab 30 Aktiven in deiner Stadt. ${haelften.aktiv ? `Gerade sind es ${haelften.aktiv}.` : 'Noch sind es zu wenige.'} Verschick bis dahin den Link.` : k.text}</p>
      {angabe && <div className="mt-3 flex items-center justify-between gap-3 rounded-[18px] bg-sand px-4 py-3"><span className="text-f14 leading-snug">Ich bin eine Frau<span className="block text-f12 text-grau">Sieht niemand. Nur alle 90 Tage änderbar.</span></span><Switch on={false} label="Ich bin eine Frau" onChange={() => stunden.setPrefs({ woman: true })} /></div>}
    </div>
  );
}

/** start = gewünschter Beginn, zum Beispiel ein Fenster aus dem Haus */
export function NaechsteStunde({ open, onClose, einheiten, start = 0 }) {
  const { profile, data, setData, saveToCalendar, haelften, stunden, notify } = useApp();
  const alt = data.versprechen; const meine = (profile.sports || []).filter((s) => SPORTS[s]); const [wann, setWann] = useState(0); const [sport, setSport] = useState('run');
  const [zwei, setZwei] = useState(false); const [titel, setTitel] = useState(''); const [ort, setOrt] = useState(''); const [kreis, setKreis] = useState('link'); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setWann(start || (alt && alt.start > Date.now() ? alt.start : vorschlag(einheiten))); setSport((alt && alt.sport) || meine[0] || 'run'); setZwei(false); setTitel(''); setOrt(''); setKreis('link'); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const zuFrueh = wann < Date.now() + 5 * 60000; const gesperrt = zuFrueh || busy || (zwei && ((kreis === 'city' && !haelften.stadtOffen) || (kreis === 'women' && stunden.prefs.woman !== true)));
  const merke = () => { const v = { id: `v_${wann}`, start: wann, sport }; setData((d) => ({ ...d, versprechen: v })); return v; };
  const los = async () => {
    if (!zwei) { merke(); onClose(); return; }
    setBusy(true); const h = await haelften.neu({ sport, title: titel, ort, start: wann, kreis }); setBusy(false); if (!h) return;
    onClose(); if (kreis === 'link') setTimeout(() => teileHaelfte(h, notify), 350); else notify('Deine Hälfte ist offen');
  };
  return (
    <Sheet open={open} onClose={onClose} title="Deine nächste Stunde" subtitle="Zehn Minuten vorher spannt sich die Nadel" size={zwei ? 'large' : 'auto'}
      footer={(
        <div className="flex gap-2 px-5 pt-2">
          {!zwei && <Press onClick={() => { const v = merke(); saveToCalendar({ id: v.id, title: SPORTS[sport].label, start: v.start, dur: 60, place: '' }); onClose(); }} disabled={zuFrueh} aria-label="Versprechen und in den Kalender" className="soft flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full disabled:opacity-40"><CalendarPlus size={19} /></Press>}
          <Press onClick={los} disabled={gesperrt} className="ink flex h-[52px] flex-1 items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : zuFrueh ? 'Liegt schon hinter dir' : zwei ? (kreis === 'link' ? 'Andere Hälfte verschicken' : 'Hälfte öffnen') : 'Versprechen'}</Press>
        </div>
      )}>
      <div className="px-5 pb-4 pt-1">
        {wann > 0 && <WannWahl value={wann} onChange={setWann} tage={14} />}
        {meine.length > 1 && <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Sportart">{meine.map((s) => <Chip key={s} icon={SPORTS[s].icon} active={sport === s} onClick={() => setSport(s)}>{SPORTS[s].label}</Chip>)}</div>}
        <Segmented className="mt-6" value={zwei ? 'zwei' : 'allein'} onChange={(v) => setZwei(v === 'zwei')} label="Allein oder zu zweit" options={[{ value: 'allein', label: 'Allein' }, { value: 'zwei', label: 'Zu zweit' }]} />
        {zwei && (
          <div className="mt-5 flex flex-col gap-4">
            <Field label="Was habt ihr vor?" value={titel} onChange={(e) => setTitel(e.target.value.slice(0, 60))} placeholder={sport === 'hybrid' ? 'z. B. HYROX-Doubles' : SPORTS[sport].label} />
            <Field label="Treffpunkt" value={ort} onChange={(e) => setOrt(e.target.value.slice(0, 80))} placeholder="Sieht nur, wer zusagt" />
            <KreisWahl value={kreis} onChange={setKreis} />
          </div>
        )}
        {!zwei && !start && alt && alt.start > Date.now() - 3600000 && <button type="button" onClick={() => { setData((d) => ({ ...d, versprechen: null })); onClose(); }} className="tap mt-4 w-full py-2 text-center text-f14 font-medium text-grau">Doch nicht</button>}
      </div>
    </Sheet>
  );
}
