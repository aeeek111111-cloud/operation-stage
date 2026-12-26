/* Der Icebreaker: statt „Hey“ schickst du einen Block. Zusammen trainieren, ein Pact oder Rivalen für sieben Tage.
   Der andere sagt zu, macht ein Gegenangebot aus demselben Blatt oder schreibt einfach. */
import { useEffect, useState } from 'react';
import { ChevronRight, Dumbbell, HeartHandshake, Loader2, Swords } from 'lucide-react';
import { SPORTS, kurz } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { EINSAETZE, besserNaechste, pactEinladung } from '../lib/pacts.js';
import { WannWahl } from '../takt/NaechsteStunde.jsx';
import { einheitenAus, vorschlag } from '../takt/einheiten.ts';
import { Chip, Press, Segmented, Sheet, useApp } from '../ui/kit.jsx';
import { WortWahl } from '../ui/WortWahl.jsx';
import { rivaleEinladung } from '../zweiter/Zweiter.jsx';

const WAHL = [{ art: 'training', icon: Dumbbell, titel: 'Zusammen trainieren', text: 'Tag und Uhrzeit vorschlagen' }, { art: 'pact', icon: HeartHandshake, titel: 'Pact', text: 'Eine Woche. Wer es nicht schafft, lädt ein' }, { art: 'rivale', icon: Swords, titel: 'Rivale', text: 'Sieben Tage. Wer trainiert mehr?' }];
const SAETZE = ['Was geht?', 'Was trainierst du gerade?'];

/** Steht im leeren Chat, zum Beispiel direkt nach einem Match */
export function Eisbrecher({ id, onWahl }) {
  const { sendText } = useApp(); const p = byId(id); if (!p) return null;
  return (
    <section className="mx-auto mb-4 max-w-[340px]" data-eisbrecher="">
      <p className="serif pb-3 text-center text-f24 leading-[1.1]">Brich das Eis.</p>
      <div className="card rim overflow-hidden rounded-[24px]">{WAHL.map((w) => (
        <button key={w.art} type="button" onClick={() => { fx.tick(); onWahl(w.art); }} className="tap flex min-h-[66px] w-full items-center gap-3.5 border-t hair px-4 text-left first:border-t-0"><w.icon size={20} className="shrink-0 text-graphit" /><span className="min-w-0 flex-1"><span className="block text-f16 font-semibold">{w.titel}</span><span className="block text-f12 text-grau">{w.text}</span></span><ChevronRight size={16} className="shrink-0 text-nebel" /></button>))}</div>
      <p className="pb-2 pt-4 text-center text-f12 text-grau">oder schreib einfach</p>
      <div className="flex flex-wrap justify-center gap-2">{SAETZE.map((s) => <Press key={s} onClick={() => sendText(id, s)} className="soft h-[40px] rounded-full px-4 text-f14 font-medium">{s}</Press>)}</div>
    </section>
  );
}
/** auf = Art, mit der das Blatt öffnet. gegen: die Kennung des Vorschlags, den dieses Gegenangebot ersetzt */
export function VorschlagSheet({ id, auf, gegen = false, onClose }) {
  const { profile, data, pacts, notify, proposeSession, sendeEinladung } = useApp(); const p = id ? byId(id) : null; const [art, setArt] = useState('training'); const [sport, setSport] = useState('run'); const [wann, setWann] = useState(0); const [ort, setOrt] = useState(''); const [einsatz, setEinsatz] = useState('Kaffee'); const [ziel, setZiel] = useState(3); const [busy, setBusy] = useState(false);
  const meine = (profile.sports || []).filter((s) => SPORTS[s]); const beide = p ? meine.filter((s) => (p.sports || []).includes(s)) : []; const l = [...new Set([...beide, ...meine])].slice(0, 6); if (!l.length) l.push('strength', 'run');
  useEffect(() => { if (!auf) return; setArt(auf); setSport(l[0]); setWann(vorschlag(einheitenAus(data))); setOrt(''); setEinsatz('Kaffee'); setZiel(3); }, [auf]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <Sheet open={false} onClose={onClose} />;
  const mein = pacts.da || pacts.bald; const frei = mein && mein.leute.length < 6 && !mein.leute.some((x) => x.id === id); const frueh = wann < Date.now() + 10 * 60000;
  const los = async () => {
    setBusy(true); let ok = true;
    if (art === 'training') proposeSession(id, { sport, title: `${SPORTS[sport].short} · 1 Std.`, start: wann, dur: 60, place: ort.trim() }, gegen || undefined);
    else if (art === 'pact') { const x = frei ? mein : await pacts.neu(einsatz, ziel, besserNaechste() || !!pacts.da); if (x) sendeEinladung(id, pactEinladung(x), gegen || undefined); else ok = false; } else { const x = await rivaleEinladung(profile, notify); if (x) sendeEinladung(id, x, gegen || undefined); else ok = false; }
    setBusy(false); if (ok) { fx.sync(); onClose(); }
  };
  return (
    <Sheet open={!!auf} onClose={onClose} size="auto" title={gegen ? 'Dein Gegenangebot' : 'Mach einen Vorschlag'} subtitle={<span translate="no">{p.name}</span>}>
      <div className="px-5 pb-3 pt-1" data-vorschlag={art}>
        <Segmented value={art} onChange={setArt} label="Was?" options={[{ value: 'training', label: 'Training' }, { value: 'pact', label: 'Pact' }, { value: 'rivale', label: 'Rivale' }]} />
        {art === 'training' && <div className="mt-5">
          <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Sportart">{l.map((s) => <Chip key={s} active={sport === s} onClick={() => setSport(s)}>{SPORTS[s].short}</Chip>)}</div>
          {wann > 0 && <WannWahl value={wann} onChange={setWann} tage={14} />}
          <input value={ort} onChange={(e) => setOrt(kurz(e.target.value, 60))} placeholder="Wo? (freiwillig)" aria-label="Wo?" className="field mt-5" />
          <p className="mt-2 text-f12 leading-snug text-grau">Beim ersten Mal am besten an einem Ort mit anderen Leuten.</p>
        </div>}
        {art === 'pact' && (frei ? <p className="mt-6 text-f16 leading-snug text-graphit">{`Du hast schon einen Pact: ${mein.einsatz}. ${p.name} kann einsteigen.`}</p> : pacts.da && pacts.bald ? <p className="mt-6 text-f16 leading-snug text-graphit">Du hast schon zwei Pacts. Nächste Woche ist wieder Platz.</p> : <div className="mt-5">
          <p className="mb-2 text-f14 text-grau">Wer es nicht schafft, gibt aus</p><div className="flex flex-wrap gap-2">{EINSAETZE.map((x) => <Chip key={x} active={einsatz === x} onClick={() => setEinsatz(x)}>{x}</Chip>)}</div>
          <p className="mb-2 mt-6 text-f14 text-grau">Workouts für jeden</p><WortWahl value={ziel} onChange={setZiel} /></div>)}
        {art === 'rivale' && <p className="mt-6 text-f16 leading-snug text-graphit">{`Sieben Tage, du gegen ${p.name}. Sagt ${p.name} zu, endet dein jetziger Rivale.`}</p>}
        <Press disabled={busy || (art === 'training' && frueh) || (art === 'pact' && !frei && !!pacts.da && !!pacts.bald)} onClick={los} className="ink rauch mt-6 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : art === 'training' && frueh ? 'Das ist zu bald' : gegen ? 'Gegenangebot senden' : 'Vorschlag senden'}</Press>
      </div>
    </Sheet>
  );
}
