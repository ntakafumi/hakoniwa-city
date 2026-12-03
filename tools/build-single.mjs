// Builds the single-file version, dist/hakoniwa.html.
//   node tools/build-single.mjs
// The program, the presets and the sample data are embedded in one HTML file. It opens with a double-click and can be handed to Colab as it is.
// Only three.js is loaded from a CDN.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'dist'), { recursive: true });
execFileSync(process.execPath, [join(root, 'tools/bundle.mjs'), 'src/app.js', 'dist/hakoniwa.js'], { cwd: root, stdio: 'inherit' });

const assets = {};
for (const file of readdirSync(join(root, 'presets'))) if (file.endsWith('.json')) assets['presets/' + file] = JSON.parse(readFileSync(join(root, 'presets', file), 'utf8'));
assets['examples/demo-town/raw.json'] = JSON.parse(readFileSync(join(root, 'examples/demo-town/raw.json'), 'utf8'));

for (const path of ['prompts/AI_BRUSHUP.md', 'prompts/AI_BRUSHUP.ja.md', 'docs/SCENE_SPEC.md', 'docs/SCENE_SPEC.ja.md', 'docs/PRESETS.md', 'docs/PRESETS.ja.md', 'NOTICE.md', 'NOTICE.ja.md']) assets[path] = readFileSync(join(root, path), 'utf8');   // documents that go into the AI kit

const safe = text => text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
let bundle = readFileSync(join(root, 'dist/hakoniwa.js'), 'utf8');
bundle = bundle.replace(/\nexport default (\w+);\s*$/, '\n$1.boot().catch(error => { document.getElementById("status").textContent = "Could not start. " + error.message; console.error(error); });\n');
let html = readFileSync(join(root, 'index.html'), 'utf8');
const start = html.indexOf('<script type="module">'), end = html.indexOf('</script>', start) + '</script>'.length;
html = html.slice(0, start)
  + '<script>globalThis.HAKONIWA_ASSETS = ' + safe(JSON.stringify(assets)) + ';</script>\n'
  + '<!--HAKONIWA_START-->\n'
  + '<script type="module">\n' + safe(bundle) + '</script>'
  + html.slice(end);
writeFileSync(join(root, 'dist/hakoniwa.html'), html);
console.log(`dist/hakoniwa.html: ${(html.length / 1024).toFixed(0)} KB`);
