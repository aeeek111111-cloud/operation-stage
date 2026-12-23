/* Liquid Glass, gemessen an Apples eigenen Bildern (Human Interface Guidelines, Stand Juni 2026).
   Auf Weiß ist Apples Glas fast unsichtbar: von oben nach unten 255 · 241 · 247 · 255, an den Enden 236, dazu eine Haarlinie,
   die oben und unten hell und an den Seiten dunkel ist. Genau diese Werte stehen hier (Wächter: tests/glas.test.ts).
   Glas gibt es nur für das, was schwebt oder was man drückt. Inhalte liegen flach auf Weiß. */
const FEDER = 'linear(0,.009,.035 2.1%,.141 4.4%,.723 12.9%,.938 16.7%,1.017 19.4%,1.067 22.4%,1.089 25.9%,1.081 30.3%,1.017 44.1%,.996 53%,.997 62%,1)';

/** Körper: oben ein weißer Lichtstreifen, darunter das tiefste Grau, unten wieder Weiß. Die Enden sind etwas dunkler. */
export const KOERPER = [
  'linear-gradient(90deg,rgba(0,0,0,.05),rgba(0,0,0,.026) 5px,rgba(0,0,0,.012) 11px,rgba(0,0,0,0) min(21px,42%),rgba(0,0,0,0) max(calc(100% - 21px),58%),rgba(0,0,0,.012) calc(100% - 11px),rgba(0,0,0,.026) calc(100% - 5px),rgba(0,0,0,.05))',
  'linear-gradient(180deg,rgba(0,0,0,0) 2px,rgba(0,0,0,.018) 3px,rgba(0,0,0,.034) min(5.5px,11%),rgba(0,0,0,.05) min(9.5px,19%),rgba(0,0,0,.055) min(12px,24%),rgba(0,0,0,.054) min(17px,34%),rgba(0,0,0,.039) 52%,rgba(0,0,0,.031) max(calc(100% - 15px),70%),rgba(0,0,0,.018) max(calc(100% - 10.5px),79%),rgba(0,0,0,0) max(calc(100% - 7px),86%))',
].join(',');
/** Haarlinie: oben und unten 213, an den Seiten 165 (Apple: 216 und 167). 0,67 px sind auf iPhones genau zwei Bildpunkte, in Safari wie in Chrome. */
const HAAR = 'inset .67px 0 0 0 rgba(0,0,0,.23),inset -.67px 0 0 0 rgba(0,0,0,.23),inset 0 0 0 .67px rgba(0,0,0,.165)';
const KANTE = `${HAAR},inset 0 2px .5px #fff,inset 0 5.5px 5px -3px rgba(255,255,255,.65),inset 0 -6px 5px -2px #fff`;
/** --hub: 0 in Ruhe, 1 unter dem Finger (druck.ts). Das Glas hebt sich, der Schatten wird tiefer. */
const SCHATTEN = '0 calc(8px + 4px*var(--hub,0)) calc(22px + 8px*var(--hub,0)) rgba(0,0,0,calc(.035 + .06*var(--hub,0)))';
/** Getöntes Glas (schwarz): flache Farbe, Licht nur an der oberen und unteren Kante */
const TON_KANTE = 'inset 0 1px .4px rgba(255,255,255,.4),inset 0 -1px .4px rgba(255,255,255,.34),inset 0 7px 7px -6px rgba(255,255,255,.2),inset 0 -7px 7px -6px rgba(255,255,255,.17),inset 0 0 0 .5px rgba(255,255,255,.1),0 0 0 .5px rgba(0,0,0,.16)';

/** Dickes Glas der Hauptknöpfe, gemessen am Vorbild der Startseite: ein Lichtbogen oben links, sein Gegenlicht unten rechts, heller Rand, weicher Schlagschatten. */
const DICK_DUNKEL = 'inset 0 0 0 .8px rgba(255,255,255,.3),inset 0 0 0 1.8px rgba(0,0,0,.28),inset 7px 7px 7px -6.5px rgba(255,255,255,.82),inset -7px -7px 7px -6.5px rgba(255,255,255,.66),inset 0 5px 6px -3px rgba(255,255,255,.17),0 0 0 .5px rgba(0,0,0,.4)';
const DICK_KLAR = 'inset 0 0 0 1.3px #fff,inset 0 0 1.2px 2px rgba(20,22,32,.1),inset 7px 7px 7px -5.5px #fff,inset -7px -7px 7px -5.5px #fff,inset -7px 7px 9px -7px rgba(20,22,32,.22),inset 7px -7px 9px -7px rgba(20,22,32,.14),0 0 0 .5px rgba(20,22,32,.075)';
const FALL = (a: number) => `0 calc(7px + 4px*var(--hub,0)) calc(15px + 8px*var(--hub,0)) -3px rgba(20,22,32,${a}),0 2px 4px -1px rgba(20,22,32,${(a * 0.45).toFixed(3)})`;

const KNOPF = 'button.ink.rounded-full:not([aria-pressed]):not([aria-checked]):not(.rauch):not(:disabled)';
export const GLAS_CSS = `
.cad{--feder:cubic-bezier(.34,1.42,.64,1)}
@supports (transition-timing-function:linear(0,1)){.cad{--feder:${FEDER}}}
:where(.ink,.soft,.chrome,.card.rounded-full){position:relative;isolation:isolate}
.ink,.pin-sel,.cad .cad-cluster.ink{color:#fff;border:0;background:linear-gradient(90deg,rgba(0,0,0,.14),rgba(0,0,0,0) min(18px,40%),rgba(0,0,0,0) max(calc(100% - 18px),60%),rgba(0,0,0,.14)),rgba(27,27,30,.96);box-shadow:${TON_KANTE},0 3px 7px -2px rgba(0,0,0,.2)}
.ink:disabled{color:#66666C;background:rgba(118,118,128,.14);box-shadow:none}
/* Klares Glas: Knöpfe, Chips, Leisten, Kartennadeln */
.soft,.pin:not(.pin-sel),.cad-cluster:not(.ink),.card.rounded-full,${KNOPF}{border:0;color:#111113;box-shadow:${KANTE},${SCHATTEN}}
/* Rauchglas und Klarglas in der dicken Fassung */
.ink.rauch:not(:disabled){background:linear-gradient(180deg,rgb(92,92,94),rgb(82,82,84) 11%,rgb(66,66,68) 25%,rgb(51,51,53) 43%,rgb(44,44,46) 62%,rgb(54,54,56) 80%,rgb(72,72,74));box-shadow:${DICK_DUNKEL},${FALL(0.4)}}
.soft.klar{background:linear-gradient(180deg,rgba(20,22,32,.03),rgba(20,22,32,.042));box-shadow:${DICK_KLAR},${FALL(0.2)}}
.soft[aria-pressed]{box-shadow:${KANTE},0 3px 8px rgba(0,0,0,.035)}
.soft,.card.rounded-full,${KNOPF}{background:${KOERPER},rgba(255,255,255,.56)}
.pin:not(.pin-sel),.cad-cluster:not(.ink){background:${KOERPER},rgba(255,255,255,.9)}
.pin,.cad-cluster{filter:drop-shadow(0 5px 8px rgba(0,0,0,.16))}
/* Schwebendes Glas: zerstreut, was darunter durchläuft, und biegt es am Rand (var(--linse), siehe linse.ts) */
.chrome,.glass-nav,.glass-ph{position:relative;isolation:isolate;border:0;background:none;color:#111113;box-shadow:${SCHATTEN}}
.chrome[aria-pressed]{box-shadow:0 3px 8px rgba(0,0,0,.05)}
.absolute.chrome,.absolute.glass-ph{position:absolute}
.chrome::before,.glass-nav::before,.glass-ph::before{content:"";position:absolute;inset:0;padding:0;border-radius:inherit;pointer-events:none;z-index:-1;-webkit-mask:none;mask:none}
.chrome::before,.glass-nav::before{background:${KOERPER},rgba(255,255,255,.66);box-shadow:${KANTE};-webkit-backdrop-filter:blur(11px) saturate(185%);backdrop-filter:blur(11px) saturate(185%)}
/* Große Flächen (gross): kein Verlauf im Körper, dafür mehr Trübung und ein tieferer Schatten, wie bei Apples Fenstern */
.chrome.gross{box-shadow:0 14px 40px rgba(0,0,0,.13)}
.chrome.gross::before{background:rgba(255,255,255,.76);box-shadow:${HAAR},inset 0 2.6px .5px #fff,inset 0 -2px .5px #fff;-webkit-backdrop-filter:blur(20px) saturate(180%);backdrop-filter:blur(20px) saturate(180%)}
.lg-svg .chrome:not(.gross)::before,.lg-svg .glass-nav::before{backdrop-filter:var(--linse,blur(11px) saturate(185%))}
.glass-nav{box-shadow:0 8px 24px rgba(0,0,0,.04)}
.glass-ph{color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.1)}
.glass-ph::before{background:rgba(0,0,0,.3);box-shadow:inset 0 .9px .3px rgba(255,255,255,.62),inset 0 -.9px .3px rgba(255,255,255,.42),inset 0 0 0 .5px rgba(255,255,255,.2);-webkit-backdrop-filter:blur(9px) saturate(170%);backdrop-filter:blur(9px) saturate(170%)}
/* In Ruhe liegt nur die Auswahl flach in der Bahn. Zu Glas wird sie erst unter dem Finger (tropfen.ts). */
.seg{background:rgba(118,118,128,.14)}
.tropfen{background:rgba(255,255,255,.97);box-shadow:0 0 0 .5px rgba(0,0,0,.035),0 2px 7px rgba(0,0,0,.07)}
.glass-nav .tropfen{background:rgba(255,255,255,.76);box-shadow:inset 0 0 0 .67px #fff,0 0 15px rgba(0,0,0,.055)}
.tropfen.fliesst{opacity:0}
:where(.gefasst){z-index:3}
.gefasst{transition:background-color .2s,color .2s,opacity .2s!important}
.glass-nav button:active,.seg button:active{scale:none}
.glut{position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;opacity:0;overflow:hidden;background:radial-gradient(circle calc(44px + 60px*var(--hub,0)) at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.85),rgba(255,255,255,.34) 42%,rgba(255,255,255,0) 78%)}
.rauch>.glut,.ink:not(button)>.glut,.ink[aria-pressed]>.glut,.ink[aria-checked]>.glut,.glass-ph>.glut{background:radial-gradient(circle calc(36px + 50px*var(--hub,0)) at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.4),rgba(255,255,255,.12) 50%,rgba(255,255,255,0) 82%)}
/* Der Pact: eine Scheibe klares Glas auf Weiß. Darin Röhren, die sich mit Rauchglas füllen. */
.glaskarte{color:#111113;background:linear-gradient(180deg,#fff,rgba(0,0,0,.022) 9%,rgba(0,0,0,.012) 60%,rgba(255,255,255,0)),rgba(255,255,255,.9);box-shadow:${HAAR},inset 0 2.6px .5px #fff,inset 0 -2px .5px #fff,0 16px 40px -8px rgba(0,0,0,.09)}
.roehre{position:relative;height:14px;border-radius:14px;overflow:hidden;background:rgba(118,118,128,.13);box-shadow:inset 0 .67px 0 rgba(0,0,0,.09),inset 0 2px 3px rgba(0,0,0,.05)}
.roehre i{position:absolute;left:0;top:0;bottom:0;border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.34),rgba(255,255,255,.04) 42%,rgba(255,255,255,.14)),rgba(118,118,128,.82);box-shadow:inset 0 1px .4px rgba(255,255,255,.45),inset 0 -1px .4px rgba(255,255,255,.28)}
.roehre i.ich{background:linear-gradient(180deg,rgba(255,255,255,.26),rgba(255,255,255,.02) 42%,rgba(255,255,255,.1)),rgba(27,27,30,.96)}
.roehre.steh{height:100%;border-radius:22px}
.roehre.steh i{top:auto;right:0;border-radius:22px;background:linear-gradient(90deg,rgba(255,255,255,.22),rgba(255,255,255,.02) 45%,rgba(255,255,255,.12)),rgba(27,27,30,.96)}
.schalter.an{background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,0) 50%),#111113;box-shadow:${TON_KANTE}}
.roehre b{position:absolute;top:4px;bottom:4px;width:1px;margin-left:-.5px;background:rgba(255,255,255,.75)}
/* Wo Inhalt unter schwebendes Glas läuft, löst er sich vorher auf */
.rand-unten{position:absolute;left:0;right:0;bottom:0;z-index:2;height:calc(var(--bot,8px) + 92px);pointer-events:none;background:linear-gradient(0deg,rgba(252,252,253,.94),rgba(252,252,253,.8) 38%,rgba(252,252,253,0));-webkit-mask:linear-gradient(0deg,#000 46%,transparent);mask:linear-gradient(0deg,#000 46%,transparent);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px)}
.regler{position:relative;height:44px;touch-action:none;cursor:grab;outline:none}
.regler:active{cursor:grabbing}
.regler .bahn{position:absolute;left:0;right:0;top:19px;height:6px;border-radius:6px;background:rgba(118,118,128,.2);overflow:hidden}
.regler .bahn i{position:absolute;inset:0;border-radius:6px;background:#111113;transform-origin:0 50%}
.regler .linse{position:absolute;left:-19px;top:10px;width:38px;height:24px;border-radius:24px;will-change:transform;background:#fff;box-shadow:0 0 0 .5px rgba(0,0,0,.04),0 .5px 4px rgba(0,0,0,.12),0 6px 13px rgba(0,0,0,.12)}
.regler .linse.fliesst{opacity:0}
.regler:focus-visible .linse{outline:2px solid rgba(17,17,19,.6);outline-offset:2px}
@media (prefers-reduced-transparency:reduce){.chrome::before,.glass-nav::before{background:${KOERPER},rgba(255,255,255,.97);-webkit-backdrop-filter:none;backdrop-filter:none}}
@media (prefers-contrast:more){.soft,.chrome::before,.card.rounded-full,.glass-nav::before,${KNOPF}{background:#fff;box-shadow:inset 0 0 0 1.5px #111113}}
`;
