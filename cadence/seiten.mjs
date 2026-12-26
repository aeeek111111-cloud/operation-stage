// Öffentliche Seiten für den App Store: datenschutz.html und hilfe.html. Texte kommen aus src/profil/recht.js, damit App und Webseite nie auseinanderlaufen.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const HILFE = [
  ['Wie melde oder blockiere ich jemanden?', 'Öffne das Profil und tippe auf „•••“. Dort kannst du melden oder blockieren. Wir prüfen Meldungen innerhalb von 24 Stunden.', 'How do I report or block someone?', 'Open the profile and tap “•••”. There you can report or block. We review reports within 24 hours.', 'Comment signaler ou bloquer quelqu’un ?', 'Ouvre le profil et touche « ••• ». Tu peux y signaler ou bloquer. Nous examinons les signalements sous 24 heures.'],
  ['Wie lösche ich mein Konto?', 'Profil → Einstellungen → „Account & alle Daten löschen“. Alles wird sofort und endgültig gelöscht.', 'How do I delete my account?', 'Profile → Settings → delete account and all data. Everything is deleted immediately and permanently.', 'Comment supprimer mon compte ?', 'Profil → Réglages → supprimer le compte et toutes les données. Tout est supprimé immédiatement et définitivement.'],
  ['Warum ist Date noch zu?', 'Date geht auf, sobald genug passende Leute in deiner Nähe sind. So sieht niemand eine leere Seite.', 'Why is Date still closed?', 'Date opens as soon as enough matching people are near you. That way nobody sees an empty page.', 'Pourquoi Date est-il encore fermé ?', 'Date ouvre dès qu’il y a assez de personnes compatibles près de toi. Ainsi, personne ne voit une page vide.'],
  ['Wie trenne ich Apple Health?', 'iPhone-Einstellungen → Apps → Health → Datenzugriff & Geräte → Orcaloo. Dort schaltest du alles ab.', 'How do I disconnect Apple Health?', 'iPhone Settings → Apps → Health → Data Access & Devices → Orcaloo. You can turn everything off there.', 'Comment déconnecter Apple Santé ?', 'Réglages de l’iPhone → Apps → Santé → Accès aux données et appareils → Orcaloo. Tu peux tout y désactiver.'],
];
const T = { de: ['Datenschutz', 'Hilfe', 'Kontakt', 'Die Kontakt-E-Mail steht hier zum Start der App.'], en: ['Privacy', 'Help', 'Contact', 'The contact email will be listed here when the app launches.'], fr: ['Confidentialité', 'Aide', 'Contact', 'L’e-mail de contact sera indiqué ici au lancement de l’app.'] };

export async function seiten(here, BRAND) {
  const r = await build({ stdin: { contents: "export { LEGAL } from './src/profil/recht.js'; export { t, setzeSprache } from './src/lib/i18n.js';", resolveDir: here }, bundle: true, platform: 'node', format: 'cjs', write: false, jsx: 'automatic', jsxImportSource: 'sprache', alias: { sprache: path.join(here, 'src/lib/jsx') }, loader: { '.webp': 'dataurl' }, define: { 'process.env.CAD_URL': '""', 'process.env.CAD_ESM': '""', 'process.env.FILM': '""' }, logLevel: 'silent' });
  const speicher = { getItem: () => null, setItem() {}, removeItem() {} };
  const fenster = { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), location: { search: '', hash: '', href: 'https://x/', pathname: '/' }, localStorage: speicher, navigator: { language: 'de', languages: ['de'], userAgent: '' } };
  const dok = { documentElement: { lang: 'de', style: {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {} } }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => ({ style: {}, getContext: () => null, setAttribute() {} }) };
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', 'window', 'document', 'localStorage', 'navigator', r.outputFiles[0].text)(mod, mod.exports, createRequire(import.meta.url), fenster, dok, speicher, fenster.navigator);
  const { LEGAL, t, setzeSprache } = mod.exports;
  const e = (v) => String(v).replace(/\u2060/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const teil = (l) => l.map(([a, b]) => `<h2>${e(a)}</h2><p>${e(b)}</p>`).join('\n');
  const blatt = (titel, inhalt) => `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(BRAND.APP_NAME)} · ${e(titel)}</title>
<style>body{margin:0;background:#FBFBFC;color:#1C1C1E;font:17px/1.55 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif}main{max-width:640px;margin:0 auto;padding:40px 22px 80px}h1{font:400 40px/1.05 "New York",ui-serif,Georgia,serif;margin:26px 0 8px}h2{font-size:17px;margin:30px 0 4px}p{margin:0;color:#58585E}a{color:inherit}nav{display:flex;gap:18px;font-size:15px;flex-wrap:wrap}nav a[aria-current]{font-weight:600;text-decoration:none}.js section{display:none}.js section.an{display:block}</style></head>
<body><main><nav id="n"><a href="#de">Deutsch</a><a href="#en">English</a><a href="#fr">Français</a></nav>
${inhalt}
</main><script>document.documentElement.className='js';function z(){var l=(location.hash.slice(1)||navigator.language||'de').slice(0,2);if(!document.getElementById('s-'+l))l='en';document.documentElement.lang=l;document.querySelectorAll('section').forEach(function(s){s.className=s.id==='s-'+l?'an':''});document.querySelectorAll('#n a').forEach(function(a){a.hash==='#'+l?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current')})}addEventListener('hashchange',z);z()</script></body></html>
`;
  const d = [], h = [];
  for (const [i, l] of ['de', 'en', 'fr'].entries()) {
    setzeSprache(l);
    const u = (L) => L.sections.map(([a, b]) => [t(a), t(b)]);
    d.push(`<section id="s-${l}" lang="${l}"><h1>${T[l][0]}</h1><p>${e(BRAND.APP_NAME)} · <a href="hilfe.html#${l}">${T[l][1]}</a></p>${teil(u(LEGAL.privacy))}</section>`);
    h.push(`<section id="s-${l}" lang="${l}"><h1>${T[l][1]}</h1><p>${e(BRAND.APP_NAME)} · <a href="datenschutz.html#${l}">${T[l][0]}</a></p><h2>${T[l][2]}</h2><p>${BRAND.SUPPORT_EMAIL ? `<a href="mailto:${e(BRAND.SUPPORT_EMAIL)}">${e(BRAND.SUPPORT_EMAIL)}</a>` : T[l][3]}</p>${teil(HILFE.map((x) => [x[i * 2], x[i * 2 + 1]]))}<h1>${e(t('AGB'))}</h1>${teil(u(LEGAL.agb))}</section>`);
  }
  fs.writeFileSync(path.join(here, 'datenschutz.html'), blatt('Datenschutz', d.join('\n')));
  fs.writeFileSync(path.join(here, 'hilfe.html'), blatt('Hilfe', h.join('\n')));
}
