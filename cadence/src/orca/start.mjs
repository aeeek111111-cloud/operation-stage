/* Der Start-Bildschirm. Er steht fest im HTML, damit er schon im ersten Bild da ist, bevor die App geladen hat.
   Bewegt werden nur Deckkraft, Verschiebung, Größe und Schärfe. Das rechnet der Grafikchip, auch im Stromsparmodus und während die App startet.
   Nur 1x pro Sitzung. Der Abgang steht in start.js. */
import fs from 'node:fs';
import { WORT } from './wort.js';
import { ZEIT } from './zeiten.js';
import { BRAND } from '../../brand.js';

const hier = new URL('./', import.meta.url); const b64 = (f) => `data:image/webp;base64,${fs.readFileSync(new URL(f, hier)).toString('base64')}`;
/* .sl ist ein schräges Fenster, das von links nach rechts über den Orca wandert. Die Lichtkarte darin (.sl i) wandert genau entgegen und bleibt so auf dem Orca liegen:
   Es fährt kein weißer Balken darüber, sondern die Spiegelungen, die im Glas ohnehin da sind, leuchten der Reihe nach auf. */
/** Eine echte Feder von 0,93 auf 1 als Stützpunkte: schnell heran, ein Hauch darüber, dann ruhig */
const feder = () => { const z = 0.66; const w = (2 * Math.PI) / 0.3; const wd = w * Math.sqrt(1 - z * z); const p = []; for (let i = 0; i <= 14; i += 1) { const t = (i / 14) * (ZEIT.orca / 1000); const x = i === 14 ? 1 : 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t)); p.push(`${((i / 14) * 100).toFixed(2)}%{transform:scale(${(0.93 + 0.07 * x).toFixed(5)})}`); } return p.join(''); };

export const START_CSS = `
#start{position:fixed;inset:0;z-index:2147483000;overflow:hidden;--o:min(40vw,176px,30vh);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none}
#start div,#start i,#start img,#start svg,#start p{position:absolute;display:block;pointer-events:none}
#start .sg{inset:0;background:#FBFBFC}
#start .sx{left:50%;top:calc(50% - 30px);width:var(--o);height:var(--o);margin:calc(var(--o) / -2) 0 0 calc(var(--o) / -2)}
#start .sy,#start .ss,#start .se,#start .sx img,#start .sl i{inset:0;width:100%;height:100%}
#start .se{animation:st-da .24s linear both,st-scharf .36s cubic-bezier(.22,.61,.36,1) both,st-feder ${ZEIT.orca / 1000}s linear both}
#start .sl{top:-25%;left:-15%;width:58%;height:150%;overflow:hidden;-webkit-mask:linear-gradient(90deg,transparent,rgba(0,0,0,.28) 28%,#000 50%,rgba(0,0,0,.28) 72%,transparent);mask:linear-gradient(90deg,transparent,rgba(0,0,0,.28) 28%,#000 50%,rgba(0,0,0,.28) 72%,transparent);animation:st-licht ${ZEIT.glanz[1] / 1000}s cubic-bezier(.42,.08,.4,1) ${ZEIT.glanz[0] / 1000}s both}
#start .sl i{width:172.414%;height:66.667%;left:25.862%;top:16.667%;transform-origin:14% 50%;animation:st-gegen ${ZEIT.glanz[1] / 1000}s cubic-bezier(.42,.08,.4,1) ${ZEIT.glanz[0] / 1000}s both}
#start .sl img{inset:0;width:100%;height:100%}
#start .sw{left:0;right:0;top:calc(50% - 30px + var(--o) / 2);text-align:center}
#start .sw svg{left:50%;top:22px;overflow:visible;animation:st-wort ${ZEIT.wort[1] / 1000}s cubic-bezier(.22,.61,.36,1) ${ZEIT.wort[0] / 1000}s both}
#start .sw p{left:0;right:0;top:66px;margin:0;font:400 14px/20px -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;letter-spacing:.005em;color:#66666C;animation:st-satz ${ZEIT.satz[1] / 1000}s ease-out ${ZEIT.satz[0] / 1000}s both}
#start .si{left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 30px);margin:0;display:flex;align-items:center;justify-content:center;gap:6px;font:500 14px/20px -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#66666C;animation:st-da ${ZEIT.satz[1] / 1000}s ease-out ${ZEIT.wort[0] / 1000}s both}
#start .si svg{position:static}
@keyframes st-da{0%{opacity:0}100%{opacity:1}}
@keyframes st-scharf{0%{filter:blur(11px)}100%{filter:blur(0)}}
@keyframes st-feder{${feder()}}
@keyframes st-licht{0%{transform:translate3d(-110%,0,0) rotate(24deg)}100%{transform:translate3d(215%,0,0) rotate(24deg)}}
@keyframes st-gegen{0%{transform:rotate(-24deg) translate3d(63.8%,0,0)}100%{transform:rotate(-24deg) translate3d(-124.7%,0,0)}}
@keyframes st-wort{0%{opacity:0;transform:translate3d(-50%,5px,0)}100%{opacity:1;transform:translate3d(-50%,0,0)}}
@keyframes st-satz{0%{opacity:0}100%{opacity:.85}}
.orca-leise{opacity:.28}
.orca-gelandet .orca-leise{animation:orca-leise .9s cubic-bezier(.4,0,.2,1) .25s backwards}
@keyframes orca-leise{0%{opacity:1}100%{opacity:.28}}
.orca-fliegt [data-orca-ziel]{opacity:0!important}
@media (prefers-reduced-motion:reduce){#start .se,#start .sw svg{animation:st-da .3s ease-out both}#start .sw svg{transform:translate3d(-50%,0,0)}#start .sl{display:none}}
`;

/** satz = [de, en, fr] */
export function startHtml(satz) {
  const [x, y, w, h] = WORT.kasten; const hoehe = (17 * h) / WORT.x; const breite = (17 * w) / WORT.x; const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  return `<div id="start" aria-hidden="true"><div class="sg"></div><div class="sx"><div class="sy"><div class="ss"><div class="se"><img src="${b64('start-orca.webp')}" alt="" decoding="sync"><div class="sl"><i><img src="${b64('start-glanz.webp')}" alt="" decoding="sync"></i></div></div></div></div></div><div class="sw"><svg width="${breite.toFixed(1)}" height="${hoehe.toFixed(1)}" viewBox="${x} ${y} ${w} ${h}"><defs><linearGradient id="st-v" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#1B1B1F"/><stop offset="1" stop-color="#74747C"/></linearGradient></defs><path d="${WORT.pfad}" fill="url(#st-v)"/></svg></div><p class="si"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/></svg>@${BRAND.MACHER_IG}</p></div>
<script>(function(){var d=document,e=d.getElementById('start'),h=d.documentElement,neu=1,erst=0;
try{if(sessionStorage.getItem('orcaloo.start'))neu=0;else sessionStorage.setItem('orcaloo.start','1')}catch(x){}
if(!neu){e.remove();return}
h.classList.add('orca-fliegt');
try{if(!localStorage.getItem('orcaloo.da')){erst=1;localStorage.setItem('orcaloo.da','1')}}catch(x){}
if(erst){var l='';try{l=localStorage.getItem('cadence.v2.lang')||''}catch(x){}l=(l||navigator.language||'').slice(0,2).toLowerCase();var p=d.createElement('p');p.textContent=${js(satz)}[l==='de'?0:l==='fr'?2:1];e.querySelector('.sw').appendChild(p)}
requestAnimationFrame(function(){window.__start=performance.now()});
var n=setInterval(function(){var r=d.getElementById('root').firstElementChild;if(!d.getElementById('start'))clearInterval(n);else if(r&&r.id!=='boot'){clearInterval(n);d.getElementById('start').remove();h.classList.remove('orca-fliegt')}},7000)})()</script>`;
}
