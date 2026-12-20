/**
 * The Living Genome inside the app: the hero sculpture and streak row on Home, the 4-4-4-4 breath
 * gate before a live session, and the forge card that drops a finished run into the torus.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { CloudRain, Play, Share, Snowflake, Sun } from 'lucide-react';
import { LivingGenomeCanvas, type LivingGenomeHandle } from './LivingGenomeCanvas';
import { genomeAudio, haptic } from './genomeAudio';
import { renderRelic, saveRelic } from './RelicExporter';
import { GenomeInspectSheet } from './GenomeInspectSheet';
import type { GenomeState } from './genomeTypes';
import { takeStart, useAvran } from '../../avran/bridge';
import { ui, useUI, stepScope, SCOPE_LABEL } from '../../avran/ui';
import { describeRung, meltInfo } from '../../avran/describe';
import { isNight } from '../../avran/telemetry';
import { clock, dayKey, days, km1, pace, WEEKDAYS_LONG, type Condition, type Run } from '../../avran/model';
import { onField, shockFrom } from '../avran-fx/Avran5DField';
import { useTabActive } from '../SpatialMotion.jsx';
import '../../avran/styles';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/* ------------------------------------------------------------------ hero -- */

export function HeroGenome({ active = true }: { active?: boolean }) {
  const { data, t, genome } = useAvran();
  const tabOn = useTabActive();
  const scope = useUI((s) => s.homeScope);
  const studio = useUI((s) => s.inspect || s.breath);
  const dna = useRef<LivingGenomeHandle>(null);
  const g = useMemo(() => genome(t, data, scope), [genome, t, data, scope]);

  /* shared light + page scroll become the sculpture's parallax */
  useEffect(() => onField((f) => dna.current?.setParallax(clamp(f.gx * 0.55, -1, 1), clamp(f.gy * 0.35 + f.scroll / 320, -1, 1))), []);
  /* the obsidian anchor seats with a ripple and a stone thud */
  useEffect(() => {
    const on = () => {
      dna.current?.ripple(0.9);
      genomeAudio.thud();
    };
    window.addEventListener('avran:rest', on);
    return () => window.removeEventListener('avran:rest', on);
  }, []);

  return (
    <div className="avh-dna-wrap">
      <LivingGenomeCanvas
        ref={dna}
        className="avh-dna"
        mode="hero"
        active={active && tabOn !== false && !studio}
        state={g}
        label={`Lauf-Genom: ${km1(t.weekKm)} von ${km1(t.weekGoal)} Kilometern in den letzten 7 Tagen. Tippen öffnet das Studio.`}
        onTap={() => {
          haptic(6);
          ui.set({ inspect: true });
        }}
        onScopeStep={(dir) => ui.set({ homeScope: stepScope(scope, dir) })}
        describeRung={(i) => describeRung(i, t, data)}
        meltInfo={() => meltInfo(t)}
      />
      {scope !== 'week' && (
        <button type="button" className="av-scope-tag" onClick={() => ui.set({ homeScope: 'week' })}>
          {SCOPE_LABEL[scope]} · zurück
        </button>
      )}
    </div>
  );
}

const dotText = (s: string, km: number) => (s === 'run' ? `${km1(km)} km gelaufen` : s === 'rest' ? 'Ruhetag gesichert' : s === 'open' ? 'heute noch offen' : s === 'future' ? 'kommt noch' : 'ohne Training');

/** "Streak · n Tage" with seven whisper-quiet day dots; holding a dot shows that day. */
export function StreakRow() {
  const { t } = useAvran();
  return (
    <div className="avh-streak">
      <span className="avh-streak-k" data-stat={`Serie: ${days(t.streak)} mit Training oder gesichertem Ruhetag`}>
        Streak · <b className="tnum">{days(t.streak)}</b>
      </span>
      <div className="av-dots avh-dots" role="img" aria-label={t.dots.map((d) => `${d.label} ${dotText(d.state, d.km)}`).join(', ')}>
        {t.dots.map((d) => (
          <span key={d.key} className="avh-dot" data-stat={`${d.label} · ${dotText(d.state, d.km)}`}>
            <i className={`av-dot is-${d.state} ${d.today ? 'is-today' : ''}`} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** True while the Zero-UI Zen relic is on: the goal is reached and the athlete chose Zen. */
export function useZen() {
  const { data, t } = useAvran();
  return data.prefs.zen && t.todayKm >= t.dayGoal && t.dayGoal > 0;
}

/* ----------------------------------------------------------- breath gate -- */

const PHASES = ['Einatmen', 'Halten', 'Ausatmen', 'Halten'] as const;

export function BreathGate() {
  const open = useUI((s) => s.breath);
  const { app, data, setPrefs, Sheet } = useAvran();
  const go = (other?: () => void) => {
    ui.set({ breath: false });
    genomeAudio.swell(false);
    const start = takeStart();
    const next = other ?? start;
    if (next) window.setTimeout(next, 380);
  };
  return (
    <Sheet
      open={open}
      onClose={() => {
        ui.set({ breath: false });
        takeStart();
        genomeAudio.swell(false);
      }}
      title="Bereit machen"
      subtitle="Box-Atmung · 4 · 4 · 4 · 4"
      size="auto"
    >
      {open && <Ritual sound={data.prefs.sound} onStart={() => go()} onLog={() => go(() => app.openWatch?.())} skipNext={!data.prefs.ritual} onSkipNext={(v) => setPrefs({ ritual: !v })} />}
    </Sheet>
  );
}

function Ritual({ sound, onStart, onLog, skipNext, onSkipNext }: { sound: boolean; onStart: () => void; onLog: () => void; skipNext: boolean; onSkipNext: (v: boolean) => void }) {
  const [sec, setSec] = useState(0);
  const orb = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    // continuous motion goes straight to the DOM, never through React state
    const paint = (now: number) => {
      const tt = (now - t0) / 1000;
      const cycle = tt % 16;
      const ph = Math.floor(cycle / 4);
      const inPhase = cycle - ph * 4;
      const k = ph === 0 ? inPhase / 4 : ph === 1 ? 1 : ph === 2 ? 1 - inPhase / 4 : 0;
      const ease = k * k * (3 - 2 * k);
      orb.current?.style.setProperty('transform', `scale(${(0.62 + 0.38 * ease).toFixed(4)})`);
      ring.current?.style.setProperty('stroke-dasharray', `${((cycle / 16) * 100).toFixed(2)} 100`);
      if (soundRef.current) genomeAudio.swell(true, ease);
      raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    const id = window.setInterval(() => setSec(Math.min(32, Math.floor((performance.now() - t0) / 1000))), 100);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(id);
      genomeAudio.swell(false);
    };
  }, []);
  const phase = Math.floor((sec % 16) / 4);
  useEffect(() => {
    haptic(phase % 2 ? 4 : 10);
  }, [phase]);
  const done = sec >= 32;
  useEffect(() => {
    if (done) onStart();
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="tr-ritual">
      <p className="tr-kicker">2 Runden · 32 s · dann startet dein Training</p>
      <div className="tr-orb-wrap" aria-hidden>
        <svg className="tr-ring" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="47" pathLength="100" />
          <circle ref={ring} cx="50" cy="50" r="47" pathLength="100" className="tr-ring-on" style={{ strokeDasharray: '0 100' }} />
        </svg>
        <div className="tr-orb" ref={orb} style={{ transform: 'scale(0.62)' }}>
          <i />
        </div>
      </div>
      <p className="tr-phase" aria-live="polite">
        {PHASES[phase]} <span className="tnum">{4 - (sec % 4)}</span>
      </p>
      <p className="tr-hint">Vier Sekunden ein, halten, aus, halten. Ruhiger Puls, klarer Kopf.</p>
      <div className="tr-actions">
        <button type="button" className="av-cta" onClick={onStart}>
          <Play size={15} fill="currentColor" strokeWidth={0} /> Direkt starten
        </button>
        <button type="button" className="tr-link" onClick={onLog}>
          Schon gelaufen? Lauf nachtragen
        </button>
        <label className="tr-check">
          <input type="checkbox" checked={skipNext} onChange={(e) => onSkipNext(e.target.checked)} /> Ritual künftig überspringen
        </label>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- forge -- */

const COND_LABEL: Record<Condition, string> = { normal: 'Trocken', rain: 'Regen', cold: 'Kälte' };

/**
 * The forge, at the top of the app's own post-run analysis: the fresh kilometres fall as glass
 * beads into the torus (state before → after), the grit of the run is named, rain/cold can be
 * tagged, and a 9:16 relic is one tap away.
 */
export function ForgeStage({ runId, open }: { runId: string; open: boolean }) {
  const forge = useUI((s) => s.forge);
  const { data, t, tel, genome, setCond, revier } = useAvran();
  const mine = !!forge && open && forge.runIds.includes(runId);
  const ids = useMemo(() => new Set(mine && forge ? forge.runIds : []), [mine, forge]);
  const fresh = useMemo(() => data.runs.filter((r) => ids.has(r.id)), [data.runs, ids]);
  const ready = mine && fresh.length > 0;
  const main: Run | null = fresh.length ? fresh[fresh.length - 1] : null;
  const before = useMemo(() => {
    if (!ready) return null;
    const d = { ...data, runs: data.runs.filter((r) => !ids.has(r.id)) };
    return genome(tel(d), d, 'week');
    // the state before the run is taken once, when the forge opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, forge]);
  const after = useMemo(() => genome(t, data, 'week'), [genome, t, data]);
  const dna = useRef<LivingGenomeHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<GenomeState | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const dropped = useRef(false);

  /* closing the analysis ends the forge (the sheet may unmount its body before it re-renders) */
  useEffect(() => {
    if (!open && forge && forge.runIds.includes(runId)) ui.set({ forge: null });
  }, [open, forge, runId]);
  useEffect(
    () => () => {
      const f = ui.get().forge;
      if (f && f.runIds.includes(runId)) ui.set({ forge: null });
    },
    [runId],
  );
  useEffect(() => {
    if (!mine) {
      dropped.current = false;
      setShown(null);
      setMsg('');
      return undefined;
    }
    if (!ready || dropped.current || !before) return undefined;
    setShown(before);
    const id = window.setTimeout(() => {
      dropped.current = true;
      const pr = !!main && t.prRuns.has(main.id);
      dna.current?.drop(after, forge!.km, {
        onDone: () => {
          setShown(after);
          if (after.dayKm >= after.dayGoal) genomeAudio.bloom();
          shockFrom(stage.current, pr ? 'champagne' : 'matcha');
        },
      });
    }, 650);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, ready, before]);
  /* later changes (a condition tag) show directly */
  useEffect(() => {
    if (dropped.current) setShown(after);
  }, [after]);

  if (!mine || !main) return null;
  const kind = t.prRuns.has(main.id) ? 'pr' : isNight(main) ? 'night' : main.cond !== 'normal' ? 'frost' : 'standard';
  const kindText = kind === 'pr' ? 'Rekord · Champagner-Mutation' : kind === 'night' ? 'Nachtlauf · Obsidian-Glas' : kind === 'frost' ? `${COND_LABEL[main.cond]} · Frost-Kristall` : 'Matcha-Kristall';
  const timed = main.sec > 0;

  const share = async () => {
    setBusy(true);
    setMsg('');
    const when = new Date(main.start);
    const b = await renderRelic({
      dna: dna.current?.snapshot(1000, 1000, 1.05) ?? null,
      weekLabel: `${WEEKDAYS_LONG[(when.getDay() + 6) % 7]}, ${when.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}`,
      range: `${km1(main.km)} km${timed ? ` · ${clock(main.sec)}` : ''}`,
      weekKm: km1(t.weekKm),
      weekTitle: '7 Tage',
      goalKm: km1(t.weekGoal),
      pace: timed ? pace(main.sec / main.km) : pace(t.avgPace),
      revier: revier ? `Reviere ${revier.held}` : 'Revier offen',
      streak: `Streak ${days(t.streak)}`,
      rank: `Index ${String(t.index).padStart(2, '0')} · ${t.rankLabel}`,
      note: kindText,
    });
    setBusy(false);
    if (!b) return setMsg('Das Bild konnte nicht erstellt werden.');
    const r = await saveRelic(b, `AVRAN-Lauf-${dayKey(main.start)}.png`);
    setMsg(r === 'shared' ? 'Geteilt.' : r === 'saved' ? 'Bild gesichert.' : r === 'declined' ? 'Nicht geteilt.' : 'Teilen ist hier nicht möglich.');
  };

  return (
    <section className="fg" aria-label="Lauf geschmiedet">
      <p className="fg-head">
        <span className="serif">Geschmiedet</span> · {km1(forge!.km)} km fallen in dein Genom
      </p>
      <div className="fg-stage" ref={stage}>
        {shown && (
          <LivingGenomeCanvas
            ref={dna}
            className="fg-dna"
            mode="studio"
            active={mine}
            state={shown}
            label={`Dein Genom nach dem Lauf: ${km1(t.weekKm)} von ${km1(t.weekGoal)} Kilometern in den letzten 7 Tagen.`}
            onTap={() => dna.current?.ripple(0.6)}
            describeRung={(i) => describeRung(i, t, data)}
            meltInfo={() => meltInfo(t)}
          />
        )}
      </div>
      <p className={`fg-kind is-${kind}`}>
        <i aria-hidden /> {kindText}
      </p>
      <div className="tr-chips fg-cond" role="radiogroup" aria-label="Bedingungen">
        {(['normal', 'rain', 'cold'] as Condition[]).map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={main.cond === c}
            className={main.cond === c ? 'is-on' : ''}
            onClick={() => {
              haptic(5);
              genomeAudio.tick(c === 'cold' ? 1.2 : c === 'rain' ? 0.9 : 1);
              setCond(main.id, c);
            }}
          >
            {c === 'normal' ? <Sun size={14} /> : c === 'rain' ? <CloudRain size={14} /> : <Snowflake size={14} />} {COND_LABEL[c]}
          </button>
        ))}
        <button type="button" className="fg-relic" onClick={share} disabled={busy}>
          <Share size={14} /> {busy ? 'Wird gedruckt …' : 'Relic · 9:16'}
        </button>
      </div>
      {msg && <p className="gs-note">{msg}</p>}
    </section>
  );
}

/** Every AVRAN sheet, mounted once next to the app's other sheets. */
export function AvranSheets() {
  return (
    <>
      <GenomeInspectSheet />
      <BreathGate />
    </>
  );
}
