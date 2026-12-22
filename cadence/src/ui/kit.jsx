/* Bausteine der Oberfläche: Knöpfe, Sheets, Felder, Wortmarke und globale Styles */
import React, { useState, useEffect, useRef, useId, useContext } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion, useDragControls, useAnimationControls, animate, motionValue } from 'framer-motion';
import { BRAND } from '../../brand.js';
import { X, ChevronRight } from 'lucide-react';
import { APP_NAME, spring, clamp, initials, useKeyboardInset } from '../core/basis.jsx';
import { Haptics } from '../core/fx.js';
import { MOMENTE_CSS } from './momente.ts';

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
/* Wortmarke aus dem Original-Logo (Vektor, pro Buchstabe). Das „A“ ist in Körper und Nadel zerlegt,
   damit die Metronom-Nadel um ihren Drehpunkt schwingen kann (Drehpunkt = Mitte der Achse). */
export const WM_H = 440, WM_X = BRAND.WORDMARK.x0, WM_W = BRAND.WORDMARK.w;
export const WM = BRAND.WORDMARK.letters;
export const A_BODY = "M525 12C516 18 490 63 477 95C476 97 473 105 471 111C463 129 455 149 453 158C452 160 449 169 446 179C443 188 439 200 437 206C435 212 432 221 430 227C429 232 424 245 421 255C418 265 415 275 415 276C414 278 411 289 407 302C403 315 398 327 397 331C396 334 395 340 394 344C389 360 381 379 374 391C372 394 370 397 370 398C368 403 359 411 352 415C346 417 345 419 348 422L349 424L424 424C418 418 414 410 412 398C411 397 410 395 410 394C406 382 406 369 412 349C413 345 414 340 414 339C415 337 423 307 428 291C430 287 431 281 432 277C433 274 437 260 442 246C446 233 450 219 451 217C455 202 472 151 477 138C484 119 487 114 489 108C491 104 493 100 493 98C497 89 508 68 510 67C511 66 511 66 513 69C525 88 541 124 553 159C556 167 558 171 559 172C560 172 561 171 564 169C568 164 574 161 580 157C586 155 589 154 595 153C598 153 600 153 600 152C601 151 597 139 593 129C577 90 571 77 559 54C554 46 550 38 549 37C548 34 537 17 536 15C533 11 528 10 525 12ZM623 232C616 240 607 245 596 246L590 246 588 248L585 250 586 254C587 255 588 261 590 266C592 272 593 276 593 277C593 278 594 281 595 285C597 292 604 313 608 326C609 330 610 334 611 336C611 338 613 344 615 351C620 371 621 377 621 387C621 396 621 400 619 404C616 409 611 412 605 414C600 416 598 419 601 422L602 423 653 423L705 423 706 422C707 421 707 418 706 417C706 416 703 415 701 414C699 413 695 410 694 409C691 407 684 399 684 398C684 397 683 395 681 392C676 384 673 376 665 351C664 345 662 339 661 336C660 333 658 327 657 322C649 298 643 279 643 277C642 275 633 243 630 234C628 231 628 229 627 229C627 229 625 230 623 232";
export const A_NEEDLE = "M453 423C454 423 455 421 463 410C469 402 472 398 472 397C472 396 477 389 482 381C488 373 496 361 500 355C504 349 509 343 510 341C511 340 512 338 512 337C512 337 515 332 524 319C538 299 552 278 553 277C553 276 556 271 560 266C563 261 570 251 574 244L583 232 589 232C596 233 600 232 606 229C614 225 619 218 623 206C625 199 625 188 623 182C622 180 622 177 622 177C622 177 625 172 628 167C632 162 636 156 636 155C637 153 645 143 653 131C668 108 674 100 676 96C677 95 681 89 685 83C696 67 698 63 696 62C695 61 693 61 691 63C689 65 681 75 651 112C645 120 634 133 628 141C623 148 617 155 617 156C614 159 609 166 608 166C608 166 605 167 601 167C593 167 587 169 581 172C565 182 558 201 565 215L566 218 563 222C558 228 534 258 528 265C525 269 522 273 521 274C520 275 519 277 519 277C519 277 516 282 512 286C504 297 500 302 490 313C486 318 480 325 477 329C474 333 472 336 472 337C472 337 468 341 464 346C461 351 455 358 452 362C449 366 442 375 436 382C430 390 425 396 424 397C424 399 417 406 417 406L403 424Z";
export const A_PIVOT = [592.75, 199.75];
export const A_BOX = { x: 340, y: 6, w: 372, h: 424 }; // Begrenzungsrahmen des „A“ in Wortmarken-Koordinaten
export const WM_MASK = `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${WM_X} 0 ${WM_W} ${WM_H}">${WM.map((l) => (l.d ? `<path d="${l.d}"/>` : '')).join('')}<path d="${A_BODY}"/><path d="${A_NEEDLE}"/></svg>`)}")`;

export const C = {
  bg: '#FBF9F4', bg2: '#F1EEE7', ink: '#161618', ink2: '#3D4148', mute: '#686C72', faint: '#8E9298',
  hair: 'rgba(22,22,24,.08)', sand: '#DFD9CD', sage: '#DFD9CD', sageInk: '#5E7158', green: '#5E7158', blue: '#8A6A2F',
};

/* ────────────────────────────────────────────────────────────────────────────
   9 · GLOBALE STYLES — helles Liquid Glass, Typografie, Keyframes
   Animationen laufen ausschließlich über transform & opacity (60 fps).
   ──────────────────────────────────────────────────────────────────────────── */
export const CSS = `
.cad{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display",Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;color:${C.ink};letter-spacing:-.011em;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;text-size-adjust:100%}
:where(.cad) :where(h1,h2,.disp){font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",Inter,system-ui,sans-serif}
:where(.cad) *{box-sizing:border-box;min-width:0}
:where(.cad) button{cursor:pointer;-webkit-user-select:none;user-select:none;touch-action:manipulation}
:where(.cad) button:disabled{cursor:default}
:where(.cad) :where(input,textarea,select){font:inherit;color:inherit}
:where(.cad) :where(:focus-visible){outline:2px solid rgba(138,106,47,.6);outline-offset:2px}
.cad .searchbox:focus-within{box-shadow:0 0 0 3px rgba(138,106,47,.24),0 8px 24px -8px rgba(22,22,24,.12)}
.cad :focus:not(:focus-visible){outline:none}
.serif{font-family:"Instrument Serif",ui-serif,"New York",Georgia,serif;font-weight:400;letter-spacing:-.012em;text-wrap:balance}
.tnum{font-variant-numeric:tabular-nums}
:where(.cad) svg.lucide{stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
:where(.cad) svg.lucide:is([width="11"],[width="12"]){stroke-width:2.8}
:where(.cad) svg.lucide:is([width="13"],[width="14"]){stroke-width:2.5}
:where(.cad) svg.lucide:is([width="15"],[width="16"]){stroke-width:2.25}
:where(.cad) svg.lucide:is([width="17"],[width="18"]){stroke-width:2.05}
:where(.cad) svg.lucide:is([width="19"],[width="20"]){stroke-width:1.85}
:where(.cad) svg.lucide:is([width="21"],[width="22"]){stroke-width:1.68}
.cad svg.lucide.bold{stroke-width:3}
.ambient{background:radial-gradient(130% 62% at -8% -12%,rgba(223,217,205,.72),rgba(223,217,205,0) 58%),radial-gradient(110% 55% at 108% 2%,rgba(223,217,205,.62),rgba(223,217,205,0) 56%),radial-gradient(140% 70% at 50% 118%,rgba(223,217,205,.42),rgba(223,217,205,0) 62%),${C.bg}}
.card{background:rgba(255,255,255,.94);border:1px solid rgba(22,22,24,.06);box-shadow:0 1px 2px rgba(22,22,24,.04),0 10px 28px -14px rgba(22,22,24,.16)}
.chrome{background:rgba(255,255,255,.94);border:1px solid rgba(22,22,24,.06);box-shadow:0 1px 2px rgba(22,22,24,.05),0 8px 22px -12px rgba(22,22,24,.18)}
.glass-nav{background:rgba(255,255,255,.72);-webkit-backdrop-filter:blur(12px) saturate(170%);backdrop-filter:blur(12px) saturate(170%);border:1px solid rgba(255,255,255,.85);box-shadow:0 1px 2px rgba(22,22,24,.05),0 10px 26px -12px rgba(22,22,24,.22),inset 0 1px 0 rgba(255,255,255,.9)}
.glass-ph{background:rgba(22,22,24,.46);border:1px solid rgba(255,255,255,.2);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.22)}
:where(.rim){position:relative}
.rim::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(150deg,#fff,rgba(255,255,255,.3) 30%,rgba(255,255,255,0) 56%,rgba(255,255,255,.8));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.ink{background:linear-gradient(180deg,#3D4148,${C.ink});color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 1px 1px rgba(22,22,24,.18),0 10px 24px -10px rgba(22,22,24,.55)}
.ink:disabled{background:#DFD9CD;color:#8E9298;box-shadow:none}
.soft{background:rgba(22,22,24,.05);color:${C.ink}}
.sheet{background:linear-gradient(180deg,#FBF9F4,${C.bg} 140px);box-shadow:0 -1px 0 rgba(255,255,255,.9),0 -20px 60px -24px rgba(22,22,24,.45)}
.hair{border-color:rgba(22,22,24,.08)}
.frost{}
.photo{filter:saturate(.86) contrast(1.02)}
.noscroll{scrollbar-width:none}.noscroll::-webkit-scrollbar{display:none}
.tap{transition:scale .42s var(--spring-bounce,cubic-bezier(.34,1.32,.64,1)),opacity .18s}.tap:active{scale:.97;transition-duration:.06s}
:where(.skel){position:relative}
.skel{overflow:hidden;background:#F1EEE7}
.skel::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(255,255,255,0) 20%,rgba(255,255,255,.7) 50%,rgba(255,255,255,0) 80%);transform:translateX(-100%);animation:cadShimmer 1.35s ease-in-out infinite}
.skel.done::after{display:none}
@keyframes cadShimmer{to{transform:translateX(100%)}}
.wm-shine-fast::after{animation-duration:.55s;animation-delay:.08s}
.gtilt{transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .35s cubic-bezier(.22,1,.36,1)}
.gtilt::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:6;background:radial-gradient(circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,.42),transparent 62%);opacity:var(--gl,0);transition:opacity .45s ease}
.kring{transform:rotate(-90deg);transform-origin:50% 50%}
.kburst{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
.kburst i{position:absolute;left:-2.5px;top:-2.5px;width:5px;height:5px;border-radius:50%;background:#161618;opacity:0;transform:rotate(var(--a)) translateY(-10px)}
.kburst.go i{animation:cadKb .56s cubic-bezier(.22,1,.36,1) forwards}
@keyframes cadKb{0%{opacity:.9;transform:rotate(var(--a)) translateY(-12px) scale(1)}100%{opacity:0;transform:rotate(var(--a)) translateY(-28px) scale(.35)}}
.flame-pop{animation:cadFp .6s cubic-bezier(.34,1.32,.64,1)}
@keyframes cadFp{0%{transform:scale(1)}40%{transform:scale(1.3)}100%{transform:scale(1)}}
.rsig{transform-box:fill-box;transform-origin:50% 50%;animation:cadBreath 4.8s ease-in-out infinite}
@keyframes cadBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.14)}}
.stamp{border:1.5px solid rgba(22,22,24,.82);background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.9),rgba(241,238,231,.9));box-shadow:inset 0 0 0 4px rgba(251,249,244,.9),inset 0 0 0 5px rgba(22,22,24,.28),inset 0 1px 0 rgba(255,255,255,.7),0 1px 0 rgba(255,255,255,.8),0 8px 18px -12px rgba(22,22,24,.35)}
.stamp-empty{border-style:dashed;border-color:rgba(22,22,24,.22);box-shadow:none;background:transparent}
@media (prefers-reduced-motion:reduce){.kburst.go i,.flame-pop,.rsig{animation:none}.gtilt{transform:none}}
.metal{background:linear-gradient(135deg,#F1EEE7 0%,#DFD9CD 24%,#FBF9F4 46%,#DFD9CD 72%,#F1EEE7 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.85),inset 0 -1px 0 rgba(22,22,24,.12),0 14px 30px -18px rgba(22,22,24,.45)}
.metal::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:repeating-linear-gradient(90deg,rgba(255,255,255,.08) 0 1px,rgba(22,22,24,.022) 1px 2px)}
.metal>*{position:relative}
.metal-num{text-shadow:0 1px 0 rgba(255,255,255,.75),0 -1px 0 rgba(22,22,24,.12)}
.scrub-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:cadDraw 1s cubic-bezier(.22,1,.36,1) .1s forwards}
@keyframes cadDraw{to{stroke-dashoffset:0}}
.sign{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation}
.sign-ink{clip-path:inset(0 100% 0 0);transition:clip-path .28s cubic-bezier(.22,1,.36,1)}
.sign.holding .sign-ink{clip-path:inset(0 0 0 0);transition:clip-path 1s linear}
.sign.signed .sign-ink{clip-path:inset(0 0 0 0);transition:none}
.sign-path{stroke-dasharray:1;stroke-dashoffset:1}
.sign.signed .sign-path{stroke-dashoffset:0;transition:stroke-dashoffset .7s cubic-bezier(.22,1,.36,1)}
.seg-pill{transition:transform .46s cubic-bezier(.34,1.36,.64,1)}
.seg-pill.seg-drag{--seg-s:1.035;transition:transform .08s linear}
.ptr-ind{opacity:var(--pp,0)}
.met-needle{transform-origin:13px 22.5px;transform:rotate(calc((var(--pp,0) - .5) * 56deg))}
.ptr-busy .met-needle{animation:cadMet .46s ease-in-out infinite alternate}
@keyframes cadMet{from{transform:rotate(-24deg)}to{transform:rotate(24deg)}}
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
.pm-obsidian::before{inset:0;border-radius:inherit;background:linear-gradient(118deg,transparent 34%,rgba(255,255,255,.07) 34% 35%,transparent 35% 58%,rgba(255,255,255,.07) 58% 58.8%,transparent 58.8%),linear-gradient(62deg,transparent 66%,rgba(255,255,255,.07) 66% 66.8%,transparent 66.8%),radial-gradient(90% 60% at 12% 0%,rgba(241,238,231,.2),transparent 62%);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 0 0 1px rgba(241,238,231,.2)}
.pm-obsidian::after{background:linear-gradient(115deg,transparent 44%,rgba(255,255,255,.16) 50%,transparent 56%);animation-duration:8.5s}
.pm-apex::before{inset:0;border-radius:inherit;background:radial-gradient(80% 55% at 86% 0%,rgba(234,223,200,.13),transparent 65%)}
@keyframes cadSweep{0%,58%{transform:translateX(-62%)}100%{transform:translateX(62%)}}
.apex-rim{position:relative;padding:1px;border-radius:29px;overflow:hidden;isolation:isolate}
.apex-rim::before{content:"";position:absolute;left:50%;top:50%;width:170%;aspect-ratio:1;margin:-85% 0 0 -85%;z-index:-1;background:conic-gradient(from 0deg,#161618 0deg,#8A6A2F 50deg,#EADFC8 92deg,#F1EEE7 106deg,#EADFC8 124deg,#161618 190deg,#161618 250deg,#8A6A2F 300deg,#EADFC8 330deg,#161618 360deg);animation:cadSpin 14s linear infinite}
@keyframes cadSpin{to{transform:rotate(360deg)}}
.pcard-wm{opacity:.12;filter:drop-shadow(0 1px 0 rgba(255,255,255,.16)) drop-shadow(0 -1px 0 rgba(22,22,24,.75))}
.tier-lock{background:linear-gradient(150deg,rgba(255,255,255,.78),rgba(241,238,231,.72));box-shadow:inset 0 0 0 1px rgba(22,22,24,.08),inset 0 1px 0 rgba(255,255,255,.9)}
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
.tu-sweep::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:5;background:linear-gradient(110deg,transparent 34%,rgba(255,255,255,.55) 48%,rgba(251,249,244,.25) 52%,transparent 66%);transform:translateX(-130%)}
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
.wm-shine{-webkit-mask:${WM_MASK} center/100% 100% no-repeat;mask:${WM_MASK} center/100% 100% no-repeat;overflow:hidden}
.wm-shine::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(255,255,255,0) 35%,rgba(255,255,255,.85) 50%,rgba(255,255,255,0) 65%);transform:translateX(-100%);animation:cadShimmer 1.6s cubic-bezier(.45,0,.2,1) .1s forwards}
.cad input[type=range]{-webkit-appearance:none;appearance:none;height:32px;background:transparent;width:100%;margin:0}
.cad input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:4px;background:linear-gradient(90deg,${C.ink} var(--p,50%),rgba(22,22,24,.12) var(--p,50%))}
.cad input[type=range]::-moz-range-track{height:4px;border-radius:4px;background:rgba(22,22,24,.12)}
.cad input[type=range]::-moz-range-progress{height:4px;border-radius:4px;background:${C.ink}}
.cad input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-12px;border-radius:50%;background:#fff;box-shadow:0 0 0 .5px rgba(22,22,24,.06),0 3px 8px rgba(22,22,24,.15),0 3px 1px rgba(22,22,24,.06)}
.cad input[type=range]::-moz-range-thumb{width:28px;height:28px;border:0;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(22,22,24,.15),0 3px 1px rgba(22,22,24,.06)}
.cad .dual input[type=range]{position:absolute;inset:0;pointer-events:none}
.cad .dual input[type=range]::-webkit-slider-runnable-track{background:transparent}
.cad .dual input[type=range]::-moz-range-track{background:transparent}
.cad .dual input[type=range]::-moz-range-progress{background:transparent}
.cad .dual input[type=range]::-webkit-slider-thumb{pointer-events:auto}
.cad .dual input[type=range]::-moz-range-thumb{pointer-events:auto}
.field{width:100%;height:52px;border-radius:16px;padding:0 16px;font-size:16px;background:rgba(255,255,255,.82);border:1px solid rgba(22,22,24,.09);box-shadow:inset 0 1px 2px rgba(22,22,24,.03);transition:border-color .2s,box-shadow .2s;outline:none}
.field:focus{border-color:rgba(22,22,24,.28);box-shadow:0 0 0 4px rgba(22,22,24,.06)}
.field.err{border-color:rgba(215,0,21,.55);box-shadow:0 0 0 4px rgba(215,0,21,.08)}
textarea.field{height:auto;padding:13px 16px;line-height:1.4;resize:none}
.cad input::placeholder,.cad textarea::placeholder{color:#686C72}
.cad select{-webkit-appearance:none;appearance:none}
.cad .leaflet-container{background:#F1EEE7;font:inherit;outline:0;-webkit-tap-highlight-color:transparent}
.cad .leaflet-tile-pane{will-change:transform}
.cad .soft-tiles .leaflet-tile-pane{filter:grayscale(.55) brightness(1.06) contrast(.92) sepia(.08)}
.cad .leaflet-control-attribution{background:rgba(255,255,255,.86)!important;border-radius:9px;margin:0 10px 0 0!important;padding:2px 7px!important;font-size:12px;line-height:1.5;color:${C.mute}}
.cad .leaflet-control-attribution a{color:${C.ink2};text-decoration:none}
.cad .leaflet-top{top:var(--map-t,0px)}
.cad .cad-marker{background:none;border:0;outline:0}
.cad .cad-marker:focus-visible .pin{box-shadow:0 0 0 3px rgba(138,106,47,.55),0 8px 18px -6px rgba(22,22,24,.32)}
.pin{background:linear-gradient(180deg,#fff,#F1EEE7);color:${C.ink};border:1px solid #fff;box-shadow:0 1px 1px rgba(22,22,24,.1),0 8px 18px -6px rgba(22,22,24,.32),inset 0 -1px 0 rgba(22,22,24,.05)}
.pin-sel{background:${C.ink};color:#fff;border-color:${C.ink};box-shadow:0 14px 26px -8px rgba(22,22,24,.6)}
.udot{position:relative;display:block;width:20px;height:20px;border-radius:50%;background:${C.blue};border:3px solid #fff;box-shadow:0 2px 8px rgba(138,106,47,.5),0 0 0 .5px rgba(22,22,24,.08)}
.udot-halo{position:absolute;display:block;left:50%;top:50%;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:rgba(138,106,47,.32)}
.cad .cad-hidden{visibility:hidden!important;pointer-events:none!important}
.cad-cluster{position:absolute;left:0;top:0;width:var(--s);height:var(--s);transform:translate(-50%,-50%);border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;
  font:600 14px/1 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.01em;color:${C.ink};
  background:radial-gradient(120% 120% at 30% 15%,rgba(255,255,255,.97),rgba(251,249,244,.94));
  box-shadow:0 0 0 5px rgba(255,255,255,.38),0 0 0 5.5px rgba(22,22,24,.06),0 10px 22px -10px rgba(22,22,24,.5),inset 0 0 0 .5px rgba(22,22,24,.08);transition:transform .25s}
.cad-cluster:active{transform:translate(-50%,-50%) scale(.92)}
.cad .cad-marker:focus-visible .cad-cluster{box-shadow:0 0 0 3px rgba(138,106,47,.55),0 10px 22px -10px rgba(22,22,24,.5)}
.cad{--spring-ios:cubic-bezier(.22,1,.36,1);--spring-bounce:cubic-bezier(.34,1.32,.64,1);overscroll-behavior-y:contain;touch-action:manipulation}
:where(.cad button:not(.pfx)){transition:scale .42s var(--spring-bounce),background-color .2s,color .2s,border-color .2s,box-shadow .2s,opacity .2s}
:where(.cad button:not(.pfx):not(:disabled):active){scale:.97;transition-duration:.06s}
@media (max-width:767px){.cad-full{width:100%;max-width:100vw;min-height:100dvh}}
@media (prefers-reduced-motion:reduce){.ping,.halo,.skel::after,.wm-shine::after,.dot1,.dot2,.dot3{animation:none}}
.dp-ring .r{stroke-dasharray:1;stroke-dashoffset:1}
.dp.holding .dp-ring .r{stroke-dashoffset:0;transition:stroke-dashoffset 1s linear}
.dp-wave{position:absolute;inset:0;border-radius:9999px;border:1.5px solid rgba(94,113,88,.45);opacity:0;pointer-events:none}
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
export const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap';
/** Globale Styles; lädt Inter (Fallback außerhalb von Apple-Geräten) & Instrument Serif nur, wenn die Seite sie nicht schon einbindet. */
export function GlobalStyles() {
  useEffect(() => {
    if (document.querySelector('link[data-cad-fonts]')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS_URL; l.setAttribute('data-cad-fonts', '');
    document.head.appendChild(l);
  }, []);
  return <style>{CSS + MOMENTE_CSS}</style>;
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
export const Press = React.forwardRef(function Press({ className = '', children, scale = 0.985, type = 'button', onClick, ...rest }, ref) {
  const click = onClick ? (e) => { Haptics.tap('light'); onClick(e); } : undefined;
  return (
    <motion.button ref={ref} type={type} whileTap={{ scale }} transition={{ type: 'spring', stiffness: 420, damping: 32 }} className={`pfx ${className}`} onClick={click} {...rest}>
      {children}
    </motion.button>
  );
});

/** Foto mit Shimmer-Platzhalter; lädt lazy & asynchron dekodiert. */
export function Photo({ id, tier = 'p', className = '', alt = '', pos, eager = false }) {
  const src = ph(id, tier);
  const [state, setState] = useState({ src, ok: false, err: false });
  if (state.src !== src) setState({ src, ok: false, err: false });
  return (
    <span className={`skel ${state.ok || state.err ? 'done' : ''} block overflow-hidden ${className}`} aria-hidden={alt ? undefined : true}>
      {src && !state.err && (
        <img
          ref={(el) => { if (el && el.complete && el.naturalWidth && !state.ok) setState((s) => ({ ...s, ok: true })); }}
          src={src} alt={alt} draggable={false} decoding="async" loading={eager ? 'eager' : 'lazy'}
          onLoad={() => setState((s) => ({ ...s, ok: true }))} onError={() => setState((s) => ({ ...s, err: true }))}
          className={`photo absolute inset-0 h-full w-full select-none object-cover transition-opacity duration-500 ${state.ok ? 'opacity-100' : 'opacity-0'}`}
          style={pos ? { objectPosition: pos } : undefined}
        />
      )}
    </span>
  );
}
export function Avatar({ src, name = '', size = 36, className = '', ring = false }) {
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${ring ? 'ring-2 ring-white' : ''} ${className}`}
      style={{ width: size, height: size, background: src ? undefined : 'linear-gradient(145deg,#DFD9CD,#DFD9CD)' }}>
      {src ? <Photo id={src} tier="a" className="absolute inset-0" /> : <span className="font-semibold text-grau" style={{ fontSize: size * 0.36 }}>{initials(name)}</span>}
    </span>
  );
}
export function Switch({ on, onChange, label, disabled = false }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 ${on ? 'bg-salbei' : 'bg-[rgba(104,108,114,.16)]'} ${disabled ? 'opacity-50' : ''}`}>
      <motion.span className="absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(22,22,24,.15),0_3px_1px_rgba(22,22,24,.06),0_0_0_.5px_rgba(22,22,24,.04)]"
        animate={{ x: on ? 20 : 0 }} transition={spring} />
    </button>
  );
}

/* Segmented Control: die Auswahl-Pille gleitet per Prozent-Translation (skalierungsfest) */
export function Segmented({ options, value, onChange, small = false, className = '', label }) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  const n = Math.max(1, options.length);
  const box = useRef(null); const pill = useRef(null); const drag = useRef(null); const raf = useRef(0); const quiet = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // Magnetisch: Pille folgt dem Finger (Ref-Style, 0 Re-Renders) und rastet mit Feder am nächsten Segment ein
  const down = (e) => { if (n < 2 || (e.pointerType === 'mouse' && e.button !== 0)) return; drag.current = { x0: e.clientX, id: e.pointerId, on: false }; };
  const move = (e) => {
    const d = drag.current; const b = box.current; const pl = pill.current; if (!d || !b || !pl) return;
    if (!d.on) { if (Math.abs(e.clientX - d.x0) < 6) return; d.on = true; try { b.setPointerCapture(d.id); } catch { /* ältere Browser */ } pl.classList.add('seg-drag'); }
    const rc = b.getBoundingClientRect(); const w = Math.max(1, (rc.width - 4) / n);
    const x = clamp(e.clientX - rc.left - 2 - w / 2, -6, (n - 1) * w + 6);
    cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => { if (pill.current) pill.current.style.setProperty('--seg-x', `${x.toFixed(1)}px`); });
  };
  const up = (e) => {
    const d = drag.current; drag.current = null; if (!d || !d.on) return;
    cancelAnimationFrame(raf.current); quiet.current = Date.now();
    const pl = pill.current; if (pl) { pl.classList.remove('seg-drag'); pl.style.removeProperty('--seg-x'); }
    const b = box.current; if (!b) return;
    const rc = b.getBoundingClientRect(); const j = clamp(Math.floor(((e.clientX - rc.left) / Math.max(1, rc.width)) * n), 0, n - 1);
    if (options[j] && options[j].value !== value) { Haptics.tap(); onChange(options[j].value); }
  };
  const cancel = () => { drag.current = null; const pl = pill.current; if (pl) { pl.classList.remove('seg-drag'); pl.style.removeProperty('--seg-x'); } };
  return (
    <div ref={box} className={`relative flex rounded-full bg-[rgba(104,108,114,.12)] p-[2px] ${className}`} role="radiogroup" aria-label={label} style={{ touchAction: 'pan-y' }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
      <span ref={pill} aria-hidden className="seg-pill absolute bottom-[2px] left-[2px] top-[2px] rounded-full bg-white shadow-[0_3px_8px_rgba(22,22,24,.12),0_3px_1px_rgba(22,22,24,.04),0_0_0_.5px_rgba(22,22,24,.04)]"
        style={{ width: `calc((100% - 4px) / ${n})`, transform: `translateX(var(--seg-x, ${i * 100}%)) scale(var(--seg-s, 1))` }} />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value}
          onClick={() => { if (Date.now() - quiet.current < 350) return; if (o.value !== value) onChange(o.value); }}
          className={`relative z-[1] flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 font-semibold transition-colors duration-200 ${small ? 'h-[28px] text-f12' : 'h-[34px] text-f14'} ${o.value === value ? 'text-obsidian' : 'text-grau'}`}>
          {o.icon && <o.icon size={small ? 13 : 15} />}{o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, icon: I, children, className = '', small = false, ...rest }) {
  return (
    <Press scale={0.95} onClick={onClick} aria-pressed={active} {...rest}
      className={`flex shrink-0 items-center gap-1.5 rounded-full font-medium transition-colors duration-200 ${small ? 'h-[32px] px-3 text-f12' : 'h-[38px] px-3.5 text-f14'} ${active ? 'ink' : 'card text-graphit'} ${className}`}>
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

export const IconBtn = ({ children, onClick, label, className = '', size = 40, tone = 'chrome', ...rest }) => (
  <Press scale={0.92} onClick={onClick} aria-label={label} title={label} {...rest}
    className={`${tone} flex shrink-0 items-center justify-center rounded-full text-obsidian ${className}`} style={{ width: size, height: size }}>
    {children}
  </Press>
);

export const SectionTitle = ({ children, action, onAction, sub }) => (
  <div className="mb-3 mt-9 flex items-end justify-between gap-3 px-5">
    <div className="min-w-0">
      <h2 className="text-f20 font-semibold tracking-[-0.022em]">{children}</h2>
      {sub && <p className="mt-0.5 text-f14 text-grau">{sub}</p>}
    </div>
    {action && (
      <button type="button" onClick={onAction} className="tap flex shrink-0 items-center gap-0.5 pb-0.5 text-f14 font-medium text-grau">
        {action}<ChevronRight size={16} />
      </button>
    )}
  </div>
);

/** Formularfeld mit Label, Fehlertext und Shake bei Fehlern */
export const SHAKE = { x: [0, -10, 9, -7, 6, -3, 2, 0], transition: { duration: 0.45, ease: 'easeOut' } };
/** Shake-Animation, ausgelöst über einen Zähler (ohne das Feld neu zu mounten → Fokus bleibt) */
export function useShake(n) {
  const ctl = useAnimationControls();
  useEffect(() => { if (n) ctl.start(SHAKE); }, [n, ctl]);
  return ctl;
}
export function Field({ label, error, shake = 0, right, left, as = 'input', className = '', hint, ...props }) {
  const El = as;
  const id = useId();
  const ctl = useShake(shake);
  return (
    <motion.div className={className} animate={ctl}>
      {label && <label htmlFor={id} className="mb-1.5 block px-1 text-f12 font-semibold uppercase tracking-[0.04em] text-grau">{label}</label>}
      <div className="relative">
        <El id={id} aria-invalid={!!error} aria-describedby={error ? `${id}e` : undefined} className={`field ${error ? 'err' : ''} ${right ? 'pr-12' : ''}`} style={left ? { paddingLeft: 34 } : undefined} {...props} />
        {left && <div className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-f16 font-semibold text-grau">{left}</div>}
        {right && <div className="absolute inset-y-0 right-1.5 flex items-center">{right}</div>}
      </div>
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p key="e" id={`${id}e`} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1.5 px-1 text-f12 font-medium text-rot">{error}</motion.p>
        ) : hint ? (
          <motion.p key="h" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-1.5 px-1 text-f12 text-grau">{hint}</motion.p>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

/** iOS-Slider (Track zeigt den Fortschritt über eine CSS-Variable) */
export function Slider({ value, min, max, step = 1, onChange, label, valueText }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={valueText}
      onChange={(e) => onChange(Number(e.target.value))} style={{ '--p': `${p}%` }} />
  );
}

export const Skeleton = ({ className = '', style }) => <span className={`skel block ${className}`} style={style} aria-hidden="true" />;

/* ────────────────────────────────────────────────────────────────────────────
   12 · SHEETS — iOS-Physik: der Screen darunter skaliert auf 0,95, Radius 28, Dim.
   Gestapelte Sheets rücken nach hinten. Griff & Kopfzeile ziehen zum Schließen.
   ──────────────────────────────────────────────────────────────────────────── */
export const SHEET_IN = { duration: 0.26, ease: [0.22, 1, 0.36, 1] };
export const SHEET_OUT = { duration: 0.26, ease: [0.22, 1, 0.36, 1] };
/** 0 = Sheet offen, 1 = ganz heruntergezogen – koppelt den Hintergrund (0,95 → 1) an den Finger. */
export const sheetPull = motionValue(0);
export const PULL_SPRING = { type: 'spring', stiffness: 420, damping: 38 };
export const SHEET_VARIANTS = { out: (v) => ({ y: '100%', transition: v ? { type: 'spring', stiffness: 520, damping: 46, velocity: v, restDelta: 1 } : SHEET_OUT }) };
export function Sheet({ open, onClose, label, title, subtitle, left, right, header, footer, children, size = 'large', bodyRef, bodyClass = '', closeLabel = 'Schließen' }) {
  const layer = useContext(LayerCtx);
  const { stack, push, pop } = useContext(SheetCtx);
  const id = useId();
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const openedAt = useRef(0);
  const panelRef = useRef(null);
  const controls = useDragControls();
  const dragOut = useRef(0);
  useEffect(() => {
    if (!open) return undefined;
    openedAt.current = performance.now(); dragOut.current = 0;
    const prev = document.activeElement;
    push(id, () => closeRef.current());
    const t = setTimeout(() => panelRef.current && panelRef.current.focus({ preventScroll: true }), 60);
    return () => { clearTimeout(t); pop(id); if (prev && typeof prev.focus === 'function' && document.contains(prev)) prev.focus({ preventScroll: true }); };
  }, [open, id, push, pop]);
  const idx = stack.indexOf(id);
  const lastIdx = useRef(0); if (idx >= 0) lastIdx.current = idx;
  const level = idx >= 0 ? idx : lastIdx.current;
  const covered = idx >= 0 && idx < stack.length - 1;
  const kb = useKeyboardInset(open && idx >= 0 && !covered);
  const dismiss = () => { if (performance.now() - openedAt.current > 380) closeRef.current(); };
  const startDrag = (e) => { if (e.target.closest('button,a,input,textarea,select,[data-nodrag]')) return; controls.start(e); };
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
  const offset = 8 + level * 10;
  const h = `calc(100% - var(--top) - ${offset + kb}px)`;
  if (!layer) return null;
  return createPortal(
    <AnimatePresence custom={dragOut.current}>
      {open && (
        <React.Fragment key="s">
          <motion.div className="pointer-events-auto absolute inset-0" style={{ zIndex: 10 + level * 2 }} onClick={dismiss}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-hidden="true" />
          <motion.div ref={panelRef} role="dialog" aria-modal="true" aria-label={label || title} tabIndex={-1}
            className="sheet pointer-events-auto absolute inset-x-0 flex flex-col overflow-hidden rounded-t-[30px] outline-none"
            style={{ zIndex: 11 + level * 2, bottom: kb, transformOrigin: '50% 0%', ...(size === 'large' ? { height: h } : { maxHeight: h }) }}
            initial={{ y: '100%' }} animate={{ y: 0, scale: covered ? 0.94 : 1 }} exit="out" variants={SHEET_VARIANTS} custom={dragOut.current} transition={SHEET_IN}
            drag="y" dragControls={controls} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.03, bottom: 0.8 }}
            onDrag={(e, info) => { if (stack.length <= 1) sheetPull.set(clamp(info.offset.y / 340, 0, 1)); }}
            onDragEnd={(e, info) => {
              animate(sheetPull, 0, PULL_SPRING);
              if (info.offset.y > 90 || info.velocity.y > 500) { dragOut.current = Math.max(1, info.velocity.y); closeRef.current(); }
            }}>
            <div className="shrink-0 touch-none" onPointerDown={startDrag}>
              <div className="flex justify-center pb-1 pt-2"><span className="h-[5px] w-9 rounded-full bg-[rgba(22,22,24,.16)]" /></div>
              {header || ((title || left) && (
                <div className="flex min-h-[48px] items-center gap-2 px-4 pb-2 pt-1">
                  {left}
                  <div className="min-w-0 flex-1">
                    {title && <h2 className="truncate text-f20 font-semibold tracking-[-0.02em]">{title}</h2>}
                    {subtitle && <p className="truncate text-f12 text-grau">{subtitle}</p>}
                  </div>
                  {right !== undefined ? right : <IconBtn label={closeLabel} onClick={() => closeRef.current()} size={34} tone="soft"><X size={17} /></IconBtn>}
                </div>
              ))}
            </div>
            <div ref={bodyRef} data-sheet-body="" className={`noscroll min-h-0 flex-1 overflow-y-auto overscroll-contain ${bodyClass}`} style={footer ? undefined : { paddingBottom: 'calc(var(--bot) + 18px)' }}>{children}</div>
            {footer && <div className="shrink-0" style={{ paddingBottom: kb ? 8 : 'calc(var(--bot) + 8px)' }}>{footer}</div>}
            <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-black" initial={false} animate={{ opacity: covered ? 0.1 : 0 }} transition={SHEET_IN} />
          </motion.div>
        </React.Fragment>
      )}
    </AnimatePresence>,
    layer,
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   13 · MARKE: Metronom-A (Nadel schwingt um ihre Achse), Wortmarke, Icons
   ──────────────────────────────────────────────────────────────────────────── */
export const A_BODY_PATHS = A_BODY;
/** Nadel-Schwingung per rAF: Keyframes mit kurzem Halt an den Umkehrpunkten (Uhrwerk-Charakter) */
export function swingNeedle(el, { frames = [0, 14, 14, -14, -14, 0], times = [0, 0.21, 0.31, 0.62, 0.72, 1], duration = 1700, onDone } = {}) {
  if (!el) return () => {};
  let raf = 0; let t0 = 0;
  const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
  const step = (now) => {
    if (!t0) t0 = now;
    const p = Math.min(1, (now - t0) / duration);
    let i = 0; while (i < times.length - 2 && p > times[i + 1]) i++;
    const span = times[i + 1] - times[i] || 1;
    const a = frames[i] + (frames[i + 1] - frames[i]) * ease(clamp((p - times[i]) / span, 0, 1));
    el.setAttribute('transform', `rotate(${a.toFixed(2)} ${A_PIVOT[0]} ${A_PIVOT[1]})`);
    if (p < 1) raf = requestAnimationFrame(step); else if (onDone) onDone();
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
export function MetronomeA({ size = 40, swing = 0, color = C.ink, className = '', onSwingEnd, swingOpts }) {
  const needle = useRef(null);
  const reduce = useReducedMotion();
  const endRef = useRef(onSwingEnd); endRef.current = onSwingEnd;
  const optsRef = useRef(swingOpts); optsRef.current = swingOpts;
  useEffect(() => {
    if (!swing) return undefined;
    if (reduce) { if (endRef.current) endRef.current(); return undefined; }
    return swingNeedle(needle.current, { ...optsRef.current, onDone: () => endRef.current && endRef.current() });
  }, [swing, reduce]);
  return (
    <svg viewBox={`${A_BOX.x} ${A_BOX.y} ${A_BOX.w} ${A_BOX.h}`} height={size} width={(size * A_BOX.w) / A_BOX.h} className={className} aria-hidden="true">
      <path d={A_BODY_PATHS} fill={color} fillRule="evenodd" />
      <g ref={needle}><path d={A_NEEDLE} fill={color} /></g>
    </svg>
  );
}
export function Wordmark({ height = 18, color = C.ink, className = '' }) {
  return (
    <svg viewBox={`${WM_X} 0 ${WM_W} ${WM_H}`} height={height} width={(height * WM_W) / WM_H} className={className} role="img" aria-label={APP_NAME}>
      {WM.map((l, i) => (l.d ? <path key={i} d={l.d} fill={color} fillRule="evenodd" /> : null))}
      <path d={A_BODY_PATHS} fill={color} fillRule="evenodd" /><path d={A_NEEDLE} fill={color} />
    </svg>
  );
}
export function AppIcon({ size = 76 }) {
  return (
    <span className="relative inline-flex items-center justify-center overflow-hidden" style={{ width: size, height: size, borderRadius: size * 0.2237,
      background: 'radial-gradient(120% 90% at 20% 0%, #FFFFFF 0%, #F1EEE7 45%, #DFD9CD 100%)',
      boxShadow: '0 1px 1px rgba(22,22,24,.06), 0 12px 28px -10px rgba(22,22,24,.28), inset 0 1px 0 #fff, inset 0 -1px 0 rgba(22,22,24,.06)' }}>
      <MetronomeA size={size * 0.56} />
    </span>
  );
}
/** Mechanischer Zahlen-Roller: Ziffern rollen per translateY ein (Baseline bleibt dank Platzhalter-Ziffer exakt) */
export const ROLL_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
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
