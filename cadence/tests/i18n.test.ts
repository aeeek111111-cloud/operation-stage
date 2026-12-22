import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listen, roh, setzeSprache, sprache, t, wahl } from '../src/lib/i18n.js';

const W = JSON.parse(readFileSync(new URL('../src/lib/texte.json', import.meta.url), 'utf8')) as [string, string, string][];
const drei = (de: string, en: string, fr: string) => {
  setzeSprache('en'); assert.equal(t(de), en); assert.equal(t(t(de)), en, 'zweimal übersetzt');
  setzeSprache('fr'); assert.equal(t(de), fr); assert.equal(t(t(de)), fr, 'zweimal übersetzt'); setzeSprache('de'); assert.equal(t(de), de);
};
test('Wörterbuch: drei Spalten, gleiche Platzhalter, nichts doppelt', () => {
  const nr = (s: string) => (s.match(/\{\d+/g) || []).sort().join(); assert.ok(W.length > 1400);
  W.forEach(([d, e, f]) => { assert.ok(d && e && f, d); assert.equal(nr(d), nr(e), d); assert.equal(nr(d), nr(f), d); });
  assert.equal(new Set(W.map((x) => x[0])).size, W.length);
});
test('Die festgelegten Worte', () => {
  drei('Heute', 'Today', 'Aujourd’hui'); drei('Runden', 'Sessions', 'Sessions'); drei('Workout starten', 'Start workout', 'Démarrer l’entraînement');
  drei('Dein Rivale', 'Your rival', 'Ton rival'); drei('Tag 4 von 7 · Reveal am Sonntag', 'Day 4 of 7 · Reveal Sunday', 'Jour 4 sur 7 · Révélation dimanche');
  drei('14 Std. · 90 % verlässlich', '14 h · 90% reliable', '14 h · 90\u00A0% fiable'); drei('Platz sichern', 'Reserve spot', 'Réserver ma place');
  drei('Verbürgt von 3 Trainingspartnern', 'Vouched by 3 partners', 'Parrainé par 3 partenaires'); drei('Workout-Date senden', 'Send workout date', 'Proposer un date sportif');
  drei('In deiner Nähe', 'Near you', 'À proximité'); drei('Kurze Einführung', 'Quick tour', 'Découvrir l’app'); drei('Überspringen', 'Skip', 'Passer'); drei('Fertig', 'Done', 'Terminé');
});
test('Zusammengesetzte Sätze werden zerlegt, nicht zerrissen', () => {
  drei('Noch kein Workout in 7 Tagen. Ziel ändern', 'No workout in 7 days yet. Change goal', 'Pas encore de séance en 7 jours. Changer l’objectif');
  drei('2 von 3 Workouts in 7 Tagen. Ziel ändern', '2 of 3 workouts in 7 days. Change goal', '2 sur 3 séances en 7 jours. Changer l’objectif');
  drei('Mia trainiert gerade: Kraft', 'Mia is training now: strength', 'Mia s’entraîne\u00A0: muscu');
});
test('Worte von Menschen und Unbekanntes bleiben unberührt', () => {
  setzeSprache('en'); assert.equal(t(roh('Heute')), roh('Heute')); assert.equal(t('Kommst du mit nach Bochum?'), 'Kommst du mit nach Bochum?'); assert.equal(t(''), ''); assert.equal(t('ASICS Marathon de Paris'), 'ASICS Marathon de Paris');
  setzeSprache('de');
});
test('Sprache wählen: nur bekannte, Listen folgen sofort', () => {
  const l = listen(['Mo'], ['Mon'], ['lun.']); setzeSprache('xx'); assert.equal(sprache(), 'de'); assert.equal(l[0], 'Mo'); setzeSprache('fr'); assert.equal(l[0], 'lun.'); assert.equal(wahl('a', 'b', 'c'), 'c'); setzeSprache('de'); assert.equal(l[0], 'Mo');
});
