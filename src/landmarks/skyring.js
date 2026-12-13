// Twin towers joined at the top by a deck with a round hole in it (梅田スカイビル: two towers of mirror glass, a "floating garden" across
// their heads, the sky seen through its ring). Everything stands on the map's own outlines: the parts of the building within `replace.radius`
// that rise above 100 m are the two towers (west and east of the part that starts high up, which is the deck).
//   height    metres to the top of the ring walk on the roof (default 173)        deck   metres at which the deck begins (default: the map's, or 0.82 of the height)
//   wall      colour of the glass                                                  hole   radius of the ring, metres (default: from the gap between the towers)
import { registerBuilder } from '../landmarks.js';

const C = hex => 'c|' + hex;

registerBuilder('sky-ring', (m, tools) => {
  const { batch, surface, site, replace, scene } = tools, parts = site.near.filter(q => (q.b.height || 0) > 100); if (parts.length < 3) throw new Error('the map has no twin towers with a deck here');
  for (const q of parts) replace(q);
  const ringOf = q => q.b.rings[0], deckPart = parts.find(q => (q.b.minHeight || 0) > 50) || parts.reduce((a, b) => (a.b.height > b.b.height ? a : b));
  // the frame: v runs along the longest wall of the towers, u across from one tower to the other
  let best = 0, vx = 0, vz = 1; for (const q of parts) { const r = ringOf(q); for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; vx = (b[0] - a[0]) / L; vz = (b[1] - a[1]) / L; } } }
  if (vz < 0) { vx = -vx; vz = -vz; } const ux = vz, uz = -vx, ox = deckPart.x, oz = deckPart.z, toUV = ([x, z]) => [(x - ox) * ux + (z - oz) * uz, (x - ox) * vx + (z - oz) * vz];
  const box2 = qs => { const p = qs.flatMap(q => ringOf(q).map(toUV)); return { u0: Math.min(...p.map(a => a[0])), u1: Math.max(...p.map(a => a[0])), v0: Math.min(...p.map(a => a[1])), v1: Math.max(...p.map(a => a[1])) }; };
  const dc = toUV([deckPart.x, deckPart.z])[0], towers = [parts.filter(q => q !== deckPart && toUV([q.x, q.z])[0] < dc), parts.filter(q => q !== deckPart && toUV([q.x, q.z])[0] >= dc)].filter(t => t.length).map(box2), all = box2(parts);
  if (towers.length < 2) throw new Error('the map has no twin towers with a deck here');
  const y0 = Math.min(...parts.flatMap(q => ringOf(q).map(([x, z]) => surface.heightAt(x, z)))), H = m.height || 173, yd = y0 + (m.deck || deckPart.b.minHeight || H * 0.82), yt = y0 + H - 5, wall = m.wall || '#8fa3b1', floor = 4.1, bay = 3.2;
  const P = (u, v, y) => [ox + ux * u + vx * v, y, oz + uz * u + vz * v], key = part => part === 'ground' ? `f|tower|${wall}|ground|glass` : `mg|${wall}`, dark = C('#3f4a52'), q2 = (k, a, b, c, d, uv) => batch.quad(k, a, b, c, d, uv);
  // an upright wall of glass from (ua, va) to (ub, vb), between two heights: one pane of the picture to a bay and a storey
  const face = (ua, va, ub, vb, ya, yb, part = 'upper') => { const L = Math.hypot(ub - ua, vb - va), nb = Math.max(1, Math.round(L / bay)), nf = Math.max(1, Math.round((yb - ya) / floor)); q2(key(part), P(ua, va, yb), P(ub, vb, yb), P(ub, vb, ya), P(ua, va, ya), [0, 0, nb, nf]); };
  const block = (b, ya, yb, lobby) => { const c = [[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]]; for (let i = 0; i < 4; i++) { const a = c[i], d = c[(i + 1) % 4]; if (lobby) face(a[0], a[1], d[0], d[1], ya, ya + 7, 'ground'); face(a[0], a[1], d[0], d[1], lobby ? ya + 7 : ya, yb);
      const e = P(a[0], a[1], (ya + yb) / 2); batch.box(dark, e[0], e[1], e[2], ux, uz, 0.3, (yb - ya) / 2, 0.3); } };
  for (const t of towers) { block(t, y0, yd, true); surface.solids?.segment?.(...P(t.u0, t.v0, 0).filter((_, i) => i !== 1), ...P(t.u1, t.v1, 0).filter((_, i) => i !== 1), (t.u1 - t.u0) / 2, H, y0); }
  // the deck across their heads, and the ring through it
  const gap0 = towers[0].u1, gap1 = towers[1].u0, hc = [(gap0 + gap1) / 2, (all.v0 + all.v1) / 2], R = m.hole || Math.min((gap1 - gap0) * 0.44, (all.v1 - all.v0) * 0.3), N = 48;
  block(all, yd, yt, false);
  const edge = a => { const c = Math.cos(a), s = Math.sin(a), tu = c > 0 ? (all.u1 - hc[0]) / c : c < 0 ? (all.u0 - hc[0]) / c : Infinity, tv = s > 0 ? (all.v1 - hc[1]) / s : s < 0 ? (all.v0 - hc[1]) / s : Infinity, t = Math.min(tu, tv); return [hc[0] + c * t, hc[1] + s * t]; };
  const angles = [...Array.from({ length: N }, (_, k) => k * 2 * Math.PI / N), ...[[all.u0, all.v0], [all.u1, all.v0], [all.u1, all.v1], [all.u0, all.v1]].map(([u, v]) => (Math.atan2(v - hc[1], u - hc[0]) + 2 * Math.PI) % (2 * Math.PI))].sort((a, b) => a - b);
  for (let k = 0; k < angles.length; k++) { const a0 = angles[k], a1 = k + 1 < angles.length ? angles[k + 1] : angles[0] + 2 * Math.PI; if (a1 - a0 < 1e-6) continue; const i0 = [hc[0] + Math.cos(a0) * R, hc[1] + Math.sin(a0) * R], i1 = [hc[0] + Math.cos(a1) * R, hc[1] + Math.sin(a1) * R], e0 = edge(a0), e1 = edge(a1);
    q2(C('#8e959a'), P(i0[0], i0[1], yt), P(i1[0], i1[1], yt), P(e1[0], e1[1], yt), P(e0[0], e0[1], yt)); q2(C('#62757f'), P(i0[0], i0[1], yd), P(i1[0], i1[1], yd), P(e1[0], e1[1], yd), P(e0[0], e0[1], yd));
    q2(key('upper'), P(i0[0], i0[1], yt), P(i1[0], i1[1], yt), P(i1[0], i1[1], yd), P(i0[0], i0[1], yd), [k / 2, 0, (k + 1) / 2, Math.round((yt - yd) / floor)]);
    // the walk round the ring on the roof, open to the sky, with its rail
    const o0 = [hc[0] + Math.cos(a0) * (R + 5), hc[1] + Math.sin(a0) * (R + 5)], o1 = [hc[0] + Math.cos(a1) * (R + 5), hc[1] + Math.sin(a1) * (R + 5)], w = C('#e6e9ea');
    q2(w, P(i0[0], i0[1], yt + 3.4), P(i1[0], i1[1], yt + 3.4), P(o1[0], o1[1], yt + 3.4), P(o0[0], o0[1], yt + 3.4)); q2(w, P(o0[0], o0[1], yt + 3.4), P(o1[0], o1[1], yt + 3.4), P(o1[0], o1[1], yt), P(o0[0], o0[1], yt)); q2(w, P(i0[0], i0[1], yt + 3.4), P(i1[0], i1[1], yt + 3.4), P(i1[0], i1[1], yt), P(i0[0], i0[1], yt));
    for (const p of [i0, o0]) { const e = P(p[0], p[1], yt + 4.0); batch.box(C('#c9ced1'), e[0], e[1], e[2], ux, uz, 0.05, 0.6, 0.05); } }
  // the two moving stairs that cross the open air under the ring, each in its tube of glass; the bridge lower down; the lift shafts of glass
  const tube = (A, B, r, k) => { const n = tools.detailed ? 16 : 8, d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d), w = [d[0] / L, d[1] / L, d[2] / L], s = [-w[2], 0, w[0]], sl = Math.hypot(s[0], s[2]) || 1, s1 = [s[0] / sl, 0, s[2] / sl], t = [w[1] * s1[2], w[2] * s1[0] - w[0] * s1[2], -w[1] * s1[0]];
    for (let i = 0; i < n; i++) { const a0 = i * 2 * Math.PI / n, a1 = (i + 1) * 2 * Math.PI / n, off = a => [(s1[0] * Math.cos(a) + t[0] * Math.sin(a)) * r, (t[1] * Math.sin(a)) * r, (s1[2] * Math.cos(a) + t[2] * Math.sin(a)) * r], o0 = off(a0), o1 = off(a1);
      q2(k, [A[0] + o0[0], A[1] + o0[1], A[2] + o0[2]], [A[0] + o1[0], A[1] + o1[1], A[2] + o1[2]], [B[0] + o1[0], B[1] + o1[1], B[2] + o1[2]], [B[0] + o0[0], B[1] + o0[1], B[2] + o0[2]]); } };
  const glassy = C('#a9b8c0'), drop = Math.min(22, (yd - y0) * 0.16);
  tube(P(gap0, hc[1] - R * 0.35, yd - drop), P(hc[0] + R * 0.75, hc[1] - R * 0.35, yd + 0.5), 1.7, glassy); tube(P(gap1, hc[1] + R * 0.35, yd - drop), P(hc[0] - R * 0.75, hc[1] + R * 0.35, yd + 0.5), 1.7, glassy);
  { const yb = y0 + (yd - y0) * 0.6, c = P(hc[0], all.v0 + (all.v1 - all.v0) * 0.72, yb); batch.box(key('blank'), c[0], c[1], c[2], ux, uz, (gap1 - gap0) / 2, 1.8, 2.2); }
  for (const [u, v] of [[gap0 + 3.2, hc[1] - R * 1.05], [gap1 - 3.2, hc[1] + R * 1.05]]) { const b = { u0: u - 2.2, u1: u + 2.2, v0: v - 2.2, v1: v + 2.2 }; block(b, y0, yd, false); }
  (scene.quiet ||= []).push({ x: ox, z: oz, r: m.quiet ?? 70 });
});
