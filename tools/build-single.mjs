// Builds the single-file version, dist/hakoniwa.html.
//   node tools/build-single.mjs
// The program, the presets and the sample data are embedded in one HTML file. It opens with a double-click and can be handed to Colab as it is.
// Only three.js is loaded from a CDN.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'dist'), { recursive: true });
execFileSync(process.execPath, [join(root, 'tools/bundle.mjs'), 'src/app.js', 'dist/hakoniwa.js', '--compact'], { cwd: root, stdio: 'inherit' });

const assets = {};
for (const file of readdirSync(join(root, 'presets'))) if (file.endsWith('.json')) assets['presets/' + file] = JSON.parse(readFileSync(join(root, 'presets', file), 'utf8'));
assets['examples/demo-town/raw.json'] = JSON.parse(readFileSync(join(root, 'examples/demo-town/raw.json'), 'utf8'));

for (const path of ['prompts/AI_BRUSHUP.md', 'prompts/AI_BRUSHUP.ja.md', 'docs/SCENE_SPEC.md', 'docs/SCENE_SPEC.ja.md', 'docs/PRESETS.md', 'docs/PRESETS.ja.md', 'NOTICE.md', 'NOTICE.ja.md']) assets[path] = readFileSync(join(root, path), 'utf8');   // documents that go into the AI kit

const safe = text => text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
let bundle = readFileSync(join(root, 'dist/hakoniwa.js'), 'utf8');
// Compress only the source release. Keep the launcher bundle unchanged:
// its assembly tools depend on exact module boundaries and import lines.
if (process.argv.includes('--source-only')) {
  const { minify } = await import('terser');
  const entry = /\nexport default (\w+);\s*$/.exec(bundle);
  if (!entry) throw Error('No bundle entry');
  const {code} = await minify(bundle.slice(0,entry.index), {
    module:true, compress:false, mangle:false,
    format:{comments:/copyright|licen[cs]e|@preserve|SPDX|https?:|©|CC0|CC[- ]BY|OpenStreetMap|ODbL|出典|^!/i}
  });
  bundle = code + entry[0];
  writeFileSync(join(root,'dist/hakoniwa.js'),bundle);
  execFileSync(process.execPath,['--check',join(root,'dist/hakoniwa.js')]);
}
bundle = bundle.replace(/\nexport default (\w+);\s*$/, '\n$1.boot().catch(error => { document.getElementById("status").textContent = "Could not start. " + error.message; console.error(error); });\n');
let html = readFileSync(join(root, 'index.html'), 'utf8');
// Keep the official artwork, including the small tile over City, available
// from file:// and from embedded builds without another asset request.
const logoPath = 'docs/logo/hakoniwa-city.svg';
const logoSrc = 'src="' + logoPath + '"';
if (!html.includes(logoSrc)) throw new Error('Missing HakoniwaCity header logo');
html = html.replace(logoSrc, 'src="data:image/svg+xml;base64,' + readFileSync(join(root, logoPath)).toString('base64') + '"');
const start = html.indexOf('<script type="module">'), end = html.indexOf('</script>', start) + '</script>'.length;
html = html.slice(0, start)
  + '<script>globalThis.HAKONIWA_ASSETS = ' + safe(JSON.stringify(assets)) + ';</script>\n'
  + '<!--HAKONIWA_START-->\n'
  + '<script type="module">\n' + safe(bundle) + '</script>'
  + html.slice(end);
// The private/local playable assets are optional in the source checkout.
// Keep the raw engine for the hosted ZIP and Colab-style programmatic runs.
const engine = join(root, 'dist/.hakoniwa-engine.html'), target = join(root, 'dist/hakoniwa.html');
writeFileSync(engine, html);
if (!process.argv.includes('--source-only') && existsSync(join(root,'play/character.bin')) && existsSync(join(root,'tools/build-direct.py'))) {
  execFileSync('python3',[join(root,'tools/build-direct.py'),'--repo',root],{cwd:root,stdio:'inherit'});
} else {
  const tmp=target+'.tmp';writeFileSync(tmp,html);renameSync(tmp,target);
  console.log(`dist/hakoniwa.html: ${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB (source engine)`);
}
