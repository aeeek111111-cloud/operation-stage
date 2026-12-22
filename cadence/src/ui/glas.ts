/* Liquid Glass: ein dunkles Rauchglas für das, was du tun sollst, ein klares Glas für alles, was schwebt.
   Inhalte liegen flach auf Weiß. Unschärfe gibt es nur dort, wo wirklich etwas darunter durchläuft. */
const FEDER = 'linear(0,.009,.035 2.1%,.141 4.4%,.723 12.9%,.938 16.7%,1.017 19.4%,1.067 22.4%,1.089 25.9%,1.081 30.3%,1.017 44.1%,.996 53%,.997 62%,1)';

/** Lichtkanten: scharf von oben links, weicher Gegenschein unten rechts, dazwischen die dunkle Brechungslinie des dicken Randes */
const KANTE = 'inset 0 0 0 .5px rgba(38,46,62,.2),inset 1.2px 1.4px .6px rgba(255,255,255,1),inset -1px -1.2px .8px rgba(255,255,255,.92),inset 2.5px 3px 4px -1.5px rgba(62,74,98,.2),inset -3px -4px 6px -2px rgba(62,74,98,.13),inset 0 -9px 14px -9px rgba(255,255,255,1)';
/** Prismen-Saum: nur an den Rundungen, kaum sichtbar */
const PRISMA = 'conic-gradient(from 200deg at 50% 50%,rgba(120,170,255,0) 0deg,rgba(120,170,255,0.149) 38deg,rgba(150,235,225,0.0992) 54deg,rgba(255,190,150,0.105) 68deg,rgba(255,190,150,0) 90deg,rgba(120,170,255,0) 205deg,rgba(150,150,255,0.124) 232deg,rgba(150,225,255,0.0992) 248deg,rgba(255,200,160,0.0806) 262deg,rgba(255,200,160,0) 285deg)';
/** Echte Verbiegung des Hintergrunds. Das kann nur Chromium; Safari bekommt den zweiten Brechungsring ohne Verschiebung. */
export const GLAS_FILTER = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="lg-kante" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".011 .019" numOctaves="1" seed="4" result="n"/><feGaussianBlur in="n" stdDeviation="2" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="34" xChannelSelector="R" yChannelSelector="G"/></filter></svg>';
if (typeof navigator !== 'undefined' && typeof document !== 'undefined' && /Chrom(e|ium)\//.test(navigator.userAgent)) document.documentElement.classList.add('lg-svg');

export const GLAS_CSS = `
.cad{--feder:cubic-bezier(.34,1.42,.64,1)}
@supports (transition-timing-function:linear(0,1)){.cad{--feder:${FEDER}}}
:where(.ink,.soft,.chrome){position:relative}
.ink,.cad .cad-cluster.ink{isolation:isolate;color:#fff;border:0;
  background:radial-gradient(90% 74% at 50% 122%,rgba(255,255,255,.34),rgba(255,255,255,0) 70%),linear-gradient(180deg,rgba(78,78,86,.9),rgba(30,30,34,.93) 44%,rgba(17,17,19,.95));
  box-shadow:inset 0 1px .5px rgba(255,255,255,.34),inset 0 -1px 1px rgba(255,255,255,.14),inset 0 -10px 18px -10px rgba(255,255,255,.2),0 0 0 .5px rgba(17,17,19,.5),0 1px 2px rgba(17,17,19,.2),0 16px 28px -14px rgba(17,17,19,.6)}
.ink::before{content:"";position:absolute;z-index:-1;inset:1px 1px 42% 1px;border-radius:inherit;pointer-events:none;background:radial-gradient(72% 118% at 50% -14%,rgba(255,255,255,.4),rgba(255,255,255,.13) 56%,rgba(255,255,255,0) 82%)}
.ink::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(118deg,rgba(255,255,255,.7),rgba(255,255,255,.06) 24%,rgba(255,255,255,0) 60%,rgba(255,255,255,.42));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
/* Hauptknöpfe: dasselbe klare Glas wie das A. Doppelte Kante, Wolken im Inneren, Schatten nach rechts unten. Dunkel bleibt nur, was ausgewählt ist. */
button.ink.rounded-full:not([aria-pressed]):not([aria-checked]):not(:disabled){color:#111113;
  background:radial-gradient(46% 130% at 22% 0%,rgba(122,134,158,.26),rgba(122,134,158,0) 72%),radial-gradient(40% 120% at 84% 108%,rgba(122,134,158,.3),rgba(122,134,158,0) 74%),radial-gradient(60% 60% at 56% 22%,rgba(255,255,255,.95),rgba(255,255,255,0)),linear-gradient(180deg,rgba(236,239,245,.96),rgba(222,226,235,.9));
  box-shadow:inset 0 0 0 .8px rgba(46,56,78,.5),inset 0 0 0 2.2px rgba(255,255,255,.95),inset 0 0 0 3.3px rgba(70,84,112,.2),inset 0 0 0 4.8px rgba(255,255,255,.75),inset 4px 5px 7px -2px rgba(70,84,112,.2),inset -5px -7px 9px -3px rgba(255,255,255,1),3px 5px 8px -2px rgba(40,48,64,.24),9px 16px 28px -10px rgba(58,68,88,.42)}
button.ink.rounded-full:not([aria-pressed]):not([aria-checked]):not(:disabled)::before{inset:5px 6px 54% 6px;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.9),rgba(255,255,255,0))}
button.ink.rounded-full:not([aria-pressed]):not([aria-checked]):not(:disabled)::after{padding:4px;background:${PRISMA}}
.ink:disabled{color:#66666C;background:linear-gradient(180deg,#F3F3F6,#E4E4E9);box-shadow:inset 0 0 0 .5px rgba(17,17,19,.08),inset 0 1px 0 #fff}
.ink:disabled::before,.ink:disabled::after{display:none}
.soft,.chrome,.card.rounded-full,.seg,.glass-nav,.glass-ph{border:0;color:#111113;--dick:5px;
  box-shadow:${KANTE},0 1px 2px rgba(17,17,19,.07),0 12px 24px -12px rgba(17,17,19,.24)}
.soft,.card.rounded-full{background:linear-gradient(180deg,rgba(255,255,255,.82),rgba(230,232,239,.5) 58%,rgba(250,250,253,.78))}
/* Schwebendes Glas hat zwei Schichten: die Mitte trübt, der Ring an der Kante bricht das Bild (stärker, heller, verschoben). */
.chrome,.glass-nav,.glass-ph{position:relative;isolation:isolate;background:none}
.absolute.chrome,.absolute.glass-ph{position:absolute}
.chrome::before,.glass-nav::before,.glass-ph::before,.chrome::after,.glass-nav::after,.glass-ph::after{content:"";position:absolute;inset:0;padding:0;border-radius:inherit;pointer-events:none;z-index:-1;-webkit-mask:none;mask:none}
.chrome::before,.glass-nav::before{background:linear-gradient(180deg,rgba(255,255,255,.6),rgba(240,242,248,.4) 60%,rgba(255,255,255,.56));-webkit-backdrop-filter:blur(18px) saturate(180%) brightness(1.06);backdrop-filter:blur(18px) saturate(180%) brightness(1.06)}
.chrome::after,.glass-nav::after,.glass-ph::after{padding:var(--dick);background:${PRISMA};-webkit-backdrop-filter:blur(2.5px) saturate(230%) brightness(1.12) contrast(1.08);backdrop-filter:blur(2.5px) saturate(230%) brightness(1.12) contrast(1.08);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
.lg-svg .chrome::after,.lg-svg .glass-nav::after,.lg-svg .glass-ph::after{backdrop-filter:url(#lg-kante) blur(1px) saturate(200%) brightness(1.1)}
.glass-nav{--dick:8px;box-shadow:${KANTE},0 1px 2px rgba(17,17,19,.07),0 22px 40px -16px rgba(17,17,19,.36)}
.glass-ph{--dick:3px;color:#fff}
.glass-ph::before{background:rgba(17,17,19,.36);-webkit-backdrop-filter:blur(18px) saturate(180%);backdrop-filter:blur(18px) saturate(180%)}
.seg{--dick:3px;background:linear-gradient(180deg,rgba(118,122,134,.2),rgba(118,122,134,.1));box-shadow:inset 0 1.5px 3px rgba(17,17,19,.13),inset 0 -1px .5px rgba(255,255,255,.95),inset 0 0 0 .5px rgba(17,17,19,.06),0 1px 0 rgba(255,255,255,.9)}
.tropfen::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:2.5px;pointer-events:none;background:${PRISMA};-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
.tropfen{background:radial-gradient(90% 60% at 50% 112%,rgba(255,255,255,.95),rgba(255,255,255,0) 70%),linear-gradient(180deg,rgba(255,255,255,.95),rgba(238,240,246,.72) 62%,rgba(255,255,255,.92));box-shadow:${KANTE},0 1px 2px rgba(17,17,19,.1),0 9px 18px -8px rgba(17,17,19,.32)}
.regler{position:relative;height:44px;touch-action:none;cursor:grab;outline:none}
.regler:active{cursor:grabbing}
.regler .bahn{position:absolute;left:0;right:0;top:19px;height:6px;border-radius:6px;background:rgba(118,118,128,.18);overflow:hidden;box-shadow:inset 0 1px 1.5px rgba(17,17,19,.1)}
.regler .bahn i{position:absolute;inset:0;border-radius:6px;background:linear-gradient(180deg,#3A3A3F,#111113);transform-origin:0 50%}
.regler .linse{position:absolute;left:-20px;top:9px;width:40px;height:26px;border-radius:26px;will-change:transform}
.regler:focus-visible .linse{outline:2px solid rgba(17,17,19,.6);outline-offset:2px}
`;
