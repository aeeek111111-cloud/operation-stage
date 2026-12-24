/* Aktivität eintragen oder als .GPX importieren. Danach öffnet sich dieselbe Coach-Seite wie nach einem Live-Workout. */
import { useRef, useState } from 'react';
import { ChevronRight, FileUp, Info, Loader2, Medal, Plus } from 'lucide-react';
import { CLOUD, SPORT_KEYS, de, hm, newId, sportOf, sportWort } from '../core/basis.jsx';
import { leseGpx } from '../lib/gpx.js';
import { loc, sprache } from '../lib/i18n.js';
import { benote, noteVon } from '../lib/workoutCoach.js';
import { Anstrengung } from '../stunde/LiveSheet.jsx';
import { Chip, Field, Press, useApp } from '../ui/kit.jsx';
import { Reihe } from '../ui/Reihe.jsx';
import { mitWerten } from './analyse.js';

const SPORT = ['run', 'walk', ...SPORT_KEYS.filter((k) => k !== 'run')]; const UEBUNGEN = ['Bankdrücken', 'Kniebeuge', 'Kreuzheben', 'Schulterdrücken', 'Klimmzüge', 'Rudern'];
/** Nur hier ergibt eine Strecke Sinn. Alles andere fragt nach der Anstrengung. */
export const MIT_STRECKE = new Set(['run', 'walk', 'trail', 'hike', 'bike', 'swim', 'row']);
const zahl = (s) => parseFloat(String(s).replace(',', '.'));

export function ActivityLogger({ kopf = true }) {
  const { data, addActivities, profile, openWorkout } = useApp(); const acts = (data && data.activities) || [];
  const [sport, setSport] = useState(() => (profile.sports || []).find((x) => SPORT.includes(x)) || 'strength'); const [km, setKm] = useState(''); const [min, setMin] = useState(''); const [rpe, setRpe] = useState(null); const [pr, setPr] = useState({ label: '', w: '', reps: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(null); const datei = useRef(null); const weit = MIT_STRECKE.has(sport); const gym = sport === 'strength' || sport === 'hybrid';
  const letzte = acts.slice().sort((a, b) => b.start - a.start).slice(0, 5); const fehler = (feld, text) => setErr({ feld, text }); const frisch = (f) => (e) => { f(e); setErr(null); };
  const merke = async (a) => { const fertig = benote(mitWerten(a, profile), acts, sprache()); const n = await addActivities([fertig], { silent: true }); return n ? fertig : null; }; // Die Coach-Seite öffnet sich gleich, ein Hinweis obendrauf wäre doppelt
  const save = async () => {
    if (busy) return; const k = weit && km.trim() ? zahl(km) : 0; const m = Math.round(zahl(min));
    if (!Number.isFinite(m) || m < 1 || m > 2880) { fehler('min', 'Trag die Dauer in Minuten ein.'); return; }
    if (!Number.isFinite(k) || k < 0 || k > 1000) { fehler('km', 'Zwischen 0 und 1000 Kilometern.'); return; }
    const pl = gym ? pr.label.trim().slice(0, 40) : ''; const pw = zahl(pr.w); const prp = Math.round(zahl(pr.reps || '1'));
    if (pl && (!Number.isFinite(pw) || pw <= 0 || pw > 1000 || !Number.isFinite(prp) || prp < 1 || prp > 100)) { fehler('pr', 'Trag Gewicht und Wiederholungen ein.'); return; }
    setBusy(true); setErr(null);
    try {
      const a = await merke({ id: newId('m_'), sport, start: Date.now() - m * 60000, km: Math.round(k * 100) / 100, min: m, kcal: null, source: 'manual', tele: { ...(rpe ? { rpe } : {}) }, ...(pl ? { prLabel: pl, prWeight: Math.round(pw * 10) / 10, prReps: prp } : {}) });
      setKm(''); setMin(''); setRpe(null); setPr({ label: '', w: '', reps: '' }); if (a) openWorkout(a);
    } catch { fehler('', 'Speichern hat nicht geklappt. Versuch es noch einmal.'); } finally { setBusy(false); }
  };
  const onGpx = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f || busy) return;
    if (!/\.gpx$/i.test(f.name || '') && !/gpx|xml/i.test(f.type || '')) { fehler('gpx', 'Das ist keine .GPX-Datei.'); return; }
    if (f.size > 25 * 1024 * 1024) { fehler('gpx', 'Die Datei ist zu groß, höchstens 25 MB.'); return; }
    setBusy(true); setErr(null);
    try {
      const a = await merke(leseGpx(await f.text()));
      if (a) openWorkout(a); else fehler('gpx', 'Diese Aktivität ist schon gespeichert.');
    } catch (x) { fehler('gpx', x && x.message === 'empty' ? 'In der Datei ist keine Strecke.' : x && x.message === 'zeit' ? 'In der Datei fehlen die Uhrzeiten.' : 'Diese Datei konnte nicht gelesen werden.'); } finally { setBusy(false); }
  };
  const meldung = (feld) => (err && err.feld === feld ? err.text : undefined);
  return (
    <section className={kopf ? 'mt-9' : 'pb-2'} data-eintragen="">
      {kopf && <h3 className="serif pb-3 text-f24 leading-[1.15]">Workout nachtragen</h3>}
      <div><Reihe rand={20} role="group" aria-label="Sportart">{SPORT.map((id) => <Chip key={id} small active={sport === id} icon={sportOf(id).icon} onClick={() => { setSport(id); setErr(null); }}>{sportWort(id)}</Chip>)}</Reihe></div>
      <div className={`mt-4 grid gap-3 ${weit ? 'grid-cols-2' : ''}`}>
        {weit && <Field label="Kilometer" value={km} inputMode="decimal" placeholder="z. B. 8,5" error={meldung('km')} onChange={frisch((e) => setKm(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7)))} />}
        <Field label="Minuten" value={min} inputMode="numeric" placeholder="z. B. 45" error={meldung('min')} onChange={frisch((e) => setMin(e.target.value.replace(/\D/g, '').slice(0, 4)))} />
      </div>
      <div className="mt-6" data-nodrag=""><p className="mb-2 text-f12 font-semibold uppercase tracking-[0.04em] text-grau">Anstrengung (RPE 1–10)</p><Anstrengung value={rpe} onChange={setRpe} /></div>
      {gym && (
        <div className="mt-6 border-t hair pt-4">
          <p className="flex items-center gap-1.5 text-f14 text-grau"><Medal size={15} /> Bester Satz, wenn du magst</p>
          <div className="mt-2.5"><Reihe rand={20}>{UEBUNGEN.map((l) => <Chip key={l} small active={pr.label === l} onClick={() => { setPr((p) => ({ ...p, label: p.label === l ? '' : l })); setErr(null); }}>{l}</Chip>)}</Reihe></div>
          <Field className="mt-3" label="Übung" value={pr.label} placeholder="z. B. Bankdrücken" onChange={frisch((e) => { const v = e.target.value.slice(0, 40); setPr((p) => ({ ...p, label: v })); })} />
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Gewicht (kg)" value={pr.w} inputMode="decimal" placeholder="z. B. 80" onChange={frisch((e) => { const v = e.target.value.replace(/[^\d.,]/g, '').slice(0, 6); setPr((p) => ({ ...p, w: v })); })} />
            <Field label="Wiederholungen" value={pr.reps} inputMode="numeric" placeholder="z. B. 5" onChange={frisch((e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 3); setPr((p) => ({ ...p, reps: v })); })} />
          </div>
        </div>
      )}
      {err && (err.feld === 'pr' || !err.feld) && <p role="alert" className="mt-3 text-f14 font-medium text-rot">{err.text}</p>}
      <Press onClick={save} disabled={busy} className="ink rauch mt-6 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Plus size={18} /> Eintragen</>}</Press>
      {kopf && <p className="mt-2.5 flex items-center justify-center gap-1.5 text-f12 text-grau"><Info size={13} className="shrink-0" /> Von Hand eingetragen zählt nur für dich</p>}
      {/* Nur mit Dateiendung UND Typen öffnet das iPhone „Dateien“ statt Fotos und Kamera */}
      <input ref={datei} type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" className="hidden" onChange={onGpx} aria-hidden="true" tabIndex={-1} />
      <Press onClick={() => datei.current && datei.current.click()} disabled={busy} className="soft mt-5 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><FileUp size={17} /> GPX-Datei importieren</Press>
      {meldung('gpx') && <p role="alert" className="mt-2 px-1 text-center text-f14 font-medium text-rot">{err.text}</p>}
      {letzte.length > 0 && (
        <ul className="mt-8">{letzte.map((x) => { const S = sportOf(x.sport); return (
          <li key={x.id} className="border-t hair"><button type="button" onClick={() => openWorkout(x)} aria-label={`Coach-Analyse: ${sportWort(x.sport)}`} className="tap flex min-h-[60px] w-full items-center gap-3 text-left">
            <S.icon size={19} className="shrink-0 text-grau" />
            <span className="min-w-0 flex-1"><span className="block truncate text-f16">{sportWort(x.sport)}{x.source === 'gpx' ? ' · GPX' : x.source === 'health' ? ' · Apple Health' : x.source === 'gps' ? ' · Live' : ''}</span><span className="tnum text-f12 text-grau">{new Date(x.start).toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' })} · {x.km ? `${de(x.km)} km` : hm(x.min)}{CLOUD && x.synced === false ? ' · wird synchronisiert' : ''}</span></span>
            <span className="serif tnum text-f18">{de(noteVon(x, acts))}</span><ChevronRight size={16} className="shrink-0 text-nebel" />
          </button></li>); })}</ul>
      )}
    </section>
  );
}
