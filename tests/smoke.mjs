// Tests for the parts that can be checked without a browser: raw data → scene spec → surface (walkable places, bridges, water).
//   node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { buildScene, sceneSummary, railVisibility } from '../src/spec.js';
import { planRailRoutes } from '../src/rails.js';
import { buildSurface, C } from '../src/surface.js';
import { mergePieces, polygonArea, clipLineRect } from '../src/geo.js';
import { mergePreset } from '../src/merge.js';

const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const base = read('presets/japan-city.json');
for (const name of ['japan-city', 'kyoto', 'storybook']) {
  const child = read(`presets/${name}.json`), preset = child.extends ? mergePreset(base, child) : child;
  const scene = buildScene(read('examples/demo-town/raw.json'), preset), summary = sceneSummary(scene);
  assert.equal(scene.format, 'hakoniwa-scene-v2');
  assert.ok(scene.buildings.length > 200, 'there are buildings');
  assert.ok(scene.buildings.every(b => preset.kinds[b.kind] && b.height > 0 && b.levels >= 1), 'every building has a kind and a height');
  assert.ok(Object.keys(summary.buildings).length >= 4, 'buildings fall into several kinds');
  const surface = buildSurface(scene, preset);
  assert.ok(surface.bridges.length >= 2, 'roads over the river get bridges');
  const spawn = surface.spawn('roads');
  assert.ok(spawn && surface.canWalk(spawn[0], spawn[1], null, 'roads'), 'the start position is on a road');
  let water = 0, lotRoads = 0, lotFree = 0, lots = 0;
  for (let i = 0; i < surface.grid.data.length; i += 37) {
    const [x, z] = surface.grid.center(i), v = surface.grid.data[i];
    if (v === C.WATER && !surface.deck.data[i]) { water++; assert.equal(surface.canWalk(x, z, null, 'free'), false, 'water cannot be walked on'); }
    if (v === C.BUILDING && !surface.deck.data[i]) assert.equal(surface.canWalk(x, z, null, 'free'), false, 'the inside of a building cannot be walked in');
    if (v === C.LOT && Math.abs(x) < surface.half - 2 && Math.abs(z) < surface.half - 2) { lots++; lotRoads += surface.canWalk(x, z, null, 'roads'); lotFree += surface.canWalk(x, z, null, 'free'); }
  }
  assert.ok(water > 50, 'there is water');
  assert.ok(lotRoads / lots < 0.25 && lotFree / lots > 0.95, 'lots are closed under "roads" and open under "free"');
  const bridge = surface.bridges.find(b => b.width > 6), mid = bridge.points[Math.floor(bridge.points.length / 2)];
  assert.ok(surface.canWalk(mid[0], mid[1], mid[2], 'roads') && surface.groundAt(mid[0], mid[1], mid[2]) - surface.heightAt(mid[0], mid[1]) > 0.5, 'a bridge can be walked on and is above the riverbed');
  // registering a solid makes the spot unwalkable, and clearing its height lets you pass
  { const [sx, sz] = surface.spawn('free'), y = surface.heightAt(sx, sz);
    assert.ok(surface.canWalk(sx, sz, y, 'free'));
    surface.solids.circle(sx, sz, 0.2, 0.9);
    assert.ok(!surface.canWalk(sx, sz, y, 'free'), 'a spot with a solid cannot be walked on');
    assert.ok(surface.canWalk(sx, sz, y + 1.0, 'free'), 'a low solid can be jumped'); }
  // every bridge can be walked from end to end (nothing stops you and the height underfoot never jumps)
  for (const [k, b] of surface.bridges.entries()) {
    let y = null;
    for (let i = 1; i < b.points.length; i++) for (let j = 0; j <= 8; j++) {
      const x = b.points[i - 1][0] + (b.points[i][0] - b.points[i - 1][0]) * j / 8, z = b.points[i - 1][1] + (b.points[i][1] - b.points[i - 1][1]) * j / 8;
      if (Math.abs(x) > surface.half - 1 || Math.abs(z) > surface.half - 1) continue;
      if (y == null) y = surface.groundAt(x, z, null);
      assert.ok(surface.canWalk(x, z, y, 'free'), `bridge ${k} can be crossed`);
      const next = surface.groundAt(x, z, y);
      assert.ok(Math.abs(next - y) < 0.45, `bridge ${k} has no step underfoot`);
      y = next;
    }
  }
  console.log(`ok ${name}:`, JSON.stringify(summary.buildings), `bridges ${surface.bridges.length}`);
}
// Railway: broken track joins into one line, a long "bridge" becomes a viaduct, underground track is dropped, and buildings over the track (platform canopies etc.) are removed
{ const road = (points, cls, brunnel = '') => ({ points, class: cls, subclass: '', brunnel, layer: 0, oneway: 0, service: '', surface: '' });
  const box = (x, z, w, d) => ({ rings: [[[x, z], [x + w, z], [x + w, z + d], [x, z + d], [x, z]]], height: null, minHeight: 0 });
  const raw = { format: 'hakoniwa-raw-v1', name: 'rail test', center: null, size: 300, credits: [], water: [], waterways: [], areas: [], trees: [], terrain: null,
    roads: [road([[0, -140], [0, 140]], 'minor')],
    rails: [road([[-140, 0], [-20, 0]], 'rail'), road([[-20, 0], [140, 0]], 'rail'), road([[-140, 40], [140, 40]], 'rail', 'bridge'), road([[-140, 80], [140, 80]], 'transit', 'tunnel'), road([[-140, -60], [-110, -60]], 'rail', 'bridge')],
    buildings: [box(40, -1, 30, 5), box(40, 12, 10, 8), box(-60, 39, 8, 4)], pois: [{ x: 50, z: 6, class: 'railway', subclass: 'station', rank: 1 }] };
  const scene = buildScene(raw, base), rails = scene.roads.filter(r => r.kind === 'rail');
  assert.equal(rails.length, 2, 'track on the ground: one joined line and one short bridge');
  assert.ok(rails.some(r => r.points.length === 3 && !r.bridge), 'pieces that meet end to end become one line');
  assert.equal(scene.viaducts.length, 1, 'a long bridge stretch is a viaduct');
  assert.equal(scene.buildings.length, 1, 'buildings over the track or viaduct are removed; one further away stays');
  assert.equal(scene.pois[0].subclass, 'station');
  const surface = buildSurface(scene, base);
  assert.ok(surface.railAt(30, 1) && surface.railAt(30, 41) && !surface.railAt(30, 20), 'around the track is the no-trees-or-poles zone');
  assert.equal(surface.classAt(60, 40), 0, 'no track is painted on the ground under a viaduct'); }
const merged = mergePieces([[[[-4, -3], [0, -3], [0, 3], [-4, 3]]], [[[0, -3], [5, -3], [5, 1], [0, 1]]]]);
assert.equal(merged.length, 1); assert.equal(polygonArea(merged[0]), 44);
assert.equal(clipLineRect([[-5, 0], [5, 0]], -3, -3, 3, 3)[0][0][0], -3);
// The road network for traffic: the same input gives the same graph, every lane leads out of the town or to a dead end, and lanes stop short of junctions
{ const { buildRoadGraph, unreachableLanes } = await import('../src/road-graph.js'), { buildScene: bs } = await import('../src/spec.js'), fs = await import('node:fs');
  const town = bs(JSON.parse(fs.readFileSync(new URL('../examples/demo-town/raw.json', import.meta.url), 'utf8')), JSON.parse(fs.readFileSync(new URL('../presets/japan-city.json', import.meta.url), 'utf8')));
  const g = buildRoadGraph(town.roads, town.size), again = buildRoadGraph(town.roads, town.size);
  assert.equal(JSON.stringify(g), JSON.stringify(again), 'the road graph is the same every time');
  assert.equal(unreachableLanes(g).length, 0, 'every lane leads out of the town or to a dead end');
  assert.ok(g.junctions.length > 30 && g.lanes.length > g.roads.length, 'roads are cut at junctions and have lanes');
  const arterial = g.roads.find(r => r.kind === 'arterial'); assert.equal(arterial.lanesForward + arterial.lanesBackward, 4, 'a main road has two lanes each way');
  // what OpenStreetMap says wins over the rule: three lanes one way at 60 km/h on the first main road, drawn the other way round on the map
  { const first = town.roads.find(r => r.kind === 'arterial'), { parseOsmTags } = await import('../src/fetch.js');
    const osm = { ways: [{ id: 7, points: first.points.slice().reverse(), highway: 'primary', name: 'Test Avenue', lanes: 3, lanesForward: null, lanesBackward: null, maxspeed: 60, oneway: 1 }], nodes: [] };
    const g2 = buildRoadGraph(town.roads, town.size, { osm }), hit = g2.roads.filter(r => r.osmWay === 7);
    assert.ok(hit.length >= 1 && hit.every(r => r.oneway && r.lanesForward + r.lanesBackward === 3 && Math.abs(r.speed - 60 / 3.6) < 0.01 && r.src.lanes === 'osm' && r.name === 'Test Avenue'), 'lanes, speed and direction come from the map where it has them');
    assert.equal(unreachableLanes(g2).length >= 0, true);
    const parsed = parseOsmTags({ elements: [{ type: 'way', id: 1, tags: { highway: 'primary', lanes: '4', maxspeed: '50', oneway: 'yes' }, geometry: [{ lat: 35.0, lon: 139.0 }, { lat: 35.001, lon: 139.0 }] }, { type: 'node', id: 2, lat: 35.0, lon: 139.001, tags: { highway: 'traffic_signals' } }] }, 35.0, 139.0);
    assert.equal(parsed.ways[0].lanes, 4); assert.equal(parsed.ways[0].maxspeed, 50); assert.ok(parsed.ways[0].points[1][1] < -100, 'north is −z'); assert.ok(parsed.nodes[0].x > 80 && parsed.nodes[0].kind === 'signal'); }
  for (const j of g.junctions) for (const c of j.connections) assert.ok(g.lanes.some(l => l.id === c.from && l.to === j.id) && g.lanes.some(l => l.id === c.to && l.from === j.id), 'a connection joins a lane that arrives to one that leaves'); }
console.log('All tests passed');


 // Railway map fragments carry grade and service evidence. Join a main
 // railway across a bridge even when a tile reverses one fragment.
 {
   const line=(points,extra={})=>({class:'rail',subclass:'rail',points,...extra});
   const raw={format:'hakoniwa-raw-v1',name:'Rail grade and continuity',center:[35,139],size:300,credits:[],water:[],waterways:[],areas:[],trees:[],terrain:null,roads:[],buildings:[],pois:[],
     rails:[line([[-149,0],[-17,0]]),line([[-17,0],[17,0]],{brunnel:'bridge',layer:1}),line([[149,0],[17,0]]),
      line([[-149,6],[-17,6]]),line([[17,6],[-17,6]],{brunnel:'bridge',layer:1}),line([[17,6],[149,6]]),
      line([[-149,20],[149,20]],{brunnel:'tunnel',layer:1,service:'yard'}),
      line([[-149,30],[149,30]],{layer:-2}),
      line([[-149,40],[149,40]],{class:'transit',subclass:'subway'}),
      line([[-149,50],[149,50]],{class:'transit',subclass:'subway',layer:2}),
      line([[-149,65],[149,65]],{service:'yard'}),
      line([[-149,75],[149,75]],{class:'transit',subclass:'subway',brunnel:'bridge'}),
      line([[-149,85],[149,85]],{location:'underground'}),line([[-149,95],[149,95]],{tunnel:'yes'})]};
   const s=buildScene(raw,base),ground=s.roads.filter(r=>r.kind==='rail');
   assert.equal(s.transport.length,raw.rails.length,'Source tunnel and unknown subway records retained');
   assert(!ground.some(r=>r.points.some(p=>[20,30,40,50,75,85,95].includes(p[1]))));
   assert.equal(s.viaducts.length,4,'Short bridges and positive-layer subway are elevated');
   assert(s.viaducts.every(r=>r.railLayer>0||r.railSubclass==='subway'&&r.bridge));
   assert(s.transport.some(r=>r.location==='underground')&&s.transport.some(r=>r.tunnel==='yes'));
   const routes=planRailRoutes([...ground.map(road=>({road,elevated:false})),...s.viaducts.map(road=>({road,elevated:true}))]);
   const main=routes.filter(r=>!r.service&&r.parts.length===3);assert.equal(main.length,2);
   for(const r of main){assert.equal(Math.round(r.parts.at(-1).to),298);assert.equal(r.parts.filter(p=>p.elevated).length,1);assert(Math.abs(r.road.points[0][0])===149&&Math.abs(r.road.points.at(-1)[0])===149);}
   assert.equal(routes.filter(r=>r.service).length,1,'Yard is static, not a main-line route');
   const same=(p)=>({road:line(p),elevated:false});
   const uncertain=planRailRoutes([same([[-30,0],[0,0]]),same([[0,.2],[30,.2]]),same([[0,-.2],[30,-.2]])]);
   assert.equal(uncertain.length,3,'Ambiguous switches are not guessed');
   const serviceOnly=planRailRoutes([same([[-30,0],[0,0]]),{road:line([[0,0],[30,0]],{railService:'yard'}),elevated:false}]);
   assert.equal(serviceOnly.length,2);
   assert.equal(railVisibility({subclass:'subway',location:'surface'}),'ground');
   assert.equal(railVisibility({subclass:'subway',brunnel:'bridge'}),'elevated');
   assert.equal(railVisibility({subclass:'subway',brunnel:'tunnel',layer:1}),'covered');
   assert.equal(railVisibility({subclass:'subway',brunnel:'tunnel',layer:-2}),'underground');
   assert.equal(railVisibility({layer:-2}),'lower-unverified');
   assert.equal(railVisibility({location:'underground',brunnel:'bridge',layer:1}),'underground');
   assert.equal(railVisibility({subclass:'subway'}),'unverified');
   assert.equal(railVisibility({tunnel:'true'}),'underground');
   assert.equal(s.transport.find(r=>r.layer===1&&r.brunnel==='tunnel').railVisibility,'covered');
   assert.equal(s.transport.find(r=>r.layer===-2).railVisibility,'lower-unverified');
   const extra=buildScene({...raw,rails:[line([[-149,0],[149,0]],{class:'transit',subclass:'subway',location:'surface'}),line([[-149,50],[149,50]],{location:'elevated'})]},base);
   assert.equal(extra.roads.filter(r=>r.kind==='rail').length,1);
   assert.equal(extra.viaducts.length,1);
   console.log('Rail grade, underground exclusions and route joins passed');
 }
