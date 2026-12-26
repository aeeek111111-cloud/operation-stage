/* Bausteine der Oberfläche: Knöpfe, Sheets, Felder, Wortmarke und globale Styles */
import React, { useState, useEffect, useLayoutEffect, useRef, useId, useContext } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion, useIsPresent, useDragControls, useAnimationControls, useMotionValue, animate, motionValue } from 'framer-motion';
import { BRAND } from '../../brand.js';
import { X } from 'lucide-react';
import { APP_NAME, clamp, initials } from '../core/basis.jsx';
import { reducedMotion } from '../physics/spatialPhysics.js';
import { istTextfeld, useTastaturHoehe, zeigeFehler, useSeitenPlatz } from './tastatur.js';
import { Haptics } from '../core/fx.js';
import { MOMENTE_CSS } from './momente.ts';
import { GLAS_CSS } from './glas.ts';
import { OrcaBild, OrcaWort } from '../orca/Orca.jsx';
import { istGlas, starteDruck } from './druck.ts';
import { useLinse } from './linse.ts';
import { bereite, fass, flach, motivVon } from './tropfen.ts';
import { GLAS_OBJEKTE_CSS } from '../components/LiquidGlassDefs.jsx';
export { Switch } from './Schalter.jsx';

export { Slider } from './Regler.jsx';

/** Bild-URL: Unsplash-ID, eigenes Foto (data:/blob:) oder lokaler Ordner (window.CADENCE_LOCAL_IMAGES). */
export const ph = (id, tier = 'p') => {
  if (!id) return '';
  if (/^(data:|blob:|https?:)/.test(id)) return id;
  const local = typeof window !== 'undefined' && window.CADENCE_LOCAL_IMAGES;
  if (local) return `${local}${id}${tier === 'a' ? '-a' : ''}.jpg`;
  return tier === 'a'
    ? `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=faces&w=240&h=240&q=70`
    : `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=72`;
};

/* ────────────────────────────────────────────────────────────────────────────
   2 · MARKE & DESIGN-TOKENS
   ──────────────────────────────────────────────────────────────────────────── */
export const C = {
  bg: '#FBFBFC', bg2: '#F3F3F6', ink: '#111113', ink2: '#3A3A3F', mute: '#58585E', faint: '#96969C',
  hair: 'rgba(17,17,19,.08)', green: '#111113', blue: '#3A3A3F',
};

/* ────────────────────────────────────────────────────────────────────────────
   9 · GLOBALE STYLES — helles Liquid Glass, Typografie, Keyframes
   Animationen laufen ausschließlich über transform & opacity (60 fps).
   ──────────────────────────────────────────────────────────────────────────── */
const CSS = `
.cad{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display",Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;color:${C.ink};letter-spacing:-.011em;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;text-size-adjust:100%}
:where(.cad) :where(h1,h2,.disp){font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",Inter,system-ui,sans-serif}
:where(.cad) *{box-sizing:border-box;min-width:0}
:where(.cad) button{cursor:pointer;-webkit-user-select:none;user-select:none;touch-action:manipulation}
:where(.cad) button:disabled{cursor:default}
:where(.cad) :where(input,textarea,select){font:inherit;color:inherit}
:where(.cad) :where(:focus-visible){outline:2px solid rgba(17,17,19,.6);outline-offset:2px}
.cad .searchbox:focus-within{box-shadow:0 0 0 3px rgba(17,17,19,.24),0 8px 24px -8px rgba(17,17,19,.12)}
.cad :focus:not(:focus-visible){outline:none}
@media (hover:none) and (pointer:coarse){.cad :focus-visible{outline:none}} /* Auf dem Handy gibt es keinen Tastatur-Rahmen. Er taucht sonst nach dem Schließen eines Blatts um den Knopf auf. */
.serif{font-family:Newsreader,ui-serif,"New York",Georgia,serif;font-weight:400;letter-spacing:-.022em;text-wrap:balance;font-feature-settings:"pnum"}
.heim .serif{font-family:Heim,ui-serif,"New York",Georgia,serif;letter-spacing:-.012em} /* Startseite: schmaler, gerader Schnitt wie in der Vorlage */
.serif.tnum{font-feature-settings:"tnum"}
.serif.truncate{text-wrap:nowrap}
:where(.cad) :where(p,li){text-wrap-style:pretty}
.cad .text-center,.cad .text-center p{text-wrap-style:balance}
.tnum{font-variant-numeric:tabular-nums}
:where(.cad) svg.lucide{stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
:where(.cad) svg.lucide:is([width="11"],[width="12"]){stroke-width:2.8}
:where(.cad) svg.lucide:is([width="13"],[width="14"]){stroke-width:2.5}
:where(.cad) svg.lucide:is([width="15"],[width="16"]){stroke-width:2.25}
:where(.cad) svg.lucide:is([width="17"],[width="18"]){stroke-width:2.05}
:where(.cad) svg.lucide:is([width="19"],[width="20"]){stroke-width:1.85}
:where(.cad) svg.lucide:is([width="21"],[width="22"]){stroke-width:1.68}
.cad svg.lucide.bold{stroke-width:3}
.ambient{background:linear-gradient(180deg,#FFFFFF,#FBFBFC 55%)}
.card{background:#fff;border:.5px solid rgba(17,17,19,.07);box-shadow:0 2px 6px rgba(17,17,19,.045)}
.card .card:not(.rounded-full){background:none;border-color:transparent;box-shadow:none}
:where(.rim){position:relative}
.dreh{display:none}@media (orientation:landscape) and (max-height:480px) and (min-width:560px) and (pointer:coarse){.dreh{display:flex}}
.auslauf{position:absolute;top:0;bottom:0;width:40px;pointer-events:none;transition:opacity .2s}
.auslauf.rechts{right:0;background:linear-gradient(90deg,rgba(251,251,252,0),rgba(251,251,252,.97) 84%)}
.aufklapp{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .36s var(--gleit),opacity .22s}.aufklapp.auf{grid-template-rows:1fr;opacity:1}.aufklapp>div{overflow:hidden;min-height:0}
.auslauf-unten{position:sticky;bottom:0;display:block;height:20px;z-index:3;pointer-events:none;background:linear-gradient(180deg,rgba(251,251,252,0),rgba(251,251,252,.96) 88%)}
.auslauf.links{left:0;background:linear-gradient(270deg,rgba(251,251,252,0),rgba(251,251,252,.97) 84%)}
.blattkopf{background:linear-gradient(180deg,#FFFFFF,#FBFBFC)}
/* Hinter dem Blatt: oben an der Uhr hell, nach unten dunkler. So gibt es an der Statusleiste nie eine harte Kante. */
.fest{overflow:hidden;overflow:clip} /* clip statt hidden: So kann auch Safari den Rahmen der App nicht verschieben, wenn ein Feld den Fokus bekommt */
.schleier{background:linear-gradient(180deg,rgba(17,17,19,0),rgba(17,17,19,.11) 100px,rgba(17,17,19,.25) 260px)}
.sheet,.blattfuss,.platz,[data-tasten]{transition:padding-bottom .3s cubic-bezier(.38,.7,.12,1)}
.auslauf-oben{position:sticky;top:0;display:block;height:14px;margin-bottom:-14px;z-index:3;pointer-events:none;background:linear-gradient(0deg,rgba(251,251,252,0),#FBFBFC)}
/* Direkt nach dem Öffnen steht alles sofort auf seinem Stand. Sonst sähe man, wie die letzte Auswahl zur neuen wandert. */
[data-frisch] :is(button,span,i,div,p){transition-duration:0s!important}
.flach{background:transparent}
.sheet{background:linear-gradient(180deg,#FFFFFF,#FBFBFC 160px)}
/* Der Schatten über dem Blatt ist ein fertiger Verlauf. Ein echter weicher Schatten dieser Größe wird in Safari in jedem Bild der Bewegung neu gerechnet und ließ Blätter hängen. */
.sheet::before{content:"";position:absolute;left:0;right:0;top:-26px;height:60px;z-index:-1;pointer-events:none;background:linear-gradient(0deg,rgba(0,0,0,.13),rgba(0,0,0,.05) 62%,rgba(0,0,0,0))}
.hair{border-color:rgba(17,17,19,.08)}
.photo{filter:saturate(.86) contrast(1.02)}
.noscroll{scrollbar-width:none}.noscroll::-webkit-scrollbar{display:none}
.tap{transition:scale .6s var(--feder),opacity .18s}.tap:active{scale:.965;transition-duration:.08s}
:where(.skel){position:relative}
.skel{overflow:hidden;background:#F3F3F6}
.skel::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(255,255,255,0) 20%,rgba(255,255,255,.7) 50%,rgba(255,255,255,0) 80%);transform:translateX(-100%);animation:cadShimmer 1.35s ease-in-out infinite}
.skel.done::after{display:none}
@keyframes cadShimmer{to{transform:translateX(100%)}}
.gtilt{transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .35s cubic-bezier(.22,1,.36,1)}
.gtilt::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:6;background:radial-gradient(circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,.42),transparent 62%);opacity:var(--gl,0);transition:opacity .45s ease}
.kring{transform:rotate(-90deg);transform-origin:50% 50%}
.kburst{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
.kburst i{position:absolute;left:-2.5px;top:-2.5px;width:5px;height:5px;border-radius:50%;background:#111113;opacity:0;transform:rotate(var(--a)) translateY(-10px)}
.kburst.go i{animation:cadKb .56s cubic-bezier(.22,1,.36,1) forwards}
@keyframes cadKb{0%{opacity:.9;transform:rotate(var(--a)) translateY(-12px) scale(1)}100%{opacity:0;transform:rotate(var(--a)) translateY(-28px) scale(.35)}}
.flame-pop{animation:cadFp .6s cubic-bezier(.34,1.32,.64,1)}
@keyframes cadFp{0%{transform:scale(1)}40%{transform:scale(1.3)}100%{transform:scale(1)}}
.rsig{transform-box:fill-box;transform-origin:50% 50%;animation:cadBreath 4.8s ease-in-out infinite}
@keyframes cadBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.14)}}
.stamp{border:1.5px solid rgba(17,17,19,.82);background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.9),rgba(243,243,246,.9));box-shadow:inset 0 0 0 4px rgba(251,251,252,.9),inset 0 0 0 5px rgba(17,17,19,.28),inset 0 1px 0 rgba(255,255,255,.7),0 1px 0 rgba(255,255,255,.8),0 8px 18px -12px rgba(17,17,19,.35)}
.stamp-empty{border-style:dashed;border-color:rgba(17,17,19,.22);box-shadow:none;background:transparent}
@media (prefers-reduced-motion:reduce){.kburst.go i,.flame-pop,.rsig{animation:none}.gtilt{transform:none}}
.metal{background:linear-gradient(135deg,#F3F3F6 0%,#E4E4E9 24%,#FBFBFC 46%,#E4E4E9 72%,#F3F3F6 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.85),inset 0 -1px 0 rgba(17,17,19,.12),0 14px 30px -18px rgba(17,17,19,.45)}
.metal::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:repeating-linear-gradient(90deg,rgba(255,255,255,.08) 0 1px,rgba(17,17,19,.022) 1px 2px)}
.metal>*{position:relative}
.metal-num{text-shadow:0 1px 0 rgba(255,255,255,.75),0 -1px 0 rgba(17,17,19,.12)}
.scrub-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:cadDraw 1s cubic-bezier(.22,1,.36,1) .1s forwards}
@keyframes cadDraw{to{stroke-dashoffset:0}}
.sign{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation}
.sign-ink{clip-path:inset(0 100% 0 0);transition:clip-path .28s cubic-bezier(.22,1,.36,1)}
.sign.holding .sign-ink{clip-path:inset(0 0 0 0);transition:clip-path 1s linear}
.sign.signed .sign-ink{clip-path:inset(0 0 0 0);transition:none}
.sign-path{stroke-dasharray:1;stroke-dashoffset:1}
.sign.signed .sign-path{stroke-dashoffset:0;transition:stroke-dashoffset .7s cubic-bezier(.22,1,.36,1)}
.seg-pill{transition:transform .6s var(--feder)}
.seg-pill.seg-drag{transition:transform .08s linear}
.ptr-ind{opacity:var(--pp,0)}
.met-needle{transform-origin:13px 22.5px;transform:rotate(calc((var(--pp,0) - .5) * 56deg))}
.ptr-busy .met-needle{animation:cadMet .46s ease-in-out infinite alternate}
@keyframes cadMet{from{transform:rotate(-24deg)}to{transform:rotate(24deg)}}
.orca-wiegt{animation:orcaWiegt 4.2s ease-in-out infinite}.orca-wiegt.zwei{animation-name:orcaWiegt2;animation-delay:-1.4s}@keyframes orcaWiegt{0%,100%{transform:translateY(3px) rotate(-3deg)}50%{transform:translateY(-5px) rotate(3deg)}}@keyframes orcaWiegt2{0%,100%{transform:scaleX(-1) translateY(3px) rotate(-3deg)}50%{transform:scaleX(-1) translateY(-5px) rotate(3deg)}}
.ptr-on .ptr-body{transform:translate3d(0,var(--pull,0px),0)}
.ptr-rel .ptr-body{transition:transform .45s cubic-bezier(.22,1,.36,1)}
.pcard{position:relative;overflow:hidden;isolation:isolate}
.pm-bronze::before,.pm-silber::before,.pm-gold::before,.pm-platin::before,.pm-titan::before,.pm-obsidian::before,.pm-apex::before,.pm-platin::after,.pm-titan::after,.pm-obsidian::after{content:"";position:absolute;pointer-events:none;z-index:1}
.pm-bronze::before,.pm-silber::before,.pm-gold::before{inset:0;border-radius:inherit;background:radial-gradient(120% 75% at 16% 0%,rgba(255,255,255,.62),transparent 62%)}
.pm-platin::before{inset:0;border-radius:inherit;background:linear-gradient(158deg,rgba(255,255,255,.8) 0%,rgba(255,255,255,0) 40%)}
.pm-platin::after,.pm-obsidian::after{inset:-10% -70%;transform:translateX(-62%);animation:cadSweep 6.5s cubic-bezier(.45,0,.2,1) infinite}
.pm-platin::after{background:linear-gradient(115deg,transparent 42%,rgba(255,255,255,.6) 49%,rgba(255,255,255,.4) 52%,transparent 58%)}
.pm-titan::before{inset:0;border-radius:inherit;background:repeating-linear-gradient(0deg,rgba(255,255,255,.03) 0 1px,transparent 1px 3px)}
.pm-titan::after{inset:0;border-radius:inherit;background:linear-gradient(180deg,rgba(255,255,255,.07),transparent 42%)}
.pm-obsidian::before{inset:0;border-radius:inherit;background:linear-gradient(118deg,transparent 34%,rgba(255,255,255,.07) 34% 35%,transparent 35% 58%,rgba(255,255,255,.07) 58% 58.8%,transparent 58.8%),linear-gradient(62deg,transparent 66%,rgba(255,255,255,.07) 66% 66.8%,transparent 66.8%),radial-gradient(90% 60% at 12% 0%,rgba(243,243,246,.2),transparent 62%);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 0 0 1px rgba(243,243,246,.2)}
.pm-obsidian::after{background:linear-gradient(115deg,transparent 44%,rgba(255,255,255,.16) 50%,transparent 56%);animation-duration:8.5s}
.pm-apex::before{inset:0;border-radius:inherit;background:radial-gradient(80% 55% at 86% 0%,rgba(201,202,207,.13),transparent 65%)}
@keyframes cadSweep{0%,58%{transform:translateX(-62%)}100%{transform:translateX(62%)}}
.apex-rim{position:relative;padding:1px;border-radius:29px;overflow:hidden;isolation:isolate}
.apex-rim::before{content:"";position:absolute;left:50%;top:50%;width:170%;aspect-ratio:1;margin:-85% 0 0 -85%;z-index:-1;background:conic-gradient(from 0deg,#111113 0deg,#3A3A3F 50deg,#C9CACF 92deg,#F3F3F6 106deg,#C9CACF 124deg,#111113 190deg,#111113 250deg,#3A3A3F 300deg,#C9CACF 330deg,#111113 360deg);animation:cadSpin 14s linear infinite}
@keyframes cadSpin{to{transform:rotate(360deg)}}
.pcard-wm{opacity:.12;filter:drop-shadow(0 1px 0 rgba(255,255,255,.16)) drop-shadow(0 -1px 0 rgba(17,17,19,.75))}
.tier-lock{background:linear-gradient(150deg,rgba(255,255,255,.78),rgba(243,243,246,.72));box-shadow:inset 0 0 0 1px rgba(17,17,19,.08),inset 0 1px 0 rgba(255,255,255,.9)}
.tu-stage{position:relative;width:100%;max-width:360px}
.tu-fx,.tu-parts{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
.tu-fx span{position:absolute;left:-160px;top:-160px;width:320px;height:320px;border-radius:50%;border:1px solid rgba(255,255,255,.5);opacity:0}
.tu-tense span{animation:cadTense .65s cubic-bezier(.5,0,.75,0) both}
@keyframes cadTense{0%{opacity:0;transform:scale(1.75)}35%{opacity:.5}100%{opacity:.75;transform:scale(.6)}}
.tu-wave span{animation:cadWave .95s cubic-bezier(.16,1,.3,1) both}
@keyframes cadWave{0%{opacity:.65;transform:scale(.55)}100%{opacity:0;transform:scale(2.4)}}
.tu-p{position:absolute;left:-3.5px;top:-1.25px;width:7px;height:2.5px;border-radius:2px;opacity:0;will-change:transform,opacity}
.tu-shake{animation:cadShake .65s linear both}
@keyframes cadShake{0%{transform:translate3d(0,0,0) rotate(0)}8%{transform:translate3d(-.8px,.4px,0) rotate(-.3deg)}16%{transform:translate3d(1.2px,-.6px,0) rotate(.5deg)}24%{transform:translate3d(-1.8px,.9px,0) rotate(-.8deg)}32%{transform:translate3d(2.5px,-1.2px,0) rotate(1.1deg)}40%{transform:translate3d(-3.2px,1.6px,0) rotate(-1.4deg)}48%{transform:translate3d(4px,-2px,0) rotate(1.8deg)}56%{transform:translate3d(-4.8px,2.4px,0) rotate(-2.1deg)}64%{transform:translate3d(5.6px,-2.8px,0) rotate(2.4deg)}72%{transform:translate3d(-6.4px,3.2px,0) rotate(-2.7deg)}80%{transform:translate3d(7px,-3.5px,0) rotate(2.9deg)}88%{transform:translate3d(-7.6px,3.8px,0) rotate(-3.1deg)}100%{transform:translate3d(8px,-4px,0) rotate(3.2deg)}}
.tu-slam{animation:cadSlam .6s both}
@keyframes cadSlam{0%{opacity:.4;transform:scale(1.18) rotate(-2.5deg);animation-timing-function:cubic-bezier(.3,0,.5,1)}12%{opacity:1}38%{transform:scale(.95) rotate(1.8deg);animation-timing-function:cubic-bezier(.4,0,.4,1)}68%{transform:scale(1.03) rotate(-.8deg);animation-timing-function:cubic-bezier(.4,0,.3,1)}100%{opacity:1;transform:scale(1) rotate(0)}}
.tu-tilt{position:relative;transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .75s cubic-bezier(.22,1.4,.36,1);will-change:transform}
.tu-tilt.drag{transition:transform .07s linear}
.tu-sweep{position:relative;overflow:hidden;border-radius:29px}
.tu-sweep::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:5;background:linear-gradient(110deg,transparent 34%,rgba(255,255,255,.55) 48%,rgba(251,251,252,.25) 52%,transparent 66%);transform:translateX(-130%)}
.tu-sweep.go::after{animation:cadSweepOnce .9s cubic-bezier(.22,1,.36,1) .05s forwards}
@keyframes cadSweepOnce{to{transform:translateX(130%)}}
.tu-glare{position:absolute;left:50%;top:50%;width:140%;aspect-ratio:1;margin:-70% 0 0 -70%;border-radius:50%;pointer-events:none;z-index:6;background:radial-gradient(circle,rgba(255,255,255,.3),transparent 55%);opacity:var(--go,0);transform:translate3d(var(--gx,0%),var(--gy,0%),0);transition:transform .75s cubic-bezier(.22,1.4,.36,1),opacity .4s}
.tu-tilt.drag .tu-glare{transition:transform .07s linear,opacity .2s}
.tu-rise{animation:cadRise .55s cubic-bezier(.22,1,.36,1) both}
@keyframes cadRise{from{opacity:0;transform:translate3d(0,14px,0)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.pm-platin::after,.pm-obsidian::after,.apex-rim::before,.tu-shake,.tu-slam,.tu-tense span,.tu-wave span,.tu-sweep.go::after,.tu-rise{animation:none}.tu-fx,.tu-parts{display:none}.tu-tilt,.tu-glare{transition:none}}
@media (prefers-reduced-motion:reduce){.scrub-draw{animation:none;stroke-dashoffset:0}.ptr-on .ptr-body{transform:none}.ptr-busy .met-needle{animation:none}.seg-pill,.seg-pill.seg-drag{transition:none}}
.cmp-clip{clip-path:inset(0 calc(100% - var(--split)) 0 0);-webkit-clip-path:inset(0 calc(100% - var(--split)) 0 0)}
.cmp-handle{transform:translateX(var(--split))}
.cmp[data-anim='1'] .cmp-clip{transition:clip-path .38s cubic-bezier(.22,1,.36,1),-webkit-clip-path .38s cubic-bezier(.22,1,.36,1)}
.cmp[data-anim='1'] .cmp-handle{transition:transform .38s cubic-bezier(.22,1,.36,1)}
@keyframes cadPing{0%{transform:scale(1);opacity:.7}75%,100%{transform:scale(2.6);opacity:0}}
@keyframes cadHalo{0%{transform:scale(.6);opacity:.55}100%{transform:scale(3.2);opacity:0}}
@keyframes cadSpin{to{transform:rotate(360deg)}}
@keyframes cadBlink{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-2px)}}
@keyframes cadFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.ping{animation:cadPing 2s cubic-bezier(0,0,.2,1) infinite}
.halo{animation:cadHalo 2.4s cubic-bezier(0,0,.2,1) infinite}
.spin{animation:cadSpin .9s linear infinite}
.dot1,.dot2,.dot3{animation:cadBlink 1.2s infinite}.dot2{animation-delay:.15s}.dot3{animation-delay:.3s}
.field{width:100%;height:52px;border-radius:16px;padding:0 16px;font-size:16px;background:rgba(118,118,128,.09);border:1px solid transparent;transition:background-color .2s,box-shadow .2s,border-color .2s;outline:none}
.field:focus{background:#fff;border-color:rgba(17,17,19,.3);box-shadow:0 0 0 4px rgba(17,17,19,.05)}
.field.err{border-color:rgba(163,33,43,.5);box-shadow:0 0 0 4px rgba(163,33,43,.07)}
input[type=date].field{-webkit-appearance:none;appearance:none;display:block;min-width:0;text-align:left;line-height:50px}input.field::-webkit-date-and-time-value{text-align:left;line-height:50px}
.field.leer:not(:focus)::-webkit-datetime-edit{color:transparent}.field.leer:focus~.feldwort{opacity:0}
textarea.field{height:auto;padding:13px 16px;line-height:1.4;resize:none}
.cad input::placeholder,.cad textarea::placeholder{color:#58585E}
.cad select{-webkit-appearance:none;appearance:none}
.cad .leaflet-container{background:#F3F3F6;font:inherit;outline:0;-webkit-tap-highlight-color:transparent}
.cad .leaflet-tile-pane{will-change:transform}
.cad .soft-tiles .leaflet-tile-pane{filter:grayscale(1) brightness(1.05) contrast(.97)}
.cad .leaflet-control-attribution{background:rgba(255,255,255,.86)!important;border-radius:9px;margin:0 10px 0 0!important;padding:2px 7px!important;font-size:12px;line-height:1.5;color:${C.mute}}
.cad .leaflet-control-attribution a{color:${C.ink2};text-decoration:none}
.cad .leaflet-top{top:var(--map-t,0px)}
.cad .cad-marker{background:none;border:0;outline:0}
.cad .cad-marker:focus-visible .pin{box-shadow:0 0 0 3px rgba(17,17,19,.55),0 8px 18px -6px rgba(17,17,19,.32)}
.udot{position:relative;display:block;width:20px;height:20px;border-radius:50%;background:${C.blue};border:3px solid #fff;box-shadow:0 2px 8px rgba(17,17,19,.5),0 0 0 .5px rgba(17,17,19,.08)}
.udot-halo{position:absolute;display:block;left:50%;top:50%;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:rgba(17,17,19,.32)}
.cad .cad-hidden{visibility:hidden!important;pointer-events:none!important}
.cad-cluster{position:absolute;left:0;top:0;width:var(--s);height:var(--s);transform:translate(-50%,-50%);border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;
  font:600 14px/1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.01em;color:${C.ink};
  transition:transform .25s}
.cad-heat{position:absolute;left:0;top:0;width:var(--s);height:var(--s);transform:translate(-50%,-50%);border-radius:50%;display:grid;place-items:center;pointer-events:none;background:radial-gradient(closest-side,rgba(17,17,19,.72),rgba(17,17,19,.34) 48%,rgba(17,17,19,0))}
.cad-heat span{color:#fff;font-size:12px;font-weight:600;white-space:nowrap;text-shadow:0 1px 5px rgba(17,17,19,.75)}
.cad-cluster:active{transform:translate(-50%,-50%) scale(.92)}
.cad .cad-marker:focus-visible .cad-cluster{box-shadow:0 0 0 3px rgba(17,17,19,.55),0 10px 22px -10px rgba(17,17,19,.5)}
.cad{--spring-ios:cubic-bezier(.22,1,.36,1);--spring-bounce:cubic-bezier(.34,1.32,.64,1);overscroll-behavior-y:contain;touch-action:manipulation}
:where(.cad button:not(.pfx)){transition:scale .6s var(--feder),background-color .2s,color .2s,border-color .2s,box-shadow .2s,opacity .2s}
:where(.cad button:not(.pfx):not(:disabled):active){scale:.965;transition-duration:.08s}
@media (max-width:767px){.cad-full{width:100%;max-width:100vw;min-height:100dvh}}
@media (prefers-reduced-motion:reduce){.orca-wiegt,.ping,.halo,.skel::after,.dot1,.dot2,.dot3{animation:none}}
.dp-ring .r{stroke-dasharray:1;stroke-dashoffset:1}
.dp.holding .dp-ring .r{stroke-dashoffset:0;transition:stroke-dashoffset 1s linear}
.dp-wave{position:absolute;inset:0;border-radius:9999px;border:1.5px solid rgba(17,17,19,.32);opacity:0;pointer-events:none}
.dp.holding .dp-wave{animation:dpwave 1s ease-out infinite}
.dp.holding .dp-wave.w2{animation-delay:.33s}
.dp.holding .dp-wave.w3{animation-delay:.66s}
@keyframes dpwave{from{transform:scale(1);opacity:.7}to{transform:scale(1.9);opacity:0}}
@media (prefers-reduced-motion:reduce){.dp.holding .dp-wave{animation:none}}
.sign-ring{position:absolute;right:13px;top:50%;width:30px;height:30px;margin-top:-15px;z-index:2;pointer-events:none;opacity:0;transition:opacity .2s}
.sign-ring .r{stroke-dasharray:1;stroke-dashoffset:1}
.sign.holding .sign-ring,.sign.signed .sign-ring{opacity:1}
.sign.holding .sign-ring .r{stroke-dashoffset:0;transition:stroke-dashoffset 1s linear}
.sign.signed .sign-ring .r{stroke-dashoffset:0}
.sign.holding .sign-ring{animation:signpulse .5s ease-in-out infinite alternate}
@keyframes signpulse{from{transform:scale(1)}to{transform:scale(1.1)}}
@media (prefers-reduced-motion:reduce){.sign.holding .sign-ring{animation:none}}
`;
/** Globale Styles. Die Schriften bettet build.mjs ein, nichts wird von fremden Servern geladen. */
export function GlobalStyles() {
  useEffect(() => { const t = setTimeout(bereite, 2500); const aus = starteDruck(); return () => { clearTimeout(t); aus(); }; }, []);
  return <style>{CSS + GLAS_CSS + MOMENTE_CSS + GLAS_OBJEKTE_CSS}</style>;
}

/* ────────────────────────────────────────────────────────────────────────────
   10 · KONTEXTE: Overlay-Ebene, Sheet-Stapel, App-Zustand
   ──────────────────────────────────────────────────────────────────────────── */
export const LayerCtx = React.createContext(null);
export const SheetCtx = React.createContext({ stack: [], push() {}, pop() {} });
export const AppCtx = React.createContext(null);
export const useApp = () => useContext(AppCtx);
/** Hält neue 5D-Effekte isoliert: scheitert einer auf einem Gerät, bleibt die App bedienbar (mit Fallback). */
export class FxBoundary extends React.Component {
  constructor(p) { super(p); this.state = { err: false }; }
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(e) { try { console.warn('5D-Effekt pausiert:', (e && e.message) || e); } catch { /* ignore */ } }
  render() { return this.state.err ? (this.props.fallback ?? null) : this.props.children; }
}

/* ────────────────────────────────────────────────────────────────────────────
   11 · PRIMITIVE BAUSTEINE
   ──────────────────────────────────────────────────────────────────────────── */
export const Press = React.forwardRef(function Press({ className = '', children, scale = 0.96, type = 'button', onClick, ...rest }, ref) {
  const click = onClick ? (e) => { Haptics.tap('light'); onClick(e); } : undefined;
  return (
    <motion.button ref={ref} type={type} whileTap={istGlas(className) ? undefined : { scale }} transition={{ type: 'spring', stiffness: 620, damping: 17, mass: 0.8 }} className={`pfx ${className}`} onClick={click} {...rest}>
      {children}
    </motion.button>
  );
});

/** Bilder, die schon einmal da waren, stehen beim nächsten Mal sofort. Sonst blendet dasselbe Profilbild in jedem Blatt neu ein. */
const GELADEN = new Set();
/** Foto mit Shimmer-Platzhalter; lädt lazy & asynchron dekodiert. */
export function Photo({ id, tier = 'p', className = '', alt = '', pos, eager = false, onFehlt }) {
  const src = ph(id, tier);
  const [state, setState] = useState(() => ({ src, ok: GELADEN.has(src), err: false })); const schon = useRef(GELADEN.has(src));
  if (state.src !== src) { schon.current = GELADEN.has(src); setState({ src, ok: schon.current, err: false }); }
  return (
    <span className={`skel ${state.ok || state.err ? 'done' : ''} block overflow-hidden ${className}`} aria-hidden={alt ? undefined : true}>
      {src && !state.err && (
        <img
          ref={(el) => { if (el && el.complete && el.naturalWidth && !state.ok) setState((s) => ({ ...s, ok: true })); }}
          src={src} alt={alt} draggable={false} decoding={schon.current ? 'sync' : 'async'} loading={eager || schon.current ? 'eager' : 'lazy'}
          onLoad={() => { GELADEN.add(src); setState((s) => ({ ...s, ok: true })); }} onError={() => { setState((s) => ({ ...s, err: true })); if (onFehlt) onFehlt(); }}
          className={`photo absolute inset-0 h-full w-full select-none object-cover transition-opacity duration-500 ${state.ok ? 'opacity-100' : 'opacity-0'}`}
          style={pos ? { objectPosition: pos } : undefined}
        />
      )}
    </span>
  );
}
export function Avatar({ src: bild, name = '', size = 36, className = '', ring = false, hell = false }) {
  const [kaputt, setKaputt] = useState(null); const src = bild && kaputt !== bild ? bild : null; // Foto weg? Dann der Anfangsbuchstabe auf dunklem Glas
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${ring ? 'ring-2 ring-white' : ''} ${className}`}
      style={{ width: size, height: size, background: src ? undefined : hell ? '#F3F3F6' : '#111113' }}>
      {src ? <Photo id={src} tier="a" className="absolute inset-0" onFehlt={() => setKaputt(src)} /> : <span className={`serif leading-none ${hell ? 'text-graphit' : 'text-white'}`} style={{ fontSize: size * 0.46 }}>{initials(name).charAt(0)}</span>}
    </span>
  );
}
/* Segmented Control wie in iOS 26: flache Bahn, weiße Auswahl. Unter dem Finger wird die Auswahl zum Tropfen aus klarem Glas. */
export function Segmented({ options, value, onChange, small = false, className = '', label, ...rest }) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  const n = Math.max(1, options.length); const offen = !options.some((o) => o.value === value); // noch nichts gewählt: keine Pille, sonst sieht die erste Antwort wie gewählt aus
  const box = useRef(null); const pill = useRef(null); const drag = useRef(null); const raf = useRef(0); const quiet = useRef(0);
  useEffect(() => () => { cancelAnimationFrame(raf.current); drag.current?.griff?.weg(); }, []);
  // Magnetisch: Pille folgt dem Finger (Ref-Style, 0 Re-Renders) und rastet mit Feder am nächsten Segment ein
  const down = (e) => { if (n < 2 || e.button > 0) return; const b = box.current; drag.current?.griff?.weg(); drag.current = { x0: e.clientX, id: e.pointerId, on: false, griff: fass({ bahn: b, pille: pill.current, grund: flach('rgba(118,118,128,.14)'), motiv: motivVon(b), plus: [18, small ? 13 : 15] }) }; };
  const move = (e) => {
    const d = drag.current; const b = box.current; const pl = pill.current; if (!d || !b || !pl || d.los) return;
    if (!d.on) { if (Math.abs(e.clientX - d.x0) < 6) return; d.on = true; try { b.setPointerCapture(d.id); } catch { /* ältere Browser */ } pl.classList.add('seg-drag'); }
    const rc = b.getBoundingClientRect(); const w = Math.max(1, (rc.width - 4) / n);
    const x = clamp(e.clientX - rc.left - 2 - w / 2, -6, (n - 1) * w + 6);
    cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => { if (pill.current) pill.current.style.setProperty('--seg-x', `${x.toFixed(1)}px`); });
  };
  const frei = () => { const d = drag.current; if (!d || d.los) return null; d.los = true; d.griff?.los(); cancelAnimationFrame(raf.current); const pl = pill.current; if (pl) { pl.classList.remove('seg-drag'); pl.style.removeProperty('--seg-x'); } return d; };
  const up = (e) => {
    const d = frei(); const b = box.current; if (!d || !d.on || !b) return; quiet.current = Date.now();
    const rc = b.getBoundingClientRect(); const j = clamp(Math.floor(((e.clientX - rc.left) / Math.max(1, rc.width)) * n), 0, n - 1);
    if (options[j] && options[j].value !== value) { Haptics.tap(); onChange(options[j].value); }
  };
  return (
    <div ref={box} className={`relative flex seg rounded-full p-[2px] ${className}`} role="radiogroup" aria-label={label} data-noswipe="" style={{ touchAction: 'pan-y' }} {...rest}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={frei}>
      <span ref={pill} aria-hidden className="seg-pill absolute bottom-[2px] left-[2px] top-[2px] rounded-full tropfen"
        style={{ width: `calc((100% - 4px) / ${n})`, transform: `translateX(var(--seg-x, ${i * 100}%))`, opacity: offen ? 0 : 1 }} />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} aria-label={o.name} lang={o.lang}
          onClick={() => { if (Date.now() - quiet.current < 350) return; if (o.value !== value) { Haptics.tap(); onChange(o.value); } }}
          className={`relative z-[1] flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 font-semibold transition-colors duration-200 ${small ? 'h-[28px] text-f12' : 'h-[34px] text-f14'} ${o.value === value ? 'text-obsidian' : 'text-grau'}`}>
          {o.icon && <o.icon size={small ? 13 : 15} />}{o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, icon: I, children, className = '', small = false, glas = 'soft', ...rest }) {
  return (
    <Press scale={0.95} onClick={onClick} aria-pressed={active} {...rest}
      className={`flex shrink-0 items-center gap-1.5 rounded-full font-medium transition-colors duration-200 ${small ? 'h-[32px] px-3 text-f12' : 'h-[38px] px-3.5 text-f14'} ${active ? 'ink' : `${glas} text-graphit`} ${className}`}>
      {I && <I size={small ? 13 : 15} />}{children}
    </Press>
  );
}

export const LiveDot = ({ size = 8, color = C.green, still = false }) => (
  <span className="relative inline-flex shrink-0" style={{ width: size, height: size }} aria-hidden="true">
    {!still && <span className="ping absolute inset-0 rounded-full" style={{ background: color }} />}
    <span className="relative inline-block rounded-full" style={{ width: size, height: size, background: color, boxShadow: `0 0 0 2px rgba(255,255,255,.9), 0 0 10px ${color}` }} />
  </span>
);

export function IconBtn({ children, onClick, label, className = '', size = 40, tone = 'chrome', ...rest }) {
  const r = useRef(null); useLinse(r, tone === 'chrome');
  return (
    <Press ref={r} scale={0.92} onClick={onClick} aria-label={label} title={label} {...rest}
      className={`${tone} flex shrink-0 items-center justify-center rounded-full text-obsidian ${className}`} style={{ width: size, height: size }}>
      {children}
    </Press>
  );
}

/** Klappt Inhalt weich auf und zu. Das Blatt wächst dabei Bild für Bild mit, darum springt nichts und beim Zuklappen bleibt kein Loch. */
export function Aufklapp({ auf, className = '', children }) {
  const r = useRef(null); const [da, setDa] = useState(auf); const [weit, setWeit] = useState(auf);
  useEffect(() => {
    if (auf === weit && da === auf) return undefined; const e = r.current; if (e) e.setAttribute('data-klappt', ''); let f = 0;
    if (auf) { setDa(true); f = requestAnimationFrame(() => { f = requestAnimationFrame(() => setWeit(true)); }); } else setWeit(false);
    const t = setTimeout(() => { if (e) e.removeAttribute('data-klappt'); if (!auf) setDa(false); }, 420); return () => { cancelAnimationFrame(f); clearTimeout(t); };
  }, [auf]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={r} className={`aufklapp ${weit ? 'auf' : ''}`} aria-hidden={!auf}><div className={className}>{da && children}</div></div>;
}

/** Formularfeld mit Label, Fehlertext und Shake bei Fehlern */
const SHAKE = { x: [0, -10, 9, -7, 6, -3, 2, 0], transition: { duration: 0.45, ease: 'easeOut' } };
/** Shake-Animation, ausgelöst über einen Zähler (ohne das Feld neu zu mounten → Fokus bleibt) */
export function useShake(n) {
  const ctl = useAnimationControls();
  useEffect(() => { if (n) ctl.start(SHAKE); }, [n, ctl]);
  return ctl;
}
export function Field({ label, error, shake = 0, right, left, as = 'input', className = '', hint, autoFocus = false, ...props }) {
  const El = as; const feld = useRef(null); const wahlfeld = (props.type === 'date' || props.type === 'time') && !props.value; // leer zeigt das iPhone darin gar nichts, darum steht dann ein eigenes Wort da
  const id = useId();
  const ctl = useShake(shake);
  useEffect(() => { if (shake && error) zeigeFehler(feld.current); }, [shake]); // eslint-disable-line react-hooks/exhaustive-deps -- fehlt etwas weiter oben, rollt das Blatt dorthin
  useLayoutEffect(() => { if (autoFocus && feld.current) feld.current.focus({ preventScroll: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- noch im Tipp, sonst öffnet das iPhone keine Tastatur; ohne Rutschen der Seite
  return (
    <motion.div className={className} animate={ctl}>
      {label && <label htmlFor={id} className="mb-1.5 block text-f12 font-semibold uppercase tracking-[0.04em] text-grau">{label}</label>}
      <div className="relative">
        <El ref={feld} id={id} aria-invalid={!!error} aria-describedby={error ? `${id}e` : undefined} className={`field ${error ? 'err' : ''} ${wahlfeld ? 'leer' : ''} ${right ? 'pr-12' : ''}`} style={left ? { paddingLeft: 34 } : undefined} {...props} />
        {wahlfeld && <span aria-hidden className="feldwort pointer-events-none absolute inset-y-0 left-[17px] flex items-center text-f16 text-grau">{props.type === 'date' ? 'Tag wählen' : 'Uhrzeit wählen'}</span>}
        {left && <div className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-f16 font-semibold text-grau">{left}</div>}
        {right && <div className="absolute inset-y-0 right-1.5 flex items-center">{right}</div>}
      </div>
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p key="e" id={`${id}e`} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1.5 text-f12 font-medium text-rot">{error}</motion.p>
        ) : hint ? (
          <motion.p key="h" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-1.5 text-f12 text-grau">{hint}</motion.p>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

export const Skeleton = ({ className = '', style }) => <span className={`skel block ${className}`} style={style} aria-hidden="true" />;

/* ────────────────────────────────────────────────────────────────────────────
   12 · BLÄTTER wie in iOS 26: Die Seite dahinter bleibt stehen und wird dunkler (.schleier in App.jsx).
   Gestapelte Blätter rücken nach hinten. Griff, Kopfzeile und der Inhalt ganz oben ziehen zum Schließen.
   ──────────────────────────────────────────────────────────────────────────── */
/* Apples Blatt-Kurve. transform als Ganzes und eine Bézier-Kurve: So übernimmt der Grafikchip die Bewegung, auch im Stromsparmodus flüssig. */
export const SHEET_IN = { duration: 0.42, ease: [0.32, 0.72, 0, 1] };
const SHEET_OUT = { duration: 0.28, ease: [0.32, 0.72, 0, 1] };
/** 0 = Blatt offen, 1 = ganz heruntergezogen. Koppelt die Abdunklung an den Finger. */
/** Hinaus: per Knopf immer gleich, per Finger im Tempo des Fingers */
const RAUS = { raus: (d) => { const w = d ? d.h * 1.02 : 0; const T = d ? clamp(w / Math.max(d.v * 1.1, 1700), 0.17, 0.3) : 0; return { transform: 'translateY(102%) scale(1)', transition: d ? { duration: T, ease: [0.3, clamp((d.v * T * 0.3) / w, 0.12, 0.9), 0.5, 1] } : SHEET_OUT }; } };
export const sheetPull = motionValue(0);
const PULL_SPRING = { type: 'spring', stiffness: 420, damping: 30 };
const FRISCH = 460; // so lange nach dem Öffnen springen Schalter und Chips ohne Übergang auf ihren Stand
/** Fängt Tipps neben das Blatt. Schließt es sich gerade, geht ein Tipp schon wieder auf die Seite dahinter. */
function Fang({ z, onClick }) { const da = useIsPresent(); return <div data-fang="" aria-hidden className="absolute inset-0" style={{ zIndex: z, pointerEvents: da ? 'auto' : 'none' }} onClick={onClick} />; }

/** Eine ganze Seite mit Eingabefeldern (Anmelden, Einladungslinks). Der Tastatur macht sie selbst Platz, statt sich von Safari verschieben zu lassen. */
export function Seite({ className = '', oben = 8, unten = 18, children, ...rest }) {
  const r = useRef(null); useSeitenPlatz(r, useTastaturHoehe(true, r));
  return (
    <div ref={r} data-tasten="" className="ambient noscroll absolute inset-0 overflow-y-auto overscroll-contain" {...rest}>
      <div className={`flex min-h-full flex-col ${className}`} style={{ paddingTop: `calc(var(--top) + ${oben}px)`, paddingBottom: `calc(var(--bot) + ${unten}px)` }}>{children}</div>
      <div aria-hidden />
    </div>
  );
}

/** size: „auto“ = so hoch wie der Inhalt, „large“ = ganze Höhe · fussHart: der Fuß hat eine eigene Kante (Chat), sonst läuft der Inhalt darüber weich aus */
export function Sheet({ open, onClose, label, title, subtitle, left, right, header, footer, fussHart = false, children, size = 'large', bodyRef, bodyClass = '', closeLabel = 'Schließen' }) {
  const layer = useContext(LayerCtx);
  const { stack, push, pop } = useContext(SheetCtx);
  const id = useId();
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const openedAt = useRef(0);
  const huelle = useRef(null); const panelRef = useRef(null); const kante = useRef(null);
  const controls = useDragControls();
  const dragOut = useRef(null); const zug = useMotionValue(0); const offen = useRef(open); offen.current = open;
  useLayoutEffect(() => { if (open) { zug.stop(); zug.set(0); } }, [open, zug]);
  useEffect(() => {
    if (!open) return undefined;
    openedAt.current = performance.now(); dragOut.current = null;
    const prev = document.activeElement;
    push(id, () => closeRef.current());
    const t = setTimeout(() => { const p = panelRef.current; if (p && !p.contains(document.activeElement)) p.focus({ preventScroll: true }); }, 60);
    const f = setTimeout(() => { if (huelle.current) huelle.current.removeAttribute('data-frisch'); }, FRISCH);
    return () => {
      clearTimeout(t); clearTimeout(f); pop(id); const a = document.activeElement; if (istTextfeld(a) && panelRef.current && panelRef.current.contains(a)) a.blur(); // die Tastatur geht mit dem Blatt
      if (prev && !istTextfeld(prev) && typeof prev.focus === 'function' && document.contains(prev)) prev.focus({ preventScroll: true });
    };
  }, [open, id, push, pop]);
  const idx = stack.indexOf(id);
  const lastIdx = useRef(0); if (idx >= 0) lastIdx.current = idx;
  const level = idx >= 0 ? idx : lastIdx.current;
  const covered = idx >= 0 && idx < stack.length - 1;
  const kb = useTastaturHoehe(open && idx >= 0 && !covered, panelRef); const kbSeit = useRef(0); const kbAlt = useRef(0); if (kbAlt.current !== kb) { kbAlt.current = kb; kbSeit.current = performance.now(); }
  const dismiss = () => { if (performance.now() - openedAt.current > 380) closeRef.current(); };
  // Wird der Inhalt höher oder niedriger, gleitet die Oberkante, statt zu springen. Die Knöpfe im Fuß bleiben dabei stehen.
  useEffect(() => {
    const h = huelle.current; const p = panelRef.current; if (!open || !h || !p || typeof ResizeObserver === 'undefined') return undefined; let alt = h.offsetHeight; let an = null; let af = null;
    const ro = new ResizeObserver(() => {
      const neu = h.offsetHeight; const d = neu - alt; alt = neu; const jetzt = performance.now(); if (Math.abs(d) < 3 || h.querySelector('[data-klappt]') || jetzt - openedAt.current < FRISCH || jetzt - kbSeit.current < 700 || reducedMotion() || typeof p.animate !== 'function') return;
      const rest = an && an.playState === 'running' ? new DOMMatrixReadOnly(getComputedStyle(p).transform).m42 : 0; if (an) an.cancel(); if (af) af.cancel(); const f = p.querySelector('.blattfuss'); const wie = { duration: 360, easing: 'cubic-bezier(.32,.72,0,1)' };
      an = p.animate([{ transform: `translateY(${d + rest}px)` }, { transform: 'translateY(0px)' }], wie); af = f ? f.animate([{ transform: `translateY(${-(d + rest)}px)`, background: '#FBFBFC' }, { transform: 'translateY(0px)', background: '#FBFBFC' }], wie) : null;
    });
    ro.observe(h); return () => { ro.disconnect(); if (an) an.cancel(); if (af) af.cancel(); };
  }, [open, layer]);
  // data-ziehbar: ein Knopf im Kopf, an dem man das Blatt trotzdem ziehen kann (Name im Chat)
  const startDrag = (e) => { const k = e.target.closest('button,a,input,textarea,select,[data-nodrag]'); if (k && !k.hasAttribute('data-ziehbar')) return; controls.start(e); };
  // Pull-to-dismiss auch aus dem Inhalt: ganz oben + Zug nach unten → das Sheet folgt dem Finger (wie iOS)
  useEffect(() => {
    const panel = panelRef.current; const body = panel && panel.querySelector('[data-sheet-body]');
    if (!open || !body) return undefined;
    let sx = 0, sy = 0, armed = false, decided = false, dragging = false, pe = null;
    const onPointer = (e) => { if (e.pointerType !== 'mouse') pe = e; };
    const onStart = (e) => {
      armed = false; decided = false; dragging = false;
      if (e.touches.length !== 1) return;
      const t = e.target;
      if (t.closest && t.closest('input,textarea,select,[contenteditable],[data-nodrag],.leaflet-container')) return;
      for (let n = t; n && n !== panel; n = n.parentNode) if (n.scrollTop > 0) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; armed = true;
    };
    const onMove = (e) => {
      if (dragging) { if (e.cancelable) e.preventDefault(); return; }
      if (!armed || decided) return;
      const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
      decided = true;
      if (dy > Math.abs(dx) && pe && e.cancelable) { dragging = true; e.preventDefault(); controls.start(pe); }
    };
    const onEnd = () => { armed = false; dragging = false; };
    const L = [['pointerdown', onPointer, { passive: true }], ['pointermove', onPointer, { passive: true }], ['touchstart', onStart, { passive: true }],
      ['touchmove', onMove, { passive: false }], ['touchend', onEnd, { passive: true }], ['touchcancel', onEnd, { passive: true }]];
    L.forEach(([n, f, o]) => body.addEventListener(n, f, o));
    return () => L.forEach(([n, f]) => body.removeEventListener(n, f));
  }, [open, layer, controls]);
  const h = `calc(100% - var(--top) - ${8 + level * 10}px)`;
  if (!layer) return null;
  return createPortal(
    <AnimatePresence custom={dragOut.current}>
      {open && (
        <React.Fragment key="s">
          <Fang z={10 + level * 2} onClick={dismiss} />
          <motion.div ref={huelle} className="blatt pointer-events-none absolute inset-x-0 bottom-0 flex flex-col" data-blatt="" data-frisch=""
            style={{ zIndex: 11 + level * 2, transformOrigin: '50% 0%', willChange: 'transform', minHeight: size === 'large' ? h : '0px', maxHeight: h }}
            initial={{ transform: 'translateY(102%) scale(1)' }} animate={{ transform: `translateY(0%) scale(${covered ? 0.94 : 1})` }} exit="raus" variants={RAUS} transition={SHEET_IN}>
          <motion.div ref={panelRef} role="dialog" aria-modal="true" aria-label={label || (typeof title === 'string' ? title : undefined)} tabIndex={-1}
            className="sheet pointer-events-auto relative flex min-h-0 flex-auto flex-col rounded-t-[34px] outline-none" style={{ paddingBottom: kb, y: zug }}
            drag="y" dragControls={controls} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.14, bottom: 0.92 }} dragTransition={{ bounceStiffness: 380, bounceDamping: 26 }}
            onDrag={(e, info) => { if (stack.length <= 1) sheetPull.set(clamp(info.offset.y / 340, 0, 1)); }}
            onDragEnd={(e, info) => {
              const el = panelRef.current; if (el) { const stopp = (x) => { x.stopPropagation(); x.preventDefault(); }; el.addEventListener('click', stopp, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', stopp, { capture: true }), 80); } // Ziehen ist kein Tippen
              // Wohin würde es weitergleiten? Schwung zählt so viel wie der Weg.
              const ziel = info.offset.y + info.velocity.y * 0.18; const zu = info.velocity.y > -120 && ziel > Math.min(240, (panelRef.current ? panelRef.current.offsetHeight : 600) * 0.36);
              if (!zu) { animate(sheetPull, 0, PULL_SPRING); return; }
              // Es bleibt, wo der Finger es losgelassen hat, und gleitet von dort im selben Tempo hinaus. Ohne den Halt federt es zurück und lugt unten nochmal hervor.
              zug.stop(); dragOut.current = { v: Math.max(0, info.velocity.y), h: el ? el.offsetHeight : 600 }; closeRef.current();
              setTimeout(() => { if (!offen.current) return; dragOut.current = null; animate(sheetPull, 0, PULL_SPRING); animate(zug, 0, { type: 'spring', stiffness: 380, damping: 34 }); }, 60); // Es will nicht zugehen, etwa weil noch eine Frage kommt
            }}>
            <span aria-hidden className="absolute inset-x-0 top-full h-[70vh] bg-papier" />
            {/* Der Kopf ist immer deckend. Sobald darunter etwas weggescrollt ist, zeigt eine Haarlinie die Kante. */}
            <div className="blattkopf relative z-[2] shrink-0 touch-none rounded-t-[34px]" onPointerDown={startDrag}>
              <span ref={kante} aria-hidden data-kante="" className="pointer-events-none absolute inset-x-0 bottom-0 border-t hair transition-opacity duration-200" style={{ opacity: 0 }} />
              <div className="flex justify-center pb-1 pt-2"><span className="h-[5px] w-9 rounded-full bg-[rgba(17,17,19,.16)] transition-opacity duration-300" style={{ opacity: covered ? 0 : 1 }} /></div>
              {header || ((title || left) && (
                <div className="flex min-h-[48px] items-center gap-2 px-5 pb-2 pt-1">
                  {left}
                  <div className="min-w-0 flex-1">
                    {title && <h2 className="serif -mt-1 line-clamp-2 pb-0.5 pt-1 text-f24 leading-[1.12]">{title}</h2>}
                    {subtitle && <p className="truncate text-f12 text-grau">{subtitle}</p>}
                  </div>
                  {right !== undefined ? right : <IconBtn label={closeLabel} onClick={() => closeRef.current()} size={34} tone="soft"><X size={17} /></IconBtn>}
                </div>
              ))}
            </div>
            <div ref={bodyRef} data-sheet-body="" onScroll={(e) => { if (kante.current && e.target === e.currentTarget) kante.current.style.opacity = e.currentTarget.scrollTop > 2 ? 1 : 0; }} className={`noscroll min-h-0 flex-1 overflow-y-auto overscroll-contain ${bodyClass}`} style={footer ? undefined : { paddingBottom: kb ? 18 : 'calc(var(--bot) + 18px)' }}>{children}{footer && !fussHart && <span aria-hidden className="auslauf-unten" />}</div>
            {footer && <div className="blattfuss relative z-[4] shrink-0" style={{ paddingBottom: kb ? '8px' : 'calc(var(--bot) + 8px)' }}>{footer}</div>}
            <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-[5] rounded-t-[34px] bg-black" initial={false} animate={{ opacity: covered ? 0.1 : 0 }} transition={SHEET_IN} />
          </motion.div>
          </motion.div>
        </React.Fragment>
      )}
    </AnimatePresence>,
    layer,
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   13 · MARKE: der Orca und sein Schriftzug (src/orca)
   ──────────────────────────────────────────────────────────────────────────── */
/** Kopfzeilen: Orca und Schriftzug. height ist die Höhe der kleinen Buchstaben. */
export function Wordmark({ height = 18, color = C.ink, className = '', ziel = false }) {
  return <span role="img" aria-label={APP_NAME} translate="no" className={`inline-flex items-center gap-[6px] ${className}`}><OrcaBild size={height * 2} ziel={ziel} /><OrcaWort x={height * 0.86} farbe={color} /></span>;
}
/** Das ganze Zeichen auf Weiß: beim Anmelden landet hier der Orca vom Start-Bildschirm. */
export const AppIcon = ({ size = 76, ziel = false }) => <OrcaBild size={size} ziel={ziel} />;
/** Mechanischer Zahlen-Roller: Ziffern rollen per translateY ein (Baseline bleibt dank Platzhalter-Ziffer exakt) */
const ROLL_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
export function RollingNumber({ value, className = '' }) {
  const reduce = useReducedMotion();
  const s = value == null || (typeof value === 'number' && !Number.isFinite(value)) ? '–' : String(value);
  const chars = [...s];
  return (
    <span className={`tnum ${className}`} aria-label={s}>
      {chars.map((ch, i) => {
        const k = chars.length - i;
        if (!/[0-9]/.test(ch)) return <span key={`c${k}`} aria-hidden="true">{ch}</span>;
        return (
          <span key={`d${k}`} aria-hidden="true" className="relative inline-block" style={{ clipPath: 'inset(0 0 0 0)', lineHeight: '1.12em' }}>
            <span style={{ visibility: 'hidden' }}>{ch}</span>
            <span className="absolute left-0 top-0 flex w-full flex-col items-center" style={{ transform: `translateY(-${(+ch * 1.12).toFixed(2)}em)`, transition: reduce ? 'none' : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
              {ROLL_DIGITS.map((x) => <span key={x} style={{ height: '1.12em', lineHeight: '1.12em' }}>{x}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}
