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

const stand = await api('GET', `appInfos/${info.id}`);
const erkl = await api('GET', `appInfos/${info.id}/ageRatingDeclaration`);
console.log(`EINTRAG Stand: ${JSON.stringify(stand.attributes)} override=${erkl.attributes.ageRatingOverrideV2} dating=${erkl.attributes.datingAndRelationships}`);
