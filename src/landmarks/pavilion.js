import {lineWalks} from './torii-rows.js';
import {gatePlans} from './gate-plans.js';
import { pointInPolygon } from '../geo.js';
// kind 'tiered-pavilion': a storeyed pavilion of a temple or villa (the Golden Pavilion, the Silver Pavilion): two storeys of one plan under a
// skirt of roof, a smaller top storey under a pyramid roof, verandas with railings, and a finial. It stands on the map's building at that
// place when there is one (its position and the way it faces), else at the entry's latitude and longitude, facing `facing` (degrees from north).
//
//   height      metres from the floor to the ridge of the top roof (the storeys are scaled to it)
//   width, depth   plan of the lower two storeys (metres)        top     side of the square top storey
//   walls       colour of each storey's walls, bottom to top      gilt    true where a storey is gilded (posts, railings and eaves follow)
//   roof        colour of the shingles                            finial  'phoenix' | 'jewel'
//   deck        { side: 'west' | 'east', width, reach }: a small roofed deck standing out from that side (a fishing pavilion over the pond)
import { registerBuilder, placeOf } from '../landmarks.js';

const C = hex => 'c|' + hex, Wd = hex => 'w|' + hex; const Vm = hex => 'v|' + hex;
// A round column (or post) standing from y0 to y1.
function column(batch, key, x, z, y0, y1, r, n = 12) {
  if (batch.architecturalDetail && r >= .1) n+=4;
  for (let k = 0; k < n; k++) { const a0 = k * 2 * Math.PI / n, a1 = (k + 1) * 2 * Math.PI / n;
    batch.quad(key, [x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r], [x + Math.cos(a1) * r, y1, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y1, z + Math.sin(a0) * r], [k * r, y0 / 2, (k + 1) * r, y1 / 2]); }
}
// A flat shape with thickness: an outline of [along, up] points standing at O, `along` running the way (ax, az), its faces t apart.
function plate(batch, key, O, ax, az, pts, t) {
  const nx = -az, nz = ax, at = (q, o) => [O[0] + ax * q[0] + nx * o, O[1] + q[1], O[2] + az * q[0] + nz * o], c = [pts.reduce((v, q) => v + q[0], 0) / pts.length, pts.reduce((v, q) => v + q[1], 0) / pts.length];
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length];
    for (const o of [t / 2, -t / 2]) { batch.tri(key, at(c, o), at(a, o), at(b, o)); }
    batch.quad(key, at(a, t / 2), at(b, t / 2), at(b, -t / 2), at(a, -t / 2)); }
}
// The ogre tile that closes the end of a ridge: an arched plaque of fired clay with a boss in the middle and two horns, facing outward (dx, dz).
function ogreTile(batch, O, dx, dz, sz, key = 'c|#3a3d40') {
  const L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, ax = -fz, az = fx, k = sz / 2;
  plate(batch, key, O, ax, az, [[-1, 0], [1, 0], [1.08, 0.5], [0.8, 1.0], [0.34, 1.3], [0, 1.42], [-0.34, 1.3], [-0.8, 1.0], [-1.08, 0.5]].map(([a, b]) => [a * k, b * k]), sz * 0.16);
  batch.box('c|#2e3033', O[0] + fx * sz * 0.1, O[1] + k * 0.62, O[2] + fz * sz * 0.1, ax, az, k * 0.42, k * 0.3, sz * 0.05);
  for (const sd of [-1, 1]) bar(batch, key, [O[0] + ax * sd * k * 0.5, O[1] + k * 1.05, O[2] + az * sd * k * 0.5], [O[0] + ax * sd * k * 0.95, O[1] + k * 1.75, O[2] + az * sd * k * 0.95], sz * 0.045);
}
// A stone lantern, as stands in pairs along the way to a hall: a stepped base, a round post, a platform, the fire box with its openings, a
// spreading roof of stone and a jewel on top.
export function stoneLantern(batch, x, y, z, ax, az, h = 2.3) {
  const k = h / 2.3, st = 'g|#a9a59a', dk = 'c|#3a3835';
  batch.box(st, x, y + 0.1 * k, z, ax, az, 0.48 * k, 0.1 * k, 0.48 * k); batch.box(st, x, y + 0.27 * k, z, ax, az, 0.36 * k, 0.08 * k, 0.36 * k);
  lathe(batch, st, x, z, [[0.2 * k, y + 0.35 * k], [0.15 * k, y + 0.5 * k], [0.15 * k, y + 1.15 * k], [0.2 * k, y + 1.25 * k]], 8);
  batch.box(st, x, y + 1.31 * k, z, ax, az, 0.38 * k, 0.06 * k, 0.38 * k); batch.box(st, x, y + 1.58 * k, z, ax, az, 0.26 * k, 0.21 * k, 0.26 * k);
  batch.box(dk, x, y + 1.58 * k, z, ax, az, 0.27 * k, 0.12 * k, 0.12 * k); batch.box(dk, x, y + 1.58 * k, z, ax, az, 0.12 * k, 0.12 * k, 0.27 * k);
  lathe(batch, st, x, z, [[0.56 * k, y + 1.8 * k], [0.5 * k, y + 1.86 * k], [0.2 * k, y + 2.04 * k], [0.08 * k, y + 2.1 * k]], 6); lathe(batch, st, x, z, [[0, y + 2.08 * k], [0.1 * k, y + 2.16 * k], [0.06 * k, y + 2.26 * k], [0, y + 2.3 * k]], 6);
}
// A turned shape: a profile of [radius, height] points swept round an upright axis.
function lathe(batch, key, x, z, profile, n = 14) {
  if (batch.architecturalDetail) n+=6;
  for (let k = 0; k < n; k++) { const a0 = k * 2 * Math.PI / n, a1 = (k + 1) * 2 * Math.PI / n, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    for (let i = 0; i < profile.length - 1; i++) { const [r0, y0] = profile[i], [r1, y1] = profile[i + 1]; batch.quad(key, [x + c0 * r0, y0, z + s0 * r0], [x + c1 * r0, y0, z + s1 * r0], [x + c1 * r1, y1, z + s1 * r1], [x + c0 * r1, y1, z + s0 * r1], [k / 2, i / 2, (k + 1) / 2, (i + 1) / 2]); } }
}
// A great paper lantern hanging from `top`: a swelling body of paper on bamboo rings between two black hoops with gilt bands, its lettering
// written down the front (the side that faces (nx, nz)) and down the back, and a carved board with a dragon under it.
export function greatLantern(batch, o) {
  const { x, z, nx, nz, top } = o, ux = -nz, uz = nx, lh = o.height || 3.9, lw = (o.width || 3.3) / 2, ring = lh * 0.075, hb = lh - 2 * ring - 0.12, yb = top - ring - hb, N = 28, rows = 10;
  const paper = `lt|${o.text || ''}|${o.back || ''}|${o.colour || '#c2311f'}`, black = C('#1b1715'), gold = 'au|#d8a82c';
  const at = (th, rad, y) => [x + (ux * Math.cos(th) + nx * Math.sin(th)) * rad, y, z + (uz * Math.cos(th) + nz * Math.sin(th)) * rad];
  const body = t => lw * (0.7 + 0.3 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.7));
  for (let k = 0; k < N; k++) { const t0 = -Math.PI + k * 2 * Math.PI / N, t1 = t0 + 2 * Math.PI / N, u0 = ((k + N / 2) % N) / N, u1 = u0 + 1 / N;
    for (let j = 0; j < rows; j++) { const a = j / rows, b = (j + 1) / rows; batch.quad(paper, at(t0, body(a), yb + hb * a), at(t1, body(a), yb + hb * a), at(t1, body(b), yb + hb * b), at(t0, body(b), yb + hb * b), [u0, a, u1, b]); }
    for (const [y0, hgt, rad] of [[yb + hb, ring, body(1) * 1.03], [yb - ring, ring, body(0) * 1.03]]) { batch.quad(black, at(t0, rad, y0), at(t1, rad, y0), at(t1, rad, y0 + hgt), at(t0, rad, y0 + hgt)); batch.quad(gold, at(t0, rad * 1.012, y0 + hgt * 0.38), at(t1, rad * 1.012, y0 + hgt * 0.38), at(t1, rad * 1.012, y0 + hgt * 0.62), at(t0, rad * 1.012, y0 + hgt * 0.62)); }
    batch.tri(black, at(0, 0, yb + hb + ring), at(t0, body(1) * 1.03, yb + hb + ring), at(t1, body(1) * 1.03, yb + hb + ring));
    const rb = body(0) * 1.0, uvd = th => [0.5 + 0.5 * Math.cos(th), 0.5 + 0.5 * Math.sin(th)];
    batch.tri('dr|', at(0, 0, yb - ring - 0.02), at(t0, rb, yb - ring - 0.02), at(t1, rb, yb - ring - 0.02), [0.5, 0.5], uvd(t0), uvd(t1)); }
  batch.box(black, x, top + 0.2, z, ux, uz, 0.09, 0.22, 0.09);
}
// A hanging lantern of bronze: six-sided, under a spreading roof with a jewel on top.
export function bronzeLantern(batch, o) {
  const { x, z, top } = o, h = o.height || 2.75, r = h * 0.2, key = 'u|#4d5b52', dark = C('#1c211e'), at = (k, rad, y) => [x + Math.cos(k * Math.PI / 3) * rad, y, z + Math.sin(k * Math.PI / 3) * rad];
  const yr = top - h * 0.12, ye = top - h * 0.3, yf = top - h * 0.82, yq = top - h;
  for (let k = 0; k < 6; k++) { batch.tri(key, [x, yr, z], at(k, r * 1.9, ye), at(k + 1, r * 1.9, ye)); batch.tri(key, [x, ye + 0.02, z], at(k + 1, r * 1.9, ye), at(k, r * 1.9, ye));
    batch.quad(key, at(k, r, yf), at(k + 1, r, yf), at(k + 1, r, ye), at(k, r, ye), [0, 0, 1, 2]); batch.quad(dark, at(k, r * 1.01, yf + h * 0.12), at(k + 1, r * 1.01, yf + h * 0.12), at(k + 1, r * 1.01, ye - h * 0.1), at(k, r * 1.01, ye - h * 0.1));
    for (const e of [0, 1]) { const a = at(k + e, r * 1.03, yf), b = at(k + e, r * 1.03, ye); bar(batch, key, a, b, 0.035); }
    batch.quad(key, at(k, r * 1.25, yf), at(k + 1, r * 1.25, yf), at(k + 1, r, yf), at(k, r, yf)); batch.quad(key, at(k, r * 0.7, yq), at(k + 1, r * 0.7, yq), at(k + 1, r * 1.25, yf), at(k, r * 1.25, yf)); batch.tri(key, [x, yq, z], at(k, r * 0.7, yq), at(k + 1, r * 0.7, yq)); }
  batch.box(key, x, top - h * 0.06, z, 1, 0, r * 0.3, h * 0.06, r * 0.3); batch.box(dark, x, top + 0.25, z, 1, 0, 0.04, 0.25, 0.04);
}
// A cusped gable (karahafu) set in the front eaves: a roof whose line swells up in the middle and runs out flat at either end, a deep
// bargeboard following it, and the panel under it.
function cuspedGable(batch, P, o) {
  const { hw, vFront, vBack, yBase, rise, roofKey, wood, trim, panel } = o, S = 22, y = x => yBase + rise * Math.pow(Math.max(0, Math.cos(Math.PI * x / 2)), 1.5), q2 = (key, a, b, c, d, uv) => batch.quad(key, a, b, c, d, uv);
  for (let i = 0; i < S; i++) { const x0 = -1 + 2 * i / S, x1 = x0 + 2 / S, u0 = x0 * hw, u1 = x1 * hw, y0 = y(x0), y1 = y(x1);
    q2(roofKey, P(u0, vFront, y0 + 0.12), P(u1, vFront, y1 + 0.12), P(u1, vBack, y1 + 0.12), P(u0, vBack, y0 + 0.12), [u0, 0, u1, (vFront - vBack) / 2]);
    q2(wood, P(u0, vFront, y0 - 0.2), P(u1, vFront, y1 - 0.2), P(u1, vBack, y1 - 0.2), P(u0, vBack, y0 - 0.2));
    q2(wood, P(u0, vFront + 0.06, y0 + 0.16), P(u1, vFront + 0.06, y1 + 0.16), P(u1, vFront + 0.06, y1 - 0.62), P(u0, vFront + 0.06, y0 - 0.62), [u0 / 2, 0, u1 / 2, 0.4]);                 // the bargeboard,
    q2(trim, P(u0, vFront + 0.1, y0 - 0.02), P(u1, vFront + 0.1, y1 - 0.02), P(u1, vFront + 0.1, y1 - 0.14), P(u0, vFront + 0.1, y0 - 0.14));                                        // with its metal edging
    if (y0 - 0.62 > yBase - 0.3 || y1 - 0.62 > yBase - 0.3) q2(panel, P(u0, vFront - 0.25, Math.max(yBase - 0.3, y0 - 0.62)), P(u1, vFront - 0.25, Math.max(yBase - 0.3, y1 - 0.62)), P(u1, vFront - 0.25, yBase - 0.3), P(u0, vFront - 0.25, yBase - 0.3)); }
  if (String(roofKey).startsWith('r|kawara')) for (let u = -hw + 0.35; u < hw - 0.2; u += 0.5) bar(batch, roofKey, P(u, vFront, y(u / hw) + 0.17), P(u, vBack, y(u / hw) + 0.17), 0.065);
  { const c = P(0, (vFront + vBack) / 2, yBase + rise + 0.32), d = P(0, 1, 0), e = P(0, 0, 0); batch.box(C('#44474a'), c[0], c[1], c[2], d[0] - e[0], d[2] - e[2], (vFront - vBack) / 2 + 0.1, 0.22, 0.2);
    const g = P(0, vFront + 0.12, yBase + rise - 0.75), r = P(1, 0, 0); batch.box(trim, g[0], g[1], g[2], r[0] - e[0], r[2] - e[2], 0.34, 0.42, 0.04); batch.box(wood, g[0], yBase - 0.42, g[2], r[0] - e[0], r[2] - e[2], hw * 0.98, 0.14, 0.14); }                // ridge, pendant, the beam under it
}
// A gabled roof: two slopes falling from a ridge that runs along u, hollow in section, with bargeboards and a plastered gable at each end.
export function gableRoof(batch, P, o) {
  const { hw, hd, wall, yTop, yEave, roofKey, fascia, soffit, plaster, wood, rafter, thick = 0.26 } = o, R = 8, y = t => yEave + (yTop - yEave) * Math.pow(1 - t, 1.5);
  const q2 = (key, a, b, c, d, uv) => batch.quad(key, a, b, c, d, uv);
  for (const sv of [-1, 1]) { for (let j = 0; j < R; j++) { const t0 = j / R, t1 = (j + 1) / R, v0 = sv * hd * t0, v1 = sv * hd * t1;
      q2(roofKey, P(-hw, v1, y(t1)), P(hw, v1, y(t1)), P(hw, v0, y(t0)), P(-hw, v0, y(t0)), [0, t1 * 3, hw * 2, t0 * 3]);
      q2(soffit, P(-hw, v1, y(t1) - thick), P(hw, v1, y(t1) - thick), P(hw, v0, y(t0) - thick), P(-hw, v0, y(t0) - thick));
      for (const su of [-1, 1]) { q2(fascia, P(su * hw, v0, y(t0) + 0.06), P(su * hw, v1, y(t1) + 0.06), P(su * hw, v1, y(t1) - thick - 0.22), P(su * hw, v0, y(t0) - thick - 0.22));                    // the bargeboard
        if (t1 * hd <= o.wd + 0.01) q2(plaster, P(su * wall, v0, y(t0) - thick), P(su * wall, v1, y(t1) - thick), P(su * wall, v1, yEave - 0.4), P(su * wall, v0, yEave - 0.4)); } }
    q2(fascia, P(-hw, sv * hd, yEave), P(hw, sv * hd, yEave), P(hw, sv * hd, yEave - thick), P(-hw, sv * hd, yEave - thick));
    if (String(roofKey).startsWith('r|kawara')) for (let u = -hw + 0.3; u < hw - 0.2; u += 0.52) { let prev = P(u, 0, y(0) + 0.05); for (let k = 1; k <= 4; k++) { const q = P(u, sv * hd * k / 4, y(k / 4) + 0.05); bar(batch, roofKey, prev, q, 0.065); prev = q; } batch.box(fascia, prev[0], prev[1] - 0.03, prev[2], 1, 0, 0.085, 0.085, 0.085); }   // the rows of round tiles
    if (rafter) for (let u = -hw + 0.3; u <= hw - 0.2; u += 0.5) { const p = P(u, sv * (hd - 0.35), yEave - thick - 0.07); batch.box(rafter, p[0], p[1], p[2], P(1, 0, 0)[0] - P(0, 0, 0)[0], P(1, 0, 0)[2] - P(0, 0, 0)[2], 0.07, 0.07, 0.4); } }
  for (const su of [-1, 1]) { const a = P(su * (wall + 0.05), 0, yEave - 0.2), b = P(su * (wall + 0.05), 0, yTop - thick - 0.2); bar(batch, wood, a, b, 0.16); bar(batch, wood, P(su * (wall + 0.05), -o.wd, yEave - 0.25), P(su * (wall + 0.05), o.wd, yEave - 0.25), 0.18);
    const g = P(su * (hw + 0.03), 0, yTop - thick - 0.55); batch.box(wood, g[0], g[1], g[2], P(0, 1, 0)[0] - P(0, 0, 0)[0], P(0, 1, 0)[2] - P(0, 0, 0)[2], 0.32, 0.42, 0.04); }               // king post, tie beam, gable pendant
  const d = [P(1, 0, 0)[0] - P(0, 0, 0)[0], P(1, 0, 0)[2] - P(0, 0, 0)[2]], c = P(0, 0, yTop + 0.28); batch.box(C('#44474a'), c[0], c[1], c[2], d[0], d[1], hw + 0.1, 0.34, 0.26); batch.box(C('#34373a'), c[0], c[1] + 0.42, c[2], d[0], d[1], hw + 0.2, 0.09, 0.34);
  for (const su of [-1, 1]) { const e = P(su * (hw + 0.22), 0, yTop - 0.05); ogreTile(batch, e, su * d[0], su * d[1], 1.15); }                                       // the ridge-end tiles
}


// A set of brackets on the head of a column: the bearing block, an arm along the wall and an arm standing out from it, each carrying three small
// blocks, and a second, longer arm above carrying the purlin. (u, v) is the column, (ou, ov) the unit vector out of the wall, s the size.
function bracketSet(box, key, u, v, y, ou, ov, s) {
  const au = Math.abs(ov), av = Math.abs(ou);                                                 // along the wall
  box(key, u, v, y + s * 0.5, s * 0.75, s * 0.5, s * 0.75);
  box(key, u + ou * s * 1.1, v + ov * s * 1.1, y + s * 1.35, s * 0.45 + av * s * 1.5 * 0 + Math.abs(ou) * s * 1.5, s * 0.35, s * 0.45 + Math.abs(ov) * s * 1.5);
  box(key, u, v, y + s * 1.35, s * 0.45 + au * s * 2.2, s * 0.35, s * 0.45 + av * s * 2.2);
  for (const k of [-1, 0, 1]) box(key, u + au * k * s * 2 + ou * s * 0.2, v + av * k * s * 2 + ov * s * 0.2, y + s * 2.0, s * 0.5, s * 0.3, s * 0.5);
  box(key, u + ou * s * 2.4, v + ov * s * 2.4, y + s * 2.0, s * 0.5, s * 0.3, s * 0.5);
  box(key, u + ou * s * 2.0, v + ov * s * 2.0, y + s * 2.7, s * 0.4 + Math.abs(ou) * s * 2.6, s * 0.32, s * 0.4 + Math.abs(ov) * s * 2.6);
  box(key, u + ou * s * 3.9, v + ov * s * 3.9, y + s * 3.3, s * 0.45 + au * s * 1.6, s * 0.28, s * 0.45 + av * s * 1.6);
}
// A square bar between two points in space (a ridge down the corner of a roof, a rafter): four sides.
// These components use the same double-sided materials on both faces.
// Reversing every quad used to submit the entire roof twice.
function bar(batch, key, A, B, r) {
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d) || 1, e = d.map(v => v / L), up = Math.abs(e[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  let s = [e[1] * up[2] - e[2] * up[1], e[2] * up[0] - e[0] * up[2], e[0] * up[1] - e[1] * up[0]]; const sl = Math.hypot(...s); s = s.map(v => v / sl * r);
  const t = [e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]], at = (Q, i, j) => [Q[0] + s[0] * i + t[0] * j, Q[1] + s[1] * i + t[1] * j, Q[2] + s[2] * i + t[2] * j];
  for (const [i0, j0, i1, j1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const a = at(A, i0, j0), b = at(A, i1, j1), c = at(B, i1, j1), dd = at(B, i0, j0); batch.quad(key, a, b, c, dd); }
}
// Long runs on a wide roof. Each row rises from the roof surface and
// returns to it, so the hidden bottom face never needs to be emitted.
export function roofRib(batch,key,A,B,r,end) {
  const dx=B[0]-A[0],dz=B[2]-A[2],l=Math.hypot(dx,dz)||1;
  const edge=(p,t)=>[p[0]-t*r*dz/l,p[1]-.055,p[2]+t*r*dx/l];
  const top=p=>[p[0],p[1]+r,p[2]];
  for(const side of [-1,1])batch.quad(key,edge(A,side),top(A),top(B),edge(B,side));
  if(end){
    const toe=edge(B,0); toe[1]-=r;
    batch.quad(end,edge(B,-1),top(B),edge(B,1),toe);
  }
}
// The roof of a temple building, falling from an inner rectangle (or a ridge) to wide eaves. It is hollow in section, steep above and easing out
// to the eaves, and the line of the eaves sags in the middle of each side and sweeps up to the corners, as these roofs do. A ridge of tiles runs
// down each corner; a board closes the edge of the eaves; underneath, the ends of the rafters show in a row.
export function templeRoof(batch, P, o) {
  const { iw, id, yTop, ow, od, yEave, roofKey, fascia, soffit, rafter = null, lift = 0.4, hip = 'c|#44474a', thick = 0.2 } = o, T = [0, 0.3, 0.62, 1], S = 8;
  // A builder can supply a local y measured from a raised datum, or an
  // absolute elevation. Clamp the soffit in the same space as its vertices.
  const soffitTop=P(0,0,yEave+.25)[1];
  const pt = (ti, s, f) => { const t = T[ti], hw = iw + (ow - iw) * t, hd = id + (od - id) * t, y = yEave + (yTop - yEave) * Math.pow(1 - t, 1.75) + lift * Math.pow(Math.abs(2 * f - 1), 2.4) * t * t;
    const c = [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]], a = c[s], b = c[(s + 1) % 4]; return P(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, y); };
  const q2 = (key, a, b, c, d, uv) => batch.quad(key, a, b, c, d, uv);
  for (let s = 0; s < 4; s++) { const len = s % 2 ? od : ow;
    for (let k = 0; k < S; k++) { const f0 = k / S, f1 = (k + 1) / S;
      for (let ti = 0; ti < 3; ti++) q2(roofKey, pt(ti, s, f0), pt(ti, s, f1), pt(ti + 1, s, f1), pt(ti + 1, s, f0), [f0 * len, T[ti] * 3, f1 * len, T[ti + 1] * 3]);
      const e0 = pt(3, s, f0), e1 = pt(3, s, f1), down = p => [p[0], p[1] - thick, p[2]], in0 = pt(1, s, f0), in1 = pt(1, s, f1);
      q2(fascia, e0, e1, down(e1), down(e0));
      q2(soffit, down(e0), down(e1), [in1[0], Math.min(in1[1],soffitTop), in1[2]], [in0[0], Math.min(in0[1],soffitTop), in0[2]]); }
    // the rows of round tiles that run straight down the slope, each ending in a round face at the eaves (a tiled roof only)
    if (o.tiles !== false && String(roofKey).startsWith('r|kawara') && ow - iw > 1) { const even = s % 2 === 0, Li = even ? iw : id, Lo = even ? ow : od, sp = Math.max(0.42, Math.min(0.62, Lo / 22));
      const at = (x, t) => { const hw = iw + (ow - iw) * t, hd = id + (od - id) * t, L = even ? hw : hd, ff = (x + L) / (2 * L || 1), y = yEave + (yTop - yEave) * Math.pow(1 - t, 1.75) + lift * Math.pow(Math.abs(2 * ff - 1), 2.4) * t * t + 0.05;
        return s === 0 ? P(x, hd, y) : s === 2 ? P(x, -hd, y) : s === 1 ? P(hw, x, y) : P(-hw, x, y); };
      for (let x = -Lo + sp * 0.8; x < Lo - sp * 0.5; x += sp) { const t0 = Math.max(0, (Math.abs(x) + 0.12 - Li) / (Lo - Li)); if (t0 > 0.93) continue; const n = t0 > 0.6 ? 2 : 4; let prev = at(x, t0);
        if(o.tiles==='profile'){
          // Match the actual three slope transitions, including clipped rows.
          for(const t of T)if(t>t0){
            const next=at(x,t);roofRib(batch,roofKey,prev,next,.072,t===1?fascia:null);prev=next;
          }
          continue;
        }
        for (let k = 1; k <= n; k++) { const q = at(x, t0 + (1 - t0) * k / n); bar(batch, roofKey, prev, q, 0.065); prev = q; }
        batch.box(fascia, prev[0], prev[1] - 0.03, prev[2], 1, 0, 0.085, 0.085, 0.085); } }
    // the ridge of tiles down the corner, with a block at its foot
    for (let ti = 0; ti < 3; ti++) { const a = pt(ti, s, 0), b = pt(ti + 1, s, 0); bar(batch, hip, [a[0], a[1] + 0.08, a[2]], [b[0], b[1] + 0.08, b[2]], Math.max(0.09, thick * 0.55)); }
    { const c = pt(3, s, 0), b = pt(2, s, 0); if (String(roofKey).startsWith('r|kawara')) ogreTile(batch, [c[0], c[1] + 0.05, c[2]], c[0] - b[0], c[2] - b[2], Math.max(0.5, Math.min(1.3, (ow - iw) * 0.11))); else batch.box(hip, c[0], c[1] + 0.2, c[2], 1, 0, thick * 0.9, 0.22, thick * 0.9); }
    // the rafter ends under the eaves
    if (rafter) { const n = Math.max(6, Math.round(len * 2 / (o.rafterStep || .5))); for (let k = 1; k < n; k++) { const f = k / n, a = pt(2, s, f), b = pt(3, s, f); bar(batch, rafter, [a[0], a[1] - thick - 0.1, a[2]], [b[0] + (a[0] - b[0]) * 0.04, b[1] - thick - 0.07, b[2] + (a[2] - b[2]) * 0.04], 0.05); } }
  }
}

const legacyPavilion = (m, tools) => {
  const { batch, surface, site, replace, scene } = tools, q = site.anchor;
  for (const part of site.near) replace(part);                                 // (the map may draw the pavilion as a stack of parts: floors, verandas, roofs. All of them give way)
  let ux = site.ux, uz = site.uz;                                              // along the front
  if (!q || m.facing != null) { const a = ((m.facing ?? 180) + 90) * Math.PI / 180; ux = Math.sin(a); uz = -Math.cos(a); }
  const W = m.width || 10.9, D = m.depth || 8.2, T = m.top || 5.5;
  // the front is the long side that looks the way the entry says (south, over the pond, by default)
  let nx = -uz, nz = ux; { const f = (m.facing ?? 180) * Math.PI / 180, fx = Math.sin(f), fz = -Math.cos(f); if (nx * fx + nz * fz < 0) { nx = -nx; nz = -nz; } }
  const cx = site.x, cz = site.z, P = (u, v, y) => [cx + ux * u + nx * v, y, cz + uz * u + nz * v];
  const ground = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => { const p = P(a * W / 2, b * D / 2, 0); return surface.heightAt(p[0], p[2]); }));
  const k = (m.height || 12.5) / 12.5, floor = ground + 0.55, h1 = 3.5 * k, h2 = 3.2 * k, h3 = 2.75 * k, skirt = 1.25 * k, topRise = 2.45 * k;
  const y1 = floor + h1, y2 = y1 + h2, y3 = y2 + skirt * 0.55 + h3, ridge = y3 + topRise;                      // floor of the 2nd storey, eaves of the skirt, eaves of the top roof
  const walls = m.walls || ['#e7e1d2', '#d6a52a', '#d9aa2e'], gilt = m.gilt || [false, true, true], gold = '#d8a82c', goldDeep = '#b4841c', wood = '#3a2a1f', roofKey = `r|slate|${m.roof || '#4b4037'}`;
  const box = (key, u, v, y, hu, hy, hv) => { const p = P(u, v, y); batch.box(key, p[0], p[1], p[2], ux, uz, hu, hy, hv); };
  const quad2 = (key, a, b, c, d, uv) => batch.quad(key, a, b, c, d, uv);
  // a storey: walls set in from the posts, a post at every bay, a head beam, dark openings
  const storey = (hw, hd, y0, h, wall, golden, bays, openings) => {
    const post = golden ? `au|${goldDeep}` : Wd(wood), beam = golden ? `au|${gold}` : Wd(wood), face = golden ? `au|${wall}` : `p|${wall}`;
    for (const [du, dv, len, along] of [[0, 1, hw, true], [0, -1, hw, true], [1, 0, hd, false], [-1, 0, hd, false]]) {
      const n = along ? bays[0] : bays[1], out = along ? hd : hw;
      // the wall plane
      if (along) quad2(face, P(-len, dv * (out - 0.12), y0 + h), P(len, dv * (out - 0.12), y0 + h), P(len, dv * (out - 0.12), y0), P(-len, dv * (out - 0.12), y0), [0, 0, len / 1.5, h / 1.5]);
      else quad2(face, P(du * (out - 0.12), -len, y0 + h), P(du * (out - 0.12), len, y0 + h), P(du * (out - 0.12), len, y0), P(du * (out - 0.12), -len, y0), [0, 0, len / 1.5, h / 1.5]);
      for (let i = 0; i <= n; i++) { const t = -len + 2 * len * i / n, c = along ? P(t, dv * out, 0) : P(du * out, t, 0); column(batch, post, c[0], c[2], y0, y0 + h, 0.12, 10); }
      if (along) { box(beam, 0, dv * out, y0 + h - 0.14, len + 0.12, 0.14, 0.13); box(beam, 0, dv * out, y0 + 0.1, len + 0.12, 0.1, 0.12); }
      else { box(beam, du * out, 0, y0 + h - 0.14, 0.13, 0.14, len + 0.12); box(beam, du * out, 0, y0 + 0.1, 0.12, 0.1, len + 0.12); }
      // openings: dark panels between the posts (lattice shutters, sliding doors, or the bell-shaped windows of the top storey)
      for (let i = 0; i < n; i++) { const kind = openings(along ? (dv > 0 ? 'front' : 'back') : 'side', i, n); if (!kind) continue;
        const t = -len + 2 * len * (i + 0.5) / n, bw = len / n - 0.2, oh = kind === 'bell' ? h * 0.5 : h * 0.62, oy = y0 + 0.28 + oh / 2, dark = C(kind === 'paper' ? '#efe9d8' : '#221a14');
        // on a gilded storey the shutters are shut and gilded like the wall, a fine lattice over them: only the middle bay of the front stands open
        const shut = golden && kind !== 'bell' && kind !== 'paper' && !(along && dv > 0 && Math.abs(i - (n - 1) / 2) < 0.6), key = shut ? `au|${goldDeep}` : dark;
        const pane = (uo, y, hu, hy, depth, kk = key) => { if (along) box(kk, t + uo, dv * (out - depth), y, hu, hy, 0.03); else box(kk, du * (out - depth), t + uo, y, 0.03, hy, hu); };
        if (kind === 'bell') { const w0 = bw * 0.55, body = oh * 0.62; pane(0, y0 + 0.28 + body / 2, w0, body / 2, 0.06);                                  // the bell-shaped window: upright sides, a head that draws in to a point
          [[0.97, 0.07], [0.88, 0.07], [0.72, 0.07], [0.5, 0.07], [0.28, 0.06], [0.1, 0.06]].reduce((y, [f, hh]) => { pane(0, y + oh * hh / 2, w0 * f, oh * hh / 2, 0.06); return y + oh * hh; }, y0 + 0.28 + body);
          pane(0, y0 + 0.22, w0 * 1.25, 0.05, 0.03, post); }
        else { pane(0, oy, bw, oh / 2, 0.06);
          if (kind === 'lattice' || shut) { for (let j = 1; j < 6; j++) pane(0, y0 + 0.28 + oh * j / 6, bw, 0.014, 0.02, post); const nv = Math.max(3, Math.round(bw * 2 / 0.22)); for (let j = 1; j < nv; j++) pane(-bw + 2 * bw * j / nv, oy, 0.012, oh / 2, 0.02, post);
            pane(0, y0 + 0.28 + oh + 0.03, bw + 0.03, 0.035, 0.02, post); pane(0, y0 + 0.25, bw + 0.03, 0.035, 0.02, post); } } }
    }
  };
  // a veranda round a storey: boards, and a railing of two rails on short posts
  const veranda = (hw, hd, y, reach, golden, rail = true) => { const board = golden ? `au|${goldDeep}` : Wd('#5a4636'), r = golden ? `au|${gold}` : Wd(wood);
    box(board, 0, hd + reach / 2, y - 0.06, hw + reach, 0.06, reach / 2); box(board, 0, -hd - reach / 2, y - 0.06, hw + reach, 0.06, reach / 2); box(board, hw + reach / 2, 0, y - 0.06, reach / 2, 0.06, hd); box(board, -hw - reach / 2, 0, y - 0.06, reach / 2, 0.06, hd);
    if (!rail) return;
    const eu = hw + reach - 0.08, ev = hd + reach - 0.08;
    for (const hgt of [0.42, 0.78]) { box(r, 0, ev, y + hgt, eu, 0.03, 0.03); box(r, 0, -ev, y + hgt, eu, 0.03, 0.03); box(r, eu, 0, y + hgt, 0.03, 0.03, ev); box(r, -eu, 0, y + hgt, 0.03, 0.03, ev); }
    for (let i = 0; i <= 8; i++) { const t = -eu + 2 * eu * i / 8; box(r, t, ev, y + 0.42, 0.035, 0.42, 0.035); box(r, t, -ev, y + 0.42, 0.035, 0.42, 0.035); }
    for (let i = 1; i < 6; i++) { const t = -ev + 2 * ev * i / 6; box(r, eu, t, y + 0.42, 0.035, 0.42, 0.035); box(r, -eu, t, y + 0.42, 0.035, 0.42, 0.035); } };
  // a roof falling from an inner rectangle to wide eaves, in two pitches (steep above, easing out to the eaves: the hollow curve of a shingled
  // roof), with the corners of the eaves lifted, a board along the eaves, and the underside of the eaves closed
  const roof = (iw, id, yTop, ow, od, yEave, golden) => templeRoof(batch, P, { iw, id, yTop, ow, od, yEave, roofKey, fascia: golden ? `au|${gold}` : C('#2e241c'), soffit: golden ? `au|${goldDeep}` : Wd('#4a3a2c'), rafter: golden ? `au|${gold}` : Wd('#5a4636'), lift: 0.55 * k, hip: C('#3f352d'), thick: 0.16 });

  // ---- the platform: the floor stands on posts over the edge of the pond ----
  box(Wd('#4a3a2c'), 0, 0, floor - 0.1, W / 2 + 1.25, 0.1, D / 2 + 1.25);
  for (let i = 0; i <= 6; i++) for (const sv of [-1, 1]) box(Wd(wood), -W / 2 - 1.1 + (W + 2.2) * i / 6, sv * (D / 2 + 1.1), (ground - 1.2 + floor) / 2, 0.1, (floor - ground + 1.2) / 2, 0.1);
  for (let i = 1; i < 5; i++) for (const su of [-1, 1]) box(Wd(wood), su * (W / 2 + 1.1), -D / 2 - 1.1 + (D + 2.2) * i / 5, (ground - 1.2 + floor) / 2, 0.1, (floor - ground + 1.2) / 2, 0.1);
  // ---- first storey: a hall in the palace manner, plain wood and white plaster, lattice shutters to the pond, open veranda ----
  storey(W / 2, D / 2, floor, h1, walls[0], gilt[0], [5, 4], (side, i, n) => side === 'front' ? 'lattice' : side === 'back' ? (i === Math.floor(n / 2) ? 'door' : null) : i % 2 ? 'paper' : 'door');
  veranda(W / 2, D / 2, floor, 1.15, false, false);
  // ---- second storey: gilded, sliding doors, a railed veranda all round ----
  storey(W / 2, D / 2, y1, h2, walls[1], gilt[1], [5, 4], (side, i) => side === 'front' ? 'door' : i % 2 ? null : 'door');
  veranda(W / 2, D / 2, y1, 1.0, gilt[1]);
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(gilt[1] ? `au|${goldDeep}` : Wd(wood), su * (W / 2 + 0.92), sv * (D / 2 + 0.92), (floor + y1) / 2, 0.09, (y1 - floor) / 2, 0.09);   // posts under the veranda's corners
  // ---- the skirt of roof over the second storey ----
  roof(T / 2 + 0.25, T / 2 + 0.25, y2 + skirt, W / 2 + 2.3 * k, D / 2 + 2.3 * k, y2 - 0.1, gilt[1]);
  // ---- third storey: a square chapel in the Zen manner, gilded inside and out, bell-shaped windows, a railed veranda ----
  const y3f = y2 + skirt * 0.55;
  storey(T / 2, T / 2, y3f, h3, walls[2], gilt[2], [3, 3], (side, i) => i === 1 ? 'door' : 'bell');
  veranda(T / 2, T / 2, y3f, 0.7, gilt[2]);
  // ---- the pyramid roof ----
  roof(0.12, 0.12, ridge, T / 2 + 1.75 * k, T / 2 + 1.75 * k, y3 - 0.1, gilt[2]);
  // ---- the finial ----
  const tip = P(0, 0, ridge);
  box(`au|${gold}`, 0, 0, ridge + 0.14, 0.2, 0.14, 0.2); box(`au|${goldDeep}`, 0, 0, ridge + 0.36, 0.11, 0.1, 0.11);
  if ((m.finial || 'phoenix') === 'phoenix') {                                  // the phoenix: legs, body, a raised neck and head, a tail swept up, wings half open
    const g = 'au|#e2b53a', y = ridge + 0.46;
    box(g, 0, 0, y + 0.16, 0.03, 0.16, 0.03); box(g, 0, 0, y + 0.44, 0.1, 0.13, 0.26);
    box(g, 0, 0.26, y + 0.66, 0.05, 0.16, 0.06); box(g, 0, 0.33, y + 0.85, 0.05, 0.05, 0.09);
    quad2(g, P(0, -0.2, y + 0.5), P(0, -0.62, y + 0.98), P(0, -0.7, y + 0.78), P(0, -0.24, y + 0.36));
    for (const su of [-1, 1]) quad2(g, P(su * 0.08, 0.2, y + 0.52), P(su * 0.62, 0.02, y + 0.78), P(su * 0.56, -0.22, y + 0.7), P(su * 0.08, -0.16, y + 0.5));
  } else box(C(gold), tip[0] - cx ? 0 : 0, 0, ridge + 0.62, 0.14, 0.18, 0.14);
  // ---- the small deck over the water on one side (a place to fish from, and to wash the hands) ----
  if (m.deck) { const su = m.deck.side === 'east' ? 1 : -1, dw = (m.deck.width || 3.2) / 2, reach = m.deck.reach || 3.4, u0 = su * (W / 2 + 1.15 + reach / 2), v0 = D / 2 - dw - 0.6;
    box(Wd('#5a4636'), u0, v0, floor - 0.06, reach / 2, 0.06, dw);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(Wd(wood), u0 + a * (reach / 2 - 0.1), v0 + b * (dw - 0.1), (ground - 1.2 + floor + 2.3) / 2, 0.08, (floor + 2.3 - ground + 1.2) / 2, 0.08);
    const e = 0.55, A = [P(u0 - reach / 2 - e, v0 + dw + e, floor + 2.3), P(u0 + reach / 2 + e, v0 + dw + e, floor + 2.3), P(u0 + reach / 2 + e, v0 - dw - e, floor + 2.3), P(u0 - reach / 2 - e, v0 - dw - e, floor + 2.3)], r1 = P(u0 - reach / 2 + 0.2, v0, floor + 3.15), r2 = P(u0 + reach / 2 - 0.2, v0, floor + 3.15);
    quad2(roofKey, r1, r2, A[1], A[0], [0, 0, reach, 1]); quad2(roofKey, r2, r1, A[3], A[2], [0, 0, reach, 1]); batch.tri(roofKey, r1, A[0], A[3]); batch.tri(roofKey, r1, A[3], A[0]); batch.tri(roofKey, r2, A[2], A[1]); batch.tri(roofKey, r2, A[1], A[2]); }
  // collision: the body of the pavilion; no utility poles in the garden round it
  surface.solids?.circle?.(cx, cz, Math.min(W, D) / 2, 12, ground);
  (scene.quiet ||= []).push({ x: cx, z: cz, r: m.quiet ?? 90 });
};

registerBuilder('tiered-pavilion', (m, tools) => {
  const { batch, surface, site, replace, scene } = tools, q = site.anchor;
  // Keep the map association, replacement and vegetation/collision inputs
  // identical to the legacy model; only the visible geometry may be refined.
  const legacy=m, oldX=site.x, oldZ=site.z;
  let visualX=oldX,visualZ=oldZ;
  if(m.visualPlan) {
    const at=placeOf(scene,m.visualPlan.lat,m.visualPlan.lon),[l,r,b,f]=m.visualPlan.mappedPlan.bounds;
    const parts=site.near.filter(q=>q.b.rings?.[0]?.every(([x,z])=>x-at[0]>=l&&x-at[0]<=r&&z-at[1]>=b&&z-at[1]<=f));
    const central=parts.filter(q=>Math.hypot(q.x-at[0],q.z-at[1])<2.5&&q.o.short>8&&q.o.long<19).sort((a,b)=>b.o.short-a.o.short);
    if(central.length){
      visualX=central[0].x;visualZ=central[0].z;
      m={...m,...m.visualPlan};
    }
  }
  if(!m.mappedPlan) return legacyPavilion(legacy,tools);
  for (const part of site.near) replace(part);
  let ux = site.ux, uz = site.uz;                                              // along the front
  if (!q || m.facing != null) { const a = ((m.facing ?? 180) + 90) * Math.PI / 180; ux = Math.sin(a); uz = -Math.cos(a); }
  const W = m.width || 10.9, D = m.depth || 8.2, T = m.top || 5.5;
  // the front is the long side that looks the way the entry says (south, over the pond, by default)
  let nx = -uz, nz = ux; { const f = (m.facing ?? 180) * Math.PI / 180, fx = Math.sin(f), fz = -Math.cos(f); if (nx * fx + nz * fz < 0) { nx = -nx; nz = -nz; } }
  const cx = visualX, cz = visualZ, P = (u, v, y) => [cx + ux * u + nx * v, y, cz + uz * u + nz * v];
  const ground = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => { const p = P(a * W / 2, b * D / 2, 0); return surface.heightAt(p[0], p[2]); }));
  // The catalogue's model height for Kinkaku is the total height including
  // the finial. Previously the geometric total was >14.5 m for a 12.5 m entry.
  // This is a proportional model, not a measured vertical survey.
  const k = m.mappedPlan ? ((m.height || 12.5)-0.55-1.44)/(3.5+3.2+2.75+1.25*.55+2.45) : (m.height || 12.5) / 12.5, floor = ground + 0.55, h1 = 3.5 * k, h2 = 3.2 * k, h3 = 2.75 * k, skirt = 1.25 * k, topRise = 2.45 * k;
  const y1 = floor + h1, y2 = y1 + h2, y3 = y2 + skirt * 0.55 + h3, ridge = y3 + topRise;                      // floor of the 2nd storey, eaves of the skirt, eaves of the top roof
  const walls = m.walls || ['#e7e1d2', '#d6a52a', '#d9aa2e'], gilt = m.gilt || [false, true, true], gold = '#d8a82c', goldDeep = '#b4841c', wood = '#3a2a1f', roofKey = `r|${m.roofMaterial||'slate'}|${m.roof || '#4b4037'}`;
  const box = (key, u, v, y, hu, hy, hv) => { const p = P(u, v, y); batch.box(key, p[0], p[1], p[2], ux, uz, hu, hy, hv); };
  const quad2 = (key, a, b, c, d, uv) => batch.quad(key, a, b, c, d, uv);
  // a storey: walls set in from the posts, a post at every bay, a head beam, dark openings
  const storey = (hw, hd, y0, h, wall, golden, bays, openings) => {
    const post = golden ? `au|${goldDeep}` : Wd(wood), beam = golden ? `au|${gold}` : Wd(wood), face = golden ? `au|${wall}` : `p|${wall}`;
    for (const [du, dv, len, along] of [[0, 1, hw, true], [0, -1, hw, true], [1, 0, hd, false], [-1, 0, hd, false]]) {
      const n = along ? bays[0] : bays[1], out = along ? hd : hw;
      // the wall plane
      if (along) quad2(face, P(-len, dv * (out - 0.12), y0 + h), P(len, dv * (out - 0.12), y0 + h), P(len, dv * (out - 0.12), y0), P(-len, dv * (out - 0.12), y0), [0, 0, len / 1.5, h / 1.5]);
      else quad2(face, P(du * (out - 0.12), -len, y0 + h), P(du * (out - 0.12), len, y0 + h), P(du * (out - 0.12), len, y0), P(du * (out - 0.12), -len, y0), [0, 0, len / 1.5, h / 1.5]);
      for (let i = 0; i <= n; i++) { const t = -len + 2 * len * i / n, c = along ? P(t, dv * out, 0) : P(du * out, t, 0); column(batch, post, c[0], c[2], y0, y0 + h, 0.12, 10); }
      if (along) { box(beam, 0, dv * out, y0 + h - 0.14, len + 0.12, 0.14, 0.13); box(beam, 0, dv * out, y0 + 0.1, len + 0.12, 0.1, 0.12); }
      else { box(beam, du * out, 0, y0 + h - 0.14, 0.13, 0.14, len + 0.12); box(beam, du * out, 0, y0 + 0.1, 0.12, 0.1, len + 0.12); }
      // openings: dark panels between the posts (lattice shutters, sliding doors, or the bell-shaped windows of the top storey)
      for (let i = 0; i < n; i++) { const kind = openings(along ? (dv > 0 ? 'front' : 'back') : 'side', i, n); if (!kind) continue;
        const t = -len + 2 * len * (i + 0.5) / n, bw = len / n - 0.2, oh = kind === 'bell' ? h * 0.5 : h * 0.62, oy = y0 + 0.28 + oh / 2, dark = C(kind === 'paper' ? '#efe9d8' : '#221a14');
        // on a gilded storey the shutters are shut and gilded like the wall, a fine lattice over them: only the middle bay of the front stands open
        const shut = golden && kind !== 'bell' && kind !== 'paper' && !(along && dv > 0 && Math.abs(i - (n - 1) / 2) < 0.6), key = shut ? `au|${goldDeep}` : dark;
        const pane = (uo, y, hu, hy, depth, kk = key) => { if (along) box(kk, t + uo, dv * (out - depth), y, hu, hy, 0.03); else box(kk, du * (out - depth), t + uo, y, 0.03, hy, hu); };
        if (kind === 'bell') { const w0 = bw * 0.55, body = oh * 0.62; pane(0, y0 + 0.28 + body / 2, w0, body / 2, 0.06);                                  // the bell-shaped window: upright sides, a head that draws in to a point
          [[0.97, 0.07], [0.88, 0.07], [0.72, 0.07], [0.5, 0.07], [0.28, 0.06], [0.1, 0.06]].reduce((y, [f, hh]) => { pane(0, y + oh * hh / 2, w0 * f, oh * hh / 2, 0.06); return y + oh * hh; }, y0 + 0.28 + body);
          pane(0, y0 + 0.22, w0 * 1.25, 0.05, 0.03, post); }
        else { pane(0, oy, bw, oh / 2, 0.06);
          if (kind === 'lattice' || shut) { for (let j = 1; j < 6; j++) pane(0, y0 + 0.28 + oh * j / 6, bw, 0.014, 0.02, post); const nv = Math.max(3, Math.round(bw * 2 / 0.22)); for (let j = 1; j < nv; j++) pane(-bw + 2 * bw * j / nv, oy, 0.012, oh / 2, 0.02, post);
            pane(0, y0 + 0.28 + oh + 0.03, bw + 0.03, 0.035, 0.02, post); pane(0, y0 + 0.25, bw + 0.03, 0.035, 0.02, post); } } }
    }
  };
  // a veranda round a storey: boards, and a railing of two rails on short posts
  const veranda = (hw, hd, y, reach, golden, rail = true) => { const board = golden ? `au|${goldDeep}` : Wd('#5a4636'), r = golden ? `au|${gold}` : Wd(wood);
    box(board, 0, hd + reach / 2, y - 0.06, hw + reach, 0.06, reach / 2); box(board, 0, -hd - reach / 2, y - 0.06, hw + reach, 0.06, reach / 2); box(board, hw + reach / 2, 0, y - 0.06, reach / 2, 0.06, hd); box(board, -hw - reach / 2, 0, y - 0.06, reach / 2, 0.06, hd);
    if (!rail) return;
    const eu = hw + reach - 0.08, ev = hd + reach - 0.08;
    for (const hgt of [0.42, 0.78]) { box(r, 0, ev, y + hgt, eu, 0.03, 0.03); box(r, 0, -ev, y + hgt, eu, 0.03, 0.03); box(r, eu, 0, y + hgt, 0.03, 0.03, ev); box(r, -eu, 0, y + hgt, 0.03, 0.03, ev); }
    for (let i = 0; i <= 8; i++) { const t = -eu + 2 * eu * i / 8; box(r, t, ev, y + 0.42, 0.035, 0.42, 0.035); box(r, t, -ev, y + 0.42, 0.035, 0.42, 0.035); }
    for (let i = 1; i < 6; i++) { const t = -ev + 2 * ev * i / 6; box(r, eu, t, y + 0.42, 0.035, 0.42, 0.035); box(r, -eu, t, y + 0.42, 0.035, 0.42, 0.035); } };
  // a roof falling from an inner rectangle to wide eaves, in two pitches (steep above, easing out to the eaves: the hollow curve of a shingled
  // roof), with the corners of the eaves lifted, a board along the eaves, and the underside of the eaves closed
  const roof = (iw, id, yTop, ow, od, yEave, golden) => templeRoof(batch, P, { iw, id, yTop, ow, od, yEave, roofKey, fascia: golden ? `au|${gold}` : C('#2e241c'), soffit: golden ? `au|${goldDeep}` : Wd('#4a3a2c'), rafter: golden ? `au|${gold}` : Wd('#5a4636'), lift: 0.55 * k, hip: C('#3f352d'), thick: 0.16 });

  // ---- the platform: the floor stands on posts over the edge of the pond ----
  const [baseW,baseD]=m.mappedPlan?.base?.map(x=>x/2)||[W/2+1.25,D/2+1.25];
  box(Wd('#4a3a2c'), 0, 0, floor - 0.1, baseW, 0.1, baseD);
  for (let i = 0; i <= 6; i++) for (const sv of [-1, 1]) box(Wd(wood), -baseW + 0.15 + (2*baseW-.3) * i / 6, sv * (baseD - 0.15), (ground - 1.2 + floor) / 2, 0.1, (floor - ground + 1.2) / 2, 0.1);
  for (let i = 1; i < 5; i++) for (const su of [-1, 1]) box(Wd(wood), su * (baseW - 0.15), -baseD + 0.15 + (2*baseD-.3) * i / 5, (ground - 1.2 + floor) / 2, 0.1, (floor - ground + 1.2) / 2, 0.1);
  // ---- first storey: a hall in the palace manner, plain wood and white plaster, lattice shutters to the pond, open veranda ----
  storey(W / 2, D / 2, floor, h1, walls[0], gilt[0], [5, 4], (side, i, n) => side === 'front' ? 'lattice' : side === 'back' ? (i === Math.floor(n / 2) ? 'door' : null) : i % 2 ? 'paper' : 'door');
  veranda(W / 2, D / 2, floor, m.mappedPlan?Math.min(baseW-W/2,baseD-D/2):1.15, false, false);
  // ---- second storey: gilded, sliding doors, a railed veranda all round ----
  storey(W / 2, D / 2, y1, h2, walls[1], gilt[1], [5, 4], (side, i) => side === 'front' ? 'door' : i % 2 ? null : 'door');
  veranda(W / 2, D / 2, y1, 1.0, gilt[1]);
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(!m.mappedPlan && gilt[1] ? `au|${goldDeep}` : Wd(wood), su * (W / 2 + 0.92), sv * (D / 2 + 0.92), (floor + y1) / 2, 0.09, (y1 - floor) / 2, 0.09);   // posts under the veranda's corners
  // ---- the skirt of roof over the second storey ----
  const [middleW,middleD]=m.mappedPlan?.middleRoof?.map(x=>x/2)||[W/2+2.3*k,D/2+2.3*k];
  roof(T / 2 + 0.25, T / 2 + 0.25, y2 + skirt, middleW, middleD, y2 - 0.1, gilt[1]);
  // ---- third storey: a square chapel in the Zen manner, gilded inside and out, bell-shaped windows, a railed veranda ----
  const y3f = y2 + skirt * 0.55;
  storey(T / 2, T / 2, y3f, h3, walls[2], gilt[2], [3, 3], (side, i) => i === 1 ? 'door' : 'bell');
  veranda(T / 2, T / 2, y3f, 0.7, gilt[2]);
  // ---- the pyramid roof ----
  const [topW,topD]=m.mappedPlan?.topRoof?.map(x=>x/2)||[T/2+1.75*k,T/2+1.75*k];
  roof(0.12, 0.12, ridge, topW, topD, y3 - 0.1, gilt[2]);
  // ---- the finial ----
  const tip = P(0, 0, ridge);
  box(`au|${gold}`, 0, 0, ridge + 0.14, 0.2, 0.14, 0.2); box(`au|${goldDeep}`, 0, 0, ridge + 0.36, 0.11, 0.1, 0.11);
  if ((m.finial || 'phoenix') === 'phoenix') {                                  // the phoenix: legs, body, a raised neck and head, a tail swept up, wings half open
    const g = 'au|#e2b53a', y = ridge + 0.46;
    box(g, 0, 0, y + 0.16, 0.03, 0.16, 0.03); box(g, 0, 0, y + 0.44, 0.1, 0.13, 0.26);
    box(g, 0, 0.26, y + 0.66, 0.05, 0.16, 0.06); box(g, 0, 0.33, y + 0.85, 0.05, 0.05, 0.09);
    quad2(g, P(0, -0.2, y + 0.5), P(0, -0.62, y + 0.98), P(0, -0.7, y + 0.78), P(0, -0.24, y + 0.36));
    for (const su of [-1, 1]) quad2(g, P(su * 0.08, 0.2, y + 0.52), P(su * 0.62, 0.02, y + 0.78), P(su * 0.56, -0.22, y + 0.7), P(su * 0.08, -0.16, y + 0.5));
  } else box(C(gold), tip[0] - cx ? 0 : 0, 0, ridge + 0.62, 0.14, 0.18, 0.14);
  // ---- the small deck over the water on one side (a place to fish from, and to wash the hands) ----
  if (m.deck) { const su = m.mappedPlan ? (m.deck.side==='east'?Math.sign(ux):-Math.sign(ux)) : (m.deck.side === 'east' ? 1 : -1), dw = (m.deck.width || 3.2) / 2, reach = m.deck.reach || 3.4, u0 = su * (m.deck.distance ?? (W / 2 + 1.15 + reach / 2)), v0 = m.deck.cross ?? (D / 2 - dw - 0.6);
    box(Wd('#5a4636'), u0, v0, floor - 0.06, reach / 2, 0.06, dw);
    if(m.mappedPlan){const inEdge=Math.abs(u0)-reach/2,gap=inEdge-baseW;if(gap>.02)box(Wd('#5a4636'),su*(baseW+gap/2),v0,floor-.06,gap/2,.06,Math.min(dw,.65));}
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(Wd(wood), u0 + a * (reach / 2 - 0.1), v0 + b * (dw - 0.1), (ground - 1.2 + floor + 2.3) / 2, 0.08, (floor + 2.3 - ground + 1.2) / 2, 0.08);
    const e = 0.55, along=m.mappedPlan?2.0:reach/2+e, across=m.mappedPlan?2.25:dw+e, A = [P(u0 - along, v0 + across, floor + 2.3), P(u0 + along, v0 + across, floor + 2.3), P(u0 + along, v0 - across, floor + 2.3), P(u0 - along, v0 - across, floor + 2.3)], r1 = P(u0 - along + 0.75, v0, floor + 3.15), r2 = P(u0 + along - 0.75, v0, floor + 3.15);
    quad2(roofKey, r1, r2, A[1], A[0], [0, 0, reach, 1]); quad2(roofKey, r2, r1, A[3], A[2], [0, 0, reach, 1]); batch.tri(roofKey, r1, A[0], A[3]); batch.tri(roofKey, r1, A[3], A[0]); batch.tri(roofKey, r2, A[2], A[1]); batch.tri(roofKey, r2, A[1], A[2]); }
  // collision: the body of the pavilion; no utility poles in the garden round it
  // Semantic collision proxy remains exactly the same as before.
  // The mapped footprint and wet cells are already non-walkable.
  let oldUx=site.ux,oldUz=site.uz;
  if(!q||legacy.facing!=null){const a=((legacy.facing??180)+90)*Math.PI/180;oldUx=Math.sin(a);oldUz=-Math.cos(a);}
  let oldNx=-oldUz,oldNz=oldUx;
  {const f=(legacy.facing??180)*Math.PI/180;if(oldNx*Math.sin(f)-oldNz*Math.cos(f)<0){oldNx=-oldNx;oldNz=-oldNz;}}
  const oldW=legacy.width||10.9,oldD=legacy.depth||8.2;
  const oldGround=Math.max(...[[-1,-1],[1,-1],[1,1],[-1,1],[0,0]].map(([a,b])=>surface.heightAt(oldX+oldUx*(a*oldW/2)+oldNx*(b*oldD/2),oldZ+oldUz*(a*oldW/2)+oldNz*(b*oldD/2))));
  surface.solids?.circle?.(oldX,oldZ,Math.min(oldW,oldD)/2,12,oldGround);
  (scene.quiet ||= []).push({x:oldX,z:oldZ,r:legacy.quiet??90});
});

// ---------------------------------------------------------------------------------------------------------------------------------------------
// kind 'pagoda': a storeyed pagoda (three or five storeys): each storey a little narrower than the one below, each under its own deep-eaved tiled
// roof, a railed gallery round every storey above the first, and the tall bronze finial with its nine rings.
//
//   height     metres to the tip of the finial               storeys   3 | 5
//   width      side of the first storey (metres)             taper     width of the top storey as a share of the first (0.5)
//   wood       colour of posts and beams ('#b5432b' vermilion, '#4a362a' bare timber)    plaster   colour of the wall panels
//   roof       colour of the tiles                           finial    share of the height taken by the finial (0.28)
registerBuilder('pagoda', (m, tools) => {
  const { batch, surface, site, replace, scene } = tools; for (const part of site.near) replace(part);
  const cx = site.x, cz = site.z, a = (m.turn ?? (Math.atan2(site.ux, -site.uz) * 180 / Math.PI)) * Math.PI / 180, ux = Math.sin(a), uz = -Math.cos(a), nx = -uz, nz = ux;
  const P = (u, v, y) => [cx + ux * u + nx * v, y, cz + uz * u + nz * v], box = (key, u, v, y, hu, hy, hv) => { const p = P(u, v, y); batch.box(key, p[0], p[1], p[2], ux, uz, hu, hy, hv); };
  const quad2 = (key, A, B, Cq, Dq, uv) => batch.quad(key, A, B, Cq, Dq, uv);
  const n = m.storeys || 5, H = m.height || 32, W = m.width || 6.4, taper = m.taper ?? 0.5, fin = H * (m.finial ?? 0.28), wood = (m.paint ? Vm : Wd)(m.wood || '#4a362a'), plaster = `p|${m.plaster || '#ebe5d6'}`, roofKey = `r|kawara|${m.roof || '#55585c'}`;
  const ground = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = P(i * W / 2, j * W / 2, 0); return surface.heightAt(p[0], p[2]); }));
  // the stone platform
  box('g|#a9a498', 0, 0, ground + 0.45, W / 2 + 1.5, 0.45, W / 2 + 1.5); box('g|#b3ae9f', 0, 0, ground + 0.95, W / 2 + 1.1, 0.08, W / 2 + 1.1);
  // every storey a little lower than the one beneath; the storeys together fill the height between the platform and the foot of the finial
  const body = H - fin - 0.9, K = Array.from({ length: n }, (_, i) => (1 - 0.06 * i) * 0.62 + 0.38 * 0.55).reduce((p, q) => p + q, 0) + 0.38 * 0.45, unit = (body - 0.45 * n) / K;
  let y = ground + 0.9;
  const roof = (iw, yTop, ow, yEave) => templeRoof(batch, P, { iw, id: iw, yTop, ow, od: ow, yEave, roofKey, fascia: C('#3a3d40'), soffit: wood, rafter: C('#e8e2d2'), lift: Math.min(0.6, ow * 0.09), thick: 0.2 });
  for (let i = 0; i < n; i++) { const w = W * (1 - (1 - taper) * i / (n - 1)), hw = w / 2, hb = unit * (1 - 0.06 * i) * 0.62, rise = unit * 0.38, next = i < n - 1 ? W * (1 - (1 - taper) * (i + 1) / (n - 1)) / 2 : 0.18;
    // the walls: plaster panels between posts, a door in the middle bay of each side, latticed windows either side of it
    for (const [du, dv] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const along = du === 0;
      if (along) quad2(plaster, P(-hw, dv * (hw - 0.1), y + hb), P(hw, dv * (hw - 0.1), y + hb), P(hw, dv * (hw - 0.1), y), P(-hw, dv * (hw - 0.1), y), [0, 0, w / 1.5, hb / 1.5]); else quad2(plaster, P(du * (hw - 0.1), -hw, y + hb), P(du * (hw - 0.1), hw, y + hb), P(du * (hw - 0.1), hw, y), P(du * (hw - 0.1), -hw, y), [0, 0, w / 1.5, hb / 1.5]);
      for (let k = 0; k <= 3; k++) { const t = -hw + w * k / 3; const q = along ? P(t, dv * hw, 0) : P(du * hw, t, 0); column(batch, wood, q[0], q[2], y, y + hb, Math.max(0.13, w * 0.022), 10); }
      for (const [yy, th] of [[y + hb - 0.13, 0.13], [y + 0.1, 0.1], [y + hb * 0.62, 0.05]]) { if (along) box(wood, 0, dv * hw, yy, hw + 0.14, th, 0.13); else box(wood, du * hw, 0, yy, 0.13, th, hw + 0.14); }
      const bw = w / 6 - 0.2; for (let k = 0; k < 3; k++) { const t = -hw + w * (k + 0.5) / 3, door = k === 1, key = C(door ? '#2b211a' : '#3d4a3c'), oh = (door ? hb * 0.6 : hb * 0.3) / 2, oy = door ? y + 0.2 + oh : y + hb * 0.45;
        if (along) box(key, t, dv * (hw - 0.05), oy, bw, oh, 0.03); else box(key, du * (hw - 0.05), t, oy, 0.03, oh, bw); } }
    // the bracket course under the eaves: three steps of timber, each standing further out
    { const bs = Math.max(0.1, w * 0.03); for (let k = 0; k <= 3; k++) { const t = -hw + w * k / 3; for (const sv of [-1, 1]) { bracketSet(box, wood, t, sv * hw, y + hb, 0, sv, bs); bracketSet(box, wood, sv * hw, t, y + hb, sv, 0, bs); } }
      const o = hw + bs * 3.9, yy = y + hb + bs * 3.7; box(wood, 0, o, yy, o, 0.05, 0.07); box(wood, 0, -o, yy, o, 0.05, 0.07); box(wood, o, 0, yy, 0.07, 0.05, o); box(wood, -o, 0, yy, 0.07, 0.05, o); }
    // the gallery and its railing (from the second storey up)
    if (i > 0) { const g = hw + 0.55; box(wood, 0, 0, y - 0.05, g, 0.05, g); for (const hgt of [0.3, 0.55]) { box(wood, 0, g, y + hgt, g, 0.03, 0.03); box(wood, 0, -g, y + hgt, g, 0.03, 0.03); box(wood, g, 0, y + hgt, 0.03, 0.03, g); box(wood, -g, 0, y + hgt, 0.03, 0.03, g); }
      for (let k = 0; k <= 4; k++) { const t = -g + 2 * g * k / 4; for (const sv of [-1, 1]) { box(wood, t, sv * g, y + 0.28, 0.04, 0.28, 0.04); box(wood, sv * g, t, y + 0.28, 0.04, 0.28, 0.04); } } }
    roof(next + 0.25, y + hb + 0.45 + rise, hw + Math.max(1.5, w * 0.42), y + hb + 0.42);
    y += hb + 0.45 + rise * 0.55; }
  // the finial: a base like an upturned bowl, a shaft with nine rings growing smaller, a flame-shaped openwork crest, a jewel
  const top = ground + H, f0 = y + unit * 0.38 * 0.45 - 0.15, bronze = 'u|#6f7f6a';
  { const fh = top - f0, R = Math.max(0.35, Math.min(0.95, W * 0.085)), at = t => f0 + fh * t, ball = (y, r, key, n = 10) => lathe(batch, key, cx, cz, Array.from({ length: 7 }, (_, i) => [Math.sin(Math.PI * i / 6) * r, y - Math.cos(Math.PI * i / 6) * r]), n);
    box(bronze, 0, 0, at(0.025), R * 1.25, fh * 0.025, R * 1.25);                                                                                    // the dew basin, square
    lathe(batch, bronze, cx, cz, [[R * 1.1, at(0.05)], [R * 1.02, at(0.075)], [R * 0.8, at(0.098)], [R * 0.45, at(0.112)], [R * 0.16, at(0.118)]]);         // the upturned bowl
    lathe(batch, bronze, cx, cz, [[R * 0.16, at(0.118)], [R * 0.7, at(0.14)], [R * 0.78, at(0.15)], [R * 0.16, at(0.156)]]);                                // the petals over it
    lathe(batch, C('#565a4e'), cx, cz, [[R * 0.13, at(0.118)], [R * 0.1, at(0.97)]], 8);                                                                // the shaft
    for (let k = 0; k < 9; k++) { const y = at(0.2 + 0.056 * k), r = R * (1.0 - k * 0.045), h = fh * 0.007; lathe(batch, bronze, cx, cz, [[r * 0.72, y - h], [r, y - h * 1.6], [r * 1.04, y], [r, y + h * 1.6], [r * 0.72, y + h]], 16);   // the nine rings,
      for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4; bar(batch, bronze, [cx, y, cz], [cx + Math.cos(a) * r * 0.74, y, cz + Math.sin(a) * r * 0.74], 0.02); } }                                              // each on its spokes
    for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a), pt = (r, t) => [cx + c * r * R, at(t), cz + sn * r * R];                                                                             // the water-flame: four leaves of openwork
      const edge = [[0.12, 0.72], [0.62, 0.74], [0.95, 0.79], [0.8, 0.845], [0.5, 0.875], [0.3, 0.91], [0.12, 0.925]]; for (let e = 1; e < edge.length - 1; e++) { batch.tri(bronze, pt(...edge[0]), pt(...edge[e]), pt(...edge[e + 1])); batch.tri(bronze, pt(...edge[0]), pt(...edge[e + 1]), pt(...edge[e])); } }
    ball(at(0.945), R * 0.24, bronze); ball(top - R * 0.2, R * 0.2, 'au|#d8a82c'); }
  surface.solids?.circle?.(cx, cz, W / 2 + 0.6, H, ground);
  (scene.quiet ||= []).push({ x: cx, z: cz, r: m.quiet ?? 70 });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------
// kind 'great-torii': a great shrine gate of the six-legged kind (two main pillars, each steadied by two shorter posts tied to it), vermilion,
// with its two-tier lintel curving up at the ends under a roof of bark, and the tablet in the middle. It may stand in the sea.
//
//   height   metres to the top of the lintel        span     length of the lintel (metres)
//   pillar   thickness of a main pillar             facing   the way one walks through it (towards the shrine), degrees from north
//   tablet   the lettering of the tablet on the approach side        tabletBack   that on the shrine side
registerBuilder('great-torii', (m, tools) => {
  const { batch, surface, site, replace, scene } = tools; for (const part of site.near) replace(part);
  const cx = site.x, cz = site.z, f = (m.facing ?? 135) * Math.PI / 180, nx = Math.sin(f), nz = -Math.cos(f), ux = -nz, uz = nx;      // u: along the lintel; n: through the gate, towards the shrine
  const P = (u, v, y) => [cx + ux * u + nx * v, y, cz + uz * u + nz * v], red = Vm(m.colour || '#cf4a2c'), deep = Vm('#b23a22'), bark = 'r|slate|#4a3d33', tide = Wd('#6f5c4d'), black = C('#26221f');
  const q2 = (key, a, b, c, d, uv) => batch.quad(key, a, b, c, d, uv);
  const H = m.height || 16.6, span = m.span || 24.2, T = m.pillar || 2.4, gap = span * 0.45 / 2, base = Math.min(...[[-gap, 0], [gap, 0]].map(([u, v]) => { const p = P(u, v, 0); const g=surface.heightAt(p[0],p[2]),wl=surface.waterAt?.(p[0],p[2]); return Number.isFinite(wl)?Math.min(g,wl):g; })) - 0.6;
  const oceanY=surface.terrain?.ocean?.y;
  const yTop = base + 0.6 + H, rise = 0.95, yL = yTop - (1.4*1.22+.4) - rise, yTie = yL - H * 0.17, half = span / 2, lift = u => rise * Math.pow(Math.abs(u) / half, 2.2);
  // A trunk: a round post that is not quite round and not quite straight-sided, thicker at the foot, as a great tree is. The part the tide
  // reaches is bare, darkened wood; above it the paint.
  const trunk = (u, v, y0, y1, r0, r1, n, seed) => { if (tools.detailed) n*=2; const c = P(u, v, 0), rows = tools.detailed ? 18 : 11, wet = Math.min(y1-.42,Math.max(
    base+.6+Math.min(2.2,(y1-y0)*.22),Number.isFinite(oceanY)?oceanY+1.09:base));
    const rad = (a, t) => (r0 + (r1 - r0) * t + r0 * 0.16 * Math.pow(Math.max(0, 1 - t * 7), 2)) * (1 + 0.045 * Math.sin(3 * a + seed) + 0.03 * Math.sin(5 * a + t * 5 + seed * 2));
    const pt = (k, t) => { const a = k * 2 * Math.PI / n, r = rad(a, t); return [c[0] + Math.cos(a) * r, y0 + (y1 - y0) * t, c[2] + Math.sin(a) * r]; };
    for (let j = 0; j < rows; j++) { const q=(wet-y0)/(y1-y0);
      const t=k=>k<=4?q*k/4:q+(1-q)*(k-4)/(rows-4);
      const t0=t(j),t1=t(j+1),key=j===3?Wd('#947653'):j<3?tide:red;
      for (let k = 0; k < n; k++) batch.quad(key, pt(k, t0), pt(k + 1, t0), pt(k + 1, t1), pt(k, t1), [k * 0.6, t0 * (y1 - y0) / 2, (k + 1) * 0.6, t1 * (y1 - y0) / 2]); }
    for (let k = 0; k < n; k++) batch.tri(red, [c[0], y1, c[2]], pt(k, 1), pt(k + 1, 1)); };
  for (const su of [-1, 1]) { trunk(su * gap, 0, base, yL + lift(gap), T / 2 * 1.08, T / 2 * 0.86, 20, su * 1.7 + 2);
    { const p = P(su * gap, 0, yL + lift(gap) - 0.16); batch.box(deep, p[0], p[1], p[2], ux, uz, T / 2 * 1.02, 0.16, T / 2 * 1.02); }                       // the cap on the head of the pillar
    for (const sv of [-1, 1]) { const v = sv * H * 0.24, top = yTie - H * 0.1; trunk(su * gap, v, base, top, T * 0.27, T * 0.23, 12, su * 3 + sv);
      for (const side of [-1, 1]) q2(bark, P(su * gap - T * 0.55, v, top + 0.62), P(su * gap + T * 0.55, v, top + 0.62), P(su * gap + T * 0.55, v + side * T * 0.6, top + 0.2), P(su * gap - T * 0.55, v + side * T * 0.6, top + 0.2), [0, 0, T, 0.8]);   // its own small roof of bark
      { const p = P(su * gap, v, top + 0.1); batch.box(deep, p[0], p[1], p[2], ux, uz, T * 0.45, 0.1, T * 0.5); } }
    for (const yy of [yTie - H * 0.16, yTie - H * 0.32]) { const p = P(su * gap, 0, yy); batch.box(red, p[0], p[1], p[2], nx, nz, H * 0.24 + T * 0.45, 0.24, 0.17);                                        // the rails that tie the three together,
      for (const sv of [-1, 1]) for (const d of [-1, 1]) { const w = P(su * gap, sv * H * 0.24 + d * (T * 0.27 + 0.12), yy + 0.3); batch.box(deep, w[0], w[1], w[2], nx, nz, 0.14, 0.09, 0.1); } } }       // with their wedges
  // the tie beam through both pillars, with its wedges, and the strut and tablet over its middle
  { const p = P(0, 0, yTie); batch.box(red, p[0], p[1], p[2], ux, uz, gap + T * 1.05, 0.45, 0.3); for (const su of [-1, 1]) for (const d of [-1, 1]) { const w = P(su * gap + d * (T / 2 + 0.2), 0, yTie + 0.55); batch.box(deep, w[0], w[1], w[2], ux, uz, 0.22, 0.12, 0.2); } }
  { const y0 = yTie + 0.45, y1 = yL, p = P(0, 0, (y0 + y1) / 2); batch.box(red, p[0], p[1], p[2], ux, uz, 0.32, (y1 - y0) / 2, 0.22); const th = Math.min(2.6, y1 - y0 - 0.2), tw = th * 0.5, ym = (y0 + y1) / 2;
    for (const [sv, text] of [[-1, m.tablet || ''], [1, m.tabletBack || m.tablet || '']]) { const a = P(-sv * tw / 2, sv * 0.34, ym - th / 2), b = P(sv * tw / 2, sv * 0.34, ym - th / 2), c = P(sv * tw / 2, sv * 0.42, ym + th / 2), d = P(-sv * tw / 2, sv * 0.42, ym + th / 2);
      batch.quad(`tb|${text}`, a, b, c, d, [0, 0, 1, 1]); batch.quad(`tb|${text}`, d, c, b, a, [0, 1, 1, 0]); } }
  // the lintel: a lower and an upper timber swept up to the ends in one curve, deepening as they go, under a roof of bark
  { const S = 28, sec = u => { const e = Math.abs(u) / half, l = lift(u), k = 1 + 0.22 * e * e, y = yL + l; return { lo: [[-0.5, y], [0.5, y], [0.5, y + 0.78 * k], [-0.5, y + 0.78 * k]], up: [[-0.66, y + 0.78 * k], [0.66, y + 0.78 * k], [0.66, y + 1.4 * k], [-0.66, y + 1.4 * k]], roof: [[-1.0, y + 1.36 * k], [0, y + 1.4 * k + 0.4], [1.0, y + 1.36 * k]] }; };
    for (let i = 0; i < S; i++) { const u0 = -half + span * i / S, u1 = u0 + span / S, A = sec(u0), B = sec(u1);
      for (const [name, key, len] of [['lo', deep, 0.93], ['up', red, 1]]) { if (Math.abs(u0 + u1) / 2 > half * len) continue; for (let e = 0; e < 4; e++) { const a = A[name][e], b = A[name][(e + 1) % 4], c = B[name][(e + 1) % 4], d = B[name][e]; q2(key, P(u0, a[0], a[1]), P(u0, b[0], b[1]), P(u1, c[0], c[1]), P(u1, d[0], d[1]), [u0 / 2, 0, u1 / 2, 0.5]); } }
      for (let e = 0; e < 2; e++) { const a = A.roof[e], b = A.roof[e + 1], c = B.roof[e + 1], d = B.roof[e]; q2(bark, P(u0, a[0], a[1]), P(u0, b[0], b[1]), P(u1, c[0], c[1]), P(u1, d[0], d[1]), [u0, 0, u1, 1]); q2(black, P(u0, a[0], a[1] - 0.12), P(u0, b[0], b[1] - 0.12), P(u1, c[0], c[1] - 0.12), P(u1, d[0], d[1] - 0.12)); } }
    for (const su of [-1, 1]) { const E = sec(su * half), L = sec(su * half * 0.93); q2(red, P(su * half, E.up[0][0], E.up[0][1]), P(su * half, E.up[1][0], E.up[1][1]), P(su * half, E.up[2][0], E.up[2][1]), P(su * half, E.up[3][0], E.up[3][1])); q2(deep, P(su * half * 0.93, L.lo[0][0], L.lo[0][1]), P(su * half * 0.93, L.lo[1][0], L.lo[1][1]), P(su * half * 0.93, L.lo[2][0], L.lo[2][1]), P(su * half * 0.93, L.lo[3][0], L.lo[3][1]));
      batch.tri(black, P(su * half, E.roof[0][0], E.roof[0][1]), P(su * half, E.roof[1][0], E.roof[1][1]), P(su * half, E.roof[2][0], E.roof[2][1])); } }
  if(m.overSea){
    // End plates on the kasagi. The eastern end bears a sun, the
    // western end a crescent. Orient by world east, not camera direction.
    for(const su of [-1,1]){
      const moon=su*ux<0,v0=yL+rise+1.285;
      const pt=(v,y,r)=>P(su*(half+r),v,v0+y);
      const gold='c|#e4b756',patina='c|#816236';
      for(let k=0;k<24;k++){
        const arc=(i,inner,d)=>{
          const a=moon?(i/24-.5)*4.04:i/24*Math.PI*2;
          const v=moon?-.259*Math.cos(a):.247*Math.cos(a);
          return pt(inner?(moon?v+.139*Math.sin(i/24*Math.PI):0):v,inner&&!moon?0:.247*Math.sin(a),d);
        };
        q2(gold,arc(k,false,.03),arc(k+1,false,.03),arc(k+1,true,.03),arc(k,true,.03));
        q2(patina,arc(k,false,.003),arc(k+1,false,.003),arc(k+1,false,.03),arc(k,false,.03));
        if(moon)q2(patina,arc(k,true,.03),arc(k+1,true,.03),arc(k+1,true,.003),arc(k,true,.003));
      }
      for(const sv of [-1,1]){
        const p=P(su*gap,sv*H*.24,base);
        surface.solids?.as('post').circle(p[0],p[2],T*.27,yTie-H*.1-base,base);
      }
    }
  }
  surface.solids?.circle?.(...P(-gap, 0, 0).filter((_, i) => i !== 1), T / 2, H, base); surface.solids?.circle?.(...P(gap, 0, 0).filter((_, i) => i !== 1), T / 2, H, base);
  (scene.quiet ||= []).push({ x: cx, z: cz, r: m.quiet ?? 80 });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------
// kind 'temple-hall': the main hall of a great temple: a wide timber hall on a stone platform, rows of columns with plaster between them, great
// doors in the middle bays, and a tall tiled roof with deep, upturned eaves: hipped to a ridge, with a second, lower skirt of roof where the hall
// has one. It may have a stage built out in front on a lattice of tall posts (the hall of a temple on a hillside).
//
//   width, depth, height   plan (width is the front) and height to the ridge, in metres       facing   the way the front looks, degrees from north
//   tiers     1 | 2: 2 gives the lower skirt of roof           ridge     length of the ridge as a share of the width (0.4)
//   figure                 { height }: a great seated figure of bronze seen through the middle doors (otherwise a gilded shrine)
//   openFront              true: the front row of columns stands free, the wall and doors set back behind it
//   karahafu               { width, rise, porch, reach, gilt }: a cusped gable in the middle of the front eaves, on a porch of its own if asked
//   wood, plaster, roof    colours; roofStyle 'kawara' | 'bark'  shibi     true: a gilded fin at each end of the ridge
//   stage     { reach, width }: a railed stage in front, standing on posts that go down to the ground wherever it is
registerBuilder('temple-hall', (m, tools) => {
  const { batch, surface, site, replace, scene } = tools; for (const part of site.near) replace(part);
  const cx = site.x, cz = site.z, f = (m.facing ?? 180) * Math.PI / 180, nx = Math.sin(f), nz = -Math.cos(f), ux = -nz, uz = nx;                      // n: out of the front; u: along it
  const P = (u, v, y) => [cx + ux * u + nx * v, y, cz + uz * u + nz * v], box = (key, u, v, y, hu, hy, hv) => { const p = P(u, v, y); batch.box(key, p[0], p[1], p[2], ux, uz, hu, hy, hv); };
  const quad2 = (key, A, B, Cq, Dq, uv) => batch.quad(key, A, B, Cq, Dq, uv);
  const W = m.width || 36, D = m.depth || 30, H = m.height || 18, two = (m.tiers || 1) === 2, wood = (m.paint ? Vm : Wd)(m.wood || '#5a3c2c'), plaster = `p|${m.plaster || '#ece6d8'}`, roofKey = m.roofStyle === 'bark' ? `r|slate|${m.roof || '#4b4037'}` : `r|kawara|${m.roof || '#565a5e'}`;
  const ground = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([i, j]) => { const p = P(i * W / 2, j * D / 2, 0); return surface.heightAt(p[0], p[2]); })), plat = Math.min(1.6, H * 0.04), floor = ground + plat;
  // the stone platform: a plinth course, the wall of dressed stone, and a capping course that oversails it; and a flight of steps between
  // cheek stones up to the middle doors
  if (!m.stage) { const pw = W / 2 + 2.2, pd = D / 2 + 2.2; box('g|#a8a397', 0, 0, ground + plat / 2 - 0.4, pw, plat / 2 + 0.4, pd); box('g|#8f8a7e', 0, 0, ground + 0.02, pw + 0.12, 0.13, pd + 0.12); box('g|#bcb7a9', 0, 0, ground + plat - 0.08, pw + 0.16, 0.09, pd + 0.16);
    const sw = Math.min(W * 0.16, 6.5), n = Math.max(2, Math.ceil(plat / 0.19)), rise = plat / n, tread = 0.36;
    for (let k = 0; k < n; k++) box(k % 2 ? 'g|#b5b0a2' : 'g|#aba698', 0, pd + 0.16 + tread * (k + 0.5), ground + (plat - rise * (k + 1)) / 2 - 0.2, sw, (plat - rise * (k + 1)) / 2 + 0.2 + rise / 2, tread / 2);
    for (const su of [-1, 1]) { box('g|#9d988b', su * (sw + 0.28), pd + 0.16 + tread * n / 2, ground + plat * 0.32 - 0.2, 0.28, plat * 0.32 + 0.2, tread * n / 2 + 0.1); box('g|#bcb7a9', su * (sw + 0.28), pd + 0.16 + tread * n * 0.28, ground + plat * 0.82, 0.3, plat * 0.2, tread * n * 0.28); } }
  const roof = (iw, id, yTop, ow, od, yEave) => templeRoof(batch, P, { iw, id, yTop, ow, od, yEave, roofKey, fascia: C('#3b3e41'), soffit: wood, rafter: C('#e8e2d2'), lift: Math.min(1.8, H * 0.045), thick: 0.35 });
  // a storey of the hall: columns round it, plaster between, a beam at the head, doors in the middle bays of the front
  const storey = (hw, hd, y0, h, bays, doors) => { const r = Math.max(0.22, Math.min(0.6, h * 0.045));
    for (const [du, dv] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const along = du === 0, len = along ? hw : hd, colOut = along ? hd : hw, deep = along && dv > 0 && m.openFront && doors ? Math.min(5, hd * 0.3) : 0, out = colOut - deep, n = along ? bays : Math.max(3, Math.round(bays * hd / hw));
      const way = along && dv > 0 && doors && n % 2 === 1, ow = len / n - r - 0.12, oh = y0 + r + h * 0.56;                 // the open doorway in the middle of the front
      if (way) { const v = out - 0.2, seg = (a, b, ya, yb) => quad2(plaster, P(a, v, yb), P(b, v, yb), P(b, v, ya), P(a, v, ya), [a / 2, ya / 2, b / 2, yb / 2]); seg(-len, -ow, y0, y0 + h); seg(ow, len, y0, y0 + h); seg(-ow, ow, oh, y0 + h);
        // and what is seen through it: the dim of the hall, the dais, the gilded shrine (or the great figure) and the lamps burning before it
        const dp = Math.min(7, hd * 0.55), vb = v - dp, dim = C('#191310'), dimmer = C('#0f0b09'), gilt = 'au|#c99a2e', flame = 'gl|#ffc56e', iw = Math.min(len * 0.6, ow * 2.4), ih = Math.min(h - 2 * r, (oh - y0) * 1.5);
        quad2(dimmer, P(-iw, vb, y0 + ih), P(iw, vb, y0 + ih), P(iw, vb, y0), P(-iw, vb, y0)); for (const su of [-1, 1]) quad2(dim, P(su * iw, v - 0.3, y0 + ih), P(su * iw, vb, y0 + ih), P(su * iw, vb, y0), P(su * iw, v - 0.3, y0));
        quad2(dim, P(-iw, v - 0.3, y0 + ih), P(iw, v - 0.3, y0 + ih), P(iw, vb, y0 + ih), P(-iw, vb, y0 + ih)); quad2(C('#2a1d16'), P(-iw, v, y0 + 0.03), P(iw, v, y0 + 0.03), P(iw, vb, y0 + 0.03), P(-iw, vb, y0 + 0.03));
        for (const su of [-1, 1]) { quad2(dim, P(su * ow, v - 0.3, y0 + ih), P(su * iw, v - 0.3, y0 + ih), P(su * iw, v - 0.3, y0), P(su * ow, v - 0.3, y0)); } quad2(dim, P(-ow, v - 0.3, y0 + ih), P(ow, v - 0.3, y0 + ih), P(ow, v - 0.3, oh), P(-ow, v - 0.3, oh));
        const va = vb + dp * 0.3, s = Math.min(1.6, (oh - y0) / 5.5); box(C('#3a1512'), 0, va, y0 + 0.45 * s, ow * 0.95, 0.45 * s, dp * 0.22); box(gilt, 0, va + dp * 0.22, y0 + 0.92 * s, ow * 0.95, 0.03, 0.03);
        if (m.figure) { const c = P(0, va - 0.2, 0), fh = Math.min(ih * 0.86, m.figure.height || 15), k = fh / 10;                                                       // a great seated figure of bronze, a gilded halo behind it
          lathe(batch, C('#3d3a30'), c[0], c[2], [[3.3, 0], [3.5, 0.5], [3.3, 1.2], [2.4, 2.0], [1.9, 3.0], [2.0, 4.6], [1.75, 5.9], [0.75, 6.5], [0.7, 6.9], [1.0, 7.4], [1.05, 8.3], [0.8, 9.1], [0.35, 9.5], [0.3, 9.9], [0, 10]].map(([a, b]) => [a * k, y0 + 0.9 * s + b * k]), 16);
          lathe(batch, C('#4a3526'), c[0], c[2], [[4.2 * k, y0 + 0.9 * s], [3.6 * k, y0 + 0.9 * s + 0.01]], 16); const hc = P(0, va - 0.2 - 2.4 * k, y0 + 0.9 * s + 5.6 * k); plate(batch, gilt, hc, ux, uz, Array.from({ length: 14 }, (_, q) => [Math.cos(q / 14 * 6.283) * 3.9 * k, Math.sin(q / 14 * 6.283) * 4.6 * k]), 0.1); }
        else { box(gilt, 0, va - dp * 0.05, y0 + (0.9 + 1.3) * s, ow * 0.42, 1.3 * s, dp * 0.1); box(dimmer, 0, va + dp * 0.06, y0 + (0.9 + 1.2) * s, ow * 0.3, 1.0 * s, 0.03); box(gilt, 0, va - dp * 0.05, y0 + (0.9 + 2.75) * s, ow * 0.55, 0.12 * s, dp * 0.16);
          for (const su of [-1, 1]) box(gilt, su * ow * 0.42, va - dp * 0.05, y0 + (0.9 + 1.3) * s, 0.07 * s, 1.3 * s, 0.07 * s); }
        for (const su of [-1, 1]) for (const [fu, fv, fy] of [[0.6, 0.3, 1.5], [0.82, 0.18, 1.15]]) { box(C('#5a4320'), su * ow * fu, va + dp * fv, y0 + fy * s * 0.5, 0.05 * s, fy * s * 0.5, 0.05 * s); box(flame, su * ow * fu, va + dp * fv, y0 + fy * s + 0.11 * s, 0.07 * s, 0.11 * s, 0.07 * s); } }
      else if (along) quad2(plaster, P(-len, dv * (out - 0.2), y0 + h), P(len, dv * (out - 0.2), y0 + h), P(len, dv * (out - 0.2), y0), P(-len, dv * (out - 0.2), y0), [0, 0, len / 2, h / 2]); else quad2(plaster, P(du * (out - 0.2), -len, y0 + h), P(du * (out - 0.2), len, y0 + h), P(du * (out - 0.2), len, y0), P(du * (out - 0.2), -len, y0), [0, 0, len / 2, h / 2]);
      for (let k = 0; k <= n; k++) { const t = -len + 2 * len * k / n; const q = along ? P(t, dv * colOut, 0) : P(du * colOut, t, 0); column(batch, wood, q[0], q[2], y0, y0 + h, r * 1.12, 10); if (deep) { const q2 = P(t, dv * out, 0); column(batch, wood, q2[0], q2[2], y0, y0 + h, r * 1.12, 10); } }
      if (deep) { quad2(wood, P(-len, out, y0 + h - 2 * r), P(len, out, y0 + h - 2 * r), P(len, colOut, y0 + h - 2 * r), P(-len, colOut, y0 + h - 2 * r), [0, 0, len / 2, deep / 2]); box(wood, 0, colOut, y0 + h - r, len + r, r, r * 0.8); for (let k = 0; k <= n; k++) box(wood, -len + 2 * len * k / n, (out + colOut) / 2, y0 + h - 2.4 * r, r * 0.5, r * 0.6, deep / 2); }      // the open front: its ceiling, its beams
      // dirt: splashed up from the ground at the foot of the wall, and run down from under the beams
      { const gp = (t, y) => along ? P(t, dv * (out - 0.17), y) : P(du * (out - 0.17), t, y); batch.quad('d|ground', gp(-len, y0 + 1.0), gp(len, y0 + 1.0), gp(len, y0), gp(-len, y0), [0, 0, len * 2 / 3.1, 1]); batch.quad('d|ground', gp(len, y0 + 1.0), gp(-len, y0 + 1.0), gp(-len, y0), gp(len, y0), [0, 0, len * 2 / 3.1, 1]);
        batch.quad('d|drip', gp(-len, y0 + h - r), gp(len, y0 + h - r), gp(len, y0 + h - r - Math.min(2.2, h * 0.3)), gp(-len, y0 + h - r - Math.min(2.2, h * 0.3)), [0, 0, len * 2 / 3.4, 1]); { const g2 = (t, y) => along ? P(t, dv * (out - 0.165), y) : P(du * (out - 0.165), t, y), hh = Math.min(4.5, h * 0.55); batch.quad('d|drip', g2(-len, y0 + h - r), g2(len, y0 + h - r), g2(len, y0 + h - r - hh), g2(-len, y0 + h - r - hh), [0.37, 0, 0.37 + len * 2 / 5.3, 1]); batch.quad('d|drip', g2(len, y0 + h - r), g2(-len, y0 + h - r), g2(-len, y0 + h - r - hh), g2(len, y0 + h - r - hh), [0.37, 0, 0.37 + len * 2 / 5.3, 1]); } batch.quad('d|drip', gp(len, y0 + h - r), gp(-len, y0 + h - r), gp(-len, y0 + h - r - Math.min(2.2, h * 0.3)), gp(len, y0 + h - r - Math.min(2.2, h * 0.3)), [0, 0, len * 2 / 3.4, 1]); }
      for (const [yy, th] of [[y0 + h - r, r], [y0 + h * 0.6, r * 0.5], [y0 + r * 0.5, r * 0.5]]) { if (along) box(wood, 0, dv * out, yy, len + r, th, r * 0.8); else box(wood, du * out, 0, yy, r * 0.8, th, len + r); }
      // what fills each bay: in the middle of the front, doors of framed panels (the middle pair standing open); elsewhere a window of upright
      // bars over the plaster, in every other bay round the sides and the back
      { const leaf = C(m.paint ? '#8f2f20' : '#4a3226'), rail = C(m.paint ? '#6f2318' : '#33221a'), green = C('#4c6650'), dark = C('#1d1613'), gilt = 'au|#c99a2e';
        const pane = (t, depth, y, ht, hy, key) => { if (along) box(key, t, dv * (out - depth), y, ht, hy, 0.035); else box(key, du * (out - depth), t, y, 0.035, hy, ht); };
        for (let k = 0; k < n; k++) { const off = Math.abs(k - (n - 1) / 2), door = along && dv > 0 && doors && off <= doors / 2 - 0.5, t = -len + 2 * len * (k + 0.5) / n, bw = len / n - r - 0.12, dh = h * 0.56;
          if (door) { if (off >= 0.4) pane(t, 0.16, y0 + r + dh / 2, bw, dh / 2, dark); pane(t, 0.1, y0 + r + dh + 0.1, bw + 0.05, 0.1, rail);
            if (off < 0.4) { for (const sd of [-1, 1]) { const q = P(t + sd * (bw - 0.06), out + bw * 0.42, y0 + r + dh / 2); batch.box(leaf, q[0], q[1], q[2], ux, uz, 0.05, dh / 2, bw * 0.46); for (const fy of [0.08, 0.5, 0.92]) batch.box(rail, q[0] - sd * ux * 0.06, y0 + r + dh * fy, q[2] - sd * uz * 0.06, ux, uz, 0.03, 0.07, bw * 0.46); } }                       // the open pair, folded back
            else for (const sd of [-1, 1]) { const tc = t + sd * bw / 2; pane(tc, 0.1, y0 + r + dh / 2, bw / 2 - 0.03, dh / 2, leaf); for (const fy of [0.05, 0.32, 0.6, 0.95]) pane(tc, 0.06, y0 + r + dh * fy, bw / 2 - 0.03, 0.06, rail); for (const fx of [-1, 0, 1]) pane(tc + fx * (bw / 2 - 0.09), 0.06, y0 + r + dh / 2, 0.05, dh / 2, rail);
              for (const fy of [0.32, 0.6]) for (const fx of [-0.5, 0.5]) pane(tc + fx * (bw / 2 - 0.09), 0.03, y0 + r + dh * fy, 0.045, 0.045, gilt); } }                                                  // a shut pair: stiles, rails, and gilt studs
          else if ((along && dv > 0 && doors) || k % 2 === (n % 2 ? 1 : 0)) { const wy = y0 + h * 0.4, wh = h * 0.13, bars = Math.max(5, Math.round(bw * 2 / 0.3));
            pane(t, 0.14, wy, bw * 0.86, wh, dark); for (const sy of [-1, 1]) pane(t, 0.08, wy + sy * (wh + 0.06), bw * 0.86 + 0.08, 0.07, rail); for (const sx of [-1, 1]) pane(t + sx * (bw * 0.86 + 0.04), 0.08, wy, 0.06, wh + 0.1, rail);
            for (let g = 0; g < bars; g++) pane(t - bw * 0.86 + 2 * bw * 0.86 * (g + 0.5) / bars, 0.09, wy, Math.min(0.06, bw * 0.86 / bars * 0.5), wh, green); } } }
      // the bracket course
      { const bs = Math.max(0.14, Math.min(0.42, h * 0.035)); for (let k = 0; k <= n; k++) { const t = -len + 2 * len * k / n; if (along) bracketSet(box, wood, t, dv * colOut, y0 + h, 0, dv, bs); else bracketSet(box, wood, du * out, t, y0 + h, du, 0, bs); }
        const o = colOut + bs * 3.9, yy = y0 + h + bs * 3.7; if (along) box(wood, 0, dv * o, yy, len + o - colOut, 0.09, 0.12); else box(wood, du * o, 0, yy, 0.12, 0.09, len + o - colOut); } } };
  const over = Math.max(3, Math.min(6.5, W * 0.11));
  if (two) { const h1 = H * 0.3, y1 = floor + h1, h2 = H * 0.2, inset = W * 0.07, y2 = y1 + H * 0.1 + h2;
    storey(W / 2, D / 2, floor, h1, 7, 3); roof(W / 2 - inset + 0.3, D / 2 - inset + 0.3, y1 + H * 0.12, W / 2 + over, D / 2 + over, y1 + 0.5);
    storey(W / 2 - inset, D / 2 - inset, y1 + H * 0.1, h2, 7, 0);
    { const p = P(0, D / 2 - inset + 0.3, y1 + H * 0.1 + h2 * 0.5); batch.box(C('#241b15'), p[0], p[1], p[2], ux, uz, W * 0.06, h2 * 0.3, 0.08); }                // the window high in the front, through which the face of the Buddha is seen
    roof(W * (m.ridge ?? 0.4) / 2, 0.25, floor + H - plat, W / 2 - inset + over, D / 2 - inset + over, y2 + 0.5);
  } else { const h1 = H * 0.42; storey(W / 2, D / 2, floor, h1, 9, 3); roof(W * (m.ridge ?? 0.45) / 2, 0.25, floor + H - plat, W / 2 + over, D / 2 + over, floor + h1 + 0.5); }
  (scene.clear ||= []).push({ x: cx, z: cz, r: Math.hypot(W / 2 + 4, D / 2 + 7) });                       // no tree grows on the platform or against the hall
  // stone lanterns in pairs down the way to the front
  // A court laid in bands of two colours running towards the hall (the Una of Shuri Castle: red and cream tiles, with a straight red way up the
  // middle): `court: { width, depth, stripe, colours: [a, b], way }`. Each band is laid on the ground as it lies.
  if (m.court) { const cw = m.court.width || 40, cd = m.court.depth || 42, sw = m.court.stripe || 2, cols = m.court.colours || ['#b4573f', '#d8ccb4'], v0 = D / 2 + (m.court.gap ?? 3), n = Math.round(cw / sw);
    const G = (u, v, lift) => { const p = P(u, v, 0); p[1] = surface.heightAt(p[0], p[2]) + lift; return p; };
    // the court is open ground: a map building whose middle lies in it (a shed drawn across the Una while the hall was being rebuilt) is left out
    for (const q of tools.info || []) { const u = (q.x - cx) * ux + (q.z - cz) * uz, v = (q.x - cx) * nx + (q.z - cz) * nz; if (Math.abs(u) < cw / 2 - 2 && v > v0 + 1 && v < v0 + cd - 6) replace(q); }
    for (let k = 0; k < n; k++) { const u0 = -cw / 2 + k * sw, u1 = u0 + sw; for (let v = v0; v < v0 + cd - 0.01; v += 3) batch.quad(`c|${cols[k % 2]}`, G(u0, v, 0.12), G(u1, v, 0.12), G(u1, Math.min(v + 3, v0 + cd), 0.12), G(u0, Math.min(v + 3, v0 + cd), 0.12)); }
    if (m.court.way) for (let v = v0; v < v0 + cd - 0.01; v += 3) batch.quad(`c|${cols[0]}`, G(-m.court.way / 2, v, 0.14), G(m.court.way / 2, v, 0.14), G(m.court.way / 2, Math.min(v + 3, v0 + cd), 0.14), G(-m.court.way / 2, Math.min(v + 3, v0 + cd), 0.14)); }
  // Stone lanterns stand in pairs along the approach. A pair is set only where both can stand: clear of other buildings (by 5 m) and of ponds.
  // Where one side is taken the other is left out too, and no further pairs follow beyond a building that stands in the approach.
  if (!m.stage && m.lanterns !== false) { const clear = p => ![[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5], [3.5, 3.5], [-3.5, 3.5], [3.5, -3.5], [-3.5, -3.5]].some(([ox, oz]) => surface.classAt(p[0] + ox, p[2] + oz) === 30 || surface.wet?.at?.(p[0] + ox, p[2] + oz));
    for (let v = D / 2 + 9; v <= D / 2 + 34; v += 8) { const pair = [-1, 1].map(su => P(su * 5.6, v, 0)); if (!pair.every(clear) || !clear(P(0, v, 0))) break;
      for (const p of pair) { const g = surface.heightAt(p[0], p[2]); stoneLantern(batch, p[0], g, p[2], ux, uz, Math.min(3.2, 2.1 + H * 0.02)); surface.solids?.circle?.(p[0], p[2], 0.45, 2.3, g); } } }
  // a cusped gable in the middle of the front eaves (with a porch on its own pillars under it, if asked)
  if (m.karahafu) { const kh = m.karahafu, hw = (kh.width || W * 0.2) / 2, eave = floor + H * (two ? 0.3 : 0.42) + 0.5, out = kh.porch ? (kh.reach || 2.5) : 0.35, vF = D / 2 + over + out, trim = 'au|#d8a82c';
    cuspedGable(batch, P, { hw, vFront: vF, vBack: D / 2 + over - Math.min(over * 0.8, 4.5), yBase: eave + (kh.lift || 0), rise: kh.rise || hw * 0.55, roofKey, wood, trim, panel: kh.gilt ? trim : plaster });
    if (kh.porch) { for (const su of [-1, 1]) { const p = P(su * (hw - 0.45), vF - 0.5, 0); column(batch, wood, p[0], p[2], floor - plat * 0.4, eave + (kh.lift || 0) - 0.3, 0.3, 12); for (const t of [0.12, 0.5, 0.86]) lathe(batch, trim, p[0], p[2], [[0.32, floor + (eave - floor) * t], [0.32, floor + (eave - floor) * t + 0.14]], 12); }
      box('g|#a8a397', 0, D / 2 + (over + out) / 2 + 1, ground + plat / 2 - 0.4, hw + 0.8, plat / 2 + 0.4, (over + out) / 2 + 0.2); for (let k = 0; k < 4; k++) box('g|#b5b0a2', 0, D / 2 + over + out + 1.3 + k * 0.42, ground + plat * (0.8 - k * 0.22), hw + 0.8, plat * 0.11, 0.21); } }
  // a great lantern hung under the front eaves, before the middle doors
  if (m.lantern) { const p = P(0, m.openFront ? D / 2 - Math.min(5, D / 2 * 0.3) / 2 : D / 2 + (m.lantern.width || 4.5) / 2 + 0.5, 0); greatLantern(batch, { x: p[0], z: p[2], nx, nz, top: floor + H * (two ? 0.3 : 0.42) - 0.5, ...m.lantern }); }
  // the ridge, and the gilded fins at its ends
  { const top = floor + H - plat, rl = W * (m.ridge ?? (two ? 0.4 : 0.45)) / 2; box(C('#44474a'), 0, 0, top + 0.35, rl + 0.4, 0.45, 0.35); box(C('#34373a'), 0, 0, top + 0.9, rl + 0.5, 0.12, 0.45);
    for (const su of [-1, 1]) { const O = P(su * (rl + 0.25), 0, top + 0.95), k = Math.max(0.8, Math.min(1.5, H * 0.03));
      if (m.shibi) plate(batch, 'au|#d8a82c', O, -su * ux, -su * uz, [[-0.2, 0], [1.3, 0], [1.3, 0.8], [1.05, 1.7], [0.55, 2.45], [-0.15, 2.9], [-0.55, 2.85], [-0.2, 2.3], [0.1, 1.5], [-0.2, 0.8]].map(([a, b]) => [a * k, b * k]), 0.5 * k);       // the gilded fins: tails curling in over the ridge
      else if (roofKey.startsWith('r|kawara')) ogreTile(batch, P(su * (rl + 0.55), 0, top + 0.1), su * ux, su * uz, Math.max(1, Math.min(2.2, H * 0.06))); } }
  // the stage: boards and a railing, on tall posts tied together by rails, going down to whatever ground is under each
  if (m.stage) { const reach = m.stage.reach || 10, sw = (m.stage.width || W * 0.9) / 2, v0 = D / 2, v1 = v0 + reach, old = Wd('#5b4838'), grey = Wd('#75675a'), deck = floor - 0.02;
    const hAt = (u, v) => { const p = P(u, v, 0); return surface.heightAt(p[0], p[2]); }, col = (u, v, y0, y1, r, key = old) => { const p = P(u, v, 0); column(batch, key, p[0], p[2], y0, y1, r, 10); };
    // the boards, laid one by one out from the hall, no two quite the same grey
    { const n = Math.round(sw * 2 / 0.34); for (let k = 0; k < n; k++) { const u = -sw + (k + 0.5) * 2 * sw / n; box(k % 3 === 1 ? grey : (k % 5 === 2 ? Wd('#6a5a4c') : Wd('#665445')), u, (v0 + v1) / 2, deck - 0.05 - (k % 2) * 0.006, sw / n - 0.012, 0.05, reach / 2); }
      box(old, 0, v1 + 0.08, deck - 0.14, sw + 0.16, 0.16, 0.1); for (const su of [-1, 1]) box(old, su * (sw + 0.08), (v0 + v1) / 2, deck - 0.14, 0.1, 0.16, reach / 2); }
    // the railing: posts with caps, three rails, the top one running past the corners
    { const edge = [[-sw, v0, -sw, v1], [-sw, v1, sw, v1], [sw, v1, sw, v0]]; for (const [a, b, c, d] of edge) { const len = Math.hypot(c - a, d - b), n = Math.max(2, Math.round(len / 1.7));
        for (let k = 0; k <= n; k++) { const u = a + (c - a) * k / n, v = b + (d - b) * k / n; box(old, u, v, deck + 0.52, 0.07, 0.52, 0.07); box(grey, u, v, deck + 1.08, 0.1, 0.04, 0.1); }
        const mu = (a + c) / 2, mv = (b + d) / 2, alongU = b === d; for (const [hgt, th, ext] of [[0.96, 0.055, 0.35], [0.6, 0.035, 0], [0.24, 0.035, 0]]) box(old, mu, mv, deck + hgt, alongU ? len / 2 + ext : th, th, alongU ? th : len / 2 + ext); } }
    // the great posts under it all, down to whatever ground is under each: under the stage and under as much of the hall as hangs over the slope,
    // tied both ways by rails that run through them and out the far side, each rail under its own little board against the rain
    { const cols = Math.max(4, Math.round(sw * 2 / 3.6)), vs = []; for (let v = v1 - 0.5; v > -D / 2 + 0.5; v -= 3.4) vs.push(v); const us = []; for (let i = 0; i <= cols; i++) us.push(-sw + 0.5 + (2 * sw - 1) * i / cols);
      const foot = us.map(u => vs.map(v => hAt(u, v) - 0.4)), stands = (i, j) => floor - foot[i][j] > 0.9;
      us.forEach((u, i) => vs.forEach((v, j) => { if (!stands(i, j)) return; col(u, v, foot[i][j], deck - 0.1, 0.33); box('g|#8f8a7e', u, v, foot[i][j] + 0.42, 0.46, 0.06, 0.46);
        for (let y = deck - 2.0, lvl = 0; y > foot[i][j] + 1.0; y -= 2.3, lvl++) {
          if (i < cols && stands(i + 1, j) && foot[i + 1][j] < y - 0.4) { const du = (us[i + 1] - u) / 2; box(old, u + du, v, y, du + (i === 0 || i === cols - 1 ? 0.55 : 0), 0.15, 0.1); box(grey, u + du, v, y + 0.19, du + 0.3, 0.025, 0.2); }
          if (j < vs.length - 1 && stands(i, j + 1) && foot[i][j + 1] < y - 0.75) { const dv = (vs[j + 1] - v) / 2; box(old, u, v + dv, y - 0.35, 0.1, 0.15, Math.abs(dv) + (j === 0 ? 0.55 : 0)); box(grey, u, v + dv, y - 0.16, 0.2, 0.025, Math.abs(dv) + 0.3); }
          for (const d of [-1, 1]) box(grey, u + d * 0.42, v, y + 0.02, 0.07, 0.06, 0.12); } })); }
    // the two wings that stand forward at either end of the stage, each under its own gable of bark
    { const ww = Math.min(6, W * 0.16), wl = reach * 0.62; for (const su of [-1, 1]) { const uc = su * (sw + ww / 2 + 0.2), vc = v0 + wl / 2, P2 = (a, b, y) => P(uc + b, vc + a, y), wh = Math.min(4.2, H * 0.24);
        box(Wd('#665445'), uc, vc, deck - 0.06, ww / 2, 0.06, wl / 2);
        for (const a of [-1, 0, 1]) for (const b of [-1, 1]) { const u = uc + b * (ww / 2 - 0.2), v = vc + a * (wl / 2 - 0.2); col(u, v, deck, deck + wh, 0.17, wood); const g = hAt(u, v) - 0.4; if (floor - g > 0.9) col(u, v, g, deck - 0.1, 0.3); }
        for (const b of [-1, 1]) { box(wood, uc + b * (ww / 2 - 0.2), vc, deck + wh - 0.14, 0.09, 0.14, wl / 2); box(old, uc + b * (ww / 2 - 0.2), vc, deck + 0.9, 0.05, 0.05, wl / 2); }
        gableRoof(batch, P2, { hw: wl / 2 + 0.9, hd: ww / 2 + 1.1, wall: wl / 2 - 0.2, wd: ww / 2 - 0.2, yTop: deck + wh + ww * 0.36, yEave: deck + wh + 0.1, roofKey, fascia: C('#33291f'), soffit: wood, plaster, wood, rafter: null, thick: 0.22 }); } } }
  surface.solids?.circle?.(cx, cz, Math.min(W, D) / 2, H, ground);
  (scene.quiet ||= []).push({ x: cx, z: cz, r: m.quiet ?? 110 });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------
// kind 'temple-gate': a great two-storey gate of a temple: three bays wide, the middle one open to walk through (a great lantern hangs in it), the
// side bays closed with grilles (the guardian figures stand behind them), a railed gallery above, and a tall tiled roof.
//
//   width, depth, height   metres (height to the ridge)        facing   the way one walks through it, degrees from north
//   wood, plaster, roof    colours                              lantern  { height, width, colour, text, back }: omit for none (text is written down the front, back down the back)
//   storeys                2 (default) or 1: a gate of one storey under one roof
registerBuilder('temple-gate', (m, tools) => {
  const { batch, surface, site, replace, scene } = tools; for (const part of site.near) replace(part);
  const cx = site.x, cz = site.z, f = (m.facing ?? 180) * Math.PI / 180, nx = Math.sin(f), nz = -Math.cos(f), ux = -nz, uz = nx;
  const P = (u, v, y) => [cx + ux * u + nx * v, y, cz + uz * u + nz * v], box = (key, u, v, y, hu, hy, hv) => { const p = P(u, v, y); batch.box(key, p[0], p[1], p[2], ux, uz, hu, hy, hv); };
  const quad2 = (key, A, B, Cq, Dq, uv) => batch.quad(key, A, B, Cq, Dq, uv);
  const W = m.width || 21, D = m.depth || 8, H = m.height || 22.7, wood = Vm(m.wood || '#b5432b'), nb = m.bays === 5 ? 5 : 3, open = nb === 5 ? 3 : 1, pw = W * open / (2 * nb), gable = m.roofForm === 'gable', plaster = `p|${m.plaster || '#efe9da'}`, roofKey = `r|kawara|${m.roof || '#5a5e62'}`;
  const ground = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = P(i * W / 2, j * D / 2, 0); return surface.heightAt(p[0], p[2]); })), floor = ground + 0.5;
  box('g|#a8a397', 0, 0, ground + 0.1, W / 2 + 1.5, 0.4, D / 2 + 1.5);
  const one = m.storeys === 1, h1 = H * (one ? 0.55 : 0.34), y1 = floor + h1, h2 = H * 0.17, inset = W * 0.06, y2 = y1 + H * 0.1, over = Math.max(2.6, W * 0.16), r = Math.max(0.3, W * 0.02);
  const roof = (iw, id, yTop, ow, od, yEave) => templeRoof(batch, P, { iw, id, yTop, ow, od, yEave, roofKey, fascia: C('#3b3e41'), soffit: wood, rafter: C('#e8e2d2'), lift: Math.min(1.3, H * 0.05), thick: 0.28 });
  // lower storey: a row of round columns front and back; the outer bays closed (grilles, the guardian figures behind them), the middle open
  for (const sv of [-1, 1]) { for (let k = 0; k <= nb; k++) { const u = -W / 2 + W * k / nb, p = P(u, sv * D / 2, 0); column(batch, wood, p[0], p[2], floor, y1, r * 1.15); box('g|#a8a397', u, sv * D / 2, floor + 0.09, r * 1.6, 0.09, r * 1.6); bracketSet(box, wood, u, sv * D / 2, y1, 0, sv, r * 0.55); surface.solids?.circle?.(p[0], p[2], r + 0.15, h1, ground); }
    box(wood, 0, sv * D / 2, y1 - r, W / 2 + r, r, r * 0.8); box(wood, 0, sv * D / 2, floor + h1 * 0.87, W / 2, r * 0.5, r * 0.6);
    for (let b = 0; b < nb; b++) { if (Math.abs(b - (nb - 1) / 2) <= (open - 1) / 2) continue; const u0 = -W / 2 + W * (b + 0.5) / nb, bw = W / (2 * nb) - r, bars = Math.max(5, Math.round(bw * 2 / 0.42));
      quad2(plaster, P(u0 - bw, sv * (D / 2 - 0.15), floor + h1 * 0.87), P(u0 + bw, sv * (D / 2 - 0.15), floor + h1 * 0.87), P(u0 + bw, sv * (D / 2 - 0.15), floor), P(u0 - bw, sv * (D / 2 - 0.15), floor));
      box(wood, u0, sv * (D / 2 - 0.1), floor + h1 * 0.09, bw, h1 * 0.09, 0.08); box(C('#1f2420'), u0, sv * (D / 2 - 0.12), floor + h1 * 0.42, bw, h1 * 0.24, 0.03); box(wood, u0, sv * (D / 2 - 0.08), floor + h1 * 0.66, bw, 0.07, 0.07);          // a red dado, the dark of the niche, a rail
      for (let g = 0; g < bars; g++) box(wood, u0 - bw + 2 * bw * (g + 0.5) / bars, sv * (D / 2 - 0.05), floor + h1 * 0.42, 0.05, h1 * 0.24, 0.05); } }     // the grille
  for (const su of [-1, 1]) { quad2(plaster, P(su * W / 2, -D / 2, y1), P(su * W / 2, D / 2, y1), P(su * W / 2, D / 2, floor), P(su * W / 2, -D / 2, floor)); quad2(plaster, P(su * pw, -D / 2, floor + h1 * 0.87), P(su * pw, D / 2, floor + h1 * 0.87), P(su * pw, D / 2, floor), P(su * pw, -D / 2, floor));
    box(wood, su * pw, 0, floor + h1 * 0.09, 0.06, h1 * 0.09, D / 2); box(wood, su * W / 2, 0, floor + h1 * 0.09, 0.06, h1 * 0.09, D / 2);
    if (open > 1) for (const sv of [-1, 1]) { const p = P(su * W / (2 * nb), sv * D / 2, 0); }
    surface.solids?.segment?.(...P(su * pw, -D / 2, 0).filter((_, i) => i !== 1), ...P(su * W / 2, -D / 2, 0).filter((_, i) => i !== 1), 0.3, h1, ground); surface.solids?.segment?.(...P(su * pw, D / 2, 0).filter((_, i) => i !== 1), ...P(su * W / 2, D / 2, 0).filter((_, i) => i !== 1), 0.3, h1, ground); }
  quad2(Wd('#6a5240'), P(-W / 2, D / 2, y1 - 2 * r), P(W / 2, D / 2, y1 - 2 * r), P(W / 2, -D / 2, y1 - 2 * r), P(-W / 2, -D / 2, y1 - 2 * r));                                                   // the ceiling of the passage
  // a gate of one storey carries its one great roof straight on the columns
  if (one && gable) gableRoof(batch, P, { hw: W / 2 + over * 0.55, hd: D / 2 + over, wall: W / 2, wd: D / 2, yTop: floor + H - 0.9, yEave: y1 + r * 2.2, roofKey, fascia: C('#3b3e41'), soffit: wood, plaster, wood, rafter: C('#e8e2d2') });
  else if (one) { roof(W * 0.8 / 2, 0.2, floor + H - 0.5, W / 2 + over, D / 2 + over, y1 + r * 2.2); box(C('#44474a'), 0, 0, floor + H - 0.2, W * 0.4 + 0.3, 0.35, 0.3); }
  else roof(W / 2 - inset + 0.2, D / 2 - inset * 0.6 + 0.2, y1 + H * 0.12, W / 2 + over, D / 2 + over, y1 + r * 2.2);
  // upper storey, with its gallery
  if (!one) { const hw = W / 2 - inset, hd = D / 2 - inset * 0.6; for (const sv of [-1, 1]) { quad2(plaster, P(-hw, sv * hd, y2 + h2), P(hw, sv * hd, y2 + h2), P(hw, sv * hd, y2), P(-hw, sv * hd, y2)); for (let k = 0; k <= 3; k++) { const u = -hw + 2 * hw * k / 3; box(wood, u, sv * hd, y2 + h2 / 2, r * 0.8, h2 / 2, r * 0.8); bracketSet(box, wood, u, sv * hd, y2 + h2, 0, sv, r * 0.5); }
      box(wood, 0, sv * hd, y2 + h2 - r * 0.6, hw + r, r * 0.6, r * 0.7); for (let k = 0; k < 3; k++) box(C('#2a1f18'), -hw + 2 * hw * (k + 0.5) / 3, sv * (hd + 0.04), y2 + h2 * 0.45, hw / 3 - r * 1.4, h2 * 0.3, 0.04);
      for (const hgt of [0.5, 0.95]) box(wood, 0, sv * (hd + 1.1), y2 + hgt, hw + 1.1, 0.05, 0.05); box(Wd('#6a5240'), 0, sv * (hd + 0.6), y2 - 0.08, hw + 1.2, 0.08, 0.6); }
    for (const su of [-1, 1]) { quad2(plaster, P(su * hw, -hd, y2 + h2), P(su * hw, hd, y2 + h2), P(su * hw, hd, y2), P(su * hw, -hd, y2)); for (const hgt of [0.5, 0.95]) box(wood, su * (hw + 1.1), 0, y2 + hgt, 0.05, 0.05, hd + 1.1); }
    roof(W * 0.42 / 2, 0.2, floor + H - 0.5, hw + over, hd + over, y2 + h2 + r * 2); box(C('#44474a'), 0, 0, floor + H - 0.2, W * 0.21 + 0.3, 0.35, 0.3); }
  // the great lantern in the passage
  if (m.lantern) greatLantern(batch, { x: cx, z: cz, nx, nz, top: y1 - 2 * r - 0.35, ...m.lantern });
  if (m.sideLanterns && open > 1) for (const su of [-1, 1]) { const p = P(su * W / nb, 0, 0); bronzeLantern(batch, { x: p[0], z: p[2], top: y1 - 2 * r - 0.5, height: m.sideLanterns.height || 2.75 }); }
  (scene.clear ||= []).push({ x: cx, z: cz, r: W / 2 + D + 6 });                    // no tree stands in the way through the gate
  (scene.quiet ||= []).push({ x: cx, z: cz, r: m.quiet ?? 60 });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------
// kind 'torii-path': footpaths lined with vermilion shrine gates set close one behind another, so that one walks in a tunnel of them. Every
// footpath and flight of steps the map draws within `radius` metres of the place is lined.
//
//   radius    metres round the place (70)        spacing   metres from one gate to the next (1.1)        height   of a gate (2.7)
registerBuilder('torii-path', (m, tools) => {
  if(m.guides)return lineWalks(m,tools);
  const { batch, surface, site, scene } = tools, R = m.radius || 70, gap = m.spacing || 1.1, H = m.height || 2.7, red = Vm(m.colour || '#cf4526'), black = C('#221d1a');
  const mapped=gatePlans(scene).filter(g=>Math.hypot(g.x-site.x,g.z-site.z)<R+gap);
  const nearby=tools.info.filter(q=>Math.hypot(q.x-site.x,q.z-site.z)<R+q.o.long+8);
  let count = 0; const swept = (scene.swept ||= new Set());
  for (const road of scene.roads) { if (!['footpath', 'steps'].includes(road.kind) || road.bridge) continue; const pts = road.points; if (!pts.some(p => Math.hypot(p[0] - site.x, p[1] - site.z) < R)) continue;
    const half = Math.max(1.0, (road.width || 2) / 2 + 0.15); let carry = gap * 0.5;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue; const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      for (let d = carry; d < L; d += gap) { const x = a[0] + dx * d, z = a[1] + dz * d; if (Math.hypot(x - site.x, z - site.z) > R) continue;
        // Keep an individually surveyed torii out of the inferred rows.
        if(mapped.some(g=>Math.hypot(g.x-x,g.z-z)<Math.max(.78*gap,.12*g.span)))continue;
        // Both posts and the ends of the lintel must clear nearby buildings.
        const blocked=nearby.some(q=>{
          if(Math.hypot(q.x-x,q.z-z)>q.o.long+half+1)return false;
          const n=Math.ceil((half+.55)/.25);
          for(let i=-n;i<=n;i++){
            const u=i*(half+.55)/n;
            if(pointInPolygon(x-dz*u,z+dx*u,q.b.rings))return true;
          }
          return false;
        });
        if(blocked)continue;
        const y = surface.heightAt(x, z), k = 0.92 + ((count * 37) % 17) / 100; count++; for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) swept.add((Math.round(x / 2) + ox) + ',' + (Math.round(z / 2) + oz));
        for (const s of [-1, 1]) { const px = x - dz * s * half, pz = z + dx * s * half, py = surface.heightAt(px, pz); column(batch, red, px, pz, py + 0.26, y + H * k, 0.12, 8); column(batch, black, px, pz, py - 0.05, py + 0.27, 0.14, 8); }
        batch.box(red, x, y + H * k - 0.42, z, -dz, dx, half + 0.12, 0.06, 0.05); batch.box(red, x, y + H * k, z, -dz, dx, half + 0.42, 0.08, 0.08); batch.box(black, x, y + H * k + 0.11, z, -dz, dx, half + 0.46, 0.03, 0.1); }
      carry = (carry - L) % gap; if (carry < 0) carry += gap; } }
  if (!count&&!mapped.length) throw new Error('no footpath here to line with gates');
  (scene.quiet ||= []).push({ x: site.x, z: site.z, r: R + 20 });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------
// kind 'ruin-dome': the shell of a brick and stone building left as a ruin: a round tower whose dome is only its steel frame against the sky, and
// roofless wings with broken walls and empty windows (the Atomic Bomb Dome).
//
//   height   metres to the top of the dome frame       drum    height of the tower's wall        radius   of the tower [along, across]
registerBuilder('ruin-dome', (m, tools) => {
  const { batch, surface, site, replace, scene } = tools, q = site.anchor; if (!q) throw new Error('no building in the map here');
  const wings = site.near.filter(p => p !== q); for (const part of site.near) replace(part);
  const cx = q.x, cz = q.z, ux = q.o.ux, uz = q.o.uz, nx = -uz, nz = ux, ground = surface.heightAt(cx, cz), H = m.height || 25, drum = m.drum || 17, [ra, rb] = m.radius || [5.6, 4.6], wall = `ru|${m.wall || '#b9b0a2'}`, brick = `b|${m.brick || '#8d5544'}`, steel = C('#4a3f38');
  const P = (u, v, y) => [cx + ux * u + nx * v, y, cz + uz * u + nz * v], q2 = (key, a, b, c, d, uv) => batch.quad(key, a, b, c, d, uv);
  const N = 16, rim = k => { const a = k / N * Math.PI * 2; return [Math.cos(a) * ra, Math.sin(a) * rb]; }, inner = `ru|${m.inner || '#8c8377'}`, hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  // One bay of a ruined wall, between two points on the ground: a wall with real thickness, its windows real holes with arched heads, brick
  // showing in the reveals and along the broken top, the inside face darker. hA and hB are the heights at which the wall is broken off at
  // either end (shared with the bays beside it, so the broken edge runs on unbroken).
  const bay = (A, B, gy, hA, hB, key, floors, f0, fh, wh) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L, ox = -dz, oz = dx, th = 0.42, ww = Math.min(1.25, L * 0.4), a = (L - ww) / 2, b = a + ww;
    const pt = (sx, y, o) => [A[0] + dx * sx + ox * o, gy + y, A[1] + dz * sx + oz * o], sa = a * (0.25 + 0.65 * hash(A[0], A[1])), sb = b + a * (0.1 + 0.7 * hash(A[1], B[0])), dip = hash(B[0], B[1]) < 0.45 ? 0.3 + hash(A[0], B[1]) * 1.6 : 0, top = sx => sx <= sa ? hA : sx >= sb ? hB : Math.min(hA, hB) - dip;      // broken off in steps, as courses of brick break
    const wins = []; for (let f = 0; f < floors; f++) { const y0 = f0 + f * fh, y1 = y0 + wh; if (y1 + 0.75 < Math.min(top(a), top(b))) wins.push([y0, y1]); }
    for (const [o, k2] of [[th / 2, key], [-th / 2, inner]]) { const quad = (s0, ya0, yb0, s1, ya1, yb1) => q2(k2, pt(s0, yb0, o), pt(s1, yb1, o), pt(s1, ya1, o), pt(s0, ya0, o), [(s0 + A[0] + A[1]) / 7, Math.min(ya0, ya1) / 7, (s1 + A[0] + A[1]) / 7, Math.max(yb0, yb1) / 7]);
      quad(0, 0, hA, sa, 0, hA); quad(sa, 0, top(a), a, 0, top(a)); quad(b, 0, top(b), sb, 0, top(b)); quad(sb, 0, hB, L, 0, hB); let y = 0;
      for (const [y0, y1] of wins) { quad(a, y, y0, b, y, y0); const R = ww / 2, seg = tools.detailed ? 12 : 6; for (let e = 0; e < seg; e++) { const t0 = Math.PI * e / seg, t1 = Math.PI * (e + 1) / seg, p0 = [a + R - Math.cos(t0) * R, y1 - R * 0.55 + Math.sin(t0) * R * 0.55], p1 = [a + R - Math.cos(t1) * R, y1 - R * 0.55 + Math.sin(t1) * R * 0.55];
          q2(k2, pt(p0[0], p0[1], o), pt(p1[0], p1[1], o), pt(p1[0], y1 + 0.02, o), pt(p0[0], y1 + 0.02, o)); } y = y1; }
      quad(a, y, top(a), b, y, top(b)); }
    for (const [y0, y1] of wins) { const R = ww / 2; for (const sx of [a, b]) q2(brick, pt(sx, y0, th / 2), pt(sx, y0, -th / 2), pt(sx, y1 - R * 0.55, -th / 2), pt(sx, y1 - R * 0.55, th / 2), [0, 0, 0.3, 1]); q2(wall, pt(a - 0.08, y0, th / 2 + 0.1), pt(b + 0.08, y0, th / 2 + 0.1), pt(b + 0.08, y0, -th / 2), pt(a - 0.08, y0, -th / 2));
      for (let e = 0, seg=tools.detailed ? 12 : 6; e < seg; e++) { const t0 = Math.PI * e / seg, t1 = Math.PI * (e + 1) / seg, p0 = [a + R - Math.cos(t0) * R, y1 - R * 0.55 + Math.sin(t0) * R * 0.55], p1 = [a + R - Math.cos(t1) * R, y1 - R * 0.55 + Math.sin(t1) * R * 0.55]; q2(brick, pt(p0[0], p0[1], th / 2), pt(p1[0], p1[1], th / 2), pt(p1[0], p1[1], -th / 2), pt(p0[0], p0[1], -th / 2), [0, 0, 0.3, 0.3]); } }
    for (const [s0, s1] of [[0, sa], [sa, sb], [sb, L]]) q2(brick, pt(s0, top(s0 + 1e-3), th / 2), pt(s1, top(s1 - 1e-3), th / 2), pt(s1, top(s1 - 1e-3), -th / 2), pt(s0, top(s0 + 1e-3), -th / 2), [0, 0, 1, 0.3]);                 // the broken top, brick
    for (const sx of [sa, sb]) q2(brick, pt(sx, top(sx - 0.01), th / 2), pt(sx, top(sx + 0.01), th / 2), pt(sx, top(sx + 0.01), -th / 2), pt(sx, top(sx - 0.01), -th / 2)); };
  for (let k = 0; k < N; k++) { const [u0, v0] = rim(k), [u1, v1] = rim(k + 1), A = P(u0, v0, 0), B = P(u1, v1, 0), h = i2 => drum - hash(i2 % N, 3) * 1.1;
    bay([A[0], A[2]], [B[0], B[2]], ground, h(k), h(k + 1), hash(k, 9) < 0.22 ? brick : wall, 4, 1.5, (drum - 2.6) / 4, Math.min(2.4, (drum - 2.6) / 4 - 1.0));
    for (const hgt of [drum * 0.5, drum * 0.26]) bar(batch, wall, P(u0 * 1.045, v0 * 1.045, ground + hgt), P(u1 * 1.045, v1 * 1.045, ground + hgt), 0.13); }
  // the frame of the dome: ribs rising to the crown, and hoops round them
  const dome = t => [Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2)];
  for (let k = 0; k < N; k++) { const [u, v] = rim(k); for (let j = 0; j < 5; j++) { const [r0, y0] = dome(j / 5), [r1, yy1] = dome((j + 1) / 5); bar(batch, steel, P(u * r0, v * r0, ground + drum + (H - drum) * y0), P(u * r1, v * r1, ground + drum + (H - drum) * yy1), 0.06); }
    for (const j of [0, 2, 4]) { const [r0, y0] = dome(j / 5), [u1, v1] = rim(k + 1); bar(batch, steel, P(u * r0, v * r0, ground + drum + (H - drum) * y0), P(u1 * r0, v1 * r0, ground + drum + (H - drum) * y0), 0.05); } }
  // the wings: walls on the map's outline, broken off at uneven heights, their windows open to the sky; fallen brick and stone lying inside
  wings.forEach((w, wi) => { let ring = w.b.rings[0]; if (ring.length > 3 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring = ring.slice(0, -1);
    let seq = 0; const hs = [11.4, 10.6, 11.6, 9.8, 10.9, 8.2, 10.3, 11.3, 9.5, 10.8];
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.9) continue; const n = Math.max(1, Math.round(L / 3.3)), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      for (let k = 0; k < n; k++, seq++) { const t0 = L * k / n, t1 = L * (k + 1) / n, A = [a[0] + dx * t0, a[1] + dz * t0], B = [a[0] + dx * t1, a[1] + dz * t1], g0 = Math.min(surface.heightAt(A[0], A[1]), surface.heightAt(B[0], B[1])) - 0.1;
        bay(A, B, g0, hs[(seq + wi * 3) % 10], hs[(seq + 1 + wi * 3) % 10], hash(seq, wi) < 0.25 ? brick : wall, 3, 1.3, 3.4, 2.3); } }
    for (let r = 0; r < 26; r++) { const x = w.x + (hash(r, wi + 20) - 0.5) * 9, z = w.z + (hash(r, wi + 40) - 0.5) * 9, sz = 0.12 + hash(r, wi + 60) * 0.28, g = surface.heightAt(x, z); batch.box(hash(r, 5) < 0.6 ? brick : wall, x, g + sz * 0.5, z, Math.cos(r * 1.7), Math.sin(r * 1.7), sz * 1.4, sz * 0.6, sz); } });
  surface.solids?.circle?.(cx, cz, Math.max(ra, rb), H, ground);
  (scene.quiet ||= []).push({ x: cx, z: cz, r: m.quiet ?? 70 });
});
