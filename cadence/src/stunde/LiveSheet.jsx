/* Ein Startknopf für jeden Sport. Anfang und Ende stempelt der Server; GPS läuft nur dort mit, wo es eine Strecke gibt. */
import { loc, roh, sprache, wahl } from '../lib/i18n.js';
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Check, ChevronDown, Handshake, Info, Loader2, Minus, Pause, Play, Plus, Square } from 'lucide-react';
import { Analytics, EV, bucket } from '../../analytics.js';
import { EASE, SPORT_KEYS, clamp, clockStr, de, newId, num0, paceStr, shortWhen, sportOf, sportWort } from '../core/basis.jsx';
import { capPlugin, fx } from '../core/fx.js';
import { Slider } from '../ui/Regler.jsx';
import { unbelegt, warumNicht } from '../lib/pacts.js';
import { STRECKE, aktivMs, ausExtra, bewegung, extra, friere, gpsPunkt, messwerte, neueEinheit, pauseMs, pausiere, tempo, weiter, zaehleSatz } from '../lib/trackingEngine.js';
import { kalorien } from '../lib/kalorien.js';
import { kiAn } from '../lib/kiCoach.js';
import { besterSatz } from '../lib/kraft.js';
import { bewerte, coachFuer, hefte, pruefeKI, telemetrie } from '../lib/workoutCoach.js';
import { karteAct } from '../lib/shareCard.js';
import { einWort, zaehlWort } from '../lib/zaehlwort.js';
import { CoachBefund, CoachFuss, kopfZeile } from '../components/CoachBreakdownSheet.jsx';
import { PactSprung } from '../components/PactSprung.jsx';
import { bewerten, erinnerung } from '../core/erinnerung.js';
import { schritt } from '../core/melder.js';
import { Aufklapp, FxBoundary, IconBtn, LiveDot, Press, RollingNumber, Sheet, useApp } from '../ui/kit.jsx';
import { PaceHorizon } from '../training/PaceHorizon.tsx';
import { clearLive, readLive, saveLive } from '../training/liveStore.ts';
import { NO_STRIDE, curveFromTrack, curveStore, strideM, mitWerten } from '../training/analyse.js';
import { SatzEingabe } from './SatzEingabe.jsx';
import { meldeLive } from './liveStand.js';
import { STUFEN } from './stunden.ts';

const ALLE = [...SPORT_KEYS, 'walk'].map((id) => ({ id, label: sportWort(id), icon: sportOf(id).icon }));
const GPS_TXT = { idle: 'Läuft', search: 'GPS wird gesucht …', ok: 'GPS aktiv', weak: 'GPS-Signal schwach', denied: 'Standort nicht freigegeben', off: 'Ohne GPS, die Zeit läuft' };
/** Bildschirm-Sperre verhindern, solange das Training läuft (sauber freigeben, auch bei schnellen Wechseln). */
const wakeLock = {
  async on(ref) {
    if (typeof navigator === 'undefined' || !navigator.wakeLock || ref.current) return;
    ref.current = 'pending';
    try {
      const l = await navigator.wakeLock.request('screen');
      if (ref.current !== 'pending') { l.release().catch(() => {}); return; }
      ref.current = l;
      if (l.addEventListener) l.addEventListener('release', () => { if (ref.current === l) ref.current = null; });
    } catch { if (ref.current === 'pending') ref.current = null; }
  },
  off(ref) { const l = ref.current; ref.current = null; if (l && l !== 'pending' && l.release) l.release().catch(() => {}); },
};
const liveSteps = (s) => (NO_STRIDE.has(s.sport) ? 0 : s.m.on && (s.sport === 'hybrid' || s.dist < 50) ? s.m.n : Math.round(s.distSteps));

/** Wie hart war es? 1 bis 10, freiwillig. Solange nichts berührt wurde, bleibt der Wert leer. */
export function Anstrengung({ value, onChange }) {
  const da = useRef(value); da.current = value;
  return (
    <div onPointerUp={() => { if (da.current == null) onChange(5); }}>
      <p className="flex items-baseline justify-between"><span className="serif tnum text-f34 leading-none">{value || '–'}</span><span className="text-f14 text-grau">{value ? RPE[value - 1] : 'Schieb den Regler'}</span></p>
      <div className="mt-3"><Slider value={value || 5} leer={!value} min={1} max={10} onChange={(v) => { da.current = v; onChange(v); }} label="Anstrengung" valueText={value ? `${value} von 10` : 'keine Angabe'} /></div>
    </div>
  );
}
const RPE = ['sehr leicht', 'leicht', 'locker', 'spürbar', 'fordernd', 'anstrengend', 'hart', 'sehr hart', 'fast alles', 'alles gegeben'];
const SATZSPORT = new Set(['strength', 'hybrid', 'climb']);

export function LiveSessionSheet({ open, onClose }) {
  const { uid, profile, data: appData, addActivities, notify, stunden, pacts, openTapIn, coachKI, planErinnerung } = useApp();
  const meine = useMemo(() => { const m = (profile.sports || []).filter((x) => ALLE.some((a) => a.id === x)); return m.length ? m : ['run', 'strength']; }, [profile.sports]);
  const [sport, setSport] = useState(meine[0]); const [mehr, setMehr] = useState(false);
  const [phase, setPhase] = useState('pick'); // pick · recover · live · fertig
  const [gps, setGps] = useState('idle'); const [stop, setStop] = useState(false); const [effort, setEffort] = useState(null);
  const [busy, setBusy] = useState(false); const [, setTick] = useState(0); const [saved, setSaved] = useState(null); const [ergebnis, setErgebnis] = useState(null); const [satz, setSatz] = useState(null); // gewählte Übung mit Gewicht und Wiederholungen, freiwillig
  const S = useRef(null); const watchId = useRef(null); const nativ = useRef(null); const lock = useRef(null); const motionFn = useRef(null); const starting = useRef(false);
  const stopSensors = useCallback(() => {
    if (nativ.current) { const b = capPlugin('BackgroundGeolocation'); nativ.current.then((id) => b && id && b.removeWatcher({ id })).catch(() => {}); nativ.current = null; }
    if (watchId.current != null && typeof navigator !== 'undefined' && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (motionFn.current) { window.removeEventListener('devicemotion', motionFn.current); motionFn.current = null; }
    wakeLock.off(lock);
  }, []);
  useEffect(() => stopSensors, [stopSensors]);
  // Verkleinert läuft alles weiter. Meldet sich dabei jemand ab, bleibt das Workout auf diesem Handy für sein Konto liegen.
  useEffect(() => () => { const x = S.current; if (!x) return; saveLive(uid, { ...x, x: extra(x) }); stopSensors(); S.current = null; setPhase('pick'); setStop(false); }, [uid, stopSensors]);
  useEffect(() => {
    if (phase !== 'live') return undefined;
    let n = 0;
    const keep = () => { const x = S.current; if (x) saveLive(uid, { ...x, x: extra(x) }); }; // überlebt Absturz, Anruf und Neuladen
    const t = setInterval(() => { setTick((x) => x + 1); n += 1; if (n % (S.current && S.current.trk.length > 3000 ? 15 : 5) === 0) keep(); }, 1000);
    const onVis = () => { if (document.visibilityState === 'visible') wakeLock.on(lock); else keep(); };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('pagehide', keep);
    keep();
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', keep); };
  }, [phase, uid]);
  // Die Pille auf Heute liest hier mit
  useEffect(() => { if (phase !== 'live') return undefined; meldeLive(() => { const x = S.current; return x ? { sport: x.sport, sek: aktivMs(x) / 1000, pause: !x.runFrom } : null; }); return () => meldeLive(null); }, [phase]);
  const offen = stunden.offen;
  useEffect(() => { // Training von vorhin gefunden (auf dem Handy oder auf dem Server) → anbieten
    if (!open || phase !== 'pick' || S.current) return;
    const r = readLive(uid); if (r) { setSaved(r); setPhase('recover'); return; }
    if (offen && offen.id) { setSaved({ sport: offen.sport, state: neueEinheit(offen.sport, offen.start, Math.max(0, Date.now() + stunden.versatz - offen.start)) }); setPhase('recover'); }
  }, [open, phase, uid, offen]); // eslint-disable-line react-hooks/exhaustive-deps
  const onPos = useCallback((pos) => { const s = S.current; if (s) setGps(gpsPunkt(s, pos, strideM) === 'schwach' ? 'weak' : 'ok'); }, []);
  const start = async (from = null) => {
    if (S.current || starting.current) return;
    starting.current = true;
    const sportId = from ? from.sport : sport; const strecke = !!STRECKE[sportId]; let motionOk = false;
    if (!offen || !offen.id) stunden.start(sportId);
    if (sportId !== 'bike' && sportId !== 'row') {
      try {
        const DM = typeof window !== 'undefined' ? window.DeviceMotionEvent : null;
        if (DM && typeof DM.requestPermission === 'function') motionOk = (await DM.requestPermission()) === 'granted'; else motionOk = !!DM;
      } catch { motionOk = false; }
    }
    S.current = neueEinheit(sportId); if (from) Object.assign(S.current, from.state, ausExtra(from.state.x), { runFrom: Date.now() });
    const vorhin = S.current.satzLog[S.current.satzLog.length - 1]; setSatz(vorhin ? { label: vorhin.label, w: vorhin.w, reps: vorhin.reps } : null);
    if (motionOk) {
      const fn = (e) => { if (S.current) bewegung(S.current, e); };
      window.addEventListener('devicemotion', fn); motionFn.current = fn;
    }
    const BG = strecke ? capPlugin('BackgroundGeolocation') : null;
    if (BG) { // iPhone-App: misst weiter, wenn das iPhone gesperrt ist
      setGps('search');
      nativ.current = Promise.resolve(BG.addWatcher({ requestPermissions: true, stale: false, distanceFilter: 0, backgroundTitle: 'Orcaloo', backgroundMessage: 'Dein Training läuft.' }, (l, e) => {
        if (e) { const nein = e.code === 'NOT_AUTHORIZED'; setGps(nein ? 'denied' : 'weak'); return; }
        if (l) onPos({ timestamp: l.time || Date.now(), coords: { latitude: l.latitude, longitude: l.longitude, accuracy: l.accuracy, altitude: l.altitude, altitudeAccuracy: l.altitudeAccuracy, speed: l.speed, heading: l.bearing } });
      })).catch(() => { setGps('off'); return null; });
    } else if (strecke && typeof navigator !== 'undefined' && navigator.geolocation) {
      setGps('search');
      try {
        watchId.current = navigator.geolocation.watchPosition(onPos, (err) => {
          const denied = !!(err && err.code === 1); setGps(denied ? 'denied' : 'weak');
          if (denied) Analytics.track(EV.PERMISSION_RESULT, { kind: 'location', granted: false });
        }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
      } catch { setGps('off'); }
    } else setGps(strecke ? 'off' : 'idle');
    wakeLock.on(lock);
    starting.current = false;
    fx.sync(); setStop(false); setEffort(null); setErgebnis(null); setSaved(null); setPhase('live');
    Analytics.track(EV.GPS_SESSION_STARTED, { sport: sportId, motion: motionOk, resumed: !!from });
    if (!((appData && appData.activities) || []).some((a) => a && a.source !== 'manual')) { Analytics.track(EV.FIRST_GPS_RUN_STARTED, { sport: sportId }); schritt('workout_start'); }
  };
  const togglePause = () => {
    const s = S.current; if (!s) return;
    if (s.runFrom) pausiere(s); else weiter(s);
    setTick((x) => x + 1);
    fx.tick();
  };
  /** Beim Beenden bleibt die Uhr stehen, die Bewertung kostet keine Zeit. */
  const fehltBeleg = useRef(false); // ohne Bewegung und Sätze fragen wir am Ende kurz nach
  const beende = () => { const s = S.current; if (s) { friere(s); fehltBeleg.current = SATZSPORT.has(s.sport) && !s.saetze && !(messwerte(s).bew >= 0.02); } setStop(true); };
  const dochWeiter = () => { if (S.current) weiter(S.current); setStop(false); };
  const zaehle = (d) => { const s = S.current; if (!s) return; zaehleSatz(s, d, s.sport === 'strength' && satz && satz.label.trim() ? { ...satz, label: satz.label.trim() } : null, Date.now(), !stop); fx.tick(); setTick((x) => x + 1); };
  const reset = (p = 'pick') => { stopSensors(); clearLive(uid); S.current = null; setSaved(null); setPhase(p); setStop(false); setGps('idle'); };
  const verwirf = () => { stunden.verwirf(); reset(); onClose(); };
  /** Gefundenes Training ohne Weitermachen abschließen */
  const saveOld = () => { if (!saved) return; S.current = { ...neueEinheit(saved.sport), ...saved.state, ...ausExtra(saved.state.x), sport: saved.sport, runFrom: null }; finish(); };
  const finish = async () => {
    const s = S.current; if (!s || busy) return;
    friere(s); const mw = messwerte(s); const secs = s.active / 1000; const km = Math.round(s.dist / 10) / 100;
    if (secs < 5 && km < 0.05) { verwirf(); notify('Nur ein paar Sekunden, darum nicht gespeichert', Info); return; }
    setBusy(true);
    const strecke = !!STRECKE[s.sport];
    const kg = num0((profile.body || {}).weight_kg); const kcal = kalorien({ sport: s.sport, km, sek: secs, auf: mw.hoehe || 0, rpe: effort, kg });
    const best = besterSatz(s.satzLog);
    const act = mitWerten({
      id: newId('g_'), sport: s.sport, start: s.t0, km, min: clamp(Math.round(secs / 60), 1, 2880), kcal: null, cal: kcal.kcal, source: 'gps', ...(effort ? { rpe: effort } : {}),
      steps: strecke ? liveSteps(s) : 0, maxKmh: strecke ? Math.round(s.top * 36) / 10 : 0, hr: null, tele: { ...mw, rpe: effort, ...(kcal.standard ? { kg0: 1 } : {}) }, ...(best ? { prLabel: best.label, prWeight: best.w, prReps: best.reps } : {}),
    }, profile);
    const t = telemetrie(act, (appData && appData.activities) || []); const regel = bewerte(t, sprache());
    const fertig = hefte(act, regel, sprache());
    const curve = strecke ? curveFromTrack(s.trk) : null; if (curve) curveStore.set(uid, act.id, curve);
    const pact = pacts.da; const ich = pact && act.start >= pact.beginn && pact.leute.find((x) => x.ich); const pactVor = ich ? ich.n : null; // der Stand, bevor dieses Workout zählt
    let h = null;
    try { h = await stunden.ende({ effort, min: Math.floor(secs / 60) }); await addActivities([fertig], { silent: true }); } finally { setBusy(false); }
    stunden.lade(); // die GPS-Strecke kann die Stufe noch anheben
    Analytics.track(EV.GPS_SESSION_FINISHED, { sport: s.sport, km: bucket(km, [1, 3, 5, 10, 21, 42]), min: bucket(secs / 60, [10, 20, 30, 60, 120]) });
    fx.sync();
    const fragKi = kiAn();
    setErgebnis({ ...h, act: fertig, gps: strecke && km >= 0.5, laedt: fragKi, pactVor }); reset('fertig');
    if (!fragKi) return;
    const ki = pruefeKI(await coachKI({ ...t, regel: { score: regel.score, rahmen: regel.rahmen, modus: regel.modus, loadStatus: regel.loadStatus, benchmark: regel.benchmark, prDelta: regel.prDelta, medPauseSek: regel.medPauseSek } }).catch(() => null), regel, sprache()); const ende = ki ? hefte(act, ki, sprache()) : fertig;
    if (ki) addActivities([ende], { silent: true });
    setErgebnis((e) => (e && e.act.id === act.id ? { ...e, act: ende, laedt: false } : e));
  };
  const befund = ergebnis ? coachFuer(ergebnis.act, (appData && appData.activities) || [], sprache()) : null; const karte = useMemo(() => (befund ? karteAct(ergebnis.act, befund) : null), [befund]); // eslint-disable-line react-hooks/exhaustive-deps
  const gezaehlt = !!ergebnis && ergebnis.zaehlt && !unbelegt(ergebnis.act);
  // Nach dem Erfolg, nie vorher: erst das Angebot, morgen zu erinnern, ab dem zweiten gezählten Workout Apples Bewertungsfenster
  const [bietet, setBietet] = useState(false); useEffect(() => { if (phase === 'fertig' && gezaehlt && erinnerung.anbieten()) { setBietet(true); erinnerung.gezeigt(); } else if (phase !== 'fertig') setBietet(false); }, [phase, gezaehlt]);
  const erinnere = async () => { setBietet(false); const r = await erinnerung.frage(); schritt(r === 'ja' ? 'erinnerung_ja' : 'erinnerung_nein'); if (r === 'ja') { planErinnerung(); fx.sync(); notify('Mach ich. Bis morgen!', Bell); } };
  const zu = () => { onClose(); const gut = gezaehlt && !bietet; const n = ((appData && appData.activities) || []).filter((a) => a.score > 0 && a.source !== 'manual').length; if (gut) setTimeout(() => bewerten(n), 900); setTimeout(() => { setPhase('pick'); setErgebnis(null); }, 340); };

  const s = S.current; const now = Date.now(); const lauft = s ? s.sport : sport; const strecke = !!STRECKE[lauft]; const paused = !!s && !s.runFrom;
  const secs = s ? aktivMs(s, now) / 1000 : 0; const km = s ? s.dist / 1000 : 0; const ruhe = s ? pauseMs(s, now) / 1000 : 0; const zaehler = einWort(lauft);
  const cur = s ? tempo(s, now) : 0; const bike = lauft === 'bike' || lauft === 'row'; const split = s && s.splits.length ? s.splits[s.splits.length - 1] : 0;
  const tiles = s && strecke ? [
    { k: 'Kilometer', v: de(km, 2), u: 'km' },
    bike ? { k: 'Aktuell', v: de(cur * 3.6), u: 'km/h' } : { k: 'Aktuelle Pace', v: cur > 0.5 && 1000 / cur < 1200 ? paceStr(1000 / cur) : '–:–', u: '/km' },
    bike ? { k: 'Ø-Tempo', v: secs > 0 ? de((km / secs) * 3600) : '0,0', u: 'km/h' } : { k: 'Ø-Pace', v: km >= 0.05 && secs / km < 3600 ? paceStr(secs / km) : '–:–', u: '/km' },
    { k: 'Kalorien', v: `~${kalorien({ sport: s.sport, km, sek: secs, auf: s.hoch.auf, kg: num0((profile.body || {}).weight_kg) }).kcal.toLocaleString(loc())}`, u: 'kcal' },
    split > 0 && { k: `Kilometer ${s.splits.length}`, v: bike ? de(3600 / split) : paceStr(split), u: bike ? 'km/h' : '/km' },
    s.hoch.n >= 30 && s.hoch.auf >= 4 && { k: 'Höhenmeter', v: String(Math.round(s.hoch.auf)), u: 'm' },
  ].filter(Boolean) : [];
  const titel = { live: sportOf(lauft).label, recover: 'Dein Workout ist noch da', fertig: <span className="text-f18">Coach</span>, pick: 'Workout starten' }[phase];
  const unter = { live: s && s.auto ? 'Du stehst, die Zeit pausiert' : paused ? 'Pausiert' : offen && offen.wartet ? 'Wartet auf Netz' : GPS_TXT[gps], recover: 'Die App wurde mittendrin geschlossen', fertig: null, pick: null }[phase];
  const lieb = meine.map((id) => ALLE.find((x) => x.id === id)).filter(Boolean); const rest = ALLE.filter((x) => !meine.includes(x.id));
  const wahlPille = (x) => (
    <Press key={x.id} scale={0.95} role="radio" aria-checked={sport === x.id} onClick={() => { if (sport !== x.id) { fx.tick(); setSport(x.id); } }}
      className={`flex h-[50px] items-center gap-2 rounded-full pl-4 pr-5 text-f16 font-semibold ${sport === x.id ? 'ink rauch' : 'soft'}`}><x.icon size={18} /> <span>{x.label}</span></Press>
  );
  return (
    <Sheet open={open} onClose={() => (phase === 'fertig' ? zu() : onClose())} size={phase === 'live' || phase === 'fertig' ? 'large' : 'auto'} title={titel} subtitle={unter} right={phase === 'live' ? <IconBtn label="Verkleinern, das Workout läuft weiter" onClick={onClose} size={34} tone="soft"><ChevronDown size={18} /></IconBtn> : undefined}
      footer={phase === 'fertig' && ergebnis ? <CoachFuss karte={karte} gesperrt={ergebnis.laedt} onFertig={() => zu()} /> : phase === 'live' && !stop ? (
        <div className="pb-1 pt-3" data-steuerung="">
          <div className="flex items-start justify-center gap-7">
            {[[paused ? 'Weiter' : 'Pause', togglePause, 'soft', paused ? <Play size={28} /> : <Pause size={28} />], ['Beenden', beende, 'ink rauch', <Square key="s" size={24} fill="currentColor" />]].map(([wort, tu, art, bild]) => (
              <span key={wort === 'Beenden' ? 'b' : 'p'} className="flex w-[84px] flex-col items-center gap-2"><Press scale={0.92} onClick={tu} aria-label={wort} className={`${art} flex h-[80px] w-[80px] items-center justify-center rounded-full`}>{bild}</Press><span aria-hidden className="text-f12 text-grau">{wort}</span></span>
            ))}
          </div>
        </div>
      ) : phase === 'pick' ? (
        <div className="px-5 pt-1">
          <p className="mb-4 text-center text-f14 text-grau">{strecke ? 'Mit GPS' : SATZSPORT.has(sport) ? roh(wahl(`Zähl deine ${zaehlWort(sport)} mit`, `Count your ${zaehlWort(sport)}`, `Compte tes ${zaehlWort(sport)}`)) : 'Mit Stoppuhr'}</p>
          <Press onClick={() => start()} className="ink rauch flex h-[58px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={19} /> Start</Press>
        </div>
      ) : undefined}>
      {phase === 'recover' && saved && (
        <div className="px-5 pt-2" data-recover="1">
          <div className="card rim rounded-[24px] p-4">
            <p className="text-f14 font-semibold">{sportOf(saved.sport).label} · {shortWhen(saved.state.t0)}</p>
            <p className="tnum mt-1 text-f34 font-semibold leading-none tracking-[-0.03em]">{clockStr(saved.state.active / 1000)}</p>
            {saved.state.dist > 10 && <p className="tnum mt-1 text-f14 text-grau">{de(saved.state.dist / 1000, 2)} km aufgezeichnet</p>}
          </div>
          <Press onClick={() => start(saved)} className="ink rauch mt-4 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={18} /> Weiter trainieren</Press>
          <Press onClick={saveOld} disabled={busy} className="soft mt-2 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Check size={18} /> So speichern</>}</Press>
          <Press onClick={verwirf} className="mt-1 flex h-[44px] w-full items-center justify-center rounded-full text-f14 font-semibold text-rot">Verwerfen</Press>
        </div>
      )}
      {phase === 'pick' && (
        <div className="px-5 pt-2">
          <div role="radiogroup" aria-label="Sportart">
            <div className="flex flex-wrap gap-2.5" data-lieblinge="">{lieb.map(wahlPille)}{!mehr && !lieb.some((x) => x.id === sport) && wahlPille(ALLE.find((x) => x.id === sport))}</div>
            <Aufklapp auf={mehr} className="-mx-5 px-5"><div className="mt-6 border-t hair pb-3 pt-6"><div className="flex flex-wrap gap-2.5">{rest.map(wahlPille)}</div></div></Aufklapp>
          </div>
          <button type="button" onClick={() => setMehr((x) => !x)} aria-expanded={mehr} className="tap mt-3 flex h-[44px] items-center gap-1 text-f14 font-medium text-grau">{mehr ? 'Weniger zeigen' : 'Andere Sportart'} <ChevronDown size={15} className={`transition-transform duration-300 ${mehr ? 'rotate-180' : ''}`} /></button>
          {stunden.fehlt && <p className="mt-3 rounded-[14px] bg-dunst px-3 py-2 text-f12 text-obsidian">Der Server ist gerade nicht da. Deine Zeit wird auf diesem Handy gespeichert.</p>}
        </div>
      )}
      {phase === 'live' && s && (
        <div className="relative px-5 pt-1">
          {strecke && <FxBoundary><PaceHorizon pace={!bike && cur > 0.5 && 1000 / cur < 1200 ? 1000 / cur : 0} target={num0(profile.pace)} paused={paused} spm={!bike && secs > 20 ? liveSteps(s) / (secs / 60) : 0} /></FxBoundary>}
          <div className={`text-center ${strecke ? (stop ? 'pb-1 pt-1' : 'pb-3 pt-8') : satz ? 'pb-2 pt-4' : lauft === 'strength' ? 'pb-2 pt-12' : 'pb-6 pt-14'}`}>
            <p className={`serif tnum leading-none ${stop && strecke ? 'text-f48' : 'text-f72'}`} aria-live="off">{clockStr(secs)}</p>
            <p className="mt-2.5 flex items-center justify-center gap-1.5 text-f12 text-grau">{paused ? <><Pause size={12} /> {s.auto ? 'Auto-Pause' : 'Pausiert'}{ruhe >= 5 && <span className="tnum">{clockStr(ruhe)}</span>}</> : <><span className="mr-0.5 flex"><LiveDot size={6} /></span> Aktive Zeit{ruhe >= 5 && <span className="tnum"> · Pause {clockStr(ruhe)}</span>}</>}</p>
          </div>
          {lauft === 'strength' && !stop && <SatzEingabe acts={(appData && appData.activities) || []} log={s.satzLog} satz={satz} onSatz={setSatz} />}
          {!strecke && zaehler && !stop && (
            <div className="flex items-center justify-center gap-3">
              <Press scale={0.94} onClick={() => zaehle(-1)} disabled={!s.saetze} aria-label={`${zaehler} zurücknehmen`} className="soft flex h-[44px] w-[44px] items-center justify-center rounded-full disabled:opacity-40"><Minus size={18} /></Press>
              <Press scale={0.95} onClick={() => zaehle(1)} aria-label={`${zaehler} fertig`} className="soft flex h-[60px] min-w-[176px] items-center justify-center gap-2.5 rounded-full px-6 text-f16 font-semibold"><Plus size={18} /> {zaehler} <span className="serif tnum text-f24 leading-none">{s.saetze}</span></Press>
              <span className="w-[44px]" />
            </div>
          )}
          {tiles.length > 0 && (
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {tiles.map((x) => (
                <div key={x.k} className="card rim rounded-[22px] px-3.5 py-3">
                  <span className="block text-f12 text-grau">{x.k}</span>
                  <span className="tnum block text-f24 font-semibold leading-tight tracking-[-0.03em]">{x.k === 'Kilometer' ? <RollingNumber value={x.v} /> : x.v}{x.u && <span className="ml-1 text-f14 font-medium text-grau">{x.u}</span>}</span>
                </div>
              ))}
            </div>
          )}
          {!stop && <button type="button" onClick={() => { onClose(); setTimeout(openTapIn, 420); }} className="tap mx-auto mt-4 flex h-[44px] items-center gap-2 px-4 text-f14 font-medium text-grau"><Handshake size={17} /> Partner-Scan</button>}
          {gps === 'denied' && <p className="mt-3 rounded-[14px] bg-dunst px-3 py-2 text-f12 text-obsidian">Ohne Standort läuft nur die Zeit. Das reicht.</p>}
          <AnimatePresence>
            {stop && (
              <motion.div key="stop" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.28, ease: EASE }} className="card rim mt-6 rounded-[26px] p-4">
                <p className="text-f16 font-semibold">Wie hart war es?</p>
                <div className="mt-3"><Anstrengung value={effort} onChange={setEffort} /></div>
                {fehltBeleg.current && <div className="mt-4 border-t hair pt-4" data-saetze="">
                  <div className="flex items-center justify-between gap-3"><p className="text-f16 font-semibold">{roh(wahl(`Wie viele ${zaehlWort(lauft)}?`, `How many ${zaehlWort(lauft)}?`, `Combien d${/^[aeiou]/.test(zaehlWort(lauft)) ? '’' : 'e '}${zaehlWort(lauft)} ?`))}</p><span className="flex items-center gap-2"><Press scale={0.94} onClick={() => zaehle(-1)} disabled={!s.saetze} aria-label="Weniger" className="soft grid h-[42px] w-[42px] place-items-center rounded-full disabled:opacity-40"><Minus size={17} /></Press><span className="serif tnum w-9 text-center text-f24 leading-none">{s.saetze}</span><Press scale={0.94} onClick={() => zaehle(1)} aria-label="Mehr" className="soft grid h-[42px] w-[42px] place-items-center rounded-full"><Plus size={17} /></Press></span></div>
                  <p className="mt-1.5 text-f12 leading-snug text-grau">{s.saetze ? 'Danke, so zählt es.' : 'Dein Handy hat keine Bewegung gemerkt. Ohne Angabe zählt es nicht für Pact und Rivale.'}</p>
                </div>}
                <Press onClick={finish} disabled={busy} className="ink rauch mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Check size={18} /> Speichern</>}</Press>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Press onClick={dochWeiter} className="soft flex h-[44px] items-center justify-center rounded-full text-f14 font-semibold">Weiter trainieren</Press>
                  <Press onClick={verwirf} className="flex h-[44px] items-center justify-center rounded-full text-f14 font-semibold text-rot">Verwerfen</Press>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      {phase === 'fertig' && ergebnis && (
        <div className="pb-16 pt-2" data-analyse="1">
          <CoachBefund c={befund} act={ergebnis.act} kopf={kopfZeile(ergebnis.act)} laedt={ergebnis.laedt} hinweis={(
            <div className="mt-6 flex flex-col items-center">
              <p className="flex items-start justify-center gap-1.5 text-center text-f14 leading-snug text-grau" role="status"><Check size={15} className="mt-[2px] shrink-0 text-obsidian" /> <span>{gezaehlt ? `Zählt, ${STUFEN[ergebnis.gps ? 'gps_verified' : ergebnis.level] || STUFEN.timer_only}` : `Nur für dich gespeichert. ${ergebnis.grund || (ergebnis.act.min < 5 ? 'Das war zu kurz.' : unbelegt(ergebnis.act) ? wahl(`Es fehlen ${zaehlWort(ergebnis.act.sport)}.`, `Your ${zaehlWort(ergebnis.act.sport)} are missing.`, `Il manque tes ${zaehlWort(ergebnis.act.sport)}.`) : 'Der Start kam nicht beim Server an.')}`}</span></p>
              {gezaehlt && ergebnis.pactVor != null && !warumNicht(ergebnis.act, ergebnis.act.score) && <PactSprung vorher={ergebnis.pactVor} />}
              {bietet && <div className="mt-6 flex w-full items-center gap-3 rounded-[22px] bg-dunst py-3 pl-4 pr-3" data-erinnern=""><Bell size={18} className="shrink-0" /><span className="min-w-0 flex-1 text-f14 leading-snug">Soll ich dich morgen erinnern?</span><Press onClick={erinnere} className="ink rauch flex h-[40px] shrink-0 items-center rounded-full px-5 text-f14 font-semibold">Ja</Press></div>}
              {gezaehlt && <Press onClick={() => { zu(); setTimeout(openTapIn, 420); }} className="soft mt-4 flex h-[46px] items-center justify-center gap-2 rounded-full px-5 text-f14 font-semibold"><Handshake size={17} /> Zusammen trainiert? Partner-Scan</Press>}
            </div>
          )} />
        </div>
      )}
    </Sheet>
  );
}
