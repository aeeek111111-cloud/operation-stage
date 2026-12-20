/* Universal 5D layer: light-reactive glass, ripples, glints, shockwave ring, stat lift, orb.
   Everything reads the field's custom properties; motion is transform/opacity only. */
export const FX_CSS = `
:root{--f-gx:0;--f-gy:0;--f-sv:0;--f-shock:0}
/* warm alabaster paper with a 2 % matte grain, lit by the clock */
:root .ambient::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .42 0 0 0 0 .37 0 0 0 0 .30 0 0 0 .045 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"),linear-gradient(var(--day-tint,rgba(0,0,0,0)),var(--day-tint,rgba(0,0,0,0)));transition:background .9s}
:root[data-daypart=morning]{--day-tint:rgba(255,255,252,.16)}
:root[data-daypart=evening]{--day-tint:rgba(243,214,172,.10)}
/* true liquid-glass cards; the rim catches the shared light */
:root .card{background:rgba(255,255,255,.70);-webkit-backdrop-filter:blur(24px) saturate(165%);backdrop-filter:blur(24px) saturate(165%);border:1px solid rgba(28,25,23,.06);box-shadow:inset 0 1px .5px rgba(255,255,255,.9),0 18px 40px -18px rgba(45,38,28,.10),0 4px 12px -4px rgba(45,38,28,.05)}
:root .rim::before{background:linear-gradient(calc(150deg + var(--f-gx) * 34deg + var(--f-sv) * 10deg),#fff,rgba(255,255,255,.3) 30%,rgba(255,255,255,0) 56%,rgba(255,255,255,calc(.8 + var(--f-shock) * .2)))}
:root .ink{background:linear-gradient(180deg,#2A2A2E,#161618);box-shadow:inset 0 1px 0 rgba(220,228,236,.22),0 10px 22px -12px rgba(22,22,24,.6)}
:root .ink:active,:root .av-cta:active{scale:.982}
.ink,.av-cta,[data-magnetic]{transition:translate .5s cubic-bezier(.22,1,.36,1),scale .2s cubic-bezier(.34,1.32,.64,1)}
[data-glint]{cursor:pointer}
/* clipped overlay inside a surface */
.fx-layer{position:absolute;inset:0;z-index:5;overflow:hidden;border-radius:inherit;pointer-events:none;contain:strict}
.fx-ripple{position:absolute;border-radius:50%;transform:translate(-50%,-50%) scale(0);background:radial-gradient(circle,rgba(255,255,255,.55),rgba(232,240,233,.22) 34%,rgba(255,255,255,0) 62%);animation:fxRipple .72s cubic-bezier(.16,.84,.3,1) forwards}
.fx-ripple.is-ink{background:radial-gradient(circle,rgba(220,228,236,.28),rgba(200,169,126,.12) 34%,rgba(255,255,255,0) 62%)}
@keyframes fxRipple{70%{opacity:1}to{transform:translate(-50%,-50%) scale(1);opacity:0}}
.fx-sweep{position:absolute;top:0;bottom:50%;left:-40%;width:40%;background:linear-gradient(90deg,rgba(220,228,236,0),rgba(220,228,236,.42),rgba(220,228,236,0));animation:fxSweep .7s cubic-bezier(.22,1,.36,1) forwards}
@keyframes fxSweep{to{transform:translateX(360%)}}
.fx-glint{position:absolute;inset:-20% auto -20% -60%;width:46%;opacity:0;transform:skewX(-18deg);background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.62),rgba(255,255,255,0));animation:fxGlint .82s cubic-bezier(.22,1,.36,1) both}
.fx-glint.is-matcha{background:linear-gradient(90deg,rgba(104,185,132,0),rgba(214,236,220,.75),rgba(104,185,132,0))}
.fx-glint.is-champagne{background:linear-gradient(90deg,rgba(200,169,126,0),rgba(246,228,196,.85),rgba(200,169,126,0))}
.fx-glint.is-obsidian{background:linear-gradient(90deg,rgba(35,35,39,0),rgba(255,255,255,.5),rgba(35,35,39,0))}
.fx-glint.is-now{animation-duration:.9s}
@keyframes fxGlint{0%{opacity:0;transform:translateX(0) skewX(-18deg)}20%{opacity:1}100%{opacity:0;transform:translateX(420%) skewX(-18deg)}}
/* the refractive wave that crosses the screen */
#fx-field{position:fixed;inset:0;z-index:1001;pointer-events:none;overflow:hidden}
.fx-wave{position:absolute;border-radius:50%;pointer-events:none;will-change:transform,opacity}
.fx-wave.is-matcha{box-shadow:0 0 0 1.5px rgba(104,185,132,.55),0 0 28px 2px rgba(104,185,132,.18),inset 0 0 36px rgba(214,236,220,.35)}
.fx-wave.is-champagne{box-shadow:0 0 0 1.5px rgba(200,169,126,.62),0 0 30px 2px rgba(200,169,126,.2),inset 0 0 36px rgba(246,228,196,.35)}
.fx-wave.is-obsidian{box-shadow:0 0 0 1.5px rgba(35,35,39,.42),0 0 30px 2px rgba(35,35,39,.12),inset 0 0 40px rgba(255,255,255,.3)}
.fx-wave.is-pearl{box-shadow:0 0 0 1.5px rgba(255,255,255,.9),0 0 26px 2px rgba(255,255,255,.35),inset 0 0 30px rgba(255,255,255,.3)}
/* held stat pills rise and sharpen */
[data-stat]{transition:scale .35s cubic-bezier(.34,1.32,.64,1),translate .35s cubic-bezier(.34,1.32,.64,1),filter .35s;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
.fx-lift{scale:1.06;translate:0 -2px;filter:drop-shadow(0 8px 12px rgba(45,38,28,.16))}
.fx-tip{position:fixed;z-index:1002;max-width:260px;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.86);-webkit-backdrop-filter:blur(20px) saturate(165%);backdrop-filter:blur(20px) saturate(165%);border:1px solid rgba(28,25,23,.06);box-shadow:inset 0 1px .5px rgba(255,255,255,.9),0 14px 30px -14px rgba(45,38,28,.3);font:600 12.5px/1.35 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#161618;font-variant-numeric:tabular-nums;pointer-events:none;animation:fxTip .28s cubic-bezier(.22,1,.36,1)}
@keyframes fxTip{from{opacity:0;transform:translateY(4px) scale(.96)}}
/* LiquidGlass5D: tint, frost, sheen and content on their own depths */
.lg5{position:relative;transform-style:preserve-3d}
.lg5-tint{position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(120% 90% at calc(20% + var(--f-gx) * 18%) calc(10% + var(--f-gy) * 14%),rgba(255,255,255,.55),rgba(255,255,255,0) 60%);transform:translate3d(calc(var(--f-gx) * -2px),calc(var(--f-gy) * -2px),-6px)}
.lg5-sheen{position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(calc(118deg + var(--f-gx) * 24deg),rgba(255,255,255,0) 38%,rgba(255,255,255,.38) 50%,rgba(255,255,255,0) 62%);background-size:240% 100%;background-position:calc(60% + var(--f-gx) * 34%) 0;opacity:calc(.45 + var(--f-shock) * .55);mix-blend-mode:soft-light;transform:translateZ(4px)}
/* the chat orb: a squishy glass droplet */
.fx-orb{touch-action:none}
.fx-orb.is-pact::after{content:"";position:absolute;inset:-3px;border-radius:50%;pointer-events:none;box-shadow:0 0 0 1.5px rgba(200,169,126,.75),0 0 18px rgba(200,169,126,.35);animation:fxOrb 2.4s ease-in-out infinite}
@keyframes fxOrb{0%,100%{opacity:.35;transform:scale(.98)}50%{opacity:1;transform:scale(1.04)}}
/* one-shot moments: torn ticket, split glass token, obsidian wax seal, thermal aura */
#fx-moments{position:fixed;inset:0;z-index:1003;pointer-events:none}
.fx-half{position:fixed;display:flex;align-items:center;justify-content:center;border-radius:999px;font:600 15px/1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#161618;background:rgba(255,255,255,.86);-webkit-backdrop-filter:blur(14px) saturate(160%);backdrop-filter:blur(14px) saturate(160%);box-shadow:inset 0 1px .5px rgba(255,255,255,.95),0 10px 24px -12px rgba(45,38,28,.35)}
.fx-half.is-l{clip-path:polygon(0 0,52% 0,48% 20%,52% 40%,48% 60%,52% 80%,48% 100%,0 100%)}
.fx-half.is-r{clip-path:polygon(52% 0,100% 0,100% 100%,48% 100%,52% 80%,48% 60%,52% 40%,48% 20%)}
.fx-ticket::after{content:"";position:absolute;left:50%;top:7px;bottom:7px;border-left:2px dotted rgba(143,141,134,.65)}
.fx-token{border-radius:20px;padding:0 16px;background:linear-gradient(135deg,rgba(255,255,255,.94),rgba(214,236,220,.86));font:400 18px/1.2 "Instrument Serif",ui-serif,Georgia,serif;text-align:center}
.fx-token.is-l{clip-path:polygon(0 0,58% 0,44% 38%,56% 62%,42% 100%,0 100%)}
.fx-token.is-r{clip-path:polygon(58% 0,100% 0,100% 100%,42% 100%,56% 62%,44% 38%)}
.fx-seal{position:fixed;display:grid;place-items:center;border-radius:50%;background:radial-gradient(circle at 34% 28%,#4a4a50,#232327 55%,#0e0e10);box-shadow:inset 0 2px 3px rgba(255,255,255,.18),inset 0 -4px 8px rgba(0,0,0,.5),0 12px 26px -10px rgba(0,0,0,.5)}
.fx-seal::before{content:"";position:absolute;inset:6px;border-radius:50%;border:1px solid rgba(220,228,236,.22)}
.fx-seal i{font:400 36px/1 "Instrument Serif",ui-serif,Georgia,serif;font-style:normal;color:rgba(220,228,236,.86);text-shadow:0 1px 0 rgba(0,0,0,.6),0 -1px 0 rgba(255,255,255,.15)}
.fx-aura{position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1.5px rgba(104,185,132,.55),inset 0 0 28px rgba(104,185,132,.3),inset 0 0 60px rgba(200,169,126,.12);animation:fxAura 2.8s ease-out forwards}
@keyframes fxAura{0%{opacity:0}16%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.fx-ripple,.fx-sweep,.fx-glint,.fx-wave,.fx-orb.is-pact::after,.fx-aura{animation:none!important;display:none}}
`;
