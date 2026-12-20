/**
 * Procedural micro-foley. No audio files: oscillators and filtered noise only.
 * Muted until the athlete switches it on; the AudioContext is only created on a user gesture.
 */
type Ctx = AudioContext;

let ctx: Ctx | null = null;
let out: GainNode | null = null;
let noise: AudioBuffer | null = null;
let enabled = false;
let swell: { osc: OscillatorNode[]; gain: GainNode } | null = null;

function context(): Ctx | null {
  if (!enabled) return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch {
      return null;
    }
    out = ctx.createGain();
    out.gain.value = 0.22;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 9000;
    out.connect(lp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const ch = noise.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(c: Ctx, f: number, t: number, peak: number, attack: number, decay: number, type: OscillatorType = 'sine', glide?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + attack + decay * 0.8);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  o.connect(g).connect(out!);
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

function burst(c: Ctx, t: number, freq: number, q: number, peak: number, decay: number, type: BiquadFilterType = 'bandpass') {
  const s = c.createBufferSource();
  s.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  s.connect(f).connect(g).connect(out!);
  s.start(t);
  s.stop(t + decay + 0.02);
}

export const genomeAudio = {
  get enabled() {
    return enabled;
  },
  setEnabled(on: boolean) {
    enabled = on;
    if (on) context();
    else this.swell(false);
  },
  /** crisp crystal tick: a rung zips, the scrubber passes a day */
  tick(pitch = 1) {
    const c = context();
    if (!c) return;
    const t = c.currentTime + 0.005;
    tone(c, 3150 * pitch, t, 0.11, 0.002, 0.09);
    tone(c, 4720 * pitch, t, 0.05, 0.002, 0.05);
    burst(c, t, 7400, 9, 0.05, 0.03);
  },
  /** glass bead landing in the torus */
  drop(i = 0) {
    const c = context();
    if (!c) return;
    const t = c.currentTime + 0.005;
    const f = 1560 * Math.pow(1.0595, (i * 5) % 12);
    tone(c, f, t, 0.13, 0.003, 0.5);
    tone(c, f * 2.76, t, 0.04, 0.003, 0.22);
    burst(c, t, 2600, 4, 0.04, 0.06);
  },
  /** deep matte stone, when the obsidian anchor seats */
  thud() {
    const c = context();
    if (!c) return;
    const t = c.currentTime + 0.005;
    tone(c, 96, t, 0.5, 0.004, 0.42, 'sine', 54);
    tone(c, 190, t, 0.12, 0.003, 0.12, 'triangle', 120);
    burst(c, t, 340, 0.8, 0.22, 0.14, 'lowpass');
  },
  /** goal complete: two soft glass partials */
  bloom() {
    const c = context();
    if (!c) return;
    const t = c.currentTime + 0.01;
    [523.25, 783.99, 1046.5].forEach((f, i) => tone(c, f, t + i * 0.07, 0.07, 0.02, 1.4));
  },
  /** warm low harmonic swell under the breathing ritual; scale 0…1 follows the breath */
  swell(on: boolean, scale = 0) {
    const c = enabled ? context() : null;
    if (!on || !c) {
      if (swell && ctx) {
        swell.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
        const s = swell;
        setTimeout(() => s.osc.forEach((o) => o.stop()), 900);
      }
      swell = null;
      return;
    }
    if (!swell) {
      const gain = c.createGain();
      gain.gain.value = 0.0001;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      gain.connect(lp).connect(out!);
      const osc = [110, 165, 220.5].map((f) => {
        const o = c.createOscillator();
        o.type = f === 110 ? 'sine' : 'triangle';
        o.frequency.value = f;
        o.connect(gain);
        o.start();
        return o;
      });
      swell = { osc, gain };
    }
    swell.gain.gain.setTargetAtTime(0.012 + scale * 0.06, c.currentTime, 0.4);
  },
  /** the athlete's own 3-note glass chord, deterministic from a seed */
  chord(seed = 1) {
    const c = context();
    if (!c) return;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    let h = Math.abs(Math.floor(seed)) || 1;
    const pick = () => {
      h = (h * 16807) % 2147483647;
      return scale[h % scale.length];
    };
    const root = 392 * Math.pow(2, (h % 5) / 12);
    const t = c.currentTime + 0.01;
    [0, pick(), pick() + 12].forEach((st, i) => {
      const f = root * Math.pow(2, st / 12);
      tone(c, f, t + i * 0.11, 0.075, 0.012, 1.6);
      tone(c, f * 2.756, t + i * 0.11, 0.018, 0.004, 0.5);
    });
  },
  /** glass token snapping in two */
  crack() {
    const c = context();
    if (!c) return;
    const t = c.currentTime + 0.005;
    burst(c, t, 6200, 6, 0.16, 0.05);
    tone(c, 2900, t, 0.08, 0.002, 0.16, 'triangle', 1900);
    tone(c, 4100, t + 0.02, 0.05, 0.002, 0.12);
  },
  /** perforated glass ticket tearing off */
  tear() {
    const c = context();
    if (!c) return;
    const t = c.currentTime + 0.005;
    for (let i = 0; i < 9; i++) burst(c, t + i * 0.028, 3800 + i * 120, 5, 0.06, 0.018);
  },
  dispose() {
    this.swell(false);
    ctx?.close().catch(() => {});
    ctx = null;
    out = null;
    noise = null;
  },
};

/** Light haptics where the platform allows; silent elsewhere. */
export function haptic(pattern: number | number[] = 8) {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern);
  } catch {
    /* not available inside this frame */
  }
}
