import {entryPaving} from './entry-paving.js';
// kind 'brick-station': a long red-brick station building of the Tatsuno style (Tokyo Station, Marunouchi side).
//
//   body      three storeys of red brick, banded with white granite at every floor, on a grey granite plinth; a row of windows to each floor in
//             every bay (round-headed on the ground and top floors), white pilasters between the bays, a white cornice, and a black slate
//             mansard roof with dormers and a copper cresting
//   domes     over each of the two entrance halls: a square pavilion with corner turrets, an eight-sided drum with round windows, and a ribbed
//             slate dome with a lantern
//   centre    the pavilion of the central entrance, pushed forward, with a pediment and a taller roof
//   turrets   slim eight-sided towers with small domed caps, either side of the pavilions
//
// Where things stand comes from the map: the station is mapped in parts along one line (the long body, the two square pavilions, the two
// eight-sided drums, the wings). The entry gives the published sizes: length, depth, the height of the domes.
import { registerBuilder } from '../landmarks.js';
import { drum, beam } from '../landmark-builders.js';

const C = hex => 'c|' + hex;

registerBuilder('brick-station', (m, tools) => {
  const { batch, surface, site, info, replace, glaze } = tools;
  // the long body is the longest of the map buildings here; the other parts lie along its line
  const body = site.near.filter(q => (q.b.height || 0) >= 15).sort((p, q) => q.o.long * q.o.short - p.o.long * p.o.short)[0]; if (!body || body.o.long < 80) throw new Error('no station building in the map here');
  const ux = body.o.ux, uz = body.o.uz, along = q => (q.x - body.x) * ux + (q.z - body.z) * uz, across = q => -(q.x - body.x) * uz + (q.z - body.z) * ux;
  const parts = info.filter(q => Math.abs(across(q)) < 16 && Math.abs(along(q)) < (m.length || 335) * 0.62 && (q.b.height || 0) >= 15);
  if (!parts.includes(body)) parts.push(body); parts.forEach(replace);
  let a0 = Infinity, a1 = -Infinity; for (const q of parts) for (const [x, z] of q.b.rings[0]) { const a = (x - body.x) * ux + (z - body.z) * uz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); }
  if (m.length && a1 - a0 > m.length * 1.08) { const mid = (a0 + a1) / 2; a0 = mid - m.length / 2; a1 = mid + m.length / 2; }
  const drums = parts.filter(q => q.n >= 7 && q.o.long < 30 && q.o.long / q.o.short < 1.2).sort((p, q) => along(p) - along(q)), domeAt = drums.length >= 2 ? [along(drums[0]), along(drums.at(-1))] : [a0 + (a1 - a0) * 0.2, a0 + (a1 - a0) * 0.8];
  if (m.length && drums.length >= 2) { a0 = (domeAt[0] + domeAt[1]) / 2 - m.length / 2; a1 = a0 + m.length; }   // the map draws the wings in pieces; the published length, centred between the domes
  const centre = (domeAt[0] + domeAt[1]) / 2, D = m.depth || 22, y0 = surface.heightAt(body.x, body.z);
  // The terminal wings turn diagonally at the ends. Their centroids
  // can lie outside the straight body even when they pierce its roof.
  for (const q of info) {
    if (parts.includes(q) || tools.taken.has(q.i) || q.b.minHeight ||
        q.b.height<15 || q.b.height>(m.domeTip || 37.6) || q.o.long>2*D || q.o.short<D*.6) continue;
    const u=along(q);
    if (Math.min(Math.abs(u-a0),Math.abs(u-a1))>D*1.3 || Math.abs(across(q))>D) continue;
    if (q.b.rings[0].some(([x,z])=>{
      const p={x,z}, a=along(p);
      return a>a0 && a<a1 && Math.abs(across(p))<D*.43;
    })) replace(q);
  }
  // which side is the front: the side away from the tracks
  const railSide = [1, -1].map(s => { let n = 0; for (let a = a0; a <= a1; a += 20) for (const d of [30, 50, 70]) if (surface.railAt(body.x + ux * a - uz * s * d, body.z + uz * a + ux * s * d)) n++; return n; }), front = railSide[0] > railSide[1] ? -1 : 1;
  { const [qx, , qz] = [body.x + ux * (a0 + a1) / 2 - uz * front * 55, 0, body.z + uz * (a0 + a1) / 2 + ux * front * 55]; (tools.scene.quiet ||= []).push({ x: qx, z: qz, r: 150 }); }   // no poles and wires on the station square
  // the forecourt: the low things the map draws on the square (vents, stair roofs) are not houses, so they are left out
  for (const q of info) if (!(q.b.height > 14) && Math.abs(along(q)) < (m.length || 335) * 0.55 && across(q) * front > 10 && across(q) * front < (m.forecourt ?? 75)) replace(q);
  const P = (a, v, h) => [body.x + ux * a - uz * v, y0 + h, body.z + uz * a + ux * v];
  const obox = (key, a, v, h, ha, hh, hv) => batch.box(key, ...P(a, v, h), ux, uz, ha, hh, hv, /^[gu]\|/.test(key) ? { uvScale: 2.4 } : undefined);
  const brick = `b|${m.brick || '#a04a36'}`, stone = 'g|#e6e0d4', plinth = 'g|#9c988f', slate = `r|slate|${m.slate || '#4a515a'}`, slateC = C(m.slate || '#4a515a'), copper = 'u|#5f8f7c', glass = C('#4c5a64'), frame = C('#e4dfd3'), grimeLow = 'd|ground', grimeDrip = 'd|drip';

  const F = [0.9, 6.4, 11.6], eaves = m.eaves || 16.8, bay = 4.2;                           // floor levels, the eaves, the width of a bay
  // A window in the wall at height yb: stone jambs and head standing proud of the brick so that the glass sits back in shadow, a deep sill,
  // a painted sash with its glazing bars, and behind the glass a room (lit at night in some). `s` is the side of the building the wall is on.
  const ROOMS = [0, 1, 1, 2, 3, 6, 14, 15, 15, 9, 0, 2];                                                    // hotel rooms, a gallery, offices: curtains and lamps more than blinds
  const nrm = s => [-uz * s, 0, ux * s];
  const win = (s, a, v, yb, ww, wh, { arch = false, hood = false, seed = 0 } = {}) => { const hw = ww / 2, e = s > 0 ? -1 : 1;
    glaze(P(a - hw * e, v, yb), P(a + hw * e, v, yb), P(a + hw * e, v, yb + wh), P(a - hw * e, v, yb + wh), nrm(s), { seed, cells: ROOMS, share: 46 });
    for (const k of [-1, 1]) obox(stone, a + k * (hw + 0.09), v + s * 0.1, yb + wh / 2, 0.09, wh / 2, 0.1);                                  // jambs
    obox(stone, a, v + s * 0.15, yb - 0.1, hw + 0.3, 0.1, 0.15); obox(stone, a, v + s * 0.08, yb - 0.3, hw + 0.2, 0.1, 0.08);                     // sill, and the block under it
    for (const k of [-1, 1]) obox(frame, a + k * (hw - 0.04), v + s * 0.06, yb + wh / 2, 0.04, wh / 2, 0.02);                                  // sash
    obox(frame, a, v + s * 0.06, yb + 0.05, hw, 0.05, 0.02); obox(frame, a, v + s * 0.06, yb + wh - 0.04, hw, 0.04, 0.02);
    obox(frame, a, v + s * 0.065, yb + wh / 2, 0.028, wh / 2, 0.02); obox(frame, a, v + s * 0.065, yb + wh * 0.5, hw, 0.035, 0.022); obox(frame, a, v + s * 0.062, yb + wh * 0.76, hw, 0.02, 0.018); obox(frame, a, v + s * 0.062, yb + wh * 0.26, hw, 0.02, 0.018);
    if (hood) { obox(stone, a, v + s * 0.16, yb + wh + 0.32, hw + 0.32, 0.08, 0.16); obox(stone, a, v + s * 0.1, yb + wh + 0.12, hw + 0.2, 0.12, 0.1); obox(stone, a, v + s * 0.15, yb + wh + 0.16, 0.13, 0.2, 0.12); }
    else if (!arch) obox(stone, a, v + s * 0.1, yb + wh + 0.1, hw + 0.2, 0.1, 0.1);
    if (arch) { const N = tools.detailed ? 20 : 10, yc = yb + wh, pt = (t, rr, o) => P(a + Math.cos(t) * rr * e, v + s * o, yc + Math.sin(t) * rr);                            // a round head: glass, a fan of bars, and a ring of stone with a keystone
      for (let j = 0; j < N; j++) { const t0 = Math.PI * j / N, t1 = Math.PI * (j + 1) / N; batch.tri(glass, P(a, v + s * 0.03, yc), pt(t0, hw, 0.03), pt(t1, hw, 0.03));
        beam(batch, stone, pt(t0, hw + 0.1, 0.1), pt(t1, hw + 0.1, 0.1), 0.2); beam(batch, frame, pt(t0, hw - 0.03, 0.06), pt(t1, hw - 0.03, 0.06), 0.05); }
      if(tools.detailed) {
        for(let j=1;j<N;j+=2)beam(batch,plinth,pt(j*Math.PI/N,hw+.016,.204),pt(j*Math.PI/N,hw+.192,.204),.014);
        obox(stone,a,v+s*.171,yc+hw+.12,.101,.156,.092);
      }
      for (const t of [Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4]) beam(batch, frame, P(a, v + s * 0.062, yc), pt(t, hw - 0.04, 0.062), 0.035);
      obox(frame, a, v + s * 0.065, yc, hw, 0.035, 0.022); obox(stone, a, v + s * 0.17, yc + hw + 0.12, 0.13, 0.22, 0.12); } };
  // Dirt over a stretch of wall: the dark of splash and soot at the foot, and streaks hanging below each ledge.
  const grime = (s, p, q, v, h0, h1, kind) => { const len = q - p; batch.quad(kind, P(s > 0 ? q : p, v + s * 0.022, h0), P(s > 0 ? p : q, v + s * 0.022, h0), P(s > 0 ? p : q, v + s * 0.022, h1), P(s > 0 ? q : p, v + s * 0.022, h1), [0, 1, len / 3.1, 0]); };
  // A stretch of wall on one side (s = ±1), from a = p to a = q, standing `out` beyond the main wall line, up to height `top`.
  const wall = (s, p, q, out, top) => { const v = s * (D / 2 + out), len = q - p;
    batch.quad(brick, P(s > 0 ? q : p, v, 0), P(s > 0 ? p : q, v, 0), P(s > 0 ? p : q, v, top), P(s > 0 ? q : p, v, top), [0, 0, len / 2.4, top / 2.4]);
    obox(plinth, (p + q) / 2, v + s * 0.06, 0.45, len / 2, 0.45, 0.07);                                                              // granite plinth
    for (const h of [F[1] - 0.25, F[2] - 0.25, top - 0.35]) obox(stone, (p + q) / 2, v + s * 0.05, h, len / 2, 0.18, 0.06);          // white bands at the floors
    obox(stone, (p + q) / 2, v + s * 0.22, top + 0.1, len / 2 + 0.2, 0.22, 0.24); obox(stone, (p + q) / 2, v + s * 0.12, top - 0.75, len / 2, 0.08, 0.12); obox(stone, (p + q) / 2, v + s * 0.34, top + 0.4, len / 2 + 0.3, 0.09, 0.36); obox(stone, (p + q) / 2, v + s * 0.1, top - 0.2, len / 2, 0.1, 0.1);   // cornice, in steps
    for (let a = p + 0.25; a < q - 0.1; a += 0.5) obox(stone, a, v + s * 0.2, top - 0.02, 0.11, 0.1, 0.1);                                 // dentils under it
    grime(s, p, q, v, 0.9, 2.6, grimeLow); for (const h of [F[1] - 0.43, F[2] - 0.43, top - 0.9]) grime(s, p, q, v, h - 1.5, h, grimeDrip);
    const n = Math.max(1, Math.round(len / bay)), w = len / n;
    for (const h of [1.7, 2.6, 3.5, 4.4, 5.3]) obox(stone, (p + q) / 2, v + s * 0.015, h, len / 2, 0.07, 0.03);                        // the ground floor is banded brick and stone
    for (let i = 0; i <= n; i += (n % 2 ? 1 : 2)) { const a = p + w * i, lo = F[1] + 0.1, hi = top - 0.9;                            // pilasters through the two upper floors, with a capital and a base
      obox(stone, a, v + s * 0.09, (lo + hi) / 2, 0.24, (hi - lo) / 2, 0.1); obox(stone, a, v + s * 0.13, hi - 0.16, 0.34, 0.16, 0.14); obox(stone, a, v + s * 0.12, lo + 0.14, 0.31, 0.14, 0.13);
      obox(stone, a, v + s * 0.07, F[1] / 2 + 0.2, 0.3, F[1] / 2 - 0.45, 0.08); }
    for (let i = 0; i < n; i++) { const a = p + w * (i + 0.5);
      F.forEach((f, k) => { const ww = k === 2 ? 1.25 : 1.45, wh = k === 0 ? 3.6 : k === 1 ? 3.3 : 2.5, yb = f + (k === 0 ? 0.9 : 0.7), arch = k !== 1;
        win(s, a, v, yb, ww, wh, { arch, hood: k === 1, seed: k });
      }); }
  };
  // A mansard roof over a stretch: steep slate sides to a flat top, with a copper cresting and a dormer to every other bay.
  const roof = (p, q, out, base, rise, inset = 2.2) => { const hd = D / 2 + out, len = q - p;
    for (const s of [-1, 1]) { batch.quad(slate, P(s > 0 ? q : p, s * hd, base), P(s > 0 ? p : q, s * hd, base), P(s > 0 ? p : q, s * (hd - inset), base + rise), P(s > 0 ? q : p, s * (hd - inset), base + rise), [0, 0, len / 2.4, Math.hypot(rise, inset) / 2.4]);
      const n = Math.max(1, Math.round(len / (bay * 2))); for (let i = 0; i < n; i++) { const a = p + len * (i + 0.5) / n, v = s * (hd - inset * 0.45);
        obox(frame, a, v, base + rise * 0.5, 0.7, rise * 0.34, 0.5); obox(glass, a, v + s * 0.46, base + rise * 0.5, 0.45, rise * 0.24, 0.06); obox(slateC, a, v - s * 0.1, base + rise * 0.9, 0.85, 0.1, 0.65); } }
    for (const [e, sg] of [[p, -1], [q, 1]]) batch.quad(slate, P(e, sg * hd, base), P(e, -sg * hd, base), P(e - sg * inset * 0.4, -sg * (hd - inset), base + rise), P(e - sg * inset * 0.4, sg * (hd - inset), base + rise), [0, 0, hd / 2.4, rise / 2.4]);
    obox(slateC, (p + q) / 2, 0, base + rise + 0.06, len / 2 - inset * 0.4, 0.08, hd - inset); obox(copper, (p + q) / 2, 0, base + rise + 0.3, len / 2 - inset * 0.4, 0.16, 0.08);
  };
  // An eight-sided shaft of the same brick as the walls.
  const shaft = (x, z, h0, h1, r) => { for (let k = 0; k < 8; k++) { const t0 = k / 8 * Math.PI * 2, t1 = (k + 1) / 8 * Math.PI * 2, w = 2 * r * Math.sin(Math.PI / 8);
    batch.quad(brick, [x + Math.cos(t1) * r, y0 + h0, z + Math.sin(t1) * r], [x + Math.cos(t0) * r, y0 + h0, z + Math.sin(t0) * r], [x + Math.cos(t0) * r, y0 + h1, z + Math.sin(t0) * r], [x + Math.cos(t1) * r, y0 + h1, z + Math.sin(t1) * r], [k * w / 2.4, h0 / 2.4, (k + 1) * w / 2.4, h1 / 2.4]); } };
  // A slim eight-sided turret with a domed copper cap.
  const turret = (a, v, top) => { const [x, , z] = P(a, v, 0), r = 1.05; shaft(x, z, 0, top, r);
    for (let h = 1.6; h < top - 0.4; h += 1.5) drum(batch, stone, x, z, y0 + h, y0 + h + 0.22, r + 0.05, r + 0.05, 8, { top: false });
    drum(batch, stone, x, z, y0 + top, y0 + top + 0.4, r + 0.3, r + 0.3, 8);
    let pr = r + 0.15, ph = top + 0.4; for (let j = 1; j <= 5; j++) { const t = j / 5 * Math.PI / 2, nr = (r + 0.15) * Math.cos(t), nh = top + 0.4 + 1.7 * Math.sin(t); drum(batch, copper, x, z, y0 + ph, y0 + nh, pr, nr, 8, { top: j === 5 }); pr = nr; ph = nh; }
    drum(batch, copper, x, z, y0 + ph, y0 + ph + 1.2, 0.09, 0.03, 6); };
  // A domed entrance pavilion at a = c.
  const pavilion = c => { const hw = (m.pavilion || 37) / 2, out = 2.4, top = m.pavilionEaves || 21.5, [x, , z] = P(c, 0, 0);
    for (const s of [-1, 1]) wall(s, c - hw, c + hw, out, top);
    for (const e of [-1, 1]) { const a = c + e * hw; batch.quad(brick, P(a, -D / 2 - out, 0), P(a, D / 2 + out, 0), P(a, D / 2 + out, top), P(a, -D / 2 - out, top), [0, 0, (D + out * 2) / 2.4, top / 2.4]); obox(stone, a, 0, top + 0.1, 0.24, 0.22, D / 2 + out + 0.2); }
    roof(c - hw, c + hw, out, top + 0.3, 2.6, 3.4);
    { const v = front * (D / 2 + out + 0.5);                                                                                      // the way in: three tall arches under a canopy of iron and glass
      for (const k of [-1, 0, 1]) { const a = c + k * 5.2, w = 1.9, hgt = 4.6; obox(stone, a, v + front * 0.1, hgt / 2 + 0.45, w + 0.3, hgt / 2 + 0.2, 0.1); { const e = front > 0 ? -1 : 1, br = C('#3a3029'); obox(br, a, v + front * 0.22, 1.5, w, 1.2, 0.04); for (const k of [-0.5, 0.5]) { obox(C('#241f1c'), a + k * w, v + front * 0.27, 1.6, w * 0.36, 0.75, 0.012); obox(C('#b08d4a'), a + k * w * 0.16, v + front * 0.29, 1.3, 0.025, 0.22, 0.02); }
          glaze(P(a - w * e, v + front * 0.21, 2.75), P(a + w * e, v + front * 0.21, 2.75), P(a + w * e, v + front * 0.21, hgt + 0.3), P(a - w * e, v + front * 0.21, hgt + 0.3), nrm(front), { seed: 4, lit: true, cells: [9] }); obox(br, a, v + front * 0.26, 2.7, w, 0.07, 0.05); obox(br, a, v + front * 0.28, 1.5, 0.05, 1.2, 0.06); }
        for (let j = 0; j < 8; j++) { const t0 = Math.PI * j / 8, t1 = Math.PI * (j + 1) / 8, pt = (t, rr, o) => P(a + Math.cos(t) * rr * -front, v + front * o, hgt + 0.3 + Math.sin(t) * rr); batch.tri(stone, P(a, v + front * 0.2, hgt + 0.3), pt(t0, w + 0.3, 0.2), pt(t1, w + 0.3, 0.2)); batch.tri(glass, P(a, v + front * 0.24, hgt + 0.3), pt(t0, w, 0.24), pt(t1, w, 0.24)); } }
      { const iron = C('#2c3531'), cw2 = 9.4, cd = 4.4, ch = 4.5, drop = 0.5;                                                              // the canopy: a frame of iron carrying sheets of glass, falling a little to the front, with a fretted valance and brackets back to the wall
        const cp = (a, o, h) => P(c + a, v + front * o, h);
        batch.quad('x|#bcd3cf', cp(-cw2, 0.1, ch), cp(cw2, 0.1, ch), cp(cw2, cd, ch - drop), cp(-cw2, cd, ch - drop));
        for (let a = -cw2; a <= cw2 + 0.01; a += cw2 / 8) beam(batch, iron, cp(a, 0.1, ch + 0.03), cp(a, cd, ch - drop + 0.03), 0.07);
        for (const o of [0.1, cd / 2, cd]) beam(batch, iron, cp(-cw2, o, ch - drop * o / cd + 0.02), cp(cw2, o, ch - drop * o / cd + 0.02), o === cd ? 0.13 : 0.06);
        for (let a = -cw2; a < cw2; a += 0.3) obox(iron, c + a + 0.15, v + front * cd, ch - drop - 0.22 - (Math.round(a / 0.3) % 2 ? 0.06 : 0), 0.11, 0.16 + (Math.round(a / 0.3) % 2 ? 0.06 : 0), 0.012);
        for (const a of [-cw2, -cw2 / 2, 0, cw2 / 2, cw2]) { beam(batch, iron, cp(a, 0.1, ch - 1.5), cp(a, cd * 0.62, ch - drop * 0.62 - 0.05), 0.07); beam(batch, iron, cp(a, 0.1, ch + 1.6), cp(a, cd * 0.9, ch - drop * 0.9 + 0.05), 0.035); } }
      // the frontispiece: the middle of the pavilion rises above the eaves in a round-topped gable holding one great arched window,
      // between two towers with copper caps
      { const vf = v, gw = 7.7, g0 = top + 0.3, g1 = top + 2.6, rise = 2.6, N = 12, arc = i => { const x = -1 + 2 * i / N; return [c + x * gw * -front, g1 + rise * Math.sqrt(Math.max(0, 1 - x * x))]; };
        batch.quad(brick, P(c + gw * front, vf, 0), P(c - gw * front, vf, 0), P(c - gw * front, vf, g1), P(c + gw * front, vf, g1), [0, 0, gw * 2 / 2.4, g1 / 2.4]);
        for (let i = 0; i < N; i++) { const [a0, h0] = arc(i), [a1, h1] = arc(i + 1); batch.tri(brick, P(c, vf, g1), P(a0, vf, h0), P(a1, vf, h1), [0, g1 / 2.4], [(a0 - c) * front / 2.4, h0 / 2.4], [(a1 - c) * front / 2.4, h1 / 2.4]); beam(batch, stone, P(a0, vf + front * 0.1, h0 + 0.1), P(a1, vf + front * 0.1, h1 + 0.1), 0.42); }
        for (const h of [F[1] - 0.25, F[2] - 0.25, top - 0.35, g1 - 0.2]) obox(stone, c, vf + front * 0.05, h, gw, 0.18, 0.06);
        obox(plinth, c, vf + front * 0.06, 0.45, gw, 0.45, 0.07);
        const wr = 3.3, wy = top - 1.6, M = 14, wp = (t, r, o) => P(c + Math.cos(t) * r * -front, vf + front * o, wy + Math.sin(t) * r);                          // the great window
        for (let i = 0; i < M; i++) { const t0 = Math.PI * i / M, t1 = Math.PI * (i + 1) / M; batch.tri(stone, P(c, vf + front * 0.05, wy), wp(t0, wr + 0.45, 0.05), wp(t1, wr + 0.45, 0.05)); batch.tri(glass, P(c, vf + front * 0.09, wy), wp(t0, wr, 0.09), wp(t1, wr, 0.09)); }
        obox(stone, c, vf + front * 0.05, wy - 2.2, wr + 0.45, 2.2, 0.05); { const e = front > 0 ? -1 : 1; glaze(P(c - wr * e, vf + front * 0.115, wy - 4.2), P(c + wr * e, vf + front * 0.115, wy - 4.2), P(c + wr * e, vf + front * 0.115, wy), P(c - wr * e, vf + front * 0.115, wy), nrm(front), { seed: 9, lit: true, cells: [15] }); }
        for (const k of [-0.5, 0, 0.5]) obox(frame, c + k * wr, vf + front * 0.19, wy - 0.9, 0.09, 3.4, 0.04); for (const h of [-2.4, -0.1]) obox(frame, c, vf + front * 0.19, wy + h, wr, 0.09, 0.04);
        obox(stone, c, vf + front * 0.16, wy + wr + 0.55, 0.3, 0.42, 0.12);
        for (const k of [-1, 0, 1]) { const a = c + k * 4.6, yb = F[1] + 0.7, wh = 3.1, ww = 1.5;                                        // three windows over the doors
          win(front, a, vf, yb, ww, wh, { hood: true, seed: 5 }); }
        for (const e of [-1, 1]) { const [tx, , tz] = P(c + e * (gw + 0.9), vf - front * 0.3, 0), r = 1.3, th = top + 4.6;                                    // the two towers
          shaft(tx, tz, 0, th, r); for (let h = 1.6; h < th - 0.4; h += 1.5) drum(batch, stone, tx, tz, y0 + h, y0 + h + 0.22, r + 0.05, r + 0.05, 8, { top: false });
          drum(batch, stone, tx, tz, y0 + th, y0 + th + 0.45, r + 0.35, r + 0.35, 8);
          const prof = [[0, r + 0.2], [0.5, r + 0.25], [1.3, r], [2.1, r * 0.62], [2.9, r * 0.28], [3.5, 0.2], [5.2, 0.03]]; for (let j = 0; j + 1 < prof.length; j++) drum(batch, copper, tx, tz, y0 + th + 0.45 + prof[j][0], y0 + th + 0.45 + prof[j + 1][0], prof[j][1], prof[j + 1][1], 8, { top: false }); } } }
    for (const e of [-1, 1]) for (const s of [-1, 1]) turret(c + e * (hw + 0.2), s * (D / 2 + out + 0.2), top + 2.6);
    // the drum: eight sides, a round window to each, white bands
    const R = (m.drum || 21) / 2 / Math.cos(Math.PI / 8), d0 = top + 1.2, d1 = top + 6.2, turn = Math.atan2(uz, ux) + Math.PI / 8;
    drum(batch, brick, x, z, y0 + d0, y0 + d1, R, R, 8, { top: false, turn });
    for (const h of [d0, d0 + 2.3, d1 - 0.4]) drum(batch, stone, x, z, y0 + h, y0 + h + 0.4, R + 0.12, R + 0.12, 8, { top: false, turn });
    drum(batch, stone, x, z, y0 + d1, y0 + d1 + 0.5, R + 0.5, R + 0.5, 8, { turn });
    for (let k = 0; k < 8; k++) { const t = turn + (k + 0.5) / 8 * Math.PI * 2, rr = R * Math.cos(Math.PI / 8) + 0.05, wx = x + Math.cos(t) * rr, wz = z + Math.sin(t) * rr, tx = -Math.sin(t), tz = Math.cos(t);   // round windows
      for (let j = 0; j < 10; j++) { const q0 = j / 10 * Math.PI * 2, q1 = (j + 1) / 10 * Math.PI * 2, pt = (q, r2, o) => [wx + tx * Math.cos(q) * r2 + Math.cos(t) * o, y0 + d0 + 3.4 + Math.sin(q) * r2, wz + tz * Math.cos(q) * r2 + Math.sin(t) * o];
        batch.tri(frame, pt(0, 0, 0.03), pt(q0, 1.25, 0.03), pt(q1, 1.25, 0.03)); batch.tri(glass, pt(0, 0, 0.06), pt(q0, 0.95, 0.06), pt(q1, 0.95, 0.06)); } }
    // the dome: slate, with a copper rib up every angle, a ring of little windows low down, and a lantern
    const domeTop = (m.domeHeight || 34.8), H = domeTop - d1 - 0.5, N = 9; let pr = R + 0.2, ph = d1 + 0.5;
    for (let j = 1; j <= N; j++) { const t = j / N * Math.PI / 2 * 0.94, nr = (R + 0.2) * Math.pow(Math.cos(t), 0.72), nh = d1 + 0.5 + H * Math.sin(t) / Math.sin(Math.PI / 2 * 0.94); for (let k = 0; k < 8; k++) { const t0 = turn + k / 8 * Math.PI * 2, t1 = turn + (k + 1) / 8 * Math.PI * 2, w0 = 2 * pr * Math.sin(Math.PI / 8), sl = Math.hypot(nh - ph, pr - nr), run = (j - 1) * 1.1;   /* each face of the dome, slated in courses */
        batch.quad(slate, [x + Math.cos(t1) * pr, y0 + ph, z + Math.sin(t1) * pr], [x + Math.cos(t0) * pr, y0 + ph, z + Math.sin(t0) * pr], [x + Math.cos(t0) * nr, y0 + nh, z + Math.sin(t0) * nr], [x + Math.cos(t1) * nr, y0 + nh, z + Math.sin(t1) * nr], [0, run / 2.4, w0 / 2.4, (run + sl) / 2.4]); }
      for (let k = 0; k < 8; k++) { const a = turn + k / 8 * Math.PI * 2, p0 = [x + Math.cos(a) * (pr + 0.06), y0 + ph, z + Math.sin(a) * (pr + 0.06)], p1 = [x + Math.cos(a) * (nr + 0.06), y0 + nh, z + Math.sin(a) * (nr + 0.06)], w = 0.16, sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
        batch.quad(copper, [p0[0] - sx, p0[1], p0[2] - sz], [p0[0] + sx, p0[1], p0[2] + sz], [p1[0] + sx, p1[1], p1[2] + sz], [p1[0] - sx, p1[1], p1[2] - sz]); }
      pr = nr; ph = nh; }
    drum(batch, slateC, x, z, y0 + d1 + 0.5, y0 + d1 + 1.3, R + 0.75, R + 0.15, 8, { top: false, turn });                             // the foot of the dome flares out over the cornice
    for (let k = 0; k < 8; k++) { const t = turn + (k + 0.5) / 8 * Math.PI * 2, tt = 0.3 * Math.PI / 2 * 0.94, rr = (R + 0.2) * Math.pow(Math.cos(tt), 0.72) * Math.cos(Math.PI / 8) + 0.5, hy = d1 + 0.5 + H * Math.sin(tt) / Math.sin(Math.PI / 2 * 0.94), wx = x + Math.cos(t) * rr, wz = z + Math.sin(t) * rr, tx = -Math.sin(t), tz = Math.cos(t);   // a bull's-eye window on every face
      batch.box(copper, wx - Math.cos(t) * 0.5, y0 + hy, wz - Math.sin(t) * 0.5, tx, tz, 0.9, 0.95, 0.55); batch.box(copper, wx - Math.cos(t) * 0.5, y0 + hy + 1.05, wz - Math.sin(t) * 0.5, tx, tz, 0.6, 0.12, 0.6);
      for (let j = 0; j < 10; j++) { const q0 = j / 10 * Math.PI * 2, q1 = (j + 1) / 10 * Math.PI * 2, pt = (q, r2, o) => [wx + tx * Math.cos(q) * r2 + Math.cos(t) * o, y0 + hy + Math.sin(q) * r2 * 1.1, wz + tz * Math.cos(q) * r2 + Math.sin(t) * o];
        batch.tri(frame, pt(0, 0, 0.08), pt(q0, 0.74, 0.08), pt(q1, 0.74, 0.08)); batch.tri(glass, pt(0, 0, 0.11), pt(q0, 0.56, 0.11), pt(q1, 0.56, 0.11)); } }
    drum(batch, copper, x, z, y0 + ph - 0.1, y0 + ph + 0.9, pr + 0.5, pr + 0.3, 8, { turn }); drum(batch, copper, x, z, y0 + ph + 0.9, y0 + ph + 1.5, 0.5, 0.12, 8, { turn });
    drum(batch, copper, x, z, y0 + ph + 1.5, y0 + (m.domeTip || 37.6), 0.1, 0.03, 6);
  };

  // ---- the long body, in stretches between the pavilions ------------------------------------------------------------------------
  const hw = (m.pavilion || 37) / 2, cw = (m.centreWidth || 30) / 2, gaps = [[a0, domeAt[0] - hw], [domeAt[0] + hw, centre - cw], [centre + cw, domeAt[1] - hw], [domeAt[1] + hw, a1]];
  for (const [p, q] of gaps) { if (q - p < 4) continue; for (const s of [-1, 1]) wall(s, p, q, 0, eaves); roof(p, q, 0, eaves + 0.3, 3.4);
    const ns = Math.max(1, Math.round((q - p) / 22)); for (let i = 0; i < ns; i++) { const [sx, , sz] = P(p + (q - p) * (i + 0.5) / ns, 0, 0), b = eaves + 3.9; drum(batch, copper, sx, sz, y0 + b, y0 + b + 0.5, 0.55, 0.45, 8); drum(batch, copper, sx, sz, y0 + b + 0.5, y0 + b + 1.5, 0.4, 0.12, 8); drum(batch, copper, sx, sz, y0 + b + 1.5, y0 + b + 2.8, 0.06, 0.02, 6); }
    if (q - p > 50) { const a = (p + q) / 2, v = front * (D / 2 + 0.3), pw = 6.2;                                                 // the middle of a long wing: a pediment between two small turrets
      batch.tri(stone, P(a - pw, v, eaves + 0.3), P(a + pw, v, eaves + 0.3), P(a, v, eaves + 3.3)); batch.tri(stone, P(a + pw, v, eaves + 0.3), P(a - pw, v, eaves + 0.3), P(a, v, eaves + 3.3));
      batch.tri(brick, P(a - pw + 1.1, v + front * 0.04, eaves + 0.65), P(a + pw - 1.1, v + front * 0.04, eaves + 0.65), P(a, v + front * 0.04, eaves + 2.75), [0, 0], [8, 0], [4, 2]); batch.tri(brick, P(a + pw - 1.1, v + front * 0.04, eaves + 0.65), P(a - pw + 1.1, v + front * 0.04, eaves + 0.65), P(a, v + front * 0.04, eaves + 2.75), [8, 0], [0, 0], [4, 2]);
      for (const e of [-1, 1]) turret(a + e * (pw + 0.9), front * (D / 2 + 0.15), eaves + 2.2); } }
  for (const e of [a0, a1]) { const sg = e === a0 ? -1 : 1; batch.quad(brick, P(e, -sg * D / 2, 0), P(e, sg * D / 2, 0), P(e, sg * D / 2, eaves), P(e, -sg * D / 2, eaves), [0, 0, D / 2.4, eaves / 2.4]); obox(stone, e, 0, eaves + 0.1, 0.24, 0.22, D / 2 + 0.2); for (const s of [-1, 1]) turret(e, s * (D / 2 + 0.2), eaves + 2.4); }
  pavilion(domeAt[0]); pavilion(domeAt[1]);
  // ---- the centre: the pavilion of the main entrance, forward of the wall, with a pediment and a tall roof -------------------------
  { const out = 1.8, top = eaves + 2.2; for (const s of [-1, 1]) wall(s, centre - cw, centre + cw, out, top);
    for (const e of [-1, 1]) { const a = centre + e * cw; batch.quad(brick, P(a, -D / 2 - out, 0), P(a, D / 2 + out, 0), P(a, D / 2 + out, top), P(a, -D / 2 - out, top), [0, 0, (D + out * 2) / 2.4, top / 2.4]); }
    roof(centre - cw, centre + cw, out, top + 0.3, 6.2, 5.5);
    const v = front * (D / 2 + out + 0.05), pw = 7.5, ph = 4.2;                                                                    // the pediment over the entrance
    batch.tri(stone, P(centre - pw, v, top + 0.3), P(centre + pw, v, top + 0.3), P(centre, v, top + 0.3 + ph)); batch.tri(stone, P(centre + pw, v, top + 0.3), P(centre - pw, v, top + 0.3), P(centre, v, top + 0.3 + ph));
    batch.tri(brick, P(centre - pw + 1.2, v + front * 0.04, top + 0.7), P(centre + pw - 1.2, v + front * 0.04, top + 0.7), P(centre, v + front * 0.04, top + ph - 0.4), [0, 0], [10, 0], [5, 3]);
    { const pv = front * (D / 2 + out), pd = 5.2, pw = 7.4, ph = 5.4, fv = pv + front * pd;                                         // the porch: a stone carriage porch of three arches, with a balustrade over it
      obox(stone, centre, pv + front * pd / 2, ph - 0.35, pw, 0.35, pd / 2); obox(plinth, centre, pv + front * pd / 2, 0.2, pw, 0.2, pd / 2);
      for (const k of [-1, -0.34, 0.34, 1]) obox(stone, centre + k * (pw - 0.55), fv - front * 0.55, ph / 2, 0.55, ph / 2, 0.55);                // piers
      for (const k of [-1, 1]) obox(stone, centre + k * (pw - 0.55), pv + front * 0.55, ph / 2, 0.55, ph / 2, 0.55);
      for (const k of [-0.67, 0, 0.67]) { const a = centre + k * (pw - 0.55), r = (pw - 0.55) * 0.33 - 0.55, yc = ph - 0.7 - r;                 // the round heads of the three arches
        for (let jj = 0; jj < 8; jj++) { const t0 = Math.PI * jj / 8, t1 = Math.PI * (jj + 1) / 8, pt = (t, rr) => P(a + Math.cos(t) * rr * -front, fv - front * 0.1, yc + Math.sin(t) * rr);
          const up = t => P(a + Math.cos(t) * r * -front, fv - front * 0.1, ph - 0.7); batch.quad(stone, pt(t0, r), pt(t1, r), up(t1), up(t0)); batch.quad(stone, pt(t1, r), pt(t0, r), up(t0), up(t1)); } }
      if (m.id==='tokyo-station-marunouchi') {
        const [cx,,cz]=P(centre,fv,0);
        if(tools.detailed)entryPaving(surface,{cx,cz,dx:ux,dz:uz,nx:-uz*front,nz:ux*front,l:pw*2},10.8);
        // Return the stone facing into the soffit of each carriage arch.
        for (const k of [-.67,0,.67]) {
          const a=centre+k*(pw-.55), r=(pw-.55)*.33-.55, spring=ph-.7-r;
          // Glazed leaves and transom at the inner wall, clear of the carriageway.
          const door=(key,x,y,w,h,d)=>obox(key,a+x,pv+front*d,y,w,h,.035);
          door(frame,0,1.81,1.45,1.81,.26);
          for(const side of [-1,1]){
            door(glass,side*.67,1.54,.603,1.18,.34);
            door(C('#be9762'),side*.17,1.26,.028,.34,.42);
            door(glass,side*.67,3.14,.603,.30,.34);
          }
          door(stone,0,3.7,1.55,.11,.32);
          const radial=(t,d,o)=>P(a+Math.cos(t)*d,fv+front*o,spring+Math.sin(t)*d);
          for(let j=0;j<16;j++){
            const t=j*Math.PI/16,u=(j+1)*Math.PI/16;
            const p=radial(t,r,.11),q=radial(u,r,.11);
            batch.quad(plinth,p,q,radial(u,r,-1),radial(t,r,-1));
            batch.quad(plinth,radial(t,r,-1),radial(u,r,-1),q,p);
            beam(batch,stone,radial(t,r+.115,.09),radial(u,r+.115,.09),.23);
          }
          obox(stone,a,fv+front*.16,ph-.56,.17,.31,.18);
        }
        for(const k of [-1,-.34,.34,1]){
          const a=centre+k*(pw-.55);
          for(const h of [.48,2.99,3.18,5.39])obox(stone,a,fv-front*.55,h,.68,.10,.69);
          obox(plinth,a,fv-front*.55,.21,.72,.21,.72);
        }
        obox(plinth,centre,fv,ph-.24,pw+.26,.09,.27);
        obox(stone,centre,fv,ph+.04,pw+.36,.12,.36);
      }
      { const [sx, , sz] = P(centre, pv + front * pd / 2, 0); surface.solids.circle(sx, sz, pw * 0.8, 6); (tools.scene.clear ||= []).push({ x: sx, z: sz, r: pw + 4 });   /* no tree grows through the porch */ for (const k of [-1, 1]) { const [tx, , tz] = P(centre + k * pw * 0.6, pv + front * pd / 2, 0); surface.solids.circle(tx, tz, pd * 0.6, 6); } }
      obox(stone, centre, fv - front * 0.12, ph + 0.95, pw, 0.09, 0.14); for (let a = -pw + 0.3; a <= pw - 0.29; a += 0.55) obox(stone, centre + a, fv - front * 0.12, ph + 0.45, 0.09, 0.42, 0.09);   // balustrade
      for (const e of [-1, 1]) { obox(stone, centre + e * (pw - 0.12), pv + front * pd / 2, ph + 0.95, 0.14, 0.09, pd / 2); for (let v2 = 0.4; v2 < pd; v2 += 0.55) obox(stone, centre + e * (pw - 0.12), pv + front * v2, ph + 0.45, 0.09, 0.42, 0.09); }
      for (const e of [-1, 1]) { const [fx, , fz] = P(centre + e * (cw - 5.5), 0, 0), b = top + 6.5; drum(batch, copper, fx, fz, y0 + b, y0 + b + 0.6, 0.6, 0.5, 8); drum(batch, copper, fx, fz, y0 + b + 0.6, y0 + b + 2, 0.45, 0.12, 8); drum(batch, copper, fx, fz, y0 + b + 2, y0 + b + 3.6, 0.07, 0.02, 6); }   // finials at the ends of the great roof
      const dv = front * (D / 2 + out - 2.2), dh = top + 2.2; obox(copper, centre, dv, dh + 1.3, 2.6, 1.3, 1.4); obox(glass, centre, dv + front * 1.42, dh + 1.2, 1.9, 0.8, 0.04);        // the wide copper dormer in the middle of the roof
      for (let jj = 0; jj < 8; jj++) { const t0 = Math.PI * jj / 8, t1 = Math.PI * (jj + 1) / 8, pt = t => P(centre + Math.cos(t) * 2.6 * -front, dv + front * 1.41, dh + 2.6 + Math.sin(t) * 1.3); batch.tri(copper, P(centre, dv + front * 1.41, dh + 2.6), pt(t0), pt(t1)); } }
    for (const e of [-1, 1]) for (const s of [-1, 1]) turret(centre + e * (cw + 0.2), s * (D / 2 + out + 0.2), top + 2.8); }
  for (const [p, q] of [[a0, a1]]) surface.solids.segment(...P(p, 0, 0).filter((_, i) => i !== 1), ...P(q, 0, 0).filter((_, i) => i !== 1), D / 2 + 2.6);
});
