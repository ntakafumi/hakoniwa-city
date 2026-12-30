import {scramble} from './landmarks/scramble.js';
import {oceanDatum} from './coast.js';
import {formalPools,levelBasins} from './landmarks/basins.js';
// Decides the surface classes, the carving of the terrain, the bridges and the walkable places from a scene spec.
// Both the look (world.js) and collision (play.js) use this, so they cannot disagree.
// Depends on neither the DOM nor three.js.
import { Grid, fillPolygon, strokeLine, distanceField, walkPolyline, polylineLength, pointInPolygon, distToPolyline } from './geo.js';

export const C = { LOT: 0, GRASS: 1, WOOD: 2, SAND: 3, PLAZA: 4, CEMETERY: 5, PLAY: 6, FARM: 7,
  RAIL: 9, FOOTPATH: 10, STEPS: 11, SIDEWALK: 12, PROMENADE: 13, ALLEY: 14, LANE: 15, STREET: 16, ARTERIAL: 17,
  WATER: 20, BUILDING: 30 };
const AREA_CODE = { grass: C.GRASS, wood: C.WOOD, sand: C.SAND, plaza: C.PLAZA, cemetery: C.CEMETERY, play: C.PLAY, farm: C.FARM };
const ROAD_CODE = { rail: C.RAIL, footpath: C.FOOTPATH, steps: C.STEPS, promenade: C.PROMENADE, alley: C.ALLEY, lane: C.LANE, street: C.STREET, arterial: C.ARTERIAL };
export const isRoad = v => v >= C.FOOTPATH && v <= C.ARTERIAL;

// Walking rules. roads: roads and plazas only / open: parks and riverbeds too / free: everything but buildings and water
export const WALK_POLICIES = { free: 'Anywhere (except buildings and water)', open: 'Roads, parks and riverbeds', roads: 'Roads only' };
const walkTable = policy => v => v !== C.WATER && v !== C.BUILDING && (policy === 'free' || isRoad(v) || v === C.PLAZA || (policy === 'open' && v !== C.LOT));

export function buildSurface(scene, preset, { cell = 0.5, step = 2 } = {}) {
  const size = scene.size, half = size / 2;
  const grid = new Grid(size, cell), wet = new Grid(size, cell);

  // 1) water (areas, and narrow streams raised from lines)
  for (const w of scene.water) fillPolygon(wet, w.rings, 1);
  for (const s of scene.streams) strokeLine(wet, s.points, s.width, 1);

  // 1b) find the stretches of road that pass over water. Where a bankside path merely strays into the water area, pull the water back instead
  const spansOf = new Map();
  // Water under a bridge that the map marks belongs to that bridge: a road that merely arrives at the bridge's end must not grow a second little bridge of its own beside it
  const bridged = new Grid(size, cell, Uint8Array);
  for (const road of scene.roads) if (road.bridge && road.kind !== 'rail') strokeLine(bridged, road.points, road.width + (road.sidewalk || 0) * 2 + 3, 1);
  scene.roads.forEach((road, roadIndex) => {
    const length = polylineLength(road.points);
    if (length < 1) return;
    const samples = walkPolyline(road.points, 1), spans = [];
    const isWet = ([x, z]) => Math.abs(x) < half && Math.abs(z) < half && wet.at(x, z) === 1;
    const isOpenWet = q => isWet(q) && !bridged.at(q[0], q[1]);
    if (road.bridge) { if (samples.some(isWet)) spans.push([0, length]); }   // a stretch the map marks as a bridge is a bridge all the way
    else {
      let start = -1, last = -1;
      for (const s of samples) {
        if (isOpenWet(s)) { if (start < 0) start = s[4]; last = s[4]; }
        else if (start >= 0 && s[4] - last > 3) { spans.push([start, last]); start = -1; }
      }
      if (start >= 0) spans.push([start, last]);
      const narrow = road.kind === 'footpath' || road.kind === 'steps' || road.kind === 'promenade';
      for (let i = spans.length - 1; i >= 0; i--) {
        const [s0, s1] = spans[i];
        if (narrow && s1 - s0 > 22) {
          strokeLine(wet, samples.filter(s => s[4] >= s0 - 1 && s[4] <= s1 + 1), road.width + 1.5, 0);
          spans.splice(i, 1);
        } else { spans[i][0] = Math.max(0, s0 - 2.5); spans[i][1] = Math.min(length, s1 + 2.5); }
      }
    }
    if (spans.length) spansOf.set(roadIndex, { samples, spans });
  });

  // 2) ground kinds → sidewalks → roads (lowest rank first) → water → buildings
  for (const a of scene.areas) fillPolygon(grid, a.rings, AREA_CODE[a.kind] ?? C.LOT);
  for (const r of scene.roads) if (r.sidewalk) strokeLine(grid, r.points, r.width + r.sidewalk * 2, C.SIDEWALK, v => v < C.SIDEWALK);
  // The track bed is wider than the line the map draws: ballast and sleepers reach 2.3 m to either side. A pavement that runs beside the railway, or
  // the pavement of a road that crosses it, must not be laid over that bed (it used to bury the sleepers up to the edge of a level crossing).
  for (const r of scene.roads) if (r.kind === 'rail' && !r.bridge && !r.tram) strokeLine(grid, r.points, 5.4, C.RAIL, v => v === C.SIDEWALK);
  const ordered = scene.roads.map((r, i) => i).sort((a, b) => ROAD_CODE[scene.roads[a].kind] - ROAD_CODE[scene.roads[b].kind]);
  for (const i of ordered) { const r = scene.roads[i], code = ROAD_CODE[r.kind]; if (r.tram) { strokeLine(grid, r.points, 3, C.FOOTPATH, v => v === 0); continue; } strokeLine(grid, r.points, r.width, code, v => v < code || v === C.SIDEWALK && (code > C.STEPS || code === C.RAIL)); }   // a railway beats the sidewalk of the road beside it (so sidewalk trees do not stand on the track)
  const apron=scramble(scene);
  if(apron)fillPolygon(grid,[apron.ring],C.STREET,v=>v!==C.RAIL&&v!==C.STEPS);
  for (let i = 0; i < grid.data.length; i++) if (wet.data[i]) grid.data[i] = C.WATER;
  for (const b of scene.buildings) if(!b.roofOnly) fillPolygon(grid, b.rings, C.BUILDING);

  // 3) Terrain. The elevation grid is refined to a step-metre spacing, then the ground under water is carved
  const n = Math.round(size / step) + 1, orig = new Float32Array(n * n), vx0 = c => c * step - half;
  const dem = scene.terrain;
  if (dem) {
    const max = dem.count - 1;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const u = c / (n - 1) * max, v = r / (n - 1) * max;
      const c0 = Math.min(max - 1, Math.floor(u)), r0 = Math.min(max - 1, Math.floor(v)), a = u - c0, b = v - r0, i = r0 * dem.count + c0;
      orig[r * n + c] = dem.heights[i] * (1 - a) * (1 - b) + dem.heights[i + 1] * a * (1 - b) + dem.heights[i + dem.count] * (1 - a) * b + dem.heights[i + dem.count + 1] * a * b;
    }
  }
  // Level every road across its width. Elevation data is coarse, so a road along a hillside used to lean with the hill and wave like a ribbon, with the
  // pavement and kerb leaning too. A real road is cut into the slope: flat from side to side, rising evenly along its length. Each road takes its height from
  // its own centre line (smoothed along the road), the pavement is held at the same height, and the ground beside it is eased back to the hill over a few metres.
  if (dem) {
    const at0 = (x, z) => { const max = n - 1, u = Math.max(0, Math.min(max, (x + half) / step)), v = Math.max(0, Math.min(max, (z + half) / step)), c = Math.min(max - 1, Math.floor(u)), r = Math.min(max - 1, Math.floor(v)), a = u - c, b = v - r, i = r * n + c; return orig[i] * (1 - a) * (1 - b) + orig[i + 1] * a * (1 - b) + orig[i + n] * (1 - a) * b + orig[i + n + 1] * a * b; };
    const sumW = new Float32Array(n * n), sumH = new Float32Array(n * n), maxW = new Float32Array(n * n), dBest = new Float32Array(n * n).fill(Infinity), hBest = new Float32Array(n * n);
    const profiles = scene.roads.map((road, roadIndex) => {
      if (road.points.length < 2) return null;
      const narrow = road.kind === 'footpath' || road.kind === 'steps' || road.kind === 'promenade';
      const xs = [], zs = [], hs = [], ss = []; let s = 0;
      for (let k = 0; k < road.points.length - 1; k++) {
        const [ax, az] = road.points[k], [bx, bz] = road.points[k + 1], len = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(len));
        for (let j = k ? 1 : 0; j <= m; j++) { const t = j / m, x = ax + (bx - ax) * t, z = az + (bz - az) * t; xs.push(x); zs.push(z); ss.push(s + len * t); hs.push(at0(x, z)); }
        s += len;
      }
      const reach = road.kind === 'steps' ? 2 : narrow ? 4 : 9;                                    // metres of road averaged each side: takes out the bumps but keeps the hill
      for (let pass = 0; pass < 2; pass++) { const prev = hs.slice(); for (let k = 0; k < hs.length; k++) { let sum = 0, count = 0; for (let j = Math.max(0, k - reach); j <= Math.min(hs.length - 1, k + reach); j++) { sum += prev[j]; count++; } hs[k] = sum / count; } }
      return { road, roadIndex, narrow, xs, zs, hs, ss, over: spansOf.get(roadIndex)?.spans || [] };
    });
    // Roads are levelled together, as one network. Where two roads meet or cross they must be at one height, and no road may be steeper than a road
    // can be. Taken one at a time they disagreed: a lane met a main road a metre above or below it, and where the elevation data has a mound or a pit
    // (a building's podium, a cutting, an error) the road climbed over it like a ramp. Now, in turn and several times over: every place where roads
    // touch is set to their common height, then each road is eased to a gradient cars and people can manage. The ground beside is then eased to the road.
    // (Steps may be as steep as the hill. A bridge is not ground and is left out.)
    { const cellOf = (x, z) => Math.round(x / 2) + ',' + Math.round(z / 2), ties = new Map();
      for (const p of profiles) if (p) for (let k = 0; k < p.xs.length; k++) { if (p.over.some(([s0, s1]) => p.ss[k] > s0 - 1 && p.ss[k] < s1 + 1)) continue; const key = cellOf(p.xs[k], p.zs[k]); (ties.get(key) || ties.set(key, []).get(key)).push([p, k]); }
      const shared = [...ties.values()].filter(list => list.some(([p]) => p !== list[0][0]));
      // A road that ends at the kerb of a wider road joins it too, though its centre line stops short of the other's (a side road ended eight metres above the
      // main road it opens onto, at the top of a bank).
      { const coarse = new Map(), key8 = (x, z) => Math.floor(x / 8) + ',' + Math.floor(z / 8);
        for (const p of profiles) if (p) for (let k = 0; k < p.xs.length; k += 2) { if (p.over.some(([s0, s1]) => p.ss[k] > s0 - 1 && p.ss[k] < s1 + 1)) continue; const key = key8(p.xs[k], p.zs[k]); (coarse.get(key) || coarse.set(key, []).get(key)).push([p, k]); }
        for (const p of profiles) { if (!p || p.over.length) continue;
          for (const e of [0, p.xs.length - 1]) { let best = null; const x = p.xs[e], z = p.zs[e];
            for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) for (const [q, k] of coarse.get((Math.floor(x / 8) + gx) + ',' + (Math.floor(z / 8) + gz)) || []) { if (q === p || q.road.width <= p.road.width) continue; const d = Math.hypot(q.xs[k] - x, q.zs[k] - z); if (d < q.road.width / 2 + (q.road.sidewalk || 0) + 2 && (!best || d < best.d)) best = { d, q, k }; }
            if (best) shared.push([[p, e], [best.q, best.k]]); } } }
      for (let round = 0; round < 14; round++) {
        if (round < 11) for (const list of shared) { let sum = 0, weight = 0; for (const [p, k] of list) { const w = p.road.width * p.road.width; sum += p.hs[k] * w; weight += w; } const h = sum / weight; for (const [p, k] of list) p.hs[k] = h; }
        for (const p of profiles) { if (!p || p.road.kind === 'steps') continue; const { hs, ss } = p, g = p.road.kind === 'footpath' || p.road.kind === 'promenade' ? 0.25 : p.road.kind === 'lane' || p.road.kind === 'alley' ? 0.15 : 0.09;
          for (let ease = 0; ease < 4; ease++) { const up = hs.slice(), down = hs.slice();
          for (let k = 1; k < hs.length; k++) { up[k] = Math.min(up[k], up[k - 1] + g * (ss[k] - ss[k - 1])); down[k] = Math.max(down[k], down[k - 1] - g * (ss[k] - ss[k - 1])); }
          for (let k = hs.length - 2; k >= 0; k--) { up[k] = Math.min(up[k], up[k + 1] + g * (ss[k + 1] - ss[k])); down[k] = Math.max(down[k], down[k + 1] - g * (ss[k + 1] - ss[k])); }
          for (let k = 0; k < hs.length; k++) hs[k] = (up[k] + down[k]) / 2; } }
      } }   // (the last rounds only ease: where the two aims cannot both be met, an even gradient wins over an exact join)
    for (const p of profiles) { if (!p) continue;
      const { road, narrow, xs, zs, hs, ss, over } = p;
      const core = road.width / 2 + (road.sidewalk || 0) + 0.8, blend = narrow ? 2.5 : 5, R = core + blend, touched = [];
      for (let k = 0; k < xs.length; k++) {
        if (over.some(([s0, s1]) => ss[k] > s0 - 1 && ss[k] < s1 + 1)) continue;                     // a bridge is not ground
        const c0 = Math.max(0, Math.ceil((xs[k] - R + half) / step)), c1 = Math.min(n - 1, Math.floor((xs[k] + R + half) / step)), r0 = Math.max(0, Math.ceil((zs[k] - R + half) / step)), r1 = Math.min(n - 1, Math.floor((zs[k] + R + half) / step));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const d = Math.hypot(vx0(c) - xs[k], vx0(r) - zs[k]), i = r * n + c; if (d < R && d < dBest[i]) { if (dBest[i] === Infinity) touched.push(i); dBest[i] = d; hBest[i] = hs[k]; } }
      }
      for (const i of touched) {
        const d = dBest[i], t = d <= core ? 1 : 1 - (d - core) / blend, w = t * t * (3 - 2 * t), share = w * w * w * road.width * road.width * (d <= core ? 1000 : 1);   // a road's own surface always beats the eased verge of another road beside it (a lane along the top of a cutting kept falling to the level of the main road below)
        sumW[i] += share; sumH[i] += share * hBest[i]; if (w > maxW[i]) maxW[i] = w; dBest[i] = Infinity;
      }
    }
    for (let i = 0; i < orig.length; i++) if (sumW[i] > 0) orig[i] += (sumH[i] / sumW[i] - orig[i]) * maxW[i];
    // Level the plot under every building. A building is built on a levelled site, not on the raw hillside: on a slope its uphill side used to be buried
    // to the window sills. The ground under the footprint goes to one height (the middle height of its corners), and eases back to the hill over a few
    // metres around it. Roads keep their own height where the two meet.
    const tH = new Float32Array(n * n).fill(NaN), tW = new Float32Array(n * n);
    for (const b of scene.buildings) {
      if(b.roofOnly) continue;
      const ring = b.rings?.[0]; if (!ring || ring.length < 3 || b.style?.hide) continue;
      const hs = ring.map(([x, z]) => at0(x, z)).sort((p, q) => p - q), base = hs[Math.floor(hs.length / 2)];
      if (hs[hs.length - 1] - hs[0] < 0.25) continue;                                                   // already level enough
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const loop = [...ring, ring[0]];
      for (let r = Math.max(0, Math.floor((z0 - 2 + half) / step)); r <= Math.min(n - 1, Math.ceil((z1 + 2 + half) / step)); r++) for (let c = Math.max(0, Math.floor((x0 - 2 + half) / step)); c <= Math.min(n - 1, Math.ceil((x1 + 2 + half) / step)); c++) {
        const x = vx0(c), z = vx0(r); if (pointInPolygon(x, z, [ring]) || distToPolyline(x, z, loop) < 1.6) { tH[r * n + c] = base; tW[r * n + c] = 1; }
      }
    }
    for (const w of [0.75, 0.5, 0.25]) {                                                                  // three rings of ground around each plot, each a step nearer the hill
      const prevH = tH.slice();
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const i = r * n + c; if (!Number.isNaN(prevH[i])) continue; let sum = 0, count = 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n && !Number.isNaN(prevH[rr * n + cc])) { sum += prevH[rr * n + cc]; count++; } }
        if (count) { tH[i] = sum / count; tW[i] = w; } }
    }
    for (let i = 0; i < orig.length; i++) if (tW[i] > 0) orig[i] += (tH[i] - orig[i]) * tW[i] * (1 - maxW[i]);
  }
  const vx = c => c * step - half;
  const inWater = distanceField(wet, v => v === 0);                    // distance from the bank, inside the water
  const wetV = new Uint8Array(n * n), din = new Float32Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const x = vx(c), z = vx(r);
    let hit = 0, deep = 0;
    for (const [dx, dz] of [[0, 0], [0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]]) {
      if (Math.abs(x + dx) >= half || Math.abs(z + dz) >= half) continue;
      const i = wet.index(x + dx, z + dz);
      if (wet.data[i]) { hit = 1; deep = Math.max(deep, inWater[i]); }
    }
    wetV[r * n + c] = hit; din[r * n + c] = deep;
  }
  // water level: the minimum of the nearby elevations, smoothed inside the water only
  const reach = Math.max(1, Math.round(6 / step));
  const minPass = (src, stride, limit) => {
    const out = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) {
      const pos = stride === 1 ? i % n : Math.floor(i / n);
      let m = src[i];
      for (let k = -reach; k <= reach; k++) if (pos + k >= 0 && pos + k < limit) m = Math.min(m, src[i + k * stride]);
      out[i] = m;
    }
    return out;
  };
  let level = minPass(minPass(orig, 1, n), n, n);
  for (let pass = 0; pass < 14; pass++) {
    const next = level.slice();
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (!wetV[i]) continue;
      let sum = level[i], count = 1;
      if (c > 0 && wetV[i - 1]) { sum += level[i - 1]; count++; }
      if (c < n - 1 && wetV[i + 1]) { sum += level[i + 1]; count++; }
      if (r > 0 && wetV[i - n]) { sum += level[i - n]; count++; }
      if (r < n - 1 && wetV[i + n]) { sum += level[i + n]; count++; }
      next[i] = sum / count;
    }
    level = next;
  }
  // A broad river lies level from bank to bank and only falls gently downstream. Taken from the elevation alone its surface followed every
  // sandbar and bank the survey caught, and stood up in humps (the Kamo at Gion-Shijo rose in a wave in mid-stream). In broad water no point
  // may stand higher than its neighbours by more than a gentle fall (1.2 cm to the metre); narrow streams, which do run steeply, are left alone.
  { const broad = i => din[i] >= 5, cap = 0.012 * step, relax = (i, j) => { if (wetV[j] && (broad(i) || broad(j)) && level[i] > level[j] + cap) level[i] = level[j] + cap; };
    for (let sweep = 0; sweep < 3; sweep++) {
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const i = r * n + c; if (!wetV[i]) continue; if (c > 0) relax(i, i - 1); if (r > 0) relax(i, i - n); }
      for (let r = n - 1; r >= 0; r--) for (let c = n - 1; c >= 0; c--) { const i = r * n + c; if (!wetV[i]) continue; if (c < n - 1) relax(i, i + 1); if (r < n - 1) relax(i, i + n); } } }
  // The water of a castle moat stands still, so it lies dead level. Taken from the elevation, the moat at Nagoya climbed its own stone wall in a
  // tilted sheet where the survey's ground rises along it. Within 450 m of a point the map marks as a castle, each stretch of water joined
  // together takes one height: the lowest found in it.
  { const keeps = (scene.pois || []).filter(q => q.class === 'castle'); if (keeps.length) {
      const near = i => { const x = vx0(i % n), z = vx0(Math.floor(i / n)); return keeps.some(q => Math.hypot(x - q.x, z - q.z) <= 450); }, seen = new Uint8Array(n * n);
      for (let i0 = 0; i0 < n * n; i0++) { if (!wetV[i0] || seen[i0] || !near(i0)) continue; const body = [i0]; seen[i0] = 1; let low = Infinity;
        for (let q = 0; q < body.length; q++) { const i = body[q], r = Math.floor(i / n), c = i % n; low = Math.min(low, level[i]);
          for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue; const j = rr * n + cc; if (wetV[j] && !seen[j] && near(j)) { seen[j] = 1; body.push(j); } } }
        for (const i of body) level[i] = low; } } }
  const heights = orig.slice(), waterLevel = new Float32Array(n * n).fill(NaN);
  const drop = preset.water.drop, depth = preset.water.depth;
  const ocean=oceanDatum(scene,scene.water,grid,n,step,half,wetV,level,drop);
  for (let i = 0; i < n * n; i++) if (wetV[i]) {
    waterLevel[i] = level[i] - drop;
    // The bed is shallow for the first metre and a half from the bank and only then goes down: a narrow canal stays a shallow trough, so the ground
    // beside it is not dragged far below the water level (the 2 m ground mesh cannot make a steep bank)
    heights[i] = Math.min(orig[i], waterLevel[i] - 0.3 - depth * Math.min(1, Math.max(0, din[i] - 1.5) / 3));
  }
  // The moats of a castle. The survey smooths their banks into gentle slopes; in truth the ground inside a moat is a level terrace that ends at
  // the water in a wall of stone. Within 450 m of a point the map marks as a castle, the high ground beside the water is carried out level to
  // the water's edge and dropped there in a few metres (the landmark then faces that drop with its stone wall). Ground that a road or path
  // crosses is left as it is, so that bridges and ramps still meet the banks.
  { const keeps = (scene.pois || []).filter(q => q.class === 'castle'); if (keeps.length) {
      const R = 9, dist = new Int16Array(n * n).fill(-1), src = new Int32Array(n * n).fill(-1), queue = [], near = i => { const x = vx0(i % n), z = vx0(Math.floor(i / n)); return keeps.some(q => Math.hypot(x - q.x, z - q.z) <= 450); };
      const way = new Uint8Array(n * n); for (const road of scene.roads || []) for (let k = 0; k < road.points.length - 1; k++) { const [ax, az] = road.points[k], [bx, bz] = road.points[k + 1], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step)), w = Math.ceil(((road.width || 3) / 2 + 3) / step);
          for (let t = 0; t <= m; t++) { const c0 = Math.round((ax + (bx - ax) * t / m + half) / step), r0 = Math.round((az + (bz - az) * t / m + half) / step); for (let dr = -w; dr <= w; dr++) for (let dc = -w; dc <= w; dc++) { const rr = r0 + dr, cc = c0 + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) way[rr * n + cc] = 1; } } }
      for (let i = 0; i < n * n; i++) if (wetV[i] && din[i] < 2.5 && near(i)) { dist[i] = 0; src[i] = i; queue.push(i); }
      for (let q = 0; q < queue.length; q++) { const i = queue[q], r = Math.floor(i / n), c = i % n; if (dist[i] >= R) continue; for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue; const j = rr * n + cc; if (wetV[j] || dist[j] >= 0) continue; dist[j] = dist[i] + 1; src[j] = src[i]; queue.push(j); } }
      const raised = new Float32Array(n * n).fill(NaN);
      for (const i of queue) { if (wetV[i] || way[i]) continue; const r = Math.floor(i / n), c = i % n, wl = waterLevel[src[i]]; let top = -Infinity;
        for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= n || cc < 0 || cc >= n || dr * dr + dc * dc > R * R) continue; const j = rr * n + cc; if (!wetV[j] && dist[j] !== 0 && (dist[j] < 0 || dist[j] >= dist[i])) top = Math.max(top, orig[j]); }
        if (top - wl < 2) continue; raised[i] = Math.min(top, wl + 26); }   // (2 m: a wall is built on any bank from 2.2 m up, and it needs the bank cut for it)
      // the terrace runs level along the water: its height is evened out from stretch to stretch before the edge is cut
      for (let pass = 0; pass < 3; pass++) { const prev = raised.slice(); for (const i of queue) { if (Number.isNaN(prev[i])) continue; const r = Math.floor(i / n), c = i % n; let sum = 0, cnt = 0;
          for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue; const v = prev[rr * n + cc]; if (!Number.isNaN(v)) { sum += v; cnt++; } } raised[i] = sum / cnt; } }
      for (const i of queue) { if (Number.isNaN(raised[i])) continue; const wl = waterLevel[src[i]], k = Math.min(1, Math.max(0, (dist[i] - 1.5) / 1.5)); raised[i] = wl + (raised[i] - wl) * k * k * (3 - 2 * k); }   // (the rise begins three metres back from the water: the stone wall stands in front of it)
      // Beside a road or path, which keeps its own height, and at the far edge of the strip the terrace is eased back into the ground as it was:
      // left at full height there it ended in a sheer face of grass, a green box standing by the path at Nagoya.
      { const dw = new Int16Array(n * n).fill(99), q2 = []; for (let i = 0; i < n * n; i++) if (way[i] && dist[i] >= 0) { dw[i] = 0; q2.push(i); }
        for (let q = 0; q < q2.length; q++) { const i = q2[q], r = Math.floor(i / n), c = i % n; if (dw[i] >= 5) continue; for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue; const j = rr * n + cc; if (dw[j] > dw[i] + 1) { dw[j] = dw[i] + 1; q2.push(j); } } }
        const ease = t => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
        for (let i = 0; i < n * n; i++) if (!Number.isNaN(raised[i]) && raised[i] > heights[i]) heights[i] += (raised[i] - heights[i]) * ease(dw[i] / 5) * ease((R + 1 - dist[i]) / 3);
        // and the bank is cut down where the wall stands: within four metres of the water the old slope, left as it was, came out through the
        // face of the stone wall in patches of grass (Himeji)
        // (Right at the water it is cut to below the water's surface: the height grid's idea of where the water ends is up to two metres off the
        // map's, and ground left a hand above the water showed as sand and weeds in front of the wall's foot.)
        for (let i = 0; i < n * n; i++) if (!Number.isNaN(raised[i]) && dist[i] >= 1 && dist[i] <= 2) { const cut = dist[i] === 1 ? waterLevel[src[i]] - 0.7 : raised[i] + 0.15; if (heights[i] > cut) heights[i] = cut; }
        // (also beside a road that runs along the top of the wall, where no terrace is made: the strip next to the water is cut down all the same,
        // unless the road itself lies on it)
        const hard = new Uint8Array(n * n); for (const road of scene.roads || []) for (let k = 0; k < road.points.length - 1; k++) { const [ax, az] = road.points[k], [bx, bz] = road.points[k + 1], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step)), w = Math.ceil(((road.width || 3) / 2 + 0.8) / step);
            for (let t = 0; t <= m; t++) { const c0 = Math.round((ax + (bx - ax) * t / m + half) / step), r0 = Math.round((az + (bz - az) * t / m + half) / step); const qx = ax + (bx - ax) * t / m, qz = az + (bz - az) * t / m; for (let dr = -w; dr <= w; dr++) for (let dc = -w; dc <= w; dc++) { const rr = r0 + dr, cc = c0 + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n && Math.hypot(vx0(cc) - qx, vx0(rr) - qz) <= (road.width || 3) / 2 + 0.3) hard[rr * n + cc] = 1; } } }   /* (measured, not by whole cells: a path along the top of the wall is not on the strip by the water) */
        for (let i = 0; i < n * n; i++) if (dist[i] === 1 && way[i] && !hard[i] && src[i] >= 0) { const wl = waterLevel[src[i]]; if (heights[i] - wl >= 1.5) heights[i] = wl - 0.7; }
        // (and by the map's own outline of the water, which is finer than the height grid: any point of the ground that the outline puts within
        // 2.8 m of the water lies under the wall's foot or in front of it, whichever cell the grid counted it in)
        for (let i = 0; i < n * n; i++) { if (dist[i] < 1 || dist[i] > 3 || hard[i] || src[i] < 0) continue; const wl = waterLevel[src[i]]; if (!(heights[i] - wl >= 1.5)) continue;
          const x = vx0(i % n), z = vx0(Math.floor(i / n)); for (let q = 0; q < 8; q++) if (wet.at(x + Math.cos(q * Math.PI / 4) * 2.8, z + Math.sin(q * Math.PI / 4) * 2.8) === 1) { heights[i] = wl - 0.7; break; } } } } }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c;
    if (wetV[i]) continue;
    let top = -Infinity;                                                // keep the bank a little above the water
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < n && cc >= 0 && cc < n && wetV[rr * n + cc]) top = Math.max(top, waterLevel[rr * n + cc]);
    }
    if (top > -Infinity) heights[i] = Math.max(heights[i], top + 0.18);
  }
  // smooth the step at the bank (ground under roads and buildings is not moved)
  const ring = new Uint8Array(n * n);                                   // 1: first row on land at the water's edge, 2: second row
  for (let level2 = 1; level2 <= 2; level2++) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c;
    if (wetV[i] || ring[i]) continue;
    const near = k => (level2 === 1 ? wetV[k] : ring[k] === 1);
    if ((c > 0 && near(i - 1)) || (c < n - 1 && near(i + 1)) || (r > 0 && near(i - n)) || (r < n - 1 && near(i + n))) ring[i] = level2 + 2;
  }
  for (let i = 0; i < ring.length; i++) if (ring[i]) ring[i] -= 2;
  const fixed = i => { const v = grid.at(vx(i % n), vx(Math.floor(i / n))); return isRoad(v) || v === C.BUILDING; };
  for (let pass = 0; pass < 3; pass++) {
    const prev = heights.slice();
    for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) {
      const i = r * n + c;
      if (!ring[i] || fixed(i)) continue;
      const avg = (prev[i] * 2 + prev[i - 1] + prev[i + 1] + prev[i - n] + prev[i + n]) / 6;
      heights[i] = Math.max(avg, orig[i] - (ring[i] === 1 ? 2.2 : 0.6), heights[i] - 99);
    }
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {              // and still keep the bank above the water
    const i = r * n + c;
    if (ring[i] !== 1) continue;
    let top = -Infinity;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n && wetV[rr * n + cc]) top = Math.max(top, waterLevel[rr * n + cc]); }
    if (top > -Infinity) heights[i] = Math.max(heights[i], top + 0.18);
  }
  const basins=formalPools(scene);
  if(basins.size)levelBasins(basins,{orig,heights,wetV,waterLevel,n,step,half});
  // spread the water level two cells onto the bank, for the water mesh
  const sheet = waterLevel.slice();
  for (let pass = 0; pass < 2; pass++) {
    const prev = sheet.slice();
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (!Number.isNaN(prev[i])) continue;
      let sum = 0, count = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n && !Number.isNaN(prev[rr * n + cc])) { sum += prev[rr * n + cc]; count++; }
      }
      if (count) sheet[i] = sum / count;
    }
  }

  const sample = (field, x, z) => {
    const max = n - 1, u = Math.max(0, Math.min(max, (x + half) / step)), v = Math.max(0, Math.min(max, (z + half) / step));
    const c = Math.min(max - 1, Math.floor(u)), r = Math.min(max - 1, Math.floor(v)), a = u - c, b = v - r, i = r * n + c;
    const tl = field[i], tr = field[i + 1], bl = field[i + n], br = field[i + n + 1];
    return a + b <= 1 ? tl + (tr - tl) * a + (bl - tl) * b : br + (bl - br) * (1 - a) + (tr - br) * (1 - b);
  };
  // The track bed is graded, as a railway is built: across the bed the ground has one height (that of the centre line, smoothed along the line), so
  // that sleepers and ballast lie on it everywhere. (The ground kept its natural cross slope before, and on a 2 m grid it stood through the bed in
  // places: sleepers and rails sank out of sight on a hillside, and showed in patches.) Full within 2.6 m of the centre line, eased back by 5.8 m.
  { const bestD = new Float32Array(n * n).fill(1e9), bestH = new Float32Array(n * n);
    for (const rail of scene.roads) { if (rail.kind !== 'rail' || rail.bridge || rail.tram || rail.points.length < 2) continue;
      const P = [];
      for (let i = 0; i + 1 < rail.points.length; i++) { const p = rail.points[i], q = rail.points[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.ceil(L / 2));
        for (let k = i ? 1 : 0; k <= m; k++) P.push([p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m]); }
      const raw = P.map(([x, z]) => sample(heights, x, z)), H = raw.map((_, i) => { let sum = 0, cnt = 0; for (let k = Math.max(0, i - 4); k <= Math.min(raw.length - 1, i + 4); k++) { sum += raw[k]; cnt++; } return sum / cnt; });
      for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1, R = 6;
        for (let r = Math.max(0, Math.floor((Math.min(az, bz) - R + half) / step)); r <= Math.min(n - 1, Math.ceil((Math.max(az, bz) + R + half) / step)); r++) for (let c = Math.max(0, Math.floor((Math.min(ax, bx) - R + half) / step)); c <= Math.min(n - 1, Math.ceil((Math.max(ax, bx) + R + half) / step)); c++) {
          const x = c * step - half, z = r * step - half, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), d = Math.hypot(x - ax - ex * t, z - az - ez * t), k = r * n + c;
          if (d < bestD[k]) { bestD[k] = d; bestH[k] = H[i] + (H[i + 1] - H[i]) * t; } } } }
    for (let k = 0; k < n * n; k++) { if (bestD[k] > 5.8 || !Number.isNaN(waterLevel[k])) continue;
      let w = 1 - Math.max(0, Math.min(1, (bestD[k] - 2.6) / 3.2)); w = w * w * (3 - 2 * w); heights[k] = heights[k] * (1 - w) + bestH[k] * w; } }
  // Level crossings. Where a road crosses the railway on the ground, the road, its pavements and the track bed are one level surface, as they are
  // built. (Each used to keep its own height: the ground stood up to half a metre proud beside the road, so the track dived under it and the
  // crossing sat on a hump.) The ground is set to the height of the crossing point across the width of the road, and eased back over six metres.
  { const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
    for (const rail of scene.roads) { if (rail.kind !== 'rail' || rail.bridge || rail.tram) continue;
      for (const road of scene.roads) { if (road.kind === 'rail' || road.bridge || road.kind === 'steps') continue;
        for (let i = 0; i + 1 < rail.points.length; i++) for (let j = 0; j + 1 < road.points.length; j++) { const p = rail.points[i], q = rail.points[i + 1], a = road.points[j], b = road.points[j + 1];
          const d = (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0]); if (Math.abs(d) < 1e-9) continue;
          const t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / d, u = ((a[0] - p[0]) * (q[1] - p[1]) - (a[1] - p[1]) * (q[0] - p[0])) / d; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
          const X = p[0] + (q[0] - p[0]) * t, Z = p[1] + (q[1] - p[1]) * t, len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / len, tz = (q[1] - p[1]) / len;
          if (Math.abs(X) > half - 2 || Math.abs(Z) > half - 2) continue;
          const H = sample(heights, X, Z), hw = road.width / 2 + (road.sidewalk || 0) + 1, R = hw + 7;
          for (let r = Math.max(0, Math.floor((Z - R + half) / step)); r <= Math.min(n - 1, Math.ceil((Z + R + half) / step)); r++) for (let c = Math.max(0, Math.floor((X - R + half) / step)); c <= Math.min(n - 1, Math.ceil((X + R + half) / step)); c++) {
            const x = c * step - half - X, z = r * step - half - Z, al = Math.abs(x * tx + z * tz), ac = Math.abs(-x * tz + z * tx), w = (1 - ease((al - hw) / 6)) * (1 - ease((ac - 2.8) / 4)); if (w <= 0) continue;
            const k = r * n + c; if (!Number.isNaN(waterLevel[k])) continue; heights[k] = heights[k] * (1 - w) + H * w; } } } } }
  const heightAt = (x, z) => sample(heights, x, z);
  const originalAt = (x, z) => sample(orig, x, z);

  // 4) Bridges. A deck over each stretch of road that passes over water
  // deck: the number of the bridge over that cell. Where bridges overlap, the later one is kept in deck2
  const deck = new Grid(size, cell, Uint16Array), deck2 = new Grid(size, cell, Uint16Array), bridges = [];
  // Keep the common one/two-level case dense. Store intermediate floors
  // only where three or more decks overlap (including stair landings).
  const extraDecks=new Map();
  // Write the shape of a bridge or platform into the cells. Ends are cut straight, not rounded (otherwise you could stand on an "invisible floor" beyond the end of a pier)
  const strokeDeck = (points, width, id) => {
    const ends=new Set();
    const r = width / 2 + cell;
    for (const [end, next] of [[points[0], points[1]], [points.at(-1), points.at(-2)]]) {
      const ux = end[0] - next[0], uz = end[1] - next[1], len = Math.hypot(ux, uz) || 1;
      for (let x = end[0] - r; x <= end[0] + r; x += cell) for (let z = end[1] - r; z <= end[1] + r; z += cell) {
        if (Math.abs(x) >= half || Math.abs(z) >= half || ((x - end[0]) * ux + (z - end[1]) * uz) / len <= 0.1) continue;
        const i = grid.index(x, z);
        ends.add(i);
      }
    }
    // Clip before inserting. A trimmed end must not erase another floor.
    strokeLine(deck,points,width,id,null,i=>{
      if(ends.has(i)||deck2.data[i]===id)return;
      const first=deck.data[i],last=deck2.data[i];
      if(!first)deck.data[i]=id;
      else if(last!==first){
        const middle=extraDecks.get(i);
        if(middle)middle.push(last);
        else extraDecks.set(i,[last]);
      }
      deck2.data[i]=id;
    });
  };
  for (const [roadIndex, { samples, spans }] of spansOf) {
    const road = scene.roads[roadIndex];
    for (const [w0, w1] of spans) {
      if (w1 - w0 < 2) continue;
      // A bridge does not stop at the water's edge: both ends are extended until they reach firm bank (the bank is carved down towards the water)
      const last = samples.length - 1, at = s => samples[Math.max(0, Math.min(last, Math.round(s)))];
      // so that a bridge crossing at a slant still lands squarely, both edges of the deck, not just its centre, must be over the bank
      const reach = (road.width + road.sidewalk * 2) / 2 + 0.6;
      const firm = (x, z) => Math.abs(x) < half && Math.abs(z) < half && !wet.at(x, z) && heightAt(x, z) > originalAt(x, z) - 0.15;
      const solid = s => { const p = at(s); return [-reach, 0, reach].every(o => firm(p[0] - p[3] * o, p[1] + p[2] * o)); };
      let s0 = w0, s1 = w1;
      for (let k = 0; k < 30 && s0 > 0; k++) { s0 = Math.max(0, s0 - 1); if (k >= 1 && solid(s0)) break; }
      for (let k = 0; k < 30 && s1 < last; k++) { s1 = Math.min(last, s1 + 1); if (k >= 1 && solid(s1)) break; }
      const pts = samples.filter(s => s[4] >= s0 && s[4] <= s1).filter((s, i, list) => i === 0 || i === list.length - 1 || i % 2 === 0);
      if (pts.length < 2) continue;
      // Each end matches the ground height there exactly (it joins the road with no step). Only where a road ends in the water is it kept above the water
      const waterAt = p => { const wl = sample(sheet, p[0], p[1]); return wet.at(p[0], p[1]) && !Number.isNaN(wl) ? wl : NaN; };
      // An end that lands on another bridge (a footbridge leaving a road bridge sideways) joins that bridge's deck, not the river bed below it
      const onBridge = p => { const id = deck.at(p[0], p[1]); if (!id || id > bridges.length) return NaN; const q = bridges[id - 1].points; let best = Infinity, y = NaN;
        for (let i = 1; i < q.length; i++) { const [ax, az, ay] = q[i - 1], [bx, bz, by] = q[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / l2)) : 0, d = Math.hypot(p[0] - ax - t * dx, p[1] - az - t * dz); if (d < best) { best = d; y = ay + (by - ay) * t; } }
        return y; };
      const endY = p => { const up = onBridge(p); if (!Number.isNaN(up)) return up; const wl = waterAt(p), h = heightAt(p[0], p[1]); return Number.isNaN(wl) ? h : Math.max(h, wl + 0.5); };
      const a = pts[0], b = pts.at(-1), ya = endY(a), yb = endY(b), span = s1 - s0;
      // Leave clearance between the water and the underside. If there is not enough, lift the whole bridge into a gentle arch (short bridges are not bowed too much)
      const bow = t => Math.pow(Math.sin(Math.PI * t), 0.7);
      let arch = Math.min(0.7, span * 0.012);
      for (const p of pts) {
        const t = (p[4] - s0) / span, wl = waterAt(p);
        if (!Number.isNaN(wl) && bow(t) > 0.2) arch = Math.max(arch, Math.min(1.8, span * 0.035, (wl + 1.4 - (ya + (yb - ya) * t)) / bow(t)));
      }
      const ys = pts.map(p => { const t = (p[4] - s0) / span; return ya + (yb - ya) * t + bow(t) * arch; });
      for (let k = 1; k < pts.length - 1; k++) { const wl = waterAt(pts[k]); if (!Number.isNaN(wl)) ys[k] = Math.max(ys[k], wl + 0.45); }   // never sink into the water
      for (let k = 0; k < pts.length; k++) { const up = onBridge(pts[k]); if (!Number.isNaN(up)) ys[k] = Math.max(ys[k], up); }             // while it runs over another bridge it stays level with that deck
      const slope = road.kind === 'footpath' || road.kind === 'steps' ? 0.3 : 0.13;   // leave no sharp kink (limit the change of height per metre; a footbridge may be steeper)
      for (let k = 1; k < pts.length; k++) ys[k] = Math.max(ys[k], ys[k - 1] - slope * (pts[k][4] - pts[k - 1][4]));
      for (let k = pts.length - 2; k >= 0; k--) ys[k] = Math.max(ys[k], ys[k + 1] - slope * (pts[k + 1][4] - pts[k][4]));
      const points = pts.map((p, k) => [p[0], p[1], ys[k]]);
      const width = road.width + road.sidewalk * 2;
      bridges.push({ points, width, kind: road.kind, road: roadIndex });
      strokeDeck(points, width, bridges.length);
    }
  }
  // Decks over the railway and over roads. A footway the map marks as a bridge (a pedestrian deck, a footbridge, the stairs up to one) that passes over
  // a track or a carriageway is built above the ground: the pieces that touch one another form one deck at one level, high enough to clear what is
  // beneath; a piece comes down to the ground only at an end where nothing else joins it, and a flight of steps runs straight between its two ends.
  // (Bridges over water are made above; a marked bridge that crosses nothing stays on the ground as before.)
  { const WALK = ['footpath', 'steps', 'promenade'], pieces = [];
    const rails = scene.roads.filter(r => r.kind === 'rail' && !r.tram && !r.elevated), drives = scene.roads.filter(r => ['lane', 'street', 'arterial'].includes(r.kind) && !r.bridge);
    const distTo = (pts, x, z) => { let best = Infinity; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0, d = Math.hypot(x - ax - t * dx, z - az - t * dz); if (d < best) best = d; } return best; };
    // The way through a station. A station on the ground with three tracks or more is crossed on foot above the tracks (the passage of a station built
    // over its tracks); the map seldom draws it, being indoors. Where it draws no footway over the tracks near the station, one passage is added by
    // rule: straight across at the station, as wide as the station is big (2 m and 1.5 m for each track, 5 to 12 m), and at each end either into the
    // building that stands there or down to the ground — straight out, or turned along the tracks where a road or a building is in the way. It is
    // an ordinary deck from here on (drawn, walked on, railed, exported), marked rule: 'concourse'. A station where no end can be made gets none.
    { for (let i = scene.roads.length - 1; i >= 0; i--) if (scene.roads[i].rule === 'concourse') scene.roads.splice(i, 1);                      // (the town is being built again from the same map)
      const mapped = scene.roads.filter(r => r.bridge && WALK.includes(r.kind)), done = [], railNear = (x, z, d) => rails.some(r => distTo(r.points, x, z) < d);
      for (const poi of scene.pois || []) { if (poi.class !== 'railway' || ['subway', 'subway_entrance', 'train_station_entrance'].includes(poi.subclass)) continue;
        let best = null; for (const r of rails) for (let i = 1; i < r.points.length; i++) { const [ax, az] = r.points[i - 1], [bx, bz] = r.points[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz; if (!l2) continue; const t = Math.max(0, Math.min(1, ((poi.x - ax) * dx + (poi.z - az) * dz) / l2)), x = ax + t * dx, z = az + t * dz, d = Math.hypot(poi.x - x, poi.z - z); if (!best || d < best.d) best = { d, x, z, hx: dx / Math.sqrt(l2), hz: dz / Math.sqrt(l2) }; }
        if (!best || best.d > 70 || done.some(q => Math.hypot(q[0] - best.x, q[1] - best.z) < 110)) continue; done.push([best.x, best.z]);
        const { x: px, z: pz, hx, hz } = best, nx = -hz, nz = hx;
        const edge = sgn => { let last = 0; for (let d = 0; d < 120 && d - last <= 14; d += 0.5) if (railNear(px + nx * sgn * d, pz + nz * sgn * d, 2.2)) last = d; return last + 2.6; }, ea = edge(1), eb = edge(-1);
        const off = q => (q[0] - px) * nx + (q[1] - pz) * nz, near = q => Math.abs((q[0] - px) * hx + (q[1] - pz) * hz) < 90;
        const tracksCrossed = rails.filter(r => { for (let d = -eb; d <= ea; d += 0.5) if (distTo(r.points, px + nx * d, pz + nz * d) < 0.6) return true; return false; }).length;
        const width = Math.max(5, Math.min(12, 2 + 1.5 * tracksCrossed)), across = mapped.filter(r => r.points.some(q => near(q) && off(q) > ea - 1.5) && r.points.some(q => near(q) && off(q) < -(eb - 1.5)));
        // The map draws a way right over the tracks here already: that is the station's passage. The map gives it a path's width; where the station
        // has three tracks or more, the widest of them is given the width of the station (kept: stationPassage.mapWidth).
        if (across.length) { if (tracksCrossed >= 3) { const main = across.reduce((p, q) => (q.stationPassage?.mapWidth ?? q.width) > (p.stationPassage?.mapWidth ?? p.width) ? q : p); main.stationPassage = { mapWidth: main.stationPassage?.mapWidth ?? main.width }; main.width = Math.max(main.stationPassage.mapWidth, width); } continue; }
        if (tracksCrossed < 3 || ea + eb > 130) continue;                                                                             // (a yard wider than that is not crossed by one passage)
        const rise = 6.6, run = rise / 0.55 + 2;
        const clear = (x, z) => { if (Math.max(Math.abs(x), Math.abs(z)) > half - 3) return false; const v = grid.at(x, z); return v !== C.BUILDING && v !== C.WATER && v !== C.RAIL && !(v >= C.LANE && v <= C.ARTERIAL) && !railNear(x, z, 3.2); };
        const end = sgn => { const e = sgn > 0 ? ea : eb, ex = px + nx * sgn * e, ez = pz + nz * sgn * e;
          for (let d = 0; d <= 10; d += 0.5) if (grid.at(ex + nx * sgn * d, ez + nz * sgn * d) === C.BUILDING) return [[ex + nx * sgn * Math.max(0, d - 0.6), ez + nz * sgn * Math.max(0, d - 0.6)]];   // into the building that stands there
          const tries = [[nx * sgn, nz * sgn, 0], [hx, hz, width / 2 + 1.2], [-hx, -hz, width / 2 + 1.2]];
          for (const [ux, uz, lead] of tries) { const bx = ex + nx * sgn * lead, bz = ez + nz * sgn * lead; let ok = true; for (let d = lead ? 0 : 1; d <= run + 1 && ok; d += 0.5) for (const o of [-1.4, 0, 1.4]) if (!clear(bx + ux * d - uz * o, bz + uz * d + ux * o)) { ok = false; break; }
            if (ok) return lead ? [[bx, bz], [bx + ux * run, bz + uz * run]] : [[bx + ux * run, bz + uz * run]]; }
          return null; };
        const A = end(1), B = end(-1); if (!A || !B) continue;
        scene.roads.push({ kind: 'footpath', bridge: true, rule: 'concourse', width, sidewalk: 0, points: [...B.slice().reverse(), [px, pz], ...A], station: [px, pz] }); } }
    scene.roads.forEach((road, roadIndex) => { if (!road.bridge || !WALK.includes(road.kind) || spansOf.has(roadIndex)) return; const L = polylineLength(road.points); if (L < 2) return;
      const sm = walkPolyline(road.points, 1); const end = road.points.at(-1); if (!sm.length || Math.hypot(sm.at(-1)[0] - end[0], sm.at(-1)[1] - end[1]) > 0.05) sm.push([end[0], end[1], sm.at(-1)?.[2] ?? 1, sm.at(-1)?.[3] ?? 0, L]);
      if (sm.some(q => Math.abs(q[0]) >= half - 1 || Math.abs(q[1]) >= half - 1)) return;                                   // one that runs off the edge of the town is left alone
      const overRail = sm.some(q => rails.some(r => distTo(r.points, q[0], q[1]) < 1.6)), overRoad = sm.some(q => q[4] > 3 && q[4] < L - 3 && drives.some(r => distTo(r.points, q[0], q[1]) < r.width / 2 - 0.5));
      pieces.push({ road, roadIndex, sm, L, overRail, overRoad, group: pieces.length }); });
    // A projected intersection is not a landing between different bridge levels.
    const touches = (a, b) => (a.road.bridgeLayer||1)===(b.road.bridgeLayer||1) && [a.sm[0], a.sm.at(-1)].some(e => b.sm.some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < 1.8));
    const find = p => { while (p.group !== pieces[p.group].group) p = pieces[p.group]; return p.group; };
    for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) if (touches(pieces[i], pieces[j]) || touches(pieces[j], pieces[i])) { const a = find(pieces[i]), b = find(pieces[j]); if (a !== b) pieces[b].group = a; }
    const groups = new Map(); for (const p of pieces) { const g = find(p); (groups.get(g) || groups.set(g, []).get(g)).push(p); }
    for (const list of groups.values()) { const flat = list.filter(p => p.road.kind !== 'steps'); if (!flat.length || !list.some(p => p.overRail || p.overRoad)) continue;
      let level = -Infinity; for (const p of flat) for (const q of p.sm) { const h = heightAt(q[0], q[1]); level = Math.max(level, h + 3.6); if (rails.some(r => distTo(r.points, q[0], q[1]) < 3)) level = Math.max(level, h + 6.6); else if (drives.some(r => distTo(r.points, q[0], q[1]) < r.width / 2)) level = Math.max(level, h + 5.2); }
      // Layer specifies order, not a surveyed height. Reserve pedestrian clearance.
      level += Math.min(4, (flat[0].road.bridgeLayer||1)-1) * 3.2;
      // One short piece on its own, with no steps mapped at either end and no building to enter, cannot be a footbridge: there is no room to climb to
      // the deck and come down again (it would stand as a tent over the road). It is the footway of a road bridge, or a crossing drawn as a bridge:
      // it stays on the ground.
      if (list.length === 1 && !list[0].road.rule) { const p = list[0], e = [p.sm[0], p.sm.at(-1)], loose = e.every((q, k) => { const n = k ? p.sm.at(-2) : p.sm[1], L = Math.hypot(q[0] - n[0], q[1] - n[1]) || 1; for (let d = 0; d <= 1.5; d += 0.5) if (grid.at(q[0] + (q[0] - n[0]) / L * d, q[1] + (q[1] - n[1]) / L * d) === C.BUILDING) return false; return true; });
        if (loose && p.L < e.reduce((t, q) => t + Math.max(4, (level - heightAt(q[0], q[1])) / 0.55), 0) + 6) continue; }
      for (const p of list) { const joined = [p.sm[0], p.sm.at(-1)].map(e => list.some(o => o !== p && o.sm.some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < 1.8)));
        // A level piece whose loose end stops at a building goes into that building at deck level (a door on the deck), it does not come down to the
        // ground in front of the wall: the end stays level and is carried just inside, where the way in is drawn.
        if (p.road.kind !== 'steps') for (const k of [0, 1]) { if (joined[k]) continue; const e = k ? p.sm.at(-1) : p.sm[0], n = k ? p.sm.at(-2) : p.sm[1]; if (!n) continue; const L = Math.hypot(e[0] - n[0], e[1] - n[1]) || 1, ux = (e[0] - n[0]) / L, uz = (e[1] - n[1]) / L;
          let hit = -1; for (let d = 0; d <= 1.5; d += 0.5) if (grid.at(e[0] + ux * d, e[1] + uz * d) === C.BUILDING) { hit = d; break; }
          if (hit < 0) continue; joined[k] = true; if (hit > 0) { const q = [e[0] + ux * (hit + 0.8), e[1] + uz * (hit + 0.8), ux, uz, k ? e[4] + hit + 0.8 : 0]; if (k) { p.sm.push(q); p.L += hit + 0.8; } else { for (const o of p.sm) o[4] += hit + 0.8; p.sm.unshift(q); p.L += hit + 0.8; } } }
        const ends = [p.sm[0], p.sm.at(-1)].map((e, k) => joined[k] ? level : heightAt(e[0], e[1]));
        if (p.road.kind === 'steps' && !joined[0] && !joined[1]) continue;                                                   // steps that reach no deck stay on the ground
        const ys = p.sm.map(q => { if (p.road.kind === 'steps') return ends[0] + (ends[1] - ends[0]) * q[4] / p.L;
          let y = level; for (const k of [0, 1]) { if (joined[k]) continue; const d = k ? p.L - q[4] : q[4], run = Math.min(p.L * (joined[1 - k] ? 0.9 : 0.45), Math.max(4, (level - ends[k]) / 0.55)); if (d < run) y = Math.min(y, ends[k] + (level - ends[k]) * d / run); } return y; });
        const points = p.sm.map((q, k) => [q[0], q[1], ys[k]]).filter((q, k, all) => k === 0 || k === all.length - 1 || k % 3 === 0 || Math.abs(ys[k + 1] - 2 * ys[k] + ys[k - 1]) > 0.02), width = Math.max(2, p.road.width);   /* a point every 3 m, and wherever the slope changes */
        bridges.push({ points, width, kind: p.road.kind, road: p.roadIndex, deck: true, join: joined, level }); strokeDeck(points, width, bridges.length); } } }
  // Around the railway (under viaducts too): the zone where no trees or poles are placed
  const railZone = new Grid(size, cell, Uint8Array);
  for (const r of scene.roads) if (r.kind === 'rail') strokeLine(railZone, r.points, r.tram ? 3.4 : 6.6, 1);
  for (const v of scene.viaducts || []) strokeLine(railZone, v.points, 8.4, 1);
  const viaductZone = new Grid(size, cell, Uint8Array); for (const v of scene.viaducts || []) strokeLine(viaductZone, v.points, 12.5, 1);   // the ground under a viaduct and a little to each side: paved, nothing grows there
  const decks = bridges.slice();                                        // walkable platforms (waterside terraces and so on) can be added after the bridges
  const addPlatform = (points, width, kind = 'terrace') => { if (points.length < 2) return; decks.push({ points, width, kind, added: true }); strokeDeck(points, width, decks.length); };
  const deckHeight = (id, x, z) => {
    const pts = decks[id - 1].points;
    let best = Infinity, y = pts[0][2];
    for (let i = 1; i < pts.length; i++) {
      const [ax, az, ay] = pts[i - 1], [bx, bz, by] = pts[i], dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
      const t = len2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
      const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
      if (d < best) { best = d; y = ay + (by - ay) * t; }
    }
    return y;
  };
  // Height underfoot. On a bridge (or entering at the same height) it is the deck; passing underneath it is the ground.
  // The deck height that can be stood on in that cell (NaN if none). Not when passing underneath (far below the deck).
  const deckFor = (i, x, z, y, h) => {
    let best = NaN;
    const a = deck.data[i], b = deck2.data[i];
    if(!a)return NaN;
    const middle=a===b?null:extraDecks.get(i);
    const count=a===b?1:2+(middle?.length||0);
    for(let j=0;j<count;j++){
      const id=j===0?a:j===1?b:middle[j-2];
      const dy = deckHeight(id, x, z);
      // Walk up a ramp in small steps without snapping to a higher walkway.
      if (y != null && y < dy - (decks[id-1].deck ? 0.65 : 1.6)) continue;
      if (Number.isNaN(best) || (y == null ? dy > best : Math.abs(dy - y) < Math.abs(best - y))) best = dy;
    }
    return best;
  };
  const groundAt = (x, z, y) => {
    const h = heightAt(x, z);
    if (Math.abs(x) >= half || Math.abs(z) >= half) return h;
    const dy = deckFor(grid.index(x, z), x, z, y, h);
    return Number.isNaN(dy) ? h : Math.max(h, dy);
  };

  // 5) Walkable places
  const masks = {};
  const maskFor = policy => {
    if (masks[policy]) return masks[policy];
    const ok = walkTable(policy), m = new Uint8Array(grid.data.length);
    for (let i = 0; i < m.length; i++) m[i] = ok(grid.data[i]) ? 1 : 0;
    if (policy !== 'free') {                                             // widened by 1 m so you do not snag on the road edge
      const N = grid.n, src = m.slice(), blocked = v => v === C.WATER || v === C.BUILDING;
      for (let r = 2; r < N - 2; r++) for (let c = 2; c < N - 2; c++) {
        const i = r * N + c;
        if (src[i] || blocked(grid.data[i])) continue;
        if (src[i - 2] || src[i + 2] || src[i - 2 * N] || src[i + 2 * N] || src[i - N - 1] || src[i - N + 1] || src[i + N - 1] || src[i + N + 1]) m[i] = 1;
      }
    }
    return (masks[policy] = m);
  };
  // Solid things (tree trunks, poles, fences, walls, bicycles and so on). Whoever places them (scatter.js etc.) registers them here, and the walkable test checks them.
  //  circle: a cylinder / segment: a wall along a line. height is measured from the feet; jump higher and you clear it (Infinity cannot be cleared).
  const solids = (() => {
    const cellSize = 2, items = [], cells = new Map(), key = (cx, cz) => cx * 4096 + cz, cc = v => Math.floor((v + half) / cellSize);
    const insert = (item, x0, z0, x1, z1) => { for (let cz = cc(z0); cz <= cc(z1); cz++) for (let cx = cc(x0); cx <= cc(x1); cx++) { const k = key(cx, cz); (cells.get(k) || cells.set(k, []).get(k)).push(item); } api.count++; item.id = items.length; items.push(item); };
    let tagNow = 'other';
    const api = {
      count: 0,
      // as(type): what the shapes added next are (a tree, a pole, a guard rail…). It stays until changed. For the export that simulations read.
      as(type) { tagNow = type || 'other'; return api; },
      get tag() { return tagNow; }, byId(id) { return items[id] || null; },   /* every solid keeps one number for good (the order it was put down in); the export and world.interventions use it */
      // Everything that blocks the way, as the shapes themselves (for a program outside: more exact than probing point by point). A circle is a
      // post, a trunk, a pole; a segment is a wall, a rail, a fence, with r the half thickness. `top` is the height (y) of its top: above it one is clear.
      list() { return items.filter(s => !s.off).map(s => s.ax === s.bx && s.az === s.bz ? { id: s.id, kind: 'circle', x: s.ax, z: s.az, r: s.r, top: s.top, type: s.type, base: s.base, ...(s.intervention ? { intervention: s.intervention } : {}) } : { id: s.id, kind: 'segment', ax: s.ax, az: s.az, bx: s.bx, bz: s.bz, r: s.r, top: s.top, type: s.type, base: s.base, ...(s.intervention ? { intervention: s.intervention } : {}) }); },
      circle(x, z, r, height = Infinity, base = heightAt(x, z)) { const item = { ax: x, az: z, bx: x, bz: z, r, top: base + height, type: tagNow, base }; insert(item, x - r, z - r, x + r, z + r); return item; },
      segment(ax, az, bx, bz, r, height = Infinity, base = Math.max(heightAt(ax, az), heightAt(bx, bz))) { const item = { ax, az, bx, bz, r, top: base + height, type: tagNow, base }; insert(item, Math.min(ax, bx) - r, Math.min(az, bz) - r, Math.max(ax, bx) + r, Math.max(az, bz) + r); return item; },   // set off to true on the returned item to let things through for a while (a crossing gate, for instance)
      hit(x, z, y, body = 0.3) {
        for (let cz = cc(z - body); cz <= cc(z + body); cz++) for (let cx = cc(x - body); cx <= cc(x + body); cx++) {
          const list = cells.get(key(cx, cz));
          if (!list) continue;
          for (const s of list) {
            if (s.off || (y != null && (y >= s.top - 0.12 || s.base - y > (s.type === 'bridge_rail' ? 1.0 : 1.9)/* (a deck's railing a metre or more above one's feet belongs to the deck overhead) */))) continue;                              // clear above it, or it is overhead (the railing of a deck one walks under)
            const dx = s.bx - s.ax, dz = s.bz - s.az, len2 = dx * dx + dz * dz, t = len2 ? Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / len2)) : 0;
            if (Math.hypot(x - s.ax - dx * t, z - s.az - dz * t) < s.r + body) return true;
          }
        }
        for (const m of api.movers) {                                    // moving things (trains)
          if (m.off) continue;
          const dx = m.bx - m.ax, dz = m.bz - m.az, len2 = dx * dx + dz * dz, t = len2 ? Math.max(0, Math.min(1, ((x - m.ax) * dx + (z - m.az) * dz) / len2)) : 0;
          if (Math.hypot(x - m.ax - dx * t, z - m.az - dz * t) < m.r + body) return true;
        }
        return false;
      },
      movers: [],
    };
    return api;
  })();
  const block = new Grid(size, cell);                                   // walls and hedges (written later by scatter.js). They can be jumped
  const canWalk = (x, z, y, policy = 'free') => {
    if (Math.abs(x) > half - 0.6 || Math.abs(z) > half - 0.6) return false;
    const i = grid.index(x, z), id = deck.data[i];
    if (block.data[i] && (y == null || y < heightAt(x, z) + 0.85)) return false;
    if ((solids.count || solids.movers.length) && solids.hit(x, z, y)) return false;
    if ((id || deck2.data[i]) && !Number.isNaN(deckFor(i, x, z, y, heightAt(x, z)))) return true;
    return maskFor(policy)[i] === 1;
  };
  // Is there room to move here? (most of the 0.7 m around is walkable and you can go 6 m in some direction)
  const roomy = (x, z, policy = 'free') => {
    if (!canWalk(x, z, null, policy) || grid.at(x, z) === C.BUILDING) return false;
    let around = 0, run = 0;
    for (let k = 0; k < 8; k++) {
      const dx = Math.cos(k * Math.PI / 4), dz = Math.sin(k * Math.PI / 4);
      if (canWalk(x + dx * 0.7, z + dz * 0.7, null, policy) && grid.at(x + dx * 0.7, z + dz * 0.7) !== C.BUILDING) around++;
      let d = 0.7; while (d <= 6 && canWalk(x + dx * d, z + dz * d, null, policy) && grid.at(x + dx * d, z + dz * d) !== C.BUILDING) d += 0.7;
      run = Math.max(run, d);
    }
    return around >= 6 && run > 6;
  };
  // The nearest place with room to move (used to rescue a stuck player and to re-place the player after a rebuild)
  const nearestFree = (x, z, policy = 'free', reach = 40) => {
    if (roomy(x, z, policy)) return [x, z];
    for (let radius = 0.8; radius < reach; radius += 0.8) {
      const count = Math.ceil(Math.PI * radius * 2 / 0.8);
      for (let k = 0; k < count; k++) { const a = k / count * 2 * Math.PI, px = x + radius * Math.cos(a), pz = z + radius * Math.sin(a); if (Math.abs(px) < half - 1 && Math.abs(pz) < half - 1 && roomy(px, pz, policy)) return [px, pz]; }
    }
    return null;
  };
  const spawn = (policy = 'free') => {
    // Look for a nearby walkable approach before searching the whole square
    // for a carriageway. Otherwise a castle or park can start 200 m away.
    const limit=Math.min(96,half-2);
    let best=null,cost=Infinity;
    for(let r=0;r<=limit && r<=cost;r+=1.5){
      const count=Math.max(1,Math.ceil(Math.PI*r*1.55));
      for(let k=0;k<count;k++){
        const angle=k*2*Math.PI/count,x=r*Math.cos(angle),z=r*Math.sin(angle);
        const idx=grid.index(x,z),kind=grid.data[idx];
        const path=kind===C.PROMENADE||kind===C.SIDEWALK||kind===C.PLAZA||kind===C.FOOTPATH;
        if(!path)continue;
        if(deck.data[idx]||deck2.data[idx]||railZone.data[idx]||wet.data[idx]||!canWalk(x,z,null,policy))continue;
        const bias=kind===C.PLAZA?0:kind===C.PROMENADE?6:18;
        if(r+bias>=cost)continue;
        const grade=Math.hypot(heightAt(x+1,z)-heightAt(x-1,z),heightAt(x,z+1)-heightAt(x,z-1))*.5;
        // A break in a guardrail is walkable but makes an awkward start.
        // Prefer the inside of the same pavement to the kerb or rail edge.
        let margin=0;
        if(kind===C.SIDEWALK){
          for(let j=0;j<8;j++){
            const angle=j*Math.PI/4;
            const u=x+.87*Math.cos(angle),v=z+.87*Math.sin(angle);
            if(grid.at(u,v)!==C.SIDEWALK || solids.hit(u,v,null,.17))margin+=1.27;
          }
        }
        // The centre line of a mapped path can run along a shop window.
        // Penalise wall-adjacent points without excluding narrow alleys.
        // Leave an unobstructed start unchanged, including its tie order.
        if (r+bias+margin>=cost) continue;
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4, u=x+1.32*Math.cos(a), v=z+1.32*Math.sin(a);
          if(grid.at(u,v)===C.BUILDING || railZone.at(u,v) || wet.at(u,v))margin+=3.6;
        }
        const score=r+bias+Math.min(22,grade*36)+(solids.hit(x,z,null,1.38)?4:0)+margin;
        if(score<cost && roomy(x,z,policy)){cost=score;best=[x,z];}
      }
    }
    if(best)return best;
    // Free exploration permits crossing a street, but it is not an arrival point.
    const safeSpawn=(x,z)=>{
      const i=grid.index(x,z), k=grid.data[i];
      return !railZone.data[i] && !wet.data[i] && !deck.data[i] && !deck2.data[i] &&
        (k===C.LOT || k===C.GRASS || k===C.SAND || k===C.PLAY || k===C.PLAZA ||
         k===C.FOOTPATH || k===C.SIDEWALK || k===C.PROMENADE);
    };
    for (const test of [(x,z)=>roomy(x,z,policy), ()=>true]) {
      for (let radius = 0; radius < half - 2; radius += 2) {
        const count = Math.max(1, Math.ceil(Math.PI * radius));
        for (let k = 0; k < count; k++) {
          const a = k / count * 2 * Math.PI, x = radius * Math.cos(a), z = radius * Math.sin(a);
          if (safeSpawn(x,z) && test(x, z) && canWalk(x, z, null, policy)) return [x, z];
        }
      }
    }
    return null;
  };

  const waterAt = (x, z) => sample(sheet, x, z);                        // water level around here (NaN if there is no water)
  return { size, half, cell, grid, apron, wet, formalPools:basins, deck, deck2, decks, block, solids, bridges, deckHeight, waterAt, roomy, nearestFree, addPlatform,
    terrain: { n, step, heights, original: orig, waterLevel, sheet, wetV, ...(ocean?{ocean}:{}) },
    heightAt, originalAt, groundAt, canWalk, spawn, classAt: (x, z) => grid.at(x, z), cell, grid, stepOfHeights: step, railAt: (x, z) => railZone.at(x, z) === 1, underViaduct: (x, z) => viaductZone.at(x, z) === 1 };
}
