// Haengt das Video fuer Apples Pruefer an die Pruef-Angaben. Das Video kommt verschluesselt an, weil dieses Repo oeffentlich ist.
// Ohne Datei wird nur der oeffentliche Schluessel gezeigt. Gibt nie persoenliche Werte aus.
import { createPrivateKey, createPublicKey, sign, createHash, diffieHellman, createDecipheriv, hkdfSync } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
const { KEY = '', KEY_ID = '', ISSUER = '' } = process.env;
const priv = createPrivateKey(KEY);
const datei = process.argv[2];
if (!datei || !existsSync(datei)) { console.log(`SCHLUESSEL ${createPublicKey(priv).export({ type: 'spki', format: 'der' }).toString('base64')}`); process.exit(0); }
const p = JSON.parse(readFileSync(datei, 'utf8'));
const geheim = diffieHellman({ privateKey: priv, publicKey: createPublicKey({ key: Buffer.from(p.pub, 'base64'), type: 'spki', format: 'der' }) });
const k = Buffer.from(hkdfSync('sha256', geheim, '', 'orcaloo-video', 32));
const auf = createDecipheriv('aes-256-gcm', k, Buffer.from(p.iv, 'base64')); auf.setAuthTag(Buffer.from(p.tag, 'base64'));
const video = Buffer.concat([auf.update(Buffer.from(p.daten, 'base64')), auf.final()]);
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
const name = 'Orcaloo_Apple_Video.mp4';
for (const a of await api('GET', `appStoreReviewDetails/${detail.id}/appStoreReviewAttachments`)) if (a.attributes.fileName === name) await api('DELETE', `appStoreReviewAttachments/${a.id}`);
const neu = await api('POST', 'appStoreReviewAttachments', { type: 'appStoreReviewAttachments', attributes: { fileName: name, fileSize: video.length }, relationships: { appStoreReviewDetail: { data: { type: 'appStoreReviewDetails', id: detail.id } } } });
for (const o of neu.attributes.uploadOperations) {
  const r = await fetch(o.url, { method: o.method, headers: Object.fromEntries(o.requestHeaders.map((h) => [h.name, h.value])), body: video.subarray(o.offset, o.offset + o.length) });
  if (!r.ok) throw new Error(`Hochladen ${r.status}`);
}
await api('PATCH', `appStoreReviewAttachments/${neu.id}`, { type: 'appStoreReviewAttachments', id: neu.id, attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(video).digest('hex') } });
let z; for (let i = 0; i < 20; i++) { z = (await api('GET', `appStoreReviewAttachments/${neu.id}`)).attributes.assetDeliveryState; if (z?.state === 'COMPLETE' || z?.state === 'FAILED') break; await new Promise((f) => setTimeout(f, 5000)); }
console.log(`VIDEO ${video.length} Bytes: ${z?.state} ${(z?.errors ?? []).map((e) => e.code).join(' ')}`);
for (const s of await api('GET', `reviewSubmissions?filter[app]=${app.id}`)) console.log(`EINREICHUNG ${s.attributes.state}`);
if (z?.state === 'FAILED') process.exit(1);
