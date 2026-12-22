/* Das Herz von „Heute“: der Pact. Wer sein Ziel verfehlt, lädt die anderen ein. */
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Ellipsis, Hand, Loader2, Plus, UserPlus, X } from 'lucide-react';
import { ds } from '../core/backend.js';
import { useNow } from '../core/basis.jsx';
import { Haptics, SoundEngine, fx } from '../core/fx.js';
import { t, wahl } from '../lib/i18n.js';
import { EINSAETZE, besserNaechste, ergebnis, pactAus, pactFehler, restText, teilePact } from '../lib/pacts.js';
import { Avatar, Chip, Field, IconBtn, Press, Segmented, Sheet, Wordmark, useApp } from '../ui/kit.jsx';
import { WortWahl } from '../ui/WortWahl.jsx';

const FEDER = { type: 'spring', stiffness: 150, damping: 15, mass: 0.9 };
export const REGEL = 'Es zählt nur, was live getrackt ist: ab 20 Minuten und mit Coach-Note ab 6,0.';
const Einsatz = ({ children }) => <span translate={EINSAETZE.includes(children) ? undefined : 'no'}>{children}</span>;

/** Röhre aus Glas, die sich füllt. Die Feder schwappt am Ende kurz nach. */
export function Roehre({ n, ziel, ich = false, label }) {
  const still = useReducedMotion(); const p = Math.min(1, n / ziel) * 100;
  return <div className="roehre" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={ziel} aria-valuenow={Math.min(n, ziel)}><motion.i className={ich ? 'ich' : ''} initial={still ? false : { width: '0%' }} animate={{ width: `${p}%` }} transition={still ? { duration: 0 } : FEDER} />{Array.from({ length: ziel - 1 }, (_, i) => <b key={i} style={{ left: `${((i + 1) / ziel) * 100}%` }} />)}</div>;
}
function Zeile({ x, p, laeuft }) {
  const { pacts } = useApp(); const [busy, setBusy] = useState(false); const fertig = x.n >= p.ziel;
  const stups = async () => { setBusy(true); const ok = await pacts.stups(p.id, x.id); setBusy(false); if (ok) { SoundEngine.impact(); Haptics.impact(); } };
  return (
    <div className="flex items-center gap-3 py-2">
      <Avatar src={x.foto} name={x.name} size={36} />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-2 text-f14"><span className="truncate font-medium" translate={x.ich ? undefined : 'no'}>{x.ich ? 'Du' : x.name}</span><span className="tnum shrink-0 text-grau">{Math.min(x.n, p.ziel)}/{p.ziel}</span></p>
        <div className="mt-1.5"><Roehre n={x.n} ziel={p.ziel} ich={x.ich} label={x.ich ? 'Dein Stand' : `Stand von ${x.name}`} /></div>
      </div>
      {fertig ? <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-obsidian text-white" role="img" aria-label="Geschafft"><Check size={16} /></span>
        : !x.ich && laeuft && <Press disabled={busy || x.gestupst} onClick={stups} aria-label={x.gestupst ? `${x.name} ist angestupst` : `${x.name} anstupsen`} className="soft flex h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 text-f12 font-semibold disabled:opacity-50">{busy ? <Loader2 size={14} className="spin" /> : x.gestupst ? 'Gestupst' : <><Hand size={14} /> Anstupsen</>}</Press>}
    </div>
  );
}
function PactKarte({ p, laeuft }) {
  const { notify } = useApp(); const now = useNow(30000); const [mehr, setMehr] = useState(false); const allein = p.leute.length < 2;
  return (
    <article className="glaskarte rounded-[32px] p-5" aria-label={t(`Pact: ${p.einsatz}`)}>
      <div className="flex items-center justify-between"><p className="tnum text-f14 text-grau">{laeuft ? <>{restText(p.ende, now)}<span className="text-nebel"> · </span>So, 23:59</> : 'Beginnt am Montag'}</p><IconBtn label="Pact verwalten" size={36} onClick={() => setMehr(true)}><Ellipsis size={18} /></IconBtn></div>
      <h2 className="serif mt-1 line-clamp-2 text-f34 leading-[1.1]"><Einsatz>{p.einsatz}</Einsatz></h2>
      <p className="mt-0.5 text-f14 text-grau">{`Wer ${p.ziel} ${p.ziel === 1 ? 'Workout' : 'Workouts'} verfehlt, lädt ein.`}</p>
      <div className="mt-4">{p.leute.map((x) => <Zeile key={x.id} x={x} p={p} laeuft={laeuft} />)}</div>
      {allein && <Press onClick={() => teilePact(p, notify)} className="soft mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><UserPlus size={17} /> Freunde einladen</Press>}
      <p className="mt-3 text-f12 leading-snug text-grau">{REGEL}</p>
      <Verwalten p={p} open={mehr} onClose={() => setMehr(false)} />
    </article>
  );
}
function Verwalten({ p, open, onClose }) {
  const { pacts, notify } = useApp(); const [frag, setFrag] = useState(false); useEffect(() => { if (open) setFrag(false); }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="Dein Pact" subtitle={`${p.leute.length} von 6 dabei`} size="auto">
      <div className="px-5 pb-4 pt-2">
        <p className="text-f16 leading-snug text-graphit">{REGEL} Die Woche geht von Montag bis Sonntag, 23:59.</p>
        {p.leute.length < 6 && <Press onClick={() => teilePact(p, notify)} className="soft mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><UserPlus size={18} /> Freunde einladen</Press>}
        <button type="button" onClick={async () => { if (!frag) { setFrag(true); return; } if (await pacts.raus(p.id)) onClose(); }} className="tap mt-2 h-[46px] w-full text-f14 font-medium text-grau">{frag ? 'Wirklich aussteigen? Nochmal tippen' : 'Aussteigen'}</button>
      </div>
    </Sheet>
  );
}
function Ergebnis({ p, onNeu }) {
  const { pacts } = useApp(); const e = ergebnis(p); const ich = e.wer.some((x) => x.ich); const wer = e.wer.filter((x) => !x.ich).map((x) => x.name); if (ich) wer.unshift(t('Du'));
  const titel = e.art === 'alle' ? 'Alle haben es geschafft.' : e.art === 'keiner' ? 'Keiner hat es geschafft.' : null;
  return (
    <article className="glaskarte rounded-[32px] p-5" aria-label="Ergebnis der letzten Woche">
      <div className="flex items-center justify-between"><p className="text-f14 text-grau">Letzte Woche</p><IconBtn label="Ergebnis schließen" size={36} onClick={() => pacts.weglegen(p.id)}><X size={17} /></IconBtn></div>
      <h2 className="serif mt-1 text-f34 leading-[1.1]">{titel || <><span translate="no">{wer.join(', ').replace(/, ([^,]*)$/, ` ${wahl('und', 'and', 'et')} $1`)}</span> {ich && wer.length === 1 ? 'lädst ein.' : ich ? 'ladet ein.' : wer.length > 1 ? 'laden ein.' : 'lädt ein.'}</>}</h2>
      <p className="mt-1 text-f16 text-grau">{e.art === 'alle' ? 'Niemand muss einladen.' : e.art === 'keiner' ? <><Einsatz>{p.einsatz}</Einsatz><span>, jeder zahlt selbst.</span></> : <Einsatz>{p.einsatz}</Einsatz>}</p>
      <div className="mt-3">{p.leute.map((x) => <Zeile key={x.id} x={x} p={p} laeuft={false} />)}</div>
      <Press onClick={onNeu} className="soft mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Plus size={18} /> Neuer Pact</Press>
    </article>
  );
}
function StartSheet({ open, onClose }) {
  const { pacts, notify } = useApp(); const [was, setWas] = useState('Kaffee'); const [eigen, setEigen] = useState(''); const [ziel, setZiel] = useState(3); const [woche, setWoche] = useState('jetzt'); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { const spaet = besserNaechste(); setWas('Kaffee'); setEigen(''); setWoche(spaet || pacts.da ? 'dann' : 'jetzt'); setZiel(3); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const einsatz = was === 'eigen' ? eigen.trim() : was;
  const los = async () => { setBusy(true); const p = await pacts.neu(einsatz, ziel, woche === 'dann'); setBusy(false); if (!p) return; fx.sync(); onClose(); setTimeout(() => teilePact(p, notify), 380); };
  return (
    <Sheet open={open} onClose={onClose} title="Pact starten" subtitle="Mit 2 bis 6 Freunden" size="auto"
      footer={<div className="px-5 pt-2"><Press onClick={los} disabled={busy || einsatz.length < 2} className="ink rauch flex h-[56px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Starten und Freunde einladen'}</Press></div>}>
      <div className="px-5 pb-4 pt-1">
        <p className="mb-2 text-f14 font-medium text-graphit">Wer es nicht schafft, lädt ein zu</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Einsatz">{EINSAETZE.map((x) => <Chip key={x} active={was === x} onClick={() => setWas(x)}>{x}</Chip>)}<Chip active={was === 'eigen'} onClick={() => setWas('eigen')}>Eigene Idee</Chip></div>
        {was === 'eigen' && <div className="mt-3"><Field label="Eigene Idee" value={eigen} onChange={(e) => setEigen(e.target.value.slice(0, 40))} placeholder="z. B. Frühstück" /></div>}
        <p className="mb-2 mt-6 text-f14 font-medium text-graphit">Workouts für jeden</p><WortWahl value={ziel} onChange={setZiel} />
        <Segmented className="mt-6" value={woche} onChange={setWoche} label="Welche Woche?" options={[{ value: 'jetzt', label: 'Diese Woche' }, { value: 'dann', label: 'Nächste Woche' }]} />
        <p className="mt-4 text-f12 leading-snug text-grau">{REGEL}</p>
      </div>
    </Sheet>
  );
}
export function PactHero() {
  const { pacts } = useApp(); const [neu, setNeu] = useState(false); const { da, bald, letzte } = pacts;
  return (
    <section className="mx-4 mt-5 flex flex-col gap-3" aria-label="Pacts">
      <AnimatePresence initial={false} mode="popLayout">
        {letzte && <motion.div key={letzte.id} exit={{ opacity: 0, scale: 0.97 }}><Ergebnis p={letzte} onNeu={() => setNeu(true)} /></motion.div>}
        {da && <motion.div key={da.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}><PactKarte p={da} laeuft /></motion.div>}
        {!da && bald && <motion.div key={bald.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}><PactKarte p={bald} laeuft={false} /></motion.div>}
        {!da && !bald && !letzte && (
          <motion.article key="start" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glaskarte rounded-[32px] p-6">
            <h2 className="serif text-f34 leading-[1.05]">Verbindliche Woche</h2>
            <p className="mt-2 max-w-[290px] text-f16 leading-snug text-grau">Ihr setzt euch ein Ziel. Wer es verfehlt, lädt die anderen ein.</p>
            <div className="mt-5 flex flex-col gap-2.5" aria-hidden="true"><Roehre n={3} ziel={4} ich /><Roehre n={2} ziel={4} /><Roehre n={1} ziel={4} /></div>
            <Press onClick={() => setNeu(true)} className="soft mt-6 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Plus size={18} /> Pact starten</Press>
          </motion.article>
        )}
      </AnimatePresence>
      <StartSheet open={neu} onClose={() => setNeu(false)} />
    </section>
  );
}

/** Die Einladung: ohne App und ohne Konto ansehbar. Mitmachen geht mit Konto, weil jedes Workout geprüft wird. */
export function PactSeite({ code, angemeldet, onZu, onKonto, onFertig }) {
  const [p, setP] = useState(undefined); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const now = useNow(30000);
  const ruf = async (tun) => { const r = await ds.rpc('pact_link', { p_code: code, p_do: tun }); setP(r ? pactAus(r) : null); return r; };
  useEffect(() => { ruf('sehen').catch((e) => { setP(null); setErr(pactFehler(e)); }); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  const ja = async () => { SoundEngine.unlock(); setBusy(true); setErr(''); try { if (await ruf('ja')) { SoundEngine.impact(); Haptics.impact(); onFertig(); } } catch (e) { setErr(pactFehler(e)); Haptics.error(); } finally { setBusy(false); } };
  const kopf = <div className="flex h-[40px] shrink-0 items-center justify-between px-5"><Wordmark height={14} />{onZu && <IconBtn label="Schließen" onClick={onZu} size={36}><X size={17} /></IconBtn>}</div>;
  return (
    <div className="ambient absolute inset-0 flex flex-col overflow-y-auto" style={{ paddingTop: 'calc(var(--top) + 8px)', paddingBottom: 'calc(var(--bot) + 18px)' }}>
      {kopf}
      {p === undefined ? <div className="grid flex-1 place-items-center text-grau"><Loader2 size={22} className="spin" /></div> : p === null ? (
        <div className="flex flex-1 flex-col justify-center px-6 text-center"><h1 className="serif text-f34 leading-[1.04]">Diesen Pact gibt es nicht mehr.</h1>{err && <p className="mt-3 text-f14 text-grau">{err}</p>}<Press onClick={onZu || onKonto} className="ink mt-8 h-[54px] w-full rounded-full text-f16 font-semibold">{onZu ? 'Schließen' : 'Eigenen Pact starten'}</Press></div>
      ) : (
        <div className="flex flex-1 flex-col px-5 pt-[7vh]">
          <p className="px-1 text-f16 text-grau">{p.dabei ? 'Du bist dabei.' : p.von ? `${p.von} lädt dich in einen Pact ein.` : 'Du bist in einen Pact eingeladen.'}</p>
          <h1 className="serif mt-1 px-1 text-f48 leading-[1] [overflow-wrap:anywhere]"><Einsatz>{p.einsatz}</Einsatz></h1>
          <p className="mt-3 px-1 text-f16 leading-snug text-graphit">{`Wer ${p.ziel} ${p.ziel === 1 ? 'Workout' : 'Workouts'} verfehlt, lädt ein.`}</p>
          <div className="glaskarte mt-6 rounded-[28px] p-5">
            <p className="tnum text-f14 text-grau">{p.beginn > now ? 'Beginnt am Montag' : <>{restText(p.ende, now)}<span className="text-nebel"> · </span>So, 23:59</>}</p>
            {p.leute.map((x, i) => <div key={i} className="pt-3"><p className="flex justify-between text-f14"><span className="font-medium" translate="no">{x.name}</span><span className="tnum text-grau">{Math.min(x.n, p.ziel)}/{p.ziel}</span></p><div className="mt-1.5"><Roehre n={x.n} ziel={p.ziel} ich label={`Stand von ${x.name}`} /></div></div>)}
          </div>
          <p className="mt-3 px-1 text-f12 leading-snug text-grau">{REGEL}</p>
          <div className="mt-auto pt-8">
            {err && <p role="alert" className="mb-2 text-center text-f14 text-rot">{err}</p>}
            {p.dabei ? <Press onClick={onZu} className="ink rauch h-[56px] w-full rounded-full text-f16 font-semibold">Zu meinem Pact</Press>
              : p.voll ? <p className="text-center text-f16 text-grau">Dieser Pact ist voll, sechs sind genug.</p>
                : <Press disabled={busy} onClick={angemeldet ? ja : onKonto} className="ink rauch flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Ich mache mit'}</Press>}
            {!angemeldet && !p.voll && <p className="mt-3 text-center text-f12 text-grau">Zum Mitmachen brauchst du ein Konto.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
