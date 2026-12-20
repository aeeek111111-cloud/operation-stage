/**
 * Matches in glass, no swipe cards:
 *  <VibeVeil>      optional "Vibe First": a condensation veil over the first photo that you wipe
 *                  clear with your finger (only while the athlete switched Vibe First on)
 *  <ResonanceOrb>  hold it: your pace and theirs become one live Lissajous standing wave
 *  vibeFirst / setVibeFirst – the preference, on this device
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { genomeAudio, haptic } from '../genome/genomeAudio';
import '../../avran/styles';

const KEY = 'cadence.v2.avran.vibe';
const subs = new Set<() => void>();
const cleared = new Set<string>();
export const vibeFirst = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export function setVibeFirst(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* private mode */
  }
  subs.forEach((f) => f());
}
export const useVibeFirst = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    vibeFirst,
  );

export function VibeVeil({ id }: { id: string }) {
  const on = useVibeFirst();
  const [gone, setGone] = useState(() => cleared.has(id));
  const [wiping, setWiping] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const strokes = useRef(0);
  useEffect(() => setGone(cleared.has(id)), [id]);
  useEffect(() => {
    const c = cv.current;
    if (!on || gone || !c) return;
    const r = c.getBoundingClientRect();
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.max(2, Math.round(r.width * d));
    c.height = Math.max(2, Math.round(r.height * d));
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    g.scale(d, d);
    const grad = g.createLinearGradient(0, 0, 0, r.height);
    grad.addColorStop(0, 'rgba(246,248,245,.93)');
    grad.addColorStop(1, 'rgba(232,238,233,.9)');
    g.fillStyle = grad;
    g.fillRect(0, 0, r.width, r.height);
    // condensation: fine droplets, each with a highlight and a shadow edge
    let seed = 7;
    for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 520; i++) {
      const x = rnd() * r.width;
      const y = rnd() * r.height;
      const s = 0.6 + rnd() * rnd() * 4.2;
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath();
      g.arc(x, y, s, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(150,160,152,.18)';
      g.beginPath();
      g.arc(x + s * 0.35, y + s * 0.4, s * 0.7, 0, Math.PI * 2);
      g.fill();
    }
  }, [on, gone, id]);
  if (!on || gone) return null;
  const wipe = (x: number, y: number) => {
    const c = cv.current;
    const g = c?.getContext('2d', { willReadFrequently: true });
    if (!c || !g) return;
    g.save();
    g.globalCompositeOperation = 'destination-out';
    const br = g.createRadialGradient(x, y, 0, x, y, 34);
    br.addColorStop(0, 'rgba(0,0,0,1)');
    br.addColorStop(0.6, 'rgba(0,0,0,.85)');
    br.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = br;
    g.beginPath();
    g.arc(x, y, 34, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (++strokes.current % 14) return;
    // how much glass is clear already (coarse sample)
    const px = g.getImageData(0, 0, c.width, c.height).data;
    let clear = 0;
    let n = 0;
    for (let i = 3; i < px.length; i += 4 * 97) {
      n++;
      if (px[i] < 40) clear++;
    }
    if (clear / n > 0.42) {
      cleared.add(id);
      haptic([8, 30, 8]);
      genomeAudio.bloom();
      if (box.current) box.current.style.opacity = '0';
      window.setTimeout(() => setGone(true), 800);
    }
  };
  return (
    <div
      ref={box}
      className={`vv ${wiping ? 'is-wiping' : ''}`}
      role="button"
      aria-label="Vibe First: Wisch das beschlagene Glas frei, um das Foto zu sehen"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          cleared.add(id);
          setGone(true);
        }
      }}
      onPointerDown={(e) => {
        setWiping(true);
        const r = e.currentTarget.getBoundingClientRect();
        wipe(e.clientX - r.left, e.clientY - r.top);
      }}
      onPointerMove={(e) => {
        // touch: sideways wipes arrive here, vertical moves keep scrolling the page (pan-y)
        if (e.pointerType === 'mouse' && !e.buttons) return;
        const r = e.currentTarget.getBoundingClientRect();
        wipe(e.clientX - r.left, e.clientY - r.top);
      }}
    >
      <canvas ref={cv} aria-hidden />
      <span className="vv-hint">Wisch das Glas frei</span>
    </div>
  );
}

/** Hold to hear and see how two rhythms meet: frequencies from both paces, a Lissajous wave. */
export function ResonanceOrb({ mine, theirs, score, name }: { mine: number; theirs: number; score: number; name: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const raf = useRef(0);
  const a = 1000 / Math.max(150, mine || 330);
  const b = 1000 / Math.max(150, theirs || 330);
  const k = Math.min(a, b) / Math.max(a, b); // 1 = same rhythm
  useEffect(() => {
    const c = cv.current;
    const g = c?.getContext('2d');
    if (!c || !g) return undefined;
    const r = c.getBoundingClientRect();
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(r.width * d);
    c.height = Math.round(r.height * d);
    const W = c.width;
    const H = c.height;
    // frequency ratio as a small rational: same pace → 1:1 circle, else a knot
    const fa = 2;
    const fb = Math.max(1, Math.round(3 * (b / a) * 2) / 2);
    const t0 = performance.now();
    let lastTick = 0;
    const draw = (now: number) => {
      const t = (now - t0) / 1000;
      g.clearRect(0, 0, W, H);
      const amp = on ? 1 : 0.55;
      const phase = 0.9 + t * (on ? 1.4 : 0.25);
      g.lineWidth = 1.3 * d;
      for (let layer = 0; layer < 3; layer++) {
        g.strokeStyle = layer === 0 ? 'rgba(45,106,79,.85)' : layer === 1 ? 'rgba(104,185,132,.45)' : 'rgba(200,169,126,.4)';
        g.beginPath();
        for (let i = 0; i <= 240; i++) {
          const u = (i / 240) * Math.PI * 2;
          const x = Math.sin(fa * u + phase + layer * 0.12);
          const y = Math.sin(fb * u + layer * 0.08);
          const px = W / 2 + x * (W * 0.36) * amp;
          const py = H / 2 + y * (H * 0.36) * amp * (0.6 + 0.4 * k);
          if (i) g.lineTo(px, py);
          else g.moveTo(px, py);
        }
        g.stroke();
      }
      if (on && now - lastTick > 420) {
        lastTick = now;
        haptic(3);
        genomeAudio.tick(0.75 + k * 0.5);
      }
      raf.current = on ? requestAnimationFrame(draw) : 0;
    };
    raf.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf.current);
  }, [on, a, b, k]);
  return (
    <div className="ro">
      <div
        className={`ro-orb ${on ? 'is-on' : ''}`}
        role="button"
        tabIndex={0}
        aria-pressed={on}
        aria-label={`Resonanz mit ${name} halten`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setOn(true);
        }}
        onPointerUp={() => setOn(false)}
        onPointerCancel={() => setOn(false)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOn((v) => !v)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas ref={cv} aria-hidden />
      </div>
      <div className="ro-txt">
        <b>{on ? `${score} % im Gleichklang` : 'Rhythmus-Resonanz'}</b>
        <small>{on ? `Dein Takt und ${name}s Takt als eine stehende Welle` : 'Halten: eure Paces werden eine Welle'}</small>
      </div>
    </div>
  );
}
