/* Der Start-Bildschirm. Er steht fest im HTML, damit er schon im ersten Bild da ist, bevor die App geladen hat.
   Bewegt werden nur Deckkraft, Verschiebung, Größe und Schärfe. Das rechnet der Grafikchip, auch im Stromsparmodus und während die App startet.
   Nur 1x pro Sitzung. Der Abgang steht in start.js. */
import fs from 'node:fs';
import { ZEIT } from './zeiten.js';

const hier = new URL('./', import.meta.url); const b64 = (f) => `data:image/webp;base64,${fs.readFileSync(new URL(f, hier)).toString('base64')}`;
/** „orcaloo“ als Pfad: runde, sehr schlanke Buchstaben, die den Kreis des Orcas aufgreifen (Outfit, SIL Open Font License) */
const WORT = { kasten: [44.3, -702.9, 3340.6, 712.9], x: 475.7, pfad: 'M285.3 10Q217.4 10 162.9 -22.4Q108.4 -54.9 76.3 -110.4Q44.3 -166 44.3 -234.6Q44.3 -302.4 76.3 -357Q108.4 -411.6 162.9 -443.7Q217.4 -475.7 285.3 -475.7Q352.7 -475.7 407.2 -443.8Q461.7 -411.9 493.8 -357.2Q525.9 -302.4 525.9 -234.6Q525.9 -165.3 493.8 -110.1Q461.7 -54.9 407.2 -22.4Q352.7 10 285.3 10ZM285.3 -41.1Q338.4 -41.1 380.2 -66.4Q422.1 -91.7 446.3 -135.7Q470.6 -179.8 470.6 -235.3Q470.6 -289.4 446.2 -332.1Q421.8 -374.8 380.1 -399.7Q338.4 -424.6 285.3 -424.6Q232.4 -424.6 190.3 -399.7Q148.1 -374.8 123.8 -332.1Q99.5 -289.4 99.5 -234.6Q99.5 -179 123.8 -135.4Q148.1 -91.7 190.3 -66.4Q232.4 -41.1 285.3 -41.1Z M656.5 0V-465.7H710.2V0ZM710.2 -277 684.4 -286.7Q684.4 -375.6 729.1 -425.7Q773.9 -475.7 847.4 -475.7Q881.9 -475.7 911.3 -463.5Q940.6 -451.2 965.6 -424.3L930 -386.7Q911.3 -407.1 889.2 -415.9Q867.2 -424.8 838.3 -424.8Q781.6 -424.8 745.9 -386.9Q710.2 -349 710.2 -277Z M1253.6 10Q1185.4 10 1130.8 -22.3Q1076.1 -54.6 1044.2 -110.1Q1012.3 -165.7 1012.3 -234.3Q1012.3 -302.4 1044.2 -357.2Q1076.1 -411.9 1130.8 -443.8Q1185.4 -475.7 1253.6 -475.7Q1305.3 -475.7 1350.2 -456.4Q1395.2 -437 1427 -402L1391.4 -366.1Q1366.1 -393.9 1330.5 -409.3Q1295 -424.6 1253.6 -424.6Q1200.4 -424.6 1158.3 -399.7Q1116.1 -374.8 1091.8 -332.1Q1067.5 -289.4 1067.5 -234.3Q1067.5 -178.8 1091.8 -135.2Q1116.1 -91.7 1158.3 -66.4Q1200.4 -41.1 1253.6 -41.1Q1295.7 -41.1 1331.6 -56.5Q1367.5 -71.8 1393.5 -100.4L1429.2 -64.4Q1396.6 -28.7 1350.9 -9.4Q1305.3 10 1253.6 10Z M1743.8 10Q1676.7 10 1623.5 -21.9Q1570.3 -53.9 1539.4 -108.6Q1508.5 -163.3 1508.5 -231.9Q1508.5 -300.7 1539.4 -355.8Q1570.3 -410.9 1623.1 -443.3Q1676 -475.7 1742.4 -475.7Q1796 -475.7 1838.5 -455.1Q1881 -434.4 1908.5 -397Q1936 -359.6 1943.8 -309V-157.5Q1935.2 -106.9 1907.9 -69.1Q1880.5 -31.3 1838.6 -10.6Q1796.7 10 1743.8 10ZM1751.8 -40.6Q1830.7 -40.6 1877.8 -93.3Q1924.9 -146.1 1924.9 -232.2Q1924.9 -290.1 1903.3 -333.5Q1881.6 -376.8 1842.2 -401Q1802.8 -425.2 1750.4 -425.2Q1696.2 -425.2 1654.3 -400.3Q1612.4 -375.4 1588.1 -332Q1563.8 -288.7 1563.8 -232.9Q1563.8 -177 1588.1 -133.7Q1612.4 -90.4 1655 -65.5Q1697.6 -40.6 1751.8 -40.6ZM1922.2 0V-124.7L1934 -239.6L1922.2 -352V-465.7H1975.9V0Z M2136.5 0V-702.9H2190.2V0Z M2562.3 10Q2494.4 10 2439.9 -22.4Q2385.4 -54.9 2353.3 -110.4Q2321.3 -166 2321.3 -234.6Q2321.3 -302.4 2353.3 -357Q2385.4 -411.6 2439.9 -443.7Q2494.4 -475.7 2562.3 -475.7Q2629.7 -475.7 2684.2 -443.8Q2738.7 -411.9 2770.8 -357.2Q2802.9 -302.4 2802.9 -234.6Q2802.9 -165.3 2770.8 -110.1Q2738.7 -54.9 2684.2 -22.4Q2629.7 10 2562.3 10ZM2562.3 -41.1Q2615.4 -41.1 2657.2 -66.4Q2699.1 -91.7 2723.3 -135.7Q2747.6 -179.8 2747.6 -235.3Q2747.6 -289.4 2723.2 -332.1Q2698.8 -374.8 2657.1 -399.7Q2615.4 -424.6 2562.3 -424.6Q2509.4 -424.6 2467.3 -399.7Q2425.1 -374.8 2400.8 -332.1Q2376.5 -289.4 2376.5 -234.6Q2376.5 -179 2400.8 -135.4Q2425.1 -91.7 2467.3 -66.4Q2509.4 -41.1 2562.3 -41.1Z M3144.3 10Q3076.4 10 3021.9 -22.4Q2967.4 -54.9 2935.3 -110.4Q2903.3 -166 2903.3 -234.6Q2903.3 -302.4 2935.3 -357Q2967.4 -411.6 3021.9 -443.7Q3076.4 -475.7 3144.3 -475.7Q3211.7 -475.7 3266.2 -443.8Q3320.7 -411.9 3352.8 -357.2Q3384.9 -302.4 3384.9 -234.6Q3384.9 -165.3 3352.8 -110.1Q3320.7 -54.9 3266.2 -22.4Q3211.7 10 3144.3 10ZM3144.3 -41.1Q3197.4 -41.1 3239.2 -66.4Q3281.1 -91.7 3305.3 -135.7Q3329.6 -179.8 3329.6 -235.3Q3329.6 -289.4 3305.2 -332.1Q3280.8 -374.8 3239.1 -399.7Q3197.4 -424.6 3144.3 -424.6Q3091.4 -424.6 3049.3 -399.7Q3007.1 -374.8 2982.8 -332.1Q2958.5 -289.4 2958.5 -234.6Q2958.5 -179 2982.8 -135.4Q3007.1 -91.7 3049.3 -66.4Q3091.4 -41.1 3144.3 -41.1Z' };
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
@keyframes st-da{0%{opacity:0}100%{opacity:1}}
@keyframes st-scharf{0%{filter:blur(11px)}100%{filter:blur(0)}}
@keyframes st-feder{${feder()}}
@keyframes st-licht{0%{transform:translate3d(-110%,0,0) rotate(24deg)}100%{transform:translate3d(215%,0,0) rotate(24deg)}}
@keyframes st-gegen{0%{transform:rotate(-24deg) translate3d(63.8%,0,0)}100%{transform:rotate(-24deg) translate3d(-124.7%,0,0)}}
@keyframes st-wort{0%{opacity:0;transform:translate3d(-50%,5px,0)}100%{opacity:1;transform:translate3d(-50%,0,0)}}
@keyframes st-satz{0%{opacity:0}100%{opacity:.85}}
.orca-leise{opacity:.45}
.orca-gelandet .orca-leise{animation:orca-leise .9s cubic-bezier(.4,0,.2,1) .25s backwards}
@keyframes orca-leise{0%{opacity:1}100%{opacity:.45}}
.orca-fliegt [data-orca-ziel]{opacity:0!important}
@media (prefers-reduced-motion:reduce){#start .se,#start .sw svg{animation:st-da .3s ease-out both}#start .sw svg{transform:translate3d(-50%,0,0)}#start .sl{display:none}}
`;

/** satz = [de, en, fr] */
export function startHtml(satz) {
  const [x, y, w, h] = WORT.kasten; const hoehe = (17 * h) / WORT.x; const breite = (17 * w) / WORT.x; const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  return `<div id="start" aria-hidden="true"><div class="sg"></div><div class="sx"><div class="sy"><div class="ss"><div class="se"><img src="${b64('start-orca.webp')}" alt="" decoding="sync"><div class="sl"><i><img src="${b64('start-glanz.webp')}" alt="" decoding="sync"></i></div></div></div></div></div><div class="sw"><svg width="${breite.toFixed(1)}" height="${hoehe.toFixed(1)}" viewBox="${x} ${y} ${w} ${h}"><defs><linearGradient id="st-v" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#1B1B1F"/><stop offset="1" stop-color="#74747C"/></linearGradient></defs><path d="${WORT.pfad}" fill="url(#st-v)"/></svg></div></div>
<script>(function(){var d=document,e=d.getElementById('start'),h=d.documentElement,neu=1,erst=0;
try{if(sessionStorage.getItem('orcaloo.start'))neu=0;else sessionStorage.setItem('orcaloo.start','1')}catch(x){}
if(!neu){e.remove();return}
h.classList.add('orca-fliegt');
try{if(!localStorage.getItem('orcaloo.da')){erst=1;localStorage.setItem('orcaloo.da','1')}}catch(x){}
if(erst){var l='';try{l=localStorage.getItem('cadence.v2.lang')||''}catch(x){}l=(l||navigator.language||'').slice(0,2).toLowerCase();var p=d.createElement('p');p.textContent=${js(satz)}[l==='de'?0:l==='fr'?2:1];e.querySelector('.sw').appendChild(p)}
requestAnimationFrame(function(){window.__start=performance.now()});
var n=setInterval(function(){var r=d.getElementById('root').firstElementChild;if(!d.getElementById('start'))clearInterval(n);else if(r&&r.id!=='boot'){clearInterval(n);d.getElementById('start').remove();h.classList.remove('orca-fliegt')}},7000)})()</script>`;
}
