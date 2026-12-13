import { stationSquare, clearWalks } from './station-square.js';
import {edgePavement} from './style/edge-pavement.js';
import {edgeWalk} from './edge-walk.js';
import {fringePlan} from './style/fringe.js';
import {buildingInfo,findCourts,layCourts} from './tower-court.js';
import { wallVisibility } from './style/wall-visibility.js';
import {skyAccess} from './style/sky-access.js';
import {attachSkyAccess,attachStreetBounce} from './style/surfaces.js';
import {neighbourhood,distantDistrict,fringeGround} from './style/district.js';
// Assembles the whole 3D town from a scene spec and a preset.
import * as THREE from 'three';
import { findJunctions } from './junctions.js';
import { exportSim as exportSimData } from './sim-export.js';
import { buildRoadGraph } from './road-graph.js';
import { buildInterventions } from './interventions.js';
import { buildSurface, C } from './surface.js';
import { groundPainter, buildGround, buildWater, buildBridges, buildKerbs, buildDeckGuards } from './ground.js';
import { buildRails } from './rails.js';
import { backdropTexture } from './textures.js';
import { claimBridges } from './landmarks.js';
import { buildBuildings } from './buildings.js';
import { buildTrees, buildProps, buildLotEdges, buildShore } from './scatter.js';
import { skyTexture } from './textures.js';
import { streetLight, groundContact } from './style/street-light.js';
import { buildPrecipitation, buildGlows, buildSpills, timeAt } from './atmosphere.js';
import { lifeTime, buildNearGrass, buildBirds, buildAir, buildMist, buildRainbow, buildSkyShow } from './life.js';

export function buildWorld(scene, preset, options = {}) {
  const t0 = performance.now();
  const info=buildingInfo(scene),plan=findCourts(scene,info);
  // The fan of steel members is overhead. Only the hall and actual pads
  // flatten terrain and block pedestrians at street level.
  const site=plan.overhead.size?{...scene,buildings:scene.buildings.filter(b=>!plan.overhead.has(b))}:scene;
  const surface = buildSurface(site, preset);
  layCourts(scene,surface,plan);
  const city = new THREE.Group();
  city.name = 'City';
  city.userData = { location: scene.name, units: 'metres', size: scene.size, center: scene.center, preset: preset.name,
    attribution: (scene.credits || []).map(c => `${c.text} ${c.link || ''}`.trim()).join(' / '), generator: 'HakoniwaCity', proceduralDetails: true };
  // Reserve parking and station space before choosing entrances. Paint
  // the terrain once the exact door positions and occupancies are known.
  const paint=groundPainter(scene,preset,surface);
  const water = buildWater(scene, preset, surface);
  claimBridges(scene, surface);                                          // bridges that a landmark builds itself
  const bridges = buildBridges(scene, preset, surface);
  const buildings = buildBuildings(scene, preset, surface, info);
  if(preset.architecturalDetail && surface.transit?.bays.length>=3)surface.stationSquare=stationSquare(scene,surface);
  const ground=buildGround(scene,preset,surface,options,paint);
  const trees = buildTrees(scene, preset, surface, buildings.planters, buildings.lots);
  const props = buildProps(scene, preset, surface, buildings);
  const lotEdges = buildLotEdges(scene, preset, surface, buildings.lots);
  const railway = buildRails(scene, preset, surface);
  const deckGuards = buildDeckGuards(preset, surface);                  // (after the railway: its platforms and stairs are decks too)
  city.add(...[ground, bridges, railway, deckGuards, buildKerbs(scene, preset, surface), buildings.group, trees, props, lotEdges, buildShore(scene, preset, surface)].filter(Boolean));   // a town with no water has no shore, one with no railway no trains
  if (water) city.add(water);

  // sky and light (not part of the GLB export)
  let walkSurface=null,paintEdge=null;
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
  // the rest and lost in the fog with distance: enough for the town to lie in a landscape. Only mapped road extensions are walkable. Excluded from simulation exports. mood.apron: false leaves it out.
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
    if (mood.beyond !== false) land.copy(new THREE.Color('#6f6e6a').lerp(new THREE.Color(mood.fog), 0.3));                    // (under the roofs that carry on, the ground is street and yard, not open sand)
    const rings = [0, 25, 80, 220, 420, 700, scene.size * 3.2], fade = [1, 1, 0.92, 0.62, 0.25, 0, 0], pos = [], col = [], idx = [], ease = t => { t = Math.min(1, t); return t * t * (3 - 2 * t); };
    rings.forEach((d, r) => rim.forEach((p, i) => { const w = !Number.isNaN(wl[i]), k = (half + (w && !d ? -0.5 : d)) / half,   /* (under the sea's own edge the apron starts half a metre inside, or the bare bed shows as a pale strip where the water's mesh stops) */ y = w ? wl[i] - 0.06 : base + (hs[i] - 0.06 - base) * (1 - ease(d / 220)); pos.push(p[0] * k, y, p[1] * k); const c = w ? sea : land; col.push(c.r, c.g, c.b, w ? 1 : fade[r]); }));   /* (the sea does not thin out: it runs on to its own horizon) */
    // (two meshes: the sea is solid and writes depth like any ground, so the finishing passes treat it as ground; the land thins out, so it is drawn as glass)
    const m = rim.length, seaIdx = [], wetAt = i => !Number.isNaN(wl[i % m]); for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < m; i++) { const a = r * m + i, b = r * m + (i + 1) % m, c = a + m, e = b + m; (wetAt(i) && wetAt(i + 1) ? seaIdx : idx).push(a, b, c, b, e, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
    const apron = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); apron.name = 'Land beyond'; apron.frustumCulled = false; apron.renderOrder = -4; environment.add(apron);
    // The town beyond. Seen from the air (a camera coming down from a height) the square of the map used to lie on bare ground. Where the map's own edge is
    // built up, roofs carry on past it: plain houses in blocks with streets between, thinning out and paling into the haze by 600 m. A stand-in, not map
    // data (it says only "the town goes on"): nothing stands where the edge is water, wood or field. Only mapped road extensions are walkable. Excluded from simulation exports. mood.beyond: false leaves it out.
    if (mood.beyond !== false) {
      const rnd = (i, j, k) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
      const BUILT = new Set([0, 4, 12, 14, 15, 16, 17, 30]), cellSize = 10.5, reach = 640, N = Math.ceil((half + reach) / cellSize), haze = new THREE.Color(mood.fog).lerp(land, 0.5);
      const wallTones = ['#d9d2c2', '#cfc7b4', '#e3ddd0', '#b9b2a4', '#c9b79c', '#a8a39a', '#8c8377', '#e8e2d2'], roofTones = ['#5a5d62', '#6b6e73', '#4b4d52', '#7a7d80', '#75605a', '#876556', '#5f6d62', '#4c5868', '#77706a'];
      // The railway does not stop at the edge of the map either: each track that reaches the edge runs on straight, on its ballast (or on its viaduct), into the haze.
      const railRuns = [];
      { const rp = [], rc = [], hz = new THREE.Color(), quad = (a, b, c2, d2, col, pale) => { for (const q of [a, b, c2, a, c2, d2]) { rp.push(q[0], q[1], q[2]); hz.set(col).lerp(haze, pale); rc.push(hz.r, hz.g, hz.b); } };
        const ends = [];
        for (const [list, elevated] of [[scene.roads.filter(r => r.kind === 'rail'), false], [scene.viaducts || [], true]]) for (const road of list) { const P = road.points, n = P.length; if (n < 3) continue;
          for (const [e, b] of [[P[n - 1], P[Math.max(0, n - 6)]], [P[0], P[Math.min(n - 1, 5)]]]) { const len = Math.hypot(e[0] - b[0], e[1] - b[1]); if (len < 1 || Math.max(Math.abs(e[0]), Math.abs(e[1])) < half - 6) continue; ends.push({ x: e[0], z: e[1], dx: (e[0] - b[0]) / len, dz: (e[1] - b[1]) / len, elevated }); } }
        for (const r of ends) { const y0 = surface.heightAt(inside(r.x), inside(r.z)), HIGH = preset.rails?.viaductHeight || 6.4, L = reach, steps = 16, px = -r.dz, pz = r.dx; railRuns.push(r);
          const at = (t, o, up2) => { const x = r.x + r.dx * t + px * o, z = r.z + r.dz * t + pz * o, y = r.elevated ? y0 + HIGH : base + (y0 - base) * (1 - ease(t / 220)); return [x, y + up2, z]; };
          for (let k = 0; k < steps; k++) { const t0 = L * k / steps, t1 = L * (k + 1) / steps, pale = ease((t0 + t1) / 2 / L) * 0.9;
            if (r.elevated) { quad(at(t0, -2.3, -0.1), at(t1, -2.3, -0.1), at(t1, 2.3, -0.1), at(t0, 2.3, -0.1), '#b9b6ad', pale); for (const o of [-2.3, 2.3]) quad(at(t0, o, -0.9), at(t1, o, -0.9), at(t1, o, 0.75), at(t0, o, 0.75), '#a9a69d', pale);
              for (let t = t0 + 10; t < t1; t += 20) { const top = at(t, 0, -0.9), foot = base - 1; for (const [o, q] of [[-0.9, px], [0.9, px]]) quad([top[0] + px * o - r.dx * 0.9, top[1], top[2] + pz * o - r.dz * 0.9], [top[0] + px * o + r.dx * 0.9, top[1], top[2] + pz * o + r.dz * 0.9], [top[0] + px * o + r.dx * 0.9, foot, top[2] + pz * o + r.dz * 0.9], [top[0] + px * o - r.dx * 0.9, foot, top[2] + pz * o - r.dz * 0.9], '#9c998f', pale);
                for (const o of [-0.9, 0.9]) quad([top[0] - px * 0.9 + r.dx * o, top[1], top[2] - pz * 0.9 + r.dz * o], [top[0] + px * 0.9 + r.dx * o, top[1], top[2] + pz * 0.9 + r.dz * o], [top[0] + px * 0.9 + r.dx * o, foot, top[2] + pz * 0.9 + r.dz * o], [top[0] - px * 0.9 + r.dx * o, foot, top[2] - pz * 0.9 + r.dz * o], '#8f8c83', pale); } }
            quad(at(t0, -1.7, 0.05), at(t1, -1.7, 0.05), at(t1, 1.7, 0.05), at(t0, 1.7, 0.05), '#8d867a', pale);                                             // ballast
            for (const o of [-0.54, 0.54]) quad(at(t0, o - 0.05, 0.2), at(t1, o - 0.05, 0.2), at(t1, o + 0.05, 0.2), at(t0, o + 0.05, 0.2), '#4a4642', pale); } }   // the two rails
        if (rp.length) { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); g2.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3)); g2.computeVertexNormals();
          const run = new THREE.Mesh(g2, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); run.name = 'Railway beyond'; run.frustumCulled = false; environment.add(run); } }
      const items = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      const district=preset.architecturalDetail?neighbourhood(scene):null;
      const urbanEdge=district && scene.buildings.length>scene.size*scene.size*.00052;
      const canopy=[];
      const edge=district?fringePlan(scene.fringe,half):null;
      if(edge){
        for(const [x,z,w,dp,rot,height] of edge.blocks){
          const m=Math.max(Math.abs(x),Math.abs(z)),k=half/m,d=m-half;
          const u=inside(x*k),v=inside(z*k),r=rnd(Math.round(x),Math.round(z),7);
          const y=base+(surface.heightAt(u,v)-base)*(1-ease(d/220));
          const floors=1+Math.floor(r*1.5+district(u,v)*3+Math.min(3,w*dp/360));
          const h=height||3.15*floors;
          items.push({mapped:true,x,y,z,w,dp,rot,h,tall:h>=12,setback:d,pale:ease(d/reach)*.72,tone:Math.floor(r*64)});
        }
        environment.userData.fringeCount=edge.blocks.length;
        fringeGround(apron,edge,scene.size);
      }
      for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
        if (((i % 9) + 9) % 9 === 0 || ((j % 6) + 6) % 6 === 0) continue;                                   // the streets between the blocks
        const x = (i + 0.5 + (rnd(i, j, 2) - 0.5) * 0.25) * cellSize, z = (j + 0.5 + (rnd(i, j, 3) - 0.5) * 0.25) * cellSize, m = Math.max(Math.abs(x), Math.abs(z)), d = m - half;
        if(d<4 || d>reach || edge?.covers(x,z))continue;
        const density=district?district(x*half/m,z*half/m):0;
        const loss=district ? .048+.67*ease(Math.max(0,d-340)/300):.07+.85*ease(Math.max(0,d-260)/380);
        if(rnd(i,j,1)<loss)continue;
        if (railRuns.some(r => { const t = (x - r.x) * r.dx + (z - r.z) * r.dz; return t > -8 && Math.abs((x - r.x) * -r.dz + (z - r.z) * r.dx) < 8.5; })) continue;   // (clear of the tracks)
        const k = half / m, at = f => surface.classAt(inside(x * k * f), inside(z * k * f));
        // Sample a strip, not just a radial line. A single gap between lots
        // otherwise carves a large empty wedge in the distant neighbourhood.
        if (!BUILT.has(at(.985)) || !BUILT.has(at(.93))) {
          if(!preset.architecturalDetail || surface.wet.at(inside(x*k),inside(z*k)))continue;
          const ux=-z/m,uz=x/m;
          let developed=0;
          for(const t of [-22,-11,0,11,22]) for(const f of [.97,.9]){
            if(BUILT.has(surface.classAt(inside(x*k*f+ux*t),inside(z*k*f+uz*t))))developed++;
          }
          if(developed<6){
            // Do not project a small city park to the horizon. Keep the
            // mapped edge open and return to blocks beyond a belt of trees.
            const protectedLand=[C.SAND,C.FARM,C.WATER];
            if(!urbanEdge || [at(1),at(.985),at(.93)].some(v=>protectedLand.includes(v)))continue;
            const greenDepth=([at(.985),at(.93)].includes(C.WOOD)?155:65)+50*rnd(Math.floor(i/6),Math.floor(j/6),16);
            if(d<greenDepth){
              const y=base+(surface.heightAt(inside(x*k),inside(z*k))-base)*(1-ease(d/220));
              if(d>8 && rnd(i,j,18)>.14){
                const r=4+rnd(i,j,19)*3;
                canopy.push({x,y:y+r*.6,z,sx:r,sy:r*.83,sz:r*.95,color:['#536848','#697c50','#425f45','#607250'][Math.floor(rnd(i,j,21)*4)]});
              }
              continue;
            }
          }
        }                                         // only where the map's own edge is town
        const y = base + (surface.heightAt(inside(x * k), inside(z * k)) - 0.06 - base) * (1 - ease(d / 220)), tall = d > 300 && rnd(i, j, 4) < 0.04;   // (nothing tall and plain close to the town, where it would stand over the real roofs)
        if(district){
          const cluster=rnd(Math.floor(i/5),Math.floor(j/4),17);
          const mix=density*(.48+cluster*.86);
          const rise=d>90 && rnd(i,j,13)<.012+mix*.058 && cluster>.48;
          const floors=rise?5+Math.floor(rnd(i,j,14)*(4+mix*8)):
            1+Math.floor(rnd(i,j,7)*1.36+mix*4.1+rnd(i,j,15)*.78);
          items.push({i,j,x,y,z,w:7.1+rnd(i,j,5)*2.05,dp:7.2+rnd(i,j,6)*1.96,
            h:floors*3.15+rnd(i,j,8)*.65,tall:floors>=4,turn:rnd(i,j,9)<.5,
            setback:d,pale:ease(d/reach)*.72,tone:Math.floor(rnd(i,j,10)*64)});
          continue;
        }
        items.push({ x, y, z, w: tall ? 9 + rnd(i, j, 5) * 5 : 6.4 + rnd(i, j, 5) * 3.4, dp: tall ? 9 + rnd(i, j, 6) * 4 : 6.4 + rnd(i, j, 6) * 3.2, h: tall ? 11 + rnd(i, j, 7) * 16 : (rnd(i, j, 7) < 0.3 ? 3.1 : 5.9) + rnd(i, j, 8) * 0.9, tall, turn: rnd(i, j, 9) < 0.5, pale: ease(d / reach) * 0.9, tone: Math.floor(rnd(i, j, 10) * 64) });
      }
      if(canopy.length){
        const trees=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshLambertMaterial(),canopy.length);
        trees.name='Park beyond';
        canopy.forEach((t,k)=>{
          trees.setMatrixAt(k,M.makeScale(t.sx,t.sy,t.sz).setPosition(t.x,t.y,t.z));
          trees.setColorAt(k,new THREE.Color(t.color));
        });
        environment.add(trees);
      }
      if (items.length) {
        const v = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [0, 1, -0.5], [0, 1, 0.5]], tri = [[0, 3, 5], [0, 5, 4], [1, 4, 5], [1, 5, 2], [0, 4, 1], [3, 2, 5]];
        const roof = new THREE.BufferGeometry(); roof.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat().flatMap(n => v[n]), 3)); roof.computeVertexNormals();
        if(district) {
          distantDistrict(environment,items,roof,haze,wallTones,roofTones,mood.night);
          walkSurface=edgeWalk(surface,edge,pos,idx,wetAt,m,items);
          if(walkSurface)paintEdge=edgePavement(environment,apron,edge,scene.size);
        }
        else {
        const body = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
        const mat = () => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), bodies = new THREE.InstancedMesh(body, mat(), items.length), roofs = new THREE.InstancedMesh(roof, mat(), items.length), c = new THREE.Color();
        items.forEach((it, n) => { Q.setFromAxisAngle(up, it.turn ? Math.PI / 2 : 0);
          bodies.setMatrixAt(n, M.compose(new THREE.Vector3(it.x, it.y - 0.5, it.z), Q, new THREE.Vector3(it.w, it.h + 0.5, it.dp))); bodies.setColorAt(n, c.set(it.tall ? ['#d5d6d2', '#b9bdc0', '#c9c2b4'][it.tone % 3] : wallTones[it.tone % 8]).lerp(haze, it.pale));
          roofs.setMatrixAt(n, M.compose(new THREE.Vector3(it.x, it.y + it.h, it.z), Q, new THREE.Vector3(it.w * 1.1, it.tall || (preset.architecturalDetail && it.tone%3===0) ? 0.26 : it.w * 0.21, it.dp * 1.08))); roofs.setColorAt(n, c.set(it.tall ? '#8f9294' : roofTones[(it.tone >>> 3) % 9]).lerp(haze, it.pale)); });
        for (const mesh of [bodies, roofs]) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; environment.add(mesh); }
        bodies.name = 'Town beyond'; roofs.name = 'Town beyond roofs';
        }
      }
    }
    // The sea beyond is the town's own sea carried on: the same water (its material, so the same colour, glints and reflection at every hour) over
    // a bed of sand at the depth it has in the town. A plain blue sheet never matched it: lighter from one side, darker from the other.
    if (seaIdx.length && water?.material) { const bedPos = pos.slice(), top = pos.slice(), uv = [], flow = []; for (let k = 0; k < pos.length; k += 3) { bedPos[k + 1] -= 1.8; top[k + 1] += 0.06; uv.push(pos[k] / 9, pos[k + 2] / 9); flow.push(0, 0); }
      const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(bedPos, 3)); gb.setIndex(seaIdx); gb.computeVertexNormals();
      const bed = new THREE.Mesh(gb, new THREE.MeshLambertMaterial({ color: G.sand || G.lot, side: THREE.DoubleSide })); bed.name = 'Sea bed beyond'; bed.frustumCulled = false; environment.add(bed);
      const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); gs.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gs.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2)); gs.setIndex(seaIdx); gs.computeVertexNormals();
      const seaMesh = new THREE.Mesh(gs, water.material); seaMesh.name = 'Sea beyond'; seaMesh.frustumCulled = false; seaMesh.renderOrder = 1; seaMesh.receiveShadow = false; environment.add(seaMesh); water.userData.seaBeyond=seaMesh.uuid; }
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
  const access=preset.architecturalDetail && !mood.night ? skyAccess(site,surface,direction) : null;
  if(access)attachSkyAccess(city,access);
  const panes=buildings.glazing?.uniforms;
  if(access&&panes){
    panes.uSurvey.value=access.survey;
    panes.uSurveyInfo.value.copy(access.params);
  }
  const fog = new THREE.FogExp2(mood.fog, mood.fogDensity);

  // at night, light the windows and signs and let street lamps glow
  const dusk = !mood.night && (preset.conditions?.time === 'evening' || Boolean(mood.precipitation));   // at dusk and in rain or snow, lights come on more modestly
  let lightField=null;
  if (mood.night || dusk) {
    const k = mood.night ? 1 : preset.architecturalDetail ? .76 : .5;
    city.traverse(o => { for (const m of [o.material].flat()) {
      if(m?.name==='alcove' || m?.name?.startsWith('litwood|')){
        m.emissiveIntensity=(m.name==='alcove' ? .72 : .51)*(mood.night?.86:1.04);
        continue;
      }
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
    const heads=props.userData.lampHeads || [];
    if(preset.architecturalDetail) lightField=streetLight(ground,buildings.lots,heads,scene.size,mood.night,surface);
    if(lightField)attachStreetBounce(city,lightField,surface);
    const glows = mood.night || lightField ? buildGlows(heads,!!lightField) : null;
    if (glows) environment.add(glows);
    const spills = !lightField && buildSpills(buildings.lots, surface, mood.night ? 1 : 0.45);
    if (spills) environment.add(spills);
  }
  const nearLife = options.life === false ? null : buildNearGrass(surface, preset, { scene });
  const birds = options.life === false || mood.night || mood.precipitation ? null : buildBirds(scene.size);
  if (nearLife) environment.add(nearLife);
  if (birds) environment.add(birds);
  const air = options.life === false ? null : buildAir(preset,surface.treeList);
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
    if(panes)panes.uSurveyWeight.value=access?.enabled&&detailReach===1 ? access.strength.value*(dusk?.35:1) : 0;
    paintEdge?.(focus);
    cull(eye || focus);
    lifeTime.value += dt;
    railway.userData.update?.(dt);
    props.userData.update?.(dt);                                               // traffic signals
    // The original high-resolution textures stop at the square. Keep them
    // ready for the return trip instead of repainting empty land beyond it.
    if(walkSurface&&focus&&Math.max(Math.abs(focus.x),Math.abs(focus.z))>surface.half){
      const clamp=v=>Math.min(surface.half,Math.max(-surface.half,v));
      ground.userData.update?.({x:clamp(focus.x),z:clamp(focus.z)},dt);
    }else ground.userData.update?.(focus,dt);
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
      // At street level a 2048 px map covering the whole district loses
      // the fine shadow of the kerb. Keep the camera-dependent expansion
      // for flight, and the full extent for captures and locked quality.
      const nearReach=detailReach<1 && preset.architecturalDetail ? Math.min(range,90) : range;
      const far = eye ? Math.hypot(eye.x - focus.x, eye.y - focus.y, eye.z - focus.z) : 0, reach = Math.min(options.shadowMax || 360, Math.max(nearReach, 70 + far * 1.25));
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
  // (clear means clear: at the field's usual 0.56 half the sky has some cloud and a patch drifting over could fill two thirds of the view — it read as overcast. At 0.49 a quarter has some, and the worst patch leaves most of the blue.)
  // Density is a proxy for sky glow when no light-pollution map is available.
  // Large urban blocks and parkland around a landmark can have very few
  // footprints despite a dense skyline. Account for occupied floors too.
  const urbanMass=scene.buildings.reduce((sum,b)=>sum+Math.min(6,Math.max(1,(b.height||6)/7)),0);
  const urban = THREE.MathUtils.smoothstep(urbanMass*1e6/(scene.size*scene.size), 260, 1580);
  const skyTint = { top: mood.skyTop, horizon: mood.skyHorizon, ground: mood.fog, cloud: mood.cloudColor, cover: c.weather === 'cloudy' ? 0.8 : c.weather === 'after' ? 0.53 : 0.49, high: c.weather === 'cloudy' || c.weather === 'after' ? undefined : 0.24, sunPower: c.time === 'morning' || c.time === 'evening' ? 0.9 : undefined };
  // Move the time of day only (sun direction, light colour, fog). Window lights and the sky are rebuilt on a rebuild
  const previewTime = hour => {
    const T = timeAt(hour, preset.baseMood || mood), k = preset.conditions || {};
    if (railway) railway.userData.hour = hour;                                   // the railway keeps its own hours (no trains in the small hours)
    direction.set(...T.sunDirection).normalize(); lightRight.crossVectors(new THREE.Vector3(0, 1, 0), direction).normalize(); lightUp.crossVectors(direction, lightRight).normalize();
    if(access)access.strength.value=T.night?0:THREE.MathUtils.smoothstep(access.sun.dot(direction),.89,1);
    sun.color.set(T.sunColor); sun.intensity = T.sunIntensity * (k.sunFactor ?? 1) * (sun.userData.scale ?? 1);
    hemi.color.set(T.ambientSky); if (hemi.userData.skyMix) hemi.color.lerp(new THREE.Color(hemi.userData.skyMix[0]), hemi.userData.skyMix[1]); hemi.groundColor.set(hemi.userData.bounce || T.ambientGround); hemi.intensity = T.ambientIntensity * (k.ambientFactor ?? 1) * (hemi.userData.scale ?? 1);
    fog.color.set(T.fog); backdrop?.material.color.set(T.skyHorizon);
    return T.exposure;
  };
  // Run lighter, for slower computers: small details are drawn only close by, and the shadow map is a quarter of the size.
  const setLight = (on, budget = Infinity) => { detailReach = on ? 0.6 : 1; const size = Math.min(options.shadowSize || 4096, on ? 2048 : budget); if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; } };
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
  const urbanNight = real => {
    if(access)access.enabled=real;
    skyTint.natural = real;
    // The sky shader lights the scene and is reflected in the road.
    // Avoid a second, camera-facing bank of painted cumulus in this mode.
    if(skyShow)for(const item of skyShow.children)if(!item.userData.fixed)item.visible=!real;
    if(rainbow)rainbow.material.uniforms.arcStrength.value=real?.115:.34;
    if(precipitation)precipitation.userData.natural=real;
    skyTint.urban = real && mood.night ? urban : 0;
    air?.userData.setNatural(real);
    if(air && mood.night) air.visible=skyTint.urban < .6;
    if(skyShow && mood.night) for(const item of skyShow.children){
      if(item.isPoints && item.userData.fixed) item.material.opacity=.95*(1-.997*skyTint.urban);
    }
  };
  if(surface.stationSquare){
    clearWalks(surface.stationSquare,surface);
    surface.plazaStats.walks=surface.stationSquare.walks.length;
    ground.finishStation();
  }
  if(preset.architecturalDetail)groundContact(ground);
  const visibility=preset.architecturalDetail?wallVisibility(city,THREE):null;
  return { walkSurface, visibility, urbanNight, skyAccess:access, lightField, glazing:buildings.glazing, previewTime, setLight, pedestrianCrossings, levelCrossings, solids, signals, setSignalClock, setTrainClock, setTrainSchedule, setClock, exportSim, interventions: changes.api, setOsm(osm) { scene.osm = osm || null; roadGraph = null; }, setBackdrop(on) { backdropOn = on; }, scene, preset, surface, city, environment, water, ground, fog, fogDensity: mood.fogDensity, look, skyTint, sunDirection: direction, sun, hemi, paintedSky: sky, exposure: mood.exposure ?? 1, update, stats };
}

export function disposeWorld(world) {
  // These belong to the outgoing town but aren't material texture slots.
  // Reflection targets, in contrast, belong to the player and are reused.
  world.sun?.shadow?.dispose();
  for (const level of world.ground?.userData.levels ?? []) level.texture.dispose();
  world.water?.userData.reflection?.uWetMask.value.dispose();
  world.skyAccess?.map.dispose();
  world.skyAccess?.survey.dispose();
  world.lightField?.dispose();
  for (const root of [world.city, world.environment]) root.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    o.geometry?.dispose();
    o.customDepthMaterial?.dispose();
    for (const m of [o.material].flat()) if (m) { m.map?.userData?.lit?.dispose(); m.userData?.detail?.dispose(); for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
  });
}
