/**
 * AVRAN Living Genome – React host.
 *
 * One engine (one WebGL context) serves the whole app. Whoever is active owns the canvas; the
 * previous owner keeps a still frame, so the Home card never shows a hole while the studio sheet
 * is open. React never re-renders per frame: state goes to the engine as plain data.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react';
import { GenomeEngine, type DropHooks } from './genomeEngine';
import { attachGestures } from './genomeGestures';
import { genomeAudio, haptic } from './genomeAudio';
import { drawFallback } from './genomeFallback';
import type { GenomeState } from './genomeTypes';

/* ------------------------------------------------------------ shared engine -- */

let pool: { engine: GenomeEngine; users: number; timer: number } | null = null;

export const getEngine = () => pool?.engine ?? null;

function acquire() {
  if (!pool) pool = { engine: new GenomeEngine(), users: 0, timer: 0 };
  clearTimeout(pool.timer);
  pool.users++;
  return pool.engine;
}

function release() {
  const p = pool;
  if (!p) return;
  p.users--;
  if (p.users > 0) return;
  // a short grace period: a tab switch or a re-mount must not rebuild the shaders
  p.timer = window.setTimeout(() => {
    if (p.users > 0) return;
    p.engine.dispose();
    genomeAudio.dispose();
    if (pool === p) pool = null;
  }, 2500);
}

interface Owner {
  host: HTMLElement;
  mode: 'hero' | 'studio';
  state: () => GenomeState;
  freeze: () => void;
  thaw: () => void;
}
const owners: Owner[] = [];

function take(o: Owner) {
  const e = getEngine();
  if (!e) return;
  const top = owners[owners.length - 1];
  if (top === o) return;
  if (top) top.freeze();
  const i = owners.indexOf(o);
  if (i >= 0) owners.splice(i, 1);
  owners.push(o);
  e.attach(o.host, o.mode);
  e.setState(o.state());
  o.thaw();
}

function give(o: Owner) {
  const e = getEngine();
  const i = owners.indexOf(o);
  if (i < 0) return;
  const wasTop = i === owners.length - 1;
  owners.splice(i, 1);
  if (!e || !wasTop) return;
  e.detach(o.host);
  const next = owners[owners.length - 1];
  if (next) {
    e.attach(next.host, next.mode);
    e.setState(next.state());
    next.thaw();
  }
}

/* --------------------------------------------------------------- component -- */

export interface LoupeInfo {
  title: string;
  lines: string[];
}

export interface LivingGenomeHandle {
  drop(next: GenomeState, km: number, hooks?: DropHooks): void;
  snapshot(w: number, h: number, zoom?: number): HTMLCanvasElement | null;
  ripple(amp?: number): void;
  nudge(x: number, y: number): void;
  /** page-scroll parallax, applied while this canvas owns the engine */
  setParallax(x: number, y: number): void;
}

interface Props {
  state: GenomeState;
  mode: 'hero' | 'studio';
  active: boolean;
  label: string;
  className?: string;
  style?: CSSProperties;
  onTap?: () => void;
  onScopeStep?: (dir: 1 | -1) => void;
  describeRung?: (i: number) => LoupeInfo;
  meltInfo?: () => LoupeInfo;
  /** 0…1 page scroll, used as parallax where there is no gyroscope */
  parallax?: { x: number; y: number };
}

export const LivingGenomeCanvas = forwardRef<LivingGenomeHandle, Props>(function LivingGenomeCanvas(p, ref) {
  const host = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const loupeCv = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(p.state);
  stateRef.current = p.state;
  const props = useRef(p);
  props.current = p;
  const [engine, setEngine] = useState<GenomeEngine | null>(null);
  const [frozen, setFrozen] = useState(false);
  const [loupe, setLoupe] = useState<{ i: number; x: number; y: number; info: LoupeInfo } | null>(null);
  const [melt, setMelt] = useState<{ x: number; y: number; info: LoupeInfo } | null>(null);
  const ownerRef = useRef<Owner | null>(null);
  const par = useRef({ x: 0, y: 0 });
  const owns = () => props.current.active && owners[owners.length - 1] === ownerRef.current;

  /* engine lifetime */
  useEffect(() => {
    const e = acquire();
    setEngine(e);
    return () => release();
  }, []);

  /* ownership of the canvas */
  useEffect(() => {
    if (!engine || !host.current) return;
    const o: Owner = {
      host: host.current,
      mode: p.mode,
      state: () => stateRef.current,
      freeze: () => {
        const c = still.current;
        const h = host.current;
        if (c && h && engine.supported) {
          const d = Math.min(2, window.devicePixelRatio || 1);
          const snap = engine.snapshot(Math.round(h.clientWidth * d), Math.round(h.clientHeight * d));
          c.width = snap.width;
          c.height = snap.height;
          c.getContext('2d')?.drawImage(snap, 0, 0);
        }
        setFrozen(true);
      },
      thaw: () => setFrozen(false),
    };
    ownerRef.current = o;
    if (p.active) take(o);
    return () => {
      give(o);
      ownerRef.current = null;
    };
  }, [engine, p.active, p.mode]);

  /* run the loop only while this host owns the canvas and it is on screen */
  useEffect(() => {
    if (!engine || !p.active || !host.current) return;
    let visible = true;
    const sync = () => {
      if (visible && !document.hidden && owners[owners.length - 1] === ownerRef.current) engine.start();
      else engine.stop();
    };
    const io = new IntersectionObserver((en) => {
      visible = en.some((x) => x.isIntersecting);
      sync();
    });
    io.observe(host.current);
    document.addEventListener('visibilitychange', sync);
    sync();
    const t = window.setTimeout(() => engine.prewarm(), 1600);
    return () => {
      clearTimeout(t);
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      if (owners[owners.length - 1] === ownerRef.current || !owners.length) engine.stop();
    };
  }, [engine, p.active]);

  /* state */
  useEffect(() => {
    if (engine && p.active && owners[owners.length - 1] === ownerRef.current) engine.setState(p.state);
  }, [engine, p.active, p.state]);

  useEffect(() => {
    if (!engine || !p.active) return;
    if (p.parallax) par.current = p.parallax;
    engine.setParallax(par.current.x, par.current.y);
  }, [engine, p.active, p.parallax?.x, p.parallax?.y]);

  /* gestures */
  useEffect(() => {
    const el = host.current;
    if (!engine || !el || !p.active) return;
    if (!engine.supported) {
      el.addEventListener('click', () => props.current.onTap?.());
      return;
    }
    engine.onThud = () => {
      genomeAudio.thud();
      haptic([18, 40, 10]);
    };
    return attachGestures(
      el,
      {
        tap: () => props.current.onTap?.(),
        doubleTap: (x, y) => {
          const i = engine.pickRung(x, y);
          if (i < 0 || !props.current.describeRung) return;
          haptic(10);
          genomeAudio.tick(1.2);
          setLoupe({ i, x, y, info: props.current.describeRung(i) });
        },
        holdStart: (x, y) => {
          haptic([6, 30, 6]);
          engine.melt({ x, y });
          setMelt({ x, y, info: props.current.meltInfo?.() ?? { title: '', lines: [] } });
        },
        holdMove: (x, y) => {
          engine.melt({ x, y });
          setMelt((m) => (m ? { ...m, x, y } : m));
        },
        holdEnd: () => {
          engine.melt(null);
          setMelt(null);
        },
        grab: () => {
          setLoupe(null);
          engine.grab();
        },
        drag: (dx, dy, dt) => engine.dragBy(dx, dy, dt),
        release: () => engine.release(),
        pinch: (dir) => props.current.onScopeStep?.(dir),
        hover: (x, y) => engine.setParallax(x * 0.7, y * 0.7),
      },
      p.mode,
    );
  }, [engine, p.active, p.mode]);

  /* the watchmaker loupe copies a magnified frame after every render */
  useEffect(() => {
    if (!engine || !loupe) return;
    const cv = loupeCv.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = Math.round(cv.clientWidth * d);
    const pos = { x: 0, y: 0 };
    let n = 0;
    engine.onFrame = () => {
      if (n++ % 2) return; // every other frame is plenty for a lens
      engine.loupe(ctx, loupe.i, cv.width, p.mode === 'hero' ? 3.4 : 2.8);
      engine.rungScreen(loupe.i, pos);
      cv.parentElement?.style.setProperty('--lx', `${pos.x}px`);
      cv.parentElement?.style.setProperty('--ly', `${pos.y}px`);
    };
    const close = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.gn-loupe')) setLoupe(null);
    };
    const t = setTimeout(() => window.addEventListener('pointerdown', close, true), 50);
    return () => {
      clearTimeout(t);
      engine.onFrame = null;
      window.removeEventListener('pointerdown', close, true);
    };
  }, [engine, loupe, p.mode]);

  /* fallback for devices without WebGL2 */
  useEffect(() => {
    if (!engine || engine.supported || !host.current) return;
    const c = document.createElement('canvas');
    c.style.cssText = 'width:100%;height:100%;display:block';
    host.current.appendChild(c);
    let raf = 0;
    const t0 = performance.now();
    const draw = () => {
      const d = Math.min(2, window.devicePixelRatio || 1);
      const w = host.current?.clientWidth ?? 0;
      const h = host.current?.clientHeight ?? 0;
      if (c.width !== Math.round(w * d)) {
        c.width = Math.round(w * d);
        c.height = Math.round(h * d);
      }
      const ctx = c.getContext('2d');
      if (ctx) drawFallback(ctx, c.width, c.height, stateRef.current, (performance.now() - t0) / 1000);
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      c.remove();
    };
  }, [engine]);

  useImperativeHandle(
    ref,
    () => ({
      drop: (next, km, hooks) => {
        const e = getEngine();
        if (!e) return hooks?.onDone?.();
        e.drop(next, km, {
          onLand: (i, n) => {
            genomeAudio.drop(i);
            haptic(i === n - 1 ? [10, 30, 14] : 6);
            hooks?.onLand?.(i, n);
          },
          onDone: hooks?.onDone,
        });
      },
      snapshot: (w, h, zoom) => getEngine()?.snapshot(w, h, zoom) ?? null,
      ripple: (a) => getEngine()?.ripple(a),
      nudge: (x, y) => getEngine()?.nudge(x, y),
      setParallax: (x, y) => {
        par.current = { x, y };
        if (owns()) getEngine()?.setParallax(x, y);
      },
    }),
    [],
  );

  const key = (e: React.KeyboardEvent) => {
    const k = 0.07;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      p.onTap?.();
    } else if (e.key === 'ArrowLeft') engine?.nudge(0, -k);
    else if (e.key === 'ArrowRight') engine?.nudge(0, k);
    else if (e.key === 'ArrowUp') engine?.nudge(-k, 0);
    else if (e.key === 'ArrowDown') engine?.nudge(k, 0);
  };

  return (
    <div className={`gn-host ${p.className ?? ''}`} style={p.style}>
      <div ref={host} className="gn-stage" role="img" aria-label={p.label} tabIndex={0} onKeyDown={key} />
      <canvas ref={still} className="gn-still" aria-hidden style={{ opacity: frozen ? 1 : 0 }} />
      {melt && (
        <div className="gn-melt" style={{ left: melt.x, top: melt.y }} aria-live="polite">
          <span className="gn-melt-k">{melt.info.title}</span>
          {melt.info.lines.map((l) => (
            <span key={l} className="gn-melt-v">
              {l}
            </span>
          ))}
        </div>
      )}
      {loupe && (
        <div className="gn-loupe" style={{ ['--lx' as string]: `${loupe.x}px`, ['--ly' as string]: `${loupe.y}px` }} role="dialog" aria-label={loupe.info.title}>
          <div className="gn-loupe-glass">
            <canvas ref={loupeCv} />
            <svg className="gn-loupe-scale" viewBox="0 0 100 100" aria-hidden>
              {Array.from({ length: 60 }, (_, i) => {
                const a = (i / 60) * Math.PI * 2;
                const r0 = i % 5 ? 46.5 : 44.5;
                return <line key={i} x1={50 + Math.cos(a) * r0} y1={50 + Math.sin(a) * r0} x2={50 + Math.cos(a) * 48.6} y2={50 + Math.sin(a) * 48.6} />;
              })}
            </svg>
          </div>
          <div className="gn-loupe-cap">
            <b>{loupe.info.title}</b>
            {loupe.info.lines.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
