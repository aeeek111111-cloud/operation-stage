/* Eine Runde von innen: wer kommt, wo ihr euch trefft, zusagen, danach geheim wählen */
import { useEffect, useState } from 'react';
import { CalendarPlus, Check, Ellipsis, Loader2, Lock, MapPin, MessageCircle, QrCode, UserPlus } from 'lucide-react';
import { fx } from '../core/fx.js';
import { useNow, kurz } from '../core/basis.jsx';
import { Chip, IconBtn, Press, Sheet, useApp } from '../ui/kit.jsx';
import { Mitglied, Plaetze, bringeMit, inKalender } from './teile.jsx';
import { ARTEN, TREFFER, standText, wannRunde } from './runden.ts';

function Treffpunkt({ r }) {
  const { runden } = useApp(); const [auf, setAuf] = useState(false); const [ort, setOrt] = useState(r.ort); const [busy, setBusy] = useState(false); useEffect(() => { setOrt(r.ort); setAuf(false); }, [r.id, r.ort]);
  if (r.ort && !auf) return <div className="flex items-center gap-3 py-3"><MapPin size={18} className="shrink-0 text-grau" /><span className="min-w-0 flex-1 text-f16 [overflow-wrap:anywhere]">{r.ort}</span>{r.ortVonMir && <button type="button" onClick={() => setAuf(true)} className="tap h-[40px] px-2 text-f14 font-medium text-grau">Ändern</button>}</div>;
  return (
    <form className="flex gap-2 py-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const ok = await runden.ort(r.id, ort); setBusy(false); if (ok) setAuf(false); }}>
      <input className="field flex-1" value={ort} onChange={(e) => setOrt(kurz(e.target.value, 80))} aria-label="Treffpunkt" placeholder="Treffpunkt, öffentlicher Ort" /><Press type="submit" disabled={busy || ort.trim().length < 3} aria-label="Treffpunkt speichern" className="ink rauch grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full">{busy ? <Loader2 size={18} className="spin" /> : <Check size={19} />}</Press>
    </form>
  );
}
function Wahl({ r }) {
  const { runden, dateAn, openChat } = useApp(); const [busy, setBusy] = useState(null); const andere = r.leute.filter((p) => !p.ich && !p.gast);
  const waehle = async (p, art) => { setBusy(p.id); fx.tick(); await runden.waehle(r.id, p.uid, p.wahl === art ? null : art); setBusy(null); };
  return (
    <>
      <p className="flex items-start gap-2 pb-2 text-f14 leading-snug text-grau"><Lock size={15} className="mt-[2px] shrink-0" /> Geheim. Chat nur bei beidseitigem Ja.</p>
      <div className="divide-y divide-linie">{andere.map((p) => (
        <div key={p.id} className="py-1" aria-busy={busy === p.id}>
          <Mitglied p={p}>{p.treffer && p.uid && <IconBtn label={`${p.name} schreiben`} size={44} onClick={() => openChat(p.uid)}><MessageCircle size={19} /></IconBtn>}</Mitglied>
          {p.treffer ? <p className="pb-3 text-f14 font-medium">{TREFFER[p.treffer]}</p> : <div className="flex flex-wrap gap-2 pb-3" role="group" aria-label={`${p.name} wiedersehen als`}>{ARTEN.filter((a) => a.id !== 'date' || dateAn).map((a) => <Chip key={a.id} active={p.wahl === a.id} disabled={busy === p.id} onClick={() => waehle(p, a.id)}>{a.label}</Chip>)}</div>}
        </div>
      ))}</div>
      {!andere.length && <p className="py-4 text-f16 text-grau">Außer dir war niemand mit Konto dabei.</p>}
      {dateAn && andere.length > 0 && <p className="pt-2 text-f12 leading-snug text-grau">Wählt ihr verschieden, gilt das Ruhigere. Ein Date-Wunsch bleibt dann geheim.</p>}
    </>
  );
}
export function RundeSheet({ r, onClose }) {
  const { runden, notify, openTapIn, openUserActions } = useApp(); const [weg, setWeg] = useState(false); const [busy, setBusy] = useState(false); const now = useNow(20000); useEffect(() => { setWeg(false); }, [r && r.id]);
  if (!r) return <Sheet open={false} onClose={onClose} />;
  const vorbei = r.stand === 'vorbei'; const nah = now > r.start - 30 * 60000 && now < r.start + (r.dur + 120) * 60000;
  return (
    <Sheet open={!!r} onClose={onClose} size="auto" title={vorbei ? 'Wen willst du wiedersehen?' : wannRunde(r, now)} subtitle={`${r.title} · ${r.stadt}`}
      footer={r.fragen ? <div className="px-5 pt-2"><Press disabled={busy} onClick={async () => { setBusy(true); if (await runden.bestaetige(r.id)) { fx.sync(); notify('Bestätigt'); } setBusy(false); }} className="ink rauch flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Ja, ich komme'}</Press></div> : undefined}>
      <div className="px-5 pb-5">
        {vorbei ? <Wahl r={r} /> : !r.dabei ? <p className="py-6 text-f16 leading-snug text-grau">Du hast nicht rechtzeitig bestätigt, dein Platz ist wieder frei.</p> : (
          <>
            <div className="flex items-center justify-between py-3"><Plaetze r={r} /><span className="text-f14 font-medium">{standText(r)}</span></div>
            {nah && <Press onClick={openTapIn} className="ink rauch mb-2 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><QrCode size={18} /> Partner-Scan</Press>}
            {r.stand !== 'aus' && <Treffpunkt r={r} />}
            <div className="divide-y divide-linie border-y hair">{r.leute.map((p) => <Mitglied key={p.id} p={p}>{p.fest && <span className="flex items-center gap-1 text-f12 text-obsidian"><Check size={14} /> kommt</span>}{!p.ich && p.uid && <IconBtn label={`${p.name} melden oder blockieren`} size={36} tone="soft" onClick={() => openUserActions({ id: p.uid, name: p.name, username: '', photos: [p.foto].filter(Boolean) })}><Ellipsis size={17} /></IconBtn>}</Mitglied>)}</div>
            {r.stand !== 'aus' && <div className="mt-5 grid grid-cols-2 gap-2">{r.code && <Press onClick={() => bringeMit(r, notify)} className="soft flex h-[50px] items-center justify-center gap-2 rounded-full text-f14 font-semibold"><UserPlus size={16} /> Freund mitbringen</Press>}<Press onClick={() => inKalender(r)} className={`soft flex h-[50px] items-center justify-center gap-2 rounded-full text-f14 font-semibold ${r.code ? '' : 'col-span-2'}`}><CalendarPlus size={16} /> Kalender</Press></div>}
            {!r.fest && !r.fragen && now < r.start - 24 * 3600000 && <p className="mt-4 text-center text-f12 text-grau">24 Stunden vorher bestätigst du kurz, sonst wird dein Platz frei.</p>}
          </>
        )}
        {!vorbei && r.dabei && now < r.start && <button type="button" onClick={async () => { if (!weg) { setWeg(true); return; } await runden.absagen(r.id); onClose(); }} className="tap mt-2 h-[48px] w-full text-f14 font-medium text-grau">{weg ? 'Wirklich absagen? Nochmal tippen' : 'Absagen'}</button>}
      </div>
    </Sheet>
  );
}
