/**
 * Chat & Pact in glass:
 *  <PactLevel>  pinned gravity spirit-level: the liquid pools toward whoever leads, the air bubble
 *               drifts to the trailing side, an espresso swirl turns in it when coffee is at stake,
 *               and a presence ripple rises from the partner's end while they type.
 *  <Kintsugi>   a settled stake shows fine gold cracks until it is marked "Eingelöst" (this device).
 */
import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { haptic } from '../genome/genomeAudio';
import { shockFrom } from '../avran-fx/Avran5DField';
import { genomeAudio } from '../genome/genomeAudio';
import '../../avran/styles';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const de = (v: number, type: string) =>
  type === 'km' ? `${v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km` : type === 'steps' ? `${Math.round(v / 1000)}K` : `${Math.round(v)} ${Math.round(v) === 1 ? 'Session' : 'Sessions'}`;

export function PactLevel({ vs, stake, mine, theirs, target, type, pending, typing }: { vs: string; stake: string; mine: number; theirs: number; target: number; type: string; pending: boolean; typing: boolean }) {
  const tube = useRef<HTMLDivElement>(null);
  const lead = clamp((mine - theirs) / Math.max(1, target || Math.max(mine, theirs, 1)), -1, 1);
  /* a damped slosh toward the new tilt, written straight to the DOM */
  const st = useRef({ a: 0, v: 0, raf: 0 });
  useEffect(() => {
    const el = tube.current;
    if (!el) return undefined;
    const s = st.current;
    const to = pending ? 0 : lead;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      s.v += (-60 * (s.a - to) - 7 * s.v) * dt;
      s.a += s.v * dt;
      el.style.setProperty('--tilt', s.a.toFixed(4));
      if (Math.abs(s.v) > 0.0005 || Math.abs(s.a - to) > 0.0005) s.raf = requestAnimationFrame(step);
      else s.raf = 0;
    };
    cancelAnimationFrame(s.raf);
    s.raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(s.raf);
  }, [lead, pending]);
  const coffee = /kaffee|espresso|coffee|cappuccino|latte/i.test(stake);
  const who = pending ? 'wartet auf Gegenzeichnung' : Math.abs(mine - theirs) < 1e-6 ? 'Gleichstand' : mine > theirs ? 'Du führst' : `${vs} führt`;
  return (
    <section className="pl" aria-label={`Pact: Du gegen ${vs}, Einsatz ${stake}. ${who}.`}>
      <div className="pl-head">
        <span className="serif">
          Du vs. {vs}
          {stake ? ` · ${stake}` : ''}
        </span>
        <small>{who}</small>
      </div>
      <div
        ref={tube}
        className={`pl-tube ${coffee ? 'is-coffee' : ''} ${typing ? 'is-typing' : ''}`}
        onClick={(e) => {
          haptic(5);
          genomeAudio.tick(0.9);
          st.current.v += 1.6 * (Math.random() > 0.5 ? 1 : -1);
          if (!st.current.raf) {
            const el = e.currentTarget;
            let last = performance.now();
            const s = st.current;
            const to = pending ? 0 : lead;
            const step = (now: number) => {
              const dt = Math.min(0.05, (now - last) / 1000);
              last = now;
              s.v += (-60 * (s.a - to) - 7 * s.v) * dt;
              s.a += s.v * dt;
              el.style.setProperty('--tilt', s.a.toFixed(4));
              s.raf = Math.abs(s.v) > 0.0005 || Math.abs(s.a - to) > 0.0005 ? requestAnimationFrame(step) : 0;
            };
            s.raf = requestAnimationFrame(step);
          }
        }}
      >
        <div className="pl-glass">
          <div className="pl-liquid">
            {coffee && <i className="pl-swirl" aria-hidden />}
          </div>
          <i className="pl-bubble" aria-hidden />
          <i className="pl-mark" aria-hidden />
        </div>
        {typing && (
          <span className="pl-ripple" aria-hidden>
            <i />
            <i />
          </span>
        )}
      </div>
      <div className="pl-foot tnum">
        <span>Du · {de(mine, type)}</span>
        <span>{target ? `Ziel ${de(target, type)}` : ''}</span>
        <span>
          {vs} · {de(theirs, type)}
        </span>
      </div>
    </section>
  );
}

const KEY = (uid: string | null | undefined) => `cadence.v2.avran.redeemed.${uid || 'local'}`;
const readSet = (uid: string | null | undefined) => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(uid)) || '[]');
    return new Set<string>(Array.isArray(v) ? v.map(String) : []);
  } catch {
    return new Set<string>();
  }
};

/** Gold cracks over a settled stake until someone taps "Eingelöst" (kept on this device). */
export function Kintsugi({ uid, id }: { uid: string | null | undefined; id: string }) {
  const [done, setDone] = useState(() => readSet(uid).has(id));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => setDone(readSet(uid).has(id)), [uid, id]);
  return (
    <div ref={ref} className={`kg ${done ? 'is-done' : ''}`}>
      <svg className="kg-cracks" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden>
        <path d="M8 60 L52 44 L70 52 L118 30 L134 38 L176 18 L198 26 L240 12 L292 20" />
        <path d="M118 30 L126 8" />
        <path d="M198 26 L214 58 L246 66" />
        <path d="M52 44 L46 74" />
      </svg>
      <button
        type="button"
        className="kg-btn"
        aria-pressed={done}
        onClick={() => {
          const s = readSet(uid);
          if (done) s.delete(id);
          else s.add(id);
          try {
            localStorage.setItem(KEY(uid), JSON.stringify([...s].slice(-200)));
          } catch {
            /* private mode */
          }
          setDone(!done);
          if (!done) {
            haptic([10, 30, 10]);
            genomeAudio.bloom();
            shockFrom(ref.current, 'champagne');
          }
        }}
      >
        {done ? (
          <>
            <Check size={14} /> Eingelöst
          </>
        ) : (
          'Einsatz eingelöst?'
        )}
      </button>
    </div>
  );
}
