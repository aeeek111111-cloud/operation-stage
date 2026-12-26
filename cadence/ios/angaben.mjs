// Kategorie, Alter, Preis, Laender und Bau eintragen. Reicht NICHTS zur Pruefung ein.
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
const roh = async (weg, body) => {
  const r = await fetch(`https://api.appstoreconnect.apple.com/${weg}`, { method: 'POST', headers: { Authorization: `Bearer ${ausweis()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(`${weg} ${r.status}: ${(j.errors ?? []).map((e) => `${e.code} ${e.detail}`).join(' | ').slice(0, 600)}`); }
};
const bezug = (type, id) => ({ data: { type, id } });
const app = (await api('GET', 'apps?filter[bundleId]=app.orcaloo'))[0];
const version = (await api('GET', `apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).find((v) => v.attributes.appStoreState === 'PREPARE_FOR_SUBMISSION');
const info = (await api('GET', `apps/${app.id}/appInfos`))[0];

await versuch('Kategorie', () => api('PATCH', `appInfos/${info.id}`, { type: 'appInfos', id: info.id, relationships: { primaryCategory: bezug('appCategories', 'HEALTH_AND_FITNESS'), secondaryCategory: bezug('appCategories', 'SOCIAL_NETWORKING') } }));

await versuch('Alter 18', async () => {
  const a = await api('GET', `appInfos/${info.id}/ageRatingDeclaration`);
  console.log(`FELDER ${JSON.stringify(a.attributes)}`);
  // Wahrheitsgemaess zur App: Chat, eigene Inhalte, Wettkaempfe, Fitness, Dating. Sonst nichts Heikles.
  const attributes = { advertising: false, alcoholTobaccoOrDrugUseOrReferences: 'NONE', contests: 'FREQUENT_OR_INTENSE', gambling: false, gamblingSimulated: 'NONE', gunsOrOtherWeapons: 'NONE', healthOrWellnessTopics: true, lootBox: false, medicalOrTreatmentInformation: 'NONE', messagingAndChat: true, parentalControls: false, profanityOrCrudeHumor: 'NONE', ageAssurance: false, sexualContentGraphicAndNudity: 'NONE', sexualContentOrNudity: 'NONE', horrorOrFearThemes: 'NONE', matureOrSuggestiveThemes: 'INFREQUENT_OR_MILD', unrestrictedWebAccess: false, userGeneratedContent: true, violenceCartoonOrFantasy: 'NONE', violenceRealisticProlongedGraphicOrSadistic: 'NONE', violenceRealistic: 'NONE', ageRatingOverrideV2: 'EIGHTEEN_PLUS' };
  await api('PATCH', `ageRatingDeclarations/${a.id}`, { type: 'ageRatingDeclarations', id: a.id, attributes });
});

await versuch('Preis kostenlos', async () => {
  const punkte = await api('GET', `apps/${app.id}/appPricePoints?filter[territory]=DEU&limit=200`);
  const frei = punkte.find((p) => Number(p.attributes.customerPrice) === 0);
  await roh('v1/appPriceSchedules', { data: { type: 'appPriceSchedules', relationships: { app: bezug('apps', app.id), baseTerritory: bezug('territories', 'DEU'), manualPrices: { data: [{ type: 'appPrices', id: '${p}' }] } } }, included: [{ type: 'appPrices', id: '${p}', attributes: { startDate: null }, relationships: { appPricePoint: bezug('appPricePoints', frei.id) } }] });
});

await versuch('Laender ohne China', async () => {
  const alle = (await api('GET', 'territories?limit=200')).map((t) => t.id);
  await roh('v2/appAvailabilities', { data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: false }, relationships: { app: bezug('apps', app.id), territoryAvailabilities: { data: alle.map((id) => ({ type: 'territoryAvailabilities', id: `\${${id}}` })) } } }, included: alle.map((id) => ({ type: 'territoryAvailabilities', id: `\${${id}}`, attributes: { available: id !== 'CHN' }, relationships: { territory: bezug('territories', id) } })) });
  console.log(`EINTRAG Laender: ${alle.length - 1}`);
});

await versuch('Bau anhaengen', async () => {
  const bau = (await api('GET', `builds?filter[app]=${app.id}&sort=-uploadedDate&limit=1`))[0];
  await api('PATCH', `appStoreVersions/${version.id}/relationships/build`, { type: 'builds', id: bau.id });
});
process.exit(fehler ? 1 : 0);
