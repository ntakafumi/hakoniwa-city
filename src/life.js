import {prefix} from './style/frame-uploads.js';
// Things that add motion to the town: swaying trees, grass and small flowers underfoot, birds in the sky.
// All for looks only: none take part in collision, and grass and birds are left out of the GLB export.
import * as THREE from 'three';
import {groundLeaves} from './style/ground-leaves.js';
import { C } from './surface.js';
import {lotVegetation} from './style/lot-vegetation.js';
import { hash2 } from './geo.js';
import { shade } from './textures.js';
import { lotWeedField, urbanField } from './lot.js';

export const lifeTime = { value: 0 };
const h01 = (a, b) => hash2(a, b) / 4294967296;

// Adds wind sway to a material. The higher up, the more it sways. unit: the model's height (1 for a model normalised to 0..1)
// The mark is read by the finishing passes. Drawn straight to the screen (the plain finish, which a slow machine is switched to by itself) there is
// nobody to read it, and on some machines the page then shows through the leaves, washing trees and grass out to white: so it is 1 there.
export const leafMark = { value: 0.2 };
export function addSway(material, { strength = 0.02, unit = 1, flutter = 0.006, blade = false } = {}) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uLifeTime = lifeTime;
    shader.vertexShader = 'uniform float uLifeTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        #ifdef USE_INSTANCING
          vec3 swayAt = instanceMatrix[3].xyz;
        #else
          vec3 swayAt = vec3(0.0);
        #endif
        float swayPhase = swayAt.x * 0.31 + swayAt.z * 0.27;
        float swayUp = max(transformed.y / ${unit.toFixed(3)} - 0.22, 0.0);
        float gust = 0.55 + 0.45 * sin(uLifeTime * 0.55 - swayAt.x * 0.045 - swayAt.z * 0.03) + 0.35 * max(0.0, sin(uLifeTime * 0.21 - swayAt.x * 0.012));   // waves of wind crossing the town
        transformed.x += (sin(uLifeTime * 1.25 + swayPhase) + 0.4 * sin(uLifeTime * 2.7 + swayPhase * 1.7)) * swayUp * gust * ${strength.toFixed(4)};
        transformed.z += (cos(uLifeTime * 1.05 + swayPhase * 1.3)) * swayUp * gust * ${(strength * 0.7).toFixed(4)};
        transformed.xz += vec2(sin(uLifeTime * 5.1 + position.y * 23.0 + position.x * 17.0 + swayPhase), cos(uLifeTime * 4.3 + position.z * 19.0 + swayPhase)) * swayUp * ${flutter.toFixed(4)};
      }`);
    // For a thin translucent blade with a deliberately upward normal, the
    // back of the blade must receive the same skylight as its front.
    if(blade)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal*=faceDirection;\n#endif');
    // Foliage and grass are marked (a small fourth colour value), so the anime finish does not ink a line round every overlapping leaf
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = uLeafMark;').replace('void main', 'uniform float uLeafMark;\nvoid main'); shader.uniforms.uLeafMark = leafMark;
  };
  material.customProgramCacheKey = () => `sway2|${strength}|${unit}|${flutter}|${blade}`;
  return material;
}

const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
export function stalkGeometry() {                                               // three thin stems, each with a plume of seed at its head
  const pos = [], col = [], push = (a, b, c2, t) => { pos.push(...a, ...b, ...c2); for (let k = 0; k < 3; k++) col.push(t, t, t); };
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx, h = 0.6 + i * 0.1, lean = 0.08 + i * 0.04, r = 0.03 * i;
    const at = (t, w) => [dx * (r + lean * t * t) + px * w, h * t, dz * (r + lean * t * t) + pz * w];
    push(at(0, -0.008), at(0, 0.008), at(0.8, 0.006), 0.6); push(at(0, -0.008), at(0.8, 0.006), at(0.8, -0.006), 0.6);
    for (const [t0, t1, w] of [[0.78, 0.9, 0.016], [0.9, 1.0, 0.012]]) { push(at(t0, -w * 0.4), at(t0, w * 0.4), at(t1, w), 1.0); push(at(t0, -w * 0.4), at(t1, w), at(t1, -w), 1.0); }
    push(at(1.0, -0.012), at(1.0, 0.012), at(1.07, 0), 1.0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

export function tuftGeometry(simple=false) {                                                // one tuft of grass: thin blades that bend outward, dark at the root and pale at the tip
  const pos = [], col = [], W = new THREE.Color('#ffffff'), tone = t => { const k = 0.42 + 0.58 * t; return [W.r * k, W.g * k, W.b * k]; };
  for (let i = 0; i < 13; i++) {                                                // many narrow blades, of uneven height, read as soft grass; a few broad ones read as a weed
    const a = i / 13 * Math.PI * 2 + i * 0.9, lean = 0.12 + (i % 4) * 0.08, w = 0.017 + (i % 3) * 0.005, h = 0.42 + (i % 5) * 0.104, r = 0.04 + (i % 3) * 0.091;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
    const at = (t, side) => { const out = r + lean * t * t, ww = w * (1 - t * 0.55) * side; return [dx * out + px * ww, h * t * (1 - 0.12 * t), dz * out + pz * ww]; };
    const b0 = at(0, -1), b1 = at(0, 1), m0 = at(0.55, -1), m1 = at(0.55, 1), tip = [dx * (r + lean * 1.25), h * 0.9, dz * (r + lean * 1.25)];
    // Outside the foreground keep all thirteen tips and their positions.
    // Preserve projected area with one slightly wider triangle per blade.
    if(simple){
      pos.push(...at(0,-1.255),...at(0,1.255),...tip);
      col.push(...tone(.089),...tone(.089),...tone(1.09));continue;
    }
    pos.push(...b0, ...b1, ...m1, ...b0, ...m1, ...m0, ...m0, ...m1, ...tip);
    col.push(...tone(0), ...tone(0), ...tone(0.6), ...tone(0), ...tone(0.6), ...tone(0.6), ...tone(0.6), ...tone(0.6), ...tone(1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1;      // normals all point up, for an even lawn-like brightness
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}

// Grass underfoot. It grows only around the character and is replanted as the character moves (each place always gets the same grass).
export function buildNearGrass(surface, preset, { radius = 26, cell = 0.3, capacity = 26000, scene = null } = {}) {
  // The banks of streams and ponds are painted green on the ground (ground.js); grass grows there too, or the bank is a flat green stripe.
  const banks = new Set(), mark = (pts, half) => { for (let k = 0; k + 1 < pts.length; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], len = Math.hypot(bx - ax, bz - az) || 1;
      for (let t = 0; t <= len; t += 0.8) { const x = ax + (bx - ax) * t / len, z = az + (bz - az) * t / len; for (let ox = -half; ox <= half; ox += 1) for (let oz = -half; oz <= half; oz += 1) if (ox * ox + oz * oz <= half * half) banks.add(Math.round(x + ox) + ',' + Math.round(z + oz)); } } };
  for (const st of scene?.streams || []) mark(st.points, (st.width + 7) / 2 - 0.4);
  for (const w of scene?.water || []) if (w.kind !== 'ocean') for (const ring of w.rings) mark([...ring, ring[0]], 6);
  const G = preset.ground, snow = preset.conditions?.weather === 'snow';
  const density = { [C.GRASS]: 0.95, [C.PLAY]: 0.7, [C.WOOD]: 0.55, [C.CEMETERY]: 0.3, [C.FARM]: 0.5, [C.LOT]: 0.07, [C.SAND]: 0.05 };
  const tint = { [C.WOOD]: shade(G.wood || G.grass, 0.12), [C.SAND]: shade(G.grass, -0.1) };
  const material = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { strength: 0.16, unit: 1, flutter: 0.02, blade: true });
  if (preset.mood?.night) material.color.set('#4d5a66');           // by night the blades are dark too
  const grass = new THREE.InstancedMesh(tuftGeometry(), material, capacity);
  const shortGrass=preset.architecturalDetail&&radius>14 ?
    new THREE.InstancedMesh(tuftGeometry(true),material,capacity) : null;
  if(shortGrass){
    shortGrass.name='Grass beyond the foreground';
    shortGrass.frustumCulled=false;shortGrass.receiveShadow=true;shortGrass.count=0;
  }
  // Among the tufts, taller stalks that carry seed heads (the ears of meadow grasses): they break the even top of the grass and catch the light.
  const stalks = new THREE.InstancedMesh(stalkGeometry(), addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { strength: 0.3, unit: 1, flutter: 0.05 }), 5000);
  stalks.name = 'Grass stalks'; stalks.frustumCulled = false; stalks.count = 0;
  grass.name = 'Near grass'; grass.frustumCulled = false; grass.receiveShadow = true; grass.count = 0;
  const flowerMaterial = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const flowers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.06, 0), flowerMaterial, 600);
  flowers.name = 'Flowers'; flowers.frustumCulled = false; flowers.count = 0;
  // Small stones lying on bare ground and on footpaths: a path of earth is never clean.
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), 2600);
  stones.name = 'Small stones'; stones.frustumCulled = false; stones.count = 0; stones.castShadow = false; stones.receiveShadow = true;
  const stoneTones = ['#8f8a80', '#a39c8d', '#77736b', '#b3ab9a', '#6b6660'], green = v => v === C.GRASS || v === C.WOOD || v === C.FARM || v === C.PLAY;
  const group = new THREE.Group(); group.name = 'Near life'; group.add(grass, flowers, stones, stalks);if(shortGrass)group.add(shortGrass);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3();
  // Fixed pigments and sample directions recur thousands of times at
  // walking speed. Avoid allocating tuples and parsing CSS for each tuft.
  const colours=new Map();
  const pigment=hex=>{
    let colour=colours.get(hex);
    if(!colour){colour=new THREE.Color(hex);colours.set(hex,colour);}
    return colour;
  };
  const at=(x,z)=>surface.classAt(x,z);
  const nearGreen=(x,z,d)=>green(at(x+d,z))||green(at(x-d,z))||green(at(x,z+d))||green(at(x,z-d));
  const lot=snow?null:lotVegetation(surface,banks,cell,radius,nearGreen);
  // the colour of a meadow is never even: broad patches run from deep green through fresh green to a yellowed green, and each tuft differs a little
  const lawnTones=['#465923','#648128','#788c39','#918432'];
  const greens = [shade(G.grass, -0.2), shade(G.grass, -0.08), shade(G.grass, 0.06), shade(G.grass, 0.18), mixHex(shade(G.grass, 0.2), '#c9c75a', 0.4)],
    patch = (x, z) => (Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2.1) + Math.sin(z * 0.13 + Math.sin(x * 0.05) * 1.7) + Math.sin((x + z) * 0.31) * 0.5) / 2.5, petals = ['#ffffff', '#ffe36b', '#ffb7d0', '#c9b6ff'];
  const beds=surface.trailBed;
  const litter=beds&&!snow?groundLeaves():null;
  if(litter)group.add(litter);
  const autumn=preset.conditions?.season==='autumn';
  const litterPalette=autumn?['#93543a','#743d24','#c37924','#b29033','#684431']:
    ['#88684a','#877154','#746545','#594b3a','#625438'];
  let cx = Infinity, cz = Infinity;
  const replant = (x, z, eye) => {
    cx = x; cz = z;
    let count = 0, blooms = 0, pebbles = 0, ears = 0, leaves=0, simpleCount=0;
    const ox=eye?.x??x,oz=eye?.z??z;
    const lotWeeds = lotWeedField(x - radius, z - radius, radius * 2, scene ? urbanField(scene) : null);
    const i0 = Math.floor((x - radius) / cell), i1 = Math.ceil((x + radius) / cell), j0 = Math.floor((z - radius) / cell), j1 = Math.ceil((z + radius) / cell);
    for (let j = j0; j <= j1 && count < capacity; j++) for (let i = i0; i <= i1 && count < capacity; i++) {
      const r1 = h01(i, j), r2 = h01(i + 91, j - 37), r3 = h01(i - 13, j + 57);
      const px = (i + r1) * cell, pz = (j + r2) * cell, d = Math.hypot(px - x, pz - z);
      if (d > radius || surface.rideAt?.(px,pz) || Math.abs(px) > surface.half - 1 || Math.abs(pz) > surface.half - 1) continue;
      const kind = surface.classAt(px, pz);
      const soil=kind===C.LOT?lot(i,j,px,pz,d,lotWeeds):null;
      if(kind===C.LOT&&!soil)continue;
      const bed=beds && (kind===C.FOOTPATH||kind===C.PROMENADE)?beds.at(px,pz):0;
      const paved=bed===3 || (bed && surface.parkGarden?.sealed?.(px,pz));
      if(paved)continue;
      let chance=soil?soil.chance:density[kind],fringe=soil?soil.fringe:0;
      const weedy=soil?soil.weedy:0;
      // Where grass meets a path, a lot or a kerb, it does not stop at a ruled line: it creeps over the edge, thinner and shorter the further out.
      if (!soil && !green(kind) && kind !== C.BUILDING && kind !== C.WATER && kind !== C.RAIL && kind !== C.SIDEWALK && kind !== C.PLAZA && d < radius * 0.75) {
        const near = nearGreen(px,pz,.3), reach = kind === C.FOOTPATH || kind === C.SAND ? 0.9 : 0.55;
        if (near) { chance = 0.6; fringe = 0.62; } else if (nearGreen(px,pz,reach)) { chance = 0.22; fringe = 0.4; } }
      if(bed===2){chance=0;fringe=0;}
      const trailEdge=bed===1;
      if(litter && leaves<litter.instanceMatrix.count && trailEdge && d<radius*.77 &&
         !surface.deck.at(px,pz) && r2<(autumn?.85:.39) && !scene?.swept?.has(Math.round(px/2)+','+Math.round(pz/2))){
        const nearTree=patch(px*2.2+15,pz*2.2-21);
        if(nearTree>-.16 && nearGreen(px,pz,1)){
          const a=surface.heightAt(px,pz);
          p.set(px,a+.005,pz);q.setFromAxisAngle(up,r3*6.28);
          const size=(.52+r1*.59)*(1-THREE.MathUtils.smoothstep(d,radius*.56,radius*.77));
          s.setScalar(size);
          litter.setMatrixAt(leaves,m.compose(p,q,s));
          litter.setColorAt(leaves++,pigment(litterPalette[Math.floor(h01(i+54,j-9)*5)]));
        }
      }
      // stones: on footpaths of earth, bare lots and sand; a few at the edge of a lane
      if (pebbles < 2600 && d < radius * 0.6 && (kind === C.FOOTPATH || kind === C.LOT || kind === C.SAND || kind === C.FARM) && h01(i * 3 + 17, j * 5 - 29) < (trailEdge?.57:kind===C.FOOTPATH?.09:.05) && !surface.deck.at(px, pz)) {
        const k = 0.01 + h01(i - 71, j + 9) ** 2 * 0.02,   /* gravel, not rocks: at most 6 cm or so across, half sunk, so that feet and wheels pass over it without looking wrong (it has no collision) */ ry = h01(i + 3, j + 77) * 6.283; q.setFromAxisAngle(up, ry); s.set(k * (1 + r1 * 0.5), k * 0.45, k); p.set(px, surface.heightAt(px, pz) + k * 0.12, pz);
        stones.setMatrixAt(pebbles, m.compose(p, q, s)); stones.setColorAt(pebbles, pigment(stoneTones[Math.floor(h01(i + 41, j - 3) * 4.999)])); pebbles++; }
      if (!fringe && chance && kind === C.SAND) chance = patch(px * 0.5 + 9, pz * 0.5 - 4) > 0.55 ? 0.07 : 0.0015;      // dune grass in loose drifts
      if (kind === C.FOOTPATH && scene?.swept?.has(Math.round(px / 2) + ',' + Math.round(pz / 2))) { chance = 0; fringe = 0; }   // a path that is kept swept (under the shrine gates)
      if (!chance || r3 > chance || surface.deck.at(px, pz) || surface.parkAt?.(px, pz) || surface.bare?.some(b => Math.hypot(b[0] - px, b[1] - pz) < b[2])) continue;   // none in a sandpit or on the worn earth under a swing
      const lawn=kind===C.GRASS || kind===C.PLAY;
      const trimmed=lawn && (surface.parkGarden?.inside(px,pz) || scene?.buildings?.length>20);
      const fade = 1 - Math.max(0, (d - radius * 0.7) / (radius * 0.3)), tall = 0.5 + 0.5 * patch(px * 1.7 + 40, pz * 1.7 - 15), size = (0.3 + r1 * 0.2 + tall * 0.22) * (kind === C.LOT ? 0.34 + weedy * 0.3 : kind === C.PLAY ? 0.7 : 1) * (0.35 + 0.65 * fade) * (fringe || 1);
      const y = surface.heightAt(px, pz) - 0.02;
      if (!trimmed && ears < 5000 && !fringe && (kind === C.GRASS || kind === C.WOOD || kind === C.FARM) && tall > 0.45 && h01(i * 5 + 3, j * 3 - 11) < 0.05 && d < radius * 0.8) { const k = (0.75 + r1 * 0.5) * (0.5 + 0.5 * fade);
        q.setFromAxisAngle(up, r1 * 6.283); s.set(k, k * (0.8 + tall * 0.3), k); p.set(px + 0.07, y, pz - 0.05); stalks.setMatrixAt(ears, m.compose(p, q, s)); stalks.setColorAt(ears, pigment(h01(i + 9, j + 5) < 0.5 ? '#c9c07a' : '#a8b06a')); ears++; }
      q.setFromAxisAngle(up, r2 * 6.283); s.set(size * (1.05 + r1 * 0.5), size * (0.85 + r2 * 0.35), size * (1.05 + r2 * 0.5)); if (kind === C.SAND && !fringe) { s.x *= 0.5; s.z *= 0.5; s.y *= 1.15; } p.set(px, y, pz);
      if(trimmed)s.y*=.35+.22*tall;
      const cutGrass=lawn&&surface.gardenCourt?.turfAt(px,pz);
      if(cutGrass){s.y*=.51;s.x*=.81;s.z*=.81;}
      const compact=shortGrass && (px-ox)**2+(pz-oz)**2>(8.5+4.5*r2)**2;
      const mesh=compact?shortGrass:grass,index=compact?simpleCount++:count-simpleCount;
      mesh.setMatrixAt(index,m.compose(p,q,s));
      mesh.setColorAt(index, pigment((cutGrass && lawnTones[Math.floor(r2*3.999)]) || (!fringe && kind === C.SAND && ['#a7ab72', '#96a065', '#b6b383', '#8c9960'][Math.floor(r2 * 3.999)]) || (!fringe && tint[kind]) || greens[Math.max(0, Math.min(4, Math.floor((patch(px, pz) * 0.5 + 0.5) * 4 + r1 * 1.6 - 0.3)))]));
      count++;
      if (!snow && blooms < 600 && (kind === C.GRASS || kind === C.PLAY) && h01(i + 5, j + 5) < 0.02) {
        p.set(px + 0.1, y + size * (trimmed?.31:.65), pz + 0.08); { const k = 0.55 + r2 * 0.5; s.set(k, k * 0.4, k); }   // a small flat bloom among the blades, not a gem floating over them
        flowers.setMatrixAt(blooms, m.compose(p, q, s)); flowers.setColorAt(blooms, pigment(petals[Math.floor(r1 * 3.999)])); blooms++;
      }
    }
    const refresh=(mesh,n)=>{
      mesh.count=n;
      prefix(mesh.instanceMatrix,n);
      prefix(mesh.instanceColor,n);
    };
    if(litter)refresh(litter,leaves);
    refresh(stalks,ears);
    refresh(grass,count-simpleCount);
    if(shortGrass)refresh(shortGrass,simpleCount);
    refresh(stones,pebbles);
    refresh(flowers,blooms);
  };
  group.userData.update = (focus,eye) => { if (focus && Math.hypot(focus.x - cx, focus.z - cz) > 5) replant(focus.x, focus.z, eye); };
  if (snow) { group.visible = false; group.userData.update = () => {}; }
  return group;
}

// a flock of birds circling in the sky
export function buildBirds(size, { count = 16 } = {}) {
  const pos = [-0.7, 0.05, -0.12, 0, 0, 0.16, 0, 0, -0.14, 0.7, 0.05, -0.12, 0, 0, -0.14, 0, 0, 0.16];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const material = new THREE.MeshBasicMaterial({ color: '#2c3138', side: THREE.DoubleSide, fog: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.uLifeTime = lifeTime;
    shader.vertexShader = 'uniform float uLifeTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y += abs(position.x) * sin(uLifeTime * 8.0 + instanceMatrix[3].x * 0.7) * 0.75;`);
  };
  const mesh = new THREE.InstancedMesh(g, material, count);
  mesh.name = 'Birds'; mesh.frustumCulled = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const reach = Math.min(size * 0.3, 140);
  mesh.userData.update = focus => {
    const t = lifeTime.value;
    for (let i = 0; i < count; i++) {
      const flock = i % 2, a = t * (0.16 + flock * 0.05) * (flock ? -1 : 1) + i * 0.21 + flock * 2.4, r = reach * (0.45 + flock * 0.4) + (i % 5) * 4;
      p.set((focus?.x || 0) * 0.6 + Math.cos(a) * r, 34 + flock * 16 + Math.sin(t * 0.5 + i) * 3 + (i % 3) * 2.5, (focus?.z || 0) * 0.6 + Math.sin(a) * r);
      q.setFromAxisAngle(up, -a + (flock ? Math.PI : 0));
      mesh.setMatrixAt(i, m.compose(p, q, s));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}


// Things carried on the wind: petals in spring, fallen leaves in autumn, fireflies on summer and spring nights. They float only in a box around the camera.
export function buildAir(preset,trees=[]) {
  const c = preset.conditions || {}, night = Boolean(preset.mood.night);
  if (preset.mood.precipitation) return null;
  const kind = night ? (c.season === 'summer' || c.season === 'spring' ? 'firefly' : null) : c.season === 'spring' ? 'petal' : c.season === 'autumn' ? 'leaf' : c.season === 'summer' ? 'seed' : null;
  if (!kind) return null;
  const spec = { petal: { count: 420, colors: ['#ffd9e6', '#ffc2d6', '#fff0f5'], size: 0.16, fall: 0.55, wind: 1.5 }, leaf: { count: 320, colors: ['#e0a03a', '#c9562a', '#e8c532', '#b5532f'], size: 0.2, fall: 0.8, wind: 1.9 },
    seed: { count: 160, colors: ['#ffffff', '#f4f6e8'], size: 0.09, fall: 0.08, wind: 0.9 }, firefly: { count: 150, colors: ['#d8ff7a', '#f2ff9a'], size: 0.2, fall: 0, wind: 0.15 } }[kind];
  const box = kind === 'firefly' ? [46, 5, 46] : [60, 22, 60], count = spec.count;
  const base = new Float32Array(count * 3), phase = new Float32Array(count), positions = new Float32Array(count * 3), colors = new Float32Array(count * 3), tone = new THREE.Color();
  for (let i = 0; i < count; i++) { base[i * 3] = Math.random() * box[0]; base[i * 3 + 1] = Math.random() * box[1]; base[i * 3 + 2] = Math.random() * box[2]; phase[i] = Math.random() * 6.283; tone.set(spec.colors[i % spec.colors.length]); colors.set([tone.r, tone.g, tone.b], i * 3); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3)); geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const ctx = dot.getContext('2d');
  if (kind === 'firefly' || kind === 'seed') { const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32); }
  else { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(16, 16, 13, 7, 0.6, 0, Math.PI * 2); ctx.fill(); }
  const material = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: spec.size, vertexColors: true, transparent: true, opacity: kind === 'firefly' ? 1 : 0.92, depthWrite: false, alphaTest: kind === 'firefly' ? 0 : 0.3, blending: kind === 'firefly' ? THREE.AdditiveBlending : THREE.NormalBlending, fog: kind !== 'firefly' });
  const points = new THREE.Points(geometry, material); points.name = 'Air ' + kind; points.frustumCulled = false;
  // The illustration presets use a camera-centred shower. In a street
  // view confine petals to the windward trees and their downwind area.
  const litter=kind==='petal'||kind==='leaf', sources=new Map();
  const bin=(x,z)=>Math.floor(x/8)*65536+Math.floor(z/8);
  if(litter)for(const tree of trees){
    if(kind==='petal'?tree.kind!=='sakura':!['broadleaf','sakura','ginkgo','maple','willow'].includes(tree.kind))continue;
    for(let i=-1;i<=3;i++)for(let j=-1;j<=2;j++){
      const b=bin(tree.x+8*i,tree.z+8*j);
      sources.set(b,Math.max(sources.get(b)??-Infinity,tree.y+tree.height+1.2));
    }
  }
  const initialColors=colors.slice();
  let natural=false;
  points.userData.setNatural=on=>{
    natural=on;
    points.visible=!on||!litter||sources.size>0;
    material.size=on?({petal:.042,leaf:.103,seed:.036,firefly:.12})[kind]:spec.size;
  };
  const wrap = (v, size) => ((v % size) + size) % size;
  let time = 0;
  points.userData.update = (dt, center, surface) => {
    time += dt;
    if(!points.visible)return;
    let seen=0;
    for (let i = 0; i < count; i++) {
      const p = phase[i], sway = Math.sin(time * (0.9 + (p % 1)) + p);
      const x = center.x - box[0] / 2 + wrap(base[i * 3] + time * spec.wind * (0.7 + (p % 1) * 0.6) + sway * 0.9 - center.x, box[0]);
      const z = center.z - box[2] / 2 + wrap(base[i * 3 + 2] + time * spec.wind * 0.45 + Math.cos(time * 0.8 + p * 1.7) * 0.8 - center.z, box[2]);
      let y;
      if (kind === 'firefly') y = (surface ? surface.heightAt(x, z) : center.y) + 0.4 + (p / 6.283) * 2.2 + Math.sin(time * 0.6 + p * 3.0) * 0.5 + (Math.sin(time * 2.1 + p * 5.0) > 0.2 ? 0 : -40);   // goes dark now and then (blinking)
      else y = center.y - 5 + wrap(base[i * 3 + 1] - time * spec.fall * (0.7 + (p % 1) * 0.7) + sway * 0.25 - center.y, box[1]);
      if(natural){
        if((x-center.x)**2+(y-center.y)**2+(z-center.z)**2<2.25)continue;
        if(litter && y>(sources.get(bin(x,z))??-Infinity))continue;
      }
      for(let channel=0;channel<3;channel++)colors[seen*3+channel]=initialColors[i*3+channel];
      positions[seen*3]=x; positions[seen*3+1]=y; positions[seen*3+2]=z;
      seen++;
    }
    geometry.setDrawRange(0,seen);
    prefix(geometry.attributes.color,seen);
    prefix(geometry.attributes.position,seen);
  };
  return points;
}

// Underfoot effects: dust, splashes, snow spray and grass clippings when running, and a ring on landing. Particles are reused.
export function createPuffs(capacity = 96) {
  const pos = new Float32Array(capacity * 3), vel = new Float32Array(capacity * 3), life = new Float32Array(capacity), span = new Float32Array(capacity), size = new Float32Array(capacity), alpha = new Float32Array(capacity), col = new Float32Array(capacity * 3), grav = new Float32Array(capacity);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1)); geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true,
    vertexShader: 'attribute float aSize; attribute float aAlpha; varying float vA; varying vec3 vC; void main(){ vA = aAlpha; vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * 620.0 / max(0.1, -mv.z); }',
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.25, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC, a); }' });
  const points = new THREE.Points(geometry, material); points.name = 'Puffs'; points.frustumCulled = false;
  let next = 0; const tone = new THREE.Color();
  const KINDS = { dust: { color: '#cdbf9f', rise: 0.9, spread: 0.9, size: 0.55, life: 0.7, gravity: -0.3, alpha: 0.55 }, road: { color: '#b9b7b0', rise: 0.5, spread: 0.6, size: 0.4, life: 0.45, gravity: -0.2, alpha: 0.28 },
    splash: { color: '#e6f4ff', rise: 2.6, spread: 1.6, size: 0.16, life: 0.55, gravity: 9, alpha: 0.9 }, snow: { color: '#ffffff', rise: 1.5, spread: 1.2, size: 0.42, life: 0.8, gravity: 2.2, alpha: 0.9 }, grass: { color: '#7fb35a', rise: 1.8, spread: 1.3, size: 0.12, life: 0.6, gravity: 7, alpha: 0.95 } };
  points.userData.emit = (kind, x, y, z, count = 2, push = [0, 0], boost = 1) => {
    const k = KINDS[kind] || KINDS.dust; tone.set(k.color);
    for (let n = 0; n < count; n++) {
      const i = next; next = (next + 1) % capacity;
      const a = Math.random() * 6.283, s = Math.random() * k.spread * boost;
      pos.set([x + Math.cos(a) * 0.15, y + 0.08, z + Math.sin(a) * 0.15], i * 3);
      vel.set([Math.cos(a) * s - push[0] * 0.25, k.rise * (0.5 + Math.random() * 0.7) * boost, Math.sin(a) * s - push[1] * 0.25], i * 3);
      life[i] = span[i] = k.life * (0.7 + Math.random() * 0.6); size[i] = k.size * (0.7 + Math.random() * 0.6); alpha[i] = k.alpha; grav[i] = k.gravity;
      const shade = 0.9 + Math.random() * 0.2; col.set([tone.r * shade, tone.g * shade, tone.b * shade], i * 3);
    }
  };
  points.userData.update = dt => {
    for (let i = 0; i < capacity; i++) {
      if (life[i] <= 0) { alpha[i] = 0; continue; }
      life[i] -= dt;
      vel[i * 3 + 1] -= grav[i] * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const t = Math.max(0, life[i] / span[i]);
      alpha[i] = Math.min(alpha[i], t * 1.4); if (grav[i] < 1) size[i] += dt * 0.9;                    // smoke spreads as it fades
    }
    for (const name of ['position', 'aSize', 'aAlpha', 'color']) geometry.attributes[name].needsUpdate = true;
  };
  return points;
}


// Morning mist: from dawn through the morning, thin patches of fog over water and low ground.
export function buildMist(surface, preset) {
  const hour = preset.conditions?.paletteHour ?? preset.conditions?.hour ?? 12;
  if (hour < 4.8 || hour > 8.6 || preset.mood.precipitation) return null;
  const spots = [], half = surface.half - 6;
  for (let n = 0; n < 4000 && spots.length < 260; n++) {
    const x = (Math.random() * 2 - 1) * half, z = (Math.random() * 2 - 1) * half, wl = surface.wet.at(x, z) ? surface.waterAt(x, z) : NaN;
    if (!Number.isNaN(wl)) spots.push(x, wl + 0.5 + Math.random() * 1.6, z);
    else if (n % 9 === 0 && surface.classAt(x, z) <= 7 && surface.classAt(x, z) >= 1) spots.push(x, surface.heightAt(x, z) + 0.5 + Math.random(), z);
  }
  if (!spots.length) return null;
  const dot = document.createElement('canvas'); dot.width = dot.height = 64;
  const ctx = dot.getContext('2d'), g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const geometry = new THREE.BufferGeometry(), base = new Float32Array(spots), positions = new Float32Array(spots);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const strength = Math.min(1, (8.6 - hour) / 1.5) * Math.min(1, (hour - 4.8) / 0.6);
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: preset.mood.fog, size: 22, transparent: true, opacity: 0.2 * strength, depthWrite: false, fog: false }));
  points.name = 'Morning mist'; points.frustumCulled = false;
  let time = 0;
  points.userData.update = dt => { time += dt; for (let i = 0; i < positions.length; i += 3) { positions[i] = base[i] + Math.sin(time * 0.12 + i) * 3 + time * 0.25 % 6; positions[i + 2] = base[i + 2] + Math.cos(time * 0.1 + i * 1.3) * 3; } geometry.attributes.position.needsUpdate = true; };
  return points;
}

// Rainbow: after rain in the daytime, in the sky opposite the sun. It is a ring centred on the viewer, so it moves with the camera.
export function buildRainbow(sunDirection) {
  const seg = 96, pos = [], uv = [], index = [], R = 900 * Math.tan(42 * Math.PI / 180);
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; for (const [k, u] of [[0.93, 0], [1.0, 1]]) { pos.push(Math.cos(a) * R * k, Math.sin(a) * R * k, 0); uv.push(u, i / seg); } if (i < seg) { const b = i * 2; index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uFloor: { value: 0 }, arcStrength:{value:.34} },
    vertexShader: 'varying vec2 vUv; varying float vY; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float arcStrength, uFloor; varying vec2 vUv; varying float vY; vec3 hue(float t){ return clamp(abs(mod(t * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); } void main(){ if (vY < uFloor) discard; float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x); float rise = smoothstep(uFloor, uFloor + 120.0, vY); gl_FragColor = vec4(hue(0.78 * (1.0 - vUv.x)) , 1.0) * edge * rise * arcStrength; }' });
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'Rainbow'; mesh.frustumCulled = false; mesh.renderOrder = -500;
  const anti = sunDirection.clone().negate().normalize(), at = new THREE.Vector3();
  mesh.userData.update = eye => { mesh.position.copy(eye).addScaledVector(anti, 900); mesh.lookAt(at.copy(eye)); material.uniforms.uFloor.value = eye.y - 2; };
  return mesh;
}


// Showpieces in the sky: towering summer clouds, layered colour along the horizon at dawn and dusk, stars and the Milky Way at night. All sit far away and move with the camera.
export function buildSkyShow(preset, sunDirection) {
  const c = preset.conditions || {}, mood = preset.mood, hour = c.hour ?? 12, group = new THREE.Group(); group.name = 'Sky show';
  const clear = !mood.precipitation && c.weather !== 'cloudy';
  // towering cloud
  if (clear && !mood.night && (c.season === 'summer' || c.weather === 'after')) {
    // (These were four copies of one picture: a pyramid of seventy equal discs, each a quarter of the sky high. A thunderhead is none of that. It is
    // lopsided — one tower far above its neighbours, shoulders of unequal height; its outline is small cauliflower knobs on large swellings, not circles;
    // it is lit from the sun's side and blue-grey on the other and underneath; its base is flat and dark and lost in the haze of the horizon. Each is now
    // drawn by itself, from its own numbers, smaller, and there are three with a low bank of ordinary cumulus between.)
    const horizon = new THREE.Color(mood.skyHorizon), hz = `${Math.round(horizon.r * 255)},${Math.round(horizon.g * 255)},${Math.round(horizon.b * 255)}`;
    const draw = (seed0, side, low) => { const S = 512, canvas = document.createElement('canvas'); canvas.width = S; canvas.height = S; const ctx = canvas.getContext('2d'), blobs = [];
      let seed = seed0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, base = S * 0.86;
      const towers = low ? Array.from({ length: 7 }, (_, i) => [0.1 + i * 0.135 + (rnd() - 0.5) * 0.06, 0.1 + rnd() * 0.16, 0.07 + rnd() * 0.04]) : [[0.42 + rnd() * 0.16, 0.6 + rnd() * 0.14, 0.15], [0.22 + rnd() * 0.1, 0.3 + rnd() * 0.16, 0.12], [0.7 + rnd() * 0.1, 0.22 + rnd() * 0.2, 0.12], [0.1 + rnd() * 0.06, 0.1 + rnd() * 0.08, 0.08], [0.88 - rnd() * 0.05, 0.08 + rnd() * 0.08, 0.08]];
      for (const [cx, hgt, wid] of towers) { const n = Math.round(14 + hgt * 60); let lean = (rnd() - 0.5) * 0.1;
        for (let i = 0; i < n; i++) { const h = Math.pow(rnd(), 0.8), w = wid * (1 - h * 0.55) * (0.7 + 0.6 * Math.sin(h * 9 + cx * 20) ** 2 * 0.5 + 0.3), r = S * (0.025 + rnd() * 0.05) * (1.1 - h * 0.35);
          blobs.push([S * (cx + lean * h + (rnd() - 0.5) * 2 * w), base - S * hgt * h - r * 0.6, r]); } }
      for (let i = 0, n = blobs.length; i < n; i++) if (rnd() < 0.7) { const [x, y, r] = blobs[i], a = -Math.PI * rnd(); blobs.push([x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, r * (0.28 + rnd() * 0.3)]); }   // the small knobs on the large swellings
      // (Drawn one lit ball at a time it was a heap of popcorn. The masses are first run together into one white body with a soft, knobbed outline;
      // the modelling is then laid over the whole: the body in shade, the sun's side of it brought back to white, and on each swelling only a faint
      // warmth above and a faint blue beneath, so that the forms turn without ever becoming separate balls.)
      const nBig = blobs.length; { const mask = document.createElement('canvas'); mask.width = S; mask.height = S; const mx = mask.getContext('2d'); mx.fillStyle = '#fff'; for (const [x, y, r] of blobs) { mx.beginPath(); mx.arc(x, y, r * 0.92, 0, Math.PI * 2); mx.fill(); }
        ctx.filter = 'blur(2.6px)'; ctx.drawImage(mask, 0, 0); ctx.filter = 'none'; ctx.drawImage(mask, 0, 0);
        ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgb(168,184,210)'; ctx.fillRect(0, 0, S, S);                                              // all in shade
        ctx.filter = 'blur(9px)'; ctx.globalAlpha = 0.95; ctx.drawImage(mask, side * 22, -26); ctx.filter = 'blur(4px)'; ctx.globalAlpha = 0.55; ctx.drawImage(mask, side * 7, -9); ctx.filter = 'none'; ctx.globalAlpha = 1; }   // the sun's side back to white
      for (const [x, y, r] of blobs.filter(q2 => q2[2] > S * 0.035)) { const l = ctx.createRadialGradient(x + side * r * 0.35, y - r * 0.4, 0, x + side * r * 0.35, y - r * 0.4, r * 0.9); l.addColorStop(0, 'rgba(255,253,246,0.2)'); l.addColorStop(1, 'rgba(255,253,246,0)'); ctx.fillStyle = l; ctx.fillRect(x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
        const d = ctx.createRadialGradient(x - side * r * 0.45, y + r * 0.6, 0, x - side * r * 0.45, y + r * 0.6, r * 0.95); d.addColorStop(0, 'rgba(120,140,176,0.16)'); d.addColorStop(1, 'rgba(120,140,176,0)'); ctx.fillStyle = d; ctx.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3); }
      { const g = ctx.createLinearGradient(side > 0 ? 0 : S, 0, side > 0 ? S : 0, 0); g.addColorStop(0, 'rgba(120,140,172,0.42)'); g.addColorStop(0.55, 'rgba(120,140,172,0.08)'); g.addColorStop(1, 'rgba(255,250,240,0.1)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); }
      { const g = ctx.createLinearGradient(0, base - S * 0.3, 0, base); g.addColorStop(0, 'rgba(110,128,160,0)'); g.addColorStop(1, 'rgba(110,128,160,0.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); }
      { const g = ctx.createLinearGradient(0, base - S * 0.2, 0, base + S * 0.02); g.addColorStop(0, `rgba(${hz},0)`); g.addColorStop(1, `rgba(${hz},0.75)`); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); }           // the horizon's haze over its foot
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000'; ctx.fillRect(0, base, S, S - base);                                                                                       // the flat base
      { const g = ctx.createLinearGradient(0, base - S * 0.1, 0, base); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.85)'); ctx.fillStyle = g; ctx.fillRect(0, base - S * 0.1, S, S * 0.1); }
      ctx.globalCompositeOperation = 'source-over';
      const soft = document.createElement('canvas'); soft.width = S; soft.height = S; const sx = soft.getContext('2d'); sx.filter = 'blur(1.6px)'; sx.drawImage(canvas, 0, 0); sx.filter = 'none';   // edges that are vapour, not paper
      const map = new THREE.CanvasTexture(soft); map.colorSpace = THREE.SRGBColorSpace; return map; };
    const tint = new THREE.Color(mood.sunColor).lerp(new THREE.Color('#ffffff'), 0.6), sunA = Math.atan2(sunDirection?.[2] ?? 0.4, sunDirection?.[0] ?? 0.5), big = (seedHash => seedHash)(c.weather === 'after' ? 1 : 0);
    for (const [angle, w, h, lift, seedN, low] of [[0.7, 560, 560, -40, 23, false], [2.5, 400, 400, -30, 71, false], [4.4, 640, 640, -50, 139, false], [1.6, 900, 360, -90, 211, true], [3.4, 800, 320, -85, 307, true], [5.5, 860, 340, -88, 401, true]]) {
      const side = Math.sin(sunA - angle) > 0 ? 1 : -1, cloud = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: draw(seedN + big * 1000, side, low), color: tint, transparent: true, opacity: low ? 0.8 : 0.94, depthWrite: false, fog: false }));
      cloud.userData.at = [Math.cos(angle) * 1650, h * 0.36 + lift, Math.sin(angle) * 1650]; cloud.renderOrder = -900 - (low ? 1 : 0); cloud.frustumCulled = false; group.add(cloud);
    }
  }
  // layers of colour along the horizon at dawn and dusk (deeper towards the sun)
  const low = c.solar ? 1-THREE.MathUtils.smoothstep(c.solar.altitude,3,12) : Math.min(1, Math.max(0, (0.5 - sunDirection.y) / 0.35));
  if (clear && !mood.night && low > 0.05) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1800, 1800, 900, 48, 1, true), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uSun: { value: new THREE.Vector2(sunDirection.x, sunDirection.z).normalize() }, uWarm: { value: new THREE.Color(mood.sunColor) }, uCool: { value: new THREE.Color('#b05a8c') }, uStrength: { value: low } },
      vertexShader: 'varying vec2 vUv; varying vec2 vDir; void main(){ vUv = uv; vDir = normalize(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec2 uSun; uniform vec3 uWarm, uCool; uniform float uStrength; varying vec2 vUv; varying vec2 vDir; void main(){ float toward = dot(normalize(vDir), uSun) * 0.5 + 0.5; float h = vUv.y; float glow = smoothstep(0.5, 0.0, abs(h - 0.52)) ; float layer = smoothstep(0.75, 0.5, h) * smoothstep(0.42, 0.5, h); vec3 col = mix(uCool, uWarm, smoothstep(0.2, 0.9, toward)) * (0.25 + 0.75 * toward); gl_FragColor = vec4(col * (layer * 0.55 + glow * 0.15) * uStrength, 1.0); }' }));
    band.userData.at = [0, 60, 0]; band.userData.fixed = true; band.renderOrder = -950; band.frustumCulled = false; group.add(band);
  }
  // stars and the Milky Way
  if (mood.night && clear) {
    const count = 3600, pos = new Float32Array(count * 3), col = new Float32Array(count * 3), axis = new THREE.Vector3(0.35, 0.5, 0.79).normalize(), v = new THREE.Vector3(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    let seed = 99; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      const milky = i < count * 0.62;
      if (milky) { const a = rnd() * Math.PI * 2, off = (rnd() + rnd() + rnd() - 1.5) * 0.22; v.set(Math.cos(a), off, Math.sin(a)).normalize().applyQuaternion(q); }     // gathered around the band
      else { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u); v.set(Math.cos(a) * r, u, Math.sin(a) * r); }
      if (v.y < 0.03) v.y = -v.y + 0.03;
      v.normalize().multiplyScalar(1900); pos.set([v.x, v.y, v.z], i * 3);
      const b = milky ? 0.25 + rnd() * 0.45 : 0.5 + rnd() * 0.5, warm = rnd(); col.set([b * (0.85 + warm * 0.15), b * 0.9, b * (1.0 - warm * 0.2)], i * 3);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const stars = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    stars.userData.at = [0, 0, 0]; stars.userData.fixed = true; stars.renderOrder = -940; stars.frustumCulled = false; group.add(stars);
  }
  if (!group.children.length) return null;
  group.userData.update = eye => { for (const o of group.children) { const [x, y, z] = o.userData.at; o.position.set(eye.x + x, o.userData.fixed ? eye.y * 0 + y : y, eye.z + z); if (!o.userData.fixed) o.lookAt(eye.x, o.position.y, eye.z); } };
  return group;
}
