/* Neue Freunde zum Trainieren: wischen statt suchen. Nichts hier hat mit Date zu tun. */
import { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { Loader2, Lock, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import matt from '../design/glas/perle-matt.webp';
import licht from '../design/glas/perle-licht.webp';
import perle from '../design/glas/perle.webp';
import { sportOf } from '../core/basis.jsx';
import { Haptics, fx } from '../core/fx.js';
import { Kopf } from '../ui/Kopf.jsx';
import { Avatar, Chip, IconBtn, Press, Segmented, Sheet, useApp } from '../ui/kit.jsx';
import { rufLang } from '../runden/runden.ts';
import { nahText } from '../date/dates.ts';
import { Schloss } from '../date/Schloss.jsx';
import { BRAND } from '../../brand.js';
import { Regeln } from '../ui/Regeln.jsx';
import { StandortFeld, StartHinweis } from '../ui/Standort.jsx';
import { Bild, MenschSheet } from '../date/Mensch.jsx';

const ICH = [{ value: 'w', label: 'Frau' }, { value: 'm', label: 'Mann' }, { value: 'd', label: 'Divers' }]; const ANDERE = [['w', 'Frauen'], ['m', 'Männer'], ['d', 'Diverse']]; const ALLE = ANDERE.map(([k]) => k);
/** Einmal gewählt, bleibt es so */
export const Fest = ({ l }) => <div className="flex min-h-[48px] items-center justify-between gap-3 rounded-[16px] bg-dunst px-4 py-2.5 text-f16"><span>{ALLE.every((k) => l.includes(k)) ? 'Alle' : ANDERE.filter(([k]) => l.includes(k)).map(([k, n]) => <span key={k} className="mr-2">{n}</span>)}</span><Lock size={15} className="shrink-0 text-nebel" /></div>;

/** Was gilt, bevor ihr euch seht. alter und offen kommen vom eigenen Stand, der Rest gilt immer. Hier geht es nur ums Training. */
export const freundeRegeln = (offen, alter, foto) => [['Ab 18 Jahren', alter], ['Ein Workout öffnet Freunde', offen], ['Ein Foto von dir', foto], ['Du siehst nur Leute, die auch trainiert haben und hier mitmachen', null], ['Es muss für beide passen', null], ['Höchstens 250 km entfernt', null], ['Hier geht es nur ums Training', null]];

function Wahl({ onFertig }) {
  const { finden } = useApp(); const fest = finden.gender; const frei = finden.aenderbar; const [g, setG] = useState(fest); const [seeks, setSeeks] = useState(() => (finden.fest || (frei && finden.seeks.length) ? finden.seeks : fest ? [fest] : [])); const beruehrt = useRef(false); const [busy, setBusy] = useState(false); const [sicher, setSicher] = useState(false); const alle = ALLE.every((k) => seeks.includes(k));
  const waehle = (f) => { beruehrt.current = true; setSicher(false); setSeeks(f); };
  const los = async () => { if (!sicher && !finden.fest && !frei) { setSicher(true); Haptics.tap('light'); return; } setBusy(true); const ok = await finden.rein({ gender: g, seeks }); setBusy(false); if (ok) { fx.sync(); if (onFertig) onFertig(); } };
  if (finden.fest) return (
    <div>
      <p className="mb-2 text-f14 font-medium text-graphit">Du siehst</p><Fest l={finden.seeks} />
      {!finden.drin && <Press disabled={busy} onClick={los} className="ink rauch mt-5 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : 'Wieder mitmachen'}</Press>}
    </div>
  );
  return (
    <div>
      {!fest && <><p className="mb-2 text-f14 font-medium text-graphit">Ich bin</p><Segmented value={g} onChange={(v) => { setG(v); setSicher(false); if (!beruehrt.current) setSeeks([v]); }} label="Ich bin" options={ICH} /><p className="mb-5 mt-1.5 text-f12 text-grau">{frei ? 'Sieht niemand. Du wählst es nur einmal.' : 'Sieht niemand.'}</p></>}
      <p className="mb-2 text-f14 font-medium text-graphit">Ich möchte sehen</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Ich möchte sehen">
        <Chip active={alle} aria-pressed={alle} onClick={() => waehle(ALLE)}>Alle</Chip>
        {ANDERE.map(([k, name]) => { const an = !alle && seeks.includes(k); return <Chip key={k} active={an} aria-pressed={an} onClick={() => waehle((s) => (alle ? [k] : s.includes(k) ? s.filter((x) => x !== k) : [...s, k]))}>{name}</Chip>; })}
      </div>
      <p className={`mt-4 text-f14 leading-snug ${frei ? 'text-grau' : 'font-medium'}`}>{frei ? 'Jederzeit hier änderbar.' : 'Das wählst du nur einmal. Danach lässt es sich nicht mehr ändern.'}</p>
      <Press disabled={busy || !g || !seeks.length} onClick={los} className="ink rauch mt-4 flex h-[54px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : sicher && !frei ? 'Ja, für immer so' : frei && finden.drin ? 'Speichern' : 'Los geht’s'}</Press>
      {sicher && !frei && <p className="mt-2 text-center text-f12 text-grau" role="status">Sicher? Tipp noch einmal zum Bestätigen.</p>}
    </div>
  );
}

const Perlen = ({ klein = false }) => <div aria-hidden className="relative mx-auto h-[92px] w-[158px]" style={klein ? { zoom: 0.68 } : undefined}><img src={matt} alt="" className="absolute right-0 top-0 h-[92px] w-[92px]" /><img src={perle} alt="" className="absolute left-0 top-0 h-[92px] w-[92px]" /><img src={licht} alt="" className="absolute left-0 top-0 h-[92px] w-[92px]" /></div>;

const WEIT = 104;
/** Eine Karte. Die vorderste folgt dem Finger, die Knöpfe unten werfen sie genauso. */
export function Karte({ m, vorn, tiefe, wurf, voll, onWisch, onAuf, ja: jaText = 'Zusammen trainieren', unter = '' }) {
  const still = useReducedMotion(); const x = useMotionValue(0); const rotate = useTransform(x, [-220, 220], [-9, 9]); const ja = useTransform(x, [24, WEIT], [0, 1]); const nein = useTransform(x, [-WEIT, -24], [1, 0]); const fertig = useRef(false); const gezogen = useRef(false);
  const wirf = (gut, v = 0) => {
    if (fertig.current) return;
    if (gut && voll) { voll(); animate(x, 0, { type: 'spring', stiffness: 320, damping: 30 }); return; }   // Likes für heute sind weg: Karte federt zurück
    fertig.current = true; Haptics.tap(gut ? 'medium' : 'light');
    if (still) { onWisch(gut); return; }
    animate(x, gut ? 560 : -560, { type: 'spring', stiffness: 190, damping: 28, velocity: v, restDelta: 40, restSpeed: 400 }).then(() => onWisch(gut));
  };
  useEffect(() => { if (vorn) wurf.current = wirf; }); // eslint-disable-line react-hooks/exhaustive-deps
  const S = m.sports.slice(0, 3).map((s) => sportOf(s).short);
  return (
    <motion.article className="absolute inset-0 select-none overflow-hidden rounded-[30px] bg-dunst" aria-hidden={!vorn} aria-label={vorn ? `${m.name}, ${m.age}` : undefined} data-karte={vorn ? m.id : undefined}
      style={{ x, rotate, zIndex: 3 - tiefe, touchAction: 'pan-y', transformOrigin: '50% 120%', boxShadow: '0 16px 36px -18px rgba(17,17,19,.34)' }} initial={false} animate={{ scale: 1 - tiefe * 0.045, y: tiefe * 14, opacity: tiefe > 1 ? 0 : 1 }} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 28 }}
      drag={vorn ? 'x' : false} dragSnapToOrigin dragMomentum={false} dragElastic={1} dragConstraints={{ left: 0, right: 0 }} onDragStart={() => { gezogen.current = true; }}
      onDragEnd={(_, i) => { setTimeout(() => { gezogen.current = false; }, 60); if (Math.abs(i.offset.x) > WEIT || (Math.abs(i.velocity.x) > 520 && Math.abs(i.offset.x) > 30 && Math.sign(i.velocity.x) === Math.sign(i.offset.x))) wirf(i.offset.x > 0, i.velocity.x); }}>
      <button type="button" tabIndex={vorn ? 0 : -1} disabled={!vorn} onClick={() => { if (!gezogen.current) onAuf(m); }} style={{ scale: '1' }} className="absolute inset-0 block w-full bg-linie text-left" aria-label={`Profil von ${m.name} ansehen`}>
        <span className="pointer-events-none absolute inset-0"><Bild hoch src={m.photos[0]} name={m.name} className="h-full w-full" /></span>
        <span className="absolute inset-x-0 bottom-0 h-[52%]" style={{ background: 'linear-gradient(180deg, rgba(17,17,19,0), rgba(17,17,19,.78))' }} />
        <span className="absolute inset-x-5 bottom-5 text-white">
          <span className="serif block truncate text-f34 leading-tight">{m.name}, {m.age}</span>
          <span className="block truncate text-f14 text-white/80">{nahText(m)}</span>
          <span className="tnum mt-2 block truncate text-f14 font-medium">{rufLang(m.minutes, m.kept, m.von)}</span>
          {unter && <span className="mt-0.5 block truncate text-f14 text-white/80">{unter}</span>}
          {S.length > 0 && <span className="mt-2.5 flex flex-wrap gap-1.5">{S.map((s) => <span key={s} className="glass-ph rounded-full px-2.5 py-1 text-f12 font-medium">{s}</span>)}</span>}
        </span>
      </button>
      <motion.span aria-hidden style={{ opacity: ja }} className="pointer-events-none absolute left-5 top-5 rounded-full bg-white px-3.5 py-1.5 text-f14 font-semibold text-obsidian">{jaText}</motion.span>
      <motion.span aria-hidden style={{ opacity: nein }} className="pointer-events-none absolute right-5 top-5 rounded-full bg-obsidian px-3.5 py-1.5 text-f14 font-semibold text-white">Weiter</motion.span>
    </motion.article>
  );
}

export function FreundeFinden({ oben = null, titel = 'Leute' }) {
  const { finden, data, profile, openFriends, openChat, openLive, openProfil, notify } = useApp(); const foto = (profile.photos || []).some(Boolean); const [auf, setAuf] = useState(null); const [treffer, setTreffer] = useState(null); const [sheet, setSheet] = useState(false); const [raus, setRaus] = useState(false); const wurf = useRef(null); const letzt = useRef(null); if (treffer) letzt.current = treffer; const T = treffer || letzt.current;
  const weg = data.blocked || {}; const fr = data.friends || {}; const leute = finden.leute.filter((m) => !weg[m.id] && !fr[m.id] && m.photos.length > 0); const top = leute[0];
  const alt = Number(profile.age) >= 18; const suchen = <button type="button" onClick={() => openFriends()} className="tap mx-auto mt-2 flex h-[46px] items-center gap-2 px-4 text-f14 font-medium text-grau"><Search size={16} /> Jemanden nach Namen suchen</button>;
  const wisch = async (m, ja) => { const beide = await finden.wisch(m, ja); if (beide) { fx.match(); setTreffer(m); } };
  const rest = finden.likes ? finden.likes.rest : null; const voll = rest === 0 ? () => { Haptics.tap('light'); notify('Für heute genug. Morgen geht es weiter.'); } : null;
  const wirf = (ja) => { if (wurf.current) wurf.current(ja); };
  const ausProfil = (ja) => { setAuf(null); setTimeout(() => wirf(ja), 360); };
  return (
    <div className="noscroll absolute inset-0 flex flex-col overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 104px)' }} data-finden="">
      <Kopf titel={titel}>{finden.drin && <IconBtn label="Auswahl ändern" onClick={() => setSheet(true)}><SlidersHorizontal size={18} /></IconBtn>}</Kopf>
      {oben}
      {!finden.bereit ? <div className="flex flex-1 items-center justify-center text-grau"><Loader2 size={22} className="spin" /></div> : finden.gesperrt ? (
        <div className="px-5 pt-14 text-center"><p className="serif text-f28 leading-[1.08]">Freunde ist für dich geschlossen.</p><p className="mx-auto mt-3 max-w-[310px] text-f16 leading-snug text-grau">Mehrere Leute haben gemeldet, dass es dir hier nicht ums Training geht. Deine Freunde, Chats und Pacts bleiben.</p>{BRAND.SUPPORT_EMAIL && <p className="mt-5 text-f14 text-grau">Ein Irrtum? Schreib an <a href={`mailto:${BRAND.SUPPORT_EMAIL}`} className="font-semibold text-obsidian" translate="no">{BRAND.SUPPORT_EMAIL}</a></p>}</div>
      ) : !finden.offen ? (
        <div className="px-5 pt-[clamp(8px,calc(26vh-150px),84px)]">
          <Schloss freunde className="w-[104px]" />
          <h2 className="serif mt-[clamp(20px,calc(18vh-104px),56px)] text-center text-f28 leading-[1.05]">Ein Workout öffnet Freunde.</h2>
          <p className="mx-auto mt-3 max-w-[310px] text-center text-f16 leading-snug text-grau">Hier ist nur, wer wirklich trainiert.</p>
          <Press onClick={openLive} className="ink rauch mt-6 h-[56px] w-full rounded-full text-f16 font-semibold">Workout starten</Press>
          {suchen}
          <Regeln className="mt-5" titel="So funktioniert es" l={freundeRegeln(false, alt, foto)} />
        </div>
      ) : !foto ? (
        <div className="px-5 pt-3 text-center" data-foto-fehlt="">
          <Perlen klein />
          <h2 className="serif mt-4 text-f28 leading-[1.05]">Erst ein Foto von dir.</h2>
          <p className="mx-auto mt-2 max-w-[310px] text-f16 leading-snug text-grau">Du siehst hier alle mit Bild. Die anderen wollen dich auch sehen.</p>
          <Press onClick={() => openProfil('ich')} className="ink rauch mt-6 h-[54px] w-full rounded-full text-f16 font-semibold">Foto hinzufügen</Press>{suchen}
          <Regeln className="mt-4 text-left" titel="So funktioniert es" l={freundeRegeln(true, alt, false)} />
        </div>
      ) : !finden.drin ? (
        <div className="px-5 pt-3">
          <Perlen klein />
          <h2 className="serif mt-4 text-center text-f28 leading-[1.05]">Finde Leute zum Trainieren.</h2>
          <p className="mx-auto mt-2 max-w-[310px] text-center text-f14 leading-snug text-grau">Wollt ihr beide, seid ihr Freunde und könnt schreiben.</p>
          <div className="card rim mt-5 rounded-[28px] p-5"><Wahl /></div>{suchen}
          <Regeln className="mt-4" titel="So funktioniert es" l={freundeRegeln(true, alt, foto)} />
        </div>
      ) : top ? (
        <>
          <div className="relative mx-5 mt-3 min-h-[250px] flex-1" data-noswipe="">
            {leute.slice(0, 3).map((m, i) => <Karte key={m.id} m={m} vorn={i === 0} tiefe={i} wurf={wurf} voll={voll} onWisch={(ja) => wisch(m, ja)} onAuf={setAuf} />)}
          </div>
          <div className="mx-5 mt-[34px] flex items-center gap-2.5">
            <Press onClick={finden.zurueck} disabled={!finden.letzter} aria-label="Letzte Karte zurückholen" className={`soft grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full transition-opacity ${finden.letzter ? '' : 'opacity-40 max-[359px]:hidden'}`}><RotateCcw size={18} /></Press>
            <Press onClick={() => wirf(false)} aria-label="Weiter" className="soft klar grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full"><X size={22} /></Press>
            <Press onClick={() => wirf(true)} aria-disabled={rest === 0} className={`ink rauch h-[54px] min-w-0 flex-1 truncate rounded-full px-3 text-f16 font-semibold transition-opacity max-[359px]:text-f14 ${rest === 0 ? 'opacity-40' : ''}`}>Zusammen trainieren</Press>
          </div>
          {rest != null && <p className="tnum mt-2.5 text-center text-f12 text-grau" data-likes={rest}>{rest === 0 ? 'Morgen gibt es neue Anfragen.' : rest === 1 ? 'Noch 1 Anfrage heute' : `Noch ${rest} Anfragen heute`}</p>}
        </>
      ) : (
        <div className="px-5 pb-6 pt-8 text-center">
          <Perlen klein /><p className="serif mt-4 text-f24 leading-[1.1]">Gerade ist niemand Neues hier.</p><p className="mx-auto mt-2 max-w-[300px] text-f14 leading-snug text-grau">Fehlt ein Freund? Er braucht ein Foto, ein Workout und muss hier auf „Los geht’s“ getippt haben. Oder such ihn direkt.</p>
          <Press onClick={() => openFriends()} className="ink rauch mx-auto mt-5 flex h-[52px] items-center gap-2 rounded-full px-7 text-f16 font-semibold"><Search size={17} /> Nach Namen suchen</Press>
          {finden.letzter && <button type="button" onClick={finden.zurueck} className="tap mx-auto mt-2 flex h-[44px] items-center gap-2 px-4 text-f14 font-medium text-grau"><RotateCcw size={15} /> Letzte Karte zurückholen</button>}
          <StartHinweis className="mt-6" />
          <Regeln className="mt-7" titel="Wen du hier siehst" l={freundeRegeln(true, alt, foto)} />
        </div>
      )}
      <MenschSheet m={auf} onClose={() => setAuf(null)} fuss={<div className="flex gap-2.5 px-5 pt-2"><Press onClick={() => ausProfil(false)} className="soft h-[54px] flex-1 rounded-full text-f16 font-semibold">Weiter</Press><Press onClick={() => ausProfil(true)} className="ink rauch h-[54px] flex-[1.7] rounded-full text-f16 font-semibold">Zusammen trainieren</Press></div>} />
      <Sheet open={!!treffer} onClose={() => setTreffer(null)} size="auto" title="Ihr wollt beide">
        {T && <div className="px-5 pb-3 text-center">
          <div className="flex justify-center -space-x-4 pt-2"><span className="rounded-full ring-4 ring-white"><Avatar src={profile.photos && profile.photos[0]} name={profile.name} size={92} /></span><span className="rounded-full ring-4 ring-white"><Avatar src={T.photos[0]} name={T.name} size={92} /></span></div>
          <p className="serif mt-5 text-f28 leading-[1.1]">{`Du und ${T.name} seid jetzt befreundet`}</p><p className="mt-2 text-f14 text-grau">Mach den ersten Schritt: Workout, Pact oder Rivale.</p>
          <Press onClick={() => { const id = T.id; setTreffer(null); setTimeout(() => openChat(id), 320); }} className="ink rauch mt-6 h-[54px] w-full rounded-full text-f16 font-semibold">Eis brechen</Press>
          <button type="button" onClick={() => setTreffer(null)} className="tap mt-1 h-[46px] w-full text-f14 font-medium text-grau">Weiter schauen</button>
        </div>}
      </Sheet>
      <Sheet open={sheet} onClose={() => { setSheet(false); setRaus(false); }} size="auto" title="Auswahl">
        <div className="px-5 pb-3 pt-1"><div className="mb-6"><StandortFeld key={sheet ? 'o' : 'z'} /></div><Wahl key={sheet ? 'auf' : 'zu'} onFertig={() => setSheet(false)} /><Regeln className="mt-6" l={freundeRegeln(true, alt, foto)} />
          <button type="button" onClick={async () => { if (!raus) { setRaus(true); return; } if (await finden.raus()) { setSheet(false); setRaus(false); } }} className="tap mt-1 h-[46px] w-full text-f14 font-medium text-grau">{raus ? 'Wirklich aufhören? Freunde bleiben.' : 'Nicht mehr mitmachen'}</button></div>
      </Sheet>
    </div>
  );
}
