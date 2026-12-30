// Railway: track (sleepers and rails), viaducts, overhead wires, level crossings, station platforms and a running train.
// Track on the ground is a road of kind "rail" in scene.roads (so it gets bridges over rivers and ballast painted on the ground).
// Long elevated stretches are in scene.viaducts; nothing is painted under them, and the deck and piers are built here.
// Double and quadruple track arrive from the map as separate lines. Each track looks at its neighbours, so poles, crossings and platforms go on the outer sides only.
import * as THREE from 'three';
import { passingRail } from './sound-field.js';
import { walkPolyline } from './geo.js';
import { Batch, FineBatch } from './mesh.js';
import { lifeTime } from './life.js';
import { isRoad } from './surface.js';
import { vendingTexture } from './textures.js';
import { thinLine } from './scatter.js';
const addAll = (group, list) => { if (list.length) group.add(...list); };   // adding an empty list of meshes is not an error

// Stitch map fragments at their actual endpoints, independent of bridge tags.
// A change of drawing height is not a terminus. Do not join two nearby
// parallel lines or an ambiguous switch; preserve service/underground data.
export function planRailRoutes(lines) {
  const entries=lines.filter(l=>l.road.points?.length>=2);
  const service=l=>['yard','siding','crossover','spur'].includes(l.road.railService||'');
  const ends=entries.flatMap((l,i)=>[0,1].map(side=>{
    const pts=l.road.points,p=side?pts.at(-1):pts[0],q=side?pts.at(-2):pts[1];
    const d=Math.hypot(p[0]-q[0],p[1]-q[1])||1;
    return {key:i*2+side,i,side,p,dx:(p[0]-q[0])/d,dz:(p[1]-q[1])/d};
  }));
  const match=new Map();
  for(const a of ends){
    const la=entries[a.i],found=[];
    for(const b of ends){
      if(a.i===b.i)continue;
      const lb=entries[b.i];
      if(Boolean(la.road.tram)!==Boolean(lb.road.tram)||service(la)!==service(lb))continue;
      if(la.road.railSubclass&&lb.road.railSubclass&&la.road.railSubclass!==lb.road.railSubclass)continue;
      const d=Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1]),dot=a.dx*b.dx+a.dz*b.dz;
      if(d<=.8&&dot<-.70)found.push({b,score:d+(1+dot)*.35});
    }
    found.sort((u,v)=>u.score-v.score);
    if(found.length&&(!found[1]||found[1].score-found[0].score>.10))match.set(a.key,found[0].b);
  }
  const links=new Map();
  for(const a of ends){const b=match.get(a.key);if(b&&match.get(b.key)?.key===a.key)links.set(a.key,b);}
  const seen=new Set(),routes=[];
  function walk(start){
    if(seen.has(start.i))return;
    const points=[],parts=[];let d=0,e=start,closed=false;
    const append=p=>{const q=points.at(-1);if(q){const gap=Math.hypot(p[0]-q[0],p[1]-q[1]);if(gap<1e-6)return;d+=gap;}points.push(p);};
    while(e&&!seen.has(e.i)){
      const item=entries[e.i],p=e.side?item.road.points.slice().reverse():item.road.points;
      seen.add(e.i);append(p[0]);const from=d;for(let k=1;k<p.length;k++)append(p[k]);
      parts.push({from,to:d,elevated:item.elevated,layer:item.road.railLayer||0,source:e.i});
      const next=links.get(e.i*2+(1-e.side));if(next&&next.i===start.i)closed=true;e=next;
    }
    routes.push({road:{...entries[start.i].road,points},parts,service:service(entries[start.i]),closed});
  }
  for(const e of ends)if(!links.has(e.key))walk(e);
  for(const e of ends)walk(e);
  return routes;
}

export function buildRails(scene, preset, surface) {
  const group = new THREE.Group(); group.name = 'Railway';
  const spec = preset.props.railway || {};
  const lines = [...scene.roads.filter(r => r.kind === 'rail').map(road => ({ road, elevated: false })), ...(scene.viaducts || []).map(road => ({ road, elevated: true }))];
  if (!lines.length) return group;
  const batch = new Batch(), fine = new FineBatch(batch), wires = [], half = scene.size / 2 - 1, gauge = 0.54, HIGH = spec.viaductHeight || 6.4;
  const inside = (x, z) => Math.abs(x) < half && Math.abs(z) < half;
  const atEdge = ([x, z]) => Math.abs(x) > half - 4 || Math.abs(z) > half - 4;

  // Resample the connected route (rather than each tile/bridge fragment).
  // Positive map layers establish relative vertical ordering, not surveyed
  // metres. Use a continuous, estimated grade so a short bridge remains raised.
  const tracks = [];
  const makeTrack = (line, pts) => {
    const raw=pts.map(([x,z])=>(surface.originalAt||surface.heightAt)(x,z)), n=pts.length,W=20,sum=[0];
    for(const v of raw)sum.push(sum[sum.length-1]+v);
    const ground=pts.map(([x,z])=>{const id=surface.deck.at(x,z),d=id?surface.decks[id-1]:null;
      return d&&!d.deck&&!d.added?surface.groundAt(x,z,null):surface.heightAt(x,z);});
    const spans=line.parts.filter(p=>p.elevated);
    const lift=pts.map(p=>{
      let h=0;
      for(const part of spans){
        const height=HIGH*Math.min(2,Math.max(1,part.layer)),distance=Math.max(part.from-p[4],p[4]-part.to,0);
        const t=Math.max(0,1-distance/Math.max(95,height*22));
        h=Math.max(h,height*t*t*(3-2*t));
      }
      return h;
    });
    const ys=pts.map((_,i)=>{const a=Math.max(0,i-W),b=Math.min(n,i+W+1),smooth=(sum[b]-sum[a])/(b-a),k=Math.min(1,lift[i]/HIGH);
      return ground[i]+(smooth-ground[i])*k+lift[i];});
    return {road:line.road,elevated:lift.some(h=>h>.35),pts,ys,lift,length:pts.length-1,
      service:line.service,closed:line.closed,edgeA:atEdge(pts[0]),edgeB:atEdge(pts.at(-1))};
  };
  for (const line of planRailRoutes(lines)) {
    let run=[];
    const flush=()=>{if(run.length>6)tracks.push(makeTrack(line,run));run=[];};
    for(const p of walkPolyline(line.road.points,1)){if(inside(p[0],p[1]))run.push(p);else flush();}
    flush();
  }
  if (!tracks.length) return group;
  const index=(track,s)=>Math.max(0,Math.min(track.length,Math.round(s)));
  const raisedAt=(track,s,threshold=.35)=>track.lift[index(track,s)]>threshold;
  const along=(track,s)=>{
    const L=track.length,i=Math.max(0,Math.min(L-1,Math.floor(s))),a=track.pts[i],b=track.pts[i+1],f=s-i;
    const d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,(b[0]-a[0])/d,(b[1]-a[1])/d];
  };
  const yAt=(track,s)=>{const i=Math.max(0,Math.min(track.length-1,Math.floor(s)));return track.ys[i]+(track.ys[i+1]-track.ys[i])*(s-i);};
  const nearestOn = (track, x, z) => { let best = Infinity, at = 0; track.pts.forEach((p, k) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < best) { best = d; at = k; } }); return [at, best]; };

  // Is there another track beside this one? (side = 1 is right of the direction of travel, -1 is left. px = x - dz * side * d, pz = z + dx * side * d)
  const cellN = 9, bins = new Map(), keyN = (x, z) => Math.floor(x / cellN) + ':' + Math.floor(z / cellN);
  tracks.forEach((t,ti)=>t.pts.forEach(([x,z],i)=>{const key=keyN(x,z);(bins.get(key)||bins.set(key,[]).get(key)).push([x,z,ti,t.ys[i]]); }));
  const otherNear=(ti,x,z,r,y)=>{for(let cz=-1;cz<=1;cz++)for(let cx=-1;cx<=1;cx++){const list=bins.get(keyN(x+cx*cellN,z+cz*cellN));if(list)for(const p of list)if(p[2]!==ti&&Math.abs(p[3]-y)<2.8&&Math.hypot(p[0]-x,p[1]-z)<r)return true;}return false;};
  const beside = (ti, s, side, reach = 5.6) => { const [x, z, dx, dz] = along(tracks[ti], s); for (let d = 2.4; d <= reach; d += 1.6) if (otherNear(ti, x - dz * side * d, z + dx * side * d, 1.3,yAt(tracks[ti],s))) return true; return false; };

  // --- Sleepers and rails, viaduct deck and piers, overhead wires ---
  // Ends of the line: an end of a track inside the town with no other track carrying on from it. A buffer stop stands there.
  for (const track of tracks) {
    for (const [flag, k, sgn] of [['termA', 0, -1], ['termB', track.pts.length - 1, 1]]) { const [x, z, dx, dz] = track.pts[k];
      if (atEdge([x, z]) || !inside(x, z)) continue;
      if (tracks.some(o => o !== track && [o.pts[0], o.pts[o.pts.length - 1]].some(p => Math.hypot(p[0] - x, p[1] - z) < 8)) || (scene.railPortals || []).some(p => Math.hypot(p[0] - x, p[1] - z) < 12)) {track['blocked'+flag.slice(-1)]=true;continue;} // ambiguous or tunnel connection: do not fabricate an active train disappearing here
      const terminal=(scene.pois||[]).some(p=>['station','train_station','railway_station'].includes(p.class)||p.class==='railway'&&['station','halt'].includes(p.subclass) ? Math.hypot(p.x-x,p.z-z)<45 : false);
      if(!terminal){track['blocked'+flag.slice(-1)]=true;continue;}
      track[flag] = true; if (track.road.tram) continue; const y = track.ys[k];   // (a tramway turns back at its last stop too, but has no buffers)
      batch.box('black', x, y + 0.55, z, -dz, dx, 0.9, 0.09, 0.09); for (const side of [-1, 1]) { batch.box('black', x - dz * side * gauge, y + 0.33, z + dx * side * gauge, dx, dz, 0.07, 0.3, 0.07); batch.box('black', x - dz * side * gauge - dx * sgn * 0.5, y + 0.2, z + dx * side * gauge - dz * sgn * 0.5, dx, dz, 0.45, 0.05, 0.05); }
      batch.box('lamp', x, y + 0.75, z, -dz, dx, 0.3, 0.12, 0.03); } }
  // A round bar between any two points (the tubes of an overhead-line bracket are not upright, so a box will not do)
  const tube = (key, a, b, r, sides = 6) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); if (L < 1e-4) return; d.divideScalar(L);
    const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), v = new THREE.Vector3().crossVectors(d, u);
    const ring = (p, q) => { const c = Math.cos(q) * r, w = Math.sin(q) * r; return [p[0] + u.x * c + v.x * w, p[1] + u.y * c + v.y * w, p[2] + u.z * c + v.z * w]; };
    for (let q = 0; q < sides; q++) { const q0 = q / sides * Math.PI * 2, q1 = (q + 1) / sides * Math.PI * 2; batch.quad(key, ring(a, q0), ring(a, q1), ring(b, q1), ring(b, q0)); } };
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  tracks.forEach((track, ti) => {
    const { pts, ys } = track, n = pts.length, sink = ti * 0.006; let feederPrev = null, poleCount = 0;        // shift each deck slightly: tops that coincide with a neighbour's would flicker
    let wirePrev = null;
    for (let i = 0; i < n; i++) {
      const [x, z, dx, dz] = pts[i], y = ys[i], next = i + 1 < n && Math.hypot(pts[i + 1][0] - x, pts[i + 1][1] - z) < 1.6 ? pts[i + 1] : null;
      const tram = !!track.road.tram;                                                                              // a tramway: rails flush in the road surface, nothing else
      // Sleepers of pre-stressed concrete, two to the metre, each with a rusty base plate and clips under either rail (drawn only near the viewer)
      if (!tram) for (const [sx, sy, sz] of next ? [[x, y, z], [(x + next[0]) / 2, (y + ys[i + 1]) / 2, (z + next[1]) / 2]] : [[x, y, z]]) {
        batch.box('sleeper', sx, sy + 0.07, sz, -dz, dx, 1.0, 0.07, 0.115);
        for (const side of [-1, 1]) { const rx = sx - dz * side * gauge, rz = sz + dx * side * gauge;
          fine.box('c|#4c3a2e', rx, sy + 0.148, rz, -dz, dx, 0.125, 0.009, 0.085);
          for (const e of [-1, 1]) fine.box('c|#2e2a27', rx - dz * e * 0.075, sy + 0.166, rz + dx * e * 0.075, -dz, dx, 0.028, 0.012, 0.045); } }
      if (next && !tram && !(track.elevated && track.lift[i] > 0.35)) {                                                   // Ballast bed of crushed stone, darker between the rails where brake dust and oil fall. Sleepers sink into it, so the track does not look as if it floats above the ground
        const [nx, nz, ndx, ndz] = next, ny = ys[i + 1], top = 0.1, low = -0.32, u0 = i / 2.4, u1 = (i + 1) / 2.4;
        const edge = (px, pz, ex, ez, py, off, h) => [px - ez * off, py + h, pz + ex * off];
        for (const side of [-1, 1]) { let o0 = 0;
          for (const [o1, h1, t0, t1] of [[0.8, top, 0.7, 0.76], [1.42, top, 0.8, 1], [2.3, low, 1, 0.94]]) { const h0 = top;
            batch.quad('ballast', edge(x, z, dx, dz, y, o0 * side, h0), edge(nx, nz, ndx, ndz, ny, o0 * side, h0), edge(nx, nz, ndx, ndz, ny, o1 * side, h1), edge(x, z, dx, dz, y, o1 * side, h1), [u0, o0 * side / 2.4, u1, o1 * side / 2.4], [t0, t0, t1, t1]); o0 = o1; }
        }
        // the cable trough beside the track: concrete lids end to end, on the side with no neighbouring track
        if (!raisedAt(track,i)) { const side = !beside(ti, i, 1, 4) ? 1 : !beside(ti, i, -1, 4) ? -1 : 0, tx = (x + nx) / 2 - dz * side * 2.5, tz = (z + nz) / 2 + dx * side * 2.5, cls = side ? surface.classAt(tx, tz) : 30;
          if (side && !isRoad(cls) && cls !== 30 && cls !== 20 && !surface.wet.at(tx, tz) && !surface.solids.hit(tx, tz, null, 0.3)) {   // (each lid follows the ground from end to end, a hand's breadth proud of it, with a gap to the next)
            const lid = (px, pz, ex, ez, f, o, h) => { const qx = px - ez * side * o, qz = pz + ex * side * o; return [qx, Math.max(surface.heightAt(qx, qz), f - 0.34) + h, qz]; }, A = (o, h) => lid(x + dx * 0.02, z + dz * 0.02, dx, dz, y, o, h), B = (o, h) => lid(nx - ndx * 0.02, nz - ndz * 0.02, ndx, ndz, ny, o, h);
            batch.quad('trough', A(2.33, 0.11), B(2.33, 0.11), B(2.67, 0.11), A(2.67, 0.11)); for (const o of [2.33, 2.67]) batch.quad('trough', A(o, -0.1), B(o, -0.1), B(o, 0.11), A(o, 0.11));
            batch.quad('black', A(2.33, 0.112), A(2.67, 0.112), lid(x - dx * 0.02, z - dz * 0.02, dx, dz, y, 2.67, 0.112), lid(x - dx * 0.02, z - dz * 0.02, dx, dz, y, 2.33, 0.112)); } }
      }
      if (i) {                                                                                                   // rails (a piece for every metre, so that they follow the ground closely)
        const [px, pz] = pts[i - 1], len = Math.hypot(x - px, z - pz);
        if (len < 4 && len > 0.01) { const py = ys[i - 1], ux = (x - px) / len, uz = (z - pz) / len;
          for (const side of [-1, 1]) { const ox = -uz * side * gauge, oz = ux * side * gauge, a = [px + ox, py + (tram ? -0.04 : 0.14), pz + oz], b = [x + ox, y + (tram ? -0.04 : 0.14), z + oz], w = [-uz * 0.035, 0, ux * 0.035];
            batch.quad('railtop', [a[0] - w[0], a[1] + 0.09, a[2] - w[2]], [b[0] - w[0], b[1] + 0.09, b[2] - w[2]], [b[0] + w[0], b[1] + 0.09, b[2] + w[2]], [a[0] + w[0], a[1] + 0.09, a[2] + w[2]]);   // the polished running surface
            for (const s2 of [-1, 1]) { batch.quad('rail', [a[0] + w[0] * s2, a[1] + 0.09, a[2] + w[2] * s2], [b[0] + w[0] * s2, b[1] + 0.09, b[2] + w[2] * s2], [b[0] + w[0] * s2, b[1], b[2] + w[2] * s2], [a[0] + w[0] * s2, a[1], a[2] + w[2] * s2]);   // the rusty side of the head and web
              if (!tram) batch.quad('rail', [a[0] + w[0] * s2 * 0.4, a[1] + 0.03, a[2] + w[2] * s2 * 0.4], [b[0] + w[0] * s2 * 0.4, b[1] + 0.03, b[2] + w[2] * s2 * 0.4], [b[0] + w[0] * s2 * 1.85, b[1] + 0.012, b[2] + w[2] * s2 * 1.85], [a[0] + w[0] * s2 * 1.85, a[1] + 0.012, a[2] + w[2] * s2 * 1.85]); } } }   // the foot, wider than the head
      }
      if (track.elevated && next && i % 2 === 0 && track.lift[i] > 0.35) {                                       // viaduct deck (one box every 2 m)
        const far = i + 2 < n ? pts[i + 2] : next, mx = (x + far[0]) / 2, mz = (z + far[1]) / 2, my = (y + ys[Math.min(n - 1, i + 2)]) / 2, g = surface.heightAt(mx, mz), lift = track.lift[i];
        batch.box('slab', mx, my - 0.3 - sink, mz, dx, dz, 1.04, 0.3, 2.25, { bottom: true });
        batch.box('ballast', mx, my + 0.03, mz, dx, dz, 1.04, 0.03, 1.55);
        for (const side of [-1, 1]) {
          if (beside(ti, i, side)) continue;                                                                     // outer sides only: girder, wall, handrail, inspection walkway
          const ex = -dz * side, ez = dx * side;
          batch.box('concrete', mx + ex * 2.2, my - 0.95, mz + ez * 2.2, dx, dz, 1.04, 0.45, 0.14, { bottom: true });                   // girder (formwork lines and rain streaks on its side)
          batch.box('slab', mx + ex * 2.31, my - 0.52, mz + ez * 2.31, dx, dz, 1.04, 0.045, 0.1, { bottom: true });                      // lip on top of the girder (reads as a shadow line)
          batch.box('concrete', mx + ex * 2.17, my + 0.42, mz + ez * 2.17, dx, dz, 1.04, 0.42, 0.08, { bottom: true });                  // wall
          batch.box('pole', mx + ex * 2.17, my + 1.08, mz + ez * 2.17, dx, dz, 1.04, 0.03, 0.03);                                        // handrail
          if (i % 4 === 0) { batch.box('pole', x + ex * 2.17, y + 0.96, z + ez * 2.17, dx, dz, 0.03, 0.14, 0.03); batch.box('slab', x + ex * 2.36, y - 0.95, z + ez * 2.36, dx, dz, 0.07, 0.45, 0.04); }   // handrail posts and vertical stiffeners on the girder
          batch.box('trough', mx + ex * 1.8, my + 0.07, mz + ez * 1.8, dx, dz, 1.04, 0.07, 0.2);                                         // cable trough cover
        }
        if (lift < 4.2 && my - 0.6 - g > 0.05) {                                                                 // under a ramp the space is walled in (cannot be walked under)
          batch.box('concrete', mx, (g + my - 0.6) / 2, mz, dx, dz, 1.04, (my - 0.6 - g) / 2, 2.25);
          surface.solids.as('other').segment(x, z, far[0], far[1], 2.25, my - g, g);
        }
      }
      if (track.elevated && i % 16 === 8 && track.lift[i] >= 4.2) {                                              // Pier (T-shaped). None over a road or water
        const g = surface.heightAt(x, z), cls = surface.classAt(x, z);
        batch.box('slab', x, y - 0.9, z, -dz, dx, 2.3, 0.3, 0.62, { bottom: true });                              // crossbeam
        batch.box('slab', x, y - 1.42, z, -dz, dx, 1.75, 0.22, 0.55, { bottom: true });                           // haunch under the crossbeam
        if (!isRoad(cls) && cls !== 20 && cls !== 30 && !surface.wet.at(x, z)) {
          batch.box('concrete', x, (g + y - 1.6) / 2, z, -dz, dx, 1.15, (y - 1.6 - g) / 2, 0.45);
          batch.box('slab', x, g + 0.18, z, -dz, dx, 1.35, 0.18, 0.62);                                           // footing
          batch.box('pole', x + dz * 1.2 + dx * 0.5, (g + y - 1.2) / 2, z - dx * 1.2 + dz * 0.5, dx, dz, 0.05, (y - 1.2 - g) / 2, 0.05);   // drain pipe
          batch.box('white', x + dx * 0.46, g + 1.7, z + dz * 0.46, -dz, dx, 0.22, 0.14, 0.01);                   // pier number plate
          surface.solids.as('other').segment(x + dz * 1.15, z - dx * 1.15, x - dz * 1.15, z + dx * 1.15, 0.5);
        }
      }
      if (i % (spec.poleSpacing || 36) === 8) {                                                                  // Overhead line mast (on the side with no neighbouring track) and the wires
        const side = !beside(ti, i, 1, 4) ? 1 : !beside(ti, i, -1, 4) ? -1 : 0;
        if (side) {
          const raised=raisedAt(track,i),off=raised?2.05:2.9,px=x-dz*side*off,pz=z+dx*side*off;
          const onLand=raised||!surface.wet.at(px,pz)&&surface.classAt(px,pz)!==30&&!isRoad(surface.classAt(px,pz));
          if (onLand) {
            // A mast as it stands beside a Japanese line: a tapered concrete pole (a steel one on a viaduct) with bands, a hinged bracket of tubes held off
            // the pole by insulators (a top tube and a sloping main tube meeting over the track, where the upper wire hangs), a level tube lower down
            // with a thin arm that holds the contact wire a little to one side, and on top an arm carrying the feeder on its own insulator.
            const gy = raised ? y : surface.heightAt(px, pz), H = 7.6, tx = dz * side, tz = -dx * side, at = (d, h) => [px + tx * d, y + h, pz + tz * d], zig = poleCount++ % 2 ? 1 : -1;
            if (raised) batch.prism('pole', px, gy, y + H, pz, 0.1, 10, 0.085); else { batch.prism('cpole', px, gy - 0.2, y + H, pz, 0.175, 12, 0.12); batch.prism('cpole', px, y + H, y + H + 0.03, pz, 0.13, 12, 0.02); }
            for (const h of [4.86, 6.38, 7.16]) batch.prism('pole', px, y + h - 0.045, y + h + 0.045, pz, 0.172 - h * 0.0045, 12);                 // steel bands that hold the fittings
            const topA = at(0.15, 6.4), M = at(off, 6.05), lowA = at(0.16, 4.86), mid = mix3(lowA, M, 0.52), end = at(off + 0.5, mid[1] - y + 0.02);
            tube('pole', topA, M, 0.026); tube('pole', lowA, M, 0.032); tube('pole', mid, end, 0.021); tube('pole', mix3(mid, end, 0.93), at(off - 0.2 * zig, 5.17), 0.012, 5);
            tube('insul', mix3(topA, M, 0.03), mix3(topA, M, 0.2), 0.062, 8); tube('insul', mix3(lowA, M, 0.03), mix3(lowA, M, 0.17), 0.068, 8);
            for (const f of [0.06, 0.115, 0.17]) tube('insul', mix3(topA, M, f - 0.008), mix3(topA, M, f + 0.008), 0.085, 8);
            for (const f of [0.055, 0.1, 0.145]) tube('insul', mix3(lowA, M, f - 0.007), mix3(lowA, M, f + 0.007), 0.09, 8);
            wires.push(...mix3(topA, M, 0.72), ...mix3(mid, end, 0.9));                                                              // the stay that carries the level tube
            batch.box('pole', px - tx * 0.3, y + 7.16, pz - tz * 0.3, tx, tz, 0.48, 0.035, 0.035, { bottom: true });                     // the feeder arm, away from the track
            const F = at(-0.7, 7.2); batch.prism('insul', F[0], F[1], F[1] + 0.26, F[2], 0.05, 8, 0.035); for (const h of [0.07, 0.15]) batch.prism('insul', F[0], F[1] + h, F[1] + h + 0.025, F[2], 0.075, 8);
            if (feederPrev && Math.hypot(feederPrev[0] - F[0], feederPrev[2] - F[2]) < 60) for (let q = 0; q < 5; q++) { const sag = t => 0.5 * 4 * t * (1 - t), p0 = mix3(feederPrev, [F[0], F[1] + 0.27, F[2]], q / 5), p1 = mix3(feederPrev, [F[0], F[1] + 0.27, F[2]], (q + 1) / 5); wires.push(p0[0], p0[1] - sag(q / 5), p0[2], p1[0], p1[1] - sag((q + 1) / 5), p1[2]); }
            feederPrev = [F[0], F[1] + 0.27, F[2]];
            if (!raised) { const N = at(0.178, 1.9); batch.box('white', N[0], N[1], N[2], dx, dz, 0.075, 0.15, 0.006); batch.box('black', N[0] + tx * 0.004, N[1] + 0.09, N[2] + tz * 0.004, dx, dz, 0.055, 0.03, 0.006); batch.box('black', N[0] + tx * 0.004, N[1] - 0.04, N[2] + tz * 0.004, dx, dz, 0.05, 0.05, 0.006);   // the mast's number plate
              batch.box('cpole', px, gy + 0.06, pz, dx, dz, 0.21, 0.08, 0.21); surface.solids.as('pole').circle(px, pz, 0.18); }
          } else feederPrev = null;
        }
        // The upper wire hangs in a curve between the masts and the contact wire is held level under it by droppers
        if (wirePrev && Math.hypot(wirePrev[0] - x, wirePrev[2] - z) < 60) { const N = 6; let pm = null, pc = null;
          for (let q = 0; q <= N; q++) { const t = q / N, w = mix3(wirePrev, [x, y, z], t), m = [w[0], w[1] + 6.05 - 0.6 * 4 * t * (1 - t), w[2]], c = [w[0], w[1] + 5.15, w[2]];
            if (pm) wires.push(...pm, ...m, ...pc, ...c); if (q > 0 && q < N) wires.push(...m, ...c); pm = m; pc = c; } }
        wirePrev = [x, y, z];
      }
    }
  });
  const dynamic = new THREE.Group(); dynamic.name = 'Railway moving parts'; group.add(dynamic);
  const glow = Boolean(preset.mood.night) || preset.conditions?.time === 'evening';

  // --- Level crossings: warning posts (yellow and black, a crossbuck, two red lamps flashing in turn) and gate arms. When a train approaches the lamps flash, the arms come down and the crossing is blocked ---
  // On double track, the tracks a road crosses are treated as one crossing, with warning posts and gates on the two outer sides only.
  const roads = scene.roads.filter(r => (spec.crossingRoads || ['street', 'lane']).includes(r.kind) && !r.bridge);
  const cross = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-9) return null; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t, u] : null; };
  const crossings = [], stripe = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 8; const x = c.getContext('2d'); for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#26282a' : '#f0c92e'; x.fillRect(k * 16, 0, 16, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const armMaterial = new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.7 });
  const blackMaterial = new THREE.MeshStandardMaterial({ color: '#232527', roughness: 0.6 });
  const groundTracks = tracks.filter(t=>t.lift.some(h=>h<.5));
  for (const r of roads) {
    const hits = []; let travelled = 0;
    for (let j = 1; j < r.points.length; j++) {
      const a = r.points[j - 1], b = r.points[j], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      for (const track of groundTracks) for (let i = 1; i < track.road.points.length; i++) { if (track.road.tram) continue;
        const hit = cross(track.road.points[i - 1], track.road.points[i], a, b);
        if (!hit || !inside(hit[0], hit[1]) || surface.deck.at(hit[0], hit[1])) continue;
        const [s, d] = nearestOn(track, hit[0], hit[1]);
        if (d < 2 && !raisedAt(track,s,.5)) hits.push({ t: travelled + hit[2] * len, x: hit[0], z: hit[1], dx, dz, track, s });
      }
      travelled += len;
    }
    hits.sort((p, q) => p.t - q.t);
    for (let k = 0; k < hits.length;) {
      let e = k; while (e + 1 < hits.length && hits[e + 1].t - hits[e].t < 10) e++;
      const cluster = hits.slice(k, e + 1), first = cluster[0], last = cluster[cluster.length - 1], cx = (first.x + last.x) / 2, cz = (first.z + last.z) / 2; k = e + 1;
      if (crossings.some(c => Math.hypot(c.x - cx, c.z - cz) < 7)) continue;                                     // another road through the same spot does not get a second crossing
      const item = { x: cx, z: cz, watch: cluster.map(h => ({ track: h.track, s: h.s })), arms: [], lamps: [], gates: [], arrows: [], dots: [], decks: [], down: 0 };
      // planking over the track, so the road visibly carries on across
      // The crossing surface: panels laid along the track itself, between the edges of the road (pavements included), a finger's width below the
      // heads of the rails, so that the track's own rails run across in one unbroken line. (It used to be one slab set square to the road: where the
      // road crosses at a slant the slab did not line up with the track, and it covered the rails, so the track seemed to stop and start again.)
      for (const h of cluster) { const T = h.track, hw = r.width / 2 + (r.sidewalk || 0) + 1.0, half = T.road.width / 2 + 0.35, s0 = Math.round(h.s);   // (a metre past the pavement's edge: the track is laid in metre steps and the pavement is drawn half a metre coarse, and the panels stopped short of the pavement's outer edge, where a walker then stepped onto sleepers)
        const within = k => k >= 0 && k < T.pts.length && Math.abs((T.pts[k][0] - h.x) * h.dz - (T.pts[k][1] - h.z) * h.dx) < hw;
        let a = s0, b = s0; while (within(a - 1) && s0 - a < 40) a--; while (within(b + 1) && b - s0 < 40) b++;
        item.decks.push({ ax: T.pts[a][0], az: T.pts[a][1], bx: T.pts[b][0], bz: T.pts[b][1], half, top: T.ys[s0] + 0.2 });
        const edge = (k, side, lift) => { const [x, z, dx, dz] = T.pts[k]; return [x - dz * side * half, T.ys[k] + lift, z + dx * side * half]; };
        for (let k = a; k < b; k++) { const A = edge(k, -1, 0.2), B = edge(k + 1, -1, 0.2), Cc = edge(k + 1, 1, 0.2), D = edge(k, 1, 0.2);
          batch.quad('plank', A, B, Cc, D);
          { const [x0, z0, dx0, dz0] = T.pts[k], [x1, z1] = T.pts[k + 1], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, my = (T.ys[k] + T.ys[k + 1]) / 2, L = Math.hypot(x1 - x0, z1 - z0) / 2 + 0.01;   // rubber strips along both sides of each rail, and the groove the wheel flange runs in
            if (!T.road.tram) for (const side of [-1, 1]) for (const [o, w, key] of [[-0.115, 0.05, 'black'], [0.1, 0.04, 'black'], [-0.055, 0.02, 'groove']]) batch.box(key, mx - dz0 * side * (gauge + o * side), my + (key === 'groove' ? 0.199 : 0.2035), mz + dx0 * side * (gauge + o * side), dx0, dz0, L, 0.003, w); }
          // the road climbs the last hand's breadth to the panels on a short apron of asphalt at each side, as it does at a real crossing (no step)
          for (const side of [-1, 1]) { const p = edge(k, side, 0.2), q = edge(k + 1, side, 0.2), out = kk => { const [x, z, dx, dz] = T.pts[kk], ox = x - dz * side * (half + 1.6), oz = z + dx * side * (half + 1.6); return [ox, surface.heightAt(ox, oz) + 0.015, oz]; }, p0 = out(k), q0 = out(k + 1);
            batch.quad('apron', p, q, q0, p0); batch.quad('apron', q, p, p0, q0); }
          if ((k - a) % 2 === 0) { const [x, z, dx, dz] = T.pts[k]; batch.box('black', x, T.ys[k] + 0.2015, z, -dz, dx, half, 0.0015, 0.012); } }               // joints between the panels
        for (const k of [a, b]) { const [x, z, dx, dz] = T.pts[k]; batch.box('yellow', x, T.ys[k] + 0.202, z, -dz, dx, half, 0.002, 0.07); }                       // a yellow line at each end
      }
      // The gates close the whole way across: carriageway and pavements. (An arm used to reach just over half the carriageway from one side, so the
      // pavement and the far half stayed open and anyone could walk round it.) A road with pavements, or a wide one, has a post and an arm on each
      // side, meeting in the middle; a narrow lane has one arm right across.
      const whole = r.width + 2 * (r.sidewalk || 0), hands = r.sidewalk || r.width > 7 ? [-1, 1] : [-1];   // -1 is the left of the road as one approaches: where the warning post stands in Japan
      for (const way of [-1, 1]) for (const hand of hands) {
        const h = way === 1 ? first : last, { dx, dz } = h, back = h.track.road.width / 2 + 1.5, side = (whole / 2 + 0.45) * hand, x = h.x - dx * way * back - dz * way * side, z = h.z - dz * way * back + dx * way * side;
        if (!inside(x, z) || surface.classAt(x, z) === 30) continue;
        const y = surface.heightAt(x, z);
        const ox = -dx * way, oz = -dz * way, sx = -dz, sz = dx;        // (ox, oz): away from the track, towards people approaching. (sx, sz): across the road
        const face = (px, py, pz, hw, hh, key) => batch.quad(key, [px - sx * hw, py - hh, pz - sz * hw], [px + sx * hw, py - hh, pz + sz * hw], [px + sx * hw, py + hh, pz + sz * hw], [px - sx * hw, py + hh, pz - sz * hw]);
        // One warning post to each approach, on the near-side (left) of the road, as at a real crossing. The far hand has only a gate machine and its arm.
        // (Each approach used to have two full posts, four sets of lamps and crossbucks in all.)
        if (hand === -1) {
        batch.prism('concrete', x, y, y + 0.32, z, 0.24, 8);                                                       // footing
        for (let q = 0; q < 8; q++) batch.prism(q % 2 ? 'black' : 'yellow', x, y + 0.32 + q * 0.45, y + 0.32 + (q + 1) * 0.45, z, 0.07, 10);
        batch.prism('pole', x, y + 3.92, y + 4.0, z, 0.09, 10);
        batch.prism('pole', x, y + 4.0, y + 4.28, z, 0.07, 10, 0.17);                                                // loudspeaker
        // What else hangs on a real warning post: the steel bar the two lamps are bolted to, an equipment box strapped to the pole with its conduit
        // running down into the footing, a second small box under it, reflective bands, and beside the post the emergency button on its own short
        // stand (a red box in a yellow frame under a little roof), which every crossing in Japan has.
        fine.box('c|#2b2d2f', x - ox * 0.02, y + 2.9, z - oz * 0.02, sx, sz, 0.33, 0.025, 0.02);
        fine.box('c|#b9bdbe', x - ox * 0.12, y + 1.55, z - oz * 0.12, sx, sz, 0.11, 0.17, 0.06); fine.box('c|#8f9698', x - ox * 0.185, y + 1.55, z - oz * 0.185, sx, sz, 0.09, 0.14, 0.004); fine.box('c|#3a3d40', x - ox * 0.19, y + 1.5, z - oz * 0.19, sx, sz, 0.012, 0.03, 0.004);
        fine.box('c|#b9bdbe', x - ox * 0.11, y + 1.2, z - oz * 0.11, sx, sz, 0.07, 0.09, 0.045); fine.box('c|#6d7477', x - ox * 0.1, y + 0.72, z - oz * 0.1, sx, sz, 0.018, 0.4, 0.018);
        for (const h of [0.34, 1.02, 1.9]) fine.box('c|#8d9497', x, y + h, z, sx, sz, 0.075, 0.012, 0.075);
        { const ex = x + sx * 0.62 * -hand - ox * 0.05, ez = z + sz * 0.62 * -hand - oz * 0.05, ey = surface.heightAt(ex, ez);
          if (!isRoad(surface.classAt(ex, ez)) && !surface.solids.hit(ex, ez, null, 0.15)) { fine.box('c|#9d9b94', ex, ey + 0.04, ez, sx, sz, 0.11, 0.05, 0.11); fine.box('c|#e8c532', ex, ey + 0.62, ez, sx, sz, 0.03, 0.55, 0.03);
            fine.box('c|#e8c532', ex + ox * 0.03, ey + 1.32, ez + oz * 0.03, sx, sz, 0.13, 0.16, 0.07); fine.box('c|#c92a1e', ex + ox * 0.105, ey + 1.32, ez + oz * 0.105, sx, sz, 0.095, 0.12, 0.004); fine.box('c|#f2f2ee', ex + ox * 0.11, ey + 1.38, ez + oz * 0.11, sx, sz, 0.07, 0.025, 0.004);
            fine.box('c|#1c1d1f', ex + ox * 0.115, ey + 1.29, ez + oz * 0.115, sx, sz, 0.03, 0.03, 0.006); fine.box('c|#3a3d40', ex + ox * 0.02, ey + 1.5, ez + oz * 0.02, sx, sz, 0.16, 0.012, 0.11); surface.solids.as('crossing_post').circle(ex, ez, 0.08, 1.5, ey); } }
        // crossbuck, then the two red lamps on round black back plates with hoods
        for (const tilt of [-1, 1]) { const t0 = 0.36 * tilt; for (let q = 0; q < 4; q++) { const f0 = q / 4 * 2 - 1, f1 = (q + 1) / 4 * 2 - 1, o = 0.1 + (tilt > 0 ? 0.012 : 0);
          batch.quad(q % 2 ? 'black' : 'yellow', [x + sx * 0.62 * f0 + ox * o, y + 3.6 + t0 * f0 - 0.07, z + sz * 0.62 * f0 + oz * o], [x + sx * 0.62 * f1 + ox * o, y + 3.6 + t0 * f1 - 0.07, z + sz * 0.62 * f1 + oz * o], [x + sx * 0.62 * f1 + ox * o, y + 3.6 + t0 * f1 + 0.07, z + sz * 0.62 * f1 + oz * o], [x + sx * 0.62 * f0 + ox * o, y + 3.6 + t0 * f0 + 0.07, z + sz * 0.62 * f0 + oz * o]); } }
        batch.box('black', x + ox * 0.06, y + 2.9, z + oz * 0.06, sx, sz, 0.46, 0.05, 0.05, { bottom: true });
        for (const s2 of [-1, 1]) {
          const lx = x + sx * s2 * 0.34, lz = z + sz * s2 * 0.34;
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 18), blackMaterial); plate.position.set(lx + ox * 0.1, y + 2.9, lz + oz * 0.1); plate.lookAt(plate.position.x + ox, plate.position.y, plate.position.z + oz); plate.rotateX(Math.PI / 2); group.add(plate);
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 16), new THREE.MeshStandardMaterial({ color: '#5a1612', emissive: '#ff2a1a', emissiveIntensity: 0, roughness: 0.35 }));
          lamp.position.set(lx + ox * 0.13, y + 2.9, lz + oz * 0.13); lamp.lookAt(lamp.position.x + ox, lamp.position.y, lamp.position.z + oz); lamp.rotateX(Math.PI / 2);
          lamp.userData.phase = s2; dynamic.add(lamp); item.lamps.push(lamp);
          batch.box('black', lx + ox * 0.22, y + 3.06, lz + oz * 0.22, sx, sz, 0.15, 0.012, 0.11, { bottom: true });                                           // hood
        }
        // train direction indicator: a black box whose arrow lights up the way the train is travelling
        batch.box('black', x + ox * 0.07, y + 2.42, z + oz * 0.07, sx, sz, 0.36, 0.11, 0.05, { bottom: true });
        for (const sign of [-1, 1]) {
          const cxa = x + sx * sign * 0.16 + ox * 0.125, cza = z + sz * sign * 0.16 + oz * 0.125, g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute([cxa + sx * sign * 0.13, y + 2.42, cza + sz * sign * 0.13, cxa - sx * sign * 0.07, y + 2.5, cza - sz * sign * 0.07, cxa - sx * sign * 0.07, y + 2.34, cza - sz * sign * 0.07], 3)); g.computeVertexNormals();
          const arrow = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#3a1512', emissive: '#ff3a22', emissiveIntensity: 0, side: THREE.DoubleSide })); arrow.userData.sign = sign; dynamic.add(arrow); item.arrows.push(arrow);
        }
        item.across = [sx, sz];
        // warning plate (yellow, with smudged dark marks in place of lettering) and an emergency button box
        face(x + ox * 0.085, y + 1.95, z + oz * 0.085, 0.27, 0.19, 'yellow');
        for (const [u, v, w2, h2] of [[-0.12, 0.06, 0.09, 0.05], [0.08, 0.07, 0.11, 0.045], [-0.03, -0.06, 0.16, 0.05]]) face(x + sx * u + ox * 0.09, y + 1.95 + v, z + sz * u + oz * 0.09, w2, h2, 'black');
        batch.box('red', x + ox * 0.1, y + 1.38, z + oz * 0.1, sx, sz, 0.1, 0.13, 0.05, { bottom: true });
        }
        // gate machine and arm: the arm pivots at the machine, from raised (nearly vertical) down to level, with a counterweight behind
        const reach = hands.length > 1 ? whole / 2 + 0.5 : whole + 0.75, pivot = new THREE.Group(), arm = new THREE.Mesh(new THREE.BoxGeometry(reach, 0.075, 0.075), armMaterial);
        arm.position.x = reach / 2; arm.castShadow = true; pivot.add(arm);
        const weight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.11), blackMaterial); weight.position.x = -0.32; pivot.add(weight);
        for (const f of [0.35, 0.68, 0.96]) { const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: '#6a1a14', emissive: '#ff2a1a', emissiveIntensity: 0 })); dot.position.set(reach * f, -0.09, 0); pivot.add(dot); item.dots.push(dot); }
        pivot.position.set(x + dx * way * 0.3, y + 1.05, z + dz * way * 0.3); pivot.userData.dir = [dz * way * hand, -dx * way * hand];
        pivot.rotation.y = Math.atan2(-pivot.userData.dir[1], pivot.userData.dir[0]); dynamic.add(pivot); item.arms.push(pivot);
        // the machine: a concrete footing, a pedestal with a door, the wider housing of the mechanism above it with a sloped cap, and the hub the arm turns on
        { const [ux, uz] = pivot.userData.dir, mx = x + dx * way * 0.3 - ux * 0.1, mz = z + dz * way * 0.3 - uz * 0.1, nx = -uz, nz = ux;
          batch.box('concrete', mx, y + 0.05, mz, ux, uz, 0.3, 0.07, 0.26); batch.box('machine', mx, y + 0.5, mz, ux, uz, 0.15, 0.4, 0.13); batch.box('machine', mx, y + 1.08, mz, ux, uz, 0.21, 0.2, 0.17);
          batch.box('black', mx, y + 0.895, mz, ux, uz, 0.165, 0.012, 0.145); batch.box('pole', mx, y + 1.3, mz, ux, uz, 0.23, 0.022, 0.19); batch.box('pole', mx, y + 1.335, mz, ux, uz, 0.15, 0.015, 0.12);
          batch.box('black', mx + nx * 0.133 * way, y + 0.5, mz + nz * 0.133 * way, ux, uz, 0.11, 0.3, 0.004); batch.box('pole', mx + nx * 0.14 * way + ux * 0.07, y + 0.5, mz + nz * 0.14 * way + uz * 0.07, ux, uz, 0.012, 0.04, 0.008);   // door and handle
          const px = x + dx * way * 0.3, pz = z + dz * way * 0.3; tube('black', [px - nx * 0.21, y + 1.05, pz - nz * 0.21], [px + nx * 0.21, y + 1.05, pz + nz * 0.21], 0.1, 10); tube('pole', [px - nx * 0.23, y + 1.05, pz - nz * 0.23], [px + nx * 0.23, y + 1.05, pz + nz * 0.23], 0.035, 8); }
        const gate = surface.solids.as('crossing_gate').segment(x, z, x + pivot.userData.dir[0] * reach, z + pivot.userData.dir[1] * reach, 0.12, 1.25, y); gate.off = true; item.gates.push(gate);
        surface.solids.as('crossing_post').circle(x, z, 0.2);
        // stop line on the road, and a low fence along the track away from the road
        if (hand === -1) { const lx = h.x - dx * way * (back + 1.5), lz = h.z - dz * way * (back + 1.5); batch.box('white', lx, surface.heightAt(lx, lz) + 0.012, lz, sx, sz, r.width / 2 - 0.2, 0.012, 0.22); }
        { const ax = -pivot.userData.dir[0], az = -pivot.userData.dir[1]; let last = null;
          for (let d = 0.6; d <= 7.6; d += 1.75) { const fx = x + ax * d + dx * way * 0.25, fz = z + az * d + dz * way * 0.25, cls = surface.classAt(fx, fz); if (cls === 30 || cls === 20 || isRoad(cls) || !inside(fx, fz)) break;
            const fy = surface.heightAt(fx, fz); batch.box('pole', fx, fy + 0.55, fz, ax, az, 0.035, 0.55, 0.035);
            if (last) { for (const hh of [0.5, 0.95]) batch.box('pole', (fx + last[0]) / 2, (fy + last[1]) / 2 + hh, (fz + last[2]) / 2, ax, az, 0.88, 0.02, 0.02); surface.solids.as('fence').segment(last[0], last[2], fx, fz, 0.06, 1.0, fy); }
            last = [fx, fy, fz]; } }
      }
      if (item.arms.length) crossings.push(item);
    }
  }

  // --- Stations: where the map has a station mark (a railway POI) near a track, build a platform with a canopy. On double track, one on each outer side ---
  const signs = [], vending = [];
  const gateSpots = [], stairsBuilt = [];   /* the station gates that are drawn: [x, z, facing x, facing z] just outside each, for the export */
  const stations = [], served = [], SKIP = ['subway', 'subway_entrance', 'train_station_entrance'];
  const buildPlatform = (track, ti, at, side) => {
    const elevated=raisedAt(track,at,1.5);
    const lenP = Math.min(46, track.length - 14);
    if (lenP < 24) return false;
    const s0 = Math.max(6, Math.min(track.length - lenP - 6, at - lenP / 2)), H = 1.05, deckPts = [];
    if (!elevated) { let n = 0, all = 0; for (let s = s0; s <= s0 + lenP; s += 4) { const [x, z, dx, dz] = along(track, s), v = surface.classAt(x - dz * side * 3.4, z + dx * side * 3.4); all++; if (v !== 30 && v !== 20 && !(v >= 14 && v <= 17)) n++; } if (n < all * 0.7) return false; }
    // The way in: a small roofed gate, with the station's name across the front, two ticket gates and a ticket machine. On the ground it stands at the
    // foot of the platform's ramp; at a station up on a viaduct, at the foot of the stairs (flip: the platform lies the other way along the track).
    const gateAt = (sG, flip) => {
      const [x, z, dx0, dz0] = along(track, sG), dx = flip ? -dx0 : dx0, dz = flip ? -dz0 : dz0, cx = x - dz0 * side * 3.4, cz = z + dx0 * side * 3.4, gy = surface.heightAt(cx, cz), nx = -dz0 * side, nz = dx0 * side;
      const postNear = crossings.some(c => c.arms.some(a => Math.hypot(a.position.x - cx, a.position.z - cz) < 3.4));   // a level-crossing post already stands here (it used to come up through the gate roof)
      if (!postNear && !surface.railAt(cx + nx * 1.2, cz + nz * 1.2) && surface.classAt(cx, cz) !== 30) {
        const at = (u, v) => [cx + dx * u + nx * v, cz + dz * u + nz * v];
        for (const [u, v] of [[-1.4, -1.5], [-1.4, 1.5], [1.4, -1.5], [1.4, 1.5]]) { const q = at(u, v); batch.box('pole', q[0], gy + 1.45, q[1], dx, dz, 0.07, 1.45, 0.07); surface.solids.as('post').circle(q[0], q[1], 0.12, 2.9); }
        batch.box('roof', cx, gy + 3.0, cz, dx, dz, 1.75, 0.07, 1.9, { bottom: true }); batch.box('roofEdge', cx, gy + 2.9, cz, dx, dz, 1.78, 0.05, 1.93);
        { const q = at(-1.52, 0); signs.push({ x: q[0], y: gy + 2.42, z: q[1], dx: nx, dz: nz, side, gate: true }); } { const q = at(-2.7, 0); gateSpots.push([q[0], q[1], -dx, -dz]); }                                                // name board across the front, facing the way you come
        for (const v of [-0.64, 0.64])  /* the middle way through is wide enough to walk: 1.06 m between the cabinets */ { const q = at(0.2, v); batch.box('machine', q[0], gy + 0.5, q[1], dx, dz, 0.55, 0.5, 0.11); fine.box('c|#2f66b0', q[0] - dx * 0.3, gy + 1.005, q[1] - dz * 0.3, dx, dz, 0.12, 0.006, 0.07); fine.box('c|#c8463c', q[0], gy + 0.55, q[1], dx, dz, 0.03, 0.2, 0.115); surface.solids.as('ticket_gate').segment(q[0] - dx * 0.5, q[1] - dz * 0.5, q[0] + dx * 0.5, q[1] + dz * 0.5, 0.11, 1.0); }
        for (const v of [-1.3, 1.3]) { const q = at(0.2, v); batch.box('machine', q[0], gy + 0.5, q[1], dx, dz, 0.55, 0.5, 0.11); surface.solids.as('ticket_gate').segment(q[0] - dx * 0.5, q[1] - dz * 0.5, q[0] + dx * 0.5, q[1] + dz * 0.5, 0.14, 1.0); }
        // The ticket gates, part by part: a stainless body on a dark plinth, the pad you touch a card on, the slot for a paper ticket, the lamp that shows
        // which way the gate is open, and the two small flaps between each pair of bodies.
        for (const v of [-1.3, -0.55, 0.55, 1.3]) { const q = at(0.2, v), B = (keyName, u, y, w, hx, hy, hz) => { const c = at(0.2 + u, v + w); fine.box(keyName, c[0], gy + y, c[1], dx, dz, hx, hy, hz, { bottom: true }); };
          B('c|#3a3d40', 0, 0.04, 0, 0.57, 0.04, 0.125); B('c|#d9dcdd', 0, 1.012, 0, 0.56, 0.012, 0.118); B('c|#22262a', 0, 0.93, 0, 0.555, 0.02, 0.113);
          { const c = at(0.2 - 0.36, v); fine.box('c|#1d5fb8', c[0], gy + 1.04, c[1], dx, dz, 0.1, 0.012, 0.085); fine.box('c|#7fd0ff', c[0], gy + 1.054, c[1], dx, dz, 0.05, 0.003, 0.04); }      // card pad
          B('c|#e9c01f', -0.12, 1.03, 0, 0.04, 0.008, 0.035); B('c|#15181a', -0.12, 1.04, 0, 0.03, 0.003, 0.012); B('c|#15181a', 0.38, 1.03, 0, 0.05, 0.006, 0.04);                                    // ticket slot, and where it comes out
          for (const sgn of [-1, 1]) { const c = at(0.2 + sgn * 0.555, v); fine.box('c|#15181a', c[0], gy + 0.78, c[1], nx, nz, 0.07, 0.07, 0.006); fine.prism(sgn < 0 ? 'c|#3ad27a' : 'c|#d8261c', c[0] + dx * sgn * 0.008, gy + 0.745, gy + 0.815, c[1] + dz * sgn * 0.008, 0.035, 8); }   // go / no-entry lamp at each end
          for (let k = -2; k <= 2; k++) B('c|#8d9294', k * 0.2, 0.5, 0.119, 0.004, 0.36, 0.003);
          if (v < 1.2) { const gap = v < 0 && v > -1 ? 1.1 : 0.75; for (const [w, tilt] of [[0.125, 0.5], [gap - 0.125, -0.5]]) { const c = at(0.2 + 0.05, v + w + (w < 0.2 ? 0.11 : -0.11)); fine.box('c|#59626b', c[0], gy + 0.62, c[1], nx * Math.cos(tilt) + dx * Math.sin(tilt), nz * Math.cos(tilt) + dz * Math.sin(tilt), 0.12, 0.2, 0.012); } }   // flaps, half open
        }
        // above the ticket machine, the fare map: a white board with the lines drawn across it
        { const q = at(-0.6, 1.72), F = (keyName, u, y, hx, hy, out = 0.02) => { const c = [q[0] + dx * u - nx * (0.06 + out), q[1] + dz * u - nz * (0.06 + out)]; fine.box(keyName, c[0], gy + y, c[1], dx, dz, hx, hy, 0.004); };
          batch.box('board', q[0] - nx * 0.05, gy + 2.2, q[1] - nz * 0.05, dx, dz, 0.75, 0.3, 0.02);
          F('c|#f4f4f1', 0, 2.2, 0.72, 0.27); F('c|#c8463c', -0.05, 2.3, 0.6, 0.012, 0.025); F('c|#2f66b0', 0.1, 2.18, 0.5, 0.012, 0.025); F('c|#3f9a5b', -0.15, 2.08, 0.45, 0.012, 0.025);
          for (let k = -4; k <= 4; k++) { F('c|#22262a', k * 0.13 - 0.05, 2.3, 0.014, 0.022, 0.03); if (k % 2 === 0) F('c|#22262a', k * 0.12 + 0.1, 2.18, 0.014, 0.022, 0.03); }
          F('c|#d8261c', -0.05, 2.3, 0.03, 0.03, 0.032);                                                                         // "you are here"
          // on the machine itself: the fare buttons, the coin and note slots, the tray and the handset
          for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) fine.box(r === 0 && k < 2 ? 'c|#e9c01f' : 'c|#dfe9ee', q[0] - nx * 0.245 + dx * (k - 2) * 0.1, gy + 0.98 - r * 0.07, q[1] - nz * 0.245 + dz * (k - 2) * 0.1, dx, dz, 0.035, 0.022, 0.006);
          const m2 = (keyName, u, y, hx, hy) => fine.box(keyName, q[0] - nx * 0.245 + dx * u, gy + y, q[1] - nz * 0.245 + dz * u, dx, dz, hx, hy, 0.006);
          m2('c|#b9bdc0', 0.3, 1.3, 0.06, 0.035); m2('c|#0b0c0d', 0.3, 1.3, 0.004, 0.025); m2('c|#b9bdc0', 0.3, 1.18, 0.08, 0.03); m2('c|#0b0c0d', 0.3, 1.18, 0.06, 0.006);
          m2('c|#0b0c0d', 0.1, 0.5, 0.2, 0.05); m2('c|#b9bdc0', 0.1, 0.44, 0.2, 0.012); m2('c|#e9ecee', -0.32, 0.62, 0.05, 0.1); m2('c|#22262a', -0.32, 0.62, 0.02, 0.08);
        }
        { const q = at(-0.6, 1.62); batch.box('white', q[0], gy + 1.0, q[1], dx, dz, 0.45, 0.8, 0.14); fine.box('c|#15181a', q[0] - nx * 0.142, gy + 1.3, q[1] - nz * 0.142, dx, dz, 0.3, 0.2, 0.004); fine.box('c|#3ad27a', q[0] - nx * 0.142, gy + 0.95, q[1] - nz * 0.142, dx, dz, 0.2, 0.05, 0.004); fine.box('c|#22262a', q[0] - nx * 0.142, gy + 0.7, q[1] - nz * 0.142, dx, dz, 0.25, 0.06, 0.004); surface.solids.as('ticket_machine').circle(q[0], q[1], 0.45, 1.8); }   // ticket machine
          // its back is the service side: a door panel with its seam, a lock, a row of vent slats and a maker's plate
          { const q = at(-0.6, 1.62), bx = q[0] + nx * 0.142, bz = q[1] + nz * 0.142; for (const [u, y, w, h] of [[0, 1.72, 0.4, 0.006], [0, 0.3, 0.4, 0.006], [-0.4, 1.01, 0.006, 0.71], [0.4, 1.01, 0.006, 0.71]]) fine.box('c|#9a9ea0', bx + dx * u, gy + y, bz + dz * u, dx, dz, w, h, 0.004);
            for (let k = 0; k < 6; k++) fine.box('c|#6f7477', bx, gy + 0.45 + k * 0.045, bz, dx, dz, 0.28, 0.012, 0.006); fine.box('c|#3a3d40', bx + dx * 0.33, gy + 1.05, bz + dz * 0.33, dx, dz, 0.025, 0.045, 0.01); fine.box('c|#c9cccd', bx - dx * 0.25, gy + 1.6, bz - dz * 0.25, dx, dz, 0.09, 0.04, 0.004); }
      }
    };
    if (!elevated && s0 - 8 > 0) gateAt(s0 - 7.2, false);
    for (let s = s0 - 5; s <= s0 + lenP + 5; s += 1) {
      const [x, z, dx, dz] = along(track, s), px = x - dz * side * 3.4, pz = z + dx * side * 3.4, base = yAt(track, s), k = Math.min(1, Math.max(0, Math.min(s - (s0 - 5), s0 + lenP + 5 - s) / 5));
      deckPts.push([px, pz, base + 0.02 + H * k]);
      if (elevated) batch.box('concrete', px + dx * 0.5, base - 0.3, pz + dz * 0.5, dx, dz, 0.52, 0.3, 1.7, { bottom: true });       // an elevated station extends the deck under the platform
      if (s < s0 || s >= s0 + lenP) { if (s < s0 + lenP + 5) { const nx2 = along(track, s + 1)[0] - x, nz2 = along(track, s + 1)[1] - z; batch.box('platform', px + nx2 / 2, base + (H * k) / 2 + 0.02, pz + nz2 / 2, dx, dz, 0.52, Math.max(0.03, H * k / 2 + 0.02), 1.6, { bottom: true }); } continue; }   // ramps at both ends
      batch.box('platform', px + dx * 0.5, base + H / 2, pz + dz * 0.5, dx, dz, 0.52, H / 2, 1.6, { bottom: true });
      // The platform's sides are laid in courses of concrete block (bed joints, and upright joints staggered row by row), under a nosing slab that overhangs the track
      for (const e of [-1, 1]) { const fx = px + dz * e * 1.602 + dx * 0.5, fz = pz - dx * e * 1.602 + dz * 0.5, rows = Math.max(2, Math.round(H / 0.3));
        for (let r = 1; r < rows; r++) fine.box('c|#8d897f', fx, base + H * r / rows, fz, dx, dz, 0.52, 0.006, 0.004);
        for (let r = 0; r < rows; r++) { const u = ((Math.round(s) + r) % 2 ? 0.25 : -0.25); fine.box('c|#8d897f', fx + dx * u, base + H * (r + 0.5) / rows, fz + dz * u, dx, dz, 0.005, H / rows / 2, 0.004); } }
      fine.box('c|#d2cfc5', px + dz * side * 1.64 + dx * 0.5, base + H - 0.04, pz - dx * side * 1.64 + dz * 0.5, dx, dz, 0.52, 0.04, 0.08);
      batch.box('yellow', px + dz * side * 1.25 + dx * 0.5, base + H + 0.012, pz - dx * side * 1.25 + dz * 0.5, dx, dz, 0.52, 0.012, 0.15);          // yellow line
      const rel = s - s0;
      if (rel > lenP * 0.2 && rel < lenP * 0.8) {                                                                                             // canopy
        batch.box('roof', px + dx * 0.5, base + H + 3.25, pz + dz * 0.5, dx, dz, 0.52, 0.06, 2.0, { bottom: true });
        // the canopy is a real roof: standing seams across the sheet, two purlins under it, a gutter along the back edge, and on each post a base plate and the downpipe
        fine.box('c|#5d6b75', px + dx * 0.5, base + H + 3.325, pz + dz * 0.5, dx, dz, 0.02, 0.014, 2.0);
        for (const o of [-1.0, 0.7]) fine.box('c|#6a7075', px - dz * side * o + dx * 0.5, base + H + 3.19, pz + dx * side * o + dz * 0.5, dx, dz, 0.52, 0.05, 0.04);
        fine.box('c|#7b8185', px - dz * side * 2.06 + dx * 0.5, base + H + 3.2, pz + dx * side * 2.06 + dz * 0.5, dx, dz, 0.52, 0.05, 0.06);
        if (Math.round(rel) % 6 === 0) { const qx = px - dz * side * 0.9, qz = pz + dx * side * 0.9; fine.box('c|#5f6569', qx, base + H + 0.012, qz, dx, dz, 0.13, 0.012, 0.13); fine.prism('c|#a9adab', qx - dz * side * 0.1, base + H, base + H + 3.2, qz + dx * side * 0.1, 0.028, 6);
          fine.box('c|#f4f4f1', qx + dz * side * 0.075, base + H + 1.9, qz - dx * side * 0.075, dx, dz, 0.06, 0.09, 0.004); fine.box('c|#2f66b0', qx + dz * side * 0.078, base + H + 1.9, qz - dx * side * 0.078, dx, dz, 0.04, 0.05, 0.003); }
        if (Math.round(rel) % 6 === 0) { batch.box('pole', px - dz * side * 0.9, base + H + 1.6, pz + dx * side * 0.9, dx, dz, 0.07, 1.62, 0.07); { // a row of four seats on a beam with two legs
          const cx = px - dz * side * 0.45 + dx * 2, cz = pz + dx * side * 0.45 + dz * 2, ty = base + H;
          batch.box('pole', cx, ty + 0.36, cz, dx, dz, 1.0, 0.025, 0.035); surface.solids.as('fence').segment(cx - dx * 0.85, cz - dz * 0.85, cx + dx * 0.85, cz + dz * 0.85, 0.24, 0.9, ty); for (const u of [-0.8, 0.8]) { fine.box('c|#7b8185', cx + dx * u, ty + 0.18, cz + dz * u, dx, dz, 0.03, 0.18, 0.03); fine.box('c|#7b8185', cx + dx * u, ty + 0.012, cz + dz * u, dx, dz, 0.04, 0.012, 0.2); }
          for (let k = 0; k < 4; k++) { const u = (k - 1.5) * 0.5, col = k % 2 ? 'c|#3f6f8f' : 'c|#4a7fa3'; fine.box(col, cx + dx * u + dz * side * 0.02, ty + 0.42, cz + dz * u - dx * side * 0.02, dx, dz, 0.22, 0.03, 0.2); fine.box(col, cx + dx * u - dz * side * 0.2, ty + 0.66, cz + dz * u + dx * side * 0.2, dx, dz, 0.22, 0.2, 0.025); }
        } }
      }
      { // The back of the platform: a low kerb, posts, rails and thin uprights (you can see through it), and here and there a poster board
        const bx = px - dz * side * 1.52 + dx * 0.5, bz = pz + dx * side * 1.52 + dz * 0.5, ty = base + H, rr = Math.round(rel);
        batch.box('platformEdge', bx, ty + 0.06, bz, dx, dz, 0.52, 0.06, 0.05);
        surface.solids.as('fence').segment(bx - dx * 0.55, bz - dz * 0.55, bx + dx * 0.55, bz + dz * 0.55, 0.08, 1.3, ty);                 // you cannot walk through the fence (or fall off the back of the platform)
        for (const yy of [0.3, 0.75, 1.2]) fine.box('c|#e9e9e4', bx, ty + yy, bz, dx, dz, 0.52, 0.018, 0.018);
        for (let k = 0; k < 4; k++) fine.box('c|#e9e9e4', bx + dx * (k * 0.25 - 0.375), ty + 0.75, bz + dz * (k * 0.25 - 0.375), dx, dz, 0.008, 0.45, 0.008);
        if (rr % 2 === 0) batch.box('pole', bx - dx * 0.5, ty + 0.65, bz - dz * 0.5, dx, dz, 0.03, 0.65, 0.03);
        if (rr % 9 === 4) { const col = ['#c8463c', '#2f66b0', '#3f9a5b', '#d9a91a'][(rr / 9 | 0) % 4]; batch.box('board', bx + dz * side * 0.05, ty + 1.15, bz - dx * side * 0.05, dx, dz, 0.75, 0.5, 0.02); fine.box(`c|${col}`, bx + dz * side * 0.075, ty + 1.3, bz - dx * side * 0.075, dx, dz, 0.68, 0.28, 0.004); fine.box('c|#3a3d40', bx + dz * side * 0.075, ty + 0.85, bz - dx * side * 0.075, dx, dz, 0.5, 0.03, 0.004); fine.box('c|#3a3d40', bx + dz * side * 0.075, ty + 0.75, bz - dx * side * 0.075, dx, dz, 0.36, 0.02, 0.004); }
      }
      const R = Math.round(rel), topY = base + H;
      batch.box('platformEdge', px + dz * side * 1.56 + dx * 0.5, topY - 0.09, pz - dx * side * 1.56 + dz * 0.5, dx, dz, 0.52, 0.09, 0.05);                 // dark band along the platform edge (track side)
      batch.box('white', px + dz * side * 1.5 + dx * 0.5, topY + 0.006, pz - dx * side * 1.5 + dz * 0.5, dx, dz, 0.52, 0.006, 0.05);                         // white edge line
      if (R % 5 === 2) batch.box('white', px + dz * side * 0.95, topY + 0.006, pz - dx * side * 0.95, dx, dz, 0.45, 0.006, 0.12);                             // boarding position marks
      if (rel > lenP * 0.2 && rel < lenP * 0.8) {
        for (const e of [-1, 1]) batch.box('roofEdge', px - dz * e * 1.98 + dx * 0.5, topY + 3.17, pz + dx * e * 1.98 + dz * 0.5, dx, dz, 0.52, 0.11, 0.04, { bottom: true });   // canopy fascia
        if (R % 6 === 0) batch.box('pole', px, topY + 3.12, pz, -dz, dx, 1.95, 0.06, 0.05, { bottom: true });                                                // canopy beam
        if (R % 6 === 3) batch.box('light', px + dz * side * 0.4, topY + 3.13, pz - dx * side * 0.4, dx, dz, 0.75, 0.035, 0.07, { bottom: true });            // strip light
        if (R % 12 === 9) { batch.box('pole', px, topY + 2.95, pz, dx, dz, 0.02, 0.2, 0.02); batch.box('guide', px, topY + 2.6, pz, dx, dz, 0.8, 0.17, 0.035, { bottom: true }); batch.box('yellow', px + dx * 0.55, topY + 2.6, pz + dz * 0.55, dx, dz, 0.14, 0.12, 0.04, { bottom: true }); }   // hanging guide sign
      }
      if (R === Math.round(lenP / 2)) signs.push({ x: px - dz * side * 1.4, y: topY + 1.55, z: pz + dx * side * 1.4, dx, dz, side });                         // station name board (built below)
      if (R === Math.round(lenP * 0.3)) { vending.push({ x: px - dz * side * 1.05, y: topY, z: pz + dx * side * 1.05, dx, dz, side }); surface.solids.as('vending').segment(px - dz * side * 1.05 - dx * 0.3, pz + dx * side * 1.05 - dz * 0.3, px - dz * side * 1.05 + dx * 0.3, pz + dx * side * 1.05 + dz * 0.3, 0.4, 1.9, topY); }                          // vending machine
      if (R === Math.round(lenP * 0.3) + 3) { batch.prism('bin', px - dz * side * 1.1, topY, topY + 0.8, pz + dx * side * 1.1, 0.24, 8); { const qx = px - dz * side * 1.1, qz = pz + dx * side * 1.1;   // the bin has a foot, a dark band of openings under a lid that overhangs, and labels saying what goes in
        fine.prism('c|#3d4a44', qx, topY, topY + 0.05, qz, 0.255, 8); fine.prism('c|#16181a', qx, topY + 0.56, topY + 0.68, qz, 0.246, 8); fine.prism('c|#4f5f57', qx, topY + 0.8, topY + 0.85, qz, 0.27, 8); fine.prism('c|#44524b', qx, topY + 0.85, topY + 0.9, qz, 0.27, 8, 0.12);
        for (const [u, col] of [[-0.11, '#2f66b0'], [0.11, '#d9a91a']]) fine.box(`c|${col}`, qx + dx * u + dz * side * 0.236, topY + 0.38, qz + dz * u - dx * side * 0.236, dx, dz, 0.07, 0.09, 0.004); } surface.solids.as('other').segment(px - dz * side * 1.1, pz + dx * side * 1.1, px - dz * side * 1.1 + 0.01, pz + dx * side * 1.1, 0.26, 0.8, topY); }                    // litter bin
      if (R === Math.round(lenP * 0.68)) { batch.box('pole', px - dz * side * 1.2, topY + 1.3, pz + dx * side * 1.2, dx, dz, 0.035, 1.3, 0.035); surface.solids.as('pole').segment(px - dz * side * 1.2, pz + dx * side * 1.2, px - dz * side * 1.2 + 0.01, pz + dx * side * 1.2, 0.07, 2.6, topY); batch.box('clock', px - dz * side * 1.2, topY + 2.75, pz + dx * side * 1.2, dx, dz, 0.3, 0.3, 0.06, { bottom: true }); }   // clock
    }
    surface.addPlatform(deckPts, 3.2, 'platform');                                   // a platform can be walked onto (one up on a viaduct is reached by its stairs)
    if (elevated) {
      // The station building of a station on a viaduct is the space under its platform, walled in: a base course, a long band of glazing with slim
      // mullions, a coloured fascia over it, pale panels up to the slab, and a door every dozen metres. It is left open wherever a road or a path goes
      // through under the tracks, where a building already stands, and where the viaduct is too low to stand under.
      const wallMetre = (wx, wz, dx, dz, g, T, k, door, edge) => { const ox = -dz * side, oz = dx * side;
            batch.box('c|#dcd7ca', wx, (g + T) / 2, wz, dx, dz, 0.5, (T - g) / 2, 0.07, { bottom: true });                                           // the wall itself
            batch.box('c|#8b877d', wx + ox * 0.085, g + 0.18, wz + oz * 0.085, dx, dz, 0.5, 0.18, 0.02);                                             // base course
            batch.box('c|#2a6a94', wx + ox * 0.1, g + 2.98, wz + oz * 0.1, dx, dz, 0.5, 0.27, 0.035); batch.box('c|#e8e4d8', wx + ox * 0.137, g + 2.76, wz + oz * 0.137, dx, dz, 0.5, 0.025, 0.004);   // the fascia, with a pale line along its foot
            if (door) { batch.box('c|#3b4248', wx + ox * 0.08, g + 1.1, wz + oz * 0.08, dx, dz, 0.46, 1.1, 0.015); fine.box('c|#9aa0a4', wx + ox * 0.1 + dx * 0.3, g + 1.05, wz + oz * 0.1 + dz * 0.3, dx, dz, 0.012, 0.14, 0.02); fine.box('c|#565b60', wx + ox * 0.097, g + 2.24, wz + oz * 0.097, dx, dz, 0.5, 0.04, 0.012); }
            else if (!edge) { batch.box('c|#2a3842', wx + ox * 0.08, g + 1.55, wz + oz * 0.08, dx, dz, 0.5, 0.95, 0.012);                             // glazing: dark from outside by day
              batch.box('c|#7d858a', wx + ox * 0.095, g + 0.57, wz + oz * 0.095, dx, dz, 0.5, 0.03, 0.02); batch.box('c|#7d858a', wx + ox * 0.095, g + 2.53, wz + oz * 0.095, dx, dz, 0.5, 0.03, 0.02);
              if (k % 2 === 1) batch.box('c|#7d858a', wx + ox * 0.095 - dx * 0.5, g + 1.55, wz + oz * 0.095 - dz * 0.5, dx, dz, 0.02, 0.98, 0.02);
              batch.box('c|#3c4f5b', wx + ox * 0.0935, g + 2.2, wz + oz * 0.0935, dx, dz, 0.5, 0.27, 0.002); }                                       // the sky, dimly, in the top of the glass
            if (k % 4 === 0) fine.box('c|#bdb8ab', wx + ox * 0.075 - dx * 0.5, (g + 3.3 + T) / 2, wz + oz * 0.075 - dz * 0.5, dx, dz, 0.006, (T - g - 3.3) / 2, 0.004);   // panel joints above
            surface.solids.as('station_wall').segment(wx - dx * 0.5, wz - dz * 0.5, wx + dx * 0.5, wz + dz * 0.5, 0.1, T - g, g); };
      { const O = 5.12, runs = []; let run = null;
        for (let q = s0; q < s0 + lenP; q += 1) { const [x, z, dx, dz] = along(track, q + 0.5), wx = x - dz * side * O, wz = z + dx * side * O, g = surface.heightAt(wx, wz), T = yAt(track, q) - 0.62, v = surface.classAt(wx, wz), ok = T - g >= 3.6 && v !== 30 && v !== 20 && !(v >= 10 && v <= 17) && Math.max(Math.abs(wx), Math.abs(wz)) < half - 2;
          if (!ok) { run = null; continue; } if (!run) runs.push(run = []); run.push([wx, wz, dx, dz, g, T, Math.round(q - s0)]); }
        for (const r of runs) { if (r.length < 6) continue; const nxO = (p) => [-p[3] * side, p[2] * side];
          r.forEach((p, k) => wallMetre(p[0], p[1], p[2], p[3], p[4], p[5], k, r.length > 10 && k % 12 === 6, k === 0 || k === r.length - 1));
          for (const p of [r[0], r.at(-1)]) { const [wx, wz, dx, dz, g, T] = p, e = p === r[0] ? -1 : 1, [ox, oz] = nxO(p), cx = wx + dx * e * 0.5 - ox * 1.6, cz = wz + dz * e * 0.5 - oz * 1.6;   // the end walls, back to the viaduct
            batch.box('c|#dcd7ca', cx, (g + T) / 2, cz, ox, oz, 1.66, (T - g) / 2, 0.07, { bottom: true }); batch.box('c|#2a6a94', cx + dx * e * 0.09, g + 2.98, cz + dz * e * 0.09, ox, oz, 1.66, 0.27, 0.03); batch.box('c|#8b877d', cx + dx * e * 0.085, g + 0.18, cz + dz * e * 0.085, ox, oz, 1.66, 0.18, 0.02);
            surface.solids.as('station_wall').segment(cx - ox * 1.6, cz - oz * 1.6, cx + ox * 1.6, cz + oz * 1.6, 0.1, T - g, g); }
          const m = r[Math.floor(r.length / 2)], [ox, oz] = nxO(m); signs.push({ x: m[0] + ox * 0.16, y: m[4] + 2.98 - 1.55 + 1.55, z: m[1] + oz * 0.16, dx: m[2], dz: m[3], side, gate: true, wall: true }); } }
      // The stairs up to a platform on a viaduct: a straight flight beside the viaduct, from the ground to the foot of the platform's end ramp. It is
      // built at whichever end has clear ground for it (no building, no water in its way); the gate with the ticket barriers stands at its foot.
      /* (a point along the track, carried on straight past either end of this piece of track: the stairs may stand beyond it) */
      const alongX = (t, q) => { const p = along(t, q), over = q - index(t, q); return Math.abs(over) < 0.5 ? p : [p[0] + p[2] * over, p[1] + p[3] * over, p[2], p[3]]; };
      const flight = (sEnd, dir, strict) => { const topY = yAt(track, sEnd) + 0.02; let L = 12, gEnd = 0;
        for (let it = 0; it < 3; it++) { const sF = sEnd + dir * L; const [x, z, dx, dz] = alongX(track, sF); if (Math.max(Math.abs(x), Math.abs(z)) > half - 6) return null; gEnd = surface.heightAt(x - dz * side * 3.4, z + dx * side * 3.4); L = Math.max(4, (topY - gEnd) / 0.56); if (!(L < 40)) return null; }   /* (off the edge of the town, or no sensible height: no stairs here) */
        if (topY - gEnd < 1.5) return null; const pts = [];
        for (let d = 0, guard = 0; guard < 60; guard++, d = Math.min(L, d + 1)) { const [x, z, dx, dz] = alongX(track, sEnd + dir * d), px = x - dz * side * 3.4, pz = z + dx * side * 3.4, v = surface.classAt(px, pz); if (Math.max(Math.abs(px), Math.abs(pz)) > half - 3) return null; if (d > 1.5 && (v === 30 || v === 20)) return null; if (strict && v >= 14 && v <= 17 && topY + (gEnd - topY) * d / L - surface.heightAt(px, pz) < 4.6) return null;   /* (first choice: not low over a carriageway) */ { const q = [px, pz, topY + (gEnd - topY) * d / L], last = pts.at(-1); if (last && Math.hypot(last[0] - px, last[1] - pz) < 0.3) pts[pts.length - 1] = q; else pts.push(q); } if (d >= L) break; }   /* (two samples can fall on the same point of the track: one is kept) */
        for (const d of [1.5, 3.5]) { const [x, z, dx, dz] = alongX(track, sEnd + dir * (L + d)), v = surface.classAt(x - dz * side * 3.4, z + dx * side * 3.4); if (v === 30 || v === 20) return null; }
        return { pts, L, sFoot: sEnd + dir * L, dir }; };
      const st = flight(s0 - 5, -1, true) || flight(s0 + lenP + 5, 1, true) || flight(s0 - 5, -1) || flight(s0 + lenP + 5, 1);
      if (st) { const W = 1.1, K = 'c|#7f878c';
        for (let i = 1; i < st.pts.length; i++) { const [ax, az, ay] = st.pts[i - 1], [bx, bz, by] = st.pts[i], len = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / len, uz = (bz - az) / len, px = -uz, pz = ux, slope = (ay - by) / len;
          for (let d = 0.16; d < len; d += 0.32) { const t = d / len, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t + slope * 0.16; batch.box('platform', x, y - 0.07, z, ux, uz, 0.16, 0.085, W - 0.06); fine.box('c|#55524c', x + ux * 0.15, y + 0.018, z + uz * 0.15, ux, uz, 0.02, 0.004, W - 0.08); }
          for (const e of [-1, 1]) { const o = e * W, A = [ax + px * o, ay, az + pz * o], B = [bx + px * o, by, bz + pz * o];
            batch.quad('concrete', [A[0], A[1] + 0.12, A[2]], [B[0], B[1] + 0.12, B[2]], [B[0], B[1] - 0.42, B[2]], [A[0], A[1] - 0.42, A[2]]);                         // the stringer
            const strip = (y0, y1) => batch.quad(K, [A[0], A[1] + y1, A[2]], [B[0], B[1] + y1, B[2]], [B[0], B[1] + y0, B[2]], [A[0], A[1] + y0, A[2]]);
            strip(1.05, 1.1); for (const h of [0.4, 0.65, 0.88]) strip(h - 0.013, h + 0.013); batch.box(K, A[0], A[1] + 0.6, A[2], ux, uz, 0.028, 0.5, 0.028);
            surface.solids.as('bridge_rail').segment(A[0], A[2], B[0], B[2], 0.06, 1.2, Math.min(A[1], B[1])); }
          batch.quad('concrete', [ax + px * W, ay - 0.42, az + pz * W], [bx + px * W, by - 0.42, bz + pz * W], [bx - px * W, by - 0.42, bz - pz * W], [ax - px * W, ay - 0.42, az - pz * W]);   // the underside
          if (i % 5 === 3) { const g = surface.heightAt(ax, az); if (ay - g > 2) { batch.box('concrete', ax, (g + ay - 0.42) / 2, az, ux, uz, 0.2, (ay - 0.42 - g) / 2, 0.2); surface.solids.as('pillar').circle(ax, az, 0.28, Math.max(0.5, ay - 1 - g), g); } } }
        surface.addPlatform(st.pts.slice().reverse(), W * 2, 'station_stair');
        const sG = st.sFoot + st.dir * 2.2; if (sG > 3 && sG < track.length - 3) gateAt(sG, st.dir > 0); else gateSpots.push([st.pts.at(-1)[0], st.pts.at(-1)[1], 0, 0]);   /* (past the end of this piece of track the gate is not drawn; the foot of the stairs is still the way in) */
        // The station building carries on past the end of the platform, round the stairs and the gate: the same wall along the outside of the stairs, and
        // at the far end a front with the way in (an opening as wide as the gate) under the fascia and the station's name.
        { const O = 5.12, sA = st.dir > 0 ? s0 + lenP + 5 : s0 - 5, T = yAt(track, sA) - 0.62, far = st.L + 5.4; let ok = true, k = 0; const cells = [];
          for (let d = 0.5; d < far; d += 1) { const [x, z, dx, dz] = alongX(track, sA + st.dir * d), wx = x - dz * side * O, wz = z + dx * side * O, v = surface.classAt(wx, wz), g = surface.heightAt(wx, wz); if (v === 30 || v === 20 || (v >= 14 && v <= 17) || T - g < 3.6 || Math.max(Math.abs(wx), Math.abs(wz)) > half - 2) { ok = false; break; } cells.push([wx, wz, dx, dz, g]); }
          if (ok) { for (const c of cells) wallMetre(c[0], c[1], c[2], c[3], c[4], T, k++, false, false);
            const [x, z, dx, dz] = alongX(track, sA + st.dir * far), nx = -dz * side, nz = dx * side, g = surface.heightAt(x + nx * 3.4, z + nz * 3.4), e = st.dir, at = o => [x + nx * o, z + nz * o]; const F = Math.min(T, g + 4.4);   /* the front stands as high as its name board needs, not up to the slab */
            for (const [o0, o1] of [[1.9, 2.05], [4.75, 5.19]]) { const c = at((o0 + o1) / 2); batch.box('c|#dcd7ca', c[0], (g + F) / 2, c[1], nx, nz, (o1 - o0) / 2, (F - g) / 2, 0.07, { bottom: true }); surface.solids.as('station_wall').segment(...at(o0), ...at(o1), 0.1, F - g, g); }
            { const c = at(3.4); batch.box('c|#dcd7ca', c[0], (g + 2.7 + F) / 2, c[1], nx, nz, 1.36, (F - g - 2.7) / 2, 0.07, { bottom: true }); batch.box('c|#8b877d', c[0], F + 0.04, c[1], nx, nz, 1.7, 0.04, 0.1); batch.box('c|#2a6a94', c[0] + dx * e * 0.09, g + 2.98, c[1] + dz * e * 0.09, nx, nz, 1.66, 0.27, 0.03); batch.box('c|#565b60', c[0] + dx * e * 0.03, g + 2.66, c[1] + dz * e * 0.03, nx, nz, 1.4, 0.045, 0.1);
              for (const o of [2.05, 4.75]) { const q = at(o); batch.box('c|#565b60', q[0] + dx * e * 0.03, g + 1.33, q[1] + dz * e * 0.03, nx, nz, 0.045, 1.33, 0.1); }
              // behind the front, a vestibule: a flat roof over the gate and a wall on the viaduct's side, so that the way in is a small building and not a board
              { const m = [c[0] - dx * e * 1.75, c[1] - dz * e * 1.75]; batch.box('c|#cfcabd', m[0], F - 0.07, m[1], nx, nz, 1.7, 0.07, 1.8, { bottom: true }); batch.box('c|#8b877d', m[0], F + 0.03, m[1], nx, nz, 1.74, 0.03, 1.84);
                const w = at(1.97), wc = [w[0] - dx * e * 1.75, w[1] - dz * e * 1.75]; batch.box('c|#dcd7ca', wc[0], (g + F) / 2, wc[1], dx, dz, 1.75, (F - g) / 2, 0.07, { bottom: true }); batch.box('c|#2a6a94', wc[0] - nx * 0.085, g + 2.98, wc[1] - nz * 0.085, dx, dz, 1.75, 0.27, 0.02); batch.box('c|#8b877d', wc[0] - nx * 0.085, g + 0.18, wc[1] - nz * 0.085, dx, dz, 1.75, 0.18, 0.02);
                surface.solids.as('station_wall').segment(wc[0] - dx * 1.75, wc[1] - dz * 1.75, wc[0] + dx * 1.75, wc[1] + dz * 1.75, 0.1, F - g, g); }
              signs.push({ x: c[0] + dx * e * 0.16, y: g + 3.75, z: c[1] + dz * e * 0.16, dx: nx, dz: nz, side, gate: true, wall: true }); } } }
        stairsBuilt.push(st.pts.at(-1)); }
    }
    stations.push({ track, s: s0 + lenP / 2, side });
    return true;
  };
  for (const poi of scene.pois || []) {
    if (poi.class !== 'railway' || SKIP.includes(poi.subclass) || served.length >= 3) continue;
    let nearest = null;
    tracks.forEach((track, ti) => { const [at, d] = nearestOn(track, poi.x, poi.z); if (d < 70 && (!nearest || d < nearest.d)) nearest = { track, ti, at, d }; });
    if (!nearest) continue;
    const [x0, z0] = along(nearest.track, nearest.at);
    if (served.some(p => Math.hypot(p[0] - x0, p[1] - z0) < 110)) continue;
    let built = 0;
    tracks.forEach((track, ti) => {
      const [at, d] = nearestOn(track, x0, z0);
      if (d > 18 || built >= 2) return;
      for (const side of [1, -1]) if (built < 2 && !beside(ti, at, side, 9) && !stations.some(st => st.track === track) && buildPlatform(track, ti, at, side)) built++;
    });
    if (built) served.push([x0, z0]);
  }

  if (signs.length) {                                                 // Station name board: a white panel with smudged lettering and a colour band (the lettering is unreadable on purpose)
    const map = stationSignTexture(), mat = new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow ? 0.55 : 0.05 }), legs = new THREE.MeshStandardMaterial({ color: '#7b8185', roughness: 0.7 });
    for (const sg of signs) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.07), [legs, legs, legs, legs, mat, mat]);
      board.position.set(sg.x, sg.y, sg.z); board.rotation.y = Math.atan2(-sg.dz, sg.dx); board.castShadow = true; group.add(board);
      if (!sg.gate) surface.solids.as('sign').segment(sg.x - sg.dx * 1.15, sg.z - sg.dz * 1.15, sg.x + sg.dx * 1.15, sg.z + sg.dz * 1.15, 0.06, 2.0, sg.y - 1.55);
      if (!sg.gate) for (const e of [-1.15, 1.15]) batch.box('pole', sg.x + sg.dx * e, sg.y - 0.75, sg.z + sg.dz * e, sg.dx, sg.dz, 0.035, 0.78, 0.035);
    }
  }
  if (vending.length) {
    const front = new THREE.MeshStandardMaterial({ map: vendingTexture('#e9eef0'), roughness: 0.45, emissive: '#ffffff', emissiveMap: vendingTexture('#e9eef0'), emissiveIntensity: glow ? 0.7 : 0.05 }), shell = new THREE.MeshStandardMaterial({ color: '#d9dde0', roughness: 0.5 });
    for (const v of vending) {
      const geo = new THREE.BoxGeometry(1.0, 1.83, 0.7), uv = geo.getAttribute('uv'); for (let i = 16; i < 20; i++) uv.setX(i, uv.getX(i) * 0.5);   // the front is the left half of the picture
      const box = new THREE.Mesh(geo, [shell, shell, shell, shell, front, shell]);
      box.position.set(v.x, v.y + 0.92, v.z); box.rotation.y = Math.atan2(v.dz * v.side, -v.dx * v.side); box.castShadow = true; group.add(box);
      // The back shows through the platform fence, so it is finished too: the seam of the rear panel, the grille of the cooling unit low down with its slats,
      // a rating plate, the cable in its conduit, and four feet under the cabinet
      { const bxn = -v.dz * v.side, bzn = v.dx * v.side, ox = v.x + bxn * 0.353, oz = v.z + bzn * 0.353, B = (keyName, u, y, w, h, t = 0.004) => fine.box(keyName, ox + v.dx * u, v.y + y, oz + v.dz * u, v.dx, v.dz, w, h, t);
        for (const [u, y, w, h] of [[0, 1.76, 0.46, 0.006], [0, 0.1, 0.46, 0.006], [-0.46, 0.93, 0.006, 0.83], [0.46, 0.93, 0.006, 0.83], [0, 0.72, 0.46, 0.005]]) B('c|#a9adab', u, y, w, h);
        B('c|#2b2e31', 0, 0.4, 0.36, 0.24); for (let k = 0; k < 9; k++) B('c|#8d9294', 0, 0.2 + k * 0.05, 0.36, 0.01, 0.008);
        B('c|#f4f4f1', -0.3, 1.5, 0.1, 0.06); B('c|#3a3d40', -0.3, 1.5, 0.08, 0.008, 0.005); B('c|#d9a91a', 0.3, 1.55, 0.07, 0.07); for (const u of [-0.38, 0.38]) for (const y of [0.9, 1.6]) B('c|#6f7477', u, y, 0.012, 0.012, 0.008);
        fine.prism('c|#5f6569', ox + v.dx * 0.42 + bxn * 0.03, v.y, v.y + 0.5, oz + v.dz * 0.42 + bzn * 0.03, 0.018, 6);
        for (const u of [-0.42, 0.42]) for (const w of [-0.28, 0.28]) fine.box('c|#2b2e31', v.x + v.dx * u + bxn * w, v.y + 0.012, v.z + v.dz * u + bzn * w, v.dx, v.dz, 0.05, 0.012, 0.05); }
    }
  }

  // --- Trains: three cars run along the track and stop briefly at a station. Direction follows the map's line direction (so double track runs both ways) ---
  const trains = [], carLen = 14, cars = 3;
  const runnable = tracks.filter(t => t.length > 60 && !t.service && !t.closed && !t.blockedA && !t.blockedB).sort((a, b) => (stations.some(st => st.track === b) - stations.some(st => st.track === a)) || b.length - a.length);
  if (runnable.length) {
    const night = Boolean(preset.mood.night) || preset.conditions?.time === 'evening';
    // The picture of one side of a car (1024 × 256 for 13.5 m × 2.55 m): stainless body with pressed lines, three double doors with their own windows,
    // long windows between them, the line colour as a band over the windows and a belt under them, a destination display, the car number, a dark skirt.
    // `lit` is the same layout in black with only what glows at night.
    const paintSide = (line, lit) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
      const glassBox = (a, b, w, h) => { if (lit) return R('#ffe9b8', a, b, w, h); const g = x.createLinearGradient(0, b, 0, b + h); g.addColorStop(0, '#5d7686'); g.addColorStop(0.45, '#2c3b47'); g.addColorStop(1, '#1f2a33'); R('#9aa0a3', a - 3, b - 3, w + 6, h + 6); x.fillStyle = g; x.fillRect(a, b, w, h); R('rgba(255,255,255,0.10)', a, b, w, 5); };
      R(lit ? '#000' : '#d3d6d7', 0, 0, 1024, 256);
      if (!lit) { for (let y = 172; y < 232; y += 9) { R('rgba(0,0,0,0.07)', 0, y, 1024, 1); R('rgba(255,255,255,0.16)', 0, y + 1, 1024, 1); }
        R('#b9bdbf', 0, 0, 1024, 8); R(line, 0, 10, 1024, 16); R(line, 0, 150, 1024, 18); R('#f4f4f1', 0, 168, 1024, 3); R('#3a3e42', 0, 236, 1024, 20); R('#2a2d30', 0, 234, 1024, 3); }
      const doors = [150, 512, 874];
      for (let k = 0; k <= doors.length; k++) {                                                        // windows between the doors (and a short one at each end)
        const a = k === 0 ? 22 : doors[k - 1] + 66, b = k === doors.length ? 1002 : doors[k] - 66; if (b - a < 30) continue;
        glassBox(a, 52, b - a, 86); if (!lit) for (let m = 1; m < Math.round((b - a) / 100); m++) R('#9aa0a3', a + (b - a) * m / Math.round((b - a) / 100) - 2, 52, 4, 86);
        if (!lit) { R('rgba(230,235,238,0.20)', a + 4, 60, b - a - 8, 3); for (let t = a + 14; t < b - 8; t += 17) R('rgba(240,240,236,0.22)', t, 63, 2, 12); }     // the hand-strap rail seen through the glass
      }
      for (const d of doors) { if (!lit) { R('#c3c7c9', d - 50, 30, 100, 206); R('#8d9295', d - 52, 28, 104, 3); R('#8d9295', d - 52, 30, 2, 206); R('#8d9295', d + 50, 30, 2, 206); R(line, d - 50, 150, 100, 18); R('#f4f4f1', d - 50, 168, 100, 3); R('#22262a', d - 1.5, 30, 3, 206); R('#e8c12f', d - 50, 228, 100, 6); }
        for (const sx of [-1, 1]) { const a = sx < 0 ? d - 41 : d + 9; if (lit) R('#ffe9b8', a, 52, 32, 80); else { x.fillStyle = '#7f8588'; x.beginPath(); x.roundRect(a - 3, 49, 38, 86, 7); x.fill(); const g = x.createLinearGradient(0, 52, 0, 132); g.addColorStop(0, '#5d7686'); g.addColorStop(1, '#1f2a33'); x.fillStyle = g; x.beginPath(); x.roundRect(a, 52, 32, 80, 5); x.fill(); } } }
      R(lit ? '#ff9a2e' : '#15181a', 300, 28, 66, 16); if (!lit) { x.fillStyle = '#ff9a2e'; for (let t = 304; t < 362; t += 5) for (let y = 31; y < 42; y += 4) if ((t * 7 + y * 3) % 5) x.fillRect(t, y, 3, 2); }   // destination display
      if (!lit) { x.fillStyle = '#3a3e42'; x.font = 'bold 13px sans-serif'; x.fillText('HC-' + (1000 + parseInt(line.slice(1, 4), 16) % 800), 660, 205); R(line, 610, 194, 14, 14); R('#f4f4f1', 613, 197, 8, 8);
        for (let t = 0; t < 1024; t += 37) R('rgba(60,50,40,0.05)', t + (t * 7) % 11, 180, 3 + t % 4, 56); }                                                    // rain streaks low on the body
      const t = new THREE.CanvasTexture(c); if (!lit) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; } return t; };
    // The end of a car (256 × 256 for 2.7 m × 2.55 m): a black mask round the windscreen, a centre door, destination display, head and tail lamps, the line colour below, a skirt.
    const paintFace = (line, lit) => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'), R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
      R(lit ? '#000' : '#d3d6d7', 0, 0, 256, 256);
      if (!lit) { R(line, 0, 150, 256, 86); R('#f4f4f1', 0, 146, 256, 4); R('#b9bdbf', 0, 0, 256, 8); x.fillStyle = '#14171a'; x.beginPath(); x.roundRect(14, 14, 228, 128, 14); x.fill();
        for (const [a, w] of [[24, 76], [156, 76]]) { const g = x.createLinearGradient(0, 44, 0, 132); g.addColorStop(0, '#6f8a9a'); g.addColorStop(0.5, '#33444f'); g.addColorStop(1, '#222e37'); x.fillStyle = g; x.beginPath(); x.roundRect(a, 44, w, 88, 6); x.fill(); }
        { const g = x.createLinearGradient(0, 44, 0, 120); g.addColorStop(0, '#5f7888'); g.addColorStop(1, '#222e37'); x.fillStyle = g; x.fillRect(110, 44, 36, 76); }
        R('#0c0e10', 106, 20, 2, 220); R('#0c0e10', 148, 20, 2, 220); R('#c3c7c9', 108, 150, 40, 86); R(line, 108, 176, 40, 14); R('#8d9295', 140, 160, 4, 10);
        x.strokeStyle = '#0c0e10'; x.lineWidth = 2; x.beginPath(); x.moveTo(40, 132); x.lineTo(76, 76); x.moveTo(216, 132); x.lineTo(180, 76); x.stroke();                     // wipers
        R('#3a3e42', 0, 236, 256, 20); R('#2a2d30', 100, 240, 56, 16); for (const a of [20, 196]) { R('#1a1d20', a, 186, 40, 22); } }
      R(lit ? '#ff9a2e' : '#15181a', 30, 20, 70, 18); R(lit ? '#ff9a2e' : '#15181a', 160, 20, 66, 18);
      if (!lit) { x.fillStyle = '#ff9a2e'; for (let t = 34; t < 96; t += 5) for (let y = 23; y < 36; y += 4) if ((t * 5 + y) % 4) x.fillRect(t, y, 3, 2); for (let t = 164; t < 222; t += 6) for (let y = 23; y < 36; y += 4) if ((t + y) % 3) x.fillRect(t, y, 3, 2); }
      for (const [w, r] of [[32, 49], [224, 207]]) { x.fillStyle = lit ? '#fff3c8' : '#fbf6e2'; x.beginPath(); x.arc(w, 197, 7, 0, 7); x.fill(); x.fillStyle = lit ? '#ff3b2e' : '#b3271f'; x.beginPath(); x.arc(r, 197, 6, 0, 7); x.fill(); }
      const t = new THREE.CanvasTexture(c); if (!lit) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; } return t; };
    const liveries = new Map(), LINES = ['#3f7fb5', '#e0782a', '#3f9a5b', '#c8463c', '#7a5ab0', '#d9a91a'];
    const livery = line => { if (!liveries.has(line)) liveries.set(line, {
      side: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: paintSide(line, false), roughness: 0.42, metalness: 0.25, emissive: '#ffffff', emissiveMap: paintSide(line, true), emissiveIntensity: night ? 1.4 : 0.03 }),
      face: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: paintFace(line, false), roughness: 0.45, metalness: 0.15, emissive: '#ffffff', emissiveMap: paintFace(line, true), emissiveIntensity: night ? 2.2 : 0.5 }) }); return liveries.get(line); };
    const plain = new THREE.MeshStandardMaterial({ color: '#c9cdce', roughness: 0.5, metalness: 0.2 }), dark = new THREE.MeshStandardMaterial({ color: '#34383c', roughness: 0.8 }), dark2 = new THREE.MeshStandardMaterial({ color: '#8b9096', roughness: 0.8 }), steel = new THREE.MeshStandardMaterial({ color: '#5a5f64', roughness: 0.6, metalness: 0.4 });
    const roofM = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#b9bec0', roughness: 0.6, metalness: 0.2 }), fanGeometry = new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), tankGeometry = new THREE.CylinderGeometry(0.2, 0.2, 1.8, 10);
    // The car body is not a box. Its cross-section has rounded lower corners, sides that lean in slightly towards the top and a curved roof,
    // and seen from above the four corners are rounded too. The shell is swept along the car from that cross-section.
    const bodyLen = carLen - 0.5, HW = 1.35, CR = 0.42, Y0 = 0.725, YH = 2.55;
    const sideLine = [[0.72, 1.22], [0.78, 1.3], [0.9, 1.345], [1.1, 1.35], [2.3, 1.35], [2.85, 1.325], [3.08, 1.28], [3.2, 1.2]];            // [height, half width] up one side
    const roofLine = [[3.2, 1.2], [3.31, 1.06], [3.41, 0.82], [3.48, 0.52], [3.515, 0.24], [3.525, 0]];                                        // from the shoulder to the crown
    const inset = d => d >= CR ? 0 : CR - Math.sqrt(CR * CR - (CR - d) * (CR - d));                                                           // how far the wall has turned in, d metres from the end
    const stations = [0, 0.03, 0.08, 0.15, 0.24, 0.33, CR];
    const shell = (() => {
      const mk = () => ({ pos: [], uv: [], idx: [] }), sides = mk(), faces = mk(), roofs = mk();
      const quad = (g, P, U) => { const n = g.pos.length / 3; for (const q of P) g.pos.push(...q); for (const u of U) g.uv.push(...u); g.idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
      const vSide = y => Math.min(0.995, (y - Y0) / YH), uFace = x => (x + HW) / (2 * HW);
      const zs = [...stations.map(d => -bodyLen / 2 + d), ...stations.slice().reverse().map(d => bodyLen / 2 - d)], sc = z => 1 - inset(bodyLen / 2 - Math.abs(z)) / HW;
      for (const sx of [-1, 1]) {
        for (let i = 0; i + 1 < sideLine.length; i++) { const [ya, xa] = sideLine[i], [yb, xb] = sideLine[i + 1];
          for (let k = 0; k + 1 < zs.length; k++) { const z0 = zs[k], z1 = zs[k + 1], s0 = sc(z0), s1 = sc(z1), mid = Math.abs(z0) <= bodyLen / 2 - CR + 1e-6 && Math.abs(z1) <= bodyLen / 2 - CR + 1e-6;
            const P = [[sx * xa * s0, ya, z0], [sx * xa * s1, ya, z1], [sx * xb * s1, yb, z1], [sx * xb * s0, yb, z0]];
            if (mid) { const u = z => (sx > 0 ? z + bodyLen / 2 : bodyLen / 2 - z) / bodyLen; quad(sides, P, [[u(z0), vSide(ya)], [u(z1), vSide(ya)], [u(z1), vSide(yb)], [u(z0), vSide(yb)]]); }
            else quad(faces, P, P.map(q => [z0 + z1 > 0 ? uFace(q[0]) : 1 - uFace(q[0]), vSide(q[1])]));                                     // round the corner: the end's picture wraps onto it
          } }
        for (let i = 0; i + 1 < roofLine.length; i++) { const [ya, xa] = roofLine[i], [yb, xb] = roofLine[i + 1];
          for (let k = 0; k + 1 < zs.length; k++) { const z0 = zs[k], z1 = zs[k + 1], s0 = sc(z0), s1 = sc(z1); quad(roofs, [[sx * xa * s0, ya, z0], [sx * xa * s1, ya, z1], [sx * xb * s1, yb, z1], [sx * xb * s0, yb, z0]], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
      }
      for (const end of [-1, 1]) { const z = end * bodyLen / 2, s0 = sc(z), line = [...sideLine, ...roofLine.slice(1)];                         // the flat part of each end
        for (let i = 0; i + 1 < line.length; i++) { const [ya, xa] = line[i], [yb, xb] = line[i + 1], P = [[-xa * s0, ya, z], [xa * s0, ya, z], [xb * s0, yb, z], [-xb * s0, yb, z]];
          quad(faces, P, P.map(q => [end > 0 ? uFace(q[0]) : 1 - uFace(q[0]), vSide(q[1])])); } }
      const done = g => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2)); geo.setIndex(g.idx); geo.computeVertexNormals(); return geo; };
      return { sides: done(sides), faces: done(faces), roofs: done(roofs) };
    })();
    const part = (car, geometry, material, x, y, z) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); car.add(m); return m; };
    const lampM = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#fff1c0', emissiveIntensity: night ? 3 : 1.2 });
    const wheelGeometry = new THREE.CylinderGeometry(0.43, 0.43, 0.12, 14), wheelMaterial = new THREE.MeshStandardMaterial({ color: '#4a4e52', roughness: 0.45, metalness: 0.5 });
    // Each train starts its round a fixed number of seconds in, so the same town always runs the same timetable (it used to be a random number, which
    // made a run impossible to repeat). `rails.trainStarts` in the preset gives the seconds from outside, one per train.
    for (const [trainIndex, track] of runnable.slice(0, spec.trains ?? (runnable.length >= 4 ? 3 : 2)).entries()) {
      const start = spec.trainStarts?.[trainIndex] ?? (trainIndex * 7.3) % 20, train = { track, cars: [], t: start, start, t0: start, movers: [] }, stop = stations.find(st => st.track === track);
      const { side, face } = livery(spec.trainColor || LINES[trains.length % LINES.length]);
      for (let k = 0; k < cars; k++) {
        const car = new THREE.Group();
        for (const [geometry, material] of [[shell.sides, side], [shell.faces, face], [shell.roofs, roofM]]) { const m = part(car, geometry, material, 0, 0, 0); m.castShadow = true; }
        part(car, new THREE.BoxGeometry(2.4, 0.06, bodyLen - 0.6), dark, 0, 0.75, 0);                                                              // floor
        for (const sx of [-1.2, 1.2]) part(car, new THREE.BoxGeometry(0.05, 0.04, bodyLen - 1.2), dark2, sx, 3.215, 0);                               // rain gutters
        // Bogies and wheels. The car's origin is the rail top, so the wheels sit on the rails (boxes alone looked as if they floated)
        for (const z of [-carLen * 0.32, carLen * 0.32]) {
          part(car, new THREE.BoxGeometry(1.5, 0.3, 2.9), dark, 0, 0.5, z);
          for (const sx of [-1, 1]) { part(car, new THREE.BoxGeometry(0.1, 0.22, 3.0), steel, sx * (gauge + 0.2), 0.48, z); part(car, new THREE.BoxGeometry(0.16, 0.3, 0.5), dark2, sx * (gauge + 0.22), 0.7, z);   // side frame, air spring
            for (const dz of [-1.05, 1.05]) part(car, new THREE.BoxGeometry(0.14, 0.2, 0.3), dark, sx * (gauge + 0.21), 0.43, z + dz); }                                                                            // axle boxes
          for (const dz of [-1.05, 1.05]) for (const sx of [-gauge, gauge]) { const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial); wheel.rotation.z = Math.PI / 2; wheel.position.set(sx, 0.43, z + dz); car.add(wheel); }
        }
        // Under the floor: equipment boxes of different sizes on both sides, and air tanks
        for (const [sx, z, w, h, len] of [[-0.75, -1.6, 0.9, 0.5, 2.2], [-0.75, 1.3, 0.9, 0.38, 1.6], [0.75, -0.6, 0.9, 0.46, 3.0], [0.8, 2.0, 0.7, 0.34, 0.9]]) part(car, new THREE.BoxGeometry(w, h, len), k % 2 ? dark : steel, sx, 0.98 - h / 2, z);
        { const tank = part(car, tankGeometry, dark2, 0.1, 0.72, 2.3); tank.rotation.x = Math.PI / 2; }
        for (const sgn of [-1, 1]) part(car, new THREE.BoxGeometry(0.28, 0.24, 0.7), steel, 0, 0.78, sgn * (carLen / 2 - 0.1));                         // couplers
        if (k === 0 || k === cars - 1) { const front = k === 0 ? 1 : -1;
          part(car, new THREE.BoxGeometry(2.5, 0.42, 0.5), dark, 0, 0.52, front * (carLen / 2 - 0.45));                                               // the skirt under the cab
          for (const sx of [-1.37, 1.37]) part(car, new THREE.BoxGeometry(0.04, 0.9, 0.04), steel, sx, 1.4, front * (carLen / 2 - 1.0)); }              // handrails by the cab door
        for (const z of [-carLen * 0.24, carLen * 0.24]) { part(car, new THREE.BoxGeometry(1.7, 0.32, 2.6), dark2, 0, 3.64, z); for (const dz of [-0.65, 0.65]) part(car, fanGeometry, dark, 0, 3.815, z + dz); }   // rooftop air conditioners with their fans
        part(car, new THREE.BoxGeometry(0.5, 0.12, 0.9), dark2, 0, 3.57, 0);
        if (k === 1) {                                                                                                                        // pantograph (diamond shape)
          const bar = (len, x, y, z, rx) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), dark); m.position.set(x, y, z); m.rotation.x = rx; car.add(m); };
          for (const sx of [-0.45, 0.45]) { bar(1.25, sx, 3.95, -0.5, -0.62); bar(1.25, sx, 3.95, 0.5, 0.62); bar(1.25, sx, 4.62, -0.5, 0.62); bar(1.25, sx, 4.62, 0.5, -0.62); }
          const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.3), dark); shoe.position.set(0, 4.95, 0); car.add(shoe);
        }
        if (k > 0) { const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.2, 0.5), dark2); hood.position.set(0, 2.0, carLen / 2); car.add(hood); }   // gangway between cars
        car.visible = false; dynamic.add(car); train.cars.push(car);
        const mover = { ax: 0, az: 0, bx: 0, bz: 0, r: 1.5, off: true }; surface.solids.movers.push(mover); train.movers.push(mover);
      }
      train.stopAt = stop ? Math.min(track.length - 2, stop.s + (cars * carLen) / 2 - 1) : null;
      // Which way does it run? Where two tracks lie side by side, trains keep to the left as on Japanese railways: each track has its own direction,
      // so two trains meet and pass. A single track has to carry both directions, so its one train goes out and comes back the same way.
      { const ti = tracks.indexOf(track); let right = 0, left = 0; for (let q = 10; q < track.length - 10; q += 20) { if (beside(ti, q, 1, 9)) right++; if (beside(ti, q, -1, 9)) left++; }
        train.paired = right + left > 0; train.way = right > left ? 1 : left > right ? -1 : 1; train.single = !train.paired; }
      trains.push(train);
    }
  }
  const speed = 13, lead = 160, dwell = 9;
  // Trains keep railway hours: the first runs at five in the morning, the last a little after midnight. In the small hours no train runs and the
  // level crossings stay open. (Trains used to run right through the night.)
  const inService = () => { const hour = group.userData.hour ?? preset.conditions?.hour ?? 12; return hour >= 5 || hour < 0.5; };
  // setClock(t): trains, gates and warning lamps as they stand t seconds after the start of the running timetable (null hands the clock back to
  // the town). A train's place depends on its own time alone, so any moment can be asked for, in any order. closures(horizon): for every level
  // crossing, the spans of time within `horizon` seconds during which its gates block the way: [[from, to], …].
  let clockFromOutside = null, ownClock = 0, schedule = null;
  // setSchedule({ trains: [{ train: 0, dir: 1, enter: 20, stops: [{ arrive: 60, depart: 85 }], leave: 140 }, …] }): the trains run to this timetable
  // instead of going round on their own. `train` is which train (0, 1, …; or `track: "T0"`), `dir` 1 along the track or −1 against it; it comes in
  // at the edge of the town at `enter`, stands at the station from `arrive` to `depart`, and is gone at `leave` (seconds on the clock: the one given by
  // setClock, or the town's own, counted from when the timetable was set). One train may have many runs. Between runs it is not in the town: a
  // cancelled service is a run left out, a late one a run with later times. null goes back to the trains' own round. (Speed between the given times
  // is even: no easing in and out of the station yet.)
  group.userData.setSchedule = sch => { schedule = null; ownClock = 0; if (sch?.trains?.length) { schedule = trains.map(() => []);
      for (const run of sch.trains) { const i = run.train ?? (typeof run.track === 'string' ? parseInt(run.track.replace(/\D/g, ''), 10) : 0); if (schedule[i]) schedule[i].push({ dir: run.dir < 0 ? -1 : 1, enter: run.enter ?? 0, leave: run.leave ?? (run.enter ?? 0) + 120, stops: (run.stops || []).map(q => ({ arrive: q.arrive, depart: q.depart ?? q.arrive + 20 })) }); }
      for (const list of schedule) list.sort((p, q) => p.enter - q.enter); }
    group.userData.update(0); return Boolean(schedule); };
  group.userData.setClock = t => { clockFromOutside = t; for (const train of trains) train.t0 ??= train.start; group.userData.update(0); };
  group.userData.closures = (horizon = 1800, step = 0.5) => { const keep = clockFromOutside, out = crossings.map(() => []), open = crossings.map(() => null);
    for (let t = 0; t <= horizon; t += step) { group.userData.setClock(t); crossings.forEach((c, i) => { const shut = c.gates.some(g => !g.off) || c.down >= 0.6; if (shut && open[i] == null) open[i] = t; else if (!shut && open[i] != null) { out[i].push([open[i], t]); open[i] = null; } }); }
    crossings.forEach((c, i) => { if (open[i] != null) out[i].push([open[i], horizon]); });
    if (keep == null) { clockFromOutside = null; for (const train of trains) train.t = train.start; group.userData.update(0); } else group.userData.setClock(keep);
    return out; };
  group.userData.update = dt => {
    if (clockFromOutside == null) ownClock += dt;
    const service = inService();
    for (const train of trains) {
      train.out = !service;
      if (!service) { train.t = 0; train.cars.forEach((car, k) => { car.visible = false; train.movers[k].off = true; }); continue; }
      if (clockFromOutside == null) train.t += dt; else train.t = train.t0 + clockFromOutside;
      const now = clockFromOutside ?? ownClock, run = schedule ? schedule[trains.indexOf(train)].find(q => now >= q.enter && now <= q.leave) : null;
      if (schedule && !run) { train.out = true; train.cars.forEach((car, k) => { car.visible = false; train.movers[k].off = true; }); continue; }
      // The end of the line. Where a track stops inside the town (a terminus: nothing carries on from its end), the train draws up short of the
      // buffers, waits, and goes back the way it came. (Every track was taken to run on past the edge of the town: at a terminus the train
      // drove on through the end of the track into the station building and vanished car by car.)
      const track = train.track, L = track.length, len = cars * carLen, terminal = track.termA || track.termB, turn = terminal ? 6 : 0;
      const span = w => { const from = (w > 0 ? track.termA : track.termB) ? len + 2 : -lead, to = (w > 0 ? track.termB : track.termA) ? L - 2 : L + lead; return [from, to]; };
      const stopOf = w => train.stopAt == null ? null : w > 0 ? train.stopAt : L - (train.stopAt - len);
      const dur = w => { const [from, to] = span(w), st = stopOf(w); return Math.max(1, (to - from) / speed) + (st != null && st > from + 1 && st < to - 1 ? dwell : 0) + turn; };
      let way, tau;
      if (run) { way = run.dir; tau = 0; }
      else if (train.single || terminal) { const P = dur(1) + dur(-1), tt = train.t % P; way = tt < dur(1) ? 1 : -1; tau = way > 0 ? tt : tt - dur(1); }
      else { way = train.way; tau = train.t % dur(way); }
      const [from, to] = span(way), stopRaw = stopOf(way), stopHead = stopRaw != null && stopRaw > from + 1 && stopRaw < to - 1 ? stopRaw : null, tStop = stopHead != null ? (stopHead - from) / speed : Infinity;
      let head = Math.min(to, tau < tStop ? from + speed * tau : tau < tStop + dwell ? stopHead : stopHead + speed * (tau - tStop - dwell)), standing = false;
      if (run) { const st = stopHead != null ? run.stops[0] : null, mix = (a, b, t0, t1) => a + (b - a) * Math.max(0, Math.min(1, (now - t0) / Math.max(0.001, t1 - t0)));
        if (!st) head = mix(from, to, run.enter, run.leave); else if (now < st.arrive) head = mix(from, stopHead, run.enter, st.arrive); else if (now <= st.depart) { head = stopHead; standing = true; } else head = mix(stopHead, to, st.depart, run.leave); }
      train.head = head; train.way = run || train.single || terminal ? way : train.way; train.moving = run ? !standing : !(tau >= tStop && tau < tStop + dwell) && head < to - 0.01;
      train.front = way > 0 ? head : L - head; train.dirNow = way;                     // where the front is, measured along the track
      train.cars.forEach((car, k) => {
        const q = head - k * carLen - carLen / 2, s = way > 0 ? q : L - q, on = s > (track.edgeA?-carLen/2:1) && s < (track.edgeB?L+carLen/2:L-1), mover = train.movers[k];
        car.visible = on; mover.off = !on || s<0 || s>L || raisedAt(track,s,2.5);   // a train up on a viaduct does not hit people walking underneath
        if (!on) return;
        const [x, z, dx, dz] = along(track, s);
        const reach = carLen * 0.32, yFront = yAt(track, s + reach * way), yBack = yAt(track, s - reach * way);     // on a slope the body tilts, from the heights of the front and rear bogies
        car.rotation.order = 'YXZ'; car.position.set(x, (yFront + yBack) / 2 + 0.23, z); car.rotation.y = Math.atan2(dx * way, dz * way); car.rotation.x = -Math.atan2(yFront - yBack, reach * 2);
        mover.ax = x - dx * carLen / 2; mover.az = z - dz * carLen / 2; mover.bx = x + dx * carLen / 2; mover.bz = z + dz * carLen / 2;
      });
    }
    // is a train close to this point of a track, coming or still passing?
    const closing = (t, w) => !t.out && t.track === w.track && (t.dirNow > 0 ? t.front > w.s - 95 && t.front - cars * carLen < w.s + 10 : t.front < w.s + 95 && t.front + cars * carLen > w.s - 10);
    const blink = Math.sin(lifeTime.value * 9) > 0;
    for (const cr of crossings) {
      const coming = cr.watch.some(w => trains.some(t => closing(t, w)));
      cr.down += ((coming ? 1 : 0) - cr.down) * (clockFromOutside == null ? Math.min(1, dt * 2.2) : 1);
      for (const lamp of cr.lamps) lamp.material.emissiveIntensity = coming ? ((lamp.userData.phase > 0) === blink ? 3.2 : 0.05) : 0;
      for (const arm of cr.arms) arm.rotation.z = (1 - cr.down) * 1.25;
      if (cr.arrows.length) { const w = coming ? cr.watch.find(w2 => trains.some(t => closing(t, w2))) : null, tr = w ? trains.find(t => closing(t, w)) : null, td = w ? along(w.track, w.s) : null, dir = td ? ((td[2] * cr.across[0] + td[3] * cr.across[1]) * tr.dirNow > 0 ? 1 : -1) : 0;
        for (const arrow of cr.arrows) arrow.material.emissiveIntensity = dir && arrow.userData.sign === dir && blink ? 3 : 0.02; }
      for (const dot of cr.dots) dot.material.emissiveIntensity = coming && blink ? 2.6 : 0;
      for (const gate of cr.gates) gate.off = cr.down < 0.6;
    }
  };
  const colors = { sleeper: '#8e8a81', rail: '#5c4536', railtop: '#cfd3d6', cpole: '#a9a69c', insul: '#6e3f2d', pole: '#7b8185', yellow: '#e8c532', black: '#26282a', white: '#f2f2ee', lamp: '#d8402c', plank: '#ffffff', groove: '#17181a', apron: '#4b4d50', platform: '#bdb9ae', platformEdge: '#77736a', roof: '#6f7f8a', roofEdge: '#e6e4dc', bench: '#3f6f8f', board: '#f2f2ee', concrete: '#ffffff', machine: '#c9c7bd', red: '#c8382c', slab: '#a9a69d', trough: '#9a978e', ballast: '#ffffff', light: '#fbf7e6', guide: '#1f3550', bin: '#5d6b63', clock: '#f4f4ee' };
  { const details = fine.meshes(); if (details.length) group.add(...details); }
  const concreteMap = concreteTexture(), ballastMap = ballastTexture(), plankMap = plankTexture();
  addAll(group, batch.meshes(key => new THREE.MeshStandardMaterial({ color: key.startsWith('c|') ? key.slice(2) : colors[key], map: key === 'concrete' ? concreteMap : key === 'ballast' ? ballastMap : key === 'plank' ? plankMap : null, roughness: key === 'railtop' ? 0.28 : key === 'insul' ? 0.35 : key === 'rail' ? 0.7 : 0.88, metalness: key === 'railtop' ? 0.85 : key === 'rail' ? 0.25 : 0, side: THREE.DoubleSide,
    emissive: key === 'light' ? '#fff3cf' : '#000000', emissiveIntensity: key === 'light' ? (glow ? 2.6 : 0.25) : 0 })));
  if (wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const overhead = new THREE.LineSegments(g, thinLine('#2f3336', 70)); overhead.name = 'Overhead wires'; group.add(overhead); }
  // For programs that use the town from outside: the state of every level crossing, read at any moment. `down` goes from 0 (open) to 1 (arms level);
  // `closed` is true while the gates block the way; `warning` is true from the first flash of the lamps.
  group.userData.crossingStates = () => crossings.map((c, id) => ({ id, x: c.x, z: c.z, down: c.down, closed: c.gates.some(g => !g.off), warning: c.down > 0 || c.gates.some(g => !g.off), decks: c.decks }));   // decks: the panels one can walk and drive on, each a strip along a track from (ax, az) to (bx, bz), `half` wide to each side, its top at height `top`
  group.userData.soundAt = (x,y,z) => passingRail(trains,crossings,x,y,z);
  group.userData.crossingData = () => crossings;
  group.userData.crossingList = crossings.map(c => [c.x, c.z]); group.userData.stationGates = gateSpots; group.userData.stationStairs = stairsBuilt; group.userData.stationList = stations.map(st => { const [x, z, dx, dz] = along(st.track, st.s); return [x, z, dx, dz, st.side]; });   // for tools that want to look at them
  group.userData.crossings = crossings.length; group.userData.stations = served.length; group.userData.platforms = stations.length; group.userData.trains = trains.length; group.userData.trainList = trains;
  group.userData.viaducts = tracks.filter(t => t.elevated).length;
  group.userData.routeReport=()=>tracks.map(t=>({length:t.length,points:t.pts.map((p,i)=>[p[0],t.ys[i],p[1],t.lift[i]]),edgeA:t.edgeA,edgeB:t.edgeB,blockedA:!!t.blockedA,blockedB:!!t.blockedB,service:!!t.service,runnable:runnable.includes(t)}));
  return group;
}

// A crossing panel (one metre of it): cast concrete with a non-slip pattern of studs, darker at its joints, with tyre marks worn across it
function plankTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#6a6b6a'; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 2600; k++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '20,20,22'},${0.03 + rnd() * 0.06})`; x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
  for (let r = 0; r < 16; r++) for (let q = 0; q < 16; q++) { const px = q * 16 + (r % 2 ? 8 : 0) + 4, py = r * 16 + 4; x.fillStyle = 'rgba(20,20,22,0.2)'; x.fillRect(px + 1, py + 1.5, 6, 6); x.fillStyle = 'rgba(255,255,255,0.1)'; x.fillRect(px, py, 6, 6); }
  // (no tyre bands: the panel repeats every metre, and two dark bands in each read as stripes across the whole crossing)
  x.fillStyle = 'rgba(15,15,16,0.6)'; x.fillRect(0, 0, S, 2.5); x.fillRect(0, 0, 2.5, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Crushed stone: angular stones of several greys and browns packed with dark gaps between them (2.4 m to a tile)
function ballastTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let seed = 31; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#57514a'; x.fillRect(0, 0, S, S);
  const tones = ['#7f776b', '#8c8478', '#6f685e', '#84786a', '#968e81', '#766b5e', '#878178', '#675f56'];
  for (let k = 0; k < 5200; k++) { const cx = rnd() * S, cy = rnd() * S, r = 3.2 + rnd() * 4.4, n = 4 + Math.floor(rnd() * 3), a0 = rnd() * 6.28;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { if (cx + ox < -9 || cx + ox > S + 9 || cy + oy < -9 || cy + oy > S + 9) continue;
      x.beginPath(); for (let q = 0; q < n; q++) { const a = a0 + q / n * 6.283, rr = r * (0.72 + ((q * 37 + k) % 5) * 0.07); x.lineTo(cx + ox + Math.cos(a) * rr, cy + oy + Math.sin(a) * rr * 0.86); } x.closePath();
      x.fillStyle = tones[(k * 7) % tones.length]; x.fill(); x.strokeStyle = 'rgba(40,36,32,0.4)'; x.lineWidth = 0.8; x.stroke();
      x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(cx + ox - r * 0.3, cy + oy - r * 0.45, r * 0.6, 1.2); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// Concrete face: formwork joints, rain streaks from the top, grime near the bottom. Used on viaduct girders and piers (one copy of this picture per face)
function concreteTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#b6b3aa'; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '60,58,52'},${0.03 + rnd() * 0.05})`; x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 1 + rnd() * 2); }
  for (let k = 0; k < 14; k++) { const sx = rnd() * S, w = 1.5 + rnd() * 5, len = 20 + rnd() * 80, g = x.createLinearGradient(0, 0, 0, len); g.addColorStop(0, `rgba(70,68,60,${0.16 + rnd() * 0.2})`); g.addColorStop(1, 'rgba(70,68,60,0)'); x.fillStyle = g; x.fillRect(sx, 0, w, len); }   // rain streaks
  const low = x.createLinearGradient(0, S * 0.8, 0, S); low.addColorStop(0, 'rgba(80,84,70,0)'); low.addColorStop(1, 'rgba(80,84,70,0.22)'); x.fillStyle = low; x.fillRect(0, S * 0.8, S, S * 0.2);
  x.fillStyle = 'rgba(60,58,52,0.35)'; x.fillRect(0, 0, 1.5, S); x.fillRect(0, S * 0.5, S, 1);                    // joints
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Station name board: a colour band, large (unreadable) lettering in the middle, small lettering below, and arrows on the band
function stationSignTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 168; const x = c.getContext('2d');
  x.fillStyle = '#f6f5f0'; x.fillRect(0, 0, 512, 168); x.fillStyle = '#2f6fa8'; x.fillRect(0, 118, 512, 22); x.fillStyle = '#d9d6cc'; x.fillRect(0, 0, 512, 6);
  x.fillStyle = '#23282d';
  for (let k = 0; k < 4; k++) { const bx = 150 + k * 56; x.fillRect(bx, 34, 40, 9); x.fillRect(bx + 14, 30, 9, 56); x.fillRect(bx + 2, 60, 36, 8); x.fillRect(bx + (k % 2 ? 4 : 28), 46, 8, 38); }
  x.fillStyle = '#5a6068'; x.fillRect(196, 98, 120, 7); x.fillRect(40, 148, 90, 7); x.fillRect(382, 148, 90, 7);
  x.fillStyle = '#f6f5f0'; x.beginPath(); x.moveTo(20, 129); x.lineTo(36, 121); x.lineTo(36, 137); x.fill(); x.beginPath(); x.moveTo(492, 129); x.lineTo(476, 121); x.lineTo(476, 137); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
