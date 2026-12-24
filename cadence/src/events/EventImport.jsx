/* Aus einem Instagram- oder TikTok-Post wird ein Event: Text einfügen, prüfen, auf die Karte */
import { useEffect, useMemo, useState } from 'react';
import { Check, ClipboardPaste, Loader2 } from 'lucide-react';
import { CITIES, SPORT_KEYS, sportOf } from '../core/basis.jsx';
import { ds } from '../core/backend.js';
import { Geo } from '../core/geo.js';
import { leseText, zone } from '../lib/globalEvents.js';
import { kiAn } from '../lib/kiCoach.js';
import { Chip, Field, Press, Sheet, useApp } from '../ui/kit.jsx';
import { Reihe } from '../ui/Reihe.jsx';

const LEER = { title: '', sport: 'run', tag: '', uhr: '', stadt: '', adresse: '', ig: '', tt: '', url: '', de: '', en: '', fr: '' };
const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function EventImport({ open, ev, onClose, onFertig }) {
  const { notify } = useApp(); const [text, setText] = useState(''); const [griff, setGriff] = useState(''); const [f, setF] = useState(null); const [busy, setBusy] = useState(false); const [hinweis, setHinweis] = useState('');
  useEffect(() => { if (open) { setText(''); setGriff(''); setF(null); setHinweis(''); } }, [open]);
  const staedte = useMemo(() => [...new Set([...Object.keys(CITIES), ...ev.alle.map((e) => e.stadt)])], [ev.alle]);
  const setze = (k) => (e) => setF((x) => ({ ...x, [k]: e && e.target ? e.target.value : e, ...(k === 'stadt' || k === 'adresse' ? { lat: null, lng: null } : {}) }));
  const lies = async () => {
    setBusy(true); setHinweis(''); const grob = leseText(text, { handle: griff, staedte }); let k = null;
    if (kiAn()) k = await ds.importPost({ text, link: grob.url, handle: griff }).catch(() => null);
    setBusy(false); const nurLink = grob.nurLink && !(k && k.title);
    if (nurLink) setHinweis('Vom Link allein kann ich nichts lesen. Kopier den Text dazu oder füll es kurz aus.');
    setF({ ...LEER, ...grob, ...(k && k.title ? Object.fromEntries(Object.entries(k).filter(([, v]) => v != null && v !== '')) : {}), uhr: (k && k.uhr) || grob.uhr || '', tag: (k && k.tag) || grob.tag || '', title: nurLink ? '' : (k && k.title) || grob.title });
  };
  const fertig = f && f.title.trim().length >= 3 && f.tag && f.stadt.trim().length >= 2;
  const eintragen = async () => {
    setBusy(true); let p = f.lat && f.lng && f.land ? f : null;
    if (!p && f.adresse.trim()) p = await Geo.finde(`${f.adresse}, ${f.stadt}`);
    if (!p) p = await Geo.finde(f.stadt);
    if (!p) { setBusy(false); notify('Den Ort finde ich nicht. Prüf Stadt und Adresse.'); return; }
    const r = await ev.trageEin({ ...f, title: f.title.trim(), lat: p.lat, lng: p.lng, land: p.land, tz: f.tz || zone(p.land, p.lng), uhr: f.uhr || null }); setBusy(false);
    if (r) { onClose(); notify(r.neu ? 'Dein Event ist auf der Karte' : 'Das Event gibt es schon. Du bist dabei.', Check); onFertig(r); }
  };
  return (
    <Sheet open={open} onClose={onClose} size="auto" title={!f ? 'Post importieren' : f.selbst ? 'Event eintragen' : 'Stimmt das so?'} subtitle={f ? 'Danach sehen es alle auf der Karte' : 'Von Instagram oder TikTok'}
      footer={<div className="px-5 pt-2"><Press disabled={busy || (f ? !fertig : text.trim().length < 6)} onClick={f ? eintragen : lies} className="ink rauch flex h-[56px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : f ? 'Auf die Karte' : 'Weiter'}</Press></div>}>
      {!f ? (
        <div className="px-5 pb-4 pt-2">
          <textarea className="field min-h-[168px] w-full resize-none py-3.5 leading-snug" value={text} onChange={(e) => setText(e.target.value.slice(0, 4000))} aria-label="Text oder Link des Posts" placeholder="Text oder Link hier einfügen" />
          <div className="mt-2.5 flex gap-2"><input className="field min-w-0 flex-1" value={griff} onChange={(e) => setGriff(e.target.value.slice(0, 31))} aria-label="Profil, freiwillig" placeholder="@profil (freiwillig)" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            {typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText && <Press aria-label="Einfügen" onClick={async () => { try { const x = await navigator.clipboard.readText(); if (x) setText(x.slice(0, 4000)); } catch { /* nicht erlaubt: dann von Hand */ } }} className="soft grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full"><ClipboardPaste size={19} /></Press>}</div>
          <p className="mt-3 text-f12 leading-snug text-grau">Bei Instagram brauche ich den Text, der Link allein reicht nicht.</p>
          <button type="button" onClick={() => setF({ ...LEER, selbst: true })} className="tap mt-2 h-[44px] text-f14 font-medium text-grau">Lieber selbst ausfüllen</button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 px-5 pb-4 pt-2">
          {hinweis && <p className="rounded-[14px] bg-dunst px-3.5 py-2.5 text-f14 leading-snug">{hinweis}</p>}
          <Field label="Name" value={f.title} onChange={(e) => setze('title')(e.target.value.slice(0, 90))} placeholder="Sunset Run" />
          <Reihe role="group" aria-label="Sportart">{[f.sport, ...[...SPORT_KEYS, 'tri'].filter((x) => x !== f.sport)].map((x) => <Chip key={x} small active={f.sport === x} onClick={() => setze('sport')(x)}>{sportOf(x).short}</Chip>)}</Reihe>
          <div className="grid grid-cols-2 gap-2.5"><Field label="Tag" type="date" min={heute()} value={f.tag} onChange={setze('tag')} /><Field label="Uhrzeit (freiwillig)" type="time" value={f.uhr} onChange={setze('uhr')} /></div>
          <Field label="Stadt" value={f.stadt} onChange={setze('stadt')} placeholder="Köln" />
          <Field label="Treffpunkt oder Adresse" value={f.adresse} onChange={(e) => setze('adresse')(e.target.value.slice(0, 160))} placeholder="Rheinpark, Eingang Nord" />
        </div>
      )}
    </Sheet>
  );
}
