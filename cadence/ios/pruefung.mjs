// Hinweise fuer Apples Pruefer eintragen und den Stand lesen. Reicht NICHTS ein. Gibt nie persoenliche Werte aus (das Protokoll ist oeffentlich).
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
const HINWEISE = `Orcaloo is a sports community app: log workouts, find sports events, add friends and chat.

Sign in with the demo account provided above ("Anmelden" on the first screen). The interface is available in German, English and French.

- Start a workout with the main button on the first tab ("Workout starten"). Location and Apple Health access are optional.
- Users can report and block other users in the app.
- The account and all its data can be deleted in the settings.
- The dating area ("Date") is for adults only (18+). It only appears after a first workout and once at least 8 compatible people are nearby, so it may not be visible to you. If you need to review it, please reply and we will enable it for the demo account.`;
const app = (await api('GET', 'apps?filter[bundleId]=app.orcaloo'))[0];
const version = (await api('GET', `apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).find((v) => v.attributes.appStoreState === 'PREPARE_FOR_SUBMISSION');
const app2 = app;
const d = await api('GET', `appStoreVersions/${version.id}/appStoreReviewDetail`);
if (!d) throw new Error('Keine Pruefangaben gespeichert');
await versuch('Hinweise', () => api('PATCH', `appStoreReviewDetails/${d.id}`, { type: 'appStoreReviewDetails', id: d.id, attributes: { notes: HINWEISE } }));
const a = (await api('GET', `appStoreReviewDetails/${d.id}`)).attributes;
console.log(`EINTRAG Angaben: anmeldung=${a.demoAccountRequired} konto_richtig=${a.demoAccountName === 'orcaloo.app+apple@gmail.com'} passwort_da=${!!a.demoAccountPassword} name=${!!(a.contactFirstName && a.contactLastName)} telefon=${!!a.contactPhone} mail=${!!a.contactEmail} hinweise=${(a.notes ?? '').length}`);
// Vom Besitzer am 27.12.2026 bestaetigt: Karte (OpenStreetMap) und Event-Angaben
await versuch('Inhaltsrechte', () => api('PATCH', `apps/${app.id}`, { type: 'apps', id: app.id, attributes: { contentRightsDeclaration: 'USES_THIRD_PARTY_CONTENT' } }));
const neu = await api('GET', `apps/${app.id}`);
// Den neuesten fertigen Bau an die Version haengen (Apple braucht nach dem Hochladen ein paar Minuten)
await versuch('Neuer Bau', async () => {
  for (let i = 0; i < 24; i++) {
    const n = (await api('GET', `builds?filter[app]=${app.id}&sort=-uploadedDate&limit=1`))[0];
    if (+n.attributes.version >= 7 && n.attributes.processingState === 'VALID') return api('PATCH', `appStoreVersions/${version.id}/relationships/build`, { type: 'builds', id: n.id });
    await new Promise((r) => setTimeout(r, 30000));
  }
  throw new Error('Bau noch nicht fertig verarbeitet');
});
const bau = await api('GET', `appStoreVersions/${version.id}/build`);
console.log(`EINTRAG Version: ${version.attributes.appStoreState} freigabe=${version.attributes.releaseType} bau=${bau?.attributes?.version} inhaltsrechte=${neu.attributes.contentRightsDeclaration}`);
if (fehler) process.exit(1);
