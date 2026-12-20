/**
 * Deep-inspect studio: the genome large, scope control, the Leica week scrubber on the right
 * edge, real splits, and a discreet simulation dock whose changes never touch saved data.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Compass, Droplets, FlaskConical, Gem, Hand, Hexagon, Moon, RotateCcw, ScanSearch, Share, Snowflake, Sparkles, Volume2, VolumeX, Waves, Wind, Zap } from 'lucide-react';
import { LivingGenomeCanvas, getEngine, type LivingGenomeHandle } from './LivingGenomeCanvas';
import { genomeAudio, haptic } from './genomeAudio';
import { listenTilt } from './genomeGestures';
import { renderRelic, saveRelic } from './RelicExporter';
import { useAvran } from '../../avran/bridge';
import { ui, useUI, SCOPES, SCOPE_LABEL, stepScope } from '../../avran/ui';
import { isNight, type Telemetry } from '../../avran/telemetry';
import { addDays, dayKey, days, km1, newId, pace, startOfDay, WEEKDAYS, WEEKDAYS_LONG, type AvranData, type Run } from '../../avran/model';
import { describeRung, meltInfo } from '../../avran/describe';
import type { GenomeState, Scope } from './genomeTypes';

interface Sim {
  runs: Run[];
  pact: boolean;
  hyrox: boolean;
  seismic: boolean;
  fog: boolean;
  veil: boolean;
  wet: boolean;
  pacer: boolean;
  zen: boolean;
}
const NO_SIM: Sim = { runs: [], pact: false, hyrox: false, seismic: false, fog: false, veil: false, wet: false, pacer: false, zen: false };
const GRIT = ['night', 'cold', 'pr'] as const;

export function GenomeInspectSheet() {
  const open = useUI((s) => s.inspect);
  const { app, data, t, now, tel, genome, setPrefs: savePrefs, Sheet, pact, revier, actOf } = useAvran();
  const [scope, setScope] = useState<Scope>('week');
  const [tab, setTab] = useState<'werte' | 'sim' | 'story'>('werte');
  const [sim, setSim] = useState<Sim>(NO_SIM);
  const [scrub, setScrub] = useState<number | null>(null);
  const [sound, setSound] = useState(data.prefs.sound);
  const [tilt, setTilt] = useState<'off' | 'on' | 'pointer'>('off');
  const [grit, setGrit] = useState(0);
  const dna = useRef<LivingGenomeHandle>(null);
  const stopTilt = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (open) return;
    // leaving the studio discards every preview
    setSim(NO_SIM);
    setScrub(null);
    setTab('werte');
    stopTilt.current?.();
    stopTilt.current = null;
    setTilt('off');
  }, [open]);

  useEffect(() => {
    genomeAudio.setEnabled(sound);
  }, [sound]);

  const simulating = sim !== NO_SIM;
  const preview: AvranData = useMemo(() => (sim.runs.length ? { ...data, runs: [...data.runs, ...sim.runs] } : data), [data, sim.runs]);
  /* the "week" is the last 7 days ending today, like the app's Wochenziel */
  const week0 = addDays(startOfDay(now), -6);
  const scrubAt = scrub == null ? now : Math.min(now, week0 + scrub * 864e5);
  const tv = useMemo(() => {
    const d = scrub == null ? preview : { ...preview, runs: preview.runs.filter((r) => r.start <= scrubAt), rest: preview.rest };
    return tel(d, scrub == null ? now : Math.max(scrubAt, week0 + 1));
    // week0 follows now
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview, scrub, scrubAt, tel, now]);

  const state: GenomeState = useMemo(() => {
    const g = genome(tv, preview, scope);
    if (sim.pact) g.pact = { lead: pact && !pact.pending ? pact.mine - pact.theirs || 1 : tv.weekKm > 0 ? 1 : -1 };
    if (sim.hyrox) g.hyrox = true;
    if (sim.seismic) g.seismic = true;
    if (sim.fog) g.fog = 1;
    if (sim.veil) g.veil = 1;
    if (sim.wet) g.wet = 1;
    if (sim.pacer) g.pacer = true;
    if (sim.zen) {
      g.zen = true;
      g.dayKm = Math.max(g.dayKm, g.dayGoal);
    }
    return g;
  }, [tv, preview, scope, sim, genome, pact]);

  const addSimRun = (km: number, kind: 'standard' | (typeof GRIT)[number]) => {
    const start = kind === 'night' ? new Date(new Date(now).setHours(21, 10, 0, 0)).getTime() : now - 60_000;
    const pr = kind === 'pr';
    const run: Run = { id: newId('sim_'), start: Math.min(start, now), km, sec: km * (pr ? t.targetPace - 30 : t.targetPace + 8), cond: kind === 'cold' ? 'cold' : 'normal', zone: pr ? 4 : 2, source: 'manual' };
    const next = { ...preview, runs: [...preview.runs, run] };
    const nt = tel(next, now);
    dna.current?.drop(genome(nt, next, scope), km);
    setSim((s) => ({ ...s, runs: [...s.runs, run] }));
  };

  const toggle = (k: keyof Omit<Sim, 'runs'>) => {
    haptic(6);
    genomeAudio.tick(1);
    setSim((s) => ({ ...s, [k]: !s[k] }));
  };

  const prefs = data.prefs;
  const setPref = (patch: Partial<AvranData['prefs']>) => savePrefs(patch);

  return (
    <Sheet
      open={open}
      onClose={() => ui.set({ inspect: false })}
      label="Genom-Studio"
      title={
        <span className="gs-title">
          <span className="serif">Living Genome</span>
          {simulating && <span className="gs-preview">Vorschau</span>}
        </span>
      }
      subtitle={`Letzte 7 Tage · ${km1(state.weekKm)} von ${km1(state.weekGoal)} km${scrub != null ? ` · Stand ${WEEKDAYS_LONG[(new Date(week0 + Math.min(6, Math.floor(scrub)) * 864e5).getDay() + 6) % 7]}` : ''}`}
      left={
        <button
          className="gs-icon"
          aria-label={sound ? 'Ton aus' : 'Ton an'}
          onClick={() => {
            const v = !sound;
            setSound(v);
            genomeAudio.setEnabled(v);
            if (v) genomeAudio.tick(1);
            setPref({ sound: v });
          }}
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      }
      bodyClass="gs-body"
    >
      <div className="gs-stage">
        <LivingGenomeCanvas
          ref={dna}
          mode="studio"
          active={open}
          state={state}
          className="gs-dna"
          label={`Genom-Studio, ${SCOPE_LABEL[scope]}. Ziehen dreht, Doppeltippen öffnet die Lupe, Halten schmilzt das Glas.`}
          onTap={() => {
            dna.current?.ripple(0.6);
            genomeAudio.tick(0.9);
          }}
          onScopeStep={(dir) => setScope((s) => stepScope(s, dir))}
          describeRung={(i) => describeRung(i, tv, preview)}
          meltInfo={() => meltInfo(tv)}
        />
        <div className="gs-scope" role="tablist" aria-label="Maßstab">
          {SCOPES.map((s) => (
            <button key={s} role="tab" aria-selected={scope === s} className={scope === s ? 'is-on' : ''} onClick={() => setScope(s)}>
              {SCOPE_LABEL[s]}
            </button>
          ))}
        </div>
        <Scrubber value={scrub} onChange={setScrub} week0={week0} />
        <p className="gs-legend" aria-hidden>
          <span>
            <Hand size={12} /> Ziehen
          </span>
          <span>
            <ScanSearch size={12} /> Doppeltipp: Lupe
          </span>
          <span>
            <Sparkles size={12} /> Halten: Schmelzen
          </span>
        </p>
      </div>

      <div className="gs-panel">
        <div className="gs-tabs" role="tablist">
          {(
            [
              ['werte', 'Werte'],
              ['sim', 'Simulation'],
              ['story', 'Story'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
        </div>

        {tab === 'werte' && (
          <div className="gs-sec">
            <div className="gs-tiles">
              <Tile k="Heute" v={km1(tv.todayKm)} u={`/ ${km1(tv.dayGoal)} km`} />
              <Tile k="Woche" v={km1(tv.weekKm)} u={`/ ${km1(tv.weekGoal)} km`} />
              <Tile k="Ø-Pace · 14 Tage" v={pace(tv.avgPace)} u="/km" />
              <Tile k="Reviere" v={revier ? String(revier.held) : '–'} u={revier ? (revier.fading ? `${revier.fading} bedroht` : 'gehalten') : 'mit GPS-Lauf'} />
              <Tile k="Bereitschaft" v={tv.readiness != null ? `${tv.readiness} %` : '—'} u="geschätzt" />
              <Tile k="Streak" v={days(tv.streak)} u={`${tv.restTotal} ${tv.restTotal === 1 ? 'Ruhetag' : 'Ruhetage'}`} />
            </div>
            <h3 className="gs-h">Kristalle der letzten 7 Tage</h3>
            {tv.weekRuns.length ? (
              <ul className="gs-runs">
                {tv.weekRuns.map((r) => (
                  <li key={r.id}>
                    <i className={`gs-gem is-${tv.prRuns.has(r.id) ? 'pr' : isNight(r) ? 'night' : r.cond !== 'normal' ? 'frost' : 'standard'}`} aria-hidden />
                    <span>
                      <b>
                        {WEEKDAYS[(new Date(r.start).getDay() + 6) % 7]} · {km1(r.km)} km{r.sport && r.sport !== 'run' ? ` · ${SPORT[r.sport] ?? 'Training'}` : ''}
                      </b>
                      <small>
                        {r.sec > 0 ? `${pace(r.sec / r.km)} /km · ` : ''}
                        {r.cond === 'normal' ? 'trocken' : r.cond === 'rain' ? 'Regen' : 'Kälte'}
                        {r.via ? ` · ${VIA[r.via] ?? 'eingetragen'}` : ''}
                        {r.zone ? ` · Zone ${r.zone}` : ''}
                        {r.id.startsWith('sim_') ? ' · Vorschau' : ''}
                      </small>
                    </span>
                    {!r.id.startsWith('sim_') && actOf(r.id) && typeof app.openWorkout === 'function' && (
                      <button
                        type="button"
                        className="gs-icon"
                        aria-label="Training öffnen"
                        onClick={() => {
                          ui.set({ inspect: false });
                          const a = actOf(r.id);
                          window.setTimeout(() => app.openWorkout(a), 380);
                        }}
                      >
                        <ChevronRight size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="gs-empty">Noch kein Kristall. Jeder gelaufene Kilometer schließt eine Sprosse.</p>
            )}
            <h3 className="gs-h">Form</h3>
            <div className="gs-chips">
              <button className={prefs.form === 'helix' ? 'is-on' : ''} onClick={() => setPref({ form: 'helix' })}>
                <Waves size={14} /> Helix
              </button>
              <button className={prefs.form === 'hyrox' ? 'is-on' : ''} onClick={() => setPref({ form: 'hyrox' })}>
                <Hexagon size={14} /> Hyrox 8
              </button>
              <button className={prefs.pacer ? 'is-on' : ''} onClick={() => setPref({ pacer: !prefs.pacer })}>
                <Zap size={14} /> Schattenläufer
              </button>
              <button className={prefs.zen ? 'is-on' : ''} onClick={() => setPref({ zen: !prefs.zen })}>
                <Gem size={14} /> Zen bei 100 %
              </button>
              <button
                className={tilt === 'on' ? 'is-on' : ''}
                onClick={async () => {
                  if (stopTilt.current) {
                    stopTilt.current();
                    stopTilt.current = null;
                    setTilt('off');
                    return;
                  }
                  const stop = await listenTilt((x, y) => getEngine()?.setParallax(x, y));
                  if (stop) {
                    stopTilt.current = stop;
                    setTilt('on');
                  } else setTilt('pointer');
                }}
              >
                <Compass size={14} /> {tilt === 'on' ? 'Neigung an' : tilt === 'pointer' ? 'Neigung per Finger' : 'Neigung'}
              </button>
            </div>
            {tilt === 'pointer' && <p className="gs-note">Der Bewegungssensor ist hier gesperrt. Ziehen und Scrollen übernehmen die Neigung.</p>}
          </div>
        )}

        {tab === 'sim' && (
          <div className="gs-sec">
            <p className="gs-note">
              <FlaskConical size={13} /> Vorschau. Ändert nichts an deinen Daten und endet, wenn du das Studio schließt.
            </p>
            <div className="gs-dock">
              <button onClick={() => addSimRun(2.1, 'standard')}>
                <Droplets size={15} /> +2,1 km Drop
              </button>
              <button
                onClick={() => {
                  const k = GRIT[grit % 3];
                  setGrit((g) => g + 1);
                  addSimRun(1, k);
                }}
              >
                {GRIT[grit % 3] === 'night' ? <Moon size={15} /> : GRIT[grit % 3] === 'cold' ? <Snowflake size={15} /> : <Gem size={15} />} Grit-Sprosse · {GRIT[grit % 3] === 'night' ? 'Nacht' : GRIT[grit % 3] === 'cold' ? 'Kälte' : 'Rekord'}
              </button>
              <Sw on={sim.pact} label="Pact-Modus" onClick={() => toggle('pact')} />
              <Sw on={sim.hyrox} label="Hyrox 8-Prisma" onClick={() => toggle('hyrox')} />
              <Sw on={sim.seismic} label="Revier-Alarm" onClick={() => toggle('seismic')} />
              <Sw on={sim.fog} label="Entropie-Nebel" onClick={() => toggle('fog')} />
              <Sw on={sim.veil} label="Erholungs-Schleier" onClick={() => toggle('veil')} />
              <Sw on={sim.wet} label="Regen-Perlen" onClick={() => toggle('wet')} />
              <Sw on={sim.pacer} label="Schattenläufer" onClick={() => toggle('pacer')} />
              <Sw on={sim.zen} label="Zen 100 %" onClick={() => toggle('zen')} />
              <button onClick={() => setScope((s) => SCOPES[(SCOPES.indexOf(s) + 1) % 3])}>
                <Wind size={15} /> Maßstab · {SCOPE_LABEL[scope]}
              </button>
              <button
                onClick={() => {
                  const v = !sound;
                  setSound(v);
                  setPref({ sound: v });
                }}
              >
                {sound ? <Volume2 size={15} /> : <VolumeX size={15} />} Ton {sound ? 'an' : 'aus'}
              </button>
              <button onClick={() => setTab('story')}>
                <Share size={15} /> Relic-Export
              </button>
              <button
                onClick={() => {
                  setSim(NO_SIM);
                  setScrub(null);
                  dna.current?.ripple(0.5);
                }}
                disabled={!simulating}
              >
                <RotateCcw size={15} /> Zurücksetzen
              </button>
            </div>
          </div>
        )}

        {tab === 'story' && <Story tv={tv} revier={revier} getDna={() => dna.current?.snapshot(1000, 1000, 1.05) ?? null} />}
      </div>
    </Sheet>
  );
}

function Tile({ k, v, u }: { k: string; v: string; u: string }) {
  return (
    <div className="gs-tile">
      <span>{k}</span>
      <b className="tnum">{v}</b>
      <small>{u}</small>
    </div>
  );
}

function Sw({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button className={on ? 'is-on' : ''} aria-pressed={on} onClick={onClick}>
      <i className="gs-sw" aria-hidden /> {label}
    </button>
  );
}

/** Leica-style rail on the right edge: slide through the last seven days to replay their zips. */
function Scrubber({ value, onChange, week0 }: { value: number | null; onChange: (v: number | null) => void; week0: number }) {
  const rail = useRef<HTMLDivElement>(null);
  const last = useRef(-1);
  const now = new Date();
  const v = value ?? 6 + (now.getHours() + now.getMinutes() / 60) / 24;
  const label = (i: number) => WEEKDAYS[(new Date(week0 + i * 864e5).getDay() + 6) % 7];
  const long = (i: number) => WEEKDAYS_LONG[(new Date(week0 + i * 864e5).getDay() + 6) % 7];
  const set = (clientY: number) => {
    const r = rail.current!.getBoundingClientRect();
    const k = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
    const d = Math.min(6.999, k * 7);
    const step = Math.floor(d * 4);
    if (step !== last.current) {
      last.current = step;
      haptic(3);
      genomeAudio.tick(0.85 + (d / 7) * 0.4);
    }
    onChange(d);
  };
  return (
    <div className="gs-scrub">
      <div
        ref={rail}
        className="gs-rail"
        role="slider"
        aria-label="Letzte 7 Tage zurückspulen"
        aria-valuemin={0}
        aria-valuemax={7}
        aria-valuenow={Math.round(v * 10) / 10}
        aria-valuetext={long(Math.min(6, Math.floor(v)))}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') onChange(Math.min(6.999, Math.floor(v) + 1));
          if (e.key === 'ArrowUp') onChange(Math.max(0, Math.floor(v) - 1 + 0.999));
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          set(e.clientY);
        }}
        onPointerMove={(e) => e.buttons && set(e.clientY)}
      >
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="gs-tick" style={{ top: `${((i + 0.5) / 7) * 100}%` }}>
            {label(i)}
          </span>
        ))}
        <i className="gs-thumb" style={{ top: `${(v / 7) * 100}%` }} />
      </div>
      {value != null && (
        <button type="button" className="gs-now" onClick={() => onChange(null)}>
          Jetzt
        </button>
      )}
    </div>
  );
}

function Story({ tv, revier, getDna }: { tv: Telemetry; revier: { held: number; fading: number } | null; getDna: () => HTMLCanvasElement | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const ws = addDays(startOfDay(tv.now), -6);
  const fmt = (t: number) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  const make = async () => {
    setBusy(true);
    setMsg('');
    const b = await renderRelic({
      dna: getDna(),
      weekLabel: 'Letzte 7 Tage',
      range: `${fmt(ws)} – ${fmt(tv.now)}`,
      weekKm: km1(tv.weekKm),
      weekTitle: '7 Tage',
      goalKm: km1(tv.weekGoal),
      pace: pace(tv.avgPace),
      revier: revier ? `Reviere ${revier.held}` : 'Revier offen',
      streak: `Streak ${days(tv.streak)}`,
      rank: `Index ${String(tv.index).padStart(2, '0')} · ${tv.rankLabel}`,
      note: tv.weekKm >= tv.weekGoal ? 'Woche geschlossen. Revier gehalten.' : tv.weekKm > 0 ? 'Jeder Kilometer schließt eine Sprosse.' : 'Offenes Potenzial.',
    });
    setBusy(false);
    if (!b) return setMsg('Das Bild konnte nicht erstellt werden.');
    if (url) URL.revokeObjectURL(url);
    setBlob(b);
    setUrl(URL.createObjectURL(b));
  };
  return (
    <div className="gs-sec">
      <p className="gs-note">Story-Karte im Format 9:16 mit deinem aktuellen Genom.</p>
      <div className="gs-relic">{url ? <img src={url} alt="Story-Karte der letzten 7 Tage" /> : <div className="gs-relic-ph serif">AVRAN</div>}</div>
      <div className="gs-relic-actions">
        <button type="button" className="av-cta" onClick={make} disabled={busy}>
          {busy ? 'Wird gedruckt …' : url ? 'Neu erstellen' : 'Story-Karte erstellen'}
        </button>
        {blob && (
          <button
            type="button"
            className="gs-ghost"
            onClick={async () => {
              const r = await saveRelic(blob, `AVRAN-${dayKey(tv.now)}.png`);
              setMsg(r === 'shared' ? 'Geteilt.' : r === 'saved' ? 'Bild gesichert.' : r === 'declined' ? 'Nicht geteilt.' : 'Teilen ist hier nicht möglich.');
            }}
          >
            <Share size={15} /> Teilen oder sichern
          </button>
        )}
      </div>
      {msg && <p className="gs-note">{msg}</p>}
    </div>
  );
}

const SPORT: Record<string, string> = { trail: 'Trail', hike: 'Wandern', bike: 'Radfahren', swim: 'Schwimmen', row: 'Rudern', hybrid: 'Hyrox', strength: 'Kraft', climb: 'Bouldern', yoga: 'Yoga', martial: 'Kampfsport', football: 'Fußball', basketball: 'Basketball', volleyball: 'Volleyball', tennis: 'Tennis', walk: 'Gehen' };
const VIA: Record<string, string> = { gps: 'Live-GPS', gpx: 'GPX', health: 'Apple Health', healthkit: 'Apple Health', watch: 'Watch', manual: 'eingetragen' };
