/* Der wahre Satz: fertig formuliert vom Server, nur aus belegten Stunden. Tragen oder wegwerfen, umschreiben geht nicht. */
import { useState } from 'react';
import { motion } from 'framer-motion';
import { EASE, WD, sportOf, timeStr } from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { Press, Sheet, useApp } from '../ui/kit.jsx';
import { STUFEN } from './stunden.ts';

const tagZeit = (ms) => { const d = new Date(ms); return `${WD[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}. · ${timeStr(ms)}`; };

export function StundenZeile({ h, stufe }) {
  const S = sportOf(h.sport);
  return (
    <div className="flex items-center gap-3 border-t hair py-3 first:border-t-0">
      <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-sand text-graphit"><S.icon size={17} /></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-f16 font-medium">{S.label}</span><span className="tnum block truncate text-f12 text-grau">{tagZeit(h.start)} · {stufe || STUFEN[h.level] || ''}</span></span>
      <span className="tnum shrink-0 text-right text-f16 font-semibold">{h.min} <span className="text-f12 font-medium text-grau">min</span></span>
    </div>
  );
}

function BelegSheet({ satz, onClose }) {
  const { data } = useApp(); const ids = new Set((satz && satz.hours) || []); const list = (data.stunden || []).filter((h) => ids.has(h.id));
  return (
    <Sheet open={!!satz} onClose={onClose} title="Woher der Satz kommt" subtitle="Diese Einheiten belegen ihn" size="auto">
      <div className="px-5 pb-3">
        <p className="serif text-f28 leading-[1.1]">{satz && satz.body}</p>
        <div className="mt-4">{list.map((h) => <StundenZeile key={h.id} h={h} />)}{!list.length && <p className="text-f14 text-grau">Die Einheiten sind älter als vier Monate.</p>}</div>
      </div>
    </Sheet>
  );
}

/** Eingraviert im Fuß des Metronoms */
export function SatzFuss() {
  const { stunden } = useApp(); const [auf, setAuf] = useState(null); const s = stunden.satz && stunden.satz.getragen; if (!s) return null;
  return (
    <>
      <button type="button" onClick={() => setAuf(s)} aria-label={`Dein wahrer Satz: ${s.body} Belege ansehen`} className="tap serif mx-auto block max-w-[320px] px-4 pb-3 text-center text-f16 leading-snug text-gold">{s.body}</button>
      <BelegSheet satz={auf} onClose={() => setAuf(null)} />
    </>
  );
}

export function SatzKarte() {
  const { stunden } = useApp(); const [auf, setAuf] = useState(null); const s = stunden.satz && stunden.satz.neu; if (!s) return null;
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="card rim mx-5 mt-5 rounded-[26px] p-5" aria-label="Dein wahrer Satz">
      <p className="text-f12 text-grau">Dein wahrer Satz</p>
      <button type="button" onClick={() => setAuf(s)} className="tap mt-1.5 block w-full text-left"><span className="serif block text-f28 leading-[1.08]">{s.body}</span><span className="mt-2 block text-f12 text-grau">Tippen zeigt, welche Einheiten ihn belegen.</span></button>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Press onClick={() => { fx.sync(); stunden.waehleSatz(s.id, true); }} className="ink h-[48px] rounded-full text-f16 font-semibold">Tragen</Press>
        <Press onClick={() => { fx.tick(); stunden.waehleSatz(s.id, false); }} className="soft h-[48px] rounded-full text-f16 font-semibold">Wegwerfen</Press>
      </div>
      <BelegSheet satz={auf} onClose={() => setAuf(null)} />
    </motion.section>
  );
}
