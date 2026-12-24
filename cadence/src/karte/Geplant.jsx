/* Geplant: alles, was vor dir liegt, in einer Liste. Dieselbe Quelle wie die Zahl am Kalender auf „Heute“ (src/lib/geplant.js). */
import { useMemo, useState } from 'react';
import { CalendarPlus, ChevronRight, Plus, X } from 'lucide-react';
import { firstName, sportOf, sportWort, useNow } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { TicketSheet } from '../haelfte/Haelften.jsx';
import { geplantes, offeneBeiFreunden } from '../lib/geplant.js';
import { einheitenAus } from '../takt/einheiten.ts';
import { NaechsteStunde, wannText } from '../takt/NaechsteStunde.jsx';
import { IconBtn, Press, Sheet, useApp } from '../ui/kit.jsx';
import { SessionRow } from './Einheiten.jsx';

function Zeile({ sport, titel, unter, eigen = false, onClick, label, children }) {
  const S = sportOf(sport);
  return (
    <li className="flex min-h-[66px] items-center gap-1 border-t hair">
      <button type="button" onClick={onClick} aria-label={label} className="tap flex min-h-[66px] min-w-0 flex-1 items-center gap-3 text-left">
        <S.icon size={19} strokeWidth={1.7} className="shrink-0 text-grau" />
        <span className="min-w-0 flex-1"><span className="block truncate text-f16" translate={eigen ? 'no' : undefined}>{titel}</span><span className="tnum block truncate text-f14 text-grau">{unter}</span></span>
        {!children && <ChevronRight size={16} className="shrink-0 text-nebel" />}
      </button>
      {children}
    </li>
  );
}
export function PlannedSheet({ open, onClose }) {
  const { data, sessions, haelften, runden, setTab, setData, openRunde, saveToCalendar } = useApp(); const now = useNow(30000); const [plan, setPlan] = useState(false); const [ticket, setTicket] = useState(null);
  const l = useMemo(() => geplantes({ data, sessions, haelften: haelften.liste, runden: runden.meine }, now), [data, sessions, haelften.liste, runden.meine, now]); const offen = offeneBeiFreunden(haelften.liste, now);
  const vorbei = sessions.filter((s) => s.start + (s.dur || 60) * 60000 <= now).slice(-5).reverse(); const einheiten = useMemo(() => einheitenAus(data), [data]); const h = ticket ? haelften.liste.find((x) => x.id === ticket) : null;
  const zeit = (x) => (x.ganz ? wannText(x.start).split(',').slice(0, -1).join(',') : wannText(x.start)); const dann = (tu) => { onClose(); setTimeout(tu, 320); };
  return (
    <>
      <Sheet open={open} onClose={onClose} size="auto" title="Geplant" subtitle={l.length ? (l.length === 1 ? 'Ein Termin' : `${l.length} Termine`) : undefined}
        footer={l.length ? <div className="px-5 pt-2"><Press onClick={() => setPlan(true)} className="soft klar flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Plus size={18} /> Workout planen</Press></div> : undefined}>
        <div className="px-5 pb-6 pt-1" data-geplant-liste={l.length}>
          {l.length > 0 && <ul className="-mt-px">{l.map((x) => (x.art === 'eigen' ? (
            <Zeile key={x.id} sport={x.sport} titel={sportWort(x.sport)} unter={zeit(x)} onClick={() => setPlan(true)} label={`${sportWort(x.sport)} ändern`}>
              <IconBtn label="In den Kalender" size={40} tone="flach" onClick={() => saveToCalendar({ id: x.id, title: sportOf(x.sport).label, start: x.start, dur: 60, place: '' })}><CalendarPlus size={18} /></IconBtn>
              <IconBtn label="Doch nicht" size={40} tone="flach" onClick={() => { fx.tick(); setData((d) => ({ ...d, versprechen: null })); }}><X size={18} /></IconBtn>
            </Zeile>
          ) : x.art === 'zuzweit' ? <Zeile key={x.id} sport={x.sport} titel={x.h.title || sportWort(x.sport)} eigen={!!x.h.title} unter={<>{zeit(x)} · {x.h.status === 'taken' ? <>mit <span translate="no">{(x.h.meine ? x.h.mit : x.h.von) || '…'}</span></> : 'noch offen, Link verschicken'}</>} onClick={() => setTicket(x.id)} />
            : x.art === 'runde' ? <Zeile key={x.id} sport={x.sport} titel={x.r.title} eigen unter={<>{zeit(x)} · Gruppe</>} onClick={() => dann(() => openRunde(x.id))} />
              : <li key={x.id} className="border-t hair py-3"><SessionRow s={x.s} /></li>))}</ul>}
          {!l.length && (
            <div className="flex flex-col items-center pb-2 pt-9 text-center">
              <p className="serif text-f28 leading-[1.14]">Noch nichts geplant.</p><p className="mt-2 max-w-[280px] text-f16 leading-snug text-grau">Trag dein nächstes Workout ein oder sag bei einem Event zu.</p>
              <Press onClick={() => setPlan(true)} className="ink rauch mt-7 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Plus size={18} /> Workout planen</Press>
              <Press onClick={() => dann(() => setTab('runden'))} className="soft klar mt-2 flex h-[52px] w-full items-center justify-center rounded-full text-f16 font-semibold">Events ansehen</Press>
            </div>
          )}
          {offen.length > 0 && <section className="mt-9"><h3 className="serif pb-2.5 text-f24 leading-[1.15]">Freunde suchen dich</h3><ul>{offen.map((x) => <Zeile key={x.id} sport={x.sport} titel={x.title || sportWort(x.sport)} eigen={!!x.title} unter={<>{wannText(x.start)} · <span translate="no">{firstName((byId(x.vonId) || {}).name) || x.von}</span></>} onClick={() => setTicket(x.id)} />)}</ul></section>}
          {vorbei.length > 0 && <section className="mt-9"><h3 className="serif pb-2.5 text-f24 leading-[1.15]">Vergangen</h3><ul>{vorbei.map((s) => <li key={s.id} className="border-t hair py-3"><SessionRow s={s} past /></li>)}</ul></section>}
        </div>
      </Sheet>
      <TicketSheet h={h || null} onClose={() => setTicket(null)} />
      <NaechsteStunde open={plan} onClose={() => setPlan(false)} einheiten={einheiten} />
    </>
  );
}
