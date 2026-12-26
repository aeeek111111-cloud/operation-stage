// Traegt Store-Texte und Bilder in App Store Connect ein. Reicht NICHTS zur Pruefung ein.
import { createPrivateKey, sign, createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
const { KEY = '', KEY_ID = '', ISSUER = '' } = process.env;
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ausweis = () => {
  const t = Math.floor(Date.now() / 1000);
  const kopf = `${b({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' })}.${b({ iss: ISSUER, iat: t, exp: t + 600, aud: 'appstoreconnect-v1' })}`;
  return `${kopf}.${sign('sha256', Buffer.from(kopf), { key: createPrivateKey(KEY), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
};
const api = async (methode, weg, daten) => {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${weg}`, { method: methode, headers: { Authorization: `Bearer ${ausweis()}`, 'Content-Type': 'application/json' }, body: daten && JSON.stringify({ data: daten }) });
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${methode} ${weg.split('?')[0]} ${r.status}: ${(j.errors ?? []).map((e) => `${e.code} ${e.detail}`).join(' | ')}`);
  return j.data;
};
let fehler = 0;
const versuch = async (was, tun) => {
  try { await tun(); console.log(`EINTRAG ${was}: fertig`); } catch (e) { fehler++; console.log(`EINTRAG ${was}: FEHLER ${e.message}`); }
};
const texte = JSON.parse(readFileSync('store/texte.json', 'utf8'));
const sprachen = { de: 'de-DE', en: 'en-US', fr: 'fr-FR' };
const seite = 'https://aeeek111111-cloud.github.io/operation-stage/cadence/';
const bezug = (typ, id) => ({ data: { type: typ, id } });

const app = (await api('GET', 'apps?filter[bundleId]=app.orcaloo'))[0];
const version = (await api('GET', `apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).find((v) => v.attributes.appStoreState === 'PREPARE_FOR_SUBMISSION');
if (!version) throw new Error('Keine Version in Vorbereitung');
const info = (await api('GET', `apps/${app.id}/appInfos`))[0];
const hatInfo = await api('GET', `appInfos/${info.id}/appInfoLocalizations`);
const hatText = await api('GET', `appStoreVersions/${version.id}/appStoreVersionLocalizations`);

await versuch('Copyright', () => api('PATCH', `appStoreVersions/${version.id}`, { type: 'appStoreVersions', id: version.id, attributes: { copyright: '2026 Orcaloo' } }));

let de;
for (const [kurz, locale] of Object.entries(sprachen)) {
  const x = texte[kurz];
  await versuch(`Text ${kurz}`, async () => {
    const attributes = { description: x.text, keywords: x.stichworte, promotionalText: x.werbetext, supportUrl: `${seite}hilfe.html`, marketingUrl: seite };
    let v = hatText.find((l) => l.attributes.locale === locale);
    if (v) await api('PATCH', `appStoreVersionLocalizations/${v.id}`, { type: 'appStoreVersionLocalizations', id: v.id, attributes });
    else v = await api('POST', 'appStoreVersionLocalizations', { type: 'appStoreVersionLocalizations', attributes: { locale, ...attributes }, relationships: { appStoreVersion: bezug('appStoreVersions', version.id) } });
    if (kurz === 'de') de = v;
  });
  await versuch(`Name ${kurz}`, async () => {
    const attributes = { name: x.name, subtitle: x.untertitel, privacyPolicyUrl: `${seite}datenschutz.html` };
    // Apple legt den Eintrag der Sprache oft selbst an, sobald es den Text gibt.
    const i = (await api('GET', `appInfos/${info.id}/appInfoLocalizations`)).find((l) => l.attributes.locale === locale) ?? hatInfo.find((l) => l.attributes.locale === locale);
    if (i) await api('PATCH', `appInfoLocalizations/${i.id}`, { type: 'appInfoLocalizations', id: i.id, attributes });
    else await api('POST', 'appInfoLocalizations', { type: 'appInfoLocalizations', attributes: { locale, ...attributes }, relationships: { appInfo: bezug('appInfos', info.id) } });
  });
}

await versuch('10 Bilder', async () => {
  const art = 'APP_IPHONE_67';
  let satz = (await api('GET', `appStoreVersionLocalizations/${de.id}/appScreenshotSets`)).find((s) => s.attributes.screenshotDisplayType === art);
  satz ??= await api('POST', 'appScreenshotSets', { type: 'appScreenshotSets', attributes: { screenshotDisplayType: art }, relationships: { appStoreVersionLocalization: bezug('appStoreVersionLocalizations', de.id) } });
  for (const alt of await api('GET', `appScreenshotSets/${satz.id}/appScreenshots`)) await api('DELETE', `appScreenshots/${alt.id}`);
  const dateien = readdirSync('store/bilder/de').filter((f) => f.endsWith('.png')).sort((a, c) => a.localeCompare(c, 'de', { numeric: true }));
  const ids = [];
  for (const f of dateien) {
    const bild = readFileSync(`store/bilder/de/${f}`);
    const s = await api('POST', 'appScreenshots', { type: 'appScreenshots', attributes: { fileName: f, fileSize: bild.length }, relationships: { appScreenshotSet: bezug('appScreenshotSets', satz.id) } });
    for (const o of s.attributes.uploadOperations) {
      const r = await fetch(o.url, { method: o.method, headers: Object.fromEntries(o.requestHeaders.map((h) => [h.name, h.value])), body: bild.subarray(o.offset, o.offset + o.length) });
      if (!r.ok) throw new Error(`${f}: Senden ${r.status}`);
    }
    await api('PATCH', `appScreenshots/${s.id}`, { type: 'appScreenshots', id: s.id, attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(bild).digest('hex') } });
    ids.push(s.id);
  }
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/appScreenshotSets/${satz.id}/relationships/appScreenshots`, { method: 'PATCH', headers: { Authorization: `Bearer ${ausweis()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: ids.map((id) => ({ type: 'appScreenshots', id })) }) });
  if (!r.ok) throw new Error(`Reihenfolge ${r.status}`);
  await new Promise((ok) => setTimeout(ok, 45000));
  const stand = await api('GET', `appScreenshotSets/${satz.id}/appScreenshots`);
  console.log(`EINTRAG Bilder bei Apple: ${stand.map((s) => s.attributes.assetDeliveryState?.state).join(',')}`);
});
process.exit(fehler ? 1 : 0);
