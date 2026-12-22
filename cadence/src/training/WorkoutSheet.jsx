/* Auswertung nach dem Training */
import { loc, t } from '../lib/i18n.js';
import { useEffect, useRef, useMemo } from 'react';
import { useReducedMotion } from 'framer-motion';
import { BRAND } from '../../brand.js';
import { Analytics, EV } from '../../analytics.js';
import { Check, Sparkles, Medal, Info, Share } from 'lucide-react';
import { APP_NAME, clamp, de, paceStr, hm, timeStr, sportOf, num0 } from '../core/basis.jsx';
import { WM_H, WM_X, WM_W, WM, A_NEEDLE, A_BOX, useApp, Press, Sheet, A_BODY_PATHS } from '../ui/kit.jsx';
import { KalorienHinweis, Note, Splits } from './Analyse.jsx';
import { analyzeWorkout, curveStore, kgStr, e1rm, prBoard, recoveryHours, actCal } from './analyse.js';

export function WorkoutSheet({ act, onClose }) {
  const { uid, data, profile, training: tr, notify } = useApp();
  const last = useRef(act); if (act) last.current = act; const a = act || last.current;
  const r = useMemo(() => (a ? analyzeWorkout(a, profile, tr) : null), [a, profile, tr]);
  const aid = a ? a.id : null;
  const curve = useMemo(() => (aid ? curveStore.get(uid, aid) : null), [uid, aid]);
  const prev = useMemo(() => (a && a.prLabel ? prBoard(((data && data.activities) || []).filter((x) => x && x.id !== a.id && x.start < a.start && String(x.prLabel || '').toLowerCase() === String(a.prLabel).toLowerCase()))[0] || null : null), [a, data]);
  if (!a || !r) return <Sheet open={false} onClose={onClose} />;
  const S = sportOf(a.sport);
  const tiles = [
    r.km > 0 && { k: 'Distanz', v: de(r.km, 2), u: 'km' },
    { k: 'Dauer', v: hm(r.min).replace(/ (h|min)$/, ''), u: r.min >= 60 ? 'h' : 'min' },
    r.pace && a.sport !== 'bike' && r.pace < 1800 && { k: 'Ø-Pace', v: paceStr(r.pace), u: '/km' },
    r.kmh > 0 && { k: 'Ø-Tempo', v: de(r.kmh), u: 'km/h' },
    r.maxKmh > 0 && { k: 'Top-Speed', v: de(r.maxKmh), u: 'km/h' },
    r.steps > 0 && { k: 'Schritte', v: r.steps.toLocaleString(loc()), u: '' },
    r.hr && { k: 'Ø-Puls', v: String(r.hr), u: 'bpm' },
    { k: 'Kalorien', v: `~${actCal(a, profile.body).toLocaleString(loc())}`, u: 'kcal' },
    a.tele && num0(a.tele.hoehe) > 0 && { k: 'Höhenmeter', v: String(a.tele.hoehe), u: 'm' },
    a.tele && a.tele.saetze > 0 && { k: 'Sätze', v: String(a.tele.saetze), u: '' },
    a.tele && a.tele.pause >= 60 && { k: 'Pause', v: hm(a.tele.pause / 60).replace(/ (h|min)$/, ''), u: a.tele.pause >= 3600 ? 'h' : 'min' },
    a.tele ? { k: 'Anstrengung', v: a.tele.rpe ? String(a.tele.rpe) : '–', u: '/10' } : { k: 'Belastung', v: de(r.effort), u: '/10' },
    { k: 'Erholung', v: String(num0(a.rec) > 0 ? Math.round(num0(a.rec)) : recoveryHours(r.effort)), u: 'Std.' },
  ].filter(Boolean);
  const src = a.source === 'gps' ? (r.km > 0 ? 'Live-GPS' : 'Live') : a.source === 'gpx' ? '.GPX' : a.source === 'health' ? 'Apple Health' : 'Manuell';
  return (
    <Sheet open={!!act} onClose={onClose} size="auto" title={`${a.sport === 'walk' ? 'Gehen' : S.label} · Analyse`}
      subtitle={`${new Date(a.start).toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' })} · ${timeStr(a.start)} · ${src}`}>
      <div className="px-5 pt-1">
        {a.score > 0 ? <div className="pb-3 pt-4"><Note act={a} /></div> : <div className="card rim rounded-[26px] p-4">
          <div className="flex items-end justify-between gap-3">
            <div className="leading-tight">
              <span className="block text-f12 text-grau">Anstrengung</span>
              <span className="tnum text-f34 font-semibold leading-none tracking-[-0.04em]">{de(r.effort)}<span className="text-f16 font-medium text-grau"> / 10</span></span>
            </div>
            <span className="mb-1 rounded-full px-2.5 py-1 text-f12 font-semibold" style={{ background: `${r.zone.tone}1F`, color: r.zone.tone }}>{r.zone.name}</span>
          </div>
          <div className="mt-3 flex gap-[3px]" role="meter" aria-valuemin={1} aria-valuemax={10} aria-valuenow={r.effort} aria-label={`Anstrengung ${de(r.effort)} von 10`}>
            {Array.from({ length: 10 }, (_, i) => {
              const fill = clamp(r.effort - i, 0, 1);
              return <span key={i} className="relative h-[8px] flex-1 overflow-hidden rounded-full bg-[rgba(17,17,19,.08)]"><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${fill * 100}%`, background: r.zone.tone }} /></span>;
            })}
          </div>
          <div className="mt-1 flex justify-between text-f12 text-grau"><span>1 · locker</span><span>10 · maximal</span></div>
        </div>}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {tiles.map((x) => (
            <div key={x.k} className="card rim rounded-[20px] px-3 py-2.5">
              <span className="block truncate text-f12 text-grau">{x.k}</span>
              <span className="tnum block truncate text-f18 font-semibold tracking-[-0.02em]">{x.v}{x.u && <span className="ml-0.5 text-f12 font-medium text-grau">{x.u}</span>}</span>
            </div>
          ))}
        </div>
        <KalorienHinweis act={a} />
        <Splits act={a} />
        {curve && <ScrubCurve curve={curve} bike={a.sport === 'bike'} />}
        {a.prLabel && num0(a.prWeight) > 0 && (
          <div className="card rim mt-3 flex items-center gap-3 rounded-[22px] p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-obsidian text-white"><Medal size={18} /></span>
            <span className="min-w-0 flex-1"><span className="block truncate text-f14 font-semibold">{a.prLabel} · {kgStr(a.prWeight)} × {Math.round(num0(a.prReps)) || 1}</span>
              <span className="text-f12 text-grau">e1RM {kgStr(e1rm(a.prWeight, a.prReps))}{num0((profile.body || {}).weight_kg) > 30 ? ` · ${de(e1rm(a.prWeight, a.prReps) / num0(profile.body.weight_kg), 2)}× KG` : ''}{prev ? ` · bisher ${kgStr(prev.v)}` : ''}</span></span>
            <span className="shrink-0 rounded-full bg-[rgba(17,17,19,.07)] px-2.5 py-1 text-f12 font-semibold">{!prev ? 'Erster Eintrag' : e1rm(a.prWeight, a.prReps) > prev.v ? 'Neuer PR' : 'Gespeichert'}</span>
          </div>
        )}
        {!a.score && <div className="mt-3 rounded-[22px] bg-dunst p-4">
          <p className="flex items-center gap-1.5 text-f12 font-semibold uppercase tracking-[0.06em] text-grau"><Sparkles size={13} /> Coach</p>
          <p className="mt-1.5 text-f14 leading-[1.45] text-graphit">{r.note}</p>
        </div>}
        <Press onClick={() => exportStoryCard({
          file: 'training', kicker: `${a.sport === 'walk' ? 'Gehen' : S.label} · ${new Date(a.start).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })}`,
          title: r.km > 0 ? `${de(r.km, 2)} km` : hm(r.min), subtitle: r.zone.name,
          stats: [r.pace && a.sport !== 'bike' && r.pace < 1800 ? ['Pace', `${paceStr(r.pace)}`] : ['Tempo', `${de(r.kmh)} km/h`], ['Dauer', hm(r.min)], ['Anstrengung', `${de(r.effort)}/10`]],
          tr, username: profile.username,
        }, notify)} className="soft mt-2 flex h-[46px] w-full items-center justify-center gap-2 rounded-full text-f14 font-semibold"><Share size={16} /> Story-Card teilen</Press>
      </div>
    </Sheet>
  );
}
/** Rhythmus-Signatur: 3 deterministische Kurven aus echten 30-Tage-km, Wochenziel, Konstanz, Pace & Trainingszeit */
function rhythmPaths(tr, W = 340, H = 64) {
  const km = (tr && Array.isArray(tr.month) ? tr.month : []).map(num0);
  const has = km.some((v) => v > 0); const maxK = Math.max(1, ...km, 1);
  const week = num0(tr && tr.weekKm); const goal = Math.max(1, num0(tr && tr.kmGoal) || 1);
  const cons = clamp(num0(tr && tr.sessions) / Math.max(1, num0(tr && tr.sessionsGoal) || 1), 0, 1.5);
  const pace = num0(tr && tr.avgPace) || 330; const rough = clamp(num0(tr && tr.minutes) / 300, 0, 1);
  const amp = has ? 0.2 + 0.34 * clamp(week / goal, 0, 1.4) : 0.1;
  const freq = has ? 2.2 + cons * 2.4 : 1.6; const phase = ((pace % 60) / 60) * Math.PI * 2;
  const N = 72;
  return [0, 1, 2].map((k) => {
    let d = '';
    for (let i = 0; i <= N; i++) {
      const t = i / N; const j = km.length ? Math.min(km.length - 1, Math.floor(t * km.length)) : -1;
      const e = has && j >= 0 ? 0.55 + 0.9 * (km[j] / maxK) : 1;
      const w = Math.sin(t * Math.PI * 2 * freq + phase + k * 0.7) + (has ? rough * 0.28 * Math.sin(t * Math.PI * 2 * freq * 2.3 + k) : 0);
      const y = H / 2 - w * amp * (H / 2) * e * (1 - k * 0.16) * Math.sin(Math.PI * t);
      d += `${i ? 'L' : 'M'}${((t * W)).toFixed(1)},${(Number.isFinite(y) ? y : H / 2).toFixed(1)}`;
    }
    return d;
  });
}
export function GymPRCard({ acts }) {
  const list = useMemo(() => prBoard(acts).slice(0, 5), [acts]);
  if (!list.length) return null;
  return (
    <div className="card rim mt-3 rounded-[26px] p-4">
      <p className="flex items-center gap-1.5 text-f16 font-semibold"><Medal size={15} /> Gym-PRs</p>
      <p className="text-f12 text-grau">Bester Satz je Übung · geschätztes 1RM (Epley)</p>
      <div className="mt-2">
        {list.map((p, i) => (
          <div key={p.label} className={`flex items-center gap-3 py-2 ${i ? 'border-t hair' : ''}`}>
            <span className="min-w-0 flex-1"><span className="block truncate text-f14 font-semibold">{p.label}</span>
              <span className="text-f12 text-grau">{kgStr(p.w)} × {p.reps} · {new Date(p.at).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })}</span></span>
            <span className="tnum text-f16 font-semibold tracking-[-0.02em]">{kgStr(p.v)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* Scrubbare Analyse-Kurve: 0 React-Renders beim Ziehen (Ref-Styles + textContent) */
function ScrubCurve({ curve, bike }) {
  const reduce = useReducedMotion();
  const line = useRef(null); const dot = useRef(null); const lab = useRef(null); const svg = useRef(null); const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const W = 320, H = 96;
  const geo = useMemo(() => {
    const pts = (Array.isArray(curve) ? curve : []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (pts.length < 4) return null;
    const vs = pts.map((p) => p[1]); const lo = Math.min(...vs), hi = Math.max(...vs); const span = Math.max(0.5, hi - lo);
    const xy = pts.map((p, i) => [(i / (pts.length - 1)) * W, H - 10 - ((p[1] - lo) / span) * (H - 24)]);
    const d = xy.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
    return { pts, xy, d, area: `${d} L${W} ${H} L0 ${H} Z`, avg: vs.reduce((s, v) => s + v, 0) / vs.length };
  }, [curve]);
  if (!geo) return null;
  const fmt = (v) => (bike ? `${de(v)} km/h` : v > 0.6 && 3600 / v < 1800 ? `${paceStr(3600 / v)} /km` : '–:–');
  const idle = `Ø ${fmt(geo.avg)} · ziehen zum Erkunden`;
  const at = (clientX) => {
    const el = svg.current; if (!el) return;
    const r = el.getBoundingClientRect(); const f = clamp((clientX - r.left) / Math.max(1, r.width), 0, 1);
    const i = clamp(Math.round(f * (geo.pts.length - 1)), 0, geo.pts.length - 1); const [x, y] = geo.xy[i]; const p = geo.pts[i];
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      if (line.current) { line.current.style.transform = `translateX(${x.toFixed(1)}px)`; line.current.style.opacity = '1'; }
      if (dot.current) { dot.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; dot.current.style.opacity = '1'; }
      if (lab.current) lab.current.textContent = `${de(p[0], 2)} km · ${fmt(p[1])}`;
    });
  };
  const leave = () => {
    cancelAnimationFrame(raf.current);
    if (line.current) line.current.style.opacity = '0'; if (dot.current) dot.current.style.opacity = '0';
    if (lab.current) lab.current.textContent = idle;
  };
  return (
    <div className="card rim mt-3 rounded-[24px] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-f14 font-semibold">{bike ? 'Tempo-Verlauf' : 'Pace-Verlauf'}</p>
        <p ref={lab} className="tnum truncate text-f12 text-grau" aria-live="polite">{idle}</p>
      </div>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="mt-2 block h-[96px] w-full select-none" style={{ touchAction: 'pan-y' }} role="img" aria-label={`${bike ? 'Tempo' : 'Pace'}-Verlauf über die Strecke`}
        onPointerDown={(e) => at(e.clientX)} onPointerMove={(e) => at(e.clientX)} onPointerLeave={leave} onPointerCancel={leave}>
        <path d={geo.area} fill="rgba(17,17,19,.06)" />
        <path d={geo.d} fill="none" stroke="#111113" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" pathLength="1" className={reduce ? '' : 'scrub-draw'} />
        <line ref={line} x1="0" x2="0" y1="4" y2={H} stroke="rgba(17,17,19,.35)" strokeWidth="1" style={{ opacity: 0 }} />
        <circle ref={dot} cx="0" cy="0" r="4.5" fill="#111113" stroke="#FBFBFC" strokeWidth="2" style={{ opacity: 0 }} />
      </svg>
      <div className="mt-1 flex justify-between text-f12 text-grau"><span>Start</span><span>{de(geo.pts[geo.pts.length - 1][0], 1)} km</span></div>
    </div>
  );
}
/** Story-Card (1080×1920) per Offscreen-Canvas → natives Teilen-Menü bzw. PNG-Download */
function canvasRound(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
async function exportStoryCard(spec, notify) {
  try {
    if (typeof document === 'undefined') return false;
    if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('120px Newsreader').catch(() => null), new Promise((r) => setTimeout(r, 800))]);
    const W = 1080, H = 1920; const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); if (!ctx) throw new Error('canvas');
    const dark = !!spec.dark; const ink = dark ? '#FBFBFC' : '#111113'; const sub = dark ? 'rgba(251,251,252,.6)' : 'rgba(17,17,19,.55)';
    const bg = ctx.createLinearGradient(0, 0, W, H);
    (dark ? ['#3A3A3F', '#111113', '#111113'] : ['#FBFBFC', '#FBFBFC', '#F3F3F6']).forEach((c, i) => bg.addColorStop(i / 2, c));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.78, H * 0.2, 0, W * 0.78, H * 0.2, 700);
    glow.addColorStop(0, dark ? 'rgba(228,228,233,.18)' : 'rgba(255,255,255,.95)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    // Glas-Panel
    canvasRound(ctx, 72, 380, W - 144, 1180, 72);
    ctx.fillStyle = dark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.62)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = dark ? 'rgba(255,255,255,.14)' : 'rgba(17,17,19,.08)'; ctx.stroke();
    // Wortmarke + großes Metronom-A als Wasserzeichen
    const wmH = 62; const k = wmH / WM_H; const wmW = WM_W * k;
    ctx.save(); ctx.translate((W - wmW) / 2, 170); ctx.scale(k, k); ctx.translate(-WM_X, 0); ctx.fillStyle = ink;
    WM.forEach((l) => { if (l.d) ctx.fill(new Path2D(l.d), 'evenodd'); }); ctx.fill(new Path2D(A_BODY_PATHS), 'evenodd'); ctx.fill(new Path2D(A_NEEDLE)); ctx.restore();
    const ak = 520 / A_BOX.h;
    ctx.save(); ctx.globalAlpha = dark ? 0.06 : 0.05; ctx.translate(W - 72 - A_BOX.w * ak - 30, 420); ctx.scale(ak, ak); ctx.translate(-A_BOX.x, -A_BOX.y);
    ctx.fillStyle = ink; ctx.fill(new Path2D(A_BODY_PATHS), 'evenodd'); ctx.fill(new Path2D(A_NEEDLE)); ctx.restore();
    const sans = '-apple-system, "SF Pro Display", Inter, "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = sub; ctx.font = `600 34px ${sans}`; ctx.fillText(t(String(spec.kicker || '')).toUpperCase().slice(0, 40), 150, 520);
    ctx.fillStyle = ink; ctx.font = `400 168px Newsreader, Georgia, serif`; ctx.fillText(String(spec.title || '').slice(0, 14), 144, 720);
    if (spec.subtitle) { ctx.fillStyle = sub; ctx.font = `500 40px ${sans}`; ctx.fillText(t(String(spec.subtitle)).slice(0, 40), 150, 800); }
    const stats = (spec.stats || []).slice(0, 3); const colW = (W - 300) / Math.max(1, stats.length);
    stats.forEach(([label, val], i) => {
      const x = 150 + i * colW;
      ctx.fillStyle = sub; ctx.font = `600 30px ${sans}`; ctx.fillText(t(String(label)).toUpperCase().slice(0, 16), x, 940);
      ctx.fillStyle = ink; ctx.font = `600 70px ${sans}`; ctx.fillText(String(val).slice(0, 10), x, 1030);
    });
    // Rhythmus-Signatur
    const sig = rhythmPaths(spec.tr, 780, 220);
    ctx.save(); ctx.translate(150, 1160); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    sig.forEach((d, i) => { ctx.globalAlpha = [1, 0.35, 0.12][i]; ctx.lineWidth = [4, 3, 2.5][i]; ctx.strokeStyle = ink; ctx.stroke(new Path2D(d)); });
    ctx.restore();
    ctx.fillStyle = sub; ctx.font = `500 30px ${sans}`; ctx.fillText(t('Rhythmus-Signatur · 30 Tage'), 150, 1470);
    ctx.textAlign = 'center';
    if (spec.username) { ctx.fillStyle = ink; ctx.font = `600 44px ${sans}`; ctx.fillText(`@${spec.username}`, W / 2, 1700); }
    ctx.fillStyle = sub; ctx.font = `400 44px Newsreader, Georgia, serif`; ctx.fillText(BRAND.TAGLINE, W / 2, 1780);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    if (!blob) throw new Error('blob');
    const name = `${BRAND.SLUG}-${spec.file || 'story'}.png`;
    let file = null; try { file = new File([blob], name, { type: 'image/png' }); } catch { file = null; }
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: APP_NAME }); Analytics.track(EV.STORY_SHARED, { kind: String(spec.file || 'story'), via: 'share' }); return true; } catch (e) { if (e && e.name === 'AbortError') return false; }
    }
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    if (notify) notify('Story-Card als PNG gespeichert', Check);
    Analytics.track(EV.STORY_SHARED, { kind: String(spec.file || 'story'), via: 'download' });
    return true;
  } catch { if (notify) notify('Story-Card konnte nicht erstellt werden', Info); return false; }
}
