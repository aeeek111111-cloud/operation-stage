/* Der wahre Satz: fertig formuliert vom Server, nur aus belegten Stunden. Tragen oder wegwerfen, umschreiben geht nicht. */
import { useState } from 'react';
import { de, sportOf, timeStr, tagKurz, mitTag } from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { Press, Sheet, useApp } from '../ui/kit.jsx';
import { STUFEN, satzAndere } from './stunden.ts';
import { t } from '../lib/i18n.js';

/** Zahl und Einheit bleiben in einer Zeile („20:40 Uhr“) */
const fest = (x) => t(x).replace(/(\d) (?=(?:Uhr|Minuten|Stunden?|Tage|Wochen|Workouts)\b)/g, '$1\u00A0');
const tagZeit = (ms) => { const d = new Date(ms); return `${mitTag(d, tagKurz(d))} · ${timeStr(ms)}`; };

export function StundenZeile({ h, stufe, note }) {
  const S = sportOf(h.sport);
  return (
    <div className="flex items-center gap-3 border-t hair py-3 first:border-t-0">
      <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-dunst text-graphit"><S.icon size={17} /></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-f16 font-medium">{S.label}</span><span className="tnum block truncate text-f12 text-grau">{tagZeit(h.start)} · {stufe || (h.level === 'timer_only' ? 'live' : STUFEN[h.level]) || ''}</span></span>
      <span className="tnum shrink-0 text-right text-f16 font-semibold">{h.min} <span className="text-f12 font-medium text-grau">Min.</span></span>
      {note > 0 && <span className="serif tnum w-9 shrink-0 text-right text-f18" aria-label={`Note ${de(note)}`}>{de(note)}</span>}
    </div>
  );
}

/** Eingraviert im Fuß des Metronoms. Ein neuer Satz wartet hier, bis du ihn trägst oder wegwirfst. */
export function SatzFuss({ nurGetragen = false }) {
  const { stunden, data, dates } = useApp(); const [auf, setAuf] = useState(false); const satz = stunden.satz || {}; const neu = nurGetragen ? null : satz.neu; const s = neu || satz.getragen; const [halt, setHalt] = useState(null); const zeig = s || halt;
  if (!zeig) return null; const ids = new Set(zeig.hours || []); const list = (data.stunden || []).filter((h) => ids.has(h.id));
  const waehle = (tragen) => { (tragen ? fx.sync : fx.tick)(); setHalt(zeig); setAuf(false); stunden.waehleSatz(zeig.id, tragen); setTimeout(() => setHalt(null), 500); };
  return (
    <>
      {s && <button type="button" onClick={() => setAuf(true)} aria-label={`Dein Satz · ${s.body} · ${neu ? 'Behalten oder wegwerfen' : 'Belege ansehen'}`} className="tap mx-auto block max-w-[330px] px-4 pb-3 text-center">
        {neu && <span className="mb-1 inline-flex h-[24px] items-center rounded-full bg-dunst px-2.5 text-f12 font-semibold text-obsidian">Neu: dein Satz der Woche</span>}
        <span className="serif block text-f16 leading-snug text-obsidian">{fest(s.body)}</span>
      </button>}
      <Sheet open={auf} onClose={() => setAuf(false)} title="Dein Satz" subtitle={neu ? 'Behalten oder wegwerfen' : 'Das steckt dahinter'} size="auto"
        footer={neu ? <div className="grid grid-cols-2 gap-2 px-5 pt-2"><Press onClick={() => waehle(true)} className="ink rauch h-[52px] rounded-full text-f16 font-semibold">Behalten</Press><Press onClick={() => waehle(false)} className="soft h-[52px] rounded-full text-f16 font-semibold">Wegwerfen</Press></div> : undefined}>
        <div className="px-5 pb-3">
          <p className="serif text-f24 leading-[1.1]">{fest(zeig.body)}</p>
          <p className="mt-2 text-f14 text-grau">{dates.drin && satzAndere(zeig.roh || '') ? 'Steht auch auf deiner Date-Karte.' : 'Siehst nur du.'}</p>
          <p className="mt-5 text-f12 text-grau">Diese Workouts</p>
          <div>{list.map((h) => <StundenZeile key={h.id} h={h} />)}{!list.length && <p className="mt-1 text-f14 text-grau">Älter als vier Monate.</p>}</div>
        </div>
      </Sheet>
    </>
  );
}
