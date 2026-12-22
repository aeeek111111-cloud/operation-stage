/* Zu zweit: eigene Tickets und offene Hälften von Freund:innen, direkt unter dem Startknopf */
import React, { useState } from 'react';
import { CalendarPlus, Copy, MessageCircle, Share } from 'lucide-react';
import { APP_NAME, copyText, firstName } from '../core/basis.jsx';
import { byId } from '../core/backend.js';
import { Haptics, SoundEngine } from '../core/fx.js';
import { Press, Sheet, useApp } from '../ui/kit.jsx';
import { Glas } from './Glas.jsx';
import { kalender } from './HaelfteSeite.jsx';
import { datumText, haelfteLink, sportText, zeitText } from './haelfte.ts';

const seiten = (h) => (h.meine ? { links: { oben: sportText(h), name: 'Du' }, rechts: { oben: h.status === 'taken' ? 'dabei' : 'offen', name: h.status === 'taken' ? h.mit || 'Dabei' : '…' } } : { links: { oben: sportText(h), name: h.von }, rechts: { oben: h.dabei ? 'dabei' : 'offen', name: h.dabei ? 'Du' : 'Du?' } });

export async function teileHaelfte(h, notify) {
  const url = haelfteLink(h.code); const text = `${zeitText(h.start)}, ${sportText(h)}. Mir fehlt die zweite Hälfte. Bist du dabei?`;
  if (navigator.share) { try { await navigator.share({ title: APP_NAME, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  notify((await copyText(`${text} ${url}`)) ? 'Link kopiert' : 'Link konnte nicht kopiert werden', Copy);
}

export function TicketSheet({ h, onClose }) {
  const { haelften, notify, openChat } = useApp(); const [weg, setWeg] = useState(false); if (!h) return <Sheet open={false} onClose={onClose} />;
  const zu = h.status === 'taken'; const partner = h.meine ? h.mitId : h.vonId; const name = h.meine ? h.mit : h.von;
  const raus = async () => { if (!weg && zu) { setWeg(true); return; } await haelften.absagen(h.code); setWeg(false); onClose(); };
  return (
    <Sheet open={!!h} onClose={() => { setWeg(false); onClose(); }} title={zeitText(h.start)} subtitle={[datumText(h.start), sportText(h), h.ort].filter(Boolean).join(' · ')} size="auto">
      <div className="px-6 pb-4 pt-3">
        <Glas zu={zu} {...seiten(h)} />
        {h.status === 'off' && <p className="mt-5 text-center text-f16 text-grau">Abgesagt.</p>}
        {h.status !== 'off' && (
          <div className="mt-6 flex flex-col gap-2">
            {h.meine && !zu && <Press onClick={() => teileHaelfte(h, notify)} className="ink flex h-[54px] items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Share size={17} /> Andere Hälfte verschicken</Press>}
            {!h.meine && !h.dabei && <Press onClick={async () => { const r = await haelften.nimm(h.code); if (r) { SoundEngine.impact(); Haptics.impact(); onClose(); } }} className="ink h-[54px] rounded-full text-f16 font-semibold">Ich bin dabei</Press>}
            {zu && partner && <Press onClick={() => { onClose(); setTimeout(() => openChat(partner), 320); }} className="ink flex h-[54px] items-center justify-center gap-2 rounded-full text-f16 font-semibold"><MessageCircle size={17} /> {name} schreiben</Press>}
            {zu && <Press onClick={() => kalender(h)} className="soft flex h-[50px] items-center justify-center gap-2 rounded-full text-f16 font-semibold"><CalendarPlus size={17} /> In den Kalender</Press>}
            {zu && <p className="px-2 pt-2 text-center text-f14 leading-snug text-grau">{partner ? 'Startet beide eure Uhr rund um die verabredete Zeit, dann ist die Stunde zu zweit belegt.' : `${name || 'Dein Gast'} hat noch kein Konto. Deine Stunde zählt trotzdem.`}</p>}
            {(h.meine || h.dabei) && <button type="button" onClick={raus} className="tap h-[44px] text-f14 font-medium text-grau">{weg ? 'Wirklich absagen? Nochmal tippen' : zu ? 'Absagen' : 'Zurückziehen'}</button>}
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function Haelften() {
  const { haelften } = useApp(); const [auf, setAuf] = useState(null); const list = haelften.liste.filter((h) => h.status !== 'off'); const offen = auf && haelften.liste.find((x) => x.id === auf);
  return (
    <>
      {list.length > 0 && (
        <section className="mt-8" aria-label="Zu zweit">
          <h2 className="px-5 text-f20 font-semibold tracking-[-0.02em]">Zu zweit</h2>
          <div className="noscroll flex snap-x gap-3 overflow-x-auto px-5 pb-8 pt-4" data-noswipe="">
            {list.map((h) => (
              <button key={h.id} type="button" onClick={() => setAuf(h.id)} className="tap w-[280px] shrink-0 snap-center text-left" aria-label={`${zeitText(h.start)}, ${sportText(h)}, ${h.status === 'taken' ? 'vergeben' : 'offen'}`}>
                <Glas klein zu={h.status === 'taken'} {...seiten(h)} /><span className="mt-4 block text-f16 font-semibold">{zeitText(h.start)}</span>
                <span className="block truncate text-f14 text-grau">{h.meine ? (h.status === 'taken' ? `mit ${h.mit || 'deiner zweiten Hälfte'}` : 'Noch offen, Link verschicken') : h.dabei ? `mit ${h.von}` : `${firstName((byId(h.vonId) || {}).name) || h.von} sucht dich`}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <TicketSheet h={offen || null} onClose={() => setAuf(null)} />
    </>
  );
}
