/* Dein Profil: belegte Stunden, dein Satz, vier Wochen als Taktband, jede Einheit einzeln. Kein Rang, keine Punkte. */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, ClipboardPen, Handshake, MapPin, QrCode, Settings, Share, ShieldCheck, TrendingUp, UserPlus, X } from 'lucide-react';
import { buergText, quote } from '../runden/runden.ts';
import { MON } from '../core/basis.jsx';
import { Avatar, IconBtn, Press, Segmented, Sheet, useApp } from '../ui/kit.jsx';
import { DATE_FRAGE } from '../date/dates.ts';
import { MenschSheet } from '../date/Mensch.jsx';
import { SatzFuss, StundenZeile } from '../stunde/Satz.jsx';
import { satzAndere } from '../stunde/stunden.ts';
import { tage } from '../stunde/stunden.ts';
import { einheitenAus } from '../takt/einheiten.ts';
import { stundenText } from '../takt/taktMath.ts';
import { noteVon } from '../lib/workoutCoach.js';
import { GymPRCard } from '../training/GymPRs.jsx';
import { AccountsSheet, AddPass, MyProfileView, shareProfile } from './Einstellungen.jsx';
import { PerformanceChart } from './Zahlen.jsx';

/** 28 Tage als Striche. Gold = belegt, grau = nur für dich. Lücken sind erlaubt und werden nicht kommentiert. */
function Taktband({ einheiten }) {
  const belegt = useMemo(() => tage(einheiten.filter((x) => x.quelle === 'belegt')), [einheiten]); const rest = useMemo(() => tage(einheiten.filter((x) => x.quelle !== 'belegt')), [einheiten]);
  const max = Math.max(60, ...belegt.map((b, i) => b + rest[i])); const n = belegt.filter((x) => x > 0).length;
  return (
    <figure>
      <div role="img" aria-label={`${n} von 28 Tagen mit Workout`} className="flex h-[84px] items-end justify-between">
        {belegt.map((b, i) => (
          <span key={i} className="flex h-full w-[6px] flex-col justify-end gap-[2px]">
            {rest[i] > 0 && <span className="w-full rounded-full bg-silber" style={{ height: `${Math.max(6, (rest[i] / max) * 100)}%` }} />}
            {b > 0 ? <span className="w-full rounded-full bg-obsidian" style={{ height: `${Math.max(8, (b / max) * 100)}%` }} /> : rest[i] ? null : <span className="h-[4px] w-full rounded-full bg-linie" />}
          </span>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-f12 text-grau"><span>vor 4 Wochen</span><span className="flex items-center gap-3"><span className="flex items-center gap-1"><i className="h-[8px] w-[8px] rounded-full bg-obsidian" /> bestätigt</span><span className="flex items-center gap-1"><i className="h-[8px] w-[8px] rounded-full bg-silber" /> nur Log</span></span><span>heute</span></figcaption>
    </figure>
  );
}

function Einheiten() {
  const { data, training: tr, openWorkout, openLive, openNachtragen, stunden } = useApp(); const [alle, setAlle] = useState(false); const [zahlen, setZahlen] = useState(false);
  const einheiten = useMemo(() => einheitenAus(data), [data]); const list = useMemo(() => einheitenAus(data, 1).filter((x) => x.quelle !== 'vorab'), [data]);
  // Jedes Workout hat eine Note und öffnet dieselbe Coach-Seite, auch wenn es auf einem anderen Gerät lief und hier keine Messwerte liegen
  const acts = data.activities || []; const zeilen = useMemo(() => list.map((x) => { const a = acts.find((y) => String(y.id) === x.id || (x.quelle === 'belegt' && y.sport === x.sport && Math.abs(y.start - x.start) < 20 * 60000)) || { id: `h_${x.id}`, sport: x.sport, start: x.start, min: Math.max(1, Math.round(x.min)), km: 0, source: 'gps' }; return { x, a, note: noteVon(a, acts) }; }), [list, acts]); // eslint-disable-line react-hooks/exhaustive-deps
  const roh = new Map((data.stunden || []).map((h) => [h.id, h])); const seit = stunden.summe && stunden.summe.since ? new Date(stunden.summe.since) : null;
  return (
    <div className="px-5">
      <div className="mt-7 flex items-end justify-between">
        <div><p className="serif text-f48 leading-none">{stundenText((stunden.summe ? stunden.summe.minutes : 0) / 60)}</p><p className="mt-1.5 text-f14 text-grau">{seit ? `seit ${MON[seit.getMonth()]} ${seit.getFullYear()}` : 'insgesamt'}</p></div>
        <Press onClick={() => setZahlen(true)} className="soft flex h-[40px] items-center gap-1.5 rounded-full px-4 text-f14 font-semibold"><TrendingUp size={15} /> Mehr Zahlen</Press>
      </div>
      <div className="mt-6"><Taktband einheiten={einheiten} /></div>
      <h2 className="mt-8 serif text-f24">Workouts</h2>
      {list.length ? (
        <div className="mt-1">
          {zeilen.slice(0, alle ? 200 : 6).map(({ x, a, note }) => { const h = { ...(roh.get(x.id) || { sport: x.sport, start: x.start }), min: Math.max(1, Math.round(a.min)) }; const zeile = <StundenZeile h={h} note={note} stufe={x.quelle === 'belegt' ? undefined : 'nur Log'} />;
            return <button key={x.id} type="button" onClick={() => openWorkout(a)} className="tap block w-full border-t hair text-left first:border-t-0">{zeile}</button>; })}
          {!alle && list.length > 6 && <button type="button" onClick={() => setAlle(true)} className="tap h-[48px] w-full text-f14 font-medium text-grau">Alle {list.length} ansehen</button>}
        </div>
      ) : (
        <Press onClick={openLive} className="ink rauch mt-4 h-[54px] w-full rounded-full text-f16 font-semibold">Erstes Workout starten</Press>
      )}
      <button type="button" onClick={openNachtragen} className="tap mt-4 flex h-[48px] w-full items-center gap-3 border-t hair text-left text-f14 text-graphit"><ClipboardPen size={17} /> <span className="flex-1">Workout nachtragen</span><ChevronRight size={16} className="text-nebel" /></button>
      <Sheet open={zahlen} onClose={() => setZahlen(false)} size="auto" title="Mehr Zahlen">
        <div className="px-5 pb-4">
          <PerformanceChart tr={tr} />
          <GymPRCard acts={data.activities} />
          {tr.records.length > 0 && (
            <section className="card rim mt-3 rounded-[28px] p-4">
              <p className="text-f16 font-semibold">Persönliche Rekorde</p>
              <div className="mt-2">{tr.records.map((r, i) => (
                <div key={r.name} className={`flex items-center gap-3 py-2.5 ${i ? 'border-t hair' : ''}`}><span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-dunst"><r.icon size={16} /></span><span className="flex-1"><span className="block text-f14 font-medium">{r.name}</span><span className="text-f12 text-grau">{r.when}</span></span><span className="tnum text-f16 font-semibold">{r.val}</span></div>
              ))}</div>
            </section>
          )}
        </div>
      </Sheet>
    </div>
  );
}

export function ProfilSheet({ ansicht, onClose }) {
  const { profile, notify, dates, stunden, takt, openTapIn } = useApp(); const [view, setView] = useState('stunden'); const [sheet, setSheet] = useState(null);
  useEffect(() => { if (ansicht) { setView(ansicht); stunden.lade(); } }, [ansicht]); // eslint-disable-line react-hooks/exhaustive-deps
  const w = (stunden.summe && stunden.summe.word) || {}; const satz = stunden.satz && stunden.satz.getragen;
  const ich = sheet === 'vorschau' ? { id: 'ich', name: profile.name, age: Number(profile.age) || 0, city: profile.city, photos: (profile.photos || []).filter(Boolean), sports: profile.sports || [], prompts: [...(dates.ich && dates.ich.satz ? [{ q: DATE_FRAGE, a: dates.ich.satz }] : []), ...(profile.prompts || []).filter((x) => x.a)], minutes: stunden.summe ? stunden.summe.minutes : 0, ...takt, kept: w.kept || 0, von: w.of || 0, offen: true, buergen: stunden.summe ? stunden.summe.buergen || 0 : 0, satz: satz ? satzAndere(satz.roh) : '', sucht: (dates.ich && dates.ich.sucht) || '', nah: null } : null;
  return (
    <Sheet open={!!ansicht} onClose={onClose} title="Dein Profil" >
      <div className="flex flex-col items-center px-5 pt-4 text-center">
        <Avatar src={profile.photos[0]} name={profile.name} size={96} ring />
        <h1 className="serif mt-3 text-f34 leading-[1.1]">{profile.name || 'Dein Profil'}{profile.age ? `, ${profile.age}` : ''}</h1>
        {profile.username && (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="text-f16 font-semibold text-graphit">@{profile.username}</span>
            <IconBtn label="Profil teilen" onClick={() => shareProfile(profile, notify)} size={32} tone="soft"><Share size={14} /></IconBtn>
            <IconBtn label="Freundes-Pass mit QR-Code" onClick={() => setSheet('pass')} size={32} tone="soft"><QrCode size={14} /></IconBtn>
            <IconBtn label="Partner-Scan: zusammen trainiert" onClick={openTapIn} size={32} tone="soft"><Handshake size={15} /></IconBtn>
          </div>
        )}
        {profile.username && <Press onClick={() => setSheet('pass')} className="ink rauch mb-2 mt-3 flex h-[46px] items-center justify-center gap-2 rounded-full px-6 text-f14 font-semibold"><UserPlus size={16} /> Freunde einladen</Press>}
        <p className="mt-1 flex items-center gap-1.5 text-f14 text-grau"><MapPin size={14} /> {profile.city || 'Ort fehlt'}</p>
        {quote(w.kept || 0, w.of || 0) != null && <p className="tnum mt-1 text-f14 font-medium">{`${quote(w.kept || 0, w.of || 0)} % verlässlich`}</p>}
        {stunden.summe && stunden.summe.buergen > 0 && <p className="mt-1 flex items-center gap-1.5 text-f14 text-graphit"><ShieldCheck size={15} /> {buergText(stunden.summe.buergen)}</p>}
        <div className="mt-3"><SatzFuss /></div>
      </div>
      <div className="mt-2 px-5"><Segmented value={view} onChange={setView} label="Profilbereich" options={[{ value: 'stunden', label: 'Workouts', icon: TrendingUp }, { value: 'ich', label: 'Einstellungen', icon: Settings }]} /></div>
      {view === 'stunden' ? <Einheiten /> : <MyProfileView bearbeiten={ansicht === 'ich'} onPreview={dates.drin ? () => setSheet('vorschau') : null} onAccounts={() => setSheet('konten')} />}
      <MenschSheet m={ich} nurSehen onClose={() => setSheet(null)} />
      <AccountsSheet open={sheet === 'konten'} onClose={() => setSheet(null)} />
      <Sheet open={sheet === 'pass'} onClose={() => setSheet(null)} size="auto" title="Freunde einladen" subtitle="Scannen lassen oder Link schicken">
        {profile.username && <div className="px-5"><AddPass profile={profile} /><Press onClick={() => shareProfile(profile, notify)} className="ink rauch mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Share size={16} /> Link verschicken</Press>
          <ol className="soft mt-3 space-y-1.5 rounded-[20px] px-4 py-3 text-f14 text-graphit">
            <li>1. Code scannen und Konto anlegen</li>
            <li>2. Teilen-Symbol → „Zum Home-Bildschirm“</li>
            <li>3. Dort einmal anmelden</li>
          </ol></div>}
      </Sheet>
    </Sheet>
  );
}
