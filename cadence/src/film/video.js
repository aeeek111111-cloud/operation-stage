/* Film → MP4 (H.264), Bild für Bild im Handy gerechnet. Nichts wird hochgeladen. */
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { B, Film, H } from './film.js';

const FPS = 30; const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'];
const einst = (codec) => ({ codec, width: B, height: H, bitrate: 11_000_000, framerate: FPS, avc: { format: 'avc' } });
export async function videoGeht() { if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return ''; for (const c of CODECS) { try { const r = await VideoEncoder.isConfigSupported(einst(c)); if (r && r.supported) return c; } catch { /* nächster */ } } return ''; }
/** fertig(0 bis 1) meldet den Fortschritt, halt() bricht ab */
export async function zuVideo(d, { fertig = () => {}, halt = () => false } = {}) {
  const codec = await videoGeht(); if (!codec) return null; const f = await Film.neu(d); let fehler = null;
  try {
    const c = document.createElement('canvas'); c.width = B; c.height = H; const g = c.getContext('2d', { alpha: false }); const ziel = new ArrayBufferTarget(); const mux = new Muxer({ target: ziel, video: { codec: 'avc', width: B, height: H, frameRate: FPS }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
    const enc = new VideoEncoder({ output: (k, m) => mux.addVideoChunk(k, m), error: (e) => { fehler = e; } }); enc.configure(einst(codec)); const n = Math.round(f.dauer * FPS);
    for (let i = 0; i < n; i += 1) {
      if (fehler) throw fehler; if (halt()) { enc.close(); return null; } f.setze(i / FPS); f.zeichne(g); const v = new VideoFrame(c, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(v, { keyFrame: i % 60 === 0 }); v.close();
      while (enc.encodeQueueSize > 3) await new Promise((r) => { setTimeout(r, 3); }); if (i % 3 === 0) { fertig(i / n); await new Promise((r) => { setTimeout(r, 0); }); }
    }
    await enc.flush(); if (fehler) throw fehler; enc.close(); mux.finalize(); fertig(1); return new Blob([ziel.buffer], { type: 'video/mp4' });
  } finally { f.weg(); }
}
