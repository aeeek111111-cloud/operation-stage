/* Liquid Glass: ein dunkles Rauchglas für das, was du tun sollst, ein klares Glas für alles, was schwebt.
   Inhalte liegen flach auf Weiß. Unschärfe gibt es nur dort, wo wirklich etwas darunter durchläuft. */
const FEDER = 'linear(0,.009,.035 2.1%,.141 4.4%,.723 12.9%,.938 16.7%,1.017 19.4%,1.067 22.4%,1.089 25.9%,1.081 30.3%,1.017 44.1%,.996 53%,.997 62%,1)';

export const GLAS_CSS = `
.cad{--feder:cubic-bezier(.34,1.42,.64,1)}
@supports (transition-timing-function:linear(0,1)){.cad{--feder:${FEDER}}}
:where(.ink,.soft,.chrome){position:relative}
.ink{isolation:isolate;color:#fff;border:0;
  background:radial-gradient(90% 74% at 50% 122%,rgba(255,255,255,.34),rgba(255,255,255,0) 70%),linear-gradient(180deg,rgba(78,78,86,.9),rgba(30,30,34,.93) 44%,rgba(17,17,19,.95));
  box-shadow:inset 0 1px .5px rgba(255,255,255,.34),inset 0 -1px 1px rgba(255,255,255,.14),inset 0 -10px 18px -10px rgba(255,255,255,.2),0 0 0 .5px rgba(17,17,19,.5),0 1px 2px rgba(17,17,19,.2),0 16px 28px -14px rgba(17,17,19,.6)}
.ink::before{content:"";position:absolute;z-index:-1;inset:1px 1px 42% 1px;border-radius:inherit;pointer-events:none;background:radial-gradient(72% 118% at 50% -14%,rgba(255,255,255,.4),rgba(255,255,255,.13) 56%,rgba(255,255,255,0) 82%)}
.ink::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(118deg,rgba(255,255,255,.7),rgba(255,255,255,.06) 24%,rgba(255,255,255,0) 60%,rgba(255,255,255,.42));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.ink:disabled{color:#66666C;background:linear-gradient(180deg,#F3F3F6,#E4E4E9);box-shadow:inset 0 0 0 .5px rgba(17,17,19,.08),inset 0 1px 0 #fff}
.ink:disabled::before,.ink:disabled::after{display:none}
.soft,.chrome,.card.rounded-full,.seg{border:0;color:#111113;
  background:linear-gradient(180deg,rgba(255,255,255,.78),rgba(232,232,238,.5) 58%,rgba(250,250,252,.72));
  box-shadow:inset 0 0 0 .5px rgba(17,17,19,.1),inset 0 1px 1px #fff,inset 0 -1px 1px rgba(17,17,19,.06),inset 0 -8px 12px -8px rgba(255,255,255,.95),0 1px 2px rgba(17,17,19,.06),0 10px 22px -12px rgba(17,17,19,.2)}
.chrome{-webkit-backdrop-filter:blur(24px) saturate(190%);backdrop-filter:blur(24px) saturate(190%)}
.seg{background:rgba(118,118,128,.11);box-shadow:inset 0 0 0 .5px rgba(17,17,19,.05),inset 0 1px 2px rgba(17,17,19,.06)}
.tropfen{background:linear-gradient(180deg,rgba(255,255,255,.98),rgba(250,250,252,.8) 60%,rgba(255,255,255,.96));box-shadow:inset 0 0 0 .5px rgba(17,17,19,.07),inset 0 1px .5px #fff,inset 0 -6px 9px -6px rgba(17,17,19,.1),0 1px 2px rgba(17,17,19,.08),0 8px 18px -8px rgba(17,17,19,.28)}
.glass-nav{background:linear-gradient(180deg,rgba(255,255,255,.74),rgba(248,248,250,.62));-webkit-backdrop-filter:blur(24px) saturate(190%);backdrop-filter:blur(24px) saturate(190%);box-shadow:inset 0 0 0 .5px rgba(17,17,19,.09),inset 0 1px 1px #fff,inset 0 -1px 1px rgba(255,255,255,.9),0 1px 2px rgba(17,17,19,.06),0 18px 36px -16px rgba(17,17,19,.32)}
.regler{position:relative;height:44px;touch-action:none;cursor:grab;outline:none}
.regler:active{cursor:grabbing}
.regler .bahn{position:absolute;left:0;right:0;top:19px;height:6px;border-radius:6px;background:rgba(118,118,128,.18);overflow:hidden;box-shadow:inset 0 1px 1.5px rgba(17,17,19,.1)}
.regler .bahn i{position:absolute;inset:0;border-radius:6px;background:linear-gradient(180deg,#3A3A3F,#111113);transform-origin:0 50%}
.regler .linse{position:absolute;left:-20px;top:9px;width:40px;height:26px;border-radius:26px;will-change:transform}
.regler:focus-visible .linse{outline:2px solid rgba(17,17,19,.6);outline-offset:2px}
`;
