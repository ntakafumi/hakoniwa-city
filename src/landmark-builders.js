// The kinds of landmark that can be built (see landmarks.js for the design). Each builder draws with the same batch the buildings use, so a landmark
// is lit, shadowed and painted like the rest of the town.
import { ringArea } from './geo.js';
import { registerBuilder } from './landmarks.js';

// --- shared pieces ------------------------------------------------------------------------------------------------------------
// A square steel member from p to q, t thick.
export function beam(batch, key, p, q, t) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], len = Math.hypot(...d) || 1, e = d.map(v => v / len), up = Math.abs(e[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  let s1 = [e[1] * up[2] - e[2] * up[1], e[2] * up[0] - e[0] * up[2], e[0] * up[1] - e[1] * up[0]]; const l1 = Math.hypot(...s1); s1 = s1.map(v => v / l1 * t / 2);
  const s2 = [e[1] * s1[2] - e[2] * s1[1], e[2] * s1[0] - e[0] * s1[2], e[0] * s1[1] - e[1] * s1[0]], c = (o, a1, a2) => [o[0] + s1[0] * a1 + s2[0] * a2, o[1] + s1[1] * a1 + s2[1] * a2, o[2] + s1[2] * a1 + s2[2] * a2];
  for (const [a1, a2, b1, b2] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) batch.quad(key, c(p, a1, a2), c(p, b1, b2), c(q, b1, b2), c(q, a1, a2));
}
// A round (n-sided) shell from height y0 (radius r0) to y1 (radius r1), closed at the ends asked for.
export function drum(batch, key, cx, cz, y0, y1, r0, r1, n = 24, { top = true, bottom = false, turn = 0 } = {}) {
  const P = (k, y, r) => { const a = turn + k / n * Math.PI * 2; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
  for (let k = 0; k < n; k++) {
    batch.quad(key, P(k + 1, y0, r0), P(k, y0, r0), P(k, y1, r1), P(k + 1, y1, r1), [k / n * 6, 0, (k + 1) / n * 6, 1]);
    if (top && r1 > 0.01) batch.tri(key, [cx, y1, cz], P(k + 1, y1, r1), P(k, y1, r1));
    if (bottom && r0 > 0.01) batch.tri(key, [cx, y0, cz], P(k, y0, r0), P(k + 1, y0, r0));
  }
}
const lerpProfile = (nodes, h) => { for (let k = 1; k < nodes.length; k++) if (h <= nodes[k][0]) { const t = (h - nodes[k - 1][0]) / (nodes[k][0] - nodes[k - 1][0] || 1); return nodes[k - 1][1] + (nodes[k][1] - nodes[k - 1][1]) * t; } return nodes.at(-1)[1]; };
const C = hex => 'c|' + hex;

// --- a four-legged steel lattice tower ----------------------------------------------------------------------------------------
// spec: { x, z, ux, uz, nodes: [[height, width]...], decks: [[from, to, width]...], mast: [from, to, width0, width1], colours: [a, b], sides: 4 }
export function drawLatticeTower({ batch, surface }, spec) {
  const { x: cx, z: cz, ux, uz, nodes } = spec, y0 = surface.heightAt(cx, cz), night = spec.night, [colA, colB] = (spec.colours || ['#e2531f', '#f1efe9']).map((hex, i) => night ? `nl|${Array.isArray(night) ? night[i] ?? night[0] : night}|${spec.nightPower || 1.5}|${hex}` : C(hex));   // (night: the colour its steel is floodlit after dark)
  const P = (su, sv, h) => { const w = lerpProfile(nodes, h) / 2; return [cx + ux * w * su - uz * w * sv, y0 + h, cz + uz * w * su + ux * w * sv]; };
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], top = nodes.at(-1)[0]; let band = 0;
  for (let k = 1; k < nodes.length; k++) { const h0 = nodes[k - 1][0], h1 = nodes[k][0], panels = Math.max(1, Math.round((h1 - h0) / Math.max(8, lerpProfile(nodes, (h0 + h1) / 2) * 0.8)));
    for (let j = 0; j < panels; j++, band++) { const a0 = h0 + (h1 - h0) * j / panels, a1 = h0 + (h1 - h0) * (j + 1) / panels, key = band % 2 ? colB : colA, t = Math.max(0.5, lerpProfile(nodes, a0) * 0.035);
      corners.forEach(([su, sv], c) => { const [nu, nv] = corners[(c + 1) % 4];
        if (spec.detailed && a1-a0>4) {
          const mid=(a0+a1)/2;
          beam(batch,key,P(su,sv,mid),P(nu,nv,mid),t*.21);
          for(const h of [a0,a1])beam(batch,key,P((su+nu)/2,(sv+nv)/2,h),P((su+nu)/2,(sv+nv)/2,mid),t*.18);
          for(const f of [.25,.75]) {
            const a=su+(nu-su)*f,b=sv+(nv-sv)*f;
            beam(batch,key,P(a,b,mid),P((su+nu)/2,(sv+nv)/2,a1),t*.16);
          }
        }
        beam(batch, key, P(su, sv, a0), P(su, sv, a1), t);                                                                  // leg
        beam(batch, key, P(su, sv, a1), P(nu, nv, a1), t * 0.6);                                                            // girder round the top of the panel
        beam(batch, key, P(su, sv, a0), P(nu, nv, a1), t * 0.4); beam(batch, key, P(nu, nv, a0), P(su, sv, a1), t * 0.4); }); } }   // cross-bracing on each face
  if (spec.feet) {
    // The sloped lower legs are mapped as a fan of thin polygons. Rebuild
    // them from the four foundations to the first full ring of the tower.
    for (const [i, foot] of spec.feet.entries()) {
      const [su,sv]=corners[i], base=surface.heightAt(foot.x,foot.z);
      batch.box(C('#aaa59a'),foot.x,base+2.9,foot.z,ux,uz,3.6,3.6,3.6);
      batch.box(C('#d4cfc2'),foot.x,base+6.6,foot.z,ux,uz,3.8,.24,3.8);
      surface.solids.circle(foot.x,foot.z,3.7,7);
      const section=t=>{
        const half=2.85+3.7*t;
        const top=P(su,sv,nodes[0][0]);
        return corners.map(([a,b])=>[
          foot.x+(top[0]-foot.x)*t+half*(a*ux-b*uz),
          (base+6.8)*(1-t)+top[1]*t,
          foot.z+(top[2]-foot.z)*t+half*(a*uz+b*ux)]);
      };
      let last=section(0);
      for(let j=1;j<=5;j++){
        const next=section(j/5);
        for(let a=0;a<4;a++){
          const b=(a+1)%4;
          beam(batch,colA,last[a],next[a],.93);
          beam(batch,colA,next[a],next[b],.47);
          beam(batch,colA,last[a],next[b],.32);
          beam(batch,colA,last[b],next[a],.32);
        }
        last=next;
      }
      beam(batch,colA,last[i],P(su,sv,nodes[1][0]),.94);
      beam(batch,colA,last[(i+2)%4],P(su,sv,nodes[0][0]),.8);
      beam(batch,colA,last[i],P(su,sv,nodes[0][0]),.8);
    }
  } else for (const [su, sv] of corners) { const f = P(su, sv, 0); batch.box(C('#a9a69d'), f[0], f[1] + 0.6, f[2], ux, uz, 2.2, 0.9, 2.2); surface.solids.circle(f[0], f[2], 2.4, 6); }   // concrete feet
  { const w = lerpProfile(nodes, top) / 2 + 0.6; batch.box(colB, cx, y0 + top + 0.25, cz, ux, uz, w, 0.25, w, { bottom: true }); }                                             // the platform at the top
  if (spec.core) drum(batch, C(spec.core[1] || '#c9ccd0'), cx, cz, y0, y0 + top, spec.core[0], spec.core[0], 12);                                                                // a lift shaft up the middle
  if (spec.mast) { const [m0, m1, w0, w1] = spec.mast, steps = Math.max(3, Math.round((m1 - m0) / 12)), Q = (su, sv, h) => { const w = (w0 + (w1 - w0) * (h - m0) / (m1 - m0)) / 2; return [cx + ux * w * su - uz * w * sv, y0 + h, cz + uz * w * su + ux * w * sv]; };
    for (let j = 0; j < steps; j++) { const a0 = m0 + (m1 - m0) * j / steps, a1 = m0 + (m1 - m0) * (j + 1) / steps, key = j % 2 ? colA : colB;
      corners.forEach(([su, sv], c) => { const [nu, nv] = corners[(c + 1) % 4]; beam(batch, key, Q(su, sv, a0), Q(su, sv, a1), 0.35); beam(batch, key, Q(su, sv, a1), Q(nu, nv, a1), 0.22); beam(batch, key, Q(su, sv, a0), Q(nu, nv, a1), 0.18); }); } }
  for (const [m0, m1, w, round] of spec.decks || []) { const mid = (m0 + m1) / 2, hw = w / 2;                                                                                   // observation decks: pale, with a band of dark glass
    const body = night ? colB.replace(/\|[\d.]+\|/, '|0.55|') : colB;                                                                                                 // (the body of a deck is lit more gently than the steel: at full strength it burns out to white)
    if(spec.detailed && !round) {
      for (const h of [m0,m1])batch.box(body,cx,y0+h,cz,ux,uz,hw+.33,.14,hw+.33,{bottom:true});
      const count=Math.ceil(w/1.7);
      for(let j=0;j<count;j++) for(let side=0;side<4;side++){
        const a=hw+.1,d=w*j/count-hw,[x,z]=[[a,d],[-d,a],[-a,-d],[d,-a]][side];
        batch.box(body,cx+ux*x-uz*z,y0+mid+.08*(m1-m0),cz+uz*x+ux*z,ux,uz,.09,.25*(m1-m0),.09);
      }
    }
    if (round) { drum(batch, body, cx, cz, y0 + m0, y0 + m1, hw, hw, 16, { bottom: true }); drum(batch, (night ? 'nl|#ffe9c0|0.9|#2f3d4a' : C('#2f3d4a')), cx, cz, y0 + mid - (m1 - m0) * 0.18, y0 + mid + (m1 - m0) * 0.3, hw + 0.08, hw + 0.08, 16, { top: false }); }
    else { batch.box(body, cx, y0 + mid, cz, ux, uz, hw, (m1 - m0) / 2, hw, { bottom: true }); batch.box((night ? 'nl|#ffe9c0|0.9|#2f3d4a' : C('#2f3d4a')), cx, y0 + mid + (m1 - m0) * 0.08, cz, ux, uz, hw + 0.06, (m1 - m0) * 0.24, hw + 0.06); } }
}
// The nest of squares on one centre, each narrower and taller than the last, by which the map shows a tapering tower. Returns null if there is none at `seed`.
export function towerNest(info, seed, taken = new Set()) {
  const nest = info.filter(q => q.square && !q.b.minHeight && !taken.has(q.i) && Math.hypot(q.x - seed.x, q.z - seed.z) < 2.5).sort((p, q) => p.b.height - q.b.height);
  if (nest.length < 5 || !nest.every((q, k) => !k || (q.o.long < nest[k - 1].o.long - 0.5 && q.b.height > nest[k - 1].b.height + 2)) || nest[0].o.long < nest.at(-1).o.long * 1.8 || nest.at(-1).b.height < nest.at(-1).o.long * 3) return null;
  const decks = info.filter(q => q.b.minHeight > 0 && Math.hypot(q.x - seed.x, q.z - seed.z) < 4);
  const slivers = info.filter(q => !nest.includes(q) && Math.hypot(q.x - seed.x, q.z - seed.z) < nest[0].o.long * 0.9 && (q.o.short < 3.5 || Math.abs(ringArea(q.b.rings[0])) < q.o.long * q.o.short * 0.3));   // slanting legs, mapped as slivers
  const nodes = [[0, nest[0].o.long]]; nest.forEach((q, k) => nodes.push([q.b.height, (nest[k + 1] || q).o.long]));
  return { nest, decks, slivers, nodes };
}
// Require a complete set of four small foundations and matching radial
// strips. Never clear ordinary buildings by increasing the replacement radius.
export function mappedSupports(info, seed, width, taken) {
  const {ux,uz}=seed.o, feet=[], strips=[];
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const local=q=>[a*((q.x-seed.x)*ux+(q.z-seed.z)*uz),b*((q.z-seed.z)*ux-(q.x-seed.x)*uz)];
    const corner=info.filter(q=>{
      if(taken.has(q.i)||q.b.minHeight)return false;
      const [u,v]=local(q);
      return Math.min(u,v)>.35*width && Math.max(u,v)<.95*width;
    });
    const pad=corner.find(q=>q.o.short>5 && q.o.long<9 && q.b.height<=10 &&
      local(q).every(v=>v>.65*width));
    if(!pad)return null;
    const fan=corner.filter(q=>q.o.short<1.2 && q.o.long>20 && q.o.long<40 &&
      Math.abs(q.b.height-40)<1 && q.b.rings[0].some(([x,z])=>Math.hypot(x-pad.x,z-pad.z)<7));
    if(!fan.length)return null;
    feet.push(pad); strips.push(...fan);
  }
  return {feet,strips};
}
// kind 'lattice-tower'. With `fromMap`, the widths come from the map's nest of squares and the entry only adds what the map lacks (the true top);
// otherwise `nodes` gives the whole shape and every map building within `replace.radius` taller than `replace.above` is replaced.
registerBuilder('lattice-tower', (m, tools) => {
  const { site, info, replace } = tools; let feet, nodes = m.nodes, x = site.x, z = site.z, ux = site.ux, uz = site.uz;
  if (m.fromMap) { const seed = site.near.filter(q => q.square && !q.b.minHeight).sort((p, q) => q.b.height - p.b.height)[0], found = seed && towerNest(info, seed); if (!found) throw new Error('no tower found in the map here');
    nodes = found.nodes.slice(); for (const n of m.taper || []) if (n[0] > nodes.at(-1)[0]) nodes.push(n);
    const supports=nodes[1][0]>40 && mappedSupports(info,seed,nodes[0][1],tools.taken);
    if(supports){
      feet=supports.feet;
      [...feet,...supports.strips].forEach(replace);
      nodes[0]=[40,nodes[0][1]];
    }
    x = seed.x; z = seed.z; ux = seed.o.ux; uz = seed.o.uz; [...found.nest, ...found.decks, ...found.slivers].forEach(replace); }
  else for (const q of site.near) if ((q.b.height || 0) >= (m.replace?.above ?? 30) || q.b.minHeight > 0) replace(q);
  drawLatticeTower(tools, { detailed:tools.detailed, feet, x, z, ux, uz, nodes, decks: m.decks, mast: m.mast, colours: m.colours, core: m.core, night: m.night, nightPower: m.nightPower });
});

// --- a round lattice tower (a broadcasting tower of steel tube round a concrete core) -------------------------------------------
// entry: { profile: [[height, radius]...], decks: [[from, to, radius]...], mast: [from, to, radius0, radius1], core: radius, colour, strands }
registerBuilder('round-tower', (m, tools) => {
  const { batch, surface, site, replace } = tools, cx = site.x, cz = site.z, y0 = surface.heightAt(cx, cz), lit = (hex, glow, power) => m.night ? `nl|${glow}|${power}|${hex}` : C(hex), col = lit(m.colour || '#dfe6ee', m.night, m.nightPower || 1.2), deckCol = lit(m.colour || '#dfe6ee', m.night, 0.5), n = m.strands || 18, prof = m.profile, top = prof.at(-1)[0];
  for (const q of site.near) if ((q.b.height || 0) >= (m.replace?.above ?? 100) || q.b.minHeight > 0) replace(q);
  const P = (k, h, twist) => { const a = (k + twist) / n * Math.PI * 2, r = lerpProfile(prof, h); return [cx + Math.cos(a) * r, y0 + h, cz + Math.sin(a) * r]; };
  const tiers = Math.max(6, Math.round(top / 22));
  for (let j = 0; j < tiers; j++) { const a0 = top * j / tiers, a1 = top * (j + 1) / tiers, t = Math.max(0.45, lerpProfile(prof, a0) * 0.03);
    for (let k = 0; k < n; k++) { beam(batch, col, P(k, a0, 0), P(k, a1, 0), t);                                                // uprights
      beam(batch, col, P(k, a0, 0), P(k + 1, a1, 0), t * 0.55); beam(batch, col, P(k + 1, a0, 0), P(k, a1, 0), t * 0.55);       // the diagonal weave
      beam(batch, col, P(k, a1, 0), P(k + 1, a1, 0), t * 0.6); } }                                                              // rings
  if (m.core) drum(batch, lit('#b9c0c7', m.nightCore || m.night, 2.2), cx, cz, y0, y0 + top, m.core, m.core, 16);
  for (const [d0, d1, r] of m.decks || []) { const mid = (d0 + d1) / 2;                                                         // decks flare outwards to the top, like an upturned cone
    if(tools.detailed) {
      for(const y of [mid,d1])drum(batch,deckCol,cx,cz,y0+y-.18,y0+y+.18,r+.25,r+.25,48,{bottom:true});
      for(let j=0;j<56;j++){
        const a=j*Math.PI/28;
        beam(batch,deckCol,[cx+r*Math.cos(a),y0+mid,cz+r*Math.sin(a)],[cx+r*Math.cos(a),y0+d1,cz+r*Math.sin(a)],.09);
      }
    }
    drum(batch, deckCol, cx, cz, y0 + d0, y0 + mid, r * 0.72, r, 28, { bottom: true, top: false }); drum(batch, lit('#31404e', '#ffe9c0', 0.9), cx, cz, y0 + mid, y0 + d1 - (d1 - d0) * 0.12, r, r * 0.98, 28, { top: false }); drum(batch, col, cx, cz, y0 + d1 - (d1 - d0) * 0.12, y0 + d1, r * 0.98, r * 0.9, 28); }
  if (m.mast) { const [m0, m1, r0, r1] = m.mast, steps = 5; for (let j = 0; j < steps; j++) { const a0 = m0 + (m1 - m0) * j / steps, a1 = m0 + (m1 - m0) * (j + 1) / steps; drum(batch, j % 2 ? C('#c9d2da') : col, cx, cz, y0 + a0, y0 + a1, r0 + (r1 - r0) * j / steps, r0 + (r1 - r0) * (j + 1) / steps, 12); } }
  surface.solids.circle(cx, cz, lerpProfile(prof, 0) * 0.5, 8);
});

// --- a smooth round tower on a building (a "candle" tower) ----------------------------------------------------------------------
// entry: { from, shaft: [[height, radius]...], deck: [from, to, radius], spire: [from, to, radius0, radius1], colours: [shaft, band] }
// It stands on the roof of the map building under it, so only the map's parts that start above the ground are replaced.
registerBuilder('candle-tower', (m, tools) => {
  const { batch, surface, site, replace } = tools, parts = site.near.filter(q => q.b.minHeight > 0); if (!parts.length) throw new Error('no tower parts in the map here');
  const cx = parts[0].x, cz = parts[0].z, y0 = surface.heightAt(cx, cz), [white, red] = (m.colours || ['#f3f1ec', '#d8472b']).map(C); parts.forEach(replace);
  for (let k = 1; k < m.shaft.length; k++) drum(batch, white, cx, cz, y0 + m.shaft[k - 1][0], y0 + m.shaft[k][0], m.shaft[k - 1][1], m.shaft[k][1], 24, { top: false });
  const [d0, d1, r] = m.deck, mid = (d0 + d1) / 2;
  if(tools.detailed) for(let i=0;i<28;i++) {
    const a=i*Math.PI/14, x=cx+r*Math.cos(a), z=cz+r*Math.sin(a);
    beam(batch,white,[x,y0+d0+.3*(d1-d0),z],[x,y0+mid+.15*(d1-d0),z],.105);
  }
  drum(batch, red, cx, cz, y0 + d0, y0 + d0 + (d1 - d0) * 0.3, r * 0.5, r, 28, { bottom: true, top: false });                    // the saucer's underside
  drum(batch, C('#2f3d4a'), cx, cz, y0 + d0 + (d1 - d0) * 0.3, y0 + mid + (d1 - d0) * 0.15, r, r, 28, { top: false });           // the window band
  drum(batch, white, cx, cz, y0 + mid + (d1 - d0) * 0.15, y0 + d1, r, r * 0.55, 28);                                             // its roof
  if (m.spire) { const [s0, s1, r0, r1] = m.spire, steps = 4; for (let j = 0; j < steps; j++) drum(batch, j % 2 ? white : red, cx, cz, y0 + s0 + (s1 - s0) * j / steps, y0 + s0 + (s1 - s0) * (j + 1) / steps, r0 + (r1 - r0) * j / steps, r0 + (r1 - r0) * (j + 1) / steps, 12); }
});

// --- a straight-sided shaft clad in glass (a prism of three or more sides) with a mast on top -----------------------------------
// entry: { sides, radius, body: [from, to], taper, deck: [from, to], mast: [from, to, w0, w1], colour, frame }
registerBuilder('prism-tower', (m, tools) => {
  const { batch, surface, site, replace } = tools, cx = site.x, cz = site.z, y0 = surface.heightAt(cx, cz), glass = C(m.colour || '#8fb4d2'), frame = C(m.frame || '#e8eef3'), n = m.sides || 3;
  for (const q of site.near) if ((q.b.height || 0) >= (m.replace?.above ?? 100) || q.b.minHeight > 0) replace(q);
  const turn = Math.atan2(site.uz, site.ux) + Math.PI / n, [b0, b1] = m.body, rTop = m.radius * (m.taper || 1), floors = Math.max(4, Math.round((b1 - b0) / 9));
  for (let j = 0; j < floors; j++) { const a0 = b0 + (b1 - b0) * j / floors, a1 = b0 + (b1 - b0) * (j + 1) / floors, r0 = m.radius + (rTop - m.radius) * j / floors, r1 = m.radius + (rTop - m.radius) * (j + 1) / floors;
    if(tools.detailed) for(let k=0;k<n;k++){
      const a=turn+k*2*Math.PI/n, b=a+2*Math.PI/n;
      for(let j=1;j<8;j++){
        const x=Math.cos(a)+(Math.cos(b)-Math.cos(a))*j/8;
        const z=Math.sin(a)+(Math.sin(b)-Math.sin(a))*j/8;
        beam(batch,frame,[cx+x*r0,y0+a0,cz+z*r0],[cx+x*r1,y0+a1,cz+z*r1],.105);
      }
    }
    drum(batch, glass, cx, cz, y0 + a0 + 0.35, y0 + a1, r0, r1, n, { top: j === floors - 1, turn }); drum(batch, frame, cx, cz, y0 + a0, y0 + a0 + 0.35, r0 + 0.05, r0 + 0.05, n, { top: false, turn }); }   // glass, with a pale line at each floor
  for (let k = 0; k < n; k++) { const a = turn + k / n * Math.PI * 2, P = (h, r) => [cx + Math.cos(a) * r, y0 + h, cz + Math.sin(a) * r]; beam(batch, frame, P(b0, m.radius + 0.1), P(b1, rTop + 0.1), 0.7); }   // the corner posts
  if (m.deck) drum(batch, C('#2f3d4a'), cx, cz, y0 + m.deck[0], y0 + m.deck[1], m.radius * 0.95 + 0.12, m.radius * 0.93 + 0.12, n, { top: false, turn });
  if (m.mast) { const [m0, m1, w0, w1] = m.mast, steps = Math.max(4, Math.round((m1 - m0) / 12)), corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], Q = (su, sv, h) => { const w = (w0 + (w1 - w0) * (h - m0) / (m1 - m0)) / 2; return [cx + w * su, y0 + h, cz + w * sv]; };
    for (let j = 0; j < steps; j++) { const a0 = m0 + (m1 - m0) * j / steps, a1 = m0 + (m1 - m0) * (j + 1) / steps, key = j % 2 ? C('#d9472e') : frame;
      corners.forEach(([su, sv], c) => { const [nu, nv] = corners[(c + 1) % 4]; beam(batch, key, Q(su, sv, a0), Q(su, sv, a1), 0.32); beam(batch, key, Q(su, sv, a1), Q(nu, nv, a1), 0.2); beam(batch, key, Q(su, sv, a0), Q(nu, nv, a1), 0.16); }); } }
  surface.solids.circle(cx, cz, m.radius * 0.8, 8);
});

// --- a straight-sided shaft clad in glass (a prism of three or more sides) with a mast on top -----------------------------------
// entry: { sides, radius, body: [from, to], taper, deck: [from, to], mast: [from, to, w0, w1], colour, frame }
registerBuilder('prism-tower', (m, tools) => {
  const { batch, surface, site, replace } = tools, cx = site.x, cz = site.z, y0 = surface.heightAt(cx, cz), glass = C(m.colour || '#8fb4d2'), frame = C(m.frame || '#e8eef3'), n = m.sides || 3;
  for (const q of site.near) if ((q.b.height || 0) >= (m.replace?.above ?? 100) || q.b.minHeight > 0) replace(q);
  const turn = Math.atan2(site.uz, site.ux) + Math.PI / n, [b0, b1] = m.body, rTop = m.radius * (m.taper || 1), floors = Math.max(4, Math.round((b1 - b0) / 9));
  for (let j = 0; j < floors; j++) { const a0 = b0 + (b1 - b0) * j / floors, a1 = b0 + (b1 - b0) * (j + 1) / floors, r0 = m.radius + (rTop - m.radius) * j / floors, r1 = m.radius + (rTop - m.radius) * (j + 1) / floors;
    if(tools.detailed) for(let k=0;k<n;k++){
      const a=turn+k*2*Math.PI/n, b=a+2*Math.PI/n;
      for(let j=1;j<8;j++){
        const x=Math.cos(a)+(Math.cos(b)-Math.cos(a))*j/8;
        const z=Math.sin(a)+(Math.sin(b)-Math.sin(a))*j/8;
        beam(batch,frame,[cx+x*r0,y0+a0,cz+z*r0],[cx+x*r1,y0+a1,cz+z*r1],.105);
      }
    }
    drum(batch, glass, cx, cz, y0 + a0 + 0.35, y0 + a1, r0, r1, n, { top: j === floors - 1, turn }); drum(batch, frame, cx, cz, y0 + a0, y0 + a0 + 0.35, r0 + 0.05, r0 + 0.05, n, { top: false, turn }); }   // glass, with a pale line at each floor
  for (let k = 0; k < n; k++) { const a = turn + k / n * Math.PI * 2, P = (h, r) => [cx + Math.cos(a) * r, y0 + h, cz + Math.sin(a) * r]; beam(batch, frame, P(b0, m.radius + 0.1), P(b1, rTop + 0.1), 0.7); }   // the corner posts
  if (m.deck) drum(batch, C('#2f3d4a'), cx, cz, y0 + m.deck[0], y0 + m.deck[1], m.radius * 0.95 + 0.12, m.radius * 0.93 + 0.12, n, { top: false, turn });
  if (m.mast) { const [m0, m1, w0, w1] = m.mast, steps = Math.max(4, Math.round((m1 - m0) / 12)), corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], Q = (su, sv, h) => { const w = (w0 + (w1 - w0) * (h - m0) / (m1 - m0)) / 2; return [cx + w * su, y0 + h, cz + w * sv]; };
    for (let j = 0; j < steps; j++) { const a0 = m0 + (m1 - m0) * j / steps, a1 = m0 + (m1 - m0) * (j + 1) / steps, key = j % 2 ? C('#d9472e') : frame;
      corners.forEach(([su, sv], c) => { const [nu, nv] = corners[(c + 1) % 4]; beam(batch, key, Q(su, sv, a0), Q(su, sv, a1), 0.32); beam(batch, key, Q(su, sv, a1), Q(nu, nv, a1), 0.2); beam(batch, key, Q(su, sv, a0), Q(nu, nv, a1), 0.16); }); } }
  surface.solids.circle(cx, cz, m.radius * 0.8, 8);
});

// --- a castle keep (tenshu) -----------------------------------------------------------------------------------------------------
// A stone base with sloping sides, then storeys that step in, each with a skirt of tiled roof, and a gabled roof on the last.
// entry: { base: height, tiers: [[width, depth, wallHeight]...], walls: 'white' | 'black', wallColour, roofColour, gables, shachi }
// Rectangles are laid along the map building's long side.
function slab(batch, key, P, y, w, d, h) { batch.box(key, ...P(0, 0, y + h / 2), P.ux, P.uz, w / 2, h / 2, d / 2, { bottom: true }); }
// A hipped skirt of roof: from the rectangle w0×d0 at height y0 in to w1×d1 at y1.
function skirt(batch, key, P, y0, w0, d0, y1, w1, d1) {
  const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 4; k++) { const [su, sv] = a[k], [nu, nv] = a[(k + 1) % 4]; batch.quad(key, P(nu * w0 / 2, nv * d0 / 2, y0), P(su * w0 / 2, sv * d0 / 2, y0), P(su * w1 / 2, sv * d1 / 2, y1), P(nu * w1 / 2, nv * d1 / 2, y1), [0, 0, 4, 1]); }
}
// The eaves of a Japanese roof sweep up: a shallow lower course and a steeper upper one, with a pale band (the plastered edge) under the eave.
function tiledRoof(batch, roof, trim, P, y, wEave, dEave, wIn, dIn, rise) {
  const wm = wEave + (wIn - wEave) * 0.45, dm = dEave + (dIn - dEave) * 0.45;
  skirt(batch, roof, P, y, wEave, dEave, y + rise * 0.3, wm, dm); skirt(batch, roof, P, y + rise * 0.3, wm, dm, y + rise, wIn, dIn);
  slab(batch, trim, P, y - 0.22, wEave - 0.5, dEave - 0.5, 0.22);
}
registerBuilder('castle-keep', (m, tools) => {
  const { batch, surface, site, replace } = tools, a = site.anchor; if (!a) throw new Error('no keep in the map here');
  if (m.replace?.all) site.near.forEach(replace); else replace(a);
  const cx = a.x, cz = a.z, ux = a.o.ux, uz = a.o.uz, y0 = surface.heightAt(cx, cz);
  const P = (u, v, h) => [cx + ux * u - uz * v, y0 + h, cz + uz * u + ux * v]; P.ux = ux; P.uz = uz;
  const wall = C(m.wallColour || '#f4f2ec'), dark = C('#2a2a2c'), roof = C(m.roofColour || '#7d8388'), trim = C('#ecebe6'), stone = C('#8f8c84'), stoneDark = C('#7c7a73'), gold = C('#d9b23c');
  const [w0, d0] = m.tiers[0], base = m.base || 0, spread = base * 0.42;                                  // the stone base leans in as it rises
  if (base) { skirt(batch, stoneDark, P, 0, w0 + 2 + spread * 2, d0 + 2 + spread * 2, base * 0.5, w0 + 2 + spread * 0.75, d0 + 2 + spread * 0.75); skirt(batch, stone, P, base * 0.5, w0 + 2 + spread * 0.75, d0 + 2 + spread * 0.75, base, w0 + 2, d0 + 2); slab(batch, stone, P, base - 0.1, w0 + 2, d0 + 2, 0.1); }
  let y = base;
  m.tiers.forEach(([w, d, h], k) => { const next = m.tiers[k + 1], over = Math.max(1.4, w * 0.09);
    slab(batch, wall, P, y, w, d, h);
    if (m.walls === 'black') slab(batch, dark, P, y, w + 0.16, d + 0.16, h * 0.62);                      // black boards below, white plaster above
    else for (const sv of [-1, 1]) for (let j = 0; j < Math.max(2, Math.round(w / 3.2)); j++) { const u = -w / 2 + (j + 0.5) * w / Math.max(2, Math.round(w / 3.2)); batch.box(dark, ...P(u, sv * (d / 2 + 0.03), y + h * 0.55), ux, uz, 0.42, 0.55, 0.05); }   // windows
    if (m.walls !== 'black') for (const su of [-1, 1]) for (let j = 0; j < Math.max(2, Math.round(d / 3.2)); j++) { const v = -d / 2 + (j + 0.5) * d / Math.max(2, Math.round(d / 3.2)); batch.box(dark, ...P(su * (w / 2 + 0.03), v, y + h * 0.55), ux, uz, 0.05, 0.55, 0.42); }
    y += h;
    if (next) { const rise = Math.max(1.6, (w - next[0]) * 0.32); tiledRoof(batch, roof, trim, P, y, w + over * 2, d + over * 2, next[0] + 0.3, next[1] + 0.3, rise);
      if (m.gables && k < m.tiers.length - 2) for (const sv of [-1, 1]) {                                 // a triangular gable (chidori-hafu) on each long side
        const gw = w * (k % 2 ? 0.26 : 0.4), gh = rise * 1.15, v0 = sv * (d / 2 + over * 0.55), v1 = sv * (next[1] / 2 + 0.2), ridge = P(0, v1, y + gh), eL = P(-gw / 2, v0, y + rise * 0.1), eR = P(gw / 2, v0, y + rise * 0.1), apex = P(0, v0, y + gh);
        batch.tri(wall, eL, eR, apex); batch.tri(wall, eR, eL, apex); batch.quad(roof, eL, apex, ridge, P(-gw / 2, v1, y + rise * 0.6)); batch.quad(roof, apex, eR, P(gw / 2, v1, y + rise * 0.6), ridge);
        batch.quad(roof, apex, eL, P(-gw / 2, v1, y + rise * 0.6), ridge); batch.quad(roof, eR, apex, ridge, P(gw / 2, v1, y + rise * 0.6)); }
      y += rise * 0.55; }                                                                               // the next storey starts inside the roof below it
    else { const rise = Math.max(2.2, d * 0.42), ridge = Math.max(1.5, w - d * 0.75);                     // the top roof: hipped below, gabled above (irimoya)
      skirt(batch, roof, P, y, w + over * 2, d + over * 2, y + rise * 0.35, w * 0.86, d * 0.72); slab(batch, trim, P, y - 0.22, w + over * 2 - 0.5, d + over * 2 - 0.5, 0.22);
      const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => P(su * w * 0.43, sv * d * 0.36, y + rise * 0.35)), r0 = P(-ridge / 2, 0, y + rise), r1 = P(ridge / 2, 0, y + rise);
      batch.quad(roof, e[1], e[0], r0, r1); batch.quad(roof, e[3], e[2], r1, r0); batch.tri(wall, e[0], e[3], r0); batch.tri(wall, e[2], e[1], r1); batch.tri(wall, e[3], e[0], r0); batch.tri(wall, e[1], e[2], r1);
      batch.box(roof, ...P(0, 0, y + rise + 0.12), ux, uz, ridge / 2 + 0.3, 0.16, 0.22);
      if (m.shachi) for (const su of [-1, 1]) { const f = P(su * (ridge / 2 + 0.1), 0, y + rise + 0.75); batch.box(gold, f[0], f[1], f[2], ux, uz, 0.35, 0.6, 0.28); batch.box(gold, ...P(su * (ridge / 2 - 0.25), 0, y + rise + 1.3), ux, uz, 0.22, 0.3, 0.2); }   // the golden dolphin-fish at each end of the ridge
    }
  });
  surface.solids.segment(...P(-w0 / 2, 0, 0).filter((_, i) => i !== 1), ...P(w0 / 2, 0, 0).filter((_, i) => i !== 1), d0 / 2 + spread + 1.5);
});
