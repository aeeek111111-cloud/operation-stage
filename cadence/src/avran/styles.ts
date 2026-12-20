/* AVRAN styles inside the app: shared tokens, genome host, studio, breath gate, plus the Home
   hero pieces and the forge card. Injected once into <head>; the app's own CSS stays untouched. */
import { AVRAN_CSS } from './avranCss';

const APP_CSS = `
.avh-grid{display:grid;grid-template-columns:minmax(0,1.04fr) minmax(0,1fr);gap:8px;align-items:center}
.avh-dna-wrap{position:relative;margin:-14px -6px -10px -12px}
.avh-dna{position:relative;width:100%;aspect-ratio:1/1.06}
.avh-dna-wrap .av-scope-tag{left:10px;bottom:4px}
.avh-metrics{display:flex;min-width:0;flex-direction:column;gap:10px;transition:opacity .9s ease,filter .9s ease}
.avh-zen .avh-metrics{opacity:0;filter:blur(6px)}
.avh-zen .dp,.avh-zen .avh-cta{opacity:.26;transition:opacity .9s}
.avh-streak{display:flex;flex-direction:column;gap:5px;padding-left:14px}
.avh-streak-k{font:500 11.5px/1.2 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#686C72}
.avh-streak-k b{font-weight:600;color:#161618}
.avh-dots{gap:0;margin-left:-5px}
.avh-dot{display:grid;place-items:center;width:15px;height:18px}
.av-dot.is-future{background:rgba(143,141,134,.14)}
.av-dot.is-open{background:rgba(143,141,134,.3)}
.tr-chips{display:flex;flex-wrap:wrap;gap:7px}
.tr-chips button{min-height:40px;padding:0 15px;border:1px solid var(--hair);border-radius:99px;background:rgba(255,255,255,.7);font:600 13px/1 var(--sans);color:var(--ti3)}
.tr-chips button.is-on{background:var(--ink);color:#FBF9F4;border-color:var(--ink)}
/* forge (top of the post-run analysis) */
.fg{margin:0 0 12px}
.fg-head{margin:2px 2px 8px;font:500 12.5px/1.3 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#6E6C65}
.fg-head .serif{font-size:20px;color:#161618;letter-spacing:-.005em}
.fg-stage{position:relative;height:min(34vh,280px);border-radius:26px;background:radial-gradient(120% 90% at 30% 8%,#fff,rgba(255,255,255,0) 60%),linear-gradient(180deg,#F7F4EC,#EFEBE1);box-shadow:inset 0 1px .5px rgba(255,255,255,.9),inset 0 -20px 40px -30px rgba(45,38,28,.25)}
.fg-dna{position:absolute;inset:0}
.fg-kind{display:flex;align-items:center;gap:9px;margin:12px 2px 0;font:400 19px/1.25 "Instrument Serif",ui-serif,Georgia,serif;color:#4F4D48}
.fg-kind i{width:13px;height:13px;border-radius:3px;transform:rotate(45deg);flex:none;background:linear-gradient(135deg,#a9dcb9,#68B984 45%,#2D6A4F)}
.fg-kind.is-night i{background:linear-gradient(135deg,#6d7271,#1d2221)}
.fg-kind.is-frost i{background:linear-gradient(135deg,#fff,#d6e3e6 50%,#a9bcc0)}
.fg-kind.is-pr i{background:linear-gradient(135deg,#f6e4c4,#C8A97E 50%,#8d6c3f)}
.fg-cond{padding:10px 0 0}
.fg-cond button{display:inline-flex;align-items:center;gap:6px}
.fg-cond .fg-relic{margin-left:auto;background:#161618;color:#FBF9F4;border-color:#161618}
.fg-facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:12px 0 0}
.fg-facts div{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:18px;background:rgba(255,255,255,.7);border:1px solid rgba(28,25,23,.06);box-shadow:inset 0 1px .5px rgba(255,255,255,.9)}
.fg-facts span{font:500 11px/1.2 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#8F8D86}
.fg-facts b{font:600 18px/1.15 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;letter-spacing:-.02em;color:#161618;white-space:nowrap}
/* community vessel */
.cv-stage{position:relative;height:250px;cursor:pointer}
.cv-cap{position:absolute;left:18px;top:16px;display:flex;flex-direction:column;gap:2px;pointer-events:none}
.cv-cap .serif{font-size:22px;line-height:1.05;color:#161618}
.cv-cap small{font:500 11.5px/1.3 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#8F8D86}
.cv-foot{position:absolute;left:18px;right:18px;bottom:14px;font:500 12.5px/1.35 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#6E6C65;pointer-events:none}
.cv-foot b{color:#161618;font-weight:600}
.cv-tip{position:absolute;z-index:3;transform:translate(-50%,-125%);display:flex;flex-direction:column;gap:2px;max-width:220px;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.88);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:inset 0 1px .5px rgba(255,255,255,.95),0 12px 26px -14px rgba(45,38,28,.35);font:500 12px/1.3 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#4F4D48;pointer-events:none;animation:fxTip .25s cubic-bezier(.22,1,.36,1)}
.cv-tip b{font-size:13px;color:#161618}
/* chat: pact spirit level, kintsugi */
.pl{margin:0 2px 14px;padding:12px 14px 10px;border-radius:22px;background:rgba(255,255,255,.72);-webkit-backdrop-filter:blur(20px) saturate(165%);backdrop-filter:blur(20px) saturate(165%);border:1px solid rgba(28,25,23,.06);box-shadow:inset 0 1px .5px rgba(255,255,255,.9),0 12px 26px -16px rgba(45,38,28,.22)}
.pl-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.pl-head .serif{font-size:19px;line-height:1.1;color:#161618}
.pl-head small{flex:none;font:600 11.5px/1.2 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#2D6A4F}
.pl-tube{--tilt:0;position:relative;margin:10px 4px 6px;height:34px;cursor:pointer}
.pl-glass{position:absolute;inset:0;border-radius:15px;overflow:hidden;background:linear-gradient(180deg,rgba(255,255,255,.95),rgba(236,240,234,.75));box-shadow:inset 0 1px .5px #fff,inset 0 -2px 6px rgba(45,38,28,.1),0 6px 14px -10px rgba(45,38,28,.3);transform:rotate(calc(var(--tilt) * -5deg))}
.pl-liquid{position:absolute;left:-12%;right:-12%;bottom:-2px;height:50%;overflow:hidden;background:linear-gradient(180deg,rgba(150,208,170,.5),rgba(45,106,79,.55));transform:rotate(calc(var(--tilt) * 5deg));transform-origin:50% 100%}
.pl-bubble{position:absolute;top:18%;left:calc(50% + var(--tilt) * 34%);width:34px;height:11px;margin-left:-17px;border-radius:50%;background:radial-gradient(ellipse at 40% 35%,#fff,rgba(255,255,255,.75) 55%,rgba(220,228,236,.35));box-shadow:0 0 0 1px rgba(143,141,134,.35),0 2px 4px -2px rgba(45,38,28,.3)}
.pl-mark{position:absolute;left:50%;top:5px;bottom:5px;border-left:1px solid rgba(143,141,134,.45)}
.pl-swirl{position:absolute;left:50%;top:50%;width:140px;height:140px;margin:-70px 0 0 -70px;border-radius:50%;background:conic-gradient(from 0deg,rgba(80,52,30,0),rgba(80,52,30,.6),rgba(80,52,30,0) 40%,rgba(120,84,52,.5) 60%,rgba(80,52,30,0));animation:plSwirl 9s linear infinite;mix-blend-mode:multiply;opacity:.6}
@keyframes plSwirl{to{transform:rotate(360deg)}}
.pl-ripple{position:absolute;right:0;top:50%}
.pl-ripple i{position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;border:1.5px solid rgba(104,185,132,.6);animation:plRip 1.6s ease-out infinite}
.pl-ripple i:nth-child(2){animation-delay:.8s}
@keyframes plRip{from{transform:scale(.2);opacity:1}to{transform:scale(1.6);opacity:0}}
.pl-foot{display:flex;justify-content:space-between;gap:6px;font:600 11.5px/1.2 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#6E6C65}
.kg{position:relative;min-height:66px;margin-top:10px;display:flex;align-items:flex-end;justify-content:flex-end}
.kg-cracks{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.kg-cracks path{fill:none;stroke:#C8A97E;stroke-width:1.6;stroke-linecap:round;filter:drop-shadow(0 0 2px rgba(200,169,126,.6));transition:opacity .9s,stroke-width .9s}
.kg.is-done .kg-cracks path{opacity:.3;stroke-width:3}
.kg-btn{position:relative;display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 13px;border-radius:99px;border:1px solid rgba(200,169,126,.5);background:rgba(246,228,196,.4);font:600 12.5px/1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#7a5a30}
.kg.is-done .kg-btn{background:#161618;color:#FBF9F4;border-color:#161618}
/* matches: condensation veil, resonance orb */
.vv{position:absolute;inset:0;z-index:3;border-radius:inherit;touch-action:pan-y;transition:opacity .8s ease}
.vv canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit}
.vv-hint{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:9px 14px;border-radius:99px;background:rgba(255,255,255,.7);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font:600 13px/1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#3D4148;pointer-events:none;transition:opacity .5s}
.vv.is-wiping .vv-hint{opacity:0}
.ro{display:flex;align-items:center;gap:12px;margin-top:12px;padding-top:12px;border-top:1px solid rgba(28,25,23,.07)}
.ro-orb{position:relative;flex:none;width:64px;height:64px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff,rgba(236,244,238,.8) 42%,rgba(190,222,201,.6) 75%,rgba(104,185,132,.45));box-shadow:inset 0 1px 1px #fff,inset 0 -6px 12px rgba(45,106,79,.18),0 10px 20px -12px rgba(45,38,28,.4);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;cursor:pointer;transition:scale .3s cubic-bezier(.34,1.32,.64,1)}
.ro-orb.is-on{scale:1.08}
.ro-orb canvas{position:absolute;inset:4px;width:calc(100% - 8px);height:calc(100% - 8px);border-radius:50%}
.ro-txt{display:flex;flex-direction:column;gap:2px;min-width:0}
.ro-txt b{font:600 13.5px/1.25 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#161618}
.ro-txt small{font:500 11.5px/1.3 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#8F8D86}
/* revier 3D */
.ht{position:absolute;inset:0;z-index:16;background:radial-gradient(120% 80% at 50% 30%,#FBF9F4,#EFEBE2)}
.ht-stage{position:absolute;inset:0}
.ht-cap{position:absolute;left:16px;right:64px;top:calc(var(--top,0px) + 116px);display:flex;flex-direction:column;gap:3px;pointer-events:none}
.ht-cap .serif{font-size:24px;line-height:1.05;color:#161618}
.ht-cap small{font:500 12px/1.3 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#6E6C65}
.ht-legend{position:absolute;left:16px;top:calc(var(--top,0px) + 196px);display:flex;flex-wrap:wrap;gap:6px 12px;font:600 11px/1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#6E6C65;pointer-events:none}
.ht-legend span{display:inline-flex;align-items:center;gap:5px}
.ht-legend i,.ht-col i{display:block;width:10px;height:10px;border-radius:3px}
.is-mine{background:linear-gradient(135deg,#bfe3cb,#68B984)}
.is-friend{background:linear-gradient(135deg,#f3e3c5,#C8A97E)}
.is-rival{background:linear-gradient(135deg,#fff,#dcd7cd)}
.is-frost{background:linear-gradient(135deg,#fff,#e6ebe8);box-shadow:inset 0 0 0 1px rgba(143,141,134,.35)}
.ht-close{position:absolute;right:14px;top:calc(var(--top,0px) + 112px);display:grid;place-items:center;width:40px;height:40px;border:0;border-radius:50%;background:rgba(255,255,255,.8);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:inset 0 1px .5px #fff,0 8px 18px -10px rgba(45,38,28,.35);color:#161618}
.ht-drawer{position:absolute;left:12px;right:12px;bottom:calc(var(--bot,0px) + 146px);padding:14px 16px 16px;border-radius:24px;background:rgba(255,255,255,.8);-webkit-backdrop-filter:blur(24px) saturate(165%);backdrop-filter:blur(24px) saturate(165%);border:1px solid rgba(28,25,23,.06);box-shadow:inset 0 1px .5px rgba(255,255,255,.9),0 18px 40px -18px rgba(45,38,28,.3);animation:fxTip .3s cubic-bezier(.22,1,.36,1)}
.ht-h{margin:0;font-size:22px;line-height:1.1;color:#161618}
.ht-sub{margin:4px 0 0;font:500 12.5px/1.35 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#6E6C65}
.ht-actions{display:flex;flex-direction:column;gap:8px;margin-top:12px}
.ht-actions .gs-ghost.is-on{background:#161618;color:#FBF9F4}
.ht-cores{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:10px 0 12px}
.ht-core{display:flex;gap:10px;align-items:flex-end}
.ht-core>span{display:flex;flex-direction:column;gap:3px;font:500 11.5px/1.35 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#6E6C65}
.ht-core>span b{font-size:12.5px;color:#161618}
.ht-col{position:relative;flex:none;display:flex;flex-direction:column-reverse;gap:2px;width:22px;height:120px;padding:3px;border-radius:8px;background:rgba(22,22,24,.05);overflow:hidden}
.ht-col i{width:100%;height:8px;border-radius:2px}
.ht-col u{position:absolute;left:-2px;right:-2px;height:2px;background:#C8A97E;transform:rotate(-8deg)}
.ht-col b{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.75),rgba(255,255,255,.3))}
/* training: pace horizon, cadence hairline, ink bleed */
.ph{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;border-radius:inherit}
.ph-bezel{position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 calc(26px + var(--ph-k,.4) * 30px) calc(var(--ph-k,.4) * 6px) var(--ph-c,rgba(255,255,255,.6));animation:phBreathe 4s ease-in-out infinite}
.ph.is-fast{--ph-c:rgba(104,185,132,.55)}
.ph.is-even{--ph-c:rgba(220,228,236,.85)}
.ph.is-slow{--ph-c:rgba(200,169,126,.55)}
.ph.is-idle{--ph-c:rgba(143,141,134,.25)}
@keyframes phBreathe{0%,100%{opacity:.55}50%{opacity:1}}
.ph-cad{position:absolute;left:24px;right:24px;bottom:calc(var(--bot,0px) + 10px);height:10px;overflow:hidden;-webkit-mask:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent);mask:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent)}
.ph-cad i{position:absolute;left:0;top:0;width:200%;height:100%;background:repeating-linear-gradient(90deg,rgba(22,22,24,.38) 0 1px,transparent 1px 12.5%);background-size:12.5% 100%;animation:phCad linear infinite}
@keyframes phCad{to{transform:translateX(-50%)}}
.ph-ink{position:absolute;left:50%;top:42%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:radial-gradient(circle,rgba(104,185,132,.5),rgba(45,106,79,.18) 45%,rgba(45,106,79,0) 70%);animation:phInk 2.3s cubic-bezier(.16,.84,.3,1) forwards}
@keyframes phInk{0%{transform:scale(.2);opacity:1}100%{transform:scale(14);opacity:0}}
/* profile: twin crystal + glass spine */
.gst-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.pg{margin-top:12px}
.pg-twin-stage{position:relative;height:300px}
.pg-labels{position:absolute;inset:0;pointer-events:none}
.pg-label{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:5px 9px;border-radius:13px;background:rgba(255,255,255,.66);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 1px .5px rgba(255,255,255,.9),0 6px 14px -8px rgba(45,38,28,.25);font:600 10.5px/1.1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#4F4D48;letter-spacing:.01em;white-space:nowrap;pointer-events:auto;will-change:transform}
.pg-label b{font:600 15px/1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#161618}
.pg-twin-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 16px 14px}
.pg-cap{margin:0;display:flex;flex-direction:column;gap:3px;min-width:0}
.pg-cap .serif{font-size:21px;line-height:1.05;color:#161618}
.pg-cap small{font:500 11.5px/1.3 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#8F8D86}
.pg-chip{display:inline-flex;flex:none;align-items:center;gap:6px;height:36px;padding:0 13px;border-radius:99px;border:1px solid rgba(28,25,23,.08);background:rgba(255,255,255,.7);font:600 12.5px/1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#3D4148}
.pg-chip.is-on{background:#161618;color:#FBF9F4;border-color:#161618}
.pg-spine{position:relative}
.pg-spine-stage{position:relative;height:320px}
.pg-spine-side{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:16px 18px;pointer-events:none}
.pg-spine-side .pg-cap{max-width:58%}
.pg-spine-side .pg-focus{align-self:flex-start;padding:6px 11px;border-radius:12px;background:rgba(255,255,255,.66);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 1px .5px rgba(255,255,255,.9)}
.pg-focus{margin:0;font:600 13px/1.35 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#2D6A4F}
.pg-week{padding:0 16px calc(var(--bot,12px) + 18px)}
.pg-week-title{font-size:25px}
.pg-week .fg-facts{padding:12px 0 0}
.pg-week-cta{margin-top:14px}
`;

if (typeof document !== 'undefined' && !document.getElementById('avran-css')) {
  const s = document.createElement('style');
  s.id = 'avran-css';
  s.textContent = AVRAN_CSS + APP_CSS;
  document.head.appendChild(s);
}
export {};
