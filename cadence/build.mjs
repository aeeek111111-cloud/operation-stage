// Baut aus App.jsx eine eigenständige, sofort lauffähige HTML-Datei.
//   node build.mjs                   → index.html (Fotos vom Unsplash-CDN, Leaflet bei Bedarf vom CDN)
//   node build.mjs --offline-images  → dist/index.html + dist/img/ (Fotos lokal gebündelt, Leaflet inline;
//                                      für Umgebungen ohne externe Bilder und Skripte, z. B. Sandbox-Vorschauen)
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND } from './brand.js';
import { ANALYTICS_CONFIG } from './analytics.js';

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
const css = fs.readFileSync(twOut, 'utf8');
fs.rmSync(twOut);

// 2 · JavaScript-Bundle (React, Framer Motion, Lucide, QR)
const result = await build({
  entryPoints: [path.join(here, 'main.jsx')],
  bundle: true, minify: true, format: 'iife', write: false, jsx: 'automatic',
  target: ['es2020', 'safari15'], legalComments: 'none',
  define: { // CAD_URL/CAD_ESM: nur für Testbuilds gegen eine lokale Datenbank, sonst leer
    'process.env.NODE_ENV': '"production"', 'process.env.CAD_URL': JSON.stringify(process.env.CAD_URL || ''), 'process.env.CAD_ESM': JSON.stringify(process.env.CAD_ESM || ''),
  },
});
const js = inlineScript(result.outputFiles[0].text);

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

// 4 · Favicon aus dem Metronom-A der Wortmarke
const grab = (name) => (src.match(new RegExp(`const ${name} = "([^"]+)"`)) || [])[1];
const body = grab('A_BODY'), needle = grab('A_NEEDLE');
const favicon = body && needle
  ? `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="114" fill="#FBF9F4"/><g transform="translate(-100 108) scale(.677)" fill="#161618"><path d="${body}"/><path d="${needle}"/></g></svg>`)}">\n`
  : '';
// PWA & Capacitor: Home-Bildschirm-Icon und Manifest – alle Pfade relativ (kopierbar nach www/)
const pwaLinks = '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="manifest" href="manifest.webmanifest">\n';
const manifest = {
  name: BRAND.APP_NAME, short_name: BRAND.APP_NAME, description: BRAND.TAGLINE, lang: 'de', start_url: './', scope: './', display: 'standalone',
  background_color: '#FBF9F4', theme_color: '#FBF9F4',
  icons: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
};

// 5 · HTML (Marke aus brand.js, HTML-escaped)
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const html = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#FBF9F4">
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
${favicon}${pwaLinks}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" data-cad-fonts href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap">
<style>
/* VOICE   stilles Apple-Niveau: warm, ruhig, präzise – Sport als gemeinsamer Rhythmus, nicht als Leistungsschau
   IDEA    ein Metronom für Menschen: zwei Rhythmen, die im selben Takt laufen
   PICTURE ein iPhone mit der App: Liquid-Glass-Karten auf Alabaster, Morgenlicht in Sand & Salbei
   COLOUR  Alabaster #FBF9F4, Tinte #161618, Sand #DFD9CD, Salbei #DFD9CD; Grün #5E7158 nur für „Watch connected“
   TYPE    SF Pro (-apple-system, Fallback Inter) für die UI, Instrument Serif für Claims und Prompts
   LAYOUT  zentrierter Titan-Geräterahmen am Desktop; auf dem Handy randlos im Vollbild mit Safe Areas */
:root{color-scheme:light}
html,body{margin:0;height:100%;background:#FBF9F4;overflow:hidden;overscroll-behavior:none}
#boot{position:fixed;inset:0;display:grid;place-items:center;color:transparent;font:15px -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;letter-spacing:.32em}
${css}
</style>
${leafletCss}</head>
<body>
<div id="root"><div id="boot">${esc(BRAND.APP_NAME)}</div></div>
${offline ? '<script>window.CADENCE_LOCAL_IMAGES = "img/";</script>\n' : ''}${leafletJs}<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, 'index.html'), html);
fs.writeFileSync(path.join(outDir, 'manifest.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`);
if (outDir !== here) for (const f of ['apple-touch-icon.png', 'icon-512.png']) fs.copyFileSync(path.join(here, f), path.join(outDir, f));
console.log(`${path.relative(process.cwd(), path.join(outDir, 'index.html'))}: ${(html.length / 1024).toFixed(0)} KB`);
