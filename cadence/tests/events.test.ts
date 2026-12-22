import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventAus, karten, landNahe, leseText, ordne, wann, zone } from '../src/lib/globalEvents.js';

const H = new Date(2026, 11, 22, 9).getTime(); const st = ['Köln', 'Paris', 'Monaco', 'Dortmund', 'Berlin'];
const lies = (t: string, handle = '') => leseText(t, { staedte: st, heute: H, handle });
test('liest deutsche, englische und französische Posts', () => {
  const a = lies('🏃 SUNSET RUN CLUB\nSonntag, 11. April 2027, 18:30 Uhr\n📍 Phoenix-See, Dortmund\n5 km locker, alle Level! #run @runclub.do');
  assert.deepEqual([a.title, a.sport, a.tag, a.uhr, a.adresse, a.stadt, a.ig], ['SUNSET RUN CLUB', 'run', '2027-04-11', '18:30', 'Phoenix-See, Dortmund', 'Dortmund', 'runclub.do']);
  const b = lies('Morning hybrid session in Paris! May 7th at 7am\nMeeting point: Jardin des Tuileries'); assert.deepEqual([b.sport, b.tag, b.uhr, b.adresse, b.stadt], ['hybrid', '2027-05-07', '07:00', 'Jardin des Tuileries', 'Paris']);
  const c = lies('Sortie running à Monaco\nle 1er mars à 9h30\nRDV : Port Hercule', '@monaco.run'); assert.deepEqual([c.tag, c.uhr, c.adresse, c.stadt, c.ig], ['2027-03-01', '09:30', 'Port Hercule', 'Monaco', 'monaco.run']);
});
test('Jahr fehlt, Wochentag, Link allein, TikTok', () => {
  assert.equal(lies('Lauf am 24.12. um 10 Uhr').tag, '2026-12-24'); assert.equal(lies('Lauf am 3.1.').tag, '2027-01-03'); assert.equal(lies('Run this Sunday 9:00').tag, '2026-12-27'); assert.equal(lies('Lauf am 31.02.').tag, null);
  const x = lies('https://www.instagram.com/p/ABC123/?igsh=1'); assert.equal(x.nurLink, true); assert.equal(x.url, 'https://www.instagram.com/p/ABC123/');
  const t = lies('https://www.tiktok.com/@paris.run/video/99 Lauf morgen 18h'); assert.deepEqual([t.tt, t.ig, t.tag, t.uhr], ['paris.run', '', '2026-12-23', '18:00']);
});
const roh = (x: object) => eventAus({ id: 'a', art: 'event', title: 'T', sport: 'run', start: '2027-04-04T06:00:00Z', tz: 'Europe/Paris', land: 'FR', stadt: 'Paris', lat: 48.86, lng: 2.35, ganz: true, ...x });
test('Datum in Ortszeit, Zeitraum, offener Tag', () => {
  assert.match(wann(roh({})), /4\. Apr\.? 2027/); assert.match(wann(roh({ start: '2027-04-08T06:00:00Z', ende: '2027-04-11T18:00:00Z' })), /8\.–11\. Apr/); assert.match(wann(roh({ tbc: true })), /April 2027 · Tag folgt/);
  assert.match(wann(roh({ ganz: false, start: '2027-03-07T00:10:00Z', tz: 'Asia/Tokyo' })), /7\. März 2027 · 09:10/);
});
test('Nähe, Land, Karten-Links', () => {
  const l = [roh({}), roh({ id: 'b', land: 'DE', lat: 50.94, lng: 6.97 }), roh({ id: 'c', art: 'spot', start: null })]; const hier = { lat: 51.5, lng: 7.46 };
  assert.equal(landNahe(l, hier), 'DE'); assert.deepEqual(ordne(l, { bereich: 'nah', hier, land: 'DE' }).termine.map((e) => e.id), ['b']); assert.equal(ordne(l, { bereich: 'welt', hier, land: 'DE' }).orte.length, 1);
  assert.match(karten(roh({ adresse: '3 avenue X, 75008 Paris' })).google, /query=3%20avenue%20X%2C%2075008%20Paris$/); assert.equal(zone('US', -118), 'America/Los_Angeles'); assert.equal(eventAus({ url: 'javascript:alert(1)', ig: 'a b' }).url, '');
});
