// Assembles the whole 3D town from a scene spec and a preset.
import * as THREE from 'three';
import { findJunctions } from './junctions.js';
import { exportSim as exportSimData } from './sim-export.js';
import { buildRoadGraph } from './road-graph.js';
import { buildInterventions } from './interventions.js';
import { buildSurface } from './surface.js';
import { buildGround, buildWater, buildBridges, buildKerbs, buildDeckGuards } from './ground.js';
import { buildRails } from './rails.js';
import { backdropTexture } from './textures.js';
import { claimBridges } from './landmarks.js';
import { buildBuildings } from './buildings.js';
import { buildTrees, buildProps, buildLotEdges, buildShore } from './scatter.js';
import { skyTexture } from './textures.js';
import { buildPrecipitation, buildGlows, buildSpills, timeAt } from './atmosphere.js';
import { lifeTime, buildNearGrass, buildBirds, buildAir, buildMist, buildRainbow, buildSkyShow } from './life.js';

export function buildWorld(scene, preset, options = {}) {
  const t0 = performance.now();
  const surface = buildSurface(scene, preset);
  const city = new THREE.Group();
  city.name = 'City';
  city.userData = { location: scene.name, units: 'metres', size: scene.size, center: scene.center, preset: preset.name,
    attribution: (scene.credits || []).map(c => `${c.text} ${c.link || ''}`.trim()).join(' / '), generator: 'HakoniwaCity', proceduralDetails: true };
  const ground = buildGround(scene, preset, surface, options);
  const water = buildWater(scene, preset, surface);
  claimBridges(scene, surface);                                          // bridges that a landmark builds itself
  const bridges = buildBridges(scene, preset, surface);
  const buildings = buildBuildings(scene, preset, surface);
  const trees = buildTrees(scene, preset, surface, buildings.planters);
  const props = buildProps(scene, preset, surface, buildings);
  const lotEdges = buildLotEdges(scene, preset, surface, buildings.lots);
  const railway = buildRails(scene, preset, surface);
  const deckGuards = buildDeckGuards(preset, surface);                  // (after the railway: its platforms and stairs are decks too)
  city.add(...[ground, bridges, railway, deckGuards, buildKerbs(scene, preset, surface), buildings.group, trees, props, lotEdges, buildShore(scene, preset, surface)].filter(Boolean));   // a town with no water has no shore, one with no railway no trains
  if (water) city.add(water);

  // sky and light (not part of the GLB export)
  const mood = preset.mood, environment = new THREE.Group();
  environment.name = 'Environment';
  const sky = new THREE.Mesh(new THREE.SphereGeometry(scene.size * 4, 32, 16), new THREE.MeshBasicMaterial({ map: skyTexture(mood.skyTop, mood.skyHorizon, mood.clouds, { cloudColor: mood.cloudColor, stars: mood.night && !mood.precipitation }), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.name = 'Sky';
  // Backdrop: a ring of hazy hills and rooftops outside the town, so a street does not end in bare sky and the view gains depth.
  // From high above the diorama look matters more, so it fades out (see update below, by eye height).
  // Off by default. Shown by the page's checkbox (setBackdrop) or by mood.backdrop: true in a preset.
  let backdrop = null, backdropOn = mood.backdrop === true;
  if (mood.backdrop !== false) {
    const R = scene.size * 0.5 * 1.5 + 260, H = R * 0.3, low = surface.terrain.heights.reduce((m, v) => (v < m ? v : m), Infinity) - 8;
    backdrop = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true), new THREE.MeshBasicMaterial({ map: backdropTexture(scene.size), color: mood.skyHorizon, transparent: true, depthWrite: false, fog: false, side: THREE.BackSide }));
    backdrop.position.y = low + H / 2; backdrop.name = 'Distant hills'; backdrop.renderOrder = -5;
    environment.add(backdrop);
  }
  // The land beyond. The town is a square cut out of the map; seen from the air it used to end in a straight edge with nothing past it (a model on
  // a table). An apron carries the ground on from the edge: it starts at the height the edge has, eases down to the level of the low ground within
  // 220 m, and runs flat into the haze from there; where the edge is water the sea carries on instead. It is plain ground with no detail, lit like
  // the rest and lost in the fog with distance: enough for the town to lie in a landscape. Not walked on, not exported. mood.apron: false leaves it out.
  if (mood.apron !== false) {
    const half = scene.size / 2, n = Math.max(8, Math.ceil(scene.size / 6)), rim = [];
    for (let k = 0; k < n; k++) { const t = -half + scene.size * k / n; rim.push([t, -half], [half, t], [-t, half], [-half, -t]); }
    rim.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]));
    const inside = v => Math.max(-half + 1, Math.min(half - 1, v)), hs = rim.map(p => surface.heightAt(inside(p[0]), inside(p[1]))), wl = rim.map(p => surface.classAt(inside(p[0]), inside(p[1])) === 20 ? surface.waterAt(inside(p[0]), inside(p[1])) : NaN);
    // (only the sea carries on: a river or a moat that leaves the square is a few metres of water at the edge, and must not run to the horizon as a wedge)
    { const ocean = (scene.water || []).some(w => w.kind === 'ocean'), stepLen = scene.size / n, m0 = rim.length; if (!ocean) wl.fill(NaN); else for (let i = 0; i < m0; i++) { if (Number.isNaN(wl[i]) || !Number.isNaN(wl[(i + m0 - 1) % m0])) continue; let len = 0; while (len < m0 && !Number.isNaN(wl[(i + len) % m0])) len++; if (len * stepLen < 40) for (let k = 0; k < len; k++) wl[(i + k) % m0] = NaN; } }
    const wet = wl.filter(v => !Number.isNaN(v)), sorted = hs.slice().sort((p, q) => p - q), base = wet.length ? Math.min(...wet) - 0.1 : sorted[Math.floor(sorted.length * 0.15)];
    const G = preset.ground, land = new THREE.Color(G.lot).lerp(new THREE.Color(G.grass), 0.1).lerp(new THREE.Color(mood.fog), 0.5), sea = new THREE.Color(scene.water?.some(w => w.kind === 'ocean') ? (preset.water?.seaColor || '#4f8dab') : (preset.water?.color || '#4a9aa6')).lerp(new THREE.Color('#ffffff'), 0.18).multiplyScalar(1.3);   /* (measured against the town's own sea by day and at dusk: the water there is lighter than its colour, being clear over sand) */
    // (it claims nothing about what is out there: one plain tone of open ground, thinning out to nothing by 700 m, so that the sky's own horizon shows)
    sea.r *= 0.6; sea.g *= 0.91; sea.b *= 1.03;   /* (a middle value: it matches the sea at dusk and is a little pale by day) */
    const rings = [0, 25, 80, 220, 420, 700, scene.size * 3.2], fade = [1, 1, 0.92, 0.62, 0.25, 0, 0], pos = [], col = [], idx = [], ease = t => { t = Math.min(1, t); return t * t * (3 - 2 * t); };
    rings.forEach((d, r) => rim.forEach((p, i) => { const w = !Number.isNaN(wl[i]), k = (half + (w && !d ? -0.5 : d)) / half,   /* (under the sea's own edge the apron starts half a metre inside, or the bare bed shows as a pale strip where the water's mesh stops) */ y = w ? wl[i] - 0.06 : base + (hs[i] - 0.06 - base) * (1 - ease(d / 220)); pos.push(p[0] * k, y, p[1] * k); const c = w ? sea : land; col.push(c.r, c.g, c.b, w ? 1 : fade[r]); }));   /* (the sea does not thin out: it runs on to its own horizon) */
    // (two meshes: the sea is solid and writes depth like any ground, so the finishing passes treat it as ground; the land thins out, so it is drawn as glass)
    const m = rim.length, seaIdx = [], wetAt = i => !Number.isNaN(wl[i % m]); for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < m; i++) { const a = r * m + i, b = r * m + (i + 1) % m, c = a + m, e = b + m; (wetAt(i) && wetAt(i + 1) ? seaIdx : idx).push(a, b, c, b, e, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
    const apron = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); apron.name = 'Land beyond'; apron.frustumCulled = false; apron.renderOrder = -4; environment.add(apron);
    // The sea beyond is the town's own sea carried on: the same water (its material, so the same colour, glints and reflection at every hour) over
    // a bed of sand at the depth it has in the town. A plain blue sheet never matched it: lighter from one side, darker from the other.
    if (seaIdx.length && water?.material) { const bedPos = pos.slice(), top = pos.slice(), uv = [], flow = []; for (let k = 0; k < pos.length; k += 3) { bedPos[k + 1] -= 1.8; top[k + 1] += 0.06; uv.push(pos[k] / 9, pos[k + 2] / 9); flow.push(0, 0); }
      const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(bedPos, 3)); gb.setIndex(seaIdx); gb.computeVertexNormals();
      const bed = new THREE.Mesh(gb, new THREE.MeshLambertMaterial({ color: G.sand || G.lot, side: THREE.DoubleSide })); bed.name = 'Sea bed beyond'; bed.frustumCulled = false; environment.add(bed);
      const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); gs.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gs.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2)); gs.setIndex(seaIdx); gs.computeVertexNormals();
      const seaMesh = new THREE.Mesh(gs, water.material); seaMesh.name = 'Sea beyond'; seaMesh.frustumCulled = false; seaMesh.renderOrder = 1; seaMesh.receiveShadow = false; environment.add(seaMesh); }
  }
  // The real skyline. Where the map carries one (raw.horizon: the angle of the land above the horizon in each direction, from elevation data),
  // the mountains round the town stand where they really are, as hazy silhouettes far off. This is map data, not decoration, so it is shown by
  // default; the invented ring of hills above stays an option and is left off when the real skyline is there.
  let skyline = null;
  if (scene.horizon && Math.max(...scene.horizon.tan) > 0.012) {
    const { tan, step } = scene.horizon, n = tan.length, R = scene.size * 0.5 * 1.5 + 300, low = surface.terrain.heights.reduce((m, v) => (v < m ? v : m), Infinity) - 12, baseY = surface.terrain.heights.reduce((p, q) => p + q, 0) / surface.terrain.heights.length;
    const raw = k => tan[((k % n) + n) % n], smooth = k => raw(k) * 0.7 + (raw(k + 1) + raw(k - 1)) * 0.15;
    const hz = new THREE.Color(mood.skyHorizon), far = new THREE.Color('#5b7189').lerp(hz, 0.22).multiplyScalar(Math.min(1, 0.25 + (hz.r + hz.g + hz.b) / 2.6)), pos = [], col = [], index = [];
    // Three rows: the crest in the blue of distance, the flanks paling quickly, and the foot lost in the haze of the plain (one even tone from
    // top to bottom read as a wall of fog, not as a range).
    for (let k = 0; k <= n * 2; k++) { const f = k / 2, i0 = Math.floor(f), t = Math.max(0, f - i0 < 0.25 ? smooth(i0) : (smooth(i0) + smooth(i0 + 1)) / 2), a = f * step * Math.PI / 180, x = Math.sin(a) * R, z = -Math.cos(a) * R, top = baseY + t * R, mid = baseY + t * R * 0.5;
      const crest = hz.clone().lerp(far, Math.min(1, 0.72 + t * 2.5)), flank = hz.clone().lerp(far, Math.min(0.6, 0.25 + t * 1.6));
      pos.push(x, low, z, x, mid, z, x, top, z); col.push(hz.r, hz.g, hz.b, flank.r, flank.g, flank.b, crest.r, crest.g, crest.b);
      if (k < n * 2) { const b = k * 3; index.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index);
    skyline = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    skyline.name = 'Skyline'; skyline.renderOrder = -6; skyline.frustumCulled = false; environment.add(skyline);
  }
  const hemi = new THREE.HemisphereLight(mood.ambientSky, mood.ambientGround, mood.ambientIntensity);
  const sun = new THREE.DirectionalLight(mood.sunColor, mood.sunIntensity);
  const direction = new THREE.Vector3(...mood.sunDirection).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(options.shadowSize || 4096, options.shadowSize || 4096);
  const range = options.shadowRange || 130;
  let shadowReach = range; const shadowAt = new THREE.Vector3(), lightRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), direction).normalize(), lightUp = new THREE.Vector3().crossVectors(direction, lightRight).normalize();
  Object.assign(sun.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: 1, far: 700 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  environment.add(sky, hemi, sun, sun.target);
  const fog = new THREE.FogExp2(mood.fog, mood.fogDensity);

  // at night, light the windows and signs and let street lamps glow
  const dusk = !mood.night && (preset.conditions?.time === 'evening' || Boolean(mood.precipitation));   // at dusk and in rain or snow, lights come on more modestly
  if (mood.night || dusk) {
    const k = mood.night ? 1 : 0.5;
    city.traverse(o => { for (const m of [o.material].flat()) {
      if (o.name === 'Lanterns') { m.emissive.set('#ff8a4a'); m.emissiveIntensity = 0.9 * k; continue; }
      if (m?.name?.startsWith('l|')) { m.emissive.set('#ffc98a'); m.emissiveIntensity = 0.85 * k; continue; }
      if (m?.name?.startsWith('mg|') && m.userData.lights) { m.emissiveMap = m.userData.lights; m.emissive.set('#ffe9c8'); m.emissiveIntensity = 1.15 * k; m.needsUpdate = true; continue; }   // mirror glass: by day it shows the sky; after dark, the rooms that are lit
      if (m?.name?.startsWith('nl|')) { const [, lit, power] = m.name.split('|'); m.emissive.set(lit); m.emissiveIntensity = (Number(power) || 1) * k; continue; }   // lamps and floodlit steel: their own colour, at their own strength   // paper screens with the lamp lit behind them
      if (!m?.map || m.emissiveMap) continue;
      if (m.name?.startsWith('f|')) { m.emissive.set('#ffffff'); m.emissiveMap = m.map.userData.lit || m.map; m.emissiveIntensity = (m.map.userData.lit ? 1.5 : 0.5) * k; }
      else if (/^[bgpk]\|/.test(m.name || '') && m.map) { m.emissive.set('#ffd2a0'); m.emissiveMap = m.map; m.emissiveIntensity = (m.name[0] === 'p' ? 0.3 : 0.36) * k; }   // landmarks are floodlit after dark: brick, dressed stone, plaster and castle stone glow warm
      else if (o.name === 'Shop rooms') { m.emissive.set('#fff0d2'); m.emissiveMap = m.map; m.emissiveIntensity = 1.1 * k; }               // shops stay lit in the evening
      else if (o.name === 'Window rooms lit') { m.emissive.set('#ffe6bd'); m.emissiveMap = m.map; m.emissiveIntensity = 1.25 * k; }      // rooms with their lights on
      else if (m.name?.startsWith('s|') || o.name === 'Vending machines') { m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = 0.75 * k; }
    } });
    const glows = mood.night ? buildGlows(props.userData.lampHeads || []) : null;
    if (glows) environment.add(glows);
    const spills = buildSpills(buildings.lots, surface, mood.night ? 1 : 0.45);
    if (spills) environment.add(spills);
  }
  const nearLife = options.life === false ? null : buildNearGrass(surface, preset, { scene });
  const birds = options.life === false || mood.night || mood.precipitation ? null : buildBirds(scene.size);
  if (nearLife) environment.add(nearLife);
  if (birds) environment.add(birds);
  const air = options.life === false ? null : buildAir(preset);
  if (air) environment.add(air);
  const mist = options.life === false ? null : buildMist(surface, preset);
  if (mist) environment.add(mist);
  const rainbow = mood.rainbow && direction.y > 0.12 && direction.y < 0.7 ? buildRainbow(direction) : null;   // the rainbow hides below the horizon when the sun is too high
  if (rainbow) environment.add(rainbow);
  const skyShow = options.life === false ? null : buildSkyShow(preset, direction);
  if (skyShow) environment.add(skyShow);
  const precipitation = buildPrecipitation(mood.precipitation);
  if (precipitation) environment.add(precipitation);

  const flow = water?.userData.flow;
  // Small details are only drawn near the viewer (see FineBatch in mesh.js)
  let detailReach = 1;                                                           // 'run lighter' draws small details over a shorter distance
  const culled = []; city.traverse(o => { if (o.userData.cull) culled.push(o); });
  const cull = at => { if (!at) return; for (const o of culled) { const c = o.userData.cull, dx = c.x - at.x, dz = c.z - at.z; const r = c.range * detailReach; o.visible = dx * dx + dz * dz < r * r; } };
  const update = (dt, focus, eye) => {
    cull(eye || focus);
    lifeTime.value += dt;
    railway.userData.update?.(dt);
    props.userData.update?.(dt);                                               // traffic signals
    ground.userData.update?.(focus);
    if (skyline && eye) { const up = eye.y - surface.heightAt(eye.x, eye.z), k = 1 - Math.min(1, Math.max(0, (up - 40) / 120)); skyline.material.opacity = k * k * (3 - 2 * k); skyline.visible = k > 0.01; }
    if (backdrop && !backdropOn) backdrop.visible = false;
    else if (backdrop && eye) { const up = eye.y - surface.heightAt(eye.x, eye.z), k = 1 - Math.min(1, Math.max(0, (up - 22) / 70)); backdrop.material.opacity = k * k * (3 - 2 * k); backdrop.visible = k > 0.01; }
    precipitation?.userData.update(dt, eye || focus || sky.position);
    nearLife?.userData.update(focus); birds?.userData.update(focus); air?.userData.update(dt, eye || focus || sky.position, surface); mist?.userData.update(dt); rainbow?.userData.update(eye || focus || sky.position); skyShow?.userData.update(eye || focus || sky.position);
    if (flow) { const ripple = water.userData.ripple; ripple.offset.x -= dt * 0.021; ripple.offset.y += dt * 0.047; water.userData.update?.(dt); }   // the water pattern is carried along the flow (ground.js); only the ripples move separately
    if (focus) {
      // Where the sun's shadows are drawn. They cover a square that reaches further the further away you look from (so a view from the air has shadows
      // over the whole town, and a walk has sharp ones nearby), pushed forward in the direction you are looking, because what lies behind you is not seen.
      // The square moves in whole steps of one shadow-map pixel, which stops shadow edges from crawling as you walk.
      const far = eye ? Math.hypot(eye.x - focus.x, eye.y - focus.y, eye.z - focus.z) : 0, reach = Math.min(options.shadowMax || 360, Math.max(range, 70 + far * 1.25));
      if (Math.abs(reach - shadowReach) > shadowReach * 0.06) { shadowReach = reach; Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach }); sun.shadow.camera.updateProjectionMatrix(); }
      shadowAt.copy(focus);
      if (eye) { const vx = focus.x - eye.x, vz = focus.z - eye.z, l = Math.hypot(vx, vz); if (l > 0.5) { shadowAt.x += vx / l * shadowReach * 0.32; shadowAt.z += vz / l * shadowReach * 0.32; } }
      const step = 2 * shadowReach / sun.shadow.mapSize.x, u = shadowAt.dot(lightRight), v = shadowAt.dot(lightUp);
      shadowAt.addScaledVector(lightRight, Math.round(u / step) * step - u).addScaledVector(lightUp, Math.round(v / step) * step - v);
      sun.target.position.copy(shadowAt);
      sun.position.copy(shadowAt).addScaledVector(direction, 320);
      sky.position.set(focus.x, 0, focus.z);
    }
  };
  update(0, new THREE.Vector3());
  let triangles = 0, meshes = 0;
  city.traverse(o => { if (o.isMesh) { meshes++; const g = o.geometry, n = (g.index ? g.index.count : g.getAttribute('position').count) / 3; triangles += n * (o.isInstancedMesh ? o.count : 1); } });
  const stats = { buildMs: Math.round(performance.now() - t0), meshes, triangles: Math.round(triangles), trees: trees.userData.count, props: props.userData.count, bridges: surface.bridges.length,
    railway: { tracks: scene.roads.filter(r => r.kind === 'rail').length, viaducts: railway.userData.viaducts || 0, crossings: railway.userData.crossings || 0, stations: railway.userData.stations || 0, platforms: railway.userData.platforms || 0, trains: railway.userData.trains || 0 } };
  const c = preset.conditions || {};
  const look = mood.night ? 'night' : c.weather === 'rain' ? 'rain' : c.weather === 'snow' ? 'snow' : 'sunny';
  const skyTint = { top: mood.skyTop, horizon: mood.skyHorizon, ground: mood.fog, cloud: mood.cloudColor, cover: c.weather === 'cloudy' ? 0.8 : undefined, sunPower: c.time === 'morning' || c.time === 'evening' ? 0.9 : undefined };
  // Move the time of day only (sun direction, light colour, fog). Window lights and the sky are rebuilt on a rebuild
  const previewTime = hour => {
    const T = timeAt(hour, preset.baseMood || mood), k = preset.conditions || {};
    if (railway) railway.userData.hour = hour;                                   // the railway keeps its own hours (no trains in the small hours)
    direction.set(...T.sunDirection).normalize(); lightRight.crossVectors(new THREE.Vector3(0, 1, 0), direction).normalize(); lightUp.crossVectors(direction, lightRight).normalize();
    sun.color.set(T.sunColor); sun.intensity = T.sunIntensity * (k.sunFactor ?? 1);
    hemi.color.set(T.ambientSky); hemi.groundColor.set(T.ambientGround); hemi.intensity = T.ambientIntensity * (k.ambientFactor ?? 1) * (hemi.userData.scale ?? 1);
    fog.color.set(T.fog); backdrop?.material.color.set(T.skyHorizon);
    return T.exposure;
  };
  // Run lighter, for slower computers: small details are drawn only close by, and the shadow map is a quarter of the size.
  const setLight = on => { detailReach = on ? 0.6 : 1; const size = on ? 2048 : (options.shadowSize || 4096); if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; } };
  // For programs that use the town from outside (a simulation of people, a game): where the pedestrian crossings are, and what every level crossing
  // is doing now. pedestrianCrossings: [{ a: [x, z], b: [x, z] }] — the two ends of each crossing's centre line, kerb to kerb.
  // levelCrossings(): [{ id, x, z, down, closed, warning, decks: [{ ax, az, bx, bz, half, top }] }] — call it whenever the state is wanted.
  const pedestrianCrossings = (surface.zebraBands || []).map(b => ({ a: [b[0], b[1]], b: [b[2], b[3]] }));
  const levelCrossings = () => railway?.userData.crossingStates?.() || [];
  // solids(): everything fixed that blocks the way, as circles and segments: [{ kind: 'circle', x, z, r, top } | { kind: 'segment', ax, az, bx, bz, r, top }].
  // Building walls are not in it (ask surface.classAt for those); trains and lowered crossing gates move, and are read from levelCrossings().
  const solids = () => surface.solids.list();
  // signals(time?): [{ id, x, z, cycle, approaches: [{ x, z, from: [dx, dz], group, car: 'green'|'yellow'|'red', walk: 'green'|'blink'|'red', left }] }] —
  // `from` points from the junction out along the road the cars come in on; `left` is the seconds of green or yellow that remain.
  const signals = time => props.userData.signalStates?.(time) || [], setSignalClock = t => props.userData.setSignalClock?.(t);
  // setTrainClock(t) / setClock(t): the trains and crossing gates (and with setClock the signals too) as they stand at time t; null gives the
  // clock back to the town. exportSim(): the town as data for a simulation (format hakoniwa-sim-v1, see docs/SIM_EXPORT.md): { json, grid }.
  const setTrainClock = t => railway?.userData.setClock?.(t), setClock = t => { setTrainClock(t); if (t != null) setSignalClock(t); };
  // setTrainSchedule(schedule): the trains run to a timetable given from outside (see rails.js, setSchedule); null gives them back their own round.
  const setTrainSchedule = schedule => railway?.userData.setSchedule?.(schedule) || false;
  // interventions: put things down, take things away, close roads, work gates — the picture and the state change together (interventions.js).
  let roadGraph = null; const graphNow = () => roadGraph || (roadGraph = buildRoadGraph(scene.roads, scene.size, { overrides: preset.sim?.roads || {}, osm: scene.osm }));
  const changes = buildInterventions({ scene, surface, city, graph: graphNow }); city.add(changes.group);
  const exportSim = ({ horizon = 1800, gridFile } = {}) => { const closures = railway?.userData.closures?.(horizon) || [];
    return exportSimData({ scene, surface, preset }, { junctions: findJunctions(scene), signalTable: props.userData.signalTable, stations: railway?.userData.stationList || [], stationGates: railway?.userData.stationGates || [], gridFile,
      crossings: (railway?.userData.crossingData?.() || []).map((c, i) => ({ x: c.x, z: c.z, decks: c.decks, closures: closures[i] || [], horizon })),
      interventions: changes.api.list(), closedRoads: changes.api.closedRoads(), conditions: { ...(preset.conditions || {}), sunDirection: [direction.x, direction.y, direction.z] } }); };
  return { previewTime, setLight, pedestrianCrossings, levelCrossings, solids, signals, setSignalClock, setTrainClock, setTrainSchedule, setClock, exportSim, interventions: changes.api, setOsm(osm) { scene.osm = osm || null; roadGraph = null; }, setBackdrop(on) { backdropOn = on; }, scene, preset, surface, city, environment, water, fog, fogDensity: mood.fogDensity, look, skyTint, sunDirection: direction, sun, hemi, paintedSky: sky, exposure: mood.exposure ?? 1, update, stats };
}

export function disposeWorld(world) {
  for (const root of [world.city, world.environment]) root.traverse(o => {
    o.geometry?.dispose();
    for (const m of [o.material].flat()) if (m) { m.map?.userData?.lit?.dispose(); m.userData?.detail?.dispose(); for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
  });
}
