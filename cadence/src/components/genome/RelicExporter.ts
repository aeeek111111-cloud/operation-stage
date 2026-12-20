/**
 * Editorial relic: a 9:16 story card of the week, drawn on an offscreen canvas.
 * Warm paper, the current sculpture, a serif masthead and the numbers – gallery, not leaderboard.
 */
export interface RelicData {
  dna: HTMLCanvasElement | null;
  weekLabel: string;
  range: string;
  weekKm: string;
  goalKm: string;
  pace: string;
  revier: string;
  streak: string;
  rank: string;
  note: string;
  /** label above the distance column, e.g. "7 Tage" */
  weekTitle?: string;
}

const W = 1080;
const H = 1920;

function paper(ctx: CanvasRenderingContext2D) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#FBF9F4');
  g.addColorStop(1, '#F3F0E6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // fibre noise, fixed seed so every export of the same week looks alike
  const n = ctx.createImageData(W, H);
  let s = 1234567;
  for (let i = 0; i < n.data.length; i += 4) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const v = (s >>> 24) - 128;
    n.data[i] = n.data[i + 1] = n.data[i + 2] = 128 + v * 0.5;
    n.data[i + 3] = 7;
  }
  const tmp = document.createElement('canvas');
  tmp.width = W;
  tmp.height = H;
  tmp.getContext('2d')!.putImageData(n, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(tmp, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  const v = ctx.createRadialGradient(W / 2, H * 0.42, W * 0.2, W / 2, H * 0.5, W * 1.1);
  v.addColorStop(0, 'rgba(255,255,255,0)');
  v.addColorStop(1, 'rgba(120,104,80,0.10)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

export async function renderRelic(d: RelicData): Promise<Blob | null> {
  try {
    await Promise.all([
      document.fonts.load('400 120px "Instrument Serif"'),
      document.fonts.load('italic 400 60px "Instrument Serif"'),
      document.fonts.load('600 40px Inter'),
    ]);
  } catch {
    /* system fonts are fine */
  }
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  paper(ctx);
  const serif = '"Instrument Serif", "New York", Georgia, serif';
  const sans = '-apple-system, "SF Pro Text", Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#161618';
  ctx.font = `400 150px ${serif}`;
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '18px';
  ctx.fillText('AVRAN', W / 2 + 9, 250);
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  ctx.font = `italic 400 46px ${serif}`;
  ctx.fillStyle = '#6E6C65';
  ctx.fillText('Lauf vorneweg. Halte dein Revier.', W / 2, 322);
  ctx.strokeStyle = 'rgba(22,22,24,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 60, 382);
  ctx.lineTo(W / 2 + 60, 382);
  ctx.stroke();
  ctx.font = `600 30px ${sans}`;
  ctx.fillStyle = '#8F8D86';
  ctx.fillText(`${d.weekLabel} · ${d.range}`, W / 2, 440);

  if (d.dna) {
    const s = 1000;
    ctx.save();
    ctx.shadowColor = 'rgba(45,38,28,0.10)';
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 26;
    ctx.drawImage(d.dna, (W - s) / 2, 470, s, s);
    ctx.restore();
  }

  ctx.textAlign = 'left';
  const col = (x: number, y: number, k: string, v: string, unit: string) => {
    ctx.font = `600 28px ${sans}`;
    ctx.fillStyle = '#8F8D86';
    ctx.fillText(k, x, y);
    ctx.font = `400 104px ${serif}`;
    ctx.fillStyle = '#161618';
    ctx.fillText(v, x, y + 100);
    const w = ctx.measureText(v).width;
    ctx.font = `500 34px ${sans}`;
    ctx.fillStyle = '#6E6C65';
    ctx.fillText(unit, x + w + 14, y + 100);
  };
  col(110, 1540, d.weekTitle ?? 'Woche', d.weekKm, `/ ${d.goalKm} km`);
  col(620, 1540, 'Ø-Pace', d.pace, '/km');
  ctx.font = `500 32px ${sans}`;
  ctx.fillStyle = '#3B3A37';
  ctx.fillText(`${d.revier}   ·   ${d.streak}   ·   ${d.rank}`, 110, 1740);
  ctx.font = `italic 400 40px ${serif}`;
  ctx.fillStyle = '#2D6A4F';
  ctx.fillText(d.note, 110, 1810);
  return new Promise((r) => c.toBlob((b) => r(b), 'image/png'));
}

export type SaveOutcome = 'saved' | 'shared' | 'declined' | 'unavailable';

/**
 * Offers the story card: the share sheet where the device has one (iPhone: "Bild sichern",
 * Instagram, Nachrichten), otherwise a plain download. Call it from the click itself.
 */
export async function saveRelic(blob: Blob, filename: string): Promise<SaveOutcome> {
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], title: 'AVRAN Relic' });
      return 'shared';
    }
  } catch (e) {
    if ((e as { name?: string })?.name === 'AbortError') return 'declined';
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return 'saved';
  } catch {
    return 'unavailable';
  }
}
