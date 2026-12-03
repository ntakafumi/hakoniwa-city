// Builds the buildings. The map supplies only an outline and (sometimes) a height,
// so roofs, windows, entrances, signs, balconies and the rest are filled in plausibly by rules for each building kind.
import * as THREE from 'three';
import { buildLandmarks, registerLandmarks } from './landmarks.js';
import { drawLatticeTower, towerNest } from './landmark-builders.js';
import './landmarks/castle.js';
import './landmarks/station.js';
import './landmarks/palace.js';
import './landmarks/skyscraper.js';
import './landmarks/pavilion.js';
import './landmarks/skyring.js';
import './landmarks/parliament.js';
import './landmarks/bridge.js';
import { JAPAN } from './landmarks/japan.js';
registerLandmarks(JAPAN);
import { ringArea, centroid, orientedBox, pointInRing, pointInPolygon, distToSegment, rng, hash2 } from './geo.js';
import { Batch, FineBatch, CellQuads, addRoomDepth } from './mesh.js';
import { facadeTexture, roofTexture, signTexture, awningTexture, windowAtlasTexture, shopAtlasTexture, shade, HOUSE_WINDOWS, castleStoneTexture, brickTexture, ashlarTexture, patinaTexture, plasterTexture, grimeTexture, goldLeafTexture, timberTexture, lanternTexture, paintTexture, dragonTexture, tabletTexture, ruinTexture, mirrorGlassTexture, castConcreteTexture } from './textures.js';
import { C } from './surface.js';

const pick = (list, random) => list[Math.floor(random() * list.length)];

// Makes a material from a material key. Key shapes: "f|facade style|colour|part" "r|roof style|colour" "c|colour" "s|text|background|text colour|v" "a|colour"
// Makes it look as if there is a room behind each window. For glass pixels only, the view ray is carried on into a "box" behind the wall, and the pixel takes the colour of the face it hits (back wall, floor, ceiling, side walls).
// Depth without extra geometry (move the camera and the room shifts by parallax).
function addRooms(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vWallP;\nattribute vec3 tint;\nvarying vec3 vTint;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWallP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vTint = tint;');
    shader.fragmentShader = `varying vec3 vWallP;
      varying vec3 vTint;
      float wallHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wallNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wallHash(i), wallHash(i + vec2(1.0, 0.0)), f.x), mix(wallHash(i + vec2(0.0, 1.0)), wallHash(i + vec2(1.0, 1.0)), f.x), f.y); }
      ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
      {                                                                                         // the wall picture is shared by walls of every colour: what does not change is in rgb, and how much wall colour shows is in alpha
        vec4 ft = texture2D(map, vMapUv);
        vec3 fs = clamp(ft.rgb + ft.a * vTint, 0.0, 1.0);
        diffuseColor.rgb *= mix(fs / 12.92, pow((fs + 0.055) / 1.055, vec3(2.4)), step(0.04045, fs));
      }
      #endif
      {                                                                                         // a hand-painted unevenness: broad, soft patches of lighter and darker, slightly warmer and cooler, as on a painted background
        vec2 wp = vec2(vWallP.x + vWallP.z * 0.83, vWallP.y * 1.3);
        float broad = wallNoise(wp * 0.33) * 0.65 + wallNoise(wp * 0.9 + 7.3) * 0.35;
        diffuseColor.rgb *= (0.93 + 0.14 * broad) * mix(vec3(1.02, 1.0, 0.965), vec3(0.975, 0.995, 1.03), wallNoise(wp * 0.21 + 3.1));
      }
      #ifdef USE_ROUGHNESSMAP
      {
        float glassK = 1.0 - smoothstep(0.25, 0.55, texture2D(roughnessMap, vRoughnessMapUv).g);
        float glass0 = glassK;
        vec2 tuv = vMapUv * 2.0;
        glassK *= 1.0 - smoothstep(0.06, 0.2, max(fwidth(tuv.x), fwidth(tuv.y)));          // no rooms far away (several windows fall into one pixel and it flickers)
        if (glassK > 0.01) {
          vec3 dp1 = dFdx(vViewPosition), dp2 = dFdy(vViewPosition);
          vec2 du1 = dFdx(tuv), du2 = dFdy(tuv);
          vec3 T = dp1 * du2.y - dp2 * du1.y, B = dp2 * du1.x - dp1 * du2.x;
          if (du1.x * du2.y - du2.x * du1.y < 0.0) { T = -T; B = -B; }
          T = normalize(T); B = normalize(B);
          vec3 V = normalize(vViewPosition);
          vec3 Nf = normalize(cross(dp1, dp2)); if (dot(Nf, V) < 0.0) Nf = -Nf;
          vec3 d = vec3(dot(-V, T) / 3.2, dot(-V, B) / 2.9, max(dot(V, Nf), 0.06) / 1.25);
          d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x; d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
          vec2 cell = fract(tuv), id = floor(tuv);
          float tx = d.x > 0.0 ? (1.0 - cell.x) / d.x : -cell.x / d.x, ty = d.y > 0.0 ? (1.0 - cell.y) / d.y : -cell.y / d.y, tz = 1.0 / d.z;
          float t = min(tx, min(ty, tz));
          vec3 hit = vec3(cell, 0.0) + d * t;
          float h1 = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 7.31);
          vec3 room = mix(vec3(0.66, 0.58, 0.47), vec3(0.50, 0.57, 0.62), h1);
          float face = t == tz ? 1.0 : (t == ty ? (d.y > 0.0 ? 0.5 : 0.92) : 0.72);
          room *= face * (1.0 - 0.5 * hit.z);
          if (t == tz) room *= 1.0 - 0.32 * step(0.5, hit.y) * step(fract(hit.x * 2.0 + h2), 0.62);        // furniture against the back wall
          if (t == ty && d.y > 0.0) room *= 0.85 + 0.15 * step(0.5, fract(hit.x * 3.0)) ;                   // floorboards
          diffuseColor.rgb = mix(diffuseColor.rgb, room * 0.58, glassK * 0.7);
        }
        {                                                                                       // The sky reflects in the glass: head-on you see the room, at a slant the sky colour takes over, and reflections that point upward are a deeper blue
          vec3 Vg = normalize(vViewPosition), Ng = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(Ng, Vg) < 0.0) Ng = -Ng;
          vec3 Rg = reflect(-Vg, Ng), upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 skyG = mix(vec3(0.86, 0.93, 0.98), vec3(0.34, 0.58, 0.92), clamp(dot(Rg, upV) * 1.6 + 0.25, 0.0, 1.0));
          float fres = 0.16 + 0.62 * pow(1.0 - max(dot(Vg, Ng), 0.0), 2.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, skyG, glass0 * fres);
        }
      }
      #endif`);
  };
  material.customProgramCacheKey = () => 'facade-rooms-5';
}

// Walls that share one picture become one mesh, whatever their colours: the wall colour is written on each vertex and the shader mixes it into the
// picture. (They were one mesh per colour: several hundred extra orders to the graphics card every frame in a dense town.)
function mergeFacades(meshes) {
  const groups = new Map(), out = [];
  for (const m of meshes) { if (m.material.name?.startsWith('f|') && m.material.map) { const k = m.material.map.uuid; (groups.get(k) || groups.set(k, []).get(k)).push(m); } else out.push(m); }
  for (const list of groups.values()) {
    let n = 0; for (const m of list) n += m.geometry.getAttribute('position').count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), tint = new Float32Array(n * 3), shaded = list.some(m => m.geometry.getAttribute('color')), col = shaded ? new Float32Array(n * 3).fill(1) : null; let at = 0;
    for (const m of list) { const g = m.geometry, c = g.getAttribute('position').count, t = m.material.userData.tint;
      pos.set(g.getAttribute('position').array, at * 3); nor.set(g.getAttribute('normal').array, at * 3); uv.set(g.getAttribute('uv').array, at * 2);
      if (g.getAttribute('color')) col.set(g.getAttribute('color').array, at * 3);
      for (let i = 0; i < c; i++) { tint[(at + i) * 3] = t[0]; tint[(at + i) * 3 + 1] = t[1]; tint[(at + i) * 3 + 2] = t[2]; }
      at += c; g.dispose(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
    const first = list[0], mat = first.material; if (col) { g.setAttribute('color', new THREE.BufferAttribute(col, 3)); mat.vertexColors = true; mat.needsUpdate = true; }
    const mesh = new THREE.Mesh(g, mat); mesh.name = first.name; mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; out.push(mesh);
  }
  return out;
}

export function materialFactory() {
  const cache = new Map();
  return key => {
    if (cache.has(key)) return cache.get(key);
    const [type, a, b, c, d] = key.split('|');
    const base = { roughness: 0.9, metalness: 0, side: THREE.DoubleSide };
    let m;
    if (type === 'f') {
      const map = facadeTexture(a, b, c, key.length * 7 + b.charCodeAt(2), d);
      m = new THREE.MeshStandardMaterial({ ...base, roughness: 1, map, normalMap: map.userData.normal, roughnessMap: map.userData.rough, normalScale: new THREE.Vector2(1, 1) });
      { const hex = new THREE.Color(b).getHexString(); m.userData.tint = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); addRooms(m); }   // the wall colour, as the picture's own (sRGB) numbers; mergeFacades() writes it on every vertex
    }
    else if (type === 'r') { const map = roofTexture(a, b); m = new THREE.MeshStandardMaterial({ ...base, roughness: a === 'metal' ? 0.55 : a.startsWith('kawara') ? 0.7 : 0.9, map, normalMap: map.userData.normal }); }
    else if (type === 'b') { const map = brickTexture(a); m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.9, map, normalMap: map.userData.normal }); }   // brick
    else if (type === 'g') { const map = ashlarTexture(a); m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.82, map, normalMap: map.userData.normal }); }   // dressed stone
    else if (type === 'u') { const map = patinaTexture(a); m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.6, metalness: 0.25, map, normalMap: map.userData.normal }); }   // weathered copper
    else if (type === 'w') m = new THREE.MeshStandardMaterial({ ...base, map: timberTexture(a), roughness: 0.86 });                                                 // weathered timber (bare, or painted)
    else if (type === 'au') m = new THREE.MeshStandardMaterial({ ...base, map: goldLeafTexture(a), roughness: 0.3, metalness: 0.62, envMapIntensity: 2.4, emissive: new THREE.Color(a), emissiveIntensity: 0.1 });   // gold leaf: it takes its light from the sky and the water
    else if (type === 'v') m = new THREE.MeshStandardMaterial({ ...base, map: paintTexture(a), roughness: 0.62 });                                                // paint (vermilion on a shrine gate)
    else if (type === 'cn') m = new THREE.MeshStandardMaterial({ ...base, map: castConcreteTexture(a), roughness: 0.95 });                                              // cast concrete (piers, anchorages)
    else if (type === 'nl') m = new THREE.MeshStandardMaterial({ ...base, color: c || a, roughness: 0.6 });                                                           // a lamp, or steel that is floodlit: plain by day, lit after dark (world.js). nl|<lit colour>|<strength>|<day colour>
    else if (type === 'mg') { const map = mirrorGlassTexture(a); m = new THREE.MeshStandardMaterial({ ...base, map, roughness: 0.12, metalness: 0.7, envMapIntensity: 2.6, emissive: new THREE.Color('#7f9fb6'), emissiveIntensity: 0.3 }); m.userData.lights = map.userData.lights; }         // mirror glass: it shows the sky
    else if (type === 'gl') m = new THREE.MeshStandardMaterial({ ...base, color: a, emissive: new THREE.Color(a), emissiveIntensity: 1.5, roughness: 0.9 });       // a flame or a lit lamp, seen in the dark of a hall
    else if (type === 'ru') m = new THREE.MeshStandardMaterial({ ...base, map: ruinTexture(a), roughness: 0.97 });                                               // the wall of a ruin
    else if (type === 'tb') m = new THREE.MeshStandardMaterial({ ...base, map: tabletTexture(a), roughness: 0.5, metalness: 0.25 });                               // the tablet of a shrine gate
    else if (type === 'dr') m = new THREE.MeshStandardMaterial({ ...base, map: dragonTexture(), roughness: 0.7 });                                                   // the carved board under a great lantern
    else if (type === 'lt') m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.8, map: lanternTexture(a, b, c) });                                       // the paper of a great lantern, with its lettering
    else if (type === 'p') m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.95, map: plasterTexture(a) });                                              // plaster
    else if (type === 'l') m = new THREE.MeshStandardMaterial({ ...base, color: a, roughness: 0.95 });   // paper with a lamp behind it: glows after dark (world.js)
    else if (type === 'x') m = new THREE.MeshStandardMaterial({ ...base, color: a, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });   // a sheet of glass you can see through
    else if (type === 'd') m = new THREE.MeshStandardMaterial({ ...base, roughness: 1, map: grimeTexture(a), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });   // dirt laid over a wall
    else if (type === 'k') { const map = castleStoneTexture(a); m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.95, map, normalMap: map.userData.normal, normalScale: new THREE.Vector2(1.4, 1.4) }); }   // castle stone wall
    else if (type === 's') m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.7, map: signTexture(a, b, c, d === 'v') });
    else if (type === 'a') m = new THREE.MeshStandardMaterial({ ...base, map: awningTexture(a) });
    else m = new THREE.MeshStandardMaterial({ ...base, color: a });
    m.name = key;
    cache.set(key, m);
    return m;
  };
}

// Window position on a front bay (as fractions of the bay: left, right, top, bottom), sill colour, hood depth (m; 0 for none)
const FRONT_WINDOWS = {
  house: [0.27, 0.73, 0.23, 0.63, '#e4e2dc', 0.14], townhouse: [0.11, 0.89, 0.34, 0.70, '#4a3d33', 0.32],
  shop: [0.17, 0.83, 0.27, 0.69, '#4a4d50', 0.1], apartment: [0.17, 0.83, 0.20, 0.81, '#d9dbdb', 0], public: [0.09, 0.91, 0.27, 0.70, '#e4e2dc', 0.1],
};
const OFFICE_RECTS = { ribbon: [[0.03, 0.97, 0.25, 0.7]], punched: [[0.1, 0.43, 0.24, 0.7], [0.57, 0.9, 0.24, 0.7]], piers: [[0.07, 0.29, 0.12, 0.88], [0.38, 0.61, 0.12, 0.88], [0.69, 0.92, 0.12, 0.88]], curtain: [[0.02, 0.48, 0.02, 0.75], [0.52, 0.98, 0.02, 0.75]], deep: [[0.09, 0.48, 0.18, 0.77], [0.5, 0.91, 0.18, 0.77]] };   // where the glass is in an office bay, by kind of front (fractions of the bay)
const DOOR_CANOPY = { house: 0.9, apartment: 0.93, public: 0.9, office: 0.95, tower: 0.95 };   // Height of the entrance canopy (as a fraction of the ground-floor height)

export function buildBuildings(scene, preset, surface) {
  const batch = new Batch(), fine = new FineBatch(batch), vending = [], torii = [], planters = [], bikes = [], lots = [], random0 = rng(scene.buildings.length + 11);
  const shopRooms = new CellQuads({ range: 170 });
  const lmDark = new CellQuads({ cell: 96, range: 520 }), lmLit = new CellQuads({ cell: 96, range: 520 }), lmPanes = new CellQuads({ cell: 96, range: 320 });   // the windows of landmarks: seen from much further off
  const roomsDark = new CellQuads({ range: 150 }), roomsLit = new CellQuads({ range: 150 }), panes = new CellQuads({ range: 150 });   // what is seen through each window, and the glass in front of it
  // Things standing by the walls must not stand in one another: each one claims its patch of ground, and a later one that would overlap is left out.
  // Raised slabs at the wall feet (door steps, porches): nothing that stands on the ground may be put where one lies, or it would sink into the concrete.
  const pads = [], pad = (cx, cz, dx, dz, hAlong, hOut) => pads.push([cx, cz, dx, dz, hAlong, hOut]);
  const onPad = (x, z, margin) => pads.some(([cx, cz, dx, dz, ha, ho]) => { const u = (x - cx) * dx + (z - cz) * dz, v = -(x - cx) * dz + (z - cz) * dx; return Math.abs(u) < ha + margin && Math.abs(v) < ho + margin; });
  // Where a thing may stand by a wall: on a plot, a garden, a square or a pavement. Never in water, in a building, on the rails, out in the road, or blocking a footpath.
  // (Hard against a wall on a lane is fine: that is where pots and drink machines do stand. `narrow` things may also sit at the edge of a footpath.)
  const standable = (x, z, narrow = false) => { const v = surface.classAt(x, z); return v !== C.BUILDING && v !== C.WATER && v !== C.RAIL && (narrow || (v !== C.FOOTPATH && v !== C.STEPS && v !== C.PROMENADE)) && v !== C.ARTERIAL && !surface.wet.at(x, z) && !surface.deck.at(x, z) && !surface.railAt(x, z); };
  const claims = new Map(), claimKey = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
  const claimed = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of claims.get(claimKey(x + i * 2, z + j * 2)) || []) if (Math.hypot(c[0] - x, c[1] - z) < c[2] + r) return true; return false; };
  const claim = (x, z, r, force = false) => { if (!force && claimed(x, z, r)) return false; const k = claimKey(x, z); if (!claims.has(k)) claims.set(k, []); claims.get(k).push([x, z, r]); return true; };
  const signs = preset.signs;
  // Sign lettering. By default it is drawn in "the script of this world" (unreadable). For readable text set signs.script to "text" in the preset. A sign given by hand (style.sign) is always drawn readable
  const word = text => (signs.script === 'text' ? text : '~' + text);

  // Landmarks, and towers. First the landmarks that are built by hand (landmarks.js): each replaces the few map buildings that are the landmark.
  // Then any other tapering steel tower in the map: a radio or observation tower is mapped as a nest of squares on one centre, each narrower and
  // taller than the last. Drawn as buildings they made a stepped office block with windows; they are drawn as steel lattice towers, to the height
  // the map gives.
  const info = scene.buildings.map((b, i) => { const ring = b.rings[0], n = ring.length - (ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1] ? 1 : 0), [x, z] = centroid(ring), o = orientedBox(ring); return { i, b, x, z, o, n, square: n === 4 && o.short > 6 && o.long / o.short < 1.12 }; });
  // A landmark's windows are made like the town's: the room behind (lit at night in some), and a pane of glass in front that catches the sky.
  // a, b = bottom left, bottom right; c, d = top right, top left (seen from outside); n = the way the wall faces.
  const glaze = (a, b, c, d, n, { sort = 'office', seed = 0, lit = null, cells = null, share = 38 } = {}) => { const h = hash2(Math.round(a[0] * 7 + seed * 13), Math.round(a[2] * 7 + a[1] * 31)), w = Math.hypot(b[0] - a[0], b[2] - a[2]), hh = d[1] - a[1];
    const cellNo = cells ? cells[(h >>> 8) % cells.length] : sort === 'office' ? [8, 8, 9, 9, 10, 10, 11, 15][(h >>> 8) % 8] : [0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 14, 15, 3, 1, 0][(h >>> 8) % 16], aspect = w / hh, cu = aspect < 1 ? Math.max(0.24, aspect / 2) : 0.5, cv = aspect > 1 ? Math.max(0.45, 1 / aspect) : 1, col = cellNo % 4, row = cellNo >> 2, mg = 0.004;
    const out = (p, o) => [p[0] + n[0] * o, p[1], p[2] + n[2] * o], on = lit ?? ((h >>> 16) % 100 < share);
    (on ? lmLit : lmDark).quad(out(a, 0.012), out(b, 0.012), out(c, 0.012), out(d, 0.012), [(col + 0.5 - cu) / 4 + mg, (row + cv) / 4 - mg, (col + 0.5 + cu) / 4 - mg, row / 4 + mg], n);
    lmPanes.quad(out(a, 0.04), out(b, 0.04), out(c, 0.04), out(d, 0.04), [0, 0, 1, 1], n); };
  const inTower = buildLandmarks({ scene, surface, batch, info, glaze });
  for (const a of info) { if (inTower.has(a.i) || !a.square || a.b.minHeight) continue;
    const found = towerNest(info, a, inTower); if (!found) continue;
    for (const q of [...found.nest, ...found.decks, ...found.slivers]) inTower.add(q.i);
    drawLatticeTower({ batch, surface }, { x: a.x, z: a.z, ux: a.o.ux, uz: a.o.uz, nodes: found.nodes, decks: found.decks.map(q => [q.b.minHeight, Math.max(q.b.minHeight + 3, q.b.height), q.o.long]) });
  }

  // Covered shopping streets. The map draws the roof of an arcade as one long, narrow building with the pedestrian street running through it.
  // Built as an ordinary building that was a dark box one walked inside. It is a glazed roof on a row of portal frames instead, open below, with
  // a lamp under every frame (lit at night) and a banner on every other one.
  const arcades = new Map();
  { const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const p = r[i], q = r[j]; if ((p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0]) c = !c; } return c; };
    for (const r of scene.roads) { if (r.kind !== 'promenade' || r.bridge) continue;
      const pts = []; for (let i = 1; i < r.points.length; i++) { const p = r.points[i - 1], q = r.points[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(L / 2)); for (let k = 0; k < m; k++) pts.push([p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m, (q[0] - p[0]) / (L || 1), (q[1] - p[1]) / (L || 1)]); }
      scene.buildings.forEach((b, i) => { if (b.style?.hide || arcades.has(i)) return; const ring = b.rings[0], inside = pts.filter(p => inRing(p[0], p[1], ring)); if (inside.length < 12) return;
        let area = 0; for (let k = 0; k < ring.length; k++) { const p = ring[k], q = ring[(k + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; } area = Math.abs(area) / 2;
        if (area / (inside.length * 2) < 16) arcades.set(i, { road: r, pts: inside }); }); } }
  const drawArcade = (b, { road, pts }) => { const ring = b.rings[0], H = 6.4, frame = 'c|#e9e6de', hw = Math.min(road.width / 2 + 1.4, 4.2);
    const top = Math.max(...pts.map(p => surface.heightAt(p[0], p[1]))) + H;
    const shape = ring.length > 3 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1] ? ring.slice(0, -1) : ring;
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(shape.map(p => new THREE.Vector2(p[0], p[1])), [])) { const A = [shape[i][0], top, shape[i][1]], B = [shape[j][0], top, shape[j][1]], Cc = [shape[k][0], top, shape[k][1]]; batch.tri('x|#dfeaec', A, B, Cc); batch.tri('x|#dfeaec', A, Cc, B); }
    for (let k = 0; k < shape.length; k++) { const p = shape[k], q = shape[(k + 1) % shape.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > 0.3) batch.box(frame, (p[0] + q[0]) / 2, top - 0.12, (p[1] + q[1]) / 2, (q[0] - p[0]) / L, (q[1] - p[1]) / L, L / 2, 0.14, 0.09); }   // the eaves beam
    pts.forEach(([x, z, dx, dz], n) => { if (n % 4 !== 1) return; const g = surface.heightAt(x, z), nx = -dz, nz = dx;
      for (const side of [-1, 1]) batch.box(frame, x + nx * hw * side, (g + top) / 2, z + nz * hw * side, dx, dz, 0.08, (top - g) / 2, 0.08);                      // posts
      batch.box(frame, x, top - 0.45, z, nx, nz, hw, 0.09, 0.07); batch.box(frame, x, top - 0.12, z, nx, nz, hw, 0.05, 0.05);                                           // the tie beam
      batch.box('c|#4a4d50', x, top - 0.75, z, dx, dz, 0.02, 0.22, 0.02); batch.box('l|#fff0c8', x, top - 1.12, z, dx, dz, 0.22, 0.16, 0.22);                           // a lamp hanging under it
      if (n % 8 === 1) { const col = ['c|#c8452f', 'c|#2f6fb0', 'c|#e0b030', 'c|#3d8a56'][(n >> 3) % 4]; batch.box(col, x + nx * (hw - 0.9), top - 1.5, z + nz * (hw - 0.9), dx, dz, 0.02, 0.8, 0.3); } });
  };
  // Station halls over the tracks (spec.js keeps them apart). A deck on columns, clear of the trains; a low one is the roof over the platforms,
  // a tall one carries the storeys of the station building above the deck, with the town's own windows.
  { const railPts = []; for (const r of [...scene.roads.filter(r => r.kind === 'rail' && !r.tram), ...(scene.viaducts || [])]) for (let i = 1; i < r.points.length; i++) { const p = r.points[i - 1], q = r.points[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(L / 3)); for (let k = 0; k <= m; k++) railPts.push([p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m]); }
    const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const p = r[i], q = r[j]; if ((p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0]) c = !c; } return c; };
    for (const hall of scene.trackHalls || []) { let ring = hall.rings[0]; if (ring.length > 3 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring = ring.slice(0, -1); if (ring.length < 3) continue;
      // (where the tracks under it run on a viaduct, the hall stands that much higher: the deck would otherwise cut through the trains up there)
      const raised = (scene.viaducts || []).some(v => v.points.some((p, i) => { if (inRing(p[0], p[1], ring)) return true; const q = v.points[i + 1]; if (!q) return false; const m = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4); for (let k = 1; k < m; k++) if (inRing(p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m, ring)) return true; return false; })) ? (preset.rails?.viaductHeight || 6.4) : 0;
      const g = Math.max(...ring.map(([x, z]) => surface.heightAt(x, z))), deck = g + 6.6 + raised, tall = hall.height > deck - g + 7, top = tall ? g + hall.height : g + raised + Math.max(7.4, Math.min(hall.height || 8, 11));
      const tris = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), []);
      const sheet = (key, y) => { for (const [i, j, k] of tris) { const A = [ring[i][0], y, ring[i][1]], B = [ring[j][0], y, ring[j][1]], Cc = [ring[k][0], y, ring[k][1]]; batch.tri(key, A, B, Cc); batch.tri(key, A, Cc, B); } };
      sheet('c|#8f9498', top); sheet('c|#a3a6a8', tall ? deck : top - 0.55);
      let cw = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; cw += (q[0] - p[0]) * (q[1] + p[1]); }
      for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.4) continue;
        const dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L, s = cw > 0 ? 1 : -1, n = [-dz * s, 0, dx * s], wall = 'c|#b7babd';
        const Q = (t, y) => [p[0] + dx * t, y, p[1] + dz * t], face = (key, t0, t1, ya, yb) => { batch.quad(key, Q(t0, yb), Q(t1, yb), Q(t1, ya), Q(t0, ya)); batch.quad(key, Q(t0, ya), Q(t1, ya), Q(t1, yb), Q(t0, yb)); };
        if (!tall) { face('c|#7f8589', 0, L, top - 0.6, top + 0.12); continue; }                                   // the edge of a platform roof
        face(wall, 0, L, deck - 0.5, top + 0.9); face('c|#8d9296', 0, L, deck - 0.5, deck);                                   // the wall of the storeys above, and the edge of the deck
        const bays = Math.floor(L / 3.4), floors = Math.floor((top - deck - 1) / 3.8);
        for (let f = 0; f < floors; f++) for (let k = 0; k < bays; k++) { const t0 = (L - bays * 3.4) / 2 + k * 3.4 + 0.45, y0 = deck + 1.1 + f * 3.8; glaze(Q(t0, y0), Q(t0 + 2.5, y0), Q(t0 + 2.5, y0 + 2.1), Q(t0, y0 + 2.1), n, { sort: 'office', seed: hall.seed + f * 7 + k }); } }
      // columns, on a grid, kept clear of the tracks
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (let x = x0 + 3; x < x1; x += 13) for (let z = z0 + 3; z < z1; z += 13) { if (!inRing(x, z, ring) || railPts.some(p => Math.abs(p[0] - x) < 3.6 && Math.abs(p[1] - z) < 3.6 && Math.hypot(p[0] - x, p[1] - z) < 3.6)) continue;
        const y = surface.heightAt(x, z), up = tall ? deck : top - 0.55; batch.box('c|#a9acae', x, (y + up) / 2, z, 1, 0, 0.32, (up - y) / 2, 0.32); surface.solids.as('pillar').circle(x, z, 0.45, up - y, y); } } }
  scene.buildings.forEach((b, index) => {
    const style = b.style || {};
    if (style.hide || inTower.has(index)) return;
    if (arcades.has(index)) { drawArcade(b, arcades.get(index)); return; }
    const kind = style.kind || b.kind, spec = preset.kinds[kind] || preset.kinds.house, random = rng(b.seed + 1);
    const outer = b.rings[0], [cx, cz] = centroid(outer), box = orientedBox(outer);
    const wall = style.wall || pick(spec.walls, random), roofColor = style.roof || pick(spec.roofs, random);
    const hs = outer.map(([x, z]) => surface.heightAt(x, z)).sort((p, q) => p - q);
    const low = hs[0], podium = spec.podium || 0;
    const base = hs[Math.floor(hs.length / 2)] + podium;
    const H = Math.max(2.2, style.height || b.height), levels = Math.max(1, b.levels || 1);
    const g = Math.min(spec.ground || spec.floor, H), top = base + H;
    const facade = spec.facade, bay = spec.bay || 3;
    // No two houses are finished alike: plaster, horizontal siding, standing-seam metal, tile, or a different ground floor. Each building also has its own age (how faded its walls are).
    const dark = parseInt(wall.slice(1, 3), 16) + parseInt(wall.slice(3, 5), 16) + parseInt(wall.slice(5, 7), 16) < 330, fh = (b.seed >>> 2) % 100;
    const finish = facade === 'office' ? ['ribbon', 'punched', 'piers', 'curtain', 'deep', 'punched', 'ribbon', 'deep'][(b.seed >>> 2) % 8] : facade === 'tower' ? ['glass', 'stone', 'bands', 'fins', 'mirror', 'granite', 'glass', 'bands', 'masonry', 'mirror', 'fins', 'granite'][(b.seed >>> 2) % 12] : facade !== 'house' ? '' : dark ? (fh < 55 ? 'panel' : fh < 85 ? 'siding' : 'plaster') : fh < 38 ? 'plaster' : fh < 62 ? 'siding' : fh < 76 ? 'tile' : fh < 92 ? 'two' : 'panel';
    const aged = 0.87 + ((b.seed >>> 5) % 16) / 15 * 0.15;
    // (A bay with a small, paired, wide or slit window uses the plain wall picture: its window is built in the round, so a second picture per kind of window
    //  — a megabyte and a half each, for every wall colour — would only lie hidden behind it.)
    // (A tower of mirror glass shows the sky, not a picture of windows: its upper walls are one material; its ground floor is the glass tower's.)
    const mirror = finish === 'mirror' ? `mg|${['#b4c8d5', '#a9c0cf', '#9fb6c6', '#bcd0d8', '#aebfc4'][(b.seed >>> 7) % 5]}` : null;
    const key = part => mirror && part === 'upper' ? mirror : `f|${facade}|${wall}|${part === 'small' || part === 'pair' || part === 'wide' || part === 'slit' ? 'blank' : part}|${mirror ? 'glass' : finish}`;
    const plain = `c|${shade(wall, -0.22)}`; let roofKey = `r|${spec.roofTexture || 'flat'}|${roofColor}`;

    // Roof shape. Gable and hip roofs go only on buildings that are close to a rectangle
    let shape = style.roofShape || pick(spec.roof, random);
    const rectish = b.rings.length === 1 && box.area > 0 && Math.abs(ringArea(outer)) / box.area > 0.74 && box.short >= 3;
    if (shape !== 'flat' && !rectish) shape = spec.parapet != null || H > 9 ? 'flat' : 'inset';
    const parapet = shape === 'flat' ? (spec.parapet ?? 0.4) : 0;
    if (shape === 'flat' && spec.roofTexture === 'kawara') roofKey = `r|flat|${['#8f9291', '#a3a199', '#7d8486'][b.seed % 3]}`;   // a flat-roofed house has a membrane roof, not tiles

    // direction of the road it faces (chooses the face for the entrance and signs)
    let toRoad = null;
    const road = b.road != null ? scene.roads[b.road] : null;
    if (road) {
      let best = Infinity;
      for (let i = 1; i < road.points.length; i++) {
        const [ax, az] = road.points[i - 1], [bx, bz] = road.points[i], dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
        const t = len2 ? Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / len2)) : 0;
        const qx = ax + t * dx, qz = az + t * dz, d = Math.hypot(qx - cx, qz - cz);
        if (d < best && d > 0.01) { best = d; toRoad = [(qx - cx) / d, (qz - cz) / d]; }
      }
    }

    let front = null, outerEdges = null;
    b.rings.forEach((ring, ringIndex) => {
      // check this ring's outward direction once
      const [x0, z0] = ring[0], [x1, z1] = ring[1], l0 = Math.hypot(x1 - x0, z1 - z0) || 1;
      const probe = [(x0 + x1) / 2 + (z1 - z0) / l0 * 0.05, (z0 + z1) / 2 - (x1 - x0) / l0 * 0.05];
      const flip = pointInPolygon(probe[0], probe[1], b.rings) ? -1 : 1;
      const edges = ring.map((p, i) => {
        const q = ring[(i + 1) % ring.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return { a: p, b: q, len, dx: (q[0] - p[0]) / (len || 1), dz: (q[1] - p[1]) / (len || 1), nx: (q[1] - p[1]) / (len || 1) * flip, nz: -(q[0] - p[0]) / (len || 1) * flip };
      }).filter(e => e.len > 0.05);
      if (ringIndex === 0) {
        outerEdges = edges;
        let bestScore = -Infinity;
        for (const e of edges) {
          if (e.len < 2.2) continue;
          const facing = toRoad ? e.nx * toRoad[0] + e.nz * toRoad[1] : 0;
          // a wall that looks straight into the neighbour's wall is not the front: nobody could reach a door there
          const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, shut = [1.2, 2.4].filter(d => surface.classAt(mx + e.nx * d, mz + e.nz * d) === C.BUILDING).length;
          const score = (toRoad ? facing * 3 : 0) + Math.min(e.len, 12) / 12 - shut * 3.5;
          if (score > bestScore) { bestScore = score; front = e; }
        }
      }
      for (const e of edges) {
        const P = (t, y) => [e.a[0] + e.dx * t, y, e.a[1] + e.dz * t];
        // A wall band, split so that light and shade can be painted on by height and by distance from the corners:
        // darker near the ground (splash-back and less sky light), lighter higher up, a shadow under the eaves, and a soft shadow in each corner.
        const eaveShade = shape !== 'flat' ? 0.8 : 0.93, toneY = y => { const u = (y - base) / Math.max(0.1, top - base); return (u < 0 ? 0.78 : u < 0.16 ? 0.8 + u / 0.16 * 0.13 : 0.93 + Math.min(1, (u - 0.16) / 0.84) * 0.07) * (y > top - 0.75 && y <= top + 0.01 ? eaveShade + (1 - eaveShade) * Math.min(1, (top - y) / 0.75) : 1); };
        const toneT = t => aged * (0.86 + 0.14 * Math.min(1, Math.min(t, e.len - t) / 0.55));
        const band = (matKey, t0, t1, y0, y1, u0, u1, v1) => {
          const ts = [t0, ...[0.55, e.len - 0.55].filter(t => t > t0 + 0.05 && t < t1 - 0.05), t1], ys = [y0, ...[base + (top - base) * 0.16, top - 0.75].filter(y => y > y0 + 0.05 && y < y1 - 0.05), y1];
          for (let i = 0; i + 1 < ts.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
            const ta = ts[i], tb = ts[i + 1], ya = ys[j], yb = ys[j + 1], ua = u0 + (u1 - u0) * (ta - t0) / (t1 - t0), ub = u0 + (u1 - u0) * (tb - t0) / (t1 - t0), va = v1 * (y1 - yb) / (y1 - y0), vb = v1 * (y1 - ya) / (y1 - y0);
            batch.quad(matKey, P(ta, yb), P(tb, yb), P(tb, ya), P(ta, ya), [ua, va, ub, vb], [toneY(yb) * toneT(ta), toneY(yb) * toneT(tb), toneY(ya) * toneT(tb), toneY(ya) * toneT(ta)]);
          }
        };
        const bays = Math.max(1, Math.round(e.len / bay));
        // Not every wall is a grid of windows. The front has them; a wall that faces the building next door has none; other side and back walls
        // have a window here and there, or a column of small ones (a stair or the lavatories). Which it is depends on the wall, so no two buildings repeat.
        { const styled = ['shop', 'office', 'apartment', 'public', 'house', 'townhouse'].includes(facade), hw = hash2(Math.round(e.a[0] * 10) + b.seed % 97, Math.round(e.a[1] * 10)), mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
          const crowded = [1.2, 2.4, 3.6].some(d => { const x = mid[0] + e.nx * d, z = mid[1] + e.nz * d; return surface.classAt(x, z) === C.BUILDING && !pointInPolygon(x, z, b.rings); });
          const homely = facade === 'house' || facade === 'townhouse', isFrontWall = e === front && ringIndex === 0;
          // (a long wall of a large building that looks out on open ground — a street, a square, the tracks — is a front in all but name: an office block or
          //  a station building does not turn a blank side forty metres long to the town)
          const open = !crowded && !homely && e.len >= 12 && (b.height || 0) >= 11 && ![6, 12].some(d => surface.classAt(mid[0] + e.nx * d, mid[1] + e.nz * d) === C.BUILDING);
          const mode = !styled || isFrontWall || ringIndex !== 0 || open ? 'full' : crowded ? 'blank' : homely ? (hw % 10 < 3 ? 'sparse' : 'full') : hw % 10 < 2 ? 'blank' : hw % 10 < 6 ? 'sparse' : 'full';
          e.styled = styled; e.mode = mode;
          // Within a windowed wall the bays are not all alike either. Each wall follows one of several rhythms: a big window every third bay, a pair of narrow
          // ones at each end, big ones in the middle, a column of slit windows where the stair is, or a solid bay. (A column keeps its kind on every floor.)
          const rhythm = homely || ringIndex !== 0 ? 0 : (hw >>> 16) % 7, glassy = facade === 'office' || facade === 'tower';
          const full = (i, n) => {
            if (homely) { if (isFrontWall || ringIndex !== 0) return 'upper'; const hb = hash2(hw % 9973 + i * 37, 11) % 100; return hb < 24 ? 'blank' : hb < 38 ? 'small' : 'upper'; }   // a house: some bays of a side wall have no window, some a small one
            if (n < 3) return 'upper';
            if ((hw >>> 7) % 5 < 2 && n >= 5 && i === (hw >>> 10) % n) return glassy ? 'blank' : 'small';
            if (glassy) return rhythm === 2 && n >= 4 && i === (hw >>> 13) % n ? 'slit' : 'upper';
            if (rhythm === 1) return (i + (hw >>> 13)) % 3 === 0 ? 'wide' : 'upper';
            if (rhythm === 2) return i === 0 || i === n - 1 ? 'pair' : 'upper';
            if (rhythm === 3) return n >= 4 && i > 0 && i < n - 1 ? 'wide' : 'upper';
            if (rhythm === 4) return i === (hw >>> 13) % n ? 'slit' : 'upper';
            if (rhythm === 5) return (i + (hw >>> 13)) % 2 ? 'pair' : 'upper';
            return 'upper'; };
          e.bayKind = (i, n) => mode === 'blank' ? 'blank' : mode === 'full' ? full(i, n) : (i === (hw >>> 4) % n || (n >= 6 && i === (hw >>> 13) % n) ? (homely ? 'upper' : ['small', 'pair', 'small', 'slit'][(hw >>> 19) % 4]) : 'blank');
          // A side or back wall often has a plain steel door in it: the back way in, or the emergency exit. It needs open ground in front of it.
          e.doorBay = null;
          if (styled && !homely && !isFrontWall && ringIndex === 0 && bays >= 2 && (hw >>> 20) % 100 < 55) { const d = (hw >>> 22) % bays, t = (d + 0.5) * e.len / bays, x = e.a[0] + e.dx * t + e.nx * 1.1, z = e.a[1] + e.dz * t + e.nz * 1.1, c = surface.classAt(x, z);
            if (c !== C.BUILDING && c !== C.WATER && !surface.railAt(x, z) && !surface.solids.hit(x, z, null, 0.4)) e.doorBay = d; } }
        band(podium ? 'c|#b1aca0' : plain, 0, e.len, low - 0.5, base, 0, 1, 1);                                      // plinth
        // Where a wall meets the ground it is never clean: rain splashes earth up it and damp darkens the foot. Every wall gets that band of grime
        // (the landmarks had it; ordinary houses stood on the ground like boxes set down on a table).
        if (e.len > 1.2) { const G2 = (t, y) => [e.a[0] + e.dx * t + e.nx * 0.012, y, e.a[1] + e.dz * t + e.nz * 0.012], hG = 0.85 + ((b.seed >>> 5) % 5) * 0.12;
          batch.quad('d|ground', G2(0, base + hG), G2(e.len, base + hG), G2(e.len, base - 0.05), G2(0, base - 0.05), [((b.seed >>> 3) % 7) / 7, 0, ((b.seed >>> 3) % 7) / 7 + e.len / 3.1, 1]); }
        const sideGround = facade === 'shop' || facade === 'office' ? 'upper' : 'ground';
        if (e === front && ringIndex === 0) {
          const doorWidth = Math.min(bay, e.len), t0 = (e.len - doorWidth) / 2, t1 = t0 + doorWidth, sideBays = Math.max(1, Math.round(t0 / bay));
          const frontKey = facade === 'shop' || facade === 'office' ? 'ground' : sideGround;
          if (t0 > 0.3) { band(key(frontKey), 0, t0, base, base + g, 0, sideBays, 1); band(key(frontKey), t1, e.len, base, base + g, 0, sideBays, 1); }
          else if (t0 > 0) { band(plain, 0, t0, base, base + g, 0, 1, 1); band(plain, t1, e.len, base, base + g, 0, 1, 1); }
          band(key('door'), t0, t1, base, base + g, 0, 1, 1);
        } else if (e.doorBay == null) band(key(e.mode === 'blank' ? 'blank' : sideGround), 0, e.len, base, base + g, 0, bays, 1);
        else { const gk = key(e.mode === 'blank' ? 'blank' : sideGround), d = e.doorBay, w = e.len / bays;
          if (d > 0) band(gk, 0, d * w, base, base + g, 0, d, 1); band(key('sdoor'), d * w, (d + 1) * w, base, base + g, 0, 1, 1); if (d < bays - 1) band(gk, (d + 1) * w, e.len, base, base + g, 0, bays - 1 - d, 1); }
        if (H - g > 0.4) { let i0 = 0; for (let i = 1; i <= bays; i++) if (i === bays || e.bayKind(i, bays) !== e.bayKind(i0, bays)) { band(key(e.bayKind(i0, bays)), i0 * e.len / bays, i * e.len / bays, base + g, top, 0, i - i0, Math.max(1, levels - 1)); i0 = i; } }
        if (parapet) band(plain, 0, e.len, top, top + parapet, 0, 1, 1);
        // --- Solid parts: bands between floors, roof coping, sills and hoods on the front windows ---
        if (ringIndex !== 0 || e.len < 1.6) continue;
        const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, trim = `c|${shade(wall, -0.2)}`;
        const ledge = (y, hy, out, key = trim, t0 = 0, t1 = e.len) => fine.box(key, e.a[0] + e.dx * (t0 + t1) / 2 + e.nx * out * 0.5, y, e.a[1] + e.dz * (t0 + t1) / 2 + e.nz * out * 0.5, e.dx, e.dz, (t1 - t0) / 2 + (t0 === 0 && t1 === e.len ? out : 0), hy, out, { bottom: true });
        if (e.doorBay != null) {                                                                                  // the steel door, in the round
          const w = e.len / bays, tc = (e.doorBay + 0.5) * w, hw2 = w * 0.1875, dh = g * 0.78, metal = 'c|#c9cccd', frameK = `c|${shade(wall, -0.34)}`;
          ledge(base + dh / 2, dh / 2, 0.03, frameK, tc - hw2 - 0.05, tc - hw2); ledge(base + dh / 2, dh / 2, 0.03, frameK, tc + hw2, tc + hw2 + 0.05); ledge(base + dh + 0.025, 0.025, 0.035, frameK, tc - hw2 - 0.05, tc + hw2 + 0.05);
          ledge(base + 1.02, 0.012, 0.05, metal, tc + hw2 - 0.2, tc + hw2 - 0.07); ledge(base + 1.02, 0.03, 0.02, metal, tc + hw2 - 0.1, tc + hw2 - 0.07);           // lever handle and its plate
          for (const yy of [0.25, dh - 0.25]) ledge(base + yy, 0.05, 0.022, metal, tc - hw2 + 0.005, tc - hw2 + 0.03);                                                // hinges
          ledge(base + 0.04, 0.04, 0.32, 'c|#b3b0a7', tc - hw2 - 0.25, tc + hw2 + 0.25); pad(e.a[0] + e.dx * tc + e.nx * 0.16, e.a[1] + e.dz * tc + e.nz * 0.16, e.dx, e.dz, hw2 + 0.25, 0.18);                                                                              // a concrete step
          ledge(base + dh + 0.3, 0.035, 0.07, 'c|#3a3d40', tc - 0.07, tc + 0.07); ledge(base + dh + 0.255, 0.012, 0.06, 'c|#fff6d8', tc - 0.06, tc + 0.06);             // the lamp over it
          if ((b.seed >>> 3) % 2) { ledge(base + dh + 0.14, 0.055, 0.016, 'c|#2f9a55', tc - 0.17, tc + 0.17); ledge(base + dh + 0.14, 0.035, 0.018, 'c|#f4f4f1', tc - 0.05, tc + 0.03); ledge(base + dh + 0.14, 0.012, 0.019, 'c|#f4f4f1', tc + 0.06, tc + 0.13); }   // the green exit sign
          else { ledge(base + dh * 0.72, 0.05, 0.008, 'c|#f4f4f1', tc - 0.12, tc + 0.12); ledge(base + dh * 0.72, 0.012, 0.009, 'c|#3a3d40', tc - 0.09, tc + 0.09); }   // or a small plate on the door
        }
        // A window as a made thing: the room behind (a sharp picture: curtains, a blind, a lamp, a plant), a pane of real glass in front of it that
        // catches the sky, and an aluminium sash round it with its meeting stile — instead of a blurred patch of paint on the wall.
        const sashKey = `c|${['#d9dcdd', '#3a3d40', '#6b5a48', '#f1f0ea', '#2f3a40'][(b.seed >>> 5) % 5]}`;
        const windowUnit = (t0, t1, yTop, yBot, h, sort) => {
          const w = t1 - t0, hh = yTop - yBot; if (w < 0.25 || hh < 0.25) return;
          const cellNo = sort === 'office' ? [8, 8, 9, 9, 10, 10, 11, 15][(h >>> 8) % 8] : sort === 'small' ? [12, 12, 13, 15, 14][(h >>> 8) % 5] : [0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 14, 15, 3, 1, 0][(h >>> 8) % 16];
          const aspect = w / hh, cu = aspect < 1 ? Math.max(0.24, aspect / 2) : 0.5, cv = aspect > 1 ? Math.max(0.45, 1 / aspect) : 1, col = cellNo % 4, row = cellNo >> 2, m = 0.004;
          const uv = [(col + 0.5 - cu) / 4 + m, (row + cv) / 4 - m, (col + 0.5 + cu) / 4 - m, row / 4 + m];
          const at = (t, out, y) => [e.a[0] + e.dx * t + e.nx * out, y, e.a[1] + e.dz * t + e.nz * out], n = [e.nx, 0, e.nz];
          const lit = (h >>> 16) % 100 < (sort === 'office' ? 34 : sort === 'small' ? 22 : 50);
          (lit ? roomsLit : roomsDark).quad(at(t0, 0.012, yBot), at(t1, 0.012, yBot), at(t1, 0.012, yTop), at(t0, 0.012, yTop), uv, n);
          panes.quad(at(t0, 0.04, yBot), at(t1, 0.04, yBot), at(t1, 0.04, yTop), at(t0, 0.04, yTop), [0, 0, 1, 1], n);
          const o = 0.036, mid = (yTop + yBot) / 2;
          ledge(yTop - 0.018, 0.018, o, sashKey, t0, t1); ledge(yBot + 0.022, 0.022, o, sashKey, t0, t1); ledge(mid, hh / 2, o, sashKey, t0, t0 + 0.034); ledge(mid, hh / 2, o, sashKey, t1 - 0.034, t1);
          if (sort === 'office' && w > 2.2) { for (let k = 1, nM = Math.round(w / 1.15); k < nM; k++) ledge(mid, hh / 2, o, sashKey, t0 + w * k / nM - 0.02, t0 + w * k / nM + 0.02); }
          else if (w > 0.75) { ledge(mid, hh / 2, o * 0.8, sashKey, t0 + w / 2 - 0.024, t0 + w / 2 + 0.024); if (w > 2.0) for (const f of [0.25, 0.75]) ledge(mid, hh / 2, o * 0.6, sashKey, t0 + w * f - 0.012, t0 + w * f + 0.012); }
          if (hh > 1.75 && sort === 'office') ledge(yBot + hh * 0.3, 0.018, o, sashKey, t0, t1);
        };
        // A shop front: the shop itself seen through the plate glass (shelves, goods, counter, lamps), the glass, and the dark frame with its mullion
        const shopUnit = (t0, t1, yTop, yBot, cellNo, door = false) => {
          const w = t1 - t0, hh = yTop - yBot; if (w < 0.4 || hh < 0.6) return;
          const aspect = w / hh, cu = aspect < 1 ? Math.max(0.3, aspect / 2) : 0.5, cv = aspect > 1 ? Math.max(0.6, 1 / aspect) : 1, col = cellNo % 4, row = cellNo >> 2, m = 0.004;
          const uv = [(col + 0.5 - cu) / 4 + m, (row + 1) / 2 - m, (col + 0.5 + cu) / 4 - m, (row + 1 - cv) / 2 + m];
          const at = (t, out, y) => [e.a[0] + e.dx * t + e.nx * out, y, e.a[1] + e.dz * t + e.nz * out], n = [e.nx, 0, e.nz];
          shopRooms.quad(at(t0, 0.012, yBot), at(t1, 0.012, yBot), at(t1, 0.012, yTop), at(t0, 0.012, yTop), uv, n);
          panes.quad(at(t0, 0.035, yBot), at(t1, 0.035, yBot), at(t1, 0.035, yTop), at(t0, 0.035, yTop), [0, 0, 1, 1], n);
          const o = 0.034, mid = (yTop + yBot) / 2, fk = 'c|#2f3336';
          ledge(yTop - 0.03, 0.03, o, fk, t0, t1); ledge(mid, hh / 2, o, fk, t0, t0 + 0.05); ledge(mid, hh / 2, o, fk, t1 - 0.05, t1); ledge(mid, hh / 2, o * 0.9, fk, t0 + w / 2 - 0.028, t0 + w / 2 + 0.028);
          if (!door) { ledge(yBot + 0.035, 0.035, o, fk, t0, t1); if (hh > 2.0) ledge(yTop - hh * 0.2, 0.02, o * 0.8, fk, t0, t1); }
        };
        const shopCell = facade === 'office' ? 7 : (b.seed >>> 3) % 5 === 0 ? 6 : (b.seed >>> 8) % 6;
        // the glazing of one ground-floor bay (s0 = where the bay starts along the wall, bw = its width, k = which bay of its row)
        const groundBay = (s0, bw, k, storefront) => {
          const y = f => base + g - f * g, hk = hash2(Math.round(e.a[0] * 5) + k * 37 + Math.round(s0 * 3), Math.round(e.a[1] * 5) + b.seed % 97);
          if (storefront) return shopUnit(s0 + bw * 8 / 128, s0 + bw * 120 / 128, y(24 / 128), y(116 / 128), shopCell);
          if (facade === 'house') { const hv = HOUSE_WINDOWS.ground[k % 2]; return windowUnit(s0 + bw * hv.x / 128, s0 + bw * (hv.x + hv.w) / 128, y(hv.y / 128), y((hv.y + hv.h) / 128), hk, hv.w < 40 ? 'small' : 'home'); }
          if (facade === 'apartment') return windowUnit(s0 + bw * 22 / 128, s0 + bw * 106 / 128, y(26 / 128), y(104 / 128), hk, 'home');
          if (facade === 'shop' || facade === 'office') for (const r of facade === 'office' ? OFFICE_RECTS[finish] || [] : [[0.17, 0.83, 0.27, 0.69]]) windowUnit(s0 + bw * r[0], s0 + bw * r[1], y(r[2]), y(r[3]), hk + Math.round(r[0] * 100), 'office');
        };
        if (e.styled) {
          if (e === front && ringIndex === 0) { const doorWidth = Math.min(bay, e.len), f0 = (e.len - doorWidth) / 2, sideBays = Math.max(1, Math.round(f0 / bay)), store = facade === 'shop' || facade === 'office';
            if (f0 > 0.3) for (const start of [0, f0 + doorWidth]) for (let k = 0; k < sideBays; k++) groundBay(start + k * f0 / sideBays, f0 / sideBays, k, store);
            if (store) shopUnit(f0 + doorWidth * 8 / 128, f0 + doorWidth * 120 / 128, base + g - g * 24 / 128, base + 0.02, shopCell, true);
            else if (facade === 'apartment') shopUnit(f0 + doorWidth * 24 / 128, f0 + doorWidth * 104 / 128, base + g - g * 22 / 128, base + 0.02, 7, true); }
          else if (e.mode !== 'blank') for (let i = 0; i < bays; i++) if (i !== e.doorBay && facade !== 'house') groundBay(i * e.len / bays, e.len / bays, i, false);
        }
        // A town house's front is woodwork, so it is built of wood: a lattice of upright bars standing proud of the dark opening behind, tied by rails,
        // on a stone base; at the door a sliding lattice door under a shop curtain hung in panels from a pole.
        if (facade === 'townhouse' && e.styled) {
          const woodK = `c|${shade(wall, 0.1)}`, deepK = `c|${shade(wall, -0.38)}`, y = f => base + g - f * g;
          const lattice = (s0, bw) => { const t0 = s0 + bw * 8 / 128, t1 = s0 + bw * 120 / 128, yT = y(16 / 128), yB = y(100 / 128), n = Math.max(6, Math.round((t1 - t0) / 0.085));
            for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; ledge((yT + yB) / 2, (yT - yB) / 2, 0.05, woodK, t - 0.014, t + 0.014); }
            ledge(yT + 0.03, 0.035, 0.07, deepK, t0 - 0.04, t1 + 0.04); ledge(yB - 0.03, 0.035, 0.07, deepK, t0 - 0.04, t1 + 0.04); ledge((yT + yB) / 2, 0.02, 0.06, deepK, t0, t1); ledge(yT - (yT - yB) * 0.22, 0.014, 0.058, deepK, t0, t1);
            for (const t of [t0 - 0.03, t1 + 0.03]) ledge((yT + yB) / 2, (yT - yB) / 2 + 0.06, 0.07, deepK, t - 0.03, t + 0.03);
            ledge(base + (yB - 0.065 - base) / 2, (yB - 0.065 - base) / 2, 0.05, 'c|#8f8a80', t0 - 0.06, t1 + 0.06); };                                              // the stone base
          if (e === front && ringIndex === 0) { const doorWidth = Math.min(bay, e.len), f0 = (e.len - doorWidth) / 2, sideBays = Math.max(1, Math.round(f0 / bay));
            if (f0 > 0.3) for (const start of [0, f0 + doorWidth]) for (let k = 0; k < sideBays; k++) lattice(start + k * f0 / sideBays, f0 / sideBays);
            const d0 = f0 + doorWidth * 22 / 128, d1 = f0 + doorWidth * 106 / 128, dT = y(14 / 128), nB = Math.max(5, Math.round((d1 - d0) / 0.1)), cloth = ['#27406b', '#7b2f2a', '#3a5a45', '#e9e2cf', '#1f2a33'][(b.seed >>> 13) % 5], mark = cloth === '#e9e2cf' ? '#27406b' : '#f1eee4';
            for (let k = 0; k <= nB; k++) { const t = d0 + (d1 - d0) * k / nB; ledge((dT + base) / 2, (dT - base) / 2, 0.035, woodK, t - 0.012, t + 0.012); }
            ledge((dT + base) / 2, (dT - base) / 2, 0.045, deepK, (d0 + d1) / 2 - 0.03, (d0 + d1) / 2 + 0.03); ledge(base + 0.9, 0.02, 0.045, deepK, d0, d1); ledge(base + 0.05, 0.05, 0.05, deepK, d0, d1);
            for (const t of [d0 - 0.04, d1 + 0.04]) ledge((dT + base) / 2 + 0.04, (dT - base) / 2 + 0.04, 0.08, deepK, t - 0.04, t + 0.04); ledge(dT + 0.05, 0.05, 0.09, deepK, d0 - 0.08, d1 + 0.08);
            const at = (t, out, yy) => [e.a[0] + e.dx * t + e.nx * out, yy, e.a[1] + e.dz * t + e.nz * out];
            { const q = at((d0 + d1) / 2, 0.13, dT - 0.02); fine.box('c|#5a4636', q[0], q[1], q[2], e.dx, e.dz, (d1 - d0) / 2 + 0.1, 0.014, 0.014); }
            for (let k = 0; k < 3; k++) { const w3 = (d1 - d0) / 3, tc3 = d0 + (k + 0.5) * w3, len = 0.52 + ((b.seed >>> (k + 3)) % 3) * 0.02, q = at(tc3, 0.13, dT - 0.03 - len / 2);
              fine.box(`c|${cloth}`, q[0], q[1], q[2], e.dx, e.dz, w3 / 2 - 0.012, len / 2, 0.005); const m = at(tc3, 0.137, dT - 0.03 - len * 0.55); fine.box(`c|${mark}`, m[0], m[1], m[2], e.dx, e.dz, 0.07, 0.07, 0.002);
              for (const sgn of [-1, 1]) { const l = at(tc3 + sgn * w3 * 0.3, 0.13, dT - 0.018); fine.box(`c|${cloth}`, l[0], l[1], l[2], e.dx, e.dz, 0.02, 0.016, 0.006); } }
          }
        }
        if (H - g > 0.4 && !spec.pent && facade !== 'tower') ledge(base + g, 0.07, 0.09);
        if (parapet) ledge(top + parapet, 0.06, 0.16, `c|${shade(wall, -0.3)}`);
        const win = FRONT_WINDOWS[facade];
        // Every window on every wall stands in a real surround (sill, jambs, head), so that up close it casts a shadow and is not just a picture on a flat wall.
        // The front windows also keep their deeper sills and hoods.
        if (win && H - g > 0.4) {
          const floors = Math.max(1, levels - 1), floorH = (H - g) / floors, bayW = e.len / bays, sillKey = `c|${win[4] || '#e4e2dc'}`, isFront = e === front, surround = `c|${shade(wall, dark ? 0.22 : -0.16)}`;
          const around = (t0, t1, yTop, ySill) => { ledge((yTop + ySill) / 2, (yTop - ySill) / 2, 0.045, surround, t0 - 0.045, t0); ledge((yTop + ySill) / 2, (yTop - ySill) / 2, 0.045, surround, t1, t1 + 0.045); ledge(yTop + 0.022, 0.024, 0.055, surround, t0 - 0.06, t1 + 0.06); };
          if (bays * floors <= (isFront ? 48 : 30)) for (let lv = 0; lv < floors; lv++) for (let i = 0; i < bays; i++) {
            if (e.bayKind(i, bays) !== 'upper') continue;
            const hv = facade === 'house' ? HOUSE_WINDOWS.upper[(i % 2) + 2 * (lv % 2)] : null, wr = hv ? [hv.x / 128, (hv.x + hv.w) / 128, hv.y / 128, (hv.y + hv.h) / 128] : win;   // houses have a different window in each bay
            const t0 = (i + wr[0]) * bayW, t1 = (i + wr[1]) * bayW, yTop = top - lv * floorH - wr[2] * floorH, ySill = top - lv * floorH - wr[3] * floorH;
            ledge(ySill - 0.03, 0.035, isFront ? 0.085 : 0.07, sillKey, t0 - 0.06, t1 + 0.06);
            if (facade !== 'apartment') around(t0, t1, yTop, ySill);
            if (isFront && win[5]) ledge(yTop + 0.07, 0.03, win[5], win[5] > 0.2 ? `c|${shade(roofColor, -0.1)}` : trim, t0 - 0.1, t1 + 0.1);
          }
          if (facade === 'house' && !isFront && e.mode !== 'blank' && bays <= 12) for (let i = 0; i < bays; i++) {                                   // ground-floor windows on the side and back walls of a house
            const hv = HOUSE_WINDOWS.ground[i % 2], t0 = (i + hv.x / 128) * bayW, t1 = (i + (hv.x + hv.w) / 128) * bayW, yTop = base + g - hv.y / 128 * g, ySill = base + g - (hv.y + hv.h) / 128 * g;
            around(t0, t1, yTop, ySill); if (hv.h < 70) ledge(ySill - 0.03, 0.035, 0.07, sillKey, t0 - 0.06, t1 + 0.06); if (i !== e.doorBay) windowUnit(t0, t1, yTop, ySill, hash2(Math.round(e.a[0] * 5) + i * 37, Math.round(e.a[1] * 5) + b.seed % 97), hv.w < 40 ? 'small' : 'home');
          }
        }
        // Behind the glass every room is different: a blind drawn part of the way, curtains closed or half open, or nothing.
        // This is what stops a wall reading as one rectangle copied along it.
        if (e.styled && H - g > 0.4) { const floors = Math.max(1, levels - 1), floorH = (H - g) / floors, bayW = e.len / bays;
          const officeRects = OFFICE_RECTS;
          const cloth = ['#e9e4d6', '#d9c9a8', '#c9d3d9', '#e6d2cf', '#b9c7b0', '#f2efe6', '#8f9aa6', '#d8b98a'];
          if (bays * floors <= 420) for (let lv = 0; lv < floors; lv++) for (let i = 0; i < bays; i++) {
            const bk = e.bayKind(i, bays), extra = { wide: [[0.08, 0.92, 0.2, 0.75]], pair: [[0.125, 0.42, 0.235, 0.735], [0.58, 0.875, 0.235, 0.735]], small: [[46 / 128, 82 / 128, 40 / 128, 74 / 128]], slit: [[54 / 128, 74 / 128, 14 / 128, 114 / 128]] }[bk];
            if (bk !== 'upper' && !extra) continue;
            const hv = !extra && facade === 'house' ? HOUSE_WINDOWS.upper[(i % 2) + 2 * (lv % 2)] : null;
            const rects = extra ? extra : hv ? [[hv.x / 128, (hv.x + hv.w) / 128, hv.y / 128, (hv.y + hv.h) / 128]] : facade === 'office' ? officeRects[finish] : win ? [[win[0], win[1], win[2], win[3]]] : null;
            if (!rects) continue;
            rects.forEach((r, j) => { const h = hash2(Math.round(e.a[0] * 7) + i * 31 + j * 131, Math.round(e.a[1] * 7) + lv * 57 + b.seed % 89), u = h % 100;
              const t0 = (i + r[0]) * bayW + 0.03, t1 = (i + r[1]) * bayW - 0.03, yTop = top - lv * floorH - r[2] * floorH - 0.02, yBot = top - lv * floorH - r[3] * floorH + 0.02, hh = yTop - yBot; if (t1 - t0 < 0.2 || hh < 0.2) return;
              windowUnit(t0 - 0.03, t1 + 0.03, yTop + 0.02, yBot - 0.02, h, facade === 'office' || facade === 'public' ? 'office' : (t1 - t0 < 0.95 || bk === 'slit') ? 'small' : 'home');
              if (extra) { const sk2 = `c|${shade(wall, dark ? 0.22 : -0.16)}`; ledge(yBot - 0.05, 0.03, 0.075, 'c|#e4e2dc', t0 - 0.09, t1 + 0.09); ledge(yTop + 0.045, 0.024, 0.055, sk2, t0 - 0.09, t1 + 0.09); for (const t of [t0 - 0.06, t1 + 0.06]) ledge((yTop + yBot) / 2, hh / 2 + 0.03, 0.045, sk2, t - 0.022, t + 0.022); }   // these windows have no painted frame behind them: sill, head and jambs in the round
              if (facade === 'townhouse') { const n = Math.max(5, Math.round((t1 - t0) / 0.11)), sk = `c|${shade(wall, -0.12)}`; for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; ledge((yTop + yBot) / 2, hh / 2 + 0.02, 0.06, sk, t - 0.016, t + 0.016); } ledge(yTop + 0.04, 0.03, 0.075, sk, t0 - 0.05, t1 + 0.05); ledge(yBot - 0.04, 0.03, 0.075, sk, t0 - 0.05, t1 + 0.05); }   // the slatted window of a town house
            });
          }
        }
      }
      // balconies (apartments)
      if (spec.balcony && facade !== 'apartment' && ringIndex === 0 && levels > 1) {                    // (apartments get proper rows of balconies further down)
        const long = [...edges].sort((p, q) => q.len - p.len).slice(0, 2).filter(e => e.len >= 6);
        const floorH = (H - g) / Math.max(1, levels - 1);
        for (const e of long) for (let lv = 0; lv < levels - 1; lv++) {
          const mx = (e.a[0] + e.b[0]) / 2 + e.nx * 0.55, mz = (e.a[1] + e.b[1]) / 2 + e.nz * 0.55;
          fine.box(`c|${shade(wall, lv % 2 ? -0.06 : 0.1)}`, mx, base + g + lv * floorH + 0.5, mz, e.dx, e.dz, e.len / 2 - 0.5, 0.55, 0.55, { bottom: true });
        }
      }
    });

    // Round the corners: a thin cylinder along each outer corner softens the box's sharp edge
    if (outer.length <= 10 && facade !== 'tower' && facade !== 'shed') {
      const cornerKey = `c|${shade(wall, -0.04)}`, r = H > 12 ? 0.2 : 0.14;
      for (let i = 0; i < outer.length; i++) {
        const [x, z] = outer[i], a = outer[(i + outer.length - 1) % outer.length], b2 = outer[(i + 1) % outer.length];
        const ux = x - a[0], uz = z - a[1], vx2 = b2[0] - x, vz2 = b2[1] - z, lu = Math.hypot(ux, uz), lv = Math.hypot(vx2, vz2);
        if (lu < 1 || lv < 1 || Math.abs((ux * vz2 - uz * vx2) / (lu * lv)) < 0.5) continue;      // skip points that are almost in line
        const d = Math.hypot(cx - x, cz - z) || 1;
        fine.prism(cornerKey, x + (cx - x) / d * r * 0.55, low - 0.3, top + parapet, z + (cz - z) / d * r * 0.55, r, 7);
      }
    }

    // --- Roof ---
    const eave = spec.eave ?? 0.4, pitch = spec.pitch ?? 0.45;
    if (shape === 'flat') {
      const holes = b.rings.slice(1);
      const tris = THREE.ShapeUtils.triangulateShape(outer.map(p => new THREE.Vector2(p[0], p[1])), holes.map(h => h.map(p => new THREE.Vector2(p[0], p[1]))));
      const all = outer.concat(...holes);
      for (const [i, j, k] of tris) batch.tri(roofKey, [all[i][0], top, all[i][1]], [all[j][0], top, all[j][1]], [all[k][0], top, all[k][1]], [all[i][0] / 4, all[i][1] / 4], [all[j][0] / 4, all[j][1] / 4], [all[k][0] / 4, all[k][1] / 4]);
      // a tall building gets a set-back top stage, to vary the skyline
      if (rectish && H > 13 && box.short > 9 && (facade === 'office' || facade === 'tower' || facade === 'apartment' || facade === 'public') && random() < 0.7) {
        const k = 0.62 + random() * 0.16, ch = 2.6 + random() * 1.6, inner = outer.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]), ty = top + ch;
        b.crown = { k, ch };                                                           // remembered, so that nothing else is built through it
        for (let i = 0; i < inner.length; i++) {
          const j = (i + 1) % inner.length, len = Math.hypot(inner[j][0] - inner[i][0], inner[j][1] - inner[i][1]);
          if (len < 0.1) continue;
          batch.quad(key('upper'), [inner[i][0], ty, inner[i][1]], [inner[j][0], ty, inner[j][1]], [inner[j][0], top, inner[j][1]], [inner[i][0], top, inner[i][1]], [0, 0, Math.max(1, Math.round(len / bay)), 1]);
          fine.box(`c|${shade(wall, -0.3)}`, (inner[i][0] + inner[j][0]) / 2, ty + 0.05, (inner[i][1] + inner[j][1]) / 2, (inner[j][0] - inner[i][0]) / len, (inner[j][1] - inner[i][1]) / len, len / 2 + 0.1, 0.06, 0.12);
        }
        for (const [i, j, k2] of THREE.ShapeUtils.triangulateShape(inner.map(p => new THREE.Vector2(p[0], p[1])), [])) batch.tri(roofKey, [inner[i][0], ty, inner[i][1]], [inner[j][0], ty, inner[j][1]], [inner[k2][0], ty, inner[k2][1]]);
      }
      // rooftop equipment
      const inside = (x, z, r) => [[r, r], [-r, r], [r, -r], [-r, -r]].every(([dx, dz]) => pointInPolygon(x + dx, z + dz, b.rings));
      const place = r => { for (let n = 0; n < 12; n++) { const u = (random() - 0.5) * box.long * 0.8, v = (random() - 0.5) * box.short * 0.8, x = box.cx + box.ux * u - box.uz * v, z = box.cz + box.uz * u + box.ux * v; if (inside(x, z, r)) return [x, z]; } return null; };
      if (spec.rooftop && box.short > 5) {
        const count = Math.min(6, 2 + Math.floor(box.area / 160)), metal = 'c|#5d6163', used = new Set();
        const unit = (x, z, k) => {                                                                               // outdoor unit: box, black round outlet on the front, feet
          const ux = x + box.ux * k * 1.45, uz = z + box.uz * k * 1.45;
          fine.box('c|#c3c6c5', ux, top + 0.62, uz, box.ux, box.uz, 0.55, 0.45, 0.4, { bottom: true });
          fine.prism('c|#2b2e30', ux - box.uz * 0.41, top + 0.3, top + 0.94, uz + box.ux * 0.41, 0.03, 4);
          fine.box('c|#2b2e30', ux - box.uz * 0.405, top + 0.62, uz + box.ux * 0.405, box.ux, box.uz, 0.36, 0.33, 0.012);
          for (const sgn of [-1, 1]) fine.box(metal, ux + box.ux * sgn * 0.42, top + 0.09, uz + box.uz * sgn * 0.42, box.ux, box.uz, 0.05, 0.09, 0.4);
        };
        for (let n = 0; n < count; n++) {
          let item = pick([...spec.rooftop, 'antenna', 'duct', 'units'], random);
          if ((item === 'stair' || item === 'tank' || item === 'billboard') && used.has(item)) item = 'units';
          used.add(item);
          if (item === 'units') { const p = place(1.2); if (p) { const rows = 1 + Math.floor(random() * 4); for (let k = 0; k < rows; k++) unit(p[0], p[1], k); fine.box(metal, p[0] + box.ux * (rows - 1) * 0.72 + box.uz * 0.55, top + 0.12, p[1] + box.uz * (rows - 1) * 0.72 - box.ux * 0.55, box.ux, box.uz, rows * 0.75, 0.04, 0.05); } }   // pipes behind
          else if (item === 'tank') { const p = place(1.4); if (p) {
            for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fine.box(metal, p[0] + box.ux * sx * 0.9 - box.uz * sz * 0.9, top + 0.7, p[1] + box.uz * sx * 0.9 + box.ux * sz * 0.9, box.ux, box.uz, 0.06, 0.7, 0.06);
            fine.box(metal, p[0], top + 1.4, p[1], box.ux, box.uz, 1.1, 0.06, 1.1, { bottom: true });
            fine.prism('c|#d9dbd8', p[0], top + 1.46, top + 3.3, p[1], 1.05, 12); fine.prism('c|#c2c5c2', p[0], top + 3.3, top + 3.5, p[1], 1.05, 12, 0.3);
            fine.box(metal, p[0] + box.ux * 1.1, top + 1.7, p[1] + box.uz * 1.1, box.ux, box.uz, 0.03, 1.7, 0.2); } }                                         // ladder
          else if (item === 'stair') { const p = place(1.9); if (p) { const wallKey = `c|${shade(wall, -0.08)}`;
            fine.box(wallKey, p[0], top + 1.35, p[1], box.ux, box.uz, 1.7, 1.35, 1.3);
            fine.box(`c|${shade(wall, -0.22)}`, p[0], top + 2.76, p[1], box.ux, box.uz, 1.85, 0.07, 1.45, { bottom: true });                                   // roof that doubles as a canopy
            fine.box('c|#6f7a80', p[0] + box.ux * 0.6 - box.uz * 1.31, top + 1.0, p[1] + box.uz * 0.6 + box.ux * 1.31, box.ux, box.uz, 0.42, 1.0, 0.02);       // door
            fine.box(metal, p[0] - box.ux * 1.2, top + 3.9, p[1] - box.uz * 1.2, box.ux, box.uz, 0.03, 1.1, 0.03); } }                                         // lightning rod
          else if (item === 'antenna') { const p = place(0.5); if (p) { const h = 2.6 + random() * 2.2; fine.box(metal, p[0], top + h / 2, p[1], box.ux, box.uz, 0.035, h / 2, 0.035);
            for (let k = 0; k < 4; k++) fine.box(metal, p[0], top + h - 0.2 - k * 0.32, p[1], box.ux, box.uz, 0.5 - k * 0.07, 0.015, 0.015);
            if (random() < 0.5) fine.prism('c|#e4e6e3', p[0] + box.ux * 0.25, top + h * 0.45, top + h * 0.45 + 0.12, p[1] + box.uz * 0.25, 0.42, 10, 0.1); } }  // dish antenna
          else if (item === 'duct') { const p = place(1.6); if (p) { const len = 1.6 + random() * 2.2;
            fine.box('c|#aeb2b3', p[0], top + 0.55, p[1], box.ux, box.uz, len, 0.25, 0.3, { bottom: true });
            for (const sgn of [-1, 1]) fine.box('c|#aeb2b3', p[0] + box.ux * sgn * len, top + 0.3, p[1] + box.uz * sgn * len, box.ux, box.uz, 0.3, 0.3, 0.3);
            fine.prism('c|#8d9193', p[0], top + 0.8, top + 1.25, p[1], 0.32, 10); fine.prism('c|#6f7477', p[0], top + 1.25, top + 1.33, p[1], 0.4, 10); } }    // exhaust stack
          else if (item === 'billboard' && toRoad) { const p = place(2.2); if (p) { const text = word(pick(signs.texts, random)), [bg, fg] = pick(signs.colors, random); fine.box(`s|${text}|${bg}|${fg}|h`, p[0], top + 3.0, p[1], -toRoad[1], toRoad[0], 3.2, 1.3, 0.12);
            for (const sgn of [-1, 1]) { fine.box(metal, p[0] - toRoad[1] * sgn * 2.6, top + 0.9, p[1] + toRoad[0] * sgn * 2.6, -toRoad[1], toRoad[0], 0.07, 0.9, 0.07); fine.box(metal, p[0] - toRoad[1] * sgn * 2.6 - toRoad[0] * 0.6, top + 1.5, p[1] + toRoad[0] * sgn * 2.6 - toRoad[1] * 0.6, toRoad[0], toRoad[1], 0.6, 0.04, 0.04); } } }
        }
        // rooftop railing (a thin rail on top of the parapet)
        if (box.area > 90 && random() < 0.65) {
          const ry = top + (spec.parapet || 0.3) + 0.5;
          for (let i = 0; i < outer.length; i++) {
            const pa = outer[i], pb = outer[(i + 1) % outer.length], len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]); if (len < 1) continue;
            const dx = (pb[0] - pa[0]) / len, dz = (pb[1] - pa[1]) / len;
            fine.box(metal, (pa[0] + pb[0]) / 2, ry, (pa[1] + pb[1]) / 2, dx, dz, len / 2, 0.02, 0.02); fine.box(metal, (pa[0] + pb[0]) / 2, ry - 0.25, (pa[1] + pb[1]) / 2, dx, dz, len / 2, 0.012, 0.012);
            for (let d = 0; d <= len; d += Math.max(1.6, len / Math.max(1, Math.round(len / 2)))) fine.box(metal, pa[0] + dx * d, ry - 0.25, pa[1] + dz * d, dx, dz, 0.02, 0.27, 0.02);
          }
        }
      }
    } else if (shape === 'inset') {
      const k = 0.45, rise = Math.min(2.4, pitch * box.short * 0.5);
      const inner = outer.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
      for (let i = 0; i < outer.length; i++) {
        const j = (i + 1) % outer.length, len = Math.hypot(outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]);
        batch.quad(roofKey, [outer[i][0], top, outer[i][1]], [outer[j][0], top, outer[j][1]], [inner[j][0], top + rise, inner[j][1]], [inner[i][0], top + rise, inner[i][1]], [0, 1.5, len / 2, 0]);
      }
      for (const [i, j, k2] of THREE.ShapeUtils.triangulateShape(inner.map(p => new THREE.Vector2(p[0], p[1])), [])) batch.tri(roofKey, [inner[i][0], top + rise, inner[i][1]], [inner[j][0], top + rise, inner[j][1]], [inner[k2][0], top + rise, inner[k2][1]]);
    } else {
      // Gable and hip. street-gable runs the ridge parallel to the road
      let ux = box.ux, uz = box.uz, L = box.long, W = box.short;
      if (shape === 'street-gable' && front && Math.abs(front.dx * ux + front.dz * uz) < 0.5) { [ux, uz] = [-uz, ux]; [L, W] = [W, L]; }
      const hip = shape === 'hip', a = L / 2 + eave, w = W / 2 + eave, rise = Math.min(spec.podium ? 6 : 4.2, pitch * w);
      const ye = top - eave * pitch * 0.6, yr = ye + rise, ar = hip ? Math.max(0.15, a - w) : a;
      const Q = (u, v, y) => [box.cx + ux * u - uz * v, y, box.cz + uz * u + ux * v];
      const slope = Math.hypot(w, rise);
      batch.quad(roofKey, Q(-a, w, ye), Q(a, w, ye), Q(ar, 0, yr), Q(-ar, 0, yr), [0, slope / 2, a, 0]);
      batch.quad(roofKey, Q(a, -w, ye), Q(-a, -w, ye), Q(-ar, 0, yr), Q(ar, 0, yr), [0, slope / 2, a, 0]);
      for (const s of [-1, 1]) {
        if (hip) batch.tri(roofKey, Q(s * a, -w * s, ye), Q(s * a, w * s, ye), Q(s * ar, 0, yr), [0, slope / 2], [w, slope / 2], [w / 2, 0]);
        else batch.tri(`c|${wall}`, Q(s * L / 2, -W / 2, top), Q(s * L / 2, W / 2, top), Q(s * L / 2, 0, top + pitch * W / 2));       // gable wall
      }
      fine.box(`c|${shade(roofColor, -0.25)}`, box.cx, yr + 0.08, box.cz, ux, uz, ar, 0.12, 0.16);                                // ridge
      const fascia = `c|${shade(roofColor, -0.38)}`;                                                                              // eave thickness
      // The roof's trimmings: round ridge tiles laid end to end with a taller end tile at each end of the ridge, and along each eave a rain gutter
      // hung on brackets, with a hopper where it turns down into the pipe.
      { const capK = `c|${shade(roofColor, -0.12)}`, endK = `c|${shade(roofColor, -0.3)}`, gut = `c|${['#8f9496', '#e9e6dc', '#6b5a4a', '#3a3d40'][(b.seed >>> 11) % 4]}`;
        for (let u = -ar + 0.2; u < ar - 0.1; u += 0.42) { const p = Q(u, 0, yr + 0.2); fine.box(capK, p[0], p[1], p[2], ux, uz, 0.19, 0.045, 0.12); const j = Q(u + 0.2, 0, yr + 0.215); fine.box(endK, j[0], j[1], j[2], ux, uz, 0.02, 0.055, 0.135); }
        for (const sgn of [-1, 1]) { const p = Q(sgn * ar, 0, yr + 0.2); fine.box(capK, p[0], p[1] + 0.03, p[2], ux, uz, 0.045, 0.1, 0.15); const t = Q(sgn * ar, 0, yr + 0.36); fine.box(endK, t[0], t[1], t[2], ux, uz, 0.04, 0.035, 0.07); }
        for (const sgn of [-1, 1]) { const p = Q(0, sgn * (w + 0.06), ye - 0.1); fine.box(gut, p[0], p[1], p[2], ux, uz, a, 0.045, 0.06, { bottom: true }); const q = Q(0, sgn * (w + 0.06), ye - 0.062); fine.box('c|#2f3336', q[0], q[1], q[2], ux, uz, a - 0.02, 0.01, 0.04);
          for (let u = -a + 0.4; u < a; u += 0.9) { const k = Q(u, sgn * (w + 0.02), ye - 0.1); fine.box('c|#5f6569', k[0], k[1], k[2], ux, uz, 0.012, 0.06, 0.05); }
          const hp = Q(-a + 0.12, sgn * (w + 0.06), ye - 0.2); fine.box(gut, hp[0], hp[1], hp[2], ux, uz, 0.07, 0.07, 0.07); } }
      for (const s of [-1, 1]) { const p = Q(0, s * (w - 0.03), ye - 0.09); fine.box(fascia, p[0], p[1], p[2], ux, uz, a, 0.1, 0.05, { bottom: true }); }
      if (hip) for (const s of [-1, 1]) { const p = Q(s * (a - 0.03), 0, ye - 0.09); fine.box(fascia, p[0], p[1], p[2], -uz, ux, w, 0.1, 0.05, { bottom: true }); }
      else for (const s of [-1, 1]) for (const v of [-1, 1]) {                                                                    // barge board
        const p0 = Q(s * (a - 0.02), v * w, ye), p1 = Q(s * (a - 0.02), 0, yr), d = 0.2;
        batch.quad(fascia, p0, p1, [p1[0], p1[1] - d, p1[2]], [p0[0], p0[1] - d, p0[2]]);
      }
      // On the roof: a TV antenna on the ridge and a small vent (the mix differs per house)
      const metal = 'c|#8b9093';
      if (random() < 0.55) { const t = (random() - 0.5) * ar * 1.2, p = Q(t, 0, yr), h = 1.3 + random() * 0.6;
        fine.box(metal, p[0], p[1] + h / 2, p[2], ux, uz, 0.02, h / 2, 0.02); fine.box(metal, p[0], p[1] + h, p[2], -uz, ux, 0.55, 0.012, 0.012);
        for (let k = 0; k < 6; k++) fine.box(metal, p[0] - uz * (k * 0.2 - 0.5), p[1] + h, p[2] + ux * (k * 0.2 - 0.5), ux, uz, 0.26 - k * 0.025, 0.01, 0.01); }
      if (random() < 0.3) { const p = Q((random() - 0.5) * ar, (random() < 0.5 ? 1 : -1) * w * 0.35, yr - (yr - ye) * 0.35); fine.box('c|#a6a39b', p[0], p[1] + 0.22, p[2], ux, uz, 0.16, 0.24, 0.16); fine.box('c|#6e6b64', p[0], p[1] + 0.48, p[2], ux, uz, 0.2, 0.025, 0.2, { bottom: true }); }
    }

    // --- Front decoration ---
    if (front) {
      const e = front, mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
      const clear = surface.classAt(mx + e.nx * 0.9, mz + e.nz * 0.9) !== C.BUILDING;
      const P = (t, out, y) => [e.a[0] + e.dx * t + e.nx * out, y, e.a[1] + e.dz * t + e.nz * out];
      if (spec.pent && clear) batch.quad(roofKey, P(0, 0.02, base + g + 0.25), P(e.len, 0.02, base + g + 0.25), P(e.len, 0.85, base + g - 0.1), P(0, 0.85, base + g - 0.1), [0, 0, e.len / 2, 0.5]);
      const wantsAwning = spec.awning && random() < spec.awning, wantsSign = spec.sign && random() < spec.sign, wantsSide = spec.sideSign && random() < spec.sideSign;
      if (wantsAwning && clear) {
        const color = style.awning || pick(signs.awnings, random);
        const stripes = Math.max(1, Math.round(e.len / 0.9)), y0 = base + g - 0.15, y1 = base + g - 0.6, t0 = 0.2, t1 = e.len - 0.2;
        batch.quad(`a|${color}`, P(t0, 0.02, y0), P(t1, 0.02, y0), P(t1, 1.0, y1), P(t0, 1.0, y1), [0, 0, stripes, 1]);
        batch.quad(`a|${color}`, P(t0, 1.0, y1), P(t1, 1.0, y1), P(t1, 1.0, y1 - 0.24), P(t0, 1.0, y1 - 0.24), [0, 0.7, stripes, 1]);          // valance
        for (const t of [t0, t1]) { batch.tri(`a|${color}`, P(t, 0.02, y0), P(t, 1.0, y1), P(t, 0.02, y1), [0, 0], [0.3, 1], [0, 1]); const p = P(t, 0.5, y1 - 0.02); fine.box('c|#5f6366', p[0], p[1], p[2], e.nx, e.nz, 0.5, 0.015, 0.015); }
      }
      if ((wantsSign || style.sign) && e.len > 2.6) {
        const text = style.sign || word(pick(signs.texts, random)), [bg, fg] = pick(signs.colors, random), half = Math.min(e.len / 2 - 0.25, 1.2 + text.length * 0.45);
        const sgn = e.nx * e.dz - e.nz * e.dx > 0 ? -1 : 1, sy = base + g + 0.5;
        fine.box('c|#2f3336', mx + e.nx * 0.06, sy, mz + e.nz * 0.06, e.dx * sgn, e.dz * sgn, half + 0.06, 0.42, 0.06, { bottom: true });       // frame
        fine.box(`s|${text}|${bg}|${fg}|h`, mx + e.nx * 0.14, sy, mz + e.nz * 0.14, e.dx * sgn, e.dz * sgn, half, 0.36, 0.05);
        for (let k = 0, lamps = Math.max(2, Math.round(half)); k < lamps; k++) {                                                             // lamps that light the sign
          const t = e.len / 2 + (k / (lamps - 1) - 0.5) * half * 1.5, p = P(t, 0.3, sy + 0.5);
          fine.box('c|#2f3336', p[0] - e.nx * 0.12, p[1], p[2] - e.nz * 0.12, e.nx, e.nz, 0.2, 0.015, 0.015); fine.box('c|#e9e2c8', p[0] + e.nx * 0.06, p[1] - 0.04, p[2] + e.nz * 0.06, e.dx, e.dz, 0.07, 0.035, 0.05, { bottom: true });
        }
      }
      if (wantsSide && clear && H > 6) {
        const text = word(pick(signs.texts, random)), [bg, fg] = pick(signs.colors, random), t = random() < 0.5 ? 0.35 : e.len - 0.35;
        const p = P(t, 0.5, base + g + 1.5);
        fine.box(`s|${text}|${bg}|${fg}|v`, p[0], p[1], p[2], e.nx, e.nz, 0.36, 1.25, 0.07);
        fine.box('c|#2f3336', p[0], p[1], p[2], e.nx, e.nz, 0.4, 1.29, 0.045, { bottom: true });
        for (const dy of [-1.0, 1.0]) { const q = P(t, 0.07, p[1] + dy); fine.box('c|#2f3336', q[0], q[1], q[2], e.nx, e.nz, 0.08, 0.025, 0.025); }
      }
      const doorW = Math.min(bay, e.len), entry = P(e.len / 2, 0.22, base + 0.06);
      { const q = P(e.len / 2, 0.8, 0); (scene.simEntrances ||= []).push({ building: index, x: q[0], z: q[2], facing: [e.nx, e.nz], main: true, width: +Math.min(doorW, 1.8).toFixed(2) }); }   // the same door, as a point outside it (for the simulation export)
      lots.push({ x: cx, z: cz, kind, entry: [entry[0], entry[2]], seed: b.seed, front: clear ? { x: mx, z: mz, nx: e.nx, nz: e.nz, dx: e.dx, dz: e.dz, len: e.len, y: base } : null });
      if (clear) { fine.box('c|#a9a59b', entry[0], entry[1], entry[2], e.dx, e.dz, doorW * 0.42, 0.07, 0.22, { bottom: true }); pad(entry[0], entry[2], e.dx, e.dz, doorW * 0.42, 0.22); }                   // entrance step
      const boxAt = (keyName, t, out, y, hx, hy, hz, along = true) => { const p = P(t, out, y); fine.box(keyName, p[0], p[1], p[2], along ? e.dx : e.nx, along ? e.dz : e.nz, hx, hy, hz, { bottom: true }); return p; };
      const trimKey = `c|${shade(wall, -0.2)}`, deep = (out, t = e.len / 2) => { const p = P(t, out, 0); return surface.classAt(p[0], p[2]) === C.LOT; };
      // Houses: a balcony (with posts) over the front door. It projects, so only where the lot has room
      let balcony = false;
      if (facade === 'house' && levels >= 2 && e.len >= 5 && clear && deep(1.6) && random() < 0.6) {
        balcony = true;
        const bw = Math.min(e.len * 0.36, 2.3), y = base + g, panel = `c|${shade(wall, random() < 0.5 ? -0.12 : 0.08)}`;
        boxAt(trimKey, e.len / 2, 0.5, y, bw, 0.07, 0.5);
        boxAt(panel, e.len / 2, 0.97, y + 0.55, bw, 0.5, 0.035);
        if (random() < 0.45) {                                                                                                          // a futon aired over the balcony rail: folded over it, quilted in squares, held by two big clips
          const fc = pick(['#f1ece2', '#dfe7f2', '#f2dfe0', '#e6efd9'], random), ft = e.len / 2 + (random() - 0.5) * bw, fw = Math.min(0.55, bw * 0.4), seam = `c|${shade(fc, -0.14)}`;
          boxAt(`c|${fc}`, ft, 0.98, y + 0.8, fw, 0.045, 0.1); boxAt(`c|${fc}`, ft, 1.07, y + 0.5, fw, 0.32, 0.035); boxAt(`c|${shade(fc, -0.05)}`, ft, 0.9, y + 0.62, fw, 0.2, 0.03);
          for (let k = 1; k < 4; k++) boxAt(seam, ft, 1.107, y + 0.18 + k * 0.16, fw, 0.004, 0.002); for (let k = -1; k <= 1; k++) boxAt(seam, ft + k * fw * 0.5, 1.107, y + 0.5, 0.004, 0.32, 0.002);
          boxAt(`c|${shade(fc, -0.2)}`, ft, 1.106, y + 0.19, fw, 0.012, 0.004);
          for (const sgn of [-1, 1]) { boxAt(`c|${pick(['#3d7fd9', '#e2617f', '#4fa35c'], random)}`, ft + sgn * fw * 0.6, 0.98, y + 0.83, 0.03, 0.06, 0.13); } }
        for (const s of [-1, 1]) { boxAt(panel, e.len / 2 + s * (bw - 0.035), 0.5, y + 0.55, 0.47, 0.5, 0.035, false); const p = boxAt(trimKey, e.len / 2 + s * (bw - 0.07), 0.92, base + g / 2, 0.06, g / 2, 0.06); surface.solids.as('post').circle(p[0], p[2], 0.1); }
      }
      // Shops: side walls and a beam around the opening (the shop window looks recessed)
      if ((facade === 'shop' || facade === 'office') && e.len > 3.5) {
        for (const t of [0.11, e.len - 0.11]) boxAt(`c|${shade(wall, -0.1)}`, t, 0.09, base + g / 2, 0.11, g / 2, 0.11);
        boxAt(`c|${shade(wall, -0.16)}`, e.len / 2, 0.09, base + g - 0.16, e.len / 2, 0.16, 0.11);
      }
      // Ground floor of offices and shops: entrance canopy and doors, a colour band, shutters and posters, a standing sign and planters out front (the mix differs per building)
      if ((facade === 'shop' || facade === 'office') && e.len > 4.2 && clear) {
        const accent = pick(signs.awnings, random), nb = Math.max(1, Math.round(e.len / bay)), bw = e.len / nb, mid = Math.floor(nb / 2), dark = 'c|#2b2f33';
        const tc = (mid + 0.5) * bw, dh = Math.min(2.25, g - 0.9);
        if (facade === 'office') {
          if (!wantsAwning) { boxAt(`c|${shade(wall, -0.3)}`, tc, 0.55, base + dh + 0.42, Math.min(bw * 0.5, 1.5), 0.05, 0.55); for (const sgn of [-1, 1]) boxAt('c|#5f6366', tc + sgn * Math.min(bw * 0.42, 1.3), 0.5, base + dh + 0.75, 0.015, 0.3, 0.015); }   // entrance canopy
          if (random() < 0.55) boxAt(`c|${accent}`, e.len / 2, 0.115, base + g - 0.5, e.len / 2 - 0.24, 0.13, 0.012);                                // colour band
        }
        for (const sgn of [-1, 1]) boxAt('c|#c9cdd0', tc + sgn * 0.14, 0.1, base + 1.05, 0.015, 0.28, 0.015);                                         // handles
        for (let i = 0; i < nb; i++) {
          if (i === mid) continue;
          const t = (i + 0.5) * bw, roll = random();
          if (roll < 0.16) {                                                                                                                         // closed shutter
            boxAt('c|#b3b7b9', t, 0.07, base + dh / 2 + 0.1, bw * 0.42, dh / 2, 0.02);
            for (let k = 1; k < 6; k++) boxAt('c|#8f9496', t, 0.095, base + 0.1 + dh * k / 6, bw * 0.42, 0.012, 0.006);
          } else if (roll < 0.5) {                                                                                                                   // posters on the glass
            // each poster is a sheet with something on it: a coloured head, a picture, lines of print, and tape at the top corners
            for (let k = 0, m = 1 + Math.floor(random() * 3); k < m; k++) { const pt = t + (k - (m - 1) / 2) * 0.55, py = base + 1.0 + random() * 0.6, paper = pick(['#f4f1e6', '#f6ecc4', '#f4f1e6', '#e9eef2'], random), head = pick(['#d94b3d', '#3d7fd9', '#4fa35c', '#e8a53a', '#7a4fb0'], random), tall = random() < 0.5 ? 0.28 : 0.2;
              boxAt(`c|${paper}`, pt, 0.07, py, 0.19, tall, 0.004); boxAt(`c|${head}`, pt, 0.075, py + tall - 0.045, 0.19, 0.045, 0.003); boxAt(`c|${pick(['#8fb7d9', '#e9b4a0', '#b7d9a0', '#f1dc8a'], random)}`, pt, 0.075, py + tall * 0.3, 0.15, tall * 0.28, 0.003);
              for (let l = 0; l < 3; l++) boxAt('c|#3a3d40', pt - 0.03 * (l % 2), 0.075, py - tall * 0.25 - l * 0.045, 0.15 - 0.03 * (l % 2), 0.011, 0.003);
              for (const sgn of [-1, 1]) boxAt('c|#e9e3c8', pt + sgn * 0.17, 0.076, py + tall - 0.012, 0.025, 0.012, 0.003); }
          } else if (roll < 0.62) boxAt(`c|${shade(wall, -0.2)}`, t, 0.07, base + 0.32, bw * 0.42, 0.3, 0.03);                                         // low wall under the window
        }
        // out front (only where the lot has room; these are solid)
        const stand = (t, out, clear = 0) => { const q = P(t, out, 0); if (surface.classAt(q[0], q[2]) !== C.LOT || (clear && claimed(q[0], q[2], clear))) return null; claim(q[0], q[2], Math.max(0.4, clear), true); return q; };
        if (random() < 0.6) { const q = stand(tc + (random() < 0.5 ? -1 : 1) * (bw * 0.5 + 0.2), 0.75); if (q) { const y = surface.heightAt(q[0], q[2]), text = word(pick(signs.texts, random)), [bg, fg] = pick(signs.colors, random);
          fine.box(`s|${text}|${bg}|${fg}|v`, q[0], y + 0.5, q[2], e.dx, e.dz, 0.26, 0.46, 0.03); fine.box(dark, q[0], y + 0.5, q[2], e.dx, e.dz, 0.29, 0.5, 0.018, { bottom: true }); surface.solids.as('sign').circle(q[0], q[2], 0.25, 1.0); } }   // standing sign
        for (const sgn of [-1, 1]) if (random() < 0.5) { const q = stand(tc + sgn * Math.min(bw * 0.5, 1.2), 0.42, 0.45); if (q) { const y = surface.heightAt(q[0], q[2]);
          planters.push([q[0], q[2]]); } }                                                                                          // a potted plant (the same leafy one as by the houses, not a green cone)
        // What the shop sells shows out front. Each shop is one of six trades, and sets out its own things on the pavement.
        if (facade === 'shop') { const trade = (b.seed >>> 8) % 6, hsh = k => hash2(b.seed % 7919 + k * 53, k * 17 + 3), sideT = tc + ((b.seed >>> 11) % 2 ? 1 : -1) * Math.min(bw * 0.5 + 0.9, e.len / 2 - 0.7);
          const putAt = (keyName, q, y, hx, hy, hz, along = true) => fine.box(keyName, q[0], y, q[2], along ? e.dx : e.nx, along ? e.dz : e.nz, hx, hy, hz, { bottom: true });
          if (trade === 0 || trade === 1 || trade === 4) {                                                             // a shop curtain over the door (indigo, white or brown), on its pole
            const cloth = ['c|#27406b', 'c|#f1eee4', 'c|#6b3f2a', 'c|#1f2a33', 'c|#7a2f2a'][(b.seed >>> 13) % 5], wN = Math.min(bw * 0.4, 0.95), y = base + dh - 0.02;
            boxAt('c|#5a4636', tc, 0.14, y + 0.02, wN + 0.08, 0.015, 0.015);
            for (let k = 0; k < 4; k++) { const t = tc - wN + (k + 0.5) * wN / 2; boxAt(cloth, t, 0.14, y - 0.2 - (hsh(k) % 3) * 0.015, wN / 4 - 0.012, 0.2, 0.006); if (k === 1 || k === 2) boxAt(cloth === 'c|#f1eee4' ? 'c|#27406b' : 'c|#f1eee4', t, 0.147, y - 0.2, 0.07, 0.07, 0.003); } }
          if (trade === 4) {                                                                                         // a paper lantern by the door, and crates of empties
            const q = P(tc + Math.min(bw * 0.45, 1.05), 0.32, 0), y = base + 1.55;
            fine.prism('c|#c8372b', q[0], y, y + 0.2, q[2], 0.13, 10, 0.17); fine.prism('c|#c8372b', q[0], y + 0.2, y + 0.4, q[2], 0.17, 10, 0.13); fine.prism('c|#15171a', q[0], y - 0.03, y, q[2], 0.1, 8); fine.prism('c|#15171a', q[0], y + 0.4, y + 0.43, q[2], 0.1, 8); fine.box('c|#15171a', q[0], y + 0.53, q[2], e.dx, e.dz, 0.006, 0.1, 0.006); fine.box('c|#15171a', q[0], y + 0.2, q[2], e.nx, e.nz, 0.175, 0.07, 0.01);
            const c = stand(sideT, 0.45); if (c) { const y0 = surface.heightAt(c[0], c[2]); for (let k = 0; k < 3; k++) { putAt(['c|#e8c53a', 'c|#3d7fd9', 'c|#c8372b'][k], c, y0 + 0.15 + k * 0.31, 0.26, 0.15, 0.19); putAt('c|#15171a', c, y0 + 0.27 + k * 0.31, 0.2, 0.03, 0.13); } surface.solids.as('other').circle(c[0], c[2], 0.3, 0.95); } }
          if (trade === 0) for (let k = 0; k < 3; k++) {                                                                // a greengrocer: sloping boxes of fruit and vegetables, each with its price card
            const c = stand(sideT + (k - 1) * 0.72, 0.5); if (!c) continue; const y0 = surface.heightAt(c[0], c[2]), tone = ['c|#e8862a', 'c|#5aa24a', 'c|#d94b3d', 'c|#e8c53a', 'c|#7a4a8a', 'c|#9ccf5a'][hsh(k) % 6];
            putAt('c|#8a6a48', c, y0 + 0.2, 0.3, 0.2, 0.22); putAt('c|#a9855c', c, y0 + 0.47, 0.32, 0.07, 0.24);
            for (let a = 0; a < 4; a++) for (let d = 0; d < 3; d++) fine.prism(tone, c[0] + e.dx * (a - 1.5) * 0.14 + e.nx * (d - 1) * 0.13, y0 + 0.52, y0 + 0.62, c[2] + e.dz * (a - 1.5) * 0.14 + e.nz * (d - 1) * 0.13, 0.06, 6, 0.03);
            fine.box('c|#f4f4f1', c[0] - e.nx * 0.2, y0 + 0.72, c[2] - e.nz * 0.2, e.dx, e.dz, 0.09, 0.06, 0.004); fine.box('c|#c8372b', c[0] - e.nx * 0.195, y0 + 0.72, c[2] - e.nz * 0.195, e.dx, e.dz, 0.05, 0.02, 0.004);
            surface.solids.as('planter').circle(c[0], c[2], 0.34, 0.8); }
          if (trade === 1) for (let k = 0; k < 4; k++) {                                                                // a florist: buckets of cut flowers on two steps
            const c = stand(sideT + (k % 2 - 0.5) * 0.5 + Math.floor(k / 2) * 0.1, 0.35 + Math.floor(k / 2) * 0.42); if (!c) continue; const y0 = surface.heightAt(c[0], c[2]) + (k < 2 ? 0.3 : 0), bloom = ['c|#e85a8a', 'c|#f2c53a', 'c|#f4f4f1', 'c|#d94b3d', 'c|#9a6ad0', 'c|#f29a4a'][hsh(k) % 6];
            if (k < 2) putAt('c|#8a6a48', c, y0 - 0.15, 0.24, 0.15, 0.2);
            fine.prism(['c|#5d6f7a', 'c|#3a3d40', 'c|#c9cccd'][hsh(k + 9) % 3], c[0], y0, y0 + 0.3, c[2], 0.11, 8, 0.14);
            for (let a = 0; a < 7; a++) { const an = a * 0.9, r = 0.03 + (a % 3) * 0.035, x = c[0] + Math.cos(an) * r, z = c[2] + Math.sin(an) * r; fine.box('c|#4f8a46', x, y0 + 0.42, z, e.dx, e.dz, 0.006, 0.14, 0.006); fine.prism(bloom, x, y0 + 0.54, y0 + 0.6, z, 0.035, 5, 0.012); }
            surface.solids.as('planter').circle(c[0], c[2], 0.2, 0.7); }
          if (trade === 2) { const c = stand(sideT, 0.5); if (c) { const y0 = surface.heightAt(c[0], c[2]);                 // a bookshop: a wagon of magazines and paperbacks
            putAt('c|#6b5140', c, y0 + 0.45, 0.6, 0.03, 0.28); putAt('c|#6b5140', c, y0 + 0.62, 0.6, 0.14, 0.02); for (const sgn of [-1, 1]) { const q2 = [c[0] + e.dx * sgn * 0.5, 0, c[2] + e.dz * sgn * 0.5]; putAt('c|#3a3d40', q2, y0 + 0.22, 0.02, 0.22, 0.24); fine.prism('c|#15171a', q2[0], y0, y0 + 0.08, q2[2], 0.05, 8); }
            for (let k = 0; k < 9; k++) putAt(['c|#d94b3d', 'c|#3d7fd9', 'c|#f4f1e6', 'c|#e8c53a', 'c|#4fa35c', 'c|#7a5ab0', 'c|#f29a4a'][hsh(k) % 7], [c[0] + e.dx * (k - 4) * 0.125 + e.nx * 0.05, 0, c[2] + e.dz * (k - 4) * 0.125 + e.nz * 0.05], y0 + 0.58 + (hsh(k + 5) % 3) * 0.012, 0.05, 0.1, 0.012 + (hsh(k) % 3) * 0.004);
            surface.solids.as('bench').segment(c[0] - e.dx * 0.5, c[2] - e.dz * 0.5, c[0] + e.dx * 0.5, c[2] + e.dz * 0.5, 0.3, 0.9); } }
          if (trade === 3) { const c = stand(sideT, 0.6); if (c) { const y0 = surface.heightAt(c[0], c[2]);                 // a café: a bench, a small table and the menu on an easel
            putAt('c|#8a6a48', c, y0 + 0.42, 0.55, 0.025, 0.17); for (const sgn of [-1, 1]) putAt('c|#3a3d40', [c[0] + e.dx * sgn * 0.45, 0, c[2] + e.dz * sgn * 0.45], y0 + 0.2, 0.02, 0.2, 0.15);
            const t2 = [c[0] + e.dx * 0.95, 0, c[2] + e.dz * 0.95]; fine.prism('c|#3a3d40', t2[0], y0, y0 + 0.66, t2[2], 0.025, 6); fine.prism('c|#d9d4c6', t2[0], y0 + 0.66, y0 + 0.69, t2[2], 0.27, 12); fine.prism('c|#3a3d40', t2[0], y0, y0 + 0.02, t2[2], 0.18, 8);
            fine.prism('c|#f4f4f1', t2[0] + 0.08, y0 + 0.69, y0 + 0.77, t2[2], 0.035, 8, 0.04);
            surface.solids.as('bicycle').segment(c[0] - e.dx * 0.5, c[2] - e.dz * 0.5, c[0] + e.dx * 1.1, c[2] + e.dz * 1.1, 0.22, 0.7); } }
          if (trade === 5) for (let k = 0; k < 2; k++) { const c = stand(sideT + k * 0.42, 0.34); if (!c) continue; const y0 = surface.heightAt(c[0], c[2]), tone = ['c|#c8372b', 'c|#2f66b0', 'c|#e8c53a', 'c|#4fa35c'][hsh(k) % 4];   // capsule-toy machines, two high
            for (let lv = 0; lv < 2; lv++) { const y = y0 + 0.08 + lv * 0.62; putAt(tone, c, y + 0.14, 0.17, 0.14, 0.16); putAt('c|#dfe9ee', c, y + 0.42, 0.16, 0.14, 0.15); putAt(tone, c, y + 0.575, 0.17, 0.015, 0.16);
              for (let a = 0; a < 5; a++) fine.prism(['c|#d94b3d', 'c|#3d7fd9', 'c|#e8c53a', 'c|#4fa35c', 'c|#f29a4a'][(a + hsh(k)) % 5], c[0] + e.dx * (a - 2) * 0.05 + e.nx * 0.155, y + 0.3 + (a % 2) * 0.05, y + 0.36 + (a % 2) * 0.05, c[2] + e.dz * (a - 2) * 0.05 + e.nz * 0.155, 0.03, 6);
              fine.prism('c|#c9cccd', c[0] + e.nx * 0.165, y + 0.12, y + 0.18, c[2] + e.nz * 0.165, 0.035, 8); fine.box('c|#15171a', c[0] + e.nx * 0.165, y + 0.04, c[2] + e.nz * 0.165, e.dx, e.dz, 0.06, 0.03, 0.006); }
            putAt('c|#3a3d40', c, y0 + 0.04, 0.18, 0.04, 0.17); surface.solids.as('other').circle(c[0], c[2], 0.24, 1.3); }
        }
      }
      // --- Breaking up the box ---------------------------------------------------------------
      // A map gives little more than a rectangle, and a rectangle pulled straight up reads as "a 3D box". Real houses have a
      // one-storey wing with its own lean-to roof, a bay window, an outside stair. These are added where the lot has room.
      const lotFree = (w, t0, t1, d0, d1) => { for (let t = t0; t <= t1 + 0.01; t += 0.6) for (const o of [d0, (d0 + d1) / 2, d1]) { const x = w.a[0] + w.dx * t + w.nx * o, z = w.a[1] + w.dz * t + w.nz * o; if (surface.classAt(x, z) !== C.LOT || surface.railAt(x, z) || surface.parkAt?.(x, z)) return false; } return true; };
      const wallTone = `c|${wall}`;
      if ((facade === 'house' || facade === 'townhouse') && levels >= 2 && outerEdges) {
        const sides = outerEdges.filter(w => w !== e && w.len >= 4.2).sort((p, q) => (b.seed * 13 + Math.round(p.len * 7)) % 5 - (b.seed * 13 + Math.round(q.len * 7)) % 5);
        for (const w of sides) {
          if (random() > 0.75) break;
          const depth = 1.7 + random() * 0.9, len = Math.min(w.len - 0.6, Math.max(3, w.len * (0.45 + random() * 0.3))), t0 = random() < 0.5 ? 0.3 : w.len - 0.3 - len, t1 = t0 + len, hA = g - 0.12, rise = depth * 0.34;
          if (!lotFree(w, t0 - 0.3, t1 + 0.3, 0.4, depth + 0.8)) continue;
          const W = (t, out, y) => [w.a[0] + w.dx * t + w.nx * out, y, w.a[1] + w.dz * t + w.nz * out], nb = Math.max(1, Math.round(len / bay)), yb = base, yt = base + hA;
          batch.quad(key('ground'), W(t0, depth, yt), W(t1, depth, yt), W(t1, depth, yb), W(t0, depth, yb), [0, 1 - hA / g, nb, 1], [0.92, 0.92, 0.8, 0.8]);
          for (const t of [t0, t1]) { batch.quad(wallTone, W(t, 0, yt), W(t, depth, yt), W(t, depth, yb), W(t, 0, yb), [0, 0, 1, 1], [0.84, 0.93, 0.8, 0.74]); batch.tri(wallTone, W(t, 0, yt), W(t, depth, yt), W(t, 0, yt + rise), [0, 0], [1, 0], [0, 1], [0.84, 0.93, 0.86]); }
          batch.quad(plain, W(t0, depth, yb), W(t1, depth, yb), W(t1, depth, low - 0.5), W(t0, depth, low - 0.5));
          batch.quad(roofKey, W(t0 - 0.25, 0, yt + rise), W(t1 + 0.25, 0, yt + rise), W(t1 + 0.25, depth + 0.35, yt - 0.1), W(t0 - 0.25, depth + 0.35, yt - 0.1), [0, 0, (len + 0.5) / 2, 0.6]);
          { const q = W((t0 + t1) / 2, depth + 0.33, yt - 0.17); fine.box(`c|${shade(roofColor, -0.38)}`, q[0], q[1], q[2], w.dx, w.dz, len / 2 + 0.25, 0.07, 0.04, { bottom: true }); }
          const s0 = W(t0, depth / 2, 0), s1 = W(t1, depth / 2, 0); surface.solids.as('other').segment(s0[0], s0[2], s1[0], s1[2], depth / 2 + 0.1);
          break;
        }
        // a bay window on an upper floor
        if (random() < 0.45 && e.len > 4.5 && clear) { const t = e.len * (random() < 0.5 ? 0.24 : 0.76), yb = base + g + 0.85, yt = yb + 1.05, frame = `c|${shade(wall, 0.12)}`;
          boxAt(frame, t, 0.2, (yb + yt) / 2, 0.85, 0.53, 0.2); boxAt('c|#8fb2c6', t, 0.405, (yb + yt) / 2 + 0.02, 0.74, 0.42, 0.006); boxAt(frame, t, 0.41, (yb + yt) / 2 + 0.02, 0.025, 0.42, 0.01);
          boxAt(`c|${shade(roofColor, -0.1)}`, t, 0.24, yt + 0.05, 0.95, 0.05, 0.3); }
      }
      // Apartments: an open corridor along the back on every upper floor, and a steel stair at its end
      if (facade === 'apartment' && outerEdges && levels >= 2 && levels <= 6) {
        const back = outerEdges.filter(w => w !== e && w.len >= 8 && w.nx * e.nx + w.nz * e.nz < -0.7).sort((p, q) => q.len - p.len)[0];
        if (back && lotFree(back, 0.3, back.len - 0.3, 0.4, 1.9)) {
          const w = back, W = (t, out, y) => [w.a[0] + w.dx * t + w.nx * out, y, w.a[1] + w.dz * t + w.nz * out], floorH2 = (H - g) / Math.max(1, levels - 1), steel = 'c|#7d858a', slab = `c|${shade(wall, -0.16)}`;
          const put = (keyName, t, out, y, hx, hy, hz) => { const q = W(t, out, y); fine.box(keyName, q[0], q[1], q[2], w.dx, w.dz, hx, hy, hz, { bottom: true }); };
          for (let lv = 1; lv < levels; lv++) { const y = base + g + (lv - 1) * floorH2;
            put(slab, w.len / 2, 0.65, y - 0.08, w.len / 2, 0.08, 0.65); put(`c|${shade(wall, -0.06)}`, w.len / 2, 1.27, y + 0.5, w.len / 2, 0.5, 0.03);
            for (let t = 0.1; t <= w.len; t += Math.max(2.4, w.len / Math.round(w.len / 3.6))) put(steel, Math.min(w.len - 0.1, t), 1.25, y - floorH2 / 2 + 0.2, 0.05, floorH2 / 2 + 0.3, 0.05); }
          for (let t = 0.1; t <= w.len; t += Math.max(2.4, w.len / Math.round(w.len / 3.6))) { const q = W(Math.min(w.len - 0.1, t), 1.25, 0); surface.solids.as('post').circle(q[0], q[2], 0.1); }
          // the stair: flights zigzag up beside the end of the corridor
          const sLen = 3.6, sT = w.len + 0.15;
          if (lotFree(w, w.len + 0.2, w.len + 1.5, 0.2, sLen + 0.6)) for (let lv = 1; lv < levels; lv++) {
            const y0 = lv === 1 ? base : base + g + (lv - 2) * floorH2, y1 = base + g + (lv - 1) * floorH2, up = lv % 2 === 1, oA = up ? sLen : 0.2, oB = up ? 0.2 : sLen;
            const A = W(sT, oA, y0), A2 = W(sT + 1.1, oA, y0), B = W(sT, oB, y1), B2 = W(sT + 1.1, oB, y1);
            batch.quad(steel, A, A2, B2, B); batch.quad(slab, [A[0], A[1] - 0.14, A[2]], [A2[0], A2[1] - 0.14, A2[2]], [B2[0], B2[1] - 0.14, B2[2]], [B[0], B[1] - 0.14, B[2]]);
            batch.quad(`c|${shade(wall, -0.06)}`, [A2[0], A2[1] + 1.0, A2[2]], [B2[0], B2[1] + 1.0, B2[2]], B2, A2);
            put(slab, sT + 0.55, oB, y1 - 0.08, 0.6, 0.08, 0.5);
            if (lv === 1) { const c0 = W(sT + 0.55, 0.3, 0), c1 = W(sT + 0.55, sLen, 0); surface.solids.as('stair').segment(c0[0], c0[2], c1[0], c1[2], 0.6); for (const o of [0.25, sLen]) put(steel, sT + 1.1, o, (base + top) / 2, 0.05, (top - base) / 2, 0.05); }
          }
        }
      }
      // Offices and apartments: vertical ribs (pilasters) on the front
      // --- Not a plain box ---------------------------------------------------------------
      // The map gives little more than a rectangle for most buildings. What makes them stop reading as boxes is what is added to that rectangle:
      // a set-back top, a stair core standing out from a side wall, rows of balconies, ledges and ribs, a false front above a shop.
      const floorUp = (H - g) / Math.max(1, levels - 1), look = (b.seed >>> 7) % 8;
      const onEdge = w => (keyName, t, out, y, hx, hy, hz, along = true) => { const q = [w.a[0] + w.dx * t + w.nx * out, y, w.a[1] + w.dz * t + w.nz * out]; fine.box(keyName, q[0], q[1], q[2], along ? w.dx : w.nx, along ? w.dz : w.nz, hx, hy, hz, { bottom: true }); return q; };
      if ((facade === 'office' || facade === 'public' || facade === 'tower') && H - g > 5 && e.len > 6) {
        const bays = Math.max(1, Math.round(e.len / bay));
        if (look % 4 !== 1 && bays <= 16) for (let i = 0; i <= bays; i++) boxAt(trimKey, Math.min(e.len - 0.1, Math.max(0.1, i * e.len / bays)), 0.07, (base + g + top) / 2, 0.1, (top - base - g) / 2, 0.1);   // vertical ribs
        if (look % 4 >= 1 && levels <= 14) for (const w of outerEdges.filter(w => w.len > 5)) for (let lv = 1; lv <= levels - 1; lv++) onEdge(w)(trimKey, w.len / 2, 0.1, base + g + (lv - 1) * floorUp - 0.1, w.len / 2 + 0.1, 0.11, 0.14);   // a ledge at every floor
      }
      // a stair and lift core standing out from a side wall, a little taller than the roof
      if ((facade === 'office' || facade === 'tower' || facade === 'apartment' || facade === 'public') && levels >= 4 && look < 6) {
        const side = outerEdges.filter(w => w !== e && w.len >= 6.5 && Math.abs(w.nx * e.nx + w.nz * e.nz) < 0.5).sort((p, q) => (b.seed + Math.round(p.len * 9)) % 7 - (b.seed + Math.round(q.len * 9)) % 7)[0];
        if (side) { const w = side, half = Math.min(2.1, w.len * 0.22), t = look % 2 ? half + 0.6 : w.len - half - 0.6, depth = 1.5 + (look % 3) * 0.3, rise = 1.3 + (look % 2) * 1.2;
          if (lotFree(w, t - half - 0.3, t + half + 0.3, 0.3, depth + 0.6)) {
            const core = `c|${shade(wall, look % 2 ? -0.14 : 0.06)}`, put = onEdge(w);
            put(core, t, depth / 2, (low - 0.4 + top + rise) / 2, half, (top + rise - low + 0.4) / 2, depth / 2);
            put(`c|${shade(wall, -0.3)}`, t, depth / 2, top + rise + 0.06, half + 0.08, 0.06, depth / 2 + 0.08);
            for (let lv = 1; lv <= levels - 1; lv++) put('c|#5d7482', t, depth + 0.005, base + g + (lv - 1) * floorUp + floorUp * 0.5, 0.32, floorUp * 0.3, 0.01);   // a slit window on each landing
            const c0 = [w.a[0] + w.dx * (t - half) + w.nx * depth / 2, w.a[1] + w.dz * (t - half) + w.nz * depth / 2], c1 = [w.a[0] + w.dx * (t + half) + w.nx * depth / 2, w.a[1] + w.dz * (t + half) + w.nz * depth / 2];
            surface.solids.as('other').segment(c0[0], c0[1], c1[0], c1[1], depth / 2 + 0.1);
          } }
      }
      // Apartments: a row of balconies on every floor. The balustrade differs from building to building: solid, frosted glass, or bars
      if (facade === 'apartment' && levels >= 2) {
        const kindB = look % 3, rail = kindB === 0 ? `c|${shade(wall, 0.1)}` : kindB === 1 ? 'c|#b7ccd2' : 'c|#4a4f53', slabKey = `c|${shade(wall, -0.18)}`;
        const fronts = outerEdges.filter(w => w.len >= 6 && (w === e || w.nx * e.nx + w.nz * e.nz > -0.7)).sort((p, q) => (q === e) - (p === e) || q.len - p.len).slice(0, look < 4 ? 1 : 2);
        for (const w of fronts) { const put = onEdge(w), n = Math.max(1, Math.round(w.len / bay)), step = w.len / n;
          for (let lv = 1; lv <= levels - 1; lv++) { const y = base + g + (lv - 1) * floorUp;
            put(slabKey, w.len / 2, 0.6, y - 0.07, w.len / 2 - 0.15, 0.07, 0.6);
            if (kindB < 2) put(rail, w.len / 2, 1.17, y + 0.5, w.len / 2 - 0.15, 0.5, 0.03);
            else { put(rail, w.len / 2, 1.17, y + 1.0, w.len / 2 - 0.15, 0.03, 0.03); put(rail, w.len / 2, 1.17, y + 0.15, w.len / 2 - 0.15, 0.02, 0.02); for (let t = 0.2; t <= w.len - 0.15; t += 0.45) put(rail, t, 1.17, y + 0.5, 0.012, 0.5, 0.012); }
            if (n <= 14) for (let i = 0; i <= n; i++) put(slabKey, Math.min(w.len - 0.18, Math.max(0.18, i * step)), 0.6, y + floorUp / 2 - 0.07, 0.035, floorUp / 2 - 0.07, 0.6);   // partitions between flats
            // Signs of life on the balconies: an air-conditioner here, a line of washing there
            if (n <= 14) for (let i = 0; i < n; i++) { const hh = hash2(Math.round(w.a[0] * 7) + i * 13, Math.round(w.a[1] * 7) + lv * 29), t = (i + 0.5) * step;
              if (hh % 100 < 55) { put('c|#e3e5e4', t - step * 0.28, 0.3, y + 0.29, 0.36, 0.27, 0.14); put('c|#3a3d40', t - step * 0.28, 0.445, y + 0.29, 0.19, 0.19, 0.004); }
              if ((hh >>> 8) % 100 < 38) { put('c|#c9cccd', t + step * 0.1, 0.95, y + 1.5, step * 0.36, 0.012, 0.012); for (let c = 0; c < 4; c++) if ((hh >>> (12 + c)) & 1) put(`c|${['#f1efe9', '#9db7cf', '#e8c9c1', '#bcd3b0', '#f1efe9', '#5d6f8a', '#e6d9a8', '#d9d9d9'][(hh >>> (16 + c * 3)) & 7]}`, t + step * (0.1 + (c - 1.5) * 0.17), 0.95, y + 1.5 - 0.2 - ((hh >>> (20 + c)) & 1) * 0.07, 0.14, 0.2 + ((hh >>> (20 + c)) & 1) * 0.07, 0.008); }
            }
          } }
      }
      // Shops: a false front standing above the roof line, each a different height and colour, so a row of shops has a broken skyline
      if (facade === 'shop' && shape === 'flat' && e.len > 3 && look < 5) {
        const h = 0.5 + (look % 3) * 0.45 + ((b.seed >>> 11) % 5) * 0.08, tone = [shade(wall, -0.12), shade(wall, 0.08), '#6f9488', '#a8703f', '#3f4347', '#b9a36a', '#8b3f35', '#d9d4c6'][(b.seed >>> 9) % 8];
        boxAt(`c|${tone}`, e.len / 2, -0.08, top + parapet + h / 2 - 0.05, e.len / 2, h / 2 + 0.05, 0.1);
        boxAt(`c|${shade(tone, -0.25)}`, e.len / 2, -0.06, top + parapet + h + 0.03, e.len / 2 + 0.06, 0.04, 0.16);
      }
      // --- Tall buildings, part by part --------------------------------------------------------------
      if (shape === 'flat' && rectish && levels >= 7 && facade !== 'shop') {
        const at = (u, v) => [box.cx + box.ux * u - box.uz * v, box.cz + box.uz * u + box.ux * v], hl = box.long / 2, hs = box.short / 2, ry = top + parapet;
        const onRoof = (u, v) => pointInPolygon(...at(u, v), b.rings), along = (keyName, u, v, y, hx, hy, hz, lengthwise = true) => { const q = at(u, v); fine.box(keyName, q[0], y, q[1], lengthwise ? box.ux : -box.uz, lengthwise ? box.uz : box.ux, hx, hy, hz, { bottom: true }); };
        // the coping on the parapet, and a crown band under it
        for (const w of outerEdges) { const put = onEdge(w); put(`c|${shade(wall, -0.32)}`, w.len / 2, 0.02, ry + 0.05, w.len / 2 + 0.06, 0.05, 0.16); put(`c|${shade(wall, -0.2)}`, w.len / 2, 0.06, top - 0.5, w.len / 2 + 0.06, 0.07, 0.07); put(`c|${shade(wall, 0.1)}`, w.len / 2, 0.05, top - 0.75, w.len / 2 + 0.05, 0.03, 0.05); }
        // red aircraft warning lights on the corners, each on its little post, and a lightning rod
        for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = a * (hl - 0.25), v = c * (hs - 0.25); if (!onRoof(a * (hl - 0.6), c * (hs - 0.6))) continue; const q = at(u, v);
          fine.prism('c|#8d9294', q[0], ry + 0.1, ry + 0.5, q[1], 0.03, 6); fine.prism('c|#ff4a3a', q[0], ry + 0.5, ry + 0.66, q[1], 0.07, 8, 0.05); fine.prism('c|#5a1612', q[0], ry + 0.46, ry + 0.5, q[1], 0.08, 8); }
        { const q = at(hl * 0.7 * (look % 2 ? 1 : -1), hs * 0.6); if (onRoof(hl * 0.7 * (look % 2 ? 1 : -1), hs * 0.6)) { fine.prism('c|#9aa0a3', q[0], top, top + 4.5, q[1], 0.035, 6, 0.012); fine.prism('c|#6f7477', q[0], top, top + 0.25, q[1], 0.16, 6, 0.1); } }
        // the rails round the roof for the window-cleaning cradle, the trolley on them with its arm, and the cradle hanging down one side
        if (hs > 5 && hl > 6) {
          for (const v of [-(hs - 0.9), hs - 0.9]) for (const dv of [-0.25, 0.25]) along('c|#6f7477', 0, v + dv, top + 0.14, hl - 0.9, 0.035, 0.03);
          for (const u of [-(hl - 0.9), hl - 0.9]) for (const du of [-0.25, 0.25]) along('c|#6f7477', u + du, 0, top + 0.14, hs - 0.9, 0.035, 0.03, false);
          const cu = hl * (0.2 + (look % 3) * 0.2) * (look % 2 ? 1 : -1), cv = hs - 0.9, tone = ['c|#e3a21a', 'c|#d5d8d9', 'c|#3f7fb5'][look % 3];
          along(tone, cu, cv, top + 0.55, 0.7, 0.4, 0.45); along('c|#3a3d40', cu, cv, top + 0.2, 0.75, 0.06, 0.5);
          { const q = at(cu, cv + 0.9), o = at(cu, hs + 0.55); fine.box(tone, q[0], top + 1.05, q[1], -box.uz, box.ux, 1.3, 0.07, 0.07); fine.box('c|#3a3d40', o[0], ry - 1.5, o[1], box.ux, box.uz, 0.9, 0.5, 0.3); fine.box(tone, o[0], ry - 1.02, o[1], box.ux, box.uz, 0.95, 0.03, 0.34);
            for (const du of [-0.8, 0.8]) { const c2 = at(cu + du, hs + 0.55); fine.box('c|#22262a', c2[0], (top + 1.05 + ry - 1.0) / 2, c2[1], box.ux, box.uz, 0.006, (top + 1.05 - ry + 1.0) / 2, 0.006); } }
        }
        // cooling towers and a louvred screen round the plant, on the part of the roof the set-back top leaves free
        { // (where a set-back top stands on the roof, the plant goes on top of that; otherwise along one side of the roof)
          const cr = b.crown, sb = !cr && look !== 3 && look !== 7 && box.short > 8, fl = spec.floor || 3, nf = levels >= 8 && look % 2 ? 2 : 1;
          const L = cr ? box.long * cr.k : sb ? box.long * (0.5 + (look % 3) * 0.12) : box.long, S2 = cr ? box.short * cr.k : sb ? box.short * (0.58 + (look % 2) * 0.16) : box.short, ou = sb ? (box.long - L) / 2 * (look % 2 ? 0.75 : -0.75) : 0, ov = sb ? (box.short - S2) / 2 * (look < 4 ? 0.6 : -0.6) : 0;
          const py = cr ? top + cr.ch + 0.02 : sb ? top + nf * fl + 0.12 : top, side = look < 4 ? -1 : 1, v0 = ov + side * Math.max(0, S2 / 2 - 2.0), n = Math.max(1, Math.min(4, Math.floor((L - 3) / 2.3)));
          for (let k = 0; k < n; k++) { const u = ou - L / 2 + 1.7 + k * 2.3; if (!onRoof(u, v0)) continue; const q = at(u, v0);
            fine.prism('c|#c9cdce', q[0], py + 0.3, py + 1.5, q[1], 0.85, 10, 0.8); fine.prism('c|#8d9294', q[0], py + 1.5, py + 1.75, q[1], 0.6, 10, 0.55); fine.prism('c|#2c3034', q[0], py + 1.75, py + 1.78, q[1], 0.5, 10); fine.prism('c|#5d6266', q[0], py + 0.05, py + 0.3, q[1], 0.6, 6);
            for (let j = 0; j < 4; j++) fine.box('c|#9aa0a3', q[0], py + 0.55 + j * 0.24, q[1], box.ux, box.uz, 0.86, 0.02, 0.86);
            fine.box('c|#6f7477', q[0] - box.uz * side * -1.1, py + 0.25, q[1] + box.ux * side * -1.1, -box.uz, box.ux, 0.5, 0.06, 0.06); }                         // the pipe from each tower
          if (S2 > 6) { const half = Math.min(L / 2 - 0.8, n * 1.15 + 0.4), uc = ou - L / 2 + 1.7 + (n - 1) * 1.15; for (let j = 0; j < 7; j++) along('c|#b4b9ba', uc, v0 - side * 1.4, py + 0.25 + j * 0.27, half, 0.1, 0.03);
            for (const du of [-half, half]) along('c|#8d9294', uc + du, v0 - side * 1.4, py + 1.0, 0.04, 1.0, 0.04); } }
        // a helicopter landing mark where the roof is clear
        if ((b.crown || look === 3 || look === 7) && hs > 7 && hl > 7) { const kk = b.crown ? b.crown.k * 0.9 : 1, r = Math.min(hs, hl) * 0.55 * kk * (b.crown ? 0.7 : 1), y = top + (b.crown ? b.crown.ch : 0) + 0.03; if (b.crown) { /* most crowns carry plant, not a landing mark */ } else {
          for (let k = 0; k < 28; k++) { const a0 = k / 28 * Math.PI * 2, q = at(Math.cos(a0) * r, Math.sin(a0) * r); fine.box('c|#e9c01f', q[0], y, q[1], -Math.sin(a0) * box.ux - Math.cos(a0) * box.uz, -Math.sin(a0) * box.uz + Math.cos(a0) * box.ux, r * 0.115, 0.01, 0.12); }
          along('c|#f4f4f1', -r * 0.3, 0, y, r * 0.42, 0.01, 0.13, false); along('c|#f4f4f1', r * 0.3, 0, y, r * 0.42, 0.01, 0.13, false); along('c|#f4f4f1', 0, 0, y, r * 0.3, 0.01, 0.13); } }
        // At street level: stone-faced columns along the front, a glass canopy on steel arms over the door, and the building's name plate
        if (e && e.len > 9) { const put = onEdge(e), n = Math.max(2, Math.round(e.len / 5)), stone = `c|${shade(wall, -0.22)}`;
          for (let i = 0; i <= n; i++) { const t = Math.min(e.len - 0.35, Math.max(0.35, i * e.len / n)); put(stone, t, 0.12, base + g / 2, 0.32, g / 2, 0.16); put(`c|${shade(wall, -0.36)}`, t, 0.14, base + 0.12, 0.36, 0.12, 0.2); put(`c|${shade(wall, -0.1)}`, t, 0.14, base + g - 0.1, 0.36, 0.08, 0.2); }
          put(`c|${shade(wall, -0.28)}`, e.len / 2, 0.14, base + g + 0.12, e.len / 2 + 0.05, 0.14, 0.18);
          const mid = e.len / 2, cw = Math.min(3.2, e.len * 0.22);
          put('c|#a9c6d2', mid, 1.1, base + g * 0.8, cw, 0.025, 1.1); put('c|#5a5f64', mid, 2.2, base + g * 0.8, cw, 0.05, 0.04); for (const dt of [-cw, 0, cw]) put('c|#5a5f64', mid + dt, 1.1, base + g * 0.8 + 0.05, 0.03, 0.04, 1.1);
          for (const dt of [-cw * 0.7, cw * 0.7]) { const q = [e.a[0] + e.dx * (mid + dt) + e.nx * 1.05, e.a[1] + e.dz * (mid + dt) + e.nz * 1.05]; fine.box('c|#5a5f64', q[0], base + g * 0.8 + 0.5, q[1], e.nx, e.nz, 1.15, 0.012, 0.012); }
          put('c|#2c3034', mid + cw + 0.9, 0.3, base + 1.5, 0.45, 0.28, 0.02); put('c|#d5b46a', mid + cw + 0.9, 0.325, base + 1.55, 0.34, 0.035, 0.004); put('c|#d5b46a', mid + cw + 0.9, 0.325, base + 1.42, 0.22, 0.02, 0.004);
        }
        // Red triangles on the windows the fire brigade can enter by (third floor and up, every few bays): a small thing every Japanese office building has
        if (e && levels <= 16) { const n = Math.max(1, Math.round(e.len / bay)), step = e.len / n;
          for (let lv = 2; lv <= levels - 1; lv++) for (let i = (lv * 2) % 3; i < n; i += 3) { const t = (i + 0.5) * step, y = base + g + (lv - 1) * floorUp + floorUp * 0.42, q = [e.a[0] + e.dx * t + e.nx * 0.03, e.a[1] + e.dz * t + e.nz * 0.03];
            fine.box('c|#d8261c', q[0], y, q[1], e.dx, e.dz, 0.085, 0.018, 0.004); fine.box('c|#d8261c', q[0], y - 0.045, q[1], e.dx, e.dz, 0.055, 0.02, 0.004); fine.box('c|#d8261c', q[0], y - 0.09, q[1], e.dx, e.dz, 0.025, 0.02, 0.004); }
        }
      }
      // A set-back top: one or two smaller floors on the roof of a taller building, off-centre
      if (!b.crown && shape === 'flat' && rectish && levels >= 4 && box.short > 8 && facade !== 'shop' && look !== 3 && look !== 7) {
        const fl = spec.floor || 3, nf = levels >= 8 && look % 2 ? 2 : 1, ch = nf * fl, L = box.long * (0.5 + (look % 3) * 0.12), S2 = box.short * (0.58 + (look % 2) * 0.16);
        const ou = (box.long - L) / 2 * (look % 2 ? 0.75 : -0.75), ov = (box.short - S2) / 2 * (look < 4 ? 0.6 : -0.6), y0 = top + 0.02, y1 = top + ch;
        const C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => { const u = ou + a * L / 2, v = ov + c * S2 / 2; return [box.cx + box.ux * u - box.uz * v, box.cz + box.uz * u + box.ux * v]; });
        if (C4.every(([x, z]) => pointInPolygon(x, z, b.rings))) {
          for (let i = 0; i < 4; i++) { const A = C4[i], B = C4[(i + 1) % 4], len = Math.hypot(B[0] - A[0], B[1] - A[1]);
            batch.quad(key('upper'), [A[0], y1, A[1]], [B[0], y1, B[1]], [B[0], y0, B[1]], [A[0], y0, A[1]], [0, 0, Math.max(1, Math.round(len / bay)), nf], [0.95 * aged, 0.95 * aged, 0.84 * aged, 0.84 * aged]);
            fine.box(`c|${shade(wall, -0.25)}`, (A[0] + B[0]) / 2, y1 + 0.12, (A[1] + B[1]) / 2, (B[0] - A[0]) / len, (B[1] - A[1]) / len, len / 2 + 0.12, 0.14, 0.12); }
          batch.quad(roofKey, [C4[0][0], y1 + 0.1, C4[0][1]], [C4[1][0], y1 + 0.1, C4[1][1]], [C4[2][0], y1 + 0.1, C4[2][1]], [C4[3][0], y1 + 0.1, C4[3][1]], [0, 0, L / 4, S2 / 4]);
        }
      }
      // Houses: a carport (where the front of the lot has room)
      if (facade === 'house' && e.len > 6.5 && random() < 0.4 && [1.2, 3.0, 5.2].every(o => deep(o, 1.5) && deep(o, 0.3) && deep(o, 2.8))) {
        const roofY = base + 2.25, c = P(1.55, 3.0, roofY);
        fine.box('c|#c7d2d6', c[0], c[1], c[2], e.nx, e.nz, 2.5, 0.04, 1.4, { bottom: true });
        fine.box('c|#8d9497', c[0], c[1] - 0.07, c[2], e.nx, e.nz, 2.5, 0.03, 0.05);
        for (const [t, o] of [[0.25, 0.7], [0.25, 5.3], [2.85, 0.7], [2.85, 5.3]]) { const p = P(t, o, 0), gy = surface.heightAt(p[0], p[2]); fine.box('c|#8d9497', p[0], (gy + roofY) / 2, p[2], e.dx, e.dz, 0.045, (roofY - gy) / 2, 0.045); surface.solids.as('post').circle(p[0], p[2], 0.08); }
      }
      if ((facade === 'shop' || facade === 'office') && clear) {                                                              // a glass shop door needs handles, and a mat lies in front of it
        const mid = e.len / 2, mat = ['#5d2f2a', '#2f4a3d', '#3a3d40', '#6b5a3c', '#2c3a52'][(b.seed >>> 5) % 5];
        for (const sgn of [-1, 1]) { boxAt('c|#d5d8d9', mid + sgn * 0.09, 0.07, base + 1.1, 0.014, 0.2, 0.012); for (const dy of [-0.17, 0.17]) boxAt('c|#d5d8d9', mid + sgn * 0.09, 0.045, base + 1.1 + dy, 0.012, 0.012, 0.025); }
        if (deep(0.9)) { boxAt(`c|${mat}`, mid, 0.62, base + 0.012, 0.55, 0.012, 0.36); boxAt(`c|${shade(mat, 0.25)}`, mid, 0.62, base + 0.026, 0.42, 0.002, 0.24); }
      }
      // Around the front door: door frame, porch lamp, letterbox
      const door = { house: [0.2, 0.83], apartment: [0.36, 0.87], public: [0.3, 0.8], townhouse: [0.34, 0.89] }[facade];
      if (door && clear) {
        { const q = P(e.len / 2, 0.55, 0); claim(q[0], q[2], 0.65, true); }
        const hw = doorW * door[0], dh = g * door[1], frame = `c|${shade(wall, facade === 'townhouse' ? -0.45 : -0.32)}`;
        for (const s of [-1, 1]) boxAt(frame, e.len / 2 + s * (hw + 0.05), 0.05, base + dh / 2, 0.06, dh / 2, 0.07);
        boxAt(frame, e.len / 2, 0.05, base + dh + 0.05, hw + 0.11, 0.06, 0.08);
        if (facade === 'house') {
          // The door itself, in relief: one of four kinds (a slit of glass, two panels, slats, or a latticed sliding door), each house its own colour,
          // with a long handle, a sill plate and an intercom beside it.
          const mid = e.len / 2, kindD = (b.seed >>> 4) % 4, col = ['#6b4a35', '#3b2f2a', '#2f4a3d', '#2c3a52', '#e8e4da', '#1f2226', '#8a5a3c', '#5d2f2a'][(b.seed >>> 6) % 8], leaf = `c|${col}`, lite = `c|${shade(col, 0.16)}`, metal = 'c|#c9cccd';
          boxAt(leaf, mid, 0.03, base + dh / 2, hw, dh / 2, 0.03);
          if (kindD === 0) { boxAt('c|#8fb0c2', mid - hw * 0.55, 0.062, base + dh * 0.55, hw * 0.13, dh * 0.33, 0.004); boxAt(lite, mid + hw * 0.2, 0.062, base + dh / 2, hw * 0.5, dh * 0.44, 0.003); }
          else if (kindD === 1) { for (const [y, h] of [[0.7, 0.2], [0.3, 0.16]]) { boxAt(lite, mid, 0.062, base + dh * y, hw * 0.7, dh * h, 0.004); boxAt(leaf, mid, 0.066, base + dh * y, hw * 0.56, dh * h - 0.08, 0.003); } }
          else if (kindD === 2) { for (let k = 0; k < 5; k++) boxAt(lite, mid, 0.062, base + dh * (0.2 + k * 0.15), hw * 0.8, 0.02, 0.004); boxAt('c|#8fb0c2', mid, 0.062, base + dh * 0.9, hw * 0.5, dh * 0.035, 0.004); }
          else { boxAt('c|#d9dedb', mid, 0.062, base + dh * 0.55, hw * 0.86, dh * 0.36, 0.004); for (let k = -3; k <= 3; k++) boxAt(leaf, mid + k * hw * 0.25, 0.068, base + dh * 0.55, 0.012, dh * 0.36, 0.004); for (const y of [0.4, 0.55, 0.7]) boxAt(leaf, mid, 0.068, base + dh * y, hw * 0.86, 0.012, 0.004); boxAt(leaf, mid, 0.07, base + dh / 2, 0.02, dh / 2, 0.006); }
          if (kindD !== 3) { boxAt(metal, mid + hw * 0.68, 0.1, base + 1.08, 0.014, 0.24, 0.012); for (const dy of [-0.2, 0.2]) boxAt(metal, mid + hw * 0.68, 0.075, base + 1.08 + dy, 0.012, 0.012, 0.025); boxAt('c|#3a3d40', mid + hw * 0.68, 0.064, base + 0.92, 0.02, 0.03, 0.004); }
          else boxAt(metal, mid + 0.07, 0.072, base + 1.0, 0.015, 0.07, 0.006);
          boxAt('c|#9a9ea0', mid, 0.06, base + 0.025, hw + 0.02, 0.025, 0.07);                                                     // sill plate
          boxAt('c|#ecebe6', mid - hw - 0.32, 0.03, base + 1.38, 0.05, 0.085, 0.02); boxAt('c|#22262a', mid - hw - 0.32, 0.052, base + 1.42, 0.022, 0.022, 0.003); boxAt('c|#8d9294', mid - hw - 0.32, 0.052, base + 1.34, 0.03, 0.012, 0.003);   // intercom
          boxAt('c|#2f3336', mid - hw - 0.32, 0.03, base + 1.62, 0.09, 0.045, 0.008); boxAt('c|#f1efe6', mid - hw - 0.32, 0.04, base + 1.62, 0.075, 0.03, 0.003);                                                                   // name plate
        }
        if (facade === 'house' || facade === 'townhouse') { boxAt('c|#3a3d40', e.len / 2 + hw + 0.32, 0.07, base + g * 0.68, 0.05, 0.03, 0.07); boxAt('s|灯|#fff3cf|#fff3cf|h', e.len / 2 + hw + 0.32, 0.12, base + g * 0.68 - 0.1, 0.06, 0.08, 0.05); }
        if ((facade === 'house' || facade === 'townhouse') && random() < 0.6) {                                              // meter boxes on the wall, and gas cylinders standing beside it
          const t = random() < 0.5 ? 0.45 : e.len - 0.45;
          for (const dt of [-0.38, -0.02, 0.36]) { const q = P(t + (t < e.len / 2 ? -dt : dt), 0.24, 0); claim(q[0], q[2], 0.2, true); }
          // The electricity meter: a grey back box, the meter under its clear cover with the dial strip and the turning disc showing, and the conduit running up to the eaves.
          boxAt('c|#c9cbc6', t, 0.035, base + 1.5, 0.11, 0.16, 0.035); boxAt('c|#e9ebe8', t, 0.085, base + 1.53, 0.085, 0.105, 0.03); boxAt('c|#f6f6f1', t, 0.118, base + 1.56, 0.06, 0.022, 0.003);
          boxAt('c|#2b2e31', t, 0.119, base + 1.56, 0.05, 0.012, 0.003); boxAt('c|#b23a32', t, 0.118, base + 1.49, 0.045, 0.004, 0.003); boxAt('c|#8d9294', t, 0.06, base + 1.37, 0.06, 0.035, 0.04);
          { const q = P(t, 0.03, 0); fine.prism('c|#b9bdb8', q[0], base + 1.66, Math.max(base + 1.9, top - 0.15), q[2], 0.018, 6); }
          const m = t < e.len / 2 ? -1 : 1;
          // The gas meter, lower down: a cream box with its counter window, on two pipes that go down into the ground, one with a red shut-off handle.
          boxAt('c|#e6e0cf', t + m * 0.36, 0.1, base + 0.62, 0.1, 0.11, 0.06); boxAt('c|#2b2e31', t + m * 0.36, 0.162, base + 0.67, 0.05, 0.016, 0.003); boxAt('c|#f6f6f1', t + m * 0.36, 0.164, base + 0.67, 0.042, 0.009, 0.003);
          for (const sgn of [-1, 1]) { const q = P(t + m * 0.36 + sgn * 0.065, 0.1, 0), gq = surface.heightAt(q[0], q[2]); fine.prism('c|#8f9496', q[0], gq, base + 0.52, q[2], 0.016, 6); }
          boxAt('c|#c5392f', t + m * 0.36 - 0.065, 0.13, base + 0.3, 0.035, 0.008, 0.012);
          if (deep(0.45, t) && random() < 0.6) {
            // Gas cylinders: a foot ring, the body with its label, the rounded shoulder, a guard collar round the valve, the hose to the regulator on the wall, and a chain holding the pair.
            for (const k of [0, 1]) {
              const tk = t - m * (0.02 + k * 0.36), q = P(tk, 0.24, 0), gy2 = surface.heightAt(q[0], q[2]);
              fine.prism('c|#6f7477', q[0], gy2, gy2 + 0.05, q[2], 0.16, 12); fine.prism('c|#b9bdbf', q[0], gy2 + 0.05, gy2 + 0.98, q[2], 0.15, 12);
              fine.prism('c|#b0b4b6', q[0], gy2 + 0.98, gy2 + 1.07, q[2], 0.15, 12, 0.11); fine.prism('c|#a5a9ab', q[0], gy2 + 1.07, gy2 + 1.12, q[2], 0.11, 12, 0.05);
              fine.prism('c|#7d8284', q[0], gy2 + 1.12, gy2 + 1.24, q[2], 0.085, 10); fine.prism('c|#c9a03a', q[0], gy2 + 1.14, gy2 + 1.28, q[2], 0.028, 6); boxAt('c|#2b2e31', tk, 0.24, gy2 - base + base + 1.29, 0.04, 0.008, 0.04);
              boxAt('c|#f1efe6', tk, 0.392, base + (gy2 - base) + 0.62, 0.07, 0.09, 0.003); boxAt('c|#c5392f', tk, 0.394, base + (gy2 - base) + 0.67, 0.055, 0.018, 0.003);
              boxAt('c|#d18a2c', tk, 0.12, base + (gy2 - base) + 1.2, 0.008, 0.008, 0.12);                                                        // hose to the wall
              surface.solids.as('gas_cylinder').circle(q[0], q[2], 0.18, 1.2);
            }
            const gyc = surface.heightAt(...[P(t - m * 0.2, 0.24, 0)].flatMap(q => [q[0], q[2]])) - base;
            boxAt('c|#8d9294', t - m * 0.2, 0.03, base + gyc + 1.2, 0.3, 0.012, 0.012); boxAt('c|#6f7477', t - m * 0.2, 0.03, base + gyc + 1.32, 0.05, 0.04, 0.03);        // manifold and regulator
            boxAt('c|#9a9ea0', t - m * 0.2, 0.4, base + gyc + 0.78, 0.34, 0.006, 0.004); for (const sgn of [-1, 1]) boxAt('c|#9a9ea0', t - m * 0.2 + sgn * 0.34, 0.2, base + gyc + 0.78, 0.004, 0.006, 0.2);   // chain
          }
        }
        if (facade === 'house' && deep(1.5, e.len / 2 + 1.2) && random() < 0.7) {
          const p = P(e.len / 2 + Math.min(1.2, e.len / 2 - 0.3), 1.35, 0), gy = surface.heightAt(p[0], p[2]);
          claim(p[0], p[2], 0.3, true);
          // A letterbox on its post: a foot plate, the post, the box with a lid that overhangs, the dark slot, a newspaper holder under it and the name strip.
          const lb = random() < 0.5 ? '#b5443c' : ['#d9dbd8', '#2f4a3d', '#2b2e31', '#3d5a80'][(b.seed >>> 9) % 4], F = (keyName, y, hx, hy, hz, out = 0) => fine.box(keyName, p[0] + e.nx * out, gy + y, p[2] + e.nz * out, e.dx, e.dz, hx, hy, hz);
          F('c|#55595c', 0.012, 0.09, 0.012, 0.09); F('c|#6d7275', 0.5, 0.022, 0.48, 0.022); F(`c|${lb}`, 1.1, 0.17, 0.12, 0.1); F(`c|${shade(lb, -0.22)}`, 1.232, 0.185, 0.012, 0.115);
          F('c|#17191b', 1.15, 0.13, 0.012, 0.004, 0.101); F(`c|${shade(lb, 0.25)}`, 1.04, 0.1, 0.022, 0.003, 0.102); F('c|#c9cccd', 0.94, 0.13, 0.008, 0.07, 0.02); for (const sgn of [-1, 1]) fine.box('c|#c9cccd', p[0] + e.dx * sgn * 0.13 + e.nx * 0.02, gy + 0.96, p[2] + e.dz * sgn * 0.13 + e.nz * 0.02, e.dx, e.dz, 0.006, 0.025, 0.07);
          surface.solids.as('other').circle(p[0], p[2], 0.14, 1.2);
        }
      }
      // An engawa: on some tiled wooden houses, beside the front door, a run of paper screens (shoji) opens onto a narrow veranda of boards under its
      // own small roof, with a stepping stone before it. One screen stands slid open. (Only where the plot leaves room for it.)
      if (clear && facade === 'house' && spec.roofTexture === 'kawara' && shape !== 'flat' && !balcony && e.len >= 7.2 && (b.seed >>> 7) % 100 < 45) {
        const L = Math.min(3.6, e.len / 2 - doorW / 2 - 0.8), side = (b.seed >>> 3) & 1 ? 1 : -1, tc = e.len / 2 + side * (doorW / 2 + 0.55 + L / 2);
        const free = t => { const q = P(t, 0.6, 0); return !claimed(q[0], q[2], 0.75); };                         // nothing already stands there (a gas cylinder, a meter, an air conditioner)
        if (L >= 2.2 && deep(1.7, tc) && deep(1.7, tc - L / 2) && deep(1.7, tc + L / 2) && [-0.5, -0.25, 0, 0.25, 0.5].every(f => free(tc + f * L))) {
          const wood = 'c|#6e5238', pale = 'c|#8d6f4d', paper = (b.seed >>> 13) % 10 < 6 ? 'l|#f0ebdf' : 'c|#f0ebdf',   // in six houses of ten someone is at home in the evening
             y0 = base + 0.42, y1 = Math.min(base + g - 0.35, base + 2.15), hh = (y1 - y0) / 2, n = 4, w = (L - 0.12) / n, open = (b.seed >>> 11) % n;
          boxAt('c|#3a3028', tc, 0.03, y0 + hh, L / 2, hh, 0.004);                                                    // the room behind, in shadow
          boxAt('c|#a89f72', tc, 0.045, y0 + 0.05, L / 2 - 0.05, 0.05, 0.02);                                         // the edge of the tatami
          for (let k = 0; k < n; k++) { const t = tc - L / 2 + 0.06 + w * (k + 0.5); if (k === open) continue; const o = k % 2 ? 0.075 : 0.055;
            { const q = P(t, o, y0 + hh); (paper[0] === 'l' ? batch : fine).box(paper, q[0], q[1], q[2], e.dx, e.dz, w / 2 - 0.02, hh - 0.03, 0.008); }
            for (const sg of [-1, 1]) boxAt(wood, t + sg * (w / 2 - 0.02), o + 0.006, y0 + hh, 0.02, hh, 0.012); boxAt(wood, t, o + 0.006, y0 + 0.03, w / 2, 0.03, 0.012); boxAt(wood, t, o + 0.006, y1 - 0.03, w / 2, 0.03, 0.012);
            boxAt(wood, t, o + 0.008, y0 + hh, 0.006, hh, 0.004); for (const f of [0.25, 0.5, 0.75]) boxAt(wood, t, o + 0.008, y0 + (y1 - y0) * f, w / 2 - 0.02, 0.006, 0.004);
            boxAt('c|#d9d1bf', t, o + 0.004, y0 + 0.22, w / 2 - 0.03, 0.17, 0.006); }                                 // the wooden board at the foot of each screen
          { const to = tc - L / 2 + 0.06 + w * (open + 0.5);                                                         // seen through the open screen: a low table with a teapot, a cushion, a hanging scroll in the alcove
            boxAt('c|#e6dfcb', to + w * 0.18, 0.036, y0 + 1.05, 0.11, 0.42, 0.004); boxAt('c|#3b4a3a', to + w * 0.18, 0.038, y0 + 1.1, 0.07, 0.2, 0.004);
            boxAt('c|#5a3d26', to - w * 0.05, 0.04, y0 + 0.3, w * 0.3, 0.025, 0.006); for (const sg of [-1, 1]) boxAt('c|#4a3220', to - w * 0.05 + sg * w * 0.26, 0.04, y0 + 0.19, 0.02, 0.09, 0.006);
            boxAt('c|#2f5d57', to - w * 0.1, 0.042, y0 + 0.37, 0.05, 0.045, 0.006); boxAt('c|#a8322b', to + w * 0.3, 0.042, y0 + 0.14, 0.11, 0.035, 0.006); }
          // on the veranda: a cushion, a potted plant, and a pair of sandals on the stepping stone
          boxAt(`c|${['#a8322b', '#2f4a6b', '#6b5a3c'][(b.seed >>> 9) % 3]}`, tc + side * L * 0.22, 0.45, base + 0.435, 0.2, 0.028, 0.2);
          { const q = P(tc - side * (L / 2 - 0.25), 0.72, base + 0.407); fine.prism('c|#9a5b3c', q[0], q[1], q[1] + 0.2, q[2], 0.1, 8, 0.13); fine.prism('c|#3f7a3a', q[0], q[1] + 0.2, q[1] + 0.5, q[2], 0.17, 7, 0.06); fine.prism('c|#4d8f45', q[0], q[1] + 0.32, q[1] + 0.62, q[2], 0.1, 6, 0.02); }
          for (const sg of [-1, 1]) boxAt('c|#3a2a1c', tc + side * -0.3 + sg * 0.09, 1.3, base + 0.175, 0.045, 0.012, 0.11);
          boxAt(wood, tc, 0.07, y1 + 0.05, L / 2 + 0.06, 0.05, 0.07); boxAt(wood, tc, 0.07, y0 - 0.035, L / 2 + 0.06, 0.035, 0.07);                  // lintel and sill
          for (const sg of [-1, 1]) boxAt(wood, tc + sg * (L / 2 + 0.03), 0.07, (y0 + y1) / 2, 0.045, hh + 0.08, 0.07);
          boxAt(pale, tc, 0.52, base + 0.385, L / 2 + 0.12, 0.022, 0.5); for (let o = 0.16; o < 1; o += 0.14) boxAt('c|#6f5539', tc, o, base + 0.409, L / 2 + 0.12, 0.002, 0.006);   // the boards of the veranda
          boxAt(wood, tc, 1.0, base + 0.33, L / 2 + 0.12, 0.05, 0.025); for (const f of [-1, 0, 1]) boxAt(wood, tc + f * (L / 2 - 0.05), 0.92, base + 0.15, 0.04, 0.15, 0.04);          // its edge, on short posts
          const ey = Math.min(base + g * 0.97, y1 + 0.5);                                                             // the small roof over it, on two posts
          batch.quad(roofKey, P(tc - L / 2 - 0.3, 0.02, ey), P(tc + L / 2 + 0.3, 0.02, ey), P(tc + L / 2 + 0.3, 1.35, ey - 0.28), P(tc - L / 2 - 0.3, 1.35, ey - 0.28), [0, 0, (L + 0.6) / 2, 0.7]);
          batch.quad(`c|${shade(wall, -0.25)}`, P(tc - L / 2 - 0.3, 1.33, ey - 0.32), P(tc + L / 2 + 0.3, 1.33, ey - 0.32), P(tc + L / 2 + 0.3, 0.02, ey - 0.04), P(tc - L / 2 - 0.3, 0.02, ey - 0.04));
          boxAt(wood, tc, 1.3, ey - 0.33, L / 2 + 0.3, 0.04, 0.035);
          for (const sg of [-1, 1]) { const q = boxAt(wood, tc + sg * (L / 2 + 0.05), 0.97, (base + 0.4 + ey - 0.3) / 2, 0.045, (ey - 0.3 - base - 0.4) / 2, 0.045); surface.solids.as('post').circle(q[0], q[2], 0.08); }
          (scene.verandas ||= []).push({ x: P(tc, 0.5, 0)[0], z: P(tc, 0.5, 0)[2], nx: e.nx, nz: e.nz, length: L });
          boxAt('c|#8c877d', tc + side * -0.3, 1.32, base + 0.08, 0.42, 0.08, 0.24);                                    // the stepping stone
          { const A = P(tc - L / 2 - 0.1, 0.5, 0), B = P(tc + L / 2 + 0.1, 0.5, 0); surface.solids.as('other').segment(A[0], A[2], B[0], B[2], 0.5, 0.5); const q = P(tc, 0.7, 0); pad(q[0], q[2], e.dx, e.dz, L / 2 + 0.4, 0.9); claim(q[0], q[2], L / 2 + 0.5, true); }
        }
      }
      if (clear && DOOR_CANOPY[facade] && !wantsAwning && !spec.pent && !balcony) {
        if (facade === 'house' && deep(1.5) && random() < 0.75) {                                                                               // a porch: a small lean-to roof on two posts
          const hw = doorW * 0.5 + 0.25, y1 = base + g * 0.98, y0 = base + g * 0.84;
          batch.quad(roofKey, P(e.len / 2 - hw, 0.02, y1), P(e.len / 2 + hw, 0.02, y1), P(e.len / 2 + hw, 1.3, y0), P(e.len / 2 - hw, 1.3, y0), [0, 0, hw, 0.6]);
          batch.quad(`c|${shade(wall, -0.2)}`, P(e.len / 2 - hw, 0.02, y0 - 0.04), P(e.len / 2 + hw, 0.02, y0 - 0.04), P(e.len / 2 + hw, 1.28, y0 - 0.04), P(e.len / 2 - hw, 1.28, y0 - 0.04));
          boxAt(`c|${shade(roofColor, -0.38)}`, e.len / 2, 1.29, y0 - 0.05, hw, 0.06, 0.03);
          for (const sgn of [-1, 1]) { const q = boxAt(trimKey, e.len / 2 + sgn * (hw - 0.1), 1.12, (base + y0) / 2, 0.055, (y0 - base) / 2, 0.055); surface.solids.as('post').circle(q[0], q[2], 0.09); }
          boxAt('c|#b9b5aa', e.len / 2, 0.65, base + 0.05, hw, 0.06, 0.65); { const q = P(e.len / 2, 0.65, 0); pad(q[0], q[2], e.dx, e.dz, hw, 0.65); }
        } else { const p = P(e.len / 2, 0.3, base + g * DOOR_CANOPY[facade]); fine.box(`c|${shade(wall, -0.28)}`, p[0], p[1], p[2], e.dx, e.dz, doorW * 0.45, 0.045, 0.3, { bottom: true }); }
      }
      if (H < 14 && e.len > 3 && random() < 0.7) {                                                                                             // downpipe: clipped to the wall every metre or so, with a shoe at the foot that kicks the water away
        const p = P(0.14, 0.07, 0), pc = ['#8f9496', '#e9e6dc', '#6b5a4a', '#3a3d40'][(b.seed >>> 11) % 4], gq = surface.heightAt(p[0], p[2]);
        { const q = P(0.14, 0.2, 0); claim(q[0], q[2], 0.22, true); }                                                                  // nothing is parked on the downpipe's foot
        fine.prism(`c|${pc}`, p[0], Math.min(base, gq) + 0.12, top - 0.1, p[2], 0.04, 8);
        for (let y = base + 0.5; y < top - 0.3; y += 1.15) boxAt(`c|${shade(pc, -0.25)}`, 0.14, 0.04, y, 0.052, 0.014, 0.045);
        boxAt(`c|${pc}`, 0.14, 0.13, Math.min(base, gq) + 0.09, 0.04, 0.04, 0.1); boxAt(`c|${shade(pc, -0.2)}`, 0.14, 0.07, top - 0.13, 0.06, 0.05, 0.07);
      }
      if ((facade === 'house' || facade === 'apartment' || facade === 'shop') && e.len > 4 && random() < 0.55) {                                  // outdoor unit
        let tu = e.len - 0.7; for (const cand of [e.len - 0.7, 0.75, e.len - 1.7, 1.7]) { const q = P(cand, 0.24, 0); if (cand > 0.6 && cand < e.len - 0.6 && !claimed(q[0], q[2], 0.45)) { tu = cand; break; } tu = null; }
        const p = tu == null ? null : P(tu, 0.24, 0), gy3 = p ? surface.heightAt(p[0], p[2]) : 0;
        if (p && surface.classAt(p[0], p[2]) !== C.BUILDING) {
          claim(p[0], p[2], 0.45, true);
          // An air-conditioner's outdoor unit as it really sits by a wall: on two plastic blocks, its round fan behind a grille, fins down one side,
          // and the pipes in their white cover running up the wall to the room it serves, with the drain hose hanging beside them.
          const U = (keyName, t, out, y, hx, hy, hz, along = true) => { const q = P(tu + t, out, 0); fine.box(keyName, q[0], gy3 + y, q[2], along ? e.dx : e.nx, along ? e.dz : e.nz, hx, hy, hz, { bottom: true }); return q; };
          for (const t of [-0.26, 0.26]) U('c|#4a4d50', t, 0.24, 0.045, 0.05, 0.045, 0.17);
          U('c|#e3e5e2', 0, 0.24, 0.37, 0.4, 0.28, 0.15); U('c|#cfd2cf', 0, 0.24, 0.66, 0.41, 0.012, 0.16);
          { const q = P(tu - 0.08, 0.396, 0); const c = [q[0], gy3 + 0.37, q[2]];
            fine.box('c|#1b1d20', c[0], c[1], c[2], e.dx, e.dz, 0.215, 0.215, 0.004); for (let k = -3; k <= 3; k++) { fine.box('c|#aeb2b3', c[0], c[1] + k * 0.06, c[2] + 0, e.dx, e.dz, 0.21, 0.004, 0.008); fine.box('c|#aeb2b3', c[0] + e.dx * k * 0.06, c[1], c[2] + e.dz * k * 0.06, e.dx, e.dz, 0.004, 0.21, 0.008); }
            fine.box('c|#8d9294', c[0], c[1], c[2], e.dx, e.dz, 0.04, 0.04, 0.012); }
          for (let k = 0; k < 7; k++) U('c|#b9bdbf', 0.3, 0.392, 0.16 + k * 0.065, 0.07, 0.006, 0.004);                                          // fins
          U('c|#f1f0ea', 0.33, 0.04, (Math.min(2.6, H * 0.6)) / 2 + 0.3, 0.035, Math.min(2.6, H * 0.6) / 2, 0.03); U('c|#f1f0ea', 0.33, 0.14, 0.34, 0.035, 0.03, 0.12, true);   // pipe cover up the wall, and its elbow
          U('c|#c9c5b8', 0.42, 0.05, 0.5, 0.008, 0.45, 0.008);                                                                                 // drain hose
          surface.solids.as('outdoor_unit').segment(p[0] - e.dx * 0.3, p[2] - e.dz * 0.3, p[0] + e.dx * 0.3, p[2] + e.dz * 0.3, 0.2, 0.7);
        }
      }
      if ((b.tags?.includes('shop') || kind === 'shop') && clear && random() < preset.props.vending.perShop && e.len > 4) {
        // The machine and the bin beside it both need free ground to stand on: try both ends of the wall and take the first place that is clear
        const r0 = e.len * (0.15 + random() * 0.1), variant = Math.floor(random() * 3), sx = Math.sign(e.nz * e.dx - e.nx * e.dz) || 1, D = [-0.5, 0, 0.5, 1.0].map(d => d * sx);
        for (const t of [r0, e.len - r0, 0.7, e.len - 0.7]) {
          if (t < 0.6 || t > e.len - 0.6) continue;
          const p = P(t, 0.42, 0), at = d => [p[0] + e.dx * d, p[2] + e.dz * d];
          if (!D.every(d => { const q = at(d); return standable(q[0], q[1]) && standable(q[0] + e.nx * 0.3, q[1] + e.nz * 0.3) && !onPad(q[0], q[1], 0.15) && !claimed(q[0], q[1], 0.25); })) continue;
          for (const d of D) { const q = at(d); claim(q[0], q[1], 0.25, true); }
          vending.push({ x: p[0], y: surface.heightAt(p[0], p[2]), z: p[2], rot: Math.atan2(e.nx, e.nz), variant }); break;
        }
      }
      if (spec.planters && clear && random() < spec.planters) {
        for (let k = 0, count = 1 + Math.floor(random() * 3); k < count; k++) { const r0 = random(); for (let tries = 0; tries < 8; tries++) { const p = P(0.4 + ((r0 + tries * 0.13) % 1) * (e.len - 0.8), 0.32, 0); if (standable(p[0], p[2], true) && [[e.nx, e.nz], [e.dx, e.dz], [-e.dx, -e.dz]].every(([i, j]) => standable(p[0] + i * 0.25, p[2] + j * 0.25, true)) && !onPad(p[0], p[2], 0.3) && claim(p[0], p[2], 0.44)) { planters.push([p[0], p[2]]); break; } } }
      }
      if (spec.bikes && clear && e.len > 3 && random() < spec.bikes) {
        const r0 = random(), lean = random() < 0.5, a = Math.atan2(e.dx, e.dz) + (lean ? 0.35 : Math.PI - 0.35), along = [-0.85, -0.42, 0, 0.42, 0.85];
        for (let tries = 0; tries < 8; tries++) {
          const p = P(0.6 + ((r0 + tries * 0.13) % 1) * (e.len - 1.2), 0.5, 0), at = d => [p[0] + Math.sin(a) * d, p[2] + Math.cos(a) * d];
          if (along.some(d => { const q = at(d); return !standable(q[0], q[1]) || onPad(q[0], q[1], 0.2) || claimed(q[0], q[1], 0.25); })) continue;
          for (const d of along) { const q = at(d); claim(q[0], q[1], 0.25, true); } bikes.push([p[0], p[2], a]); break;
        }
      }
      if (spec.lantern && clear && e.len > 2.4 && random() < spec.lantern) {                                  // paper lantern
        const t = Math.max(0.35, (e.len - Math.min(bay, e.len)) / 2 - 0.25), color = pick(spec.lanternColors || ['#c8402d', '#efe6cf'], random);
        const p = P(t, 0.3, base + g - 0.85);
        fine.prism(`c|${color}`, p[0], p[1], p[1] + 0.5, p[2], 0.17, 8, 0.17);
        fine.prism('c|#2b2b2b', p[0], p[1] + 0.5, p[1] + 0.56, p[2], 0.1, 8, 0.1); fine.prism('c|#2b2b2b', p[0], p[1] - 0.06, p[1], p[2], 0.1, 8, 0.1);
        fine.box('c|#3a3a3a', p[0] - e.nx * 0.15, p[1] + 0.62, p[2] - e.nz * 0.15, e.nx, e.nz, 0.2, 0.02, 0.02);
      }
      if (spec.torii) {
        // The gate stands on the shrine's own ground in front of the hall, never out in the road: as far forward as the plot allows, both posts on open ground.
        const free = (t, out) => { const q = P(t, out, 0), c = surface.classAt(q[0], q[2]); return c !== C.BUILDING && c !== C.WATER && !(c >= C.ALLEY && c <= C.ARTERIAL) && c !== C.SIDEWALK && !surface.railAt(q[0], q[2]); };
        // (only where there is room to spare on both sides: a looser fit put the gate hard against the house next door, which is worse than no gate)
        let placed = false; for (const span of [[-3.6, -2.7, -1.9, 0, 1.9, 2.7, 3.6]]) for (let out = 10; out >= 2.5 && !placed; out -= 0.5) if (span.every(dt => free(e.len / 2 + dt, out) && free(e.len / 2 + dt, out + 0.9) && free(e.len / 2 + dt, out - 0.9) ) && [-2.4, 0, 2.4].every(dt => free(e.len / 2 + dt, out + 1.8) && free(e.len / 2 + dt, out + 2.8)))   /* (open ground for nearly three metres beyond the gate too, so it never stands against the house opposite, and a clear way from it to the hall) */   /* the lintel reaches 2.9 m to each side, and a neighbour's eaves stand out past its wall: the gate keeps clear of both */ { const p = P(e.len / 2, out, 0); placed = true; torii.push({ x: p[0], y: surface.heightAt(p[0], p[2]), z: p[2], rot: Math.atan2(e.dx, e.dz) + Math.PI / 2 }); break; }
      }
    }
    // --- The sides and back of a shop or an office block ---
    // Only the front had anything on it; seen across an empty lot, the rest of the building was a bare box with windows. On every other wall
    // that faces open ground: a back door with a step and a lamp over it, outdoor units in a row with their pipes run up the wall in a duct, a
    // kitchen exhaust duct to above the roof, a gas meter and its pipe, a downpipe, stacked crates and a bin, and a low concrete apron along the foot.
    if (outerEdges && (facade === 'shop' || facade === 'office') && !style.hide) outerEdges.forEach((e, ei) => {
      if (e === front || e.len < 4.5) return;
      const open = [0.25, 0.5, 0.75].every(f => { const x = e.a[0] + e.dx * e.len * f + e.nx * 1.3, z = e.a[1] + e.dz * e.len * f + e.nz * 1.3; return standable(x, z, true) && surface.classAt(x, z) < C.SIDEWALK; });
      if (!open) return;
      let sd = (b.seed ^ (ei * 2654435761)) >>> 0; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
      const P = (t, out, y) => [e.a[0] + e.dx * t + e.nx * out, y, e.a[1] + e.dz * t + e.nz * out];
      const gAt = t => { const q = P(t, 0.3, 0); return surface.heightAt(q[0], q[2]); };
      const B = (keyName, t, out, y, hx, hy, hz) => { const q = P(t, out, 0); fine.box(keyName, q[0], gAt(t) + y, q[2], e.dx, e.dz, hx, hy, hz, { bottom: true }); return q; };
      const free = (t, r) => { const q = P(t, 0.35, 0); return t > r + 0.2 && t < e.len - r - 0.2 && standable(q[0], q[2], true) && !claimed(q[0], q[2], r); };
      const take = (t, r) => { const q = P(t, 0.35, 0); claim(q[0], q[2], r, true); };
      const metal = 'c|#b9bdbe', dark = 'c|#3a3d40', cream = 'c|#e4e0d4';
      // the apron
      for (let t = 0; t < e.len - 0.01; t += 2) { const t1 = Math.min(e.len, t + 2), a = P(t, 0, 0), c = P(t1, 0, 0), a2 = P(t, 0.75, 0), c2 = P(t1, 0.75, 0);
        batch.quad('c|#b3b0a7', [a[0], gAt(t) + 0.05, a[2]], [c[0], gAt(t1) + 0.05, c[2]], [c2[0], surface.heightAt(c2[0], c2[2]) + 0.045, c2[2]], [a2[0], surface.heightAt(a2[0], a2[2]) + 0.045, a2[2]]); }
      // the back door: a steel door in a frame, a step, a lamp and a little canopy
      const td = e.len * (0.22 + rnd() * 0.2);
      if (free(td, 0.6)) { take(td, 0.6); { const q = P(td, 0.8, 0); (scene.simEntrances ||= []).push({ building: index, x: q[0], z: q[2], facing: [e.nx, e.nz], main: false, width: 0.86 }); }
        B('c|#8d9597', td, 0.03, 0.12, 0.43, 0.98, 0.025); B('c|#6f7779', td, 0.045, 0.14, 0.38, 0.94, 0.012); B(metal, td + 0.28, 0.075, 1.05, 0.02, 0.06, 0.02); B('c|#c9d3d6', td, 0.06, 1.45, 0.13, 0.2, 0.004);
        B('c|#a9a69c', td, 0.38, 0, 0.6, 0.06, 0.38); B(`c|${shade(wall, -0.3)}`, td, 0.3, 2.25, 0.6, 0.03, 0.3); B(cream, td, 0.12, 2.38, 0.09, 0.05, 0.07);
        const q = P(td, 0.38, 0); pad(q[0], q[2], e.dx, e.dz, 0.6, 0.38); }
      // outdoor units, two to four side by side on a steel rack, pipes gathered into a cover that runs up the wall
      { const n = 2 + Math.floor(rnd() * 3), t0 = e.len * (0.55 + rnd() * 0.15); let done = 0;
        for (let k = 0; k < n; k++) { const t = t0 + k * 0.95; if (!free(t, 0.42)) break; take(t, 0.42); done++;
          B(dark, t, 0.3, 0, 0.4, 0.04, 0.18); B(cream, t, 0.3, 0.08, 0.4, 0.3, 0.16); B('c|#2a2d30', t - 0.08, 0.465, 0.16, 0.22, 0.22, 0.004); B('c|#8f9698', t - 0.08, 0.47, 0.365, 0.2, 0.012, 0.004); B('c|#8f9698', t - 0.08, 0.47, 0.25, 0.012, 0.2, 0.004); B('c|#cfcabb', t + 0.3, 0.3, 0.1, 0.05, 0.26, 0.15);
          const q = P(t, 0.3, 0); surface.solids.as('outdoor_unit').segment(q[0] - e.dx * 0.35, q[2] - e.dz * 0.35, q[0] + e.dx * 0.35, q[2] + e.dz * 0.35, 0.2, 0.7); }
        if (done) { const t = t0 - 0.55; B(cream, t, 0.05, 0.3, 0.045, Math.min(H, 9) / 2 - 0.3, 0.04); B(cream, t + (done * 0.95) / 2, 0.05, 0.62, (done * 0.95) / 2, 0.04, 0.035); } }
      // the kitchen exhaust (a shop that cooks has one): a square stainless duct from above the door height to over the parapet, with a cowl
      if (facade === 'shop' && rnd() < 0.6) { const t = e.len * (0.08 + rnd() * 0.08); if (free(t, 0.3)) { const top = H + 0.9;
          B(metal, t, 0.2, 2.3, 0.17, (top - 2.3) / 2, 0.17); B('c|#9da2a3', t, 0.2, top, 0.24, 0.1, 0.24); B(metal, t, 0.1, 2.5, 0.19, 0.19, 0.1);
          for (let y = 3.4; y < top - 0.4; y += 1.5) B('c|#8a9092', t, 0.2, y, 0.185, 0.02, 0.185); } }
      // --- the big things, which are what stop it reading as a box from across a lot ---
      const Y = (keyName, t, out, y, hx, hy, hz) => { const q = P(t, out, 0); fine.box(keyName, q[0], base + y, q[2], e.dx, e.dz, hx, hy, hz, { bottom: true }); return q; };   // (heights from the building's floor, not the ground outside)
      const steel = 'c|#6d7477', fh = levels > 1 ? (H - g) / (levels - 1) : H;
      // a lean-to over the back door of a small shop: a tin roof on two posts, sloping away from the wall
      if (facade === 'shop' && H < 10 && td > 1.6 && td < e.len - 1.6) { const hw = 1.5, dep = 1.35, y1 = 2.55, y0 = 2.2, tin = `c|${['#7f8f9a', '#8a8f86', '#9a6f5f', '#6f7f74'][b.seed % 4]}`;
        const a1 = P(td - hw, 0.02, base + y1), b1 = P(td + hw, 0.02, base + y1), b0 = P(td + hw, dep, base + y0), a0 = P(td - hw, dep, base + y0);
        batch.quad(tin, a1, b1, b0, a0); for (let r = -hw; r <= hw + 0.01; r += 0.25) { const q1 = P(td + r, 0.02, base + y1 + 0.012), q0 = P(td + r, dep, base + y0 + 0.012); fine.box('c|#5d6a73', (q1[0] + q0[0]) / 2, (q1[1] + q0[1]) / 2, (q1[2] + q0[2]) / 2, e.nx, e.nz, dep / 2, 0.012, 0.012); }
        Y(steel, td, dep, y0 - 0.06, hw, 0.03, 0.03);
        for (const sg of [-1, 1]) { const q = Y(steel, td + sg * (hw - 0.06), dep - 0.06, 0, 0.03, (y0 - 0.06) / 2, 0.03); surface.solids.as('post').circle(q[0], q[2], 0.06); } }
      // upstairs, where the family lives: a balcony with a panelled front, a pole and the washing on it
      if (facade === 'shop' && levels >= 2) { const tb = e.len * (0.62 + rnd() * 0.1), hw = Math.min(1.7, e.len * 0.22), dep = 0.95, y = g - 0.05;
        if (tb - hw > 0.4 && tb + hw < e.len - 0.4) { Y('c|#bdb9ae', tb, dep / 2, y, hw, 0.05, dep / 2); Y('c|#d9d5ca', tb, dep - 0.03, y + 0.1, hw, 0.5, 0.025);
          for (const sg of [-1, 1]) { Y('c|#d9d5ca', tb + sg * (hw - 0.025), dep / 2, y + 0.1, 0.025, 0.5, dep / 2); Y(steel, tb + sg * (hw - 0.12), dep - 0.25, y + 0.1, 0.015, 0.95, 0.015); }
          Y('c|#aeb4b6', tb, dep - 0.03, y + 1.1, hw + 0.02, 0.022, 0.03); Y('c|#c9cdce', tb, dep - 0.25, y + 1.95, hw - 0.05, 0.012, 0.012);
          const cloth = ['#e9e6de', '#7fa3c7', '#d98f8f', '#e6d27a', '#8fb89a', '#f1f0ec']; let u = -hw + 0.3; for (let k = 0; u < hw - 0.3; k++) { const w = 0.16 + rnd() * 0.16, hh = 0.22 + rnd() * 0.22; Y(`c|${cloth[(k + ei + b.seed) % 6]}`, tb + u + w, dep - 0.25, y + 1.93 - hh * 2, w, hh, 0.008); u += w * 2 + 0.08 + rnd() * 0.2; } } }
      // a steel fire stair up the back of a building of three storeys or more: landings at each floor, flights between, posts and rails
      if (levels >= 3 && e.len >= 7 && !b._stair && rnd() < 0.8) { const ts = e.len * (0.3 + rnd() * 0.25), run = 2.6, dep = 1.05, o0 = 0.08; b._stair = true;
        const foot = P(ts, o0 + dep / 2, 0); if (standable(foot[0], foot[2], true)) {
          for (let k = 1; k < levels; k++) { const y = g + (k - 1) * fh, dir = k % 2 ? 1 : -1, tl = ts + dir * (run / 2 + 0.45);
            Y(steel, tl, o0 + dep / 2, y - 0.04, 0.5, 0.02, dep / 2); Y('c|#3d4245', tl, o0 + 0.02, y, 0.36, 1.0, 0.02);                           // landing, and the door on to it
            Y(steel, tl, o0 + dep - 0.02, y + 1.0, 0.5, 0.015, 0.015); Y(steel, tl, o0 + dep - 0.02, y + 0.5, 0.5, 0.01, 0.01); Y(steel, tl + dir * 0.48, o0 + dep / 2, y + 1.0, 0.015, 0.015, dep / 2);
            const yb = k === 1 ? 0 : g + (k - 2) * fh, A = (t, out, yy) => P(t, o0 + out, base + yy), t1 = ts + dir * run / 2, t0 = ts - dir * run / 2;   // the flight below it
            batch.quad(steel, A(t1, 0.05, y - 0.04), A(t1, dep - 0.05, y - 0.04), A(t0, dep - 0.05, yb), A(t0, 0.05, yb));
            for (const out of [0.03, dep - 0.03]) { const q1 = A(t1, out, y + 0.95), q0 = A(t0, out, yb + 0.95), L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]); if (out > 0.5) for (const lift of [0, -0.45]) { const n = 6; for (let i2 = 0; i2 < n; i2++) { const f0 = i2 / n, f1 = (i2 + 1) / n; fine.box(steel, q0[0] + (q1[0] - q0[0]) * (f0 + f1) / 2, q0[1] + (q1[1] - q0[1]) * (f0 + f1) / 2 + lift, q0[2] + (q1[2] - q0[2]) * (f0 + f1) / 2, e.dx, e.dz, L / n / 2 * (run / L) + 0.02, 0.014 + (y - yb) / n / 2, 0.012); } } }
            for (let i2 = 1; i2 < 9; i2++) { const f = i2 / 9, q = A(t0 + (t1 - t0) * f, dep / 2, yb + (y - 0.04 - yb) * f); fine.box('c|#565c5f', q[0], q[1] + 0.005, q[2], e.dx, e.dz, 0.13, 0.012, dep / 2 - 0.06); } }
          for (const tt of [ts - run / 2 - 0.9, ts - run / 2, ts + run / 2, ts + run / 2 + 0.9]) { const q = Y(steel, tt, o0 + dep, 0, 0.035, (g + (levels - 2) * fh + 1.0) / 2, 0.035); surface.solids.as('post').circle(q[0], q[2], 0.07); }
          surface.solids.as('stair').segment(foot[0] - e.dx * (run / 2 + 0.9), foot[2] - e.dz * (run / 2 + 0.9), foot[0] + e.dx * (run / 2 + 0.9), foot[2] + e.dz * (run / 2 + 0.9), dep / 2, 2.2);
          for (let t = ts - run / 2 - 1; t <= ts + run / 2 + 1; t += 0.8) take(t, 0.6); } }
      // a painted board high on the wall: what the shop is, for those coming from this side
      if (H > 6.5 && e.len >= 6 && rnd() < 0.55) { const text = word(pick(signs.texts, rnd)), [bg, fg] = pick(signs.colors, rnd), tw = e.len * (rnd() < 0.5 ? 0.24 : 0.76), hw = Math.min(1.5, e.len * 0.18), q = P(tw, 0.05, base + Math.min(H - 1.2, g + fh * 0.55));
        fine.box(`s|${text}|${bg}|${fg}`, q[0], q[1], q[2], e.dx, e.dz, hw, 0.55, 0.03); fine.box('c|#2f3336', q[0] - e.nx * 0.012, q[1], q[2] - e.nz * 0.012, e.dx, e.dz, hw + 0.05, 0.6, 0.025); }
      // gas meter and pipe; downpipe; crates and a bin
      { const t = e.len * (0.44 + rnd() * 0.06); if (free(t, 0.25)) { take(t, 0.25); B('c|#b8b29c', t, 0.1, 0.55, 0.11, 0.13, 0.07); B('c|#d9c24a', t - 0.07, 0.07, 0.05, 0.014, 0.25, 0.014); B('c|#d9c24a', t + 0.07, 0.07, 0.8, 0.014, 0.5, 0.014); } }
      if (H < 16) { const t = e.len - 0.22; B('c|#8a8f8f', t, 0.06, 0.1, 0.035, (H - 0.2) / 2, 0.035); for (let y = 1; y < H - 0.5; y += 1.4) B(dark, t, 0.06, y, 0.05, 0.015, 0.045); }
      { const t = e.len * (0.8 + rnd() * 0.1), cols = ['#d9b93a', '#3f6fb0', '#c9482f', '#d9b93a']; if (free(t, 0.5)) { take(t, 0.5); const n = 2 + Math.floor(rnd() * 3);
          for (let k = 0; k < n; k++) B(`c|${cols[(k + ei) % 4]}`, t - 0.2, 0.28, 0.02 + k * 0.31, 0.23, 0.15, 0.17);
          if (rnd() < 0.7) { B('c|#5f8fb8', t + 0.42, 0.3, 0, 0.19, 0.4, 0.19); B('c|#4a769c', t + 0.42, 0.3, 0.8, 0.2, 0.025, 0.2); }
          const q = P(t, 0.3, 0); surface.solids.as('other').segment(q[0] - e.dx * 0.4, q[2] - e.dz * 0.4, q[0] + e.dx * 0.6, q[2] + e.dz * 0.6, 0.25, 0.9); } }
    });
  });

  const group = new THREE.Group(); group.name = 'Buildings';
  const walls = mergeFacades(batch.meshes(materialFactory()));
  if (walls.length) group.add(...walls);
  { const atlas = windowAtlasTexture(), room = name => { const m = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.name = name; return addRoomDepth(m, { depth: name === 'Shop rooms' ? 4.2 : 2.8, shop: name === 'Shop rooms' }); };
    // The pane: glass seen from the street is mostly a pale reflection of the sky across its upper part, fading down to clear, with a faint streak of light.
    // (A true mirror of the surroundings turned the lower half of every window a deep blue, because below the horizon there is nothing to mirror.)
    const sheen = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, 'rgba(226,238,248,0.62)'); g.addColorStop(0.3, 'rgba(210,226,240,0.3)'); g.addColorStop(0.62, 'rgba(200,214,226,0.1)'); g.addColorStop(1, 'rgba(190,198,204,0.14)'); x.fillStyle = g; x.fillRect(0, 0, 64, 256);
      const d = x.createLinearGradient(0, 40, 64, 150); d.addColorStop(0.35, 'rgba(255,255,255,0)'); d.addColorStop(0.5, 'rgba(255,255,255,0.16)'); d.addColorStop(0.62, 'rgba(255,255,255,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 256);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const glass = new THREE.MeshStandardMaterial({ map: sheen, roughness: 0.25, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); glass.name = 'Window glass';
    const shopMat = room('Shop rooms'); shopMat.map = shopAtlasTexture();
    const units = [...shopRooms.meshes(shopMat, 'Shop rooms'), ...roomsDark.meshes(room('Window rooms'), 'Window rooms'), ...roomsLit.meshes(room('Window rooms lit'), 'Window rooms lit'), ...panes.meshes(glass, 'Window glass'), ...lmDark.meshes(room('Window rooms'), 'Window rooms'), ...lmLit.meshes(room('Window rooms lit'), 'Window rooms lit'), ...lmPanes.meshes(glass, 'Window glass')];
    for (const m of units) { if (m.name === 'Window glass') { m.receiveShadow = false; m.renderOrder = 2; } group.add(m); } }
  const details = fine.meshes(); if (details.length) group.add(...details);   // small parts, hidden when far away                              // a block with no buildings adds nothing
  const freePlanters = planters.filter(([x, z]) => !onPad(x, z, 0.3));
  const freeBikes = bikes.filter(([x, z, a]) => ![-0.85, -0.42, 0, 0.42, 0.85].some(d => onPad(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.2)));
  return { group, vending, torii, planters: freePlanters, bikes: freeBikes, lots, pads };
}
