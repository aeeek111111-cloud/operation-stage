// Liest nur den Stand der Pruefung bei Apple. Aendert nichts.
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
console.log(`STAND Version ${version.attributes.appStoreState} freigabe=${version.attributes.releaseType}`);
for (const e of await api('GET', `reviewSubmissions?filter[app]=${app.id}`)) console.log(`STAND Einreichung ${e.attributes.state}`);
