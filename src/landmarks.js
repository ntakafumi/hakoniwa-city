// Landmarks: symbols everybody knows, built by hand where the general rules would get them wrong.
//
// Drawn from the map alone, Tokyo Tower was a stepped office block and stopped at 150 m; a castle keep is a box. A landmark that people know cannot
// be left like that. But the town is still made from the map: a landmark only replaces the few map buildings that are the landmark itself.
//
// The design has two layers, so that more can be added later without touching the core (other parts of Japan, other countries):
//
//   1. KINDS (builders). A kind knows how to draw one sort of thing from a handful of numbers: 'lattice-tower', 'round-tower', 'candle-tower' ...
//      A builder is a function (landmark, context) => void. New kinds are added with registerBuilder(kind, fn).
//   2. LANDMARKS (data). One entry per landmark: where it is, which kind it is, and its numbers. Entries are plain data (they can be kept as JSON),
//      so most new landmarks need no code at all: the Eiffel Tower is a 'lattice-tower' with other numbers. Packs are added with registerLandmarks(list).
//
// A pack is therefore a list of entries, plus (only when it brings a new sort of thing) a builder or two. The pack for Japan is src/landmarks/japan.js.
// A page can add its own before building a town:  hakoniwa.landmarks.registerLandmarks([...]),  hakoniwa.landmarks.registerBuilder('my-kind', fn).
//
// Rules a landmark keeps:
//   - It is placed by the map: at the map building it replaces (the nearest one to its latitude and longitude), facing as that building faces.
//   - Its numbers are common knowledge about it (overall height, the heights of its decks or storeys), never guesses about the town around it.
//   - If its place is not in the town, or its builder fails, nothing happens and the map is drawn as usual. A landmark can never break a town.

const BUILDERS = new Map(), LANDMARKS = [];
export function registerBuilder(kind, build) { BUILDERS.set(kind, build); }
export function registerLandmarks(list) { for (const m of list) { const at = LANDMARKS.findIndex(q => q.id === m.id); if (at >= 0) LANDMARKS[at] = m; else LANDMARKS.push(m); } }
export function listLandmarks() { return LANDMARKS.slice(); }

// Where a latitude and longitude fall in a scene (east is +x, north is −z; the same sums as fetch.js).
export function placeOf(scene, lat, lon) { const c = scene.center, la = c && (Array.isArray(c) ? c[0] : c.lat), lo = c && (Array.isArray(c) ? c[1] : c.lon ?? c.lng);   // (a map may give its centre as [lat, lon] or as { lat, lon }: read as a list only, the second form put every landmark into the town at no place at all)
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  return [(lon - lo) * 111320 * Math.cos(la * Math.PI / 180), -(lat - la) * 111132]; }

// A landmark may claim a bridge the map draws (`bridges: [{ lat, lon, style, ... }]` in its entry): the ordinary deck and railings are then left
// off, and the landmark's builder makes the bridge. Called before the ordinary bridges are built.
export function claimBridges(scene, surface) {
  for (const m of LANDMARKS) for (const spec of m.bridges || []) { const at = placeOf(scene, spec.lat, spec.lon); if (!at) continue;
    let best = null; for (const b of surface.bridges) { const p = b.points[Math.floor(b.points.length / 2)], d = Math.hypot(p[0] - at[0], p[1] - at[1]); if (d < (spec.reach ?? 45) && (!best || d < best.d)) best = { b, d }; }
    if (best && !best.b.landmark) best.b.landmark = { ...spec, id: m.id }; }
}

// Builds every registered landmark that stands in this scene. `tools` is what buildings.js lends: { scene, surface, batch, info } where info[i] describes
// map building i ({ i, b, x, z, o, n }). Returns the set of map buildings the landmarks replaced (buildings.js then leaves those out).
export function buildLandmarks(tools) {
  const { scene, info } = tools, replaced = new Set(), half = scene.size / 2, built = [];
  for (const m of LANDMARKS) {
    const build = BUILDERS.get(m.kind), at = placeOf(scene, m.lat, m.lon);
    if (!build || !at || Math.abs(at[0]) > half - 10 || Math.abs(at[1]) > half - 10) continue;
    const reach = m.replace?.radius ?? 30, near = info.filter(q => !replaced.has(q.i) && Math.hypot(q.x - at[0], q.z - at[1]) < reach);
    // The landmark stands where the map has it: on the tallest of the map buildings at its place (their shapes also give the way it faces).
    const anchor = near.slice().sort((p, q) => (q.b.height || 0) - (p.b.height || 0))[0];
    const site = { x: anchor ? anchor.x : at[0], z: anchor ? anchor.z : at[1], ux: anchor ? anchor.o.ux : 1, uz: anchor ? anchor.o.uz : 0, near, anchor };
    const mine = new Set();
    try { tools.surface?.solids?.as?.('wall'); build(m, { ...tools, ...tools.finishFor?.(m), site, taken: replaced, replace: q => mine.add(q.i) });   /* taken: the map buildings other landmarks already stand on */ for (const i of mine) replaced.add(i); built.push(m.id); }
    catch (error) { console.warn(`landmark ${m.id} was left to the map:`, error); }        // (what it had drawn so far stays; the map buildings stay too)
  }
  scene.landmarksBuilt = built;
  return replaced;
}
