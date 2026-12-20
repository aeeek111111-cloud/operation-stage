/* Shared AVRAN tokens, genome host, studio sheet and breath ritual (from the Living Genome build). */
export const AVRAN_CSS = `
:root{
  --alab:#FBF9F4;--alab2:#F5F3EB;--ink:#161618;--ti:#8F8D86;--ti2:#6E6C65;--ti3:#4F4D48;
  --matcha:#68B984;--emerald:#2D6A4F;--champ:#C8A97E;--bronze:#B08D57;--silver:#A8ACB2;--obsidian:#232327;--platinum:#DCE4EC;
  --glass:rgba(255,255,255,.70);--hair:rgba(28,25,23,.06);
  --amb-a:rgba(236,226,206,.66);--amb-b:rgba(236,226,206,.40);
  --spec:inset 0 1px .5px rgba(255,255,255,.9);
  --lift:0 18px 40px -18px rgba(45,38,28,.10),0 4px 12px -4px rgba(45,38,28,.05);
  --paper:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .42 0 0 0 0 .37 0 0 0 0 .30 0 0 0 .045 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
  --sans:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter Variable",Inter,system-ui,sans-serif;
  --serif:"Instrument Serif","New York",ui-serif,Georgia,serif;
}
:root[data-daypart=morning]{--alab:#FCFBF7;--alab2:#F6F5EE;--amb-a:rgba(240,236,222,.6);--amb-b:rgba(232,240,233,.36)}
:root[data-daypart=evening]{--alab:#FAF6EE;--alab2:#F3ECDF;--amb-a:rgba(242,222,190,.62);--amb-b:rgba(240,216,180,.42)}
.av-card{position:relative;background:var(--glass);-webkit-backdrop-filter:blur(24px) saturate(165%);backdrop-filter:blur(24px) saturate(165%);border:1px solid var(--hair);box-shadow:var(--spec),var(--lift);border-radius:30px}
.av-hero-wrap{position:relative;margin:16px 16px 0}
.av-hero-wrap::before{content:"";position:absolute;inset:22px 18px -4px;border-radius:30px;box-shadow:0 30px 46px -24px rgba(45,38,28,.22);animation:avBreath 10s ease-in-out infinite;pointer-events:none}
@keyframes avBreath{0%,100%{transform:scale(.982);opacity:.6}50%{transform:scale(1.018);opacity:1}}
.av-hero{padding:14px 16px 16px;z-index:1}
.av-hero-row{display:grid;grid-template-columns:minmax(0,1.06fr) minmax(0,1fr);gap:6px;align-items:center;position:relative}
.av-hero-dna{position:relative;aspect-ratio:1/1.08;margin:-10px -6px -6px -14px}
.av-scope-tag{position:absolute;left:4px;bottom:-2px;z-index:3;border:0;border-radius:99px;padding:6px 10px;font:600 11px/1 var(--sans);color:var(--ti3);background:rgba(255,255,255,.78);box-shadow:var(--spec),0 4px 10px -6px rgba(45,38,28,.3)}
.av-metrics{display:flex;flex-direction:column;gap:10px;transition:opacity .9s ease,filter .9s ease}
.is-zen .av-metrics{opacity:0;filter:blur(6px)}
.is-zen .av-rest,.is-zen .av-cta{opacity:.24;transition:opacity .9s}
.av-metric{display:flex;flex-direction:column;gap:1px}
.av-label{font:500 12px/1.2 var(--sans);color:var(--ti)}
.av-value{font:600 19px/1.15 var(--sans);letter-spacing:-.02em;color:var(--ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.av-goal{font-size:12.5px;font-weight:500;letter-spacing:0;color:var(--ti2)}
.av-metric.is-done .av-value{color:var(--emerald)}
.av-streak{display:flex;flex-direction:column;gap:6px;padding-top:1px}
.av-dots{display:flex;gap:7px}
.av-dot{width:7px;height:7px;border-radius:50%;background:rgba(143,141,134,.22);box-shadow:inset 0 0 0 .5px rgba(28,25,23,.06)}
.av-dot.is-run{background:radial-gradient(circle at 35% 30%,#bfe6cb,var(--matcha) 55%,var(--emerald))}
.av-dot.is-rest{background:radial-gradient(circle at 35% 30%,#6b6b70,var(--obsidian))}
.av-dot.is-missed{background:rgba(143,141,134,.12)}
.av-dot.is-today{box-shadow:0 0 0 2px var(--alab),0 0 0 3px rgba(143,141,134,.55)}
.av-cta{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:52px;margin-top:10px;border:0;border-radius:99px;background:linear-gradient(180deg,#2A2A2D,var(--ink) 62%);color:#FBF9F4;font:600 15.5px/1 var(--sans);letter-spacing:-.01em;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 12px 26px -12px rgba(45,38,28,.6);transition:transform .18s cubic-bezier(.22,1,.36,1),box-shadow .18s}
.av-cta:active{transform:scale(.985);box-shadow:inset 0 1px 0 rgba(220,228,236,.5),inset 0 -1px 0 rgba(255,255,255,.06),0 6px 14px -8px rgba(45,38,28,.6)}
.av-cta:disabled{background:#DAD7CF;color:#9a978f;box-shadow:none}
/* ------------------------------------------------------------ genome host -- */
.gn-host{position:relative}
.gn-stage{position:absolute;inset:0;outline:none;border-radius:24px;-webkit-tap-highlight-color:transparent}
.gn-stage:focus-visible{box-shadow:0 0 0 2px rgba(45,106,79,.5)}
.gn-stage canvas{display:block;width:100%;height:100%}
.gn-still{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity .25s}
.gn-melt{position:absolute;z-index:5;width:116px;height:116px;margin:-58px 0 0 -58px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;pointer-events:none;background:radial-gradient(circle,rgba(253,252,248,.93) 0 52%,rgba(253,252,248,.78) 66%,rgba(253,252,248,0) 71%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.9),inset 0 -6px 14px rgba(104,185,132,.22),0 10px 24px -12px rgba(45,38,28,.4);animation:gnMelt .32s cubic-bezier(.22,1,.36,1)}
@keyframes gnMelt{from{transform:scale(.4);opacity:0}}
.gn-melt-k{font:600 9.5px/1 var(--sans);letter-spacing:.14em;text-transform:uppercase;color:var(--ti)}
.gn-melt-v{font:600 11.5px/1.25 var(--sans);color:var(--ink);font-variant-numeric:tabular-nums}
.gn-loupe{position:absolute;z-index:6;left:var(--lx);top:var(--ly);transform:translate(-50%,-112%);display:flex;flex-direction:column;align-items:center;gap:6px;animation:gnLoupe .36s cubic-bezier(.22,1,.36,1)}
@keyframes gnLoupe{from{transform:translate(-50%,-100%) scale(.6);opacity:0}}
.gn-loupe-glass{position:relative;width:132px;height:132px;border-radius:50%;overflow:hidden;background:var(--alab);box-shadow:0 0 0 3px #fff,0 0 0 4px rgba(28,25,23,.12),0 18px 34px -14px rgba(45,38,28,.5),inset 0 0 18px rgba(255,255,255,.8)}
.gn-loupe-glass canvas{width:100%;height:100%;display:block;transform:scale(1.04)}
.gn-loupe-glass::after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(120% 80% at 30% 18%,rgba(255,255,255,.55),rgba(255,255,255,0) 40%),radial-gradient(circle,rgba(0,0,0,0) 62%,rgba(45,38,28,.16) 100%)}
.gn-loupe-scale{position:absolute;inset:0;stroke:rgba(22,22,24,.35);stroke-width:.4}
.gn-loupe-cap{display:flex;flex-direction:column;align-items:center;gap:1px;padding:7px 11px;border-radius:14px;background:rgba(255,255,255,.86);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:var(--spec),0 8px 18px -10px rgba(45,38,28,.4);font:500 10.5px/1.3 var(--sans);color:var(--ti3);white-space:nowrap;font-variant-numeric:tabular-nums}
.gn-loupe-cap b{font:600 10px/1.2 var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--ti)}

/* --------------------------------------------------------- studio sheet -- */
.gs-title{display:flex;align-items:center;gap:8px}
.gs-title .serif{font-size:23px;letter-spacing:-.005em}
.gs-preview{padding:3px 8px;border-radius:99px;background:rgba(200,169,126,.18);color:#8a6a3d;font:600 10.5px/1 var(--sans);letter-spacing:.04em}
.gs-icon{display:grid;place-items:center;width:34px;height:34px;border:0;border-radius:50%;background:rgba(22,22,24,.05);color:var(--ink)}
.gs-body{display:flex;flex-direction:column;overflow:hidden!important;padding-bottom:0!important}
.gs-stage{position:relative;flex:none;height:min(46vh,430px);margin:0 8px;border-radius:28px;background:radial-gradient(80% 70% at 50% 46%,#fff 0,rgba(255,255,255,.6) 50%,rgba(255,255,255,0) 75%)}
.gs-dna{position:absolute;inset:0}
.gs-scope{position:absolute;left:50%;top:6px;transform:translateX(-50%);z-index:4;display:flex;padding:3px;border-radius:99px;background:rgba(255,255,255,.66);-webkit-backdrop-filter:blur(18px) saturate(160%);backdrop-filter:blur(18px) saturate(160%);border:1px solid var(--hair);box-shadow:var(--spec),0 6px 16px -10px rgba(45,38,28,.35)}
.gs-scope button{min-width:66px;height:32px;border:0;border-radius:99px;background:none;font:600 12.5px/1 var(--sans);color:var(--ti2);transition:background .3s,color .3s}
.gs-scope button.is-on{background:#fff;color:var(--ink);box-shadow:0 1px 1px rgba(22,22,24,.06),0 6px 14px -8px rgba(45,38,28,.35)}
.gs-scrub{position:absolute;right:2px;top:48px;bottom:34px;z-index:4;display:flex;flex-direction:column;align-items:center;gap:6px}
.gs-rail{position:relative;flex:1;width:38px;border-radius:19px;background:linear-gradient(90deg,rgba(255,255,255,.5),rgba(255,255,255,.82));border:1px solid var(--hair);box-shadow:var(--spec);touch-action:none;cursor:ns-resize}
.gs-rail::before{content:"";position:absolute;left:50%;top:10px;bottom:10px;width:1px;background:repeating-linear-gradient(180deg,rgba(143,141,134,.55) 0 1px,transparent 1px 6px)}
.gs-tick{position:absolute;left:0;right:0;transform:translateY(-50%);text-align:center;font:600 9.5px/1 var(--sans);color:var(--ti2);background:rgba(251,249,244,.92);margin:0 6px;padding:2px 0;border-radius:6px}
.gs-tick.is-future{color:rgba(143,141,134,.55)}
.gs-thumb{position:absolute;left:3px;right:3px;height:6px;margin-top:-3px;border-radius:4px;background:linear-gradient(180deg,#3a3a3e,var(--ink));box-shadow:0 0 0 2px #fff,0 4px 10px -3px rgba(45,38,28,.5)}
.gs-now{border:0;border-radius:99px;padding:6px 9px;background:var(--ink);color:#FBF9F4;font:600 10.5px/1 var(--sans)}
.gs-legend{position:absolute;left:12px;bottom:4px;z-index:3;display:flex;flex-wrap:wrap;gap:4px 10px;margin:0;font:500 10.5px/1.2 var(--sans);color:var(--ti)}
.gs-legend span{display:inline-flex;align-items:center;gap:3px}
.gs-panel{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:10px 16px calc(var(--bot,12px) + 22px);scrollbar-width:none}
.gs-panel::-webkit-scrollbar{display:none}
.gs-tabs{display:flex;gap:4px;padding:3px;border-radius:14px;background:rgba(22,22,24,.05)}
.gs-tabs button{flex:1;height:34px;border:0;border-radius:11px;background:none;font:600 13px/1 var(--sans);color:var(--ti2)}
.gs-tabs button.is-on{background:#fff;color:var(--ink);box-shadow:0 1px 1px rgba(22,22,24,.06),0 4px 10px -6px rgba(45,38,28,.3)}
.gs-sec{padding-top:12px}
.gs-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.gs-tile{display:flex;flex-direction:column;gap:2px;padding:10px 11px;border-radius:18px;background:rgba(255,255,255,.7);border:1px solid var(--hair);box-shadow:var(--spec)}
.gs-tile span{font:500 11px/1.2 var(--sans);color:var(--ti)}
.gs-tile b{font:600 17px/1.15 var(--sans);letter-spacing:-.02em;color:var(--ink);white-space:nowrap}
.gs-tile small{font:500 11px/1.2 var(--sans);color:var(--ti2)}
.gs-h{margin:18px 2px 8px;font:400 21px/1.1 var(--serif);color:var(--ink)}
.gs-runs{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.gs-runs li{display:flex;align-items:center;gap:11px;padding:9px 8px 9px 12px;border-radius:16px;background:rgba(255,255,255,.62);border:1px solid var(--hair)}
.gs-runs li span{flex:1;display:flex;flex-direction:column;gap:2px;font-family:var(--sans)}
.gs-runs b{font:600 14px/1.2 var(--sans);font-variant-numeric:tabular-nums}
.gs-runs small{font:500 12px/1.2 var(--sans);color:var(--ti2);font-variant-numeric:tabular-nums}
.gs-gem{width:14px;height:14px;border-radius:4px;transform:rotate(45deg);flex:none}
.gs-gem.is-standard{background:linear-gradient(135deg,#a9dcb9,var(--matcha) 45%,var(--emerald))}
.gs-gem.is-night{background:linear-gradient(135deg,#6d7271,#1d2221)}
.gs-gem.is-frost{background:linear-gradient(135deg,#fff,#d6e3e6 50%,#a9bcc0)}
.gs-gem.is-pr{background:linear-gradient(135deg,#f6e4c4,var(--champ) 50%,#8d6c3f)}
.gs-empty{margin:4px 2px;font:400 18px/1.3 var(--serif);color:var(--ti2)}
.gs-chips,.gs-dock{display:flex;flex-wrap:wrap;gap:7px}
.gs-chips button,.gs-dock button{display:inline-flex;align-items:center;gap:6px;min-height:38px;padding:0 13px;border:1px solid var(--hair);border-radius:99px;background:rgba(255,255,255,.66);box-shadow:var(--spec);font:600 12.5px/1 var(--sans);color:var(--ti3);transition:transform .18s cubic-bezier(.22,1,.36,1),background .25s}
.gs-chips button:active,.gs-dock button:active{transform:scale(.97)}
.gs-chips button.is-on,.gs-dock button.is-on{background:var(--ink);color:#FBF9F4;border-color:var(--ink)}
.gs-dock button:disabled{opacity:.4}
.gs-sw{width:22px;height:13px;border-radius:7px;background:rgba(143,141,134,.32);position:relative;flex:none;transition:background .25s}
.gs-sw::after{content:"";position:absolute;left:1.5px;top:1.5px;width:10px;height:10px;border-radius:50%;background:#fff;transition:transform .25s cubic-bezier(.22,1,.36,1)}
.is-on .gs-sw{background:var(--matcha)}
.is-on .gs-sw::after{transform:translateX(9px)}
.gs-note{display:flex;align-items:center;gap:6px;margin:10px 2px;font:500 12.5px/1.4 var(--sans);color:var(--ti2)}
.gs-relic{display:grid;place-items:center;margin:8px auto 12px;width:min(62%,250px);aspect-ratio:9/16;border-radius:18px;overflow:hidden;background:#F7F4EC;box-shadow:var(--spec),0 20px 40px -20px rgba(45,38,28,.45)}
.gs-relic img{width:100%;height:100%;object-fit:cover;display:block}
.gs-relic-ph{font-size:34px;letter-spacing:.2em;color:rgba(22,22,24,.25)}
.gs-relic-actions{display:flex;flex-direction:column;gap:8px}
.gs-ghost{display:flex;align-items:center;justify-content:center;gap:7px;height:48px;border:1px solid var(--hair);border-radius:99px;background:rgba(255,255,255,.7);box-shadow:var(--spec);font:600 14.5px/1 var(--sans);color:var(--ink)}

/* --------------------------------------------------------------- training -- */
.tr-ritual{display:flex;flex-direction:column;align-items:center;padding:8px 20px 20px;text-align:center}
.tr-kicker{margin:4px 0 0;font:500 13px/1.3 var(--sans);color:var(--ti2)}
.tr-orb-wrap{position:relative;width:min(70vw,270px);aspect-ratio:1;margin:18px 0 6px;display:grid;place-items:center}
.tr-ring{position:absolute;inset:0;transform:rotate(-90deg)}
.tr-ring circle{fill:none;stroke:rgba(143,141,134,.22);stroke-width:1.2}
.tr-ring .tr-ring-on{stroke:var(--emerald);stroke-linecap:round}
.tr-orb{width:78%;aspect-ratio:1;border-radius:50%;position:relative;background:radial-gradient(circle at 34% 28%,#fff 0,rgba(255,255,255,.4) 18%,rgba(193,228,204,.55) 46%,rgba(104,185,132,.55) 72%,rgba(45,106,79,.6) 100%);box-shadow:inset 0 -18px 40px rgba(45,106,79,.35),inset 0 10px 24px rgba(255,255,255,.7),0 30px 50px -26px rgba(45,106,79,.5);will-change:transform}
.tr-orb i{position:absolute;left:18%;top:13%;width:30%;height:16%;border-radius:50%;background:rgba(255,255,255,.75);filter:blur(2px);transform:rotate(-24deg)}
.tr-phase{margin:10px 0 0;font:400 34px/1.1 var(--serif);color:var(--ink)}
.tr-phase .tnum{font-family:var(--sans);font-size:22px;color:var(--ti2);margin-left:6px}
.tr-hint{max-width:320px;margin:8px auto 0;font:500 13px/1.45 var(--sans);color:var(--ti2)}
.tr-actions{width:100%;max-width:420px;display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:18px}
.tr-link{border:0;background:none;padding:10px;font:600 14px/1.2 var(--sans);color:var(--emerald)}
.tr-check{display:flex;align-items:center;gap:8px;font:500 13px/1.2 var(--sans);color:var(--ti2)}
.tr-check input{width:18px;height:18px;accent-color:var(--emerald)}
`;
