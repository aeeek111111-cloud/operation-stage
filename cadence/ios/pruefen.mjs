// Prueft die vier Apple-Werte und meldet nur ja/nein, nie einen Wert.
import { createPrivateKey, sign } from 'node:crypto';
const { KEY = '', KEY_ID = '', ISSUER = '', TEAM = '' } = process.env;
const ja = (name, ok) => console.log(`PRUEF ${name}: ${ok ? 'passt' : 'FALSCH'}`);
ja('ASC_KEY_ID (10 Zeichen)', /^[A-Z0-9]{10}$/.test(KEY_ID));
ja('ASC_ISSUER_ID (Form)', /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(ISSUER));
ja('APPLE_TEAM_ID (10 Zeichen)', /^[A-Z0-9]{10}$/.test(TEAM));
ja('APPLE_TEAM_ID ist nicht die Schluessel-ID', TEAM !== KEY_ID);
let k;
try { k = createPrivateKey(KEY); } catch {}
ja('ASC_KEY (ganze Datei)', !!k);
if (!k) process.exit(1);
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const t = Math.floor(Date.now() / 1000);
const kopf = `${b({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' })}.${b({ iss: ISSUER, iat: t, exp: t + 600, aud: 'appstoreconnect-v1' })}`;
const jwt = `${kopf}.${sign('sha256', Buffer.from(kopf), { key: k, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
const r = await fetch('https://api.appstoreconnect.apple.com/v1/apps?filter[bundleId]=app.orcaloo', { headers: { Authorization: `Bearer ${jwt}` } });
const d = await r.json().catch(() => ({}));
console.log(`PRUEF Anmeldung bei Apple: ${r.status} ${d.errors?.[0]?.code ?? 'ok'}`);
if (r.ok) console.log(`PRUEF App-Eintrag app.orcaloo: ${d.data?.length ? 'da' : 'fehlt noch'}`);
else process.exit(1);
