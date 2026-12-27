// Meldet Apples Rueckfrage als beantwortet und schickt dieselbe Einreichung wieder zur Pruefung. Nur wenn Video und Hinweise da sind.
import { createPrivateKey, sign } from 'node:crypto';
const { KEY = '', KEY_ID = '', ISSUER = '' } = process.env;
const priv = createPrivateKey(KEY);
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ausweis = () => {
  const t = Math.floor(Date.now() / 1000);
  const kopf = `${b({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' })}.${b({ iss: ISSUER, iat: t, exp: t + 600, aud: 'appstoreconnect-v1' })}`;
  return `${kopf}.${sign('sha256', Buffer.from(kopf), { key: priv, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
};
const api = async (methode, weg, data) => {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${weg}`, { method: methode, headers: { Authorization: `Bearer ${ausweis()}`, 'Content-Type': 'application/json' }, body: data && JSON.stringify({ data }) });
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${methode} ${weg.split('?')[0]} ${r.status}: ${(j.errors ?? []).map((e) => `${e.code} ${e.detail}`).join(' | ')}`);
  return j.data;
};
const app = (await api('GET', 'apps?filter[bundleId]=app.orcaloo'))[0];
const version = (await api('GET', `apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).find((v) => v.attributes.versionString === '1.0');
const detail = await api('GET', `appStoreVersions/${version.id}/appStoreReviewDetail`);
const anhang = (await api('GET', `appStoreReviewDetails/${detail.id}/appStoreReviewAttachments`)).filter((a) => a.attributes.assetDeliveryState?.state === 'COMPLETE');
console.log(`NOCHMAL anhang=${anhang.length} hinweise=${detail.attributes.notes?.length}`);
if (!anhang.length || !(detail.attributes.notes?.length > 2000)) throw new Error('Video oder Hinweise fehlen');
const e = (await api('GET', `reviewSubmissions?filter[app]=${app.id}&filter[state]=UNRESOLVED_ISSUES`))[0];
if (!e) throw new Error('Keine offene Rueckfrage');
for (const i of await api('GET', `reviewSubmissions/${e.id}/items`)) {
  console.log(`NOCHMAL Teil ${i.attributes.state}`);
  if (i.attributes.state === 'REJECTED') await api('PATCH', `reviewSubmissionItems/${i.id}`, { type: 'reviewSubmissionItems', id: i.id, attributes: { resolved: true } });
}
await api('PATCH', `reviewSubmissions/${e.id}`, { type: 'reviewSubmissions', id: e.id, attributes: { submitted: true } });
console.log(`NOCHMAL Einreichung ${(await api('GET', `reviewSubmissions/${e.id}`)).attributes.state}`);
const v = await api('GET', `appStoreVersions/${version.id}`);
console.log(`NOCHMAL Version ${v.attributes.appStoreState} freigabe=${v.attributes.releaseType}`);
