/* Ein Startknopf für jeden Sport. Anfang und Ende stempelt der Server; GPS läuft nur dort mit, wo es eine Strecke gibt. */
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Info, Loader2, Pause, Play, Square } from 'lucide-react';
import { Analytics, EV, bucket } from '../../analytics.js';
import { CLOUD, EASE, SPORT_KEYS, clamp, clockStr, de, haversine, newId, num0, paceStr, shortWhen, sportOf } from '../core/basis.jsx';
import { Haptics, fx } from '../core/fx.js';
import { FxBoundary, LiveDot, Press, RollingNumber, Sheet, useApp } from '../ui/kit.jsx';
import { taktSignal } from '../takt/Metronom.tsx';
import { PaceHorizon } from '../training/PaceHorizon.tsx';
import { clearLive, readLive, saveLive } from '../training/liveStore.ts';
import { AVG_CAP, GPS_CLAIM, NO_STRIDE, SPEED_CAP, calcActivityCalories, claimHexes, curveFromTrack, curveStore, hexesFromTrack, privZone, strideM, trackCheck, withAnalysis } from '../training/analyse.js';
import { STUFEN } from './stunden.ts';

/** Strecke gibt es nur bei diesen Sportarten (Wert = höchstes mögliches Tempo in m/s) */
const STRECKE = { run: 12, walk: 12, trail: 12, hike: 12, bike: 28, row: 8 };
const ALLE = [...SPORT_KEYS, 'walk'].map((id) => ({ id, label: sportOf(id).short, icon: sportOf(id).icon }));
const GPS_TXT = { idle: 'Läuft', search: 'GPS wird gesucht …', ok: 'GPS aktiv', weak: 'GPS-Signal schwach', denied: 'Standort nicht freigegeben', off: 'Ohne GPS, die Zeit läuft' };
const leer = (sport, t0 = Date.now(), active = 0) => ({ sport, vmax: STRECKE[sport] || 12, t0, active, runFrom: Date.now(), dist: 0, last: null, rej: 0, hist: [], cur: 0, top: 0, lastMove: 0, distSteps: 0, trk: [], m: { n: 0, avg: 9.81, armed: true, last: 0, on: false } });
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
const trkPush = (s, p, t) => { if (!s.trk || s.trk.length >= 20000) return; const last = s.trk.length ? s.trk[s.trk.length - 1][3] : 0; s.trk.push([p.lat, p.lng, s.dist, Math.max(last, s.active + (t - s.runFrom))]); };
const liveSteps = (s) => (NO_STRIDE.has(s.sport) ? 0 : s.m.on && (s.sport === 'hybrid' || s.dist < 50) ? s.m.n : Math.round(s.distSteps));

/** Wie hart war es? 1 bis 10, freiwillig */
export function Anstrengung({ value, onChange }) {
  return (
    <div>
      <div className="grid grid-cols-10 gap-1" role="radiogroup" aria-label="Anstrengung von 1 bis 10">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} von 10`} onClick={() => { Haptics.tap(); onChange(value === n ? null : n); }}
            className={`tap tnum flex h-[44px] items-center justify-center rounded-[12px] text-f16 font-semibold ${value === n ? 'ink' : value && n < value ? 'bg-linie' : 'soft'}`}>{n}</button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-f12 text-grau"><span>locker</span><span>alles gegeben</span></div>
    </div>
  );
}

export function LiveSessionSheet({ open, onClose }) {
  const { uid, profile, data: appData, training: tr, addActivities, openWorkout, notify, stunden } = useApp();
  const meine = useMemo(() => { const m = (profile.sports || []).filter((x) => ALLE.some((a) => a.id === x)); return m.length ? m : ['run', 'strength']; }, [profile.sports]);
  const [sport, setSport] = useState(meine[0]); const [mehr, setMehr] = useState(false);
  const [phase, setPhase] = useState('pick'); // pick · recover · live · fertig
  const [paused, setPaused] = useState(false); const [gps, setGps] = useState('idle'); const [stop, setStop] = useState(false); const [effort, setEffort] = useState(null);
  const [busy, setBusy] = useState(false); const [, setTick] = useState(0); const [saved, setSaved] = useState(null); const [ergebnis, setErgebnis] = useState(null);
  const S = useRef(null); const watchId = useRef(null); const lock = useRef(null); const motionFn = useRef(null); const starting = useRef(false);
  const stopSensors = useCallback(() => {
    if (watchId.current != null && typeof navigator !== 'undefined' && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (motionFn.current) { window.removeEventListener('devicemotion', motionFn.current); motionFn.current = null; }
    wakeLock.off(lock);
  }, []);
  useEffect(() => stopSensors, [stopSensors]);
  useEffect(() => {
    if (phase !== 'live') return undefined;
    let n = 0;
    const keep = () => saveLive(uid, S.current); // überlebt Absturz, Anruf und Neuladen
    const t = setInterval(() => { setTick((x) => x + 1); n += 1; if (n % (S.current && S.current.trk.length > 3000 ? 15 : 5) === 0) keep(); }, 1000);
    const onVis = () => { if (document.visibilityState === 'visible') wakeLock.on(lock); else keep(); };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('pagehide', keep);
    keep();
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', keep); };
  }, [phase, uid]);
  const offen = stunden.offen;
  useEffect(() => { // Training von vorhin gefunden (auf dem Handy oder auf dem Server) → anbieten
    if (!open || phase !== 'pick' || S.current) return;
    const r = readLive(uid); if (r) { setSaved(r); setPhase('recover'); return; }
    if (offen && offen.id) { setSaved({ sport: offen.sport, state: { ...leer(offen.sport, offen.start, Math.max(0, Date.now() + stunden.versatz - offen.start)) } }); setPhase('recover'); }
  }, [open, phase, uid, offen]); // eslint-disable-line react-hooks/exhaustive-deps
  const onPos = useCallback((pos) => {
    const s = S.current; if (!s) return;
    const c = pos.coords; const t = pos.timestamp || Date.now();
    if (!(c.accuracy <= 40)) { setGps('weak'); return; } // Jitter-Schutz: ungenaue Punkte verwerfen
    setGps('ok');
    const p = { lat: c.latitude, lng: c.longitude, t, acc: c.accuracy };
    if (!s.runFrom || !s.last) { s.last = p; s.rej = 0; if (s.runFrom) trkPush(s, p, t); return; } // pausiert: kein Weg zählen
    const dt = (t - s.last.t) / 1000; if (dt < 0.5) return;
    const d = haversine(s.last, p) * 1000; const v = d / dt;
    if (v > s.vmax) { s.rej += 1; if (s.rej >= 4) { s.last = p; s.rej = 0; } return; } // unmöglicher Sprung
    s.rej = 0;
    if (d < Math.max(3, Math.min(s.last.acc, p.acc) * 0.5)) return; // Stillstand / Drift: Anker bleibt
    s.dist += d; const st = strideM(s.sport, v); if (st > 0) s.distSteps += d / st;
    s.last = p; s.lastMove = t; trkPush(s, p, t);
    s.hist.push({ t, d: s.dist }); while (s.hist.length > 2 && t - s.hist[0].t > 30000) s.hist.shift();
    const h0 = s.hist[0]; const span = (t - h0.t) / 1000;
    const vw = span >= 4 ? (s.dist - h0.d) / span : v;
    s.cur = Number.isFinite(c.speed) && c.speed >= 0 && c.speed <= s.vmax && c.accuracy <= 20 ? c.speed : vw;
    if (span >= 8) s.top = Math.max(s.top, Math.min(vw, s.vmax));
  }, []);
  const start = async (from = null) => {
    if (S.current || starting.current) return;
    starting.current = true;
    const sportId = from ? from.sport : sport; const strecke = !!STRECKE[sportId]; let motionOk = false;
    if (!offen || !offen.id) stunden.start(sportId);
    if (strecke && sportId !== 'bike' && sportId !== 'row') {
      try {
        const DM = typeof window !== 'undefined' ? window.DeviceMotionEvent : null;
        if (DM && typeof DM.requestPermission === 'function') motionOk = (await DM.requestPermission()) === 'granted'; else motionOk = !!DM;
      } catch { motionOk = false; }
    }
    S.current = leer(sportId); if (from) Object.assign(S.current, from.state, { runFrom: Date.now() });
    if (motionOk) {
      const fn = (e) => {
        const s = S.current; const a = e.accelerationIncludingGravity; if (!s || !a || a.x == null) return;
        const m = s.m; const g = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z); if (!Number.isFinite(g)) return;
        m.on = true; m.avg += (g - m.avg) * 0.02;
        if (!s.runFrom) return;
        const dev = g - m.avg; const t = e.timeStamp || performance.now();
        if (m.armed && dev > 1.4 && t - m.last > 250) { m.n += 1; m.last = t; m.armed = false; } else if (dev < 0.2) m.armed = true;
      };
      window.addEventListener('devicemotion', fn); motionFn.current = fn;
    }
    if (strecke && typeof navigator !== 'undefined' && navigator.geolocation) {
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
    fx.sync(); setPaused(false); setStop(false); setEffort(null); setErgebnis(null); setSaved(null); setPhase('live');
    Analytics.track(EV.GPS_SESSION_STARTED, { sport: sportId, motion: motionOk, resumed: !!from });
    if (!((appData && appData.activities) || []).some((a) => a && a.source !== 'manual')) Analytics.track(EV.FIRST_GPS_RUN_STARTED, { sport: sportId });
  };
  const togglePause = () => {
    const s = S.current; if (!s) return;
    const now = Date.now();
    if (s.runFrom) { s.active += now - s.runFrom; s.runFrom = null; s.cur = 0; setPaused(true); } else { s.runFrom = now; s.last = null; setPaused(false); }
    fx.tick();
  };
  const reset = (p = 'pick') => { stopSensors(); clearLive(uid); S.current = null; setSaved(null); setPhase(p); setStop(false); setPaused(false); setGps('idle'); };
  const verwirf = () => { stunden.verwirf(); reset(); onClose(); };
  /** Gefundenes Training ohne Weitermachen abschließen */
  const saveOld = () => { if (!saved) return; S.current = { ...leer(saved.sport), ...saved.state, sport: saved.sport, runFrom: null }; finish(); };
  const finish = async () => {
    const s = S.current; if (!s || busy) return;
    if (s.runFrom) { s.active += Date.now() - s.runFrom; s.runFrom = null; }
    const secs = s.active / 1000; const km = Math.round(s.dist / 10) / 100;
    if (secs < 60 && km < 0.05) { verwirf(); notify('Unter einer Minute, nichts gespeichert', Info); return; }
    setBusy(true);
    const strecke = !!STRECKE[s.sport];
    const act = withAnalysis({
      id: newId('g_'), sport: s.sport, start: s.t0, km, min: clamp(Math.round(secs / 60), 1, 2880), kcal: null, source: 'gps',
      steps: strecke ? liveSteps(s) : 0, maxKmh: strecke ? Math.round(s.top * 36) / 10 : 0, hr: null,
    }, profile, tr);
    if (effort) act.rpe = effort;
    const curve = strecke ? curveFromTrack(s.trk) : null; if (curve) curveStore.set(uid, act.id, curve);
    const chk = CLOUD && GPS_CLAIM.has(s.sport) && s.dist > 900 ? trackCheck(s.trk, s.sport) : null;
    const hx = chk && chk.ok ? hexesFromTrack(s.trk, s.sport, privZone.get(uid)) : [];
    let h = null;
    try { h = await stunden.ende({ effort, min: Math.floor(secs / 60) }); await addActivities([act], { silent: true }); } finally { setBusy(false); }
    stunden.lade(); // die GPS-Strecke kann die Stufe noch anheben
    Analytics.track(EV.GPS_SESSION_FINISHED, { sport: s.sport, km: bucket(km, [1, 3, 5, 10, 21, 42]), min: bucket(secs / 60, [10, 20, 30, 60, 120]), hexes: hx.length, plausible: chk ? chk.ok : true });
    if (chk && !chk.ok) Analytics.track(EV.TERRITORY_REJECTED, { sport: s.sport, share: chk.share, avg_over: chk.avg > (AVG_CAP[s.sport] || SPEED_CAP[s.sport]) });
    if (hx.length) claimHexes(hx, s.sport, uid, notify);
    fx.sync(); setErgebnis({ ...h, minuten: act.min, km, act, gps: strecke && km >= 0.5 }); reset('fertig');
  };
  const zu = (dann) => { const e = ergebnis; onClose(); setTimeout(() => { setPhase('pick'); setErgebnis(null); if (e && e.zaehlt) taktSignal('stunde'); if (dann && e) openWorkout(e.act); }, 340); };

  const s = S.current; const now = Date.now(); const lauft = s ? s.sport : sport; const strecke = !!STRECKE[lauft];
  const secs = s ? (s.active + (s.runFrom ? now - s.runFrom : 0)) / 1000 : 0; const km = s ? s.dist / 1000 : 0;
  const cur = s && s.runFrom && now - s.lastMove < 12000 ? s.cur : 0; const bike = lauft === 'bike' || lauft === 'row';
  const tiles = s && strecke ? [
    { k: 'Kilometer', v: de(km, 2), u: 'km' },
    bike ? { k: 'Aktuell', v: de(cur * 3.6), u: 'km/h' } : { k: 'Aktuelle Pace', v: cur > 0.5 && 1000 / cur < 1200 ? paceStr(1000 / cur) : '–:–', u: '/km' },
    bike ? { k: 'Ø-Tempo', v: secs > 0 ? de((km / secs) * 3600) : '0,0', u: 'km/h' } : { k: 'Ø-Pace', v: km >= 0.05 && secs / km < 3600 ? paceStr(secs / km) : '–:–', u: '/km' },
    { k: 'Kalorien', v: calcActivityCalories({ sport: s.sport, km, min: secs / 60 }, profile.body).toLocaleString('de-DE'), u: 'kcal' },
  ] : [];
  const titel = { live: sportOf(lauft).label, recover: 'Dein Training ist noch da', fertig: 'Geschafft', pick: 'Training starten' }[phase];
  const unter = { live: paused ? 'Pausiert' : offen && offen.wartet ? 'Wartet auf Netz: gezählt wird ab Verbindung' : GPS_TXT[gps], recover: 'Die App wurde mittendrin geschlossen', fertig: null, pick: 'Anfang und Ende stempelt der Server' }[phase];
  const zeigen = mehr ? ALLE : ALLE.filter((x) => meine.includes(x.id)).sort((a, b) => meine.indexOf(a.id) - meine.indexOf(b.id));
  return (
    <Sheet open={open} onClose={() => (phase === 'live' ? setStop(true) : phase === 'fertig' ? zu() : onClose())} title={titel} subtitle={unter} right={phase === 'live' ? null : undefined}>
      {phase === 'recover' && saved && (
        <div className="px-5 pt-2" data-recover="1">
          <div className="card rim rounded-[24px] p-4">
            <p className="text-f14 font-semibold">{sportOf(saved.sport).label} · {shortWhen(saved.state.t0)}</p>
            <p className="tnum mt-1 text-f40 font-semibold leading-none tracking-[-0.03em]">{clockStr(saved.state.active / 1000)}</p>
            {saved.state.dist > 10 && <p className="tnum mt-1 text-f14 text-grau">{de(saved.state.dist / 1000, 2)} km aufgezeichnet</p>}
          </div>
          <Press onClick={() => start(saved)} className="ink mt-4 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={18} /> Weiter trainieren</Press>
          <Press onClick={saveOld} disabled={busy} className="soft mt-2 flex h-[50px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Check size={18} /> So speichern</>}</Press>
          <Press onClick={verwirf} className="mt-1 flex h-[44px] w-full items-center justify-center rounded-full text-f14 font-semibold text-rot">Verwerfen</Press>
        </div>
      )}
      {phase === 'pick' && (
        <div className="px-5 pt-2">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Sportart">
            {zeigen.map((x) => (
              <Press key={x.id} scale={0.95} role="radio" aria-checked={sport === x.id} onClick={() => { if (sport !== x.id) { fx.tick(); setSport(x.id); } }}
                className={`flex h-[84px] flex-col items-center justify-center gap-1.5 rounded-[20px] text-f14 font-semibold ${sport === x.id ? 'ink' : 'card rim text-graphit'}`}><x.icon size={21} />{x.label}</Press>
            ))}
          </div>
          {!mehr && <button type="button" onClick={() => setMehr(true)} className="tap mt-2 flex h-[44px] w-full items-center justify-center gap-1 text-f14 font-medium text-grau">Andere Sportart <ChevronDown size={15} /></button>}
          <p className="mt-3 text-f14 leading-snug text-grau">{strecke ? 'Mit GPS: Strecke, Tempo und Zeit. Der Bildschirm bleibt an.' : 'Ohne GPS: Nur die Uhr läuft. Leg das Handy weg und trainier.'} Eine Einheit zählt ab 20 Minuten.</p>
          {stunden.fehlt && <p className="mt-3 rounded-[14px] bg-sand px-3 py-2 text-f12 text-gold">Das Datenbank-Update fehlt noch. Deine Zeit wird gespeichert, aber noch nicht belegt.</p>}
          <Press onClick={() => start()} className="ink mt-5 flex h-[58px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold"><Play size={19} /> Start</Press>
        </div>
      )}
      {phase === 'live' && s && (
        <div className="relative px-5 pt-1">
          {strecke && <FxBoundary><PaceHorizon pace={!bike && cur > 0.5 && 1000 / cur < 1200 ? 1000 / cur : 0} target={num0(profile.pace)} paused={paused} spm={!bike && secs > 20 ? liveSteps(s) / (secs / 60) : 0} /></FxBoundary>}
          <div className={strecke ? '' : 'pb-4 pt-14 text-center'}>
            <p className="tnum text-f40 font-semibold leading-none tracking-[-0.045em]" aria-live="off">{clockStr(secs)}</p>
            <p className={`mt-1.5 flex items-center gap-1.5 text-f12 text-grau ${strecke ? '' : 'justify-center'}`}>{paused ? <><Pause size={12} /> Pausiert</> : <><LiveDot size={6} /> Dauer</>}</p>
            {!strecke && <p className="serif mx-auto mt-6 max-w-[260px] text-f20 leading-snug text-graphit">{secs < 1200 ? `Noch ${Math.max(1, Math.ceil(20 - secs / 60))} Minuten, dann zählt sie.` : 'Diese Einheit zählt.'}</p>}
          </div>
          {tiles.length > 0 && (
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {tiles.map((x) => (
                <div key={x.k} className="card rim rounded-[22px] px-3.5 py-3">
                  <span className="block text-f12 text-grau">{x.k}</span>
                  <span className="tnum block text-f28 font-semibold leading-tight tracking-[-0.03em]">{x.k === 'Kilometer' ? <RollingNumber value={x.v} /> : x.v}{x.u && <span className="ml-1 text-f14 font-medium text-grau">{x.u}</span>}</span>
                </div>
              ))}
            </div>
          )}
          {gps === 'denied' && <p className="mt-3 rounded-[14px] bg-sand px-3 py-2 text-f12 text-gold">Ohne Standortfreigabe zählt nur die Zeit. Das reicht für eine belegte Einheit.</p>}
          {!stop && (
            <>
              <div className="mt-7 flex items-center justify-center gap-5">
                <Press scale={0.92} onClick={togglePause} aria-label={paused ? 'Weiter' : 'Pause'} className="soft flex h-[76px] w-[76px] items-center justify-center rounded-full">{paused ? <Play size={28} /> : <Pause size={28} />}</Press>
                <Press scale={0.92} onClick={() => setStop(true)} aria-label="Beenden" className="ink flex h-[76px] w-[76px] items-center justify-center rounded-full"><Square size={24} fill="currentColor" /></Press>
              </div>
              <p className="mt-2 text-center text-f12 text-grau">{paused ? 'Weiter' : 'Pause'} · Beenden</p>
            </>
          )}
          <AnimatePresence>
            {stop && (
              <motion.div key="stop" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.28, ease: EASE }} className="card rim mt-6 rounded-[26px] p-4">
                <p className="text-f16 font-semibold">Wie hart war es?</p>
                <div className="mt-3"><Anstrengung value={effort} onChange={setEffort} /></div>
                <Press onClick={finish} disabled={busy} className="ink mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-f16 font-semibold">{busy ? <Loader2 size={18} className="spin" /> : <><Check size={18} /> Speichern</>}</Press>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Press onClick={() => setStop(false)} className="soft flex h-[44px] items-center justify-center rounded-full text-f14 font-semibold">Weiter trainieren</Press>
                  <Press onClick={verwirf} className="flex h-[44px] items-center justify-center rounded-full text-f14 font-semibold text-rot">Verwerfen</Press>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      {phase === 'fertig' && ergebnis && (
        <div className="flex min-h-full flex-col px-5 pt-[14vh] text-center">
          <p className="tnum text-f40 font-bold leading-none tracking-[-0.04em]">{ergebnis.min || ergebnis.minuten} Minuten</p>
          <p className="mt-2 text-f16 text-grau">{ergebnis.act && sportOf(ergebnis.act.sport).label}{ergebnis.km >= 0.05 ? ` · ${de(ergebnis.km, 2)} km` : ''}</p>
          <div className="card rim mt-8 rounded-[24px] px-5 py-5">
            <p className="text-f16 font-semibold">{ergebnis.zaehlt ? `Diese Einheit zählt: ${STUFEN[ergebnis.gps ? 'gps_verified' : ergebnis.level] || STUFEN.timer_only}.` : 'Diese Einheit zählt nur für dich.'}</p>
            <p className="mt-1.5 text-f14 leading-snug text-grau">{ergebnis.zaehlt ? 'Der Server hat Anfang und Ende gestempelt. Niemand kann sie nachträglich ändern, auch du nicht.' : ergebnis.grund}</p>
          </div>
          <div className="mt-auto pt-8">
            <Press onClick={() => zu()} className="ink flex h-[56px] w-full items-center justify-center rounded-full text-f16 font-semibold">Fertig</Press>
            {ergebnis.km >= 0.05 && <button type="button" onClick={() => zu(true)} className="tap mt-1 h-[44px] w-full text-f14 font-medium text-grau">Auswertung ansehen</button>}
          </div>
        </div>
      )}
    </Sheet>
  );
}
