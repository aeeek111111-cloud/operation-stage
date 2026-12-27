// Haengt den neuen Bau an und reicht die App zur Pruefung ein. Vom Besitzer am 27.12.2026 freigegeben.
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
  if (!r.ok) for (const e of j.errors ?? []) for (const [w, l] of Object.entries(e.meta?.associatedErrors ?? {})) for (const x of l) console.log(`EINTRAG Grund: ${w} ${x.code} ${x.detail}`);
  if (!r.ok) throw new Error(`${methode} ${weg.split('?')[0]} ${r.status}: ${(j.errors ?? []).map((e) => `${e.code} ${e.detail}`).join(' | ')}`);
  return j.data;
};
let fehler = 0;
const versuch = async (was, tun) => {
  try { await tun(); console.log(`EINTRAG ${was}: fertig`); } catch (e) { fehler++; console.log(`EINTRAG ${was}: FEHLER ${e.message}`); }
};
const bezug = (type, id) => ({ data: { type, id } });
const app = (await api('GET', 'apps?filter[bundleId]=app.orcaloo'))[0];
const version = (await api('GET', `apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).find((v) => v.attributes.appStoreState === 'PREPARE_FOR_SUBMISSION');
if (!version) throw new Error('Keine Version in Vorbereitung');
let n;
for (let i = 0; i < 24; i++) {
  n = (await api('GET', `builds?filter[app]=${app.id}&sort=-uploadedDate&limit=1`))[0];
  if (+n.attributes.version >= 8 && n.attributes.processingState === 'VALID') break;
  await new Promise((r) => setTimeout(r, 30000));
}
if (+n.attributes.version < 8 || n.attributes.processingState !== 'VALID') throw new Error('Bau noch nicht verarbeitet, nichts eingereicht');
await api('PATCH', `appStoreVersions/${version.id}/relationships/build`, { type: 'builds', id: n.id });
console.log(`EINTRAG Bau ${n.attributes.version}: angehaengt`);
const offen = (await api('GET', `reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`))[0];
const antrag = offen ?? await api('POST', 'reviewSubmissions', { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: bezug('apps', app.id) } });
const drin = await api('GET', `reviewSubmissions/${antrag.id}/items`);
if (!drin.length) await api('POST', 'reviewSubmissionItems', { type: 'reviewSubmissionItems', relationships: { reviewSubmission: bezug('reviewSubmissions', antrag.id), appStoreVersion: bezug('appStoreVersions', version.id) } });
await api('PATCH', `reviewSubmissions/${antrag.id}`, { type: 'reviewSubmissions', id: antrag.id, attributes: { submitted: true } });
await new Promise((r) => setTimeout(r, 20000));
const v = await api('GET', `appStoreVersions/${version.id}`);
console.log(`EINTRAG Eingereicht: version=${v.attributes.appStoreState} antrag=${(await api('GET', `reviewSubmissions/${antrag.id}`)).attributes.state} freigabe=${v.attributes.releaseType}`);
