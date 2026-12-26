/* Standort ändern, wo man ihn braucht, und der Hinweis, wo Orcaloo gerade startet */
import { useEffect, useState } from 'react';
import { Loader2, LocateFixed, MapPin } from 'lucide-react';
import { ds } from '../core/backend.js';
import { fx } from '../core/fx.js';
import { Geo } from '../core/geo.js';
import { Field, Press, useApp } from './kit.jsx';
import { kurz } from '../core/basis.jsx';

/** Zeigt deinen Ort und lässt ihn jederzeit ändern: Stadt tippen oder den Standort vom iPhone nehmen. */
export function StandortFeld({ offen = false }) {
  const { profile, setProfile, notify, finden, dates } = useApp(); const [auf, setAuf] = useState(offen); const [q, setQ] = useState(''); const [busy, setBusy] = useState('');
  const setze = (city, lat, lng) => {
    setProfile({ city, coords: { lat, lng } }); fx.sync(); notify(`Standort übernommen: ${city}`, MapPin); setAuf(offen); setQ('');
    setTimeout(() => { finden.lade(); dates.lade(); }, 3000);   // dann ist das Profil gespeichert
  };
  const suche = async () => { if (q.trim().length < 2) return; setBusy('q'); const c = await Geo.geocodeCity(q.trim()); setBusy(''); if (c) setze(c.name, c.lat, c.lng); else notify('Diese Stadt finde ich nicht.', MapPin); };
  const hier = async () => {
    setBusy('hier');
    try { const p = await Geo.locate(8000); const n = await Geo.reverse(p.lat, p.lng); const c = Geo.nearestCity(p.lat, p.lng); setze(n || (c && c.d < 35 ? c.name : 'Mein Standort'), p.lat, p.lng); } catch { notify('Kein Standort. Bitte Stadt eingeben', MapPin); } finally { setBusy(''); }
  };
  return (
    <div data-standort="" className="text-left">
      {!offen && <><p className="mb-2 text-f14 font-medium text-graphit">Dein Standort</p><div className="flex min-h-[52px] items-center gap-3 rounded-[16px] bg-dunst py-1 pl-4 pr-1.5"><MapPin size={16} className="shrink-0 text-grau" /><span className="min-w-0 flex-1 truncate text-f16" translate="no">{profile.city || '–'}</span><button type="button" onClick={() => { fx.tick(); setAuf((x) => !x); }} aria-expanded={auf} className="tap h-[44px] px-3 text-f14 font-semibold">{auf ? 'Schließen' : 'Ändern'}</button></div></>}
      {auf && <form className={offen ? '' : 'mt-3'} onSubmit={(e) => { e.preventDefault(); suche(); }}>
        <Field label="Stadt" value={q} onChange={(e) => setQ(kurz(e.target.value, 60))} placeholder="z. B. Paris" autoComplete="address-level2" enterKeyHint="search"
          right={<button type="button" onClick={hier} disabled={!!busy} aria-label="Aktuellen Standort verwenden" className="tap flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white text-obsidian">{busy === 'hier' ? <Loader2 size={17} className="spin" /> : <LocateFixed size={18} />}</button>} />
        <Press type="submit" disabled={!!busy || q.trim().length < 2} className="ink rauch mt-2.5 flex h-[50px] w-full items-center justify-center rounded-full text-f16 font-semibold">{busy === 'q' ? <Loader2 size={18} className="spin" /> : 'Übernehmen'}</Press>
      </form>}
    </div>
  );
}

/** Damit sich niemand wundert, warum es woanders noch leer ist */
export const StartHinweis = ({ className = '' }) => (
  <div className={`rounded-[20px] bg-dunst px-4 py-3.5 text-left ${className}`} data-starthinweis=""><p className="text-f14 font-semibold">Zuerst in Deutschland und Frankreich</p><p className="mt-1 text-f14 leading-snug text-grau">Hier starten wir. Woanders sind noch kaum Leute und Clubs.</p></div>
);

const FR = [[-4.7, 48.5], [-1.6, 48.6], [-1.9, 49.7], [0.2, 49.7], [1.6, 50.9], [2.5, 51.1], [4.2, 50], [5.8, 49.5], [8.2, 49], [7.6, 47.6], [6.9, 47.3], [6, 46.2], [7, 45.9], [6.9, 44.3], [7.5, 43.8], [6.2, 43.1], [4.6, 43.4], [3.1, 43.1], [3.1, 42.4], [0.7, 42.7], [-1.7, 43.3], [-1.2, 45.5], [-2.5, 47.3], [-4.5, 47.9]];
const DE = [[6, 51.8], [7, 53.4], [8.7, 53.9], [8.6, 54.9], [9.9, 54.8], [11, 54.2], [12.5, 54.5], [14.2, 53.9], [14.7, 52.4], [14.9, 51], [12.2, 50.3], [13.8, 48.8], [13, 47.6], [10.3, 47.4], [7.6, 47.6], [8.2, 49], [6.3, 49.5], [6.1, 50.7]];
const drin = (x, y, P) => { let i = false; for (let a = 0, b = P.length - 1; a < P.length; b = a, a += 1) { const [xa, ya] = P[a]; const [xb, yb] = P[b]; if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) i = !i; } return i; };
const pos = (lng, lat) => [(lng + 5.2) * 0.66 * 20, (55.4 - lat) * 20]; const PUNKTE = [];
for (let z = 0, lat = 55; lat > 42.2; lat -= 0.42, z += 1) for (let lng = -5 + (z % 2) * 0.32; lng < 15.2; lng += 0.64) if (drin(lng, lat, FR) || drin(lng, lat, DE)) PUNKTE.push(pos(lng, lat));
const STAEDTE = [[6.96, 50.94], [2.35, 48.86], [13.4, 52.52], [4.84, 45.76], [11.58, 48.14], [9.99, 53.55], [5.37, 43.5]].map(([a, b]) => pos(a, b));
/** Beide Länder aus kleinen Punkten, die Städte gehen nacheinander an */
export const StartKarte = ({ aktiv }) => (
  <svg viewBox="0 0 270 266" className="h-full max-h-[300px] w-full max-w-[310px]" aria-hidden="true">
    {PUNKTE.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.5" className="fill-silber" />)}
    {STAEDTE.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" className="fill-obsidian" style={{ transformBox: 'fill-box', transformOrigin: 'center', transform: aktiv ? 'scale(1)' : 'scale(0)', transition: `transform .5s cubic-bezier(.3,1.5,.5,1) ${aktiv ? 0.25 + i * 0.16 : 0}s` }} />)}
  </svg>
);

let gemerkt = null; let wann = 0;
/** Städte mit genug aktiven Leuten: [{ city, lat, lng, stufe 1–3 }]. null = lädt oder nicht verfügbar */
export function useWaerme(an = true) {
  const [l, setL] = useState(gemerkt);
  useEffect(() => {
    if (!an || (gemerkt && Date.now() - wann < 300000)) return undefined; let weg = false;
    ds.rpc('city_heat').then((r) => { if (!Array.isArray(r)) return; gemerkt = r.filter((c) => c && c.city && Number.isFinite(c.lat) && Number.isFinite(c.lng)); wann = Date.now(); if (!weg) setL(gemerkt); }).catch(() => { /* offline oder Update fehlt */ });
    return () => { weg = true; };
  }, [an]);
  return l;
}
/** Wärmekarte im Kleinen: je mehr Leute in einer Stadt, desto größer und dunkler der Schein */
export function WoLos({ className = '' }) {
  const l = useWaerme(); const orte = (l || []).map((c) => { const [x, y] = pos(c.lng, c.lat); return { ...c, x, y }; }).filter((c) => c.x > 4 && c.x < 266 && c.y > 4 && c.y < 262); const namen = [];
  for (const c of orte) if (namen.length < 6 && !namen.some((n) => Math.abs(n.y - c.y) < 15 && Math.abs(n.x - c.x) < 74)) namen.push(c);
  return (
    <div className={`rounded-[26px] bg-dunst px-4 pb-4 pt-4 text-center ${className}`} data-wolos={orte.length}>
      <p className="text-f16 font-semibold">Hier ist am meisten los</p>
      <svg viewBox="0 0 270 266" className="mx-auto mt-3 h-[230px] w-full" role="img" aria-label={orte.map((c) => c.city).join(', ') || undefined}>
        <defs><radialGradient id="waerme"><stop offset="0" stopColor="currentColor" stopOpacity=".85" /><stop offset=".45" stopColor="currentColor" stopOpacity=".32" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></radialGradient></defs>
        {PUNKTE.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.5" className="fill-silber" />)}
        {orte.map((c) => <circle key={c.city} cx={c.x} cy={c.y} r={12 + c.stufe * 9} fill="url(#waerme)" className="text-obsidian" />)}
        {namen.map((c) => { const links = c.x > 190; return <text key={c.city} x={c.x + (links ? -9 : 9)} y={c.y + 4} textAnchor={links ? 'end' : 'start'} className="fill-obsidian stroke-dunst text-f12 font-semibold" strokeWidth="3" paintOrder="stroke" translate="no">{c.city}</text>; })}
      </svg>
      <p className="mx-auto mt-3 max-w-[280px] text-f14 leading-snug text-grau">{orte.length ? 'Je dunkler, desto mehr Leute. Nur Städte, nie genaue Orte.' : 'Ab 3 Leuten leuchtet eine Stadt auf. Hol deine als erste auf die Karte.'}</p>
      <p className="mx-auto mt-1.5 max-w-[280px] text-f12 leading-snug text-grau">Zuerst in Deutschland und Frankreich</p>
    </div>
  );
}
