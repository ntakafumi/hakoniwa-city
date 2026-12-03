// The page's controls, and the flow fetch → scene spec → 3D build.
import { geocode, fetchRaw } from './fetch.js';
import { buildScene, sceneSummary, SCENE_FORMAT } from './spec.js';
import { buildWorld, disposeWorld } from './world.js';
import { mergePreset } from './merge.js';
import { createGame } from './play.js';
import { WALK_POLICIES } from './surface.js';
import { applyConditions, TIMES, WEATHERS, SEASONS } from './atmosphere.js';
import { t, getLanguage, setLanguage, LANGUAGES } from './i18n.js';
import { makeZip } from './zip.js';
import { registerLandmarks, registerBuilder, listLandmarks } from './landmarks.js';

// Landmark packs are plain JSON files: { "format": "hakoniwa-landmarks-v1", "landmarks": [ ... ] } (see docs/LANDMARKS.md).
// Those named in landmarks/index.json are read when the page starts (when it is served over http; the single-file build has the Japan pack inside
// and takes others through "Open JSON"). A pack that is missing or wrong is skipped: it can never stop the app.
export const LANDMARK_FORMAT = 'hakoniwa-landmarks-v1';
export async function loadLandmarkPacks(base = 'landmarks/') {
  const loaded = [];
  try { const index = await (await fetch(base + 'index.json')).json();
    for (const name of index.packs || []) { try { const pack = await (await fetch(base + name)).json(); if (pack.format === LANDMARK_FORMAT) { registerLandmarks(pack.landmarks || []); loaded.push(name); } } catch (error) { console.warn('landmark pack skipped:', name, error); } }
  } catch { /* no landmarks folder: nothing to add */ }
  return loaded;
}

// Where this is published. Change it when you use a fork (it goes into the notes of the AI kit).
export const REPOSITORY = 'https://github.com/ntakafumi/hakoniwa-city';
const KIT_DOCS = ['prompts/AI_BRUSHUP.md', 'prompts/AI_BRUSHUP.ja.md', 'docs/SCENE_SPEC.md', 'docs/SCENE_SPEC.ja.md', 'docs/PRESETS.md', 'docs/PRESETS.ja.md', 'NOTICE.md', 'NOTICE.ja.md'];

// Presets listed on the page. Put presets/name.json in place and add the name here (its label is 'preset.name' in i18n.js).
export const PRESETS = ['japan-city', 'kyoto', 'storybook'];
const byId = id => document.getElementById(id);

async function loadJSON(path) {
  const inline = globalThis.HAKONIWA_ASSETS?.[path];              // in the single-file version the JSON is embedded in the HTML
  if (inline) return structuredClone(inline);
  const response = await fetch(new URL(path, document.baseURI));
  if (!response.ok) throw new Error(t('fetch.jsonError', { path, status: response.status }));
  return response.json();
}
async function loadText(path) {
  const inline = globalThis.HAKONIWA_ASSETS?.[path];
  if (typeof inline === 'string') return inline;
  const response = await fetch(new URL(path, document.baseURI));
  if (!response.ok) throw new Error(t('fetch.jsonError', { path, status: response.status }));
  return response.text();
}
const startHere = (scene, preset) => `# HakoniwaCity AI kit / AI に渡す一式

Town: ${scene.name || '(unnamed)'} / ${scene.size} m / preset "${preset}"

This folder is what you hand to an AI agent to refine this town. Start with prompts/AI_BRUSHUP.md (日本語: prompts/AI_BRUSHUP.ja.md).
このフォルダは、この箱庭を AI に磨いてもらうための一式です。prompts/AI_BRUSHUP.ja.md から読んでください。

| Stage / 段階 | Give the AI / AI に渡すもの |
|---|---|
| A: colours and details / 色と小物 | preset.json, docs/PRESETS.md |
| B: landmarks and fixes / 名所と手直し | scene.json, docs/SCENE_SPEC.md, preset.json |
| C: replace a landmark with a model / 名所をモデルに | scene.json, docs/SCENE_SPEC.md, your reference photos |
| D: real materials / 本物の質感 | the whole program (below) / プログラム一式（下記） |

## The program / プログラム本体

Stage D needs the source code. Download it and give the folder to an AI coding agent together with the stage D prompt.
段階 D ではソースコードが要ります。下からダウンロードし、段階 D の依頼文と一緒に、コーディングできる AI に渡してください。

- ZIP: ${REPOSITORY}/archive/refs/heads/main.zip
- git: git clone ${REPOSITORY}.git
- Page / ページ: ${REPOSITORY}

## Files / 中身

- scene.json — this town's blueprint (open it again with "Open JSON") / この箱庭の設計図（「JSON を開く」で読み込める）
- preset.json — the look settings in use, fully expanded / 使っている見た目の設定（すべての項目を展開済み）
- prompts/ — the prompts, stages A to D / 依頼文（段階 A〜D）
- docs/ — formats of scene.json and presets / 書式の説明
- NOTICE.md — licences and data credits. Read it before publishing a town built from a real place.
  ライセンスとデータの出典。実在の場所の箱庭を公開する前に読んでください。

scene.json of a real place contains map data (© OpenStreetMap contributors, ODbL, and others listed in its "credits").
実在の場所の scene.json には地図データが入っています（出典は "credits" の項目にあります）。
`;

export async function loadPreset(name) {
  const preset = await loadJSON(`presets/${name}.json`);
  return preset.extends ? mergePreset(await loadPreset(preset.extends), preset) : preset;
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export async function boot() {
  const start = globalThis.HAKONIWA_START || {};                    // an embedding page can set the first place and the language
  if (start.lang) setLanguage(start.lang);
  let lastStatus = ['status.loading', {}];
  const status = (key, values = {}) => { lastStatus = [key, values]; byId('status').textContent = key.includes('.') && !key.includes(' ') ? t(key, values) : key; };
  if (location.protocol.startsWith('http')) await loadLandmarkPacks();
  const game = createGame(byId('view'), { onStatus: status, onAutoLight: (step, fps) => { byId('light').checked = true; status(step === 1 ? 'status.autoLight' : 'status.autoPlain', { fps }); } });
  const state = { raw: null, scene: null, world: null, candidates: [] };
  globalThis.hakoniwa = { game, state, registerLandmarks, registerBuilder, listLandmarks };                            // so the console and automated tests can reach it

  // Choices and labels. Call this again when the language changes.
  const selects = [['preset', PRESETS, 'preset', 'japan-city'], ['policy', Object.keys(WALK_POLICIES), 'policy', 'free'], 
    ['weather', Object.keys(WEATHERS), 'weather', 'clear'], ['season', Object.keys(SEASONS), 'season', 'spring'], ['finish', ['takabounce', 'anime', 'plain'], 'finish', 'takabounce']];
  function showFacts() {
    if (!state.world) return;
    const s = state.world.stats, scene = state.scene;
    byId('facts').textContent = t('facts', { size: scene.size, buildings: scene.buildings.length, roads: (sceneSummary(scene).roadLength / 1000).toFixed(1), bridges: s.bridges, trees: s.trees, polygons: Math.round(s.triangles / 1000), seconds: (s.buildMs / 1000).toFixed(1) });
    if (game.gpu.name) byId('facts').textContent += ' | ' + game.gpu.name + (game.gpu.software ? ' ⚠' : '');
    byId('facts').title = game.gpu.software ? t('gpu.software') : game.gpu.integrated ? t('gpu.integrated') : '';
  }
  function applyLanguage() {
    document.documentElement.lang = getLanguage();
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    byId('place').placeholder = t('panel.placePlaceholder');
    game.canvas.setAttribute('aria-label', t('canvas.label'));
    for (const [id, keys, prefix, first] of selects) {
      const el = byId(id), current = el.value || first;
      el.replaceChildren(...keys.map(key => new Option(t(`${prefix}.${key}`) === `${prefix}.${key}` ? key : t(`${prefix}.${key}`), key)));
      el.value = current;
    }
    byId('toggle').textContent = t(byId('panel').classList.contains('closed') ? 'panel.open' : 'panel.close');
    status(...lastStatus); showFacts(); advancedLabels();
  }
  byId('language').replaceChildren(...Object.entries(LANGUAGES).map(([value, label]) => new Option(label, value)));
  byId('language').value = getLanguage();
  byId('language').onchange = () => { setLanguage(byId('language').value); applyLanguage(); };
  applyLanguage();

  async function rebuild() {
    if (!state.raw && !state.scene) return;
    status('status.building');
    await new Promise(resolve => setTimeout(resolve, 30));           // let the message show first
    const preset = await loadPreset(byId('preset').value);
    const scene = state.raw ? buildScene(state.raw, preset) : state.scene;
    state.scene = scene;
    const previous = state.world;
    const look = applyConditions(preset, { time: Number(byId('time').value), weather: byId('weather').value, season: byId('season').value });
    // "More settings": override the preset's values (clouds and haze are multipliers; train count and viaduct height are used as given)
    const trains = Number(byId('trains').value), rail = { ...(look.props.railway || {}), viaductHeight: Number(byId('viaduct').value) };
    if (trains >= 0) rail.trains = trains;
    look.mood = { ...look.mood, clouds: Math.round((look.mood.clouds || 0) * Number(byId('clouds').value)), fogDensity: look.mood.fogDensity * Number(byId('fog').value) };
    look.props = { ...look.props, railway: rail };
    look.trees = { ...look.trees, street: { ...look.trees.street, amount: Number(byId('street-trees').value) } };
    if (previous) disposeWorld(previous);   // free the old town's buffers and textures before the new one is built, so the two are never both held by the graphics card
    state.world = buildWorld(scene, look);
    const source = state.raw || state.scene, keep = Boolean(previous) && state.builtFrom === source;   // when only the look changed and the place is the same, the character and camera stay put
    state.builtFrom = source;
    game.setWorld(state.world, { keep });
    game.setPolicy(byId('policy').value);
    if (scene.extras?.models?.length) await game.loadModels(scene.extras.models);
    byId('title').textContent = scene.name;
    byId('credit').replaceChildren(...(scene.credits || []).map(c => Object.assign(document.createElement('a'), { href: c.link || '#', target: '_blank', rel: 'noopener', textContent: c.text })));
    showFacts();
    for (const id of ['save-scene', 'save-raw', 'save-glb', 'save-kit', 'record', 'photo']) byId(id).disabled = false;
    byId('save-raw').disabled = !state.raw;
    status('status.play');
    game.canvas.focus();
  }
  const guard = fn => async (...args) => { try { await fn(...args); } catch (error) { console.error(error); status('status.failed', { message: error.message }); } };

  for (const id of ['time', 'weather', 'season', 'preset']) byId(id).onchange = guard(rebuild);
  const showTime = () => { const h = Number(byId('time').value) % 24; byId('time-label').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`; };
  byId('time').oninput = () => { showTime(); game.previewTime(Number(byId('time').value)); };      // while dragging, only the sun and light move; on release the window lights and sky are rebuilt too
  showTime();
  byId('search').onclick = guard(async () => {
    const query = byId('place').value.trim();
    if (!query) return status('status.needPlace');
    status('status.searching');
    state.candidates = await geocode(query);
    const list = byId('candidates');
    list.replaceChildren(...state.candidates.map((c, i) => new Option(c.name, i)));
    list.hidden = !state.candidates.length;
    if (!state.candidates.length) return status('status.noCandidates');
    list.onchange();
    status('status.pick');
  });
  byId('place').onkeydown = event => { if (event.key === 'Enter') byId('search').click(); };
  byId('candidates').onchange = () => { const c = state.candidates[byId('candidates').value]; if (c) { byId('lat').value = c.lat; byId('lon').value = c.lon; } };
  byId('generate').onclick = guard(async () => {
    const lat = Number(byId('lat').value), lon = Number(byId('lon').value), size = Number(byId('size').value);
    if (!byId('lat').value || !byId('lon').value) return status('status.needLatLon');
    const name = state.candidates[byId('candidates').value]?.name || '';
    byId('generate').disabled = true;
    try { state.raw = await fetchRaw({ lat, lon, size, name, allowGlobal: byId('global-dem').checked, log: status }); state.scene = null; await rebuild();
      { const raw = state.raw; raw.osmReady?.then(osm => { if (state.raw !== raw) return; if (osm) { if (state.scene) state.scene.osm = osm; state.world?.setOsm?.(osm); status('status.osmArrived', { ways: osm.ways.filter(w => w.lanes != null || w.maxspeed != null).length }); } else status('fetch.osmTagsMissing'); }); } }
    finally { byId('generate').disabled = false; }
  });
  byId('sample').onclick = guard(async () => { status('status.sample'); state.raw = await loadJSON('examples/demo-town/raw.json'); state.scene = null; await rebuild(); });
  byId('policy').onchange = () => { game.setPolicy(byId('policy').value); game.canvas.focus(); };
  byId('reflect').onchange = () => { game.setReflections(byId('reflect').checked); game.canvas.focus(); };
  if (game.gpu.software) { byId('light').checked = true; game.setLight(true); game.setReflections(false); }   // no graphics chip at all: start light
  byId('light').onchange = () => { game.setLight(byId('light').checked); game.canvas.focus(); };
  function advancedLabels() {
    byId('clouds-label').textContent = '×' + Number(byId('clouds').value).toFixed(1); byId('fog-label').textContent = '×' + Number(byId('fog').value).toFixed(1); byId('street-trees-label').textContent = '×' + Number(byId('street-trees').value).toFixed(1);
    byId('trains-label').textContent = Number(byId('trains').value) < 0 ? t('panel.auto') : byId('trains').value; byId('viaduct-label').textContent = Number(byId('viaduct').value).toFixed(1) + ' m';
  }
  for (const id of ['clouds', 'fog', 'street-trees', 'trains', 'viaduct']) { byId(id).oninput = advancedLabels; byId(id).onchange = () => { advancedLabels(); rebuild(); game.canvas.focus(); }; }
  advancedLabels();
  byId('backdrop').onchange = () => { game.setBackdrop(byId('backdrop').checked); game.canvas.focus(); };
  byId('finish').onchange = () => { game.setFinish(byId('finish').value); byId('outline-row').hidden = byId('finish').value !== 'anime'; game.canvas.focus(); };
  byId('outline').oninput = () => game.setOutline(Number(byId('outline').value));
  byId('orbit').onclick = () => game.setCamera('orbit');
  byId('follow').onclick = () => { game.setCamera('follow'); game.canvas.focus(); };
  byId('reset').onclick = () => { game.resetPosition(); game.canvas.focus(); };
  byId('turn').onclick = () => game.turnAvatar();
  byId('avatar').onchange = guard(async event => {
    const file = event.target.files[0];
    if (!file) return;
    status('status.avatarLoading');
    const found = await game.loadAvatar(await file.arrayBuffer(), { height: Number(byId('avatar-height').value) || 1.7 });
    byId('turn').disabled = false;
    status('status.avatarLoaded', { list: found?.length ? found.map(name => t('motion.' + name)).join(', ') : t('status.avatarNone') });
    event.target.value = '';
  });
  byId('open-json').onchange = guard(async event => {
    const file = event.target.files[0];
    if (!file) return;
    const data = JSON.parse(await file.text());
    if (data.format === SCENE_FORMAT) { state.scene = data; state.raw = null; if (PRESETS.includes(data.preset)) byId('preset').value = data.preset; }
    else if (data.format === 'hakoniwa-raw-v1') { state.raw = data; state.scene = null; }
    else if (data.format === LANDMARK_FORMAT) { registerLandmarks(data.landmarks || []); if (!state.raw && !state.scene) { event.target.value = ''; return; } }   // a landmark pack: add its landmarks, then build the town again so they appear
    else throw new Error(t('status.badJson'));
    event.target.value = '';
    await rebuild();
  });
  const stem = () => (state.scene?.name || 'hakoniwa').split(',')[0].trim().replace(/[\\/:*?"<>|\s]+/g, '_') || 'hakoniwa';
  byId('save-scene').onclick = () => download(new Blob([JSON.stringify(state.scene)], { type: 'application/json' }), stem() + '.scene.json');
  byId('save-raw').onclick = () => download(new Blob([JSON.stringify(state.raw)], { type: 'application/json' }), stem() + '.raw.json');
  byId('save-kit').onclick = guard(async () => {
    const name = byId('preset').value, files = [{ name: 'START_HERE.md', data: startHere(state.scene, name) }, { name: 'scene.json', data: JSON.stringify(state.scene) }, { name: 'preset.json', data: JSON.stringify(await loadPreset(name), null, 2) }];
    for (const path of KIT_DOCS) files.push({ name: path, data: await loadText(path) });
    const folder = stem() + '-ai-kit';
    download(makeZip(files.map(f => ({ name: `${folder}/${f.name}`, data: f.data }))), folder + '.zip');
    status('status.kitSaved');
  });
  byId('photo').onclick = guard(async () => { const blob = await game.takePhoto((state.scene.credits || []).map(c => c.text)); if (blob) { download(blob, `${stem()}_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`); status('status.photoSaved'); } game.canvas.focus(); });
  game.canvas.addEventListener('keydown', event => { if (event.code === 'KeyP' && !byId('photo').disabled) byId('photo').click(); });
  // Photo mode: hide the panel and the bar at the bottom, leaving only the view. The field of view can be changed too
  const photoMode = on => { document.body.classList.toggle('photo', on); if (on) status('status.photoMode'); game.canvas.focus(); };
  byId('photo-mode').onclick = () => photoMode(true);
  window.addEventListener('keydown', event => { if (event.target.tagName === 'INPUT' && event.target.type === 'text') return; if (event.code === 'KeyH') photoMode(!document.body.classList.contains('photo')); else if (event.code === 'Escape') photoMode(false); });
  byId('blur').oninput = () => game.setBlur(Number(byId('blur').value));
  byId('fov').oninput = () => { byId('fov-label').textContent = byId('fov').value + '°'; game.setFov(Number(byId('fov').value)); };
  // where the character stands, in the bottom bar (the same x and z the export and the notes use), and a box to go to a place by those numbers
  setInterval(() => { const p = game?.player?.position, el = byId('where'); if (el) el.textContent = state.world && p ? `x ${Math.round(p.x)}, z ${Math.round(p.z)}${p.y - state.world.surface.heightAt(p.x, p.z) > 1.5 ? ' ↑' : ''}` : ''; }, 300);
  { const go = () => { const m = byId('goto').value.match(/-?\d+(?:\.\d+)?/g); if (!m || m.length < 2 || !state.world) return status('status.gotoBad'); const ok = game.goTo(Number(m[0]), Number(m[1]), m[2] != null ? Number(m[2]) : null); if (ok) status('status.went', { x: Math.round(game.player.position.x), z: Math.round(game.player.position.z) }); };
    byId('goto-go').onclick = go; byId('goto').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); }); byId('goto').addEventListener('keyup', e => e.stopPropagation()); }
  byId('save-sim').onclick = guard(async () => { if (!state.world) return; const { json, grid } = state.world.exportSim({ gridFile: stem() + '.sim.grid.bin' }); download(new Blob([JSON.stringify(json)], { type: 'application/json' }), stem() + '.sim.json'); download(new Blob([grid], { type: 'application/octet-stream' }), stem() + '.sim.grid.bin'); status('status.simSaved'); });
  byId('save-glb').onclick = guard(async () => { status('status.glbExporting'); download(new Blob([await game.exportGLB()], { type: 'model/gltf-binary' }), stem() + '.glb'); status('status.glbSaved'); });
  byId('record').onclick = guard(async () => {
    const rec = game.startRecording((state.scene.credits || []).map(c => c.text));
    byId('record').disabled = true; byId('stop').disabled = false;
    status('status.recording');
    game.canvas.focus();
    const blob = await rec.done;
    byId('record').disabled = false; byId('stop').disabled = true;
    if (blob) { download(blob, stem() + (blob.type.includes('mp4') ? '.mp4' : '.webm')); status('status.recordSaved'); }
  });
  byId('stop').onclick = () => game.recording?.stop();
  byId('toggle').onclick = () => { const closed = byId('panel').classList.toggle('closed'); byId('toggle').textContent = t(closed ? 'panel.open' : 'panel.close'); };

  if (start.raw) { state.raw = start.raw; await guard(rebuild)(); }
  else if (start.place) {                                            // given a place name, search and build from the first match
    byId('place').value = start.place; if (start.size) byId('size').value = start.size;
    await byId('search').onclick();
    if (state.candidates.length) byId('generate').click();
  } else if (start.lat != null) { byId('lat').value = start.lat; byId('lon').value = start.lon; if (start.size) byId('size').value = start.size; byId('generate').click(); }
  else status('status.start');
}
