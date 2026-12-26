/* Ansicht 4 · Date: nur da, wenn du sie eingeschaltet hast */
import { useRef, useState } from 'react';
import { ChevronRight, EyeOff, Loader2, Minus, Plus, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useNow, kurz } from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { Kopf } from '../ui/Kopf.jsx';
import { Chip, IconBtn, Press, Segmented, Sheet, Switch, useApp } from '../ui/kit.jsx';
import { Regeln } from '../ui/Regeln.jsx';
import { StandortFeld, WoLos } from '../ui/Standort.jsx';
import { DATE_FRAGE, SUCHT, phaseVon, suchtText, wannDate } from './dates.ts';
import { ErsteStunde } from './ErsteStunde.jsx';
import { Bild, MenschSheet, StundeAnbieten } from './Mensch.jsx';
import { Fest, FreundeFinden, Karte } from '../finden/FreundeFinden.jsx';
import { Schloss } from './Schloss.jsx';
import { shareProfile } from '../profil/Einstellungen.jsx';

const ICH = [{ value: 'w', label: 'Frau' }, { value: 'm', label: 'Mann' }, { value: 'd', label: 'Divers' }]; const ANDERE = [['w', 'Frauen'], ['m', 'Männer'], ['d', 'Diverse']];

/** Was gilt, bevor ihr euch seht */
const dateRegeln = (d, profile) => [['Ab 18 Jahren', Number(profile.age) >= 18], ['Ein Workout gemacht', d.stufe >= 1], ['Ein Foto von dir', (profile.photos || []).some(Boolean)], ['Genug passende Leute in deiner Nähe', d.drin ? d.offen : null], ['An 3 Tagen trainiert, dann kannst du Workout-Dates senden', d.stufe >= 2], ['Du siehst nur Leute, die auch trainiert haben', null], ['Es muss für beide passen', null], [d.ich && d.ich.km ? `Höchstens ${d.ich.km} km entfernt, ${d.ich.ab} bis ${d.ich.bis} Jahre` : 'Höchstens 250 km entfernt', null], ['Höchstens 3 offene Anfragen gleichzeitig', null]];

/** Eine Zahl mit Minus und Plus, zum Beispiel ein Alter */
function Stufe({ name, wert, min, max, onWert }) {
  const knopf = (d, I, wort) => <Press scale={0.92} disabled={d < 0 ? wert <= min : wert >= max} onClick={() => { fx.tick(); onWert(wert + d); }} aria-label={`${name}: ${wort}`} className="soft grid h-[44px] w-[44px] shrink-0 place-items-center rounded-full disabled:opacity-40"><I size={16} /></Press>;
  return <div className="flex min-w-0 flex-1 items-center justify-between rounded-full bg-dunst p-1">{knopf(-1, Minus, 'weniger')}<span className="text-center leading-none"><span className="block text-f12 text-grau">{name}</span><span className="serif tnum mt-0.5 block text-f18" aria-live="polite">{wert}</span></span>{knopf(1, Plus, 'mehr')}</div>;
}
const WEITEN = [25, 60, 100, 250];

function Angaben({ onFertig, alt = null }) {
  const { dates, profile, openProfil, stunden } = useApp(); const fest = stunden.prefs.gender || ''; const [g, setG] = useState(fest || (alt && alt.gender) || ''); const [seeks, setSeeks] = useState((alt && alt.seeks) || []); const [satz, setSatz] = useState((alt && alt.satz) || ''); const [sucht, setSucht] = useState((alt && alt.sucht) || ''); const [sicher, setSicher] = useState(false); const einmal = (alt && alt.fest && alt.seeks) || stunden.prefs.date_seeks || null; const [busy, setBusy] = useState(false); const foto = (profile.photos || []).some(Boolean);
  const [km, setKm] = useState((alt && alt.km) || 0); const [ab, setAb] = useState((alt && alt.ab) || 18); const [bis, setBis] = useState((alt && alt.bis) || 99);
  return (
    <div>
      {!fest && <><p className="mb-2 text-f14 font-medium text-graphit">Ich bin</p><Segmented value={g} onChange={setG} label="Ich bin" options={ICH} className="mb-5" /></>}
      <p className="mb-2 text-f14 font-medium text-graphit">Ich möchte sehen</p>{einmal ? <Fest l={einmal} /> : <><div className="flex flex-wrap gap-2">{ANDERE.map(([k, t]) => <Chip key={k} active={seeks.includes(k)} onClick={() => { setSicher(false); setSeeks((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k])); }}>{t}</Chip>)}</div><p className="mt-3 text-f14 font-medium leading-snug">Das wählst du nur einmal. Danach lässt es sich nicht mehr ändern.</p></>}
      {km > 0 && <div data-filter=""><p className="mb-2 mt-5 text-f14 font-medium text-graphit">Alter</p><div className="flex gap-2.5"><Stufe name="von" wert={ab} min={18} max={bis} onWert={setAb} /><Stufe name="bis" wert={bis} min={ab} max={99} onWert={setBis} /></div>
        <p className="mb-2 mt-5 text-f14 font-medium text-graphit">Entfernung</p><div className="flex flex-wrap gap-2" role="group" aria-label="Entfernung">{WEITEN.map((x) => <Chip key={x} active={km === x} aria-pressed={km === x} onClick={() => setKm(x)}><span className="tnum">{x} km</span></Chip>)}</div><p className="mt-2 text-f12 text-grau">Es zählt, was ihr beide eingestellt habt.</p></div>}
      <p className="mb-2 mt-5 text-f14 font-medium text-graphit">Was suchst du? <span className="font-normal text-grau">(freiwillig)</span></p><div className="flex flex-wrap gap-2" role="group" aria-label="Was suchst du?">{SUCHT.map(([k, t]) => <Chip key={k} active={sucht === k} aria-pressed={sucht === k} onClick={() => setSucht((x) => (x === k ? '' : k))}>{t}</Chip>)}</div>
      <label className="mt-5 block"><span className="mb-2 block text-f14 font-medium text-graphit">{DATE_FRAGE} <span className="font-normal text-grau">(freiwillig)</span></span><textarea value={satz} onChange={(e) => setSatz(kurz(e.target.value, 140))} rows={2} placeholder="z. B. Pommes am Kanal, in Laufschuhen" className="field" /></label>
      <p className="mt-4 text-f12 leading-snug text-grau">Wen du suchst, sieht niemand. Dass du hier bist, sieht nur, wer auch hier ist.</p>
      {foto ? <Press disabled={busy || !g || !(einmal || seeks).length} onClick={async () => { if (!einmal && !sicher) { setSicher(true); return; } setBusy(true); const ok = await (alt ? dates.aendere : dates.rein)({ gender: g, seeks: einmal || seeks, satz, sucht, ...(km ? { km, ab, bis } : {}) }); setBusy(false); if (ok) { fx.sync(); if (onFertig) onFertig(); } }} className="ink rauch mt-4 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : sicher && !einmal ? 'Ja, für immer so' : alt ? 'Speichern' : 'Los geht’s'}</Press>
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
/** Dieselben Karten wie bei Freunde. „Weiter“ legt jemanden nach hinten, ein Nein gibt es nicht. „Workout-Date“ öffnet Tag und Uhrzeit. */
function Stapel({ leute, onAuf, onAnfrage }) {
  const wurf = useRef(null); const [hinten, setHinten] = useState([]); const pos = (m) => hinten.lastIndexOf(m.id); const l = [...leute].sort((a, b) => pos(a) - pos(b)); const zahl = (m) => hinten.filter((x) => x === m.id).length;
  return (
    <>
      <div className="relative min-h-[300px] flex-1" data-noswipe="" data-datestapel={leute.length}>{l.slice(0, 3).map((m, i) => <Karte key={`${m.id}:${zahl(m)}`} m={m} vorn={i === 0} tiefe={i} wurf={wurf} ja="Workout-Date" unter={m.sucht ? suchtText(m.sucht) : ''} voll={() => onAnfrage(m)} onWisch={() => setHinten((h) => [...h, m.id])} onAuf={onAuf} />)}</div>
      <div className="mt-[34px] flex shrink-0 items-center gap-2.5">
        <Press onClick={() => setHinten((h) => h.slice(0, -1))} disabled={!hinten.length} aria-label="Letzte Karte zurückholen" className={`soft grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full transition-opacity ${hinten.length ? '' : 'opacity-40 max-[359px]:hidden'}`}><RotateCcw size={18} /></Press>
        <Press onClick={() => wurf.current && wurf.current(false)} aria-label="Weiter" className="soft klar grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full"><X size={22} /></Press>
        <Press onClick={() => onAnfrage(l[0])} className="ink rauch h-[54px] min-w-0 flex-1 truncate rounded-full px-3 text-f16 font-semibold">Workout-Date</Press>
      </div>
    </>
  );
}
/** Date geht erst auf, wenn genug passende Leute in der Nähe sind. Die vier Kugeln zeigen nur grob, wie weit es ist, nie eine genaue Zahl. */
function Warten({ regeln }) {
  const { dates, profile, notify } = useApp(); const w = dates.welle;
  return (
    <div className="px-2 pt-10 text-center" data-warten={w}>
      <div className="flex items-center justify-center gap-3" role="img" aria-label={`${w} von 4`}>{[0, 1, 2, 3].map((i) => <span key={i} className={`h-[34px] w-[34px] rounded-full ${i < w ? 'ink rauch' : 'soft'}`} />)}</div>
      <h2 className="serif mt-8 text-f28 leading-[1.05]">{!dates.ort ? 'Wo trainierst du?' : w >= 3 ? 'Gleich geht Date auf.' : 'Date geht bald auf.'}</h2>
      <p className="mx-auto mt-3.5 max-w-[310px] text-f16 leading-snug text-grau">{!dates.ort ? 'Trag deine Stadt ein, damit wir Leute in deiner Nähe finden.' : 'Du bist dabei. Sobald genug passende Leute in deiner Nähe sind, siehst du alle auf einmal.'}</p>
      {!dates.ort ? <div className="mt-7"><StandortFeld offen /></div>
        : <Press onClick={() => shareProfile(profile, notify)} className="ink rauch mt-7 h-[56px] w-full rounded-full text-f16 font-semibold">Leute einladen</Press>}
      {dates.ort && <p className="mx-auto mt-3 max-w-[290px] text-f12 leading-snug text-grau">Im Link steht nichts von Date.</p>}
      <WoLos className="mt-7" />
      <Regeln className="mt-8 text-left" titel="So funktioniert es" l={regeln} />
    </div>
  );
}
function DateAnsicht({ oben }) {
  const { dates, openLive, profile, notify } = useApp(); const regeln = dateRegeln(dates, profile); const now = useNow(15000); const [mensch, setMensch] = useState(null); const [gleich, setGleich] = useState(false); const auf = (m, zeit) => { setGleich(zeit); setMensch(m); }; const [stunde, setStunde] = useState(null); const [sheet, setSheet] = useState(false);
  const offen = dates.liste.filter((v) => !v.ja); const ja = dates.liste.filter((v) => v.ja && !(v.gesehen && v.chat)); const fehlt = Math.max(0, 3 - dates.tage);
  return (
    <div className="noscroll absolute inset-0 flex flex-col overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 104px)' }}>
      <Kopf titel="Leute">{dates.drin && <IconBtn label="Date einstellen" onClick={() => setSheet(true)}><SlidersHorizontal size={18} /></IconBtn>}</Kopf>
      {oben}
      {!dates.bereit ? <div className="flex h-[50vh] items-center justify-center text-grau"><Loader2 size={22} className="spin" /></div> : !dates.drin ? (
        <div className={`px-5 ${dates.stufe ? 'pt-12' : 'pt-[clamp(8px,calc(26vh-150px),84px)]'}`}>
          <Schloss stufe={dates.stufe ? 1 : 0} className="w-[104px]" />
          <h2 className={`serif text-center text-f28 leading-[1.05] ${dates.stufe ? 'mt-7' : 'mt-[clamp(20px,calc(18vh-104px),56px)]'}`}>{dates.stufe ? 'Komm auf die Liste.' : 'Date geht bald auf.'}</h2>
          <p className="mx-auto mt-3.5 max-w-[310px] text-center text-f16 leading-snug text-grau">{dates.stufe ? 'Zwei Angaben, dann bist du dabei. Date geht auf, sobald genug Leute in deiner Nähe sind.' : 'Sobald genug Leute in deiner Nähe sind. Mit einem Workout stehst du schon auf der Liste.'}</p>
          {dates.stufe ? <div className="card rim mt-7 rounded-[28px] p-5"><Angaben /></div> : <><Press onClick={() => shareProfile(profile, notify)} className="ink rauch mt-7 h-[56px] w-full rounded-full text-f16 font-semibold">Leute einladen</Press><button type="button" onClick={openLive} className="tap mt-1 h-[46px] w-full text-f14 font-medium text-grau">Workout starten</button></>}
          <WoLos className="mt-5" />
          <Regeln className="mt-8" titel="So funktioniert es" l={regeln} />
        </div>
      ) : (
        <div className="flex flex-1 flex-col px-5 pt-3">
          {dates.ich && dates.ich.hidden && <p className="mb-4 flex items-center gap-2 rounded-[18px] bg-dunst px-4 py-3 text-f14 leading-snug text-graphit"><EyeOff size={16} className="shrink-0" /> Du bist unsichtbar. Dich sieht nur, wem du ein Workout-Date sendest.</p>}
          {dates.stufe < 2 && <div className="card rim mb-5 flex items-center gap-4 rounded-[26px] p-4"><Schloss stufe={dates.stufe} className="w-[58px]" /><p className="min-w-0 flex-1 text-f14 leading-snug text-grau"><span className="block text-f16 font-semibold text-obsidian">{fehlt === 1 ? 'Noch ein Tag' : `Noch ${fehlt} Tage`}</span>mit Workout bis zu deinem ersten Date</p></div>}
          {ja.length > 0 && <div className="mb-6 flex flex-col gap-3">{ja.map((v) => { const p = phaseVon(v, now); return <button key={v.id} type="button" onClick={() => setStunde(v.id)} className="tap flex w-full items-center gap-4 ink rounded-[28px] p-4 text-left" aria-label={`${STAND[p]}: ${v.mensch.name}, ${wannDate(v.at)}`}><Bild src={v.mensch.photos[0]} name={v.mensch.name} className="h-[64px] w-[54px] shrink-0 rounded-[14px]" /><span className="min-w-0 flex-1"><span className="block text-f12 text-silber">{STAND[p]}</span><span className="block truncate text-f18 font-semibold tracking-[-0.02em]">{v.mensch.name}</span><span className="tnum block text-f14 text-nebel">{wannDate(v.at)}</span></span><ChevronRight size={18} className="text-nebel" /></button>; })}</div>}
          {offen.length > 0 && <div className="mb-6 flex flex-col gap-3">{offen.map((v) => <Angebot key={v.id} v={v} />)}</div>}
          {!dates.offen ? <Warten regeln={regeln} /> : dates.menschen.length ? <Stapel leute={dates.menschen} onAuf={(m) => auf(m, false)} onAnfrage={(m) => auf(m, true)} />
            : !offen.length && !ja.length && <div className="px-2 pt-10 text-center"><p className="serif text-f24 leading-[1.08]">Gerade ist niemand Neues hier.</p><p className="mx-auto mt-3 max-w-[290px] text-f14 leading-snug text-grau">Nur echte Menschen aus deiner Nähe. Schau später wieder rein.</p><WoLos className="mt-6" /><Regeln className="mt-7" titel="Wen du hier siehst" l={regeln} /></div>}
        </div>
      )}
      <MenschSheet m={mensch} gleich={gleich} onClose={() => setMensch(null)} />
      <ErsteStunde v={dates.liste.find((v) => v.id === stunde) || null} onClose={() => setStunde(null)} />
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Date einstellen">
        <div className="px-5 pb-5 pt-1">
          <div className="mb-6 flex items-center justify-between gap-4 rounded-[20px] bg-dunst px-4 py-3.5"><span className="min-w-0"><span className="block text-f16 font-medium">Unsichtbar</span><span className="block text-f12 leading-snug text-grau">Dich sieht nur, wem du schreibst</span></span><Switch on={!!(dates.ich && dates.ich.hidden)} label="Unsichtbar" onChange={(x) => dates.versteckt(x)} /></div>
          <div className="mb-6"><StandortFeld key={sheet ? 'o' : 'z'} /></div>
          <Angaben key={sheet ? 'auf' : 'zu'} alt={dates.ich} onFertig={() => setSheet(false)} /><Regeln className="mt-7" l={regeln} />
        </div>
      </Sheet>
    </div>
  );
}
