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
// Ausfuehrlich, nur lesend: was koennte bei Apple noch offen sein? Keine persoenlichen Angaben ausgeben.
if (process.env.VOLL !== '0') {
  const zeig = async (was, tun) => { try { console.log(`STAND ${was}: ${await tun()}`); } catch (e) { console.log(`STAND ${was}: nicht lesbar (${e.message.slice(0, 120)})`); } };
  const a = (x) => x?.attributes ?? {};
  await zeig('Einreichungen', async () => { const o = []; for (const e of await api('GET', `reviewSubmissions?filter[app]=${app.id}`)) o.push(`${a(e).state} eingereicht=${a(e).submittedDate} teile=${(await api('GET', `reviewSubmissions/${e.id}/items`)).map((i) => a(i).state)}`); return o.join(' / '); });
  await zeig('Bau', async () => { const n = await api('GET', `appStoreVersions/${version.id}/build`); return `${a(n).version} ${a(n).processingState} abgelaufen=${a(n).expired} verschluesselung=${a(n).usesNonExemptEncryption}`; });
  await zeig('Pruefangaben', async () => { const d = await api('GET', `appStoreVersions/${version.id}/appStoreReviewDetail`), x = a(d); const f = await api('GET', `appStoreReviewDetails/${d.id}/appStoreReviewAttachments`); return `anmeldung=${x.demoAccountRequired} konto=${!!x.demoAccountName} passwort=${!!x.demoAccountPassword} kontakt=${!!(x.contactFirstName && x.contactLastName && x.contactPhone && x.contactEmail)} hinweise=${(x.notes ?? '').length} anhang=${f.map((q) => a(q).assetDeliveryState?.state)}`; });
  await zeig('App', async () => { const x = a((await api('GET', `apps/${app.id}`))); return `inhaltsrechte=${x.contentRightsDeclaration} sprache=${x.primaryLocale}`; });
  await zeig('Eintraege', async () => { const o = []; for (const i of await api('GET', `apps/${app.id}/appInfos`)) { const r = a(await api('GET', `appInfos/${i.id}/ageRatingDeclaration`)); const k = await api('GET', `appInfos/${i.id}/primaryCategory`); o.push(`${a(i).state ?? a(i).appStoreState} alter=${a(i).appStoreAgeRating} kategorie=${k?.id} fragen_offen=${Object.entries(r).filter(([, v]) => v === null).map(([n]) => n)}`); } return o.join(' / '); });
  await zeig('Texte', async () => (await api('GET', `appStoreVersions/${version.id}/appStoreVersionLocalizations`)).map((l) => `${a(l).locale} text=${(a(l).description ?? '').length} worte=${(a(l).keywords ?? '').length} hilfe=${!!a(l).supportUrl}`).join(' / '));
  await zeig('Preis', async () => `gesetzt=${!!(await api('GET', `apps/${app.id}/appPriceSchedule`))}`);
  // Beweis: liegt die Antwort auf Apples Fragen wirklich dort?
  await zeig('Beweis', async () => { const { readFileSync } = await import('node:fs'); const d = await api('GET', `appStoreVersions/${version.id}/appStoreReviewDetail`), n = a(d).notes ?? ''; const soll = readFileSync('store/antwort-apple.txt', 'utf8'); const f = await api('GET', `appStoreReviewDetails/${d.id}/appStoreReviewAttachments`); const punkte = soll.match(/^\d\. .+$/gm) ?? []; return `punkte_bei_apple=${punkte.filter((p) => n.includes(p)).length}/${punkte.length} ${punkte.map((p) => p.slice(0, 22)).join(' | ')} video=${f.map((q) => `${a(q).fileName} ${Math.round(a(q).fileSize / 1e6)}MB ${a(q).assetDeliveryState?.state}`)}`; });
  // Kommt ein Pruefer mit den bei Apple hinterlegten Zugangsdaten hinein? Nur ja/nein ausgeben.
  if (process.env.ANMELDETEST !== '0') await zeig('Demo-Anmeldung', async () => { const x = a(await api('GET', `appStoreVersions/${version.id}/appStoreReviewDetail`)); const r = await fetch('https://tjyhqmadpuxvghuepexp.supabase.co/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: 'sb_publishable__ZD5kavcIoh89te6NKpr9A_WMpPp36c', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: x.demoAccountName, password: x.demoAccountPassword }) }); return r.ok ? 'klappt' : `klappt NICHT (${r.status})`; });
}
