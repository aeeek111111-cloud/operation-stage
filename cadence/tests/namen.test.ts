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

// „// Kommentar“ mitten in einer Zeile verschluckt alles dahinter. Das sieht man dem Code kaum an, die App stürzt aber ab.
const verschluckt = (k: string) => /[;,{}]\s*$/.test(k) && /(\b(const|let) [\w{[]+.* = |[\w.\]]+ = [{[(\w'"!]|[\w.]+\(.*\);|\w+: [\w.!|]+.*, \w+: )/.test(k);
test('kein Code hinter einem Kommentar verschluckt', () => {
  const alle = (d: string): string[] => ts.sys.readDirectory(d, ['.js', '.jsx', '.ts', '.tsx', '.mjs'], ['node_modules', 'ios', 'www', 'store', 'supabase'], undefined);
  const l: string[] = [];
  for (const f of alle(app).filter((x) => !/leaflet|film\.js$/.test(x) || /src/.test(x))) {
    const s = ts.sys.readFile(f)!; const q = ts.createSourceFile(f, s, ts.ScriptTarget.Latest, true); const gesehen = new Set<number>();
    const geh = (n: ts.Node) => { for (const r of [...(ts.getLeadingCommentRanges(s, n.getFullStart()) ?? []), ...(ts.getTrailingCommentRanges(s, n.getEnd()) ?? [])]) if (r.kind === ts.SyntaxKind.SingleLineCommentTrivia && !gesehen.has(r.pos)) { gesehen.add(r.pos); const k = s.slice(r.pos + 2, r.end); const vor = s.slice(s.lastIndexOf('\n', r.pos) + 1, r.pos).trim(); if (vor && verschluckt(k)) l.push(`${path.relative(app, f)}:${q.getLineAndCharacterOfPosition(r.pos).line + 1} ${k.trim().slice(0, 90)}`); } ts.forEachChild(n, geh); };
    geh(q);
  }
  assert.deepEqual(l, []);
  // Diese drei gab es wirklich
  for (const k of ['wer nicht dabei ist, bekommt nur die Zahl coffee: !!r.coffee, drink: 1, participants: r.participants || [],', "Gesichter sehen nur Mitglieder const pending = members.filter((x) => x.status === 'pending');", 'erst wenn alles geladen ist erstes.current = { uid }; if (!v) return;']) assert.ok(verschluckt(k), k);
});
