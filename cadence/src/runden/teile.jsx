/* Kleine Teile der Runden: Plätze, Personenzeile, Link teilen, Kalender */
import { t } from '../lib/i18n.js';
import { ShieldCheck } from 'lucide-react';
import { BRAND } from '../../brand.js';
import { APP_NAME, buildICS, copyText, downloadFile } from '../core/basis.jsx';
import { Avatar } from '../ui/kit.jsx';
import { buergText, ruf, rundeLink, wannRunde } from './runden.ts';

/** Vier Plätze. Belegt ist dunkles Glas, frei ein leerer Ring. */
export function Plaetze({ r, size = 34 }) {
  const n = Math.max(4, r.n);
  return (
    <span className="flex -space-x-1.5" role="img" aria-label={`${r.n} von 4 Plätzen belegt`}>
      {Array.from({ length: n }, (_, i) => { const p = r.leute[i]; return p ? <Avatar key={p.id} src={p.foto} name={p.name} size={size} ring /> : i < r.n ? <span key={i} className="ink shrink-0 rounded-full ring-2 ring-white" style={{ width: size, height: size }} /> : <span key={i} className="shrink-0 rounded-full border-[1.5px] border-dashed border-silber bg-weiss ring-2 ring-white" style={{ width: size, height: size }} />; })}
    </span>
  );
}
export function Mitglied({ p, children = null }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Avatar src={p.foto} name={p.name} size={48} />
      <span className="min-w-0 flex-1"><span className="serif block truncate text-f18 leading-tight">{p.ich ? 'Du' : p.name}</span><span className="tnum block truncate text-f14 text-grau">{p.gast ? `Begleitung${p.mit ? ` von ${p.mit}` : ''}` : ruf(p.min, p.kept, p.von)}</span>{p.buergen > 0 && <span className="mt-0.5 flex items-center gap-1 text-f12 text-graphit"><ShieldCheck size={13} /> {buergText(p.buergen)}</span>}</span>
      {children}
    </div>
  );
}
export async function bringeMit(r, notify) {
  const url = rundeLink.url(r.code); const text = t(`${wannRunde(r)}: ${r.title}. Kommst du mit? Geht ohne App.`);
  if (navigator.share) { try { await navigator.share({ title: APP_NAME, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  notify((await copyText(`${text} ${url}`)) ? 'Link kopiert. Er gilt für eine Person.' : 'Link konnte nicht kopiert werden');
}
export const inKalender = (r) => downloadFile(`${BRAND.SLUG}-runde.ics`, buildICS({ id: `runde-${r.start}-${r.title.length}`, title: `${r.title} · ${APP_NAME}`, start: r.start, dur: r.dur, place: r.ort || r.stadt, desc: t('Bitte 24 Stunden vorher in der App bestätigen.'), tagVorher: true }), 'text/calendar;charset=utf-8');
