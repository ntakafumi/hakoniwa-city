// A great suspension bridge (レインボーブリッジ): two towers, the main cables hung between them and run down to an anchorage at either end,
// the hangers, and a stiffening truss that carries a road on top and a second deck inside. The towers stand where `towers` says (the map draws
// them as two tall buildings: those are replaced); the roads and railway the map draws along the bridge are left out of the town (spec.js),
// since they would otherwise be laid at the water.
//   towers       [[lat, lon], [lat, lon]]: the middle of each tower          towerHeight   metres above the water (default 126)
//   clearance    metres from the water to the underside of the truss (default 52)        truss   depth of the truss, metres (default 9)
//   width        of the deck, metres (default 29)                              side    length of each side span, tower to anchorage (default 114)
//   colour       of the steel (default white)                                   floodlight   colour the towers are lit after dark (default warm white)
//   cableLights  colour of the lamps along the cables after dark (default white), or 'rainbow'
import { registerBuilder, placeOf } from '../landmarks.js';

const C = hex => 'c|' + hex;

registerBuilder('suspension-bridge', (m, tools) => {
  const { batch, surface, site, replace, scene } = tools, A = placeOf(scene, ...m.towers[0]), B = placeOf(scene, ...m.towers[1]); if (!A || !B) throw new Error('the bridge needs its two towers');
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, nx = -uz, nz = ux, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, half = scene.size / 2 - 2;
  const T = (s, o, y) => [mx + ux * s + nx * o, y, mz + uz * s + nz * o], along = (x, z) => [(x - mx) * ux + (z - mz) * uz, (x - mx) * nx + (z - mz) * nz];
  for (const q of site.near) { const [, o] = along(q.x, q.z); if (Math.abs(o) < 70 && (q.b.height || 0) >= 25) replace(q); }
  const sea = Math.min(surface.heightAt(A[0], A[1]), surface.heightAt(B[0], B[1]), surface.heightAt(mx, mz)), W = (m.width || 29) / 2, clear = m.clearance || 52, depth = m.truss || 9, yLow = sea + clear, yTop = yLow + depth, TH = sea + (m.towerHeight || 126), side = m.side || 114;
  const towerSteel = `nl|${m.floodlight || '#fff1dc'}|0.8|${m.colour || '#eceeee'}`, lamp = hex => `nl|${hex}|2.6|#dfe2e2`, rainbow = ['#ff4a3d', '#ff9a2e', '#ffe14a', '#4be36a', '#3fb6ff', '#5a6bff', '#b65cff'];
  const steel = C(m.colour || '#eceeee'), shade = C('#cfd3d4'), conc = 'cn|#b9b5ab', road = C('#3d4043'), line = C('#e6e6e0');
  const bar = (P, Q, r, key = steel) => { const d = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], len = Math.hypot(...d) || 1, w = d.map(v => v / len), a0 = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [w[1] * a0[2] - w[2] * a0[1], w[2] * a0[0] - w[0] * a0[2], w[0] * a0[1] - w[1] * a0[0]], sl = Math.hypot(...s), s1 = s.map(v => v / sl * r), t = [w[1] * s1[2] - w[2] * s1[1], w[2] * s1[0] - w[0] * s1[2], w[0] * s1[1] - w[1] * s1[0]];
    const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [s1[0] * a + t[0] * b, s1[1] * a + t[1] * b, s1[2] * a + t[2] * b]); for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; batch.quad(key, [P[0] + p[0], P[1] + p[1], P[2] + p[2]], [P[0] + q[0], P[1] + q[1], P[2] + q[2]], [Q[0] + q[0], Q[1] + q[1], Q[2] + q[2]], [Q[0] + p[0], Q[1] + p[1], Q[2] + p[2]]); } };
  // how far the bridge runs: from one edge of the town to the other (beyond the anchorages it goes on as the approach viaduct)
  const reach = dir => { let s = 0; while (s < 2000) { const p = T(dir * (s + 4), 0, 0); if (Math.abs(p[0]) > half || Math.abs(p[2]) > half) break; s += 4; } return dir * s; }, s0 = reach(-1), s1 = reach(1), anchor = L / 2 + side;
  // the two decks, their kerbs and lane lines, and the truss between them: chords, posts and diagonals in every panel
  const panel = 9.5, n = Math.round((s1 - s0) / panel);
  for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, mid = (a + b) / 2, c = T(mid, 0, 0), hl = (b - a) / 2 + 0.02;
    batch.box(road, c[0], yTop - 0.2, c[2], ux, uz, hl, 0.22, W); batch.box(road, c[0], yLow + 0.22, c[2], ux, uz, hl, 0.22, W - 1.2);
    for (const o of [-W + 0.4, W - 0.4]) { const e = T(mid, o, 0); batch.box(shade, e[0], yTop + 0.45, e[2], ux, uz, hl, 0.45, 0.16); batch.box('nl|#dfe8ff|0.9|#eceeee', e[0], yTop + 1.15, e[2], ux, uz, hl, 0.06, 0.06); }       // parapet, and a rail that shows as a line of light after dark
    { const e = T(mid, 0, 0); batch.box(shade, e[0], yTop + 0.4, e[2], ux, uz, hl, 0.4, 0.25); if (i % 2 === 0) for (const o of [-W / 2, W / 2]) { const f = T(mid, o, 0); batch.box(line, f[0], yTop + 0.03, f[2], ux, uz, hl * 0.55, 0.012, 0.08); } }   // the middle wall, the lane lines
    { const e = T(mid, 0, 0); batch.box(C('#9b9f9f'), e[0], yLow + 0.95, e[2], ux, uz, hl, 0.5, 3.6); }                                                                   // the guideway of the railway on the lower deck
    for (const o of [-W, W]) { bar(T(a, o, yTop - 0.6), T(b, o, yTop - 0.6), 0.42); bar(T(a, o, yLow + 0.1), T(b, o, yLow + 0.1), 0.42); bar(T(a, o, yLow), T(a, o, yTop - 0.4), 0.26); bar(i % 2 ? T(a, o, yLow) : T(a, o, yTop - 0.6), i % 2 ? T(b, o, yTop - 0.6) : T(b, o, yLow), 0.24); }
    bar(T(a, -W, yLow), T(a, W, yLow), 0.3, shade); bar(T(a, -W, yLow), T(b, W, yLow), 0.16, shade); }
  // the road lamps down the middle of the upper deck
  for (let s = s0 + 20; s < s1 - 10; s += 38) { const p = T(s, 0, 0); batch.box(shade, p[0], yTop + 5, p[2], ux, uz, 0.09, 4.3, 0.09); for (const sd of [-1, 1]) { const q = T(s, sd * 1.6, yTop + 9.2); batch.box(shade, q[0], q[1], q[2], nx, nz, 1.6, 0.07, 0.09); const h = T(s, sd * 3.0, yTop + 9.05); batch.box('nl|#ffe9c4|3.2|#d7d9d9', h[0], h[1], h[2], nx, nz, 0.7, 0.14, 0.3); } }
  // the towers: two legs drawing in as they rise, tied by cross beams under the deck, above it and at the head, on piers standing in the water
  const yCable = TH - 2.5, legO = W + 2.6;
  for (const sT of [-L / 2, L / 2]) { for (const sd of [-1, 1]) { const rows = 12; for (let k = 0; k < rows; k++) { const t0 = k / rows, t1 = (k + 1) / rows, y0 = sea + 6 + (TH - sea - 6) * t0, y1 = sea + 6 + (TH - sea - 6) * t1, w = t => [3.9 - 1.2 * t, 3.0 - 0.9 * t], o = t => sd * (legO - 1.4 * t);
          const [a0, b0] = w(t0), [a1, b1] = w(t1), c = (t, da, db, y, aa, bb) => T(sT + da * aa, o(t) + db * bb, y); const ring = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
          for (let e = 0; e < 4; e++) { const p = ring[e], q = ring[(e + 1) % 4]; batch.quad(towerSteel, c(t0, p[0], p[1], y0, a0, b0), c(t0, q[0], q[1], y0, a0, b0), c(t1, q[0], q[1], y1, a1, b1), c(t1, p[0], p[1], y1, a1, b1), [0, t0 * 6, 1, t1 * 6]); } }
        { const p = T(sT, sd * legO, 0); batch.box(conc, p[0], sea + 2.6, p[2], ux, uz, 7.5, 3.6, 6.2); batch.box(C('#a7a399'), p[0], sea + 6.3, p[2], ux, uz, 5.6, 0.4, 4.6); surface.solids.circle(p[0], p[2], 6, TH); }
        { const p = T(sT, sd * (legO - 1.4), TH + 0.5); batch.box(shade, p[0], p[1], p[2], ux, uz, 1.5, 0.5, 1.9); batch.box('nl|#ff3526|3|#c03a2c', p[0], TH + 1.3, p[2], ux, uz, 0.3, 0.35, 0.3); } }
    for (const [y, h] of [[yLow - 4.5, 2.2], [yTop + (TH - yTop) * 0.5, 1.9], [TH - 4.5, 2.4]]) { const t = (y - sea - 6) / (TH - sea - 6), p = T(sT, 0, y); batch.box(towerSteel, p[0], p[1], p[2], nx, nz, legO - 1.4 * t, h, 1.9 - 0.5 * t); } }
  // the two main cables: hung in a curve between the towers, run down straight to the anchorages; a hanger to the deck at every other panel
  const yMid = yTop + 4, cable = s => { const a = Math.abs(s); if (a <= L / 2) return yMid + (yCable - yMid) * Math.pow(2 * s / L, 2); const t = Math.min(1, (a - L / 2) / side); return yCable + (yTop + 1.5 - yCable) * t - 6 * t * (1 - t); };
  for (const o of [-(W + 1.2), W + 1.2]) { for (let s = -anchor, step=tools.detailed ? 2.5 : 5; s < anchor - 0.01; s += step) bar(T(s, o, cable(s)), T(Math.min(anchor, s + step), o, cable(Math.min(anchor, s + step))), 0.38);
    { let k = 0; for (let s = -anchor + 4; s < anchor - 2; s += 7.6, k++) { const p = T(s, o, cable(s) + 0.55); batch.box(lamp(m.cableLights === 'rainbow' ? rainbow[Math.floor((s + anchor) / (2 * anchor) * 7) % 7] : (m.cableLights || '#fff6e6')), p[0], p[1], p[2], ux, uz, 0.32, 0.26, 0.32); } }      // the lamps strung along the cable
    for (let s = -anchor + 12; s < anchor - 6; s += 11.4) { if (Math.abs(Math.abs(s) - L / 2) < 6) continue; const y = cable(s); if (y - yTop > 1.2) bar(T(s, o, yTop + 0.3), T(s, o, y), 0.07, shade); } }
  // the anchorages: great stepped blocks of concrete either side of the roadway, which hold the cables down; the cables run into their sloping
  // backs, and the decks pass between them over a cross wall
  const wall = (pts, o0, o1, y0f, key = conc) => { for (let i = 0; i < pts.length - 1; i++) { const [sa, ya] = pts[i], [sb, yb] = pts[i + 1]; for (const o of [o0, o1]) batch.quad(key, T(sa, o, y0f), T(sb, o, y0f), T(sb, o, yb), T(sa, o, ya), [sa / 11, 0, sb / 11, (Math.max(ya, yb) - y0f) / 11]);
      batch.quad(key, T(sa, o0, ya), T(sb, o0, yb), T(sb, o1, yb), T(sa, o1, ya), [sa / 11, 0, sb / 11, Math.abs(o1 - o0) / 11]); }
    for (const [sx, yy] of [pts[0], pts.at(-1)]) batch.quad(key, T(sx, o0, y0f), T(sx, o1, y0f), T(sx, o1, yy), T(sx, o0, yy), [0, 0, Math.abs(o1 - o0) / 11, (yy - y0f) / 11]); };
  for (const sd of [-1, 1]) { const c = sd * (anchor + 16), p = T(c, 0, 0); if (Math.abs(p[0]) > half - 30 || Math.abs(p[2]) > half - 30) continue; const g = Math.min(sea, surface.heightAt(p[0], p[2])) - 1, top = yTop + 6;
    for (const os of [-1, 1]) { const o0 = os * (W + 1.0), o1 = os * (W + 12);
      wall([[c - sd * 30, yTop + 1.5], [c - sd * 12, top], [c + sd * 14, top], [c + sd * 14.01, yTop - 4], [c + sd * 30, yTop - 4]], o0, o1, g);
      { const e = T(c, os * (W + 6.5), top + 0.35); batch.box(C('#a7a399'), e[0], e[1], e[2], ux, uz, 14, 0.35, 6.2); }
      surface.solids.segment(...T(c - 28, os * (W + 6.5), 0).filter((_, i) => i !== 1), ...T(c + 28, os * (W + 6.5), 0).filter((_, i) => i !== 1), 6, top - g); }
    { const e = T(c, 0, (g + yLow - 0.6) / 2); batch.box(conc, e[0], e[1], e[2], ux, uz, 9, (yLow - 0.6 - g) / 2, W + 1.2, { uvScale: 6 }); } }
  // the piers of the approaches, beyond the anchorages
  for (const sd of [-1, 1]) for (const s of [...Array.from({ length: 12 }, (_, k) => anchor + 70 + k * 46).filter(v => v < Math.abs(sd < 0 ? s0 : s1) - 30), Math.abs(sd < 0 ? s0 : s1) - 3]) for (const o of [-W * 0.6, W * 0.6]) { const p = T(sd * s, o, 0), g = Math.min(surface.heightAt(p[0], p[2]), sea + 30); batch.box(conc, p[0], (g + yLow) / 2 - 0.5, p[2], ux, uz, 2.2, (yLow - g) / 2 + 0.5, 1.7); surface.solids.circle(p[0], p[2], 2.6, yLow - g); }
  (scene.quiet ||= []).push({ x: mx, z: mz, r: 60 });
});
