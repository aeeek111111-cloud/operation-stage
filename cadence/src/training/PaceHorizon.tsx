/* Beim Laufen am Bildschirmrand: salbei = schneller als dein Ziel, hell = im Ziel, champagner = langsamer.
   Unten tickt eine feine Skala in deiner echten Schrittfrequenz. */
import tokens from '../design/tokens.json';

const F = tokens.farben;
const CSS = `
.ph{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;border-radius:inherit}
.ph-rand{position:absolute;inset:0;border-radius:inherit;opacity:var(--ph-k,.4);box-shadow:inset 0 0 46px 14px var(--ph-c,${F.weiss});transition:opacity .8s,box-shadow .8s}
.ph.is-fast{--ph-c:${F.salbei}}.ph.is-even{--ph-c:${F.weiss}}.ph.is-slow{--ph-c:${F.champagner}}.ph.is-idle{--ph-c:${F.linie}}
.ph-takt{position:absolute;left:24px;right:24px;bottom:calc(var(--bot,0px) + 10px);height:10px;overflow:hidden;-webkit-mask:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent);mask:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent)}
.ph-takt i{position:absolute;left:0;top:0;width:200%;height:100%;background:repeating-linear-gradient(90deg,rgba(22,22,24,.38) 0 1px,transparent 1px 12.5%);background-size:12.5% 100%;animation:phTakt linear infinite}
@keyframes phTakt{to{transform:translateX(-50%)}}
@media (prefers-reduced-motion:reduce){.ph-takt i{animation:none}}`;

export function PaceHorizon({ pace, target, paused, spm }: { pace: number; target: number; paused: boolean; spm: number }) {
  const d = pace > 0 && target > 0 ? (target - pace) / target : 0; // > 0: schneller als das Ziel
  const ruht = paused || !pace; const ton = ruht ? 'idle' : d > 0.03 ? 'fast' : d < -0.05 ? 'slow' : 'even'; const k = ruht ? 0.12 : Math.min(0.5, 0.2 + Math.abs(d) * 2);
  return (
    <div className={`ph is-${ton}`} style={{ ['--ph-k' as string]: k.toFixed(2) }} aria-hidden>
      <style>{CSS}</style><i className="ph-rand" />
      {spm > 40 && !paused && <span className="ph-takt"><i style={{ animationDuration: `${(480 / spm).toFixed(3)}s` }} /></span>}
    </div>
  );
}
