/**
 * CADENCE — Same rhythm. Same pace.
 * Interaktiver Mobile-App-Prototyp als Single-File React-App.
 *
 * Stack: React 18 · Tailwind CSS · Framer Motion · Lucide Icons · Web Audio API
 * Alle Sounds werden zur Laufzeit synthetisiert (keine Audiodateien),
 * die Karte ist eine eigene Vektor-Karte (keine API-Keys),
 * Fotos kommen vom Unsplash-CDN (Unsplash License).
 *
 * Einbinden: <App /> in ein Projekt mit Tailwind (content muss diese Datei enthalten).
 */
import React, { useState, useEffect, useRef, useMemo, useCallback, useId, memo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion, useDragControls } from 'framer-motion';
import {
  House, Users, HeartHandshake, UserRound, Watch, RotateCcw, Plus, Check, X, ChevronRight,
  MapPin, LocateFixed, Minus, Clock, CalendarDays, Activity, Heart, Send,
  BadgeCheck, Footprints, Dumbbell, Bike, Flame, Timer, Mountain, Trophy, Zap, Sparkles,
  Pencil, RefreshCw, TrendingUp, Route, Search, Bluetooth, Sunrise, Lock, ShieldCheck,
  Medal, Target, Ruler, Volume2, VolumeX, Play, Map as MapIcon, List, Coffee, Eye,
} from 'lucide-react';

/* ────────────────────────────────────────────────────────────────────────────
   1 · FOTOS (Unsplash, ruhige cinematische Sport-Nische)
   ──────────────────────────────────────────────────────────────────────────── */
const P = {
  me: '1506794778202-cad84cf45f1d',
  sarah: '1544005313-94ddf0286df2', sarahRun: '1530143311094-34d807799e8f', sarahTrail: '1470071459604-3b5ec3a7fe05',
  lena: '1548690312-e3b507d8c110', lenaLift: '1541534741688-6078c6bfb5c5', lenaGym: '1574680096145-d05b474e2155',
  mia: '1534528741775-53994a69daeb', miaCourt: '1595435934249-5df7ed86e1c0', miaClay: '1554068865-24cecd4e34b8',
  clara: '1438761681033-6461ffad8d80', claraBike: '1541625602330-2277a4c46182', claraDusk: '1502224562085-639556652f33',
  noah: '1559166631-ef208440c75a', noahGym: '1517836357463-d25dfeac3438', noahRopes: '1434596922112-19c563067271',
  lukas: '1539571696357-5a69c17a67c6', nora: '1494790108377-be9c29b29330', ben: '1599566150163-29194dcaad36',
  emma: '1580489944761-15a19d654956', jule: '1517841905240-472988babdf9', tom: '1507003211169-0a1dd7228f2d',
  amir: '1500648767791-00dcc994a43e',
  runSunrise: '1513593771513-7b58b6c4af38', forest: '1441974231531-c6227db76b6e', hybrid: '1534438327276-14e5300c3a48',
  peloton: '1517649763962-0c623066013b', nightRun: '1552674605-db6ffd4facb5', tennis: '1622279457486-62dcc4a431d6',
  marathon: '1452626038306-9aae5e071dd3', dumbbells: '1576678927484-cc907957088c', track: '1461896836934-ffe607ba8211',
  stairs: '1476480862126-209bfaa8edc8',
};
/** Unsplash-URL. Für Offline-/Sandbox-Builds kann window.CADENCE_LOCAL_IMAGES auf einen Ordner zeigen. */
const ph = (id, tier = 'p') => {
  const local = typeof window !== 'undefined' && window.CADENCE_LOCAL_IMAGES;
  if (local) return `${local}${id}${tier === 'a' ? '-a' : ''}.jpg`;
  return tier === 'a'
    ? `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=faces&w=240&h=240&q=70`
    : `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=72`;
};

/* ────────────────────────────────────────────────────────────────────────────
   2 · MARKE: Wortmarke (Vektor, pro Buchstabe) & Konstanten
   ──────────────────────────────────────────────────────────────────────────── */
const WM = [{"x0":8,"x1":336,"d":"M188 13C168 15 146 20 127 28C120 31 112 35 110 36C109 37 105 39 102 41C89 49 79 56 67 69C55 81 49 88 40 103C18 141 8 180 9 228C10 267 18 300 35 329C37 333 39 337 39 337C39 338 47 351 53 358C63 370 74 381 87 391C91 394 95 397 95 397C95 399 113 409 123 413C141 421 161 426 182 429C190 430 222 429 231 428C260 425 283 418 305 407C314 402 320 399 320 397C321 397 322 395 324 394C327 391 330 388 331 385C332 382 333 379 334 355C335 345 336 331 336 325C337 313 337 312 335 309C333 307 331 307 329 308C327 309 326 311 321 321C319 325 316 330 315 332C314 335 313 337 313 337C313 338 311 340 309 343C296 365 278 384 262 395C260 396 259 397 259 397C258 400 240 408 229 410C211 415 191 415 174 410C163 407 144 399 144 397C144 397 142 396 140 395C127 386 114 375 104 362C99 356 91 344 89 340C88 338 86 334 85 332C69 300 61 263 61 222C61 201 62 189 65 172C71 142 77 124 89 102C104 74 127 51 153 40C156 39 159 37 159 37C161 36 170 33 175 32C189 28 207 28 221 31C229 32 239 35 241 37C242 37 244 38 247 40C270 51 288 69 302 92C305 97 312 111 315 119C319 128 320 131 323 131C325 131 328 129 328 126C328 125 329 110 329 92C329 56 329 56 326 51C324 48 319 43 314 40C312 39 310 37 309 36C308 35 304 33 301 32C270 17 226 9 188 13"},{"x0":347,"x1":706,"d":"M525 12C516 18 490 63 477 95C476 97 473 105 471 111C463 129 455 149 453 158C452 160 449 169 446 179C443 188 439 200 437 206C435 212 432 221 430 227C429 232 424 245 421 255C418 265 415 275 415 276C414 278 411 289 407 302C403 315 398 327 397 331C396 334 395 340 394 344C389 360 381 379 374 391C372 394 370 397 370 398C368 403 359 411 352 415C346 417 345 419 348 422L349 424 401 424C429 424 453 423 453 423C454 423 455 421 463 410C469 402 472 398 472 397C472 396 477 389 482 381C488 373 496 361 500 355C504 349 509 343 510 341C511 340 512 338 512 337C512 337 515 332 524 319C538 299 552 278 553 277C553 276 556 271 560 266C563 261 570 251 574 244L583 232 589 232C596 233 600 232 606 229C614 225 619 218 623 206C625 199 625 188 623 182C622 180 622 177 622 177C622 177 625 172 628 167C632 162 636 156 636 155C637 153 645 143 653 131C668 108 674 100 676 96C677 95 681 89 685 83C696 67 698 63 696 62C695 61 693 61 691 63C689 65 681 75 651 112C645 120 634 133 628 141C623 148 617 155 617 156C614 159 609 166 608 166C608 166 605 167 601 167C593 167 587 169 581 172C565 182 558 201 565 215L566 218 563 222C558 228 534 258 528 265C525 269 522 273 521 274C520 275 519 277 519 277C519 277 516 282 512 286C504 297 500 302 490 313C486 318 480 325 477 329C474 333 472 336 472 337C472 337 468 341 464 346C461 351 455 358 452 362C449 366 442 375 436 382C430 390 425 396 424 397C424 399 417 406 417 406C416 406 412 401 412 398C411 397 410 395 410 394C406 382 406 369 412 349C413 345 414 340 414 339C415 337 423 307 428 291C430 287 431 281 432 277C433 274 437 260 442 246C446 233 450 219 451 217C455 202 472 151 477 138C484 119 487 114 489 108C491 104 493 100 493 98C497 89 508 68 510 67C511 66 511 66 513 69C525 88 541 124 553 159C556 167 558 171 559 172C560 172 561 171 564 169C568 164 574 161 580 157C586 155 589 154 595 153C598 153 600 153 600 152C601 151 597 139 593 129C577 90 571 77 559 54C554 46 550 38 549 37C548 34 537 17 536 15C533 11 528 10 525 12M623 232C616 240 607 245 596 246L590 246 588 248L585 250 586 254C587 255 588 261 590 266C592 272 593 276 593 277C593 278 594 281 595 285C597 292 604 313 608 326C609 330 610 334 611 336C611 338 613 344 615 351C620 371 621 377 621 387C621 396 621 400 619 404C616 409 611 412 605 414C600 416 598 419 601 422L602 423 653 423L705 423 706 422C707 421 707 418 706 417C706 416 703 415 701 414C699 413 695 410 694 409C691 407 684 399 684 398C684 397 683 395 681 392C676 384 673 376 665 351C664 345 662 339 661 336C660 333 658 327 657 322C649 298 643 279 643 277C642 275 633 243 630 234C628 231 628 229 627 229C627 229 625 230 623 232"},{"x0":727,"x1":1050,"d":"M730 19C726 22 728 25 735 28C741 31 744 34 747 40C750 45 751 52 752 61C754 71 754 369 752 380C752 386 750 393 749 395C749 396 749 396 749 397C749 399 746 403 743 407C741 410 737 412 733 414C729 415 728 417 728 419C728 420 728 421 729 422L730 424 802 423C864 423 874 423 879 422C897 420 915 416 929 411C940 407 958 399 958 397C958 397 960 395 962 394C983 382 1001 366 1015 346C1018 342 1020 338 1020 337C1021 337 1022 333 1024 330C1039 304 1047 277 1050 243C1051 234 1051 208 1050 200C1046 163 1036 131 1021 106C1019 104 1017 100 1016 99C1006 83 987 64 970 52C961 46 944 37 936 33C917 26 895 21 870 19C859 18 732 18 730 19M814 34C808 34 803 34 803 35C802 35 802 408 802 408C803 409 857 409 864 408C875 407 886 405 896 402C902 400 906 398 906 397C906 397 910 395 914 393C931 384 940 377 952 364C960 355 972 339 972 337C972 337 973 334 974 332C999 288 1006 220 992 160C987 138 981 121 968 101C950 70 922 49 890 40C888 40 884 38 881 38C867 34 842 32 814 34"},{"x0":1072,"x1":1284,"d":"M1074 19C1073 20 1072 21 1072 23C1072 24 1074 26 1076 27C1090 32 1095 45 1097 75C1097 92 1097 365 1097 374C1095 390 1092 401 1087 408C1084 411 1082 413 1077 415C1072 417 1071 418 1072 421C1073 424 1065 424 1175 424L1275 424 1275 422C1276 421 1278 410 1280 399C1280 397 1282 390 1283 384C1286 369 1286 368 1283 366C1280 365 1277 366 1273 374C1271 377 1268 380 1266 382C1263 386 1253 393 1248 395C1247 396 1246 397 1246 397C1246 400 1224 405 1204 408C1197 408 1148 409 1146 408C1146 408 1146 403 1146 318L1146 229 1168 229C1194 229 1203 230 1212 232C1227 236 1233 241 1237 253C1239 258 1240 260 1243 260C1245 260 1246 258 1247 256C1247 252 1247 185 1246 184C1244 179 1240 180 1238 186C1233 200 1225 207 1208 210C1197 212 1193 212 1169 212L1146 212 1146 123L1146 34 1155 34C1180 33 1206 34 1215 36C1245 43 1258 52 1268 72C1270 76 1272 78 1274 78C1275 78 1277 76 1278 73C1278 70 1278 71 1275 52C1274 45 1272 35 1271 30C1270 23 1269 20 1268 19C1267 18 1076 18 1074 19"},{"x0":1304,"x1":1623,"d":"M1307 19C1305 20 1304 21 1304 23C1304 25 1305 25 1311 28C1317 31 1321 34 1324 38C1329 45 1332 49 1334 55L1337 60 1338 70C1338 89 1338 348 1337 356C1335 378 1330 396 1323 406C1322 408 1320 410 1319 411C1317 412 1311 416 1310 416C1309 416 1307 418 1307 419C1307 420 1308 421 1308 422L1309 423 1346 423C1382 424 1383 424 1384 423C1386 421 1386 420 1386 418C1385 417 1384 416 1381 414C1373 411 1367 404 1364 396C1361 386 1359 382 1358 377C1356 367 1356 358 1355 343C1354 325 1354 83 1355 83C1355 83 1364 95 1364 97C1365 97 1367 101 1370 105C1372 109 1378 117 1381 123C1385 129 1392 139 1396 145C1400 152 1405 159 1406 162C1410 168 1421 185 1433 203C1438 210 1442 217 1442 217C1442 217 1443 219 1444 221C1445 223 1449 229 1452 234C1456 239 1464 251 1469 260C1475 268 1480 276 1481 277C1481 278 1485 284 1489 291C1494 298 1502 311 1508 320C1514 329 1519 336 1519 337C1520 338 1526 348 1533 359C1553 388 1558 397 1558 397C1558 398 1559 400 1561 402C1563 405 1566 410 1569 414C1578 428 1580 430 1585 430C1588 430 1591 428 1592 424C1592 422 1592 389 1592 265C1592 109 1593 94 1594 79C1597 51 1604 35 1618 28C1620 27 1623 25 1623 25C1624 24 1624 21 1623 20L1622 19 1585 19L1547 19 1546 20C1543 23 1544 25 1550 28C1556 31 1560 34 1563 39C1569 49 1572 63 1574 83C1575 90 1575 104 1575 213C1576 280 1575 335 1575 335C1575 335 1573 332 1571 328C1568 325 1560 312 1552 300C1544 288 1538 278 1537 277C1537 276 1532 269 1527 261C1511 236 1508 231 1492 206C1484 194 1476 181 1467 167C1463 162 1461 157 1461 157C1461 157 1459 154 1457 151C1454 148 1449 139 1444 131C1439 124 1433 113 1429 108C1426 103 1422 98 1422 97C1421 96 1420 93 1418 90C1416 87 1411 80 1407 73C1402 66 1396 56 1393 51C1390 47 1386 41 1385 38C1381 32 1376 24 1375 22C1372 18 1373 19 1338 19C1321 19 1307 19 1307 19"},{"x0":1638,"x1":1966,"d":"M1821 13C1792 15 1756 25 1737 38C1717 51 1709 57 1698 68C1687 79 1679 88 1674 97C1667 108 1666 111 1662 118C1642 158 1634 207 1641 255C1645 285 1652 307 1665 330C1667 334 1669 337 1669 338C1669 338 1675 347 1679 352C1691 368 1704 381 1721 394C1723 395 1725 397 1725 397C1725 398 1734 404 1743 409C1798 437 1876 437 1933 408C1942 404 1950 399 1950 398C1951 397 1953 395 1955 392C1963 385 1963 386 1965 355C1965 345 1966 333 1967 330C1967 318 1967 312 1966 310C1964 308 1962 307 1960 308C1957 309 1956 311 1952 319C1950 323 1947 328 1946 331C1944 334 1943 337 1943 337C1943 338 1936 349 1932 355C1920 372 1908 384 1893 394C1891 395 1890 397 1889 397C1888 400 1871 407 1860 410C1850 413 1845 413 1832 413C1818 413 1812 412 1801 409C1791 406 1774 399 1774 397C1774 397 1771 395 1767 392C1751 381 1740 370 1728 354C1724 349 1718 338 1718 337C1718 337 1716 333 1714 328C1706 312 1699 292 1696 276C1691 251 1691 245 1691 221C1691 208 1691 199 1691 195C1696 156 1703 131 1721 99C1734 74 1759 51 1784 40C1786 39 1789 38 1790 37C1793 35 1804 32 1813 30C1819 29 1837 29 1844 30C1857 31 1866 34 1877 39C1895 48 1904 56 1918 71C1929 84 1939 100 1946 119C1949 128 1951 131 1954 131C1956 131 1957 130 1958 127C1959 125 1959 123 1960 94C1960 71 1960 61 1960 59C1958 52 1954 47 1945 41C1943 39 1940 37 1939 37C1937 35 1924 28 1916 26C1888 15 1852 10 1821 13"},{"x0":1990,"x1":2203,"d":"M1991 20C1990 21 1990 23 1991 25C1991 25 1993 27 1996 28C2007 33 2012 41 2014 59C2015 67 2016 147 2016 263C2016 376 2016 379 2013 391C2012 393 2011 396 2011 397C2010 400 2007 405 2004 409C2001 412 2000 413 1996 414C1990 416 1988 419 1991 422L1992 423 2093 423L2194 423 2194 422C2196 420 2204 374 2204 370C2204 366 2200 364 2197 367C2196 368 2194 371 2192 373C2187 382 2177 390 2167 395C2165 396 2164 397 2164 397C2164 400 2143 405 2125 407C2116 408 2067 409 2065 408C2064 407 2064 229 2065 229C2066 228 2101 229 2109 229C2129 230 2141 234 2149 242C2151 244 2153 247 2157 255C2158 260 2162 261 2164 258C2165 256 2165 254 2165 225C2166 186 2165 184 2163 182C2162 181 2162 181 2160 181C2158 182 2157 183 2155 188C2151 199 2146 204 2134 208C2123 212 2111 213 2083 212L2064 212 2064 123L2064 34 2065 34C2067 33 2092 34 2108 34C2121 35 2131 35 2135 37C2136 37 2139 38 2142 39C2165 44 2176 53 2187 73C2190 78 2194 79 2196 75C2197 73 2196 69 2193 49C2189 28 2187 20 2186 19C2186 19 2169 19 2089 19L1993 19 1991 20"}];
const WM_W = 2212, WM_H = 440;
const WM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WM_W} ${WM_H}">${WM.map((l) => `<path fill="#fff" fill-rule="evenodd" d="${l.d}"/>`).join('')}</svg>`;
const WM_MASK = `url("data:image/svg+xml;utf8,${encodeURIComponent(WM_SVG)}")`;

const C = {
  bg: '#0D0E11', bg2: '#16181D', ink: '#F4F2EE', plat: '#E5E7EB', ti: '#9CA3AF', mute: '#6B7280',
  emerald: '#3CCB98',
};
const spring = { type: 'spring', stiffness: 420, damping: 34 };
const ease = [0.16, 1, 0.3, 1];

/* ────────────────────────────────────────────────────────────────────────────
   3 · DATEN
   ──────────────────────────────────────────────────────────────────────────── */
const TennisIcon = ({ size = 24, strokeWidth = 2, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M5.2 5.8c3.4 3.4 3.4 9 0 12.4M18.8 5.8c-3.4 3.4-3.4 9 0 12.4" />
  </svg>
);
const SPORTS = {
  Running: { label: 'Running', icon: Footprints, img: P.runSunrise },
  Hybrid: { label: 'Hybrid', icon: Zap, img: P.hybrid },
  Gym: { label: 'Gym', icon: Dumbbell, img: P.dumbbells },
  Cycling: { label: 'Cycling', icon: Bike, img: P.peloton },
  Tennis: { label: 'Tennis', icon: TennisIcon, img: P.tennis },
};
const SPORT_KEYS = Object.keys(SPORTS);

const ME_INIT = {
  name: 'Leon Hartmann', first: 'Leon', age: 29, city: 'Berlin-Mitte', photo: P.me, paceSec: 324,
  focus: 'Hybrid', goal: 'Halbmarathon unter 1:35',
  tags: ['Hybrid Athlete', 'Running', 'Hypertrophie', 'Halbmarathon'],
  prompts: [
    { q: 'Mein nächstes großes Ziel …', a: 'Berlin-Halbmarathon unter 1:35 – und danach mein erster Hyrox in der Pro-Division.' },
    { q: 'Du hast mich sofort überzeugt, wenn deine Pace …', a: '… auf dem letzten Kilometer schneller wird statt langsamer.' },
    { q: 'Nach dem Training findest du mich …', a: '… mit Flat White und Zimtschnecke am Monbijoupark.' },
  ],
  showStats: true, hideLocation: true, verifiedOnly: false,
};
const ALL_TAGS = ['Hybrid Athlete', 'Running', 'Hypertrophie', 'Halbmarathon', 'Hyrox', 'Trailrunning', 'Triathlon', 'Cycling', 'Tennis', 'Mobility', 'Marathon', '10 km', 'Frühsport', 'Zone 2'];
const TAG_PHRASE = { 'Hybrid Athlete': 'Hybrid-Training', Hypertrophie: 'Krafttraining', Halbmarathon: 'Halbmarathon-Training', 'Zone 2': 'Zone-2-Training', Frühsport: 'Frühsport', '10 km': '10-km-Fokus' };
const PROMPT_QUESTIONS = [
  { q: 'Mein perfektes Date nach einem langen Lauf …', dating: true },
  { q: 'Du hast mich sofort überzeugt, wenn deine Pace …', dating: true },
  { q: 'Mein nächstes großes Ziel …' },
  { q: 'Gemeinsames Warm-up oder direkt loslaufen?' },
  { q: 'Nach dem Training findest du mich …' },
  { q: 'Mein liebster Long Run in Berlin …' },
  { q: 'Meine unpopulärste Trainingsmeinung …' },
];
const isDatingQ = (q) => !!PROMPT_QUESTIONS.find((x) => x.q === q && x.dating);

const COMMUNITIES = [
  { id: 'mitte', name: 'Laufgruppe Berlin-Mitte', place: 'Monbijoupark', members: 1284, sport: 'Running', img: P.runSunrise, when: 'Di & Do · 18:30' },
  { id: 'tiergarten', name: 'Tiergarten Trail Club', place: 'Großer Tiergarten', members: 642, sport: 'Running', img: P.forest, when: 'Sa · 8:00' },
  { id: 'hybrid', name: 'Hybrid Collective', place: 'Kreuzberg · Halle 4', members: 918, sport: 'Hybrid', img: P.hybrid, when: 'Mo, Mi, Fr · 19:00' },
  { id: 'spree', name: 'Spree Riders', place: 'Treptower Park', members: 451, sport: 'Cycling', img: P.peloton, when: 'So · 6:45' },
  { id: 'night', name: 'Night Run Friedrichshain', place: 'Boxhagener Platz', members: 733, sport: 'Running', img: P.nightRun, when: 'Do · 20:30' },
  { id: 'tennis', name: 'Grunewald Tennis Social', place: 'Grunewald', members: 214, sport: 'Tennis', img: P.tennis, when: 'Sa · 17:00' },
];

const PEOPLE = [
  { id: 'lukas', name: 'Lukas', age: 26, sport: 'Running', img: P.lukas },
  { id: 'nora', name: 'Nora', age: 28, sport: 'Hybrid', img: P.nora },
  { id: 'ben', name: 'Ben', age: 31, sport: 'Cycling', img: P.ben },
  { id: 'emma', name: 'Emma', age: 25, sport: 'Tennis', img: P.emma },
  { id: 'jule', name: 'Jule', age: 27, sport: 'Gym', img: P.jule },
];

const PROFILES = [
  {
    id: 'sarah', name: 'Sarah', age: 27, sport: 'Trailrunnerin', area: 'Prenzlauer Berg', km: '2,1', paceSec: 318, likesYou: false,
    modes: ['dating', 'sport'], tags: ['Trailrunning', 'Running', 'Halbmarathon', 'Frühsport'],
    photos: [P.sarah, P.sarahRun, P.sarahTrail],
    stats: [['Ø Pace', '5:18 /km'], ['Woche', '38 km'], ['Lieblingsdistanz', 'Halbmarathon']],
    basics: [[Ruler, '1,68 m'], [Sunrise, 'Frühaufsteherin'], [Target, 'Ziel: Ultra 50 km']],
    prompts: [
      { q: 'Mein perfektes Date nach einem langen Lauf …', a: 'Franzbrötchen, Filterkaffee und Füße hoch – mit Blick auf die Spree.', dating: true },
      { q: 'Gemeinsames Warm-up oder direkt loslaufen?', a: 'Warm-up. Wer kalt startet, jammert bei Kilometer drei.' },
      { q: 'Mein nächstes großes Ziel …', a: 'Mein erster Ultra: fünfzig Kilometer durch die Sächsische Schweiz im Mai.' },
    ],
  },
  {
    id: 'lena', name: 'Lena', age: 29, sport: 'Hybrid Athlete', area: 'Kreuzberg', km: '1,4', paceSec: 335, likesYou: true,
    modes: ['dating', 'sport'], tags: ['Hybrid Athlete', 'Hyrox', 'Hypertrophie', 'Running'],
    photos: [P.lena, P.lenaLift, P.lenaGym],
    stats: [['Ø Pace', '5:35 /km'], ['Woche', '24 km + 4× Kraft'], ['Fokus', 'Hyrox Pro']],
    basics: [[Ruler, '1,74 m'], [Dumbbell, 'Kreuzheben 120 kg'], [Coffee, 'Espresso-Snob']],
    prompts: [
      { q: 'Du hast mich sofort überzeugt, wenn deine Pace …', a: '… nach dem Sled Push noch für ein Gespräch reicht.', dating: true },
      { q: 'Meine unpopulärste Trainingsmeinung …', a: 'Wall Balls sind eigentlich Meditation. Mit Musik und sauberer Atmung.' },
      { q: 'Nach dem Training findest du mich …', a: '… in der Sauna. Danach bei Ramen in der Oranienstraße.' },
    ],
  },
  {
    id: 'mia', name: 'Mia', age: 28, sport: 'Tennis & Running', area: 'Charlottenburg', km: '4,6', paceSec: 345, likesYou: false,
    modes: ['dating', 'sport'], tags: ['Tennis', 'Running', '10 km', 'Mobility'],
    photos: [P.mia, P.miaCourt, P.miaClay],
    stats: [['Ø Pace', '5:45 /km'], ['Woche', '22 km + 3× Court'], ['Lieblingsdistanz', '10 km']],
    basics: [[Ruler, '1,71 m'], [TennisIcon, 'LK 14'], [Target, 'Ziel: 10 km unter 48']],
    prompts: [
      { q: 'Mein perfektes Date nach einem langen Lauf …', a: 'Ein Doppel bei Sonnenuntergang. Wer verliert, zahlt die Pasta.', dating: true },
      { q: 'Mein liebster Long Run in Berlin …', a: 'Einmal um den Schlachtensee und durch den Grunewald zurück.' },
      { q: 'Mein nächstes großes Ziel …', a: 'Die zehn Kilometer unter 48 Minuten – und endlich eine saubere Rückhand.' },
    ],
  },
  {
    id: 'clara', name: 'Clara', age: 30, sport: 'Triathletin', area: 'Friedrichshain', km: '2,8', paceSec: 322, likesYou: true,
    modes: ['dating', 'sport'], tags: ['Triathlon', 'Cycling', 'Running', 'Halbmarathon'],
    photos: [P.clara, P.claraBike, P.claraDusk],
    stats: [['Ø Pace', '5:22 /km'], ['Woche', '41 km + 120 km Rad'], ['Fokus', 'Mitteldistanz']],
    basics: [[Ruler, '1,69 m'], [Bike, 'Rennrad: Stahlrahmen'], [Target, 'Ziel: Roth']],
    prompts: [
      { q: 'Mein nächstes großes Ziel …', a: 'Mitteldistanz in Roth. Danach eine Woche Italien – ohne Uhr.' },
      { q: 'Du hast mich sofort überzeugt, wenn deine Pace …', a: '… sonntags um sieben noch gesprächig ist.', dating: true },
      { q: 'Gemeinsames Warm-up oder direkt loslaufen?', a: 'Direkt los. Aufwärmen ist, wenn der erste Kilometer zu schnell ist.' },
    ],
  },
  {
    id: 'noah', name: 'Noah', age: 30, sport: 'Hyrox & Running', area: 'Mitte', km: '0,9', paceSec: 330, likesYou: true,
    modes: ['sport'], tags: ['Hyrox', 'Hybrid Athlete', 'Running', 'Hypertrophie'],
    photos: [P.noah, P.noahGym, P.noahRopes],
    stats: [['Ø Pace', '5:30 /km'], ['Woche', '30 km + 3× Kraft'], ['Fokus', 'Hyrox Doubles']],
    basics: [[Ruler, '1,84 m'], [Sunrise, 'Trainiert um 6:30'], [Target, 'Ziel: Hyrox Hamburg']],
    prompts: [
      { q: 'Meine unpopulärste Trainingsmeinung …', a: 'Zone 2 ist kein Spaziergang. Aber fast.' },
      { q: 'Gemeinsames Warm-up oder direkt loslaufen?', a: 'Zehn Minuten Mobility-Flow. Jede einzelne lohnt sich.' },
      { q: 'Mein nächstes großes Ziel …', a: 'Hyrox Doubles in Hamburg – mir fehlt noch der passende Partner.' },
    ],
  },
];

/* Karte: Welt 1000 × 1200 Einheiten ≈ 9 × 10,8 km, 1 Einheit ≈ 9 m */
const WORLD_W = 1000, WORLD_H = 1200, M_PER_UNIT = 9;
const USER = { x: 545, y: 590 };
const PLACES = [
  { name: 'Brandenburger Tor', x: 432, y: 505 }, { name: 'Alexanderplatz', x: 640, y: 420 }, { name: 'Museumsinsel', x: 585, y: 476 },
  { name: 'Monbijoupark', x: 552, y: 446 }, { name: 'Großer Tiergarten', x: 270, y: 515 }, { name: 'Tempelhofer Feld', x: 505, y: 1000 },
  { name: 'Volkspark Friedrichshain', x: 745, y: 335 }, { name: 'Mauerpark', x: 556, y: 200 }, { name: 'Görlitzer Park', x: 738, y: 722 },
  { name: 'Treptower Park', x: 885, y: 790 }, { name: 'Oberbaumbrücke', x: 760, y: 640 }, { name: 'Landwehrkanal', x: 470, y: 684 },
  { name: 'Boxhagener Platz', x: 860, y: 560 }, { name: 'Gendarmenmarkt', x: 500, y: 548 }, { name: 'Viktoriapark', x: 462, y: 850 },
  { name: 'Spreeufer', x: 700, y: 585 }, { name: 'Moabit', x: 200, y: 360 }, { name: 'Schöneberg', x: 230, y: 800 },
];
const nearestPlace = (x, y) => PLACES.reduce((b, p) => (Math.hypot(p.x - x, p.y - y) < Math.hypot(b.x - x, b.y - y) ? p : b), PLACES[0]);
const distKm = (x, y) => Math.hypot(x - USER.x, y - USER.y) * M_PER_UNIT / 1000;

const EVENTS_INIT = [
  { id: 'e1', title: 'Feierabendlauf am Spreeufer', community: 'Laufgruppe Berlin-Mitte', sport: 'Running', x: 600, y: 455, day: 0, time: '18:30', pace: '5:30 /km', level: 'Mittel', dist: '10 km', going: 23, max: 30, joined: false, place: 'Monbijoupark', img: P.runSunrise, people: ['lukas', 'nora', 'tom', 'jule', 'amir'], desc: 'Ruhige 10 km entlang der Spree bis zur Oberbaumbrücke und zurück. Danach Stretching am Monbijoupark.' },
  { id: 'e2', title: 'Tiergarten Long Run', community: 'Tiergarten Trail Club', sport: 'Running', x: 300, y: 500, day: 5, time: '08:00', pace: '5:45 /km', level: 'Locker', dist: '18 km', going: 41, max: 60, joined: true, place: 'Großer Tiergarten', img: P.forest, people: ['sarah', 'ben', 'emma', 'lukas', 'jule'], desc: 'Drei große Runden auf weichem Waldboden. Gesprächstempo, niemand wird zurückgelassen.' },
  { id: 'e3', title: 'Hyrox-Simulation', community: 'Hybrid Collective', sport: 'Hybrid', x: 650, y: 760, day: 1, time: '19:00', pace: '8 Stationen', level: 'Ambitioniert', dist: '8 × 1 km', going: 16, max: 20, joined: false, place: 'Kreuzberg · Halle 4', img: P.hybrid, people: ['lena', 'noah', 'nora', 'amir'], desc: 'Volle Simulation mit Ski-Erg, Sled, Burpee Broad Jumps und Wall Balls. Zeitnahme pro Station.' },
  { id: 'e4', title: 'Morning Loop', community: 'Spree Riders', sport: 'Cycling', x: 880, y: 790, day: 6, time: '06:45', pace: '30 km/h', level: 'Mittel', dist: '62 km', going: 12, max: 16, joined: false, place: 'Treptower Park', img: P.peloton, people: ['ben', 'tom', 'amir'], desc: 'Zweierreihe Richtung Müggelsee, Kaffeestopp in Friedrichshagen. Helm ist Pflicht.' },
  { id: 'e5', title: 'Tempelhof Intervals', community: 'Laufgruppe Berlin-Mitte', sport: 'Running', x: 505, y: 1000, day: 2, time: '18:00', pace: '4:30 /km', level: 'Ambitioniert', dist: '8 × 800 m', going: 19, max: 25, joined: false, place: 'Tempelhofer Feld', img: P.track, people: ['lukas', 'sarah', 'emma', 'tom'], desc: 'Intervalle auf der Rollbahn. 2 km Einlaufen, 8 × 800 m mit 400 m Trabpause, 2 km Auslaufen.' },
  { id: 'e6', title: 'Open Gym: Push Day', community: 'Hybrid Collective', sport: 'Gym', x: 455, y: 360, day: 0, time: '12:30', pace: '60 min', level: 'Alle Level', dist: 'Brust · Schulter', going: 8, max: 12, joined: false, place: 'Torstraße', img: P.dumbbells, people: ['jule', 'noah', 'nora'], desc: 'Gemeinsame Mittagseinheit mit Spotter-Partnern. Plan wird vor Ort an die Gruppe angepasst.' },
  { id: 'e7', title: 'Mixed-Doppel Social', community: 'Grunewald Tennis Social', sport: 'Tennis', x: 220, y: 830, day: 5, time: '17:00', pace: '2 Std.', level: 'Mittel', dist: '4 Plätze', going: 6, max: 8, joined: false, place: 'Schöneberg', img: P.tennis, people: ['emma', 'ben'], desc: 'Rotierende Doppel, jede Runde neue Partner. Bälle sind da, Getränke danach auch.' },
  { id: 'e8', title: 'Night Run Friedrichshain', community: 'Night Run Friedrichshain', sport: 'Running', x: 820, y: 530, day: 3, time: '20:30', pace: '5:15 /km', level: 'Mittel', dist: '8 km', going: 34, max: 50, joined: false, place: 'Boxhagener Platz', img: P.nightRun, people: ['nora', 'lukas', 'jule', 'amir', 'tom'], desc: 'Stirnlampe an, Stadt aus. Über die Oberbaumbrücke und durch das nächtliche Friedrichshain.' },
  { id: 'e9', title: 'Mauerpark Hill Repeats', community: 'Laufgruppe Berlin-Mitte', sport: 'Running', x: 556, y: 196, day: 4, time: '07:00', pace: '4:50 /km', level: 'Ambitioniert', dist: '10 × Hügel', going: 11, max: 20, joined: false, place: 'Mauerpark', img: P.stairs, people: ['sarah', 'tom', 'lukas'], desc: 'Zehn Wiederholungen am Hang hinter den Schaukeln. Kurz, steil, ehrlich.' },
];
const AVATAR = { me: P.me, lukas: P.lukas, nora: P.nora, ben: P.ben, emma: P.emma, jule: P.jule, tom: P.tom, amir: P.amir, sarah: P.sarah, lena: P.lena, noah: P.noah, mia: P.mia, clara: P.clara };

/* Trainingsdaten (Garmin-Sync, Beispieldaten) */
const WEEK_KM = [8.2, 0, 10.4, 6.0, 0, 5.4, 12.6].reverse(); // älteste → heute (heute = 8,2 km)
const PACE_14 = [338, 342, 335, 331, 336, 329, 327, 330, 325, 322, 326, 320, 318, 324];
const CAD_14 = [164, 165, 166, 165, 167, 168, 168, 169, 170, 170, 171, 171, 172, 172];
const MONTH_KM = (() => {
  let s = 7; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const a = Array.from({ length: 23 }, (_, i) => (i % 7 === 2 || i % 7 === 5 ? 0 : Math.round((4 + r() * 9) * 10) / 10));
  return [...a, ...WEEK_KM];
})();
const HR_ZONES = [
  { z: 'Z5', name: 'Maximal', bpm: '172–186', min: 16 },
  { z: 'Z4', name: 'Schwelle', bpm: '158–171', min: 37 },
  { z: 'Z3', name: 'Tempo', bpm: '145–157', min: 75 },
  { z: 'Z2', name: 'Grundlage', bpm: '128–144', min: 128 },
  { z: 'Z1', name: 'Regeneration', bpm: '< 128', min: 56 },
];
const RECORDS = [
  { icon: Timer, name: '5 km', val: '21:48', when: 'Okt 2026', fresh: false },
  { icon: Timer, name: '10 km', val: '45:12', when: 'Nov 2026', fresh: true },
  { icon: Medal, name: 'Halbmarathon', val: '1:39:05', when: 'Apr 2026', fresh: false },
  { icon: Dumbbell, name: 'Kreuzheben', val: '160 kg', when: 'Sep 2026', fresh: false },
  { icon: Zap, name: 'Hyrox (Open)', val: '1:18:40', when: 'Nov 2026', fresh: true },
];
const BADGES = [
  { id: 'hm', icon: Medal, title: 'Halbmarathon', back: 'Berlin · 1:39:05', when: 'April 2026' },
  { id: 'k100', icon: Route, title: '100 km Monat', back: '112 km im November', when: 'November 2026' },
  { id: 'sun', icon: Sunrise, title: 'Sunrise Streak', back: '7 Läufe vor 7 Uhr', when: 'Oktober 2026' },
  { id: 'hyrox', icon: Zap, title: 'Hyrox Ready', back: '8 Stationen < 80 min', when: 'November 2026' },
  { id: 'hm1000', icon: Mountain, title: '1.000 Höhenmeter', back: 'in einem Monat', when: 'September 2026' },
  { id: 'host', icon: Users, title: 'Community Host', back: 'Erstes eigenes Event', when: 'Heute', host: true },
];

/* ────────────────────────────────────────────────────────────────────────────
   4 · HILFSFUNKTIONEN
   ──────────────────────────────────────────────────────────────────────────── */
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const addDays = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const dayLabel = (n) => (n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `${WD[addDays(n).getDay()]}, ${addDays(n).getDate()}. ${MON[addDays(n).getMonth()].slice(0, 3)}`);
const longDate = () => { const d = new Date(); return `${WDL[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`; };
const de = (n, dec = 1) => n.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const int = (n) => n.toLocaleString('de-DE');
const paceStr = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const hm = (min) => (min >= 60 ? `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h` : `${min} min`);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function sharedLine(me, p) {
  const parts = [];
  if (Math.abs(p.paceSec - me.paceSec) <= 20) parts.push('Ähnliche Pace');
  const shared = p.tags.filter((t) => me.tags.includes(t));
  shared.slice(0, parts.length ? 1 : 2).forEach((t) => parts.push(`Beide ${TAG_PHRASE[t] || t}`));
  if (!parts.length) parts.push(`${p.area} · ${p.km} km`);
  return parts.join(' · ');
}
/* Catmull-Rom → kubische Bézier-Kurve (glatte Trendlinien) */
function smoothPath(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(() => ref.current && setW(ref.current.offsetWidth));
    ro.observe(ref.current); setW(ref.current.offsetWidth);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/* ────────────────────────────────────────────────────────────────────────────
   5 · AUDIO — „CADENCE Pulse“, komplett synthetisiert (Web Audio API)
   Doppelter Sub-Bass-Impuls (Herzschlag) → schimmernder Platin-Glas-Akkord
   ──────────────────────────────────────────────────────────────────────────── */
const AudioFX = (() => {
  let ctx = null, master = null, verb = null, enabled = true;
  const noiseBuf = (sec) => {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
    const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  };
  const impulse = (sec, decay) => {
    const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) { lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = lp * Math.pow(1 - i / len, decay); }
    }
    return b;
  };
  const softClip = (() => { let curve = null; return () => { if (curve) return curve; curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(2.4 * x) / Math.tanh(2.4); } return curve; }; })();
  const ensure = () => {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.003; comp.release.value = 0.3;
      master = ctx.createGain(); master.gain.value = 0.85; master.connect(comp); comp.connect(ctx.destination);
      verb = ctx.createConvolver(); verb.buffer = impulse(3.6, 2.6);
      const vg = ctx.createGain(); vg.gain.value = 0.5; verb.connect(vg); vg.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  /* tiefer, warmer Impuls mit Pitch-Drop + Oberton (damit er auch auf Handylautsprechern trägt) */
  const thump = (t, amp, f0, f1, len) => {
    const sh = ctx.createWaveShaper(); sh.curve = softClip(); sh.connect(master);
    const send = ctx.createGain(); send.gain.value = 0.16; sh.connect(send); send.connect(verb);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.3);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.007); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(sh);
    const o2 = ctx.createOscillator(); o2.type = 'triangle';
    o2.frequency.setValueAtTime(f0 * 2, t); o2.frequency.exponentialRampToValueAtTime(f1 * 2, t + 0.22);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(amp * 0.3, t + 0.006); g2.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.42);
    o2.connect(g2); g2.connect(sh);
    const n = ctx.createBufferSource(); n.buffer = noiseBuf(0.08);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(amp * 0.32, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(lp); lp.connect(ng); ng.connect(master);
    [o, o2].forEach((x) => { x.start(t); x.stop(t + len + 0.1); }); n.start(t); n.stop(t + 0.09);
  };
  /* FM-Glasglocke: inharmonischer Modulator (×3,5) erzeugt den gläsernen Anschlag */
  const bell = (t, f, amp, len = 2.4, dest) => {
    const c = ctx.createOscillator(); c.frequency.value = f;
    const m = ctx.createOscillator(); m.frequency.value = f * 3.5;
    const mg = ctx.createGain(); mg.gain.setValueAtTime(f * 1.1, t); mg.gain.exponentialRampToValueAtTime(1, t + len * 0.55);
    m.connect(mg); mg.connect(c.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    c.connect(g); g.connect(dest || master);
    const s = ctx.createGain(); s.gain.value = 1.1; g.connect(s); s.connect(verb);
    c.start(t); m.start(t); c.stop(t + len + 0.05); m.stop(t + len + 0.05);
  };
  /* Platin-Glas-Akkord (Emaj9-Voicing), öffnet sich langsam über ein Lowpass */
  const chord = (t, scale = 1, length = 6) => {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4;
    lp.frequency.setValueAtTime(600, t); lp.frequency.exponentialRampToValueAtTime(7200, t + 1.7);
    lp.connect(master); const send = ctx.createGain(); send.gain.value = 0.85; lp.connect(send); send.connect(verb);
    const notes = [164.81, 246.94, 369.99, 415.3, 622.25, 987.77];
    const peaks = [0.085, 0.07, 0.058, 0.05, 0.036, 0.024];
    notes.forEach((f, i) => {
      const st = t + i * 0.05, end = t + length;
      [-1, 1].forEach((side) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = side * 5;
        const g = ctx.createGain(); const pk = peaks[i] * scale;
        g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(pk, st + 0.9 + i * 0.06);
        g.gain.exponentialRampToValueAtTime(pk * 0.55, st + 2.4); g.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(g);
        if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = side * (0.2 + i * 0.07); g.connect(p); p.connect(lp); } else g.connect(lp);
        o.start(st); o.stop(end + 0.05);
      });
      if (i >= 2) bell(st + 0.03, f * 2, 0.016 * scale, 2.6, lp);
    });
    const air = ctx.createBufferSource(); air.buffer = noiseBuf(length);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 7200; bp.Q.value = 0.7;
    const ag = ctx.createGain(); ag.gain.setValueAtTime(0.0001, t); ag.gain.exponentialRampToValueAtTime(0.022 * scale, t + 1.3); ag.gain.exponentialRampToValueAtTime(0.0001, t + length - 0.5);
    air.connect(bp); bp.connect(ag); ag.connect(master); air.start(t); air.stop(t + length);
  };
  return {
    setEnabled(v) { enabled = v; },
    isEnabled() { return enabled; },
    unlock() { return ensure(); },
    intro() {
      if (!enabled || !ensure()) return;
      const t = ctx.currentTime + 0.06;
      thump(t, 0.95, 96, 40, 1.05);
      thump(t + 0.34, 1.0, 86, 35, 1.8);
      const sub = ctx.createOscillator(); sub.frequency.value = 55;
      const sg = ctx.createGain(); sg.gain.setValueAtTime(0.0001, t + 0.55); sg.gain.exponentialRampToValueAtTime(0.14, t + 1.3); sg.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
      sub.connect(sg); sg.connect(master); sub.start(t + 0.55); sub.stop(t + 4.3);
      chord(t + 0.78);
      bell(t + 2.55, 1975.5, 0.02, 2.8); bell(t + 2.63, 2637, 0.012, 2.4);
    },
    match() { if (!enabled || !ensure()) return; const t = ctx.currentTime + 0.03; thump(t, 0.5, 90, 45, 0.7); chord(t + 0.12, 0.6, 3.4); },
    tick(kind = 'soft') {
      if (!enabled || !ctx) return;
      ensure(); const t = ctx.currentTime + 0.01;
      bell(t, kind === 'confirm' ? 1318.5 : 1760, kind === 'confirm' ? 0.016 : 0.009, kind === 'confirm' ? 0.9 : 0.4);
      if (kind === 'confirm') bell(t + 0.07, 1975.5, 0.01, 0.9);
    },
  };
})();

/* ────────────────────────────────────────────────────────────────────────────
   6 · GLOBALE STYLES (Liquid Glass, Typografie, Keyframes)
   ──────────────────────────────────────────────────────────────────────────── */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap');
.cad{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display",Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;color:${C.ink};letter-spacing:-0.011em;-webkit-tap-highlight-color:transparent}
:where(.cad) *{box-sizing:border-box;min-width:0}
:where(.cad) button{font:inherit;color:inherit;cursor:pointer;-webkit-user-select:none;user-select:none}
:where(.cad) :where(input,textarea,select){font:inherit;color:inherit}
.cad button:focus-visible,.cad input:focus-visible,.cad textarea:focus-visible,.cad select:focus-visible{outline:2px solid rgba(229,231,235,.8);outline-offset:2px}
.serif{font-family:"Instrument Serif","Playfair Display",Georgia,serif;letter-spacing:-0.005em;font-weight:400}
.tab{font-variant-numeric:tabular-nums}
.glass{background:linear-gradient(180deg,rgba(255,255,255,.075),rgba(255,255,255,.028));-webkit-backdrop-filter:blur(24px) saturate(150%);backdrop-filter:blur(24px) saturate(150%);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 18px 40px -20px rgba(0,0,0,.8)}
.glass-dark{background:linear-gradient(180deg,rgba(30,32,38,.62),rgba(18,19,23,.72));-webkit-backdrop-filter:blur(28px) saturate(160%);backdrop-filter:blur(28px) saturate(160%);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 24px 60px -24px rgba(0,0,0,.9)}
.glass-sheet{background:linear-gradient(180deg,rgba(32,34,40,.86),rgba(16,17,21,.94));-webkit-backdrop-filter:blur(30px) saturate(160%);backdrop-filter:blur(30px) saturate(160%);border-top:1px solid rgba(255,255,255,.14);box-shadow:0 -30px 80px -20px rgba(0,0,0,.85)}
:where(.rim){position:relative}
.rim::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;background:linear-gradient(140deg,rgba(255,255,255,.42),rgba(255,255,255,.08) 28%,rgba(255,255,255,.02) 58%,rgba(255,255,255,.2));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.ice{background:linear-gradient(180deg,#FBFBFC,#DADDE2);color:#0D0E11;box-shadow:inset 0 1px 0 #fff,inset 0 -1px 0 rgba(0,0,0,.12),0 10px 24px -10px rgba(229,231,235,.45)}
.photo{filter:saturate(.56) contrast(1.06) brightness(.9)}
.noscroll{scrollbar-width:none}.noscroll::-webkit-scrollbar{display:none}
.bfh{-webkit-backface-visibility:hidden;backface-visibility:hidden}
.scroll-edge{-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);-webkit-mask:linear-gradient(#000 60%,transparent);mask:linear-gradient(#000 60%,transparent);background:linear-gradient(#0D0E11 35%,rgba(13,14,17,.6) 70%,rgba(13,14,17,0))}
.glass-btn{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);-webkit-backdrop-filter:blur(16px) saturate(160%);backdrop-filter:blur(16px) saturate(160%);box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 6px 18px -6px rgba(0,0,0,.6)}
.wm-shine{-webkit-mask:${WM_MASK} center/100% 100% no-repeat;mask:${WM_MASK} center/100% 100% no-repeat;background:linear-gradient(100deg,transparent 0%,transparent 40%,rgba(255,255,255,.95) 50%,transparent 60%,transparent 100%);background-size:320% 100%;background-position:100% 0;animation:cadShine 1.7s cubic-bezier(.45,0,.2,1) forwards}
@keyframes cadShine{to{background-position:0% 0}}
@keyframes cadPing{0%{transform:scale(1);opacity:.75}80%,100%{transform:scale(2.6);opacity:0}}
@keyframes cadRadar{0%{transform:scale(.3);opacity:.55}100%{transform:scale(3.4);opacity:0}}
@keyframes cadBreath{0%,100%{transform:scale(1);opacity:.55}14%{transform:scale(1.35);opacity:1}28%{transform:scale(1);opacity:.7}42%{transform:scale(1.25);opacity:.95}}
@keyframes cadSpin{to{transform:rotate(360deg)}}
.ping{animation:cadPing 2.2s cubic-bezier(0,0,.2,1) infinite}
.radar{animation:cadRadar 2.8s cubic-bezier(.2,.7,.3,1) infinite}
.breath{animation:cadBreath 2.4s ease-in-out infinite}
.spin{animation:cadSpin 1s linear infinite}
.cad input[type=range]{-webkit-appearance:none;appearance:none;height:28px;background:transparent;width:100%}
.cad input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:4px;background:linear-gradient(90deg,#E5E7EB var(--p),rgba(255,255,255,.14) var(--p))}
.cad input[type=range]::-moz-range-track{height:4px;border-radius:4px;background:rgba(255,255,255,.14)}
.cad input[type=range]::-moz-range-progress{height:4px;border-radius:4px;background:#E5E7EB}
.cad input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-11px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#D1D5DB 60%,#9CA3AF);box-shadow:0 4px 14px rgba(0,0,0,.6),inset 0 1px 0 #fff}
.cad input[type=range]::-moz-range-thumb{width:26px;height:26px;border:0;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#D1D5DB 60%,#9CA3AF)}
.cad input[type=time]::-webkit-calendar-picker-indicator{filter:invert(1);opacity:.6}
.cad select{-webkit-appearance:none;appearance:none}
.cad textarea::placeholder,.cad input::placeholder{color:rgba(156,163,175,.7)}
.pin{color:#fff;background:radial-gradient(circle at 34% 26%,rgba(255,255,255,.42),rgba(255,255,255,.1) 42%,rgba(22,24,29,.62) 100%);-webkit-backdrop-filter:blur(10px) saturate(150%);backdrop-filter:blur(10px) saturate(150%);border:1px solid rgba(255,255,255,.38);box-shadow:0 10px 22px -6px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.55),inset 0 -8px 14px rgba(0,0,0,.28);transition:background .3s,color .3s}
.pin-sel{color:#0D0E11;background:radial-gradient(circle at 34% 26%,#fff,#E5E7EB 45%,#9CA3AF 100%);box-shadow:0 12px 28px -6px rgba(0,0,0,.8),0 0 26px rgba(229,231,235,.45),inset 0 1px 0 #fff}
.draft-ball{background:radial-gradient(circle at 34% 28%,#fff 0,#F3F4F6 16%,#C9CDD3 44%,#6B7280 80%,#2E3137 100%);box-shadow:0 12px 22px rgba(0,0,0,.65),inset -3px -5px 9px rgba(0,0,0,.35),inset 2px 2px 4px rgba(255,255,255,.7)}
.medal{background:conic-gradient(from 200deg,#6B7280,#F3F4F6 18%,#9CA3AF 32%,#E5E7EB 50%,#71767F 66%,#F9FAFB 82%,#6B7280);box-shadow:0 16px 26px -10px rgba(0,0,0,.85),inset 0 0 0 1px rgba(255,255,255,.45)}
.medal-core{background:radial-gradient(circle at 35% 28%,rgba(255,255,255,.26),rgba(42,45,52,.94) 55%,#15171B);box-shadow:inset 0 2px 6px rgba(255,255,255,.2),inset 0 -6px 12px rgba(0,0,0,.6),0 0 0 1px rgba(0,0,0,.45)}
.medal-back{background:radial-gradient(circle at 50% 30%,#2B2E35,#121317);box-shadow:inset 0 0 0 2px rgba(229,231,235,.38),0 16px 26px -10px rgba(0,0,0,.85)}
.medal-locked{filter:grayscale(1) brightness(.42) contrast(.9)}
@media (prefers-reduced-motion:reduce){.ping,.radar,.breath{animation:none}}
`;
const GlobalStyles = () => <style>{CSS}</style>;
/* Overlay-Ebene über der Tab-Bar: Sheets & Modals werden hierhin portiert */
const LayerCtx = React.createContext(null);

/* ────────────────────────────────────────────────────────────────────────────
   7 · PRIMITIVE BAUSTEINE
   ──────────────────────────────────────────────────────────────────────────── */
const Press = React.forwardRef(function Press({ className = '', children, scale = 0.96, type = 'button', ...rest }, ref) {
  return (
    <motion.button ref={ref} type={type} whileTap={{ scale }} transition={{ type: 'spring', stiffness: 600, damping: 30 }} className={className} {...rest}>
      {children}
    </motion.button>
  );
});

function Photo({ id, tier = 'p', className = '', alt = '', style }) {
  const [ok, setOk] = useState(false);
  return (
    <img
      ref={(el) => { if (el && el.complete && el.naturalWidth && !ok) setOk(true); }}
      src={ph(id, tier)} alt={alt} draggable={false} decoding="async" loading="lazy"
      onLoad={() => setOk(true)}
      className={`photo select-none object-cover transition-opacity duration-700 ${ok ? 'opacity-100' : 'opacity-0'} ${className}`}
      style={style}
    />
  );
}
const Avatar = ({ id, size = 36, ring = false, className = '' }) => (
  <span className={`relative inline-block shrink-0 overflow-hidden rounded-full bg-[#1d2026] ${ring ? 'ring-2 ring-[#0D0E11]' : ''} ${className}`} style={{ width: size, height: size }}>
    <Photo id={id} tier="a" className="absolute inset-0 h-full w-full" />
  </span>
);

function Switch({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => { AudioFX.tick(); onChange(!on); }}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 ${on ? 'bg-[#E9EBEE]' : 'bg-white/[0.12]'}`}>
      <motion.span className={`absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full shadow-[0_3px_8px_rgba(0,0,0,.45)] ${on ? 'bg-[#15171B]' : 'bg-[#C9CDD3]'}`}
        animate={{ x: on ? 20 : 0 }} transition={spring} />
    </button>
  );
}

/* Segmented Control: die Glas-Pille gleitet per Prozent-Translation (skalierungsfest) */
function Segmented({ options, value, onChange, small = false, className = '' }) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className={`glass relative flex rounded-full p-[3px] ${className}`} role="tablist">
      <motion.span aria-hidden className="absolute bottom-[3px] left-[3px] top-[3px] rounded-full bg-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,.25),0_4px_14px_rgba(0,0,0,.35)]"
        style={{ width: `calc((100% - 6px) / ${options.length})` }} animate={{ x: `${i * 100}%` }} transition={spring} />
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value}
          onClick={() => { if (o.value !== value) { AudioFX.tick(); onChange(o.value); } }}
          className={`relative z-[1] flex flex-1 items-center justify-center gap-1.5 rounded-full font-medium transition-colors ${small ? 'h-[30px] px-3 text-[12.5px]' : 'h-[36px] px-3 text-[14px]'} ${o.value === value ? 'text-white' : 'text-[#9CA3AF]'}`}>
          {o.icon && <o.icon size={small ? 13 : 15} strokeWidth={2} />}{o.label}
        </button>
      ))}
    </div>
  );
}

function Chip({ active, onClick, icon: I, children, className = '' }) {
  return (
    <Press scale={0.94} onClick={onClick}
      className={`flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors duration-300 ${active ? 'ice' : 'glass text-[#C9CDD3]'} ${className}`}>
      {I && <I size={14} strokeWidth={2} />}{children}
    </Press>
  );
}

/* Bottom-Sheet mit Griff (Drag-to-dismiss nur über den Griff, damit Formulare scrollen) */
function Sheet({ open, onClose, children, z = 50, maxH = '88%', dim = 0.55 }) {
  const controls = useDragControls();
  const layer = React.useContext(LayerCtx);
  const openedAt = useRef(0);
  useEffect(() => { if (open) openedAt.current = performance.now(); }, [open]);
  const closeFromBackdrop = () => { if (performance.now() - openedAt.current > 380) onClose(); };
  const content = (
    <AnimatePresence>
      {open && (
        <React.Fragment key="sheet">
          <motion.div className="pointer-events-auto absolute inset-0 bg-black" style={{ zIndex: z }} initial={{ opacity: 0 }} animate={{ opacity: dim }} exit={{ opacity: 0 }} onClick={closeFromBackdrop} />
          <motion.div role="dialog" aria-modal="true"
            className="glass-sheet pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col rounded-t-[34px]" style={{ zIndex: z + 1, maxHeight: maxH }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 34, stiffness: 330 }}
            drag="y" dragControls={controls} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.02, bottom: 0.7 }}
            onDragEnd={(e, info) => { if (info.offset.y > 110 || info.velocity.y > 650) onClose(); }}>
            <div className="flex shrink-0 cursor-grab touch-none justify-center pb-2 pt-2.5" onPointerDown={(e) => controls.start(e)}>
              <span className="h-[5px] w-10 rounded-full bg-white/25" />
            </div>
            <div className="noscroll min-h-0 flex-1 overflow-y-auto overscroll-contain" style={{ paddingBottom: 'calc(var(--bot) + 18px)' }}>{children}</div>
          </motion.div>
        </React.Fragment>
      )}
    </AnimatePresence>
  );
  return layer ? createPortal(content, layer) : content;
}

const IconBtn = ({ children, onClick, label, className = '', size = 36 }) => (
  <Press scale={0.9} onClick={onClick} aria-label={label} title={label}
    className={`glass flex shrink-0 items-center justify-center rounded-full text-[#E5E7EB] ${className}`} style={{ width: size, height: size }}>
    {children}
  </Press>
);

const SectionTitle = ({ children, action, onAction }) => (
  <div className="mb-3 mt-9 flex items-end justify-between px-5">
    <h2 className="text-[21px] font-semibold tracking-[-0.02em] text-white">{children}</h2>
    {action && (
      <button type="button" onClick={onAction} className="flex items-center gap-0.5 pb-0.5 text-[14px] font-medium text-[#9CA3AF] active:opacity-60">
        {action}<ChevronRight size={16} />
      </button>
    )}
  </div>
);

const EmeraldDot = ({ size = 8 }) => (
  <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
    <span className="ping absolute inset-0 rounded-full" style={{ background: C.emerald }} />
    <span className="relative inline-block rounded-full" style={{ width: size, height: size, background: C.emerald, boxShadow: `0 0 10px ${C.emerald}` }} />
  </span>
);

/* ────────────────────────────────────────────────────────────────────────────
   8 · MARKE: Emblem (zwei ineinanderlaufende Rhythmus-Bögen + Pivot) & Wortmarke
   ──────────────────────────────────────────────────────────────────────────── */
function Emblem({ size = 28, draw = false, delay = 0, ring = true, className = '' }) {
  const uid = useId().replace(/:/g, '');
  const tr = (d, extra = 0) => ({ duration: d, ease: [0.65, 0, 0.35, 1], delay: delay + extra });
  const init = draw ? { pathLength: 0, opacity: 0 } : false;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`r${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".6" /><stop offset=".45" stopColor="#fff" stopOpacity=".08" /><stop offset="1" stopColor="#fff" stopOpacity=".34" />
        </linearGradient>
        <linearGradient id={`a${uid}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#E5E7EB" /></linearGradient>
        <linearGradient id={`b${uid}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#C9CDD3" /><stop offset="1" stopColor="#8F96A1" /></linearGradient>
        <mask id={`m${uid}`}><rect width="64" height="64" fill="#fff" /><circle cx="32" cy="32" r="6.4" fill="#000" /></mask>
      </defs>
      {ring && <motion.circle cx="32" cy="32" r="27.5" fill="none" stroke={`url(#r${uid})`} strokeWidth="1.2" initial={init} animate={{ pathLength: 1, opacity: 1 }} transition={tr(1.5)} />}
      <g transform="rotate(-35 32 32)" mask={`url(#m${uid})`}>
        <motion.path d="M32 32A10.5 10.5 0 0 0 11 32" fill="none" stroke={`url(#a${uid})`} strokeWidth="3.3" strokeLinecap="round" initial={init} animate={{ pathLength: 1, opacity: 1 }} transition={tr(1.1, 0.1)} />
        <motion.path d="M32 32A10.5 10.5 0 0 0 53 32" fill="none" stroke={`url(#b${uid})`} strokeWidth="3.3" strokeLinecap="round" initial={init} animate={{ pathLength: 1, opacity: 1 }} transition={tr(1.1, 0.1)} />
      </g>
      <motion.circle cx="32" cy="32" r="3.7" fill="#F5F6F7" initial={draw ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14, delay: delay + 0.95 }} style={{ transformOrigin: '32px 32px' }} />
    </svg>
  );
}

function Wordmark({ height = 18, className = '' }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox={`0 0 ${WM_W} ${WM_H}`} height={height} width={(height * WM_W) / WM_H} className={className} role="img" aria-label="CADENCE">
      <defs><linearGradient id={`w${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".55" stopColor="#E5E7EB" /><stop offset="1" stopColor="#A7ADB6" /></linearGradient></defs>
      {WM.map((l, i) => <path key={i} d={l.d} fill={`url(#w${uid})`} fillRule="evenodd" />)}
    </svg>
  );
}

/* Wortmarke für das Intro: jeder Buchstabe einzeln → echtes Tracking-Morphing + Glas-Schimmer */
function IntroWordmark({ height = 38, delay = 1.4 }) {
  const uid = useId().replace(/:/g, '');
  const k = height / WM_H;
  const [shine, setShine] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShine(true), (delay + 1.25) * 1000); return () => clearTimeout(t); }, [delay]);
  return (
    <div className="relative" style={{ width: WM_W * k, height }} role="img" aria-label="CADENCE">
      {WM.map((l, i) => {
        const vx = l.x0 - 8, vw = l.x1 - l.x0 + 16;
        return (
          <motion.svg key={i} viewBox={`${vx} 0 ${vw} ${WM_H}`} width={vw * k} height={height} className="absolute top-0" style={{ left: vx * k, overflow: 'visible' }}
            initial={{ x: (i - 3) * height * 1.15, opacity: 0, filter: 'blur(10px)' }}
            animate={{ x: 0, opacity: 1, filter: 'blur(0px)' }}
            transition={{ duration: 1.9, ease, delay: delay + Math.abs(i - 3) * 0.07 }}>
            <defs><linearGradient id={`i${uid}${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".55" stopColor="#E5E7EB" /><stop offset="1" stopColor="#A1A7B0" /></linearGradient></defs>
            <path d={l.d} fill={`url(#i${uid}${i})`} fillRule="evenodd" />
          </motion.svg>
        );
      })}
      {shine && <div className="wm-shine pointer-events-none absolute inset-0" />}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   9 · GERÄTERAHMEN, STATUSLEISTE, TAB-BAR, TOAST
   ──────────────────────────────────────────────────────────────────────────── */
const SCREEN_W = 393, SCREEN_H = 852, BODY_PAD = 14;
function useViewport() {
  const get = () => {
    if (typeof window === 'undefined') return { compact: false, scale: 1 };
    const vw = window.innerWidth, vh = window.innerHeight;
    const fw = SCREEN_W + BODY_PAD * 2, fh = SCREEN_H + BODY_PAD * 2;
    return { compact: vw < 520, scale: Math.min(1, (vh - 36) / fh, (vw - 36) / fw) };
  };
  const [v, setV] = useState(get);
  useEffect(() => { const f = () => setV(get()); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return v;
}

function StatusBar() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 20000); return () => clearInterval(t); }, []);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[95] flex h-[54px] items-start justify-between px-[30px] pt-[16px] text-white">
      <span className="tab w-[62px] text-center text-[16.5px] font-semibold tracking-[-0.01em]">{now.getHours()}:{String(now.getMinutes()).padStart(2, '0')}</span>
      <span className="flex items-center gap-[6px] pr-[2px] pt-[3px]">
        <svg width="18" height="12" viewBox="0 0 18 12" fill="#fff" aria-hidden="true"><rect x="0" y="8" width="3.2" height="4" rx="1" /><rect x="4.8" y="5.5" width="3.2" height="6.5" rx="1" /><rect x="9.6" y="3" width="3.2" height="9" rx="1" /><rect x="14.4" y="0" width="3.2" height="12" rx="1" /></svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="#fff" aria-hidden="true"><path d="M8 2.4c2.4 0 4.6.9 6.2 2.5l1.3-1.3A10.4 10.4 0 0 0 8 .6 10.4 10.4 0 0 0 .5 3.6l1.3 1.3A8.6 8.6 0 0 1 8 2.4Zm0 3.5c1.4 0 2.8.6 3.8 1.5l1.3-1.3A7.2 7.2 0 0 0 8 4.1 7.2 7.2 0 0 0 2.9 6.1l1.3 1.3c1-.9 2.4-1.5 3.8-1.5Zm0 3.4c.6 0 1.1.2 1.5.6L8 11.4 6.5 9.9c.4-.4.9-.6 1.5-.6Z" /></svg>
        <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden="true"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="#fff" strokeOpacity=".4" /><rect x="2.2" y="2.2" width="19.6" height="8.6" rx="2.4" fill="#fff" /><path d="M25 4.3v4.4c.8-.3 1.4-1.2 1.4-2.2S25.8 4.6 25 4.3Z" fill="#fff" fillOpacity=".45" /></svg>
      </span>
    </div>
  );
}

function PhoneFrame({ compact, scale, children }) {
  if (compact) {
    return (
      <div className="cad fixed inset-0 overflow-hidden bg-[#0D0E11]" style={{ '--top': 'max(env(safe-area-inset-top), 12px)', '--bot': 'max(env(safe-area-inset-bottom), 8px)' }}>
        {children}
      </div>
    );
  }
  const fw = SCREEN_W + BODY_PAD * 2, fh = SCREEN_H + BODY_PAD * 2;
  return (
    <div className="cad fixed inset-0 flex items-center justify-center overflow-hidden bg-[#08090B]">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 55% at 50% 42%, rgba(229,231,235,.07), transparent 70%), radial-gradient(120% 90% at 50% 120%, rgba(0,0,0,.9), transparent 60%)' }} />
      <div className="relative shrink-0" style={{ width: fw, height: fh, transform: `scale(${scale})` }}>
        {/* Seitentasten (Titan) */}
        {[[118, 32], [174, 62], [246, 62]].map(([t, h], i) => <span key={i} aria-hidden className="absolute -left-[3px] w-[4px] rounded-l-[2px]" style={{ top: t, height: h, background: 'linear-gradient(90deg,#3a3d43,#6b6f77,#2a2c31)' }} />)}
        <span aria-hidden className="absolute -right-[3px] top-[204px] h-[96px] w-[4px] rounded-r-[2px]" style={{ background: 'linear-gradient(270deg,#3a3d43,#6b6f77,#2a2c31)' }} />
        {/* Gehäuse: gebürstetes Titan */}
        <div className="absolute inset-0 rounded-[68px] p-[3px] shadow-[0_60px_120px_-30px_rgba(0,0,0,.95),0_0_0_1px_rgba(255,255,255,.04)]"
          style={{ background: 'linear-gradient(145deg,#71757d 0%,#33363c 22%,#1c1d21 50%,#3b3e45 78%,#80848c 100%)' }}>
          <div className="h-full w-full rounded-[65px] bg-black p-[11px]" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.06)' }}>
            <div className="relative h-full w-full overflow-hidden rounded-[54px] bg-[#0D0E11]"
              style={{ '--top': '54px', '--bot': '22px', WebkitMaskImage: '-webkit-radial-gradient(white, black)', isolation: 'isolate' }}>
              {children}
              <StatusBar />
              <span aria-hidden className="absolute left-1/2 top-[11px] z-[96] h-[36px] w-[124px] -translate-x-1/2 rounded-full bg-black" />
              <span aria-hidden className="pointer-events-none absolute bottom-[8px] left-1/2 z-[96] h-[5px] w-[136px] -translate-x-1/2 rounded-full bg-white/85" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const TABS = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'matches', label: 'Matches', icon: HeartHandshake },
  { id: 'profile', label: 'Profil', icon: UserRound },
];
function TabBar({ tab, setTab, dot }) {
  const i = TABS.findIndex((t) => t.id === tab);
  return (
    <div className="pointer-events-none absolute inset-x-0 z-[60] flex justify-center px-4" style={{ bottom: 'calc(var(--bot) + 8px)' }}>
      <nav className="glass-dark rim pointer-events-auto relative flex w-full max-w-[370px] items-center rounded-[34px] p-[6px]" aria-label="Hauptnavigation">
        <motion.span aria-hidden className="absolute bottom-[6px] left-[6px] top-[6px] rounded-[28px]"
          style={{ width: 'calc((100% - 12px) / 4)', background: 'linear-gradient(180deg,rgba(255,255,255,.2),rgba(255,255,255,.08))', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3), inset 0 -1px 0 rgba(255,255,255,.05), 0 6px 18px rgba(0,0,0,.4)' }}
          animate={{ x: `${i * 100}%` }} transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
        {TABS.map((t) => {
          const A = t.id === tab;
          return (
            <Press key={t.id} scale={0.9} onClick={() => { if (!A) AudioFX.tick(); setTab(t.id); }} aria-current={A ? 'page' : undefined}
              className="relative z-[1] flex h-[54px] flex-1 flex-col items-center justify-center gap-[3px]">
              <span className="relative">
                <t.icon size={21} strokeWidth={A ? 2.1 : 1.7} className={`transition-colors duration-300 ${A ? 'text-white' : 'text-[#9CA3AF]'}`} />
                {dot && t.id === 'matches' && <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,.8)]" />}
              </span>
              <span className={`text-[10.5px] font-medium transition-colors duration-300 ${A ? 'text-white' : 'text-[#9CA3AF]'}`}>{t.label}</span>
            </Press>
          );
        })}
      </nav>
    </div>
  );
}

function Toast({ toast }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 z-[85] flex justify-center px-6" style={{ top: 'calc(var(--top) + 6px)' }}>
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} role="status" initial={{ y: -24, opacity: 0, scale: 0.94 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -16, opacity: 0, scale: 0.96 }} transition={spring}
            className="glass-dark rim flex max-w-full items-center gap-2.5 rounded-full py-2.5 pl-3 pr-4 text-[13.5px] font-medium text-white">
            <span className="ice flex h-6 w-6 shrink-0 items-center justify-center rounded-full">{toast.icon ? <toast.icon size={13} strokeWidth={2.4} /> : <Check size={13} strokeWidth={2.6} />}</span>
            <span className="truncate">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   10 · START & CINEMATIC INTRO „CADENCE PULSE“
   ──────────────────────────────────────────────────────────────────────────── */
function Gate({ onStart, sound, setSound }) {
  return (
    <motion.div className="absolute inset-0 z-[90] flex flex-col items-center bg-black" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }}>
      <div className="flex flex-1 flex-col items-center justify-center">
        <span className="breath block h-[7px] w-[7px] rounded-full bg-[#E5E7EB] shadow-[0_0_22px_rgba(229,231,235,.8)]" aria-hidden />
      </div>
      <div className="flex w-full flex-col items-center gap-4 px-8" style={{ paddingBottom: 'calc(var(--bot) + 54px)' }}>
        <Press onClick={onStart} className="glass rim flex h-[56px] w-full max-w-[280px] items-center justify-center gap-2.5 rounded-full text-[16px] font-medium text-white">
          <Play size={16} strokeWidth={2.2} className="fill-white" /> CADENCE starten
        </Press>
        <button type="button" onClick={() => setSound(!sound)} className="flex items-center gap-2 rounded-full px-3 py-2 text-[13px] text-[#9CA3AF] active:opacity-60" aria-pressed={sound}>
          {sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
          {sound ? 'Ton an – für das volle Erlebnis' : 'Ton aus'}
        </button>
      </div>
    </motion.div>
  );
}

function Pulse({ delay, strong }) {
  return (
    <>
      <motion.div aria-hidden className="absolute left-1/2 top-[40%] -ml-[70px] -mt-[70px] h-[140px] w-[140px] rounded-full"
        style={{ border: '1px solid rgba(255,255,255,.55)', background: 'radial-gradient(circle, transparent 58%, rgba(229,231,235,.05) 66%, rgba(229,231,235,.16) 70%, transparent 73%)', boxShadow: '0 0 30px rgba(229,231,235,.25), inset 0 0 24px rgba(229,231,235,.18)' }}
        initial={{ scale: 0.08, opacity: 0 }} animate={{ scale: strong ? 7.2 : 5.6, opacity: [0, strong ? 1 : 0.85, 0] }}
        transition={{ delay, duration: strong ? 2 : 1.6, ease, times: [0, 0.07, 1] }} />
      <motion.div aria-hidden className="absolute left-1/2 top-[40%] -ml-[9px] -mt-[9px] h-[18px] w-[18px] rounded-full bg-white"
        style={{ boxShadow: '0 0 60px 20px rgba(229,231,235,.5)' }}
        initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, strong ? 1.7 : 1.3, 0.5], opacity: [0, 1, 0] }} transition={{ delay, duration: 0.75, ease: 'easeOut' }} />
    </>
  );
}

function Intro({ onDone }) {
  const reduce = useReducedMotion();
  const done = useRef(false);
  const finish = useCallback(() => { if (!done.current) { done.current = true; onDone(); } }, [onDone]);
  useEffect(() => { const t = setTimeout(finish, reduce ? 1500 : 4100); return () => clearTimeout(t); }, [finish, reduce]);
  return (
    <motion.div className="absolute inset-0 z-[90] cursor-pointer overflow-hidden bg-black" onClick={finish}
      initial={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.16, filter: 'blur(16px)', transition: { duration: 0.95, ease: [0.65, 0, 0.35, 1] } }}>
      {/* Licht atmet mit den beiden Schlägen */}
      <motion.div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(55% 40% at 50% 40%, rgba(229,231,235,.2), rgba(229,231,235,.03) 55%, transparent 75%)' }}
        initial={{ opacity: 0 }} animate={{ opacity: [0, 0.85, 0.2, 1, 0.35, 0.55] }} transition={{ duration: 2.6, times: [0, 0.03, 0.13, 0.17, 0.4, 1] }} />
      {!reduce && <><Pulse delay={0.06} /><Pulse delay={0.4} strong /></>}
      {/* feiner Glas-Horizont */}
      <motion.div aria-hidden className="absolute left-0 right-0 top-[40%] h-px" style={{ background: 'linear-gradient(90deg,transparent,rgba(229,231,235,.5),transparent)' }}
        initial={{ scaleX: 0, opacity: 0 }} animate={{ scaleX: [0, 1, 1], opacity: [0, 0.8, 0] }} transition={{ delay: 0.42, duration: 1.6, ease }} />
      {/* Emblem */}
      <motion.div className="absolute left-1/2 top-[40%] -ml-[66px] -mt-[66px] flex h-[132px] w-[132px] items-center justify-center rounded-full"
        initial={{ scale: 0.82, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduce ? 0 : 0.55, duration: 1.3, ease }}>
        <span aria-hidden className="glass rim absolute inset-[14px] rounded-full" />
        <Emblem size={132} draw={!reduce} delay={0.62} className="relative" />
      </motion.div>
      {/* Wortmarke + Claim */}
      <div className="absolute inset-x-0 flex flex-col items-center gap-4" style={{ top: 'calc(40% + 100px)' }}>
        <IntroWordmark height={36} delay={reduce ? 0 : 1.35} />
        <motion.p className="serif text-[19px] italic text-[#9CA3AF]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0.3 : 2.5, duration: 1.1, ease }}>
          Same rhythm. Same pace.
        </motion.p>
      </div>
      <motion.p className="absolute inset-x-0 text-center text-[12px] text-white/30" style={{ bottom: 'calc(var(--bot) + 22px)' }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>Tippen zum Überspringen</motion.p>
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   11 · TAB 1 — HOME (Apple Fitness × Netflix Discovery)
   ──────────────────────────────────────────────────────────────────────────── */
function SyncPill({ state, onClick }) {
  const syncing = state === 'syncing';
  return (
    <Press onClick={onClick} scale={0.94} aria-label="Geräte und Synchronisation"
      className="glass rim flex h-[34px] items-center gap-2 rounded-full pl-3 pr-3.5 shadow-[0_8px_30px_-6px_rgba(60,203,152,.25)]">
      <svg width="15" height="12" viewBox="0 0 15 12" aria-hidden="true"><path d="M7.5 0.6 14.4 11.4H0.6Z" fill="none" stroke="#E5E7EB" strokeWidth="1.4" strokeLinejoin="round" /><path d="M4.6 11.4 7.5 6.6l2.9 4.8" fill="none" stroke="#E5E7EB" strokeWidth="1.2" strokeLinejoin="round" /></svg>
      <span className="whitespace-nowrap text-[11px] font-semibold tracking-[0.07em] text-[#E5E7EB]">{syncing ? 'SYNCHRONISIERT …' : 'GARMIN VERBUNDEN'}</span>
      {syncing ? <RefreshCw size={11} className="spin text-[#3CCB98]" /> : <EmeraldDot size={7} />}
    </Press>
  );
}

function HomeHeader({ me, garmin, onAvatar, onSync, onReplay }) {
  return (
    <div className="px-5">
      <div className="relative flex h-[44px] items-center justify-between">
        <Press scale={0.9} onClick={onAvatar} aria-label="Zum Profil" className="rounded-full p-[1.5px]" style={{ background: 'linear-gradient(140deg,#fff,#6B7280)' }}>
          <Avatar id={me.photo} size={36} className="ring-2 ring-[#0D0E11]" />
        </Press>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"><SyncPill state={garmin} onClick={onSync} /></div>
        <div className="flex items-center gap-1.5">
          <IconBtn label="Intro erneut abspielen" onClick={onReplay} size={34}><RotateCcw size={15} strokeWidth={2} /></IconBtn>
          <IconBtn label="Wearables" onClick={onSync} size={34}><Watch size={16} strokeWidth={1.9} /></IconBtn>
        </div>
      </div>
      <p className="mt-5 text-[14px] font-medium text-[#9CA3AF]">{longDate()}</p>
      <h1 className="text-[36px] font-bold leading-[1.05] tracking-[-0.035em] text-white">Heute</h1>
    </div>
  );
}

const RINGS = [
  { key: 'dist', label: 'Distanz', val: '8,2', goal: '10 km', p: 0.82, c: ['#FFFFFF', '#CDD1D7'] },
  { key: 'kcal', label: 'Kalorien', val: '612', goal: '750 kcal', p: 0.816, c: ['#C6CAD1', '#959CA6'] },
  { key: 'time', label: 'Training', val: '52', goal: '60 min', p: 0.87, c: ['#8E959F', '#5C636D'] },
];
function ActivityRings({ size = 128 }) {
  const uid = useId().replace(/:/g, '');
  const sw = 11, radii = [56, 43, 30];
  return (
    <svg width={size} height={size} viewBox="0 0 132 132" aria-label="Aktivitätsringe: Distanz 82 %, Kalorien 82 %, Training 87 %">
      <defs>
        {RINGS.map((r, i) => (
          <linearGradient key={i} id={`g${uid}${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={r.c[0]} /><stop offset="1" stopColor={r.c[1]} /></linearGradient>
        ))}
        <filter id={`f${uid}`} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2.4" floodColor="#000" floodOpacity=".55" /></filter>
      </defs>
      {RINGS.map((r, i) => (
        <g key={r.key} transform="rotate(-90 66 66)">
          <circle cx="66" cy="66" r={radii[i]} fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth={sw} />
          <circle cx="66" cy="66" r={radii[i] - sw / 2 + 0.6} fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="1" />
          <motion.circle cx="66" cy="66" r={radii[i]} fill="none" stroke={`url(#g${uid}${i})`} strokeWidth={sw} strokeLinecap="round" filter={`url(#f${uid})`}
            initial={{ pathLength: 0 }} animate={{ pathLength: r.p }} transition={{ duration: 1.6, ease, delay: 0.25 + i * 0.12 }} />
          <motion.circle cx="66" cy="66" r={radii[i] + sw / 2 - 2.2} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".8" strokeLinecap="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: r.p * 0.97 }} transition={{ duration: 1.6, ease, delay: 0.25 + i * 0.12 }} />
        </g>
      ))}
    </svg>
  );
}

function TrendCurve({ metric }) {
  const ref = useRef(null); const w = useWidth(ref); const h = 84;
  const [hover, setHover] = useState(null);
  const raw = metric === 'pace' ? PACE_14 : CAD_14;
  const vals = metric === 'pace' ? raw.map((v) => -v) : raw;
  const mn = Math.min(...vals), mx = Math.max(...vals);
  const pts = w ? vals.map((v, i) => [10 + (i * (w - 20)) / (vals.length - 1), 12 + (1 - (v - mn) / (mx - mn || 1)) * (h - 28)]) : [];
  const d = w ? smoothPath(pts) : '';
  const area = w ? `${d} L${pts[pts.length - 1][0].toFixed(1)},${h} L${pts[0][0].toFixed(1)},${h} Z` : '';
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect(); const s = r.width / w;
    const x = (e.clientX - r.left) / s;
    setHover(clamp(Math.round(((x - 10) / (w - 20)) * (vals.length - 1)), 0, vals.length - 1));
  };
  const fmt = (i) => (metric === 'pace' ? `${paceStr(raw[i])} /km` : `${raw[i]} spm`);
  const last = pts[pts.length - 1];
  return (
    <div ref={ref} className="relative mt-2 w-full" style={{ height: h }}>
      {w > 0 && (
        <svg width={w} height={h} className="absolute inset-0 touch-none overflow-visible" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)}
          role="img" aria-label={metric === 'pace' ? 'Pace-Trend der letzten 14 Tage, schneller werdend' : 'Cadence-Trend der letzten 14 Tage, steigend'}>
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E5E7EB" stopOpacity=".2" /><stop offset="1" stopColor="#E5E7EB" stopOpacity="0" /></linearGradient>
            <linearGradient id="trendLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9CA3AF" stopOpacity=".5" /><stop offset=".7" stopColor="#E5E7EB" /><stop offset="1" stopColor="#FFFFFF" /></linearGradient>
          </defs>
          {[0.33, 0.66].map((g) => <line key={g} x1="0" x2={w} y1={h * g} y2={h * g} stroke="#fff" strokeOpacity=".05" />)}
          <motion.path initial={{ opacity: 0, d: area }} animate={{ opacity: 1, d: area }} transition={{ opacity: { delay: 0.8, duration: 1 }, d: { duration: 0.7, ease } }} fill="url(#trendFill)" />
          <motion.path initial={{ pathLength: 0, d }} animate={{ pathLength: 1, d }} transition={{ pathLength: { duration: 1.7, ease, delay: 0.3 }, d: { duration: 0.7, ease } }}
            fill="none" stroke="url(#trendLine)" strokeWidth="2" strokeLinecap="round" />
          <motion.g initial={{ opacity: 0, scale: 0 }} animate={{ opacity: hover == null ? 1 : 0.3, scale: 1, x: last[0], y: last[1] }} transition={{ delay: hover == null ? 1.7 : 0, ...spring }}>
            <circle r="10" fill="#fff" fillOpacity=".12" className="radar" style={{ transformOrigin: '0 0' }} />
            <circle r="4.5" fill="#fff" style={{ filter: 'drop-shadow(0 0 6px rgba(255,255,255,.9))' }} />
          </motion.g>
          {hover != null && (
            <g>
              <line x1={pts[hover][0]} x2={pts[hover][0]} y1="0" y2={h} stroke="#fff" strokeOpacity=".25" strokeDasharray="2 3" />
              <circle cx={pts[hover][0]} cy={pts[hover][1]} r="4.5" fill="#0D0E11" stroke="#fff" strokeWidth="2" />
            </g>
          )}
        </svg>
      )}
      {hover != null && w > 0 && (
        <div className="glass-dark pointer-events-none absolute -top-9 rounded-xl px-2.5 py-1 text-[11.5px] font-medium text-white"
          style={{ left: clamp(pts[hover][0] - 56, 0, w - 112), width: 112 }}>
          <span className="block text-[10.5px] text-[#9CA3AF]">{(() => { const d0 = addDays(hover - 13); return `${WD[d0.getDay()]}, ${d0.getDate()}. ${MON[d0.getMonth()].slice(0, 3)}`; })()}</span>
          <span className="tab">{fmt(hover)}</span>
        </div>
      )}
    </div>
  );
}

function SummaryCard() {
  const [metric, setMetric] = useState('pace');
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.05 }}
      className="glass rim mx-4 mt-5 rounded-[30px] p-[18px]">
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-semibold text-white">Tagesbilanz</span>
        <span className="flex items-center gap-1.5 text-[12px] text-[#9CA3AF]"><EmeraldDot size={6} /> Garmin · vor 2 Min.</span>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <ActivityRings size={124} />
        <div className="flex flex-1 flex-col gap-3">
          {RINGS.map((r) => (
            <div key={r.key} className="flex items-center gap-2.5">
              <span className="h-[26px] w-[4px] rounded-full" style={{ background: `linear-gradient(${r.c[0]},${r.c[1]})` }} />
              <div className="leading-tight">
                <span className="block text-[12px] text-[#9CA3AF]">{r.label}</span>
                <span className="tab text-[17px] font-semibold text-white">{r.val}<span className="text-[13px] font-medium text-[#9CA3AF]"> / {r.goal}</span></span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="my-4 h-px bg-white/[0.07]" />
      <div className="flex items-center justify-between gap-3">
        <div className="leading-tight">
          <span className="block text-[12px] text-[#9CA3AF]">{metric === 'pace' ? 'Ø-Pace · 14 Tage' : 'Ø-Cadence · 14 Tage'}</span>
          <span className="tab text-[24px] font-semibold tracking-[-0.02em] text-white">{metric === 'pace' ? '5:24' : '172'}<span className="text-[13px] font-medium text-[#9CA3AF]">{metric === 'pace' ? ' /km' : ' spm'}</span></span>
          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2 py-0.5 align-[3px] text-[11px] font-medium text-[#E5E7EB]">
            <TrendingUp size={11} /> {metric === 'pace' ? '14 s schneller' : '+8 spm'}
          </span>
        </div>
        <Segmented small value={metric} onChange={setMetric} options={[{ value: 'pace', label: 'Pace' }, { value: 'cad', label: 'Cadence' }]} className="w-[148px] shrink-0" />
      </div>
      <TrendCurve metric={metric === 'pace' ? 'pace' : 'cad'} />
    </motion.section>
  );
}

function CommunityCard({ c, joined, onToggle, wide = true }) {
  const S = SPORTS[c.sport];
  return (
    <div className={`relative shrink-0 snap-start overflow-hidden rounded-[28px] bg-[#16181D] ${wide ? 'h-[200px] w-[284px]' : 'h-[210px] w-full'}`}>
      <Photo id={c.img} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(13,14,17,.15) 0%,rgba(13,14,17,.05) 35%,rgba(13,14,17,.88) 100%)' }} />
      <span className="glass absolute left-3 top-3 flex h-[26px] items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium text-white"><S.icon size={12} /> {S.label}</span>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
        <div className="min-w-0">
          <p className="line-clamp-2 text-[17px] font-semibold leading-[1.15] text-white">{c.name}</p>
          <p className="mt-0.5 truncate text-[12.5px] text-[#C9CDD3]">{c.place} · {int(c.members + (joined ? 1 : 0))} Mitglieder</p>
        </div>
        <Press scale={0.92} onClick={onToggle} aria-pressed={joined}
          className={`flex h-[34px] shrink-0 items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-300 ${joined ? 'ice' : 'glass-btn text-white'}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={joined ? 'y' : 'n'} className="flex items-center gap-1" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              {joined ? <><Check size={14} strokeWidth={2.6} /> Beigetreten</> : 'Beitreten'}
            </motion.span>
          </AnimatePresence>
        </Press>
      </div>
    </div>
  );
}

function Spotlight({ profile, me, mode, onOpen }) {
  const prompt = profile.prompts.find((p) => p.q.startsWith('Gemeinsames')) || profile.prompts.find((p) => !p.dating) || profile.prompts[0];
  return (
    <Press scale={0.985} onClick={onOpen} className="relative mx-4 block h-[330px] w-[calc(100%-32px)] overflow-hidden rounded-[30px] bg-[#16181D] text-left">
      <Photo id={profile.photos[0]} className="absolute inset-0 h-full w-full" style={{ objectPosition: '50% 25%' }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(13,14,17,.35) 0%,rgba(13,14,17,0) 30%,rgba(13,14,17,.55) 62%,rgba(13,14,17,.95) 100%)' }} />
      <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
        <span className="glass flex h-[28px] items-center gap-1.5 rounded-full px-3 text-[11.5px] font-medium text-white"><Sparkles size={12} /> Kuratiert für dich</span>
        <span className="glass flex h-[28px] items-center gap-1.5 rounded-full px-3 text-[11.5px] font-medium text-white"><Activity size={12} /> {sharedLine(me, profile).split(' · ')[0]}</span>
      </div>
      <div className="absolute inset-x-0 bottom-0 p-5">
        <p className="text-[12.5px] text-[#C9CDD3]">{prompt.q}</p>
        <p className="serif mt-1 text-[27px] leading-[1.08] text-white">„{prompt.a}“</p>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[13.5px] text-[#C9CDD3]"><span className="font-semibold text-white">{profile.name}, {profile.age}</span> · {profile.sport}</span>
          <span className="glass rim flex h-[38px] items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold tracking-[0.06em] text-white">
            {mode === 'dating' ? <>CONNECT <Heart size={14} /></> : <>PROFIL <ChevronRight size={14} /></>}
          </span>
        </div>
      </div>
    </Press>
  );
}

function PeopleCard({ added, onToggle }) {
  return (
    <div className="glass rim flex h-[214px] flex-col rounded-[28px] py-4">
      <div className="px-4">
        <p className="text-[15px] font-semibold text-white">Neue Leute</p>
        <p className="text-[12px] text-[#9CA3AF]">In deiner Nähe aktiv</p>
      </div>
      <div className="noscroll mt-3 flex flex-1 snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-4 px-4">
        {PEOPLE.map((p) => {
          const on = added.has(p.id); const S = SPORTS[p.sport];
          return (
            <div key={p.id} className="flex w-[62px] shrink-0 snap-start flex-col items-center">
              <div className="relative">
                <span className={`block rounded-full p-[2px] transition-colors duration-500 ${on ? 'bg-white' : 'bg-white/15'}`}><Avatar id={p.img} size={56} className="ring-2 ring-[#16181D]" /></span>
                <Press scale={0.85} onClick={() => onToggle(p)} aria-label={on ? `${p.name} entfernen` : `${p.name} hinzufügen`} aria-pressed={on}
                  className={`absolute -bottom-1 -right-1 flex h-[24px] w-[24px] items-center justify-center rounded-full border-2 border-[#16181D] ${on ? 'ice' : 'bg-[#2A2D34] text-white'}`}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={on ? 'c' : 'p'} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={spring}>
                      {on ? <Check size={13} strokeWidth={3} /> : <Plus size={13} strokeWidth={2.6} />}
                    </motion.span>
                  </AnimatePresence>
                </Press>
              </div>
              <p className="mt-2 text-[12.5px] font-medium text-white">{p.name}, {p.age}</p>
              <p className="flex items-center gap-1 text-[11px] text-[#9CA3AF]"><S.icon size={10} /> {S.label}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChallengeCard({ onOpen }) {
  return (
    <Press scale={0.97} onClick={onOpen} className="relative block h-[214px] w-full overflow-hidden rounded-[28px] bg-[#16181D] text-left">
      <Photo id={P.marathon} className="absolute inset-0 h-full w-full" style={{ filter: 'grayscale(1) contrast(1.1) brightness(.55)' }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(13,14,17,.3),rgba(13,14,17,.92))' }} />
      <div className="absolute inset-0 flex flex-col justify-between p-4">
        <span className="glass flex h-[24px] w-fit items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-white"><Trophy size={11} /> Challenge</span>
        <div>
          <p className="text-[15.5px] font-semibold leading-[1.15] text-white">Berlin Halbmarathon Challenge</p>
          <p className="mt-1 text-[11.5px] text-[#C9CDD3]">Woche 6 von 10</p>
          <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-white/15">
            <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg,#9CA3AF,#FFFFFF)', boxShadow: '0 0 12px rgba(255,255,255,.6)' }}
              initial={{ width: 0 }} whileInView={{ width: '64%' }} viewport={{ once: true }} transition={{ duration: 1.4, ease }} />
          </div>
          <p className="tab mt-2 text-[11.5px] text-[#9CA3AF]">64 % · {int(12540)} Teilnehmer</p>
        </div>
      </div>
    </Press>
  );
}

function ChallengeSheet({ open, onClose }) {
  const weeks = [1, 1, 1, 1, 1, 0.4, 0, 0, 0, 0];
  const board = [['1', 'Clara', P.clara, '214 km'], ['2', 'Sarah', P.sarah, '198 km'], ['3', 'Lukas', P.lukas, '187 km'], ['48', 'Du', P.me, '152 km']];
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="px-5">
        <p className="text-[12.5px] text-[#9CA3AF]">Challenge · 10-Wochen-Plan</p>
        <h3 className="mt-0.5 text-[24px] font-semibold tracking-[-0.02em] text-white">Berlin Halbmarathon</h3>
        <div className="mt-4 flex gap-1.5">
          {weeks.map((w, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
              <div className="relative h-[64px] w-full overflow-hidden rounded-[8px] bg-white/[0.07]">
                <motion.div className="absolute inset-x-0 bottom-0 rounded-[8px]" style={{ background: w === 1 ? 'linear-gradient(#fff,#C9CDD3)' : 'linear-gradient(#C9CDD3,#8E959F)' }}
                  initial={{ height: 0 }} animate={{ height: `${w * 100}%` }} transition={{ duration: 0.9, ease, delay: i * 0.05 }} />
              </div>
              <span className={`tab text-[10.5px] ${i === 5 ? 'font-semibold text-white' : 'text-[#6B7280]'}`}>W{i + 1}</span>
            </div>
          ))}
        </div>
        <div className="glass rim mt-5 rounded-[22px] p-4">
          <p className="text-[12px] text-[#9CA3AF]">Nächste Schlüsseleinheit</p>
          <p className="mt-1 text-[16px] font-semibold text-white">Sa · 18 km Long Run</p>
          <p className="text-[13px] text-[#C9CDD3]">Ziel-Pace 5:45 /km · letzte 3 km auf 5:05</p>
        </div>
        <p className="mb-2 mt-5 text-[13px] font-semibold text-white">Rangliste · Gesamtkilometer</p>
        <div className="glass rim overflow-hidden rounded-[22px]">
          {board.map(([r, n, img, v], i) => (
            <div key={r} className={`flex items-center gap-3 px-4 py-3 ${i ? 'border-t border-white/[0.06]' : ''} ${n === 'Du' ? 'bg-white/[0.06]' : ''}`}>
              <span className="tab w-6 text-[13px] text-[#9CA3AF]">{r}</span><Avatar id={img} size={30} />
              <span className="flex-1 text-[14px] font-medium text-white">{n}</span><span className="tab text-[14px] text-[#E5E7EB]">{v}</span>
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

function SyncSheet({ open, onClose, devices, setDevices, notify }) {
  const [perm, setPerm] = useState({ hr: true, cad: true, gps: true });
  const syncNow = () => {
    if (devices.garmin === 'syncing') return;
    setDevices((d) => ({ ...d, garmin: 'syncing' }));
    setTimeout(() => { setDevices((d) => ({ ...d, garmin: 'live', garminAt: new Date() })); AudioFX.tick('confirm'); notify('Garmin synchronisiert', RefreshCw); }, 1600);
  };
  const connectApple = () => {
    if (devices.apple !== 'off') { setDevices((d) => ({ ...d, apple: 'off' })); return; }
    setDevices((d) => ({ ...d, apple: 'connecting' }));
    setTimeout(() => { setDevices((d) => ({ ...d, apple: 'on' })); AudioFX.tick('confirm'); notify('Apple Watch verbunden', Watch); }, 1800);
  };
  const at = devices.garminAt; const ago = at ? Math.max(0, Math.round((Date.now() - at.getTime()) / 60000)) : 2;
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="px-5">
        <h3 className="text-[24px] font-semibold tracking-[-0.02em] text-white">Geräte & Sync</h3>
        <p className="text-[13.5px] text-[#9CA3AF]">Live-Daten fließen direkt in Bilanz, Matching und Challenges.</p>
        <div className="glass rim mt-4 rounded-[24px] p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white/[0.08]"><Watch size={20} /></span>
            <div className="flex-1">
              <p className="text-[15.5px] font-semibold text-white">Garmin Forerunner 965</p>
              <p className="flex items-center gap-1.5 text-[12.5px] text-[#C9CDD3]">
                {devices.garmin === 'syncing' ? <><RefreshCw size={11} className="spin" /> Synchronisiert …</> : <><EmeraldDot size={6} /> Live verbunden · {ago === 0 ? 'gerade eben' : `vor ${ago} Min.`}</>}
              </p>
            </div>
            <span className="tab text-[12px] text-[#9CA3AF]">82 %</span>
          </div>
          <Press onClick={syncNow} className="glass mt-3 flex h-[40px] w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-medium text-white">
            <RefreshCw size={14} className={devices.garmin === 'syncing' ? 'spin' : ''} /> Jetzt synchronisieren
          </Press>
        </div>
        <div className="glass rim mt-3 flex items-center gap-3 rounded-[24px] p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white/[0.08]"><Watch size={20} /></span>
          <div className="flex-1">
            <p className="text-[15.5px] font-semibold text-white">Apple Watch Ultra 2</p>
            <p className="text-[12.5px] text-[#9CA3AF]">{devices.apple === 'on' ? 'Verbunden · Health-Daten aktiv' : devices.apple === 'connecting' ? 'Kopplung läuft …' : 'Nicht verbunden'}</p>
          </div>
          <Press scale={0.92} onClick={connectApple} className={`flex h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${devices.apple === 'on' ? 'glass text-white' : 'ice'}`}>
            {devices.apple === 'connecting' ? <><Bluetooth size={13} className="animate-pulse" /> Koppeln</> : devices.apple === 'on' ? 'Trennen' : 'Verbinden'}
          </Press>
        </div>
        <div className="glass rim mt-3 flex items-center gap-3 rounded-[24px] p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white/[0.08]"><Route size={20} /></span>
          <div className="flex-1">
            <p className="text-[15.5px] font-semibold text-white">Strava</p>
            <p className="text-[12.5px] text-[#9CA3AF]">{devices.strava ? 'Verbunden · Auto-Upload an' : 'Auto-Upload aus'}</p>
          </div>
          <Switch on={devices.strava} onChange={(v) => setDevices((d) => ({ ...d, strava: v }))} label="Strava Auto-Upload" />
        </div>
        <p className="mb-2 mt-6 text-[13px] font-semibold text-white">Datenfreigaben</p>
        <div className="glass rim overflow-hidden rounded-[24px]">
          {[['hr', Heart, 'Herzfrequenz & Zonen'], ['cad', Footprints, 'Schritte & Cadence'], ['gps', MapPin, 'GPS-Routen (ungefähr)']].map(([k, I, l], i) => (
            <div key={k} className={`flex items-center gap-3 px-4 py-3 ${i ? 'border-t border-white/[0.06]' : ''}`}>
              <I size={17} className="text-[#C9CDD3]" /><span className="flex-1 text-[14.5px] text-white">{l}</span>
              <Switch on={perm[k]} onChange={(v) => setPerm((p) => ({ ...p, [k]: v }))} label={l} />
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

function HomeTab({ me, mode, garmin, joined, toggleJoin, added, toggleAdd, onOpenProfile, onSync, onReplay, onOpenMatch, onAllCommunities, notify }) {
  const [challenge, setChallenge] = useState(false);
  const spot = PROFILES.find((p) => p.modes.includes(mode));
  return (
    <>
      <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 110px)' }}>
        <HomeHeader me={me} garmin={garmin} onAvatar={onOpenProfile} onSync={onSync} onReplay={onReplay} />
        <SummaryCard />
        <SectionTitle action="Alle" onAction={onAllCommunities}>Communities für dich</SectionTitle>
        <div className="noscroll flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1">
          {COMMUNITIES.map((c) => <CommunityCard key={c.id} c={c} joined={joined.has(c.id)} onToggle={() => toggleJoin(c)} />)}
          <span className="w-1 shrink-0" aria-hidden />
        </div>
        <SectionTitle action="Matches" onAction={() => onOpenMatch(null)}>{mode === 'dating' ? 'Trainingspartner & Dating' : 'Trainingspartner'}</SectionTitle>
        <Spotlight profile={spot} me={me} mode={mode} onOpen={() => onOpenMatch(spot.id)} />
        <SectionTitle>Vorschläge & Challenges</SectionTitle>
        <div className="grid grid-cols-2 gap-3 px-4">
          <PeopleCard added={added} onToggle={toggleAdd} />
          <ChallengeCard onOpen={() => setChallenge(true)} />
        </div>
        <footer className="mt-12 flex flex-col items-center gap-2.5 pb-2 opacity-80">
          <Emblem size={30} />
          <Wordmark height={13} />
          <p className="serif text-[15px] italic text-[#6B7280]">Same rhythm. Same pace.</p>
        </footer>
      </div>
      <ChallengeSheet open={challenge} onClose={() => setChallenge(false)} />
    </>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   12 · TAB 2 — COMMUNITY: Vektor-Karte (Dark Mode), Pins, Live-Event-Erstellung
   ──────────────────────────────────────────────────────────────────────────── */
const MAP_ZONES = [
  { id: 'zw', pts: '0,0 440,0 430,560 380,1200 0,1200', rot: 9, gap: 40, seed: 3 },
  { id: 'zn', pts: '440,0 1000,0 1000,430 720,560 430,560', rot: -6, gap: 35, seed: 11 },
  { id: 'zs', pts: '430,560 720,560 1000,430 1000,1200 380,1200', rot: 24, gap: 42, seed: 29 },
];
function streetGrid(gap, seed) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let minor = '', major = '', i = 0;
  for (const axis of [0, 1]) {
    for (let o = -1100; o <= 1100; o += gap * (0.72 + r() * 0.56)) {
      const seg = axis ? `M-900,${600 + o}L1900,${600 + o}` : `M${500 + o},-900L${500 + o},2100`;
      if (++i % 4 === 0) major += seg; else minor += seg;
    }
  }
  return { minor, major };
}
const ROADS = [
  { id: 'r17', d: 'M10 506 L 430 504', label: 'Straße des 17. Juni' },
  { id: 'rudl', d: 'M430 504 C 470 499, 520 491, 560 481', label: 'Unter den Linden' },
  { id: 'rkma', d: 'M640 421 L 1000 470', label: 'Karl-Marx-Allee' },
  { id: 'rfri', d: 'M490 720 L 487 262', label: 'Friedrichstraße' },
  { id: 'rtor', d: 'M380 372 C 480 362, 600 360, 705 350', label: 'Torstraße' },
  { id: 'rsch', d: 'M612 366 L 664 0', label: '' },
  { id: 'rpot', d: 'M380 1010 C 395 850, 410 700, 432 560', label: 'Potsdamer Straße' },
  { id: 'rska', d: 'M486 722 C 560 736, 660 722, 760 662', label: 'Skalitzer Straße' },
  { id: 'rson', d: 'M722 760 L 1000 1010', label: 'Sonnenallee' },
  { id: 'rkan', d: 'M0 640 C 80 612, 160 586, 232 575', label: 'Kantstraße' },
  { id: 'rfrk', d: 'M560 481 C 590 470, 615 445, 640 421', label: '' },
];
const PARKS = [
  { d: 'M110 452 C 170 438, 300 444, 425 470 L 430 560 C 330 576, 200 586, 120 576 C 94 540, 94 480, 110 452 Z', label: 'Großer Tiergarten', lx: 262, ly: 548 },
  { d: 'M372 900 C 420 880, 590 880, 630 905 C 652 960, 652 1060, 630 1100 C 560 1126, 430 1126, 380 1100 C 354 1050, 352 950, 372 900 Z', label: 'Tempelhofer Feld', lx: 505, ly: 1062, field: true },
  { d: 'M690 300 C 722 288, 782 294, 802 316 L 796 372 C 760 382, 716 380, 690 366 Z', label: 'Volkspark Friedrichshain', lx: 746, ly: 392 },
  { d: 'M540 146 L 570 146 L 578 252 L 548 258 Z', label: 'Mauerpark', lx: 590, ly: 210 },
  { d: 'M700 716 L 766 690 L 780 726 L 712 754 Z', label: 'Görlitzer Park', lx: 742, ly: 772 },
  { d: 'M820 760 C 862 734, 922 744, 962 782 L 936 852 C 890 846, 846 822, 820 802 Z', label: 'Treptower Park', lx: 892, ly: 872 },
  { d: 'M440 840 C 456 828, 482 832, 486 850 C 482 868, 452 872, 440 860 Z', label: '', lx: 0, ly: 0 },
  { d: 'M534 440 L 566 432 L 571 452 L 540 459 Z', label: '', lx: 0, ly: 0 },
];
const SPREE = 'M-20 420 C 60 410, 120 395, 180 405 C 250 418, 290 440, 340 440 C 400 440, 440 446, 480 452 C 520 458, 545 470, 575 480 C 610 492, 640 520, 670 548 C 700 575, 730 610, 770 640 C 810 672, 850 700, 900 730 C 940 752, 980 770, 1030 790';
const CANAL = 'M300 520 C 340 600, 400 650, 460 680 C 520 710, 600 712, 660 700 C 700 692, 740 680, 772 652';
const DISTRICTS = [['MOABIT', 190, 352], ['MITTE', 560, 404], ['PRENZLAUER BERG', 660, 230], ['FRIEDRICHSHAIN', 850, 600], ['KREUZBERG', 590, 806], ['NEUKÖLLN', 790, 962], ['SCHÖNEBERG', 236, 760], ['WEDDING', 330, 150]];

const MapArt = memo(function MapArt() {
  const grids = useMemo(() => MAP_ZONES.map((z) => ({ ...z, ...streetGrid(z.gap, z.seed) })), []);
  return (
    <svg width={WORLD_W} height={WORLD_H} viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} className="absolute left-0 top-0" aria-hidden="true">
      <defs>
        {grids.map((z) => <clipPath key={z.id} id={`clip-${z.id}`}><polygon points={z.pts} /></clipPath>)}
        <radialGradient id="mapVignette" cx="50%" cy="48%" r="70%"><stop offset="0" stopColor="#15171C" /><stop offset="1" stopColor="#0E1013" /></radialGradient>
        {ROADS.map((r) => <path key={r.id} id={`p-${r.id}`} d={r.d} />)}
        <path id="p-spree" d="M600 494 C 630 515, 655 535, 680 558" />
      </defs>
      <rect width={WORLD_W} height={WORLD_H} fill="url(#mapVignette)" />
      {grids.map((z) => (
        <g key={z.id} clipPath={`url(#clip-${z.id})`}>
          <g transform={`rotate(${z.rot} 500 600)`} fill="none" strokeLinecap="round">
            <path d={z.minor} stroke="#1C1F25" strokeWidth="2.2" />
            <path d={z.major} stroke="#23272E" strokeWidth="3.6" />
          </g>
        </g>
      ))}
      {/* Ringbahn */}
      <path d="M160 300 C 300 180, 700 160, 860 320 C 960 450, 960 800, 820 960 C 660 1100, 300 1120, 180 960 C 60 800, 60 420, 160 300 Z" fill="none" stroke="#2A2E36" strokeWidth="2.2" strokeDasharray="12 5" />
      {/* Parks */}
      {PARKS.map((p, i) => (
        <g key={i}>
          <path d={p.d} fill={p.field ? '#141B17' : '#13201A'} stroke="#1A2A21" strokeWidth="1.2" />
          {p.field && <g stroke="#1E2A23" strokeWidth="3" strokeLinecap="round"><path d="M410 960 L 610 1000" /><path d="M405 1010 L 605 1050" /></g>}
        </g>
      ))}
      <ellipse cx="200" cy="538" rx="26" ry="9" transform="rotate(-12 200 538)" fill="#0C1822" />
      {/* Wasser */}
      <path d={SPREE} fill="none" stroke="#14222E" strokeWidth="31" strokeLinecap="round" />
      <path d={SPREE} fill="none" stroke="#0B1720" strokeWidth="26" strokeLinecap="round" />
      <path d="M545 468 C 560 452, 592 458, 612 490" fill="none" stroke="#0B1720" strokeWidth="8" strokeLinecap="round" />
      <path d={CANAL} fill="none" stroke="#14222E" strokeWidth="9" strokeLinecap="round" />
      <path d={CANAL} fill="none" stroke="#0B1720" strokeWidth="6" strokeLinecap="round" />
      {/* Hauptstraßen + Stadtautobahn */}
      <path d="M0 1010 C 200 980, 330 1150, 520 1160 C 700 1170, 820 1050, 1000 1060" fill="none" stroke="#30353F" strokeWidth="9" strokeLinecap="round" />
      <path d="M0 1010 C 200 980, 330 1150, 520 1160 C 700 1170, 820 1050, 1000 1060" fill="none" stroke="#3A404B" strokeWidth="1" strokeDasharray="6 8" />
      {ROADS.map((r) => <use key={r.id} href={`#p-${r.id}`} fill="none" stroke="#2B3038" strokeWidth="6.5" strokeLinecap="round" />)}
      {/* Beschriftungen */}
      <g fontFamily="-apple-system, BlinkMacSystemFont, Inter, sans-serif">
        {ROADS.filter((r) => r.label).map((r) => (
          <text key={r.id} fontSize="8.5" fill="#7A818C" dy="3"><textPath href={`#p-${r.id}`} startOffset="50%" textAnchor="middle">{r.label}</textPath></text>
        ))}
        <text fontSize="11" fill="#3E5A6E" fontStyle="italic" dy="4"><textPath href="#p-spree" startOffset="50%" textAnchor="middle">Spree</textPath></text>
        {DISTRICTS.map(([n, x, y]) => <text key={n} x={x} y={y} fontSize="10.5" fontWeight="600" letterSpacing="2.2" fill="#4B515B" textAnchor="middle">{n}</text>)}
        {PARKS.filter((p) => p.label).map((p) => <text key={p.label} x={p.lx} y={p.ly} fontSize="9.5" fontStyle="italic" fill="#4F6B59" textAnchor="middle">{p.label}</text>)}
        {[['Brandenburger Tor', 432, 505], ['Alexanderplatz', 640, 421], ['Museumsinsel', 588, 472], ['Oberbaumbrücke', 766, 640]].map(([n, x, y]) => (
          <g key={n}><circle cx={x} cy={y} r="3.2" fill="#8B929C" stroke="#0E1013" strokeWidth="1.5" /><text x={x + 7} y={y - 5} fontSize="9" fill="#8B929C">{n}</text></g>
        ))}
      </g>
    </svg>
  );
});

function EventPin({ ev, x, y, selected, showLabel, onSelect }) {
  const S = SPORTS[ev.sport];
  return (
    <div className="absolute left-0 top-0" style={{ transform: `translate3d(${x}px,${y}px,0)`, zIndex: selected ? 40 : 10 + Math.round(y / 40) }}>
      <motion.button type="button" aria-label={`${ev.title}, ${dayLabel(ev.day)}, ${ev.time} Uhr`}
        onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onSelect(ev); }}
        className="absolute flex w-[48px] flex-col items-center" style={{ left: -24, top: -61, transformOrigin: '50% 100%' }}
        initial={ev.isNew ? { y: -90, opacity: 0 } : { scale: 0.3, opacity: 0 }} animate={{ y: 0, scale: selected ? 1.16 : 1, opacity: 1 }}
        whileTap={{ scale: 0.9 }} transition={{ type: 'spring', stiffness: 380, damping: ev.isNew ? 14 : 24 }}>
        <span className={`pin relative flex h-[44px] w-[44px] items-center justify-center rounded-full ${selected ? 'pin-sel' : ''}`}>
          {ev.isNew && <span className="ping absolute inset-0 rounded-full border border-white/70" />}
          <S.icon size={19} strokeWidth={2.1} />
          {ev.joined && <span className="ice absolute -right-1 -top-1 flex h-[17px] w-[17px] items-center justify-center rounded-full"><Check size={10} strokeWidth={3.2} /></span>}
        </span>
        <span className="h-[11px] w-[2px] rounded-b-full" style={{ background: 'linear-gradient(#E5E7EB,rgba(229,231,235,.15))' }} />
        <span className="-mt-[2px] h-[5px] w-[16px] rounded-[50%] bg-black/70 blur-[1.5px]" />
      </motion.button>
      <AnimatePresence>
        {showLabel && (
          <motion.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="glass-dark pointer-events-none absolute left-0 top-[6px] -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium text-white">
            {ev.isNew ? 'Neu · ' : ''}{dayLabel(ev.day)} · {ev.time}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function DraftPin({ x, y }) {
  return (
    <div className="pointer-events-none absolute left-0 top-0 z-[45]" style={{ transform: `translate3d(${x}px,${y}px,0)` }}>
      <motion.span className="absolute -left-[22px] -top-[8px] h-[16px] w-[44px] rounded-[50%] border border-white/60" initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: [0.2, 2.6], opacity: [0.9, 0] }} transition={{ duration: 1.3, ease: 'easeOut', delay: 0.3, repeat: Infinity, repeatDelay: 0.6 }} />
      <motion.span className="absolute -left-[10px] -top-[3px] h-[6px] w-[20px] rounded-[50%] bg-black/80 blur-[2px]" initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.45, delay: 0.12 }} />
      <motion.div className="absolute -left-[17px] -top-[60px] flex w-[34px] flex-col items-center" initial={{ y: -140, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 15 }}>
        <span className="draft-ball h-[34px] w-[34px] rounded-full" />
        <span className="h-[26px] w-[3px] rounded-b-full" style={{ background: 'linear-gradient(90deg,#6B7280,#F3F4F6,#6B7280)' }} />
      </motion.div>
    </div>
  );
}

function MapView({ events, filter, selectedId, draft, onSelect, onTap, apiRef }) {
  const ref = useRef(null);
  const [size, setSize] = useState(null);
  const [tf, setTf] = useState(null);
  const tfRef = useRef(null); tfRef.current = tf;
  const sizeRef = useRef(null); sizeRef.current = size;
  const ptrs = useRef(new Map()); const gest = useRef(null); const raf = useRef(0); const tap = useRef(null);

  const fit = useCallback((t) => {
    const s = sizeRef.current; if (!s) return t;
    const k = clamp(t.k, 0.42, 2.4);
    const ax = [s.w - WORLD_W * k - s.w * 0.45, s.w * 0.45], ay = [s.h - WORLD_H * k - s.h * 0.6, s.h * 0.45];
    return { k, x: clamp(t.x, Math.min(...ax), Math.max(...ax)), y: clamp(t.y, Math.min(...ay), Math.max(...ay)) };
  }, []);
  const flyTo = useCallback((target, dur = 560) => {
    cancelAnimationFrame(raf.current);
    const from = tfRef.current; const to = fit(target); const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur); const e = 1 - Math.pow(1 - p, 3);
      setTf({ k: from.k + (to.k - from.k) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
      if (p < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [fit]);

  useEffect(() => {
    const el = ref.current;
    const ro = new ResizeObserver(() => {
      const s = { w: el.offsetWidth, h: el.offsetHeight }; sizeRef.current = s; setSize(s);
      setTf((t) => t || { k: 0.86, x: s.w / 2 - USER.x * 0.86, y: s.h * 0.46 - USER.y * 0.86 });
    });
    ro.observe(el);
    const wheel = (e) => {
      e.preventDefault(); const t = tfRef.current; if (!t) return;
      const p = local(e); const k = clamp(t.k * Math.exp(-e.deltaY * 0.0016), 0.42, 2.4);
      cancelAnimationFrame(raf.current);
      setTf(fit({ k, x: p.x - ((p.x - t.x) * k) / t.k, y: p.y - ((p.y - t.y) * k) / t.k }));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel); cancelAnimationFrame(raf.current); };
  }, [fit]);

  const local = (e) => { const el = ref.current; const r = el.getBoundingClientRect(); const s = r.width / el.offsetWidth || 1; return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s }; };

  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      focus(wx, wy, k, ay = 0.42) { const s = sizeRef.current, t = tfRef.current; if (!s || !t) return; const kk = k || t.k; flyTo({ k: kk, x: s.w / 2 - wx * kk, y: s.h * ay - wy * kk }); },
      zoom(f) { const s = sizeRef.current, t = tfRef.current; if (!s || !t) return; const k = clamp(t.k * f, 0.42, 2.4); flyTo({ k, x: s.w / 2 - ((s.w / 2 - t.x) * k) / t.k, y: s.h / 2 - ((s.h / 2 - t.y) * k) / t.k }, 380); },
      recenter() { const s = sizeRef.current; if (!s) return; flyTo({ k: 1.05, x: s.w / 2 - USER.x * 1.05, y: s.h * 0.46 - USER.y * 1.05 }); },
      getK() { return tfRef.current ? tfRef.current.k : 1; },
    };
  }, [apiRef, flyTo]);

  const onDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ref.current.setPointerCapture?.(e.pointerId);
    cancelAnimationFrame(raf.current);
    const p = local(e); ptrs.current.set(e.pointerId, p);
    if (ptrs.current.size === 1) gest.current = { mode: 'pan', start: p, t0: tfRef.current, moved: false };
    else if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      gest.current = { mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, c0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, t0: tfRef.current, moved: true };
    }
  };
  const onMove = (e) => {
    if (!ptrs.current.has(e.pointerId)) return;
    const p = local(e); ptrs.current.set(e.pointerId, p); const g = gest.current; if (!g) return;
    if (g.mode === 'pan') {
      const dx = p.x - g.start.x, dy = p.y - g.start.y;
      if (!g.moved && Math.hypot(dx, dy) < 7) return;
      g.moved = true; setTf(fit({ ...g.t0, x: g.t0.x + dx, y: g.t0.y + dy }));
    } else if (ptrs.current.size >= 2) {
      const [a, b] = [...ptrs.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const k = clamp((g.t0.k * d) / g.d0, 0.42, 2.4); const wx = (g.c0.x - g.t0.x) / g.t0.k, wy = (g.c0.y - g.t0.y) / g.t0.k;
      setTf(fit({ k, x: c.x - wx * k, y: c.y - wy * k }));
    }
  };
  const onUp = (e) => {
    const g = gest.current; const p = ptrs.current.get(e.pointerId); ptrs.current.delete(e.pointerId);
    /* Tipp merken – ausgelöst wird erst im click-Event, damit der nachgelagerte
       Touch-Klick nicht das frisch geöffnete Sheet wieder schließt */
    tap.current = e.type === 'pointerup' && g && g.mode === 'pan' && !g.moved && ptrs.current.size === 0 && p ? { ...p, at: performance.now() } : null;
    if (ptrs.current.size === 1) { const [q] = [...ptrs.current.values()]; gest.current = { mode: 'pan', start: q, t0: tfRef.current, moved: true }; }
    else if (ptrs.current.size === 0) gest.current = null;
  };

  const vis = events.filter((ev) => filter === 'Alle' || ev.sport === filter);
  const scaleM = tf ? (500 / M_PER_UNIT) * tf.k : 0;
  return (
    <div ref={ref} className="absolute inset-0 isolate touch-none select-none overflow-hidden bg-[#0E1013]" style={{ cursor: 'grab' }}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      onClick={() => {
        const p = tap.current; tap.current = null;
        if (!p || performance.now() - p.at > 700) return;
        const t = tfRef.current; const wx = (p.x - t.x) / t.k, wy = (p.y - t.y) / t.k;
        if (wx > 15 && wy > 15 && wx < WORLD_W - 15 && wy < WORLD_H - 15) onTap({ x: Math.round(wx), y: Math.round(wy) });
      }}>
      {tf && size && (
        <>
          <div className="absolute left-0 top-0 will-change-transform" style={{ width: WORLD_W, height: WORLD_H, transform: `translate3d(${tf.x}px,${tf.y}px,0) scale(${tf.k})`, transformOrigin: '0 0' }}>
            <MapArt />
          </div>
          <div className="pointer-events-none absolute left-0 top-0" style={{ transform: `translate3d(${USER.x * tf.k + tf.x}px,${USER.y * tf.k + tf.y}px,0)` }}>
            <span className="radar absolute -left-[40px] -top-[40px] h-[80px] w-[80px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(229,231,235,.26), rgba(229,231,235,0) 70%)', border: '1px solid rgba(229,231,235,.22)' }} />
            <span className="radar absolute -left-[40px] -top-[40px] h-[80px] w-[80px] rounded-full" style={{ animationDelay: '1.4s', border: '1px solid rgba(229,231,235,.18)' }} />
            <span className="absolute -left-[10px] -top-[10px] h-[20px] w-[20px] rounded-full border-[3px] border-white shadow-[0_2px_10px_rgba(0,0,0,.6),0_0_18px_rgba(229,231,235,.5)]" style={{ background: 'radial-gradient(circle at 35% 30%,#fff,#C9CDD3 70%)' }} />
          </div>
          {vis.map((ev) => (
            <EventPin key={ev.id} ev={ev} x={ev.x * tf.k + tf.x} y={ev.y * tf.k + tf.y} selected={ev.id === selectedId} showLabel={ev.id === selectedId || tf.k > 1.3 || ev.isNew} onSelect={onSelect} />
          ))}
          {draft && <DraftPin x={draft.x * tf.k + tf.x} y={draft.y * tf.k + tf.y} />}
          <div className="pointer-events-none absolute left-4 flex flex-col gap-1" style={{ bottom: 'calc(var(--bot) + 150px)' }}>
            <span className="text-[10.5px] font-semibold text-white/70 [text-shadow:0_1px_3px_#000]">500 m</span>
            <span className="h-[5px] rounded-sm border-x-2 border-b-2 border-white/60" style={{ width: scaleM }} />
          </div>
        </>
      )}
    </div>
  );
}

function EventSheet({ ev, onClose, onToggle, onDelete }) {
  const last = useRef(ev); if (ev) last.current = ev; const e = ev || last.current;
  return (
    <Sheet open={!!ev} onClose={onClose} maxH="82%">
      {e && (
        <div className="px-4">
          <div className="relative h-[150px] overflow-hidden rounded-[24px] bg-[#16181D]">
            <Photo id={e.img} className="absolute inset-0 h-full w-full" />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(13,14,17,.1),rgba(13,14,17,.75))' }} />
            <span className="glass absolute left-3 top-3 flex h-[26px] items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium text-white">{React.createElement(SPORTS[e.sport].icon, { size: 12 })} {SPORTS[e.sport].label}</span>
            {e.isNew && <span className="ice absolute right-3 top-3 flex h-[26px] items-center gap-1 rounded-full px-2.5 text-[11.5px] font-semibold"><Sparkles size={11} /> Live</span>}
          </div>
          <h3 className="mt-4 px-1 text-[23px] font-semibold leading-tight tracking-[-0.02em] text-white">{e.title}</h3>
          <p className="px-1 text-[13.5px] text-[#9CA3AF]">{e.host ? 'Gastgeber: Du' : e.community}</p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {[[CalendarDays, 'Wann', `${dayLabel(e.day)} · ${e.time}`], [MapPin, 'Treffpunkt', `${e.place} · ${de(distKm(e.x, e.y))} km`], [Activity, e.sport === 'Cycling' ? 'Tempo' : 'Pace', e.pace], [Flame, 'Level', `${e.level} · ${e.dist}`]].map(([I, l, v]) => (
              <div key={l} className="glass rim rounded-[20px] px-3.5 py-3">
                <span className="flex items-center gap-1.5 text-[11.5px] text-[#9CA3AF]"><I size={12} /> {l}</span>
                <span className="mt-0.5 block truncate text-[14px] font-medium text-white">{v}</span>
              </div>
            ))}
          </div>
          <div className="glass rim mt-2.5 rounded-[20px] px-3.5 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                {e.people.slice(0, 5).map((p, i) => <Avatar key={p + i} id={AVATAR[p]} size={30} className={`ring-2 ring-[#1B1D22] ${i ? '-ml-2.5' : ''}`} />)}
                {e.going > 5 && <span className="-ml-2.5 flex h-[30px] min-w-[30px] items-center justify-center rounded-full bg-[#2A2D34] px-1.5 text-[11px] font-semibold text-white ring-2 ring-[#1B1D22]">+{e.going - Math.min(5, e.people.length)}</span>}
              </div>
              <span className="tab text-[13px] text-[#C9CDD3]"><span className="font-semibold text-white">{e.going}</span> von {e.max} dabei</span>
            </div>
            <div className="mt-3 h-[4px] overflow-hidden rounded-full bg-white/10">
              <motion.div className="h-full rounded-full bg-gradient-to-r from-[#9CA3AF] to-white" animate={{ width: `${Math.min(100, (e.going / e.max) * 100)}%` }} transition={{ duration: 0.6, ease }} />
            </div>
          </div>
          <p className="mt-4 px-1 text-[14.5px] leading-relaxed text-[#C9CDD3]">{e.desc}</p>
          {e.host ? (
            <div className="mt-5 flex gap-2.5">
              <span className="glass flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-medium text-white"><BadgeCheck size={17} /> Du bist Gastgeber</span>
              <Press onClick={() => onDelete(e)} className="glass flex h-[52px] items-center justify-center rounded-full px-5 text-[14px] font-medium text-[#C9CDD3]">Absagen</Press>
            </div>
          ) : (
            <Press onClick={() => onToggle(e)} className={`mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold transition-colors duration-300 ${e.joined ? 'glass rim text-white' : 'ice'}`}>
              {e.joined ? <><Check size={18} strokeWidth={2.6} /> Du bist dabei</> : e.going >= e.max ? 'Auf die Warteliste' : 'Teilnehmen'}
            </Press>
          )}
        </div>
      )}
    </Sheet>
  );
}

function CreateEventSheet({ draft, onCancel, onCreate }) {
  const last = useRef(draft); if (draft) last.current = draft; const d = draft || last.current;
  const place = d ? nearestPlace(d.x, d.y) : PLACES[0];
  const blank = { name: '', sport: 'Running', day: 1, time: '07:30', level: 'Mittel', pace: 330, speed: 28, max: 12 };
  const [f, setF] = useState(blank);
  useEffect(() => { if (draft) setF(blank); }, [draft && draft.x, draft && draft.y]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const hasPace = f.sport === 'Running' || f.sport === 'Hybrid';
  const submit = (e) => {
    e.preventDefault();
    const S = SPORTS[f.sport];
    onCreate({
      id: `n${Date.now()}`, title: f.name.trim() || `${S.label} · ${place.name}`, community: 'Dein Event', sport: f.sport, x: d.x, y: d.y,
      day: f.day, time: f.time || '07:30', level: f.level,
      pace: hasPace ? `${paceStr(f.pace)} /km` : f.sport === 'Cycling' ? `${f.speed} km/h` : '90 min',
      dist: `max. ${f.max} Pers.`, going: 1, max: f.max, joined: true, place: place.name, img: S.img, people: ['me'],
      desc: `Neu erstellt von dir. Treffpunkt: ${place.name}. Teile das Event mit deiner Community, damit sich andere anschließen.`,
      isNew: true, host: true,
    });
  };
  return (
    <Sheet open={!!draft} onClose={onCancel} maxH="64%" dim={0.15}>
      <form onSubmit={submit} className="px-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[23px] font-semibold tracking-[-0.02em] text-white">Neues Event</h3>
            <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-[#9CA3AF]"><MapPin size={13} /> Nähe {place.name} · {de(distKm(d ? d.x : 0, d ? d.y : 0))} km von dir</p>
          </div>
          <IconBtn label="Abbrechen" onClick={onCancel} size={34}><X size={16} /></IconBtn>
        </div>
        <label className="mt-5 block text-[12.5px] font-medium text-[#9CA3AF]" htmlFor="ev-name">Event- oder Community-Name</label>
        <input id="ev-name" value={f.name} onChange={(e) => set('name')(e.target.value)} maxLength={48} placeholder={`z. B. Sunrise Run am ${place.name}`}
          className="glass mt-1.5 h-[50px] w-full rounded-[18px] px-4 text-[16px] text-white outline-none" />
        <p className="mb-1.5 mt-4 text-[12.5px] font-medium text-[#9CA3AF]">Sportart</p>
        <div className="flex flex-wrap gap-2">
          {SPORT_KEYS.map((k) => <Chip key={k} active={f.sport === k} icon={SPORTS[k].icon} onClick={() => set('sport')(k)}>{SPORTS[k].label}</Chip>)}
        </div>
        <p className="mb-1.5 mt-4 text-[12.5px] font-medium text-[#9CA3AF]">Datum</p>
        <div className="noscroll -mx-5 flex gap-2 overflow-x-auto px-5">
          {Array.from({ length: 8 }, (_, i) => <Chip key={i} active={f.day === i} onClick={() => set('day')(i)}>{dayLabel(i)}</Chip>)}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <label className="glass flex h-[56px] items-center gap-2.5 rounded-[18px] px-3.5">
            <Clock size={16} className="shrink-0 text-[#9CA3AF]" />
            <span className="flex flex-col leading-tight"><span className="text-[11px] text-[#9CA3AF]">Uhrzeit</span>
              <input type="time" value={f.time} onChange={(e) => set('time')(e.target.value)} className="w-full bg-transparent text-[16px] font-medium text-white outline-none [color-scheme:dark]" /></span>
          </label>
          <div className="glass flex h-[56px] items-center justify-between rounded-[18px] pl-3.5 pr-1.5">
            <span className="flex flex-col leading-tight"><span className="text-[11px] text-[#9CA3AF]">Plätze</span><span className="tab text-[16px] font-medium text-white">{f.max}</span></span>
            <span className="flex gap-1">
              <IconBtn label="Weniger Plätze" size={32} onClick={() => set('max')(clamp(f.max - 1, 2, 60))}><Minus size={14} /></IconBtn>
              <IconBtn label="Mehr Plätze" size={32} onClick={() => set('max')(clamp(f.max + 1, 2, 60))}><Plus size={14} /></IconBtn>
            </span>
          </div>
        </div>
        <p className="mb-1.5 mt-4 text-[12.5px] font-medium text-[#9CA3AF]">Level</p>
        <Segmented value={f.level} onChange={set('level')} options={['Locker', 'Mittel', 'Ambitioniert'].map((v) => ({ value: v, label: v }))} />
        {(hasPace || f.sport === 'Cycling') && (
          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12.5px] font-medium text-[#9CA3AF]">{hasPace ? 'Ziel-Pace' : 'Ø-Tempo'}</p>
              <p className="tab text-[15px] font-semibold text-white">{hasPace ? `${paceStr(f.pace)} /km` : `${f.speed} km/h`}</p>
            </div>
            {hasPace
              ? <input type="range" min="240" max="450" step="5" value={f.pace} onChange={(e) => set('pace')(+e.target.value)} aria-label="Ziel-Pace" style={{ '--p': `${((f.pace - 240) / 210) * 100}%` }} />
              : <input type="range" min="20" max="38" step="1" value={f.speed} onChange={(e) => set('speed')(+e.target.value)} aria-label="Durchschnittstempo" style={{ '--p': `${((f.speed - 20) / 18) * 100}%` }} />}
            <div className="flex justify-between text-[11px] text-[#6B7280]">{hasPace ? <><span>4:00 schnell</span><span>7:30 locker</span></> : <><span>20 km/h</span><span>38 km/h</span></>}</div>
          </div>
        )}
        <Press type="submit" className="ice mt-6 flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold">
          <Sparkles size={17} /> Event starten
        </Press>
      </form>
    </Sheet>
  );
}

function DiscoverList({ events, filter, setFilter, joined, toggleJoin, onOpenEvent }) {
  const [q, setQ] = useState('');
  const match = (s) => s.toLowerCase().includes(q.trim().toLowerCase());
  const list = events.filter((e) => (filter === 'Alle' || e.sport === filter) && (!q || match(e.title) || match(e.place) || match(e.community)))
    .sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || a.day - b.day || a.time.localeCompare(b.time));
  const mine = list.filter((e) => e.joined || e.host);
  const rest = list.filter((e) => !(e.joined || e.host));
  const comms = COMMUNITIES.filter((c) => (filter === 'Alle' || c.sport === filter) && (!q || match(c.name) || match(c.place)));
  const Row = ({ e }) => (
    <Press scale={0.98} onClick={() => onOpenEvent(e)} className="glass rim flex w-full items-center gap-3 rounded-[22px] p-2.5 pr-3.5 text-left">
      <span className="relative h-[62px] w-[62px] shrink-0 overflow-hidden rounded-[16px] bg-[#1d2026]"><Photo id={e.img} className="absolute inset-0 h-full w-full" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">{e.isNew && <span className="ice rounded-full px-1.5 text-[10px] font-bold">NEU</span>}<span className="truncate text-[15px] font-semibold text-white">{e.title}</span></span>
        <span className="block truncate text-[12.5px] text-[#C9CDD3]">{dayLabel(e.day)} · {e.time} · {e.place}</span>
        <span className="block truncate text-[12px] text-[#9CA3AF]">{e.pace} · {e.going} dabei{e.joined && !e.host ? ' · du auch' : ''}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1"><span className="tab text-[12px] text-[#9CA3AF]">{de(distKm(e.x, e.y))} km</span><ChevronRight size={16} className="text-[#6B7280]" /></span>
    </Press>
  );
  return (
    <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain px-4" style={{ paddingTop: 'calc(var(--top) + 62px)', paddingBottom: 'calc(var(--bot) + 110px)' }}>
      <label className="glass mt-1 flex h-[44px] items-center gap-2.5 rounded-[16px] px-3.5">
        <Search size={16} className="text-[#9CA3AF]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Events, Orte, Communities" aria-label="Suchen" className="h-full flex-1 bg-transparent text-[16px] text-white outline-none" />
        {q && <button type="button" onClick={() => setQ('')} aria-label="Suche leeren"><X size={15} className="text-[#9CA3AF]" /></button>}
      </label>
      <div className="noscroll -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
        {['Alle', ...SPORT_KEYS].map((k) => <Chip key={k} active={filter === k} icon={k === 'Alle' ? null : SPORTS[k].icon} onClick={() => setFilter(k)}>{k === 'Alle' ? 'Alle' : SPORTS[k].label}</Chip>)}
      </div>
      {mine.length > 0 && <><p className="mb-2.5 mt-6 text-[17px] font-semibold text-white">Deine Events</p><div className="flex flex-col gap-2.5">{mine.map((e) => <Row key={e.id} e={e} />)}</div></>}
      <p className="mb-2.5 mt-6 text-[17px] font-semibold text-white">Diese Woche in deiner Nähe</p>
      <div className="flex flex-col gap-2.5">
        {rest.map((e) => <Row key={e.id} e={e} />)}
        {!rest.length && <p className="glass rounded-[20px] px-4 py-5 text-center text-[14px] text-[#9CA3AF]">Keine weiteren Events für diesen Filter. Tippe auf der Karte, um selbst eins zu starten.</p>}
      </div>
      <p className="mb-2.5 mt-7 text-[17px] font-semibold text-white">Communities</p>
      <div className="flex flex-col gap-3">
        {comms.map((c) => <CommunityCard key={c.id} c={c} wide={false} joined={joined.has(c.id)} onToggle={() => toggleJoin(c)} />)}
        {!comms.length && <p className="glass rounded-[20px] px-4 py-5 text-center text-[14px] text-[#9CA3AF]">Keine Community gefunden.</p>}
      </div>
    </div>
  );
}

function CommunityTab({ events, setEvents, joined, toggleJoin, view, setView, focusEvent, clearFocus, notify, onHosted }) {
  const [filter, setFilter] = useState('Alle');
  const [selId, setSelId] = useState(null);
  const [draft, setDraft] = useState(null);
  const api = useRef(null);
  const sel = events.find((e) => e.id === selId) || null;

  const openEvent = useCallback((ev, fromList) => {
    setDraft(null); setSelId(ev.id); AudioFX.tick();
    if (fromList) setView('map');
    setTimeout(() => api.current && api.current.focus(ev.x, ev.y, Math.max(api.current.getK(), 1.05), 0.27), fromList ? 120 : 0);
  }, [setView]);
  useEffect(() => {
    if (!focusEvent) return;
    const ev = events.find((e) => e.id === focusEvent); clearFocus();
    if (ev) openEvent(ev, true);
  }, [focusEvent]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTap = (p) => {
    if (selId) { setSelId(null); return; }
    setDraft(p); AudioFX.tick();
    api.current && api.current.focus(p.x, p.y, null, 0.32);
  };
  const create = (ev) => {
    setDraft(null); setEvents((list) => [...list, ev]);
    AudioFX.tick('confirm'); notify(`„${ev.title}“ ist jetzt live`, Sparkles); onHosted();
    setTimeout(() => setEvents((list) => list.map((e) => (e.id === ev.id ? { ...e, isNew: false, fresh: true } : e))), 6000);
  };
  const toggle = (ev) => {
    setEvents((list) => list.map((e) => (e.id === ev.id ? { ...e, joined: !e.joined, going: e.going + (e.joined ? -1 : 1), people: e.joined ? e.people.filter((p) => p !== 'me') : ['me', ...e.people] } : e)));
    if (!ev.joined) { AudioFX.tick('confirm'); notify(`Du bist dabei: ${ev.title}`, Check); }
  };
  const remove = (ev) => { setSelId(null); setEvents((list) => list.filter((e) => e.id !== ev.id)); notify('Event abgesagt', X); };

  return (
    <>
      {view === 'map' ? (
        <>
          <MapView events={events} filter={filter} selectedId={selId} draft={draft} onSelect={(ev) => openEvent(ev)} onTap={onTap} apiRef={api} />
          <div className="absolute right-3.5 z-20 flex flex-col gap-2" style={{ top: 'calc(var(--top) + 104px)' }}>
            <div className="glass-dark rim flex flex-col overflow-hidden rounded-[18px]">
              <Press scale={0.9} onClick={() => api.current && api.current.zoom(1.45)} aria-label="Hineinzoomen" className="flex h-[44px] w-[44px] items-center justify-center text-white"><Plus size={18} /></Press>
              <span className="mx-2.5 h-px bg-white/10" />
              <Press scale={0.9} onClick={() => api.current && api.current.zoom(1 / 1.45)} aria-label="Herauszoomen" className="flex h-[44px] w-[44px] items-center justify-center text-white"><Minus size={18} /></Press>
            </div>
            <Press scale={0.9} onClick={() => api.current && api.current.recenter()} aria-label="Auf meinen Standort zentrieren" className="glass-dark rim flex h-[44px] w-[44px] items-center justify-center rounded-[16px] text-white"><LocateFixed size={18} /></Press>
          </div>
          <AnimatePresence>
            {!draft && !sel && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} transition={{ delay: 0.3 }}
                className="pointer-events-none absolute inset-x-0 z-20 flex justify-center" style={{ bottom: 'calc(var(--bot) + 92px)' }}>
                <span className="glass-dark rim flex items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-medium text-white"><Plus size={14} /> Tippe auf die Karte, um ein Event zu starten</span>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      ) : (
        <DiscoverList events={events} filter={filter} setFilter={setFilter} joined={joined} toggleJoin={toggleJoin} onOpenEvent={(e) => openEvent(e, true)} />
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20" style={{ height: 'calc(var(--top) + 100px)', background: view === 'list' ? 'linear-gradient(#0D0E11 55%, rgba(13,14,17,0))' : 'linear-gradient(rgba(13,14,17,.85), rgba(13,14,17,0))' }} />
      <div className="absolute inset-x-0 top-0 z-30 px-4" style={{ paddingTop: 'calc(var(--top) + 6px)' }}>
        <Segmented value={view} onChange={(v) => { setSelId(null); setDraft(null); setView(v); }} options={[{ value: 'map', label: 'Karte', icon: MapIcon }, { value: 'list', label: 'Entdecken', icon: List }]} />
        {view === 'map' && (
          <div className="noscroll -mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4">
            {['Alle', ...SPORT_KEYS].map((k) => <Chip key={k} active={filter === k} icon={k === 'Alle' ? null : SPORTS[k].icon} onClick={() => setFilter(k)}>{k === 'Alle' ? 'Alle' : SPORTS[k].label}</Chip>)}
          </div>
        )}
      </div>
      <EventSheet ev={sel} onClose={() => setSelId(null)} onToggle={toggle} onDelete={remove} />
      <CreateEventSheet draft={draft} onCancel={() => setDraft(null)} onCreate={create} />
    </>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   13 · TAB 3 — MATCHES (kuratiert wie ein privater Athleten-Club)
   ──────────────────────────────────────────────────────────────────────────── */
function LikeButton({ onClick, label }) {
  return (
    <Press scale={0.86} onClick={onClick} aria-label={label} title={label}
      className="glass-dark rim absolute bottom-3.5 right-3.5 z-[2] flex h-[46px] w-[46px] items-center justify-center rounded-full text-white">
      <Heart size={19} strokeWidth={2} />
    </Press>
  );
}

function PromptCard({ p, onLike }) {
  return (
    <div className="glass rim relative rounded-[28px] px-5 pb-6 pt-5">
      <p className="pr-12 text-[13.5px] font-medium text-[#9CA3AF]">{p.q}</p>
      <p className="serif mt-2 pr-10 text-[29px] leading-[1.08] text-white">{p.a}</p>
      <LikeButton onClick={onLike} label="Diesen Prompt kommentieren" />
    </div>
  );
}

function PhotoBlock({ id, onLike, children, tall = false, pos = '50% 30%' }) {
  return (
    <div className={`relative overflow-hidden rounded-[30px] bg-[#16181D] ${tall ? 'aspect-[4/5]' : 'aspect-[5/6]'}`}>
      <Photo id={id} className="absolute inset-0 h-full w-full" style={{ objectPosition: pos }} />
      <div className="pointer-events-none absolute inset-0 rounded-[30px] shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]" />
      {children}
      <LikeButton onClick={onLike} label="Dieses Foto kommentieren" />
    </div>
  );
}

function ProfileFlow({ profile, me, mode, onLike }) {
  const prompts = profile.prompts.filter((p) => mode === 'dating' || !p.dating);
  const shared = profile.tags.filter((t) => me.tags.includes(t));
  const blocks = [];
  blocks.push(
    <PhotoBlock key="h" id={profile.photos[0]} tall onLike={() => onLike({ kind: 'photo', id: profile.photos[0] })}>
      <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(13,14,17,0) 45%,rgba(13,14,17,.85) 100%)' }} />
      <div className="glass-dark rim absolute bottom-3.5 left-3.5 right-[70px] rounded-[22px] px-3.5 py-3">
        <div className="flex items-center gap-1.5">
          <span className="text-[24px] font-semibold leading-none tracking-[-0.02em] text-white">{profile.name}, {profile.age}</span>
          <BadgeCheck size={18} className="text-white" aria-label="Garmin-verifiziert" />
        </div>
        <p className="mt-1 text-[13px] text-[#C9CDD3]">{profile.sport} · {profile.area}, {profile.km} km</p>
        <p className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-white"><Activity size={12} className="shrink-0" /><span className="truncate">{sharedLine(me, profile)}</span></p>
      </div>
    </PhotoBlock>,
  );
  if (prompts[0]) blocks.push(<PromptCard key="p0" p={prompts[0]} onLike={() => onLike({ kind: 'prompt', p: prompts[0] })} />);
  blocks.push(
    <div key="st" className="glass rim rounded-[26px] px-4 py-3.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[12px] font-medium text-[#C9CDD3]"><ShieldCheck size={13} /> Garmin-verifizierte Daten</span>
        <span className="text-[11.5px] text-[#6B7280]">letzte 4 Wochen</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {profile.stats.map(([l, v]) => (
          <div key={l}><span className="block text-[11px] text-[#9CA3AF]">{l}</span><span className="tab block text-[14px] font-semibold leading-tight text-white">{v}</span></div>
        ))}
      </div>
    </div>,
  );
  blocks.push(<PhotoBlock key="ph1" id={profile.photos[1]} onLike={() => onLike({ kind: 'photo', id: profile.photos[1] })} />);
  if (prompts[1]) blocks.push(<PromptCard key="p1" p={prompts[1]} onLike={() => onLike({ kind: 'prompt', p: prompts[1] })} />);
  blocks.push(
    <div key="b" className="flex flex-wrap gap-2 px-1">
      {profile.basics.map(([I, t]) => <span key={t} className="glass flex h-[34px] items-center gap-1.5 rounded-full px-3 text-[13px] text-[#E5E7EB]"><I size={14} /> {t}</span>)}
      {profile.tags.map((t) => (
        <span key={t} className={`flex h-[34px] items-center gap-1.5 rounded-full px-3 text-[13px] ${shared.includes(t) ? 'ice font-medium' : 'glass text-[#C9CDD3]'}`}>{shared.includes(t) && <Sparkles size={12} />}{t}</span>
      ))}
    </div>,
  );
  blocks.push(<PhotoBlock key="ph2" id={profile.photos[2]} onLike={() => onLike({ kind: 'photo', id: profile.photos[2] })} />);
  if (prompts[2]) blocks.push(<PromptCard key="p2" p={prompts[2]} onLike={() => onLike({ kind: 'prompt', p: prompts[2] })} />);
  return (
    <div className="flex flex-col gap-3.5">
      {blocks.map((b, i) => (
        <motion.div key={i} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.7, ease, delay: i < 2 ? i * 0.08 : 0 }}>{b}</motion.div>
      ))}
    </div>
  );
}

function MessageModal({ ctx, onClose, onSend, mode }) {
  const [text, setText] = useState('');
  const last = useRef(ctx); if (ctx) last.current = ctx; const c = ctx || last.current;
  useEffect(() => { if (ctx) setText(''); }, [ctx]);
  const layer = React.useContext(LayerCtx);
  const isMatch = c && c.kind === 'match';
  const quick = c && c.kind === 'prompt' ? ['Erzähl mir mehr!', 'Klingt nach meinem Sonntag.', 'Wann ist der nächste Lauf?'] : ['Wo ist das?', 'Starkes Bild!', 'Lust auf eine Session?'];
  const content = (
    <AnimatePresence>
      {ctx && (
        <motion.div key="mm" className="pointer-events-auto absolute inset-0 flex items-end justify-center p-3" style={{ paddingBottom: 'calc(var(--bot) + 12px)' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[6px]" onClick={onClose} />
          <motion.form role="dialog" aria-modal="true" onSubmit={(e) => { e.preventDefault(); onSend(text.trim()); }}
            className="glass-dark rim relative w-full rounded-[32px] p-4"
            initial={{ y: 60, scale: 0.96 }} animate={{ y: 0, scale: 1 }} exit={{ y: 40, scale: 0.97, opacity: 0 }} transition={{ type: 'spring', damping: 28, stiffness: 320 }}>
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="flex items-center gap-2 text-[15px] font-semibold text-white"><Avatar id={c.profile.photos[0]} size={28} /> {isMatch ? `Nachricht an ${c.profile.name}` : `${mode === 'dating' ? 'Like' : 'Anfrage'} an ${c.profile.name}`}</span>
              <IconBtn label="Schließen" onClick={onClose} size={32}><X size={15} /></IconBtn>
            </div>
            {c.kind === 'prompt' && (
              <div className="rounded-[22px] bg-white/[0.05] px-4 py-3.5">
                <p className="text-[12px] text-[#9CA3AF]">{c.p.q}</p>
                <p className="serif mt-1 text-[22px] leading-[1.1] text-white">{c.p.a}</p>
              </div>
            )}
            {c.kind === 'photo' && (
              <div className="relative h-[150px] overflow-hidden rounded-[22px] bg-[#16181D]"><Photo id={c.id} className="absolute inset-0 h-full w-full" style={{ objectPosition: '50% 30%' }} /></div>
            )}
            {isMatch && <p className="serif px-1 text-[22px] leading-[1.15] text-white">Ihr habt den gleichen Rhythmus. Schlag eine erste Session vor.</p>}
            <div className="noscroll -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
              {quick.map((q) => <Chip key={q} onClick={() => setText(q)}>{q}</Chip>)}
            </div>
            <div className="glass mt-3 flex items-end gap-2 rounded-[22px] p-1.5 pl-4">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={300} aria-label="Nachricht"
                placeholder={c.kind === 'prompt' ? 'Nachricht zu diesem Prompt senden …' : c.kind === 'photo' ? 'Schreib etwas zu diesem Foto …' : 'Erste Nachricht schreiben …'}
                className="max-h-[96px] min-h-[44px] flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-snug text-white outline-none" />
              <Press type="submit" scale={0.9} aria-label="Senden" disabled={isMatch && !text.trim()} className={`flex h-[44px] shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold ${isMatch && !text.trim() ? 'bg-white/10 text-[#6B7280]' : 'ice'}`}>
                {text.trim() ? <><Send size={15} /> Senden</> : <><Heart size={15} /> {mode === 'dating' ? 'Nur Like' : 'Anfragen'}</>}
              </Press>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
  return layer ? createPortal(content, layer) : content;
}

function MatchOverlay({ profile, me, onMessage, onClose }) {
  const layer = React.useContext(LayerCtx);
  const last = useRef(profile); if (profile) last.current = profile; const p = profile || last.current;
  const content = (
    <AnimatePresence>
      {profile && (
        <motion.div key="mo" className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center overflow-hidden bg-black/80 px-8 text-center backdrop-blur-[18px]"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div aria-hidden className="absolute left-1/2 top-[38%] -ml-[90px] -mt-[90px] h-[180px] w-[180px] rounded-full border border-white/40" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 4, opacity: [0, 0.8, 0] }} transition={{ duration: 1.8, ease }} />
          <div className="relative flex items-center">
            <motion.span initial={{ x: -70, opacity: 0, rotate: -8 }} animate={{ x: 10, opacity: 1, rotate: -6 }} transition={{ ...spring, delay: 0.1 }} className="rounded-full p-[2px]" style={{ background: 'linear-gradient(140deg,#fff,#6B7280)' }}><Avatar id={me.photo} size={110} /></motion.span>
            <motion.span initial={{ x: 70, opacity: 0, rotate: 8 }} animate={{ x: -10, opacity: 1, rotate: 6 }} transition={{ ...spring, delay: 0.1 }} className="rounded-full p-[2px]" style={{ background: 'linear-gradient(140deg,#fff,#6B7280)' }}><Avatar id={p.photos[0]} size={110} /></motion.span>
            <motion.span className="glass-dark rim absolute left-1/2 top-1/2 -ml-[30px] -mt-[30px] flex h-[60px] w-[60px] items-center justify-center rounded-full" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 0.45 }}>
              <Emblem size={48} draw delay={0.5} ring={false} />
            </motion.span>
          </div>
          <motion.h3 className="serif mt-8 text-[44px] leading-none text-white" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8, ease }}>Gleicher Rhythmus.</motion.h3>
          <motion.p className="mt-3 text-[15px] leading-relaxed text-[#C9CDD3]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75 }}>
            Du und {p.name} habt euch gegenseitig ausgewählt. {sharedLine(me, p)}.
          </motion.p>
          <motion.div className="mt-8 flex w-full flex-col gap-2.5" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}>
            <Press onClick={onMessage} className="ice flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold"><Send size={17} /> Nachricht schreiben</Press>
            <Press onClick={onClose} className="glass flex h-[50px] w-full items-center justify-center rounded-full text-[15px] font-medium text-white">Weiter entdecken</Press>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  return layer ? createPortal(content, layer) : content;
}

function MatchesTab({ me, mode, focusId, clearFocus, connections, setConnections, notify }) {
  const list = useMemo(() => PROFILES.filter((p) => p.modes.includes(mode)), [mode]);
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState('skip');
  const [msg, setMsg] = useState(null);
  const [match, setMatch] = useState(null);
  const [burst, setBurst] = useState(0);
  const scroller = useRef(null);
  useEffect(() => { setIdx(0); }, [mode]);
  useEffect(() => {
    if (!focusId) return;
    const i = list.findIndex((p) => p.id === focusId); if (i >= 0) setIdx(i); clearFocus();
  }, [focusId]); // eslint-disable-line react-hooks/exhaustive-deps
  const profile = list[idx];
  const next = (d) => { setDir(d); setIdx((i) => i + 1); requestAnimationFrame(() => scroller.current && scroller.current.scrollTo({ top: 0, behavior: 'smooth' })); };
  const connect = (p, note) => {
    setConnections((cs) => [...cs.filter((c) => c.id !== p.id), { id: p.id, name: p.name, photo: p.photos[0], status: p.likesYou ? 'match' : 'like' }]);
    setBurst((b) => b + 1);
    if (p.likesYou) { setTimeout(() => { AudioFX.match(); setMatch(p); }, 380); }
    else { AudioFX.tick('confirm'); notify(note ? `Nachricht an ${p.name} gesendet` : `${mode === 'dating' ? 'Like' : 'Anfrage'} an ${p.name} gesendet`, mode === 'dating' ? Heart : Send); }
    next('like');
  };
  const skip = () => { AudioFX.tick(); next('skip'); };
  const dating = mode === 'dating';
  return (
    <>
      <div ref={scroller} className="noscroll absolute inset-0 overflow-y-auto overscroll-contain px-4" style={{ paddingTop: 'calc(var(--top) + 6px)', paddingBottom: 'calc(var(--bot) + 190px)' }}>
        <div className="flex items-end justify-between px-1">
          <div>
            <p className="text-[14px] font-medium text-[#9CA3AF]">{dating ? 'Sport & Dating' : 'Nur Sport-Community'}</p>
            <h1 className="text-[34px] font-bold leading-[1.05] tracking-[-0.035em] text-white">{dating ? 'Matches' : 'Trainingspartner'}</h1>
          </div>
          <span className="tab pb-1 text-[13px] text-[#9CA3AF]">{Math.min(idx + 1, list.length)} von {list.length} heute</span>
        </div>
        {connections.length > 0 && (
          <div className="noscroll -mx-4 mt-4 flex items-center gap-3 overflow-x-auto px-5">
            {connections.map((c) => {
              const p = PROFILES.find((x) => x.id === c.id);
              return (
                <Press key={c.id} scale={0.9} onClick={() => setMsg({ kind: c.status === 'match' ? 'match' : 'photo', id: c.photo, profile: p })} className="flex shrink-0 flex-col items-center gap-1">
                  <span className={`rounded-full p-[2px] ${c.status === 'match' ? 'bg-white shadow-[0_0_14px_rgba(255,255,255,.5)]' : 'bg-white/20'}`}><Avatar id={c.photo} size={48} className="ring-2 ring-[#0D0E11]" /></span>
                  <span className="text-[11px] text-[#C9CDD3]">{c.status === 'match' ? 'Match' : dating ? 'Like' : 'Anfrage'}</span>
                </Press>
              );
            })}
          </div>
        )}
        <div className="mt-4">
          <AnimatePresence mode="wait" custom={dir}>
            {profile ? (
              <motion.div key={profile.id} custom={dir}
                variants={{ enter: { opacity: 0, y: 40, scale: 0.98 }, center: { opacity: 1, y: 0, scale: 1 }, exit: (d) => (d === 'like' ? { opacity: 0, y: -50, scale: 1.02 } : { opacity: 0, x: -80, rotate: -2 }) }}
                initial="enter" animate="center" exit="exit" transition={{ duration: 0.5, ease }}>
                <ProfileFlow profile={profile} me={me} mode={mode} onLike={(c) => setMsg({ ...c, profile })} />
              </motion.div>
            ) : (
              <motion.div key="empty" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }} className="glass rim mt-6 flex flex-col items-center rounded-[32px] px-6 py-10 text-center">
                <Emblem size={72} draw />
                <p className="serif mt-5 text-[34px] leading-[1.05] text-white">Für heute bist du durch.</p>
                <p className="mt-3 text-[14.5px] leading-relaxed text-[#9CA3AF]">Morgen um 7:00 kuratieren wir neue Profile – passend zu deiner Pace, deinen Zielen und deinem Rhythmus.</p>
                <Press onClick={() => { setDir('skip'); setIdx(0); }} className="glass mt-6 flex h-[48px] items-center gap-2 rounded-full px-5 text-[14.5px] font-medium text-white"><RotateCcw size={15} /> Profile erneut ansehen</Press>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <AnimatePresence>
        {burst > 0 && (
          <motion.div key={burst} className="pointer-events-none absolute inset-0 z-[55] flex items-center justify-center" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.9, delay: 0.25 }}>
            <motion.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: [0.3, 1.25, 1.1], opacity: [0, 1, 1] }} transition={{ duration: 0.5, ease }}
              className="glass-dark rim flex h-[110px] w-[110px] items-center justify-center rounded-full"><Heart size={46} className="fill-white text-white" /></motion.span>
          </motion.div>
        )}
      </AnimatePresence>
      {profile && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[49]" style={{ height: 'calc(var(--bot) + 200px)', background: 'linear-gradient(rgba(13,14,17,0), rgba(13,14,17,.82) 45%, #0D0E11)' }} />}
      {profile && (
        <div className="pointer-events-none absolute inset-x-0 z-[50] flex items-center justify-between px-6" style={{ bottom: 'calc(var(--bot) + 92px)' }}>
          <Press scale={0.88} onClick={skip} aria-label="Überspringen" className="glass-dark rim pointer-events-auto flex h-[60px] w-[60px] items-center justify-center rounded-full text-white"><X size={24} strokeWidth={2} /></Press>
          <Press scale={0.94} onClick={() => connect(profile)} className="ice pointer-events-auto flex h-[60px] items-center gap-2 rounded-full px-7 text-[15px] font-semibold tracking-[0.08em]">
            {dating ? <>CONNECT <Heart size={17} strokeWidth={2.2} /></> : <>TRAINIEREN <Dumbbell size={17} strokeWidth={2.2} /></>}
          </Press>
        </div>
      )}
      <MessageModal ctx={msg} mode={mode} onClose={() => setMsg(null)} onSend={(text) => {
        const c = msg; setMsg(null);
        if (c.kind === 'match' || connections.find((x) => x.id === c.profile.id)) { AudioFX.tick('confirm'); notify(`Nachricht an ${c.profile.name} gesendet`, Send); return; }
        connect(c.profile, text);
      }} />
      <MatchOverlay profile={match} me={me} onClose={() => setMatch(null)} onMessage={() => { const p = match; setMatch(null); setTimeout(() => setMsg({ kind: 'match', id: p.photos[0], profile: p }), 250); }} />
    </>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   14 · TAB 4 — PROFIL & STATISTIK (Dual-Hub)
   ──────────────────────────────────────────────────────────────────────────── */
const KPIS = [
  { label: 'Wochen-km', val: '42,6', unit: 'km', delta: '+8 % zur Vorwoche', icon: Route },
  { label: 'Trainingszeit', val: '5:12', unit: 'h', delta: '+14 min', icon: Timer },
  { label: 'Ø-Pace', val: '5:24', unit: '/km', delta: '6 s schneller', icon: Activity },
  { label: 'Ø-Cadence', val: '172', unit: 'spm', delta: '+2 spm', icon: Footprints },
];
const ZONE_RAMP = ['#FFFFFF', '#DADDE2', '#B5BAC2', '#8E949E', '#656B75'];

function PerformanceChart() {
  const [range, setRange] = useState('week');
  const [sel, setSel] = useState(null);
  const ref = useRef(null); const w = useWidth(ref);
  const data = range === 'week' ? WEEK_KM : MONTH_KM;
  const n = data.length, h = 172, padT = 26, padB = 22;
  const total = data.reduce((a, b) => a + b, 0), active = data.filter((v) => v > 0).length, avg = total / n;
  const max = Math.max(...data) * 1.1;
  const gap = range === 'week' ? 12 : 3, bw = w ? (w - gap * (n - 1)) / n : 0;
  const yOf = (v) => padT + (1 - v / max) * (h - padT - padB);
  const base = h - padB;
  useEffect(() => setSel(null), [range]);
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect(); const s = r.width / w; const x = (e.clientX - r.left) / s;
    setSel(clamp(Math.floor(x / (bw + gap)), 0, n - 1));
  };
  const label = (i) => { const d = addDays(i - (n - 1)); return range === 'week' ? WD[d.getDay()] : `${d.getDate()}.`; };
  return (
    <section className="glass rim mt-3 rounded-[28px] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-semibold text-white">Leistung</p>
          <p className="text-[12px] text-[#9CA3AF]">Distanz pro Tag · {range === 'week' ? 'letzte 7 Tage' : 'letzte 30 Tage'}</p>
        </div>
        <Segmented small value={range} onChange={setRange} options={[{ value: 'week', label: 'Woche' }, { value: 'month', label: 'Monat' }]} className="w-[140px] shrink-0" />
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="tab text-[28px] font-semibold tracking-[-0.02em] text-white">{de(total)}</span>
        <span className="text-[14px] text-[#9CA3AF]">km · {active} Einheiten</span>
      </div>
      <div ref={ref} className="relative mt-1 w-full" style={{ height: h }}>
        {w > 0 && (
          <svg width={w} height={h} className="absolute inset-0 touch-none" onPointerDown={pick} onPointerMove={(e) => e.buttons && pick(e)} role="img" aria-label={`Balkendiagramm Distanz pro Tag, insgesamt ${de(total)} Kilometer`}>
            <line x1="0" x2={w} y1={base + 0.5} y2={base + 0.5} stroke="#fff" strokeOpacity=".12" />
            <line x1="0" x2={w} y1={yOf(avg)} y2={yOf(avg)} stroke="#E5E7EB" strokeOpacity=".45" strokeDasharray="3 4" />
            <text x={w} y={yOf(avg) - 6} textAnchor="end" fontSize="10.5" fill="#9CA3AF">Ø {de(avg)} km</text>
            {data.map((v, i) => {
              const x = i * (bw + gap); const y = v > 0 ? yOf(v) : base - 2; const bh = base - y; const on = sel === i; const today = i === n - 1;
              const fill = on || (sel == null && today) ? '#FFFFFF' : v > 0 ? '#AEB4BE' : '#3A3E46';
              return (
                <g key={`${range}-${i}`}>
                  <motion.rect x={x} width={bw} rx={Math.min(4, bw / 2)} fill={fill} fillOpacity={sel != null && !on ? 0.45 : 1}
                    initial={{ y: base, height: 0 }} animate={{ y, height: bh }} transition={{ duration: 0.8, ease, delay: i * (range === 'week' ? 0.05 : 0.012) }} />
                  {v > 0 && <rect x={x} y={base - Math.min(4, bh)} width={bw} height={Math.min(4, bh)} fill={fill} fillOpacity={sel != null && !on ? 0.45 : 1} />}
                  {(range === 'week' || (n - 1 - i) % 7 === 0) && (
                    <text x={x + bw / 2} y={h - 5} textAnchor="middle" fontSize="10.5" fill={today ? '#fff' : '#6B7280'} fontWeight={today ? 600 : 400}>{label(i)}</text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {sel != null && w > 0 && (
          <div className="glass-dark pointer-events-none absolute rounded-xl px-2.5 py-1 text-center text-[12px] font-semibold text-white"
            style={{ left: clamp(sel * (bw + gap) + bw / 2 - 46, 0, w - 92), top: Math.max(0, yOf(data[sel]) - 34), width: 92 }}>
            <span className="tab">{data[sel] > 0 ? `${de(data[sel])} km` : 'Ruhetag'}</span>
          </div>
        )}
      </div>
    </section>
  );
}

function HRZones() {
  const total = HR_ZONES.reduce((a, z) => a + z.min, 0); const top = Math.max(...HR_ZONES.map((z) => z.min));
  const [sel, setSel] = useState(3);
  return (
    <section className="glass rim mt-3 rounded-[28px] p-4">
      <p className="text-[15px] font-semibold text-white">Herzfrequenz-Zonen</p>
      <p className="text-[12px] text-[#9CA3AF]">Letzte 7 Tage · {hm(total)} Training</p>
      <div className="mt-3 flex flex-col gap-1">
        {HR_ZONES.map((z, i) => {
          const pct = Math.round((z.min / total) * 100); const on = sel === i;
          return (
            <button key={z.z} type="button" onClick={() => setSel(i)} aria-pressed={on} className={`rounded-[16px] px-2.5 py-2 text-left transition-colors ${on ? 'bg-white/[0.07]' : ''}`}>
              <span className="flex items-baseline justify-between gap-2 text-[12.5px]">
                <span className="text-white"><span className="tab mr-2 font-semibold">{z.z}</span>{z.name}<span className="ml-1.5 text-[#6B7280]">{z.bpm} bpm</span></span>
                <span className="tab shrink-0 text-[#C9CDD3]">{hm(z.min)} · {pct} %</span>
              </span>
              <span className="mt-1.5 block h-[6px] overflow-hidden rounded-full bg-white/[0.06]">
                <motion.span className="block h-full rounded-full" style={{ background: ZONE_RAMP[i] }} initial={{ width: 0 }} whileInView={{ width: `${(z.min / top) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1, ease, delay: i * 0.06 }} />
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 px-2.5 text-[12.5px] leading-snug text-[#9CA3AF]">
        {['Maximale Belastung – kurze Sprints und Finishs.', 'Schwellentraining verschiebt deine Laktatgrenze nach oben.', 'Tempoläufe: zügig, aber kontrolliert.', 'Grundlage: 41 % deiner Zeit – genau richtig für Halbmarathon-Aufbau.', 'Regeneration: lockere Läufe und Mobility.'][sel]}
      </p>
    </section>
  );
}

function Badge3D({ b, unlocked }) {
  const [flip, setFlip] = useState(false);
  const I = b.icon;
  return (
    <button type="button" onClick={() => { if (unlocked) { AudioFX.tick(); setFlip((f) => !f); } }} className="flex flex-col items-center gap-2" style={{ perspective: 700 }}
      aria-label={unlocked ? `${b.title}: ${b.back}, ${b.when}` : `${b.title}: noch gesperrt`}>
      <motion.div className={`relative h-[86px] w-[86px] ${unlocked ? '' : 'medal-locked'}`} style={{ transformStyle: 'preserve-3d' }}
        animate={{ rotateY: flip ? 180 : 0 }} whileTap={{ scale: 0.94 }} transition={{ type: 'spring', stiffness: 180, damping: 18 }}>
        <div className="medal bfh absolute inset-0 rounded-full">
          <div className="medal-core absolute inset-[7px] flex items-center justify-center rounded-full">
            {unlocked ? <I size={28} strokeWidth={1.7} className="text-white drop-shadow-[0_2px_6px_rgba(0,0,0,.6)]" /> : <Lock size={22} className="text-white/70" />}
          </div>
          <span className="absolute left-[12px] top-[9px] h-[20px] w-[42px] -rotate-[28deg] rounded-full bg-white/40 blur-[7px]" />
        </div>
        <div className="medal-back bfh absolute inset-0 flex flex-col items-center justify-center rounded-full px-2.5 text-center" style={{ transform: 'rotateY(180deg)' }}>
          <span className="text-[10.5px] font-semibold leading-tight text-white">{b.back}</span>
          <span className="mt-1 text-[9.5px] text-[#9CA3AF]">{b.when}</span>
        </div>
      </motion.div>
      <span className="text-center text-[12px] font-medium leading-tight text-[#E5E7EB]">{b.title}</span>
      {!unlocked && <span className="-mt-1.5 text-[10.5px] text-[#6B7280]">Erstelle ein Event</span>}
    </button>
  );
}

function StatsView({ hostBadge }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, ease }} className="px-4">
      <div className="mt-4 grid grid-cols-2 gap-3">
        {KPIS.map((k) => (
          <div key={k.label} className="glass rim rounded-[24px] p-3.5">
            <span className="flex items-center gap-1.5 text-[12px] text-[#9CA3AF]"><k.icon size={13} /> {k.label}</span>
            <span className="tab mt-1 block text-[27px] font-semibold leading-tight tracking-[-0.02em] text-white">{k.val}<span className="ml-1 text-[13px] font-medium text-[#9CA3AF]">{k.unit}</span></span>
            <span className="mt-0.5 flex items-center gap-1 text-[11.5px] text-[#C9CDD3]"><TrendingUp size={11} /> {k.delta}</span>
          </div>
        ))}
      </div>
      <PerformanceChart />
      <HRZones />
      <section className="glass rim mt-3 rounded-[28px] p-4">
        <p className="text-[15px] font-semibold text-white">Persönliche Rekorde</p>
        <div className="mt-2">
          {RECORDS.map((r, i) => (
            <div key={r.name} className={`flex items-center gap-3 py-2.5 ${i ? 'border-t border-white/[0.06]' : ''}`}>
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white/[0.07]"><r.icon size={16} className="text-[#E5E7EB]" /></span>
              <span className="flex-1"><span className="block text-[14.5px] font-medium text-white">{r.name}</span><span className="text-[12px] text-[#6B7280]">{r.when}</span></span>
              {r.fresh && <span className="ice rounded-full px-2 py-0.5 text-[10.5px] font-bold">NEU</span>}
              <span className="tab text-[17px] font-semibold text-white">{r.val}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="glass rim mt-3 rounded-[28px] p-4 pb-5">
        <p className="text-[15px] font-semibold text-white">Abgeschlossene Challenges</p>
        <p className="text-[12px] text-[#9CA3AF]">Tippe auf ein Abzeichen für Details.</p>
        <div className="mt-4 grid grid-cols-3 gap-x-2 gap-y-5">
          {BADGES.map((b) => <Badge3D key={b.id} b={b} unlocked={!b.host || hostBadge} />)}
        </div>
      </section>
    </motion.div>
  );
}

function PromptEditor({ value, onChange, idx }) {
  return (
    <div className="glass rim rounded-[22px] p-3">
      <div className="relative">
        <select value={value.q} onChange={(e) => onChange({ ...value, q: e.target.value })} aria-label={`Prompt ${idx + 1}`}
          className="h-[38px] w-full rounded-[12px] bg-white/[0.06] pl-3 pr-8 text-[13.5px] font-medium text-white outline-none">
          {PROMPT_QUESTIONS.map((p) => <option key={p.q} value={p.q} className="bg-[#16181D]">{p.q}{p.dating ? ' (Dating)' : ''}</option>)}
        </select>
        <ChevronRight size={15} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rotate-90 text-[#9CA3AF]" />
      </div>
      <textarea value={value.a} onChange={(e) => onChange({ ...value, a: e.target.value })} rows={2} maxLength={140} aria-label={`Antwort ${idx + 1}`}
        className="serif mt-2 w-full resize-none bg-transparent px-1 text-[21px] leading-[1.15] text-white outline-none" />
      <p className="tab text-right text-[11px] text-[#6B7280]">{value.a.length}/140</p>
    </div>
  );
}

/* Sichtbarkeits-Switch: zwei Modi, gleitende Glas-Auswahl */
function ModeSwitch({ mode, onChange }) {
  const opts = [
    { value: 'sport', icon: Users, title: 'Nur Sport-Community', sub: 'Events, Communities & Trainingspartner' },
    { value: 'dating', icon: Heart, title: 'Sport & Dating', sub: 'Zusätzlich kuratiert in Matches' },
  ];
  const i = Math.max(0, opts.findIndex((o) => o.value === mode));
  return (
    <div className="relative mt-3 grid grid-cols-2 rounded-[22px] bg-black/25 p-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]" role="radiogroup" aria-label="Sichtbarkeitsmodus">
      <motion.span aria-hidden className="absolute bottom-1 left-1 top-1 rounded-[18px] bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,.3),0_6px_18px_rgba(0,0,0,.45)]"
        style={{ width: 'calc((100% - 8px) / 2)' }} animate={{ x: `${i * 100}%` }} transition={spring} />
      {opts.map((o) => {
        const A = o.value === mode;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={A} onClick={() => { if (!A) onChange(o.value); }} className="relative z-[1] flex flex-col items-start gap-2 rounded-[18px] p-3 text-left">
            <span className="flex w-full items-center justify-between">
              <o.icon size={17} className={A ? 'text-white' : 'text-[#9CA3AF]'} />
              <span className={`flex h-[18px] w-[18px] items-center justify-center rounded-full transition-colors duration-300 ${A ? 'ice' : 'border border-white/25'}`}>{A && <Check size={11} strokeWidth={3} />}</span>
            </span>
            <span className={`text-[14px] font-semibold leading-tight transition-colors ${A ? 'text-white' : 'text-[#C9CDD3]'}`}>{o.title}</span>
            <span className="-mt-1 text-[11.5px] leading-snug text-[#9CA3AF]">{o.sub}</span>
          </button>
        );
      })}
    </div>
  );
}

function MyProfileView({ me, setMe, mode, setMode, notify }) {
  const [edit, setEdit] = useState(false);
  const [d, setD] = useState(me);
  useEffect(() => { if (edit) setD(me); }, [edit]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = me.prompts.filter((p) => mode === 'dating' || !isDatingQ(p.q));
  const save = () => { setMe(d); setEdit(false); AudioFX.tick('confirm'); notify('Profil aktualisiert', Check); };
  const toggleTag = (t) => setD((s) => ({ ...s, tags: s.tags.includes(t) ? s.tags.filter((x) => x !== t) : s.tags.length >= 6 ? s.tags : [...s.tags, t] }));
  const myTop = me.tags.slice(0, 2).map((t) => TAG_PHRASE[t] || t).join(' · ');
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, ease }} className="px-4">
      <section className="glass rim mt-4 rounded-[28px] p-4">
        <p className="text-[15px] font-semibold text-white">Sichtbarkeitsmodus</p>
        <p className="text-[12px] text-[#9CA3AF]">Bestimmt, wo andere dich sehen.</p>
        <ModeSwitch mode={mode} onChange={(v) => { AudioFX.tick('confirm'); setMode(v); notify(v === 'dating' ? 'Sport & Dating aktiv' : 'Nur Sport-Community aktiv', v === 'dating' ? Heart : Users); }} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={mode} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25 }}
            className="mt-3 flex gap-2 text-[13px] leading-snug text-[#C9CDD3]">
            {mode === 'dating' ? <Heart size={15} className="mt-0.5 shrink-0" /> : <Users size={15} className="mt-0.5 shrink-0" />}
            {mode === 'dating'
              ? 'Du erscheinst in Communities, bei Events und kuratiert im Matches-Bereich – inklusive deiner Dating-Prompts.'
              : 'Du erscheinst nur als Trainingspartner. Dating-Prompts sind ausgeblendet, Matches zeigt Trainingspartner.'}
          </motion.p>
        </AnimatePresence>
      </section>

      <p className="mb-2.5 mt-6 flex items-center gap-1.5 px-1 text-[13px] font-medium text-[#9CA3AF]"><Eye size={14} /> So sehen dich andere</p>
      <div className="relative h-[330px] overflow-hidden rounded-[30px] bg-[#16181D]">
        <Photo id={me.photo} className="absolute inset-0 h-full w-full" style={{ objectPosition: '50% 30%' }} />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(13,14,17,0) 40%,rgba(13,14,17,.85))' }} />
        <span className="glass absolute left-3.5 top-3.5 flex h-[28px] items-center gap-1.5 rounded-full px-3 text-[11.5px] font-medium text-white">{mode === 'dating' ? <><Heart size={12} /> Sport & Dating</> : <><Users size={12} /> Trainingspartner</>}</span>
        <div className="glass-dark rim absolute bottom-3.5 left-3.5 right-3.5 rounded-[22px] px-3.5 py-3">
          <span className="flex items-center gap-1.5 text-[22px] font-semibold leading-none text-white">{me.first}, {me.age} <BadgeCheck size={17} /></span>
          <p className="mt-1 text-[13px] text-[#C9CDD3]">{SPORTS[me.focus].label} · {me.hideLocation ? 'Berlin' : me.city}</p>
          <p className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-white"><Activity size={12} /> {myTop}</p>
        </div>
      </div>
      {shown[0] && (
        <div className="glass rim mt-3 rounded-[28px] px-5 py-5">
          <p className="text-[13.5px] font-medium text-[#9CA3AF]">{shown[0].q}</p>
          <p className="serif mt-2 text-[27px] leading-[1.08] text-white">{shown[0].a}</p>
        </div>
      )}

      <div className="mb-2.5 mt-7 flex items-center justify-between px-1">
        <p className="text-[17px] font-semibold text-white">Profil & Matching</p>
        {!edit && <Press scale={0.92} onClick={() => setEdit(true)} className="glass flex h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-white"><Pencil size={13} /> Bearbeiten</Press>}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {edit ? (
          <motion.div key="e" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }} className="flex flex-col gap-2.5">
            <p className="px-1 text-[12.5px] font-medium text-[#9CA3AF]">Deine Prompts</p>
            {d.prompts.map((p, i) => <PromptEditor key={i} idx={i} value={p} onChange={(v) => setD((s) => ({ ...s, prompts: s.prompts.map((x, j) => (j === i ? v : x)) }))} />)}
            <p className="mt-2 px-1 text-[12.5px] font-medium text-[#9CA3AF]">Sport-Fokus</p>
            <div className="flex flex-wrap gap-2">{SPORT_KEYS.map((k) => <Chip key={k} active={d.focus === k} icon={SPORTS[k].icon} onClick={() => setD((s) => ({ ...s, focus: k }))}>{SPORTS[k].label}</Chip>)}</div>
            <p className="mt-2 px-1 text-[12.5px] font-medium text-[#9CA3AF]">Interessen-Tags <span className="tab text-[#6B7280]">· {d.tags.length}/6 – gemeinsame Tags verbessern dein Matching</span></p>
            <div className="flex flex-wrap gap-2">{ALL_TAGS.map((t) => <Chip key={t} active={d.tags.includes(t)} onClick={() => toggleTag(t)}>{t}</Chip>)}</div>
            <label className="mt-2 px-1 text-[12.5px] font-medium text-[#9CA3AF]" htmlFor="goal">Nächstes Ziel</label>
            <input id="goal" value={d.goal} onChange={(e) => setD((s) => ({ ...s, goal: e.target.value }))} maxLength={60} className="glass h-[48px] rounded-[16px] px-4 text-[16px] text-white outline-none" />
            <div className="mt-3 flex gap-2.5">
              <Press onClick={() => setEdit(false)} className="glass flex h-[50px] flex-1 items-center justify-center rounded-full text-[15px] font-medium text-white">Abbrechen</Press>
              <Press onClick={save} className="ice flex h-[50px] flex-[1.4] items-center justify-center gap-2 rounded-full text-[15px] font-semibold"><Check size={16} strokeWidth={2.6} /> Speichern</Press>
            </div>
          </motion.div>
        ) : (
          <motion.div key="v" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }} className="glass rim overflow-hidden rounded-[24px]">
            {[[Zap, 'Sport-Fokus', SPORTS[me.focus].label], [Target, 'Nächstes Ziel', me.goal], [Sparkles, 'Interessen', me.tags.join(', ')], [Pencil, 'Prompts', `${me.prompts.length} aktiv · ${me.prompts.filter((p) => isDatingQ(p.q)).length} davon Dating`]].map(([I, l, v], i) => (
              <div key={l} className={`flex items-start gap-3 px-4 py-3 ${i ? 'border-t border-white/[0.06]' : ''}`}>
                <I size={16} className="mt-0.5 shrink-0 text-[#9CA3AF]" />
                <span className="w-[104px] shrink-0 text-[13.5px] text-[#9CA3AF]">{l}</span>
                <span className="flex-1 text-[14px] text-white">{v}</span>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <p className="mb-2.5 mt-7 px-1 text-[17px] font-semibold text-white">Privatsphäre</p>
      <div className="glass rim overflow-hidden rounded-[24px]">
        {[['showStats', 'Garmin-Statistiken im Profil zeigen'], ['hideLocation', 'Genauen Standort verbergen'], ['verifiedOnly', 'Nur verifizierte Profile anzeigen']].map(([k, l], i) => (
          <div key={k} className={`flex items-center gap-3 px-4 py-3 ${i ? 'border-t border-white/[0.06]' : ''}`}>
            <span className="flex-1 text-[14.5px] text-white">{l}</span>
            <Switch on={me[k]} onChange={(v) => setMe((s) => ({ ...s, [k]: v }))} label={l} />
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function ProfileTab({ me, setMe, mode, setMode, onSync, hostBadge, notify }) {
  const [seg, setSeg] = useState('stats');
  return (
    <div className="noscroll absolute inset-0 overflow-y-auto overscroll-contain" style={{ paddingTop: 'calc(var(--top) + 4px)', paddingBottom: 'calc(var(--bot) + 110px)' }}>
      <div className="px-5">
        <div className="flex h-[44px] items-center justify-between">
          <Wordmark height={12} className="opacity-70" />
          <IconBtn label="Wearables" onClick={onSync} size={34}><Watch size={16} strokeWidth={1.9} /></IconBtn>
        </div>
        <div className="mt-3 flex items-center gap-4">
          <span className="shrink-0 rounded-full p-[2.5px]" style={{ background: 'conic-gradient(from 210deg,#9CA3AF,#FFFFFF,#6B7280,#E5E7EB,#9CA3AF)' }}>
            <Avatar id={me.photo} size={88} className="ring-[3px] ring-[#0D0E11]" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[26px] font-bold leading-tight tracking-[-0.03em] text-white">{me.name}</h1>
            <p className="text-[14px] text-[#9CA3AF]">{me.age} · {me.city}</p>
            <Press scale={0.95} onClick={onSync} className="glass mt-2 inline-flex h-[28px] items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-white">
              <Watch size={12} /> Garmin · Live Sync <EmeraldDot size={6} />
            </Press>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {me.tags.map((t) => <span key={t} className="glass flex h-[30px] items-center rounded-full px-3 text-[12.5px] text-[#E5E7EB]">{t}</span>)}
        </div>
        <Segmented className="mt-5" value={seg} onChange={setSeg} options={[{ value: 'stats', label: 'Sportliche Bilanz' }, { value: 'profile', label: 'Mein Profil' }]} />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {seg === 'stats'
          ? <StatsView key="s" hostBadge={hostBadge} />
          : <MyProfileView key="p" me={me} setMe={setMe} mode={mode} setMode={setMode} notify={notify} />}
      </AnimatePresence>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   15 · APP — Zustand, Navigation, Intro-Morph
   ──────────────────────────────────────────────────────────────────────────── */
export default function App() {
  const { compact, scale } = useViewport();
  const [phase, setPhase] = useState('gate'); // gate → intro → app
  const [sound, setSoundState] = useState(true);
  const [tab, setTab] = useState('home');
  const [seenMatches, setSeenMatches] = useState(false);
  const [mode, setMode] = useState('dating');
  const [me, setMe] = useState(ME_INIT);
  const [joined, setJoined] = useState(() => new Set(['tiergarten']));
  const [added, setAdded] = useState(() => new Set());
  const [events, setEvents] = useState(EVENTS_INIT);
  const [connections, setConnections] = useState([]);
  const [matchFocus, setMatchFocus] = useState(null);
  const [eventFocus, setEventFocus] = useState(null);
  const [communityView, setCommunityView] = useState('map');
  const [syncOpen, setSyncOpen] = useState(false);
  const [devices, setDevices] = useState({ garmin: 'live', apple: 'off', strava: true, garminAt: null });
  const [toast, setToast] = useState(null);
  const [hostBadge, setHostBadge] = useState(false);
  const [layer, setLayer] = useState(null);

  const notify = useCallback((text, icon) => setToast({ id: `${Date.now()}${Math.random()}`, text, icon }), []);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { if (tab === 'matches') setSeenMatches(true); }, [tab]);

  const setSound = (v) => { setSoundState(v); AudioFX.setEnabled(v); };
  const start = () => { AudioFX.setEnabled(sound); if (sound) AudioFX.intro(); setPhase('intro'); };
  const replay = () => { if (sound) AudioFX.intro(); setPhase('intro'); };
  const go = (t) => setTab(t);
  const toggleJoin = (c) => {
    const on = joined.has(c.id);
    setJoined((s) => { const n = new Set(s); if (on) n.delete(c.id); else n.add(c.id); return n; });
    if (!on) { AudioFX.tick('confirm'); notify(`Willkommen bei ${c.name}`, Users); } else AudioFX.tick();
  };
  const toggleAdd = (p) => {
    const on = added.has(p.id);
    setAdded((s) => { const n = new Set(s); if (on) n.delete(p.id); else n.add(p.id); return n; });
    if (!on) { AudioFX.tick('confirm'); notify(`${p.name} hinzugefügt`, Plus); } else AudioFX.tick();
  };
  const onHosted = () => { if (!hostBadge) { setHostBadge(true); setTimeout(() => notify('Abzeichen freigeschaltet: Community Host', Trophy), 2900); } };

  const shown = phase === 'app';
  return (
    <PhoneFrame compact={compact} scale={scale}>
      <GlobalStyles />
      <LayerCtx.Provider value={layer}>
        <motion.div className="absolute inset-0 overflow-hidden" initial={false}
          animate={shown ? { opacity: 1, scale: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } } : { opacity: 0, scale: 0.93, filter: 'blur(10px)' }}
          transition={{ duration: shown ? 1.05 : 0.35, ease, delay: shown ? 0.1 : 0 }}>
          <AnimatePresence initial={false}>
            <motion.div key={tab} className="absolute inset-0" initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.34, ease }}>
              {tab === 'home' && (
                <HomeTab me={me} mode={mode} garmin={devices.garmin} joined={joined} toggleJoin={toggleJoin} added={added} toggleAdd={toggleAdd}
                  onOpenProfile={() => go('profile')} onSync={() => setSyncOpen(true)} onReplay={replay}
                  onOpenMatch={(id) => { setMatchFocus(id); go('matches'); }} onAllCommunities={() => { setCommunityView('list'); go('community'); }} notify={notify} />
              )}
              {tab === 'community' && (
                <CommunityTab events={events} setEvents={setEvents} joined={joined} toggleJoin={toggleJoin} view={communityView} setView={setCommunityView}
                  focusEvent={eventFocus} clearFocus={() => setEventFocus(null)} notify={notify} onHosted={onHosted} />
              )}
              {tab === 'matches' && (
                <MatchesTab me={me} mode={mode} focusId={matchFocus} clearFocus={() => setMatchFocus(null)} connections={connections} setConnections={setConnections} notify={notify} />
              )}
              {tab === 'profile' && (
                <ProfileTab me={me} setMe={setMe} mode={mode} setMode={setMode} onSync={() => setSyncOpen(true)} hostBadge={hostBadge} notify={notify} />
              )}
            </motion.div>
          </AnimatePresence>
          <div className="scroll-edge pointer-events-none absolute inset-x-0 top-0 z-[58]" style={{ height: 'calc(var(--top) + 8px)' }} />
          <TabBar tab={tab} setTab={go} dot={!seenMatches} />
        </motion.div>
        <div ref={setLayer} className="pointer-events-none absolute inset-0 z-[80]" />
        <SyncSheet open={syncOpen} onClose={() => setSyncOpen(false)} devices={devices} setDevices={setDevices} notify={notify} />
        <Toast toast={toast} />
        <AnimatePresence>{phase === 'gate' && <Gate key="gate" onStart={start} sound={sound} setSound={setSound} />}</AnimatePresence>
        <AnimatePresence>{phase === 'intro' && <Intro key="intro" onDone={() => setPhase('app')} />}</AnimatePresence>
      </LayerCtx.Provider>
    </PhoneFrame>
  );
}
