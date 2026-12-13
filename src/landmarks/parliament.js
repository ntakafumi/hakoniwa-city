// A great public building of pale granite on the map's own outlines: every part of it within `replace.radius` is rebuilt in stone to the
// map's height, with a plinth below and a cornice above, and the highest part carries a stepped pyramid (国会議事堂: its central tower).
//   height    metres to the top of the pyramid (default: the map's highest part + a quarter)        wall   colour of the stone
//   facing    degrees from north the entrance front faces: a portico of tall columns is built there (omit for none)
//   shaft     fraction of `height` at which the pyramid begins (default 0.76)                          steps  number of steps in the pyramid (default 9)
import * as THREE from 'three';
import { registerBuilder } from '../landmarks.js';

const C = hex => 'c|' + hex;

registerBuilder('stone-palace', (m, tools) => {
  const { batch, surface, site, replace, scene } = tools, parts = site.near.filter(q => (q.b.height || 0) > 0); if (!parts.length) throw new Error('no building in the map here');
  for (const q of parts) replace(q);
  const wall = m.wall || '#cdc5b4', key = part => `f|tower|${wall}|${part}|masonry`, pale = `g|${m.trim || '#d9d2c3'}`, deep = `g|${m.base || '#a9a294'}`, roofKey = C('#8d8a82');
  const y0 = Math.min(...parts.flatMap(q => q.b.rings[0].map(([x, z]) => surface.heightAt(x, z)))), topPart = parts.reduce((a, b) => (b.b.height > a.b.height ? b : a)), H = m.height || topPart.b.height * 1.25, floor = m.floor || 5, bay = m.bay || 3.6;
  const clean = ring => { let r = ring.slice(); if (r.length > 3 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.01) r.pop(); return r.filter((p, i) => Math.hypot(p[0] - r[(i + 1) % r.length][0], p[1] - r[(i + 1) % r.length][1]) > 0.05); };
  const q2 = (k, a, b, c, d, uv) => batch.quad(k, a, b, c, d, uv);
  // one block: its walls in stone with tall windows, a plinth, a cornice that stands out at the top, and a flat roof behind a parapet
  const block = (ring, ya, yb, opt = {}) => { const n = ring.length;
    for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue; const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nb = Math.max(1, Math.round(L / bay)), nf = Math.max(1, Math.round((yb - ya) / floor)), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (opt.plain) q2(pale, [a[0], yb, a[1]], [b[0], yb, b[1]], [b[0], ya, b[1]], [a[0], ya, a[1]], [0, 0, L / 3, (yb - ya) / 3]); else q2(key('upper'), [a[0], yb, a[1]], [b[0], yb, b[1]], [b[0], ya, b[1]], [a[0], ya, a[1]], [0, 0, nb, nf]);
      if (!opt.plain && ya <= y0 + 0.5) batch.box(deep, mx, ya + 0.9, mz, dx, dz, L / 2 + 0.12, 0.95, 0.14);                                     // the plinth
      batch.box(pale, mx, yb - 0.35, mz, dx, dz, L / 2 + 0.3, 0.4, 0.34); batch.box(pale, mx, yb + 0.35, mz, dx, dz, L / 2 + 0.1, 0.36, 0.16);          // the cornice, the parapet
      if (!opt.plain && L > 9 && yb - ya > 9) for (let k = 0; k <= nb; k += 2) { const t = L * k / nb; batch.box(pale, a[0] + dx * t, (ya + yb) / 2 + 0.6, a[1] + dz * t, dx, dz, 0.34, (yb - ya) / 2 - 1.5, 0.2); } }   // pilasters between the windows
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), [])) { batch.tri(roofKey, [ring[i][0], yb, ring[i][1]], [ring[j][0], yb, ring[j][1]], [ring[k][0], yb, ring[k][1]]); batch.tri(roofKey, [ring[i][0], yb, ring[i][1]], [ring[k][0], yb, ring[k][1]], [ring[j][0], yb, ring[j][1]]); } };
  const shaftTop = y0 + H * (m.shaft ?? 0.76);
  // The map draws the building as parts laid one inside another (the whole outline at the height of the wings, the higher blocks again within
  // it), and some parts twice. A wall built twice in one place flickers, so: a part drawn twice is built once, and a part that stands inside a
  // lower one begins at that one's roof instead of at the ground.
  const inside = (x, z, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const seen = new Set(), rings = new Map(parts.map(q => [q, clean(q.b.rings[0])]));
  for (const q of parts) { const ring = rings.get(q); if (ring.length < 3) continue; const sig = Math.round(q.x * 2) + ',' + Math.round(q.z * 2) + ',' + Math.round(q.b.height) + ',' + ring.length; if (seen.has(sig)) continue; seen.add(sig);
    const top = q === topPart ? shaftTop : y0 + q.b.height; let from = y0 + (q.b.minHeight || 0); for (const o of parts) if (o !== q && o.b.height < q.b.height - 0.5 && rings.get(o).length >= 3 && inside(q.x, q.z, rings.get(o))) from = Math.max(from, y0 + o.b.height - 0.05);
    if (top - from < 0.6) continue; block(ring, from, top);
    if ((q.b.minHeight || 0) < 3) for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; surface.solids.segment(a[0], a[1], b[0], b[1], 0.4, q.b.height); } }
  // the pyramid: steps of stone drawing in to a small flat top
  { const ring = clean(topPart.b.rings[0]), cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length, n = m.steps || 9;
    for (let k = 0; k < n; k++) { const s = 0.94 - 0.7 * k / (n - 1), ya = shaftTop + (y0 + H - shaftTop) * k / n, yb = shaftTop + (y0 + H - shaftTop) * (k + 1) / n; block(ring.map(p => [cx + (p[0] - cx) * s, cz + (p[1] - cz) * s]), ya, yb, { plain: true }); } }
  // the entrance: where the building stands furthest forward before its tower, a row of tall round columns under a deep entablature, on a
  // flight of broad steps
  if (m.facing != null) { const f = m.facing * Math.PI / 180, tx = topPart.x, tz = topPart.z; let fx = Math.sin(f), fz = -Math.cos(f), best = null;
    // the building is square to itself, not to the compass: take the front as the side of its longest wall that looks most nearly the way asked
    { let long = 0, ex = 0, ez = 1; for (const q of parts) { const ring = clean(q.b.rings[0]); for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > long) { long = L; ex = (b[0] - a[0]) / L; ez = (b[1] - a[1]) / L; } } }
      const c = [[ex, ez], [-ex, -ez], [-ez, ex], [ez, -ex]].reduce((p, q) => (q[0] * fx + q[1] * fz > p[0] * fx + p[1] * fz ? q : p)); fx = c[0]; fz = c[1]; }
    for (const q of parts) { const ring = clean(q.b.rings[0]); for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        const fwd = (mx - tx) * fx + (mz - tz) * fz, side = Math.abs(-(mx - tx) * fz + (mz - tz) * fx), facing = Math.abs(((b[0] - a[0]) * fx + (b[1] - a[1]) * fz) / L); if (L < 4 || side > 14 || facing > 0.35) continue; if (!best || fwd > best.fwd) best = { a, b, L, fwd, h: q.b.height, ring }; } }
    if (best) { const dx = (best.b[0] - best.a[0]) / best.L, dz = (best.b[1] - best.a[1]) / best.L, on = best.ring.filter(p => Math.abs((p[0] - best.a[0]) * fx + (p[1] - best.a[1]) * fz) < 5).map(p => (p[0] - best.a[0]) * dx + (p[1] - best.a[1]) * dz), t0 = Math.min(...on), t1 = Math.max(...on);        // the whole of that front, not one length of it
      best.b = [best.a[0] + dx * t1, best.a[1] + dz * t1]; best.a = [best.a[0] + dx * t0, best.a[1] + dz * t0]; best.L = t1 - t0; if (best.L < 7) best = null; }
    if (best) { const { a, b, L, h } = best, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, n = Math.max(4, Math.round(L / 3.4)), out = 2.6, base = y0 + 3.2, top = y0 + h - 2.2, r = 0.58, Pp = (t, o, y) => [a[0] + dx * t + fx * o, y, a[1] + dz * t + fz * o];
      for (let k = 0; k <= n; k++) { const c = Pp(L * (0.06 + 0.88 * k / n), out, 0); for (let i = 0, sides=tools.detailed ? 24 : 12; i < sides; i++) { const a0 = i * 2*Math.PI / sides, a1 = (i + 1) * 2*Math.PI / sides, rr = y => r * (1 - 0.12 * (y - base) / (top - base));
          batch.quad(pale, [c[0] + Math.cos(a0) * r, base, c[2] + Math.sin(a0) * r], [c[0] + Math.cos(a1) * r, base, c[2] + Math.sin(a1) * r], [c[0] + Math.cos(a1) * rr(top), top, c[2] + Math.sin(a1) * rr(top)], [c[0] + Math.cos(a0) * rr(top), top, c[2] + Math.sin(a0) * rr(top)], [i / 2, 0, (i + 1) / 2, (top - base) / 2]); }
        batch.box(pale, c[0], base - 0.2, c[2], dx, dz, r * 1.35, 0.22, r * 1.35); batch.box(pale, c[0], top + 0.18, c[2], dx, dz, r * 1.25, 0.2, r * 1.25); surface.solids.circle(c[0], c[2], r + 0.1, h); }
      { const c = Pp(L / 2, out * 0.55, top + 1.25); batch.box(pale, c[0], c[1], c[2], dx, dz, L * 0.47, 0.9, out * 0.62 + 0.4); const e = Pp(L / 2, out * 0.55, top + 2.35); batch.box(pale, e[0], e[1], e[2], dx, dz, L * 0.47 + 0.35, 0.22, out * 0.62 + 0.75);
        const p = Pp(L / 2, out * 0.5, (y0 + base) / 2 - 0.2); batch.box(deep, p[0], p[1], p[2], dx, dz, L * 0.47, (base - y0) / 2 + 0.2, out * 0.5 + 0.9);
        const ns = Math.ceil((base - y0) / 0.18); for (let k = 0; k < ns; k++) { const q = Pp(L / 2, out + 1.4 + 0.36 * (k + 0.5), y0 + (base - y0) * (ns - k - 1) / ns / 2); batch.box(k % 2 ? pale : deep, q[0], q[1], q[2], dx, dz, L * 0.4, (base - y0) * (ns - k - 1) / ns / 2 + 0.09, 0.18); } } } }
  (scene.quiet ||= []).push({ x: site.x, z: site.z, r: m.quiet ?? 170 });
});
