// Kein Name ohne Heimat: Ein vergessener Import oder ein verschluckter Codeteil fällt erst auf, wenn jemand genau diese Seite öffnet. Hier fällt er sofort auf.
import test from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
test('jeder benutzte Name ist auch da', () => {
  const p = ts.createProgram([path.join(app, 'main.jsx'), path.join(app, 'src/film/main.js')], { noEmit: true, allowJs: true, checkJs: true, jsx: ts.JsxEmit.Preserve, skipLibCheck: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true, strict: false, lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: ['node'] });
  const FEHLT = new Set([2304, 2305, 2307, 2552, 2614, 18004]);
  const l = p.getSourceFiles().filter((f) => !f.fileName.includes('node_modules')).flatMap((f) => p.getSemanticDiagnostics(f)).filter((d) => FEHLT.has(d.code)).map((d) => `${path.relative(app, d.file!.fileName)}:${d.file!.getLineAndCharacterOfPosition(d.start!).line + 1} ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
  assert.deepEqual(l.filter((x) => !/\.webp|\.png|process/.test(x)), []);
});
