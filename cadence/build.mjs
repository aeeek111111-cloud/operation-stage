// Baut aus App.jsx eine eigenständige, sofort lauffähige HTML-Datei.
//   node build.mjs                   → index.html (Fotos vom Unsplash-CDN, Leaflet bei Bedarf vom CDN)
//   node build.mjs --offline-images  → dist/index.html + dist/img/ (Fotos lokal gebündelt, Leaflet inline;
//                                      für Umgebungen ohne externe Bilder und Skripte, z. B. Sandbox-Vorschauen)
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND, CARTO_KEY } from './brand.js';
import { ANALYTICS_CONFIG } from './analytics.js';
import { START_CSS, startHtml } from './src/orca/start.mjs';
import { seiten } from './seiten.mjs';

// Launch-Check: fehlende Pflichtangaben laut ausgeben (Build läuft trotzdem)
for (const [k, v] of [['brand.js → SUPPORT_EMAIL', BRAND.SUPPORT_EMAIL], ['brand.js → LEGAL_RESPONSIBLE', BRAND.LEGAL_RESPONSIBLE], ['analytics.js → ANALYTICS_CONFIG.key', ANALYTICS_CONFIG.key]]) {
  if (!v) console.warn(`⚠  Vor dem Beta-Start eintragen: ${k}`);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const offline = process.argv.includes('--offline-images');
const outDir = process.env.CAD_OUT || (offline ? path.join(here, 'dist') : here);
fs.mkdirSync(outDir, { recursive: true });
const src = ['App.jsx', 'src/ui/kit.jsx', 'src/core/basis.jsx', 'src/core/backend.js'].map((f) => fs.readFileSync(path.join(here, f), 'utf8')).join('\n');
const inlineScript = (code) => code.replace(/<\/script/gi, '<\\/script');

// 1 · Tailwind (nur die Klassen, die App.jsx wirklich nutzt)
const twIn = path.join(here, '.tw-in.css');
const twOut = path.join(here, '.tw-out.css');
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
try {
  execFileSync(path.join(here, 'node_modules/.bin/tailwindcss'), ['-c', path.join(here, 'tailwind.config.cjs'), '-i', twIn, '-o', twOut, '--minify'], { stdio: 'pipe' });
} finally { fs.rmSync(twIn, { force: true }); }
const font = (datei, name, von, bis, nur = '') => `@font-face{font-family:${name};font-style:normal;font-weight:${von} ${bis};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(here, 'src/design', datei)).toString('base64')}) format('woff2')${nur && `;unicode-range:${nur}`}}`;
const schrift = `${font('newsreader.woff2', 'Newsreader', 400, 500)}\n${font('heim.woff2', 'Heim', 400, 400)}\n${font('heim-ext.woff2', 'Heim', 400, 400, 'U+100-151,U+154-17F,U+218-21B')}\n${font('inter.woff2', 'Inter', 100, 900)}\n`;   // eingebettet: kein Abruf bei Google
const css = schrift + fs.readFileSync(twOut, 'utf8');
fs.rmSync(twOut);

// 2a · Der Film des Wochenrückblicks: eigenes Bündel, das erst beim Ansehen geladen wird
const film = await build({ entryPoints: [path.join(here, 'src/film/main.js')], bundle: true, minify: true, format: 'iife', globalName: 'OrcalooFilm', write: false, target: ['es2020', 'safari15'], legalComments: 'none', loader: { '.webp': 'dataurl' } });
fs.writeFileSync(path.join(outDir, 'film.js'), film.outputFiles[0].text);
const FILM = createHash('sha256').update(film.outputFiles[0].text).digest('hex').slice(0, 10);

// 2 · JavaScript-Bundle (React, Framer Motion, Lucide, QR)
const result = await build({
  entryPoints: [path.join(here, 'main.jsx')],
  bundle: true, minify: true, format: 'iife', write: false, jsx: 'automatic', jsxImportSource: 'sprache', alias: { sprache: path.join(here, 'src/lib/jsx') }, // übersetzt Texte beim Zeichnen
  target: ['es2020', 'safari15'], legalComments: 'none', loader: { '.webp': 'dataurl' },
  external: ['http://*'], // nur Testbuilds holen ihren Ersatz-Client von der eigenen Testbank
  define: { // CAD_URL/CAD_ESM: nur für Testbuilds gegen eine lokale Datenbank, sonst leer
    'process.env.NODE_ENV': '"production"', 'process.env.FILM': JSON.stringify(`film.js?v=${FILM}`), 'process.env.CAD_URL': JSON.stringify(process.env.CAD_URL || ''), 'process.env.CAD_ESM': JSON.stringify(process.env.CAD_ESM || ''),
  },
});
const roh = result.outputFiles[0].text; if (!roh.includes('__BAU__')) throw new Error('Kennung des Baus fehlt');
const js = inlineScript(roh.replaceAll('__BAU__', createHash('sha256').update(roh).digest('hex').slice(0, 8))); // steht in Absturzberichten

// 3 · Offline: Fotos lokal bündeln, Leaflet einbetten
let leafletCss = '', leafletJs = '';
if (offline) {
  const ids = [...new Set([...src.matchAll(/'(\d{9,13}-[0-9a-f]{12})'/g)].map((m) => m[1]))];
  const imgDir = path.join(outDir, 'img');
  fs.mkdirSync(imgDir, { recursive: true });
  const wanted = new Set();
  for (const id of ids) {
    const jobs = [
      [`${id}.jpg`, `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=72&fm=jpg`],
      [`${id}-a.jpg`, `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=faces&w=240&h=240&q=70&fm=jpg`],
    ];
    for (const [file, url] of jobs) {
      wanted.add(file);
      const target = path.join(imgDir, file);
      if (!fs.existsSync(target)) execFileSync('curl', ['-sSfL', '--retry', '3', '--max-time', '30', '-o', target, url]);
    }
  }
  for (const f of fs.readdirSync(imgDir)) if (!wanted.has(f)) fs.rmSync(path.join(imgDir, f)); // nicht mehr genutzte Fotos entfernen
  console.log(`Fotos gebündelt: ${ids.length} × 2`);
  const dist = path.join(here, 'node_modules/leaflet/dist');
  leafletCss = `<style>${fs.readFileSync(path.join(dist, 'leaflet.css'), 'utf8')}</style>\n`;
  leafletJs = `<script>${inlineScript(fs.readFileSync(path.join(dist, 'leaflet.js'), 'utf8'))}</script>\n`;
}

// 3b · Leaflet liegt neben der App statt auf einem fremden Server. Die Prüfsummen stehen auch in Karte.jsx.
const LEAFLET = { 'leaflet.js': '20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=', 'leaflet.css': 'p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=' };
for (const [datei, summe] of Object.entries(LEAFLET)) {
  const bytes = fs.readFileSync(path.join(here, 'node_modules/leaflet/dist', datei));
  if (createHash('sha256').update(bytes).digest('base64') !== summe) throw new Error(`${datei}: Prüfsumme passt nicht`);
  fs.writeFileSync(path.join(outDir, datei), bytes);
}

// 4 · Favicon: der Orca
const favicon = `<link rel="icon" type="image/png" href="data:image/png;base64,${fs.readFileSync(path.join(here, 'src/orca/fav.png')).toString('base64')}">\n`;
// PWA & Capacitor: Home-Bildschirm-Icon und Manifest – alle Pfade relativ (kopierbar nach www/)
const pwaLinks = '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="manifest" href="manifest.webmanifest">\n';
const manifest = {
  name: BRAND.APP_NAME, short_name: BRAND.APP_NAME, description: BRAND.TAGLINE, lang: 'de', start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
  background_color: '#FBFBFC', theme_color: '#FBFBFC',
  icons: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
};

// 5 · HTML (Marke aus brand.js, HTML-escaped)
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Der Start-Bildschirm kommt zuerst, die großen Teile (Schriften, Stile, App) danach. So steht der Orca im ersten Bild, auch bei schlechtem Netz.
const satz = JSON.parse(fs.readFileSync(path.join(here, 'src/lib/texte.json'), 'utf8')).find((w) => w[0] === BRAND.TAGLINE) || [BRAND.TAGLINE, BRAND.TAGLINE, BRAND.TAGLINE];
/* Schutzwand des Browsers (Content Security Policy): Es laufen nur unsere eigenen Skripte, erkannt an ihrer Prüfsumme. Selbst wenn jemand ein Skript in einen Namen oder eine
   Nachricht schmuggeln könnte, würde es nicht starten. Und die App spricht nur mit den Servern in dieser Liste, sie kann also nichts woanders hinschicken. */
const SB = new URL(process.env.CAD_URL || 'https://tjyhqmadpuxvghuepexp.supabase.co'); const probe = !!process.env.CAD_URL; const NATIV = 'capacitor://localhost';
const wand = (skripte) => [
  "default-src 'none'", `script-src 'self' ${NATIV} ${skripte.map((x) => `'sha256-${createHash('sha256').update(x).digest('base64')}'`).join(' ')}`, `style-src 'self' ${NATIV} 'unsafe-inline'`, 'font-src data:',
  `img-src 'self' ${NATIV} data: blob: ${SB.origin} https://tile.openstreetmap.org${CARTO_KEY ? ' https://basemaps.cartocdn.com' : ''}${probe ? ' https://foto.test' : ''}`, `media-src 'self' ${NATIV} data: blob:`,
  `connect-src 'self' ${NATIV} data: blob: ${SB.origin} ${SB.origin.replace(/^http/, 'ws')} https://nominatim.openstreetmap.org https://overpass-api.de${ANALYTICS_CONFIG.key ? ` ${ANALYTICS_CONFIG.host}` : ''}`,
  "worker-src 'self' blob:", `manifest-src 'self' ${NATIV}`, "frame-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ');
const html = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<!--WAND-->
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#FBFBFC">
<meta name="color-scheme" content="light">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="${esc(BRAND.APP_NAME)}">
<meta name="description" content="${esc(BRAND.META_DESCRIPTION)}">
<meta property="og:title" content="${esc(BRAND.META_TITLE)}">
<meta property="og:description" content="${esc(BRAND.META_DESCRIPTION)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(BRAND.APP_NAME)}">
<meta name="twitter:card" content="summary">
<title>${esc(BRAND.META_TITLE)}</title>
${favicon}${pwaLinks}<style>
/* Weiße Bühne, schwarze Tinte, Newsreader für Titel und Zahlen, SF Pro für alles Kleine, Liquid Glass nur für das, was man drückt oder was schwebt. */
:root{color-scheme:light}
html,body{margin:0;height:100%;background:#FBFBFC;overflow:hidden;overscroll-behavior:none}
#boot{position:fixed;inset:0;display:grid;place-items:center;color:transparent;font:15px -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif}${START_CSS}</style>
</head>
<body>
${startHtml(satz)}
<style>
${css}
</style>
${leafletCss}<div id="root"><div id="boot">${esc(BRAND.APP_NAME)}</div></div>
${offline ? '<script>window.CADENCE_LOCAL_IMAGES = "img/";</script>\n' : ''}${leafletJs}<script>${js}</script>
</body>
</html>
`;
const skripte = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (!offline && skripte.length !== 2) throw new Error(`${skripte.length} Skripte im HTML, erwartet sind 2 (Start und App)`);
fs.writeFileSync(path.join(outDir, 'index.html'), html.replace('<!--WAND-->', offline ? '' : `<meta http-equiv="Content-Security-Policy" content="${esc(wand(skripte))}">`));
fs.writeFileSync(path.join(outDir, 'manifest.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`);
if (outDir !== here) for (const f of ['apple-touch-icon.png', 'icon-512.png']) fs.copyFileSync(path.join(here, f), path.join(outDir, f));
console.log(`${path.relative(process.cwd(), path.join(outDir, 'index.html'))}: ${(html.length / 1024).toFixed(0)} KB`);
if (outDir === here) await seiten(here, BRAND);
