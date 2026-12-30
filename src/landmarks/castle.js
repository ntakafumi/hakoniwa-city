import { C as groundClass } from '../surface.js';
// kind 'castle-keep': the keep (tenshu) of a Japanese castle, built piece by piece the way the real ones are put together.
//
//   stone base   a wall of big fitted stones that leans in on a curve, flatter at the foot and nearly upright at the top (the "fan slope"),
//                with long dressed stones laid alternately at the corners
//   storeys      plastered (or black-boarded) walls, each smaller than the one below, with rows of lattice windows
//   moatWalls    false to leave the banks of the moats as bare ground (default: stone walls where the water lies against steep ground, within moatRadius)
//   roofs        a tiled roof round the foot of each storey: the slope sags (teri), the eaves sweep up at the corners (sori), the eave is a thick
//                plastered edge with a soffit, and a tiled ridge runs down every corner to an end tile
//   gables       chidori-hafu (a triangular dormer), irimoya-hafu (the same, large) and kara-hafu (a cusped curve in the eave), each with its
//                barge boards, gable wall, lattice window and pendant
//   top          a hip-and-gable (irimoya) roof with a stacked ridge, end tiles and a shachi (dolphin-fish) at each end
//
// An entry gives published sizes; this file turns them into the building. Entry fields:
//   base         height of the stone base (m)                    height   of the building above the base, to the top of the ridge (m)
//   tiers        [[width, depth, wall height]...] from the bottom (wall heights are scaled so that the whole comes to `height`)
//   walls        'white' | 'black' (black boards below white plaster)       wallColour, roofColour, stoneColour
//   gables       [[roof, 'long'|'short', 'chidori'|'irimoya'|'kara', width, [offsets along the side]]...]   (roof 0 is the lowest)
//   shachi       colour of the shachi on the ridge ('#d9b23c' for gold), or false
//   at, long     where the keep stands, [metres east, metres north] of the middle of the map's outline, and which way its long side runs ('ew' | 'ns')
//   annexes      what stands joined to it: [{ at, long, base, height, tiers, gables, ... }], each built like a keep (one tier makes a turret
//                under a hip-and-gable roof; a long one is a connecting turret). They take the keep's colours unless they give their own.
//   roofCopper   true: the roofs are sheathed in copper gone green (Osaka, Nagoya), mottled and streaked, not tiled in clay
//   katomado     true: the top storey has bell-shaped windows
//   overhang     metres by which the first storey stands out past the top of the stone base, on white beam ends (`spikes: true` adds iron spikes under it)
//   boards       with black walls, the share of each storey's height that is boarded (0.62)      windowRows   2: two rows of windows in every storey but the top
//   pent         true: a narrow eave round the middle of each storey but the top (between two rows of windows)
//   straightGables  true: the gables' slopes are straight, without the usual sag
//   roofJoints   true: the tile joints are pointed with white plaster      spread   how far the stone base leans out, as a share of its height
import { laidStone } from './rough-stone.js';
import { registerBuilder } from '../landmarks.js';
import { beam } from '../landmark-builders.js';

const C = hex => 'c|' + hex, lerp = (a, b, t) => a + (b - a) * t, TILE = 2.4;     // one repeat of the tile picture covers 2.4 m
// The four sides. A point on side k is given by `a` (along the side) and `o` (outwards from the centre).
const SIDES = [(a, o) => [a, o], (a, o) => [-a, -o], (a, o) => [o, -a], (a, o) => [-o, a]];

// A castle is the great keep and whatever stands joined to it: small keeps, connecting turrets, attached turrets. Each of those is built by
// the same hand as the keep (`annexes` in the entry), at a place given in metres east and north of the middle of the map's outline.
// The stone walls of the moats. Where the water of a moat or pond lies against ground that rises steeply from it, that bank is a wall of
// fitted stone: built here from the water's edge up to where the ground levels off, leaning back as such walls do.
export function moatWalls(tools, cx, cz, radius, key) {
  const { batch, surface, scene } = tools, half = scene.size / 2 - 3; let built = 0; scene.moatWalls = true;                       // (scatter.js then leaves these banks to us)
  for (const w of scene.water || []) { if (w.kind === 'ocean' || w.kind === 'river') continue;
    for (const ring of w.rings || []) { const pts = []; let run = 0;
      for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue; const n = Math.max(1, Math.round(L / 3)), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
        for (let k = 0; k < n; k++) pts.push([a[0] + dx * L * k / n, a[1] + dz * L * k / n, dx, dz, run + L * k / n]); run += L; }
      // (at a corner of the outline the way the bank faces turns at once: each point takes its direction from its neighbours as well, so the wall
      //  turns the corner in a curve and its stretches do not gape or cross)
      { const M = pts.length, dirs = pts.map((p, i) => { let x = 0, z = 0; for (let k = -2; k <= 2; k++) { const q = pts[(i + k + M) % M]; x += q[2]; z += q[3]; } const l = Math.hypot(x, z) || 1; return [x / l, z / l]; }); pts.forEach((p, i) => { p[2] = dirs[i][0]; p[3] = dirs[i][1]; }); }
      const walls = pts.map(([x, z, dx, dz, s]) => { if (Math.abs(x) > half || Math.abs(z) > half || Math.hypot(x - cx, z - cz) > radius) return null;
        let nx = -dz, nz = dx; const dryA = !surface.wet.at(x + nx * 2.5, z + nz * 2.5), dryB = !surface.wet.at(x - nx * 2.5, z - nz * 2.5); if (dryA === dryB) return null; if (!dryA) { nx = -nx; nz = -nz; }
        const wl = surface.waterAt(x - nx * 1.5, z - nz * 1.5); if (Number.isNaN(wl)) return null;
        // (surface.js has already cut the bank of a castle's moat to a drop within a few metres of the water: the wall stands on that drop)
        const d = 2.6; let top = -Infinity; for (let t = 7; t <= 12; t += 1) top = Math.max(top, surface.heightAt(x + nx * t, z + nz * t)); if (top - wl < 1.1) return null;
        return { x, z, nx, nz, wl, d, yt: top + 0.35, s }; });
      // the head of the wall runs level and even: each stretch takes its height and its lean from the stretches either side of it as well
      const N = walls.length, even = walls.map((p, i) => { if (!p) return null; let d = 0, y = 0, n = 0; for (let k = -4; k <= 4; k++) { const q = walls[(i + k + N) % N]; if (q && Math.abs(q.wl - p.wl) < 0.5) { d += q.d; y += q.yt; n++; } } d /= n; y /= n; if (y - p.wl < 2.2) return null;                 // (a low bank is a bank; a wall needs height)
        const yt = y; return { b: [p.x - p.nx * 1.3, p.wl - 1.3, p.z - p.nz * 1.3], t: [p.x + p.nx * d, yt, p.z + p.nz * d], c: [p.x + p.nx * (d + 4.2), yt, p.z + p.nz * (d + 4.2)], s: p.s, len: Math.hypot(d, yt - p.wl) }; });
      for (let i = 0; i < N; i++) { const p = even[i], q = even[(i + 1) % N]; if (!p || !q || Math.hypot(q.b[0] - p.b[0], q.b[2] - p.b[2]) > 9) continue;
        batch.quad(key, p.t, q.t, q.b, p.b, [p.s / 2.6, 0, (p.s + 3) / 2.6, (p.len + q.len) / 2 / 2.6]); batch.quad(key, p.c, q.c, q.t, p.t, [p.s / 2.6, 0, (p.s + 3) / 2.6, 1.2]); built++;
        // along the head of the wall, the plastered wall of the bailey: a footing of stone, white plaster with a loophole here and there, a coping of tiles
        { const back = 0.9, A = [p.t[0] + (p.c[0] - p.t[0]) / 4.2 * back, p.t[2] + (p.c[2] - p.t[2]) / 4.2 * back], B = [q.t[0] + (q.c[0] - q.t[0]) / 4.2 * back, q.t[2] + (q.c[2] - q.t[2]) / 4.2 * back], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
          // Keep the bank continuous but stop the plaster wall and its
          // collider wherever a mapped building stands on the bank.
          const blocked=[0,.25,.5,.75,1].some(f=>surface.classAt(lerp(A[0],B[0],f),lerp(A[1],B[1],f))===groundClass.BUILDING);
          if (L > 0.3 && !blocked) { const dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L, ox = -dz, oz = dx, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, y = Math.max(p.t[1], q.t[1]), h = L / 2 + 0.06, tile = 'r|kawara|#6f7072';
            batch.box(key, mx, y + 0.22, mz, dx, dz, h, 0.22, 0.4); batch.box('p|#f3f1ea', mx, y + 1.08, mz, dx, dz, h, 0.64, 0.27);
            for (const sd of [-1, 1]) batch.quad(tile, [A[0], y + 2.02, A[1]], [B[0], y + 2.02, B[1]], [B[0] + ox * sd * 0.62, y + 1.66, B[1] + oz * sd * 0.62], [A[0] + ox * sd * 0.62, y + 1.66, A[1] + oz * sd * 0.62], [0, 0, L / 1.2, 0.6]);
            batch.box('c|#55585b', mx, y + 2.04, mz, dx, dz, h, 0.07, 0.09); batch.box('c|#e4e1d8', mx, y + 1.68, mz, dx, dz, h, 0.05, 0.6);
            if (i % 3 === 0) batch.box('c|#2b2b2e', mx, y + 1.15, mz, dx, dz, 0.1, 0.17, 0.29);
            surface.solids.segment(A[0], A[1], B[0], B[1], 0.35, 2.1, y); } }
        if (i % 2 === 0) (scene.clear ||= []).push({ x: (p.b[0] + p.c[0]) / 2, z: (p.b[2] + p.c[2]) / 2, r: 5.5 }); } } }      // no tree grows out of the wall or on its head
  return built;
}

registerBuilder('castle-keep', (m, tools) => {
  const { surface, site, replace, info } = tools, anchor = site.anchor; if (!anchor) throw new Error('no keep in the map here');
  if (m.replace?.all) site.near.forEach(replace); else replace(anchor);
  const y0 = surface.heightAt(anchor.x, anchor.z), axes = [[anchor.o.ux, anchor.o.uz], [-anchor.o.uz, anchor.o.ux]];
  if (m.moatWalls !== false) moatWalls(tools, anchor.x, anchor.z, m.moatRadius ?? 450, `k|${m.stoneColour || '#9a968c'}`);
  const frame = (at = [0, 0], long) => { const [ux, uz] = !long ? axes[0] : axes.slice().sort((p, q) => (long === 'ew' ? Math.abs(q[0]) - Math.abs(p[0]) : Math.abs(q[1]) - Math.abs(p[1])))[0]; return { cx: anchor.x + at[0], cz: anchor.z - at[1], ux, uz, y0 }; };
  const colours = { walls: m.walls, wallColour: m.wallColour, roofColour: m.roofColour, roofJoints: m.roofJoints, stoneColour: m.stoneColour }, done = new Set(m.replace?.all ? site.near : [anchor]);
  keep(m, tools, frame(m.at, m.long));
  for (const a of m.annexes || []) { const F = frame(a.at, a.long);
    for (const q of info) if (Math.hypot(q.x - F.cx, q.z - F.cz) < (a.clear ?? 10)) { replace(q); done.add(q); }  // the map's own drawing of it
    keep({ walls: m.walls, wallColour: m.wallColour, roofColour: m.roofColour, roofJoints: m.roofJoints, stoneColour: m.stoneColour, shachi: m.shachi, ...a, annexes: null }, tools, F); }
  // Inside the castle's precinct the buildings the map draws are turrets, gates and storehouses, not flats and shops: each is built on its own
  // outline as a plastered turret under a tiled roof (a long one becomes a long turret, a broad one gets a second storey).
  grounds(m, tools, anchor.x, anchor.z, colours, done);
});

// A castle gate across a path at (g.x, g.z); the path runs along (g.dx, g.dz).
// The grounds round a keep (or a palace): no poles and wires; a gate wherever the map marks one; and every building the map draws inside is built
// as what stands in such a place: a turret, a long turret, or a hall. `done` holds the map buildings already dealt with.
export function grounds(m, tools, cx, cz, colours, done = new Set()) {
  const { surface, info, replace } = tools;
  if (m.precinct) (tools.scene.quiet ||= []).push({ x: cx, z: cz, r: m.precinct });
  // The gates: the map marks each one as a point on a path. A gate is built across the path there, with a stretch of plastered wall to either
  // side. On a wide way it is a turret gate (a turret laid across two blocks of stone wall); on a footpath a roofed gate of posts and a lintel.
  if (m.precinct) for (const poi of tools.scene.pois || []) { if (poi.class !== 'gate' || Math.hypot(poi.x - cx, poi.z - cz) > m.precinct * 1.6) continue;
    let best = null; for (const r of tools.scene.roads || []) for (let i = 0; i + 1 < r.points.length; i++) { const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((poi.x - ax) * (bx - ax) + (poi.z - az) * (bz - az)) / L2)), x = ax + (bx - ax) * t, z = az + (bz - az) * t, d = Math.hypot(poi.x - x, poi.z - z);
      if (!best || d < best.d) best = { d, x, z, dx: (bx - ax) / Math.sqrt(L2), dz: (bz - az) / Math.sqrt(L2), width: r.width || 2 }; }
    if (!best || best.d > 6) continue;
    if (info.some(q => !(q.b.height > 14) && Math.hypot(q.x - best.x, q.z - best.z) < Math.max(4, q.o.short * 0.6))) continue;                       // the map already draws a building for this gate (it is built as a turret)
    gate(tools, colours, best, best.width > 3.2); }
  if (m.precinct) for (const q of info) { if (done.has(q) || tools.taken?.has(q.i)) continue;
    // At a palace boundary a partial footprint can straddle the last hall.
    // Avoid inventing apartments on these small, unlabelled extensions.
    if (Math.hypot(q.x-cx,q.z-cz)>m.precinct) {
      if (m.kind!=='castle-grounds' || q.b.known!==false || q.b.trade || q.o.long>30 ||
          !q.b.rings[0].some(([x,z])=>Math.hypot(x-cx,z-cz)<=m.precinct)) continue;
    }
    replace(q);
    const L = q.o.long, W = q.o.short; if (W < 2.6 || L < 3.5) continue;
    // a building the way runs through is a gatehouse: a turret laid across two blocks of stone wall, with the doorway beneath
    let through = null; for (const r of [...(tools.scene.roads || []), ...(tools.scene.passages || [])]) { if (r.kind === 'rail') continue; for (let i = 0; i + 1 < r.points.length && !through; i++) { const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], len = Math.hypot(bx - ax, bz - az) || 1;
        for (let t = 0; t <= len; t += 1.5) { const x = ax + (bx - ax) * t / len - q.x, z = az + (bz - az) * t / len - q.z, a = x * q.o.ux + z * q.o.uz, v = -x * q.o.uz + z * q.o.ux; if (Math.abs(a) < L / 2 - 1 && Math.abs(v) < W / 2 - 0.5) { through = { width: r.width || 3, a }; break; } } } if (through) break; }
    if (through && L > 9) { gate(tools, colours, { x: q.x + q.o.ux * through.a, z: q.z + q.o.uz * through.a, dx: -q.o.uz, dz: q.o.ux, width: Math.max(through.width, 3.6), span: L, depth: W }, true); continue; }
    if (W > 14 || (W > 10 && L > 20)) {                                                                                                 // a broad one is a palace or hall: one storey under a great roof of bark shingles
      keep({ ...colours, roofColour: m.palaceRoof || '#63584c', roofCopper: Boolean(m.palaceCopper), roofJoints: false, walls: 'white', tiers: [[L, W, 4.4]], base: 0.7, spread: 0.15, shachi: false, gables: [] }, tools, { cx: q.x, cz: q.z, ux: q.o.ux, uz: q.o.uz, y0: surface.heightAt(q.x, q.z) }); continue; }
    const tiers = W > 7.5 && L / W < 2.4 ? [[L, W, 3.8], [L - 2.4, W - 2.4, 3.2]] : [[L, W, Math.min(4.6, 2.8 + W * 0.18)]];
    keep({ ...colours, roofColour: m.precinctRoof || (m.roofJoints ? m.roofColour : '#727374'), walls: 'white', tiers, base: W > 6 ? 1.2 : 0.6, spread: 0.2, shachi: false, gables: [] }, tools, { cx: q.x, cz: q.z, ux: q.o.ux, uz: q.o.uz, y0: surface.heightAt(q.x, q.z) }); }
}

export function gate(tools, colours, g, grand) {
  const { batch, surface } = tools, y0 = surface.heightAt(g.x, g.z), ux = -g.dz, uz = g.dx;                    // u: across the path (along the wall)   v: along the path
  const P = (u, v, h) => [g.x + ux * u + g.dx * v, y0 + h, g.z + uz * u + g.dz * v], box = (key, u, v, h, hu, hh, hv) => batch.box(key, ...P(u, v, h), ux, uz, hu, hh, hv);
  const roofHex = colours.roofJoints ? colours.roofColour : '#727374', tile = `r|${colours.roofJoints ? 'kawara-white' : 'kawara'}|${roofHex}`, plaster = C(colours.wallColour || '#f5f3ed'), wood = C('#4a3a2c'), iron = C('#2a2a2c'), stone = `k|${colours.stoneColour || '#8f8a80'}`, ridge = C(roofHex);
  const open = Math.max(2.8, g.width + 0.8) / 2, hp = grand ? 4.4 : 3.5;
  // a little gabled roof of tiles: ridge along u, from u0 to u1, at height h, reaching `d` to either side
  const roof = (u0, u1, v, h, d, rise) => { for (const s of [-1, 1]) batch.quad(tile, P(s > 0 ? u1 : u0, v + s * d, h), P(s > 0 ? u0 : u1, v + s * d, h), P(s > 0 ? u0 : u1, v, h + rise), P(s > 0 ? u1 : u0, v, h + rise), [0, 0, (u1 - u0) / TILE, Math.hypot(d, rise) / TILE]);
    for (const e of [u0, u1]) { batch.tri(plaster, P(e, v - d, h), P(e, v + d, h), P(e, v, h + rise)); batch.tri(plaster, P(e, v + d, h), P(e, v - d, h), P(e, v, h + rise)); }
    box(ridge, (u0 + u1) / 2, v, h + rise + 0.08, (u1 - u0) / 2 + 0.1, 0.11, 0.13); for (const s of [-1, 1]) box(C('#565b60'), (u0 + u1) / 2, v + s * d, h + 0.02, (u1 - u0) / 2, 0.05, 0.06); };
  // a stretch of plastered wall on a footing of stone, under a tiled coping, with loopholes (round, three-cornered and square by turns)
  const wall = (u0, u1) => { const mid = (u0 + u1) / 2, half = Math.abs(u1 - u0) / 2; box(C('#8d897f'), mid, 0, 0.3, half, 0.3, 0.42); box(plaster, mid, 0, 1.35, half, 0.75, 0.3); roof(Math.min(u0, u1), Math.max(u0, u1), 0, 2.1, 0.6, 0.32);
    let k = 0; for (let u = Math.min(u0, u1) + 1.2; u < Math.max(u0, u1) - 0.8; u += 2.1, k++) for (const s of [-1, 1]) { const v = s * 0.31, pt = (a, b) => P(u + a, v, 1.35 + b), dark = C('#2b2b2e');
      if (k % 3 === 0) for (let j = 0; j < 8; j++) { const t0 = j / 8 * Math.PI * 2, t1 = (j + 1) / 8 * Math.PI * 2, A = pt(Math.cos(t0) * 0.14, Math.sin(t0) * 0.14), B = pt(Math.cos(t1) * 0.14, Math.sin(t1) * 0.14); batch.tri(dark, pt(0, 0), A, B); batch.tri(dark, pt(0, 0), B, A); }
      else if (k % 3 === 1) { batch.tri(dark, pt(-0.17, -0.13), pt(0.17, -0.13), pt(0, 0.17)); batch.tri(dark, pt(0.17, -0.13), pt(-0.17, -0.13), pt(0, 0.17)); }
      else box(dark, u, v, 1.35, 0.11, 0.16, 0.012); }
    surface.solids.segment(...P(u0, 0, 0).filter((_, i) => i !== 1), ...P(u1, 0, 0).filter((_, i) => i !== 1), 0.45, 2.4); };
  // the two leaves of the door, standing open, with iron bands and studs
  const doors = (vOpen, h) => { for (const e of [-1, 1]) { box(wood, e * (open - 0.09), vOpen + (open - 0.25) / 2, h / 2 + 0.05, 0.07, h / 2 - 0.1, (open - 0.25) / 2); for (const b of [0.5, h * 0.5, h - 0.5]) box(iron, e * (open - 0.17), vOpen + (open - 0.25) / 2, b, 0.02, 0.07, (open - 0.25) / 2); } };
  if (!grand) {                                                                                                   // a roofed gate of two great posts and a lintel, with two posts behind
    for (const e of [-1, 1]) { box(wood, e * (open + 0.22), 0, hp / 2, 0.22, hp / 2, 0.16); box(wood, e * (open + 0.22), 1.7, (hp - 0.9) / 2, 0.14, (hp - 0.9) / 2, 0.14); box(wood, e * (open + 0.22), 0.85, hp - 1.15, 0.09, 0.09, 0.85);
      roof(e * (open + 0.22) - 0.55, e * (open + 0.22) + 0.55, 0.95, hp - 0.85, 1.05, 0.3); box(iron, e * (open + 0.22), -0.17, 0.25, 0.23, 0.25, 0.012); }
    box(wood, 0, 0, hp - 0.25, open + 0.6, 0.2, 0.17); roof(-open - 0.95, open + 0.95, 0, hp + 0.05, 1.15, 0.62); doors(0.1, hp - 0.5);
    for (const e of [-1, 1]) { wall(e * (open + 0.45), e * (open + 6.5)); surface.solids.circle(...P(e * (open + 0.22), 0.8, 0).filter((_, i) => i !== 1), 0.5, hp); }
    return; }
  // a turret gate: a block of stone wall to either side, a turret laid across them, and the doorway beneath
  const bw = g.span ? Math.max(3, g.span / 2 - open - 0.25) : 4.2, bd = g.depth ? Math.max(2.6, g.depth / 2 - 0.4) : 3.1, bh = hp + 0.5;
  for (const e of [-1, 1]) { const c = e * (open + 0.25 + bw / 2); for (const [du, dv, len, face] of [[0, -1, bw, 'v'], [0, 1, bw, 'v'], [-1, 0, bd * 2, 'u'], [1, 0, bd * 2, 'u']]) { const lean = 0.5, n = face === 'v' ? [[c - bw / 2, dv * bd], [c + bw / 2, dv * bd]] : [[c + du * bw / 2, -bd], [c + du * bw / 2, bd]], o = face === 'v' ? [0, dv * lean] : [du * lean, 0];
      const a = P(n[0][0] + o[0], n[0][1] + o[1], 0), b = P(n[1][0] + o[0], n[1][1] + o[1], 0), c1 = P(n[1][0], n[1][1], bh), d1 = P(n[0][0], n[0][1], bh); batch.quad(stone, a, b, c1, d1, [0, 0, len / 4, bh / 4]); batch.quad(stone, b, a, d1, c1, [len / 4, 0, 0, bh / 4]); }
    surface.solids.circle(...P(c, 0, 0).filter((_, i) => i !== 1), Math.max(bw, bd) * 0.62, bh + 4); wall(e * (open + 0.25 + bw), e * (open + 0.25 + bw + 6)); }
  for (const e of [-1, 1]) { box(wood, e * (open - 0.02), -bd + 0.9, hp / 2, 0.24, hp / 2, 0.24); box(iron, e * (open - 0.02), -bd + 0.64, 0.3, 0.25, 0.3, 0.012); }
  box(wood, 0, -bd + 0.9, hp - 0.22, open + 0.3, 0.24, 0.26); for (let u = -open + 0.5; u < open; u += 0.9) box(wood, u, 0, bh - 0.12, 0.09, 0.12, bd);                                      // lintel, and the joists of the floor above
  doors(-bd + 1.1, hp - 0.5);
  keep({ ...colours, roofColour: roofHex, walls: 'white', tiers: [[(open + 0.25 + bw) * 2, bd * 2, 3.1]], base: 0, shachi: false, gables: [], passable: true }, tools, { cx: g.x, cz: g.z, ux, uz, y0: y0 + bh });
}

export function keep(m, tools, F) {
  const { batch, surface } = tools, { cx, cz, ux, uz, y0 } = F;
  const P = (u, v, h) => [cx + ux * u - uz * v, y0 + h, cz + uz * u + ux * v];
  const S = (k, a, o, h) => { const [u, v] = SIDES[k](a, o); return P(u, v, h); };
  const half = (k, w, d) => (k < 2 ? [w / 2, d / 2] : [d / 2, w / 2]);                       // [half-length along, half-distance out] of a w×d rectangle seen from side k
  const obox = (key, u, v, h, hu, hh, hv) => batch.box(key, ...P(u, v, h), ux, uz, hu, hh, hv, key.startsWith('p|') ? { uvScale: 2.4 } : undefined);
  const sbox = (key, k, a, o, h, ha, hh, ho) => { const [u, v] = SIDES[k](a, o); return k < 2 ? obox(key, u, v, h, ha, hh, ho) : obox(key, u, v, h, ho, hh, ha); };
  const white = m.wallColour || '#f5f3ed', plaster = C(white), shadeW = C('#dedbd2'), darkC = C('#26262a'), roofHex = m.roofColour || '#727374', tile = m.roofCopper ? `u|${roofHex}` : `r|${m.roofJoints === 'fine' ? 'kawara-fine' : m.roofJoints ? 'kawara-white' : 'kawara'}|${roofHex}`, ridgeC = C(roofHex), ridgeDark = C('#565b60'), stone = `k|${m.stoneColour || '#9a968c'}`, cornerStone = C('#a8a499'), wood = C('#2b2a28'), woodLine = C('#1c1b1a');

  // ---- sizes: scale the wall heights so that the building comes to its published height ----------------------------------------
  const sc = Math.max(0.45, Math.min(1, Math.min(m.tiers[0][0], m.tiers[0][1] * 1.3) / 24));                                // ornaments (end tiles, ridges, shachi) are smaller on a small keep
  const tiers = m.tiers.map(t => t.slice()), over = t => Math.max(1.5, Math.min(2.6, t[0] * 0.085)), pitch = 0.52;
  const riseOf = k => { const [w, d] = tiers[k], n = tiers[k + 1]; return ((Math.min(w - n[0], d - n[1]) / 2) + over(tiers[k])) * pitch; };
  const topD = tiers.at(-1)[1], lowRoof = m.roofRise ?? 1, topRise1 = (over(tiers.at(-1)) + topD * 0.24) * 0.6 * lowRoof, topRise2 = topD * 0.26 * 1.05 * lowRoof, ridgeH = 0.75;   // (`roofRise`: below 1 for a lower top roof, as on a long single-storey turret)
  if (m.height) { let roofs = topRise1 + topRise2 + ridgeH; for (let k = 0; k < tiers.length - 1; k++) roofs += riseOf(k) - 0.25; const walls = tiers.reduce((t, q) => t + q[2], 0), f = Math.max(0.6, (m.height - roofs) / walls); for (const t of tiers) t[2] *= f; }

  // ---- the stone base -------------------------------------------------------------------------------------------------------
  const base = m.base || 0, [w0, d0] = tiers[0], spread = base * (m.spread ?? 0.46), lean = h => spread * Math.pow(Math.max(0, 1 - h / Math.max(base, 0.01)), 2.1)   /* (never below zero: at the top course rounding could push it just under, and a negative number to that power is not a number: the top course of the stone base then had no shape) */, ledge = m.overhang ? -m.overhang : 0.9, courses = Math.max(6, Math.round(base / 1.4));
  if (base) {
    for (let k = 0; k < 4; k++) { const [A, O] = half(k, w0 + ledge * 2, d0 + ledge * 2);
      if(tools.detailed && base>=1.5 && A>1 && O>1){
        const count=laidStone(batch,stone,S,A,O,base,lean,k,Math.round(cx*3+cz*11));
        surface.stoneCount=(surface.stoneCount||0)+count;
        continue;
      }
      let run = 0; for (let j = 0; j < courses; j++) { const h0 = base * j / courses, h1 = base * (j + 1) / courses, e0 = lean(h0), e1 = lean(h1), len = Math.hypot(h1 - h0, e0 - e1);
        batch.quad(stone, S(k, A + e0, O + e0, h0), S(k, -A - e0, O + e0, h0), S(k, -A - e1, O + e1, h1), S(k, A + e1, O + e1, h1), [(A + e0) / 4, run / 4, -(A + e0) / 4, (run + len) / 4]); run += len;
        // the corner: long dressed stones, laid with their long sides to one face and the other by turns (sangi-zumi)
        const e = (e0 + e1) / 2, long = j % 2 ? 1.7 : 0.85, short = j % 2 ? 0.85 : 1.7, ch = (h1 - h0) / 2;
        if (base >= 3) sbox(`nl|#ffd2a0|0.2|${j % 2 ? '#a39f94' : '#979388'}`, k, A + e - long / 2 + 0.02, O + e - short / 2 + 0.02, h0 + ch, long / 2, ch - 0.05, short / 2); }
    }
    obox(C('#8d897f'), 0, 0, base - 0.12, w0 / 2 + ledge, 0.12, d0 / 2 + ledge);
    // Where the first storey is wider than the top of the stone base (Kumamoto), it rides out over the wall on a row of beams whose ends are
    // painted white; under them the small keep carries a row of iron spikes pointing down (shinobi-gaeshi).
    if (m.overhang) for (let k = 0; k < 4; k++) { const [A, O] = half(k, w0, d0), n = Math.max(4, Math.round(A * 2 / 0.85));
      for (let i = 0; i <= n; i++) sbox(plaster, k, -A + 0.1 + (A * 2 - 0.2) * i / n, O - m.overhang / 2 + 0.07, base - 0.13, 0.09, 0.12, m.overhang / 2 + 0.07);
      sbox(plaster, k, 0, O + 0.11, base + 0.03, A + 0.14, 0.07, 0.05); sbox(C('#3a3836'), k, 0, O - m.overhang / 2, base - 0.27, A, 0.02, m.overhang / 2);
      if (m.spikes) for (let a = -A + 0.2; a <= A - 0.2; a += 0.3) sbox(C('#2a2a2c'), k, a, O - 0.08, base - 0.52, 0.014, 0.26, 0.014); }
  }
  if (!m.passable) surface.solids.segment(...P(-w0 / 2, 0, 0).filter((_, i) => i !== 1), ...P(w0 / 2, 0, 0).filter((_, i) => i !== 1), d0 / 2 + spread + (base ? 1.2 : 0.3));

  // The round tiles (marugawara) that run up a roof in rows, as shapes and not only as a picture: a raised strip from `p0` to `p1`.
  const mixHex = (h, t) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - Math.abs(t)) + (t > 0 ? 255 : 0) * Math.abs(t)))).toString(16).padStart(2, '0')).join('');
  const ribTop = C(mixHex(roofHex, 0.1)), ribSide = C(m.roofJoints ? '#e6e4dc' : mixHex(roofHex, -0.25)), RIB = 0.46, RW = 0.085, RH = 0.085;
  const rib = (a0, a1, b0, b1) => { batch.quad(ribTop, a1, a0, b0, b1); const dn = p => [p[0], p[1] - RH, p[2]]; batch.quad(ribSide, a0, dn(a0), dn(b0), b0); batch.quad(ribSide, dn(a1), a1, b1, dn(b1)); };

  // ---- parts ----------------------------------------------------------------------------------------------------------------
  // A lattice window on side k: a dark opening set into the wall, a frame, and upright bars.
  const lattice = (k, a, o, h, ww, wh, frame = plaster, bars = plaster) => {
    sbox(darkC, k, a, o + 0.03, h, ww / 2, wh / 2, 0.05);
    sbox(frame, k, a, o + 0.07, h + wh / 2 + 0.06, ww / 2 + 0.1, 0.06, 0.07); sbox(frame, k, a, o + 0.07, h - wh / 2 - 0.06, ww / 2 + 0.1, 0.06, 0.07);
    for (const s of [-1, 1]) sbox(frame, k, a + s * (ww / 2 + 0.05), o + 0.07, h, 0.05, wh / 2, 0.07);
    if(tools.detailed){
      sbox(frame,k,a,o+.126,h-wh/2-.022,ww/2+.125,.034,.085);
      sbox(darkC,k,a,o+.092,h+wh/2-.021,ww/2,.016,.028);
    }
    const n = Math.max(3, Math.round(ww / 0.26)); for (let i = 1; i < n; i++) sbox(bars, k, a - ww / 2 + ww * i / n, o + 0.085, h, 0.04, wh / 2, 0.035);
  };
  // A flat shape on side k: a fan of triangles round (a, h), through the points [across, up]; drawn to be seen from either side.
  const shape = (key, k, a, o, h, pts, sx = 1, sy = 1) => { for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], c = S(k, a, o, h), A = S(k, a + p[0] * sx, o, h + p[1] * sy), B = S(k, a + q[0] * sx, o, h + q[1] * sy); batch.tri(key, c, A, B); batch.tri(key, c, B, A); } };
  // A bell-shaped window (katomado): a black-lacquered frame with a flame-shaped head, and no lattice.
  const BELL = [[-1.08, -0.5], [-0.94, 0.06], [-0.74, 0.3], [-0.38, 0.42], [0, 0.56], [0.38, 0.42], [0.74, 0.3], [0.94, 0.06], [1.08, -0.5]];
  const katomado = (k, a, o, h, ww, wh) => { shape(C('#2a2826'), k, a, o + 0.05, h, BELL, ww / 2 * 1.22, wh * 1.1); shape(C('#4a4f55'), k, a, o + 0.08, h - wh * 0.03, BELL, ww / 2 * 0.86, wh * 0.9); sbox(C('#2a2826'), k, a, o + 0.07, h - wh * 0.56, ww * 0.7, 0.07, 0.06); };
  // The walls of one storey, with its windows.
  const storey = (y, w, d, h, index, last) => {
    if (last && m.topWalls === 'black-gold') {                                                                  // black lacquer with gilt fittings (Osaka)
      const gold = C(m.trimColour || '#d9b23c'); obox(wood, 0, 0, y + h / 2, w / 2, h / 2, d / 2); obox(gold, 0, 0, y + h - 0.2, w / 2 + 0.06, 0.2, d / 2 + 0.06); obox(gold, 0, 0, y + h * 0.3, w / 2 + 0.05, 0.07, d / 2 + 0.05);
      for (let k = 0; k < 4; k++) { const [A, O] = half(k, w, d), n = Math.max(2, Math.floor(A * 2 / 2.6)); for (let i = 0; i < n; i++) { const a = -A + A * 2 * (i + 0.5) / n; lattice(k, a, O, y + h * 0.62, 1.3, h * 0.42, gold, gold); sbox(gold, k, a, O + 0.04, y + h * 0.15, 0.5, 0.2, 0.03); } }
    } else {
    obox(`p|${white}`, 0, 0, y + h / 2, w / 2, h / 2, d / 2);                                               // plaster, with its mottling and rain marks
    for (let k = 0; k < 4; k++) { const [A, O] = half(k, w, d), top = y + h - 0.34, drop = Math.min(1.5, h * 0.42);       // the grey that gathers under the eaves
      batch.quad('d|eave', S(k, -A, O + 0.02, top - drop), S(k, A, O + 0.02, top - drop), S(k, A, O + 0.02, top), S(k, -A, O + 0.02, top), [0, 1, A * 2 / 3.1, 0]); }
    obox(shadeW, 0, 0, y + h - 0.16, w / 2 + 0.05, 0.16, d / 2 + 0.05);                                      // the plastered beam course under the eave
    const black = m.walls === 'black';
    // (`pent: true`: a narrow tiled eave round the middle of every storey but the top, between its two rows of windows. Kumamoto's great keep has
    // them, which is why its three roofs read as five.)
    if (m.pent && !last) skirtRoof(y + h * 0.39, w + 2.7, d + 2.7, w + 0.25, d + 0.25, 0.66, w, d);
    if (black) { const bh = h * (m.boards ?? 0.62); obox(wood, 0, 0, y + bh / 2, w / 2 + 0.08, bh / 2, d / 2 + 0.08);          // weatherboards, black with lacquer, with a batten at every board
      for (let q = 0.4; q < bh; q += 0.42) obox(woodLine, 0, 0, y + q, w / 2 + 0.11, 0.03, d / 2 + 0.11); }
    for (let k = 0; k < 4; k++) { const [A, O] = half(k, w, d), ww = last ? 1.5 : 1.15, wh = last ? Math.min(1.7, h * 0.42) : Math.min(1.35, h * 0.3), n = Math.max(2, Math.floor((A * 2 - 2.4) / (last ? 2.1 : 2.7)));
      const o = O + (black ? 0.08 : 0), frame = black ? C('#74695c') : plaster, bars = black ? C('#74695c') : plaster, hy = y + (black ? h * 0.36 : h * 0.5);
      // (a tier that holds two floors inside shows two rows of windows: `windowRows: 2`)
      if (!last && m.windowRows === 2 && black) { for (const [fy, fh] of [[0.2, 0.17], [0.56, 0.15]]) for (let i = 0; i < n; i++) lattice(k, -A + 1.2 + (A * 2 - 2.4) * (i + 0.5) / n, o, y + h * fy, ww * 0.85, Math.min(1.25, h * fh), frame, bars); }
      else for (let i = 0; i < n; i++) (last && m.katomado ? katomado(k, -A + 1.2 + (A * 2 - 2.4) * (i + 0.5) / n, o, hy, ww * 0.62, wh * 0.8) : lattice(k, -A + 1.2 + (A * 2 - 2.4) * (i + 0.5) / n, o, hy, ww, wh, frame, bars));
      if (index === 0 && !black) for (const s of [-1, 1]) { sbox(plaster, k, s * (A - 1.1), O + 0.3, y + 0.9, 1.0, 0.9, 0.32); sbox(shadeW, k, s * (A - 1.1), O + 0.34, y + 0.08, 1.02, 0.08, 0.36); }   // stone-drop bays (ishi-otoshi) at the corners of the first storey
    } }
    if (last && m.balcony) {                                                                                    // a balcony round the top storey (mawari-en) with a railing
      const rail = C(m.railColour || (m.topWalls === 'black-gold' ? '#2b2a28' : '#3a2f28')), bw = w + 1.9, bd = d + 1.9, by = y + h * 0.16;
      obox(rail, 0, 0, by - 0.08, bw / 2, 0.08, bd / 2);
      for (let k = 0; k < 4; k++) { const [A, O] = half(k, bw, bd); sbox(rail, k, 0, O - 0.06, by + 0.95, A, 0.05, 0.05); sbox(rail, k, 0, O - 0.06, by + 0.55, A, 0.035, 0.035);
        const n = Math.max(3, Math.round(A * 2 / 1.5)); for (let i = 0; i <= n; i++) sbox(rail, k, -A + 0.06 + (A * 2 - 0.12) * i / n, O - 0.06, by + 0.5, 0.05, 0.5, 0.05); }
    }
  };
  // A roof round a storey: from the eave rectangle (wE×dE at height y) up and in to the rectangle wI×dI. Returns what gables need to sit on it.
  const skirtRoof = (y, wE, dE, wI, dI, rise, wallW, wallD) => {
    const lift = Math.min(1.25, wE * 0.05), M = 5, curve = t => Math.pow(t, 1.32);
    const info = { y, rise, heightAt: (k, a, t) => { const [A] = half(k, lerp(wE, wI, t), lerp(dE, dI, t)), cl = Math.min(4.6, A * 0.6), c = Math.max(0, 1 - (A - Math.abs(a)) / cl); return y + rise * curve(t) + lift * c * c * Math.pow(1 - t, 1.5); }, half: (k, t) => half(k, lerp(wE, wI, t), lerp(dE, dI, t)) };
    for (let k = 0; k < 4; k++) {
      const row = t => { const [A, O] = info.half(k, t), cl = Math.min(4.6, A * 0.6), as = []; for (const q of [0, 0.25, 0.55, 1]) as.push(-A + cl * q); for (const q of [-0.5, 0, 0.5]) as.push((A - cl) * q); for (const q of [1, 0.55, 0.25, 0]) as.push(A - cl * q); return as.map(a => ({ a, o: O, h: info.heightAt(k, a, t), p: null })).map(q => (q.p = S(k, q.a, q.o, q.h), q)); };
      const [, O0] = info.half(k, 0), [, O1] = info.half(k, 1), slope = Math.hypot(rise, O0 - O1); let prev = row(0);
      // the eave: a thick plastered edge, a line of tile ends on top of it, and the plastered soffit running back to the wall
      const [wA, wO] = half(k, wallW, wallD);
      for (let i = 0; i + 1 < prev.length; i++) { const p = prev[i], q = prev[i + 1], down = (r, dy, out = 0) => S(k, r.a, r.o + out, r.h + dy);
        batch.quad(plaster, down(q, -0.02), down(p, -0.02), down(p, -0.36), down(q, -0.36));
        batch.quad(ridgeDark, down(q, 0.1, 0.05), down(p, 0.1, 0.05), down(p, -0.04, 0.05), down(q, -0.04, 0.05));
        const A0 = info.half(k, 0)[0], back = r => S(k, r.a * wA / A0, wO, y - 0.5);
        batch.quad(shadeW, down(p, -0.36), down(q, -0.36), back(q), back(p)); }
      for (let j = 1; j <= M; j++) { const cur = row(j / M);
        for (let i = 0; i + 1 < cur.length; i++) batch.quad(tile, prev[i + 1].p, prev[i].p, cur[i].p, cur[i + 1].p, [prev[i + 1].a / TILE, slope * (j - 1) / M / TILE, prev[i].a / TILE, slope * j / M / TILE]);
        prev = cur; }
      // rows of round tiles up the slope, each ending in a round end tile at the eave
      const A0r = info.half(k, 0)[0], at = (a, t, lift) => S(k, a, info.half(k, t)[1], info.heightAt(k, a, t) + lift);
      for (let a = -A0r + 0.35; a <= A0r - 0.35; a += RIB) { for (let j = 0; j < M; j++) { const t0 = j / M, t1 = (j + 1) / M; if (Math.abs(a) > info.half(k, t1)[0] - 0.2) break;
          rib(at(a - RW, t0, RH), at(a + RW, t0, RH), at(a - RW, t1, RH), at(a + RW, t1, RH)); }
        sbox(ridgeDark, k, a, info.half(k, 0)[1] + 0.07, info.heightAt(k, a, 0) + 0.03, 0.095, 0.095, 0.03); }
    }
    for (const [su, sv] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {                                             // a tiled ridge down each corner, ending in an upturned end tile
      const pt = t => { const w = lerp(wE, wI, t) / 2, d = lerp(dE, dI, t) / 2; return P(su * w, sv * d, info.heightAt(0, w, t) + 0.16); };
      for (let j = 0; j < M; j++) beam(batch, ridgeC, pt(j / M), pt((j + 1) / M), 0.36 * sc);
      const e = pt(0); batch.box(ridgeDark, e[0], e[1] + 0.22 * sc, e[2], ux, uz, 0.3 * sc, 0.28 * sc, 0.3 * sc);
    }
    return info;
  };
  // A pendant under the peak of a gable (gegyo) and the little lattice window in the gable wall.
  const gableFace = (k, a, o, hBase, hApex, width) => {
    const g = Math.max(0.55, Math.min(1.25, width / 6.5));                                                     // the pendant: a turnip-shaped board with fins and a six-leaved boss
    shape(shadeW, k, a, o + 0.13, hApex - 0.62 * g, [[0, -0.62], [0.3, -0.36], [0.42, -0.05], [0.3, 0.22], [0.16, 0.34], [-0.16, 0.34], [-0.3, 0.22], [-0.42, -0.05], [-0.3, -0.36]], g, g);
    for (const e of [-1, 1]) shape(shadeW, k, a + e * 0.5 * g, o + 0.12, hApex - 0.42 * g, [[-0.2, -0.16], [0.2, -0.06], [0.24, 0.12], [-0.2, 0.16]], e * g, g);
    shape(ridgeDark, k, a, o + 0.17, hApex - 0.5 * g, [0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * Math.PI / 3) * 0.13, Math.sin(i * Math.PI / 3) * 0.13]), g, g);
    if (hApex - hBase > 2.2) lattice(k, a, o - 0.28, hBase + (hApex - hBase) * 0.3, Math.min(1.6, width * 0.2), Math.min(0.9, (hApex - hBase) * 0.22));
  };
  // A triangular gable standing on a roof (chidori-hafu; the large ones are irimoya-hafu): its own little tiled roof, sagging like the big ones,
  // plastered barge boards, a plastered gable wall, and a ridge running back into the storey above.
  const dormer = (k, roof, a0, width) => {
    const [, O0] = roof.half(k, 0), [, O1] = roof.half(k, 1), oF = O0 - 0.75, tF = (O0 - oF) / (O0 - O1), hF = roof.heightAt(k, a0, tF) - 0.1, hA = hF + width * 0.43, oB = O1 - 0.05, N = 5, sag = m.straightGables ? 0 : width * 0.045;   // (`straightGables`: no sag in the gables, as on the Uto turret)
    const edge = (s, q, o) => S(k, a0 + s * width / 2 * (1 - q), o, lerp(hF, hA, q) - sag * Math.sin(Math.PI * q));
    const slope = Math.hypot(width / 2, hA - hF);
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const q0 = i / N, q1 = (i + 1) / N;
      batch.quad(tile, edge(s, q0, oF + 0.3), edge(s, q1, oF + 0.3), edge(s, q1, oB), edge(s, q0, oB), [0, slope * q0 / TILE, (oF - oB) / TILE, slope * q1 / TILE]);
      const lower = q => { const p = edge(s, q, oF); return [p[0], p[1] - 0.26, p[2]]; };
      beam(batch, plaster, lower(q0), lower(q1), 0.34);                                                          // barge board
      const wallTop = q => { const p = edge(s, q, oF - 0.3); return [p[0], p[1] - 0.2, p[2]]; };
      const f0 = S(k, a0 + s * width / 2 * (1 - q0), oF - 0.3, hF - 0.4), f1 = S(k, a0 + s * width / 2 * (1 - q1), oF - 0.3, hF - 0.4);
      batch.quad(plaster, wallTop(q0), wallTop(q1), f1, f0); }
    for (const s of [-1, 1]) for (let o = oB + 0.25; o < oF + 0.25; o += RIB) for (let i = 0; i < N; i++) { const up = (do_, q) => { const p = edge(s, q, o + do_); return [p[0], p[1] + RH, p[2]]; }, q0 = i / N, q1 = (i + 1) / N;
      rib(up(-RW, q0), up(RW, q0), up(-RW, q1), up(RW, q1)); rib(up(RW, q0), up(-RW, q0), up(RW, q1), up(-RW, q1)); }
    beam(batch, ridgeC, S(k, a0, oF + 0.35, hA + 0.14), S(k, a0, oB, hA + 0.14), 0.4 * sc);
    { const e = S(k, a0, oF + 0.4, hA + 0.3 * sc); batch.box(ridgeDark, e[0], e[1], e[2], ux, uz, 0.26 * sc, 0.3 * sc, 0.26 * sc); }
    gableFace(k, a0, oF - 0.3, hF, hA, width);
  };
  // A cusped gable in the eave (kara-hafu): the eave rises in a bell curve, hollow at the shoulders and round at the crown.
  const cusp = (k, roof, a0, width) => {
    const [, O0] = roof.half(k, 0), [, O1] = roof.half(k, 1), N = 14, hgt = width * 0.26, depth = Math.min(3.2, (O0 - O1) * 0.85), tB = depth / (O0 - O1);
    const bell = x => hgt * (Math.cos(Math.PI * x) + 1) / 2, front = x => S(k, a0 + x * width / 2, O0 + 0.22, roof.heightAt(k, a0 + x * width / 2, 0) + bell(x) + 0.05), back = x => S(k, a0 + x * width / 2, O0 - depth, roof.heightAt(k, a0 + x * width / 2, tB) + bell(x) * 0.12 + 0.03);
    for (let i = 0; i < N; i++) { const x0 = -1 + 2 * i / N, x1 = -1 + 2 * (i + 1) / N, f0 = front(x0), f1 = front(x1), dn = (p, dy, out = 0) => { const q = S(k, 0, out, 0), z = S(k, 0, 0, 0); return [p[0] + q[0] - z[0], p[1] + dy, p[2] + q[2] - z[2]]; };
      batch.quad(tile, f1, f0, back(x0), back(x1), [x1 * width / 2 / TILE, 0, x0 * width / 2 / TILE, depth / TILE]);
      batch.quad(ridgeDark, f1, f0, dn(f0, -0.14), dn(f1, -0.14));                                                // tile ends
      batch.quad(plaster, dn(f1, -0.14), dn(f0, -0.14), dn(f0, -0.5), dn(f1, -0.5));                              // the curved barge board
      const e0 = S(k, a0 + x0 * width / 2, O0 - 0.1, roof.heightAt(k, a0 + x0 * width / 2, 0) - 0.3), e1 = S(k, a0 + x1 * width / 2, O0 - 0.1, roof.heightAt(k, a0 + x1 * width / 2, 0) - 0.3);
      batch.quad(plaster, dn(f1, -0.5, -0.32), dn(f0, -0.5, -0.32), e0, e1); }                                     // the wall inside the curve
    const top = roof.heightAt(k, a0, 0) + hgt; sbox(shadeW, k, a0, O0 + 0.05, top - 0.95, 0.34, 0.36, 0.06); sbox(ridgeDark, k, a0, O0 + 0.1, top - 0.85, 0.13, 0.13, 0.05);
  };

  // ---- put it together ------------------------------------------------------------------------------------------------------
  const gables = Array.isArray(m.gables) ? m.gables : m.gables ? tiers.slice(0, -1).flatMap((t, r) => r % 2 ? [[r, 'long', 'chidori', t[0] * 0.3, [0]], [r, 'short', 'kara', t[1] * 0.3, [0]]] : [[r, 'short', 'chidori', t[1] * 0.42, [0]], [r, 'long', 'kara', t[0] * 0.24, [0]]]).filter(g => g[0] > 0 || tiers.length < 4) : [];
  let y = base;
  tiers.forEach(([w, d, h], k) => { const last = k === tiers.length - 1, ov = over(tiers[k]);
    storey(y, w, d, h, k, last); y += h;
    if (!last) { const next = tiers[k + 1], rise = riseOf(k), roof = skirtRoof(y, w + ov * 2, d + ov * 2, next[0] + 0.2, next[1] + 0.2, rise, w, d);
      for (const [r, where, type, width, offsets] of gables) if (r === k) for (const side of where === 'long' ? [0, 1] : [2, 3]) for (const off of offsets || [0]) (type === 'kara' ? cusp : dormer)(side, roof, off, width);
      y += rise - 0.25; return; }
    // the top roof: hipped below, gabled above (irimoya), ridge along the long side
    const wI = w * 0.8, dI = d * 0.52, topRoof = skirtRoof(y, w + ov * 2, d + ov * 2, wI, dI, topRise1, w, d);
    // a cusped gable in the eave of the top roof, over a bay window that stands out from the wall under it (Kumamoto's great keep, north and south)
    for (const [r, where, type, width, offsets] of gables) if (r === k && type === 'kara') for (const side of where === 'long' ? [0, 1] : [2, 3]) for (const off of offsets || [0]) { cusp(side, topRoof, off, width);
      const [, O] = half(side, w, d), bw = width * 0.34; sbox(C('#3a2f28'), side, off, O + 0.32, y - h * 0.62, bw, h * 0.24, 0.32); sbox(plaster, side, off, O + 0.32, y - h * 0.2, bw, h * 0.18, 0.32); sbox(C('#3a3836'), side, off, O + 0.34, y - h * 0.87, bw + 0.08, 0.05, 0.36);
      lattice(side, off, O + 0.66, y - h * 0.55, bw * 1.5, Math.min(1.5, h * 0.36), C('#74695c'), C('#74695c')); }
    const yb = y + topRise1, N = 5, sag = dI * 0.05, gx = wI / 2 + 0.45, pt = (u, sv, q) => P(u, sv * dI / 2 * (1 - q), yb + topRise2 * q - sag * Math.sin(Math.PI * q)), slope = Math.hypot(dI / 2, topRise2);
    for (const sv of [-1, 1]) for (let i = 0; i < N; i++) { const q0 = i / N, q1 = (i + 1) / N;
      batch.quad(tile, pt(-gx, sv, q0), pt(gx, sv, q0), pt(gx, sv, q1), pt(-gx, sv, q1), [-gx / TILE, slope * q0 / TILE, gx / TILE, slope * q1 / TILE]);
      for (const su of [-1, 1]) { const b0 = pt(su * (gx - 0.05), sv, q0), b1 = pt(su * (gx - 0.05), sv, q1); beam(batch, plaster, [b0[0], b0[1] - 0.26, b0[2]], [b1[0], b1[1] - 0.26, b1[2]], 0.34);     // barge boards of the two gable ends
        const g0 = pt(su * (wI / 2 - 0.1), sv, q0), g1 = pt(su * (wI / 2 - 0.1), sv, q1), f0 = P(su * (wI / 2 - 0.1), sv * dI / 2 * (1 - q0), yb - 0.3), f1 = P(su * (wI / 2 - 0.1), sv * dI / 2 * (1 - q1), yb - 0.3);
        batch.quad(plaster, [g0[0], g0[1] - 0.2, g0[2]], [g1[0], g1[1] - 0.2, g1[2]], f1, f0); } }
    for (const sv of [-1, 1]) for (let u = -gx + 0.3; u <= gx - 0.3; u += RIB) for (let i = 0; i < N; i++) { const up = (du, q) => { const p = pt(u + du, sv, q); return [p[0], p[1] + RH, p[2]]; }, q0 = i / N, q1 = (i + 1) / N; sv > 0 ? rib(up(RW, q0), up(-RW, q0), up(RW, q1), up(-RW, q1)) : rib(up(-RW, q0), up(RW, q0), up(-RW, q1), up(RW, q1)); }
    for (const side of [2, 3]) gableFace(side, 0, wI / 2 - 0.1, yb, yb + topRise2, dI);
    const yr = yb + topRise2 - 0.72 * (1 - sc); obox(ridgeDark, 0, 0, yr + 0.72 - 0.52 * sc, gx + 0.15, 0.24 * sc, 0.3 * sc); obox(ridgeC, 0, 0, yr + 0.72 - 0.2 * sc, gx + 0.1, 0.12 * sc, 0.22 * sc); obox(ridgeDark, 0, 0, yr + 0.72 - 0.04 * sc, gx + 0.05, 0.06 * sc, 0.14 * sc);    // the great ridge: stacked courses of tile
    for (const su of [-1, 1]) { obox(ridgeDark, su * (gx + 0.2), 0, yr + 0.72 - 0.47 * sc, 0.14 * sc, 0.5 * sc, 0.42 * sc);                                                              // end tile (onigawara)
      if (m.shachi !== false) { const col = C(typeof m.shachi === 'string' ? m.shachi : '#7b8085'), u0 = su * (gx - 0.75 * sc), Y = q => yr + 0.72 + (q - 0.72) * sc, B = (du, q, a, b, c) => obox(col, u0 + su * du * sc, 0, Y(q), a * sc, b * sc, c * sc);                                    // shachi: head down on the ridge, body arching, tail in the air
        B(-0.25, 0.98, 0.4, 0.26, 0.24); B(0, 1.3, 0.3, 0.3, 0.22); B(0.22, 1.75, 0.22, 0.3, 0.19); B(0.34, 2.2, 0.15, 0.26, 0.16);
        B(0.3, 2.55, 0.1, 0.16, 0.42); B(-0.1, 1.45, 0.08, 0.14, 0.4); }                                    // tail fin and side fins
    }
  });
}
