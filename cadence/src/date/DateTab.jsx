/* Ansicht 4 · Date: nur da, wenn du sie eingeschaltet hast */
import { useState } from 'react';
import { ChevronRight, EyeOff, Loader2, SlidersHorizontal } from 'lucide-react';
import { useNow } from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { Kopf } from '../ui/Kopf.jsx';
import { Chip, IconBtn, Press, Segmented, Sheet, Switch, useApp } from '../ui/kit.jsx';
import { Regeln } from '../ui/Regeln.jsx';
import { DATE_FRAGE, SUCHT, phaseVon, wannDate } from './dates.ts';
import { ErsteStunde } from './ErsteStunde.jsx';
import { Bild, MenschKarte, MenschSheet, StundeAnbieten } from './Mensch.jsx';
import { Fest, FreundeFinden } from '../finden/FreundeFinden.jsx';
import { Schloss } from './Schloss.jsx';

const ICH = [{ value: 'w', label: 'Frau' }, { value: 'm', label: 'Mann' }, { value: 'd', label: 'Divers' }]; const ANDERE = [['w', 'Frauen'], ['m', 'Männer'], ['d', 'Diverse']];

/** Was gilt, bevor ihr euch seht */
const dateRegeln = (d, profile) => [['Ab 18 Jahren', Number(profile.age) >= 18], ['Ein Workout öffnet Date', d.stufe >= 1], ['Ein Foto von dir', (profile.photos || []).some(Boolean)], ['An 3 Tagen trainiert, dann kannst du Workout-Dates senden', d.stufe >= 2], ['Du siehst nur Leute, die auch trainiert haben', null], ['Es muss für beide passen, höchstens 60 km entfernt', null], ['Höchstens 3 offene Anfragen gleichzeitig', null]];

function Angaben({ onFertig, alt = null }) {
  const { dates, profile, openProfil, stunden } = useApp(); const fest = stunden.prefs.gender || ''; const [g, setG] = useState(fest || (alt && alt.gender) || ''); const [seeks, setSeeks] = useState((alt && alt.seeks) || []); const [satz, setSatz] = useState((alt && alt.satz) || ''); const [sucht, setSucht] = useState((alt && alt.sucht) || ''); const [sicher, setSicher] = useState(false); const einmal = (alt && alt.fest && alt.seeks) || stunden.prefs.date_seeks || null; const [busy, setBusy] = useState(false); const foto = (profile.photos || []).some(Boolean);
  return (
    <div>
      {!fest && <><p className="mb-2 text-f14 font-medium text-graphit">Ich bin</p><Segmented value={g} onChange={setG} label="Ich bin" options={ICH} className="mb-5" /></>}
      <p className="mb-2 text-f14 font-medium text-graphit">Ich möchte sehen</p>{einmal ? <Fest l={einmal} /> : <><div className="flex flex-wrap gap-2">{ANDERE.map(([k, t]) => <Chip key={k} active={seeks.includes(k)} onClick={() => { setSicher(false); setSeeks((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k])); }}>{t}</Chip>)}</div><p className="mt-3 text-f14 font-medium leading-snug">Das wählst du nur einmal. Danach lässt es sich nicht mehr ändern.</p></>}
      <p className="mb-2 mt-5 text-f14 font-medium text-graphit">Was suchst du? <span className="font-normal text-grau">(freiwillig)</span></p><div className="flex flex-wrap gap-2" role="group" aria-label="Was suchst du?">{SUCHT.map(([k, t]) => <Chip key={k} active={sucht === k} aria-pressed={sucht === k} onClick={() => setSucht((x) => (x === k ? '' : k))}>{t}</Chip>)}</div>
      <label className="mt-5 block"><span className="mb-2 block text-f14 font-medium text-graphit">{DATE_FRAGE} <span className="font-normal text-grau">(freiwillig)</span></span><textarea value={satz} onChange={(e) => setSatz(e.target.value.slice(0, 140))} rows={2} placeholder="z. B. Pommes am Kanal, in Laufschuhen" className="field" /></label>
      <p className="mt-4 text-f12 leading-snug text-grau">Wen du suchst, sieht niemand. Dass du hier bist, sieht nur, wer auch hier ist.</p>
      {foto ? <Press disabled={busy || !g || !(einmal || seeks).length} onClick={async () => { if (!einmal && !sicher) { setSicher(true); return; } setBusy(true); const ok = await (alt ? dates.aendere : dates.rein)({ gender: g, seeks: einmal || seeks, satz, sucht }); setBusy(false); if (ok) { fx.sync(); if (onFertig) onFertig(); } }} className="ink rauch mt-4 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : sicher && !einmal ? 'Ja, für immer so' : alt ? 'Speichern' : 'Los geht’s'}</Press>
        : <Press onClick={() => openProfil('ich')} className="ink rauch mt-4 h-[54px] w-full rounded-full text-f16 font-semibold">Zuerst ein Foto hinzufügen</Press>}
    </div>
  );
}

function Angebot({ v }) {
  const { dates, notify } = useApp(); const [zeit, setZeit] = useState(false); const [busy, setBusy] = useState(false); const m = v.mensch;
  const antworte = async (ja) => { setBusy(true); const ok = await dates.antworte(v.id, ja); setBusy(false); if (ok && ja) { fx.match(); notify(`Verabredet: ${wannDate(v.at)}`); } };
  return (
    <div className="card rim rounded-[26px] p-4">
      <div className="flex items-center gap-4"><Bild src={m.photos[0]} name={m.name} className="h-[76px] w-[62px] shrink-0 rounded-[16px]" /><span className="min-w-0 flex-1"><span className="block text-f16 font-semibold">{m.name}{v.vonMir ? '' : ' will ein Workout-Date'}</span><span className="tnum mt-0.5 block text-f16">{wannDate(v.at)}</span><span className="block text-f12 text-grau">{v.vonMir ? 'Wartet auf Antwort' : 'Jeder in seinem Gym, zur selben Zeit'}</span></span></div>
      {!v.vonMir && !zeit && <><div className="mt-4 grid grid-cols-2 gap-2"><Press disabled={busy} onClick={() => antworte(true)} className="ink rauch h-[48px] rounded-full text-f16 font-semibold">Ich bin dabei</Press><Press disabled={busy} onClick={() => setZeit(true)} className="soft h-[48px] rounded-full text-f16 font-semibold">Andere Zeit</Press></div><button type="button" onClick={() => antworte(false)} className="tap mt-1 h-[44px] w-full text-f14 font-medium text-grau">Passt nicht</button></>}
      {zeit && <div className="mt-4"><StundeAnbieten m={m} alt={v.at + 86400000} text="Neue Zeit senden" onFertig={() => { setZeit(false); notify('Neue Zeit vorgeschlagen'); }} /><button type="button" onClick={() => setZeit(false)} className="tap h-[44px] w-full text-f14 font-medium text-grau">Zurück</button></div>}
      {v.vonMir && <button type="button" onClick={() => dates.beende(v.id)} className="tap mt-1 h-[40px] w-full text-f14 font-medium text-grau">Zurückziehen</button>}
    </div>
  );
}

const STAND = { vorher: 'Verabredet', tuer: 'Jetzt einchecken', da: 'Du bist eingecheckt', laeuft: 'Euer Workout läuft', warten: 'Fast fertig', rueckblick: 'Euer Rückblick ist da', vorbei: 'Neue Zeit finden' };
/** Freunde ist der normale Bereich. Date steht nur daneben, wenn du es selbst eingeschaltet hast. Sonst fällt hier kein Wort darüber. */
export function DateTab() {
  const { dateAn, dates, finden, menschen: teil, setMenschen: setTeil } = useApp(); if (!dateAn) return <FreundeFinden />; const neu = dates.liste.some((v) => !v.ja && !v.vonMir);
  const oben = finden.da ? <div className="px-5 pb-1 pt-3"><Segmented value={teil} onChange={setTeil} label="Bereich" options={[{ value: 'freunde', label: 'Freunde' }, { value: 'date', label: neu ? <span className="relative">Date<span aria-hidden className="absolute -right-[13px] top-[2px] h-[7px] w-[7px] rounded-full bg-obsidian" /></span> : 'Date' }]} /></div> : null;
  return teil !== 'date' && finden.da ? <FreundeFinden oben={oben} /> : <DateAnsicht oben={oben} />;
}
function DateAnsicht({ oben }) {
  const { dates, openLive, profile } = useApp(); const regeln = dateRegeln(dates, profile); const now = useNow(15000); const [mensch, setMensch] = useState(null); const [stunde, setStunde] = useState(null); const [sheet, setSheet] = useState(false);
  const offen = dates.liste.filter((v) => !v.ja); const ja = dates.liste.filter((v) => v.ja && !(v.gesehen && v.chat)); const fehlt = Math.max(0, 3 - dates.tage);
  return (
    <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 124px)' }}>
      <Kopf titel="Date">{dates.drin && <IconBtn label="Date einstellen" onClick={() => setSheet(true)}><SlidersHorizontal size={18} /></IconBtn>}</Kopf>
      {oben}
      {!dates.bereit ? <div className="flex h-[50vh] items-center justify-center text-grau"><Loader2 size={22} className="spin" /></div> : !dates.drin ? (
        <div className={`px-5 ${dates.stufe ? 'pt-12' : 'pt-[clamp(8px,calc(26vh-150px),84px)]'}`}>
          <Schloss stufe={dates.stufe ? 1 : 0} className="w-[104px]" />
          <h2 className={`serif text-center text-f28 leading-[1.05] ${dates.stufe ? 'mt-7' : 'mt-[clamp(20px,calc(18vh-104px),56px)]'}`}>{dates.stufe ? 'Date ist offen.' : dates.vorschau ? `${dates.vorschau} Menschen sind schon da.` : 'Ein Workout öffnet Date.'}</h2>
          <p className="mx-auto mt-3.5 max-w-[310px] text-center text-f16 leading-snug text-grau">{dates.stufe ? 'Zwei Angaben, dann siehst du alle.' : 'Hier ist nur, wer wirklich trainiert.'}</p>
          {dates.stufe ? <div className="card rim mt-7 rounded-[28px] p-5"><Angaben /></div> : <Press onClick={openLive} className="ink rauch mt-7 h-[56px] w-full rounded-full text-f16 font-semibold">Workout starten</Press>}
          <Regeln className="mt-8" titel="So funktioniert es" l={regeln} />
        </div>
      ) : (
        <div className="px-5 pt-2">
          {dates.ich && dates.ich.hidden && <p className="mb-4 flex items-center gap-2 rounded-[18px] bg-dunst px-4 py-3 text-f14 leading-snug text-graphit"><EyeOff size={16} className="shrink-0" /> Du bist unsichtbar. Dich sieht nur, wem du ein Workout-Date sendest.</p>}
          {dates.stufe < 2 && <div className="card rim mb-5 flex items-center gap-4 rounded-[26px] p-4"><Schloss stufe={dates.stufe} className="w-[58px]" /><p className="min-w-0 flex-1 text-f14 leading-snug text-grau"><span className="block text-f16 font-semibold text-obsidian">{fehlt === 1 ? 'Noch ein Tag' : `Noch ${fehlt} Tage`}</span>mit Workout bis zu deinem ersten Date</p></div>}
          {ja.length > 0 && <div className="mb-6 flex flex-col gap-3">{ja.map((v) => { const p = phaseVon(v, now); return <button key={v.id} type="button" onClick={() => setStunde(v.id)} className="tap flex w-full items-center gap-4 ink rounded-[28px] p-4 text-left" aria-label={`${STAND[p]}: ${v.mensch.name}, ${wannDate(v.at)}`}><Bild src={v.mensch.photos[0]} name={v.mensch.name} className="h-[64px] w-[54px] shrink-0 rounded-[14px]" /><span className="min-w-0 flex-1"><span className="block text-f12 text-silber">{STAND[p]}</span><span className="block truncate text-f18 font-semibold tracking-[-0.02em]">{v.mensch.name}</span><span className="tnum block text-f14 text-nebel">{wannDate(v.at)}</span></span><ChevronRight size={18} className="text-nebel" /></button>; })}</div>}
          {offen.length > 0 && <div className="mb-6 flex flex-col gap-3">{offen.map((v) => <Angebot key={v.id} v={v} />)}</div>}
          {dates.menschen.length ? <><div className="flex flex-col gap-5">{dates.menschen.map((m) => <MenschKarte key={m.id} m={m} onClick={() => setMensch(m)} />)}</div></>
            : !offen.length && !ja.length && <div className="px-2 pt-10 text-center"><p className="serif text-f24 leading-[1.08]">Gerade ist niemand Neues hier.</p><p className="mx-auto mt-3 max-w-[290px] text-f14 leading-snug text-grau">Nur echte Menschen aus deiner Nähe. Schau später wieder rein.</p><Regeln className="mt-7" titel="Wen du hier siehst" l={regeln} /></div>}
        </div>
      )}
      <MenschSheet m={mensch} onClose={() => setMensch(null)} />
      <ErsteStunde v={dates.liste.find((v) => v.id === stunde) || null} onClose={() => setStunde(null)} />
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Date einstellen">
        <div className="px-5 pb-5 pt-1">
          <div className="mb-6 flex items-center justify-between gap-4 rounded-[20px] bg-dunst px-4 py-3.5"><span className="min-w-0"><span className="block text-f16 font-medium">Unsichtbar</span><span className="block text-f12 leading-snug text-grau">Dich sieht nur, wem du schreibst</span></span><Switch on={!!(dates.ich && dates.ich.hidden)} label="Unsichtbar" onChange={(x) => dates.versteckt(x)} /></div>
          <Angaben key={sheet ? 'auf' : 'zu'} alt={dates.ich} onFertig={() => setSheet(false)} /><Regeln className="mt-7" l={regeln} />
        </div>
      </Sheet>
    </div>
  );
}
