import {streetEquipment} from './street-equipment.js';
import {plantSurvey} from './tree-survey.js';
import {plantStreetTrees} from './street-tree-plant.js';
import {TOKYO_TREES} from './street-tree-evidence.js';
import {pedestrianRail} from './style/pedestrian-rail.js';
import { crownGeometry } from './tree-crown.js';
import { plantPark } from './park-garden.js';
import { parkContext } from './park-context.js';
import { addBankPlants } from './banks.js';
import { fillCanopy } from './canopy.js';
import { waitingRoofs } from './station-square.js';
import { cycleSites } from './cycle-sites.js';
// Places trees and street furniture. Positions are chosen from the painted surface classes,
// so nothing lands inside a building, on water or in the middle of a carriageway. There are many, so they are drawn instanced.
import * as THREE from 'three';
import { walkPolyline, distanceField, rng, hash2, strokeLine, pointInPolygon, distToPolyline } from './geo.js';
import { streetProps } from './local-details.js';
import { mergeColored, instanced, Batch, instancedByArea, FineBatch, contactShadows } from './mesh.js';
import { postBoxTexture, recycleBinTexture, vendingTexture, foliageTexture, sprigAtlas, leafCardTexture, shade, stoneTexture, barkTexture, castConcreteTexture, blockWallTexture, plankTexture } from './textures.js';
import { C, isRoad } from './surface.js';
import { addSway, tuftGeometry } from './life.js';
import { findJunctions } from './junctions.js';
const addAll = (group, list) => { if (list.length) group.add(...list); };   // adding an empty list of meshes is not an error

const M = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n);

// ---------------------------------------------------------------------------
// Trees. Foliage is a few overlapping lumpy spheres, darker below and lighter above, multiplied by a leaf pattern.
// ---------------------------------------------------------------------------
function puff(seed, around = 11, up = 7) {   // (around, up: how finely it is cut — a conifer has a hundred boughs and each can be coarse)
  const g = new THREE.SphereGeometry(1, around, up), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.9 * (1 + 0.24 * Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 1.7) + 0.17 * Math.sin(z * 4.3 + seed * 0.6) * Math.sin(x * 2.2 - seed) + 0.1 * Math.sin(x * 7.3 + seed * 2.1) * Math.sin(z * 6.1 - seed) * Math.sin(y * 5.7));   // lumpier, and a little smaller: the leaf cards make the outline, not the ball
    p.setXYZ(i, x * k, y * k * (y < 0 ? 0.8 : 1), z * k);
  }
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 2);
  g.computeVertexNormals();
  return g;
}
// Returns { core, fringe }. core is the trunk and the body of the foliage; fringe is "leaf cluster cards" standing on the foliage surface (they break up the outline).
function treeGeometry(spec, layered=false) {
  const [l0, l1 = l0, l2 = l0] = spec.leaves, dark = c => shade(c, -0.28), light = c => { const k = new THREE.Color(c), hsl = k.getHSL({}); return '#' + k.setHSL(hsl.h - 0.006, hsl.s * 0.96, Math.min(0.9, hsl.l * 1.02)).getHexString(); };   // the sunlit top goes slightly yellower and deeper, not whiter (towards white, strong sun washes the colour out)
  const thin = spec.bare ? 1 - spec.bare * 0.6 : 1;                                          // deciduous trees in winter get smaller foliage
  const cards = [], zAxis = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), quat = new THREE.Quaternion(), mix = new THREE.Color();
  const addCards = (c, x, y, z, sx, sy, sz, seed, count = 24) => {
    const random = rng(seed * 17 + 3);
    for (let k = 0; k < count; k++) {
      const u = layered ? random()*2-1 : random() * 1.5 - 0.5, a = random() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - u * u));
      dir.set(Math.cos(a) * r, u, Math.sin(a) * r);
      const out = layered ? .72+.31*random() : 0.9 + random() * 0.22, px = x + dir.x * sx * out, py = y + dir.y * sy * out, pz = z + dir.z * sz * out, size = Math.min(sx, sz) * (layered ? .35+random()*.34 : 0.6 + random() * 0.75);   // some sprays stand well out of the mass
      dir.x += (random() - 0.5) * 0.9; dir.y += (random() - 0.3) * 0.9; dir.z += (random() - 0.5) * 0.9; dir.normalize();
      if(layered){
        // Tip outer sprays towards the crown so that the lower leaves
        // overlap the branches even on the skyline.
        dir.y*=.42;
        dir.normalize();
      }
      quat.setFromUnitVectors(zAxis, dir);
      if(layered) quat.multiply(new THREE.Quaternion().setFromAxisAngle(zAxis,random()*Math.PI*2));
      const tone = '#' + mix.set(dark(c)).lerp(new THREE.Color(light(c)), layered ? .35+.25*u+.4*random() : 0.35 + 0.65 * (u + 0.5) / 1.5).getHexString();
      cards.push({ geometry: new THREE.PlaneGeometry(1, 1), color: tone, matrix: new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), quat.clone(), new THREE.Vector3(size, size, size)), smooth: true });
    }
  };
  const coreSize=thin*(layered ? .51 : .93);
  const leaf = (c, x, y, z, sx, sy, sz, seed) => {
    addCards(c, x, y, z, sx * thin, sy * thin, sz * thin, seed, layered ? 74 : 24);
    return { geometry: puff(seed), gradient: [dark(c), light(c)], matrix: M(x, y, z, sx * coreSize, sy * coreSize, sz * coreSize, 0, seed), smooth: true }; };
  // A trunk or branch between two points. Given by its end positions so the joints line up (given by tilt, a bent trunk looked snapped)
  const limb = (a, b, r0, r1, tone = null) => { const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from), h = d.length();
    return { wood: true, geometry: cyl(r1, r0, h * 1.04, r0 > 0.012 ? 10 : 6), gradient: tone ? [tone, tone] : [shade(spec.trunk, -0.2), shade(spec.trunk, 0.12)], matrix: new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)), smooth: true }; };
  // Wood and leaves are separate meshes: bark has its own picture (drawn with the leaf picture, a trunk came out blotched like camouflage)
  const done = parts => {
    const woods=parts.filter(q=>q.wood), rest=parts.filter(q=>!q.wood);
    const result={core:rest.length?mergeColored(rest):null,trunk:woods.length?mergeColored(woods):null,fringe:cards.length?mergeColored(cards):null};
    if(!layered || !rest.length || !woods.length || !cards.length) return result;
    // Preserve the existing crown centres, asymmetry, branch directions and colour
    // ramps. Beyond a block the tiny twigs and individual sprays are sub-pixel.
    const stems=woods.filter(q=>q.geometry.parameters.radiusBottom>=.011).map(q=>{
      const {radiusTop,radiusBottom,height}=q.geometry.parameters;
      return {...q,geometry:new THREE.CylinderGeometry(radiusTop,radiusBottom,height,5,1,true)};
    });
    if(!stems.length)return result;
    const cone=spec.shape==='cone';
    const lobes=rest.filter((q,i)=>!cone || i%5===0 || i===rest.length-1).map((q,i)=>{
      const scale=cone?[1.22,1.73,1.5]:[1.72,1.72,1.72];
      return {...q,geometry:puff(i+1,cone?5:7,3),matrix:q.matrix.clone().scale(new THREE.Vector3(...scale))};
    });
    // Sample sprays across the original tree, including tips and hanging willow leaves.
    const tips=cards.filter((q,i)=>i%4===0 || (spec.shape==='weep'&&i<26)).map(q=>({
      ...q,matrix:q.matrix.clone().scale(new THREE.Vector3(1.24,1.24,1))
    }));
    result.far={core:mergeColored(lobes),trunk:mergeColored(stems),fringe:mergeColored(tips)};
    return result;
  };
  const wood = (r0, r1, h, x, y, z, rx = 0, rz = 0) => ({ wood: true, geometry: cyl(r0, r1, h, 9), gradient: [shade(spec.trunk, -0.2), shade(spec.trunk, 0.12)], matrix: M(x, y, z, 1, 1, 1, rx, 0, rz), smooth: true });
  // A tree's wood, grown towards its foliage: roots that flare out at the ground, a trunk that leans a little and thins as it climbs, a fork, and from the
  // fork a bough to each mass of leaves, each bough with a kink in it and a twig or two. (lobes: the [x, y, z, ...] of the leaf masses; fork: its height)
  const skeleton = (lobes, fork, r = 0.021, seed = 1) => { const random = rng(seed * 31 + 7), parts = [], bend = [(random() - 0.5) * 0.05, (random() - 0.5) * 0.05];
    const toneAt = y => shade(spec.trunk, -0.16 + 0.22 * Math.min(1, y / 0.6));
    const at = t => [bend[0] * Math.sin(t * Math.PI) * 1.2 + bend[0] * t, fork * t, bend[1] * Math.sin(t * Math.PI) * 1.2 + bend[1] * t];
    parts.push({ wood: true, geometry: cyl(r * 1.12, r * 1.95, fork * 0.09, 10), gradient: [shade(spec.trunk, -0.3), toneAt(fork * 0.09)], matrix: M(0, fork * 0.045, 0), smooth: true });
    parts.push({ wood: true, geometry: cyl(r * 1.95, r * 2.05, 0.07, 10), gradient: [shade(spec.trunk, -0.3), shade(spec.trunk, -0.3)], matrix: M(0, -0.035, 0), smooth: true });   // the butt of the trunk carries on into the ground, so on a slope no underside shows on the downhill side
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + random(), l = r * (1.9 + random() * 0.9); parts.push(limb([Math.cos(a) * r * 0.35, fork * 0.1, Math.sin(a) * r * 0.35], [Math.cos(a) * l, -0.03, Math.sin(a) * l], r * 0.3, r * 0.62, shade(spec.trunk, -0.24))); }   // root ridges
    for (let k = 0; k < 4; k++) { const p0 = at(k / 4), p1 = at((k + 1) / 4), q = limb(p0, p1, r * (1.12 - k * 0.1), r * (1.02 - k * 0.1)); q.gradient = [toneAt(p0[1]), toneAt(p1[1])]; parts.push(q); }
    const top = at(1);
    lobes.forEach(([x, y, z], i) => { const to = [top[0] + (x - top[0]) * 0.82, top[1] + (y - top[1]) * 0.8, top[2] + (z - top[2]) * 0.82], reach = Math.hypot(to[0] - top[0], to[1] - top[1], to[2] - top[2]); if (reach < 0.03) return;
      const mid = [(top[0] + to[0]) / 2 + (random() - 0.5) * 0.05, top[1] + (to[1] - top[1]) * 0.42 + reach * 0.12, (top[2] + to[2]) / 2 + (random() - 0.5) * 0.05], rb = r * (0.5 + Math.min(0.2, reach * 0.6));
      parts.push(limb(top, mid, rb, rb * 0.72, toneAt(mid[1])), limb(mid, to, rb * 0.72, rb * 0.36, toneAt(to[1])));
      for (let j = 0; j < 2; j++) { const a = random() * Math.PI * 2, l = 0.07 + random() * 0.07; parts.push(limb(mid, [mid[0] + Math.cos(a) * l, mid[1] + l * (0.5 + random() * 0.6), mid[2] + Math.sin(a) * l], rb * 0.4, rb * 0.16, toneAt(mid[1]))); } });
    return parts; };
  if (spec.shape === 'cone') {
    // A conifer: not smooth cones stacked up, but whorls of boughs. Each tier is a skirt whose rim goes in and out and droops at the tips, the tiers
    // overlap and get smaller and steeper towards the leader, and leaf cards stand off every bough end.
    const tiers = [[0.25, 0.2, 0.3], [0.235, 0.2, 0.4], [0.21, 0.2, 0.5], [0.18, 0.19, 0.6], [0.15, 0.18, 0.69], [0.115, 0.17, 0.78], [0.08, 0.16, 0.87], [0.045, 0.14, 0.95]];
    const skirt = (r, h, i) => { const n = 9 + (i % 2) * 2, g = new THREE.ConeGeometry(r, h, n * 2, 2, true), p = g.getAttribute('position'), random = rng(i * 13 + 5);
      const jag = Array.from({ length: n * 2 }, (_, k) => (k % 2 ? 0.66 + random() * 0.12 : 1 + random() * 0.14));
      for (let v = 0; v < p.count; v++) { const x = p.getX(v), y = p.getY(v), z = p.getZ(v), rr = Math.hypot(x, z); if (rr < 1e-5) continue;
        const k = Math.round(((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1) * n * 2) % (n * 2), low = y < -h * 0.25, f = low ? jag[k] : 0.86 + (jag[k] - 0.86) * 0.5;
        p.setXYZ(v, x * f, y - (low && k % 2 === 0 ? h * 0.16 : 0), z * f); }
      g.computeVertexNormals(); return g; };
    // (Those skirts still read as cones stacked on a stick. A conifer is boughs: at each whorl a ring of separate flattened masses that hang a little
    // at their tips and leave dark gaps between them through which the trunk shows, each with its sprays standing off it; smaller and closer to the
    // leader as they climb, and never two whorls alike.)
    const rnd = rng(4241), boughs = [];
    // (Seen close, the first attempt was cushions with black sprays stuck on them. A bough of a conifer is a flat, long thing: it runs out from the trunk
    // three or four times as far as it is wide, thin as a plank, dipping towards its tip, and there are many of them in close tiers; the tree as a whole is
    // narrow — a third as wide as it is tall.)
    for (let i = 0; i < 14; i++) { const y = 0.22 + i * 0.054, R = 0.205 * Math.pow(1 - i / 14.6, 0.9), n = i < 4 ? 8 : i < 9 ? 7 : i < 12 ? 6 : 4, c0 = i % 2 ? l1 : l0;
      boughs.push({ geometry: puff(i * 7 + 2, 7, 4), gradient: [dark(dark(c0)), dark(c0)], matrix: M(0, y + 0.01, 0, R * 0.34, 0.035, R * 0.34, 0, i), smooth: true });                     // the shaded mass about the trunk
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + i * 0.83 + (rnd() - 0.5) * 0.4, len = R * (0.5 + rnd() * 0.12), c = shade(c0, (rnd() - 0.5) * 0.14), rr = len * 0.95, x = Math.sin(a) * rr, z = Math.cos(a) * rr, yy = y - len * (0.32 + rnd() * 0.14);
        boughs.push({ geometry: puff(i * 31 + k * 5 + 1, 7, 4), gradient: [dark(c), light(c)], matrix: M(x, yy, z, len * (0.3 + rnd() * 0.08), 0.014 + R * 0.05, len, 0, a), smooth: true });
        if (k % 2 === 0) { const x2 = Math.sin(a) * rr * 1.75, z2 = Math.cos(a) * rr * 1.75; boughs.push({ geometry: puff(i * 31 + k * 5 + 3, 7, 4), gradient: [dark(c), light(shade(c, 0.06))], matrix: M(x2, yy - len * 0.2, z2, len * 0.2, 0.012 + R * 0.03, len * 0.42, 0, a), smooth: true }); } } }   // the drooping tip
    boughs.push({ geometry: puff(99), gradient: [dark(l0), light(l0)], matrix: M(0, 0.985, 0, 0.016, 0.045, 0.016, 0, 3), smooth: true });
    return done([...skeleton([], 0.34, 0.017, 11), limb([0, 0.32, 0], [0, 0.97, 0], 0.014, 0.004, shade(spec.trunk, 0.02)), ...boughs]);
  }
  if (spec.shape === 'column') return done([                                                // tall narrow trees such as ginkgo
    ...skeleton([[0.02, 0.68, 0.01], [-0.01, 0.85, 0], [0.11, 0.56, 0.05], [-0.1, 0.6, -0.06], [0.03, 0.5, -0.1]], 0.36, 0.019, 3),
    leaf(l0, 0, 0.5, 0, 0.17, 0.2, 0.17, 1), leaf(l1, 0.02, 0.68, 0.01, 0.15, 0.19, 0.15, 2), leaf(l2, -0.01, 0.85, 0, 0.11, 0.15, 0.11, 3),
    leaf(l1, 0.11, 0.56, 0.05, 0.1, 0.13, 0.1, 4), leaf(l0, -0.1, 0.6, -0.06, 0.1, 0.14, 0.1, 5)]);
  if (spec.shape === 'pads') return done([                                                  // Pine: flat pads of foliage in tiers on a bent trunk
    limb([0, 0, 0], [0.05, 0.33, 0], 0.04, 0.03), limb([0.05, 0.33, 0], [-0.04, 0.62, 0.01], 0.03, 0.022), limb([-0.04, 0.62, 0.01], [0.03, 0.93, 0], 0.022, 0.012),
    limb([0.02, 0.45, 0], [0.2, 0.62, 0.03], 0.014, 0.008), limb([-0.02, 0.58, 0], [-0.19, 0.74, -0.04], 0.014, 0.008), limb([0, 0.42, 0], [0, 0.56, -0.16], 0.012, 0.007),
    leaf(l0, 0.22, 0.64, 0.03, 0.2, 0.055, 0.17, 1), leaf(l1, -0.2, 0.76, -0.04, 0.19, 0.05, 0.16, 2), leaf(l0, 0.06, 0.88, 0.02, 0.2, 0.055, 0.18, 3),
    leaf(l1, -0.04, 0.97, -0.01, 0.13, 0.045, 0.12, 4), leaf(l0, 0.0, 0.58, -0.17, 0.14, 0.045, 0.13, 5)]);
  if (spec.shape === 'weep') {                                                               // Willow: thin branches hang from a round crown
    const strand = new THREE.Color();
    for (let k = 0; k < 26; k++) {
      const a = k / 26 * Math.PI * 2 + (k % 2) * 0.12, r = 0.2 + (k % 3) * 0.035, len = 0.3 + ((k * 7) % 5) * 0.045, tone = '#' + strand.set(dark(k % 2 ? l1 : l0)).lerp(new THREE.Color(light(l0)), 0.5).getHexString();
      cards.push({ geometry: new THREE.PlaneGeometry(1, 1), color: tone, matrix: new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, 0.72 - len / 2, Math.sin(a) * r), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2), new THREE.Vector3(0.13, len, 1)), smooth: true });
    }
    return done([limb([0, 0, 0], [0.02, 0.5, 0], 0.038, 0.022), limb([0.02, 0.5, 0], [0.12, 0.68, 0], 0.02, 0.012), limb([0.02, 0.5, 0], [-0.1, 0.68, 0.04], 0.02, 0.012),
      leaf(l0, 0, 0.76, 0, 0.25, 0.15, 0.25, 1), leaf(l1, 0.12, 0.7, 0.05, 0.17, 0.11, 0.17, 2), leaf(l0, -0.12, 0.7, -0.06, 0.17, 0.11, 0.17, 3)]);
  }
  if (spec.shape === 'dome') return done([                                                  // wide spreading trees such as camphor
    ...skeleton([[0, 0.68, 0], [0.27, 0.6, 0.08], [-0.25, 0.58, -0.12], [0.04, 0.58, 0.27], [-0.05, 0.6, -0.27], [0.16, 0.8, -0.1], [-0.14, 0.8, 0.1]], 0.3, 0.027, 5),
    leaf(l0, 0, 0.68, 0, 0.3, 0.2, 0.3, 1), leaf(l1, 0.27, 0.6, 0.08, 0.22, 0.16, 0.22, 2), leaf(l2, -0.25, 0.58, -0.12, 0.22, 0.16, 0.22, 3),
    leaf(l1, 0.04, 0.58, 0.27, 0.2, 0.15, 0.2, 4), leaf(l2, -0.05, 0.6, -0.27, 0.2, 0.15, 0.2, 5), leaf(l0, 0.16, 0.8, -0.1, 0.19, 0.13, 0.19, 6), leaf(l1, -0.14, 0.8, 0.1, 0.19, 0.13, 0.19, 7)]);
  if (spec.shape === 'bush') return done([leaf(l0, 0, 0.42, 0, 0.5, 0.42, 0.5, 1), leaf(l1, 0.34, 0.3, 0.12, 0.34, 0.3, 0.34, 2), leaf(l2, -0.28, 0.28, -0.2, 0.32, 0.28, 0.32, 3)]);
  // Pots are not all one pot. Besides the big terracotta tub: a glazed pot of flowers, the long plastic planter that stands along a wall with a row of
  // bedding plants in it, and a small tree in a plain black nursery pot.
  const blooms = (c, pts, r = 0.035) => pts.map(([x, y, z]) => ({ wood: true, geometry: cyl(r * 0.55, r, r * 1.1, 6), color: c, matrix: M(x, y, z) }));
  if (spec.shape === 'pot2') return done([
    { wood: true, geometry: cyl(0.2, 0.15, 0.3, 12), gradient: [shade(spec.trunk, -0.18), spec.trunk], matrix: M(0, 0.15, 0), smooth: true }, { wood: true, geometry: cyl(0.215, 0.205, 0.035, 12), color: shade(spec.trunk, 0.06), matrix: M(0, 0.3, 0), smooth: true }, { wood: true, geometry: cyl(0.185, 0.185, 0.016, 12), color: '#3a2c22', matrix: M(0, 0.31, 0) },
    { wood: true, geometry: cyl(0.2, 0.22, 0.025, 12), color: shade(spec.trunk, -0.25), matrix: M(0, 0.0125, 0) },
    leaf(l0, 0, 0.46, 0, 0.24, 0.17, 0.24, 4), leaf(l1, 0.08, 0.55, 0.04, 0.15, 0.12, 0.15, 5),
    ...blooms(spec.flower, [[0.12, 0.6, 0.08], [-0.13, 0.57, 0.05], [0.02, 0.66, -0.1], [-0.05, 0.63, 0.14], [0.17, 0.52, -0.08], [-0.16, 0.5, -0.1], [0.0, 0.68, 0.02], [0.1, 0.5, 0.18]])]);
  if (spec.shape === 'pot3') return done([
    { wood: true, geometry: box(0.66, 0.2, 0.22), gradient: [shade(spec.trunk, -0.2), spec.trunk], matrix: M(0, 0.1, 0) }, { wood: true, geometry: box(0.7, 0.03, 0.26), color: shade(spec.trunk, 0.08), matrix: M(0, 0.2, 0) }, { wood: true, geometry: box(0.62, 0.012, 0.18), color: '#3a2c22', matrix: M(0, 0.214, 0) },
    leaf(l0, -0.2, 0.3, 0, 0.14, 0.11, 0.12, 4), leaf(l1, 0.02, 0.31, 0.01, 0.14, 0.12, 0.12, 5), leaf(l0, 0.22, 0.3, -0.01, 0.14, 0.11, 0.12, 6),
    ...blooms(spec.flower, [[-0.26, 0.38, 0.04], [-0.16, 0.41, -0.04], [-0.06, 0.39, 0.05], [0.04, 0.42, -0.03], [0.13, 0.39, 0.05], [0.22, 0.41, -0.04], [0.29, 0.37, 0.03], [-0.21, 0.36, -0.07], [0.0, 0.37, 0.08], [0.18, 0.36, 0.08]], 0.03)]);
  if (spec.shape === 'pot4') return done([
    { wood: true, geometry: cyl(0.17, 0.13, 0.26, 10), gradient: ['#1d1d1c', '#2e2e2c'], matrix: M(0, 0.13, 0), smooth: true }, { wood: true, geometry: cyl(0.18, 0.175, 0.025, 10), color: '#343432', matrix: M(0, 0.26, 0) }, { wood: true, geometry: cyl(0.155, 0.155, 0.012, 10), color: '#3a2c22', matrix: M(0, 0.262, 0) },
    ...skeleton([[0, 1.0, 0], [0.14, 0.86, 0.05], [-0.13, 0.84, -0.07], [0.03, 0.82, 0.14], [-0.02, 1.16, -0.03]], 0.5, 0.014, 5),
    leaf(l0, 0, 1.0, 0, 0.17, 0.15, 0.17, 1), leaf(l1, 0.14, 0.86, 0.05, 0.13, 0.11, 0.13, 2), leaf(l2, -0.13, 0.84, -0.07, 0.13, 0.11, 0.13, 3), leaf(l1, 0.03, 0.82, 0.14, 0.12, 0.1, 0.12, 4), leaf(l0, -0.02, 1.16, -0.03, 0.12, 0.11, 0.12, 5)]);
  if (spec.shape === 'pot') return done([
    { wood: true, geometry: cyl(0.36, 0.27, 0.44, 10), gradient: [shade(spec.trunk, -0.2), spec.trunk], matrix: M(0, 0.22, 0), smooth: true }, { wood: true, geometry: cyl(0.385, 0.37, 0.05, 10), color: shade(spec.trunk, 0.08), matrix: M(0, 0.44, 0), smooth: true }, { wood: true, geometry: cyl(0.33, 0.33, 0.02, 10), color: '#3a2c22', matrix: M(0, 0.455, 0) },
    leaf(l0, 0, 0.74, 0, 0.4, 0.36, 0.4, 4), leaf(l1, 0.16, 0.92, 0.06, 0.24, 0.22, 0.24, 5)]);
  if (spec.shape === 'vase') return done([
    ...skeleton([[0, 0.8, 0], [0.2, 0.72, 0.05], [-0.19, 0.71, -0.07], [0.02, 0.7, 0.2], [-0.03, 0.72, -0.2], [0, 0.9, 0]], 0.42, 0.02, 7),
    leaf(l0, 0, 0.8, 0, 0.24, 0.17, 0.24, 1), leaf(l1, 0.2, 0.72, 0.05, 0.2, 0.14, 0.2, 2), leaf(l0, -0.19, 0.71, -0.07, 0.2, 0.14, 0.2, 3),
    leaf(l1, 0.02, 0.7, 0.2, 0.19, 0.13, 0.19, 4), leaf(l0, -0.03, 0.72, -0.2, 0.19, 0.13, 0.19, 5), leaf(l1, 0, 0.9, 0, 0.15, 0.1, 0.15, 6)]);
  return done([
    ...skeleton([[0, 0.7, 0], [0.19, 0.6, 0.06], [-0.17, 0.58, -0.1], [0.02, 0.59, 0.19], [-0.02, 0.6, -0.19], [0.03, 0.86, 0.01]], 0.36, 0.022, 9),
    leaf(l0, 0, 0.7, 0, 0.27, 0.24, 0.27, 1), leaf(l1, 0.19, 0.6, 0.06, 0.19, 0.17, 0.19, 2), leaf(l2, -0.17, 0.58, -0.1, 0.19, 0.16, 0.19, 3),
    leaf(l1, 0.02, 0.59, 0.19, 0.17, 0.15, 0.17, 4), leaf(l2, -0.02, 0.6, -0.19, 0.17, 0.15, 0.17, 5), leaf(l0, 0.03, 0.86, 0.01, 0.17, 0.13, 0.17, 6)]);
}

export function buildTrees(scene, preset, surface, planters = [], lots = [], distance=null) {
  const spec = { ...preset.trees, species: { ...preset.trees.species } }, grid = surface.grid, half = scene.size / 2, random = rng(scene.buildings.length * 31 + 5);
  const potKinds = ['potted'];
  if (spec.species.potted) { const p0 = spec.species.potted, mk = (name, shape, trunk, flower, height) => { spec.species[name] = { ...p0, shape, trunk, flower, height }; potKinds.push(name); };   // (the kinds of pot: made here from the preset's one, so a preset need not list them)
    mk('potted glazed a', 'pot2', '#e4e0d4', '#d8483e', [0.9, 1.25]); mk('potted glazed b', 'pot2', '#5f7d8c', '#f0c53c', [0.9, 1.2]); mk('potted glazed c', 'pot2', '#b5654a', '#e67aa0', [0.8, 1.1]);
    mk('potted trough a', 'pot3', '#8a5a40', '#e85a7a', [0.95, 1.15]); mk('potted trough b', 'pot3', '#e6e2d6', '#8a6ad0', [0.95, 1.15]); mk('potted trough c', 'pot3', '#5a6b4a', '#f4f1e6', [0.95, 1.15]);
    mk('potted tree', 'pot4', '#6b5a48', '#ffffff', [0.95, 1.4]); }
  const bySpecies = Object.fromEntries(Object.keys(spec.species).map(k => [k, []]));
  const treeModels=new Map();
  const modelFor=species=>{
    if(!treeModels.has(species)){
      const s=spec.species[species],detailed=preset.architecturalDetail&&s.height[1]>2.5;
      const native=detailed&&crownGeometry(species,s);
      treeModels.set(species,{native,geometry:native||treeGeometry(s,detailed)});
    }
    return treeModels.get(species);
  };
  const measuredWidth=(species,h,crown)=>{
    const {geometry}=modelFor(species),bounds=new THREE.Box3();
    for(const g of [geometry.core,geometry.fringe,geometry.trunk])if(g){g.computeBoundingBox();bounds.union(g.boundingBox);}
    const unit=Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z);
    return Number.isFinite(unit)&&unit>.1?Math.max(h*.30,Math.min(h*1.8,crown/unit)):null;
  };
  let surveyNear=null;
  const add = (species, x, z, size = 1, maxSolid = Infinity, draw = random, observed=false, record=null, officialClear=false) => {
    if(surveyNear&&!species.startsWith('potted')&&species!=='shrub'&&surveyNear(x,z,observed?1.8:undefined))return false;
    if(!observed && surface.landmarkWalk?.(x,z))return false;
    const s = spec.species[species];
    if (!s || surface.rideAt?.(x,z) || Math.abs(x) > half - 1 || Math.abs(z) > half - 1 || surface.railAt(x, z) || surface.parkAt?.(x, z) || scene.clear?.some(q => Math.hypot(x - q.x, z - q.z) < q.r)) return;   // none beside the railway, on a parking lot, or where a landmark keeps the ground clear
    // No tree right on a street corner, whichever rule would plant it: that is where the signal, the stop sign and the mirror stand (a trunk grew
    // through a signal pole), and the corner should be open. A corner is where two roads' edges both pass within two and a half metres.
    if (!(officialClear&&record?.surveyType===TOKYO_TREES) && !species.startsWith('potted') && species !== 'shrub') { let nearRoads = 0; for (const r of scene.roads) { if (r.bridge || r.kind === 'rail') continue;   /* (paths count too: a signalled corner may be where a promenade meets the road) */ const reach = (r.width || 4) / 2 + (r.sidewalk || 0) + 2.5;
        if (r.points.some((q, k) => { if (!k) return false; const a2 = r.points[k - 1], ex = q[0] - a2[0], ez = q[1] - a2[1], t = Math.max(0, Math.min(1, ((x - a2[0]) * ex + (z - a2[1]) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(x - a2[0] - ex * t, z - a2[1] - ez * t) < reach; }) && ++nearRoads >= 2) return; } }
    const h=record?.height??((s.height[0]+draw()*(s.height[1]-s.height[0]))*size),tone=.86+draw()*.24;
    // Keep trunk and leaves on the same matrix. The measured diameter
    // informs spread, but it is not the diameter of the crown.
    const spreadHint=record?.trunk?Math.min(1.07,Math.max(.65,.51+Math.sqrt(record.trunk/h)*2.59)):1;
    const fallbackWide=h*(.9+draw()*.25)*spreadHint;
    // Calibrate only the documented crown spread, retaining the high-detail
    // geometry, all existing leaf materials and the same RNG draw sequence.
    const measured=record?.crownSpread?measuredWidth(species,h,record.crownSpread):null;
    const wide=measured??fallbackWide;
    bySpecies[species].push({ x, y: (species.startsWith('potted') || species === 'shrub' ? surface.heightAt(x, z) : Math.min(surface.heightAt(x, z), ...[[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].map(([ox, oz]) => surface.heightAt(x + ox, z + oz) + 0.1))) - 0.04, z, rot: draw() * Math.PI * 2, sx: wide, sy: h, sz: wide, color: new THREE.Color(tone, tone, tone * (0.92 + draw() * 0.12)) });
    if(preset.architecturalDetail && h>2.5){
      const t=bySpecies[species].at(-1),code=hash2(x,z);
      // The crown and wood use one transform, including during shadow passes.
      const spread=.87+(code&31)*.012,aspect=.72+((code>>>5)&31)/89;
      if(measured==null){t.sx*=spread;t.sz*=spread*aspect;}
      const u=((code>>>10)&31)*.002-.031,v=((code>>>15)&31)*.002-.031;
      t.up=[u,Math.sqrt(1-u*u-v*v),v];
      t.color.multiply(new THREE.Color(.84+((code>>>20)&7)*.033,.88+((code>>>23)&7)*.019,.85+((code>>>26)&7)*.044));
    }
    // Collision: the trunk for tall trees, the whole plant for shrubs and pots, a little wider for conifers because of the low branches
    const solid = { bush: [0.42, h * 0.8], pot: [0.34, h * 0.9], pot2: [0.22, h * 0.6], pot3: [0.3, h * 0.4], pot4: [0.17, h * 1.1], cone: [0.11, Infinity] }[s.shape] || [0.036, Infinity];
    const radius=record?.trunk?Math.max(.09,record.trunk*.5):Math.max(.16,solid[0]*wide);
    const trunk=surface.solids.as('tree').circle(x,z,Math.min(maxSolid,radius),solid[1]);
    (surface.treeList || (surface.treeList = [])).push({ x, z, height: h, crown: wide, kind: species, solid: trunk.id, ...(record?{survey:record}:{}) });   /* for the export: shade and wind need the crown, not the trunk */
    return true;
  };
  const areaName = { [C.GRASS]: 'grass', [C.WOOD]: 'wood', [C.CEMETERY]: 'cemetery', [C.LOT]: 'lot', [C.PLAY]: 'play' };
  const roomy = (x, z, r) => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dz]) => { const v = grid.at(x + dx, z + dz); return v !== C.BUILDING && v !== C.WATER && !isRoad(v); });
  surveyNear=plantSurvey(scene,surface,spec,add);
  // 1) scattered over green areas, woods and empty lots
  const cell = 3;
  for (let z = -half + cell / 2; z < half; z += cell) for (let x = -half + cell / 2; x < half; x += cell) {
    const px = x + (random() - 0.5) * cell, pz = z + (random() - 0.5) * cell, name = areaName[grid.at(px, pz)];
    if (!name || random() > (spec.density[name] || 0) * cell * cell) continue;
    if (name==='lot' && surface.hardAt?.(px,pz)) continue;
    if (!roomy(px, pz, name === 'lot' ? 1.6 : 0.8)) continue;
    // On land the map says nothing about, a tree is a garden tree: it stands near a house. Open ground far from any building stays open (trees used to be
    // sprinkled evenly over it, which turned harbour yards and the bare land around fields into parkland).
    if (name === 'lot' && ![4, 8].some(r => [0, 1, 2, 3, 4, 5, 6, 7].some(k => grid.at(px + Math.cos(k * Math.PI / 4) * r, pz + Math.sin(k * Math.PI / 4) * r) === C.BUILDING))) continue;
    add(spec.mix[name][Math.floor(random() * spec.mix[name].length)], px, pz);
  }
  if (preset.architecturalDetail) surface.inferredCanopyCount = fillCanopy(scene, surface, spec, add);
  if(surface.parkGarden) surface.parkPlantCount=plantPark(surface,spec,add);
  if(surface.bank) surface.inferredBankPlants=addBankPlants(scene,surface,spec,add);
  // 2) street trees (on the sidewalk)
  for (const road of scene.roads) {
    // A street tree stands in the strip along the kerb, in line with the poles and lamps (0.5 m in), so that the rest of the pavement is left clear to
    // walk on: at least 1.2 m between the trunk and the buildings. A pavement too narrow for that gets no trees. (They used to stand in the middle of
    // the pavement, which left half a metre to either side.)
    const KERB_STRIP = 0.5, TRUNK = 0.28, CLEAR = 1.2;
    if (!spec.street.roads.includes(road.kind) || !road.sidewalk || road.sidewalk - KERB_STRIP - TRUNK < CLEAR) continue;
    for (const [x, z, dx, dz] of walkPolyline(road.points, spec.street.spacing, spec.street.spacing / 2)) for (const side of [-1, 1]) {
      const o = road.width / 2 + KERB_STRIP, px = x - dz * o * side, pz = z + dx * o * side;
      // nor at a street corner: no tree is planted within a few metres of where another road comes in, so that the signals and signs at the
      // junction can be seen (a crown used to hide the signal head on its arm) and the corner stays open
      // (a path or drive that ends on this road makes a junction too, and the signal pole stands a road's half-width back from it, in the very
      // line the trees are planted in: nothing within nine metres of such an end)
      if (scene.roads.some(o2 => o2 !== road && o2.kind !== 'rail' && [o2.points[0], o2.points[o2.points.length - 1]].some(q => Math.hypot(q[0] - px, q[1] - pz) < road.width / 2 + 9))) continue;
      if (scene.roads.some(o2 => o2 !== road && !o2.bridge && o2.kind !== 'rail' && o2.points.some((q, k) => { if (!k) return false; const a2 = o2.points[k - 1], ex = q[0] - a2[0], ez = q[1] - a2[1], L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((px - a2[0]) * ex + (pz - a2[1]) * ez) / L2)); return Math.hypot(px - a2[0] - ex * t, pz - a2[1] - ez * t) < (o2.width || 4) / 2 + (o2.sidewalk || 0) + 6.5; }))) continue;
      // never beside the railway or at a level crossing: the crown would hang over the track and hide it, and the trunk would stand in the way of the gates
      if ([0, 1, 2, 3, 4, 5, 6, 7].some(k => { const t = k * Math.PI / 4; return surface.railAt(px + Math.cos(t) * 4, pz + Math.sin(t) * 4) || surface.railAt(px + Math.cos(t) * 8, pz + Math.sin(t) * 8); })) continue;
      if (Math.abs(px) < half - 1 && Math.abs(pz) < half - 1 && grid.at(px, pz) === C.SIDEWALK && !surface.deck.at(px, pz) && (hash2(Math.round(px * 3), Math.round(pz * 3)) % 100) < (spec.street.amount ?? 1) * 100) add(spec.street.species[Math.floor(random() * spec.street.species.length)], px, pz, 1, 0.28);
    }
  }
  const seas = scene.water.filter(w => w.kind === 'ocean'), sands = scene.areas.filter(a2 => a2.kind === 'sand');
  const byTheSea = (x, z, reach) => sands.some(a2 => pointInPolygon(x, z, a2.rings)) || (seas.length > 0 && [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([ux, uz]) => seas.some(w => pointInPolygon(x + ux * reach, z + uz * reach, w.rings))));
  // 3) rows along the river
  if (surface.wet.data.some(v => v)) {
    const toWater = distanceField(surface.wet, v => v === 1), gap = spec.riverside.spacing, [near, far] = spec.riverside.band;
    for (let z = -half + gap / 2; z < half; z += gap) for (let x = -half + gap / 2; x < half; x += gap) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const px = x + (random() - 0.5) * gap, pz = z + (random() - 0.5) * gap, d = toWater[grid.index(px, pz)];
        if (d < near || d > far || !roomy(px, pz, 0.8) || surface.deck.at(px, pz) || byTheSea(px, pz, far + 3)) continue;   // a seashore is not lined with trees the way a river bank is
        add(spec.riverside.species[Math.floor(random() * spec.riverside.species.length)], px, pz);
        break;
      }
    }
  }
  // 4) trees on the map, trees added by hand, pots by the eaves
  for (const [x,z] of scene.aerialTrees || []) {
    if(areaName[grid.at(x,z)]==='lot' && roomy(x,z,1.6) && !surface.deck.at(x,z)) add('broadleaf',x,z,.82,Infinity,random,true);
  }
  for (const [x, z] of scene.trees || []) add('broadleaf', x, z,1,Infinity,random,true);
  for (const p of scene.extras?.props || []) if (p.type === 'tree') add(p.species || 'broadleaf', p.x, p.z, p.scale || 1,Infinity,random,true);
  surface.gardenCourt?.plant(spec,add);
  const potted = spec.species.potted ? 'potted' : 'shrub';
  for (const [x, z, size = 1] of planters) { const v = grid.at(x, z); if (v >= C.ALLEY && v <= C.ARTERIAL) continue; if (potted !== 'potted') { add(potted, x, z, 0.55 * size); continue; } const hk = hash2(Math.round(x * 7) + 11, Math.round(z * 7) - 5) % 20, kind = hk < 5 ? 'potted' : hk < 14 ? potKinds[1 + (hk - 5) % 6] : hk < 17 ? potKinds[4 + hk % 3] : 'potted tree'; add(kind, x, z, (kind === 'potted' ? 0.62 + (hk % 3) * 0.1 : 1) * size); }   // (the terracotta tub was drawn nearly a metre across at every door; it is now one pot among several, and smaller)   // (size: the pots at a shop front are of all sizes)   // no pots on the carriageway

  // Setback planting. Restrict roots to unpaved land, with clearance on
  // both sides of the approach. Reuse the normal tree clusters and LODs.
  if(preset.architecturalDetail && spec.species.broadleaf){
    const gardenSite=(x,z,r)=>{
      const type=grid.at(x,z);
      return (type===C.LOT || type===C.GRASS) && !surface.hardAt?.(x,z) &&
        !surface.forecourtAt?.(x,z) && !surface.cycleAt?.(x,z) &&
        !surface.wet.at(x,z) && !surface.deck.at(x,z) &&
        !surface.solids.hit(x,z,null,r) && roomy(x,z,r);
    };
    let gardens=0;
    for(const lot of lots){
      const f=lot.front,kind=lot.use||lot.kind;
      const home=kind==='house'||kind==='townhouse';
      if(!f||f.len<4.7||(!home&&kind!=='apartment'&&kind!=='office'))continue;
      const seed=hash2(Math.round(f.x*7),Math.round(f.z*7))>>>0;
      if(seed%100>=(home?61:27))continue;
      const offset=Math.min(f.len*.39, Math.max(2.1,f.len*.5-.72));
      const ax=lot.approach?.x??lot.entry[0],az=lot.approach?.z??lot.entry[1];
      const sign=seed&256?1:-1;
      const size=.62+.22*((seed>>11)&31)/31;
      search: for(const side of [sign,-sign])for(const d of [1.85,1.16,.83]){
        const x=f.x+side*offset*f.dx+d*f.nx,z=f.z+side*offset*f.dz+d*f.nz;
        if(Math.abs((x-ax)*f.dx+(z-az)*f.dz)<1.55||!gardenSite(x,z,.55))continue;
        const n=bySpecies.broadleaf.length;
        add('broadleaf',x,z,d<1?.56:size);
        if(n===bySpecies.broadleaf.length)continue;
        gardens++;
        if((seed&64)&&spec.species.shrub){
          const a=x-side*.83*f.dx,b=z-side*.83*f.dz;
          if(Math.abs((a-ax)*f.dx+(b-az)*f.dz)>1.32&&gardenSite(a,b,.39))add('shrub',a,b,.71,.32);
        }
        break search;
      }
    }
    surface.gardenCount=gardens;
  }
  if(preset.architecturalDetail){
    // Understorey grows in small groups at existing trees, never on a
    // carriageway, promenade, paved forecourt or path across the grass.
    let groves=0;
    const shadePlants=(surface.treeList||[]).filter(q=>q.height>3.4);
    if(spec.species.shrub)for(const tree of shadePlants){
      if(groves>=Math.min(180,Math.ceil(scene.size*.36)))break;
      const {x,z}=tree, seed=hash2(x,z),kind=grid.at(x,z);
      if(kind!==C.WOOD && kind!==C.GRASS && kind!==C.LOT)continue;
      if((seed%100)>(kind===C.WOOD?55:kind===C.GRASS?35:19))continue;
      const angle=(seed>>>6)%360*Math.PI/180;
      for(let k=0;k<2+(seed%2);k++){
        const d=1.03+((seed>>>(4+k*4))&15)*.06,theta=angle+k*.72;
        const px=x+d*Math.cos(theta),pz=z+d*Math.sin(theta);
        if(grid.at(px,pz)!==kind || surface.hardAt?.(px,pz) || surface.forecourtAt?.(px,pz) ||
          surface.deck.at(px,pz)||surface.wet.at(px,pz)||surface.cycleAt?.(px,pz)||
          !roomy(px,pz,.58)||surface.solids.hit(px,pz,null,.5))continue;
        const n=bySpecies.shrub.length;
        add('shrub',px,pz,.38+.32*((seed>>>(k*5))&31)/31,.27);
        groves+=bySpecies.shrub.length-n;
      }
    }
    surface.groves=groves;
    for(const {x,z,dx,dz,rank,low} of surface.stationSquare?.beds||[]){
      const kind=rank%3===1&&spec.species.zelkova?'zelkova':'broadleaf';
      if(!low) add(kind,x,z,.79+((rank>>>6)%15)/78);
      for(const k of (low?[-1.58,-.8,0,.8,1.58]:[-1.62,-.86,.86,1.62])){
        const n=bySpecies.shrub?.length;
        add('shrub',x+k*dx,z+k*dz,.42+random()*.29,.29);
        if(bySpecies.shrub?.length>n)bySpecies.shrub[n].y+=.26;
      }
    }
  }
  plantStreetTrees(scene,surface,spec,add);
  // Independent seed: never perturb the mapped or procedural street trees.
  if(surface.restAreas)surface.restAreas=surface.restAreas.filter(({x,z,dx,dz,rank,low,side,green})=>{
    for(let i=-2;i<=2;i+=.5)if(surface.solids.hit(x+dx*i,z+dz*i,null,1.04))return false;
    const draw=rng(rank);
    if(green)for(const u of [-4,-3.18,2.18,3,3.86]){
      const v=side*(3.3+draw()*1.3),px=x+dx*u-dz*v,pz=z+dz*u+dx*v;
      if(!surface.solids.hit(px,pz,null,.8))add('shrub',px,pz,.57+.54*draw(),.34,draw);
    }
    if(!low)add('broadleaf',x,z,.76,.29,draw);
    for(const u of low?[-1.58,-.79,0,.79,1.58]:[-1.58,-.83,.83,1.58]){
      const n=bySpecies.shrub?.length;
      add('shrub',x+dx*u,z+dz*u,.48+draw()*.27,.27,draw);
      if(bySpecies.shrub?.length>n)bySpecies.shrub[n].y+=.26;
    }
    return true;
  });
  // Group shade trees away from the path. Keep the rest of the
  // lawn walkable, and share the existing instanced meshes and LOD.
  if(spec.species.broadleaf && spec.species.shrub && surface.plantingPlots){
    const roots=[],budget=Math.min(55,Math.ceil(scene.size/9));
    for(const p of surface.plantingPlots){
      const draw=rng(p.seed),n=p.ring.length/2;
      for(let j=4;j<n-3&&roots.length<budget;j+=10+Math.floor(draw()*8)){
        const [a,b]=p.ring[j],[u,v]=p.ring[2*n-1-j];
        const t=.38+.39*draw(),x=a+(u-a)*t,z=b+(v-b)*t;
        if(roots.some(q=>(x-q.x)**2+(z-q.z)**2<69))continue;
        const clear=(px,pz,r)=>grid.at(px,pz)===C.LOT && !surface.hardAt?.(px,pz)&&
          !surface.wet.at(px,pz)&&!surface.deck.at(px,pz)&&!surface.cycleAt?.(px,pz)&&
          !surface.underViaduct?.(px,pz)&&!surface.solids.hit(px,pz,null,r)&&
          roomy(px,pz,r)&&pointInPolygon(px,pz,[p.ring]);
        if(!clear(x,z,2.4))continue;
        const count=surface.treeList?.length||0;
        add('broadleaf',x,z,.79+draw()*.4,.27,draw);
        if(!(surface.treeList?.length>count))continue;
        roots.push({x,z});
        const start=draw()*6.28;
        for(let k=0;k<4;k++){
          const phi=start+k*.55,r=1.3+draw()*.9;
          const px=x+r*Math.cos(phi),pz=z+r*Math.sin(phi);
          if(clear(px,pz,.65))add('shrub',px,pz,.52+.44*draw(),.32,draw);
        }
      }
    }
    surface.inferredPlots.shadeTrees=roots.length;
  }
  const group = new THREE.Group(); group.name = 'Trees';
  const material = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, map: foliageTexture(), roughness: 1 }), { strength: 0.034, flutter: 0.007 });
  const barkMaterial = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, map: barkTexture(23,preset.architecturalDetail), roughness: 1 }), { strength: 0.034, flutter: 0.007 });
  const cardMaterial = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, map: preset.architecturalDetail ? sprigAtlas() : leafCardTexture(), alphaTest: preset.architecturalDetail ? .265 : .45, side: THREE.DoubleSide, roughness: 1 }), { strength: 0.034, flutter: 0.022 });
  let count = 0;
  { const under = []; for (const [species, items] of Object.entries(bySpecies)) { const sp = spec.species[species], small = sp.shape.startsWith('pot') || sp.shape === 'bush';
      for (const t of items) { const r = small ? 0.62 * t.sx : Math.min(2.4, 0.6 + 0.2 * t.sx); const hx = (surface.heightAt(t.x + r, t.z) - surface.heightAt(t.x - r, t.z)) / (2 * r), hz = (surface.heightAt(t.x, t.z + r) - surface.heightAt(t.x, t.z - r)) / (2 * r), n = Math.hypot(hx, hz, 1);
        under.push({ x: t.x, y: surface.heightAt(t.x, t.z), z: t.z, rx: r, rot: preset.architecturalDetail ? t.rot : 0, up: [-hx / n, 1 / n, -hz / n] }); } }   // the soft shadow lies on the slope (level, it stood out of a hillside as a black ellipse)
    if (under.length) group.add(contactShadows(under, 'Contact shadows (plants)', preset.architecturalDetail)); }
  if(preset.architecturalDetail) {
    // Use the directional irradiance after shadow sampling. A leaf facing
    // away from the sun can transmit light even when Lambert diffuse is zero.
    const lights=THREE.ShaderChunk.lights_fragment_begin.replace(
      /(getDirectionalLightInfo\([\s\S]*?)(RE_Direct\()/,
      '$1leafSun += directLight.color * (.055 + .32 * max(0.,-dot(normal,directLight.direction))) * (.43 + .57 * pow(max(0.,dot(-geometryViewDir,directLight.direction)),3.));\n$2'
    );
    const sway=cardMaterial.onBeforeCompile, key=cardMaterial.customProgramCacheKey;
    cardMaterial.customProgramCacheKey=()=>key()+'-leaf-sun4';
    cardMaterial.onBeforeCompile=shader=>{
      sway(shader);
      shader.vertexShader='varying vec2 treeVariation;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        treeVariation=vec2(position.y,.5);
        #ifdef USE_INSTANCING
          treeVariation.y=fract(sin(dot(instanceMatrix[3].xz,vec2(.57,3.8)))*4096.);
        #endif
        #include <project_vertex>`);
      shader.fragmentShader='varying vec2 treeVariation;\n'+shader.fragmentShader
        .replace('#include <lights_fragment_begin>', 'vec3 leafSun=vec3(0.);\n'+lights)
        .replace('#include <opaque_fragment>',`
          float outer=smoothstep(.24,.92,treeVariation.x);
          // Cooler shaded inner growth, warmer tips in direct light.
          float tip=outer*smoothstep(.02,.28,leafSun.g);
          outgoingLight*=mix(vec3(.85,.94,1.01),vec3(1.14,1.05,.91),tip);
          vec3 leafTint=mix(vec3(.94,.99,1.07),vec3(1.23,1.,.79),treeVariation.y);
          outgoingLight+=reflectedLight.indirectDiffuse*vec3(.46,.53,.49);
          // Preserve the shadowed irradiance. Thin edges transmit more
          // light in backlit sprays; fade the effect before atlas mips merge.
          float thinLeaf=1.-smoothstep(.32,.94,diffuseColor.a);
          float leafNear=1.-smoothstep(12.,38.,length(vViewPosition));
          float leafThrough=1.+leafNear*outer*(.48*thinLeaf-.065);
          outgoingLight+=diffuseColor.rgb*leafSun*vec3(1.42,1.09,.47)*(.43+.57*outer)*leafThrough;
          outgoingLight*=leafTint*(.75+.32*outer);
          #include <opaque_fragment>`);
    };
  }
  for (const [species, items] of Object.entries(bySpecies)) if (items.length) {
    const speciesSpec=spec.species[species];
    const small = speciesSpec.shape.startsWith('pot') || speciesSpec.shape === 'bush';
    const detailed=preset.architecturalDetail && speciesSpec.height[1]>2.5;
    const {native,geometry}=modelFor(species);
    const {core,trunk,fringe,far}=geometry;
    let depth;
    if(fringe && preset.architecturalDetail){
      if(!native?.atlas)for(const g of [fringe,far?.fringe])if(g){
        const uv=g.attributes.uv;
        for(let i=0;i<uv.count;i++){
          const tile=Math.floor(i/6)%4;
          uv.setXY(i,(uv.getX(i)+tile)*.25,uv.getY(i)*.25);
        }
      }
      depth=addSway(new THREE.MeshDepthMaterial({
        depthPacking:THREE.RGBADepthPacking, map:cardMaterial.map,
        alphaTest:cardMaterial.alphaTest, side:THREE.DoubleSide
      }),{strength:.034,flutter:.022});
    }
    const parts=[[core,material,'Tree ',far?.core],[trunk,barkMaterial,'Trunk ',far?.trunk],[fringe,cardMaterial,'Leaves ',far?.fringe]].filter(q=>q[0]);
    if (distance && far && !small) {
      const bins=new Map();
      for(const t of items){
        const id=Math.floor(t.x/96)+','+Math.floor(t.z/96);
        if(!bins.has(id))bins.set(id,[]);
        bins.get(id).push(t);
      }
      for(const list of bins.values()){
        const band=[];
        for (const [g,m,name,low] of parts) {
          const mesh=instanced(g,m,list,name+species);
          if (g===fringe && depth) mesh.customDepthMaterial=depth;
          mesh.computeBoundingSphere();mesh.boundingSphere.radius+=1.2;
          mesh.frustumCulled=true;
          group.add(mesh);band.push([mesh,low]);
        }
        distance.add(list,band);
      }
    } else for(const [g,m,name] of parts) {
      const meshes=small?instancedByArea(g,m,items,name+species,110):
        preset.architecturalDetail && items.length*g.attributes.position.count>96000 ?
          instancedByArea(g,m,items,name+species,null,110):[instanced(g,m,items,name+species)];
      for(const mesh of meshes){
        if(g===fringe && depth)mesh.customDepthMaterial=depth;
        group.add(mesh);
      }
    }
    count += items.length;
  }
  distance?.prepare(group);
  group.userData.count = count;
  return group;
}

// ---------------------------------------------------------------------------
// shapes of the props
// ---------------------------------------------------------------------------
// A car body is the side profile extruded across its width. The front is +z.
// A car body is lofted from cross-sections along its length, so that the bonnet rounds down to the nose, the cabin leans in towards the roof and the
// corners are soft. stations: [z, half width, height of the waist line, height of the roof] from tail to nose; where the roof is higher than the
// waist there is a cabin, and the band between them is glass (the screens are the sloping parts at each end of the cabin).
function carBody(stations, { y0 = 0.3, wheelbase, wheel = 0.31, track }) {
  const ring = ([z, w, yb, yr]) => { const cabin = yr > yb + 0.05, wt = cabin ? w * 0.8 : w * 0.9;
    return [[0, y0], [w * 0.9, y0], [w, y0 + 0.1], [w, yb - 0.07], [w * 0.975, yb], [wt, yr - 0.06], [wt * 0.86, yr], [0, yr + (cabin ? 0.015 : 0.02)]].map(([x, y]) => [x, y, z]); };
  // The body is lofted through more sections than are given: between each pair the width and the waistline follow a smooth curve, and where the roof
  // rises or falls (the two screens) it does so in an S, so that bonnet, screen and roof flow into one another instead of meeting at creases.
  const given = stations, SUB = 3, cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t), fineS = [], segOf = [];
  for (let k = 0; k + 1 < given.length; k++) { const a = given[Math.max(0, k - 1)], b = given[k], c = given[k + 1], d = given[Math.min(given.length - 1, k + 2)], sl = Math.abs(b[3] - c[3]) > 0.2;
    for (let i = 0; i < SUB; i++) { const t = i / SUB, e = t * t * (3 - 2 * t), clampTo = (v, lo, hi) => Math.max(Math.min(lo, hi), Math.min(Math.max(lo, hi), v));
      fineS.push([b[0] + (c[0] - b[0]) * t, clampTo(cr(a[1], b[1], c[1], d[1], t), b[1], c[1]), clampTo(cr(a[2], b[2], c[2], d[2], t), b[2], c[2]), sl ? b[3] + (c[3] - b[3]) * e : clampTo(cr(a[3], b[3], c[3], d[3], t), b[3], c[3])]); segOf.push(k); } }
  fineS.push(given[given.length - 1]); segOf.push(given.length - 2);
  // a section keeps "no cabin" (roof = waist) wherever the given sections on both sides have none
  stations = fineS.map((v, i) => { const k = segOf[i], b = given[k], c = given[k + 1]; return (b[3] <= b[2] + 0.05 && c[3] <= c[2] + 0.05) ? [v[0], v[1], v[2], v[2]] : v; });
  const rings = stations.map(ring), n = rings[0].length, pos = [], idx = [], glass = [], gi = [], seen = new Map();
  for (const side of [1, -1]) { const off = pos.length / 3;
    for (const r of rings) for (const [x, y, z] of r) pos.push(x * side, y, z);
    for (let k = 0; k + 1 < rings.length; k++) for (let j = 0; j + 1 < n; j++) { const a = off + k * n + j, b = a + 1, c = a + n, d = c + 1;
      if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      const s0 = given[segOf[k]], s1 = given[segOf[k] + 1], cab0 = s0[3] > s0[2] + 0.05, cab1 = s1[3] > s1[2] + 0.05, slope = Math.abs(s0[3] - s1[3]) > 0.2, first = k === 0 || segOf[k - 1] !== segOf[k], last = k + 2 >= rings.length || segOf[k + 1] !== segOf[k];
      if ((j === 4 && cab0 && cab1 && !slope) || (slope && (j === 4 || j === 5 || j === 6))) {                                    // side windows, and the two screens
        const q = [[k, j], [k, j + 1], [k + 1, j], [k + 1, j + 1]].map(([kk, jj]) => { const [x, y, z] = rings[kk][jj], m = jj === 4 && !slope ? 0.05 : 0.02; return [x * side * 1.012, y + (jj === 4 ? m : jj >= 5 && !slope ? -0.03 : 0.012), z + (slope ? 0 : (kk === k ? (first ? 0.05 : 0) : (last ? -0.05 : 0)))]; });
        // neighbouring panes share their corners, so that a screen or a row of side windows shades as one curved sheet and not as facets
        const ids = q.map(v => { const key = v.map(n => Math.round(n * 500)).join(','); let id = seen.get(key); if (id == null) { id = glass.length / 3; glass.push(...v); seen.set(key, id); } return id; });
        if (side > 0) gi.push(ids[0], ids[2], ids[1], ids[1], ids[2], ids[3]); else gi.push(ids[0], ids[1], ids[2], ids[1], ids[3], ids[2]); }
    }
    for (const [k, flip] of [[0, false], [rings.length - 1, true]]) { const c = pos.length / 3; pos.push(0, (stations[k][2] + y0) / 2, stations[k][0]);                 // close the tail and the nose
      for (let j = 0; j + 1 < n; j++) { const a = off + k * n + j, b = a + 1; if ((side > 0) !== flip) idx.push(c, a, b); else idx.push(c, b, a); } }
  }
  const mk = (p, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return g.toNonIndexed(); };
  const parts = [{ geometry: mk(pos, idx), color: '#ffffff', smooth: true }, { geometry: mk(glass, gi), color: '#4a5d6e', smooth: true, glass: true }];
  const w = track ?? given[Math.floor(given.length / 2)][1];
  for (const side of [-1, 1]) for (const z of [wheelbase / 2, -wheelbase / 2]) {
    parts.push({ geometry: cyl(wheel + 0.055, wheel + 0.055, 0.02, 28), color: '#15171a', matrix: M(side * (w + 0.004), wheel + 0.03, z, 1, 1, 1, 0, 0, Math.PI / 2) });        // the dark of the wheel arch
    const X = (g, color, dx, smooth = true) => parts.push({ geometry: g, color, matrix: M(side * (w + dx + 0.05), wheel, z, 1, 1, 1, 0, 0, Math.PI / 2), smooth });
    X(cyl(wheel, wheel, 0.17, 28), '#1c1d1f', -0.115);                                                                                   // tread
    parts.push({ geometry: new THREE.TorusGeometry(wheel - 0.045, 0.045, 8, 28), color: '#232427', matrix: M(side * (w + 0.038), wheel, z, 1, 1, 1, 0, Math.PI / 2), smooth: true });   // the rounded shoulder of the tyre
    X(cyl(wheel * 0.66, wheel * 0.66, 0.02, 24), '#4a4e52', -0.03);                                                                       // brake disc, seen between the spokes
    parts.push({ geometry: new THREE.TorusGeometry(wheel * 0.68, 0.016, 6, 28), color: '#d9dcde', matrix: M(side * (w + 0.046), wheel, z, 1, 1, 1, 0, Math.PI / 2), smooth: true });   // rim lip
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + 0.3; parts.push({ geometry: box(0.022, wheel * 0.56, 0.062), color: '#b9bdc0', matrix: M(side * (w + 0.038), wheel + Math.cos(a) * wheel * 0.36, z + Math.sin(a) * wheel * 0.36, 1, 1, 1, a) });
      parts.push({ geometry: cyl(0.012, 0.012, 0.03, 6), color: '#6f7477', matrix: M(side * (w + 0.052), wheel + Math.cos(a + 0.63) * wheel * 0.17, z + Math.sin(a + 0.63) * wheel * 0.17, 1, 1, 1, 0, 0, Math.PI / 2) }); }   // spokes, wheel nuts
    X(cyl(wheel * 0.2, wheel * 0.17, 0.05, 12), '#c9cdd0', 0.0);                                                                          // hub cap
  }
  return parts;
}
function sedan() {
  const w = 0.86, parts = carBody([[-2.17, 0.62, 0.6, 0.6], [-2.1, 0.78, 0.84, 0.84], [-1.7, 0.86, 0.92, 0.92], [-1.22, 0.86, 0.95, 0.95], [-0.72, 0.86, 0.96, 1.39], [-0.15, 0.86, 0.96, 1.43], [0.38, 0.86, 0.95, 1.4],
    [0.98, 0.86, 0.93, 0.94], [1.6, 0.85, 0.87, 0.87], [2.05, 0.78, 0.76, 0.76], [2.17, 0.6, 0.6, 0.6]], { wheelbase: 2.6 });
  const P = (w2, h, d, color, x, y, z, rx = 0) => parts.push({ geometry: box(w2, h, d), color, matrix: M(x, y, z, 1, 1, 1, rx) });
  for (const sx of [-1, 1]) {
    P(0.34, 0.11, 0.05, '#dfe3e5', sx * 0.5, 0.7, 2.1); P(0.3, 0.075, 0.052, '#8d9294', sx * 0.5, 0.7, 2.101);                          // head lamps: a chrome surround, a dark housing,
    for (const dx of [-0.08, 0.09]) parts.push({ geometry: new THREE.SphereGeometry(0.05, 12, 8), color: '#fffbe6', matrix: M(sx * (0.5 + dx), 0.7, 2.118, 1, 0.8, 0.45), smooth: true });   // and two round lenses
    P(0.1, 0.07, 0.06, '#f2a23a', sx * 0.72, 0.69, 2.06);                                                                               // indicators
    P(0.3, 0.1, 0.06, '#c9302c', sx * 0.52, 0.76, -2.12); P(0.1, 0.1, 0.06, '#f2efe6', sx * 0.32, 0.76, -2.13);                         // tail lamps
    P(0.26, 0.022, 0.065, '#e8574f', sx * 0.52, 0.775, -2.122); P(0.32, 0.12, 0.02, '#c9cdd0', sx * 0.52, 0.76, -2.1);                  // their bright strip and chrome edge
    P(0.03, 0.42, 0.018, '#ffffff', sx * 0.825, 1.17, -0.18); P(0.03, 0.42, 0.03, '#15171a', sx * 0.83, 1.17, -0.18);                   // the pillar between the doors
    for (const z of [-0.2, 0.92, -1.1]) P(0.006, 0.5, 0.012, '#15171a', sx * 0.866, 0.7, z);                                             // door lines
    for (const z of [0.25, -0.75]) P(0.014, 0.025, 0.13, '#c9cccd', sx * 0.868, 0.9, z);                                                // handles
    P(0.12, 0.08, 0.16, '#ffffff', sx * 0.93, 1.0, 0.82); P(0.01, 0.06, 0.13, '#27323b', sx * 0.93, 1.0, 0.74);                          // mirrors
    P(0.02, 0.07, 3.3, '#15171a', sx * 0.862, 0.36, 0);                                                                                // sill
  }
  P(0.9, 0.1, 0.04, '#15171a', 0, 0.68, 2.165); for (let k = -3; k <= 3; k++) P(0.012, 0.08, 0.045, '#8d9294', k * 0.12, 0.68, 2.168);   // grille
  for (const z of [2.13, -2.13]) { P(1.36, 0.13, 0.1, '#ffffff', 0, 0.45, z); P(1.3, 0.03, 0.11, '#2a2c2f', 0, 0.45, z + Math.sign(z) * 0.006);                         // bumpers in the body colour with a dark strip,
    for (const sx of [-1, 1]) parts.push({ geometry: cyl(0.065, 0.065, 0.13, 10), color: '#ffffff', matrix: M(sx * 0.68, 0.45, z - Math.sign(z) * 0.015), smooth: true }); }   // rounded at the corners
  P(0.5, 0.06, 0.04, '#15171a', 0, 0.34, 2.15); for (const sx of [-1, 1]) P(0.12, 0.05, 0.03, '#fff6d0', sx * 0.56, 0.36, 2.17);                                              // lower air intake and fog lamps
  for (const sx of [-1, 1]) parts.push({ geometry: cyl(0.03, 0.03, 0.1, 8), color: '#8d9294', matrix: M(sx * 0.42, 0.3, -2.12, 1, 1, 1, Math.PI / 2), smooth: true });           // exhaust pipes
  P(0.42, 0.11, 0.02, '#f4f4f1', 0, 0.45, 2.165); P(0.42, 0.11, 0.02, '#f4f4f1', 0, 0.56, -2.165);                                     // number plates
  P(0.3, 0.02, 0.01, '#c9cccd', 0, 0.86, -2.14); P(0.02, 0.02, 0.5, '#15171a', 0.3, 0.955, 0.75, 0.0); P(0.02, 0.02, 0.5, '#15171a', -0.25, 0.955, 0.75);   // boot handle, wipers
  P(0.012, 0.3, 0.012, '#15171a', -0.6, 1.5, -0.6);                                                                                      // aerial
  const isGlass = q => q.glass || q.color === '#4a5d6e' || q.color === '#27323b';
  return { body: mergeColored(parts.filter(q => !isGlass(q))), glass: mergeColored(parts.filter(isGlass)) };
}
function keiVan() {
  const parts = carBody([[-1.7, 0.6, 0.6, 0.6], [-1.68, 0.7, 0.98, 1.62], [-1.55, 0.725, 1.0, 1.74], [-0.5, 0.73, 1.0, 1.77], [0.72, 0.73, 1.0, 1.73], [1.3, 0.72, 0.97, 1.02], [1.58, 0.69, 0.84, 0.84], [1.7, 0.56, 0.6, 0.6]],
    { wheelbase: 2.3, wheel: 0.27 });
  const P = (w2, h, d, color, x, y, z, rx = 0) => parts.push({ geometry: box(w2, h, d), color, matrix: M(x, y, z, 1, 1, 1, rx) });
  P(1.1, 0.5, 0.02, '#4a5d6e', 0, 1.36, -1.69); P(1.0, 0.05, 0.03, '#15171a', 0, 1.0, -1.7);                                           // rear window, the line of the tailgate
  for (const sx of [-1, 1]) {
    P(0.28, 0.15, 0.04, '#dfe3e5', sx * 0.44, 0.74, 1.63); parts.push({ geometry: new THREE.SphereGeometry(0.075, 10, 8), color: '#fff6d0', matrix: M(sx * 0.42, 0.74, 1.64, 1.3, 0.85, 0.45), smooth: true }); P(0.08, 0.08, 0.06, '#f2a23a', sx * 0.62, 0.73, 1.6);
    P(0.12, 0.34, 0.05, '#c9302c', sx * 0.6, 0.86, -1.7); P(0.12, 0.08, 0.055, '#f2a23a', sx * 0.6, 1.06, -1.7);
    for (const z of [-0.5, 0.42, -1.5]) P(0.006, 0.7, 0.012, '#15171a', sx * 0.736, 0.72, z);
    for (const z of [0.25, -0.62]) P(0.014, 0.025, 0.12, '#c9cccd', sx * 0.738, 0.95, z);
    for (const z of [-0.5, 0.42]) P(0.03, 0.72, 0.03, '#15171a', sx * 0.7, 1.38, z);                                                    // pillars
    P(0.1, 0.13, 0.14, '#15171a', sx * 0.8, 1.2, 1.0); P(0.02, 0.06, 2.6, '#15171a', sx * 0.732, 0.36, 0);
    P(0.02, 0.02, 2.2, '#c9cccd', sx * 0.6, 1.8, -0.4);                                                                               // roof rails
  }
  P(0.7, 0.08, 0.04, '#15171a', 0, 0.9, 1.6); P(1.1, 0.1, 0.06, '#2a2c2f', 0, 0.42, 1.69); P(1.16, 0.1, 0.06, '#2a2c2f', 0, 0.42, -1.69);
  P(0.36, 0.14, 0.02, '#f1d24a', 0, 0.45, 1.705); P(0.36, 0.14, 0.02, '#f1d24a', 0, 0.56, -1.725); P(0.2, 0.03, 0.02, '#c9cccd', 0, 0.78, -1.715);
  const isGlass = q => q.glass || q.color === '#4a5d6e' || q.color === '#27323b';
  return { body: mergeColored(parts.filter(q => !isGlass(q))), glass: mergeColored(parts.filter(isGlass)) };
}
function bicycle() {
  // A town bicycle, the kind parked outside every Japanese house: step-through frame, mudguards, a wire basket in front, a rack behind,
  // chain guard, pedals, stand, bell and lamp. The front is +z. White parts take the paint colour of each bicycle.
  const yAxis = new THREE.Vector3(0, 1, 0), R = 0.33, zf = 0.54, zr = -0.52, dark = '#232527', metal = '#b9bdc0';
  const tube = (a, b, r, color = '#ffffff', n = 5) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
    return { geometry: cyl(r, r, len, n), color, matrix: new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(yAxis, d.normalize()), new THREE.Vector3(1, 1, 1)), smooth: true }; };
  const wheel = z => [{ geometry: new THREE.TorusGeometry(R, 0.022, 5, 22), color: dark, matrix: M(0, R + 0.02, z, 1, 1, 1, 0, Math.PI / 2), smooth: true }, { geometry: new THREE.TorusGeometry(R - 0.028, 0.008, 3, 22), color: metal, matrix: M(0, R + 0.02, z, 1, 1, 1, 0, Math.PI / 2) },
    ...[0, 1, 2, 3].map(k => { const a = k * Math.PI / 4; return tube([0, R + 0.02 - Math.sin(a) * (R - 0.03), z - Math.cos(a) * (R - 0.03)], [0, R + 0.02 + Math.sin(a) * (R - 0.03), z + Math.cos(a) * (R - 0.03)], 0.003, metal, 3); }),
    { geometry: cyl(0.025, 0.025, 0.1, 8), color: metal, matrix: M(0, R + 0.02, z, 1, 1, 1, 0, 0, Math.PI / 2) }];
  const guard = (z, from, arc) => ({ geometry: new THREE.TorusGeometry(R + 0.035, 0.016, 3, 8, arc), color: '#ffffff', matrix: M(0, R + 0.02, z, 1.6, 1, 1, from, Math.PI / 2), smooth: true });
  const cy = R + 0.02, bb = [0, 0.3, -0.08], seat = [0, 0.86, -0.3], head = [0, 0.86, 0.36], hub = z => [0, cy, z];
  const basket = [];                                                                                         // wire basket: a rim, a floor and uprights
  { const y0 = 0.74, y1 = 0.98, z0 = 0.5, z1 = 0.82, w = 0.17; for (const y of [y0, y1]) { basket.push(tube([-w, y, z0], [w, y, z0], 0.006, metal, 4), tube([-w, y, z1], [w, y, z1], 0.006, metal, 4), tube([-w, y, z0], [-w, y, z1], 0.006, metal, 4), tube([w, y, z0], [w, y, z1], 0.006, metal, 4)); }
    for (let k = 0; k <= 3; k++) { const x = -w + k * w * 2 / 3, z = z0 + k * (z1 - z0) / 3; basket.push(tube([x, y0, z0], [x, y1, z0], 0.004, metal, 3), tube([x, y0, z1], [x, y1, z1], 0.004, metal, 3), tube([-w, y0, z], [-w, y1, z], 0.004, metal, 3), tube([w, y0, z], [w, y1, z], 0.004, metal, 3), tube([x, y0, z0], [x, y0, z1], 0.004, metal, 3)); } }
  return mergeColored([...wheel(zf), ...wheel(zr), guard(zf, -0.5, 2.6), guard(zr, 0.2, 2.9),
    tube(bb, head.map((v, i) => i === 1 ? v - 0.2 : v), 0.02), tube(bb, seat, 0.02), tube(bb, hub(zr), 0.014), tube(seat.map((v, i) => i === 1 ? v - 0.22 : v), hub(zr), 0.012), tube([0, 0.5, -0.02], [0, 0.72, 0.33], 0.016),   // frame
    tube([0, 0.98, 0.33], hub(zf), 0.016), tube(seat, [0, 0.98, -0.33], 0.014, metal), tube([0, 0.98, 0.33], [0, 1.07, 0.3], 0.014, metal),                                                                              // fork, seat post, stem
    tube([-0.27, 1.06, 0.2], [-0.1, 1.08, 0.31], 0.011, metal), tube([0.27, 1.06, 0.2], [0.1, 1.08, 0.31], 0.011, metal), tube([-0.1, 1.08, 0.31], [0.1, 1.08, 0.31], 0.011, metal),                                     // handlebar
    tube([-0.3, 1.055, 0.13], [-0.27, 1.06, 0.2], 0.016, dark), tube([0.3, 1.055, 0.13], [0.27, 1.06, 0.2], 0.016, dark),                                                                                                 // grips
    { geometry: new THREE.SphereGeometry(0.11, 10, 6), color: dark, matrix: M(0, 1.0, -0.34, 0.8, 0.4, 1.25), smooth: true },                                                                                             // saddle
    { geometry: cyl(0.03, 0.03, 0.025, 10), color: metal, matrix: M(-0.14, 1.09, 0.25) }, { geometry: cyl(0.035, 0.045, 0.06, 8), color: '#e9e6dc', matrix: M(0, 0.7, 0.47, 1, 1, 1, Math.PI / 2) },                      // bell, lamp
    ...basket, tube([0, 0.86, 0.36], [0, 0.76, 0.52], 0.008, metal),
    tube([-0.07, 0.72, -0.86], [-0.07, 0.72, -0.4], 0.007, metal), tube([0.07, 0.72, -0.86], [0.07, 0.72, -0.4], 0.007, metal), tube([-0.07, 0.72, -0.86], [0.07, 0.72, -0.86], 0.007, metal), tube([0, 0.72, -0.62], [0, 0.72, -0.4], 0.007, metal),
    tube([-0.07, 0.72, -0.82], [-0.05, cy, zr], 0.006, metal), tube([0.07, 0.72, -0.82], [0.05, cy, zr], 0.006, metal),                                                                                                   // rack
    { geometry: box(0.02, 0.1, 0.5), color: '#ffffff', matrix: M(0.045, 0.33, -0.3, 1, 1, 1, 0.1) }, { geometry: cyl(0.085, 0.085, 0.012, 12), color: metal, matrix: M(0.04, 0.3, -0.08, 1, 1, 1, 0, 0, Math.PI / 2) },     // chain guard, chainring
    tube([0.05, 0.3, -0.08], [0.09, 0.16, -0.02], 0.008, metal), tube([-0.05, 0.3, -0.08], [-0.09, 0.44, -0.14], 0.008, metal), { geometry: box(0.09, 0.02, 0.06), color: dark, matrix: M(0.13, 0.16, -0.02) }, { geometry: box(0.09, 0.02, 0.06), color: dark, matrix: M(-0.13, 0.44, -0.14) },   // cranks, pedals
    tube([-0.06, cy - 0.05, zr + 0.03], [-0.17, 0.01, zr - 0.1], 0.008, metal), tube([0.06, cy - 0.05, zr + 0.03], [0.17, 0.01, zr - 0.1], 0.008, metal),                                                                  // stand
    { geometry: box(0.07, 0.035, 0.012), color: '#c9302c', matrix: M(0, 0.62, -0.9) }]);
}
function utilityPole() {
  const stripes = [0, 1, 2, 3].map(i => ({ geometry: cyl(0.165, 0.165, 0.22, 8), color: i % 2 ? '#1f1f1f' : '#e8c12f', matrix: M(0, 0.5 + i * 0.22, 0) }));
  return mergeColored([{ geometry: cyl(0.105, 0.15, 9.2, 8), gradient: ['#7d776b', '#948e82'], matrix: M(0, 4.6, 0), smooth: true }, ...stripes,
    { geometry: box(1.8, 0.09, 0.09), color: '#5f5a52', matrix: M(0, 8.5, 0) }, { geometry: box(1.3, 0.09, 0.09), color: '#5f5a52', matrix: M(0, 7.7, 0) }, { geometry: box(0.9, 0.08, 0.08), color: '#5f5a52', matrix: M(0, 6.3, 0) },
    ...[-0.8, -0.3, 0.3, 0.8].map(x => ({ geometry: cyl(0.045, 0.06, 0.16, 6), color: '#e9e6dc', matrix: M(x, 8.62, 0) })),
    { geometry: cyl(0.23, 0.23, 0.62, 10), gradient: ['#8f9596', '#b3b8b8'], matrix: M(0.38, 7.0, 0), smooth: true }, { geometry: box(0.3, 0.05, 0.05), color: '#5f5a52', matrix: M(0.2, 7.25, 0) },
    // the transformer is not a bare can: a lid with three bushings, cooling fins round the outer side, a band, and the two hangers that hold it to the pole
    { geometry: cyl(0.245, 0.245, 0.045, 12), color: '#7e8485', matrix: M(0.38, 7.33, 0) }, { geometry: cyl(0.235, 0.235, 0.03, 12), color: '#7e8485', matrix: M(0.38, 6.86, 0) }, { geometry: cyl(0.2, 0.22, 0.05, 12), color: '#8a9091', matrix: M(0.38, 6.67, 0) },
    ...[-0.1, 0, 0.1].map(z => ({ geometry: cyl(0.028, 0.04, 0.15, 6), color: '#e9e6dc', matrix: M(0.42, 7.42, z) })), ...[-0.1, 0, 0.1].map(z => ({ geometry: cyl(0.05, 0.05, 0.02, 6), color: '#e9e6dc', matrix: M(0.42, 7.4, z) })),
    ...[-1.2, -0.72, -0.24, 0.24, 0.72, 1.2].map(a2 => ({ geometry: box(0.1, 0.4, 0.016), color: '#9aa0a1', matrix: M(0.38 + Math.cos(a2) * 0.27, 7.02, Math.sin(a2) * 0.27, 1, 1, 1, 0, -a2, 0) })),
    { geometry: box(0.2, 0.04, 0.3), color: '#5f5a52', matrix: M(0.16, 6.8, 0) }, { geometry: box(0.012, 0.16, 0.12), color: '#f1d23a', matrix: M(0.615, 7.0, 0) },
    { geometry: box(0.06, 0.06, 0.9), color: '#5f5a52', matrix: M(0, 5.6, 0.45) }, { geometry: box(0.2, 0.08, 0.34), color: '#f4f0df', matrix: M(0, 5.52, 0.85) },
    { geometry: box(0.02, 0.5, 0.28), color: '#f3f1ea', matrix: M(0.14, 2.0, 0) },
    // more of what a real pole carries: arm braces, cut-out fuses, a low-voltage rack, cable closures, a second arm, step bolts, a cap
    ...[-1, 1].map(sx => ({ geometry: box(0.03, 0.62, 0.03), color: '#5f5a52', matrix: M(sx * 0.3, 8.22, 0.05, 1, 1, 1, 0, 0, sx * 0.9) })),
    ...[-0.5, 0, 0.5].map(x => ({ geometry: cyl(0.04, 0.05, 0.3, 6), color: '#e9e6dc', matrix: M(x, 8.18, -0.14) })),
    ...[-0.55, 0.1, 0.55].map(x => ({ geometry: cyl(0.035, 0.045, 0.12, 6), color: '#e9e6dc', matrix: M(x, 7.8, 0) })),
    { geometry: cyl(0.09, 0.09, 0.55, 8), color: '#1f2224', matrix: M(0.42, 6.22, 0.35, 1, 1, 1, Math.PI / 2) }, { geometry: box(0.24, 0.3, 0.14), color: '#3a3d40', matrix: M(-0.2, 6.0, 0) },
    { geometry: box(0.05, 0.05, 0.36), color: '#5f5a52', matrix: M(0, 7.5, 0.1) }, { geometry: cyl(0.11, 0.11, 0.05, 8), color: '#6b665c', matrix: M(0, 9.22, 0) },
    ...[0, 1, 2, 3, 4, 5].map(i => ({ geometry: box(0.2, 0.025, 0.025), color: '#8a8478', matrix: M((i % 2 ? 0.2 : -0.2), 2.6 + i * 0.45, 0) })),
    { geometry: box(0.36, 0.42, 0.02), color: '#f1d23a', matrix: M(0, 1.75, 0.16) },
    // the plates are not blank: the address plate has its coloured head and lines of writing, the yellow one a black frame and bold characters, and steel bands hold both to the pole
    { geometry: box(0.006, 0.1, 0.26), color: '#2f66b0', matrix: M(0.152, 2.19, 0) }, ...[[2.09, 0.2], [2.04, 0.17], [1.99, 0.2], [1.94, 0.12], [1.86, 0.2], [1.81, 0.09]].map(([y, w]) => ({ geometry: box(0.006, 0.016, w), color: '#34383b', matrix: M(0.152, y, (0.2 - w) / 2) })),
    ...[[0, 1.955, 0.36, 0.014], [0, 1.545, 0.36, 0.014], [-0.173, 1.75, 0.014, 0.42], [0.173, 1.75, 0.014, 0.42]].map(([x, y, w, h]) => ({ geometry: box(w, h, 0.006), color: '#1f1f1f', matrix: M(x, y, 0.172) })),
    ...[[-0.11, 1.87, 0.07], [-0.02, 1.87, 0.05], [0.07, 1.87, 0.09], [-0.09, 1.79, 0.1], [0.05, 1.79, 0.12], [-0.06, 1.71, 0.16], [0.1, 1.71, 0.06]].map(([x, y, w]) => ({ geometry: box(w, 0.038, 0.006), color: '#1f1f1f', matrix: M(x, y, 0.172) })),
    { geometry: box(0.3, 0.05, 0.006), color: '#b23a32', matrix: M(0, 1.62, 0.172) }, { geometry: box(0.2, 0.016, 0.007), color: '#f4f0df', matrix: M(0, 1.62, 0.173) },
    ...[2.2, 1.82, 1.92, 1.58].map(y => ({ geometry: cyl(0.158, 0.16, 0.022, 10), color: '#a9adab', matrix: M(0, y, 0) }))]);
}
function streetLamp() {
  // A road lamp as it really stands: a flange bolted to a footing, a thicker lower sleeve with a service hatch, a tapered pole,
  // an arm that curves out over the road, and a flat LED head at its end. Every part touches the next (the old one had a gap at both ends of the arm).
  const arm = [[5.55, 0], [5.95, -0.08], [6.22, -0.32], [6.36, -0.7], [6.38, -1.08]], pipes = [];
  for (let i = 0; i + 1 < arm.length; i++) { const [y0, z0] = arm[i], [y1, z1] = arm[i + 1], len = Math.hypot(y1 - y0, z1 - z0);
    pipes.push({ geometry: cyl(0.04, 0.048, len + 0.04, 7), color: '#4a5154', matrix: M(0, (y0 + y1) / 2, (z0 + z1) / 2, 1, 1, 1, Math.atan2(z1 - z0, y1 - y0)), smooth: true }); }
  return mergeColored([
    { geometry: cyl(0.2, 0.22, 0.5, 10), color: '#9d9b94', matrix: M(0, -0.2, 0) },                                                       // concrete footing (goes into the ground, so nothing shows on a slope)
    { geometry: cyl(0.17, 0.17, 0.03, 10), color: '#3a4043', matrix: M(0, 0.065, 0) }, ...[0, 1, 2, 3].map(i => ({ geometry: cyl(0.018, 0.018, 0.05, 5), color: '#8d9497', matrix: M(Math.cos(i * Math.PI / 2 + 0.8) * 0.135, 0.1, Math.sin(i * Math.PI / 2 + 0.8) * 0.135) })),
    { geometry: cyl(0.095, 0.11, 1.1, 10), color: '#3a4043', matrix: M(0, 0.62, 0), smooth: true }, { geometry: box(0.09, 0.3, 0.02), color: '#4d5457', matrix: M(0, 0.7, 0.1) },
    { geometry: cyl(0.1, 0.1, 0.04, 10), color: '#2f3437', matrix: M(0, 1.18, 0) },
    { geometry: cyl(0.052, 0.085, 4.45, 9), gradient: ['#3f4649', '#586064'], matrix: M(0, 3.4, 0), smooth: true },
    { geometry: box(0.03, 0.34, 0.22), color: '#f3f1ea', matrix: M(0.075, 2.1, 0) }, { geometry: box(0.03, 0.1, 0.22), color: '#2d6fb0', matrix: M(0.078, 2.2, 0) },   // the number plate strapped to the pole
    { geometry: cyl(0.062, 0.062, 0.05, 8), color: '#8d9497', matrix: M(0, 2.3, 0) }, { geometry: cyl(0.062, 0.062, 0.05, 8), color: '#8d9497', matrix: M(0, 1.92, 0) },
    ...pipes,
    // the fittings a real one carries: a collar where the arm leaves the pole, the control box of the lamp with its conduit down the pole, a
    // pair of brackets for street banners with their tie rods, and reflective tape near the foot
    { geometry: cyl(0.07, 0.07, 0.09, 10), color: '#2f3437', matrix: M(0, 5.56, 0) }, { geometry: cyl(0.058, 0.058, 0.03, 10), color: '#7d8588', matrix: M(0, 5.62, 0) },
    { geometry: box(0.15, 0.24, 0.09), color: '#b9bdbe', matrix: M(0, 3.05, -0.1) }, { geometry: box(0.16, 0.012, 0.1), color: '#8a9092', matrix: M(0, 3.175, -0.1) }, { geometry: box(0.024, 1.75, 0.024), color: '#5d6467', matrix: M(0.045, 2.05, -0.085) },
    ...[4.05, 4.95].flatMap(h => [{ geometry: box(0.5, 0.022, 0.022), color: '#4a5154', matrix: M(0.3, h, 0) }, { geometry: cyl(0.02, 0.02, 0.03, 6), color: '#8d9497', matrix: M(0.55, h, 0, 1, 1, 1, 0, 0, Math.PI / 2) }, { geometry: cyl(0.066, 0.066, 0.035, 8), color: '#2f3437', matrix: M(0, h, 0) }]),
    { geometry: box(0.36, 0.008, 0.008), color: '#6d7477', matrix: M(0.2, 5.08, 0, 1, 1, 1, 0, 0, 0.42) },
    { geometry: cyl(0.098, 0.1, 0.07, 10), color: '#e8c532', matrix: M(0, 1.02, 0) }, { geometry: cyl(0.1, 0.102, 0.07, 10), color: '#e8c532', matrix: M(0, 0.86, 0) },
    { geometry: cyl(0.055, 0.055, 0.2, 7), color: '#2f3437', matrix: M(0, 6.375, -1.14, 1, 1, 1, Math.PI / 2) },                                // the joint where the head is clamped to the arm
    { geometry: box(0.3, 0.085, 0.78), color: '#3f4649', matrix: M(0, 6.37, -1.6, 1, 1, 1, 0.07) }, { geometry: box(0.24, 0.05, 0.36), color: '#343a3d', matrix: M(0, 6.43, -1.42, 1, 1, 1, 0.07) },
    { geometry: box(0.24, 0.025, 0.56), color: '#fff7dc', matrix: M(0, 6.318, -1.66, 1, 1, 1, 0.07) }]);
}
function trafficLight() {                                                                 // the arm points to +x (the carriageway) and the lamp to +z (towards oncoming cars)
  // A Japanese signal: a tapered steel pole on a bolted flange, an arm with a brace, a horizontal three-lamp head (green on the left, red on the right)
  // with a visor over each lamp and a back plate, a walker's signal lower on the pole, a push-button box, a control cabinet and the junction's name plate.
  const steel = '#9a9ea0', body = '#b4b9ba', hx = 3.1, hy = 5.6;
  // Each lamp: a black bezel set into the housing, the dark face of the unlit LED unit (nearly black, with only a trace of its colour), and a
  // thin hood over the top half, grey outside like the housing.
  const lamp = (x, color) => [
    { geometry: cyl(0.168, 0.168, 0.03, 20), color: '#1c1e20', matrix: M(hx + x, hy, 0.085, 1, 1, 1, Math.PI / 2) },
    { geometry: cyl(0.15, 0.15, 0.012, 20), color: shade(color, -0.84), matrix: M(hx + x, hy, 0.098, 1, 1, 1, Math.PI / 2) },
    { geometry: new THREE.CylinderGeometry(0.172, 0.178, 0.2, 14, 1, true, Math.PI - 1.2, 2.4), color: '#a9aeb0', matrix: M(hx + x, hy, 0.19, 1, 1, 1, Math.PI / 2), smooth: true },
    { geometry: new THREE.CylinderGeometry(0.166, 0.172, 0.195, 14, 1, true, Math.PI - 1.2, 2.4), color: '#232628', matrix: M(hx + x, hy, 0.188, 1, 1, 1, Math.PI / 2), smooth: true }];
  const walk = (y, color, lit) => [{ geometry: box(0.24, 0.24, 0.02), color: lit ? color : shade(color, -0.84), matrix: M(0, y, 0.335) }, { geometry: box(0.3, 0.02, 0.14), color: '#3a3f42', matrix: M(0, y + 0.14, 0.39) }];
  return mergeColored([
    { geometry: cyl(0.2, 0.22, 0.5, 10), color: '#9d9b94', matrix: M(0, -0.2, 0) }, { geometry: cyl(0.19, 0.19, 0.03, 10), color: '#7f8486', matrix: M(0, 0.065, 0) },
    ...[0, 1, 2, 3, 4, 5].map(i => ({ geometry: cyl(0.018, 0.018, 0.05, 5), color: '#5f6466', matrix: M(Math.cos(i * Math.PI / 3) * 0.155, 0.1, Math.sin(i * Math.PI / 3) * 0.155) })),
    { geometry: cyl(0.075, 0.125, 6.3, 10), gradient: ['#8c9092', '#a7abad'], matrix: M(0, 3.2, 0), smooth: true }, { geometry: cyl(0.08, 0.08, 0.04, 10), color: '#7f8486', matrix: M(0, 6.36, 0) },
    { geometry: cyl(0.055, 0.07, 3.75, 8), color: steel, matrix: M(1.875, 5.95, 0, 1, 1, 1, 0, 0, Math.PI / 2), smooth: true },                                   // arm
    { geometry: cyl(0.025, 0.025, 2.0, 6), color: steel, matrix: M(0.95, 5.42, 0, 1, 1, 1, 0, 0, Math.PI / 2 - 0.56) },                                         // brace
    { geometry: cyl(0.09, 0.09, 0.16, 8), color: '#7f8486', matrix: M(0, 5.95, 0) }, { geometry: cyl(0.09, 0.09, 0.1, 8), color: '#7f8486', matrix: M(0, 4.9, 0) },
    ...[-0.42, 0.42].map(x => ({ geometry: cyl(0.022, 0.022, 0.2, 5), color: steel, matrix: M(hx + x, 5.85, 0) })),                                                // hangers
    // the head: a slim housing with rounded ends and no back plate (a Japanese signal has none), a seam where its front opens, and the cable box behind
    { geometry: box(0.86, 0.44, 0.16), color: body, matrix: M(hx, hy, 0) }, ...[-1, 1].map(e => ({ geometry: cyl(0.22, 0.22, 0.16, 16), color: body, matrix: M(hx + e * 0.43, hy, 0, 1, 1, 1, Math.PI / 2), smooth: true })),
    { geometry: box(0.9, 0.012, 0.165), color: '#8d9294', matrix: M(hx, hy - 0.221, 0) }, { geometry: box(0.3, 0.2, 0.07), color: '#a4a9ab', matrix: M(hx, hy + 0.05, -0.11) },
    ...lamp(-0.4, '#2fd08a'), ...lamp(0, '#e8bb3a'), ...lamp(0.4, '#e04a35'),   // all dark here: the lamp that is lit is drawn by the signal controller (buildProps)
    { geometry: box(0.95, 0.26, 0.02), color: '#f4f4f1', matrix: M(1.6, 5.68, 0.02) }, { geometry: box(0.85, 0.045, 0.022), color: '#2d6fb0', matrix: M(1.6, 5.72, 0.024) }, { geometry: box(0.6, 0.03, 0.022), color: '#2d6fb0', matrix: M(1.6, 5.62, 0.024) },   // name plate
    { geometry: box(0.32, 0.66, 0.2), color: body, matrix: M(0, 2.75, 0.22) }, ...walk(2.9, '#e04a35', false), ...walk(2.6, '#2fd08a', false),                       // walker's signal
    { geometry: box(0.05, 0.05, 0.14), color: steel, matrix: M(0, 2.75, 0.1) },
    { geometry: box(0.14, 0.22, 0.09), color: '#e9c01f', matrix: M(0, 1.2, 0.15) }, { geometry: cyl(0.03, 0.03, 0.02, 8), color: '#c9302c', matrix: M(0, 1.17, 0.2, 1, 1, 1, Math.PI / 2) }, { geometry: box(0.11, 0.06, 0.005), color: '#f4f4f1', matrix: M(0, 1.26, 0.197) },   // push button
    { geometry: box(0.42, 0.72, 0.3), color: '#c3c7c5', matrix: M(-0.02, 1.75, -0.24) }, { geometry: box(0.36, 0.62, 0.01), color: '#aeb3b1', matrix: M(-0.02, 1.75, -0.395) }, { geometry: box(0.46, 0.03, 0.34), color: '#9a9ea0', matrix: M(-0.02, 2.12, -0.24) }]);   // control cabinet
}
function stopSign() {
  // The red inverted triangle with its white edge, on a post with a cap, two clamps and a foot; grey on the back.
  const tri = new THREE.Shape([new THREE.Vector2(-0.4, 0.35), new THREE.Vector2(0.4, 0.35), new THREE.Vector2(0, -0.35)]);
  const inner = new THREE.Shape([new THREE.Vector2(-0.33, 0.31), new THREE.Vector2(0.33, 0.31), new THREE.Vector2(0, -0.27)]);
  const red = new THREE.ShapeGeometry(inner); red.translate(0, 2.35, 0.012);
  const white = new THREE.ShapeGeometry(tri); white.translate(0, 2.35, 0.006);
  const back = new THREE.ShapeGeometry(tri); back.rotateY(Math.PI); back.translate(0, 2.35, 0);
  const mark = (x, y, w, h) => ({ geometry: box(w, h, 0.004), color: '#f4f4f2', matrix: M(x, 2.35 + y, 0.016) });
  return mergeColored([{ geometry: cyl(0.035, 0.035, 2.75, 8), color: '#c9cccd', matrix: M(0, 1.36, -0.04), smooth: true }, { geometry: cyl(0.04, 0.04, 0.03, 8), color: '#9a9ea0', matrix: M(0, 2.75, -0.04) },
    { geometry: cyl(0.07, 0.07, 0.03, 8), color: '#9a9ea0', matrix: M(0, 0.015, -0.04) },
    ...[2.55, 2.2].map(y => ({ geometry: box(0.1, 0.035, 0.05), color: '#8d9294', matrix: M(0, y, -0.03) })),
    { geometry: white, color: '#f4f4f2' }, { geometry: red, color: '#cf2e2e' }, { geometry: back, color: '#a9adaf' },
    // the three characters of the word on the sign, as blocks of strokes
    mark(-0.17, 0.17, 0.02, 0.13), mark(-0.13, 0.13, 0.07, 0.02), mark(-0.17, 0.1, 0.11, 0.02), mark(-0.2, 0.17, 0.02, 0.09),
    mark(0, 0.2, 0.1, 0.02), mark(0, 0.15, 0.02, 0.1), mark(-0.035, 0.11, 0.05, 0.02), mark(0.04, 0.13, 0.02, 0.06),
    mark(0.15, 0.17, 0.02, 0.13), mark(0.19, 0.18, 0.06, 0.02), mark(0.2, 0.12, 0.05, 0.02), mark(0.21, 0.15, 0.02, 0.07)]);
}
function curveMirror() {
  // An orange post with a striped foot, an arm, and a round convex mirror in an orange shell with a hood over it and a label plate under it.
  const tilt = Math.PI / 2 - 0.2;
  return mergeColored([{ geometry: cyl(0.042, 0.048, 3.3, 8), color: '#e57a22', matrix: M(0, 1.65, 0), smooth: true }, { geometry: cyl(0.046, 0.046, 0.03, 8), color: '#b85f18', matrix: M(0, 3.31, 0) },
    { geometry: cyl(0.08, 0.08, 0.03, 8), color: '#9a9ea0', matrix: M(0, 0.015, 0) },
    ...[0, 1, 2].map(i => ({ geometry: cyl(0.05, 0.05, 0.14, 8), color: i % 2 ? '#f4f4f1' : '#22262a', matrix: M(0, 0.45 + i * 0.14, 0) })),
    { geometry: box(0.05, 0.05, 0.2), color: '#b85f18', matrix: M(0, 2.8, 0.1) }, { geometry: box(0.12, 0.06, 0.06), color: '#8d9294', matrix: M(0, 2.8, 0) },
    { geometry: new THREE.SphereGeometry(0.43, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), color: '#e57a22', matrix: M(0, 2.8, 0.17, 1, 0.28, 1, tilt + Math.PI), smooth: true },          // the shell behind the glass
    { geometry: cyl(0.43, 0.43, 0.04, 20), color: '#e57a22', matrix: M(0, 2.8, 0.2, 1, 1, 1, tilt) },
    { geometry: new THREE.SphereGeometry(0.39, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2), gradient: ['#7f97a5', '#e6eff3'], matrix: M(0, 2.795, 0.215, 1, 0.16, 1, tilt), smooth: true }, // the convex glass
    { geometry: new THREE.CylinderGeometry(0.45, 0.45, 0.2, 14, 1, true, Math.PI - 1.2, 2.4), color: '#e57a22', matrix: M(0, 2.82, 0.3, 1, 1, 1, tilt), smooth: true },                           // hood
    { geometry: box(0.34, 0.1, 0.012), color: '#f4f4f1', matrix: M(0, 2.27, 0.14) }, { geometry: box(0.26, 0.02, 0.014), color: '#22262a', matrix: M(0, 2.27, 0.142) }]);
}
function guardrail() {                                                                     // one 2 m section of pedestrian guard pipe
  // A post with a cap and a foot plate at the start of each section, three rails held by clamps, and a band of reflector on the post.
  const white = '#eef0ef', rail = (y, r) => ({ geometry: cyl(r, r, 2, 5), color: '#f5f6f5', matrix: M(0, y, 0, 1, 1, 1, Math.PI / 2), smooth: true });
  return mergeColored([{ geometry: cyl(0.045, 0.045, 0.95, 6), color: white, matrix: M(0, 0.4, -1), smooth: true },
    { geometry: cyl(0.02, 0.047, 0.035, 6), color: white, matrix: M(0, 0.892, -1), smooth: true },
    { geometry: box(0.16, 0.025, 0.16), color: '#c9cccb', matrix: M(0, 0.012, -1) },
    { geometry: cyl(0.048, 0.048, 0.07, 6), color: '#e4b21f', matrix: M(0, 0.62, -1) },
    rail(0.78, 0.03), rail(0.5, 0.024), rail(0.24, 0.024),
    ...[0.78, 0.5, 0.24].map(y => ({ geometry: box(0.085, 0.085, 0.08), color: '#d3d6d5', matrix: M(0, y, -0.93) }))]);
}

// ---------------------------------------------------------------------------
// Lot edges: in front of houses set back from the road, a block wall, hedge or low fence (left open at the entrance).
// Where one is placed it is written into surface.block and cannot be walked through (low enough to jump).
export function buildLotEdges(scene, preset, surface, lots = []) {
  const snowy = preset.conditions?.weather === 'snow';
  const spec = preset.props.lotEdge, group = new THREE.Group(); group.name = 'Lot edges';
  if (!spec || (!lots.length&&!surface.sites?.hedges.length)) return group;
  const cellSize = 14, hash = new Map(), keyOf = (x, z) => Math.floor(x / cellSize) + ',' + Math.floor(z / cellSize);
  lots.forEach((lot, id) => { lot.id = id; const k = keyOf(lot.x, lot.z); (hash.get(k) || hash.set(k, []).get(k)).push(lot); });
  const nearest = (x, z) => {
    let best = null, bestD = 16;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const lot of hash.get(keyOf(x + i * cellSize, z + j * cellSize)) || []) { const d = Math.hypot(lot.x - x, lot.z - z); if (d < bestD) { bestD = d; best = lot; } }
    return best;
  };
  const junctions = findJunctions(scene), grid = surface.grid, half = scene.size / 2 - 2, batch = new Batch(), fine = new FineBatch(batch, { range: 80 });
  const styles = { block: { h: 1.15, t: 0.07, color: '#b7b4ab', cap: '#9c998f' }, hedge: { h: 1.0, t: 0.24, color: '#4f8a46' }, fence: { h: 0.85, t: 0.03, color: '#ebe9e2' }, wood: { h: 1.3, t: 0.03, color: '#6b5443' } };
  const bump = (x, z) => ((hash2(Math.round(x * 2), Math.round(z * 2)) % 100) / 100 - 0.5) * 0.2;                       // a clipped hedge is never dead level
  const names = spec.styles || ['block', 'hedge', 'fence'];
  const railLines = scene.roads.filter(r => r.kind === 'rail').map(r => r.points);   // no wall or hedge right beside a railway: that is where the level-crossing posts and the track fence stand (a hedge used to run through a crossing post)
  let count = 0;
  for (const road of scene.roads) {
    if (!spec.roads.includes(road.kind) || road.bridge) continue;
    for (const side of [-1, 1]) {
      const offset = road.width / 2 + (road.sidewalk || 0) + 0.8;
      let run = [], runLot = null;
      const flush = () => {
        if (run.length >= 3 && runLot) {
          const garden=runLot.recessed && runLot.front;
          const st = garden ? { h:1.06, t:.09 } : styles[names[(runLot.seed >>> 3) % names.length]] || styles.block;
          for (let i = 1; i < run.length; i++) {
            const [ax, az] = run[i - 1], [bx, bz] = run[i], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, ya = surface.heightAt(ax, az), yb = surface.heightAt(bx, bz), y = Math.min(ya, yb), top = Math.max(ya, yb) + st.h;
            // built on a slant between the ground heights at both ends, so it does not step on a slope
            const wall = (key, t, h0, h1) => {
              const px = -dz * t, pz = dx * t, c = (x, z, yy, s) => [x + px * s, yy, z + pz * s], u = len / 1.6;
              for (const s2 of [-1, 1]) batch.quad(key, c(ax, az, ya + h1, s2), c(bx, bz, yb + h1, s2), c(bx, bz, yb + h0, s2), c(ax, az, ya + h0, s2), [0, 0, u, (h1 - h0) / 1.6]);
              batch.quad(key, c(ax, az, ya + h1, -1), c(bx, bz, yb + h1, -1), c(bx, bz, yb + h1, 1), c(ax, az, ya + h1, 1), [0, 0, u, t * 2 / 1.6]);
            };
            if (garden) {
              wall('cast',st.t,-.18,st.h);
              wall('c|#858078',st.t+.008,st.h,st.h+.024);
              const rand=rng(hash2(Math.round(ax*31),Math.round(az*31)));
              const nx=run[i][2],nz=run[i][3];
              // Keep the bed inside the setback on the house side of the pavement.
              for(let j=0;j<28;j++) {
                const t=rand(), a=rand()*Math.PI*2, r=.12+.14*rand();
                const h=.09+.23*rand(), out=.18+.14*rand();
                const x=ax+(bx-ax)*t-nx*out, z=az+(bz-az)*t-nz*out, y=ya+(yb-ya)*t+h;
                const tx=Math.cos(a)*r,tz=Math.sin(a)*r;
                batch.quad('garden',[x-tx,y-r,z-tz],[x+tx,y-r,z+tz],
                  [x+tx+tz*.55,y+r,z+tz-tx*.55],[x-tx+tz*.55,y+r,z-tz-tx*.55]);
              }
              if(i===1 || i===run.length-1){
                const x=(ax+bx)/2,z=(az+bz)/2, y=(ya+yb)/2;
                const plate=(key,h,off,w,l,d)=>fine.box(key,x-nx*off,y+h,z-nz*off,dx,dz,w,l,d);
                const a=runLot.entry;
                if(Math.hypot(x-a[0],z-a[1])<4.7){
                  plate('c|#343333',.76,.14,.216,.141,.069);
                  plate('c|#151619',.82,.218,.17,.016,.012);
                  plate('c|#68625d',.85,.224,.19,.009,.028);
                  plate('c|#202125',.99,.11,.051,.065,.027);
                } else {
                  const px=x+nx*.37,pz=z+nz*.37;
                  if((px-garden.x)*garden.nx+(pz-garden.z)*garden.nz>.78){
                    for(let k=0;k<3;k++){
                      const ox=(k-1)*.14;
                      fine.prism('c|#594535',px+dx*ox,y,y+2.28+k*.42,pz+dz*ox,.042,6,.017);
                    }
                    for(let k=0;k<230;k++){
                      const a=rand()*Math.PI*2, r=Math.sqrt(rand()), h=rand()*2-1;
                      const w=.22+rand()*.23, t=r*Math.sqrt(1-h*h);
                      const xx=px+Math.sin(a)*t*1.21,zz=pz+Math.cos(a)*t*.92,yy=y+2.76+h*1.39;
                      const bx=Math.sin(k*2.4)*w,bz=Math.cos(k*2.4)*w;
                      batch.quad('garden',[xx-bx,yy-w,zz-bz],[xx+bx,yy-w,zz+bz],
                        [xx+bx+bz,yy+w,zz+bz-bx],[xx-bx+bz,yy+w,zz-bz-bx]);
                    }
                  }
                }
              }
            } else if (st === styles.hedge) {
              hedgeSpan(st,ax,az,bx,bz,ya,yb,dx,dz,len,i===1,i===run.length-1);
            } else if (st === styles.fence) {
              // An open metal fence: a top and a bottom rail, thin uprights between them, and a post at each joint, on a low concrete footing
              const mid = [(ax + bx) / 2, (az + bz) / 2], ym = (ya + yb) / 2, metal = `c|${st.color}`;
              wall('c|#b3b0a7', 0.06, -0.2, 0.14);
              for (const yy of [0.24, st.h]) fine.box(metal, mid[0], ym + yy, mid[1], dx, dz, len / 2, 0.016, 0.016);
              for (let k = 0; k < 5; k++) { const f = (k + 0.5) / 5; fine.box(metal, ax + (bx - ax) * f, ya + (yb - ya) * f + (0.24 + st.h) / 2, az + (bz - az) * f, dx, dz, 0.008, (st.h - 0.24) / 2, 0.008); }
              fine.box(`c|${shade(st.color, -0.12)}`, ax, ya + st.h / 2 + 0.05, az, dx, dz, 0.025, st.h / 2 + 0.05, 0.025);
            } else {
              wall(st === styles.wood ? 'wood' : 'block', st.t, -0.2, st.h);
              if (st.cap) wall(`c|${st.cap}`, st.t + 0.025, st.h, st.h + 0.06);
              if (st === styles.wood) { fine.box(`c|${shade(st.color, -0.2)}`, ax, ya + st.h / 2, az, dx, dz, 0.05, st.h / 2 + 0.04, 0.05); const mid = [(ax + bx) / 2, (az + bz) / 2]; for (const yy of [0.25, st.h - 0.2]) fine.box(`c|${shade(st.color, -0.12)}`, mid[0] - dz * 0.045, (ya + yb) / 2 + yy, mid[1] + dx * 0.045, dx, dz, len / 2, 0.035, 0.018); }
            }
            surface.solids.as((st === styles.hedge ? 'hedge' : (garden || st === styles.block) ? 'wall' : 'fence')).segment(ax, az, bx, bz, st.t + 0.04, st.h, Math.max(ya, yb));
            count++;
          }
          if (st.cap) for (const [x, z] of [run[0], run.at(-1)]) { const y = surface.heightAt(x, z); fine.box(`c|${st.cap}`, x, y + 0.65, z, 1, 0, 0.13, 0.7, 0.13); surface.solids.as('wall').circle(x, z, 0.16, 1.35); }       // gate posts
          // Where the run stops for the way in to the house: a gate pillar with its cap, the name plate and the letter slot, and one leaf of a barred gate standing a little open
          for (const [x, z, nx, nz] of [run[0], run.at(-1)]) {
            const ex = runLot.entry[0] - x, ez = runLot.entry[1] - z, d = Math.hypot(ex, ez);
            if (d > 3.4 || d < 1.0) continue;
            const y = surface.heightAt(x, z), ux = ex / d, uz = ez / d, k = runLot.seed >>> 5, stone = ['#b9b5aa', '#a8a39a', '#c9c2b2', '#8c8780'][k % 4], iron = ['#2b2d2f', '#3b3026', '#22313a', '#e8e6df'][(k >>> 2) % 4];
            fine.box(`c|${stone}`, x, y + 0.68, z, ux, uz, 0.17, 0.72, 0.17); fine.box(`c|${shade(stone, -0.16)}`, x, y + 1.43, z, ux, uz, 0.21, 0.035, 0.21); fine.box(`c|${shade(stone, -0.08)}`, x, y + 0.03, z, ux, uz, 0.2, 0.08, 0.2);
            fine.box('c|#ece6d6', x - nx * 0.172, y + 1.2, z - nz * 0.172, ux, uz, 0.085, 0.036, 0.005); fine.box('c|#2e2a26', x - nx * 0.176, y + 1.2, z - nz * 0.176, ux, uz, 0.05, 0.012, 0.003);     // the name plate
            fine.box('c|#8d9296', x - nx * 0.172, y + 0.98, z - nz * 0.172, ux, uz, 0.11, 0.035, 0.006); fine.box('c|#1c1e20', x - nx * 0.177, y + 0.985, z - nz * 0.177, ux, uz, 0.085, 0.008, 0.003);  // the letter slot
            surface.solids.as('wall').circle(x, z, 0.2, 1.45);
            const L = Math.min(d - 0.35, 1.1), th = 0.42, gx = ux * Math.cos(th) + nx * Math.sin(th), gz = uz * Math.cos(th) + nz * Math.sin(th), cx = x + ux * 0.15 + gx * (L / 2 + 0.03), cz = z + uz * 0.15 + gz * (L / 2 + 0.03), key = `c|${iron}`;
            if (L < 0.5) continue;
            for (const h of [0.14, 1.02, 1.16]) fine.box(key, cx, y + h, cz, gx, gz, L / 2, 0.016, 0.013);                                  // rails
            for (const t of [-1, 1]) fine.box(key, cx + gx * t * L / 2, y + 0.62, cz + gz * t * L / 2, gx, gz, 0.017, 0.58, 0.017);         // stiles
            for (let i = 1, n = Math.round(L / 0.1); i < n; i++) { const t = -L / 2 + L * i / n; fine.box(key, cx + gx * t, y + 0.58, cz + gz * t, gx, gz, 0.007, 0.44, 0.007); }   // bars
            fine.box('c|#b9a36a', cx + gx * (L / 2 - 0.05) - nx * 0.02, y + 0.92, cz + gz * (L / 2 - 0.05) - nz * 0.02, gx, gz, 0.035, 0.012, 0.02);     // the handle
          }
        }
        run = []; runLot = null;
      };
      for (const [x, z, dx, dz] of walkPolyline(road.points, 1)) {
        const nx = -dz * side, nz = dx * side, px = x + nx * offset, pz = z + nz * offset;
        let lot = null;
        if (Math.abs(px) < half && Math.abs(pz) < half && grid.at(px, pz) === C.LOT && grid.at(px + nx * 1.6, pz + nz * 1.6) === C.LOT && grid.at(px - nx * 0.4, pz - nz * 0.4) !== C.BUILDING
          && !surface.deck.at(px, pz) && !junctions.near(x, z, 2.5) && !railLines.some(pts => distToPolyline(px, pz, pts) < 5.5) && !surface.parkAt?.(px + nx * 1.2, pz + nz * 1.2) && !surface.parkAt?.(px, pz)) {      // no wall across the mouth of a parking lot
          // Reserve the boarding area before creating either wall or collider.
          if(!surface.stationSquare || !surface.transit?.bays?.some(p=>Math.abs(px-p.x)<5.4 &&
            Math.hypot(px-p.x,pz-p.z)<5.4))lot = nearest(px, pz);
          // Leave the path to a recessed entrance open even if the house sits
          // several metres behind its front fence.
          if (lot?.recessed && lot.front) {
            const a=px-lot.entry[0], b=pz-lot.entry[1], f=lot.front;
            if (a*f.nx+b*f.nz>=-.25 && Math.abs(a*f.dx+b*f.dz)<1.65) lot=null;
          }
          if (lot && (!spec.kinds.includes(lot.kind) || Math.hypot(lot.entry[0] - px, lot.entry[1] - pz) < 1.7)) lot = null;
        }
        if (!lot || (runLot && lot !== runLot)) flush();
        if (lot) { runLot = lot; run.push([px, pz, nx, nz]); }
      }
      flush();
    }
  }
  function hedgeSpan(st,ax,az,bx,bz,ya,yb,dx,dz,len,first,last){
    // A hedge is rounded: narrower at the foot, bulging at the sides, domed on top, and a little uneven along its length
    const ha = st.h + bump(ax, az), hb = st.h + bump(bx, bz), prof = [[0.8, -0.2, -0.2], [1.12, 0.3, 0.3], [1.15, ha * 0.62, hb * 0.62], [0.85, ha * 0.9, hb * 0.9], [0.35, ha + 0.02, hb + 0.02]], u = len / 1.6;
    for (const s2 of [-1, 1]) for (let k = 0; k + 1 < prof.length; k++) { const [w0, a0, b0] = prof[k], [w1, a1, b1] = prof[k + 1], o0 = st.t * w0 * s2, o1 = st.t * w1 * s2;
      batch.quad('hedge', [ax - dz * o1, ya + a1, az + dx * o1], [bx - dz * o1, yb + b1, bz + dx * o1], [bx - dz * o0, yb + b0, bz + dx * o0], [ax - dz * o0, ya + a0, az + dx * o0], [0, k * 0.3, u, k * 0.3 + 0.3], [0.62 + k * 0.1, 0.62 + k * 0.1, 0.52 + k * 0.1, 0.52 + k * 0.1]); }
    // In snow the hedge carries it too: a white cap along the top, a little wider than the hedge and rounded down at the edges. (The roofs and
    // trees were white and the hedges stood bright green among them.)
    if (snowy) { const w = st.t * 0.95, L = (o, h) => [[ax - dz * o, ya + ha + h, az + dx * o], [bx - dz * o, yb + hb + h, bz + dx * o]];
      const rows = [L(-w, -0.1), L(-w * 0.7, 0.05), L(0, 0.09), L(w * 0.7, 0.05), L(w, -0.1)]; for (let q = 0; q < 4; q++) batch.quad('hedgesnow', rows[q][0], rows[q][1], rows[q + 1][1], rows[q + 1][0]); }
    // Sprays of leaves stand out all over it, as on the trees: without them the hedge was a smooth green loaf with a blurred picture on it.
    { const n = Math.max(3, Math.round(len * 5)); for (let q = 0; q < n; q++) { const r1 = (hash2(Math.round(ax * 31) + q * 7, Math.round(az * 29) - q * 3) % 1000) / 1000, r2 = (hash2(Math.round(az * 37) - q * 5, Math.round(ax * 23) + q * 11) % 1000) / 1000, r3 = (hash2(q * 13 + Math.round(ax * 17), q * 19 + Math.round(az * 41)) % 1000) / 1000;
        const t = (q + r1) / n, cx0 = ax + (bx - ax) * t, cz0 = az + (bz - az) * t, gy = ya + (yb - ya) * t, hh = ha + (hb - ha) * t, s2 = r2 < 0.5 ? -1 : 1, top = r3 > 0.62;
        const hy = top ? hh - 0.04 : 0.18 + r3 * (hh - 0.2) / 0.62, out = top ? st.t * (r2 - 0.5) * 1.2 : st.t * (hy > hh * 0.75 ? 0.9 : 1.12) * s2, px = cx0 - dz * out, pz = cz0 + dx * out, py = gy + hy;
        const sz = 0.2 + r1 * 0.16, ox = top ? 0 : -dz * s2, oz = top ? 0 : dx * s2, lean = top ? 1 : 0.45, ang = r1 * 6.283, tx = top ? Math.cos(ang) : dx, tz = top ? Math.sin(ang) : dz;
        batch.quad('hedgecard', [px - tx * sz + ox * sz * 0.9, py + sz * lean * (top ? 0.9 : 1), pz - tz * sz + oz * sz * 0.9], [px + tx * sz + ox * sz * 0.9, py + sz * lean * (top ? 0.9 : 1), pz + tz * sz + oz * sz * 0.9], [px + tx * sz - ox * 0.05, py - sz * 0.35, pz + tz * sz - oz * 0.05], [px - tx * sz - ox * 0.05, py - sz * 0.35, pz - tz * sz - oz * 0.05], [0, 0, 1, 1]); } }
    // The two ends of a hedge are closed and rounded like the sides. (They were left open, so from the end you looked into a hollow green tunnel.)
    for (const [isEnd, ex, ez, ey, col, sg] of [[first, ax, az, ya, 1, -1], [last, bx, bz, yb, 2, 1]]) if (isEnd) {
      const pt = (k, s2) => { const w = prof[k][0], e = st.t * 0.9 * (w - 1.15) * sg /* drawn in at the foot and the top, never out past the end of the run (where a gutter or a gate may be) */; return [ex - dz * st.t * w * s2 + dx * e, ey + prof[k][col], ez + dx * st.t * w * s2 + dz * e]; };
      for (let k = 0; k + 1 < prof.length; k++) batch.quad('hedge', pt(k + 1, -1), pt(k + 1, 1), pt(k, 1), pt(k, -1), [0, k * 0.3, st.t * 2 / 1.6, k * 0.3 + 0.3], [0.6 + k * 0.1, 0.6 + k * 0.1, 0.5 + k * 0.1, 0.5 + k * 0.1]);
      for (const s2 of [-1, 1]) for (let k = 0; k + 1 < prof.length; k++) { const w0 = prof[k][0], w1 = prof[k + 1][0];                         // the corner pieces that join the rounded end to the sides
        batch.quad('hedge', pt(k + 1, s2), [ex - dz * st.t * w1 * s2, ey + prof[k + 1][col], ez + dx * st.t * w1 * s2], [ex - dz * st.t * w0 * s2, ey + prof[k][col], ez + dx * st.t * w0 * s2], pt(k, s2), [0, k * 0.3, 0.12, k * 0.3 + 0.3], [0.6 + k * 0.1, 0.6 + k * 0.1, 0.5 + k * 0.1, 0.5 + k * 0.1]); }
      { const k = prof.length - 1, o = st.t * 0.35; batch.quad('hedge', pt(k, -1), pt(k, 1), [ex - dz * o, ey + prof[k][col], ez + dx * o], [ex + dz * o, ey + prof[k][col], ez - dx * o], [0, 0, 0.2, 0.2], [1, 1, 1, 1]); }
    }
    { const o = st.t * 0.35; batch.quad('hedge', [ax + dz * o, ya + ha + 0.02, az - dx * o], [bx + dz * o, yb + hb + 0.02, bz - dx * o], [bx - dz * o, yb + hb + 0.02, bz + dx * o], [ax - dz * o, ya + ha + 0.02, az + dx * o], [0, 0, u, 0.2], [1, 1, 1, 1]); }
  }
  let mappedHedge=0;
  for(const site of surface.sites?.hedges||[]){
    const height=Math.max(.55,Math.min(2.4,site.height||1.07));
    let previous=null;
    for(const [x,z,dx,dz] of walkPolyline(site.points,.64,.32)){
      if(Math.max(Math.abs(x),Math.abs(z))>scene.size/2-.5||surface.approachAt?.(x,z)||
         surface.parkAt?.(x,z)||surface.solids.hit(x,z,null,.25)||surface.deck.at(x,z)||
         ![C.LOT,C.GRASS,C.WOOD,C.CEMETERY].includes(surface.classAt(x,z)))continue;
      const h=height+bump(x,z)*.65;
      const ax=x-dx*.335,az=z-dz*.335,bx=x+dx*.335,bz=z+dz*.335;
      const join=previous&&Math.hypot(previous.bx-ax,previous.bz-az)<.085&&previous.dx*dx+previous.dz*dz>.998;
      if(previous)previous.draw(!join);
      const startX=join?previous.bx:ax,startZ=join?previous.bz:az;
      previous={bx,bz,dx,dz,draw:last=>hedgeSpan({h:height,t:.216},startX,startZ,bx,bz,
        surface.heightAt(startX,startZ),surface.heightAt(bx,bz),dx,dz,.67,!join,last)};
      surface.solids.as('hedge').circle(x,z,.32,h);
      mappedHedge++;
    }
    previous?.draw(true);
  }
  group.userData.mappedHedge=mappedHedge;
  // Hedges do not sway. Sway grows with height above the base, but a hedge carries the ground height itself, so the higher up a hill, the more it would writhe
  const hedge = new THREE.MeshStandardMaterial({ map: foliageTexture(), color: '#5f8250', roughness: 1, side: THREE.DoubleSide });
  const hedgeSnow = new THREE.MeshStandardMaterial({ color: '#eef2f5', roughness: 0.9, side: THREE.DoubleSide });
  const hedgeCards = new THREE.MeshStandardMaterial({ map: leafCardTexture(), color: snowy ? '#b9c9bd' : '#7fa56a', alphaTest: 0.45, roughness: 1, side: THREE.DoubleSide });
  { const details = fine.meshes(); if (details.length) group.add(...details); }
  const blockWall = new THREE.MeshStandardMaterial({ map: blockWallTexture(), roughness: 0.95, side: THREE.DoubleSide }), planks = new THREE.MeshStandardMaterial({ map: plankTexture(), color: styles.wood.color, roughness: 0.9, side: THREE.DoubleSide });
  const gardenLeaves=hedgeCards.clone();
  gardenLeaves.color.set(snowy?'#c0ccc2':'#59763b');
  let concrete;
  addAll(group, batch.meshes(key => key==='cast' ? (concrete ||= new THREE.MeshStandardMaterial({map:castConcreteTexture('#a8a59f'),side:THREE.DoubleSide,roughness:.86})) : key==='garden' ? gardenLeaves : key === 'hedge' ? hedge : key === 'hedgesnow' ? hedgeSnow : key === 'hedgecard' ? hedgeCards : key === 'block' ? blockWall : key === 'wood' ? planks : new THREE.MeshStandardMaterial({ color: key.slice(2), roughness: 0.92, side: THREE.DoubleSide })));
  group.userData.count = count;
  return group;
}

// Water's edge: stones along the bank, with reeds here and there.
export function buildShore(scene, preset, surface) {
  const group = new THREE.Group(); group.name = 'Shore';
  const grid = surface.grid, half = scene.size / 2 - 2, rocks = [], reeds = [], random = rng(scene.water.length * 53 + 7);
  const land = (x, z) => Math.abs(x) < half && Math.abs(z) < half && !surface.wet.at(x, z) && !isRoad(grid.at(x, z)) && grid.at(x, z) !== C.BUILDING && grid.at(x, z) !== C.WATER && !surface.deck.at(x, z);
  const lines = [...scene.water.filter(w=>!Number.isFinite(surface.formalPools?.get(w)?.level)).flatMap(w => w.rings.map(r => [...r, r[0]])), ...scene.streams.flatMap(s => [-1, 1].map(side => walkPolyline(s.points, 1.5).map(([x, z, dx, dz]) => [x - dz * side * s.width / 2, z + dx * side * s.width / 2])))];
  // Where the bank stands above the water it becomes a stone revetment with a waterside terrace, and here and there stone steps down to the water
  const batch = new Batch(), wallKey = 'wall', capKey = 'cap', ledgeKey = 'ledge';
  let walls = 0, stairs = 0;
  // (the banks of a castle's moats are not revetted here: within 450 m of a castle the landmark builds them as the castle's own stone walls)
  const keeps = (scene.pois || []).filter(q => q.class === 'castle'), moat = (x, z) => scene.moatWalls && keeps.some(q => Math.hypot(x - q.x, z - q.z) <= 450);
  for (const line of lines) { let prev = null, terrace = [], stair = null, landing = null; const flush = () => { if (terrace.length > 1) surface.addPlatform(terrace, 1.5); terrace = []; };
  for (const [x, z, dx, dz, dist] of walkPolyline(line, 1.7, random() * 1.7)) {
    const side = land(x - dz * 0.9, z + dx * 0.9) ? 1 : land(x + dz * 0.9, z - dx * 0.9) ? -1 : 0;
    const wl = side ? surface.waterAt(x - (-dz * side) * 0.8, z - (dx * side) * 0.8) : NaN, inland = side ? grid.at(x + -dz * side * 2.8, z + dx * side * 2.8) : 0;
    if(preset.architecturalDetail && inland===C.SAND){
      flush();stair=null;landing=null;prev=null;continue;
    }
    const urban = side && (inland === C.LOT || inland === C.PLAZA || isRoad(inland)) && land(x + -dz * side * 2.8, z + dx * side * 2.8) !== false;     // stone walls on town banks, natural banks on grass
    const ground = side ? surface.heightAt(x + -dz * side * 1.8, z + dx * side * 1.8) : 0, top = Math.max(ground, wl + 0.8);
    const high = side && !Number.isNaN(wl) && (urban || ground - wl > 0.85) && !moat(x, z);
    const here = high ? { x, z, nx: -dz * side, nz: dx * side, wl, top, side, dist } : null;
    if (here && prev && prev.side === side && dist - prev.dist < 2.2) {
      const ax = prev.x + prev.nx * 0.3, az = prev.z + prev.nz * 0.3, bx = here.x + here.nx * 0.3, bz = here.z + here.nz * 0.3, len = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / len, uz = (bz - az) / len;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, w0 = Math.min(prev.wl, here.wl), t1 = Math.max(prev.top, here.top) + 0.05, nx = (prev.nx + here.nx) / 2, nz = (prev.nz + here.nz) / 2;
      batch.box(wallKey, mx, (w0 - 1 + t1) / 2, mz, ux, uz, len / 2 + 0.03, (t1 - w0 + 1) / 2, 0.32, { uvScale: 1.4 });
      batch.box(capKey, mx, t1 + 0.07, mz, ux, uz, len / 2 + 0.03, 0.07, 0.4);
      const wide = surface.wet.at(mx - nx * 4.5, mz - nz * 4.5) && surface.wet.at(mx - nx * 2.2, mz - nz * 2.2);                              // no terrace on a narrow stream
      const low = w0 + 0.27, A = [prev.x - prev.nx * 0.7, prev.z - prev.nz * 0.7], B = [here.x - here.nx * 0.7, here.z - here.nz * 0.7];
      // Between the top of the bank and the terrace the only way is the steps (you can jump down from above). The revetment itself is a wall that cannot be climbed from the terrace
      // (at the head of the steps, and for two lengths of wall past it, the wall is not a thing in the way: there one steps across its top between the steps and the bank)
      let lastWall = null;
      if (landing && landing.left > 0) landing.left--; else if (wide && t1 - 0.3 - low > 0.25) lastWall = surface.solids.as('wall').segment(ax, az, bx, bz, 0.3, t1 - 0.3 - low, low);
      if (wide && !stair && terrace.length && t1 - low > 0.5 && Math.floor(dist / 30) !== Math.floor(prev.dist / 30)) {                       // the steps start here
        flush();
        stair = { pts: [[A[0], A[1], low]], y: low, rise: t1 - 0.05 - low, n: Math.max(1, Math.ceil((t1 - 0.05 - low) / 0.8)), k: 0 };
      }
      if (wide && stair) {
        const y0 = stair.y, y1 = low + (t1 - 0.05 - low) * Math.min(1, (stair.k + 1) / stair.n), steps = Math.max(2, Math.ceil((y1 - y0) / 0.17));
        for (let q = 0; q < steps; q++) {
          const t = (q + 0.5) / steps, top = y0 + (y1 - y0) * (q + 1) / steps;
          batch.box(capKey, A[0] + (B[0] - A[0]) * t, (w0 - 0.4 + top) / 2, A[1] + (B[1] - A[1]) * t, ux, uz, len / steps / 2 + 0.01, (top - w0 + 0.4) / 2, 0.7);
        }
        stair.pts.push([B[0], B[1], y1]); stair.y = y1; stair.k++;
        if (stair.k >= stair.n) { surface.addPlatform(stair.pts, 1.4); landing = { y: y1, left: 2, open: 2 }; if (lastWall) lastWall.off = lastWall.gone = true; stair = null; stairs++; }
      } else if (wide) {
        batch.box(ledgeKey, mx - nx * 1.0, w0 + 0.12, mz - nz * 1.0, ux, uz, len / 2 + 0.03, 0.14, 0.75, { uvScale: 1.4 });               // waterside terrace (walkable)
        if (!terrace.length) terrace.push([A[0], A[1], low]);
        terrace.push([B[0], B[1], low]);
      } else { flush(); stair = null; }
      if (landing && landing.open > 0) landing.open--;   /* at the head of the steps one steps over the top of the wall onto the bank: no solid there */
      else if (t1 - Math.min(prev.top, here.top) > -1 && Math.max(prev.top, here.top) > surface.heightAt(mx + nx * 0.9, mz + nz * 0.9) + 0.3) surface.solids.as('wall').segment(ax, az, bx, bz, 0.34, t1 + 0.14 - surface.heightAt(mx + nx * 0.9, mz + nz * 0.9), surface.heightAt(mx + nx * 0.9, mz + nz * 0.9));   // a revetment that rises above the ground is solid, as a low wall
      walls++;
    } else { flush(); stair = null; }
    prev = here;
    if (!side || high) continue;

    const pick = random(), nx = -dz * side, nz = dx * side;
    if (pick < 0.5) {
      const o = 0.25 + random() * 0.7, px = x + nx * o, pz = z + nz * o, size = 0.22 + random() * random() * 0.6, tone = 0.55 + random() * 0.3;
      if (surface.railAt(px, pz) || isRoad(surface.classAt(px, pz)) || surface.deck.at(px, pz)) continue;   // no boulders on a railway or a road that runs along the shore
      rocks.push({ x: px, y: surface.heightAt(px, pz) - size * 0.25, z: pz, rot: random() * 6.28, sx: size * (0.9 + random() * 0.6), sy: size * (0.55 + random() * 0.35), sz: size, color: new THREE.Color(tone, tone * 0.98, tone * 0.94) });
      if (size > 0.5) surface.solids.as('other').circle(px, pz, size * 0.75, size * 0.7);
    } else if (pick < 0.72) {
      for (let k = 0, n = 2 + Math.floor(random() * 4); k < n; k++) {
        const px = x - nx * (0.1 + random() * 0.5) + dx * (random() - 0.5) * 1.4, pz = z - nz * (0.1 + random() * 0.5) + dz * (random() - 0.5) * 1.4, h = 1.1 + random() * 0.9, tone = 0.75 + random() * 0.3;
        reeds.push({ x: px, y: Math.max(surface.heightAt(px, pz), surface.heightAt(x + nx, z + nz) - 0.9), z: pz, rot: random() * 6.28, sx: 0.55, sy: h, sz: 0.55, color: new THREE.Color(0.52 * tone, 0.62 * tone, 0.3 * tone) });
      }
    }
    } flush(); }
  if (walls) addAll(group, batch.meshes(key => new THREE.MeshStandardMaterial(key === 'cap' ? { color: '#c9c5ba', roughness: 0.9 } : { map: stoneTexture(key === 'ledge' ? '#bdb8ab' : '#a9a498', 31, preset.architecturalDetail), roughness: 0.95 })));
  if (rocks.length) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.22 * Math.sin(p.getX(i) * 5.1 + p.getY(i) * 3.3) * Math.cos(p.getZ(i) * 4.2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    g.computeVertexNormals();
    group.add(instanced(g, new THREE.MeshStandardMaterial({ color: '#bdb8ad', roughness: 0.95, flatShading: true }), rocks, 'Shore rocks'));
  }
  // Tall weeds on vacant ground. An empty lot in a town is not a smooth sheet of sand: knee-high to waist-high grasses stand in clumps on it,
  // thickest along its edges and in its corners where nobody walks, with the middle left bare. (Placed by a fixed pattern, not by the random
  // stream, so nothing else in the town moves.)
  { const weeds = [], hsh = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }, half2 = scene.size / 2, step = 2;
    const lot = (x, z) => surface.classAt(x, z) === C.LOT && !surface.parkGarden?.inside(x,z) && !surface.rideAt?.(x,z) && !surface.hardAt?.(x,z) && !surface.parkAt?.(x,z) && !surface.forecourtAt?.(x,z) && !surface.cycleAt?.(x,z) && !surface.wet.at(x, z) && !surface.deck.at(x, z) && !surface.underViaduct(x, z);
    for (let j = 0, z = -half2 + 1; z < half2 - 1; z += step, j++) for (let i = 0, x = -half2 + 1; x < half2 - 1; x += step, i++) {
      const px = x + (hsh(i, j, 1) - 0.5) * step, pz = z + (hsh(i, j, 2) - 0.5) * step; if (!lot(px, pz)||surface.stationSquare?.maintained(px,pz)) continue;
      // how open the ground is here: free for 4.5 m all round means the middle of a lot; an edge has something within 2.2 m on one side
      const ring = r => [0, 1, 2, 3, 4, 5, 6, 7].filter(q => lot(px + Math.cos(q * 0.785) * r, pz + Math.sin(q * 0.785) * r)).length;
      const n1 = ring(1.1), n2 = ring(2.4), n4 = ring(4.5); if (n1 < 8 || n4 < 4) continue;                                    // not against a wall or kerb, and not in a slit between houses
      const edge = n2 < 8 || n4 < 8, patch = hsh(Math.floor(px / 9), Math.floor(pz / 9), 7); if (hsh(i, j, 3) > (edge ? 0.5 : patch > 0.72 ? 0.3 : 0.03)) continue;
      if (surface.solids.hit(px, pz, null, 0.3)) continue;
      const k = 1 + (hsh(i, j, 4) < 0.35 ? 1 : 0), tone = 0.8 + hsh(i, j, 5) * 0.35, dry = hsh(i, j, 6) < 0.3;
      for (let q = 0; q < k; q++) { const wx = px + (hsh(i, j, 10 + q) - 0.5) * 0.9, wz = pz + (hsh(i, j, 20 + q) - 0.5) * 0.9, h = 0.35 + hsh(i, j, 30 + q) * (edge ? 0.75 : 0.45);
        if(surface.hardAt&&!lot(wx,wz))continue;
        weeds.push({ x: wx, y: surface.heightAt(wx, wz) - 0.03, z: wz, rot: hsh(i, j, 40 + q) * 6.28, sx: 0.68, sy: h*.62, sz: 0.68, color: dry ? new THREE.Color(0.66 * tone, 0.62 * tone, 0.36 * tone) : new THREE.Color(0.42 * tone, 0.6 * tone, 0.27 * tone) }); } }
    // Short tufts on the grass side of mapped paths only. No colliders,
    // tree RNG changes or new material. Keep open sections between clumps.
    let verge=0;
    const lawn=(x,z)=>surface.classAt(x,z)===C.GRASS && !surface.hardAt?.(x,z) &&
      !surface.deck.at(x,z) && !surface.wet.at(x,z) && !surface.underViaduct(x,z) &&
      !surface.forecourtAt?.(x,z) && !surface.stationSquare?.maintained(x,z);
    for(let j=0,z=1-half2;z<half2-1 && verge<320;j++,z+=2)
      for(let i=0,x=1-half2;x<half2-1 && verge<320;i++,x+=2){
        if(hsh(i,j,85)>.52 || !lawn(x,z))continue;
        for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){
          const c=surface.classAt(x+1.6*u,z+1.6*v);
          if(c!==C.FOOTPATH && c!==C.PROMENADE && c!==C.SIDEWALK)continue;
          for(let m=-1;m<=1 && verge<320;m++){
            const t=m*.32, shift=hsh(i,j,88+m)*.38;
            const a=x+t*v+shift*u,b=z-t*u+shift*v;
            if(!lawn(a,b)||!lawn(a+.32*u,b+.32*v)||surface.solids.hit(a,b,null,.25))continue;
            weeds.push({x:a,z:b,y:surface.heightAt(a,b)-.012,rot:hsh(i,j,95+m)*6.28,
              sx:.36,sz:.36,sy:.09+.12*hsh(i,j,101+m),color:new THREE.Color(.29,.46,.15)});
            verge++;
          }
          break;
        }
      }
    group.userData.pathTufts=verge;
    // Intermittent low grasses inside the inferred lawn, never the paved
    // access strip. Keep the placement independent of tree generation.
    const startBeds=weeds.length;
    if(preset.architecturalDetail)for(const plot of surface.plantingPlots||[]){
      const ring=plot.ring,n=ring.length/2;
      for(let j=2;j<n-2 && weeds.length-startBeds<160;j++){
        if(hsh(plot.seed,Math.floor(j/3),135)>.36)continue;
        const [x,z]=ring[j],[a,b]=ring[2*n-1-j],len=Math.hypot(a-x,b-z);
        if(len<2)continue;
        const dx=(a-x)/len,dz=(b-z)/len;
        for(let k=0;k<3;k++){
          const d=.55+.46*hsh(j,k,136),t=(k-1)*.26;
          const u=x+dx*d-dz*t,v=z+dz*d+dx*t;
          if(weeds.length-startBeds>=160 || surface.classAt(u,v)!==C.LOT ||
            !pointInPolygon(u,v,[ring])||surface.hardAt?.(u,v)||surface.wet.at(u,v)||
            surface.deck.at(u,v)||surface.underViaduct(u,v)||surface.cycleAt?.(u,v)||
            surface.solids.hit(u,v,null,.36)||surface.restAreas?.some(r=>(r.x-u)**2+(r.z-v)**2<21))continue;
          const tone=.8+.25*hsh(plot.seed,j,138);
          weeds.push({x:u,z:v,y:surface.heightAt(u,v)-.012,rot:hsh(j,k,137)*6.28,
            sx:.46,sz:.46,sy:.14+.16*hsh(j,k,139),color:new THREE.Color(.38*tone,.54*tone,.19*tone)});
        }
      }
    }
    group.userData.bedTufts=weeds.length-startBeds;
    if (weeds.length) for (const m of instancedByArea(tuftGeometry(), addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { strength: 0.1, unit: 1, flutter: 0.015, blade:true }), weeds, 'Lot weeds', 95)) { m.castShadow = false; group.add(m); }
    group.userData.lotWeeds = weeds.length; }
  if (reeds.length) { const m = instanced(tuftGeometry(), addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { strength: 0.12, unit: 1, flutter: 0.015, blade:true }), reeds, 'Reeds'); m.castShadow = false; group.add(m); }
  group.userData.count = rocks.length + reeds.length; group.userData.stairs = stairs;
  return group;
}

export function buildProps(scene, preset, surface, buildings = {}) {
  let { vending = [], torii = [], bikes = [] } = buildings;
  const P = streetProps(scene,preset), grid = surface.grid, half = scene.size / 2, random = rng(scene.roads.length * 17 + 3);
  const group = new THREE.Group(); group.name = 'Props';
  const flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide });
  // Only the parts modelled in pure white take each vehicle's paint colour; tyres, glass, lamps and bare metal keep their own.
  paint.onBeforeCompile = shader => { shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `vColor = vec3(1.0);
    #ifdef USE_COLOR
      vColor *= color;
    #endif
    #ifdef USE_INSTANCING_COLOR
      if (color.r > 0.97 && color.g > 0.97 && color.b > 0.97) vColor.xyz *= instanceColor.xyz;
    #endif`); };
  paint.customProgramCacheKey = () => 'paint-white-only';
  const inside = (x, z, m = 1) => Math.abs(x) < half - m && Math.abs(z) < half - m;
  const ok = (x, z) => inside(x, z) && grid.at(x, z) !== C.BUILDING && grid.at(x, z) !== C.WATER && !surface.deck.at(x, z) && !surface.railAt(x, z) && !surface.parkAt?.(x, z);   // nothing stands in a parking lot but its cars
  const ground = (x, z) => surface.heightAt(x, z);
  const driven = (x, z) => { const v = grid.at(x, z); return v >= C.ALLEY && v <= C.ARTERIAL; };                // where cars drive
  // anything that ended up on a carriageway moves to the nearest roadside (or is not placed if it cannot)
  // (and never into something already standing there: a pot, a gas cylinder, a drink machine, a bicycle)
  const clearOf = (x, z) => !surface.solids.hit(x, z, null, 0.35) && !torii.some(t => { const u = (x - t.x) * Math.cos(t.rot) - (z - t.z) * Math.sin(t.rot), v = (x - t.x) * Math.sin(t.rot) + (z - t.z) * Math.cos(t.rot); return Math.abs(u) < 3.2 && Math.abs(v) < 9; });   // nor on the approach to a shrine gate (nothing stands in the way through it)
  const offRoad = (x, z) => { if (!driven(x, z) && ok(x, z) && clearOf(x, z)) return [x, z]; if (!driven(x, z) && !ok(x, z)) return null; for (let r = 0.4; r <= 2.4; r += 0.4) for (let k = 0; k < 12; k++) { const px = x + Math.cos(k * Math.PI / 6) * r, pz = z + Math.sin(k * Math.PI / 6) * r; if (ok(px, pz) && !driven(px, pz) && clearOf(px, pz)) return [px, pz]; } return null; };
  // Roadside position for a utility pole or street lamp: on the sidewalk if there is one, otherwise just outside the road. Never on another road (where roads cross).
  // If something already stands at the place, the pole moves a step along the road instead of standing in it
  const roadside = (x, z, dx, dz, road, side) => { for (const d of [0, 1.2, -1.2, 2.4, -2.4]) { const p = roadsideAt(x + dx * d, z + dz * d, dx, dz, road, side); if (p && clearOf(p[0], p[1])) return p; } return null; };
  const roadsideAt = (x, z, dx, dz, road, side) => {
    const nx = -dz * side, nz = dx * side, e = road.width / 2;
    if (road.sidewalk) { const p = [x + nx * (e + 0.5), z + nz * (e + 0.5)]; return ok(p[0], p[1]) && grid.at(p[0], p[1]) === C.SIDEWALK ? p : null; }
    const out = [x + nx * (e + 0.35), z + nz * (e + 0.35)], v = grid.at(out[0], out[1]);
    if (!inside(out[0], out[1]) || isRoad(v) || v === C.WATER || v === C.RAIL || v === C.BUILDING || surface.railAt(out[0], out[1]) || surface.deck.at(out[0], out[1])) return null;
    return v !== C.BUILDING ? out : null;                                 // none where a house comes right up to the road (it must not stick out into it)
  };
  const junctions = findJunctions(scene);
  const counts = {};
  // Small things are split by area and hidden beyond the distance given here (metres); the rest are always drawn
  const NEAR = { 'Gutter lids': 75, Bicycles: 70, 'Cycle docks': 70, 'Wheel stands': 70, 'Cycle signs': 70, 'Cycle posts': 70, 'Rubbish points': 90, 'Park benches': 110, Swings: 150, Slides: 150, Sandpits: 110, 'Speed signs': 160, 'Crossing signs': 160, 'Hydrant signs': 160, 'Bus stops': 160, 'Bus poles': 160, 'Garden cabbages': 75, 'Garden leeks': 60, 'Garden tomatoes': 90, 'Garden greens': 65, 'Garden buckets': 70, 'Bus shelters': 160, 'Vending details': 60, 'Recycling bins': 70, Guardrails: 120, 'Stop signs': 150, 'Curve mirrors': 150 };
  const put = (name, geometry, items, material = flat) => {
    counts[name] = items.length;
    if (!items.length) return;
    if (NEAR[name]) group.add(...instancedByArea(geometry, material, items, name, NEAR[name]));
    else if (preset.architecturalDetail && items.length>1 &&
             (name==='Utility poles'||name==='Shopping street lamps'||items.length*geometry.attributes.position.count>110000)) {
      // Static transforms only. Test each block against the actual camera
      // (including the shadow and mirror cameras), without a distance limit.
      const blocks=instancedByArea(geometry,material,items,name,null,104);
      group.add(...blocks);
    } else {
      const mesh=instanced(geometry,material,items,name);
      // These fixtures are placed once. Leave animated signal lenses and
      // moving vehicles on their own paths. Three tests this sphere separately
      // against every mirror, shadow and main camera, without a range cut.
      if(preset.architecturalDetail){
        mesh.computeBoundingSphere();
        mesh.boundingSphere.radius+=1.2;
        mesh.frustumCulled=true;
        mesh.staticBlock=true;
      }
      group.add(mesh);
    }
  };

  const solids = surface.solids, sin = Math.sin, cos = Math.cos;
  const square=surface.stationSquare;
  if(square||surface.restAreas?.length){
    const {buses=[],walks=[]}=square||{};
    const beds=[...(square?.beds||[]),...(surface.restAreas||[])];
    surface.plazaStats={beds:beds.length,buses:buses.length,walks:walks.length};
    if(beds.length){
      const parts=[], slab=(x,y,z,w,h,d,color)=>parts.push({geometry:box(w,h,d),color,matrix:M(x,y,z)});
      slab(0,.06,0,4.42,.32,1.56,'#666762');
      slab(0,.23,0,4.28,.11,1.43,'#453931');
      for(const sign of [-1,1]){
        slab(sign*2.12,.284,0,.19,.21,1.66,'#a49f93');
        slab(0,.262,sign*.736,4.22,.19,.185,'#948e82');
        for(let j=0;j<3;j++)for(const end of [-1,1]){
          slab(end*1.11,.426,sign*(.62+j*.118),1.96,.075,.106,['#956039','#a16c45','#996742'][j]);
        }
        for(let j=-1;j<=1;j++)slab(j*1.8,.37,sign*.72,.08,.07,.43,'#413f37');
      }
      put('Forecourt seating',mergeColored(parts),beds.filter(q=>!q.low));
      put('Forecourt islands',mergeColored(parts.slice(0,2)),beds.filter(q=>q.low));
      for(const {x,z,dx,dz,low} of beds){
        solids.as('bench').segment(x-1.49*dx,z-1.49*dz,x+1.49*dx,z+1.49*dz,.83,low?.29:.46);
      }
    }
    if(buses.length){
      const parts=[],panel=(x,y,z,w,h,d,color)=>parts.push({geometry:box(w,h,d),color,matrix:M(x,y,z)});
      const white='#ebe9db',rubber='#171c24',glass='#4e6873',blue='#215c79',gold='#dc9645';
      panel(0,.54,0,9.53,.63,2.27,rubber);
      panel(0,1.72,0,9.52,2.45,2.33,white);
      panel(0,2.159,0,9.55,1.27,2.364,rubber);
      panel(0,2.952,0,9.32,.125,2.18,white);
      panel(-.47,3.109,0,4.1,.22,1.78,'#c3c4bd');
      for(let j=0;j<9;j++)panel(-1.6+j*.34,3.222,0,.074,.016,1.18,'#747d7b');
      for(const side of [-1,1]){
        const edge=side*1.19;
        panel(0,.98,edge,9.49,.47,.06,blue);
        panel(0,1.32,edge,9.5,.092,.056,gold);
        for(let j=0;j<8;j++){
          const u=-4.12+j*1.17;
          panel(u,2.16,edge,1.085,1.05,.037,glass);
          panel(u,2.51,edge+side*.02,1.081,.29,.026,'#81959e');
          panel(u,1.755,edge+side*.024,.95,.115,.024,'#37454a');
          panel(u,2.37,edge+side*.043,1.10,.041,.02,rubber);
          panel(u,.64,side*1.17,.018,.24,.025,'#666965');
        }
        for(const x of [-2.99,2.88]){
          for(const [r,t,c] of [[.584,1.194,rubber],[.475,1.21,'#252a30'],[.302,1.221,'#aab0af'],[.153,1.238,'#50585e']]){
            parts.push({geometry:cyl(r,r,.09,18),matrix:M(x,.555,side*t,1,1,1,Math.PI/2),color:c});
          }
        }
        for(const u of [-4.3,-2,1.6,4.42])panel(u,.81,side*1.236,.14,.065,.042,gold);
        panel(4.44,2.67,side*1.33,.48,.05,.32,rubber);
        panel(4.6,2.45,side*1.49,.145,.347,.073,rubber);
        panel(side*4.78,1.0,0,.06,.4,2.31,blue);
        panel(side*4.79,.508,0,.1,.2,2.32,'#bbbdbb');
        panel(side*4.84,.69,0,.03,.22,.46,'#345747');
        panel(4.79,1.98,side*.555,.04,1.16,1.075,glass);
        panel(4.81,2.27,side*.555,.014,.39,1.075,'#547284');
        panel(4.835,.955,side*.905,.06,.165,.38,'#f3f0d4');
        panel(-4.824,1.02,side*1.01,.06,.37,.136,'#ad3930');
      }
      for(const u of [-1.12,4.04]){
        panel(u,1.51,-1.223,1.1,2.15,.05,rubber);
        for(const l of [-.257,.257])panel(u+l,1.557,-1.256,.448,1.754,.026,glass);
      }
      panel(-4.79,2.06,0,.05,.93,1.99,glass);
      for(let j=0;j<5;j++)panel(-4.801,1.15-j*.095,0,.05,.035,1.48,rubber);
      for(const x of [-2.99,2.88])for(let k=0;k<8;k++)for(const z of [1.29,-1.29])
        panel(x+.209*cos(k*Math.PI/4),.555+.209*sin(k*Math.PI/4),z,.058,.056,.016,rubber);
      panel(4.8,2.72,0,.036,.21,1.71,'#14191c');
      put('Terminal bus',mergeColored(parts),buses);
      const lenses=[];
      for(const z of [-.905,.905])lenses.push({geometry:box(.04,.119,.311),color:'#fff9dd',matrix:M(4.869,.955,z)});
      if(preset.mood.night || preset.conditions?.time==='evening'){
        put('Bus running lights',mergeColored(lenses),buses,new THREE.MeshBasicMaterial({color:new THREE.Color('#fff4d6').multiplyScalar(3.5)}));
      }
      for(const {x,z,rot} of buses){
        const dx=cos(rot),dz=-sin(rot);
        for(const side of [-1,1])solids.as('vehicle').segment(x-4.1*dx-.57*side*dz,z-4.1*dz+.57*side*dx,x+4.1*dx-.57*side*dz,z+4.1*dz+.57*side*dx,.68,3.24);
      }
      group.add(contactShadows(buses.map(p=>({...p,rx:5.68,rz:1.99})),'Terminal contact'));
    }
  }

  // utility poles and wires
  const poles = [], wire = [], park = surface.parkContext || parkContext(scene.osm,scene.parkPolygons,scene.pois);
  const equipment=streetEquipment(), lamps=[];
  group.userData.equipment=equipment.counts;
  const seenEquipment=new Set();
  for(const {kind,x,z,id,layer} of scene.osm?.equipment||[]){
    if(!Object.hasOwn(equipment.counts.mapped,kind)||!Number.isFinite(x)||!Number.isFinite(z)||
       Math.max(Math.abs(x),Math.abs(z))>=surface.half-1||seenEquipment.has(kind+':'+id))continue;
    seenEquipment.add(kind+':'+id);
    equipment.counts.mapped[kind]++;
    if(layer || !(kind==='power'?P.utilityPole:kind==='lamp'&&P.streetLamp) ||
       surface.landmarkWalk?.(x,z)||!ok(x,z))continue;
    equipment.place(kind,x,z,true);
    (kind==='power'?poles:lamps).push({x,z,y:ground(x,z),rot:0});
  }
  for (const road of scene.roads) {
    if (!P.utilityPole || !P.utilityPole.roads.includes(road.kind)) continue;
    let prev = null;
    const side = hash2(road.points[0][0], road.points[0][1]) % 2 ? 1 : -1;
    for (const [x, z, dx, dz] of walkPolyline(road.points, P.utilityPole.spacing, P.utilityPole.spacing * (0.3 + random() * 0.4))) {
      const spot = roadside(x, z, dx, dz, road, side);
      if (!spot) { prev = null; continue; }
      const [px, pz] = spot;
      if(road.busOnly||park.exclude(px,pz)||surface.transit?.exclude(px,pz)){prev=null;continue;}
      if(prev && (park.exclude((px+prev[0])/2,(pz+prev[2])/2) || surface.transit?.exclude((px+prev[0])/2,(pz+prev[2])/2)))prev=null;
      if (scene.quiet?.some(q => Math.hypot(px - q.x, pz - q.z) < q.r)) { prev = null; continue; }   // no poles and wires in the grounds of a landmark
      const y = ground(px, pz);
      // Consume the same seeded service-drop choice even if a duplicate
      // is removed, so subsequent streets and props retain their positions.
      let best = null; for (const b of scene.buildings) { const [bx, bz] = b.rings[0][0]; if (Math.abs(bx - px) > 16 || Math.abs(bz - pz) > 16) continue; for (const [vx, vz] of b.rings[0]) { const d = Math.hypot(vx - px, vz - pz); if (d > 3 && d < 14 && (!best || d < best[0])) best = [d, vx, vz, b]; } }
      const serviceDrop=best && random()<0.8;
      if(!equipment.place('power',px,pz)){prev=null;continue;}
      poles.push({ lane: road.kind==='lane'||road.kind==='alley', x: px, y, z: pz, rot: Math.atan2(dx, dz) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
      // Wires hang in a curve between poles: three high-voltage lines on top, low-voltage lines under them, and thicker communication cables lowest (they sag most)
      if (prev) for (const [h, off, sag] of [[8.7, 0.8, 0.35], [8.7, 0.3, 0.35], [8.7, -0.8, 0.35], [7.78, 0.55, 0.45], [7.78, -0.55, 0.45], [7.5, 0.1, 0.5], [6.34, 0.42, 0.75], [6.3, 0.38, 0.8], [6.05, 0.4, 0.9]]) {
        const ox = -dz * off, oz = dx * off, span = Math.hypot(px - prev[0], pz - prev[2]), dip = sag * Math.min(1.4, span / 30);
        let lx = prev[0] + ox, ly = prev[1] + h, lz = prev[2] + oz;
        for (let k = 1; k <= 8; k++) { const t = k / 8, nx = prev[0] + (px - prev[0]) * t + ox, nz = prev[2] + (pz - prev[2]) * t + oz, ny = prev[1] + (y - prev[1]) * t + h - dip * 4 * t * (1 - t); wire.push(lx, ly, lz, nx, ny, nz); lx = nx; ly = ny; lz = nz; }
      }
      // A service drop from the pole to the eaves of a nearby building
      {
        if (serviceDrop) { const by = ground(best[1], best[2]) + Math.min(Math.max(2.6, (best[3].height || 6) - 0.4), 5.6), hy = y + 7.5; let lx = px, ly = hy, lz = pz;
          for (let k = 1; k <= 6; k++) { const t = k / 6, nx = px + (best[1] - px) * t, nz = pz + (best[2] - pz) * t, ny = hy + (by - hy) * t - 0.35 * 4 * t * (1 - t); wire.push(lx, ly, lz, nx, ny, nz); lx = nx; ly = ny; lz = nz; } } }
      prev = [px, y, pz];
    }
  }
  put('Utility poles', utilityPole(), poles);

  for (const p of poles) solids.as('pole').circle(p.x, p.z, 0.17);
  if (wire.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    const lines = new THREE.LineSegments(g, thinLine('#30302f')); lines.name = 'Wires';
    group.add(lines);
  }
  // street lamps
  for (const road of scene.roads) {
    if (!P.streetLamp || !P.streetLamp.roads.includes(road.kind)) continue;
    let n = 0;
    for (const [x, z, dx, dz] of walkPolyline(road.points, P.streetLamp.spacing, P.streetLamp.spacing * 0.6)) {
      const side = n++ % 2 ? 1 : -1, spot = roadside(x, z, dx, dz, road, side);
      if (!spot) continue;
      const [px, pz] = spot;
      if (!surface.landmarkWalk?.(px,pz) && ok(px, pz) && equipment.place('lamp',px,pz)) lamps.push({ x: px, y: ground(px, pz), z: pz, rot: Math.atan2(dx, dz) + (side > 0 ? -Math.PI / 2 : Math.PI / 2) });
    }
  }
  put('Street lamps', streetLamp(), lamps);
  for (const p of lamps) solids.as('lamp').circle(p.x, p.z, 0.13);
  // Lantern lines: on streets with buildings close on both sides, a rope across with paper lanterns hanging from it
  if (P.lanternLine) {
    const items = [], wires = [], colors = P.lanternLine.colors || ['#c8402d', '#efe6cf'];
    scene.roads.forEach((road, ri) => {
      if (!P.lanternLine.roads.includes(road.kind) || road.bridge) return;
      for (const [x, z, dx, dz] of walkPolyline(road.points, P.lanternLine.spacing || 11, 4)) {
        const reach = side => { for (let d = road.width / 2; d < road.width / 2 + 3.5; d += 0.4) if (inside(x - dz * side * d, z + dx * side * d) && grid.at(x - dz * side * d, z + dx * side * d) === C.BUILDING) return d; return 0; };
        const a = reach(1), b = reach(-1);
        if (!a || !b || junctions.near(x, z, 2)) continue;
        const ax = x - dz * a, az = z + dx * a, bx = x + dz * b, bz = z - dx * b, y = ground(x, z) + 3.5, n = Math.max(3, Math.round((a + b) / 1.1));
        for (let k = 0; k < n; k++) {
          const t0 = k / n, t1 = (k + 1) / n, sag = t => y - Math.sin(Math.PI * t) * 0.35;
          wires.push(ax + (bx - ax) * t0, sag(t0), az + (bz - az) * t0, ax + (bx - ax) * t1, sag(t1), az + (bz - az) * t1);
          if (k > 0) items.push({ x: ax + (bx - ax) * t0, y: sag(t0) - 0.5, z: az + (bz - az) * t0, rot: 0, color: colors[(k + ri) % colors.length] });
        }
      }
    });
    if (items.length) {
      const lantern = mergeColored([{ geometry: cyl(0.13, 0.13, 0.36, 10), color: '#ffffff', matrix: M(0, 0.2, 0), smooth: true }, { geometry: cyl(0.085, 0.085, 0.05, 8), color: '#2b2b2b', matrix: M(0, 0.4, 0) }, { geometry: cyl(0.085, 0.085, 0.05, 8), color: '#2b2b2b', matrix: M(0, 0.0, 0) }]);
      const mesh = instanced(lantern, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), items, 'Lanterns'); mesh.castShadow = false; group.add(mesh);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
      const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2b2b2b' })); lines.name = 'Lantern lines'; group.add(lines);
      counts.Lanterns = items.length;
    }
  }
  group.userData.lampHeads = lamps.map(l => [l.x - 1.66 * Math.sin(l.rot), l.y + 6.25, l.z - 1.66 * Math.cos(l.rot),undefined,l.rot]);
  // A low luminaire can share an existing distribution pole. The bracket
  // extends toward the street. No new pole or collision body is required.
  if(preset.architecturalDetail && P.streetLamp && poles.length){
    const fixtures=[],heads=group.userData.lampHeads;
    for(const pole of poles){
      if(!pole.lane)continue;
      const x=pole.x+.77*Math.sin(pole.rot),z=pole.z+.77*Math.cos(pole.rot);
      if(!driven(x,z)||heads.some(([a,,b])=>(x-a)**2+(z-b)**2<18*18))continue;
      fixtures.push(pole);
      heads.push([x,pole.y+4.86,z,4.86,pole.rot,'lane']);
    }
    if(fixtures.length)put('Lane lights',mergeColored([
      {geometry:box(.13,.25,.17),color:'#4b5354',matrix:M(0,4.86,.14)},
      {geometry:box(.057,.061,.62),color:'#818780',matrix:M(0,4.97,.44)},
      {geometry:box(.265,.105,.47),color:'#424b50',matrix:M(0,4.93,.77)}
    ]),fixtures);
  }
  // traffic lights, stop signs, curve mirrors
  const signals = [], stops = [], mirrors = [];
  const byRail = (x, z) => { for (let k = 0; k < 12; k++) for (const r of [8, 16, 24]) if (surface.railAt(x + Math.cos(k * Math.PI / 6) * r, z + Math.sin(k * Math.PI / 6) * r)) return true; return false; };   // a junction beside a level crossing has the crossing's own warning lights, not traffic signals
  for (const node of junctions.list) {
    const major = node.kinds.has('arterial') || node.kinds.has('street');
    // A road that runs straight through the junction has no end here, but it has two arms all the same: one each way along it
    const arms = [...node.ends];
    for (const index of node.through) { const r = scene.roads[index]; let best = Infinity, t = null;
      for (let i = 1; i < r.points.length; i++) { const [ax, az] = r.points[i - 1], [bx, bz] = r.points[i], len = Math.hypot(bx - ax, bz - az) || 1, u = Math.max(0, Math.min(1, ((node.x - ax) * (bx - ax) + (node.z - az) * (bz - az)) / (len * len))), d = Math.hypot(ax + (bx - ax) * u - node.x, az + (bz - az) * u - node.z); if (d < best) { best = d; t = [(bx - ax) / len, (bz - az) / len]; } }
      if (t) for (const sgn of [1, -1]) arms.push({ road: index, kind: r.kind, width: r.width, sidewalk: r.sidewalk, dir: [t[0] * sgn, t[1] * sgn] }); }
    // A junction with signals has one on every approach, side roads too (a side road used to have a stop sign while the main road had lights:
    // nothing told its cars when the main road was at red).
    // Where the map itself says which junctions have signals (OpenStreetMap, when it has been fetched and has any here), the map decides; otherwise the rule.
    const mapSignals = (scene.osm?.nodes || []).filter(q => q.kind === 'signal'), onMap = mapSignals.some(q => Math.hypot(q.x - node.x, q.z - node.z) < node.width / 2 + 14);
    const signalled = P.trafficLight && node.arms >= 3 && (mapSignals.length ? onMap && major : (node.kinds.has('arterial') || (node.arms >= 4 && [...node.kinds].every(q => q === 'street' || q === 'arterial')))) && !byRail(node.x, node.z);
    for (const end of arms) {
      const [dx, dz] = end.dir, back = node.width / 2 + 1.2, side = end.width / 2 + (end.sidewalk ? 0.6 : -0.25);
      const spot = offRoad(node.x + dx * back - dz * side, node.z + dz * back + dx * side);            // on the left as seen by a car approaching the junction (left-hand traffic)
      if (!spot) continue;
      const [px, pz] = spot;
      if (signalled && end.kind !== 'alley') { const first = signals.find(q => q.node === node), group = first && Math.abs(first.dir[0] * dx + first.dir[1] * dz) < 0.7 ? 1 - first.group : first ? first.group : 0; signals.push({ x: px, y: ground(px, pz), z: pz, rot: Math.atan2(dx, dz), node, dir: [dx, dz], group }); }   // approaches along one road share a group: they are green together
      else if (P.stopSign && major && (end.kind === 'lane' || end.kind === 'alley')) stops.push({ x: px, y: ground(px, pz), z: pz, rot: Math.atan2(dx, dz) });
    }
    if (P.curveMirror && !major && random() < P.curveMirror.chance && arms[0]) {
      const [dx, dz] = arms[0].dir, o = node.width / 2 - 0.2, spot = offRoad(node.x - dx * o - dz * o, node.z - dz * o + dx * o);
      if (!spot) continue;
      const [px, pz] = spot;
      if (ok(px, pz)) mirrors.push({ x: px, y: ground(px, pz), z: pz, rot: Math.atan2(dx, dz) - Math.PI / 4 });
    }
  }
  // Direct OSM nodes and tile POIs can describe the same mailbox.
  // Prefer the node coordinates. A post office alone does not imply a box.
  const posts = [], mapped = [];
  for (const type of ['post_box', 'post']) {
    for (const p of scene.pois || []) {
      if (p.class !== type || (type === 'post' && p.subclass !== 'post_box')) continue;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || !inside(p.x,p.z)) continue;
      if (mapped.some(q => Math.hypot(q.x-p.x,q.z-p.z)<2)) continue;
      mapped.push(p);
      const spot = offRoad(p.x,p.z);
      if (!spot) continue;
      const [x,z] = spot;
      if (posts.some(q => Math.hypot(q.x-x,q.z-z)<2)) continue;
      // Face the nearest carriageway unless the box moved off the road.
      let rot = Math.atan2(p.x-x,p.z-z);
      if (x===p.x && z===p.z) {
        search: for (let r=.5; r<=10; r+=.5) for (let k=0; k<24; k++) {
          const a=k*Math.PI/12;
          if (driven(x+r*sin(a),z+r*cos(a))) { rot=a; break search; }
        }
      }
      posts.push({x,y:ground(x,z),z,rot});
    }
  }
  // The square red post box as it stands on a Japanese street: a concrete pad, a flanged foot and a square leg, the body with rounded corners, a stepped
  // cap that overhangs, a hood over each mouth, a hasp at the side; its face (mouths, plates, mark, collection times, door) is painted (postBoxTexture).
  { const red = '#d0271d', deep = '#a81e16', bw = 0.5, bh = 0.62, bd = 0.42, r = 0.035, y0 = 0.66, parts = [
      { geometry: box(0.62, 0.06, 0.56), color: '#a9a69d', matrix: M(0, 0.03, 0) }, { geometry: box(0.3, 0.035, 0.3), color: deep, matrix: M(0, 0.078, 0) }, { geometry: box(0.2, 0.56, 0.2), color: red, matrix: M(0, 0.375, 0) }, { geometry: box(0.26, 0.03, 0.26), color: deep, matrix: M(0, 0.645, 0) },
      { geometry: box(bw - r * 2, bh, bd), color: red, matrix: M(0, y0 + bh / 2, 0) }, { geometry: box(bw, bh, bd - r * 2), color: red, matrix: M(0, y0 + bh / 2, 0) },
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => ({ geometry: cyl(r, r, bh, 10), color: red, matrix: M(sx * (bw / 2 - r), y0 + bh / 2, sz * (bd / 2 - r)), smooth: true })),
      { geometry: box(bw + 0.05, 0.035, bd + 0.07), color: deep, matrix: M(0, y0 + bh + 0.017, 0.01) }, { geometry: box(bw - 0.02, 0.03, bd), color: red, matrix: M(0, y0 + bh + 0.05, 0) }, { geometry: box(bw - 0.12, 0.022, bd - 0.1), color: red, matrix: M(0, y0 + bh + 0.076, 0) },
      ...[-0.12, 0.12].map(x => ({ geometry: box(0.225, 0.02, 0.06), color: deep, matrix: M(x, y0 + bh - 0.088, bd / 2 + 0.028, 1, 1, 1, 0.3) })), ...[-0.12, 0.12].flatMap(x => [-1, 1].map(sd => ({ geometry: box(0.012, 0.07, 0.05), color: deep, matrix: M(x + sd * 0.108, y0 + bh - 0.12, bd / 2 + 0.022) }))),
      { geometry: box(0.014, 0.09, 0.05), color: '#c9cdce', matrix: M(bw / 2 + 0.006, y0 + 0.13, 0.1) }, { geometry: box(0.02, 0.03, 0.03), color: '#8d9296', matrix: M(bw / 2 + 0.012, y0 + 0.13, 0.1) }];
    put('Post boxes', mergeColored(parts), posts);
    const face = new THREE.PlaneGeometry(bw - r * 2 + 0.02, bh - 0.02).translate(0, y0 + bh / 2, bd / 2 + 0.002); { const uv = face.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }   // (the painted pictures have their top at v = 0)
    put('Post box faces', face, posts, new THREE.MeshStandardMaterial({ map: postBoxTexture(), roughness: 0.5 })); }
  for (const p of posts) solids.as('post').circle(p.x, p.z, 0.3, 1.3);
  // A steel aerial tower, as stands on the roof of a telephone exchange or by itself behind a row of shops: four legs drawn in toward the top, a ring of
  // angle iron at every stage with a cross of braces on each face, painted red and white stage about, a ladder up the middle inside its hoop cage,
  // two platforms with rails, dishes and panel aerials on them, a rod and a red lamp on top. (22 m tall as drawn; scaled per tower. scene.towers: [{ x, z, height }] stands one on the ground.)
  { const parts = [], Y = new THREE.Vector3(0, 1, 0), toward = (pos, dir) => new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(...dir).normalize()), new THREE.Vector3(1, 1, 1));
    const strut = (a2, b2, r, color, sides = 5) => { const d = [b2[0] - a2[0], b2[1] - a2[1], b2[2] - a2[2]], len = Math.hypot(...d); parts.push({ geometry: cyl(r, r, len, sides), color, matrix: toward([(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2, (a2[2] + b2[2]) / 2], d) }); };
    const n = 11, Ht = 22, half = k => 1.7 - 1.15 * Math.pow(k / n, 0.8), yOf = k => Ht * (1 - Math.pow(1 - k / n, 1.25)), red = '#c8402e', white = '#eeeeea', corners = w => [[-w, -w], [w, -w], [w, w], [-w, w]];
    for (let k = 0; k < n; k++) { const y0 = yOf(k), y1 = yOf(k + 1), c0 = corners(half(k)), c1 = corners(half(k + 1)), col = k % 2 ? white : red;
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; strut([c0[i][0], y0, c0[i][1]], [c1[i][0], y1, c1[i][1]], 0.075 - k * 0.003, col, 6); strut([c1[i][0], y1, c1[i][1]], [c1[j][0], y1, c1[j][1]], 0.035, col);
        strut([c0[i][0], y0, c0[i][1]], [c1[j][0], y1, c1[j][1]], 0.026, col, 4); strut([c0[j][0], y0, c0[j][1]], [c1[i][0], y1, c1[i][1]], 0.026, col, 4); } }
    for (const [x, z] of corners(1.7)) parts.push({ geometry: box(0.55, 0.3, 0.55), color: '#a9a69d', matrix: M(x, 0.15, z) });                                                   // the footings
    for (const sx of [-0.2, 0.2]) strut([sx, 0.3, 0], [sx, Ht - 0.3, 0], 0.02, '#b9bdbf', 4); for (let y = 0.6; y < Ht - 0.3; y += 0.32) strut([-0.2, y, 0], [0.2, y, 0], 0.012, '#b9bdbf', 4);   // the ladder
    for (let y = 2.6; y < Ht - 0.4; y += 0.9) parts.push({ geometry: new THREE.TorusGeometry(0.36, 0.012, 4, 12, Math.PI * 1.5), color: '#b9bdbf', matrix: M(0, y, 0.18, 1, 1, 1, Math.PI / 2, 0, -Math.PI * 0.25) });   // its cage
    for (const k of [7, 10]) { const y = yOf(k), w = half(k) + 0.55, c = corners(w); parts.push({ geometry: box(w * 2, 0.05, w * 2), color: '#8d9296', matrix: M(0, y, 0) });  // a platform, its posts and two rails
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, mx = (c[i][0] + c[j][0]) / 2, mz = (c[i][1] + c[j][1]) / 2; strut([c[i][0], y, c[i][1]], [c[i][0], y + 1.05, c[i][1]], 0.022, '#d9d9d6', 4); strut([mx, y, mz], [mx, y + 1.05, mz], 0.018, '#d9d9d6', 4);
        for (const h of [0.55, 1.05]) strut([c[i][0], y + h, c[i][1]], [c[j][0], y + h, c[j][1]], 0.018, '#d9d9d6', 4); }
      for (const [ang, r] of k === 7 ? [[0.4, 0.75], [2.6, 0.6], [4.4, 0.5]] : [[1.2, 0.45]]) { const dx = Math.sin(ang), dz = Math.cos(ang), x = dx * (w + 0.12), z = dz * (w + 0.12);   // dishes, each in its drum, looking outward
        parts.push({ geometry: cyl(r, r * 0.92, 0.3, 18), color: '#f1f1ee', matrix: toward([x, y + 1.0, z], [dx, 0, dz]), smooth: true }); strut([x * 0.6, y + 1.0, z * 0.6], [x * 0.95, y + 1.0, z * 0.95], 0.04, '#8d9296', 5); }
      if (k === 10) for (let i = 0; i < 6; i++) { const ang = i * Math.PI / 3, x = Math.sin(ang) * (w - 0.1), z = Math.cos(ang) * (w - 0.1); parts.push({ geometry: box(0.16, 1.5, 0.07), color: '#e9e9e6', matrix: M(x, y + 1.45, z, 1, 1, 1, 0, ang, 0) }); strut([x, y, z], [x, y + 2.3, z], 0.025, '#8d9296', 5); } }   // panel aerials on their poles
    strut([0, Ht, 0], [0, Ht + 2.4, 0], 0.03, '#d9d9d6', 5); parts.push({ geometry: new THREE.SphereGeometry(0.13, 10, 8), color: '#e0352b', matrix: M(0, Ht + 0.25, 0.12), smooth: true });
    // Where they stand follows the map: what OpenStreetMap marks as a tower or a mast (scene.osm.towers), the map tiles' own tower points, and scene.towers.
    const marked = [...(scene.towers || []), ...(scene.pois || []).filter(q => ['tower', 'communications_tower', 'mast'].includes(q.class) || ['tower', 'communications_tower', 'mast'].includes(q.subclass)), ...(scene.osm?.towers || []).filter(t => t.kind === 'tower' || t.kind === 'mast')];
    const stands = (x, z) => ok(x, z) && !(grid.at(x, z) >= C.ALLEY && grid.at(x, z) <= C.ARTERIAL);
    const towers = [...(buildings.roofTowers || []), ...marked.filter((t, i) => stands(t.x, t.z) && !marked.slice(0, i).some(u => Math.hypot(u.x - t.x, u.z - t.z) < 6)).map(t => ({ x: t.x, y: ground(t.x, t.z), z: t.z, rot: t.rot || 0, scale: Math.min(4, Math.max(0.5, (t.height || (t.kind === 'mast' ? 25 : 40)) / 22)), ground: true }))];
    put('Steel towers', mergeColored(parts), towers);
    for (const t of towers) if (t.ground) solids.as('post').circle(t.x, t.z, 1.9 * t.scale, 22 * t.scale);
    // A pylon of a power line, where the map has one: galvanised, four legs to a narrow waist, three pairs of arms with a string of insulators at each
    // end, a peak for the earth wire. And the line itself: the wires hang from pylon to pylon with their sag.
    parts.length = 0; { const zinc = '#aeb3b5', nP = 9, HP = 22, hw = k => 2.1 - 1.72 * Math.pow(k / nP, 0.7), yP = k => HP * 0.86 * k / nP, ARMS = [[12.6, 4.4], [15.6, 3.8], [18.6, 3.2]];
      for (let k = 0; k < nP; k++) { const c0 = corners(hw(k)), c1 = corners(hw(k + 1)), y0 = yP(k), y1 = yP(k + 1);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; strut([c0[i][0], y0, c0[i][1]], [c1[i][0], y1, c1[i][1]], 0.07 - k * 0.004, zinc, 5); strut([c1[i][0], y1, c1[i][1]], [c1[j][0], y1, c1[j][1]], 0.028, zinc, 4);
          strut([c0[i][0], y0, c0[i][1]], [c1[j][0], y1, c1[j][1]], 0.024, zinc, 4); strut([c0[j][0], y0, c0[j][1]], [c1[i][0], y1, c1[i][1]], 0.024, zinc, 4); } }
      const w = hw(nP); for (const [sx, sz] of corners(w)) strut([sx, yP(nP), sz], [0, HP, 0], 0.035, zinc, 4);                                                      // the peak
      for (const [y, len] of ARMS) for (const sd of [-1, 1]) { for (const sz of [-w, w]) { strut([sd * w, y, sz], [sd * len, y + 0.25, 0], 0.03, zinc, 4); strut([sd * w, y + 1.3, sz], [sd * len, y + 0.25, 0], 0.024, zinc, 4); }
          for (let q = 1; q < 4; q++) strut([sd * (w + (len - w) * q / 4), y + 0.25 * q / 4, -w * (1 - q / 4)], [sd * (w + (len - w) * q / 4), y + 0.25 * q / 4, w * (1 - q / 4)], 0.016, zinc, 4);
          for (let q = 0; q < 6; q++) parts.push({ geometry: cyl(0.085, 0.085, 0.07, 8), color: q % 2 ? '#6b4a3a' : '#8a5f48', matrix: M(sd * len, y + 0.16 - q * 0.19, 0) }); }   // the insulators
      for (const [x, z] of corners(2.1)) parts.push({ geometry: box(0.6, 0.35, 0.6), color: '#a9a69d', matrix: M(x, 0.17, z) });
      const lines = scene.osm?.powerLines || [], pylons = [], wires = [], inTown = (x, z) => Math.abs(x) <= scene.size / 2 && Math.abs(z) <= scene.size / 2;
      for (const line of lines) { const P = line.points, list = [];
        for (let i = 0; i < P.length; i++) { const [x, z] = P[i], a = P[Math.max(0, i - 1)], b2 = P[Math.min(P.length - 1, i + 1)], dx = b2[0] - a[0], dz = b2[1] - a[1], here = inTown(x, z);
          const tagged = (scene.osm?.towers || []).find(t => t.kind === 'pylon' && Math.hypot(t.x - x, t.z - z) < 4), scale = Math.min(3.5, Math.max(0.8, (tagged?.height || 34) / HP));
          const py = { x, z, y: here ? ground(x, z) : ground(Math.max(-scene.size / 2 + 1, Math.min(scene.size / 2 - 1, x)), Math.max(-scene.size / 2 + 1, Math.min(scene.size / 2 - 1, z))), rot: Math.atan2(-dx, -dz), scale, here }; list.push(py);
          if (here && !pylons.some(q => Math.hypot(q.x - x, q.z - z) < 4)) { pylons.push(py); solids.as('post').circle(x, z, 2.3 * scale, HP * scale); } }
        for (let i = 0; i + 1 < list.length; i++) { const A = list[i], B = list[i + 1]; if (!A.here && !B.here) continue;                                               // the wires of one span: three a side and the earth wire
          const tip = (p, sx, y) => [p.x + Math.cos(p.rot) * sx * p.scale, p.y + y * p.scale, p.z - Math.sin(p.rot) * sx * p.scale], span = Math.hypot(B.x - A.x, B.z - A.z);
          for (const [sx, y] of [...ARMS.flatMap(([y, len]) => [[-len, y - 0.95], [len, y - 0.95]]), [0, HP]]) { const a = tip(A, sx, y), b = tip(B, sx, y), sag = Math.min(9, span * span / 9000) * (y === HP ? 0.6 : 1);
            for (let q = 0; q < 10; q++) { const u0 = q / 10, u1 = (q + 1) / 10, pt = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]; wires.push([pt(u0), pt(u1)]); } } } }
      put('Pylons', mergeColored(parts), pylons);
      if (wires.length) { parts.length = 0; for (const [a, b] of wires) strut(a, b, 0.022, '#3a3d40', 3); const mesh = new THREE.Mesh(mergeColored(parts), flat); mesh.name = 'Power lines'; mesh.castShadow = false; group.add(mesh); counts['Power lines'] = lines.length; } }
    // A tall chimney where the map marks one: a tapering concrete shaft banded red and white toward the top, with its rim.
    { const stacks = (scene.osm?.towers || []).filter(t => t.kind === 'chimney' && stands(t.x, t.z)).map(t => ({ x: t.x, y: ground(t.x, t.z), z: t.z, scale: Math.min(4, Math.max(0.5, (t.height || 45) / 22)) }));
      parts.length = 0; for (let k = 0; k < 8; k++) { const r0 = 1.0 - k * 0.055, r1 = 1.0 - (k + 1) * 0.055; parts.push({ geometry: cyl(r1, r0, 22 / 8, 20), color: k < 4 ? '#c9c5ba' : k % 2 ? '#eeeeea' : '#c8402e', matrix: M(0, (k + 0.5) * 22 / 8, 0), smooth: true }); }
      parts.push({ geometry: cyl(0.6, 0.58, 0.25, 20), color: '#5d6163', matrix: M(0, 22.1, 0) }); put('Chimneys', mergeColored(parts), stacks); for (const c of stacks) solids.as('post').circle(c.x, c.z, 1.1 * c.scale, 22 * c.scale); } }
  // The lamps of a shopping street ("lily-of-the-valley lamps"): a painted pole on a flanged foot with a moulded sleeve, two arms that rise and curl over,
  // a milk-glass globe hung from each under its cap and a third on top, a ring where the arms spring, and the brackets that carry the street's banner.
  { const lamps = [];
    for (const lot of buildings.lots || []) { const f = lot.front; if (lot.kind !== 'shop' || !f || (lot.seed >>> 4) % 3) continue;
      const x = f.x - f.dx * (f.len / 2 - 0.25) + f.nx * 0.85, z = f.z - f.dz * (f.len / 2 - 0.25) + f.nz * 0.85;
      if (!surface.landmarkWalk?.(x,z) && ok(x, z) && !lamps.some(l => Math.hypot(l.x - x, l.z - z) < 9)) lamps.push({ x, y: ground(x, z), z, rot: Math.atan2(-f.dz, f.dx), seed: lot.seed, nx: f.nx, nz: f.nz }); }
    const paint = '#2f4a3d', dark = '#22362c', glass = '#fff4d6', parts = [
      { geometry: cyl(0.12, 0.15, 0.06, 12), color: dark, matrix: M(0, 0.03, 0) }, { geometry: cyl(0.085, 0.1, 0.9, 12), color: paint, matrix: M(0, 0.5, 0), smooth: true }, { geometry: cyl(0.1, 0.1, 0.05, 12), color: dark, matrix: M(0, 0.96, 0) }, { geometry: cyl(0.095, 0.095, 0.04, 12), color: dark, matrix: M(0, 0.3, 0) },
      { geometry: cyl(0.045, 0.065, 3.3, 10), color: paint, matrix: M(0, 2.6, 0), smooth: true }, { geometry: cyl(0.075, 0.075, 0.07, 12), color: dark, matrix: M(0, 3.72, 0) }, { geometry: cyl(0.06, 0.06, 0.05, 12), color: dark, matrix: M(0, 4.22, 0) },
      { geometry: cyl(0.03, 0.045, 0.22, 8), color: paint, matrix: M(0, 4.36, 0) }, { geometry: cyl(0.1, 0.05, 0.07, 12), color: dark, matrix: M(0, 4.5, 0) }, { geometry: new THREE.SphereGeometry(0.17, 16, 12), color: glass, matrix: M(0, 4.68, 0), smooth: true }, { geometry: cyl(0.012, 0.03, 0.08, 6), color: dark, matrix: M(0, 4.88, 0) }];
    for (const sx of [-1, 1]) { const path = [[0.04, 3.74], [0.2, 4.0], [0.42, 4.14], [0.62, 4.1], [0.7, 3.98]];                                                             // an arm: up from the ring, over, and down a little to the cap
      for (let i = 0; i + 1 < path.length; i++) { const [x0, y0] = path[i], [x1, y1] = path[i + 1], len = Math.hypot(x1 - x0, y1 - y0); parts.push({ geometry: cyl(0.02, 0.022, len + 0.02, 6), color: paint, matrix: M(sx * (x0 + x1) / 2, (y0 + y1) / 2, 0, 1, 1, 1, 0, 0, -sx * Math.atan2(x1 - x0, y1 - y0)), smooth: true }); }
      parts.push({ geometry: cyl(0.016, 0.016, 0.3, 6), color: dark, matrix: M(sx * 0.28, 3.86, 0, 1, 1, 1, 0, 0, -sx * 1.0) });                                              // the scroll under the arm
      parts.push({ geometry: cyl(0.045, 0.11, 0.07, 12), color: dark, matrix: M(sx * 0.7, 3.93, 0) }, { geometry: new THREE.SphereGeometry(0.16, 16, 12), color: glass, matrix: M(sx * 0.7, 3.75, 0, 1, 1.05, 1), smooth: true }, { geometry: cyl(0.03, 0.01, 0.04, 6), color: dark, matrix: M(sx * 0.7, 3.57, 0) });
      parts.push({ geometry: cyl(0.01, 0.01, 0.5, 5), color: dark, matrix: M(0, sx > 0 ? 3.42 : 2.5, 0.27, 1, 1, 1, Math.PI / 2) }); }                                         // the two rods of the banner
    parts.push({ geometry: box(0.012, 0.86, 0.44), color: '#c8372b', matrix: M(0, 2.96, 0.29) }, { geometry: box(0.014, 0.1, 0.44), color: '#f6f1e4', matrix: M(0, 3.25, 0.29) }, { geometry: box(0.014, 0.05, 0.44), color: '#f6f1e4', matrix: M(0, 2.62, 0.29) });   // the banner
    put('Shopping street lamps', mergeColored(parts), lamps);
    for (const l of lamps) { const c = Math.cos(l.rot), sn = Math.sin(l.rot); (group.userData.lampHeads ||= []).push([l.x, l.y + 4.68, l.z, 4.68], [l.x + 0.7 * c, l.y + 3.75, l.z - 0.7 * sn, 0], [l.x - 0.7 * c, l.y + 3.75, l.z + 0.7 * sn, 0]); }   // their globes glow after dark
    for (const l of lamps) solids.as('post').circle(l.x, l.z, 0.14, 4.5); }
  // --- The signal controller ------------------------------------------------------------------------------------------------
  // Every signalled junction runs a fixed cycle: one road green, yellow, all red, then the other road. The walker's signal on a pole is for people
  // walking the same way as its cars (they cross the other road): green with the cars, flashing before the cars' green ends, then red.
  // The timetable is fixed (no random numbers), so a town always runs the same; `props.signalTiming` in the preset changes it:
  // { green, yellow, allRed, walkBlink, walkClear, offsets: [seconds for each junction] }. world.signals() reads the state at any moment.
  if (signals.length) {
    const T = { green: 20, yellow: 3, allRed: 2, walkBlink: 4, walkClear: 3, ...(P.signalTiming || {}) }, half = T.green + T.yellow + T.allRed, cycle = half * 2;
    const nodes = [...new Set(signals.map(q => q.node))]; signals.forEach(q => { q.junction = nodes.indexOf(q.node); });
    const offsetOf = j => T.offsets?.[j] ?? (j * 11) % cycle;
    const stateAt = (q, time) => { const t = ((time + offsetOf(q.junction)) % cycle + cycle) % cycle, u = t - q.group * half, own = u >= 0 && u < half ? u : -1;
      const car = own < 0 ? 'red' : own < T.green ? 'green' : own < T.green + T.yellow ? 'yellow' : 'red', walkEnd = T.green - T.walkClear;
      const walk = own < 0 || own >= walkEnd ? 'red' : own < walkEnd - T.walkBlink ? 'green' : 'blink';
      return { car, walk, left: own < 0 ? 0 : car === 'green' ? T.green - own : car === 'yellow' ? T.green + T.yellow - own : 0 }; };
    // The lit lamp is the face of an LED unit: rows of bright points on black, brightest at the middle. It is drawn unlit and outside the tone
    // mapping so that red stays red and green stays green by day and by night (as a glowing dome it washed out to pale orange and looked like a sticker).
    const led = (hex, figure) => { const S2 = 128, c = document.createElement('canvas'); c.width = c.height = S2; const g = c.getContext('2d'); g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, S2, S2);
      const inFigure = (u, v) => { if (!figure) return Math.hypot(u, v) < 0.94; const head = Math.hypot(u - (figure === 'go' ? 0.08 : 0), v + 0.62) < 0.17, body = Math.abs(u) < 0.2 && v > -0.42 && v < 0.12;
        const legs = figure === 'go' ? v >= 0.12 && v < 0.82 && (Math.abs(u - (v - 0.12) * 0.55) < 0.1 || Math.abs(u + (v - 0.12) * 0.5) < 0.1) : v >= 0.12 && v < 0.82 && Math.abs(Math.abs(u) - 0.11) < 0.085;
        const arms = figure === 'go' ? v > -0.4 && v < 0.05 && (Math.abs(u - 0.2 - (v + 0.4) * 0.45) < 0.07 || Math.abs(u + 0.2 + (v + 0.4) * 0.4) < 0.07) : v > -0.4 && v < 0.1 && Math.abs(Math.abs(u) - 0.29) < 0.06; return head || body || legs || arms; };
      const col = new THREE.Color(hex), N2 = 19; for (let r = 0; r < N2; r++) for (let q = 0; q < N2; q++) { const u = ((q + (r % 2 ? 0.5 : 0) + 0.25) / N2) * 2 - 1, v = ((r + 0.5) / N2) * 2 - 1; if (!inFigure(u, v)) continue;
          const k = figure ? 1 : 1 - 0.28 * Math.hypot(u, v), px = (u + 1) / 2 * S2, py = (v + 1) / 2 * S2, halo = g.createRadialGradient(px, py, 0, px, py, 5.2); halo.addColorStop(0, `rgba(${Math.round(255 * Math.min(1, col.r * 0.55 + 0.5) * k)},${Math.round(255 * Math.min(1, col.g * 0.7 + 0.32) * k)},${Math.round(255 * Math.min(1, col.b * 0.7 + 0.3) * k)},1)`); halo.addColorStop(0.4, `rgba(${Math.round(col.r * 255 * k)},${Math.round(col.g * 255 * k)},${Math.round(col.b * 255 * k)},0.95)`); halo.addColorStop(1, `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},0)`);
          g.fillStyle = halo; g.fillRect(px - 6, py - 6, 12, 12); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); };
    const glow = (hex, k, figure) => led(hex, figure);
    const dome = x => new THREE.CircleGeometry(0.15, 24).applyMatrix4(M(3.1 + x * 0.4 / 0.44, 5.6, 0.106)), plate = y => new THREE.PlaneGeometry(0.245, 0.245).applyMatrix4(M(0, y, 0.35));
    const lamps = { green: instanced(dome(-0.44), glow('#19e0a0', 2.6), signals, 'Signal green'), yellow: instanced(dome(0), glow('#ffb400', 2.6), signals, 'Signal yellow'), red: instanced(dome(0.44), glow('#ff2414', 2.6), signals, 'Signal red'),
      walkGreen: instanced(plate(2.6), glow('#22e39a', 2.2, 'go'), signals, 'Walk green'), walkRed: instanced(plate(2.9), glow('#ff2414', 2.2, 'stop'), signals, 'Walk red') };
    const shown = {}, hidden = new THREE.Matrix4().makeScale(0, 0, 0), keep = {};
    for (const [name, mesh] of Object.entries(lamps)) { mesh.frustumCulled = false; mesh.castShadow = false; keep[name] = signals.map((_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m; }); shown[name] = signals.map(() => null); group.add(mesh); }
    let clock = 0;
    const apply = () => { const touched = new Set();
      signals.forEach((q, i) => { const st = stateAt(q, clock), blinkOn = Math.floor(clock * 2.5) % 2 === 0;
        const want = { green: st.car === 'green', yellow: st.car === 'yellow', red: st.car === 'red', walkGreen: st.walk === 'green' || (st.walk === 'blink' && blinkOn), walkRed: st.walk === 'red' };
        for (const name in want) if (shown[name][i] !== want[name]) { shown[name][i] = want[name]; lamps[name].setMatrixAt(i, want[name] ? keep[name][i] : hidden); touched.add(name); } });
      for (const name of touched) lamps[name].instanceMatrix.needsUpdate = true; };
    apply();
    group.userData.update = dt => { clock += dt; apply(); };
    group.userData.setSignalClock = t => { clock = t; apply(); };
    group.userData.signalTable = { T, nodes, items: signals, offsetOf };   // the rule itself, for the simulation export
    group.userData.signalStates = (time = clock) => nodes.map((node, id) => ({ id, x: node.x, z: node.z, cycle, approaches: signals.filter(q => q.junction === id).map(q => ({ x: q.x, z: q.z, from: q.dir, group: q.group, ...stateAt(q, time) })) }));
  }
  put('Traffic lights', trafficLight(), signals); put('Stop signs', stopSign(), stops); put('Curve mirrors', curveMirror(), mirrors);
  for (const p of signals) solids.as('signal_pole').circle(p.x, p.z, 0.14);
  for (const p of [...stops, ...mirrors]) solids.as('sign').circle(p.x, p.z, 0.09);
  // guardrails (between sidewalk and carriageway; left open before a junction)
  const rails = [];
  if (P.guardrail) for (const road of scene.roads) {
    if (!P.guardrail.roads.includes(road.kind) || !road.sidewalk) continue;
    for (const [x, z, dx, dz, s] of walkPolyline(road.points, 2, 1)) {
      if (Math.floor(s / 2) % P.guardrail.every === P.guardrail.every - 1) continue;                   // gaps here and there
      for (const side of [-1, 1]) {
        const o = (road.width / 2 + 0.22) * side, px = x - dz * o, pz = z + dx * o;
        if (!ok(px, pz) || grid.at(px, pz) !== C.SIDEWALK || junctions.near(px, pz, 5) || [-1, 0, 1].some(d => surface.deck.at(px + dx * d, pz + dz * d))) continue;   // (a bridge has its own railing)
        // The section is two metres long. Leave its full length outside
        // both ends of a crossing, including crossings between junctions.
        if(surface.zebraBands?.some(([x0,z0,x1,z1])=>
          (px-x0)**2+(pz-z0)**2<9||(px-x1)**2+(pz-z1)**2<9))continue;
        const far = road.width / 2 + (road.sidewalk || 0) + 1.6; if (surface.parkAt?.(x - dz * far * side, z + dx * far * side)) continue;   // leave the way into a parking lot open
        if ([-0.9, 0, 0.9].some(d => surface.solids.hit(px + dx * d, pz + dz * d, null, 0.1))) continue;                                       // a section stops short of a street tree or a pole: it does not run through one
        // a section follows the slope of the road: its height and lean come from the ground at its two ends (level sections stuck out into the air on a hill)
        const h0 = ground(px - dx, pz - dz), h1 = ground(px + dx, pz + dz), slope = (h1 - h0) / 2, n = Math.hypot(slope, 1);
        rails.push({ x: px, y: (h0 + h1) / 2, z: pz, rot: Math.atan2(dx, dz), up: [-dx * slope / n, 1 / n, -dz * slope / n] });
      }
    }
  }
  if(preset.architecturalDetail && rails.length){
    const posts=pedestrianRail(group,rails);
    counts.Guardrails=rails.length;
    counts['Guardrail posts']=posts.length;
  }else put('Guardrails',guardrail(),rails);
  // The gutters. Along a Japanese back street the rain runs in a concrete channel at the road's edge, covered by a row of concrete lids with a hand slot
  // at each end, and every few metres a steel grating. They are laid as real slabs, two metres at a time, following the slope of the road.
  { const lids = [], kinds = new Set(['lane', 'alley', 'street']);
    for (const road of scene.roads) { if (!kinds.has(road.kind) || road.bridge || (road.kind === 'street' && road.sidewalk)) continue;
      for (const [x, z, dx, dz] of walkPolyline(road.points, 2, 1)) for (const side of [-1, 1]) {
        const o = (road.width / 2 - 0.03) * side, px = x - dz * o, pz = z + dx * o, v = grid.at(x - dz * (road.width / 2 - 0.45) * side, z + dx * (road.width / 2 - 0.45) * side);
        if (!ok(px, pz) || !(v >= C.ALLEY && v <= C.ARTERIAL) || grid.at(px, pz) === C.SIDEWALK || [-2.5, -1.2, 1.2, 2.5].some(d => surface.deck.at(px + dx * d, pz + dz * d)) || surface.solids.hit(px, pz, null, 0.25) || Math.abs(ground(px, pz) - (ground(px - dx, pz - dz) + ground(px + dx, pz + dz)) / 2) > 0.06 || surface.deck.at(px, pz) || surface.railAt(px, pz) || junctions.near(px, pz, road.width / 2 + 1.2)) continue;
        const outer = grid.at(x - dz * (road.width / 2 + 0.5) * side, z + dx * (road.width / 2 + 0.5) * side); if ((outer >= C.ALLEY && outer <= C.ARTERIAL) || [0.25, 0.5, 0.8].some(d => grid.at(x - dz * (road.width / 2 + d) * side, z + dx * (road.width / 2 + d) * side) === C.BUILDING)) continue;   // another road joins here, or a doorstep comes right down to the road
        const h0 = ground(px - dx, pz - dz), h1 = ground(px + dx, pz + dz), slope = (h1 - h0) / 2, n = Math.hypot(slope, 1);
        lids.push({ x: px, y: (h0 + h1) / 2 + 0.006, z: pz, rot: Math.atan2(dx, dz), up: [-dx * slope / n, 1 / n, -dz * slope / n] });
      } }
    // Flat marks (the rim, the hand slots, the bars of the grating) are single faces lying on the slabs, not boxes: nobody sees their sides, and with a lid
    // every two metres along every back street the boxes came to over a million triangles in a dense town.
    const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    const parts = [{ geometry: flat(0.36, 2.0), color: '#77756f', matrix: M(0, 0.006, 0) }];                                         // the channel's rim
    for (let k = 0; k < 4; k++) { const z = -0.75 + k * 0.5, grate = k === 2;
      if (grate) { parts.push({ geometry: flat(0.3, 0.46), color: '#2c2e30', matrix: M(0, 0.013, z) }); for (let j = 0; j < 6; j++) parts.push({ geometry: flat(0.28, 0.03), color: '#6c7074', matrix: M(0, 0.019, z - 0.2 + j * 0.08) }); for (const sx of [-0.145, 0.145]) parts.push({ geometry: flat(0.014, 0.46), color: '#55595d', matrix: M(sx, 0.02, z) }); }
      else { parts.push({ geometry: box(0.3, 0.024, 0.475), color: k % 2 ? '#b3b0a7' : '#a9a69d', matrix: M(0, 0.006, z) }); for (const dz2 of [-0.2, 0.2]) parts.push({ geometry: flat(0.09, 0.028), color: '#3a3a37', matrix: M(0, 0.021, z + dz2) }); } }
    put('Gutter lids', mergeColored(parts), lids); }
  for (const p of rails) solids.as('guardrail').segment(p.x - sin(p.rot), p.z - cos(p.rot), p.x + sin(p.rot), p.z + cos(p.rot), 0.07, 0.85);   // 2 m long, low enough to jump
  // cars
  const cars = { sedan: [], kei: [] };
  if (P.cars?.enabled) for (const road of scene.roads) {                 // parked cars make time look frozen, so none by default
    const spacing = P.cars.spacing[road.kind];
    if (!spacing || !P.cars.roads.includes(road.kind)) continue;
    for (const [x, z, dx, dz] of walkPolyline(road.points, spacing, spacing * random())) {
      if (random() < 0.3) continue;
      const side = random() < 0.5 ? 1 : -1, parked = road.kind === 'lane';
      const o = (parked ? road.width / 2 - 1.15 : road.kind === 'arterial' ? road.width * (random() < 0.5 ? 0.125 : 0.375) : road.width / 4) * side, px = x - dz * o, pz = z + dx * o;
      if (!inside(px, pz, 3) || !isRoad(grid.at(px, pz)) || junctions.near(px, pz, 3)) continue;
      const kei = random() < (parked ? 0.6 : 0.3);
      // left-hand traffic: drive in the lane on the left of the direction of travel
      cars[kei ? 'kei' : 'sedan'].push({ x: px, y: surface.groundAt(px, pz, null) + 0.02, z: pz, rot: Math.atan2(dx, dz) + (side > 0 ? Math.PI : 0), color: P.cars.colors[Math.floor(random() * P.cars.colors.length)] });
    }
  }
  // Cars standing in the small parking lots (see ground.js). These do not make time look frozen, as cars stopped on the road would, so they are always there.
  if (P.cars?.parked !== false) for (const q of surface.parkings || []) {
    const n = Math.max(1, Math.round(q.along / 2.5)), tones = P.cars?.colors || ['#e9ecee', '#c9cdd1', '#2b2e33', '#7d868c', '#7b1f24', '#27456b', '#d9d2bf'];
    for (let k = 0; k < n; k++) {
      const h = hash2(Math.round(q.cx * 5) + k * 7, Math.round(q.cz * 5)); if (h % 100 >= 58) continue;
      // each car stands in the middle of its own bay, clear of the lines, the kerb stop and whatever is behind the lot
      const u = (k + 0.5) * (q.along / n) - q.along / 2, kei = (h >>> 8) % 100 < 50, len = kei ? 1.7 : 2.17, wid = kei ? 0.74 : 0.87, v = 5.0 - len, x = q.x0 + q.dx * u + q.nx * v, z = q.z0 + q.dz * u + q.nz * v, nose = (h >>> 4) % 3 ? 0 : Math.PI;
      let clear = true; const hs = [];
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const cx = x + q.nx * a * (len + 0.25) + q.dx * b * (wid + 0.2), cz = z + q.nz * a * (len + 0.25) + q.dz * b * (wid + 0.2), c = grid.at(cx, cz); if (c === C.BUILDING || c === C.WATER || surface.deck.at(cx, cz) || surface.solids.hit(cx, cz, null, 0.3)) clear = false; hs.push(surface.heightAt(cx, cz)); }
      if (!clear || [...cars.sedan, ...cars.kei].some(c => Math.hypot(c.x - x, c.z - z) < 2.3)) continue;      // never two cars in one place
      // Stand on the ground as it really lies: the height and the lean of the car come from the ground under its four wheels
      const hf = (hs[6] + hs[8]) / 2, hb = (hs[0] + hs[2]) / 2, hl = (hs[0] + hs[6]) / 2, hr = (hs[2] + hs[8]) / 2, slopeN = (hf - hb) / (2 * (len + 0.25)), slopeD = (hr - hl) / (2 * (wid + 0.2));
      if (Math.abs(slopeN) > 0.14 || Math.abs(slopeD) > 0.1) continue;                                   // too steep to park on
      const up = new THREE.Vector3(-(q.nx * slopeN + q.dx * slopeD), 1, -(q.nz * slopeN + q.dz * slopeD)).normalize();
      const item = { x, y: (hs[0] + hs[2] + hs[6] + hs[8]) / 4 + 0.015, z, rot: Math.atan2(q.nx, q.nz) + nose, up: [up.x, up.y, up.z], color: tones[(h >>> 12) % tones.length] };
      cars[kei ? 'kei' : 'sedan'].push(item);
      solids.as('parked_car').segment(x - q.nx * (len - wid), z - q.nz * (len - wid), x + q.nx * (len - wid), z + q.nz * (len - wid), wid + 0.05, 1.5);
    }
  }
  // The glass of the cars is its own material: dark and mirror-smooth, so that it carries the sky and the street
  { const carGlass = new THREE.MeshStandardMaterial({ color: '#5f7688', roughness: 0.07, metalness: 0.88, envMapIntensity: 1.3, side: THREE.DoubleSide }), sd = sedan(), kv = keiVan();
    put('Cars sedan', sd.body, cars.sedan, paint); put('Cars kei', kv.body, cars.kei, paint); const plain = list => list.map(c => ({ ...c, color: null }));   // (the glass does not take the car's paint)
    put('Cars sedan glass', sd.glass, plain(cars.sedan), carGlass); put('Cars kei glass', kv.glass, plain(cars.kei), carGlass); }
  // bicycles (in front of buildings)
  vending = vending.filter(v => !driven(v.x, v.z));
  const bikeItems = bikes.filter(([x, z]) => ok(x, z) && !driven(x, z)).map(([x, z, rot]) => ({ x, y: ground(x, z), z, rot, color: ['#d7dadb', '#2f5d86', '#b5443c', '#3d7a5a', '#e2b93b', '#444749'][Math.floor(random() * 6)] }));
  if(preset.architecturalDetail){
    const entries=(buildings.lots||[]).map(l=>l.entry).filter(Boolean);
    const clear=(x,z)=>ok(x,z)&&!solids.hit(x,z,null,.23)&&
      !bikeItems.some(b=>Math.abs(b.x-x)<1.05&&Math.abs(b.z-z)<1.05)&&
      !vending.some(b=>Math.hypot(b.x-x,b.z-z)<1.15);
    const sites=cycleSites(scene,surface,clear,entries);
    const racks=[],docks=[],signs=[];
    group.userData.cycleSites=sites.map(q=>[q.x,q.z,q.slots.length,q.slots.filter(t=>t.occupied).length]);
    for(const site of sites)for(const t of site.slots){
      (site.rental?docks:racks).push(t);
      const x=t.x+.79*sin(t.rot),z=t.z+.79*cos(t.rot);
      solids.as('bicycle').segment(t.x+.2*sin(t.rot),t.z+.2*cos(t.rot),x,z,.16,.4);
      if(site.rental)solids.as('bicycle').circle(x+.218*cos(t.rot),z-.218*sin(t.rot),.13,.95);
      else if(t===site.slots[0]){
        const post={x:x-.31*cos(t.rot),z:z+.31*sin(t.rot),y:t.y,rot:t.rot};
        signs.push(post);
        solids.as('bicycle').circle(post.x,post.z,.06,2.12);
      }
      if(t.occupied)bikeItems.push({...t,color:t.tint});
    }
    // The steel wheel troughs sit on paired base rails. An empty slot
    // keeps its wheel guide and its own collision footprint.
    const parts=[],piece=(x,y,z,w,h,d,color)=>parts.push({geometry:box(w,h,d),color,matrix:M(x,y,z)});
    for(const z of [.31,.81])piece(0,.034,z,.775,.059,.094,'#717475');
    for(const x of [-.062,.062]){
      piece(x,.084,.53,.024,.068,.82,'#a5abad');
      piece(x,.218,.901,.022,.36,.035,'#828887');
    }
    piece(0,.393,.901,.148,.025,.033,'#b7babc');
    if(racks.length)put('Wheel stands',mergeColored(parts),racks);
    if(docks.length){
      piece(.218,.441,.782,.153,.873,.19,'#464e52');
      piece(.218,.83,.782,.168,.22,.21,'#c74a37');
      piece(.218,.845,.673,.122,.11,.014,'#233033');
      piece(.218,.942,.782,.17,.018,.21,'#d1d3cb');
      piece(.135,.32,.802,.094,.11,.09,'#4c5054');
      put('Cycle docks',mergeColored(parts),docks);
    }
    if(signs.length){
      const c=document.createElement('canvas'); c.width=320;c.height=256;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#174e83';ctx.fillRect(0,0,320,256);
      ctx.strokeStyle=ctx.fillStyle='#faf8ed';ctx.lineWidth=7;
      ctx.strokeRect(9,9,302,238);
      ctx.font='bold 135px sans-serif';ctx.textAlign='center';ctx.fillText('P',160,125);
      ctx.beginPath();
      for(const x of [101,219]){ctx.moveTo(x+34,191);ctx.arc(x,191,34,0,2*Math.PI);}
      ctx.moveTo(101,191);ctx.lineTo(138,155);ctx.lineTo(204,155);ctx.lineTo(154,191);ctx.closePath();
      ctx.moveTo(154,191);ctx.lineTo(133,140);ctx.moveTo(119,140);ctx.lineTo(148,140);
      ctx.moveTo(219,191);ctx.lineTo(197,134);ctx.lineTo(217,134);ctx.stroke();
      const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
      put('Cycle signs',box(.56,.448,.034).translate(0,1.9,0),signs,new THREE.MeshStandardMaterial({map,roughness:.72}));
      put('Cycle posts',mergeColored([{geometry:box(.054,1.69,.054),color:'#898e90',matrix:M(0,.845,0)}]),signs);
    }
    surface.cycleAt=(x,z)=>sites.some(site=>Math.abs(x-site.x)<5&&Math.abs(z-site.z)<5&&
      site.slots.some(t=>Math.abs(x-t.x)<1.22&&Math.abs(z-t.z)<1.22));
  }
  put('Bicycles', bicycle(), bikeItems, paint);
  for (const p of bikeItems) solids.as('bicycle').segment(p.x - sin(p.rot) * 0.8, p.z - cos(p.rot) * 0.8, p.x + sin(p.rot) * 0.8, p.z + cos(p.rot) * 0.8, 0.2, 1.05);
  // vending machines
  for (const p of scene.extras?.props || []) if (p.type === 'vending') vending.push({ x: p.x, y: ground(p.x, p.z), z: p.z, rot: (p.rot || 0) * Math.PI / 180, variant: 0 });
  ['#e9ecee', '#c2352c', '#2f66b0'].forEach((color, variant) => {
    const items = vending.filter(v => v.variant === variant);
    if (!items.length) return;
    const g = box(1.0, 1.85, 0.72); g.translate(0, 0.925, 0);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) { const f = Math.floor(i / 4);                                              // front (+z): the left half of the picture; both sides: the right half; the rest plain
      if (f === 4) uv.setX(i, uv.getX(i) * 0.5); else if (f < 2) uv.setX(i, 0.5 + uv.getX(i) * 0.5); else uv.setXY(i, 0.52, 0.72); }
    group.add(instanced(g, new THREE.MeshStandardMaterial({ map: vendingTexture(color), roughness: 0.45, metalness: 0.1 }), items, 'Vending machines'));
  });
  counts['Vending machines'] = vending.length;
  // The machine is more than a printed box. In front of the picture stand real parts: the window frame with a hood and a light strip, three shelves
  // of sample bottles and cans (each a little cylinder with its cap), a button and price tag under every one, the coin and note unit with its slot,
  // return lever and coin cup, the delivery flap set in its own frame, a lock, a kick plate, the top cap and the cable to the wall.
  { const parts = [], F = 0.36, X = t => -0.5 + t / 64, Y = t => 1.85 * (1 - t / 128), dark = '#22262a', steel = '#b9bdc0', night = Boolean(preset.mood.night);
    const add = (w, h, d, color, x, y, z = F + d / 2) => parts.push({ geometry: box(w, h, d), color, matrix: M(x, y, z) });
    const disc = (r, d, color, x, y, z = F + d / 2, n = 10) => parts.push({ geometry: cyl(r, r, d, n), color, matrix: M(x, y, z, 1, 1, 1, Math.PI / 2), smooth: true });
    // --- the cabinet ---
    add(1.05, 0.03, 0.78, '#2f3438', 0, 1.865, 0.005); add(1.07, 0.012, 0.8, '#3d4348', 0, 1.884, 0.005);                                  // top cap with a drip edge
    for (const sx of [-1, 1]) parts.push({ geometry: cyl(0.016, 0.016, 1.78, 8), color: '#2c3034', matrix: M(sx * 0.492, 0.95, F - 0.008), smooth: true });   // rounded front corners
    for (const y of [0.35, 0.95, 1.55]) parts.push({ geometry: cyl(0.014, 0.014, 0.09, 8), color: steel, matrix: M(-0.505, y, F - 0.02), smooth: true });     // door hinges
    add(1.0, 0.085, 0.02, '#2c3034', 0, 0.045); for (let k = -5; k <= 5; k++) add(0.05, 0.035, 0.006, '#0f1113', k * 0.08, 0.05, F + 0.02);   // kick plate with air slots
    for (const sx of [-0.4, 0.4]) { disc(0.03, 0.02, steel, sx, 0.012, F - 0.06, 8); }                                                        // levelling feet
    for (const sx of [-1, 1]) { for (let k = 0; k < 7; k++) parts.push({ geometry: box(0.012, 0.014, 0.42), color: '#1f2327', matrix: M(sx * 0.503, 0.2 + k * 0.045, -0.05, 1, 1, 1, 0, 0, sx * 0.5) });   // louvres low on each side
      parts.push({ geometry: box(0.008, 0.26, 0.2), color: '#f4f4f1', matrix: M(sx * 0.502, 1.25, 0.02) }, { geometry: box(0.009, 0.06, 0.16), color: '#c8372b', matrix: M(sx * 0.503, 1.32, 0.02) }, { geometry: box(0.009, 0.012, 0.14), color: '#3a3d40', matrix: M(sx * 0.503, 1.22, 0.02) }, { geometry: box(0.009, 0.012, 0.1), color: '#3a3d40', matrix: M(sx * 0.503, 1.19, 0.02) }); }   // a sticker on each side
    parts.push({ geometry: cyl(0.012, 0.012, 0.5, 5), color: '#1c1d1f', matrix: M(-0.38, 0.25, -0.37) }, { geometry: box(0.3, 0.2, 0.012), color: '#8d9294', matrix: M(0.2, 0.45, -0.366) }, { geometry: box(0.5, 0.5, 0.008), color: '#30343a', matrix: M(0, 1.2, -0.364) });
    // --- the display window ---
    add(0.94, 0.05, 0.085, '#2c3034', 0, Y(3.6)); add(0.88, 0.014, 0.02, '#fff8dc', 0, Y(6.3), F + 0.05);                                  // hood, and the light strip under it
    add(0.5, 0.03, 0.004, '#f4f4f1', -0.12, Y(3.6), F + 0.086); add(0.12, 0.03, 0.004, '#e8c53a', 0.3, Y(3.6), F + 0.086);                   // maker's band on the hood
    const wy = (Y(6) + Y(68)) / 2, wh = Y(6) - Y(68);
    add(0.034, wh + 0.03, 0.075, dark, X(4.4), wy); add(0.034, wh + 0.03, 0.075, dark, X(59.6), wy); add(0.92, 0.03, 0.075, dark, 0, Y(68.6)); add(0.012, wh, 0.07, '#3a3f43', 0, wy);   // frame and centre post
    const tones = ['#d94b3d', '#3d7fd9', '#e8c53a', '#4fa35c', '#e9e4d2', '#6b4a2b', '#e88a3a', '#7a5ab0', '#2f8f8a', '#c23b6b', '#9fd3e8', '#1f2a44'];
    const lathe = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 9);
    const shapes = {                                                                                                                         // [radius, height] up the side of each kind of sample
      pet: [[0, 0], [0.019, 0.002], [0.021, 0.012], [0.0205, 0.05], [0.0185, 0.062], [0.0205, 0.074], [0.0205, 0.098], [0.015, 0.118], [0.0095, 0.13], [0.0095, 0.136]],
      slim: [[0, 0], [0.016, 0.002], [0.017, 0.085], [0.012, 0.108], [0.0085, 0.118], [0.0085, 0.124]],
      square: [[0, 0], [0.021, 0.002], [0.0215, 0.1], [0.017, 0.115], [0.0095, 0.127], [0.0095, 0.133]],
      can: [[0, 0], [0.017, 0.003], [0.0195, 0.008], [0.0195, 0.106], [0.0175, 0.113], [0.0175, 0.116], [0, 0.114]],
      short: [[0, 0], [0.0165, 0.003], [0.019, 0.008], [0.019, 0.078], [0.017, 0.085], [0.017, 0.088], [0, 0.086]] };
    const geo = Object.fromEntries(Object.entries(shapes).map(([k, v]) => [k, lathe(v)])), top = { pet: 0.136, slim: 0.124, square: 0.133 };
    for (let r = 0; r < 3; r++) { const ty = 9 + r * 19.5, base = Y(ty + 13.5);
      add(0.86, 0.012, 0.062, '#e4e8e9', 0, base - 0.006); add(0.86, 0.058, 0.012, '#cfd4d6', 0, base - 0.041, F + 0.05);                     // shelf and the rail that carries the buttons
      add(0.86, 0.004, 0.004, '#9aa0a3', 0, base - 0.012, F + 0.062);
      for (let i = 0; i < 8; i++) { const x = X(7.5 + i * 6.4 + 2.3), h = hash2(i * 7 + 3, r * 13 + 5), col = tones[h % tones.length], kind = ['pet', 'can', 'pet', 'slim', 'short', 'square', 'pet', 'can'][(h >>> 5) % 8], z = F + 0.03;
        parts.push({ geometry: geo[kind], color: kind === 'can' || kind === 'short' ? col : mixHex(col, '#ffffff', 0.12), matrix: M(x, base, z, kind === 'square' ? 1 : 1, 1, 1), smooth: true });
        if (top[kind]) { parts.push({ geometry: cyl(0.0105, 0.0105, 0.014, 8), color: ['#f4f4f1', '#2f66b0', '#3a3d40', '#e8c53a'][(h >>> 9) % 4], matrix: M(x, base + top[kind], z), smooth: true });                 // cap
          parts.push({ geometry: cyl(kind === 'slim' ? 0.0176 : 0.0214, kind === 'slim' ? 0.0176 : 0.0214, kind === 'slim' ? 0.04 : 0.036, 9), color: ['#f4f4f1', '#fff3c8', '#e9f0f2'][(h >>> 13) % 3], matrix: M(x, base + (kind === 'slim' ? 0.045 : 0.082), z), smooth: true });   // label
          add(0.018, 0.012, 0.002, col, x, base + (kind === 'slim' ? 0.046 : 0.083), z + 0.0215); }                                                                                             // the mark on the label
        else { parts.push({ geometry: cyl(0.02, 0.02, kind === 'can' ? 0.05 : 0.036, 9), color: (h >>> 13) % 2 ? '#f4f4f1' : '#1c1d1f', matrix: M(x, base + (kind === 'can' ? 0.062 : 0.046), z), smooth: true });     // the band round a can
          parts.push({ geometry: cyl(0.016, 0.016, 0.003, 9), color: steel, matrix: M(x, base + (kind === 'can' ? 0.116 : 0.088), z) }); }
        const hot = (h >>> 11) % 3 === 1;
        add(0.046, 0.02, 0.003, '#f4f4f1', x, base - 0.028, F + 0.056); add(0.018, 0.009, 0.004, '#22262a', x - 0.008, base - 0.028, F + 0.0575); add(0.006, 0.009, 0.004, '#22262a', x + 0.012, base - 0.028, F + 0.0575);   // price tag with its figures
        add(0.046, 0.005, 0.004, hot ? '#d94b3d' : '#2f66b0', x, base - 0.0165, F + 0.0565);
        disc(0.0125, 0.004, hot ? '#d94b3d' : '#2f66b0', x, base - 0.053, F + 0.058, 10); disc(0.0095, 0.007, night ? '#fff6c8' : '#f4f4f1', x, base - 0.053, F + 0.0595, 10);                                             // the button in its ring
      } }
    // --- money ---
    add(0.9, 0.215, 0.012, '#25282c', 0, Y(77.6));                                                                                             // the dark panel
    add(0.15, 0.05, 0.008, '#10201a', X(15), Y(74.6), F + 0.012); add(0.09, 0.022, 0.004, night ? '#7dffb0' : '#3ad27a', X(14), Y(74.6), F + 0.0205);   // the amount display
    add(0.2, 0.012, 0.004, '#f4f4f1', X(15), Y(78.6), F + 0.0125); add(0.14, 0.008, 0.004, '#9aa0a3', X(14), Y(80.3), F + 0.0125);                // instructions
    disc(0.045, 0.006, '#3a3f43', X(31), Y(77.6), F + 0.012, 14); disc(0.034, 0.008, '#1b1d20', X(31), Y(77.6), F + 0.014, 14); add(0.03, 0.006, 0.004, '#3d7fd9', X(31), Y(77.6), F + 0.0225); add(0.016, 0.006, 0.004, '#3d7fd9', X(31), Y(78.6), F + 0.0225);   // the pad for a travel card
    add(0.15, 0.035, 0.014, steel, X(44), Y(74.2), F + 0.012); add(0.12, 0.007, 0.006, '#0b0c0d', X(44), Y(74.2), F + 0.023); add(0.012, 0.012, 0.006, night ? '#7dffb0' : '#3ad27a', X(49.6), Y(74.2), F + 0.023);   // note slot with its light
    add(0.05, 0.062, 0.014, steel, X(55.3), Y(75.2), F + 0.012); add(0.007, 0.034, 0.006, '#0b0c0d', X(55.3), Y(75.2), F + 0.023);                // coin slot
    disc(0.016, 0.02, steel, X(41), Y(80.6), F + 0.012, 10); add(0.012, 0.03, 0.012, '#3a3f43', X(41), Y(80.6), F + 0.03);                          // return lever
    add(0.11, 0.07, 0.01, steel, X(52.5), Y(80.8), F + 0.012); add(0.09, 0.05, 0.004, '#0b0c0d', X(52.5), Y(80.6), F + 0.0205); parts.push({ geometry: box(0.09, 0.03, 0.004), color: '#4a4f54', matrix: M(X(52.5), Y(79.6), F + 0.024, 1, 1, 1, 0.5) });   // coin cup with its flap
    disc(0.016, 0.01, steel, X(60.6), Y(84.5), F, 10); add(0.004, 0.012, 0.004, '#0b0c0d', X(60.6), Y(84.5), F + 0.01);                              // lock
    // --- the delivery flap ---
    const fy = (Y(91.6) + Y(107.4)) / 2, fh = Y(91.6) - Y(107.4);
    add(0.7, 0.024, 0.04, '#15181a', 0, Y(91.2)); add(0.7, 0.03, 0.05, '#15181a', 0, Y(107.8)); add(0.024, fh, 0.04, '#15181a', X(11.4), fy); add(0.024, fh, 0.04, '#15181a', X(52.6), fy);
    parts.push({ geometry: box(0.64, fh - 0.01, 0.006), color: '#59626b', matrix: M(0, fy, F + 0.016, 1, 1, 1, 0.14) }, { geometry: box(0.6, fh * 0.5, 0.004), color: '#7b8791', matrix: M(0, fy + fh * 0.16, F + 0.022, 1, 1, 1, 0.14) });   // a smoked flap, lighter where the sky shows in it
    add(0.34, 0.016, 0.016, '#9aa0a3', 0, Y(105.6), F + 0.03); add(0.16, 0.018, 0.003, '#f4f4f1', 0, Y(94), F + 0.03);                               // the lip you push, and its label
    // --- stickers low on the door ---
    add(0.19, 0.095, 0.003, '#f4f4f1', X(12), Y(113)); add(0.07, 0.05, 0.004, '#2f8a55', X(9), Y(113)); add(0.07, 0.01, 0.004, '#3a3d40', X(15), Y(112)); add(0.07, 0.01, 0.004, '#3a3d40', X(15), Y(114));
    add(0.3, 0.07, 0.003, '#f4f4f1', X(40), Y(113)); add(0.3, 0.02, 0.004, '#c8372b', X(40), Y(111.4)); add(0.24, 0.008, 0.004, '#3a3d40', X(39), Y(113.4)); add(0.18, 0.008, 0.004, '#3a3d40', X(38), Y(114.8));
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if ((a * 7 + b * 3 + a * b) % 3 !== 1 || (a % 4 === 0 && b % 4 === 0)) add(0.011, 0.011, 0.004, '#15181a', X(56) + (a - 2) * 0.012, Y(113) + (b - 2) * 0.012); add(0.075, 0.075, 0.003, '#f4f4f1', X(56), Y(113));   // a square code to scan
    put('Vending details', mergeColored(parts), vending.map(v => ({ x: v.x, y: v.y, z: v.z, rot: v.rot })));
    // the glass in front of the samples, and the lit panel behind them
    const places = vending.map(v => ({ x: v.x, y: v.y, z: v.z, rot: v.rot }));
    if (places.length) {
      const pane = new THREE.PlaneGeometry(0.86, wh); pane.translate(0, wy, F + 0.068);
      const glassM = new THREE.MeshStandardMaterial({ color: '#cfe6f2', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.6, depthWrite: false });
      const back = new THREE.PlaneGeometry(0.86, wh); back.translate(0, wy, F + 0.003);
      const backM = new THREE.MeshStandardMaterial({ color: '#f4f7f8', emissive: '#fffbe8', emissiveIntensity: night ? 1.5 : 0.35, roughness: 0.9 });
      for (const [g, m, n] of [[back, backM, 'Vending light'], [pane, glassM, 'Vending glass']]) for (const mesh of instancedByArea(g, m, places, n, 60)) { mesh.castShadow = false; group.add(mesh); }
    } }
  // beside each machine, a recycling bin with two round holes, and the machine's feet
  // The box: moulded plastic with rounded corners on a dark plinth, a blue lid that overhangs with its lip, a thick rubber ring round each mouth, a grip
  // moulded into each side; what is printed and stuck on its front is painted (recycleBinTexture).
  { const bx = 0.78, bz = -0.12, bw = 0.46, bh = 0.86, bd = 0.38, r = 0.04, y0 = 0.05, body = '#dde1e3', lid = '#2f66b0', bins = vending.map(v => ({ x: v.x, y: v.y, z: v.z, rot: v.rot }));
    const face = new THREE.PlaneGeometry(bw - r * 2 + 0.03, bh - 0.02).translate(bx, y0 + bh / 2, bz + bd / 2 + 0.002); { const uv = face.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
    put('Recycling bin faces', face, bins, new THREE.MeshStandardMaterial({ map: recycleBinTexture(), roughness: 0.6 }));
    put('Recycling bins', mergeColored([{ geometry: box(bw - 0.03, y0, bd - 0.03), color: '#3a3d40', matrix: M(bx, y0 / 2, bz) },
      { geometry: box(bw - r * 2, bh, bd), color: body, matrix: M(bx, y0 + bh / 2, bz) }, { geometry: box(bw, bh, bd - r * 2), color: body, matrix: M(bx, y0 + bh / 2, bz) },
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => ({ geometry: cyl(r, r, bh, 10), color: body, matrix: M(bx + sx * (bw / 2 - r), y0 + bh / 2, bz + sz * (bd / 2 - r)), smooth: true })),
      { geometry: box(bw + 0.03, 0.05, bd + 0.03), color: lid, matrix: M(bx, y0 + bh + 0.025, bz) }, { geometry: box(bw - 0.04, 0.025, bd - 0.04), color: lid, matrix: M(bx, y0 + bh + 0.062, bz) }, { geometry: box(bw + 0.034, 0.018, 0.02), color: '#244f8a', matrix: M(bx, y0 + bh + 0.006, bz + bd / 2 + 0.012) },
      ...[-1, 1].map(sx => ({ geometry: new THREE.TorusGeometry(0.073, 0.014, 8, 20), color: '#1c1e20', matrix: M(bx + sx * 0.1075, y0 + bh - 0.153, bz + bd / 2 + 0.006), smooth: true })),
      ...[-1, 1].map(sx => ({ geometry: box(0.012, 0.05, 0.16), color: '#aeb4b7', matrix: M(bx + sx * (bw / 2 + 0.002), y0 + bh - 0.2, bz) })),
    ...[[-0.42, 0.28], [0.42, 0.28], [-0.42, -0.28], [0.42, -0.28]].map(([x, z]) => ({ geometry: box(0.08, 0.04, 0.08), color: '#3a3d40', matrix: M(x, 0.0, z) }))]), bins); }
  // torii gate
  for (const v of vending) solids.as('vending').circle(v.x + cos(v.rot) * 0.78 - sin(v.rot) * 0.12, v.z - sin(v.rot) * 0.78 - cos(v.rot) * 0.12, 0.24, 0.85);   // the recycling bin beside it
  for (const v of vending) solids.as('vending').segment(v.x - cos(v.rot) * 0.25, v.z + sin(v.rot) * 0.25, v.x + cos(v.rot) * 0.25, v.z - sin(v.rot) * 0.25, 0.36);
  for (const p of scene.extras?.props || []) if (p.type === 'torii') torii.push({ x: p.x, y: ground(p.x, p.z), z: p.z, rot: (p.rot || 0) * Math.PI / 180 });
  for (const p of torii) for (const side of [-1, 1]) solids.as('torii').circle(p.x + cos(p.rot) * 1.6 * side, p.z - sin(p.rot) * 1.6 * side, 0.27);
  // --- More of the things a Japanese street has ---------------------------------------------------------
  const busStops = [], speedSigns = [], crossSigns = [], rubbish = [], hydrants = [];
  // A bus stop stands where the map marks one (a 'bus' point of interest), on the kerb of the nearest road. (Stops used to be put along any street
  // at a guess.) The bench and the shelter must stand wholly on the pavement, clear of trees, poles and railings: a few places along the kerb are tried,
  // and where none has room for a bench the stop is the pole alone, as at many real stops.
  const placeBusStop = (road, x, z, dx, dz, side, wantShelter) => {
    const edge = road.width / 2 + (road.sidewalk || 0), rot = Math.atan2(dx, dz) + (side > 0 ? Math.PI : 0); let best = null;
    // (a bay of a bus terminal has no pavement of its own: the stop stands on the paved island beside it — a pedestrian strip or a square — and there it has its shelter)
    const paved = c => c === C.SIDEWALK || c === C.PROMENADE || c === C.PLAZA;
    for (const du of [0, 0.75, -0.75, 1.5, -1.5, 2.25, -2.25, 3, -3, 4, -4, 5, -5, 6.5, -6.5, 8, -8]) { const bx = x + dx * du, bz = z + dz * du, island = !road.sidewalk && [1.2, 2, 2.8].filter(d => paved(grid.at(bx - dz * (edge + d) * side, bz + dx * (edge + d) * side))).length >= 2, o = road.sidewalk ? edge - 0.55 : island ? edge + 2.75 : edge + 0.45,   /* (the shelter and bench reach 2.5 m from the pole towards the road: on an island the pole stands that far in) */ px = bx - dz * o * side, pz = bz + dx * o * side, cls = grid.at(px, pz);
      if (distToPolyline(bx, bz, road.points) > 0.5 || !ok(px, pz) || junctions.near(px, pz, 6) || (road.sidewalk ? cls !== C.SIDEWALK : island ? !paved(cls) : cls === C.BUILDING || cls === C.WATER || isRoad(cls)) || solids.hit(px, pz, null, 0.9)) continue;
      const c = Math.cos(rot), sn = Math.sin(rot), on = (lx, lz) => (island ? (v => paved(v) || v === C.LOT || v === C.FOOTPATH)(grid.at(px + c * lx + sn * lz, pz - sn * lx + c * lz)) : grid.at(px + c * lx + sn * lz, pz - sn * lx + c * lz) === C.SIDEWALK) && !solids.hit(px + c * lx + sn * lz, pz - sn * lx + c * lz, null, 0.32);
      const fits = (xs, zs) => xs.every(lx => zs.every(lz => on(lx, lz))), q = { x: px, y: ground(px, pz), z: pz, rot };
      if (((island && wantShelter!==null) || (road.sidewalk && wantShelter && road.sidewalk > 2.2)) && fits([-2.5, -1.9, -1.3, -0.7, -0.1], [-1.0, -0.5, 0, 0.5])) return { ...q, shelter: true };
      if ((road.sidewalk || island) && fits([-2.05, -1.7, -1.3, -0.9, -0.55], [-0.74, -0.5, -0.26])) return { ...q, shelter: false };
      if (!best) best = { ...q, shelter: false, bare: true };
    }
    return best;
  };
  scene.roads.forEach((road, ri) => {
    if (road.bridge || road.kind === 'rail') return;
    const edge = road.width / 2 + (road.sidewalk || 0);
    for (const [x, z, dx, dz, dist] of walkPolyline(road.points, 46, 23)) {
      const h = hash2(Math.round(x * 3) + ri * 131, Math.round(z * 3)), side = h % 2 ? 1 : -1, rot = Math.atan2(dx, dz) + (side > 0 ? Math.PI : 0);
      const spot = (o, need) => { const px = x - dz * o * side, pz = z + dx * o * side; return ok(px, pz) && !junctions.near(px, pz, 6) && need(grid.at(px, pz)) && !solids.hit(px, pz, null, 0.5) ? { x: px, y: ground(px, pz), z: pz, rot } : null; };
      const kind = (h >>> 3) % 8;
      if (road.kind === 'lane' && kind < 2 && !road.busOnly && !surface.stationSquare?.beds.some(p=>Math.hypot(x-p.x,z-p.z)<17)) { const p = spot(edge + 0.45, c => c === C.LOT || c === C.GRASS); if (p) speedSigns.push(p); }
      else if (road.kind === 'lane' && kind === 2) { const p = spot(edge - 0.9, c => c >= C.ALLEY && c <= C.ARTERIAL); const beyond = grid.at(x - dz * (edge + 0.4) * side, z + dx * (edge + 0.4) * side); if (p && !(beyond >= C.ALLEY && beyond <= C.ARTERIAL) && beyond !== C.WATER && !rubbish.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 90)) rubbish.push(p); }
      else if (kind === 3) { const p = spot(edge + (road.sidewalk ? -0.3 : 0.4), c => c === C.SIDEWALK || c === C.LOT); if (p && !hydrants.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 120)) hydrants.push(p); }
      else if ((road.kind === 'street' || road.kind === 'arterial') && road.sidewalk && kind === 4) { const p = spot(edge - 0.4, c => c === C.SIDEWALK); if (p) crossSigns.push(p); }
    }
  });
  const post = (h, r = 0.03, color = '#c9cccd') => [{ geometry: cyl(r, r, h, 8), color, matrix: M(0, h / 2, 0), smooth: true }, { geometry: cyl(r * 2.2, r * 2.2, 0.025, 8), color: '#9a9ea0', matrix: M(0, 0.012, 0) }, { geometry: cyl(r * 1.1, r * 1.1, 0.02, 8), color: '#9a9ea0', matrix: M(0, h, 0) }];
  const roundSign = (y, r, rim, face, z = 0.035) => [{ geometry: cyl(r, r, 0.012, 20), color: rim, matrix: M(0, y, z, 1, 1, 1, Math.PI / 2) }, { geometry: cyl(r * 0.8, r * 0.8, 0.014, 20), color: face, matrix: M(0, y, z + 0.001, 1, 1, 1, Math.PI / 2) }, { geometry: cyl(r, r, 0.004, 20), color: '#a9adaf', matrix: M(0, y, z - 0.009, 1, 1, 1, Math.PI / 2) }, { geometry: box(0.09, 0.035, 0.04), color: '#8d9294', matrix: M(0, y, 0.015) }];
  // the speed limit: a white disc with a red rim and blue figures
  put('Speed signs', mergeColored([...post(2.7), ...roundSign(2.35, 0.3, '#cf2e2e', '#f4f4f2'),
    { geometry: box(0.03, 0.2, 0.004), color: '#1d4f9c', matrix: M(-0.11, 2.35, 0.046) }, { geometry: box(0.1, 0.03, 0.004), color: '#1d4f9c', matrix: M(-0.07, 2.435, 0.046) }, { geometry: box(0.1, 0.03, 0.004), color: '#1d4f9c', matrix: M(-0.07, 2.35, 0.046) }, { geometry: box(0.1, 0.03, 0.004), color: '#1d4f9c', matrix: M(-0.07, 2.265, 0.046) },
    { geometry: new THREE.TorusGeometry(0.065, 0.016, 4, 14), color: '#1d4f9c', matrix: M(0.1, 2.35, 0.046, 1, 1.45, 1) },
    { geometry: box(0.36, 0.14, 0.01), color: '#f4f4f2', matrix: M(0, 1.92, 0.035) }, { geometry: box(0.26, 0.02, 0.012), color: '#22262a', matrix: M(0, 1.94, 0.036) }, { geometry: box(0.18, 0.02, 0.012), color: '#22262a', matrix: M(0, 1.9, 0.036) }]), speedSigns);
  // the blue sign for a pedestrian crossing (a figure walking on stripes)
  { const tri = new THREE.Shape([new THREE.Vector2(0, 0.34), new THREE.Vector2(0.34, -0.2), new THREE.Vector2(-0.34, -0.2)]), g = new THREE.ShapeGeometry(tri); g.translate(0, 2.5, 0.044);
    const sq = new THREE.Shape([new THREE.Vector2(0, 0.45), new THREE.Vector2(0.45, 0), new THREE.Vector2(0, -0.45), new THREE.Vector2(-0.45, 0)]), g2 = new THREE.ShapeGeometry(sq); g2.translate(0, 2.5, 0.036); const g3 = g2.clone(); g3.rotateY(Math.PI); g3.translate(0, 0, 0.066);
    put('Crossing signs', mergeColored([...post(3.0), { geometry: g2, color: '#1d5fb8' }, { geometry: g3, color: '#a9adaf' }, { geometry: g, color: '#f4f4f2' },
      { geometry: cyl(0.045, 0.045, 0.01, 10), color: '#1d5fb8', matrix: M(0, 2.66, 0.05, 1, 1, 1, Math.PI / 2) }, { geometry: box(0.05, 0.16, 0.006), color: '#1d5fb8', matrix: M(0, 2.53, 0.05, 1, 1, 1, 0, 0, 0.12) },
      { geometry: box(0.035, 0.15, 0.006), color: '#1d5fb8', matrix: M(-0.05, 2.39, 0.05, 1, 1, 1, 0, 0, -0.45) }, { geometry: box(0.035, 0.15, 0.006), color: '#1d5fb8', matrix: M(0.05, 2.39, 0.05, 1, 1, 1, 0, 0, 0.4) },
      ...[-0.2, -0.07, 0.07, 0.2].map(xx => ({ geometry: box(0.05, 0.035, 0.006), color: '#1d5fb8', matrix: M(xx, 2.325, 0.05) })), { geometry: box(0.09, 0.035, 0.05), color: '#8d9294', matrix: M(0, 2.5, 0.015) }]), crossSigns); }
  // the red sign that marks a fire hydrant, and the hydrant's yellow-edged cover in the ground
  put('Hydrant signs', mergeColored([...post(2.9, 0.028, '#c8372b'), ...roundSign(2.6, 0.29, '#f4f4f2', '#c8372b', 0.0), ...roundSign(2.6, 0.29, '#f4f4f2', '#c8372b', 0.0).map(q => ({ ...q, matrix: q.matrix.clone().premultiply(new THREE.Matrix4().makeRotationY(Math.PI)) })),
    { geometry: box(0.3, 0.05, 0.03), color: '#f4f4f2', matrix: M(0, 2.66, 0) }, { geometry: box(0.3, 0.05, 0.03), color: '#f4f4f2', matrix: M(0, 2.54, 0) },
    { geometry: box(0.52, 0.01, 0.42), color: '#e9c01f', matrix: M(0, 0.006, 0.55) }, { geometry: box(0.44, 0.012, 0.34), color: '#5d6266', matrix: M(0, 0.008, 0.55) }, { geometry: box(0.3, 0.014, 0.03), color: '#3a3d40', matrix: M(0, 0.01, 0.55) }, { geometry: box(0.03, 0.014, 0.22), color: '#3a3d40', matrix: M(0, 0.01, 0.55) }]), hydrants);
  // Kitchen gardens (the beds are found and painted in ground.js): each ridge grows one crop. Cabbages in a row, a row of leeks, tomatoes tied to canes,
  // a row of leafy greens; here and there a plant has been pulled, and one ridge may be freshly turned and empty. A bucket is left at the corner.
  { const ball = (r, n = 5, m = 3) => new THREE.SphereGeometry(r, n, m), cone = (r, h, n = 5) => new THREE.ConeGeometry(r, h, n);
    const cabbage = [{ geometry: ball(0.13, 7, 4), color: '#9cc27c', matrix: M(0, 0.12, 0, 1, 0.8, 1), smooth: true }, ...[0, 1, 2, 3, 4, 5].map(k => { const a = k * Math.PI / 3; return { geometry: ball(0.12), color: k % 2 ? '#4f8a4a' : '#5f9a52', matrix: M(Math.cos(a) * 0.13, 0.07, Math.sin(a) * 0.13, 1, 0.3, 0.75, 0, -a, 0.5) }; })];
    const leek = [0, 1, 2, 3, 4].map(k => { const a = k * 1.256 + 0.3; return { geometry: cone(0.02, 0.5, 4), color: k % 2 ? '#4c9a55' : '#3f8a4c', matrix: M(Math.cos(a) * 0.035, 0.24, Math.sin(a) * 0.035, 1, 1, 1, Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22) }; }).concat([{ geometry: cyl(0.022, 0.026, 0.1, 6), color: '#e9ecdc', matrix: M(0, 0.04, 0) }]);
    const tomato = (() => { const random = rng(77), parts = [{ geometry: cyl(0.011, 0.011, 1.3, 5), color: '#b9a37a', matrix: M(0.02, 0.65, 0) }, { geometry: cyl(0.008, 0.01, 0.9, 4), color: '#4f7f3f', matrix: M(-0.01, 0.45, 0.01) }];
      for (let k = 0; k < 11; k++) { const y = 0.16 + k * 0.075, a = k * 2.4 + random(), r = 0.05 + 0.07 * Math.sin(Math.min(1, y / 0.75) * Math.PI) + random() * 0.03, size = 0.075 + random() * 0.045;      // leaf sprays up the cane: fullest at the middle, thin at the foot and the tip
        parts.push({ geometry: ball(size), color: ['#3f7f3f', '#4a8c45', '#57994c', '#3a7439'][k % 4], matrix: M(Math.cos(a) * r, y, Math.sin(a) * r, 1.25, 0.55 + random() * 0.3, 0.9, random() * 0.6, a, random() * 0.6), smooth: true }); }
      for (const [x, y, z, c] of [[0.11, 0.3, 0.05, 0], [-0.1, 0.42, 0.08, 0], [0.08, 0.52, -0.09, 0], [-0.07, 0.27, -0.1, 1], [0.03, 0.64, 0.1, 0], [0.12, 0.4, -0.04, 2]]) parts.push({ geometry: ball(0.034, 5, 3), color: ['#d2402f', '#d9a13a', '#7fae52'][c], matrix: M(x, y, z), smooth: true });
      return parts; })();
    const greens = [0, 1, 2, 3, 4, 5, 6].map(k => { const a = k * 0.9; return { geometry: ball(0.1), color: ['#6fae5c', '#5c9c50', '#7fba66'][k % 3], matrix: M(Math.cos(a) * 0.06, 0.1, Math.sin(a) * 0.06, 0.45, 1.25, 0.9, 0, -a, 0.55) }; });
    const bucket = [{ geometry: cyl(0.14, 0.11, 0.24, 10), color: '#3f78b8', matrix: M(0, 0.12, 0), smooth: true }, { geometry: new THREE.TorusGeometry(0.13, 0.008, 4, 12, Math.PI), color: '#c9cdd1', matrix: M(0, 0.24, 0) }];
    const crops = { cabbage: [], leek: [], tomato: [], greens: [] }, buckets = [], kinds = [['cabbage', 0.5], ['leek', 0.2], ['tomato', 0.75], ['greens', 0.3], ['cabbage', 0.5], ['greens', 0.3]];
    // Crops stand only on farmland from the map (see ground.js). A few ridges in a row carry the same crop, as in a real field. Very large fields are planted
    // near the road only up to a limit; beyond it the painted rows carry on.
    let planted = 0; const LIMIT = 14000;
    for (const q of surface.gardens || []) { const random = rng(q.seed * 17 + 3); let row = 0, kind = kinds[q.seed % kinds.length], left = 0;
      for (let v = q.v0 + 0.75; v < q.v1 - 0.3; v += 0.9, row++) {
        if (left-- <= 0) { kind = kinds[Math.floor(random() * kinds.length)]; left = 2 + Math.floor(random() * 4); if (random() < 0.12) { left = 0; continue; } }
        const gap = kind[1];
        for (let u = q.u0 + 0.4 + random() * 0.3; u <= q.u1 - 0.4 && planted < LIMIT; u += gap) { if (random() < 0.05) continue; const x = q.dx * u + q.nx * v, z = q.dz * u + q.nz * v;
          if (!inside(x, z) || grid.at(x, z) !== C.FARM || grid.at(x + 0.5, z) !== C.FARM || grid.at(x - 0.5, z) !== C.FARM || grid.at(x, z + 0.5) !== C.FARM || grid.at(x, z - 0.5) !== C.FARM) continue;
          const k = 0.82 + random() * 0.36; crops[kind[0]].push({ x, y: ground(x, z) + 0.05, z, rot: random() * 6.28, sx: k, sy: k * (0.9 + random() * 0.25), sz: k }); planted++; } }
      { const p = q.ring[0], c = [q.ring.reduce((t, r) => t + r[0], 0) / q.ring.length, q.ring.reduce((t, r) => t + r[1], 0) / q.ring.length], x = p[0] + (c[0] - p[0]) * 0.06, z = p[1] + (c[1] - p[1]) * 0.06; if (inside(x, z) && grid.at(x, z) === C.FARM) { buckets.push({ x, y: ground(x, z), z, rot: random() * 6.28 }); solids.as('other').circle(x, z, 0.16, 0.3); } } }
    put('Garden cabbages', mergeColored(cabbage), crops.cabbage); put('Garden leeks', mergeColored(leek), crops.leek); put('Garden tomatoes', mergeColored(tomato), crops.tomato); put('Garden greens', mergeColored(greens), crops.greens); put('Garden buckets', mergeColored(bucket), buckets); }
  for (const poi of surface.transit?.stops || (scene.pois||[]).filter(p=>p.class==='bus')) {
    const terminal=surface.transit?.bays.includes(poi);
    let near = null;
    scene.roads.forEach(road => { if (road.bridge || !['street', 'arterial', 'lane', 'avenue', 'alley'].includes(road.kind)) return;
      for (let k = 1; k < road.points.length; k++) { const [ax, az] = road.points[k - 1], [bx, bz] = road.points[k], len = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / len, dz = (bz - az) / len, t = Math.max(0, Math.min(len, (poi.x - ax) * dx + (poi.z - az) * dz)), x = ax + dx * t, z = az + dz * t, d = Math.hypot(poi.x - x, poi.z - z);
        if (d < 30 && (!near || d < near.d)) near = { d, road, x, z, dx, dz, side: (poi.x - x) * -dz + (poi.z - z) * dx >= 0 ? 1 : -1 }; } });
    if (!near) continue;
    let stop=null;
    if(terminal){
      // The bench runs parallel to the kerb, with its back away from traffic.
      const {x,z,dx,dz,road,side}=near,rot=Math.atan2(dz*side,-dx*side);
      const c=Math.cos(rot),sn=Math.sin(rot);
      const safe=(px,pz)=>ok(px,pz)&&!surface.wet.at(px,pz)&&!surface.deck.at(px,pz)&&
        !solids.hit(px,pz,null,.35)&&(surface.forecourtAt(px,pz)||[C.SIDEWALK,C.PLAZA,C.PROMENADE].includes(grid.at(px,pz)));
      search:for(const shift of [0,1.4,-1.4,2.8,-2.8,4,-4])for(const gap of [1.1,1.75,2.45]){
        const px=x+dx*shift-sn*(road.width/2+gap),pz=z+dz*shift-c*(road.width/2+gap);
        if(!safe(px,pz)||busStops.some(p=>Math.hypot(p.x-px,p.z-pz)<5))continue;
        const y=ground(px,pz);
        if(![-2.5,-1.9,-1.3,-.7,-.1].every(u=>[-1,-.5,0,.4].every(v=>{
          const ax=px+u*c+v*sn,az=pz-u*sn+v*c;
          return safe(ax,az)&&Math.abs(ground(ax,az)-y)<.16;
        })))continue;
        stop={x:px,y,z:pz,rot,shelter:poi.shelter!==false};
        break search;
      }
    }
    stop ||= placeBusStop(near.road, near.x, near.z, near.dx, near.dz, near.side, poi.shelter===false?null:poi.shelter===true||terminal||hash2(Math.round(poi.x), Math.round(poi.z)) % 2 === 0);
    if (stop && !busStops.some(q => Math.hypot(q.x - stop.x, q.z - stop.z) < (terminal?5:12))) busStops.push({...stop,platform:poi.platform,kerb:terminal?near:null,uncovered:poi.shelter===false});
  }
  if(square){
    const roofs=waitingRoofs(busStops,scene,surface);
    for(const {x,y,z,rot,shelter,kerb} of busStops)if(shelter&&kerb){
      group.userData.lampHeads.push([x-1.3*cos(rot)-.32*sin(rot),y+2.17,z+1.3*sin(rot)-.32*cos(rot),2.17,rot,'shelter']);
    }
    surface.plazaStats.canopies=roofs.length;
    if(roofs.length){
      const pieces=[];
      const slab=(x,y,z,w,h,d,color)=>pieces.push({geometry:box(w,h,d),color,matrix:M(x,y,z)});
      for(const x of [-2.02,2.02]){
        slab(x,1.46,0,.135,3.09,.15,'#525b5d');
        slab(x,.19,0,.22,.53,.24,'#848985');
        slab(x,2.936,-.735,.126,.156,2.2,'#606970');
        slab(x,2.815,-.29,.126,.128,.7,'#626765');
        slab(x,1.33,-.079,.09,.56,.02,'#c8b26b');
      }
      slab(0,3.063,-.74,6.26,.112,2.52,'#bfbeb3');
      for(const z of [-1.975,.49]){
        slab(0,2.996,z,6.33,.255,.106,'#41545c');
        slab(0,3.126,z,6.35,.037,.132,'#a6b1af');
      }
      for(let i=-4;i<=4;i++)slab(.71*i,3.128,-.74,.044,.03,2.4,'#858c8d');
      slab(0,2.92,-1.22,5.92,.145,.145,'#657479');
      for(const x of [-1.25,1.25])slab(x,2.842,-1.22,1.83,.042,.115,'#fcf3cf');
      put('Terminal canopies',mergeColored(pieces),roofs);
      for(const roof of roofs){
        const {x,y,z,rot,sx=1}=roof;
        for(const [a,b] of roof.posts)solids.as('sign').circle(a,b,.125,3.15);
        for(const t of [-1.25,1.25])group.userData.lampHeads.push([
          x+t*sx*cos(rot)-1.22*sin(rot),y+2.81,z-t*sx*sin(rot)-1.22*cos(rot),2.81,rot,'shelter']);
      }
    }
  }
  // Only use a boarding point identifier when it was explicitly mapped.
  // Mount the number plate over the round symbol, facing both directions.
  if(preset.architecturalDetail){
    const numbers=new Map();
    for(const stop of busStops)if(stop.platform){
      if(!numbers.has(stop.platform))numbers.set(stop.platform,[]);
      numbers.get(stop.platform).push(stop);
    }
    for(const [number,items] of numbers){
      const c=document.createElement('canvas');c.width=c.height=192;
      const g=c.getContext('2d');
      g.fillStyle='#193951';g.fillRect(0,0,192,192);
      g.fillStyle='#f8f6ec';g.fillRect(7,7,178,178);
      g.fillStyle='#123450';g.font='bold 114px sans-serif';g.textAlign='center';
      g.fillText(String(number),96,148,158);
      g.fillStyle='#be6b36';g.fillRect(12,160,168,14);
      const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
      put('Platform '+number,box(.55,.55,.088).translate(0,2.30,0),items,
        new THREE.MeshStandardMaterial({map,roughness:.68}));
    }
  }
  // a bus stop: the pole with its round name sign and the timetable, a bench, and at some a small shelter
  { const base = [...post(2.5, 0.032, '#e9ecee'), ...roundSign(2.3, 0.26, '#2f66b0', '#f4f4f2', 0.0), ...roundSign(2.3, 0.26, '#2f66b0', '#f4f4f2', 0.0).map(q => ({ ...q, matrix: q.matrix.clone().premultiply(new THREE.Matrix4().makeRotationY(Math.PI)) })),
      { geometry: box(0.3, 0.05, 0.03), color: '#d9571f', matrix: M(0, 2.3, 0) }, { geometry: box(0.2, 0.02, 0.032), color: '#22262a', matrix: M(0, 2.38, 0) }, { geometry: box(0.16, 0.02, 0.032), color: '#22262a', matrix: M(0, 2.22, 0) },
      { geometry: box(0.34, 0.5, 0.03), color: '#f4f4f2', matrix: M(0, 1.5, 0) }, { geometry: box(0.36, 0.52, 0.02), color: '#2f66b0', matrix: M(0, 1.5, 0) },
      ...[0, 1, 2, 3, 4, 5, 6].map(k => ({ geometry: box(0.26, 0.012, 0.034), color: '#3a3d40', matrix: M(0, 1.68 - k * 0.06, 0) })), { geometry: box(0.3, 0.05, 0.034), color: '#d9571f', matrix: M(0, 1.72, 0) },
      { geometry: cyl(0.2, 0.22, 0.12, 12), color: '#9d9b94', matrix: M(0, 0.06, 0), smooth: true },                                                                        // the concrete weight it stands in
      { geometry: box(1.3, 0.04, 0.34), color: '#3f6f8f', matrix: M(-1.3, 0.42, -0.5) }, { geometry: box(1.3, 0.3, 0.03), color: '#3f6f8f', matrix: M(-1.3, 0.7, -0.66) },                 // bench
      ...[-1.85, -0.75].map(xx => ({ geometry: box(0.04, 0.42, 0.3), color: '#7b8185', matrix: M(xx, 0.21, -0.5) }))];
    const roof = [...[-2.2, -0.4].flatMap(xx => [{ geometry: box(0.05, 2.3, 0.05), color: '#7b8185', matrix: M(xx, 1.15, -0.8) }]), { geometry: box(2.2, 0.05, 1.3), color: '#c9d3d9', matrix: M(-1.3, 2.33, -0.3, 1, 1, 1, 0.06) }, { geometry: box(2.24, 0.06, 0.05), color: '#5a5f64', matrix: M(-1.3, 2.3, 0.36) },
      { geometry: box(1.8, 1.3, 0.02), color: '#b9d2de', matrix: M(-1.3, 1.25, -0.82) }, { geometry: box(1.8, 0.04, 0.04), color: '#7b8185', matrix: M(-1.3, 0.6, -0.82) }, { geometry: box(1.8, 0.04, 0.04), color: '#7b8185', matrix: M(-1.3, 1.9, -0.82) }];
    if(preset.architecturalDetail){
      const part=(x,y,z,w,h,d,color)=>roof.push({geometry:box(w,h,d),color,matrix:M(x,y,z)});
      for(const x of [-2.2,-1.3,-.4]){
        part(x,2.26,-.33,.047,.085,1.22,'#5d6b71');
        part(x,1.28,-.85,.038,1.39,.06,'#79878c');
      }
      // A folded canopy edge, rafters and rear gutter within the existing footprint.
      part(-1.3,2.36,-.92,2.24,.115,.11,'#485861');
      for(const x of [-2.2,-.4]){
        part(x,2.27,-.30,.078,.105,1.28,'#53656b');
        part(x,2.16,-.67,.08,.155,.31,'#60727a');
        part(x,.1,-.8,.135,.20,.135,'#6e7878');
      }
      for(let j=0;j<=6;j++)part(-2.38+.36*j,2.368,-.30,.027,.035,1.24,'#8097a2');
      part(-1.3,2.33,.28,2.2,.135,.06,'#53656b');
      part(-1.3,2.21,-.32,1.38,.042,.094,'#ebe6ce');
      for(let i=0;i<5;i++)part(-1.3,.75+i*.26,-.797,1.77,.024,.018,'#ebeee8');
    }
    put('Bus stops', mergeColored(base), busStops.filter(q => !q.shelter && !q.bare)); put('Bus poles', mergeColored(base.slice(0, -4)), busStops.filter(q => q.bare)); put('Bus shelters', mergeColored([...base, ...roof]), busStops.filter(q => q.shelter));
    for (const p of busStops) { solids.as('sign').circle(p.x, p.z, 0.2, 2.5); if (p.bare) continue; const c = cos(p.rot), sn = sin(p.rot), bx = p.x + c * -1.3 + sn * -0.5, bz = p.z - sn * -1.3 + c * -0.5; solids.as('sign').segment(bx - c * 0.6, bz + sn * 0.6, bx + c * 0.6, bz - sn * 0.6, 0.25, 0.8); } }
  // where the street puts out its rubbish: bags under a green net, weighted at the corners, with the notice of collection days
  { const bag = (x, z, r, tone) => [{ geometry: new THREE.SphereGeometry(r, 10, 7), color: tone, matrix: M(x, r * 0.75, z, 1, 0.8, 1.05), smooth: true }, { geometry: cyl(0.004, 0.035, 0.08, 6), color: mixHex(tone, '#8d9086', 0.35), matrix: M(x + r * 0.15, r * 1.52, z) }];
    const parts = [...bag(-0.3, 0.15, 0.26, '#e9ebe6'), ...bag(0.15, 0.23, 0.3, '#e6dfa2'), ...bag(0.5, 0.05, 0.24, '#eceee9'), ...bag(-0.05, -0.17, 0.25, '#e4e7e1'), ...bag(0.3, -0.23, 0.22, '#e9e2a8'), ...bag(-0.55, -0.15, 0.2, '#e6e9e3')];
    // The net is thrown over the heap, so it hangs in a dome and comes down to the ground all round: each cord is a chain of short pieces following that shape
    const a = 1.0, b = 0.66, H = 0.62, cx = 0.02, cz = 0, fall = u => Math.pow(Math.max(0, 1 - u * u), 0.45), dome = (x, z) => 0.012 + H * fall((x - cx) / a) * fall((z - cz) / b), cord = '#2f8a55';
    for (let k = -4; k <= 4; k++) { const z = cz + k * b / 4.3;
      for (let i = 0; i < 10; i++) { const x0 = cx - a + i * a / 5, x1 = x0 + a / 5, y0 = dome(x0, z), y1 = dome(x1, z), len = Math.hypot(x1 - x0, y1 - y0); parts.push({ geometry: box(len, 0.011, 0.011), color: cord, matrix: M((x0 + x1) / 2, (y0 + y1) / 2, z, 1, 1, 1, 0, 0, Math.atan2(y1 - y0, x1 - x0)) }); } }
    for (let k = -6; k <= 6; k++) { const x = cx + k * a / 6.3;
      for (let i = 0; i < 8; i++) { const z0 = cz - b + i * b / 4, z1 = z0 + b / 4, y0 = dome(x, z0), y1 = dome(x, z1), len = Math.hypot(z1 - z0, y1 - y0); parts.push({ geometry: box(0.011, 0.011, len), color: cord, matrix: M(x, (y0 + y1) / 2, (z0 + z1) / 2, 1, 1, 1, -Math.atan2(y1 - y0, z1 - z0), 0, 0) }); } }
    for (const [x, z] of [[-0.9, 0.57], [0.95, 0.57], [-0.9, -0.57], [0.95, -0.57], [0.02, 0.65]]) parts.push({ geometry: box(0.2, 0.06, 0.1), color: '#b0664a', matrix: M(x, 0.03, z, 1, 1, 1, 0, x * 0.4, 0) });   // bricks hold the hem down
    parts.push(...post(1.5, 0.02).map(q => ({ ...q, matrix: q.matrix.clone().premultiply(M(1.3, 0, cz)) })), { geometry: box(0.4, 0.5, 0.012), color: '#f4f4f2', matrix: M(1.3, 1.2, cz + 0.025) }, { geometry: box(0.4, 0.09, 0.014), color: '#2f8a55', matrix: M(1.3, 1.4, cz + 0.026) },
      ...[0, 1, 2, 3].map(k => ({ geometry: box(0.3, 0.02, 0.014), color: ['#c8372b', '#2f66b0', '#3a3d40', '#d9a91a'][k], matrix: M(1.3, 1.28 - k * 0.07, cz + 0.026) })),
      { geometry: box(0.4, 0.5, 0.004), color: '#e3e3df', matrix: M(1.3, 1.2, cz + 0.016) });
    put('Rubbish points', mergeColored(parts), rubbish); for (const p of rubbish) solids.as('rubbish_point').circle(p.x, p.z, 0.8, 0.7); }
  for (const p of [...speedSigns, ...crossSigns, ...hydrants]) solids.as('sign').circle(p.x, p.z, 0.08);
  // Everything that stands on the ground gets a soft dark patch under it
  // Parks. A park on the map is only an outline of grass; what makes it a park is what stands in it: benches round the edge looking in, and in the
  // bigger ones a swing, a slide and a sandpit. Each piece is put only where the ground is the park's own grass and nothing else stands.
  const seatBeds = [], parkBenches = [], swings = [], slides = [], sandpits = [];
  // Keep seats back from the kerb and clear of paths, stop poles and queues.
  for(const stop of surface.forecourtStops||[]){
    let best=null;
    for(let k=0;k<24;k++){
      const rot=k*Math.PI/12,c=cos(rot),s=sin(rot);
      for(let d=3;d<=13;d++){
        const x=stop.x-d*s,z=stop.z-d*c;
        if(!surface.forecourtAt(x,z)||!ok(x,z)||solids.hit(x,z,null,1.6))continue;
        if(parkBenches.some(b=>Math.hypot(b.x-x,b.z-z)<9))continue;
        const y=ground(x,z);
        const fits=[-1.55,0,1.55].every(a=>[-1,0,1.75].every(b=>{
          const px=x+a*c+b*s,pz=z-a*s+b*c;
          return surface.forecourtAt(px,pz)&&ok(px,pz)&&Math.abs(ground(px,pz)-y)<.11;
        }));
        if(!fits)continue;
        if(!best||d<best.d)best={x,y,z,rot,d};
        break;
      }
    }
    if(best){
      const {x,z,rot}=best,dx=cos(rot)*.75,dz=-sin(rot)*.75;
      parkBenches.push(best);
      solids.as('bench').segment(x-dx,z-dz,x+dx,z+dz,.3,.9);
    }
  }
  group.userData.stationSeats=parkBenches.length;
  for(const seat of surface.parkGarden?.seats||[]){
    const {x,z,dx,dz,rot}=seat;
    if(!ok(x,z) || ![-.88,0,.88].every(d=>grid.at(x+dx*d,z+dz*d)===C.LOT &&
      !solids.hit(x+dx*d,z+dz*d,null,.58))) continue;
    parkBenches.push({x,z,rot,y:ground(x,z)});
    solids.as('bench').segment(x-.78*dx,z-.78*dz,x+.78*dx,z+.78*dz,.31,.9);
  }
  for(const {x,z,dx,dz,rot} of surface.gardenCourt?.seats||[]){
    if(!ok(x,z)||![-.87,0,.87].every(d=>grid.at(x+d*dx,z+d*dz)===C.GRASS &&
      !solids.hit(x+d*dx,z+d*dz,null,.57))) continue;
    parkBenches.push({x,z,rot,y:ground(x,z)});
    solids.as('bench').segment(x-.78*dx,z-.78*dz,x+.78*dx,z+.78*dz,.31,.9);
  }
  group.userData.gardenSeats=parkBenches.length-group.userData.stationSeats;

  { const edgeDist = (x, z, ring) => { let d = Infinity; for (let i = 0; i < ring.length; i++) { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2)); d = Math.min(d, Math.hypot(x - ax - t * ux, z - az - t * uz)); } return d; };
    const parkGround = (x, z) => { const v = grid.at(x, z); return (v === C.GRASS || v === C.PLAY) && !surface.landmarkWalk?.(x,z) && ok(x, z) && !surface.wet.at(x, z); };
    for (const area of scene.areas || []) {
      if ((area.kind !== 'grass' && area.kind !== 'play') || !area.rings?.[0] || area.rings[0].length < 3) continue;
      const ring = area.rings[0]; let size = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, cx = 0, cz = 0;
      for (let i = 0; i < ring.length; i++) { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length]; size += ax * bz - bx * az; x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); z0 = Math.min(z0, az); z1 = Math.max(z1, az); cx += ax; cz += az; }
      size = Math.abs(size) / 2; cx /= ring.length; cz /= ring.length;
      if (size < 220 || size > 30000) continue;
      const rand = rng(Math.round(cx * 13 + cz * 7) + 911), taken = [];
      const place = (clear, edge0, edge1, tries, footprint) => { for (let k = 0; k < tries; k++) { const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0);
        if(footprint==='bench'&&surface.gardenCourt?.avoidSeat(x,z))continue;
        if (!inside(x, z, 3) || !pointInPolygon(x, z, area.rings)) continue; const d = edgeDist(x, z, ring); if (d < edge0 || d > edge1) continue;
        if (taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + clear)) continue;
        const rot = footprint === 'bench' ? Math.atan2(cx - x, cz - z) : Math.round(rand() * 4) * Math.PI / 2 + (rand() - 0.5) * 0.3, sn = Math.sin(rot), cs = Math.cos(rot);
        const pts = footprint === 'bench' ? [[-0.8, 0], [0, 0], [0.8, 0], [0, 0.8]] : footprint === 'slide' ? [[0, -1.2], [0, 0], [0, 1.5], [0, 3.3], [0.6, 0], [-0.6, 0]] : [[-1.7, -0.8], [1.7, -0.8], [-1.7, 0.8], [1.7, 0.8], [0, 0], [0, 1.8], [0, -1.8]];
        if (!pts.every(([u, v]) => { const px = x + cs * u + sn * v, pz = z - sn * u + cs * v; return parkGround(px, pz) && !solids.hit(px, pz, null, 0.45); })) continue;
        taken.push([x, z, clear]); return { x, y: ground(x, z), z, rot }; } return null; };
      if (area.kind === 'play') {                                          // play equipment only where the map says playground: a lawn in a castle or a shrine is not one
        const sw = place(3.2, 4.5, 1e9, 60, 'swing'); if (sw) { swings.push(sw); for (const sx of [-1.6, 1.6]) for (const sz of [-0.75, 0.75]) solids.as('play_equipment').circle(sw.x + cos(sw.rot) * sx + sin(sw.rot) * sz, sw.z - sin(sw.rot) * sx + cos(sw.rot) * sz, 0.08, 2.3); }
        const sl = place(3.4, 4.5, 1e9, 60, 'slide'); if (sl) { slides.push(sl); solids.as('play_equipment').segment(sl.x - sin(sl.rot) * 1.1, sl.z - cos(sl.rot) * 1.1, sl.x + sin(sl.rot) * 3.2, sl.z + cos(sl.rot) * 3.2, 0.4, 1.6); }
        const sp = place(2.6, 3.5, 1e9, 40, 'pit'); if (sp) { sandpits.push(sp); }
        for (const [q, r] of [[sp, 2.3], [sw, 2.4], [sl, 1.6]]) if (q) (surface.bare = surface.bare || []).push([q.x, q.z, r]); if (sl) surface.bare.push([sl.x + sin(sl.rot) * 2.6, sl.z + cos(sl.rot) * 2.6, 1.2]);
      }
      for (let k = 0, n = Math.max(2, Math.min(6, Math.round(size / 300))); k < n; k++) { const b = place(1.6, 1.4, 4.5, 50, 'bench'); if (b) { parkBenches.push(b); solids.as('bench').segment(b.x - cos(b.rot) * 0.75, b.z + sin(b.rot) * 0.75, b.x + cos(b.rot) * 0.75, b.z - sin(b.rot) * 0.75, 0.3, 0.9); } }
    }
    // Look out onto a promenade from the verge. Keep every foot on the
    // same flat patch and leave both the path and the nearest junction open.
    if(preset.architecturalDetail){
      const before=parkBenches.length;
      for(const road of scene.roads){
        if(parkBenches.length-before>=8)break;
        if(!['footpath','promenade'].includes(road.kind)||road.layer||road.tunnel||road.bridge||!(road.width>0))continue;
        for(let i=1;i<road.points.length&&parkBenches.length-before<8;i++){
          const [a,b]=road.points[i-1],[c,d]=road.points[i],len=Math.hypot(c-a,d-b);
          if(len<10)continue;
          const steps=Math.min(12,1+Math.floor((len-10)/10));
          for(let j=0;j<steps&&parkBenches.length-before<8;j++){
          const t0=(j+.5)/steps;
          const u=(c-a)/len,v=(d-b)/len,X=a+(c-a)*t0,Z=b+(d-b)*t0;
          if(![C.PROMENADE,C.FOOTPATH].includes(grid.at(X,Z)))continue;
          for(const side of [1,-1]){
            const nx=-side*v,nz=side*u,off=road.width*.5+1.25;
            const x=X+nx*off,z=Z+nz*off,y=ground(x,z),kind=grid.at(x,z);
            if(kind!==C.GRASS && kind!==C.PLAZA)continue;
            if(Math.abs(ground(X,Z)-y)>.1||parkBenches.some(p=>(p.x-x)**2+(p.z-z)**2<196))continue;
            if(scene.clear?.some(p=>(p.x-x)**2+(p.z-z)**2<(p.r+2)**2))continue;
            let clear=true;
            footprint:for(let t=-1.2;t<=1.21;t+=.4)for(let k=-.75;k<=.76;k+=.375){
              const px=x+t*u+nx*k,pz=z+t*v+nz*k;
              if(!ok(px,pz)||grid.at(px,pz)!==kind||surface.approachAt?.(px,pz)||
                  surface.rideAt?.(px,pz)||surface.wet.at(px,pz)||surface.landmarkWalk?.(px,pz)||
                  surface.cycleAt?.(px,pz)||surface.underViaduct?.(px,pz)||surface.forecourtAt?.(px,pz)||
                  solids.hit(px,pz,null,.48)||Math.abs(ground(px,pz)-y)>.035){clear=false;break footprint}
            }
            if(!clear)continue;
            const seat={x,y,z,rot:Math.atan2(-nx,-nz)};
            parkBenches.push(seat);
            // Keep the back of the trough inside the sampled 75 cm verge.
            // Offset the collision centre towards the planter, away from the path.
            if(kind===C.PLAZA){
              seatBeds.push(seat);
              const bx=x+.525*nx,bz=z+.525*nz;
              solids.as('bench').segment(bx-.58*u,bz-.58*v,bx+.58*u,bz+.58*v,.21,.65);
            }
            solids.as('bench').segment(x-.77*u,z-.77*v,x+.77*u,z+.77*v,.32,.91);
            break;
          }
          }
        }
      }
      group.userData.vergeSeats=parkBenches.length-before;
    }
    const wood = '#a8713f', iron = '#3a3f42', pipe = (x0, y0, z0, x1, y1, z1, r, color) => { const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), len = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return { geometry: cyl(r, r, len, 8), color, matrix: new THREE.Matrix4().compose(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q, new THREE.Vector3(1, 1, 1)), smooth: true }; };
    if(seatBeds.length){
      // A recessed plinth, dark soil and four thin mineral coping strips.
      const bed=[], slab=(w,h,d,x,y,z,color)=>bed.push({geometry:box(w,h,d),matrix:M(x,y,z),color});
      slab(1.38,.06,.31,0,.025,-.53,'#514d46');
      slab(1.50,.36,.38,0,.235,-.53,'#9d9385');
      slab(1.40,.019,.28,0,.424,-.53,'#473626');
      for(const sign of [-1,1]){
        slab(1.52,.052,.05,0,.441,-.53+.165*sign,'#bab2a4');
        slab(.06,.052,.28,.73*sign,.441,-.53,'#bab2a4');
      }
      // Rosettes emerge at soil level. Tapered blades lean out from the crown.
      for(let i=0;i<13;i++){
        const x=(i-6)*.101,z=-.53+.057*sin(i*4.7);
        for(let j=0;j<11;j++){
          const angle=j*2.4+i, tilt=.15+j*.095, h=.18+.13*(.5+.5*cos(i*4+j))-.008*j;
          const r=Math.sin(tilt)*h*.5;
          bed.push({geometry:cyl(.002,.022,h,4),color:['#436336','#667c3d','#738947','#2c502e'][(i+j)%4],
            matrix:M(x+sin(angle)*r,.427+cos(tilt)*h*.5,z+cos(angle)*r,1,1,1,0,angle-Math.PI/2,-tilt)});
        }
      }
      put('Seat planters',mergeColored(bed),seatBeds);
    }
    // a park bench: cast-iron ends, a seat of four slats and a back of three, leaning a little, with arm rests
    { const parts = [];
      for (const x of [-0.68, 0.68]) parts.push({ geometry: box(0.05, 0.42, 0.06), color: iron, matrix: M(x, 0.21, 0.16) }, { geometry: box(0.05, 0.86, 0.06), color: iron, matrix: M(x, 0.45, -0.22, 1, 1, 1, -0.16) }, { geometry: box(0.05, 0.05, 0.46), color: iron, matrix: M(x, 0.4, -0.02) },
        { geometry: box(0.06, 0.035, 0.44), color: iron, matrix: M(x, 0.64, -0.03) }, { geometry: box(0.05, 0.24, 0.05), color: iron, matrix: M(x, 0.52, 0.17) }, { geometry: box(0.12, 0.02, 0.1), color: iron, matrix: M(x, 0.01, 0.16) }, { geometry: box(0.12, 0.02, 0.1), color: iron, matrix: M(x, 0.01, -0.16) });
      for (let k = 0; k < 4; k++) parts.push({ geometry: box(1.5, 0.03, 0.095), color: k % 2 ? wood : '#9d683a', matrix: M(0, 0.44, -0.17 + k * 0.115) });
      for (let k = 0; k < 3; k++) parts.push({ geometry: box(1.5, 0.095, 0.028), color: k % 2 ? '#9d683a' : wood, matrix: M(0, 0.58 + k * 0.125, -0.245 - k * 0.02, 1, 1, 1, -0.16) });
      for (const x of [-0.6, -0.2, 0.2, 0.6]) for (const z of [-0.17, 0.175]) parts.push({ geometry: cyl(0.012, 0.012, 0.012, 6), color: '#c9cccd', matrix: M(x, 0.458, z) });
      put('Park benches', mergeColored(parts), parkBenches); }
    // a swing: two A-frames and a top bar of painted pipe, two seats on chains, and a low rail in front so that nobody walks into it
    { const blue = '#3d7fd9', parts = [pipe(-1.7, 2.3, 0, 1.7, 2.3, 0, 0.045, blue)];
      for (const x of [-1.6, 1.6]) { parts.push(pipe(x, 2.3, 0, x, 0, 0.8, 0.04, blue), pipe(x, 2.3, 0, x, 0, -0.8, 0.04, blue), pipe(x, 0.9, 0.49, x, 0.9, -0.49, 0.025, blue)); for (const z of [-0.8, 0.8]) parts.push({ geometry: cyl(0.09, 0.09, 0.03, 8), color: '#9a9ea0', matrix: M(x, 0.015, z) }); }
      for (const [x, col] of [[-0.7, '#d1432f'], [0.7, '#e2b93b']]) { for (const sx of [-0.2, 0.2]) { parts.push(pipe(x + sx, 2.26, 0, x + sx, 0.52, 0, 0.008, '#8d9294'), { geometry: box(0.05, 0.06, 0.05), color: '#5f6569', matrix: M(x + sx, 2.24, 0) }); }
        parts.push({ geometry: box(0.48, 0.035, 0.2), color: col, matrix: M(x, 0.5, 0) }, { geometry: box(0.48, 0.01, 0.2), color: '#2b2b2b', matrix: M(x, 0.478, 0) }); }
      for (const z of [-1.9, 1.9]) { parts.push(pipe(-1.5, 0.6, z, 1.5, 0.6, z, 0.022, '#e2b93b')); for (const x of [-1.5, 0, 1.5]) parts.push(pipe(x, 0, z, x, 0.6, z, 0.022, '#e2b93b')); }
      for (const x of [-0.7, 0.7]) parts.push({ geometry: cyl(0.5, 0.56, 0.02, 14), color: '#b3a17c', matrix: M(x, 0.012, 0, 1, 1, 2.3), smooth: true });   // feet have worn the grass away under each seat
      put('Swings', mergeColored(parts), swings); for (const p of swings) for (const sz of [-1.9, 1.9]) solids.as('play_equipment').segment(p.x - cos(p.rot) * 1.5 + sin(p.rot) * sz, p.z + sin(p.rot) * 1.5 + cos(p.rot) * sz, p.x + cos(p.rot) * 1.5 + sin(p.rot) * sz, p.z - sin(p.rot) * 1.5 + cos(p.rot) * sz, 0.05, 0.6); }
    // a slide: a ladder with rungs and hand rails up to a small deck with a guard round it, and a steel chute with raised sides down to a flat run-out
    { const red = '#d1432f', steel = '#c9cdd0', yellow = '#e2b93b', parts = [{ geometry: box(0.8, 0.05, 0.8), color: '#8a8f92', matrix: M(0, 1.5, 0) }];
      for (const x of [-0.37, 0.37]) for (const z of [-0.37, 0.37]) parts.push(pipe(x, 0, z, x, 2.25, z, 0.03, red), { geometry: cyl(0.07, 0.07, 0.025, 8), color: '#9a9ea0', matrix: M(x, 0.012, z) });
      for (const x of [-0.37, 0.37]) parts.push(pipe(x, 2.25, -0.37, x, 2.25, 0.37, 0.025, red), pipe(x, 1.9, -0.37, x, 1.9, 0.37, 0.02, red), pipe(x, 0, -1.15, x, 1.5, -0.4, 0.028, red), pipe(x, 0.95, -1.15, x, 2.35, -0.4, 0.02, red), pipe(x, 0, -1.15, x, 0.95, -1.15, 0.02, red));
      for (let k = 1; k <= 5; k++) { const t = k / 6; parts.push({ geometry: box(0.74, 0.03, 0.09), color: steel, matrix: M(0, 1.5 * t, -1.15 + 0.75 * t) }); }
      { const y0 = 1.5, z0 = 0.4, y1 = 0.28, z1 = 2.9, len = Math.hypot(y1 - y0, z1 - z0), ang = Math.atan2(y0 - y1, z1 - z0);
        parts.push({ geometry: box(0.5, 0.025, len), color: steel, matrix: M(0, (y0 + y1) / 2, (z0 + z1) / 2, 1, 1, 1, ang) });
        for (const x of [-0.265, 0.265]) parts.push({ geometry: box(0.03, 0.16, len), color: yellow, matrix: M(x, (y0 + y1) / 2 + 0.07, (z0 + z1) / 2, 1, 1, 1, ang) }, { geometry: box(0.03, 0.16, 0.6), color: yellow, matrix: M(x, y1 + 0.07, z1 + 0.3) });
        parts.push({ geometry: box(0.5, 0.025, 0.6), color: steel, matrix: M(0, y1, z1 + 0.3) }, pipe(-0.2, 0, 1.9, -0.2, 0.75, 1.9, 0.025, red), pipe(0.2, 0, 1.9, 0.2, 0.75, 1.9, 0.025, red), pipe(-0.2, 0, z1 + 0.35, -0.2, y1, z1 + 0.35, 0.025, red), pipe(0.2, 0, z1 + 0.35, 0.2, y1, z1 + 0.35, 0.025, red)); }
      parts.push({ geometry: cyl(0.6, 0.68, 0.02, 14), color: '#b3a17c', matrix: M(0, 0.012, 3.5, 1, 1, 1.4), smooth: true }, { geometry: cyl(0.45, 0.5, 0.02, 12), color: '#b3a17c', matrix: M(0, 0.012, -1.4), smooth: true });
      put('Slides', mergeColored(parts), slides); }
    // a sandpit: a kerb of concrete round a square of sand, with a heap in one corner and a forgotten bucket and spade
    { const kerb = '#c6c2b7', sand = '#dccba0', parts = [{ geometry: box(2.9, 0.07, 2.9), color: sand, matrix: M(0, 0.035, 0) }];
      for (const [x, z, w, d] of [[0, 1.5, 3.2, 0.16], [0, -1.5, 3.2, 0.16], [1.5, 0, 0.16, 2.84], [-1.5, 0, 0.16, 2.84]]) parts.push({ geometry: box(w, 0.16, d), color: kerb, matrix: M(x, 0.08, z) });
      parts.push({ geometry: new THREE.SphereGeometry(0.45, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), color: '#d5c396', matrix: M(-0.7, 0.07, 0.6, 1, 0.45, 1), smooth: true }, { geometry: cyl(0.11, 0.085, 0.17, 10), color: '#d1432f', matrix: M(0.6, 0.155, -0.4), smooth: true },
        { geometry: box(0.03, 0.02, 0.26), color: '#3d7fd9', matrix: M(0.3, 0.085, -0.75, 1, 1, 1, 0, 0.7, 0) }, { geometry: box(0.1, 0.012, 0.12), color: '#3d7fd9', matrix: M(0.38, 0.082, -0.66, 1, 1, 1, 0, 0.7, 0) });
      put('Sandpits', mergeColored(parts), sandpits); }
  }
  { const under = [], lean = (x, z, r) => { const hx = (ground(x + r, z) - ground(x - r, z)) / (2 * r), hz = (ground(x, z + r) - ground(x, z - r)) / (2 * r), n = Math.hypot(hx, hz, 1); return [-hx / n, 1 / n, -hz / n]; };
    const disc = (list, r) => { for (const p of list) under.push({ x: p.x, y: p.y, z: p.z, rx: r, up: lean(p.x, p.z, Math.max(0.5, r)) }); };
    disc(parkBenches, 0.95); disc(swings, 1.9); disc(slides, 1.5);     disc(poles, 0.8); disc(lamps, 0.65); disc(signals, 0.8); disc(stops, 0.4); disc(mirrors, 0.42); disc(posts, 0.75); disc(speedSigns, 0.35); disc(crossSigns, 0.35); disc(hydrants, 0.35); disc(busStops, 0.5); disc(rubbish, 1.1);
    for (const c of cars.sedan) under.push({ x: c.x, y: c.y, z: c.z, rx: 1.45, rz: 2.85, rot: c.rot, up: c.up });
    for (const c of cars.kei) under.push({ x: c.x, y: c.y, z: c.z, rx: 1.28, rz: 2.3, rot: c.rot, up: c.up });
    for (const b of bikeItems) under.push({ x: b.x, y: b.y, z: b.z, rx: 0.42, rz: 1.1, rot: b.rot, up: lean(b.x, b.z, 0.6) });
    for (const v of vending) under.push({ x: v.x, y: v.y, z: v.z, rx: 1.05, rz: 0.85, rot: v.rot, up: lean(v.x, v.z, 0.9) });
    if (under.length) group.add(contactShadows(under)); }
  // A shrine gate in the myojin form, as most are: two round pillars that lean a little towards each other, on black footings and stone plinths;
  // a tie beam that passes through them and is held by wedges; a strut and tablet at the middle; and on top a lintel that sweeps up to its ends,
  // capped by a wider black beam. (It was two straight posts and three straight boxes.)
  { const red = '#c8402d', redDark = '#a93322', black = '#262524', parts = [], curve = x => 0.36 * Math.pow(Math.abs(x) / 2.9, 2.3), slope = x => Math.sign(x) * 0.36 * 2.3 * Math.pow(Math.abs(x) / 2.9, 1.3) / 2.9;
    for (const sx of [-1, 1]) { parts.push({ geometry: cyl(0.145, 0.19, 4.32, 14), gradient: ['#b93826', '#d24a33'], matrix: M(sx * 1.6 - sx * 0.075, 2.16, 0, 1, 1, 1, 0, 0, sx * 0.035), smooth: true },
        { geometry: cyl(0.215, 0.24, 0.5, 14), color: black, matrix: M(sx * 1.675, 0.33, 0, 1, 1, 1, 0, 0, sx * 0.035), smooth: true }, { geometry: cyl(0.33, 0.37, 0.16, 14), color: '#a39f95', matrix: M(sx * 1.68, 0.02, 0) },
        { geometry: cyl(0.235, 0.215, 0.09, 14), color: black, matrix: M(sx * 1.525, 4.31, 0) });
      for (const e of [-1, 1]) parts.push({ geometry: box(0.09, 0.065, 0.3), color: redDark, matrix: M(sx * 1.575 + e * 0.215, 3.655, 0, 1, 1, 1, 0, 0, -e * 0.12) }); }
    const N = 12; for (let i = 0; i < N; i++) { const w = 5.2 / N, x = -2.6 + w * (i + 0.5), wk = 5.8 / N, xk = -2.9 + wk * (i + 0.5);
      parts.push({ geometry: box(w + 0.03, 0.27, 0.3), color: red, matrix: M(x, 4.49 + curve(x), 0, 1, 1, 1, 0, 0, Math.atan(slope(x))) },
        { geometry: box(wk + 0.03, 0.12, 0.44), color: black, matrix: M(xk, 4.685 + curve(xk), 0, 1, 1, 1, 0, 0, Math.atan(slope(xk))) },
        { geometry: box(wk + 0.03, 0.03, 0.5), color: '#3a3836', matrix: M(xk, 4.76 + curve(xk), 0, 1, 1, 1, 0, 0, Math.atan(slope(xk))) }); }
    parts.push({ geometry: box(4.5, 0.25, 0.2), color: red, matrix: M(0, 3.5, 0) }, { geometry: box(0.24, 0.74, 0.13), color: red, matrix: M(0, 3.99, 0) },
      { geometry: box(0.56, 0.78, 0.035), color: '#c9a53a', matrix: M(0, 4.0, 0.085, 1, 1, 1, 0.1) }, { geometry: box(0.47, 0.69, 0.04), color: '#1d2a26', matrix: M(0, 4.0, 0.09, 1, 1, 1, 0.1) });
    put('Torii', mergeColored(parts), torii); }
  // boxes added by hand
  for (const p of scene.extras?.props || []) if (p.type === 'box') {
    const [w, h, d] = p.size || [1, 1, 1], m = new THREE.Mesh(box(w, h, d), new THREE.MeshStandardMaterial({ color: p.color || '#b0b0b0' }));
    m.position.set(p.x, ground(p.x, p.z) + h / 2, p.z); m.rotation.y = (p.rot || 0) * Math.PI / 180; m.castShadow = true; m.name = p.name || 'Extra box';
    group.add(m);
    solids.as('other').circle(p.x, p.z, Math.max(w, d) / 2, h);
  }
  group.userData.count = counts;
  return group;
}

// A line is always one pixel wide, so from far away thin wires would look like thick black ropes. Fade them with distance instead.
export function thinLine(color, full = 45) {
  const m = new THREE.LineBasicMaterial({ color, transparent: true })   // depth is written so that water, drawn later, does not paint over the wires;
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying float vFar;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvFar = -mvPosition.z * 1.73 / projectionMatrix[1][1];   // a long lens brings wires closer, so judge by size on screen');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying float vFar;\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.a *= clamp(${full.toFixed(1)} / max(vFar, 1.0), 0.12, 1.0);`);
  };
  m.customProgramCacheKey = () => 'thin-line2-' + full;
  return m;
}

// Blend two '#rrggbb' colours (t = 0 gives the first)
function mixHex(a, b, t) { const A = new THREE.Color(a), B = new THREE.Color(b); return '#' + A.lerp(B, t).getHexString(); }
