/* Töne und Haptik */
import { IS_NATIVE } from './basis.jsx';

export const capPlugins = {};
export function capPlugin(name) {
  if (!IS_NATIVE) return null;
  if (capPlugins[name]) return capPlugins[name];
  try {
    const Cap = window.Capacitor;
    const p = (Cap.Plugins && Cap.Plugins[name]) || (typeof Cap.registerPlugin === 'function' ? Cap.registerPlugin(name) : null);
    if (p) capPlugins[name] = p;
    return p || null;
  } catch { return null; }
}
/** Native Haptik (Capacitor Haptics): 'light' | 'medium' | 'success'. Im Web → false, der Aufrufer nutzt seinen Fallback. */
export function triggerHaptic(type = 'light') {
  const H = capPlugin('Haptics'); if (!H) return false;
  try {
    const r = type === 'success' ? H.notification({ type: 'SUCCESS' }) : type === 'error' ? H.notification({ type: 'ERROR' }) : H.impact({ style: type === 'medium' ? 'MEDIUM' : 'LIGHT' });
    if (r && typeof r.catch === 'function') r.catch(() => {});
    return true;
  } catch { return false; }
}

/* ────────────────────────────────────────────────────────────────────────────
   7 · SOUND & HAPTIK — genau vier Signature-Sounds, Web Audio API
   Master ≤ 0,08 · nur Sinus & warmes Dreieck · 15 ms Attack · organisches Ausklingen
   ──────────────────────────────────────────────────────────────────────────── */
export const SoundEngine = (() => {
  let ctx = null, master = null, enabled = true;
  const ensure = () => {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    if (!ctx) {
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return null; }
      master = ctx.createGain(); master.gain.value = 0.07;
      const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 7000; tone.Q.value = 0.4;
      master.connect(tone); tone.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  const voice = (c, { f, t, type = 'sine', peak = 0.5, attack = 0.015, decay = 0.6, glide }) => {
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + attack + decay * 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + attack + decay + 0.05);
  };
  const play = (fn) => { if (!enabled) return; const c = ensure(); if (!c) return; try { fn(c, c.currentTime + 0.012); } catch { /* still */ } };
  return {
    setEnabled(v) { enabled = !!v; },
    /** Beim ersten Tap: AudioContext erzeugen/fortsetzen (Autoplay-Regeln, iOS). */
    unlock() {
      const c = ensure(); if (!c) return;
      try { const b = c.createBuffer(1, 1, 22050); const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch { /* ignore */ }
    },
    get running() { return !!ctx && ctx.state === 'running'; },
    /** 1 · Warmer, luftiger Glas-/Marimba-Akkord beim Einblenden der Wortmarke (~900 ms) */
    introChime() {
      play((c, t) => {
        [329.63, 415.3, 493.88, 622.25, 739.99].forEach((f, i) => {
          const tt = t + i * 0.045;
          voice(c, { f, t: tt, peak: 0.15, decay: 0.95 });
          voice(c, { f: f * 2, t: tt, type: 'triangle', peak: 0.03, decay: 0.42 });
          voice(c, { f: f * 4, t: tt, peak: 0.016, decay: 0.2 });
        });
      });
    },
    /** 2 · Ultraleises, gedämpftes „Tock“ wie die Digital Crown (Tabs & Modus-Switch) */
    crownTick() { play((c, t) => { voice(c, { f: 196, t, type: 'triangle', peak: 0.26, attack: 0.006, decay: 0.018, glide: 150 }); }); },
    /** 3 · Kristallklarer 2-Noten-Aufwärts-Chime (Watch verbunden, Session bestätigt) */
    watchSync() {
      play((c, t) => {
        [[987.77, 0], [1318.51, 0.11]].forEach(([f, d]) => { voice(c, { f, t: t + d, peak: 0.19, decay: 0.6 }); voice(c, { f: f * 2, t: t + d, peak: 0.025, decay: 0.24 }); });
      });
    },
    /** 4 · Weicher Doppel-Impuls (Herzschlag) mit hauchzartem Schimmer-Oberton („Gleicher Rhythmus.“) */
    matchPulse() {
      play((c, t) => {
        [[0, 0.5], [0.27, 0.36]].forEach(([d, p]) => voice(c, { f: 120, t: t + d, peak: p, decay: 0.22, glide: 84 }));
        voice(c, { f: 2637, t: t + 0.2, peak: 0.03, attack: 0.08, decay: 1.1 });
        voice(c, { f: 2641.5, t: t + 0.22, peak: 0.026, attack: 0.09, decay: 1.0 });
      });
    },
    /** 5 · Stufen-Aufstieg: kurzer Sub-Boom + metallischer Klick */
    impact() {
      play((c, t) => {
        voice(c, { f: 62, t, peak: 0.85, attack: 0.008, decay: 0.55, glide: 38 });
        voice(c, { f: 124, t, type: 'triangle', peak: 0.16, attack: 0.006, decay: 0.22, glide: 74 });
        voice(c, { f: 3520, t: t + 0.012, type: 'triangle', peak: 0.05, attack: 0.002, decay: 0.05 });
        voice(c, { f: 5274, t: t + 0.02, peak: 0.028, attack: 0.002, decay: 0.09 });
      });
    },
  };
})();
/* Haptik: Android über navigator.vibrate, iOS 18+ über einen versteckten System-Switch */
export const Haptics = (() => {
  let enabled = true; let label = null;
  const ios = () => {
    try {
      if (!label) {
        label = document.createElement('label'); label.setAttribute('aria-hidden', 'true'); label.style.display = 'none';
        const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); label.appendChild(i); document.head.appendChild(label);
      }
      label.click();
    } catch { /* ignore */ }
  };
  const buzz = (p, kind = 'light') => { if (!enabled) return; if (triggerHaptic(kind)) return; if (typeof navigator !== 'undefined' && navigator.vibrate) { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; /* ohne erste Nutzer-Geste blockt der Browser */ try { navigator.vibrate(p); } catch { /* ignore */ } } else ios(); };
  const vib = (p) => { if (typeof navigator === 'undefined' || !navigator.vibrate) return false; if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return true; try { navigator.vibrate(p); } catch { /* ignore */ } return true; };
  return {
    setEnabled(v) { enabled = !!v; }, tap: (kind) => buzz(8, kind || 'light'), pulse: () => buzz([12, 90, 12], 'success'), success: () => buzz([10, 60, 16], 'success'),
    /** Aufbau-Rumpeln: nativ ein Impuls, Web ein durchgehendes Muster */
    rumble: (p) => { if (!enabled) return; if (triggerHaptic('medium')) return; if (!vib(p)) ios(); },
    /** Mikro-Impuls (nativ/iOS-Switch); im Web übernimmt das laufende rumble-Muster */
    micro: () => { if (!enabled) return; if (triggerHaptic('light')) return; if (!(typeof navigator !== 'undefined' && navigator.vibrate)) ios(); },
    /** Abweisung: kurzes, knackiges Fehler-Muster */
    error: () => { if (!enabled) return; if (triggerHaptic('error')) return; if (!vib([28, 40, 28, 40, 60])) { ios(); setTimeout(ios, 90); setTimeout(ios, 180); } },
    /** Kräftiger Doppel-Einschlag */
    impact: () => { if (!enabled) return; if (triggerHaptic('success')) { setTimeout(() => triggerHaptic('medium'), 90); return; } if (!vib([90, 35, 140])) { ios(); setTimeout(ios, 120); } },
  };
})();
export const fx = {
  tick() { SoundEngine.crownTick(); Haptics.tap(); },
  sync() { SoundEngine.watchSync(); Haptics.tap('medium'); },
  match() { SoundEngine.matchPulse(); Haptics.pulse(); },
  chime() { SoundEngine.introChime(); },
};
