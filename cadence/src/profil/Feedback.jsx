/* Fehler oder Idee schicken: ein Feld, ein Knopf. Landet direkt in der Datenbank, niemand muss dafür eine Mail schreiben. */
import { useState } from 'react';
import { Check, Loader2, Send } from 'lucide-react';
import { BRAND } from '../../brand.js';
import { ds } from '../core/backend.js';
import { grund, kurz } from '../core/basis.jsx';
import { fx } from '../core/fx.js';
import { info } from '../core/melder.js';
import { Press, Sheet } from '../ui/kit.jsx';

export function FeedbackSheet({ open, onClose }) {
  const [text, setText] = useState(''); const [stand, setStand] = useState(''); const [fehler, setFehler] = useState(null); const kurzTxt = text.trim().length < 3;
  const zu = () => { onClose(); if (stand === 'da') setTimeout(() => { setText(''); setStand(''); }, 400); };
  const los = async () => {
    if (kurzTxt || stand) return; setStand('laedt'); setFehler(null);
    try { await ds.rpc('feedback_send', { p_text: text.trim(), p_info: info() }); fx.sync(); setStand('da'); }
    catch (e) { setStand(''); setFehler(e && e.code === 'update' ? 'mail' : grund(e)); }
  };
  return (
    <Sheet open={open} onClose={zu} size="auto" title={stand === 'da' ? 'Danke!' : 'Fehler oder Idee'}>
      <div className="px-5 pb-5 pt-1">
        {stand === 'da' ? (
          <div className="flex flex-col items-center text-center"><span className="ink mt-2 grid h-[52px] w-[52px] place-items-center rounded-full"><Check size={22} /></span><p className="mt-4 text-f16 leading-snug text-graphit">Ist angekommen. Wir lesen jede Nachricht.</p>
            <Press onClick={zu} className="ink rauch mt-6 h-[54px] w-full rounded-full text-f16 font-semibold">Fertig</Press></div>
        ) : (
          <>
            <textarea value={text} onChange={(e) => { setText(kurz(e.target.value, 1000)); setFehler(null); }} rows={5} aria-label="Deine Nachricht" placeholder="Was nervt, was fehlt, was ist kaputt?" className="field block w-full resize-none rounded-[20px] px-4 py-3 text-f16 leading-snug outline-none" />
            <p className="mt-2 text-f12 leading-snug text-grau">Geht direkt an uns. App-Version und Gerät gehen mit, damit wir den Fehler finden.</p>
            {fehler && <p role="alert" className="mt-2 text-f14 font-medium text-rot">{fehler === 'mail' ? <>Das geht gerade noch nicht. Schreib an <a href={`mailto:${BRAND.SUPPORT_EMAIL}`} className="underline" translate="no">{BRAND.SUPPORT_EMAIL}</a></> : fehler}</p>}
            <Press onClick={los} disabled={kurzTxt || !!stand} className="ink rauch mt-4 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold disabled:opacity-40">{stand ? <Loader2 size={18} className="spin" /> : <><Send size={17} /> Abschicken</>}</Press>
          </>
        )}
      </div>
    </Sheet>
  );
}
