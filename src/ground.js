import {paintEntry} from './landmarks/entry-paving.js';
import {kerbBeds} from './style/kerb-beds.js';
import {openBlocks} from "./style/open-block.js";
import {pavementHints,finishes} from './taito-paving.js';
import {shadeApproaches} from './landmarks/precinct-ground.js';
import {trailBed} from './style/trail-bed.js';
import { pathFinish } from './park-garden.js';
import { waterView } from './style/water-view.js';
import { parkContext } from './park-context.js';
import { mapSites } from './mapped-sites.js';
import { mappedCrossings } from './mapped-crossings.js';
import { restAreas, paintStation } from './station-square.js';
import { busBays } from './bus-bays.js';
import { shorePainter } from './style/shore-paint.js';
import { groundUpdates } from './ground-update.js';
import {approachPainter} from './approach.js';
import {paintCourt} from './tower-court.js';
import {trench,ironCover} from './road-wear.js';
// Builds the ground, the water surface and the bridges.
// Roads and lawns are not 3D slabs; they are drawn with Canvas 2D onto a large texture laid over the terrain.
// That way junction seams and overlapping surfaces never flicker, and any road network holds together.
import { scannedSurface } from './style/surfaces.js';
import * as THREE from 'three';
import { pointInPolygon, fillPolygon, Grid, distanceField, strokeLine, walkPolyline, polylineLength, distToPolyline } from './geo.js';
import { Batch, FineBatch } from './mesh.js';
import { rng } from './geo.js';
import { C } from './surface.js';
import { lifeTime } from './life.js';
import { lotRnd, mixHex, lotBlobs, urbanField } from './lot.js';
import { groundPattern, toTexture, waterTexture, rippleNormal } from './textures.js';
import { findJunctions } from './junctions.js';
const addAll = (group, list) => { if (list.length) group.add(...list); };   // adding an empty list of meshes is not an error

function offsetLine(points, d) {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    return [p[0] - dz / len * d, p[1] + dx / len * d];
  });
}

// Returns a function that paints the ground of the whole area onto a canvas (called once per tile).
export function groundPainter(scene, preset, surface) {
  const drawApproach=approachPainter();
  const attractions=surface.parkContext=parkContext(scene.osm,scene.parkPolygons,scene.pois);
  // The ring around the building and the older connectors to a road
  // can also be hardscape. Index once, even if several tiles draw them.
  const hard=preset.architecturalDetail?new Grid(scene.size,Math.max(.36,scene.size/2048)):null;
  const hardIndexed=new WeakSet();
  if(hard)surface.hardAt=(x,z)=>hard.at(x,z)!==0||surface.parkGarden?.sealed(x,z)||sites.parkAt(x,z)||surface.approachAt?.(x,z)||
    (surface.grid.at(x,z)===C.LOT && paved.has(Math.floor((x+half)/4)+Math.ceil(scene.size/4)*Math.floor((z+half)/4)));
  const G = preset.ground, half = scene.size / 2;
  const hints=preset.architecturalDetail && pavementHints(scene);
  if(hints){
    surface.taitoPaving=[...hints.values()].reduce((n,a)=>n+a.length,0);
    if(!scene.credits?.some(c=>c.text?.includes('UC25-16-01')))scene.credits=[...(scene.credits||[]),
      {text:'PLATEAU UC25-16-01 · 台東区 2025 / FORUM8 舗装加工',link:'https://www.geospatial.jp/ckan/dataset/plateau-13106-taito-ku-2025'}];
  }
  const patterns = {};
  const pattern = (ctx, kind, base, tile) => {
    const key = kind + base;
    const S = kind === 'paving' ? (preset.architecturalDetail ? 256 : 128) : 64;                                                  // paving is looked at from close by, so it gets a finer picture
    if (!patterns[key]) patterns[key] = groundPattern(kind, base, G.pavingJoint, 5, S, !!preset.architecturalDetail);
    const p = ctx.createPattern(patterns[key], 'repeat');
    p.setTransform(new DOMMatrix([tile / S, 0, 0, tile / S, 0, 0]));
    return p;
  };
  const trace = (ctx, points) => { ctx.beginPath(); points.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z))); };
  const stroke = (ctx, points, width, style, dash) => { trace(ctx, points); ctx.lineWidth = width; ctx.strokeStyle = style; ctx.setLineDash(dash || []); ctx.stroke(); };
  const paintShore = preset.architecturalDetail ? shorePainter(scene,stroke) : null;
  const fillRings = (ctx, rings, style) => {
    ctx.beginPath();
    for (const ring of rings) { ring.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z))); ctx.closePath(); }
    ctx.fillStyle = style; ctx.fill('evenodd');
  };
  // mask image for painting the part under water (the riverbed)
  const wetCanvas = document.createElement('canvas');
  wetCanvas.width = wetCanvas.height = surface.wet.n;
  const wetCtx = wetCanvas.getContext('2d'), image = wetCtx.createImageData(surface.wet.n, surface.wet.n);
  const bed = parseInt(G.riverbed.slice(1), 16), bedColor = [bed >> 16, (bed >> 8) & 255, bed & 255, 255];
  for (let i = 0; i < surface.wet.data.length; i++) if (surface.wet.data[i]) image.data.set(bedColor, i * 4);
  wetCtx.putImageData(image, 0, 0);

  const junctions = findJunctions(scene);
  // Small parking lots on empty land beside the road (a very common sight between Japanese houses): asphalt or gravel, white bay lines, wheel stops.
  // They are found once here, and remembered on the surface so that trees are not planted on them.
  const sites=surface.sites=mapSites(scene,surface);
  const parkings = [];
  const cyclePoints=preset.architecturalDetail?(scene.pois||[]).filter(p=>
    (p.class==='bicycle_parking'||p.class==='bicycle_rental')&&surface.classAt(p.x,p.z)===C.LOT):[];
  const paved=new Set(scene.groundHints?.paved), green=new Set(scene.groundHints?.green);
  const cellAt=(x,z)=>Math.floor((x+half)/4)+Math.ceil(scene.size/4)*Math.floor((z+half)/4);
  // Infer only bounded, unclassified islands near a station and clustered
  // bus stops. Mapped land use, wet ground and aerial greenery take priority.
  const forecourt=new Set(), spanCells=Math.ceil(scene.size*2);
  const indexAt=(x,z)=>Math.floor((x+half)*2)+spanCells*Math.floor((z+half)*2);
  const transit=surface.transit=busBays(scene);
  const stops=transit.bays;
  if(preset.architecturalDetail && stops.length>1){
    const visited=new Set();
    const access=new Set([C.FOOTPATH,C.SIDEWALK,C.PLAZA,C.PROMENADE,C.LANE,C.STREET,C.ARTERIAL,C.ALLEY]);
    for(const stop of stops){
      if(!stops.some(q=>q!==stop&&Math.hypot(q.x-stop.x,q.z-stop.z)<55))continue;
      for(let dx=-20;dx<=20;dx+=4)for(let dz=-20;dz<=20;dz+=4){
        if(Math.abs(stop.x+dx)>=half||Math.abs(stop.z+dz)>=half)continue;
        const seed=indexAt(stop.x+dx,stop.z+dz);
        if(visited.has(seed))continue;
        const queue=[seed], cells=[], local=new Set();
        let open=false;
        for(let i=0;i<queue.length;i++){
          const id=queue[i];if(local.has(id))continue;
          if(visited.has(id)){open=true;continue;}
          const x=(id%spanCells+.5)*.5-half,z=(Math.floor(id/spanCells)+.5)*.5-half;
          if(Math.abs(x)>=half-.5||Math.abs(z)>=half-.5||Math.hypot(x-stop.x,z-stop.z)>65){open=true;continue;}
          const cls=surface.classAt(x,z);
          if(cls!==C.LOT){if(!access.has(cls)&&cls!==C.BUILDING)open=true;continue;}
          if(surface.wet.at(x,z)||surface.deck.at(x,z)){open=true;continue;}
          local.add(id);
          visited.add(id);cells.push(id);
          if(cells.length>5800){open=true;break;}
          queue.push(id-1,id+1,id-spanCells,id+spanCells);
        }
        if(!open&&cells.length>=36&&cells.some(id=>{
          const x=(id%spanCells+.5)*.5-half,z=(Math.floor(id/spanCells)+.5)*.5-half;
          return Math.hypot(x-stop.x,z-stop.z)<24;
        }))for(const id of cells){
          const x=(id%spanCells+.5)*.5-half,z=(Math.floor(id/spanCells)+.5)*.5-half;
          if(!green.has(cellAt(x,z)))forecourt.add(id);
        }
      }
    }
  }
  surface.forecourtStops=forecourt.size?stops:[];
  surface.forecourtAt=(x,z)=>forecourt.has(indexAt(x,z));
  surface.forecourtArea=forecourt.size*.25;
  const strips=[];
  for(const id of forecourt)if(!forecourt.has(id-1)){
    let end=id+1;while(forecourt.has(end))end++;
    strips.push([(id%spanCells)*.5-half,Math.floor(id/spanCells)*.5-half,(end-id)*.5]);
  }
  for (const r of scene.roads) {
    if (!['lane', 'street'].includes(r.kind) || r.bridge) continue;
    for (const [x, z, dx, dz, dist] of walkPolyline(r.points, 24, 12)) for (const side of [-1, 1]) {
      const hsh = Math.abs(Math.round(x * 3.1 + z * 7.7 + side * 5)) % 10; if (!scene.groundHints && hsh > 3) continue;
      const along = 7.5 + (hsh % 2) * 2.5, deep = 6.2, off = r.width / 2 + (r.sidewalk || 0) + 0.4, nx = -dz * side, nz = dx * side, cx = x + nx * (off + deep / 2), cz = z + nz * (off + deep / 2);
      if(attractions.contains(cx,cz) || sites.parking.some(q=>Math.hypot(q.cx-cx,q.cz-cz)<q.long*.71+6)||surface.forecourtAt(cx,cz)||cyclePoints.some(p=>Math.hypot(p.x-cx,p.z-cz)<6.5))continue;
      const candidates=new Set();
      for(const u of [-3,0,3]) for(const v of [-2,0,2]) candidates.add(cellAt(cx+dx*u+nx*v,cz+dz*u+nz*v));
      const hits=[...candidates].filter(id=>paved.has(id)).length;
      if([...candidates].some(id=>green.has(id)) || (hits<3&&hsh>3))continue;
      let ok = Math.abs(cx) < half - 9 && Math.abs(cz) < half - 9;
      for (let u = -along / 2 - 3; ok && u <= along / 2 + 3; u += 1.5) for (let v = 0.3; v <= deep + 3.5; v += 1.4) { const px = x + dx * u + nx * (off + v), pz = z + dz * u + nz * (off + v), cls = surface.classAt(px, pz); if (cls !== 0 || surface.railAt(px, pz) || surface.wet.at(px, pz)) { ok = false; break; } }
      if (ok) { let lo = Infinity, hi = -Infinity;            // only on ground that is close to level: nobody marks out bays on a hillside (a lot used to be draped down a bank)
        for (let u = -along / 2; u <= along / 2; u += along / 4) for (let v = 0; v <= deep; v += deep / 3) { const h = surface.heightAt(x + dx * u + nx * (off + v), z + dz * u + nz * (off + v)); lo = Math.min(lo, h); hi = Math.max(hi, h); }
        if (hi - lo > 0.45) ok = false; }
      if (ok && !parkings.some(q => Math.hypot(q.cx - cx, q.cz - cz) < 16)) parkings.push({ cx, cz, dx, dz, nx, nz, along, deep, x0: x + nx * off, z0: z + nz * off, gravel: hits<3 && hsh === 1, imagerySupported:hits>=3 });
    }
  }
  // Fields. Where the map marks farmland, the ground is turned soil in ridges, and scatter.js grows crops on the ridges. Only there: what a piece of land
  // is used for comes from the map, never from a guess (an earlier version put kitchen gardens on any empty plot, which would have planted cabbages
  // beside a city station). The ridges run along the longest side of each field.
  const gardens = [];
  for (const a of scene.areas) { const ring = a.rings?.[0]; if (a.kind !== 'farm' || !ring || ring.length < 3) continue;
    let best = 0, dx = 1, dz = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; dx = (q[0] - p[0]) / l; dz = (q[1] - p[1]) / l; } }
    const nx = -dz, nz = dx, us = ring.map(p => p[0] * dx + p[1] * dz), vs = ring.map(p => p[0] * nx + p[1] * nz);
    gardens.push({ ring, dx, dz, nx, nz, u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs), seed: Math.abs(Math.round(ring[0][0] * 7 + ring[0][1] * 13)) + gardens.length });
  }
  surface.gardens = gardens;
  surface.parkings = parkings.concat(sites.bays);
  surface.parkAt = (x, z) => sites.parkAt(x,z)||surface.classAt(x, z) === C.FARM || parkings.some(q => { const u = (x - q.cx) * q.dx + (z - q.cz) * q.dz, v = (x - q.cx) * q.nx + (z - q.cz) * q.nz; return Math.abs(u) < q.along / 2 + 0.6 && Math.abs(v) < q.deep / 2 + 0.6; });
  const order = kind => preset.roads[kind].order;
  const kinds = [...new Set(scene.roads.map(r => r.kind))].sort((a, b) => order(a) - order(b));

  // Build one continuous world-space wash. Adjacent near and far tiles
  // sample the same colours; do not infer a parking lot or add obstacles.
  const density=urbanField(scene);
  let aggregate=null;
  if(preset.architecturalDetail){
    const size=Math.ceil(scene.size/8);
    aggregate=document.createElement('canvas');
    aggregate.width=aggregate.height=size;
    const paint=aggregate.getContext('2d'),image=paint.createImageData(size,size);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const u=density((i+.5)*scene.size/size-half,(j+.5)*scene.size/size-half);
      const k=4*(j*size+i), grain=lotRnd(i,j,193)*18;
      image.data[k]=64+grain;image.data[k+1]=66+grain;image.data[k+2]=66+grain;
      image.data[k+3]=Math.max(0,u-.12)*146;
    }
    paint.putImageData(image,0,0);
  }
  const greenAreas=scene.areas.filter(a=>['wood','grass','sand','farm','cemetery','play'].includes(a.kind));
  function urbanFootway(road){
    if(road.surface || road.bridge || road.layer || road.pathClass!=='footway' || road.points.length<2)return false;
    for(let i=1;i<road.points.length;i++){
      const [x,z]=road.points[i-1],[u,v]=road.points[i];
      const length=Math.hypot(x-u,z-v),steps=Math.max(1,Math.ceil(length/4));
      let prev=surface.heightAt(x,z);
      for(let j=i===1?0:1;j<=steps;j++){
        const a=x+(u-x)*j/steps,b=z+(v-z)*j/steps,h=surface.heightAt(a,b);
        if(density(a,b)<=.68 || Math.abs(h-prev)>.08*length/steps ||
           greenAreas.some(area=>pointInPolygon(a,b,area.rings)))return false;
        prev=h;
      }
    }
    return true;
  }
  const pathMaterials=new Map();
  if(preset.architecturalDetail)for(const road of scene.roads){
    if(!['footpath','promenade'].includes(road.kind))continue;
    const p=road.points[Math.floor(road.points.length/2)];
    const finish=pathFinish(road,attractions.nearStation(...p));
    if(finish)pathMaterials.set(road,finish);
    else if(hints && hints.get(road)?.some(a=>a[0]===0))pathMaterials.set(road,'paving');
    // Unspecified urban footways only. Do not overwrite the GIS surface,
    // inferred trail beds on slopes, or paths in mapped green space.
    else if(urbanFootway(road))pathMaterials.set(road,'paving');
  }
  let blocks=[];
  if(hard)surface.planRestAreas=()=>{
    if(preset.conditions?.weather!=='snow'){
      blocks=openBlocks(scene,surface,pathMaterials,density,(x,z)=>green.has(cellAt(x,z))||paved.has(cellAt(x,z))||attractions.contains(x,z));
      surface.plantingPlots=blocks.filter(p=>p.kind===2);
      surface.inferredPlots={court:0,green:0};
      for(const p of blocks){
        if(p.edge)fillPolygon(hard,[p.edge],1);
        else fillPolygon(hard,[p.ring],1);
        surface.inferredPlots[p.kind===1?'court':'green']++;
      }
    }
    surface.restAreas=restAreas(scene,surface,pathMaterials,density);
    for(const {x,z,dx,dz,side} of surface.restAreas){
      const corners=[[-3.7,-3.55],[3.7,-3.55],[3.7,1.95],[-3.7,1.95]];
      fillPolygon(hard,[corners.map(([u,v])=>[x+dx*u-side*dz*v,z+dz*u+side*dx*v])],1);
    }
  };
  if(preset.architecturalDetail)surface.trailBed=trailBed(scene,preset,pathMaterials);
  // Index the geometry once. Keep a margin for approach paths, mitered
  // corners, rail ballast and offset kerbs along the nearest roads.
  function indexed(items,points,margin){
    const bounds=items.map(item=>{
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
      for(const [x,z] of points(item)){
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z);
      }
      const pad=margin(item);
      return {item,l:l-pad,r:r+pad,t:t-pad,b:b+pad};
    });
    return (x,z,span)=>{
      const result=[];
      for(const q of bounds)if(q.r>=x&&q.l<=x+span&&q.b>=z&&q.t<=z+span)result.push(q.item);
      return result;
    };
  }
  const selectBuildings=indexed(scene.buildings.filter(b=>!surface.overheadParts?.has(b)),b=>b.rings[0],()=>36);
  const selectRoads=indexed(scene.roads,r=>r.points,r=>Math.max(26,(r.width||0)*2+(r.sidewalk||0)*2));
  // These samples and drain locations belong to the map. Repainting a
  // detail tile must not append duplicates to the simulation export.
  const roadSamples=new Map();
  surface.drains=[];
  const grateFrames=[],framed=new Map();
  scene.roads.forEach((r,index)=>{
    if(preset.roads[r.kind].surface!=='asphalt'||r.bridge)return;
    const samples=walkPolyline(r.points,1);
    roadSamples.set(r,{samples,index});
    for(let i=6;i<samples.length-2;i+=18)for(const side of [-1,1]){
      const [x,z,dx,dz]=samples[i],offset=side*(r.width/2-.2);
      const px=x-dz*offset,pz=z+dx*offset;
      surface.drains.push([px,pz]);
      if(preset.architecturalDetail && r.sidewalk && !r.tunnel && !r.layer &&
        !surface.deck.at(px,pz) && !junctions.near(px,pz,1.5) &&
        surface.classAt(px-dz*side*.65,pz+dx*side*.65)===C.SIDEWALK){
        grateFrames.push([px,pz,dx,dz]);
        framed.set(samples[i],(framed.get(samples[i])||0)|(side<0?1:2));
      }
    }
  });
  surface.grateFrames=grateFrames;
  function pavingPaths(samples,w,index){
    const off=(p,o)=>[p[0]-p[3]*o,p[1]+p[2]*o];
    const tracePath=(path,pts)=>pts.forEach(([x,z],i)=>i?path.lineTo(x,z):path.moveTo(x,z));
    const strips=[];
    for(let k=3;k<samples.length-5;k+=13){
      const [x,z]=samples[k], roll=rng(917+index*1237+k*67);
      const run=samples.slice(k,Math.min(k+14,samples.length-2));
      const edge=new Path2D(),dust=new Path2D(),sand=new Path2D(),joint=new Path2D();
      const part={x,z,edge,dust,sand,joint};
      strips.push(part);
      for(const side of [-1,1]){
        const shoulder=run.map(p=>off(p,side*(w*.5-.31-roll()*.09)));
        tracePath(edge,shoulder);
        for(let n=0;n<26;n++){
          const [a,b]=shoulder[Math.floor(roll()*shoulder.length)];
          (n%3?dust:sand).rect(a+roll()*.49-.24,b+roll()*.49-.24,.033+roll()*.065,.036+roll()*.051);
        }
      }
      const seam=(index%2?1:-1)*w*.107;
      tracePath(joint,run.map(p=>off(p,seam+.022*(roll()-.5))));
      if(roll()>.36||run.length<8)continue;
      const side=roll()<.5?-1:1, patch=run.slice(1,4+Math.floor(roll()*4));
      const a=seam+side*.07,b=side*(w*.47-.23);
      part.cut=new Path2D();
      tracePath(part.cut,[...patch.map(p=>off(p,a)),...patch.reverse().map(p=>off(p,b))]);
      part.cut.closePath();
    }
    return strips;
  }
  const crossings=planCrossings();
  function planCrossings(){
    const markings=[];
    // Pedestrian crossings. Each is first only proposed, then checked: a crossing is painted only where its whole band lies on its own road, clear of every
    // other junction and of every crossing already painted (two junctions a few metres apart would otherwise paint two crossings across each other).
    const placed = [], roadLength = new Map();
    surface.zebraBands = placed;                                                                 // kept for world.pedestrianCrossings (each is the centre line of a crossing, kerb to kerb)
    const lengthOf = i => { if (!roadLength.has(i)) roadLength.set(i, polylineLength(scene.roads[i].points)); return roadLength.get(i); };
    const apart = (a, b) => { let best = Infinity; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) best = Math.min(best, Math.hypot(a[0] + (a[2] - a[0]) * i / 6 - b[0] - (b[2] - b[0]) * j / 6, a[1] + (a[3] - a[1]) * i / 6 - b[1] - (b[3] - b[1]) * j / 6)); return best; };
    const mapped=mappedCrossings(scene,surface);
    // Preserve each complete surveyed axis across the joined apron, including
    // the edge crossings that otherwise get clipped to a single road arm.
    if(surface.apron)for(const [a,b] of surface.apron.axes){
      const band=[...a,...b];
      placed.push(band);markings.push({band,mapped:true});
    }
    for(const band of mapped.bands){
      if(surface.apron&&placed.slice(0,5).some(q=>apart(q,band)<3.6))continue;
      if(placed.some(q=>apart(q,band)<1.6))continue;
      placed.push(band);markings.push({band,mapped:true});
    }
    surface.mappedCrossingCount=placed.length;
    for (const node of junctions.list) {
      if (![...node.kinds].some(k => preset.roads[k].zebra)) continue;
      // At a junction with signals people also cross the road that runs straight through: it has no end here, but an arm each way
      const arms = [...node.ends], signalled = node.arms >= 3 && (node.kinds.has('arterial') || (node.arms >= 4 && [...node.kinds].every(q => q === 'street' || q === 'arterial')));
      if (signalled) for (const index of node.through) { const r = scene.roads[index]; let best = Infinity, t = null;
        for (let i = 1; i < r.points.length; i++) { const [ax, az] = r.points[i - 1], [bx, bz] = r.points[i], len = Math.hypot(bx - ax, bz - az) || 1, u = Math.max(0, Math.min(1, ((node.x - ax) * (bx - ax) + (node.z - az) * (bz - az)) / (len * len))), dd = Math.hypot(ax + (bx - ax) * u - node.x, az + (bz - az) * u - node.z); if (dd < best) { best = dd; t = [(bx - ax) / len, (bz - az) / len]; } }
        if (t) for (const sgn of [1, -1]) arms.push({ road: index, kind: r.kind, width: r.width, sidewalk: r.sidewalk, dir: [t[0] * sgn, t[1] * sgn], through: true }); }
      for (const end of arms) {
        if (end.width < 4.5 || preset.roads[end.kind].surface !== 'asphalt') continue;
        const d = node.carriage / 2 + 2.4, x = node.x + end.dir[0] * d, z = node.z + end.dir[1] * d, w = end.width / 2 - 0.35;
        const s2 = d + 2.4, band = [x - end.dir[1] * w, z + end.dir[0] * w, x + end.dir[1] * w, z - end.dir[0] * w];
        if (!end.through && lengthOf(end.road) < s2 + 2) continue;                                           // the road is too short to hold it
        if(surface.apron&&placed.slice(0,5).some(q=>apart(q,band)<7))continue;
        if (distToPolyline(x, z, scene.roads[end.road].points) > 0.8) continue;                              // the road bends away before the crossing
        if (junctions.list.some(o => o !== node && Math.hypot(o.x - x, o.z - z) < o.carriage / 2 + 3.4)) continue;   // it would lie in the next junction
        // Where two carriageways run side by side (a divided road is mapped as two one-way roads), the crossing goes on across both, kerb to kerb:
        // it used to stop at the edge of its own half, in the middle of the asphalt.
        { const car = v => v >= C.LANE && v <= C.ARTERIAL, nx = -end.dir[1], nz = end.dir[0];
          const reachOut = sg => { let e = w; while (e < w + 18 && car(surface.grid.at(x + nx * sg * (e + 0.5), z + nz * sg * (e + 0.5)))) e += 0.5; return e > w + 1.5 && e < w + 18 ? e - 0.2 : w; };
          const w1 = reachOut(1), w2 = reachOut(-1); band[0] = x + nx * w1; band[1] = z + nz * w1; band[2] = x - nx * w2; band[3] = z - nz * w2; }
        if(mapped.unmarked.some(n=>Math.hypot(n.x-x,n.z-z)<4.2))continue;
        if (placed.some(q => apart(q, band) < 4.2)) continue;                                                // it would cross another crossing
        if (surface.wet.at(x, z) || [-1, 1].some(sg => surface.grid.at(x + sg * end.dir[1] * (w - 0.3), z - sg * end.dir[0] * (w - 0.3)) === C.BUILDING)) continue;
        placed.push(band);
        const marking={node,end,d,s2,w,band,warning:0};
        markings.push(marking);
        // a diamond painted well ahead of the crossing, in the approaching lane (warns drivers that a crossing is coming) — only on a clear run of road
        const at = s2 + 22, mxc = node.x + end.dir[0] * at, mzc = node.z + end.dir[1] * at;
        if ((!end.through && lengthOf(end.road) < at + 6) || distToPolyline(mxc, mzc, scene.roads[end.road].points) > 0.8 || junctions.list.some(o => o !== node && Math.hypot(o.x - mxc, o.z - mzc) < o.carriage / 2 + 9)) continue;
        marking.warning=at;
      }
    }
    return markings;
  }
  return function* paint(ctx, x0, z0, span, pixels) {
    const nearby=selectBuildings(x0,z0,span);
    const roads=selectRoads(x0,z0,span);
    const scale = pixels / span;
    ctx.setTransform(scale, 0, 0, scale, -x0 * scale, -z0 * scale);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fillStyle = pattern(ctx, 'lot', preset.architecturalDetail ? mixHex(G.lot, '#514d42', .39) : G.lot, 6); ctx.fillRect(-half, -half, scene.size, scene.size);
    // The density mask covers only the base coat. Explicit land uses,
    // pavement and water are painted over it at the normal resolution.
    if(aggregate){
      ctx.drawImage(aggregate,-half,-half,scene.size,scene.size);
    }
    // Land the map says nothing about. One flat colour with a few weeds read as desert, and in the real towns people try first most of the ground is
    // this. It is now rough open ground: broad drifts of low weeds over earth, smaller thick patches, bare worn soil, and fine specks close by.
    // (lotWeeds() below answers "how weedy is it here" for the same drifts, so the blades that grow near the player stand on the green.)
    { const weed = mixHex(G.weed || G.grass, '#5d6f38', 0.6), soil = G.soil || mixHex(G.lot, '#6f5f45', 0.5), blot = (cx, cz, rx, ry, turn, hex, alpha) => {
        const n = parseInt(hex.slice(1), 16), rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`, g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(${rgb},${alpha})`); g.addColorStop(0.6, `rgba(${rgb},${alpha * 0.8})`); g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.save(); ctx.translate(cx, cz); ctx.rotate(turn); ctx.scale(rx, ry); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.2832); ctx.fill(); ctx.restore(); };
      const each = (cell, pad, fn) => { for (let j = Math.floor((z0 - pad) / cell); j <= Math.floor((z0 + span + pad) / cell); j++) for (let i = Math.floor((x0 - pad) / cell); i <= Math.floor((x0 + span + pad) / cell); i++) fn(i, j); };
      // (each drift is laid in three rings of the blade-flecked grass picture, thinning outwards, so that close by it is turf and not a green wash)
      const turf = pattern(ctx, 'grass', weed, 5), earth = pattern(ctx, 'soil', soil, 4);
      const gravel = pattern(ctx, 'gravel', mixHex(G.lot, '#8f8b84', 0.6), 0.9), urban = urbanField(scene);
      for (const b of lotBlobs(x0 - 20, z0 - 20, span + 40, urban)) { ctx.fillStyle = b.gravel ? gravel : b.soil ? earth : turf;
        for (const [f, al] of [[1, 0.34], [0.84, 0.45], [0.66, 0.6]]) { ctx.globalAlpha = Math.min(1, b.alpha * al * 1.5); ctx.beginPath(); ctx.ellipse(b.x, b.z, b.r * f, b.r * b.squash * f, b.turn, 0, 6.2832); ctx.fill(); } }
      ctx.globalAlpha = 1;
      // A steep bank is never bare for long: nobody builds or parks on it, and it grows over. Unmarked land that slopes hard is scrub and grass
      // (on a hillside town the slopes between the houses were left as gravel, and the hill read as a quarry).
      { const cellS = 5, steep = (x, z) => Math.hypot(surface.heightAt(x + 3, z) - surface.heightAt(x - 3, z), surface.heightAt(x, z + 3) - surface.heightAt(x, z - 3)) / 6;
        ctx.fillStyle = turf;
        each(cellS, 6, (i, j) => { const x = (i + 0.5) * cellS, z = (j + 0.5) * cellS; if (Math.abs(x) > half || Math.abs(z) > half) return; const sl = steep(x, z); if (sl < 0.16) return; const town = urban(x, z); if (town > 0.8) return;   /* in the middle of a town a slope between roads is paved or walled, not overgrown (the bus bays in front of Hachioji station were striped with turf) */
          const al = Math.min(1, (sl - 0.16) / 0.14) * (1 - town * (preset.architecturalDetail ? 0.38 : 0.8)), r = cellS * (0.8 + lotRnd(i, j, 71) * 0.35), ox = (lotRnd(i, j, 72) - 0.5) * 2, oz = (lotRnd(i, j, 73) - 0.5) * 2;
          for (const [f, k] of [[1, 0.4], [0.75, 0.6], [0.5, 0.85]]) { ctx.globalAlpha = al * k; ctx.beginPath(); ctx.ellipse(x + ox, z + oz, r * f, r * f * (0.7 + lotRnd(i, j, 74) * 0.3), lotRnd(i, j, 75) * 3.14, 0, 6.2832); ctx.fill(); } });
        ctx.globalAlpha = 1; }
      yield;
      if (scale > 9) for(let j=Math.floor((z0-1)/1.5);j<=Math.floor((z0+span+1)/1.5);j++){
        if(j%8===0)yield;
        for(let i=Math.floor((x0-1)/1.5);i<=Math.floor((x0+span+1)/1.5);i++){
          for (let k = 0; k < 2; k++) { if (lotRnd(i, j, 40 + k) > 0.55) continue;       // close by only: tufts of darker green and scuffed earth, a hand's breadth across
        const r = 0.12 + lotRnd(i, j, 44 + k) * 0.3; blot((i + lotRnd(i, j, 48 + k)) * 1.5, (j + lotRnd(i, j, 52 + k)) * 1.5, r, r * 0.7, lotRnd(i, j, 56 + k) * 3.14, k ? soil : mixHex(weed, '#2f4a1f', 0.4), 0.35 + lotRnd(i, j, 60 + k) * 0.3); }
        }
      }
    }
    for(const p of blocks){
      if(Math.abs(p.cx-x0-span/2)>span/2+p.range||Math.abs(p.cz-z0-span/2)>span/2+p.range)continue;
      const planted=p.kind===2;
      const fill=planted?pattern(ctx,'grass',mixHex(G.grass,'#445831',.43+(p.seed%4)*.05),5):
        pattern(ctx,'paving',mixHex(G.sidewalk,'#706c62',.27),3.6);
      ctx.save();
      if(p.edge)fillRings(ctx,[p.edge],pattern(ctx,'paving',mixHex(G.sidewalk,'#8f8b80',.32),2.4));
      fillRings(ctx,[p.ring],fill);
      trace(ctx,p.ring);ctx.closePath();ctx.lineJoin='round';
      ctx.strokeStyle='rgba(60,55,42,.37)';ctx.lineWidth=.26;ctx.stroke();
      ctx.strokeStyle='#b2aa98';ctx.lineWidth=.15;ctx.stroke();
      if(planted){
        // Compact soil and a narrow contact band along the walk only.
        trace(ctx,p.ring.slice(0,p.ring.length/2));
        ctx.strokeStyle='rgba(79,62,36,.24)';ctx.lineWidth=.48;ctx.stroke();
        ctx.strokeStyle='rgba(45,38,26,.49)';ctx.lineWidth=.24;ctx.stroke();
      }
      ctx.restore();
    }
    surface.parkGarden?.paint(ctx,pattern,mixHex(G.grass,'#38503a',.44));
    surface.bank?.paint(ctx,preset);
    if(strips.length){
      ctx.fillStyle=pattern(ctx,'paving',G.plaza||G.sidewalk,2.4);
      ctx.beginPath();
      for(const [x,z,w] of strips)if(x+w>=x0&&z+.5>=z0&&x<=x0+span&&z<=z0+span)ctx.rect(x,z,w,.5);
      ctx.fill();
    }
    for(const {x,z,rot,side,green,rank} of surface.restAreas||[]){
      if(Math.abs(x-x0-span/2)>span/2+10||Math.abs(z-z0-span/2)>span/2+10)continue;
      ctx.save();ctx.translate(x,z);ctx.rotate(-rot);ctx.scale(1,side);
      if(green){
        ctx.fillStyle=pattern(ctx,'grass',mixHex(G.grass,'#576538',.45),4);
        for(let j=0;j<7;j++){
          const u=(j-3)*1.34;
          ctx.globalAlpha=.78;
          ctx.beginPath();ctx.ellipse(u,3.87,1.95,1.88+((rank>>>(j*4))&7)*.055,0,0,Math.PI*2);ctx.fill();
        }
        ctx.globalAlpha=1;
      }
      ctx.fillStyle='#8d897e';ctx.fillRect(-3.7,-3.55,7.4,5.5);
      ctx.fillStyle=pattern(ctx,'paving',G.plaza||G.sidewalk,2.4);
      ctx.fillRect(-3.55,-3.55,7.1,5.33);
      ctx.fillStyle='rgba(60,52,40,.17)';
      for(const d of [.55,.29,.12])ctx.fillRect(-2.2-d,-.82-d,4.4+2*d,1.64+2*d);
      ctx.restore();
    }
    for(const court of surface.courts||[])paintCourt(ctx,court);
    const areaStyle = { grass: ['grass', G.grass, 5], wood: ['grass', G.wood, 5], sand: ['lot', preset.architecturalDetail ? mixHex(G.sand,'#82684d',.44) : G.sand, 3.7], plaza: ['paving', G.plaza, 2.4], cemetery: ['lot', G.cemetery, 4], play: ['lot', G.play, 6], farm: ['grass', G.farm, 5] };
    // Railway land is stone, not meadow: along every track the ground is crushed stone and bare earth for some metres to either side, so a
    // station's yard of many tracks is one grey-brown field. (The drifts of weeds above ran across the tracks at Hachioji in green blotches.)
    { ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const rails = roads.filter(r => r.kind === 'rail' && !r.tram && !r.bridge && !r.elevated);
      for (const [w, hex, alpha] of [[30, '#8a8377', 0.5], [22, '#857d70', 0.8], [14, '#7f776b', 1]]) { ctx.globalAlpha = alpha; for (const r of rails) stroke(ctx, r.points, w, hex); }
      // Under a viaduct the ground is concrete and worn asphalt, kept clear: no drifts of weeds, no bare earth (it read as waste ground under a station).
      for (const [w, hex, alpha] of [[15, '#a19e96', 0.55], [12.5, '#9c9990', 1]]) { ctx.globalAlpha = alpha; for (const v of scene.viaducts || []) stroke(ctx, v.points, w, hex); }
      ctx.restore(); }
    // (a meadow does not end at a ruled line: its edge is feathered out over the open ground first)
    for (const a of scene.areas) { if (!['grass', 'wood', 'farm'].includes(a.kind)) continue; const n = parseInt((areaStyle[a.kind][1] || G.grass).slice(1), 16);
      for (const [w, al] of [[5, 0.22], [2.6, 0.3], [1.1, 0.4]]) { ctx.beginPath(); for (const ring of a.rings) { ring.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z))); ctx.closePath(); } ctx.lineWidth = w; ctx.setLineDash([]); ctx.strokeStyle = `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${al})`; ctx.stroke(); } }
    for (const a of scene.areas) { const s = a.finish === 'gravel' ? ['gravel', G.gravel || '#c9c3b2', 3] : areaStyle[a.kind]; if (s) fillRings(ctx, a.rings, pattern(ctx, ...s));
      surface.gardenCourt?.paint(ctx,pattern,a,x0,z0,span);
    }   // (a court of raked gravel is paved ground with another face)
    // water's edge becomes a grassy bank (roads and the riverbed paint over it later)
    const bank = pattern(ctx, 'grass', G.grass, 5);
    for (const w of scene.water) if (w.kind !== 'ocean' && !Number.isFinite(surface.formalPools?.get(w)?.level)) for (const ringPts of w.rings) stroke(ctx, [...ringPts, ringPts[0]], 13, bank);   // the sea meets sand or ground directly
    for (const st of scene.streams) stroke(ctx, st.points, st.width + 7, bank);
    // revetment: a stone band along the water's edge
    const stone = pattern(ctx, 'paving', G.revetment || '#b3aea2', 1.3);
    // Wet sand, shell bands and the high-water line occur only on mapped
    // beaches. Keep the old stone revetment along inland banks.
    for (const w of scene.water) {
      if(w.kind!=='ocean'||!preset.architecturalDetail){
        const coping=surface.formalPools?.get(w);
        const width=coping?.jet===0&&Number.isFinite(coping.level)?1.044:2.6;
        for (const ring of w.rings) stroke(ctx,[...ring,ring[0]],width,stone);
        continue;
      }
      if(paintShore)yield* paintShore(ctx,w,x0,z0,span,scale);
    }
    for (const st of scene.streams) stroke(ctx, st.points, st.width + 1.6, stone);
    yield;
    // Lots: lawn around houses, paving around shops and offices, gravel at shrines and temples. Houses also get a path from the door to the road
    const yard = { house: 'rgba(104,150,78,0.42)', townhouse: 'rgba(120,112,96,0.30)', temple: 'rgba(214,208,192,0.8)', shrine: 'rgba(214,208,192,0.8)' };
    const paved = pattern(ctx, 'paving', G.sidewalk, 1.6);
    ctx.lineJoin = 'round';
    // (round a building the ground is kept: no drift of weeds runs up to the wall or shows through a forecourt)
    { const bare = pattern(ctx, 'lot', preset.architecturalDetail ? mixHex(G.lot, '#514d42', .39) : G.lot, 6); for (const b of nearby) if (!b.inPark && !b.style?.hide && !surface.courtBuildings?.has(b)) for (const ring of b.rings) stroke(ctx, [...ring, ring[0]], 9.5, bare); }
    // Lawns and beds are washes of colour that spread a little past the plot; forecourts of concrete, gravel and tiles are solid. The washes go
    // down first and the solid ones over them, so that a neighbour's lawn does not tint a tiled forecourt green (it did, in close-built streets).
    for (const pass of [0, 1]) for (const b of nearby) {
      const kind = b.style?.kind || b.kind, loop = [...b.rings[0], b.rings[0][0]];
      if (surface.courtBuildings?.has(b)) continue;
      if (kind === 'shed' || kind === 'warehouse') continue;
      // (where houses stand wall to wall there is no room for a lawn: in a close-built quarter most front lawns give way to gravel or concrete)
      const dense = kind === 'house' && b.seed % 100 < 34 && b.seed % 4 !== 0 && urbanField(scene)(b.rings[0][0][0], b.rings[0][0][1]) > 0.75;
      { const h = dense ? 40 + b.seed % 30 : b.seed % 100, wash = kind === 'house' ? h < 34 || (h >= 70 && h < 86) : !!yard[kind]; if (wash !== (pass === 0)) continue; }
      const first=hard&&!hardIndexed.has(b);
      if(first){
        hardIndexed.add(b);
        if(!yard[kind])strokeLine(hard,loop,6.6,1);
      }
      if (kind === 'house') {
        // No two gardens alike: lawn, bare soil with planting, a concrete forecourt, gravel, or tiles, each a different size and squarer or rounder.
        const h = dense ? 40 + b.seed % 30 : b.seed % 100, w = 4.2 + (b.seed % 7) * 0.75;
        if(first&&((h>=34&&h<70)||h>=86))strokeLine(hard,loop,w+.6,1);
        ctx.lineJoin = h % 3 ? 'miter' : 'round';
        if (h < 34) { const al = 0.34 + (h % 5) * 0.07, g = ['104,150,78', '126,158,84', '88,138,74', '142,160,96'][h % 4]; stroke(ctx, loop, w + 3, `rgba(${g},${(al * 0.5).toFixed(2)})`); stroke(ctx, loop, w, `rgba(${g},${al.toFixed(2)})`); }
        else if (h < 56) stroke(ctx, loop, w, pattern(ctx, 'lot', ['#b9b6ae', '#aeaaa0', '#c2bfb6'][h % 3], 2.2));                 // concrete
        else if (h < 70) stroke(ctx, loop, w, pattern(ctx, 'gravel', ['#9a948a', '#a8a093'][h % 2], 0.9));                             // gravel
        else if (h < 86) { stroke(ctx, loop, w, ['rgba(122,100,76,0.55)', 'rgba(138,116,88,0.5)'][h % 2]); stroke(ctx, loop, w * 0.45, 'rgba(96,140,72,0.45)'); }   // soil with planting near the wall
        else stroke(ctx, loop, w, pattern(ctx, 'paving', ['#b7a48f', '#a9a8a2', '#c0b29c'][h % 3], 1.1));                            // tiles
        ctx.lineJoin = 'round';
      }
      else if (yard[kind]) { stroke(ctx, loop, 9, yard[kind].replace(/[\d.]+\)$/, m => (parseFloat(m) * 0.5).toFixed(2) + ')')); stroke(ctx, loop, 5.5, yard[kind]); }
      else stroke(ctx, loop, 6, paved);
      if(surface.approaches?.has(b))continue;
      const road = b.road != null ? scene.roads[b.road] : null;
      if (!road || (kind !== 'house' && kind !== 'apartment' && kind !== 'temple' && kind !== 'shrine')) continue;
      let cx = 0, cz = 0; for (const p of b.rings[0]) { cx += p[0]; cz += p[1]; } cx /= b.rings[0].length; cz /= b.rings[0].length;
      let best = 30, q = null;
      for (let i = 1; i < road.points.length; i++) {
        const [ax, az] = road.points[i - 1], [bx, bz] = road.points[i], dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
        const t = len2 ? Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / len2)) : 0, d = Math.hypot(ax + t * dx - cx, az + t * dz - cz);
        if (d < best) { best = d; q = [ax + t * dx, az + t * dz]; }
      }
      if (first&&q)strokeLine(hard,[[cx,cz],q],2,1);
      if (q) { stroke(ctx, [[cx, cz], q], 1.5, 'rgba(90,86,78,0.35)'); stroke(ctx, [[cx, cz], q], 1.2, kind === 'house' ? '#cfcabd' : paved); }
    }
    yield;
    if(surface.approaches){
      let painted=0;
      for(const b of nearby){
        const a=surface.approaches.get(b);
        if(!a)continue;
        const r=a.halfWidth+a.depth;
        if(a.x+r<x0||a.x-r>x0+span||a.z+r<z0||a.z-r>z0+span)continue;
        drawApproach(ctx,a,pattern,scale);
        if(++painted%12===0)yield;
      }
    }
    for (const q of gardens) {                                                                // fields: turned soil, a ridge every 90 cm with a faint line of green along it
      const P2 = (u, v) => [q.dx * u + q.nx * v, q.dz * u + q.nz * v];
      ctx.save(); ctx.beginPath(); q.ring.forEach(([px, pz], k) => (k ? ctx.lineTo(px, pz) : ctx.moveTo(px, pz))); ctx.closePath(); ctx.clip();
      ctx.fillStyle = '#8a7558'; ctx.fill();
      ctx.lineCap = 'butt'; ctx.setLineDash([]);
      for (let v = q.v0 + 0.75; v < q.v1 - 0.3; v += 0.9) { stroke(ctx, [P2(q.u0, v), P2(q.u1, v)], 0.62, '#5f4a38'); stroke(ctx, [P2(q.u0, v - 0.12), P2(q.u1, v - 0.12)], 0.2, 'rgba(120,98,74,0.55)'); stroke(ctx, [P2(q.u0, v + 0.24), P2(q.u1, v + 0.24)], 0.12, 'rgba(40,30,22,0.35)'); stroke(ctx, [P2(q.u0, v), P2(q.u1, v)], 0.22, 'rgba(92,150,76,0.5)', [0.35, 0.3]); }
      ctx.setLineDash([]); ctx.restore(); ctx.lineCap = 'round';
    }
    for(const q of sites.parking)fillRings(ctx,q.rings,pattern(ctx,'asphalt','#777678',4));
    for (const q of surface.parkings) {                                                               // parking lots
      const P2 = (u, v) => [q.x0 + q.dx * u + q.nx * v, q.z0 + q.dz * u + q.nz * v], h = q.along / 2;
      ctx.beginPath(); for (const [u, v] of [[-h, -0.4], [h, -0.4], [h, q.deep], [-h, q.deep]]) { const [px, pz] = P2(u, v); ctx.lineTo(px, pz); } ctx.closePath();
      if(!q.mapped){ctx.fillStyle = q.gravel ? pattern(ctx, 'gravel', '#a39d90', 3) : pattern(ctx, 'asphalt', '#6f7275', 5); ctx.fill();}
      ctx.lineCap = 'butt';
      if (!q.gravel) for (let u = -h; u <= h + 0.01; u += 2.5) stroke(ctx, [P2(u, 0.5), P2(u, 5.4)], 0.12, G.line);
      for (let u = -h + 1.25; u < h; u += 2.5) stroke(ctx, [P2(u - 0.75, 5.2), P2(u + 0.75, 5.2)], 0.22, q.gravel ? '#d8d5cb' : '#c9c7bf');   // wheel stops
      if (q.gravel) for (let u = -h; u <= h + 0.01; u += 2.5) stroke(ctx, [P2(u, 0.6), P2(u, 5.3)], 0.07, 'rgba(240,238,228,0.75)', [0.5, 0.35]);            // rope lines
      ctx.setLineDash([]); ctx.lineCap = 'round';
    }
    yield;
    // sidewalks (with kerbs)
    for (const r of roads) if (r.sidewalk) stroke(ctx, r.points, r.width + r.sidewalk * 2 + 0.35, G.curb);
    for (const r of roads) if (r.sidewalk) stroke(ctx, r.points, r.width + r.sidewalk * 2, pattern(ctx, 'paving', G.sidewalk, 1.6));
    if(hints){
      ctx.save();ctx.lineCap='butt';ctx.globalAlpha=.78;
      for(const r of roads)for(const [side,id] of hints.get(r)||[]){
        if(!side)continue;
        const [tone,tile]=finishes[id];
        ctx.save();
        stroke(ctx,offsetLine(r.points,side*(r.width+r.sidewalk)*.5),r.sidewalk-.18,pattern(ctx,'paving',tone,tile));
        ctx.restore();
      }
      ctx.restore();
    }
    for (const r of roads) { const w = r.width;
      if (r.sidewalk >= 2.5) for (const side of [-1, 1]) { ctx.lineCap = 'butt'; stroke(ctx, offsetLine(r.points, side * (w / 2 + r.sidewalk * 0.45)), 0.3, 'rgba(226,196,66,0.85)'); stroke(ctx, offsetLine(r.points, side * (w / 2 + r.sidewalk * 0.45)), 0.3, 'rgba(120,100,20,0.25)', [0.06, 0.24]); }
    }
    ctx.lineCap = 'round';
    // carriageways and paths (lowest rank first)
    // A tramway off the street runs on its own paved strip of setts (where it runs in the street the asphalt is painted over this)
    { const setts = pattern(ctx, 'paving', '#8e8c86', 1.1); ctx.lineCap = 'butt'; for (const r of roads) if (r.tram && !r.bridge) { stroke(ctx, r.points, 3.6, 'rgba(70,68,64,0.5)'); stroke(ctx, r.points, 3.1, setts); } }
    for (const kind of kinds) {
      const style = preset.roads[kind], list = roads.filter(r => r.kind === kind && !r.tram);
      const surfaceStyle = style.surface === 'asphalt' ? pattern(ctx, 'asphalt', G.asphalt, 5)
        : style.surface === 'paving' ? pattern(ctx, 'paving', G.paving, 2.2)
        : style.surface === 'steps' ? pattern(ctx, 'steps', G.paving, 2.4) : style.surface === 'rail' ? pattern(ctx, 'asphalt', G.ballast || '#8d877c', 2.2) : pattern(ctx, 'lot', G.footpath, 4);
      if (style.surface === 'rail') for (const r of list) stroke(ctx, r.points, r.width + 1.2, 'rgba(110,104,94,0.55)');   // gravel shoulder
      if (style.surface === 'asphalt' && !style.sidewalk) for (const r of list) stroke(ctx, r.points, r.width + 0.3, 'rgba(60,60,58,0.35)');
      for (const r of list){
        const mat=pathMaterials.get(r);
        const hint=hints && hints.get(r)?.find(a=>a[0]===0);
        if(hint && (!mat||mat==='paving')){
          const [tone,tile]=finishes[hint[1]];
          if(style.surface!=='paving')stroke(ctx,r.points,r.width+.15,'#736d65');
          stroke(ctx,r.points,r.width,pattern(ctx,'paving',tone,tile));
        }else if(mat==='paving' && style.surface!=='paving'){
          stroke(ctx,r.points,r.width+.15,'#736d65');
          stroke(ctx,r.points,r.width,pattern(ctx,'paving',G.paving,1.45));
        }else if(mat==='asphalt')stroke(ctx,r.points,r.width,pattern(ctx,'asphalt',G.asphalt,4.2));
        else if(mat==='earth')stroke(ctx,r.points,r.width,pattern(ctx,'soil',G.footpath,3.4));
        else stroke(ctx, r.points, r.width, surfaceStyle);
      }
      // A path of earth is not one even colour: the edges stay damp and dark, the middle is trodden pale and hard, and there are darker patches
      // where water stands after rain.
      if (!['asphalt', 'paving', 'steps', 'rail'].includes(style.surface)) for (const r of list) {
        if(pathMaterials.has(r) && pathMaterials.get(r)!=='earth')continue;
        ctx.lineCap = 'butt';
        stroke(ctx, r.points, r.width, 'rgba(72,58,40,0.20)'); stroke(ctx, r.points, r.width * 0.62, 'rgba(236,222,196,0.30)'); stroke(ctx, r.points, r.width * 0.3, 'rgba(250,240,220,0.16)');
        ctx.lineCap = 'round'; stroke(ctx, r.points, r.width * 0.42, 'rgba(70,56,40,0.09)', [0.01, 4.3, 0.01, 6.9]); stroke(ctx, r.points, r.width * 0.26, 'rgba(60,50,38,0.08)', [0.01, 2.9, 0.01, 8.3]); }   // soft round patches, never bars
      if(kind==='footpath')surface.parkGarden?.finish(ctx,list,pattern);
      if (style.edgeLine) {
        for (const r of list) stroke(ctx, r.points, r.width - 0.7, G.line);
        for (const r of list) stroke(ctx, r.points, r.width - 1.15, surfaceStyle);
      }
      // a green belt along one edge of some narrow streets with no sidewalk (the walking strip on a school route)
      if (style.edgeLine && !style.sidewalk) { ctx.lineCap = 'butt'; for (const r of list) { const hsh = Math.abs(Math.round(r.points[0][0] * 7 + r.points[0][1] * 13)); if (hsh % 5 > 1) continue; stroke(ctx, offsetLine(r.points, (hsh % 2 ? 1 : -1) * (r.width / 2 - 0.2)), 0.34, 'rgba(84,150,112,0.82)'); } ctx.lineCap = 'round'; }
    }
    // centre lines and lane lines
    ctx.lineCap = 'butt';
    for (const r of roads) {
      const style = preset.roads[r.kind];
      if (style.center === 'dashed') stroke(ctx, r.points, 0.22, G.line, [3, 4]);
      if (style.center === 'yellow') {
        stroke(ctx, r.points, 0.28, G.lineYellow);
        for (const side of [-1, 1]) {
          if(!r.widthSource || r.width>=10.8)stroke(ctx, offsetLine(r.points, side * r.width / 4), 0.2, G.line, [4, 5]);
          stroke(ctx, offsetLine(r.points, side * (r.width / 2 - 0.35)), 0.2, G.line);
        }
      }
    }
    ctx.setLineDash([]);
    // junctions: clear the lines (before the wear and repairs are painted, so the junction does not show as a clean round patch)
    const asphalt = pattern(ctx, 'asphalt', G.asphalt, 5);
    for (const node of junctions.list) {
      const marked = [...node.kinds].filter(k => preset.roads[k].center || preset.roads[k].edgeLine);
      if (!marked.length || [...node.kinds].every(k => preset.roads[k].surface !== 'asphalt')) continue;
      ctx.beginPath(); ctx.arc(node.x, node.z, node.carriage / 2 - 0.25, 0, Math.PI * 2); ctx.fillStyle = asphalt; ctx.fill();
    }
    yield;
    for(const paint of surface.deckFloors||[])paint(ctx,pattern,x0,z0,span);
    // Road surface detail: patches, cracks, manholes, gutters and drain grates, tactile paving on sidewalks
    let paintedRoads=0;
    for(const r of roads){
      const record=roadSamples.get(r);
      if(!record)continue;
      if(++paintedRoads%6===0)yield;
      const {samples,index:roadIndex}=record;
      const random = rng(roadIndex * 97 + 13), w = r.width;
      // Roads are not all the same age: some are freshly laid and dark, some have faded pale, and a road is often resurfaced only part of the way
      { const age = (roadIndex * 37 + 11) % 10, tone = age < 3 ? 'rgba(18,20,22,0.16)' : age < 6 ? null : age < 9 ? 'rgba(214,208,196,0.10)' : 'rgba(214,208,196,0.18)';
        ctx.lineCap = 'butt';
        if (tone) stroke(ctx, r.points, w - 0.5, tone);
        const all = walkPolyline(r.points, 2); if (all.length > 24 && age % 2) { const i0 = 3 + (roadIndex * 13) % (all.length - 20), n = 8 + (roadIndex * 7) % 14; stroke(ctx, all.slice(i0, i0 + n).map(q => [q[0], q[1]]), w - 0.5, age < 5 ? 'rgba(220,214,200,0.09)' : 'rgba(16,18,20,0.15)'); }
      }
      for (const side of [-1, 1]) stroke(ctx, offsetLine(r.points, side * (w / 2 - 0.14)), 0.16, 'rgba(38,38,36,0.30)');                 // gutter
      // Traffic leaves its mark: tyres polish two pale tracks in each lane, and dust and oil gather dark along the edges where nothing drives
      { ctx.lineCap = 'butt'; const lanes = w >= 5.2 ? [-w / 4, w / 4] : [0];
        for (const c of lanes) for (const t of [-0.78, 0.78]) stroke(ctx, offsetLine(r.points, c + t), 0.5, 'rgba(228,222,210,0.05)');
        for (const side of [-1, 1]) stroke(ctx, offsetLine(r.points, side * (w / 2 - 0.55)), 0.9, 'rgba(28,26,22,0.075)'); }
      if(preset.architecturalDetail && w>=3.1){
        // Cache the vector paths once per street, including their bounds.
        // The closest ground tiles reuse them as the camera moves.
        const wear=record.wear??=pavingPaths(samples,w,roadIndex);
        ctx.lineCap='butt';ctx.setLineDash([]);
        const margin=15+w*.5;
        const grit=ctx.canvas.width/span>=7;
        for(const {x,z,edge,dust,sand,joint,cut} of wear){
          if(x<x0-margin||x>x0+span+margin||z<z0-margin||z>z0+span+margin)continue;
          ctx.lineWidth=.44;ctx.strokeStyle='rgba(74,53,32,.115)';ctx.stroke(edge);
          ctx.lineWidth=.095;ctx.strokeStyle='rgba(36,31,25,.19)';ctx.stroke(edge);
          if(grit){
            ctx.fillStyle='rgba(63,44,21,.32)';ctx.fill(dust);
            ctx.fillStyle='rgba(211,186,139,.38)';ctx.fill(sand);
          }
          ctx.lineWidth=.058;ctx.strokeStyle='rgba(34,32,28,.32)';ctx.stroke(joint);
          if(cut){
            ctx.fillStyle='rgba(31,36,41,.23)';ctx.fill(cut);
            ctx.lineWidth=.06;ctx.strokeStyle='rgba(20,19,19,.45)';ctx.stroke(cut);
          }
        }
      }
      for (let i = 4; i < samples.length - 6; i += 9 + Math.floor(random() * 12)) {
        const kind = random(), len = 3 + Math.floor(random() * 7), off = (random() - 0.5) * w * 0.6, seg = samples.slice(i, i + len).map(([x, z, dx, dz]) => [x - dz * off, z + dx * off]);
        if (seg.length < 2) continue;
        ctx.lineCap = 'butt';
        const close=preset.architecturalDetail && seg[0][0]>x0-12 && seg[0][0]<x0+span+12 && seg[0][1]>z0-12 && seg[0][1]<z0+span+12;
        if (kind < 0.42) {
          const width=Math.min(w*.42,1.2+random()*1.6), colour=random()<.6?'rgba(20,20,20,0.15)':'rgba(255,255,255,0.08)';
          if(close)trench(ctx,seg,width,colour,roadIndex*113+i);
          else stroke(ctx,seg,width,colour);
        }
        else if (kind < 0.72) { const jag = seg.map(([x, z], k) => [x + (random() - 0.5) * 0.5, z + (random() - 0.5) * 0.5]); stroke(ctx, jag, 0.12, 'rgba(15,15,15,0.22)'); }   // cracks
        else {                                                                                                                         // manhole
          const [x, z] = seg[0];
          if(close){ironCover(ctx,x,z,roadIndex*113+i);continue;}
          ctx.beginPath(); ctx.arc(x, z, 0.36, 0, Math.PI * 2); ctx.fillStyle = '#5a5751'; ctx.fill(); ctx.lineWidth = 0.07; ctx.strokeStyle = '#3d3b37'; ctx.stroke();
          ctx.beginPath(); ctx.arc(x, z, 0.2, 0, Math.PI * 2); ctx.lineWidth = 0.05; ctx.strokeStyle = 'rgba(30,30,28,0.6)'; ctx.stroke();
        }
      }
      for (let i = 6; i < samples.length - 2; i += 18) for (const side of [-1, 1]) {                                                   // drain grate
        const [x, z, dx, dz] = samples[i], o = side * (w / 2 - 0.2);
        ctx.save(); ctx.translate(x - dz * o, z + dx * o); ctx.rotate(Math.atan2(dz, dx));
        if((framed.get(samples[i]) & (side<0?1:2)) && preset.conditions?.weather!=='snow'){
          // Saw cut, repair mortar and sediment at the uphill inlet.
          const cx=x-dz*o,cz=z+dx*o;
          const grade=surface.heightAt(cx+dx,cz+dz)-surface.heightAt(cx-dx,cz-dz);
          const k=(roadIndex*13+i+(side+1)*3)%11;
          ctx.save();ctx.scale(grade<0?-1:1,side);
          if(k%3!==1){
            ctx.fillStyle='rgba(40,37,33,.56)';
            ctx.fillRect(-.42,-.28,.92,.47);
            ctx.fillStyle=k%2?'#77746d':'#676560';
            ctx.fillRect(-.397,-.252,.87,.438);
          }
          const reach=.62+k*.084+Math.min(.45,Math.abs(grade)*2);
          const line=ctx.createLinearGradient(.17,0,reach,0);
          line.addColorStop(0,'rgba(52,43,31,.46)');line.addColorStop(1,'rgba(73,58,37,0)');
          ctx.fillStyle=line;ctx.fillRect(.23,-.075,reach,.25);
          ctx.fillStyle='rgba(53,42,29,.52)';
          for(let j=0;j<11;j++)ctx.fillRect(.32+reach*((j*31+k)%43)/54,.135-.18*((j*17+k)%23)/23,.018+.009*(j%4),.021);
          ctx.restore();
        }
        ctx.fillStyle = '#4a4946'; ctx.fillRect(-0.3, -0.18, 0.6, 0.36);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; for (let k = -2; k <= 2; k++) ctx.fillRect(k * 0.11 - 0.025, -0.14, 0.05, 0.28); ctx.restore();
      }
    }
    ctx.setLineDash([]); ctx.lineCap = 'round';
    ctx.lineCap = 'butt';
    yield;
    if(surface.stationSquare?.ready)paintStation(ctx,surface.stationSquare,x0,z0,span);
    if(surface.entryPaving)paintEntry(ctx,surface,x0,z0,span);
    // Lane arrows are inferred only where the source gives a direction.
    for(const r of roads){
      if(!r.busOnly||!r.busDirection||r.bridge)continue;
      const samples=roadSamples.get(r)?.samples;
      if(!samples||samples.length<20)continue;
      const [x,z,dx,dz]=samples[Math.floor(samples.length*.5)];
      const dir=r.busDirection;
      ctx.save();ctx.translate(x,z);ctx.rotate(Math.atan2(dz*dir,dx*dir));
      ctx.fillStyle='rgba(245,242,220,.85)';
      ctx.beginPath();ctx.moveTo(3.2,0);ctx.lineTo(.8,-.72);ctx.lineTo(1.16,-.14);
      ctx.lineTo(-1.6,-.14);ctx.lineTo(-1.6,.14);ctx.lineTo(1.16,.14);
      ctx.lineTo(.8,.72);ctx.closePath();ctx.fill();
      ctx.rotate(Math.PI/2);ctx.scale(1,1.65);
      ctx.font='bold 1.0px sans-serif';ctx.textAlign='center';
      ctx.fillText('BUS',0,2.25,2.7);ctx.restore();
    }
    if(surface.apron){
      ctx.save();ctx.fillStyle=asphalt;ctx.beginPath();
      for(const [x,z] of surface.apron.ring)ctx.lineTo(x,z);
      ctx.closePath();ctx.fill();ctx.restore();
    }
    // Draw in metres in the ground texture, leaving the 5.8 m zebra clear.
    for(const [[x,z],[u,v]] of surface.apron?.approaches||[]){
      const L=Math.hypot(u-x,v-z);
      const point=(t,d)=>[x+(u-x)*t+(v-z)*d/L,z+(v-z)*t-(u-x)*d/L];
      const edge=(t,d)=>point(.5+(t-.5)*(1-.54*Math.max(0,d-3.65)/10.35),d);
      ctx.save();ctx.lineCap='butt';ctx.setLineDash([]);
      stroke(ctx,[edge(.52,4.7),edge(.96,4.7)],.43,G.line);
      for(const t of [.25,.5,.75]){
        const start=t===.75?5.14:3.59;
        stroke(ctx,[edge(t,start),edge(t,12.8)],t===.5?.17:.13,G.line,t===.5?[]:[2.2,1.65]);
      }
      ctx.restore();
    }
    // Geometry and conflicts are invariant across detail levels.
    for(const {node,end,d,s2,w,band,warning:at,mapped} of crossings){
        if(mapped){
          ctx.lineCap='butt';
          const path=[[band[0],band[1]],[band[2],band[3]]];
          const axis=surface.apron?.axes.find(([[x,z],[u,v]])=>
            Math.hypot(x-band[0],z-band[1])+Math.hypot(u-band[2],v-band[3])<3);
          const width=axis?(axis===surface.apron.axes[4]?6.8:5.8):2.9;
          stroke(ctx,path,width,asphalt);
          stroke(ctx,path,width,G.line,[.48,.52]);
          continue;
        }
        ctx.lineCap = 'butt';
        // the centre line and lane lines stop at the stop line: they do not run on through the crossing
        { const st = preset.roads[end.kind], offs = st.center === 'yellow' ? [0, end.width / 4, -end.width / 4] : st.center ? [0] : [];
          ctx.setLineDash([]); for (const o of offs) stroke(ctx, [[node.x + end.dir[0] * (d - 1.7) - end.dir[1] * o, node.z + end.dir[1] * (d - 1.7) + end.dir[0] * o], [node.x + end.dir[0] * (s2 + 0.2) - end.dir[1] * o, node.z + end.dir[1] * (s2 + 0.2) + end.dir[0] * o]], 0.42, asphalt); }
        stroke(ctx, [[band[0], band[1]], [band[2], band[3]]], 3.0, G.line, [0.5, 0.5]);
        stroke(ctx, [[node.x + end.dir[0] * s2 - end.dir[1] * w, node.z + end.dir[1] * s2 + end.dir[0] * w], [node.x + end.dir[0] * s2, node.z + end.dir[1] * s2]], 0.4, G.line);   // stop line
        if(!at)continue;
        if (end.width >= 5.5) { const side = [-end.dir[1] * w * 0.5, end.dir[0] * w * 0.5], mx2 = node.x + end.dir[0] * at + side[0], mz2 = node.z + end.dir[1] * at + side[1], lw = Math.min(0.75, w * 0.36);
          ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(mx2 + end.dir[0] * 2.5, mz2 + end.dir[1] * 2.5); ctx.lineTo(mx2 - end.dir[1] * lw, mz2 + end.dir[0] * lw); ctx.lineTo(mx2 - end.dir[0] * 2.5, mz2 - end.dir[1] * 2.5); ctx.lineTo(mx2 + end.dir[1] * lw, mz2 - end.dir[0] * lw); ctx.closePath(); ctx.lineWidth = 0.15; ctx.strokeStyle = G.line; ctx.stroke(); ctx.setLineDash([0.5, 0.5]); }
    }
    yield;
    ctx.setLineDash([]); ctx.lineCap = 'round';
    // No road is painted under a bridge (so no road picture is left on the bank slope when seen from the side). The bridge deck covers this
    ctx.lineCap = 'butt';
    // (under a deck over land — a footbridge, a station deck — the ground is plain paved ground, not a grassy river bank)
    { const underDeck = pattern(ctx, 'gravel', mixHex(G.lot, '#8f8b84', 0.6), 0.9);
      for (const b of surface.bridges) if (b.points.length > 2) stroke(ctx, b.points.slice(1, -1).map(p => [p[0], p[1]]), b.width + 0.3, b.deck ? underDeck : bank); }
    ctx.lineCap = 'round';
    if(surface.stoneApproaches)shadeApproaches(ctx,pattern,surface.stoneApproaches,x0,z0,span,scale);
    // shadow at the foot of buildings (blends the join with the ground)
    for (const b of nearby) if (!b.style?.hide && !(b.minHeight>0)) for (const ring of b.rings) {
      const loop=[...ring,ring[0]];
      if(!preset.architecturalDetail){
        stroke(ctx,loop,4.4,'rgba(34,31,27,0.06)');stroke(ctx,loop,2.4,'rgba(34,31,27,0.11)');
        stroke(ctx,loop,1.1,'rgba(34,31,27,0.17)');stroke(ctx,loop,.4,'rgba(30,27,24,0.26)');
        continue;
      }
      if(ring.every(p=>p[0]<x0-3)||ring.every(p=>p[0]>x0+span+3)||
         ring.every(p=>p[1]<z0-3)||ring.every(p=>p[1]>z0+span+3))continue;
      // Narrow contact band, softer reflected light farther from the wall.
      for(const [width,opacity] of [[4,.035],[2.4,.055],[1.4,.07],[.82,.095],[.49,.13],[.28,.19],[.14,.28],[.078,.34]]){
        stroke(ctx,loop,width,'rgba(27,24,22,'+opacity+')');
      }
      if(preset.mood.wet){
        // Absorbed water stays longest at the masonry/asphalt seam.
        stroke(ctx,loop,.66,'rgba(39,38,34,.085)');
        stroke(ctx,loop,.23,'rgba(26,29,31,.14)');
      }
      // Local damp patches along the footing. World-space seeds preserve
      // their positions when a near-ground texture is repainted.
      for(let i=1;i<loop.length;i++){
        const [x,z]=loop[i-1],dx=loop[i][0]-x,dz=loop[i][1]-z;
        const length=Math.hypot(dx,dz);
        if(length<.65)continue;
        const rand=rng(Math.round(x*191+z*7919));
        for(let d=.1;d<length;d+=.95+rand()*2.3){
          const t=d/length,reach=.15+.65*rand(),radius=.08+.22*rand();
          const cx=x+t*dx,cz=z+t*dz;
          if(cx<x0-1||cz<z0-1||cx>x0+span+1||cz>z0+span+1)continue;
          ctx.save();
          ctx.translate(cx,cz);ctx.rotate(Math.atan2(dz,dx));ctx.scale(reach,radius);
          const damp=ctx.createRadialGradient(0,0,0,0,0,1);
          damp.addColorStop(0,preset.mood.wet?'rgba(38,34,31,.48)':'rgba(52,38,25,.31)');
          damp.addColorStop(1,'rgba(52,38,25,0)');
          ctx.fillStyle=damp;ctx.fillRect(-1,-1,2,2);
          ctx.restore();
        }
      }
    }
    yield;
    // under water goes back to the riverbed colour (so no road is painted under a bridge)
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(wetCanvas, -half, -half, scene.size, scene.size);
  };
}

// Grain for close views. Fine light and dark is multiplied onto the ground picture (1 pixel = about 10 cm).
function detailTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d'), small = document.createElement('canvas'); small.width = small.height = 32;
  const sctx = small.getContext('2d'), blot = sctx.createImageData(32, 32), random = rng(77);
  for (let i = 0; i < blot.data.length; i += 4) { blot.data[i] = blot.data[i + 1] = blot.data[i + 2] = 90 + random() * 75; blot.data[i + 3] = 255; }
  sctx.putImageData(blot, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(small, 0, 0, S, S);
  const image = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < image.data.length; i += 4) { const v = random(); image.data[i] = 255 * (v < 0.06 ? 0.15 : v > 0.95 ? 0.95 : 0.38 + v * 0.26); }
  ctx.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
// Ground finish: grain, stains (signs of use), drifting cloud shadows, puddles on rainy days
function addGroundDetail(material, detail, { roadMask, clouds = 0, puddles = 0, afterRain = false, near = null, night = 0, reflection = null } = {}) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uDetail: { value: detail }, uLifeTime: lifeTime, uClouds: { value: clouds }, uPuddles: { value: puddles }, uDrying: { value: afterRain ? 1 : 0 }, uNightDim: { value: night } });
    if (near) Object.assign(shader.uniforms, { uNearMap: near.map, uNearRect: near.rect, uMidMap: near.midMap, uMidRect: near.midRect });
    shader.vertexShader = 'varying vec2 vGroundXZ;\nvarying float vGroundUp;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGroundXZ = position.xz; vGroundUp = normal.y;');
    shader.fragmentShader = 'uniform sampler2D uDetail;\nuniform float uLifeTime, uClouds, uPuddles, uDrying, uNightDim;\nvarying vec2 vGroundXZ;\nvarying float vGroundUp;\nfloat groundPuddle = 0.0, streetWet = 0.0, wetGrain = 0.0;\n' + (near ? 'uniform sampler2D uNearMap, uMidMap;\nuniform vec4 uNearRect, uMidRect;\n' : '') + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      ${near ? `{ vec2 muv = (vGroundXZ - uMidRect.xy) / uMidRect.z;                         // a little further out, medium detail
        float mk = uMidRect.w * smoothstep(0.0, 0.1, min(min(muv.x, 1.0 - muv.x), min(muv.y, 1.0 - muv.y)));
        if (mk > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uMidMap, muv).rgb, mk);
        vec2 nuv = (vGroundXZ - uNearRect.xy) / uNearRect.z;                      // underfoot, switch to the finely repainted picture (fading back to the base picture at its edges)
        float nk = uNearRect.w * smoothstep(0.0, 0.1, min(min(nuv.x, 1.0 - nuv.x), min(nuv.y, 1.0 - nuv.y)));
        if (nk > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uNearMap, nuv).rgb, nk); }` : ''}
      // By night colour drains out of the ground: a lawn is a dark patch, not a green one (grass kept its daytime green under the moonlight
      // and, being paler than asphalt, seemed to glow from above).
      if (uNightDim > 0.0) { float nl = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(nl) * vec3(0.86, 0.94, 1.08), 0.62 * uNightDim) * mix(1.0, 0.42 + 0.58 * (1.0 - smoothstep(0.12, 0.55, nl)), uNightDim); }
      diffuseColor.rgb *= 0.80 + 0.40 * texture2D(uDetail, vGroundXZ * 0.61).r + 0.15 * (texture2D(uDetail, vGroundXZ * 0.047 + 0.31).g - 0.5) + 0.10 * (texture2D(uDetail, vGroundXZ * 0.23 + 0.57).g - 0.5);
      float stain = smoothstep(0.52, 0.66, texture2D(uDetail, vGroundXZ * 0.021 + 0.7).g) * smoothstep(0.40, 0.62, texture2D(uDetail, vGroundXZ * 0.093 + 0.2).g);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.71, 0.66), stain);
      vec2 drift = vec2(uLifeTime * 1.6, uLifeTime * 0.7);
      float cloud = texture2D(uDetail, (vGroundXZ + drift) * 0.0016).g * 0.65 + texture2D(uDetail, (vGroundXZ + drift * 1.3) * 0.0043 + 0.4).g * 0.35;
      diffuseColor.rgb *= 1.0 - uClouds * smoothstep(0.525, 0.6, cloud);
      #ifdef STREET_MATERIAL
        // One classification sample for puddles, surface detail and shade.
        vec4 roadMaskSample=texture2D(roadClass,vGroundXZ/townSpan+.5);
        if(uPuddles>.0){
          vec3 paving=roadMaskSample.rgb;
          vec2 mottling=texture2D(uDetail,vGroundXZ*.032+.13).rg;
          vec2 broken=texture2D(uDetail,vGroundXZ*.143+.7).rg;
          wetGrain=broken.r-.5;
          // Rut depth follows the road mask. Suppress standing water on steep grades.
          float levelArea=smoothstep(.982,.9998,vGroundUp);
          float basin=.68*mottling.g+.32*broken.g+.026*paving.g+.052*wetGrain;
          float seal=clamp(paving.r+.42*paving.b,0.,1.);
          // After rain the crown and steep bits shed water first.
          // Keep the existing depressions and wheel tracks connected.
          float shed=uDrying*(1.-.72*paving.g)*(.045+.058*(1.-levelArea)+.038*mottling.r);
          basin-=shed*(1.-smoothstep(.54,.66,basin));
          float rain=smoothstep(.365,.58,basin);
          float pools=smoothstep(.529,.589,basin)*levelArea;
          // A thin damp rim persists where a puddle meets rough paving.
          float rim=rain*(1.-pools)*(.07+.09*broken.r);
          streetWet=seal*(.17+.66*rain+rim)*(.52+.48*levelArea);
          float outlet=smoothstep(.62,.95,min(paving.r,paving.b));
          groundPuddle=pools*seal*(1.-outlet);
          streetWet=mix(streetWet,.54*levelArea,outlet);
          streetWet*=1.-uDrying*.81*(1.-rain)*(1.-outlet);
          diffuseColor.rgb*=1.-.18*streetWet;
        }
      #else
      groundPuddle = uPuddles * smoothstep(0.55, 0.60, texture2D(uDetail, vGroundXZ * 0.031 + 0.13).g * 0.7 + texture2D(uDetail, vGroundXZ * 0.11).g * 0.3) * smoothstep(0.992, 0.999, vGroundUp);
      #endif
      diffuseColor.rgb *= 1.0 - 0.45 * groundPuddle;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.085, groundPuddle);\n#ifdef STREET_MATERIAL\n  roughnessFactor=mix(roughnessFactor,.83,uDrying*uPuddles*roadMaskSample.r*(1.-smoothstep(.03,.53,streetWet))*(1.-groundPuddle));\n#endif\n')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor *= 1.-groundPuddle;');
    if (reflection) {
      Object.assign(shader.uniforms,reflection);
      shader.vertexShader='varying vec3 vWetSite;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWetSite=position;');
      shader.fragmentShader=`varying vec3 vWetSite;
        uniform float uWetLevel,uReflStrength;
        uniform sampler2D uRefl;
        uniform mat4 uReflMatrix;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        #ifdef STREET_MATERIAL
        // Project onto the local water plane, limiting parallax on sloping streets.
        vec3 wetRay=cameraPosition-vWetSite;
        float relief=abs(vWetSite.y-uWetLevel);
        float mask=max(groundPuddle,streetWet*.78);
        float wetMask=mask*uReflStrength*(1.-smoothstep(.19,1.38,relief));
        #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
          // Lightweight fallback uses the current sky probe instead of
          // rendering the city a second time. Avoid a dark, matte road
          // when the per-frame budget disables the mirror.
          if(uReflStrength<0. && mask>.01){
            vec3 ray=normalize(-wetRay);
            ray.y=abs(ray.y);
            float atAngle=pow(1.-ray.y,3.);
            vec3 probe=textureCubeUV(envMap,ray,.51-.24*groundPuddle).rgb;
            float energy=(.068+.23*atAngle)*mask;
            outgoingLight=mix(outgoingLight,probe*.68,energy);
          }
        #endif
        if(wetMask>.003) {
          vec4 projected=uReflMatrix*vec4(vWetSite,1.);
          vec2 uvWet=projected.xy/max(.001,projected.w);
          vec2 edgeWet=min(uvWet,1.-uvWet);
          float fade=smoothstep(.001,.036,min(edgeWet.x,edgeWet.y));
          vec2 grit=texture2D(uDetail,vGroundXZ*.67).rg-.5;
          float film=1.-groundPuddle;
          float micro=clamp(.5+wetGrain*2.4+grit.y*.8,0.,1.);
          float distort=mix(.15,1.05+.75*micro,film);
          uvWet+=vec2(grit.x*.011+wetGrain*.006,grit.y*.052+wetGrain*.034)*distort;
          vec2 spread=vec2(.00055+.0016*film,.0018+(.012+.017*micro)*film);
          vec3 glint=texture2D(uRefl,uvWet).rgb*.44;
          glint+=.20*(texture2D(uRefl,uvWet+spread).rgb+texture2D(uRefl,uvWet-spread).rgb);
          glint+=.08*(texture2D(uRefl,uvWet+spread*2.7).rgb+texture2D(uRefl,uvWet-spread*2.7).rgb);
          float grazing=1.-clamp(normalize(wetRay).y,0.,1.);
          float fresnel=.025+.975*pow(grazing,5.);
          float reflectance=mix(.09,.22,groundPuddle)+.77*fresnel+.16*grazing;
          reflectance*=mix(1.24,.78+.44*micro,film);
          outgoingLight=mix(outgoingLight,glint*1.18,wetMask*fade*min(.94,reflectance));
        }
        #else
        float wetMask=groundPuddle*uReflStrength*(1.-smoothstep(.08,.56,abs(vWetSite.y-uWetLevel)));
        if(wetMask>.005) {
          vec4 uvh=uReflMatrix*vec4(vWetSite,1.);
          vec2 pos=uvh.xy/max(.0001,uvh.w);
          float fade=smoothstep(.0,.04,min(min(pos.x,pos.y),min(1.-pos.x,1.-pos.y)));
          float ripple=texture2D(uDetail,vGroundXZ*.47).r-.5;
          float aggregate=texture2D(uDetail,vGroundXZ*1.53).r-.5;
          // A wet film breaks reflections up more than a deep puddle.
          float film=1.-groundPuddle;
          pos+=vec2(.002,.008)*ripple+vec2(.002,.006)*aggregate+
               vec2(.012,.044)*film*aggregate;
          vec3 glint=texture2D(uRefl,pos).rgb;
          vec2 spread=vec2(.0006,.002+.004*abs(aggregate));
          glint=.52*glint+.24*(texture2D(uRefl,pos+spread).rgb+texture2D(uRefl,pos-spread).rgb);
          vec3 wetView=normalize(cameraPosition-vWetSite);
          float grazing=1.-clamp(dot(normalize(inverseTransformDirection(normal,viewMatrix)),wetView),0.,1.);
          float fresnel=.021+.979*pow(grazing,5.);
          outgoingLight=mix(outgoingLight,glint,wetMask*fade*min(.94,.085+.93*fresnel+.19*grazing*grazing));
        }
        #endif
        #include <opaque_fragment>`);
    }
  };
  material.customProgramCacheKey = () => 'ground-detail-5' + (reflection ? '-wet' : '') + (near ? '-near' : '');
  material.userData.detail = detail;
  if (roadMask) scannedSurface(material, false, roadMask);
  return material;
}

export function buildGround(scene, preset, surface, options = {}, paint=groundPainter(scene,preset,surface)) {
  let { tiles, tilePixels = 2048 } = options;
  const group = new THREE.Group(); group.name = 'Ground';
  // Keep GPU targets out of userData: only the physical town is exported to GLB.
  const reflection = preset.architecturalDetail && preset.mood.wet ? {
    uRefl: {value:null}, uReflMatrix:{value:new THREE.Matrix4()},
    uWetLevel:{value:0}, uReflStrength:{value:0}
  } : null;
  group.wetReflection=reflection;
  const { n, step, heights } = surface.terrain, half = scene.size / 2, G = preset.ground;
  tiles = tiles || Math.max(1, Math.min(4, Math.ceil(scene.size / 240)));
  // Classify roads independently of their paint, so cracks stop at kerbs.
  let mask;
  const roadMask = () => {
    if (mask) return mask;
    const canvas = document.createElement('canvas');
    const size = Math.min(2048, Math.ceil(scene.size * 4));
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.scale(size / scene.size, size / scene.size);
    ctx.translate(half, half);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.fillStyle = '#000';
    ctx.fillRect(-half,-half,scene.size,scene.size);
    const court=surface.courts?.[0];
    if(court){
      paintCourt(ctx,court,true);
      for(const area of scene.areas){
        ctx.beginPath();
        for(const ring of area.rings){
          ring.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();
        }
        ctx.fillStyle='#000';ctx.fill('evenodd');
      }
    }
    const paintBand = (points,width,color) => {
      ctx.strokeStyle = color;
      ctx.beginPath();
      points.forEach(([x,z],i) => i ? ctx.lineTo(x,z) : ctx.moveTo(x,z));
      ctx.lineWidth = width;
      ctx.stroke();
    };
    surface.trailBed?.paint(paintBand);
    // RGB = carriageway, wheel paths, sidewalk. Cross streets cut into the sidewalk.
    const roads = scene.roads.filter(r=>!r.tram && !r.bridge && preset.roads[r.kind]?.surface === 'asphalt');
    for(const r of roads) if(r.sidewalk) paintBand(r.points,r.width+2*r.sidewalk,'#00f');
    for(const r of roads) paintBand(r.points,r.width,'#f00');
    for(const r of roads){
      if(r.width<3.2 || r.points.length<2)continue;
      const lanes=Math.min(6,Math.max(1,Math.round(r.width/3.5)));
      for(let j=0;j<lanes;j++){
        const centre=r.width*((j+.5)/lanes-.5);
        for(const side of [-1,1]){
          const path=offsetLine(r.points,centre+.72*side);
          paintBand(path,.72,'#ff5300');
          paintBand(path,.39,'#ffce00');
        }
      }
    }
    if(surface.apron){
      ctx.save();ctx.fillStyle='#f00';ctx.beginPath();
      for(const [x,z] of surface.apron.ring)ctx.lineTo(x,z);
      ctx.closePath();ctx.fill();ctx.restore();
    }
    // Encode a draining apron in the existing road mask. High blue
    // with a full red channel is never a wheel track or a sidewalk.
    if(reflection)for(const [x,z,dx,dz] of surface.grateFrames||[]){
      ctx.save();ctx.translate(x,z);ctx.rotate(Math.atan2(dz,dx));
      ctx.fillStyle='#f0f';ctx.fillRect(-.42,-.17,.84,.34);ctx.restore();
    }
    // Use the spare alpha channel for contact with walls, independent of
    // street orientation. Exclude raised parts, bridges and landmark pads.
    ctx.save();
    ctx.globalCompositeOperation='destination-out';
    for(const b of scene.buildings){
      if(b.minHeight>0||b.style?.hide||surface.overheadParts?.has(b))continue;
      ctx.beginPath();
      for(const ring of b.rings){
        ring.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));
        ctx.closePath();
      }
      for(const [width,opacity] of [[2.3,.09],[1.18,.15],[.54,.33]]){
        ctx.lineWidth=width;ctx.globalAlpha=opacity;ctx.stroke();
      }
    }
    ctx.restore();
    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = false;
    detail.addEventListener('dispose', () => tex.dispose());
    mask = { roadClass: { value: tex }, townSpan: { value: scene.size },
      courtBasis:{value:court?new THREE.Vector4(court.x,court.z,court.ux,court.uz):new THREE.Vector4(0,0,1,0)} };
    return mask;
  };

  const stationTiles=[];
  if(surface.stationSquare)group.finishStation=()=>{
    for(const {texture,x0,z0,span} of stationTiles){
      const ctx=texture.image.getContext('2d'),scale=texture.image.width/span;
      ctx.save();ctx.setTransform(scale,0,0,scale,-x0*scale,-z0*scale);
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      paintStation(ctx,surface.stationSquare,x0,z0,span);
      ctx.restore();texture.needsUpdate=true;
    }
    stationTiles.length=0;
    delete group.finishStation;
  };
  const cells = n - 1, detail = detailTexture();
  // Fine pictures for close range. The base picture is about 10 cm per pixel, so white lines and paving blur when seen up close.
  // The area around the player is repainted by the same painter at a finer scale and swapped in by the ground shader; it is repainted when the player moves away.
  const makeLevel = span => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = options.nearPixels || 2048; const texture = toTexture(canvas, { repeat: false }); return { span, canvas, ctx: canvas.getContext('2d'), texture, rect: new THREE.Vector4(0, 0, span, 0), at: null }; };
  const levels = [makeLevel(36), makeLevel(130)];                       // underfoot (under 2 cm per pixel) and beyond (about 6 cm)
  const near = { map: { value: levels[0].texture }, rect: { value: levels[0].rect }, midMap: { value: levels[1].texture }, midRect: { value: levels[1].rect } };
  group.userData.levels = levels;
  const finishPaint=job=>{while(!job.next().done){ /* initial texture or teleport */ }};
  group.userData.update = options.near===false ? ()=>{} : groundUpdates(levels,paint);
  for (let ty = 0; ty < tiles; ty++) for (let tx = 0; tx < tiles; tx++) {
    const c0 = Math.round(tx * cells / tiles), c1 = Math.round((tx + 1) * cells / tiles), r0 = Math.round(ty * cells / tiles), r1 = Math.round((ty + 1) * cells / tiles);
    const x0 = c0 * step - half, z0 = r0 * step - half, spanX = (c1 - c0) * step, spanZ = (r1 - r0) * step, span = Math.max(spanX, spanZ);
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = tilePixels;
    finishPaint(paint(canvas.getContext('2d'), x0, z0, span, tilePixels));
    const texture = toTexture(canvas, { repeat: false });
    if(surface.stationSquare)stationTiles.push({texture,x0,z0,span});
    const w = c1 - c0 + 1, h = r1 - r0 + 1, pos = new Float32Array(w * h * 3), uv = new Float32Array(w * h * 2), index = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
      const i = r * w + c, gi = (r0 + r) * n + c0 + c;
      pos[i * 3] = x0 + c * step; pos[i * 3 + 1] = heights[gi]; pos[i * 3 + 2] = z0 + r * step;
      uv[i * 2] = c * step / span; uv[i * 2 + 1] = r * step / span;
      if (c + 1 < w && r + 1 < h) index.push(i, i + w, i + 1, i + 1, i + w, i + w + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(index);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, addGroundDetail(new THREE.MeshStandardMaterial({ map: texture, roughness: preset.mood.wet ? 0.32 : 0.95, metalness: preset.mood.wet ? 0.12 : 0 }), detail, { roadMask, clouds: preset.mood.night || preset.mood.precipitation ? 0 : preset.conditions?.weather === 'cloudy' ? 0.1 : 0.22, puddles: preset.mood.wet ? 1 : 0, afterRain: preset.conditions?.weather === 'after', reflection, near, night: preset.mood.night ? 1 : 0 }));
    mesh.name = `Terrain ${tx}-${ty}`; mesh.receiveShadow = true;
    group.add(mesh);
  }
  // sides of the diorama (the base)
  const batch = new Batch(), floor = heights.reduce((m, v) => (v < m ? v : m), Infinity) - 6;   // (not Math.min(...heights): a large town has more heights than a call can take arguments)
  const edge = (i0, di) => { for (let k = 0; k < n - 1; k++) {
    const a = i0 + k * di, b = a + di, ax = (a % n) * step - half, az = Math.floor(a / n) * step - half, bx = (b % n) * step - half, bz = Math.floor(b / n) * step - half;
    batch.quad('base', [ax, floor, az], [bx, floor, bz], [bx, heights[b], bz], [ax, heights[a], az]);
  } };
  edge(0, 1); edge(n * (n - 1), 1); edge(0, n); edge(n - 1, n);
  addAll(group, batch.meshes(() => new THREE.MeshStandardMaterial({ color: G.base, roughness: 1, side: THREE.DoubleSide }), { castShadow: false }));
  return group;
}

import {reflectingCourt,formalReflection} from './style/calm-water.js';
import {kyokoMask} from './style/kyoko-pond.js';
export function buildWater(scene, preset, surface) {
  const { n, step, sheet, wetV } = surface.terrain, half = scene.size / 2, pos = [], uv = [], flow = [];
  // Flow direction: water flows the way its surface (a smoothed sheet from the elevations) falls. A pond or moat that is nearly level does not flow.
  const fx = new Float32Array(n * n), fz = new Float32Array(n * n), ok = k => !Number.isNaN(sheet[k]);
  let gx = 0, gz = 0, count = 0;
  for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) {
    const i = r * n + c;
    if (!ok(i)) continue;
    const dx = ok(i - 1) && ok(i + 1) ? (sheet[i + 1] - sheet[i - 1]) / (2 * step) : 0, dz = ok(i - n) && ok(i + n) ? (sheet[i + n] - sheet[i - n]) / (2 * step) : 0;
    fx[i] = -dx; fz[i] = -dz; gx -= dx; gz -= dz; count++;
  }
  for (let pass = 0; pass < 6; pass++) {                                 // smooth the flow (so bumps in the bank do not disturb the direction)
    const px = fx.slice(), pz = fz.slice();
    for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) { const i = r * n + c; if (!ok(i)) continue; let sx = px[i] * 2, sz = pz[i] * 2, w = 2; for (const k of [i - 1, i + 1, i - n, i + n]) if (ok(k)) { sx += px[k]; sz += pz[k]; w++; } fx[i] = sx / w; fz[i] = sz / w; }
  }
  const overall = count ? Math.hypot(gx, gz) / count : 0;                // overall slope
  for (let i = 0; i < n * n; i++) {
    if (!ok(i)) continue;
    let x = fx[i], z = fz[i], slope = Math.hypot(x, z);
    if (slope < 0.0015 && overall > 0.0006) { x = gx / count; z = gz / count; slope = overall; }        // where the slope is slight, follow the river's overall direction
    const speed = slope < 0.0006 ? 0 : Math.min(1, 0.35 + Math.sqrt(slope) * 2.2);
    fx[i] = slope ? x / slope * speed : 0; fz[i] = slope ? z / slope * speed : 0;
  }
  const flowAt = (x, z) => { const c = Math.max(0, Math.min(n - 1, Math.round((x + half) / step))), r = Math.max(0, Math.min(n - 1, Math.round((z + half) / step))), i = r * n + c; return [fx[i], fz[i], ok(i) && wetV[i] ? sheet[i] : NaN]; };
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) {
    const i = r * n + c, ids = [i, i + n, i + 1, i + 1, i + n, i + n + 1];
    if (!(wetV[i] || wetV[i + 1] || wetV[i + n] || wetV[i + n + 1])) continue;
    if (ids.some(k => Number.isNaN(sheet[k]))) continue;
    for (const k of ids) { const x = (k % n) * step - half, z = Math.floor(k / n) * step - half; pos.push(x, sheet[k], z); uv.push(x / 9, z / 9); flow.push(fx[k], fz[k]); }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2));
  g.computeVertexNormals();
  const map = waterTexture(scene.water.some(w => w.kind === 'ocean') ? (preset.water.seaColor || '#4f8dab') : preset.water.color);   // the sea is bluer than a river, but not ink: seen from the air it is a soft grey-blue
  const ripple = rippleNormal(); ripple.repeat.set(2.3, 2.3);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, normalMap: ripple, normalScale: new THREE.Vector2(0.55, 0.55), transparent: true, opacity: Math.min(1, preset.water.opacity + 0.06), roughness: 0.07, metalness: 0.1, envMapIntensity: 1.6, depthWrite: false }));
  if (preset.mood?.night) mesh.material.color.set('#3b4963');      // by night water is dark, with only the lights and the sky in it (it kept its daytime turquoise)
  mesh.name = 'Water'; mesh.receiveShadow = true; mesh.renderOrder = 1;
  mesh.userData.flow = map; mesh.userData.ripple = ripple;
  let sumY = 0; for (let i = 1; i < pos.length; i += 3) sumY += pos[i];
  mesh.userData.level = surface.terrain.ocean?.y ?? sumY / (pos.length / 3);
  mesh.distanceInView=waterView(g.attributes.position.array);
  const court=preset.architecturalDetail && reflectingCourt(mesh,surface.formalPools,!!preset.mood?.night);
  // reflection (each frame play.js hands in the picture from a camera mirrored in the water surface)
  // The water is shown only where the map has water. The ground is a 2 m mesh, so beside a narrow canal it dips below the water level for a metre or two
  // past the real bank, and a plain flat sheet would flood that strip (and the feet of the houses along it). A mask made from the water cells cuts it off there.
  const wetGrid = surface.wet, wn = wetGrid.n, wide = new Uint8Array(wn * wn), soft = new Uint8Array(wn * wn);
  wide.set(wetGrid.data.map(v => (v ? 1 : 0)));
  for (let r = 0; r < wn; r++) for (let c = 0; c < wn; c++) { let sum = 0, count = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = Math.min(wn - 1, Math.max(0, r + dr)), cc = Math.min(wn - 1, Math.max(0, c + dc)); sum += wide[rr * wn + cc]; count++; } soft[r * wn + c] = Math.round(255 * sum / count); }
  // Reuse the shore mask sampler. G stores metres from surveyed sand,
  // including the wet side of the beach. Inland rivers pay no extra cost.
  // The sand exposed underneath over-water galleries at low tide is
  // still mapped. Give their sheltered inlet a quieter surface.
  const inlet=preset.architecturalDetail&&[...(surface.publicRoofs?.values()||[])].some(r=>r.source==='marine');
  if(inlet){
    mesh.material.defines={...mesh.material.defines,TIDAL_INLET:1};
    mesh.material.normalScale.set(.31,.37);
    mesh.material.roughness=.118;
    mesh.material.envMapIntensity=1.11;
    if(!preset.mood?.night)mesh.material.color.set('#789694');
  }
  const surf=preset.architecturalDetail && !inlet && scene.water.some(w=>w.kind==='ocean') &&
    scene.areas.some(a=>a.kind==='sand');
  let mask=soft;
  if(surf){
    const beach=distanceField(surface.grid,c=>c===C.SAND);
    mask=new Uint8Array(2*soft.length);
    for(let i=0;i<soft.length;i++){
      mask[2*i]=soft[i]; mask[2*i+1]=Math.min(255,Math.round(beach[i]*8));
    }
    mesh.material.defines={...mesh.material.defines,BEACH_SURF:1};
  }
  // Only the complete mapped Kyoko-chi uses the spare G channel, in a
  // scene where no coast/formal-court shader already owns the local styling.
  const kyoko=!surf&&!inlet&&!court&&kyokoMask(scene,wetGrid);
  if(kyoko){
    mask=new Uint8Array(2*soft.length);
    for(let i=0;i<soft.length;i++){mask[2*i]=soft[i];mask[2*i+1]=kyoko[i];}
    mesh.material.defines={...mesh.material.defines,KYOKO_POND:1};
  }
  const wetMask = new THREE.DataTexture(mask, wn, wn, surf||kyoko?THREE.RGFormat:THREE.RedFormat); wetMask.magFilter = wetMask.minFilter = THREE.LinearFilter; wetMask.needsUpdate = true;
  const reflection = mesh.userData.reflection = { uRefl: { value: null }, uReflMatrix: { value: new THREE.Matrix4() }, uReflStrength: { value: 0 }, uWetMask: { value: wetMask }, uWetSize: { value: wetGrid.size } };
  mesh.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, reflection, { uLifeTime: lifeTime });
    shader.vertexShader = 'uniform mat4 uReflMatrix;\nattribute vec2 aFlow;\nvarying vec4 vReflCoord;\nvarying vec2 vFlow;\nvarying vec2 vWetUv;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vReflCoord = uReflMatrix * modelMatrix * vec4(transformed, 1.0); vFlow = aFlow; vWetUv = (modelMatrix * vec4(transformed, 1.0)).xz;');
    // Flow: the water pattern is carried along the flow. Two phases are cross-faded so the pattern is handed on before it stretches too far
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      float flowT = uLifeTime * 0.3, flowA = fract(flowT), flowB = fract(flowT + 0.5);
      vec2 flowStep = vFlow * 0.62;
      #ifdef KYOKO_POND
        float calmK=texture2D(uWetMask,vWetUv/uWetSize+0.5).g;
        flowStep*=1.0-.94*calmK;
      #endif
      vec4 flowColor = mix(texture2D(map, vMapUv - flowStep * flowA), texture2D(map, vMapUv - flowStep * flowB + 0.37), abs(1.0 - 2.0 * flowA));
      float streak = smoothstep(0.62, 0.9, flowColor.g) * length(vFlow);                   // fast water shows white streaks
      #ifdef KYOKO_POND
        streak*=1.0-calmK;
      #endif
      diffuseColor *= flowColor; diffuseColor.rgb += streak * 0.10;
      #ifdef KYOKO_POND
        // Approximate a shaded garden's fresh water, not a measured colour.
        // Leave ambient/weather lighting and the existing reflection intact.
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.050,.075,.046)*(.86+.20*flowColor.g),calmK);
      #endif
      float wetK = texture2D(uWetMask, vWetUv / uWetSize + 0.5).r; if (wetK < 0.3) discard; diffuseColor.a *= smoothstep(0.3, 0.55, wetK);`);
    shader.fragmentShader = 'uniform sampler2D uRefl, uWetMask;\nuniform float uReflStrength, uLifeTime, uWetSize;\nvarying vec4 vReflCoord;\nvarying vec2 vFlow;\nvarying vec2 vWetUv;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uReflStrength > 0.0) {
        vec2 ruv = vReflCoord.xy/vReflCoord.w;
        #ifdef TIDAL_INLET
          float ripples=sin(vWetUv.x*3.81+vWetUv.y*6.28+uLifeTime*1.8);
          float farRipples=1.-smoothstep(1.,6.,length(fwidth(vWetUv)));
          ruv+=normal.xy*vec2(.013,.047)+vec2(.0008,.0025)*ripples*farRipples;
        #else
          #ifdef KYOKO_POND
            ruv+=normal.xy*mix(.035,.008,calmK);
          #else
            ruv+=normal.xy*.035;
          #endif
        #endif
        vec3 mirrored = texture2D(uRefl, clamp(ruv, 0.002, 0.998)).rgb;
        float fres = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 2.0);
        float k = uReflStrength * (0.22 + 0.78 * fres);
        #ifdef KYOKO_POND
          k=mix(k,min(1.,.10*uReflStrength+k*1.14),calmK);
        #endif
        #ifdef TIDAL_INLET
          k=min(1.,.11*uReflStrength+k*1.14);
          diffuseColor.rgb*=.76;
        #endif
        totalEmissiveRadiance += mirrored * k * 0.85;
        diffuseColor.rgb *= 1.0 - 0.6 * k;
      }
      #ifdef BEACH_SURF
        vec2 p=vWetUv;
        float d=texture2D(uWetMask,p/uWetSize+.5).g*31.875;
        float t=uLifeTime;
        float swell=sin(dot(p,vec2(.19,.29))+t*.71)+.43*sin(dot(p,vec2(.77,-.32))-t*.8);
        float chop=sin(dot(p,vec2(1.54,2.21))+.91*t)+.75*sin(dot(p,vec2(3.6,-2.42))-t);
        float phase=d*1.34+t*1.83+1.32*swell+normal.x*1.84+.24*chop;
        float fade=(1.-smoothstep(10.,26.,d))*(1.-smoothstep(.46,.51,max(abs(p.x),abs(p.y))/uWetSize));
        float crest=smoothstep(.61,.99,cos(phase))*(1.-smoothstep(.35,2.8,fwidth(phase)));
        float surfBand=1.-smoothstep(.65,2.55,d+.4*swell);
        float foam=fade*max(surfBand,crest*(.64+.32*sin(phase*.45+swell)));
        foam*=clamp(.46+1.27*normal.x+.33*chop+.26*swell,.036,1.);
        // Blue-green shallows absorb less light than the shelf offshore.
        float shallow=fade*(.88+.12*swell);
        diffuseColor.rgb*=mix(vec3(.61,.79,.95),vec3(.63,1.18,1.11),shallow);
        totalEmissiveRadiance*=mix(.57,.46,shallow)*(.94+.09*swell);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.86,.88),foam*.85);
        diffuseColor.a=mix(diffuseColor.a,1.,.44+.48*foam);
      #endif
      `);
    if(inlet)shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
      '#ifdef USE_FOG\n'+
      'float inletHaze = 1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*.61);\n'+
      'gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.59,.704,.771),inletHaze);\n'+
      '#endif');
    formalReflection(shader,court);
  };
  mesh.material.customProgramCacheKey = () => (inlet?'water-tidal-inlet':surf?'water-beach':'water-mirror-flow')+(court?'-court':'')+(kyoko?'-kyoko':'');
  // Foam and leaves drifting on the surface, so the direction and speed of the flow can be seen
  const flecks = 360, fp = new Float32Array(flecks * 3), age = new Float32Array(flecks), wetList = [];
  for (let i = 0; i < n * n; i++) if (wetV[i] && ok(i) && (fx[i] || fz[i])) wetList.push(i);
  if (wetList.length) {
    const place = k => { const i = wetList[Math.floor(Math.random() * wetList.length)]; fp[k * 3] = (i % n) * step - half + (Math.random() - 0.5) * step; fp[k * 3 + 1] = sheet[i] + 0.04; fp[k * 3 + 2] = Math.floor(i / n) * step - half + (Math.random() - 0.5) * step; age[k] = 4 + Math.random() * 10; };
    for (let k = 0; k < flecks; k++) place(k);
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 16; const dctx = dot.getContext('2d'), dg = dctx.createRadialGradient(8, 8, 0, 8, 8, 8); dg.addColorStop(0, 'rgba(255,255,255,1)'); dg.addColorStop(1, 'rgba(255,255,255,0)'); dctx.fillStyle = dg; dctx.fillRect(0, 0, 16, 16);
    const points = new THREE.Points(fg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: '#f4fbff', size: 0.34, transparent: true, opacity: 0.6, depthWrite: false }));
    points.name = 'Water flecks'; points.frustumCulled = false; mesh.add(points);
    mesh.userData.update = dt => {
      for (let k = 0; k < flecks; k++) {
        const [vx, vz, level] = flowAt(fp[k * 3], fp[k * 3 + 2]);
        if (Number.isNaN(level) || (age[k] -= dt) <= 0) { place(k); continue; }
        fp[k * 3] += vx * 1.9 * dt; fp[k * 3 + 2] += vz * 1.9 * dt; fp[k * 3 + 1] = level + 0.04;
      }
      fg.attributes.position.needsUpdate = true;
    };
  }
  mesh.userData.flowAt = flowAt;
  return mesh;
}

// Kerbs. A low row of stones between sidewalk and carriageway on roads that have sidewalks (the ground is one surface, so this alone is 3D to show the step).
export function buildKerbs(scene, preset, surface) {
  const batch = new Batch(), junctions = findJunctions(scene), half = scene.size / 2 - 1, SIDEWALK = 12;
  const beds=preset.architecturalDetail?kerbBeds(surface,batch):null;
  for (const road of scene.roads) {
    if (!road.sidewalk || road.bridge) continue;
    const samples = walkPolyline(road.points, 2.5);
    for (const side of [-1, 1]) for (let i = 1; i < samples.length; i++) {
      const [ax, az, adx, adz] = samples[i - 1], [bx, bz, bdx, bdz] = samples[i], o = side * (road.width / 2 + 0.09);
      const pa = [ax - adz * o, az + adx * o], pb = [bx - bdz * o, bz + bdx * o], mx = (pa[0] + pb[0]) / 2, mz = (pa[1] + pb[1]) / 2, len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      const ox = -((adz + bdz) / 2) * side * 0.5, oz = ((adx + bdx) / 2) * side * 0.5;
      if (len < 0.5 || Math.abs(mx) > half || Math.abs(mz) > half || surface.grid.at(mx + ox, mz + oz) !== SIDEWALK || surface.deck.at(mx, mz) || junctions.near(mx, mz, 1.2)) continue;
      // A kerb stone follows the slope of the road. (It used to be a level box at the average height, so on a hill each stone stuck out at one end and sank at the other.)
      const dx = (pb[0] - pa[0]) / len, dz = (pb[1] - pa[1]) / len, px = -dz * 0.09, pz = dx * 0.09, e = 0.02;
      for(const [lo,hi] of beds?.spans(...pa,dx,dz,len,side,road.sidewalk)??[[0,len]]){
        if(lo===0&&hi>.4)beds?.verge(...pa,dx,dz,side);
        const A=[pa[0]+dx*(lo-e),pa[1]+dz*(lo-e)],B=[pb[0]+dx*(hi-len+e),pb[1]+dz*(hi-len+e)];
        const ya=surface.heightAt(...A),yb=surface.heightAt(...B);
        const corner = (q, y, sy, sz) => [q[0] + px * sz, y + 0.045 + 0.075 * sy, q[1] + pz * sz], uv = [0, 1, 1, 0];
        if(preset.architecturalDetail){
          // Chamfer both arrises. Shade the toe more on the traffic side.
          const stone=.92+.075*Math.sin(mx*2.12+mz*.83);
          const end=(q,y,k)=>[corner(q,y,-1,k),corner(q,y,.8,k),corner(q,y,1,k*.83)];
          for(const k of [1,-1]){
            const a=end(A,ya,k),b=end(B,yb,k),foot=stone*(k===side?.57:.37);
            if(k===-1)for(let n=0;n<3;n++)[a[n],b[n]]=[b[n],a[n]];
            batch.quad('kerb',a[0],b[0],b[1],a[1],uv,[foot,foot,stone,stone]);
            batch.quad('kerb',a[1],b[1],b[2],a[2],uv,[stone,stone,1,1]);
          }
          batch.quad('kerb',corner(A,ya,1,.83),corner(B,yb,1,.83),corner(B,yb,1,-.83),corner(A,ya,1,-.83),uv,[stone,stone,stone,stone]);
        }else{
          batch.quad('kerb', corner(A, ya, -1, 1), corner(B, yb, -1, 1), corner(B, yb, 1, 1), corner(A, ya, 1, 1), uv);
          batch.quad('kerb', corner(B, yb, -1, -1), corner(A, ya, -1, -1), corner(A, ya, 1, -1), corner(B, yb, 1, -1), uv);
          batch.quad('kerb', corner(A, ya, 1, 1), corner(B, yb, 1, 1), corner(B, yb, 1, -1), corner(A, ya, 1, -1), uv);
        }
        for(const [q,y,k] of [[A,ya,-1],[B,yb,1]]){
          if(k<0?lo===0:hi===len)continue;
          const shoulder=preset.architecturalDetail?.8:1;
          batch.quad('kerb',corner(q,y,-1,k),corner(q,y,-1,-k),corner(q,y,shoulder,-k),corner(q,y,shoulder,k));
          if(preset.architecturalDetail)batch.quad('kerb',corner(q,y,.8,k),corner(q,y,.8,-k),corner(q,y,1,-.83*k),corner(q,y,1,.83*k));
        }
      }
    }
  }
  // Follow the existing painted 60 x 36 cm grate. Leave the five
  // slots open. Share the kerb draw call and its vertex tint channel.
  for(const [x,z,dx,dz] of surface.grateFrames||[]){
    if(Math.max(Math.abs(x),Math.abs(z))>half)continue;
    const at=(u,v)=>{
      const a=x+dx*u-dz*v,b=z+dz*u+dx*v;
      return [a,surface.heightAt(a,b)+.014,b];
    };
    const bar=(a,b,l,r)=>{
      const A=at(a,l),B=at(a,r),C=at(b,r),D=at(b,l);
      batch.quad('kerb',A,B,C,D,undefined,[.21,.13,.13,.21]);
      const foot=([x,y,z])=>[x,y-.028,z];
      for(const [p,q] of [[A,B],[B,C],[C,D],[D,A]])
        batch.quad('kerb',q,p,foot(p),foot(q),undefined,[.12,.12,.05,.05]);
    };
    bar(-.3,.3,-.18,-.14);bar(-.3,.3,.14,.18);
    for(let i=0;i<6;i++)bar(i?-.195+.11*(i-1):-.3,i===5?.3:-.245+.11*i,-.14,.14);
  }
  // Inferred lawn edges share the road kerb batch. Only the straight
  // frontage has a surveyed path beside it. Keep the rear and ends open.
  for(const plot of surface.plantingPlots||[]){
    const front=plot.ring;
    for(let i=1;i<front.length/2;i++){
      const [x,z]=front[i-1],[u,v]=front[i],dx=u-x,dz=v-z;
      // Front samples are one metre apart. Reserve the full paved bay
      // including half a stone beyond both ends of its footprint.
      if(surface.restAreas?.some(b=>{
        const a=x+.5*dx-b.x,c=z+.5*dz-b.z,t=(c*b.dx-a*b.dz)*b.side;
        return Math.abs(a*b.dx+c*b.dz)<4.25&&t> -4.1&&t<2.5;
      }))continue;
      const h=surface.heightAt(x,z),k=surface.heightAt(u,v);
      if(Math.abs(h-k)>.11)continue;
      // 14 cm wide, 6 cm exposed, 12 mm chamfers and a 10 mm joint.
      const section=t=>[[-.07,-.045],[-.07,.048],[-.058,.06],[.058,.06],[.07,.048],[.07,-.045]]
        .map(([w,y])=>[x+dx*t-dz*w,h+(k-h)*t+y,z+dz*t+dx*w]);
      const a=section(.005),b=section(.995);
      for(let j=0;j<5;j++)batch.quad('kerb',a[j],a[j+1],b[j+1],b[j]);
      batch.quad('kerb',a[0],a[5],a[4],a[1]);
      batch.quad('kerb',b[1],b[4],b[5],b[0]);
      batch.quad('kerb',a[1],a[4],a[3],a[2]);
      batch.quad('kerb',b[2],b[3],b[4],b[1]);
    }
  }
  const group = new THREE.Group(); group.name = 'Kerbs';
  group.userData.beds=beds?.finish()??0;
  addAll(group, batch.meshes(key => new THREE.MeshStandardMaterial({ color: key.startsWith('c|')?key.slice(2):preset.ground.curb || '#b9b6ad', roughness: 0.9 }), { castShadow: false }));
  return group;
}

export function buildBridges(scene, preset, surface) {
  const batch = new Batch(), fine = new FineBatch(batch), G = preset.ground, rail = preset.props.bridgeRail;
  const tiles = { asphalt: 5, paving: 2.2, sidewalk: 1.6 };
  const railKey = `c|${rail.color}`, railDark = `c|${new THREE.Color(rail.color).multiplyScalar(0.78).getHexString().replace(/^/, '#')}`;
  /* how far the roof of the building at this spot stands above a deck at height y (0 or less: no building here, or the deck passes over its roof) */
  const roofOver = (x, z, y) => { if (surface.classAt(x, z) !== 30) return 0; for (const b of scene.buildings) { const r = b.rings?.[0]; if (!r) continue; let inside = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) inside = !inside; if (inside) return surface.heightAt(x, z) + (b.height || 3) - y; } return 0; };
  const allDecks = surface.bridges.filter(b => b.deck), deckOthers = me => allDecks.filter(o => o !== me && o.points.some(p => me.points.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 30)));
  for (const bridge of surface.bridges) {
    if (bridge.landmark) continue;                                       // a landmark builds this one
    if (bridge.points.length < 2 || Math.hypot(bridge.points.at(-1)[0] - bridge.points[0][0], bridge.points.at(-1)[1] - bridge.points[0][1]) < 1.5) continue;   // very short scraps do not become bridges
    const road = scene.roads[bridge.road], style = preset.roads[bridge.kind], w = bridge.width / 2;
    const surfaceKey = style.surface === 'asphalt' ? 'asphalt' : 'paving', thick = bridge.width > 6 ? 0.9 : 0.4, top = 0.04;
    // The deck runs 2 m past each end and dips slightly under the ground (no step or gap where it meets the road)
    const real = bridge.points, pts = [...real];
    const leads = [false, false];
    for (const [end, next, atStart] of [[real[0], real[1], true], [real.at(-1), real.at(-2), false]]) {
      if (bridge.deck && bridge.join[atStart ? 0 : 1]) {                  // where a deck runs on into another piece of deck, its floor carries on level a little way under the other: no wedge of daylight at an angled join
        const len = Math.hypot(end[0] - next[0], end[1] - next[1]) || 1, lead = [end[0] + (end[0] - next[0]) / len * 0.9, end[1] + (end[1] - next[1]) / len * 0.9, end[2] - 0.012];
        if (atStart) pts.unshift(lead); else pts.push(lead); leads[atStart ? 0 : 1] = true; continue; }
      const len = Math.hypot(end[0] - next[0], end[1] - next[1]) || 1, x = end[0] + (end[0] - next[0]) / len * 1.2, z = end[1] + (end[1] - next[1]) / len * 1.2;
      const lead = [x, z, surface.heightAt(x, z) - top - 0.14];
      if (atStart) pts.unshift(lead); else pts.push(lead); leads[atStart ? 0 : 1] = true;
    }
    let along = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az, ay] = pts[i - 1], [bx, bz, by] = pts[i], len = Math.hypot(bx - ax, bz - az);
      if (!len) continue;
      // Where a deck goes into a building (the passage through a station building, a shop floor at deck level) there is a way in: a framed opening with
      // dark glass doors standing open, set just outside the wall. The floor carries on inside and can be walked.
      if (bridge.deck && !((i === 1 && leads[0]) || (i === pts.length - 1 && leads[1]))) { const inA = roofOver(ax, az, ay) > 0.5, inB = roofOver(bx, bz, by) > 0.5;
        if (inA !== inB) { let lo = 0, hi = 1; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if ((roofOver(ax + (bx - ax) * m, az + (bz - az) * m, ay + (by - ay) * m) > 0.5) === inA) lo = m; else hi = m; }
          const out = inA ? 1 : -1, t = Math.max(0, Math.min(1, lo + out * 0.35 / len)), x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t + top, ux = (bx - ax) / len, uz = (bz - az) / len, H = 2.7, room = roofOver(inA ? ax : bx, inA ? az : bz, inA ? ay : by);
          if (room > H + 0.9) {
          for (const sd of [-1, 1]) batch.box('c|#565b60', x - uz * sd * (w + 0.02), y + H / 2, z + ux * sd * (w + 0.02), ux, uz, 0.09, H / 2, 0.09);
          batch.box('c|#565b60', x, y + H + 0.11, z, ux, uz, 0.12, 0.13, w + 0.14); batch.box('c|#e9e6dc', x, y + H + 0.5, z, ux, uz, 0.05, 0.26, w * 0.7);                                   /* the lintel, and a pale name board over it (no lettering) */
          batch.box('c|#14181b', x - ux * out * 0.5, y + H / 2, z - uz * out * 0.5, ux, uz, 0.03, H / 2, w);
          { // on that dark, the passage running on inside, painted as it would be seen from the door: floor, ceiling with its lights, the far end
            const qx = x - ux * out * 0.46, qz = z - uz * out * 0.46, F = (u, v) => [qx - uz * u * w, y + v, qz + ux * u * w], quad = (key, a, b, c, d) => batch.quad(key, F(...a), F(...b), F(...c), F(...d));
            quad('c|#4a4844', [-1, 0], [1, 0], [0.32, 1.25], [-0.32, 1.25]); quad('c|#2a2e32', [-1, H], [-0.32, 1.95], [0.32, 1.95], [1, H]);
            quad('c|#23272b', [-1, 0], [-0.32, 1.25], [-0.32, 1.95], [-1, H]); quad('c|#23272b', [1, 0], [1, H], [0.32, 1.95], [0.32, 1.25]); quad('c|#0f1214', [-0.32, 1.25], [0.32, 1.25], [0.32, 1.95], [-0.32, 1.95]);
            for (const [v0, v1, u] of [[H - 0.16, H - 0.3, 0.8], [2.36, 2.28, 0.6], [2.12, 2.07, 0.45]]) quad('c|#e8dfc2', [-u * 0.5, v0], [u * 0.5, v0], [u * 0.44, v1], [-u * 0.44, v1]);
            quad('c|#6d6a63', [-0.9, 0.01], [0.9, 0.01], [0.84, 0.1], [-0.84, 0.1]); }                                                                        /* the dark of the inside, half a metre in */
          for (const sd of [-1, 1]) batch.box('c|#2b3238', x - ux * out * 0.02 - uz * sd * (w - 0.2), y + (H - 0.3) / 2, z - uz * out * 0.02 + ux * sd * (w - 0.2), ux, uz, 0.02, (H - 0.3) / 2, Math.min(0.16, w * 0.14));   /* glass doors folded back to each side */
          (surface.deckPortals || (surface.deckPortals = [])).push({ x, z, y: y - top, deck: surface.bridges.indexOf(bridge), facing: [ux * out, uz * out] }); } } }
      if (bridge.deck && roofOver((ax + bx) / 2, (az + bz) / 2, (ay + by) / 2) > 0.5) { along += len; continue; }   /* a deck that runs on through a building (the passage through a station) is inside it: nothing to draw, still a way through */
      const dx = (bx - ax) / len, dz = (bz - az) / len, px = -dz, pz = dx, lead = (i === 1 && leads[0]) || (i === pts.length - 1 && leads[1]);
      const P = (x, z, y, s, lift = 0) => [x + px * s, y + lift, z + pz * s];
      const uv = (tile, s0, s1) => [along / tile, s0 / tile, (along + len) / tile, s1 / tile];
      batch.quad(surfaceKey, P(ax, az, ay, -w, top), P(bx, bz, by, -w, top), P(bx, bz, by, w, top), P(ax, az, ay, w, top), uv(tiles[surfaceKey], -w, w));
      if (style.center) batch.quad(style.center === 'yellow' ? 'line' : 'white', P(ax, az, ay, -0.13, top + 0.012), P(bx, bz, by, -0.13, top + 0.012), P(bx, bz, by, 0.13, top + 0.012), P(ax, az, ay, 0.13, top + 0.012));
      if (style.edgeLine && !road.sidewalk) for (const side of [-1, 1]) { const s0 = side * (w - 0.5), s1 = side * (w - 0.3); batch.quad('white', P(ax, az, ay, s0, top + 0.012), P(bx, bz, by, s0, top + 0.012), P(bx, bz, by, s1, top + 0.012), P(ax, az, ay, s1, top + 0.012)); }
      along += len;
      if (lead) continue;                                                // the extended part is deck surface only
      if (road.sidewalk) for (const side of [-1, 1]) {
        const s0 = side * (w - road.sidewalk), s1 = side * w, kerb = 0.14;
        batch.quad('sidewalk', P(ax, az, ay, s0, kerb), P(bx, bz, by, s0, kerb), P(bx, bz, by, s1, kerb), P(ax, az, ay, s1, kerb), uv(tiles.sidewalk, s0, s1));
        batch.quad('kerb', P(ax, az, ay, s0, top), P(bx, bz, by, s0, top), P(bx, bz, by, s0, kerb), P(ax, az, ay, s0, kerb));
      }
      const big = bridge.width > 6, lipLow = big ? -0.2 : -0.14, flange = big ? 0.14 : 0.08;
      for (const side of [-1, 1]) {
        const s = side * w, so = side * (w + 0.12), lip = side * (w + 0.2), web = side * (w - (big ? 0.3 : 0.12));
        const face = (keyName, o, y1, y0) => batch.quad(keyName, P(ax, az, ay, o, y1), P(bx, bz, by, o, y1), P(bx, bz, by, o, y0), P(ax, az, ay, o, y0));
        const shelf = (keyName, o0, o1, y) => batch.quad(keyName, P(ax, az, ay, o0, y), P(bx, bz, by, o0, y), P(bx, bz, by, o1, y), P(ax, az, ay, o1, y));
        // The side of a bridge is not one flat slab: the kerb the railing stands on, the edge of the deck slab standing a little proud, the girder set
        // back in its shadow below, and the girder's bottom flange coming out again.
        const kh = bridge.deck ? 0.025 : 0.3;   /* (a deck's edge is all but flush: pieces of deck run into one another, and a kerb would lie across the floor) */ face('girder', so, kh, -0.02); shelf('girder', s - side * 0.12, so, kh); face('girder', s - side * 0.12, kh, top);
        face('slab', lip, -0.02, lipLow); shelf('slab', so, lip, -0.02); shelf('web', web, lip, lipLow);
        face('web', web, lipLow, -thick + flange); shelf('girder', web, so, -thick + flange); face('girder', so, -thick + flange, -thick);
        const mx = (ax + bx) / 2 + px * s, mz = (az + bz) / 2 + pz * s, my = (ay + by) / 2, tilt = by - ay;
        if (!bridge.deck) surface.solids.as('bridge_rail').segment(ax + px * s, az + pz * s, bx + px * s, bz + pz * s, 0.08, rail.height + 0.1, Math.min(ay, by));   // railing (it can be jumped, but beyond it is the river)
        // The railing: a handrail with some thickness, a mid rail and a foot rail, posts with caps, and on road bridges thin balusters between the rails
        const bar = (y0, y1, t, keyName = 'rail') => { for (const o of [s + t, s - t]) batch.quad(keyName, P(ax, az, ay, o, y1), P(bx, bz, by, o, y1), P(bx, bz, by, o, y0), P(ax, az, ay, o, y0)); shelf(keyName, s - t, s + t, y1); shelf(keyName, s - t, s + t, y0); };
        // (a pedestrian deck has a light steel railing: a slim handrail, three thin bars and slender posts — not the stout parapet of a river bridge)
        if (bridge.deck) { const K = 'c|#7f878c', n = Math.max(1, Math.round(len / 0.75));
          // the railing is laid in short lengths, and left out wherever another piece of deck joins here: a way through, not a rail across it
          for (let q = 0; q < n; q++) { const t0 = q / n, t1 = (q + 1) / n, A = [ax + (bx - ax) * t0 + px * s, ay + (by - ay) * t0, az + (bz - az) * t0 + pz * s], B = [ax + (bx - ax) * t1 + px * s, ay + (by - ay) * t1, az + (bz - az) * t1 + pz * s];
            const mx = (A[0] + B[0]) / 2, mz = (A[2] + B[2]) / 2, my = (A[1] + B[1]) / 2;
            if (deckOthers(bridge).some(o => { let best = Infinity, y = 0; for (let k = 1; k < o.points.length; k++) { const [cx, cz, cy] = o.points[k - 1], [ex, ez, ey] = o.points[k], ux = ex - cx, uz = ez - cz, l2 = ux * ux + uz * uz, t = l2 ? Math.max(0, Math.min(1, ((mx - cx) * ux + (mz - cz) * uz) / l2)) : 0, d = Math.hypot(mx - cx - t * ux, mz - cz - t * uz); if (d < best) { best = d; y = cy + (ey - cy) * t; } } return best < o.width / 2 + 0.25 && Math.abs(y - my) < 1.5; })) continue;
            // (nor where this same deck doubles back on itself — a ramp with a hairpin: the inside rail of one leg would stand across the other leg at the turn)
            if (real.some((c, k) => { if (!k) return false; const e = real[k - 1]; if ((e[0] === ax && e[1] === az) || (c[0] === bx && c[1] === bz) || (c[0] === ax && c[1] === az) || (e[0] === bx && e[1] === bz)) return false;
              const ux = c[0] - e[0], uz = c[1] - e[1], l2 = ux * ux + uz * uz, t = l2 ? Math.max(0, Math.min(1, ((mx - e[0]) * ux + (mz - e[1]) * uz) / l2)) : 0; return Math.hypot(mx - e[0] - t * ux, mz - e[1] - t * uz) < w - 0.05 && Math.abs(e[2] + (c[2] - e[2]) * t - my) < 1.0; })) continue;
            surface.solids.as('bridge_rail').segment(A[0], A[2], B[0], B[2], 0.06, rail.height + 0.1, Math.min(A[1], B[1]));
            const strip = (y0, y1) => batch.quad(K, [A[0], A[1] + y1, A[2]], [B[0], B[1] + y1, B[2]], [B[0], B[1] + y0, B[2]], [A[0], A[1] + y0, A[2]]);
            strip(rail.height - 0.05, rail.height); for (const h of [0.34, 0.58, 0.8]) strip(h * rail.height - 0.013, h * rail.height + 0.013);
            batch.quad(K, [A[0] - px * 0.03, A[1] + rail.height, A[2] - pz * 0.03], [B[0] - px * 0.03, B[1] + rail.height, B[2] - pz * 0.03], [B[0] + px * 0.03, B[1] + rail.height, B[2] + pz * 0.03], [A[0] + px * 0.03, A[1] + rail.height, A[2] + pz * 0.03]);
            if (q % 3 === 0) batch.box(K, A[0], A[1] + (rail.height + kh) / 2, A[2], dx, dz, 0.028, (rail.height - kh) / 2, 0.028); }
          continue; }
        bar(rail.height - 0.07, rail.height, 0.055); bar(rail.height * 0.55 - 0.05, rail.height * 0.55, 0.03); if (big) bar(0.36, 0.41, 0.03);
        const post = (x, z, y) => { fine.box(railKey, x + px * s, y + (rail.height + 0.3) / 2, z + pz * s, dx, dz, 0.075, (rail.height - 0.3) / 2 + 0.02, 0.075); fine.box(railDark, x + px * s, y + rail.height + 0.045, z + pz * s, dx, dz, 0.095, 0.025, 0.095); };
        post(ax, az, ay); if (i === pts.length - 2) post(bx, bz, by);
        if (big) for (let d = 0.16; d < len - 0.08; d += 0.16) { const t = d / len, x = ax + (bx - ax) * t + px * s, z = az + (bz - az) * t + pz * s, y = ay + (by - ay) * t; fine.box(railKey, x, y + (0.41 + rail.height * 0.55 - 0.05) / 2, z, dx, dz, 0.011, (rail.height * 0.55 - 0.05 - 0.41) / 2, 0.011); }
        // Under the deck edge: stiffening ribs on the girder every couple of metres, and here and there the pipe that drains the road
        const k0 = Math.ceil((along - len) / 2.2), k1 = Math.floor(along / 2.2);
        for (let k = k0; k <= k1; k++) { const d = k * 2.2 - (along - len); if (d < 0 || d >= len) continue; const t = d / len, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t, mid = (web + so) / 2;
          fine.box('c|#8f8b82', x + px * mid, y + (lipLow - thick + flange) / 2, z + pz * mid, dx, dz, 0.03, (lipLow + thick - flange) / 2, Math.abs(so - web) / 2 - 0.01);
          if (big && k % 3 === 0) { fine.prism('c|#6f7477', x + px * (lip - side * 0.06), y - thick - 0.3, y + lipLow, z + pz * (lip - side * 0.06), 0.04, 6); } }
      }
      batch.quad('girder', P(ax, az, ay, -w - 0.12, -thick), P(bx, bz, by, -w - 0.12, -thick), P(bx, bz, by, w + 0.12, -thick), P(ax, az, ay, w + 0.12, -thick));
      // a steep stretch of a deck is a flight of steps: treads on the slope, with a dark nosing line on each
      if (bridge.deck && Math.abs(by - ay) / len > 0.22) for (let d = 0.16; d < len; d += 0.32) { const t = d / len, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t + Math.abs(by - ay) / len * 0.16;
        batch.box('slab', x, y + top - 0.07, z, dx, dz, 0.16, 0.085, w - 0.1); fine.box('c|#55524c', x - dx * Math.sign(by - ay) * 0.15, y + top + 0.016, z - dz * Math.sign(by - ay) * 0.15, dx, dz, 0.02, 0.004, w - 0.12); }
    }
    if (bridge.deck) {                                                   // a deck stands on slim columns, set where they do not land on a track, a carriageway or a building
      for (let i = 2; i < real.length - 1; i += 4) { let k = i, okAt = -1; for (const o of [0, 1, -1]) { const q = real[i + o]; if (!q) continue; const v = surface.classAt(q[0], q[1]); if (v !== 9 && v !== 30 && v !== 20 && !(v >= 14 && v <= 17) && !surface.railAt?.(q[0], q[1]) && !deckOthers(bridge).some(d => d.points.some((e, m) => m && (() => { const c = d.points[m - 1], ux = e[0] - c[0], uz = e[1] - c[1], l2 = ux * ux + uz * uz, t = l2 ? Math.max(0, Math.min(1, ((q[0] - c[0]) * ux + (q[1] - c[1]) * uz) / l2)) : 0; return Math.hypot(q[0] - c[0] - t * ux, q[1] - c[1] - t * uz) < d.width / 2 + 0.5 && c[2] + (e[2] - c[2]) * t < q[2] - 0.5; })()))) { okAt = i + o; break; } }   /* nor through a lower piece of deck that passes beneath */
        if (okAt < 0) continue; k = okAt; const [x, z, y] = real[k], g = surface.heightAt(x, z); if (y - g < 2.2) continue; const a = real[k - 1], b = real[Math.min(real.length - 1, k + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
        batch.box('pier', x, (g + y - thick) / 2 - 0.2, z, ux, uz, 0.22, (y - thick - g) / 2 + 0.2, 0.22); batch.box('pier', x, y - thick - 0.14, z, ux, uz, 0.3, 0.14, Math.max(0.5, w * 0.8)); batch.box('pier', x, g + 0.08, z, ux, uz, 0.4, 0.12, 0.4);
        surface.solids.as('pillar').circle(x, z, 0.3, Math.max(0.5, y - thick - 0.6 - g), g); }   /* it stops under the deck: one walks over its head */
      continue; }
    // end posts (the four corners of the bridge) and abutments
    for (const [end, next] of [[real[0], real[1]], [real.at(-1), real.at(-2)]]) {
      const len = Math.hypot(next[0] - end[0], next[1] - end[1]) || 1, ux = (next[0] - end[0]) / len, uz = (next[1] - end[1]) / len;
      for (const side of [-1, 1]) batch.box('girder', end[0] - uz * side * w, end[2] + (rail.height + 0.25) / 2, end[1] + ux * side * w, ux, uz, 0.2, (rail.height + 0.25) / 2, 0.2, { bottom: true });
      for (const side of [-1, 1]) { const ex = end[0] - uz * side * w, ez = end[1] + ux * side * w;                                    // a cap stone on each end post, and the bridge's name plate on its road face
        fine.box('c|#8f8b82', ex, end[2] + rail.height + 0.25 + 0.035, ez, ux, uz, 0.235, 0.035, 0.235); fine.box('c|#a9a59b', ex, end[2] + rail.height + 0.25 + 0.085, ez, ux, uz, 0.16, 0.02, 0.16);
        fine.box('c|#3d4a44', ex + uz * side * 0.205, end[2] + rail.height * 0.72, ez - ux * side * 0.205, ux, uz, 0.12, 0.18, 0.008); fine.box('c|#c9b46a', ex + uz * side * 0.214, end[2] + rail.height * 0.72, ez - ux * side * 0.214, ux, uz, 0.07, 0.14, 0.003); }
      batch.quad('joint', [end[0] - uz * w, end[2] + top + 0.014, end[1] + ux * w], [end[0] + uz * w, end[2] + top + 0.014, end[1] - ux * w], [end[0] + uz * w + ux * 0.14, end[2] + top + 0.014, end[1] - ux * w + uz * 0.14], [end[0] - uz * w + ux * 0.14, end[2] + top + 0.014, end[1] + ux * w + uz * 0.14]);   // expansion joint
      if (surface.wet.at(end[0], end[1])) {                                // a road that ends over water (a pier): close the end with a railing
        for (const h of [rail.height, rail.height * 0.55]) batch.box('rail', end[0], end[2] + h - 0.05, end[1], -uz, ux, w, 0.05, 0.04);
        surface.solids.as('bridge_rail').segment(end[0] + uz * w, end[1] - ux * w, end[0] - uz * w, end[1] + ux * w, 0.1, rail.height + 0.1, end[2]);     // the end railing is solid too
        continue;
      }
      // Abutment: a little wider than the bridge and set across its end, to hide the cut slope of the bank
      const x = end[0] + ux * 0.9, z = end[1] + uz * 0.9, low = Math.min(surface.heightAt(end[0] + ux * 4, end[1] + uz * 4), surface.heightAt(x, z)) - 1.5;
      batch.box('pier', x, (end[2] - 0.06 + low) / 2, z, -uz, ux, w + 0.1, (end[2] - 0.06 - low) / 2, 0.9, { bottom: true });
    }
    // piers
    if (bridge.width > 6) for (let i = 5; i < real.length - 4; i += 8) {
      const [x, z, y] = real[i], ground = surface.heightAt(x, z);
      if (y - ground < 1.5) continue;
      const a = real[i - 1], b = real[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const qx = -(b[1] - a[1]) / len, qz = (b[0] - a[0]) / len, under = y - thick;                                                     // a pier: a column narrower than the deck, a wider cap beam under the girders, and a footing at the water
      batch.box('pier', x, (under - 0.6 + ground) / 2 - 0.5, z, qx, qz, w * 0.62, (under - 0.6 - ground) / 2 + 0.5, 0.55);
      batch.box('pier', x, under - 0.3, z, qx, qz, w * 0.96, 0.3, 0.75); batch.box('pier', x, ground + 0.1, z, qx, qz, w * 0.72, 0.35, 0.8);
    }
  }
  const colors = { line: G.lineYellow, white: G.line, kerb: G.curb || '#b9b6ad', girder: '#a29e94', slab: '#b7b3a8', web: '#85817a', joint: '#34342f', rail: rail.color, pier: '#a39f95' };
  const detail = detailTexture(), wetLook = preset.mood.wet;
  const textured = (kind, base) => { const map = toTexture(groundPattern(kind, base, G.pavingJoint, 5, 256)); return addGroundDetail(new THREE.MeshStandardMaterial({ map, roughness: wetLook ? 0.32 : 0.95, metalness: wetLook ? 0.12 : 0, side: THREE.DoubleSide }), detail); };
  const group = new THREE.Group(); group.name = 'Bridges';
  const parts = batch.meshes(key => key === 'asphalt' ? textured('asphalt', G.asphalt) : key === 'paving' ? textured('paving', G.paving) : key === 'sidewalk' ? textured('paving', G.sidewalk)
    : new THREE.MeshStandardMaterial({ color: key.startsWith('c|') ? key.slice(2) : colors[key], roughness: 0.9, side: THREE.DoubleSide }));
  if (parts.length) group.add(...parts);                              // a town with no bridges adds nothing
  { const details = fine.meshes(); if (details.length) group.add(...details); }
  return group;
}

// No open edge anywhere above the ground. Called once everything that can be walked on above the ground has been built (bridges, decks, platforms,
// stairs): a walker must not be able to step off into the air, in play or in a simulation that reads the town.
export function buildDeckGuards(preset, surface) {
  const batch = new Batch(), rail = preset.props.bridgeRail;
  // No open edge on a deck: after the railings are laid, every cell on the rim of a deck that stands more than a metre above the ground is looked at, and
  // where no railing guards it (an outside corner where two pieces meet, an end that stops in mid-air) a short length of railing is put there.
  { const D = surface.deck, D2 = surface.deck2, n = D.n, cell = surface.cell, halfT = surface.half, K = 'c|#7f878c', isDeck = id => Boolean(id) && surface.decks[id - 1]?.kind !== 'terrace' && surface.decks[id - 1]?.kind !== 'guarded-ramp' && surface.decks[id - 1]?.kind !== 'gallery';   /* every kind of deck — footbridges and station decks, bridges, platforms up on a viaduct and the stairs to them — but not the stepped terraces at a river's edge, which are open to the bank by design */
    const any = (c, r) => c >= 0 && r >= 0 && c < n && r < n && (D.data[r * n + c] || D2.data[r * n + c]);
    for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) { const id = D.data[r * n + c]; if (!isDeck(id) && !isDeck(D2.data[r * n + c])) continue;
      const x = (c + 0.5) * cell - halfT, z = (r + 0.5) * cell - halfT, y = surface.groundAt(x, z, 1e4); if (surface.classAt(x, z) === 30) continue;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (any(c + dc, r + dr)) continue;
        { const qx = x + dc * cell, qz = z + dr * cell, below = surface.groundAt(qx, qz, y); if (!(y - below > 1.2) || !surface.canWalk(qx, qz, below)) continue; }   /* an edge is open only where one could step off it and drop: not beside water, nor where the next cell is no lower */ const ex = x + dc * (cell * 0.5 + 0.3), ez = z + dr * (cell * 0.5 + 0.3);   /* (a little outside the cell: the floor as drawn runs up to half a metre past the last whole cell, and a railing on the cell's own edge narrowed the stairs) */
        if (surface.classAt(x + dc * cell, z + dr * cell) === 30) continue;                                               // the wall of a building stands there
        if (surface.solids.hit(x + dc * cell * 0.9, z + dr * cell * 0.9, y, 0.3) || surface.solids.hit(x + dc * cell * 0.5, z + dr * cell * 0.5, y, 0.3)) continue;   // a railing (or a wall) is there already
        const tx = dr ? 1 : 0, tz = dc ? 1 : 0, H = rail.height;
        surface.solids.as('bridge_rail').segment(ex - tx * cell / 2, ez - tz * cell / 2, ex + tx * cell / 2, ez + tz * cell / 2, 0.06, H + 0.1, y);
        batch.box(K, ex, y + H - 0.025, ez, tx, tz, cell / 2 + 0.03, 0.025, 0.028); for (const h of [0.34, 0.58, 0.8]) batch.box(K, ex, y + h * H, ez, tx, tz, cell / 2 + 0.03, 0.013, 0.012);
        if ((c + r) % 3 === 0) batch.box(K, ex, y + H / 2, ez, tx, tz, 0.028, H / 2, 0.028); } } }
  const group = new THREE.Group(); group.name = 'Deck guards';
  const parts = batch.meshes(key => new THREE.MeshStandardMaterial({ color: key.slice(2), roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide }));
  if (parts.length) group.add(...parts);
  return group;
}
