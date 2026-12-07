// Baut aus App.jsx eine eigenständige, sofort lauffähige HTML-Datei.
//   node build.mjs                   → index.html (Fotos vom Unsplash-CDN)
//   node build.mjs --offline-images  → dist/index.html + dist/img/ (Fotos lokal gebündelt,
//                                      für Umgebungen, die keine externen Bilder laden)
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const offline = process.argv.includes('--offline-images');
const outDir = offline ? path.join(here, 'dist') : here;
fs.mkdirSync(outDir, { recursive: true });

// 1 · Tailwind (nur die Klassen, die App.jsx wirklich nutzt)
const twIn = path.join(here, '.tw-in.css');
const twOut = path.join(here, '.tw-out.css');
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync(path.join(here, 'node_modules/.bin/tailwindcss'), ['-c', path.join(here, 'tailwind.config.cjs'), '-i', twIn, '-o', twOut, '--minify'], { stdio: 'pipe' });
const css = fs.readFileSync(twOut, 'utf8');
fs.rmSync(twIn); fs.rmSync(twOut);

// 2 · JavaScript-Bundle (React, Framer Motion, Lucide)
const result = await build({
  entryPoints: [path.join(here, 'main.jsx')],
  bundle: true, minify: true, format: 'iife', write: false, jsx: 'automatic',
  target: ['es2020', 'safari15'], legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

// 3 · Optional: Fotos lokal bündeln
if (offline) {
  const src = fs.readFileSync(path.join(here, 'App.jsx'), 'utf8');
  const ids = [...new Set([...src.matchAll(/'(\d{9,13}-[0-9a-f]{12})'/g)].map((m) => m[1]))];
  const imgDir = path.join(outDir, 'img');
  fs.mkdirSync(imgDir, { recursive: true });
  for (const id of ids) {
    const jobs = [
      [`${id}.jpg`, `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=72&fm=jpg`],
      [`${id}-a.jpg`, `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=faces&w=240&h=240&q=70&fm=jpg`],
    ];
    for (const [file, url] of jobs) {
      const target = path.join(imgDir, file);
      if (!fs.existsSync(target)) execFileSync('curl', ['-sSfL', '--max-time', '30', '-o', target, url]);
    }
  }
  console.log(`Fotos gebündelt: ${ids.length} × 2`);
}

// 4 · HTML
const html = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0D0E11">
<title>CADENCE</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap">
<style>
/* VOICE  quiet luxury: ruhig, edel, exklusiv – Apple × Netflix, kein Fitness-Kitsch
   IDEA   ein Metronom für Menschen: zwei Rhythmen, die sich im selben Takt finden
   PICTURE ein iPhone mit der App CADENCE, eingeleitet vom Intro „CADENCE Pulse“
   COLOUR mattes Anthrazit #0D0E11/#16181D, Platin #E5E7EB/#9CA3AF, Smaragd nur für Garmin-Sync
   TYPE   SF Pro/Inter für die UI, Instrument Serif für Wortmarke und Prompts
   LAYOUT zentrierter Geräterahmen auf mattem Grund; auf dem Handy randlos im Vollbild */
html,body{margin:0;height:100%;background:#08090B;overflow:hidden;overscroll-behavior:none}
#boot{position:fixed;inset:0;display:grid;place-items:center;color:#6B7280;font:14px -apple-system,BlinkMacSystemFont,Inter,sans-serif}
${css}
</style>
</head>
<body>
<div id="root"><div id="boot">CADENCE wird geladen …</div></div>
${offline ? '<script>window.CADENCE_LOCAL_IMAGES = "img/";</script>\n' : ''}<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, 'index.html'), html);
console.log(`${path.relative(process.cwd(), path.join(outDir, 'index.html'))}: ${(html.length / 1024).toFixed(0)} KB`);
