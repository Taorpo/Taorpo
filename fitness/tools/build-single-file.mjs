// Bundles the app into ONE self-contained HTML fragment (inline CSS + inline script),
// suitable for hosts that wrap a single page in their own document skeleton.
//   node tools/build-single-file.mjs out.html
// No dependencies: a tiny module registry covers the import/export forms this codebase uses.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) { console.error('usage: node tools/build-single-file.mjs <out.html>'); process.exit(1); }

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const mods = walk(join(root, 'js')).filter((p) => p.endsWith('.js')).map((p) => relative(root, p).split('\\').join('/'));

function transform(id, src) {
  const exportsList = [];
  // imports (single or multi-line)
  src = src.replace(/^import\s+([\s\S]*?)\s+from\s+'([^']+)';?[ \t]*$/gm, (_, spec, from) => {
    const target = posix.normalize(posix.join(posix.dirname(id), from));
    if (!mods.includes(target)) throw new Error(`${id}: cannot resolve ${from}`);
    spec = spec.trim();
    if (spec.startsWith('* as ')) return `const ${spec.slice(5).trim()} = __req('${target}');`;
    if (!spec.startsWith('{')) throw new Error(`${id}: default imports are not supported`);
    const inner = spec.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean)
      .map((s) => s.replace(/^(\w+)\s+as\s+(\w+)$/, '$1: $2'));
    return `const { ${inner.join(', ')} } = __req('${target}');`;
  });
  src = src.replace(/^export\s+(async\s+function|function|const|let|class)\s+([\w$]+)/gm, (_, kind, name) => {
    exportsList.push(name);
    return `${kind} ${name}`;
  });
  if (/^export\s/m.test(src)) throw new Error(`${id}: unsupported export form`);
  if (/^import\s/m.test(src)) throw new Error(`${id}: unsupported import form`);
  return `__def('${id}', function () {\n${src}\nreturn { ${exportsList.join(', ')} };\n});`;
}

let js = '"use strict";\nconst __defs = {}, __cache = {};\nfunction __def(id, fn) { __defs[id] = fn; }\nfunction __req(id) { if (!(id in __cache)) { __cache[id] = {}; __cache[id] = __defs[id](); } return __cache[id]; }\n';
for (const id of mods) js += transform(id, readFileSync(join(root, id), 'utf8')) + '\n';
js += "__req('js/main.js');\n";
// Hosted default: follow the viewer's light/dark setting unless the user picks one in Settings.
const before = js;
js = js.replace("theme: ['dark', 'light', 'system'].includes(s.theme) ? s.theme : 'dark',", "theme: ['dark', 'light', 'system'].includes(s.theme) ? s.theme : 'system',");
if (js === before) throw new Error('theme default patch did not apply');
js = js.replace(/<\/script/gi, '<\\/script');

const css = readFileSync(join(root, 'css/app.css'), 'utf8').replace(/<\/style/gi, '<\\/style');
const html = `<title>75-Day Command Center</title>
<meta name="description" content="Personal 75-day training program: workout logging, exercise history, analytics, habits and cardio.">
<style>
${css}
</style>
<div id="app"><noscript>This app needs JavaScript enabled.</noscript></div>
<script>
${js}
</script>
`;
writeFileSync(out, html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB, ${mods.length} modules)`);
