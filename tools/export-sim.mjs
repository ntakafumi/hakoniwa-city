// The export for simulation, without opening the page by hand: builds a town in a browser that shows no window, and writes the same files the
// "Export for simulation" button gives.
//
//   node tools/export-sim.mjs --place "八王子駅" --size 1000 --out out/hachioji
//   node tools/export-sim.mjs --lat 35.6556 --lon 139.3389 --size 500 --out out/hachioji
//   node tools/export-sim.mjs --raw examples/demo-town/raw.json --out out/demo        (no map server is asked: the saved map is opened)
//
// Written to --out:  <name>.raw.json  (the map as it was received: open it again with --raw and the same town comes back)
//                    <name>.sim.json and <name>.sim.grid.bin  (see docs/SIM_EXPORT.md)
// The town is built twice when it is fetched: once as the page does, and once more from the saved map after OpenStreetMap's attributes (signals,
// lanes, speeds, station entrances) have arrived, so that what is written never depends on how fast that answer came. The same place, size and
// answers from the map servers give the same fingerprint; so does --raw with the same file.
//
// Needs the `playwright` package and its Chromium (npm i -D playwright && npx playwright install chromium). Options: --name <file stem>,
// --wait <seconds to wait for OpenStreetMap's attributes, 120>, --horizon <seconds of signal and train timetable>, --page <another hakoniwa.html>.
// HAKONIWA_VENDOR=<folder>: take three.js from that folder in place of the CDN (for a machine with no network; use it with --raw).
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { dirname, resolve, join, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = {}; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) args[a.slice(2)] = process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] == null ? true : process.argv[++i]; }
const fail = message => { console.error(message); process.exit(1); };
if (!args.out || !(args.place || args.raw || (args.lat && args.lon))) fail('usage: node tools/export-sim.mjs (--place <name> | --lat <deg> --lon <deg> | --raw <raw.json>) [--size <100-1000 m>] --out <folder> [--name <stem>]');
let chromium; try { ({ chromium } = await import('playwright')); } catch { fail('The "playwright" package is needed:  npm i -D playwright && npx playwright install chromium'); }

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), pagePath = resolve(args.page || join(root, 'dist', 'hakoniwa.html'));
await access(pagePath).catch(() => fail(`${pagePath} is missing (run: npm run build)`));
const out = resolve(args.out); await mkdir(out, { recursive: true });
const wait = Number(args.wait || 120) * 1000, BUILD = 15 * 60 * 1000;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', e => console.error('page error:', String(e).slice(0, 400)));
  await page.addInitScript('window.hakoniwaNoAutoLight = true; window.HAKONIWA_START = {lang:"ja"};');
  if (process.env.HAKONIWA_VENDOR) await page.route('**/cdn.jsdelivr.net/**', async route => { const name = route.request().url().split('/').pop();
    try { let body = await readFile(join(process.env.HAKONIWA_VENDOR, name), 'utf8'); if (!['three.module.js', 'three.core.js'].includes(name)) body = body.replaceAll("'./three.module.js'", "'three'").replaceAll("'./BufferGeometryUtils.js'", "'three/addons/utils/BufferGeometryUtils.js'"); await route.fulfill({ status: 200, contentType: 'text/javascript', body }); }
    catch { await route.fulfill({ status: 404, body: '' }); } });
  await page.goto(pathToFileURL(pagePath).href);
  await page.waitForFunction('globalThis.hakoniwa && hakoniwa.game', null, { timeout: 120000 });
  const built = async () => { await page.waitForFunction("document.getElementById('facts').textContent.length > 0 && hakoniwa.state.world", null, { timeout: BUILD }); return page.innerText('#facts'); };
  const open = async file => { await page.evaluate("document.getElementById('facts').textContent = ''"); await page.setInputFiles('#open-json', file); return built(); };
  let name = args.name, rawFile;
  if (args.raw) { rawFile = resolve(args.raw); console.log('opening', rawFile); console.log(await open(rawFile)); name ||= basename(rawFile).replace(/(\.raw)?\.json$/, ''); if (name === 'raw') name = basename(dirname(rawFile)); }
  else {
    if (args.size) await page.fill('#size', String(args.size));
    if (args.place) { await page.fill('#place', String(args.place)); await page.click('#search');
      await page.waitForFunction("hakoniwa.state.candidates && (hakoniwa.state.candidates.length > 0 || /\\S/.test(document.getElementById('status').textContent))", null, { timeout: 60000 });
      await page.waitForFunction("document.getElementById('lat').value !== '' || !hakoniwa.state.candidates.length", null, { timeout: 60000 }).catch(() => {});
      if (!(await page.inputValue('#lat'))) fail(`No place found for "${args.place}": ${await page.innerText('#status')}`);
      console.log('place:', await page.evaluate("hakoniwa.state.candidates[document.getElementById('candidates').value]?.name || ''")); }
    else { await page.fill('#lat', String(args.lat)); await page.fill('#lon', String(args.lon)); }
    await page.evaluate("document.getElementById('facts').textContent = ''"); await page.click('#generate'); console.log(await built());
    // OpenStreetMap's attributes come after the town is up; they are waited for (not for ever), and the town is then built again from the whole map
    const osm = await page.evaluate(ms => Promise.race([hakoniwa.state.raw.osmReady.then(o => o ? 'arrived' : 'none'), new Promise(r => setTimeout(() => r('late'), ms))]), wait);
    console.log("OpenStreetMap's attributes:", osm === 'arrived' ? 'arrived' : osm === 'none' ? 'not given by the server (the town is built by rule where they are missing)' : `not here after ${wait / 1000} s (built without them)`);
    name ||= String(args.place || `${args.lat},${args.lon}`).replace(/[\\/:*?"<>|\s]+/g, '_');
    rawFile = join(out, `${name}.raw.json`); await writeFile(rawFile, await page.evaluate('JSON.stringify(hakoniwa.state.raw)'));
    console.log(await open(rawFile));
  }
  if (args.raw) await writeFile(join(out, `${name}.raw.json`), await readFile(rawFile));
  const gridFile = `${name}.sim.grid.bin`;
  const result = await page.evaluate(([gridFile, horizon]) => { const { json, grid } = hakoniwa.state.world.exportSim({ gridFile, ...(horizon ? { horizon } : {}) }); const bytes = new Uint8Array(grid.buffer, grid.byteOffset, grid.byteLength); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768)); return { json: JSON.stringify(json), grid: btoa(s), fingerprint: json.meta?.fingerprint, checks: Object.fromEntries(Object.entries(json.checks || {}).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])) }; }, [gridFile, args.horizon ? Number(args.horizon) : 0]);
  await writeFile(join(out, `${name}.sim.json`), result.json); await writeFile(join(out, gridFile), Buffer.from(result.grid, 'base64'));
  console.log('fingerprint', result.fingerprint); console.log('checks', JSON.stringify(result.checks));
  console.log('written:', [`${name}.raw.json`, `${name}.sim.json`, gridFile].map(f => join(out, f)).join('  '));
} finally { await browser.close(); }
