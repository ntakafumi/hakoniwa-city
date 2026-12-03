// kind 'castle-grounds': the grounds of a castle or palace that has no keep to stand for it (the Imperial Palace in Tokyo): its turrets on their
// stone walls, its bridges, its gates, and the halls inside.
//
//   turrets   [{ lat, lon, wings }]   a two-storey corner turret on the map building nearest that point; with `wings`, the long single-storey
//                                     turrets (tamon) that run out from it to either side, along the length of the map's outline
//   bridges   [{ lat, lon, style }]   the map's bridge nearest that point, built as 'stone-arch' (two arches of dressed granite, a stone
//                                     balustrade, bronze lamps) or 'iron' (an iron girder bridge with a railing and lamps)
//   precinct  radius in metres: gates where the map marks them, and every map building inside built as a turret or a hall
import { registerBuilder } from '../landmarks.js';
import { beam, drum } from '../landmark-builders.js';
import { keep, grounds } from './castle.js';

const C = hex => 'c|' + hex;

registerBuilder('castle-grounds', (m, tools) => {
  const { surface, site, info, replace, batch } = tools, colours = { walls: 'white', wallColour: m.wallColour, roofColour: m.roofColour, roofJoints: m.roofJoints, stoneColour: m.stoneColour }, done = new Set();
  const c = tools.scene.center, place = (lat, lon) => [(lon - c[1]) * 111320 * Math.cos(c[0] * Math.PI / 180), -(lat - c[0]) * 111132];
  for (const t of m.turrets || []) { const [tx, tz] = place(t.lat, t.lon), q = info.filter(q => Math.hypot(q.x - tx, q.z - tz) < 35).sort((a, b) => b.o.long - a.o.long)[0]; if (!q) continue;
    replace(q); done.add(q); const y0 = surface.heightAt(q.x, q.z), F = (a = 0) => ({ cx: q.x + q.o.ux * a, cz: q.z + q.o.uz * a, ux: q.o.ux, uz: q.o.uz, y0 });
    if (t.wings) keep({ ...colours, tiers: [[q.o.long, Math.min(q.o.short, 6.4), 3.5]], base: t.base ?? 3, spread: 0.3, shachi: false, gables: [] }, tools, F());
    keep({ ...colours, tiers: [[10.6, Math.min(Math.max(q.o.short, 8), 9.6), 4.1], [8.2, 7.2, 3.7]], base: (t.base ?? 3) + 0.3, spread: 0.3, shachi: '#6f7478', gables: [] }, tools, F(q.o.long * (t.along ?? 0.12))); }
  for (const b of surface.bridges) if (b.landmark?.id === m.id) (b.landmark.style === 'iron' ? ironBridge : stoneArchBridge)(tools, b, b.landmark);
  grounds(m, tools, site.x, site.z, colours, done);
});

// The frame of a bridge: a = metres along it from its first end, v = metres across, h = height above the level deck.
function frameOf(tools, b) {
  const p0 = b.points[0], p1 = b.points.at(-1), L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ux = (p1[0] - p0[0]) / L, uz = (p1[1] - p0[1]) / L, deck = Math.max(p0[2], p1[2]), mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  let water = tools.surface.waterAt(mid[0], mid[1]); if (Number.isNaN(water)) water = deck - 5;
  const P = (a, v, h) => [p0[0] + ux * a - uz * v, deck + h, p0[1] + uz * a + ux * v], box = (key, a, v, h, ha, hh, hv) => tools.batch.box(key, ...P(a, v, h), ux, uz, ha, hh, hv, /^[gu]\|/.test(key) ? { uvScale: 2.4 } : undefined);
  return { L, ux, uz, deck, water, P, box };
}

// A bronze lamp on a stone pedestal: a fluted column, a crown of four lanterns round one in the middle.
function lamp(tools, f, a, v) {
  const { batch } = tools, bronze = 'u|#55705f', glassC = C('#f3ecd2'), [x, , z] = f.P(a, v, 0), y = f.deck + 1.35;
  drum(batch, bronze, x, z, y, y + 0.3, 0.2, 0.14, 8); drum(batch, bronze, x, z, y + 0.3, y + 1.9, 0.085, 0.07, 8); drum(batch, bronze, x, z, y + 1.9, y + 2.05, 0.16, 0.16, 8);
  const lantern = (lx, lz, ly, s) => { drum(batch, glassC, lx, lz, ly, ly + 0.34 * s, 0.13 * s, 0.16 * s, 6); drum(batch, bronze, lx, lz, ly + 0.34 * s, ly + 0.5 * s, 0.19 * s, 0.03, 6); drum(batch, bronze, lx, lz, ly - 0.06, ly, 0.06, 0.13 * s, 6); };
  lantern(x, z, y + 2.3, 1.25); drum(batch, bronze, x, z, y + 2.05, y + 2.3, 0.05, 0.05, 6);
  for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + Math.PI / 4, lx = x + Math.cos(t) * 0.5, lz = z + Math.sin(t) * 0.5; beam(batch, bronze, [x, y + 1.95, z], [lx, y + 1.85, lz], 0.045); lantern(lx, lz, y + 1.9, 1); }
}

// Two arches of dressed granite over the moat (the Main Gate Stone Bridge, "Nijubashi").
function stoneArchBridge(tools, b, spec) {
  const { batch, surface } = tools, f = frameOf(tools, b), { L, P, box } = f, W = (spec.width || 12.8) / 2, stone = 'g|#d6d1c5', dark = 'g|#aaa69b', drop = f.water - f.deck;
  const abut = Math.min(4, L * 0.09), pier = Math.min(3.4, L * 0.08), S = (L - 2 * abut - pier) / 2, rise = Math.min(-drop - 1.3, S * 0.4), centres = [abut + S / 2, L - abut - S / 2];
  const under = a => { for (const cA of centres) { const t = (a - cA) / (S / 2); if (Math.abs(t) < 1) return drop + rise * Math.sqrt(1 - t * t); } return drop - 0.8; };   // the underside of the bridge at a (relative to the deck)
  box('g|#c9c4b8', L / 2, 0, -0.2, L / 2 + 1.2, 0.22, W);                                                              // the roadway, paved in stone
  const N = 64; for (let i = 0; i < N; i++) { const a0 = L * i / N, a1 = L * (i + 1) / N, u0 = under(a0), u1 = under(a1);
    for (const s of [-1, 1]) { const A = P(a0, s * W, u0), B = P(a1, s * W, u1), Cc = P(a1, s * W, 0), D = P(a0, s * W, 0), uv = [a0 / 2.4, u0 / 2.4, a1 / 2.4, 0];
      batch.quad(stone, A, B, Cc, D, uv); batch.quad(stone, B, A, D, Cc, uv); }
    if (u0 > drop - 0.5 || u1 > drop - 0.5) { batch.quad(dark, P(a0, -W, u0), P(a0, W, u0), P(a1, W, u1), P(a1, -W, u1)); batch.quad(dark, P(a0, W, u0), P(a0, -W, u0), P(a1, -W, u1), P(a1, W, u1));       // the vault
      for (const s of [-1, 1]) beam(batch, 'g|#e6e1d6', P(a0, s * (W + 0.06), u0 + 0.16), P(a1, s * (W + 0.06), u1 + 0.16), 0.36); } }                                                      // the ring of arch stones
  for (const s of [-1, 1]) { box(stone, L / 2, s * (W + 0.12), -0.42, L / 2 + 1.2, 0.12, 0.2);                                                                              // a string course under the parapet
    box(stone, L / 2, s * (W - 0.18), 0.14, L / 2 + 1.2, 0.14, 0.2); box(stone, L / 2, s * (W - 0.18), 1.02, L / 2 + 1.2, 0.1, 0.22);                                       // the balustrade: plinth, balusters, rail
    for (let a = -0.9; a <= L + 0.9; a += 0.42) box(stone, a, s * (W - 0.18), 0.6, 0.085, 0.34, 0.085);
    for (const a of [-1.2, abut, L / 2, L - abut, L + 1.2]) { box(stone, a, s * (W - 0.18), 0.68, 0.34, 0.68, 0.34); box(stone, a, s * (W - 0.18), 1.42, 0.4, 0.07, 0.4); }           // pedestals
    for (const a of [-1.2, L / 2, L + 1.2]) lamp(tools, f, a, s * (W - 0.18));
    surface.solids.segment(...P(-1.2, s * (W - 0.18), 0).filter((_, i) => i !== 1), ...P(L + 1.2, s * (W - 0.18), 0).filter((_, i) => i !== 1), 0.3, 1.3); }
  box(stone, L / 2, 0, (drop + rise * 0.2 - 0.8) / 2 - 0.4, pier / 2 + 0.5, Math.abs(drop) / 2 + 0.2, W + 0.5);                                                             // the pier, standing out a little, down into the water
}

// An iron bridge on a low arch of girders (the Main Gate Iron Bridge).
function ironBridge(tools, b, spec) {
  const { batch, surface } = tools, f = frameOf(tools, b), { L, P, box } = f, W = (spec.width || 10) / 2, iron = C('#3d4a45'), drop = f.water - f.deck;
  box('g|#c9c4b8', L / 2, 0, -0.18, L / 2 + 1, 0.2, W); box(iron, L / 2, 0, -0.55, L / 2, 0.18, W + 0.05);
  const N = 20, rise = Math.min(-drop - 1.2, L * 0.16), arc = a => -0.75 - rise * (1 - Math.sqrt(Math.max(0, 1 - ((a - L / 2) / (L / 2)) ** 2)));
  for (const v of [-W, -W / 3, W / 3, W]) for (let i = 0; i < N; i++) { const a0 = L * i / N, a1 = L * (i + 1) / N; beam(batch, iron, P(a0, v, arc(a0)), P(a1, v, arc(a1)), 0.3); if (i % 2 === 0 && i) beam(batch, iron, P(a0, v, arc(a0)), P(a0, v, -0.7), 0.1); }
  for (const s of [-1, 1]) { box(iron, L / 2, s * (W - 0.1), 1.05, L / 2 + 1, 0.05, 0.07); box(iron, L / 2, s * (W - 0.1), 0.1, L / 2 + 1, 0.05, 0.06);
    for (let a = -0.9; a <= L + 0.9; a += 0.18) box(iron, a, s * (W - 0.1), 0.58, 0.018, 0.46, 0.018);
    for (let a = -1; a <= L + 1.01; a += (L + 2) / 8) box(iron, a, s * (W - 0.1), 0.62, 0.08, 0.62, 0.08);
    for (const a of [-1, L + 1]) { box('g|#d6d1c5', a, s * (W - 0.1), 0.68, 0.4, 0.68, 0.4); lamp(tools, f, a, s * (W - 0.1)); }
    surface.solids.segment(...P(-1, s * (W - 0.1), 0).filter((_, i) => i !== 1), ...P(L + 1, s * (W - 0.1), 0).filter((_, i) => i !== 1), 0.25, 1.3); }
  for (const a of [0, L]) box('g|#bdb8ac', a + (a ? 1.4 : -1.4), 0, drop / 2 - 0.3, 1.6, Math.abs(drop) / 2 + 0.3, W + 0.6);                                                 // stone abutments
}
