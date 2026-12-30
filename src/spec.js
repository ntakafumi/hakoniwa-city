import {fitTracksideRoads} from './rail-clearance.js';
import { parkContext, parkFootprints } from './park-context.js';
import { normaliseCenter } from './coordinates.js';
import {tidalPaths,oceanFords} from './coast.js';
import {hallUse,japaneseSite} from './precinct-use.js';
import { countryCode } from './local-details.js';
import { prepareRegion } from './regional.js';
import { matchBuildings } from './mapped-buildings.js';
import { estimateNeighborhoodHeights } from './neighbor-height.js';
import { observedRoadWidths } from './road-width-evidence.js';
// Makes a "scene spec v2" from raw map data and a preset.
// The scene spec is the town's blueprint as JSON. Every decision is written out in it, so a person or an AI can edit it by hand.
// Depends on neither the DOM nor three.js.
import { shopName } from './shop-signs.js';
import { mappedTrade } from './trades.js';
import { listLandmarks, placeOf } from './landmarks.js';
import { polygonArea, centroid, orientedBox, pointInPolygon, distToPolyline, distToSegment, hash2, walkPolyline, polylineLength, Grid, fillPolygon } from './geo.js';

export const SCENE_FORMAT = 'hakoniwa-scene-v2';

// Relative layer is not an absolute depth: positive-layer tunnels can be
// roofed elevated passages. Keep them occluded, rather than painting a fake
// rail on the street or classifying them as underground.
export function railVisibility(r) {
  const layer=Number(r.layer)||0, loc=r.location||'';
  const tunnel=r.brunnel==='tunnel'||[true,'yes','true','building_passage'].includes(r.tunnel);
  if(loc==='underground')return 'underground';
  if(tunnel)return layer>0||loc==='overground'||loc==='surface'?'covered':'underground';
  if(layer<0)return 'lower-unverified';
  if(r.brunnel==='bridge'||layer>0||loc==='elevated'||loc==='overhead')return 'elevated';
  if(r.subclass==='subway'&&!['surface','overground','outdoor','ground'].includes(loc))return 'unverified';
  return 'ground';
}
// --- Roads -------------------------------------------------------------------
function buildRoads(raw, preset, tidal) {
  const busWays=(raw.osm?.ways||[]).filter(w=>w.busOnly&&!w.layer&&!w.bridge&&w.points?.length>=2);
  // A great bridge that a landmark builds (a suspension bridge, high over the water) takes the roads and railway the map draws along it: left in,
  // they would be laid at the water's level under it.
  const spans = listLandmarks().filter(m => m.kind === 'suspension-bridge' && m.towers).map(m => { const a = placeOf(raw, ...m.towers[0]), b = placeOf(raw, ...m.towers[1]); return a && b && Math.max(Math.abs(a[0]), Math.abs(a[1]), Math.abs(b[0]), Math.abs(b[1])) < raw.size / 2 ? { a, b } : null; }).filter(Boolean);
  const onSpan = p => spans.some(({ a, b }) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.abs((p[0] - a[0]) * -(b[1] - a[1]) / L + (p[1] - a[1]) * (b[0] - a[0]) / L) < 45; });
  const roads = [];
  for (const r of [...raw.roads, ...(raw.rails || [])]) {
    if(tidal.has(r))continue; // Preserve the original path in scene.transport, not a permanent bridge.
    if (spans.length && (r.layer || 0) >= 2 && r.brunnel === 'bridge' && r.points.every(onSpan)) continue;            // railways from the map are in raw.rails (the line below drops underground stretches)
    if (r.subclass === 'funicular') continue;                       // an inclined lift or cable car is not a railway line: it was laid as one, with a three-car train on it
    if (r.brunnel === 'tunnel' || r.subclass === 'corridor' || r.subclass === 'platform') continue;
    if (r.points.length < 2) continue;
    if (r.layer < 0) continue;                                      // below the ground without being marked a tunnel: station concourses, underground walkways and car parks (they used to be laid out on the surface: 40 km of "roads" around Tokyo Station)
    const kind = preset.roadClass[r.class + '/' + r.subclass] || preset.roadClass[r.class];
    if (!kind) continue;
    // Unmarked subway segments lack evidence of being visible above ground.
    if(kind==='rail'&&!['ground','elevated'].includes(railVisibility(r)))continue;
    if (r.layer > 0 && r.brunnel !== 'bridge' && (kind === 'footpath' || kind === 'steps' || kind === 'promenade')) continue;   // a walkway on an upper level (a deck, a floor inside a building) is not on the ground either
    let style = preset.roads[kind], width = style.width;
    if (kind === 'alley' && (r.service === 'parking_aisle' || r.service === 'driveway')) width = Math.min(width, 2.8);
    // Match the whole local segment, never a crossing road. Vector tiles
    // may reverse the point order or clip a way at a tile boundary.
    const bay=(r.class==='service'||r.class==='minor')&&r.brunnel!=='bridge'&&
      busWays.find(w=>r.points.every(([x,z])=>distToPolyline(x,z,w.points)<1.25));
    let busDirection=0;
    if(bay){
      width=Math.max(width,4.8);
      const [x,z]=r.points[0],[u,v]=r.points.at(-1);
      const [a,b]=bay.points[0],[c,d]=bay.points.at(-1);
      const dot=(u-x)*(c-a)+(v-z)*(d-b);
      if(bay.oneway&&dot)busDirection=Math.sign(dot)*bay.oneway;
    }
    const measured=['arterial','street','lane','alley'].includes(kind) &&
      typeof r.width==='number' && r.width>=1.6 && r.width<=40;
    if(measured)width=r.width;
    roads.push({ points: r.points, kind, width, ...(r.brunnel==="bridge" && Number(r.layer)>0?{bridgeLayer:Number(r.layer)}:{}), ...(measured?{widthSource:'map'}:{}),
      ...(Number.isInteger(r.lanes)&&r.lanes>0&&r.lanes<=10?{laneCount:r.lanes}:{}), ...(r.surface?{surface:r.surface}:{}),
      ...(r.subclass && kind==='footpath'?{pathClass:r.subclass}:{}), ...(bay?{busOnly:true,busDirection}:{}), sidewalk: style.sidewalk, bridge: r.brunnel === 'bridge'||(kind==='rail'&&railVisibility(r)==='elevated'), ...(kind==='rail'?{railLayer:Number(r.layer)||(railVisibility(r)==='elevated'&&r.brunnel!=='bridge'?1:0),railSubclass:r.subclass||'',railService:r.service||''}:{}), oneway: Boolean(r.oneway), ...(r.subclass === 'tram' ? { tram: true } : {}) });   // a tramway runs in the street: rails set flush in the road, no ballast, no crossing gates
  }
  return roads;
}

// Tidies the railways. Map railways come in short pieces (cut at tile edges and elsewhere), so pieces that meet end to end are joined into one line (a train can run the whole way).
// Long stretches marked as bridges are split off as viaducts. Nothing is painted under a viaduct and roads pass below. Short bridges stay river bridges as before.
function arrangeRails(all) {
  const rails = all.filter(r => r.kind === 'rail').map(r => ({ ...r, points: r.points.slice() })), rest = all.filter(r => r.kind !== 'rail');
  const heading = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  for (let again = true; again;) {
    again = false;
    search: for (let i = 0; i < rails.length; i++) for (let j = 0; j < rails.length; j++) {
      if (i === j || rails[i].bridge !== rails[j].bridge || rails[i].railLayer!==rails[j].railLayer || rails[i].railService!==rails[j].railService || rails[i].railSubclass!==rails[j].railSubclass || Boolean(rails[i].tram)!==Boolean(rails[j].tram)) continue;
      const a = rails[i].points, b = rails[j].points, end = a[a.length - 1];
      if (Math.hypot(end[0] - b[0][0], end[1] - b[0][1]) > 0.8) continue;
      const u = heading(a[a.length - 2], end), v = heading(b[0], b[1]);
      if (u[0] * v[0] + u[1] * v[1] < 0.6) continue;                     // pieces that meet at a sharp bend are different lines
      rails[i].points = [...a, ...b.slice(1)]; rails.splice(j, 1); again = true; break search;
    }
  }
  const ground = [], viaducts = [];
  for (const r of rails) {
    if (r.bridge && (r.railLayer>0 || r.railSubclass==='subway' || polylineLength(r.points) >= 80)) viaducts.push({...r});
    else ground.push(r);
  }
  return { roads: [...rest, ...ground], viaducts };
}

// Removes buildings on or over the track. On the map, platform canopies and station buildings that span the track are "buildings" too,
// and built as they are the train would run through them. Platforms are made on the railway side (rails.js).
function clearTracks(buildings, roads, viaducts, halls = []) {
  const samples = [];
  for (const r of roads) if (r.kind === 'rail') for (const p of walkPolyline(r.points, 1.5)) samples.push([p[0], p[1], 2.6]);
  for (const v of viaducts) for (const p of walkPolyline(v.points, 1.5)) samples.push([p[0], p[1], 2.0]);
  if (!samples.length) return buildings;
  return buildings.filter(b => {
    const ring = b.rings[0];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (const [x, z, r] of samples) {
      if (x < x0 - r || x > x1 + r || z < z0 - r || z > z1 + r) continue;
      if (pointInPolygon(x, z, b.rings) || distToPolyline(x, z, ring) < r) {
        // A large building over the tracks is a station hall, a concourse or the roof over the platforms. It is not thrown away with the small
        // canopies (a great station was left as a bare yard with no station): it is kept apart, to be built as a hall standing on columns
        // with the trains running under it (buildings.js).
        let area = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }
        if (Math.abs(area) / 2 >= 300) halls.push({ rings: b.rings, height: b.height > 0 ? b.height : null, seed: b.seed || 0 });
        return false; }
    }
    return true;
  });
}

// --- Water ---------------------------------------------------------------------
function buildWater(raw, preset, roads = []) {
  const water = raw.water.filter(w => w.brunnel !== 'tunnel').map(w => ({ rings: w.rings, kind: w.class || 'river' }));
  const streams = [];
  for (const w of raw.waterways) {
    if (w.brunnel === 'tunnel' || w.points.length < 2) continue;
    const width = preset.water.streamWidth[w.class];
    if (!width) continue;
    // a line (a river centreline) that lies almost wholly inside a water area gives way to the area
    const samples = walkPolyline(w.points, 6);
    const inside = samples.filter(([x, z]) => water.some(p => pointInPolygon(x, z, p.rings))).length;
    if (samples.length && inside / samples.length > 0.5) continue;
    // The map gives only the centre line, so the width is a guess per class, and a guess can be far too wide: a town canal drawn as a "river" would
    // swallow the street beside it and lap at the house walls. Two things on the map say how wide it really is: the bridges over it (a bridge is a
    // little longer than the water is wide) and the houses along it (the water does not run through them).
    let fit = width;
    const cross = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
    const spans = roads.filter(r => r.bridge && r.kind !== 'rail' && r.points.some((p, i) => i && w.points.some((q, j) => j && cross(r.points[i - 1], p, w.points[j - 1], q)))).map(r => polylineLength(r.points));
    if (spans.length) fit = Math.min(fit, Math.max(1.5, Math.min(...spans) - 1));
    const gaps = [];
    for (const [x, z] of walkPolyline(w.points, 4)) { let d = 30; for (const b of raw.buildings) for (const ring of b.rings) { if (Math.abs(ring[0][0] - x) > 60 || Math.abs(ring[0][1] - z) > 60) continue; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; d = Math.min(d, distToSegment(x, z, p[0], p[1], q[0], q[1])); } } gaps.push(d); }
    if (gaps.length) { gaps.sort((p, q) => p - q); fit = Math.min(fit, Math.max(2.4, width * 0.6, gaps[Math.floor(gaps.length * 0.2)] * 2 - 0.6)); }
    streams.push({ points: w.points, width: Math.round(fit * 10) / 10, kind: w.class });
  }
  return { water, streams };
}

// --- Ground kinds and zoning -----------------------------------------------------
function buildAreas(raw, preset) {
  const areas = [], zones = [];
  for (const a of raw.areas) {
    const kind = preset.areaClass[a.class];
    if (kind) areas.push({ rings: a.rings, kind });
    const zone = preset.zoneClass[a.class];
    if (zone) zones.push({ rings: a.rings, kind: zone });
  }
  return { areas, zones };
}

// --- Deciding the building kind ---------------------------------------------------------
function matches(when, f) {
  if (!when) return true;
  if (when.poi && !f.poi.has(when.poi)) return false;
  if (when.poiSubclass && !f.poiSubclass.has(when.poiSubclass)) return false;
  if (when.zone && f.zone !== when.zone) return false;
  if (when.road && !(when.road.includes(f.road) && f.roadDist <= (when.maxRoadDist ?? 20))) return false;
  if (when.minHeight != null && !(f.height != null && f.height >= when.minHeight)) return false;
  if (when.maxHeight != null && !(f.height == null || f.height <= when.maxHeight)) return false;
  if (when.minArea != null && f.area < when.minArea) return false;
  if (when.maxArea != null && f.area > when.maxArea) return false;
  if (when.maxWidth != null && f.width > when.maxWidth) return false;
  if (when.minAspect != null && f.aspect < when.minAspect) return false;
  return true;
}

function buildBuildings(raw, preset, roads, zones) {
  const domestic=japaneseSite(raw);
  const groupOf = {};
  for (const [group, classes] of Object.entries(preset.poiGroups)) for (const c of classes) groupOf[c] = group;
  // put the roads in a coarse grid so only nearby ones are checked
  const cell = 40, bucket = new Map();
  roads.forEach((road, index) => {
    for (const [x, z] of walkPolyline(road.points, 10).concat([[...road.points.at(-1)]])) {
      const key = Math.floor(x / cell) + ',' + Math.floor(z / cell);
      (bucket.get(key) || bucket.set(key, new Set()).get(key)).add(index);
    }
  });
  const order = Object.fromEntries(Object.entries(preset.roads).map(([k, v]) => [k, v.order]));
  const records = new Map((raw.osm?.buildingDetails || []).map(r=>[r.id,r]));
  for (const record of raw.localBuildingDetails || []) records.set(record.id,record);
  const matched = matchBuildings(raw.buildings,[...records.values()]);
  const buildings = raw.buildings.map(b => {
    const mapped = matched.get(b);
    if (mapped?.height && b.heightSource!=='plateau') b = {...b,height:mapped.height,heightSource:'osm'};
    const ring = b.rings[0], [cx, cz] = centroid(ring), box = orientedBox(ring), area = polygonArea(b.rings);
    // the nearby road of the highest rank is the road the building faces
    let road = '', roadDist = Infinity, front = null;
    const gx = Math.floor(cx / cell), gz = Math.floor(cz / cell), near = new Set();
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const i of bucket.get((gx + dx) + ',' + (gz + dz)) || []) near.add(i);
    const reach = Math.max(6, box.short / 2 + 6);
    for (const i of near) {
      const r = roads[i];
      if (r.kind === 'rail') continue;                                    // a railway is never a building's front road
      let d = Infinity;
      for (const [x, z] of ring) d = Math.min(d, distToPolyline(x, z, r.points));
      d -= r.width / 2;
      if (d > 30) continue;
      d = Math.max(0, d);
      const close = d <= reach, wasClose = roadDist <= reach;
      const better = !road || (close && !wasClose) || (close === wasClose && (close ? (order[r.kind] > order[road] || (order[r.kind] === order[road] && d < roadDist)) : d < roadDist));
      if (better) { road = r.kind; roadDist = d; front = i; }
    }
    const f = { area, height: b.height, width: box.short, aspect: box.short ? box.long / box.short : 1, road, roadDist, poi: new Set(), poiSubclass: new Set(), zone: '' };
    for (const z of zones) if (pointInPolygon(cx, cz, z.rings)) { f.zone = z.kind; break; }
    return { b, f, cx, cz, box, front, mapped };
  });
  // tie each POI to its nearest building
  for (const poi of [...raw.pois, ...(raw.osm?.businesses || [])]) {
    const trade = [poi.subclass, poi.class].find(key => key && mappedTrade(key));
    const group = poi.subclass === 'artwork' ? null : trade ? 'shop' : groupOf[poi.class];        // a statue or a monument in the open is not a gallery, and makes no shop of the building beside it
    if (!group) continue;
    let best = null, bestD = 7, inside = 0;
    for (const item of buildings) {
      if (Math.abs(item.cx - poi.x) > item.box.long / 2 + 8 || Math.abs(item.cz - poi.z) > item.box.long / 2 + 8) continue;
      let d = Infinity;
      if (pointInPolygon(poi.x, poi.z, item.b.rings)) d = 0;
      else { const ring = item.b.rings[0]; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) d = Math.min(d, distToSegment(poi.x, poi.z, ring[j][0], ring[j][1], ring[i][0], ring[i][1])); }
      if (d === 0) inside++;
      if (d < bestD) { bestD = d; best = item; }
    }
    if (best && trade && bestD <= 3) {
      const score = (bestD === 0 ? 100 : 0) + (poi.ground ? 30 : 0) + (poi.source === 'osm' ? 10 : 0) - bestD;
      const matches = best.f.businesses ||= [];
      const name = inside === 1 && poi.x != null && poi.z != null ? shopName(poi.name) : '';
      matches.push({ trade, score, name, osmId:poi.osmId, source:poi.source === 'osm' ? 'osm' : 'tile', distance:bestD });
    }
    if (best) { best.f.poi.add(group); if (poi.subclass) best.f.poiSubclass.add(poi.subclass); }
  }
  // The grounds of a temple or shrine. The map marks the place of worship as one point, and only the building nearest it was taken for a temple:
  // the other halls in the grounds (abbot's quarters, kitchens, gates), whose height the map does not give, were guessed from their size to be
  // blocks of flats and stood six storeys high beside the Golden Pavilion. A building near that point that no street reaches, only paths, belongs
  // to the grounds, and is a hall of the temple or shrine too.
  // (The grounds of a great temple run far from that one point: from each hall taken in, the next ones within 70 m that only paths reach are
  // taken in too, so the grounds are followed from building to building.)
  { const onPath = item => !item.f.poi.size && !(item.b.height > 0) && !isPacked(item) && (!item.f.road || ['footpath', 'steps', 'promenade'].includes(item.f.road) || item.f.roadDist > 40);   // (40 m, not 22: a house in the second row behind a street is not in the grounds; in the sample town one shrine had turned 54 houses red)
    // (Halls stand apart in their grounds. A building packed in a row with others, three or more of them within 13 m of it, is a shop or a house
    // on a lane, however the map draws the lane: followed through the covered shopping streets south of Sensoji, which are footpaths on the map,
    // the temple had taken in 177 buildings and half of Asakusa stood under dark temple roofs.)
    const packed = new Map(); const isPacked = item => { if (!packed.has(item)) packed.set(item, buildings.filter(q => q !== item && Math.abs(q.cx - item.cx) < PACK && Math.hypot(q.cx - item.cx, q.cz - item.cz) < PACK).length >= 3); return packed.get(item); }, PACK = 13;
    for (const poi of raw.pois) { if (groupOf[poi.class] !== 'worship') continue;
      let front = buildings.filter(item => onPath(item) && Math.hypot(item.cx - poi.x, item.cz - poi.z) <= 140);
      for (let round = 0; front.length && round < 12; round++) { for (const item of front) { item.f.poi.add('worship'); if (poi.subclass) item.f.poiSubclass.add(poi.subclass); }
        const next = buildings.filter(item => onPath(item) && front.some(q => Math.hypot(item.cx - q.cx, item.cz - q.cz) <= 70)); front = next; } } }
  // A large building of unknown height that stands among the halls of the grounds (two or more of them within 90 m) is one of them as well, even
  // where a street runs past it: left to the guess by size it became an office block of seven storeys beside the pagoda.
  { const halls = buildings.filter(item => item.f.poi.has('worship'));
    // (the rule for buildings whose height the map gives applies only in the precinct of a temple this program knows as a landmark: applied
    // everywhere it turned the houses round every small shrine into red shrine buildings, a third of the sample town)
    const famous = listLandmarks().filter(m => ['temple-hall', 'pagoda', 'temple-gate', 'cliff-hall', 'great-buddha-hall'].includes(m.kind)).map(m => placeOf(raw, m.lat, m.lon)).filter(Boolean);
    // The grounds of a castle. Its outbuildings (storehouses, gatehouses, the well house) are old buildings of plaster and tile, not houses and not
    // the halls of the shrine that may stand in the same park: within 170 m of a point the map marks as a castle, a building whose height the map
    // does not give is built in the old manner (as a temple building is: timber, plaster, a tiled roof), never as a red shrine hall.
    { const keeps = (raw.pois || []).filter(q => q.class === 'castle'); if (keeps.length) for (const item of buildings) { if (item.b.height > 0) continue; if (!keeps.some(q => Math.hypot(item.cx - q.x, item.cz - q.z) <= 170)) continue;
        item.f.poi.add('worship'); item.f.poiSubclass.delete('shinto'); item.f.castleGround = true; } }
    // (A low building whose height the map does give is no different: the cloister beside Horyuji's pagoda, 4 m high on the map, was built as a
    // flat-roofed block with a water tank on top. Up to 9 m, right in among the halls, it is one of them.)
    for (const item of buildings) { if (item.f.poi.has('worship')) continue;
      if (item.b.height > 0) { if (item.b.height <= 9 && !item.f.poi.size && famous.some(q => Math.hypot(item.cx - q[0], item.cz - q[1]) <= 130) && halls.filter(q => Math.hypot(item.cx - q.cx, item.cz - q.cz) <= 55).length >= 2) { item.f.poi.add('worship'); for (const sub of halls.find(q => Math.hypot(item.cx - q.cx, item.cz - q.cz) <= 55).f.poiSubclass) item.f.poiSubclass.add(sub); } continue; }
      const round = halls.filter(q => Math.hypot(item.cx - q.cx, item.cz - q.cz) <= 90); if (round.length < 2) continue;
      item.f.precinct = true;                                               // a shop or house on the edge of the grounds stays low (two storeys at most)
      // a large one among the halls is a hall; so is a small one standing right in among them (a wash-house, a pavilion over the incense burner)
      if (!item.f.poi.size && (item.f.area >= 250 || round.filter(q => Math.hypot(item.cx - q.cx, item.cz - q.cz) <= 55).length >= 2)) { item.f.poi.add('worship'); for (const sub of round[0].f.poiSubclass) item.f.poiSubclass.add(sub); } } }
  for (const q of buildings) q.big = q.f.area > 420 || (q.b.height ?? 0) > 14;
  const urban = (x, z) => { let bigArea = 0, smallArea = 0; for (const q of buildings) { if (Math.abs(q.cx - x) > 75 || Math.abs(q.cz - z) > 75) continue; const d = Math.hypot(q.cx - x, q.cz - z); if (d < 0.5 || d > 75) continue; if (q.big) bigArea += q.f.area; else smallArea += q.f.area; } return bigArea > 1800 && bigArea > smallArea * 1.6; };
  // Only count mapped businesses, never our own guesses. Multiple POIs in one mall count once.
  const shops = buildings.filter(q => q.f.poi.has('shop'));
  const stations = [...(raw.osm?.nodes || []).filter(n => ['station', 'station_entrance'].includes(n.kind)),
    ...raw.pois.filter(p => ['railway_station', 'subway_entrance', 'train_station'].includes(p.class) ||
      (p.class === 'railway' && ['station', 'subway', 'halt'].includes(p.subclass)))];
  const attractions=parkContext(raw.osm,parkFootprints(raw));
  const commercialZones = zones.filter(z => z.kind === 'commercial');
  function shopContext(f, x, z, front) {
    if (f.precinct || f.poi.size || ['public', 'industrial'].includes(f.zone)) return '';
    if (f.zone === 'commercial' || commercialZones.some(a => pointInPolygon(x, z, a.rings))) return 'commercial-zone';
    if (front == null || f.roadDist > 8 || f.road === 'steps') return '';
    const atStation = stations.some(n => Math.hypot(n.x - x, n.z - z) <= 105);
    let nearby = 0, along = 0;
    for (const q of shops) {
      const d = Math.hypot(q.cx - x, q.cz - z);
      if (d > 48) continue;
      nearby++;
      if (q.front === front && q.f.roadDist <= 8 && d <= 35) along++;
    }
    if (atStation && (along || (nearby >= 2 && f.zone !== 'residential'))) return 'station-shops';
    if (along >= 2 || (nearby >= 4 && f.zone !== 'residential' && along)) return 'shopping-street';
    return '';
  }
  return buildings.map(({ b, f, cx, cz, front, mapped }) => {
    const rule = preset.classify.find(r => matches(r.when, f)) || { kind: 'house' };
    // A detached house with a pitched roof does not stand among office blocks. Where most of the built ground nearby belongs to large or tall
    // buildings, a small plot holds a small commercial building instead (a narrow shop or office with a flat roof).
    const hall=hallUse(mapped?.hallUse,domestic);
    const annex=domestic&&mapped?.precinctOffice?.basis==='office-name';
    const recorded=annex?'office':mapped?.kind||hall;
    const explicitKind = preset.kinds[recorded] && !(f.businesses?.length && ['house','townhouse'].includes(recorded)) ? recorded : null;
    let kind = explicitKind || rule.kind;
    // Do not turn churches or mosques into Japanese halls simply because
    // the vector tile records the point as a place of worship.
    if(!domestic&&preset.kinds.public&&['temple','shrine'].includes(kind))kind='public';
    if (!explicitKind && kind === 'shed' && mapped?.levels >= 3) {
      if (f.businesses?.length && preset.kinds.shop) kind='shop';
      else if (preset.kinds.office && ['commercial','retail'].includes(f.zone)) kind='office';
      else if (preset.kinds.apartment) kind='apartment';
    }
    let context = '';
    const inPark=attractions.contains(cx,cz);
    if (inPark && !explicitKind && !f.precinct && ['house','townhouse','apartment','office'].includes(kind)) {
      if(preset.kinds.public && f.area>120 && !f.businesses?.length) kind='public';
      else if(preset.kinds.shop) kind='shop';
      context='amusement-park';
    }
    if (!explicitKind && (kind === 'house' || kind === 'townhouse') && preset.kinds.shop && !f.precinct && !f.poi.size &&
        !['public', 'industrial'].includes(f.zone)) {
      context = shopContext(f, cx, cz, front);
      if (!context && urban(cx, cz)) context = 'urban-block';
      if (context) kind = f.area > 160 && preset.kinds.office ? 'office' : 'shop';
    }
    const spec = preset.kinds[kind], seed = hash2(cx, cz);
    const floor = spec.floor, ground = spec.ground ?? floor;
    let levels, height;
    if (b.height != null) {
      levels = Math.max(1, Math.round((b.height - ground) / floor) + 1);
      height = b.height;
    } else {
      // a building with no height on the map gets one from its kind's range of floors (wider buildings tend to be taller)
      const [lo, hi] = spec.levels, bias = Math.min(1, f.area / 900);
      const t = Math.min(0.999, ((seed % 1000) / 1000) * 0.65 + bias * 0.35);
      levels = lo + Math.floor(t * (hi - lo + 1));
      if (spec.vary) { const u = ((seed >>> 3) % 100) / 100; if (u < (spec.vary.lower || 0)) levels = Math.max(1, levels - 1); else if (u > 1 - (spec.vary.upper || 0)) levels += 1; }   // a few are a floor lower or higher than their neighbours
      if(inPark && !explicitKind && !b.cityLevels)levels=Math.min(levels,2);
      if (f.precinct && kind !== 'temple' && kind !== 'shrine') levels = Math.min(levels, 2);
      // The normal office range is inappropriate for a shamusho.
      // Recorded height and number of storeys still take precedence.
      if(annex)levels=f.area>330?2:1;
      height = Math.round((ground + (levels - 1) * floor) * 10) / 10;
    }
    if (b.cityLevels || mapped?.levels) {
      levels = b.cityLevels || mapped.levels;
      if (b.height == null) height = ground + (levels - 1)*floor;
    }
    const out = { rings: b.rings, kind, height, levels, seed, known: b.height != null };
    if(b.evidence && b.heightSource!=='osm')out.evidence=b.evidence;
    if(b.cityLevels)out.levelsSource=b.heightSource;
    if(b.height==null && (b.cityLevels||mapped?.levels))out.heightMethod='storeys';
    if(b.height==null && mapped?.roofOnly)out.heightMethod='shelter';
    if(b.heightSource) out.heightSource=b.heightSource;
    if(b.cityId && b.heightSource==='plateau') out.plateauId=b.cityId;
    if(b.cityRoof && !mapped?.style?.roofShape) {
      out.roofPlanes=b.cityRoof.planes;
      out.rings=[b.cityRoof.outline.slice(0,-1)];
    }
    if(b.roofSample && !mapped?.style?.roof) out.roofSample=b.roofSample;
    if (mapped) {
      out.osmWay = mapped.id;
      if(annex){
        out.precinctOffice=mapped.precinctOffice;
        if(!out.known&&!b.cityLevels&&!mapped.levels)out.heightMethod='precinct-office';
      }
      if(hall&&explicitKind===hall&&!mapped.kind){
        const {basis,faith,form}=mapped.hallUse;
        out.hallUse={basis,...(faith?{faith}:{}),...(form?{form}:{})};
      }
      out.mappedFields = [...(explicitKind ? ['kind'] : []), ...(mapped.height && b.heightSource==='osm' ? ['height'] : []),
        ...(mapped.levels && !b.cityLevels ? ['levels'] : []), ...Object.keys(mapped.style || {})];
      for(const field of ['builtYear','fabric'])if(mapped[field]){
        out[field]=mapped[field];out.mappedFields.push(field);
      }
      if (mapped.roofOnly) {
        out.roofOnly=true;
        out.mappedFields.push('roofOnly');
        if(!out.known) {out.height=4.25;out.levels=1;}
      }
      if (mapped.style) out.style = {...mapped.style};
    }
    if (f.businesses) {
      f.businesses.sort((a,b) => b.score - a.score || Number(!!b.name)-Number(!!a.name) || a.trade.localeCompare(b.trade));
      out.businesses = [...new Set(f.businesses.map(q => q.trade))];
      const match = f.businesses[0];
      // One name per frontage. A ground-floor record outranks unlevelled POIs.
      const candidates = f.businesses.filter(q => q.score === match.score && q.name);
      if (match.name && new Set(candidates.map(q=>q.name)).size === 1) {
        out.shopName = match.name;
        if (match.osmId) out.shopOsmId = match.osmId;
      }
      out.trade = match.trade;
      out.tradeSource = match.source;
      out.tradeDistance = Math.round(match.distance * 100) / 100;
    }
    if (context) out.inferredUse = context;
    if (inPark) out.inPark=true;
    if (b.minHeight > 0) out.minHeight = b.minHeight;                           // a part that starts above the ground (a tower's observation deck)
    if (front != null) out.road = front;
    const tags = [...f.poi];
    if (tags.length) out.tags = tags;
    return out;
  });
}

// --- Putting it together -----------------------------------------------------------------
// Fits road widths between the buildings on both sides. Map roads carry almost no width, and drawn at the standard width for their kind
// houses can appear to stick out into the road. The gap to the buildings is measured per road, and the sidewalk, then the carriageway, is narrowed.
function fitRoads(roads, buildings, size) {
  const built = new Grid(size, 0.5), half = size / 2 - 1;
  for (const b of buildings) fillPolygon(built, b.rings, 1);
  for (const road of roads) {
    if (road.bridge || road.kind === 'rail') continue;
    const want = road.width / 2 + (road.sidewalk || 0), gaps = [];
    for (const [x, z, dx, dz] of walkPolyline(road.points, 2, 1)) {
      if (Math.abs(x) > half || Math.abs(z) > half) continue;
      let gap = want + 0.5;
      for (const side of [-1, 1]) for (let d = 0.25; d < gap; d += 0.25) { const px = x - dz * side * d, pz = z + dx * side * d; if (Math.abs(px) < half && Math.abs(pz) < half && built.at(px, pz)) { gap = d; break; } }
      gaps.push(gap);
    }
    if (gaps.length < 2) continue;
    gaps.sort((a, b) => a - b);
    const room = gaps[Math.floor(gaps.length * 0.12)] - 0.25;            // towards the narrowest spot (ignoring a few outliers)
    if (room >= want) continue;
    if (road.sidewalk) { const left = room - road.width / 2; road.sidewalk = left >= 1 ? Math.round(left * 10) / 10 : 0; }
    if (road.widthSource!=='map' && room < road.width / 2) road.width = Math.max(1.6, Math.round(room * 20) / 10);
  }
}

// Tidies the roads as the map gives them.
// 1) A bridge often comes as two or three short pieces end to end. Built one by one they become a row of little humped bridges, each with its own end posts,
//    so pieces that meet end to end and carry on in the same direction are joined into one bridge.
// 2) Many maps draw the pavements of a big road as separate footpaths beside it. Our roads already have their pavements, so a footpath that keeps to the
//    pavement of a wider road all the way is that pavement drawn twice (on a bridge it would even become a second bridge inside the first): it is left out.
function tidyRoads(all) {
  const roads = all.map(r => ({ ...r, points: r.points.slice() }));
  const heading = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= 0.8;
  for (let again = true; again;) {
    again = false;
    search: for (let i = 0; i < roads.length; i++) {
      if (!roads[i].bridge || roads[i].kind === 'rail') continue;
      for (let j = 0; j < roads.length; j++) {
        if (i === j || !roads[j].bridge || roads[j].kind !== roads[i].kind) continue;
        const a = roads[i].points, end = a[a.length - 1]; let b = roads[j].points;
        if (near(end, b[b.length - 1]) && !near(end, b[0])) b = b.slice().reverse();
        if (!near(end, b[0])) continue;
        const u = heading(a[a.length - 2], end), v = heading(b[0], b[1]);
        if (u[0] * v[0] + u[1] * v[1] < 0.6) continue;
        roads[i].points = [...a, ...b.slice(1)]; roads[i].oneway = roads[i].oneway && roads[j].oneway; roads.splice(j, 1); again = true; break search;
      }
    }
  }
  const wide = roads.filter(r => (r.sidewalk > 0 || r.bridge) && r.kind !== 'rail' && r.kind !== 'footpath' && r.kind !== 'steps');
  return roads.filter(f => {
    if (f.kind !== 'footpath' || polylineLength(f.points) < 6) return true;
    const samples = walkPolyline(f.points, 2);
    return !wide.some(r => { if (!r.sidewalk && !f.bridge) return false;                                   // beside a road with no pavement, only a footbridge hugging its bridge is a duplicate
      const lo = r.sidewalk ? r.width / 2 - 1.2 : 0, hi = r.width / 2 + (r.sidewalk || 0) + (r.sidewalk ? 1.6 : 2.2); let inside = 0;
      for (const q of samples) { const d = distToPolyline(q[0], q[1], r.points); if (d >= lo && d <= hi) inside++; }
      return inside >= samples.length * 0.85; });
  });
}

export function buildScene(raw, preset, options={}) {
  raw=normaliseCenter(raw);
  if (raw.regional || options.commercial) raw=prepareRegion(raw,{plateau:true,aerial:true,points:true,...options});
  const tidal=tidalPaths(raw),fords=oceanFords(raw);
  const { roads, viaducts } = arrangeRails(tidyRoads(buildRoads(raw, preset, new Set([...tidal.keys(),...fords]))));
  // where railway lines go underground: the ends of the tunnelled stretches (a track that stops at one of these has not reached the end of the line)
  const railPortals = (raw.rails || []).filter(r => (!['ground','elevated'].includes(railVisibility(r))) && r.points.length >= 2).flatMap(r => [r.points[0], r.points[r.points.length - 1]]);
  const passages = raw.roads.filter(r => r.brunnel === 'tunnel' && r.points.length >= 2).map(r => ({ points: r.points, width: 4, kind: 'passage' }));   // ways the map marks as passing under or through something: not laid as roads, but a gatehouse is known by one
  const { water, streams } = buildWater(raw, preset, roads);
  const { areas, zones } = buildAreas(raw, preset);
  // The ground a landmark stands on. A temple hall, a gate, a pagoda or a great public building does not rise out of grass and bare earth: it
  // stands on a paved court, with a paved approach running out before its front. These are added as paved ground (the map rarely draws them).
  for (const m of listLandmarks()) { const apron = { 'temple-hall': [10, 8, 30], 'temple-gate': [7, 12, 12], pagoda: [8, 8, 8], 'tiered-pavilion': [3, 3, 3], 'stone-palace': [40, 14, 60] }[m.kind]; if (!apron) continue;
    const at = placeOf(raw, m.lat, m.lon); if (!at || Math.max(Math.abs(at[0]), Math.abs(at[1])) > raw.size / 2) continue;
    let f = (m.facing ?? 180) * Math.PI / 180, nx = Math.sin(f), nz = -Math.cos(f);
    // (a great building is square to its own walls, not to the compass: its court is laid square to the longest wall the map draws there)
    if (m.kind === 'stone-palace') { let long = 0, ex = 0, ez = 1; for (const b of raw.buildings) { const r = b.rings[0]; if (Math.hypot(r[0][0] - at[0], r[0][1] - at[1]) > (m.replace?.radius || 60) + 40) continue; for (let i = 0; i + 1 < r.length; i++) { const L = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]); if (L > long) { long = L; ex = (r[i + 1][0] - r[i][0]) / L; ez = (r[i + 1][1] - r[i][1]) / L; } } }
      [nx, nz] = [[ex, ez], [-ex, -ez], [-ez, ex], [ez, -ex]].reduce((p, q) => (q[0] * nx + q[1] * nz > p[0] * nx + p[1] * nz ? q : p)); }
    const ux = -nz, uz = nx, W = (m.width || (m.kind === 'stone-palace' ? 60 : 12)) / 2 + apron[0], D = (m.depth || m.width || 12) / 2, P = (u, v) => [at[0] + ux * u + nx * v, at[1] + uz * u + nz * v], rect = (u0, u1, v0, v1) => [[P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]];
    if (m.stage) continue;                                                                           // (a hall that hangs over a slope on posts has no court before it)
    if (m.kind === 'stone-palace') { areas.push({ kind: 'plaza', rings: rect(-W, W, -D - apron[1], D + apron[2]) }); continue; }
    // a temple's court is raked gravel; the building stands on a margin of cut stone, and a way of cut stone runs out from its front
    areas.push({ kind: 'plaza', finish: 'gravel', rings: rect(-W, W, -D - apron[1], D + apron[2]) });
    const hw = (m.width || 12) / 2 + 3.2; areas.push({ kind: 'plaza', rings: rect(-hw, hw, -D - 3.2, D + 3.2) });
    if (m.kind === 'temple-hall') areas.push({ kind: 'plaza', rings: rect(-3.6, 3.6, D + 3, D + apron[2] + 40) }); else if (m.kind === 'temple-gate') areas.push({ kind: 'plaza', rings: rect(-2.8, 2.8, -D - apron[1], D + apron[2]) }); }
  const trackHalls = [], buildings = estimateNeighborhoodHeights(clearTracks(buildBuildings(raw, preset, roads, zones), roads, viaducts, trackHalls),preset);
  fitTracksideRoads(roads);
  fitRoads(roads, buildings, raw.size);
  const parkPolygons=parkFootprints(raw),roadWidthEvidence=observedRoadWidths(raw,roads);
  return { ...(roadWidthEvidence.length?{roadWidthEvidence}:{}), passages, osm: raw.osm || null, ...(parkPolygons.length?{parkPolygons}:{}),
    format: SCENE_FORMAT,
    ...(raw.mapInfo?{mapInfo:raw.mapInfo}:{}),
    ...(raw.dataSources?{dataSources:raw.dataSources}:{}),
    // Keep the source network separate from the disjoint paths used by
    // the renderer. Tunnels, bridges, direction and original classes
    // remain available for research even if there is no visible road.
    transport:[...(raw.roads||[]),...(raw.rails||[])].map(r=>({
      points:r.points,class:r.class,subclass:r.subclass||'',layer:r.layer??0,
      ...(tidal.has(r)?{tidal:true,tidalWay:tidal.get(r)}:fords.has(r)?{oceanFord:true}:{}),
      brunnel:r.brunnel||'',oneway:r.oneway??0,
      ...(r.location?{location:r.location}:{}),...(r.tunnel!=null?{tunnel:r.tunnel}:{}),...(r.covered!=null?{covered:r.covered}:{}),
      ...(['rail','transit'].includes(r.class)?{railVisibility:railVisibility(r)}:{}),
      ...(r.lanes?{lanes:r.lanes}:{}),...(r.width?{width:r.width}:{}),
      ...(r.surface?{surface:r.surface}:{}),...(r.osmWay?{osmWay:r.osmWay}:{})
    })),
    name: raw.name, center: raw.center, ...(countryCode(raw.countryCode)?{countryCode:countryCode(raw.countryCode)}:{}), size: raw.size, credits: raw.credits, preset: preset.name,
    ...(raw.fringe?{fringe:raw.fringe}:{}),
    terrain: raw.terrain || null,
    horizon: raw.horizon?.tan?.length ? raw.horizon : null,
    railPortals,
    trackHalls,
    roads, viaducts, water, streams, areas, buildings,
    trees: raw.trees || [],
    ...(raw.plateauTrees?.length?{plateauTrees:raw.plateauTrees}:{}),
    ...(raw.streetTreeRoots?.length?{streetTreeRoots:raw.streetTreeRoots}:{}),
    ...(raw.streetTreeEvidence?{streetTreeEvidence:raw.streetTreeEvidence}:{}),
    ...(raw.groundHints?{groundHints:raw.groundHints}:{}),
    ...(raw.aerialTrees?.length ? {aerialTrees:raw.aerialTrees} : {}),
    pois: raw.pois.map(p=>({x:p.x,z:p.z,class:p.class,...(p.subclass?{subclass:p.subclass}:{}),
      ...(p.name?{name:p.name}:{}),...(p.osmId?{osmId:p.osmId}:{}),...(p.source?{source:p.source}:{})})),
    // Things added by hand or by an AI. The builder places them as they are.
    extras: { props: [], models: [], notes: '' },
  };
}

export function sceneSummary(scene) {
  const tally = (list, key) => list.reduce((o, i) => { o[i[key]] = (o[i[key]] || 0) + 1; return o; }, {});
  return {
    name: scene.name, size: scene.size,
    buildings: tally(scene.buildings, 'kind'), roads: tally(scene.roads, 'kind'),
    roadLength: Math.round(scene.roads.reduce((s, r) => s + polylineLength(r.points), 0)),
    water: scene.water.length, streams: scene.streams.length, areas: tally(scene.areas, 'kind'),
    bridges: scene.roads.filter(r => r.bridge).length,
  };
}
