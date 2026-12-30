import {walkingEntrances} from './arrival.js';
import {mountSoundPanel} from './sound-panel.js';
import { mountStudyPanel } from './study-panel.js';
import { normaliseCenter } from './coordinates.js';
import { selectedPlace } from './local-details.js';
import { solarPanel } from './solar-panel.js';
import { pointInPolygon } from './geo.js';
import { inRegion, regionalData, prepareRegion } from './regional.js';
import { tokyoPoints } from './tokyo-las.js';
// The page's controls, and the flow fetch → scene spec → 3D build.
import { fontsReady } from './fonts.js';
import { geocode, fetchRaw, localBuildingDetails } from './fetch.js';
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

export async function boot({sound:sharedSound=null}={}) {
  const start = globalThis.HAKONIWA_START || {};                    // an embedding page can set the first place and the language
  if (start.lang) setLanguage(start.lang);
  let lastStatus = ['status.loading', {}];
  const status = (key, values = {}) => { lastStatus = [key, values]; byId('status').textContent = key.includes('.') && !key.includes(' ') ? t(key, values) : key; };
  if (location.protocol.startsWith('http')) await loadLandmarkPacks();
  const audio=mountSoundPanel(sharedSound);
  const sound=audio.sound;
  const game = createGame(byId('view'), { sound, finish: 'real', onStatus: status, onAutoLight: (_step, fps) => {
    status('status.autoShadow', { fps }); } });
  const sunlight=solarPanel();
  const state = { raw: null, scene: null, world: null, candidates: [] };
  const lab=mountStudyPanel(game,sunlight,download,async settings=>{
    sunlight.restore(settings);
    if(state.world&&state.lightPreset&&game.relight(makeLook(state.lightPreset,sunlight.setPlace(state.scene))))showFacts();
    else await rebuild();
  });
  globalThis.hakoniwa = { game, state, registerLandmarks, registerBuilder, listLandmarks, study:lab.study, refreshStudy:lab.refresh };                            // so the console and automated tests can reach it

  // Choices and labels. Call this again when the language changes.
  const selects = [['preset', PRESETS, 'preset', 'japan-city'], ['policy', Object.keys(WALK_POLICIES), 'policy', 'free'], 
    ['weather', Object.keys(WEATHERS), 'weather', 'clear'], ['season', ['auto',...Object.keys(SEASONS)], 'season', 'auto'], ['finish', ['real', 'crisp', 'takabounce', 'anime', 'plain'], 'finish', 'real']];
  function showFacts() {
    if (!state.world) return;
    const s = state.world.stats, scene = state.scene;
    byId('facts').textContent = t('facts', { size: scene.size, buildings: scene.buildings.length, roads: (sceneSummary(scene).roadLength / 1000).toFixed(1), bridges: s.bridges, trees: s.trees, polygons: Math.round(s.triangles / 1000), seconds: (s.buildMs / 1000).toFixed(1) });
    const nMapped=scene.buildings.filter(b=>b.mappedFields?.length).length;
    if(nMapped) byId('facts').textContent += ' | '+t('mapped.count',{n:nMapped});
    if (game.gpu.name) byId('facts').textContent += ' | ' + game.gpu.name + (game.gpu.software ? ' ⚠' : '');
    byId('facts').title = game.gpu.software ? t('gpu.software') : game.gpu.integrated ? t('gpu.integrated') : '';
  }
  let avatarNote;
  function showAvatarNote(key, values = {}) {
    avatarNote = [key, values];
    byId('avatar-note').textContent = t(key, values);
  }
  function refreshEntrances() {
    const select=byId('entrance-site'),current=select.value;
    const sites=walkingEntrances(state.world?.surface);
    select.replaceChildren(...sites.map(site=>new Option(
      getLanguage()==='en' && site.names?.length ? site.names.at(-1):site.name,site.id)));
    byId('entrance-row').hidden=!sites.length;
    if(sites.some(s=>s.id===current))select.value=current;
  }
  byId('entrance-visit').onclick=()=>{
    if(!game.visitEntrance(byId('entrance-site').value))return status('entry.failed');
    game.canvas.focus();
  };
  function applyLanguage() {
    refreshEntrances();
    if (avatarNote) showAvatarNote(...avatarNote);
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
    status(...lastStatus); showFacts(); advancedLabels(); sunlight.update();
    audio.language();lab.language();
  }
  byId('language').replaceChildren(...Object.entries(LANGUAGES).map(([value, label]) => new Option(label, value)));
  byId('language').value = getLanguage();
  byId('language').onchange = () => { setLanguage(byId('language').value); applyLanguage(); };
  applyLanguage();

  const regionOptions=()=>({...Object.fromEntries(['commercial','plateau','aerial','points'].map(k=>[k,byId(k).checked])),streetTrees:true});
  const report=key=>{ byId('region-report').textContent=t('region.'+key); };
  const refreshShops = byId('refresh-shops');
  function makeLook(preset,settings) {
    const look = applyConditions(preset, settings);
    // "More settings": override the preset's values (clouds and haze are multipliers; train count and viaduct height are used as given)
    const trains = Number(byId('trains').value), rail = { ...(look.props.railway || {}), viaductHeight: Number(byId('viaduct').value) };
    if (trains >= 0) rail.trains = trains;
    look.mood = { ...look.mood, clouds: Math.round((look.mood.clouds || 0) * Number(byId('clouds').value)), fogDensity: look.mood.fogDensity * Number(byId('fog').value) };
    look.props = { ...look.props, railway: rail };
    look.trees = { ...look.trees, street: { ...look.trees.street, amount: Number(byId('street-trees').value) } };
    look.showShopNames = byId('shop-names').checked;
    look.architecturalDetail = byId('realism').checked;
    return look;
  }
  let buildNumber=0;
  async function rebuild() {
    const build=++buildNumber;
    refreshShops.hidden = true;
    if (!state.raw && !state.scene) return;
    state.raw=normaliseCenter(state.raw);
    status('status.building');
    await new Promise(resolve => setTimeout(resolve, 30));           // let the message show first
    const preset = await loadPreset(byId('preset').value);
    if(build!==buildNumber)return;
    const scene = state.raw ? buildScene(state.raw, preset,regionOptions()) : state.scene;
    const regional = inRegion(state.raw?.center);
    byId('regional-panel').hidden=!regional;
    if(regional) {
      const count=fn=>scene.buildings.filter(fn).length;
      byId('region-report').textContent=t('region.report',{p:count(b=>b.heightSource==='plateau'),r:count(b=>b.roofPlanes),a:count(b=>b.roofSample),l:count(b=>b.heightSource==='points')});
    }
    state.scene = scene;
    const previous = state.world;
    const look=makeLook(preset,sunlight.setPlace(scene));
    state.lightPreset=preset;
    await fontsReady;                        // the sign faces (fonts.js) must be there before the first sign is painted
    if(build!==buildNumber)return;
    if (previous) disposeWorld(previous);   // free the old town's buffers and textures before the new one is built, so the two are never both held by the graphics card
    state.world = buildWorld(scene, look);
    const source = state.raw || state.scene, keep = Boolean(previous) && state.builtFrom === source;   // when only the look changed and the place is the same, the character and camera stay put
    state.builtFrom = source;
    game.setWorld(state.world, { keep });
    refreshEntrances();
    game.setPolicy(byId('policy').value);
    lab.bind(state.world,keep);
    if (scene.extras?.models?.length) await game.loadModels(scene.extras.models);
    byId('title').textContent = scene.name;
    byId('credit').replaceChildren(...(scene.credits || []).map(c => Object.assign(document.createElement('a'), { href: c.link || '#', target: '_blank', rel: 'noopener', textContent: c.text })));
    showFacts();
    for (const id of ['save-scene', 'save-raw', 'save-glb', 'save-kit', 'record', 'photo']) byId(id).disabled = false;
    byId('save-raw').disabled = !state.raw;
    if(byId('commercial').checked && /open[- ]meteo/i.test(state.raw?.terrain?.source||'')) status('region.removed');
    else status('status.play');
    game.canvas.focus();
  }
  const guard = fn => async (...args) => { try { await fn(...args); } catch (error) { console.error(error); status('status.failed', { message: error.message }); } };

  refreshShops.onclick = guard(rebuild);
  let request=0;
  async function loadRegion(file) {
    const raw=state.raw;
    if(!inRegion(raw?.center)) return;
    const token=++request;
    const previous=raw.regional;
    report('busy');
    try {
      const extra=file?{points:await tokyoPoints(file,raw)}:await regionalData(raw,regionOptions());
      if(raw!==state.raw||token!==request) return;
      if(!Object.values(extra).some(x=>x?.rows?.length||x?.vegetation?.length)) return report('empty');
      if(file) byId('points').checked=true;
      raw.regional={...raw.regional,...extra};
      await rebuild();
    } catch(error) {
      if(raw===state.raw&&token===request) {
        if(previous!==raw.regional){raw.regional=previous;await rebuild();}
        report('empty');
      }
    }
  }
  byId('region-load').onclick=()=>loadRegion();
  byId('las').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)loadRegion(file);};
  for(const id of ['plateau','points','aerial']) byId(id).onchange=guard(async()=>{
    if(state.raw?.regional) await rebuild();
  });
  byId('commercial').onchange=guard(async()=>{
    const safe=byId('commercial').checked;
    byId('global-dem').disabled=safe;
    if(safe) byId('global-dem').checked=false;
    if(state.raw) await rebuild();
    if(safe && /open[- ]meteo/i.test(state.raw?.terrain?.source||'')) status('region.removed');
    if(safe && !state.raw && /open[- ]meteo/i.test(state.scene?.terrain?.source||'')) {
      byId('commercial').checked=false;byId('global-dem').disabled=false;status('region.block');
    }
  });
  for (const id of ['weather', 'season', 'preset', 'realism', 'shop-names']) byId(id).onchange = guard(rebuild);
  sunlight.bind(guard(async()=>{
    if(!state.world || !state.lightPreset || state.builtFrom!==(state.raw||state.scene))return rebuild();
    const look=makeLook(state.lightPreset,sunlight.update());
    if(!game.relight(look))return rebuild();
    showFacts();
  }),settings=>{
    if(state.world && state.lightPreset)game.previewTime(settings.time,makeLook(state.lightPreset,settings));
  });
  if (start.lighting) sunlight.restore(start.lighting);
  byId('search').onclick = guard(async () => {
    const query = byId('place').value.trim();
    if (!query) return status('status.needPlace');
    const search = byId('search'), list = byId('candidates');
    if (search.disabled) return;
    search.disabled = true;
    list.hidden = true;
    list.replaceChildren();
    state.candidates = [];
    status('status.searching');
    try {
      const matches = await geocode(query);
      if (byId('place').value.trim() !== query) return status('status.needPlace');
      state.candidates = matches;
    } finally { search.disabled = false; }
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
    const selected=selectedPlace(state.candidates[byId('candidates').value],lat,lon);
    const name = selected?.name || '';
    byId('generate').disabled = true;
    try {
      if(!(lat>-85 && lat<85 && lon>=-180 && lon<=180)) return status('fetch.badLatLon');
      if(!(size>=100 && size<=1000)) return status('fetch.badSize');
      const next = await fetchRaw({ lat, lon, size, name, allowGlobal: !byId('commercial').checked && byId('global-dem').checked, log: status }).catch(()=>null);
      if(!next){
        if(!state.world) {
          state.raw=await loadJSON('examples/demo-town/raw.json');
          state.scene=null;
          await rebuild();
          return status('region.sample');
        }
        return status('region.keep');
      }
      if (selected?.countryCode) next.countryCode=selected.countryCode;
      state.raw=next;
      state.scene=null;
      await rebuild();
      if(inRegion(state.raw.center)) void loadRegion();
      { const raw = state.raw; raw.osmReady?.then(osm => { if (state.raw !== raw) return; if (osm) { if (state.scene) {
        refreshShops.hidden = state.scene.osm === osm || !(osm.buildingDetails?.length || osm.businesses?.length || osm.sites?.length || osm.parkAreas?.length || osm.parkTracks?.length || osm.rides?.length ||
          osm.nodes?.some(n => n.kind.startsWith('station') || n.kind==='entrance' || n.kind==='bus_stop') ||
          osm.ways?.some(w => w.crosswalk || w.busOnly));
        state.scene.osm = osm;
      } state.world?.setOsm?.(osm); status('status.osmArrived', { ways: osm.ways.filter(w => w.lanes != null || w.maxspeed != null).length }); } else status('fetch.osmTagsMissing'); }); } }
    finally { byId('generate').disabled = false; }
  });
  byId('sample').onclick = guard(async () => { status('status.sample'); state.raw = await loadJSON('examples/demo-town/raw.json'); state.scene = null; await rebuild(); });
  byId('policy').onchange = () => { game.setPolicy(byId('policy').value); game.canvas.focus(); };
  byId('reflect').onchange = () => { game.setReflections(byId('reflect').checked); game.canvas.focus(); };
  if (game.gpu.software) { byId('light').checked = true; game.setLight(true); game.setReflections(false); }   // no graphics chip at all: start light
  const lock = byId('quality-lock');
  lock.onchange = () => {
    byId('light').disabled = lock.checked;
    byId('light').checked = false;
    game.setQualityLock(lock.checked);
    game.setFinish(byId('finish').value);
    game.setReflections(byId('reflect').checked);
    game.canvas.focus();
  };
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
  byId('district-view').onclick = () => {
    if(!game.world)return;
    const {world,camera,controls,player}=game;
    const radius=Math.min(82,world.scene.size*.27), run=radius*.78;
    const delta=camera.position.clone().sub(controls.target);
    delta.y=0;
    if(delta.lengthSq()<.01)delta.set(.6,0,1);
    delta.normalize();
    const at=player.position;
    // Keep street direction and the avatar position. Check nearby roof
    // heights along the view, including raised parts above the street.
    let height=radius;
    for(let d=run;d>run*.36;d-=3){
      const x=at.x+d*delta.x,z=at.z+d*delta.z;
      const ground=world.surface.heightAt(x,z);
      for(const b of world.scene.buildings){
        if(b.style?.hide||!(b.height+ground+4>at.y+height*d/run))continue;
        if(pointInPolygon(x,z,b.rings))height=(ground+b.height-at.y+4)*run/d;
      }
    }
    game.setCamera('orbit');
    controls.target.copy(at);
    camera.position.copy(at).addScaledVector(delta,run);
    camera.position.y+=Math.min(radius*2,height);
    controls.update();
    game.canvas.focus();
  };
  byId('orbit').onclick = () => game.setCamera('orbit');
  byId('follow').onclick = () => { game.setCamera('follow'); game.canvas.focus(); };
  byId('reset').onclick = () => { game.resetPosition(); game.canvas.focus(); };
  byId('turn').onclick = () => game.turnAvatar();
  // Display-only exposure. Keep each loaded material's original linear colour.
  const avatarColours = new Map();
  const avatarLight = byId('avatar-ev');
  avatarLight.oninput = () => {
    byId('avatar-ev-label').textContent = avatarLight.value;
    for (const [mat, base] of avatarColours) mat.color.copy(base).multiplyScalar(2 ** Number(avatarLight.value));
  };
  let avatarRequest = 0;
  const loadCharacter = async file => {
    const request = ++avatarRequest;
    const source = await file.arrayBuffer();
    if (request !== avatarRequest) return;
    status('status.avatarLoading');
    const found = await game.loadAvatar(source, { height: Number(byId('avatar-height').value) || 1.7 });
    if (!found || request !== avatarRequest) return;
    avatarColours.clear();
    game.player.traverseVisible(o => {
      if (o.isMesh) for (const mat of [o.material].flat()) if (mat?.color) avatarColours.set(mat, mat.color.clone());
    });
    avatarLight.value='0'; avatarLight.oninput();
    byId('avatar-light-row').hidden=false;
    byId('turn').disabled = false;
    const report = states => status('status.avatarLoaded', {
      list: states?.length ? states.map(name => t('motion.' + name)).join(', ') : t('status.avatarNone')
    });
    const { names, assigned, assign } = game.avatarMotions;
    const panel = byId('avatar-motions'), rows = byId('motion-options');
    rows.replaceChildren();
    panel.hidden = !names.length;
    panel.open = names.length > 0 && !found.length;
    for (const [state, index] of Object.entries(assigned)) {
      const label = document.createElement('label'), name = document.createElement('span');
      name.dataset.i18n = 'motion.' + state;
      name.textContent = t(name.dataset.i18n);
      const select = document.createElement('select');
      select.id = 'motion-' + state;
      select.add(new Option('—', '-1'));
      names.forEach((text, i) => select.add(new Option((i + 1) + ' · ' + (text || '…'), String(i))));
      select.value = String(index);
      select.onchange = () => report(assign(state, Number(select.value)));
      label.append(name, select);
      rows.append(label);
    }
    report(found);
    if (file.name) showAvatarNote('avatar.active', { name: file.name });
    // Embeddings may switch from a saved view to the character. Notify
    // them only after the GLB has loaded and never expose the file.
    byId('avatar').dispatchEvent(new Event('avatarready'));
    return true;
  };
  // Both the local file picker and a drop feed the existing GLB loader.
  // The creator link never receives the current scene or the selected file.
  const selectAvatar = guard(async files => {
    if (files.length !== 1 || !/\.glb$/i.test(files[0].name)) {
      showAvatarNote('avatar.invalid');
      return;
    }
    await loadCharacter(files[0]);
  });
  byId('avatar').onchange = event => {
    const files = Array.from(event.target.files);
    event.target.value = '';
    if (files.length) selectAvatar(files);
  };
  const bridge = byId('avatar-bridge');
  bridge.ondragover = event => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    bridge.classList.add('drop');
  };
  bridge.ondragleave = event => {
    if (!bridge.contains(event.relatedTarget)) bridge.classList.remove('drop');
  };
  bridge.ondrop = event => {
    event.preventDefault();
    bridge.classList.remove('drop');
    selectAvatar(Array.from(event.dataTransfer.files));
  };
  byId('open-json').onchange = guard(async event => {
    const file = event.target.files[0];
    if (!file) return;
    const data = JSON.parse(await file.text());
    if(data.format===SCENE_FORMAT && byId('commercial').checked && /open[- ]meteo/i.test(data.terrain?.source||'')){
      event.target.value='';
      return status('region.block');
    }
    if (data.format === SCENE_FORMAT) { state.scene = data; state.raw = null; sunlight.restore(data.lighting); if (PRESETS.includes(data.preset)) byId('preset').value = data.preset; }
    else if (data.format === 'hakoniwa-raw-v1') { state.raw = data; state.scene = null; }
    else if (Array.isArray(data.elements) && state.raw?.center) {
      event.target.value = '';
      const items=localBuildingDetails(data,...state.raw.center);
      if(!items.length) throw new Error(t('mapped.empty'));
      const combined=new Map((state.raw.localBuildingDetails || []).map(d=>[d.id,d]));
      for(const item of items) combined.set(item.id,item);
      state.raw.localBuildingDetails=[...combined.values()];
      if(!state.raw.credits?.some(c=>c.text?.includes('OpenStreetMap'))) {
        (state.raw.credits ||= []).push({text:'© OpenStreetMap contributors',link:'https://www.openstreetmap.org/copyright'});
      }
    }
    else if (data.format === LANDMARK_FORMAT) { registerLandmarks(data.landmarks || []); if (!state.raw && !state.scene) { event.target.value = ''; return; } }   // a landmark pack: add its landmarks, then build the town again so they appear
    else throw new Error(t('status.badJson'));
    event.target.value = '';
    await rebuild();
  });
  function rawForExport(){
    const raw=state.raw;
    if(!raw) return raw;
    const safe=prepareRegion({...raw,regional:null},regionOptions());
    safe.regional=Object.fromEntries(Object.entries(raw.regional||{}).filter(([key])=>regionOptions()[key]));
    return safe;
  }
  const stem = () => (state.scene?.name || 'hakoniwa').split(',')[0].trim().replace(/[\\/:*?"<>|\s]+/g, '_') || 'hakoniwa';
  byId('save-scene').onclick = () => download(new Blob([JSON.stringify({...state.scene,lighting:sunlight.snapshot()})], { type: 'application/json' }), stem() + '.scene.json');
  byId('save-raw').onclick = () => download(new Blob([JSON.stringify(rawForExport())], { type: 'application/json' }), stem() + '.raw.json');
  byId('save-kit').onclick = guard(async () => {
    const name = byId('preset').value, files = [{ name: 'START_HERE.md', data: startHere(state.scene, name) }, { name: 'scene.json', data: JSON.stringify({...state.scene,lighting:sunlight.snapshot()}) }, { name: 'preset.json', data: JSON.stringify(await loadPreset(name), null, 2) }];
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
  byId('toggle').onclick = () => {
    const closed = byId('panel').classList.toggle('closed');
    byId('toggle').textContent = t(closed ? 'panel.open' : 'panel.close');
    // A focused button consumes Space. Closing settings hands movement back to the street.
    if (closed && game.world) game.canvas.focus({preventScroll:true});
  };

  // A hosted edition can switch between packaged maps without rebuilding
  // the renderer, reloading an avatar, or registering a second set of keys.
  async function showTown(raw, lighting) {
    if (!raw || raw.format !== 'hakoniwa-raw-v1' || !Array.isArray(raw.center)
        || raw.center.length !== 2 || !raw.center.every(Number.isFinite)) throw Error(t('status.badJson'));
    if (game.recording) throw Error(t('status.recording'));
    if (lighting) sunlight.restore(lighting);
    state.raw = raw;
    state.scene = null;
    await rebuild();
  }
  if (start.raw) { state.raw = start.raw; await guard(rebuild)(); }
  else if (start.place) {                                            // given a place name, search and build from the first match
    byId('place').value = start.place; if (start.size) byId('size').value = start.size;
    await byId('search').onclick();
    if (state.candidates.length) byId('generate').click();
  } else if (start.lat != null) { byId('lat').value = start.lat; byId('lon').value = start.lon; if (start.size) byId('size').value = start.size; byId('generate').click(); }
  else status('status.start');

  // Optional same-origin starter for a hosted edition. A local selection wins.
  if (start.avatar && !avatarRequest && location.protocol.startsWith('http')) {
    try {
      const url = new URL(start.avatar, location.href);
      if (url.origin !== location.origin) return { loadCharacter, showTown };
      const response = await fetch(url, { redirect: 'error' });
      if (response.ok && !avatarRequest) await loadCharacter(response);
    } catch (error) { console.warn('Optional starter character unavailable', error); }
  }
  return { loadCharacter, showTown };
}
