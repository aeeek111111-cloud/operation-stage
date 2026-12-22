/* Karte in der Takt-Ansicht, Runde, Ergebnis und Einladung */
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Copy, Flag, Loader2, UserPlus } from 'lucide-react';
import { APP_NAME, EASE, appUrl, copyText } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { Haptics, SoundEngine, fx } from '../core/fx.js';
import { HoldToSign } from '../ui/HoldToSign.jsx';
import { Press, Sheet, useApp } from '../ui/kit.jsx';
import { wortVon } from '../takt/einheiten.ts';
import { wocheText } from '../takt/taktMath.ts';
import { Umschlag } from './Umschlag.jsx';
import { nochTage, oeffnetAm, standSatz, zweiterFehler } from './zweiter.ts';

async function bringeMit(profile, notify) {
  let code = null; try { code = await ds.createDuelInvite({ title: 'Stiller Zweiter', type: 'sessions', target: wortVon(profile), stake: '–', days: 7 }); } catch (e) { notify(zweiterFehler(e)); return; }
  if (!code) { notify('Der Link konnte nicht erstellt werden'); return; }
  const url = `${appUrl()}?duel=${code}`; const text = 'Sieben Tage, zwei Nadeln, eine Frage. Machst du mit?';
  if (navigator.share) { try { await navigator.share({ title: APP_NAME, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  notify((await copyText(`${text} ${url}`)) ? 'Link kopiert. Er gilt 7 Tage für eine Person.' : 'Link konnte nicht kopiert werden', Copy);
}

function Balken({ name, s, gold }) {
  return (
    <div className="mt-3">
      <div className="flex items-baseline justify-between gap-3"><span className="truncate text-f16 font-medium">{name}</span><span className="tnum shrink-0 text-f14 text-grau">{s.units} von {s.word} · {wocheText(s.minutes / 60)}</span></div>
      <div className="mt-1.5 h-[8px] overflow-hidden rounded-full bg-linie" role="meter" aria-label={`${name}: ${s.prozent} Prozent der eigenen normalen Woche`} aria-valuemin={0} aria-valuemax={130} aria-valuenow={s.prozent}><div className={`h-full rounded-full ${gold ? 'bg-gold' : 'bg-graphit'}`} style={{ width: `${Math.max(2, (s.prozent / 130) * 100)}%`, transition: 'width .8s cubic-bezier(.22,1,.36,1)' }} /></div>
      <p className="tnum mt-1 text-f12 text-grau">{s.prozent} % {gold ? 'deiner' : 'der eigenen'} normalen Woche</p>
    </div>
  );
}

function RundeSheet({ open, onClose }) {
  const { zweiter, stunden, profile, notify } = useApp(); const r = zweiter.jetzt; const [text, setText] = useState(''); const [zeig, setZeig] = useState(false); const [frag, setFrag] = useState(null);
  useEffect(() => { if (open) { setText(''); setZeig(false); setFrag(null); } }, [open]);
  if (!r) return <Sheet open={false} onClose={onClose} />;
  const wer = r.name || 'Dein Zweiter';
  return (
    <Sheet open={open} onClose={onClose} title={r.name ? `${r.name} und du` : 'Dein stiller Zweiter'} subtitle={r.name ? nochTage(r.bis) : `Ein echter Mensch, den du nicht kennst · ${nochTage(r.bis)}`}>
      <div className="px-5 pb-6">
        <p className="serif mt-1 text-f28 leading-[1.08]">{standSatz(r)}</p>
        <Balken name="Du" s={r.ich} gold /><Balken name={wer} s={r.andere} />
        <p className="mt-3 text-f12 leading-snug text-grau">Jeder wird an seiner eigenen normalen Woche gemessen. Über 130 % zählt nicht, auch Pausen gehören dazu.</p>
        <div className="card rim mt-6 rounded-[28px] p-5">
          <div className="mx-auto w-[62%]"><Umschlag siegel={(r.ich.sealed ? 1 : 0) + (r.andere.sealed ? 1 : 0)} /></div>
          <p className="serif mt-5 text-center text-f20 leading-snug">{r.frage}</p>
          {r.ich.sealed ? (
            <div className="mt-4 text-center">
              <p className="text-f14 text-grau">Deine Antwort ist versiegelt. {r.andere.sealed ? `${wer} hat auch geantwortet.` : `${wer} hat noch nicht geantwortet.`}</p>
              {zeig && <p className="mt-3 rounded-[16px] bg-sand px-4 py-3 text-left text-f16 leading-snug [overflow-wrap:anywhere]">{r.antwort}</p>}
              <div className="mt-2 flex justify-center gap-5"><button type="button" onClick={() => setZeig((x) => !x)} className="tap h-[44px] text-f14 font-medium text-grau">{zeig ? 'Verbergen' : 'Ansehen'}</button><button type="button" onClick={() => { fx.tick(); zweiter.versiegle(r.id, ''); }} className="tap h-[44px] text-f14 font-medium text-grau">Zurückziehen</button></div>
            </div>
          ) : (
            <div className="mt-4">
              <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 240))} rows={3} aria-label={r.frage} placeholder="Nur ehrlich. Mehr nicht." className="w-full resize-none rounded-[18px] border border-linie bg-weiss px-4 py-3 text-f16 leading-snug outline-none focus:border-graphit" />
              <p className="tnum mb-3 text-right text-f12 text-grau">{text.length} / 240</p>
              <HoldToSign label="Halten zum Versiegeln" disabled={text.trim().length < 3} onSign={async () => { const ok = await zweiter.versiegle(r.id, text.trim()); if (!ok) throw new Error('siegel'); }} />
            </div>
          )}
        </div>
        <p className="mt-4 text-f14 leading-snug text-grau">Am {oeffnetAm(r.bis)} öffnet sich der Umschlag, wenn ihr beide euer Wort gehalten und geantwortet habt. {r.name ? 'Dann lest ihr eure Antworten.' : 'Dann seht ihr Vorname und Antwort.'} Sonst bleibt er zu, und die Antworten werden gelöscht.</p>
        <div className="mt-5 border-t hair">
          {!r.name && <button type="button" onClick={() => bringeMit(profile, notify)} className="tap flex h-[52px] w-full items-center gap-3 border-b hair text-left text-f16"><UserPlus size={18} className="text-grau" /><span className="flex-1">Lieber jemanden mitbringen</span><ChevronRight size={16} className="text-nebel" /></button>}
          {!r.name && <button type="button" onClick={async () => { if (frag !== 'melden') { setFrag('melden'); return; } if (await zweiter.melde(r.id)) { notify('Gemeldet. Dieses Paar gibt es nicht mehr.', Flag); onClose(); } }} className="tap flex h-[52px] w-full items-center gap-3 border-b hair text-left text-f16"><Flag size={18} className="text-grau" /><span className="flex-1">{frag === 'melden' ? 'Wirklich melden? Nochmal tippen' : 'Melden und beenden'}</span></button>}
          <button type="button" onClick={async () => { if (frag !== 'aus') { setFrag('aus'); return; } if (await stunden.setPrefs({ rival_on: false })) onClose(); }} className="tap flex h-[52px] w-full items-center text-left text-f16 text-grau">{frag === 'aus' ? 'Wirklich ausschalten? Nochmal tippen' : 'Stillen Zweiten ausschalten'}</button>
        </div>
      </div>
    </Sheet>
  );
}

function ErgebnisSheet({ open, onClose }) {
  const { zweiter, openChat } = useApp(); const l = zweiter.letzte; const [auf, setAuf] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { if (!open || !l) { setAuf(false); return undefined; } const t = setTimeout(() => { setAuf(true); if (l.offen) { SoundEngine.matchPulse(); Haptics.success(); } }, 700); return () => clearTimeout(t); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!l) return <Sheet open={false} onClose={onClose} />;
  const weg = async () => { onClose(); setTimeout(() => zweiter.weglegen(l.id), 320); };
  return (
    <Sheet open={open} onClose={onClose} title={l.offen ? 'Der Umschlag ist offen' : 'Der Umschlag bleibt zu'} subtitle="Eure sieben Tage sind vorbei">
      <div className="flex min-h-full flex-col px-5 pb-4">
        <div className={`mx-auto w-[74%] ${l.offen ? 'mt-[24%]' : 'mt-6'}`}><Umschlag offen={l.offen && auf} siegel={l.offen ? 2 : 1}>{l.offen && <span className="serif text-f28 leading-none">{l.name}</span>}</Umschlag></div>
        {l.offen ? (
          <motion.div className="mt-7" initial={false} animate={{ opacity: auf ? 1 : 0, y: auf ? 0 : 14 }} transition={{ duration: 0.7, delay: auf ? 1.1 : 0, ease: EASE }} aria-hidden={!auf}>
            <p className="text-center text-f14 text-grau">{l.frage}</p>
            <p className="serif mt-4 text-center text-f28 leading-[1.12] [overflow-wrap:anywhere]">„{l.andereAntwort || 'Zurückgezogen.'}“</p><p className="mt-2 text-center text-f14 text-grau">{l.name}</p>
            {l.antwort && <p className="mt-6 rounded-[18px] bg-sand px-4 py-3 text-f14 leading-snug text-graphit [overflow-wrap:anywhere]"><span className="text-grau">Du: </span>{l.antwort}</p>}
          </motion.div>
        ) : <><p className="serif mt-8 text-center text-f28 leading-[1.1]">{l.gehalten ? 'Du hast dein Wort gehalten.' : 'Diese Woche hat dein Wort nicht ganz gereicht.'}</p><p className="mt-3 text-center text-f14 leading-snug text-grau">{l.gehalten ? 'Für den Umschlag braucht es beide. Die Antworten sind gelöscht, neue Woche, neuer Mensch.' : 'Die Antworten sind gelöscht. Neue Woche, neuer Mensch.'}</p></>}
        <div className="mt-auto pt-8">
          {l.offen && (l.peer ? <Press onClick={() => { onClose(); setTimeout(() => openChat(l.peer), 320); }} className="ink h-[54px] w-full rounded-full text-f16 font-semibold">{l.name} schreiben</Press>
            : <Press disabled={busy || l.gefragt} onClick={async () => { setBusy(true); await zweiter.kontakt(l.id); setBusy(false); }} className="ink flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : l.gefragt ? `Wartet auf ${l.name}` : 'In Kontakt bleiben'}</Press>)}
          {l.offen && !l.peer && <p className="mt-2 text-center text-f12 text-grau">{l.name} erfährt es erst, wenn ihr beide wollt. Nach 7 Tagen wird alles gelöscht.</p>}
          <button type="button" onClick={weg} className="tap mt-1 h-[48px] w-full text-f16 font-medium text-grau">Weglegen</button>
        </div>
      </div>
    </Sheet>
  );
}

/** Karte unter dem Startknopf. Sagt immer die Wahrheit, auch wenn gerade niemand da ist. */
export function ZweiterKarte() {
  const { zweiter, profile, notify } = useApp(); const [auf, setAuf] = useState(null); const { jetzt: r, letzte: l } = zweiter;
  if (!zweiter.bereit || !zweiter.an) return null;
  const box = 'card rim tap flex w-full items-center gap-4 rounded-[26px] p-4 text-left';
  return (
    <div className="mx-5 mt-7 flex flex-col gap-3">
      {l && (
        <button type="button" onClick={() => setAuf('ergebnis')} className={box}><span className="w-[92px] shrink-0"><Umschlag siegel={l.offen ? 2 : 1} /></span><span className="min-w-0 flex-1"><span className="block text-f16 font-semibold">{l.offen ? 'Ihr habt beide Wort gehalten' : 'Der Umschlag bleibt zu'}</span><span className="mt-0.5 block text-f14 leading-snug text-grau">{l.offen ? 'Tippen, um ihn zu öffnen.' : 'Eure sieben Tage sind vorbei.'}</span></span><ChevronRight size={18} className="text-nebel" /></button>
      )}
      {r ? (
        <button type="button" onClick={() => setAuf('runde')} className={box} aria-label={`${r.name || 'Dein stiller Zweiter'}, ${nochTage(r.bis)}. ${standSatz(r)}`}>
          <span className="w-[92px] shrink-0"><Umschlag siegel={(r.ich.sealed ? 1 : 0) + (r.andere.sealed ? 1 : 0)} /></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-f16 font-semibold">{r.name ? `${r.name} und du` : 'Dein stiller Zweiter'}</span><span className="mt-0.5 block text-f14 leading-snug text-grau">{r.laeuft ? `${r.name || 'Er oder sie'} trainiert gerade.` : standSatz(r)}</span>{!r.ich.sealed && <span className="mt-1 block text-f14 font-medium text-gold">Eine Frage wartet auf dich</span>}</span><ChevronRight size={18} className="text-nebel" />
        </button>
      ) : !l && (
        <div className="card rim rounded-[26px] p-5">
          <p className="text-f16 font-semibold">Der stille Zweite</p>
          <p className="mt-1 text-f14 leading-snug text-grau">{zweiter.grund === 'erst_trainieren' ? 'Nach deiner ersten belegten Einheit wird die zweite Nadel ein echter Mensch, den du nicht kennst. Sieben Tage lang.' : 'Gerade ist niemand frei. Wir erfinden niemanden: Bis ein echter Mensch da ist, zeigt die zweite Nadel dein eigenes Wort.'}</p>
          <button type="button" onClick={() => bringeMit(profile, notify)} className="tap mt-2 flex h-[44px] items-center gap-2 text-f14 font-semibold"><UserPlus size={16} /> Jemanden mitbringen</button>
        </div>
      )}
      <RundeSheet open={auf === 'runde'} onClose={() => setAuf(null)} /><ErgebnisSheet open={auf === 'ergebnis'} onClose={() => setAuf(null)} />
    </div>
  );
}

/** Link ?duel=…: Jemand möchte dich als Zweiten */
export function EinladungSheet({ duel, onClose }) {
  const { zweiter, notify } = useApp(); const [busy, setBusy] = useState(false); const name = duel ? duel.inviter_name : '';
  const ja = async () => { setBusy(true); const ok = await zweiter.nimmAn(duel.code); setBusy(false); if (ok) { fx.sync(); notify(`${name} ist jetzt deine zweite Nadel`); onClose(true); } };
  return (
    <Sheet open={!!duel} onClose={() => onClose(false)} size="auto" title={`${name} möchte dich als Zweiten`} subtitle="Sieben Tage, zwei Nadeln, eine Frage">
      <div className="px-5 pb-3">
        <div className="mx-auto mt-2 w-[60%]"><Umschlag siegel={0} /></div>
        <p className="mt-6 text-f16 leading-snug text-graphit">Du siehst {name} als zweite Nadel in deinem Metronom, und umgekehrt. Haltet ihr beide euer Wort, öffnet sich nach sieben Tagen euer Umschlag.</p>
        <p className="mt-2 text-f14 leading-snug text-grau">Mit dem Annehmen werdet ihr Freunde. Ihr seht voneinander nur Einheiten und Stunden, nie einen Ort.</p>
        <Press onClick={ja} disabled={busy} className="ink mt-5 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Annehmen'}</Press>
        <button type="button" onClick={() => onClose(false)} className="tap mt-1 h-[44px] w-full text-f14 font-medium text-grau">Nicht jetzt</button>
      </div>
    </Sheet>
  );
}
