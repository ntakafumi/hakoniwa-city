// Checks before uploading to GitHub.  node tools/publish-check.mjs
//  1. the tests pass  2. the single-file version is up to date  3. no real map data or character is among the files to publish  4. no file is too large
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), problems = [], notes = [];
const run = (...args) => execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
// Every source file must at least parse. (The tests do not load the modules that need a browser, so a slip in one of those used to pass unnoticed.)
for (const name of readdirSync(join(root, 'src')).filter(n => n.endsWith('.js'))) { try { execFileSync(process.execPath, ['--check', join(root, 'src', name)], { stdio: 'pipe' }); } catch (error) { problems.push(`src/${name} does not parse: ` + String(error.stderr || error.message).trim().split('\n').slice(0, 4).join(' ')); } }
try { run('tests/smoke.mjs'); run('tests/shop-context.mjs'); run('tests/regional.mjs'); notes.push('Tests: passed'); } catch (error) { problems.push('Tests failed: ' + (error.stdout || error.message).trim().split('\n').pop()); }

const before = existsSync(join(root, 'dist/hakoniwa.html')) ? readFileSync(join(root, 'dist/hakoniwa.html'), 'utf8') : '';
if(before.includes('HAKONIWA_DIRECT_PAYLOAD')) {
  console.error('dist/hakoniwa.html is the local full playable artifact with separately licensed assets. Do not commit it to the source repository. Use the approved release artifact; for a source-only publishing check use a separate clean source checkout or explicitly build --source-only.');
  process.exit(1);
}
run('tools/build-single.mjs','--source-only');
if (readFileSync(join(root, 'dist/hakoniwa.html'), 'utf8') !== before) notes.push('dist/hakoniwa.html was rebuilt (commit it too)');
else notes.push('Single-file build: up to date');

const ignoredAll = readFileSync(join(root, '.gitignore'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const ignored = ignoredAll.filter(rule => !rule.startsWith('!'));
const kept = ignoredAll.filter(rule => rule.startsWith('!')).map(rule => rule.slice(1));          // "!" rules bring a file back (the README's demo video)
const keep = path => kept.some(rule => rule.includes('*') ? path.startsWith(rule.split('*')[0]) && path.endsWith(rule.split('*')[1]) : path === rule);
const skip = path => !keep(path) && ignored.some(rule => rule.endsWith('/') ? (path + '/').startsWith(rule) || path.split('/').includes(rule.slice(0, -1)) : rule.startsWith('*.') ? path.endsWith(rule.slice(1)) : path === rule);
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name), path = relative(root, full).split('\\').join('/');
    if (name === '.git' || skip(path)) continue;
    if (statSync(full).isDirectory()) walk(full); else files.push([path, statSync(full).size]);
  }
})(root);
for (const [path, size] of files) {
  // Images and videos in docs are intentional. Never ship a playable character.
  if (/\.(?:glb|gltf|vrm)$/i.test(path)) problems.push(path + ' contains a model');
  if (/\.(?:html?|m?js|json|ipynb)$/i.test(path)) {
    const content=readFileSync(join(root,path),'utf8');
    if (/Z2xURgIAAA[A-Za-z0-9+/]{16}|data:model\/gltf-(?:binary|json)\s*;base64,/i.test(content))
      problems.push(path + ' embeds a glTF asset');
  }
  if (size > (path.startsWith('docs/media/') ? 16 : 5) * 1024 * 1024) problems.push(`${path} is too large (${(size / 1048576).toFixed(1)} MB)`);
  if (/\.(json)$/.test(path) && !path.startsWith('presets/') && path !== 'package.json') {
    const text = readFileSync(join(root, path), 'utf8');
    if (/OpenStreetMap contributors|国土地理院|Open-Meteo/.test(text)) problems.push(`${path} contains real map or elevation data. Check NOTICE.md before publishing it, or move it to examples-local/`);
  }
}
if (!ignored.includes('examples-local/')) problems.push('.gitignore does not list examples-local/');
for (const need of ['LICENSE', 'NOTICE.md', 'NOTICE.ja.md', 'README.md', 'README.ja.md', 'dist/hakoniwa.html', 'colab/HakoniwaCity_Colab.ipynb', 'examples/demo-town/raw.json', '.github/workflows/test.yml'])
  if (!files.some(([p]) => p === need)) problems.push(`${need} is missing`);
const total = files.reduce((s, [, size]) => s + size, 0);
console.log(notes.map(n => '- ' + n).join('\n'));
console.log(`- Files to be published: ${files.length}, ${(total / 1048576).toFixed(1)} MB in total`);
if (problems.length) { console.log('\nTo fix:\n' + problems.map(p => 'x ' + p).join('\n')); process.exit(1); }
console.log('\nNo problems found. Follow docs/PUBLISHING.md to upload.');
