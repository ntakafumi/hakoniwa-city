// Makes examples/demo-town/raw.json, the raw data of a fictional town.
//   node tools/make-demo.mjs
// It contains no real map data, so it can ship in the repository without rights concerns and be used in tests.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rng, pointInPolygon, distToPolyline } from '../src/geo.js';

const size = 420, half = size / 2, random = rng(20261124), r2 = v => Math.round(v * 100) / 100;
const riverX = z => -40 + 26 * Math.sin(z / 95) + 10 * Math.sin(z / 37);
const bank = (side, w) => Array.from({ length: 43 }, (_, i) => { const z = -half + i * 10; return [r2(riverX(z) + side * (w + 2 * Math.sin(z / 23))), z]; });
const river = [...bank(-1, 11), ...bank(1, 11).reverse()];
const line = (...p) => p.map(([x, z]) => [r2(x), r2(z)]);
const road = (points, cls, extra = {}) => ({ points, class: cls, subclass: '', brunnel: '', layer: 0, oneway: 0, service: '', surface: 'paved', ...extra });
const roads = [
  road(line([-half, -18], [-90, -14], [-30, -12], [40, -10], [half, -16]), 'primary'),
  road(line([86, -half], [90, -80], [92, -11], [88, 80], [80, half]), 'tertiary'),
  road(line([-150, -half], [-146, -15], [-150, 90], [-140, half]), 'tertiary'),
];
// The side streets stop at the river bank on each side (the river winds, so the bank is in a different place at each street); only one of them crosses, on a bridge
const westEnd = z => Math.min(-66, riverX(z - 2) - 19), eastEnd = z => Math.max(-12, riverX(z + 3) + 19);
for (const z of [-150, -95, 55, 110, 160]) roads.push(road(line([-half, z + 4], [-100, z], [westEnd(z), z - 2]), 'minor'), road(line([eastEnd(z), z + 3], [88, z], [half, z - 4]), 'minor'));
for (const x of [-195, -105, 20, 150]) roads.push(road(line([x, -half], [x + 3, -100], [x, -14]), x === 20 ? 'service' : 'minor'), road(line([x, -12], [x - 2, 90], [x + 2, half]), 'minor'));
roads.push(road(line([westEnd(110), 108], [eastEnd(110), 113]), 'minor', { brunnel: 'bridge' }));
roads.push(road(line([-half, -62], [-150, -58], [-60, -52], [40, -50], [150, -56], [half, -60]), 'rail'));   // Railway (crosses the river on a bridge and meets the roads at level crossings)                      // small bridges
roads.push(road(bank(1, 17).filter(([, z]) => z > 0), 'path', { subclass: 'footway' }), road(bank(-1, 17).filter(([, z]) => z < -20), 'path', { subclass: 'pedestrian' }));
const parks = [[[100, 30], [142, 30], [142, 88], [100, 88]], [[-190, -140], [-160, -140], [-160, -105], [-190, -105]]];
const wood = [[160, -200], [205, -200], [205, -160], [160, -160]];
const fields = [[[157, 118], [204, 118], [204, 152], [157, 152]], [[-136, 124], [-111, 124], [-111, 151], [-136, 151]]];   // farmland at the edge of town (crops grow only where the map says farmland)
const playgrounds = [[[104, 34], [124, 34], [124, 56], [104, 56]], [[-186, -136], [-166, -136], [-166, -118], [-186, -118]]];   // play equipment stands only where the map says playground
const areas = [...parks.map(r => ({ rings: [r], class: 'park', layer: 'park' })), ...playgrounds.map(r => ({ rings: [r], class: 'playground', layer: 'landuse' })), { rings: [wood], class: 'wood', layer: 'landcover' }, ...fields.map(r => ({ rings: [r], class: 'farmland', subclass: 'farmland', layer: 'landuse' }))];
const width = { primary: 22, tertiary: 14, minor: 7.5, service: 5, path: 4, rail: 17 };
const blocked = (x, z, pad) => roads.some(r => distToPolyline(x, z, r.points) < width[r.class] / 2 + pad) || pointInPolygon(x, z, [river]) || Math.abs(x - riverX(z)) < 22 + pad
  || parks.some(p => pointInPolygon(x, z, [p])) || fields.some(p => pointInPolygon(x, z, [[[p[0][0] - 1.5, p[0][1] - 1.5], [p[1][0] + 1.5, p[1][1] - 1.5], [p[2][0] + 1.5, p[2][1] + 1.5], [p[3][0] - 1.5, p[3][1] + 1.5]]])) || pointInPolygon(x, z, [wood]) || Math.abs(x) > half - pad - 2 || Math.abs(z) > half - pad - 2;
const buildings = [], pois = [];
for (let n = 0; n < 5200 && buildings.length < 520; n++) {
  const cx = (random() - 0.5) * size, cz = (random() - 0.5) * size, mainStreet = Math.abs(cz + 14) < 34;
  const w = (mainStreet ? 9 : 5) + random() * (mainStreet ? 12 : 6), d = (mainStreet ? 9 : 6) + random() * (mainStreet ? 10 : 7), a = random() < 0.85 ? 0 : (random() - 0.5) * 0.5;
  const corner = (sx, sz) => [r2(cx + sx * w / 2 * Math.cos(a) - sz * d / 2 * Math.sin(a)), r2(cz + sx * w / 2 * Math.sin(a) + sz * d / 2 * Math.cos(a))];
  const ring = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  if ([...ring, [cx, cz]].some(([x, z]) => blocked(x, z, 0.6))) continue;
  if (buildings.some(b => Math.hypot(b.c[0] - cx, b.c[1] - cz) < (b.r + Math.hypot(w, d) / 2) * 0.86)) continue;
  buildings.push({ rings: [ring], height: mainStreet && random() < 0.35 ? Math.round(14 + random() * 22) : null, minHeight: 0, c: [cx, cz], r: Math.hypot(w, d) / 2 });
  if (mainStreet && random() < 0.6) pois.push({ x: r2(cx), z: r2(cz), class: random() < 0.5 ? 'shop' : 'restaurant', subclass: '', rank: 50 });
  else if (random() < 0.06) pois.push({ x: r2(cx), z: r2(cz), class: 'shop', subclass: '', rank: 50 });
}
const shrine = buildings.find(b => b.c[0] > 150 && b.c[1] < -100) || buildings[0];
pois.push({ x: 53, z: -52, class: 'railway', subclass: 'station', rank: 5 });
for (const [x, z] of [[96, -78], [-120, 118], [150, 40]]) pois.push({ x, z, class: 'communications_tower', subclass: 'tower', rank: 20, height: 38 });   // steel aerial towers (one stands where the ground there is free)      // station
for (const [x, z] of [[41, -20], [-62, -13], [-145, 62], [-155, -92]]) pois.push({ x, z, class: 'bus', subclass: 'bus_stop', rank: 30 });   // bus stops (they stand only where the map marks them)
pois.push({ x: r2(shrine.c[0]), z: r2(shrine.c[1]), class: 'place_of_worship', subclass: 'shinto', rank: 10 });
const count = 43, heights = [];
for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) {
  const x = c / (count - 1) * size - half, z = r / (count - 1) * size - half, d = Math.abs(x - riverX(z));
  heights.push(6 + (x + half) * 0.012 + 3.2 * Math.min(1, d / 45) ** 1.5 + (x > 60 ? (x - 60) * 0.03 : 0) + 0.6 * Math.sin(x / 50) * Math.cos(z / 60));
}
const min = Math.min(...heights);
const raw = { format: 'hakoniwa-raw-v1', name: 'Demo town (fictional) / 架空の町', center: null, size, credits: [{ text: 'Fictional data generated by tools/make-demo.mjs / 架空のデータ', link: '' }],
  buildings: buildings.map(({ rings, height, minHeight }) => ({ rings, height, minHeight })), roads, rails: [],
  water: [{ rings: [river], class: 'river', brunnel: '' }], waterways: [{ points: line([150, 150], [120, 120], [60, 128], [-12, 112]), class: 'stream', brunnel: '' }],
  areas, pois, trees: [], terrain: { count, heights: heights.map(h => r2(h - min)), minElevation: r2(min), maxElevation: r2(Math.max(...heights)), source: 'Fictional terrain', link: '' } };
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'examples', 'demo-town');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'raw.json'), JSON.stringify(raw));
console.log(`demo-town: ${raw.buildings.length} buildings, ${roads.length} roads, ${pois.length} POIs`);
