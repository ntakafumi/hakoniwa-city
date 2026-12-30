import {validObservedRoadWidths} from './road-width-evidence.js';
import { localFrame } from './coordinates.js';
// The export that simulations read: format `hakoniwa-sim-v1` (docs/SIM_EXPORT.md). Everything a program outside needs to move people and cars
// through the town, with no three.js and no browser on its side: the walkable surface, roads, junctions, signals as a timetable, pedestrian
// crossings, every fixed obstacle with its kind, level crossings and when they close, tracks and stations, buildings with their doors, places
// and open areas. What is written comes from the same data the picture was made from (a door here is the door that was drawn).
// Legacy row IDs (B0, B1...) identify a building inside a single export.
// featureKey and evidence describe source identity and attribute provenance.
import { buildingEvidence, buildingKeys, siteByBuilding } from './feature-evidence.js';
import { spatialReference } from './geo-reference.js';
import { C } from './surface.js';

const surfaceName = v => (Object.entries(C).find(q => q[1] === v)?.[0] || 'other').toLowerCase();
const r2 = v => Math.round(v * 100) / 100, P2 = p => [r2(p[0]), r2(p[1])];
const hash = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
const areaOf = ring => { let a = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
const nearestRoad = (roads, x, z, kinds) => { let best = null, bd = Infinity, at = 0; roads.forEach((r, index) => { if (kinds && !kinds.includes(r.kind)) return; let run = 0;
    for (let i = 1; i < r.points.length; i++) { const [ax, az] = r.points[i - 1], [bx, bz] = r.points[i], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L * L))), d = Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z); if (d < bd) { bd = d; best = index; at = run + L * t; } run += L; } });
  return { index: best, dist: bd, at }; };

import { buildRoadGraph, unreachableLanes, ROAD_RULES, DRIVE } from './road-graph.js';

export function exportSim(world, parts = {}) {
  const { scene, surface, preset } = world, roads = scene.roads, half = scene.size / 2;
  const frame = localFrame(scene.center);
  const reference=spatialReference(scene);
  const meta = { reference, mapInfo:scene.mapInfo||null, dataSources:scene.dataSources||{}, format: 'hakoniwa-sim-v1', name: scene.name || null, size: scene.size, cell: surface.cell,
    axes: { x: 'east', z: 'south', y: 'up' }, units: { length: 'm', time: 's', speed: 'm/s' },
    origin: frame ? { lat: frame.lat, lon: frame.lon, projection: 'local tangent plane (equirectangular about the origin)' } : null,
    bbox: frame?.bounds(scene.size) ?? null,
    driveSide: 'left', osmAttributes: scene.osm ? { source: scene.osm.source, fetched: scene.osm.fetched, ways: scene.osm.ways.length } : null, city: { preset: preset.name || 'japan-city', seed: preset.seed ?? 1 }, credits: scene.credits || [] };

  // --- The road network: roads cut at junctions, lanes, and which lane leads into which (road-graph.js); tracks; footways ---
  const graph = buildRoadGraph(roads, scene.size, { overrides: preset.sim?.roads || {}, osm: scene.osm }), from = scene.center ? 'osm' : 'user';
  for (const r of graph.roads) { r.layer = 0; r.drive = true; r.walk = true; r.src.oneway = from; r.src.kind = from; }
  const tracks = [], footways = []; const trackId = new Map();
  roads.forEach((r, i) => { let length = 0; for (let k = 1; k < r.points.length; k++) length += Math.hypot(r.points[k][0] - r.points[k - 1][0], r.points[k][1] - r.points[k - 1][1]);
    if (r.kind === 'rail') { trackId.set(i, `T${tracks.length}`); tracks.push({ id: `T${tracks.length}`, center: r.points.map(P2), length: r2(length), elevated: Boolean(r.elevated || r.bridge), tram: Boolean(r.tram) }); }
    else if (!DRIVE.includes(r.kind)) footways.push({ id: `F${footways.length}`, kind: r.rule === 'concourse' ? 'concourse' : r.kind, center: r.points.map(P2), length: r2(length), width: r.width, bridge: Boolean(r.bridge), layer: 0, ...(r.rule ? { drawn: true, at: r.station.map(r2) } : {}), ...(r.stationPassage ? { stationPassage: true, mapWidth: r.stationPassage.mapWidth } : {}), src: { kind: r.rule ? 'rule' : from, ...(r.stationPassage ? { width: 'rule' } : {}) } }); });
  // (tracks up on a viaduct are kept apart from the roads in the scene; they are tracks all the same)
  for (const r of scene.viaducts || []) { let length = 0; for (let k = 1; k < r.points.length; k++) length += Math.hypot(r.points[k][0] - r.points[k - 1][0], r.points[k][1] - r.points[k - 1][1]); tracks.push({ id: `T${tracks.length}`, center: r.points.map(P2), length: r2(length), elevated: true, tram: Boolean(r.tram) }); }
  // A footway the map marks as a bridge (a deck, a footbridge, the stairs up to one) runs above the ground: layer 1. Each end says whether it comes
  // down to the ground there (layer 0) or carries on into another piece of deck (layer 1, `joins`). `overRail`: it passes over a track.
  { const up = footways.filter(f => f.bridge), near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.6;
    for (const f of up) { f.layer = 1; f.ends = [f.center[0], f.center.at(-1)].map(p => { const other = up.find(g => g !== f && (near(g.center[0], p) || near(g.center.at(-1), p) || g.center.some(q => near(q, p)))); return other ? { x: p[0], z: p[1], layer: 1, joins: other.id } : { x: p[0], z: p[1], layer: 0 }; });
      f.overRail = f.center.some((q, i) => { if (!i) return surface.railAt(q[0], q[1]); const a = f.center[i - 1], L = Math.hypot(q[0] - a[0], q[1] - a[1]); for (let d = 0; d <= L; d += 1) if (surface.railAt(a[0] + (q[0] - a[0]) * d / (L || 1), a[1] + (q[1] - a[1]) * d / (L || 1))) return true; return false; });
      f.inPlay = Boolean(surface.deck.at(f.center[Math.floor(f.center.length / 2)][0], f.center[Math.floor(f.center.length / 2)][1])); } }
  // (the nearest piece of road to a point, by id: used below wherever a thing must say which road it stands on)
  const segPts = graph.roads.map(r => ({ points: r.center, kind: r.kind })), roadId = { get: i => graph.roads[i]?.id };
  const trackPts = tracks.map(t => ({ points: t.center, kind: 'rail' }));
  for (const g of graph.gates) { const r = graph.roads.find(q => q.id === g.road); if (r) { g.width = r.width; g.sidewalk = Math.max(r.sidewalkLeft || 0, r.sidewalkRight || 0); g.walkWidth = r2(r.sidewalkLeft + r.sidewalkRight || r.width); } }
  const junctions = graph.junctions, gates = graph.gates, sig = parts.signalTable || null, J = junctions;

  // --- Pedestrian crossings ---
  const crosswalks = (surface.zebraBands || []).map((b, i) => { const mx = (b[0] + b[2]) / 2, mz = (b[1] + b[3]) / 2, near = nearestRoad(segPts, mx, mz);
    return { id: `X${i}`, a: [r2(b[0]), r2(b[1])], b: [r2(b[2]), r2(b[3])], width: r2(b[4] ?? 3), road: near.index != null ? roadId.get(near.index) : null, at: r2(near.at), junction: null, signal: null, group: null, refuge: false, src: 'rule' }; });

  // --- Signals as a timetable. The colour at time t follows from this table alone: u = ((t + offset) mod cycle) − group × cycle / 2, and the
  // approach is at green for u in `green`, yellow for u in `yellow`, red otherwise; the walk lamp likewise. world.signals(t) is computed the same way. ---
  const signals = []; if (sig) { const T = sig.T, halfCycle = T.green + T.yellow + T.allRed, cycle = halfCycle * 2, walkEnd = T.green - T.walkClear;
    sig.nodes.forEach((n, s) => { const jn = J.reduce((p, q) => Math.hypot(q.x - n.x, q.z - n.z) < Math.hypot(p.x - n.x, p.z - n.z) ? q : p, J[0]), j = jn && Math.hypot(jn.x - n.x, jn.z - n.z) < 8 ? J.indexOf(jn) : -1, mine = sig.items.filter(q => q.node === n);
      const item = { id: `S${s}`, junction: j >= 0 ? J[j].id : null, x: r2(n.x), z: r2(n.z), cycle, offset: sig.offsetOf(s),
        phases: [0, 1].map(g => ({ group: g, green: [g * halfCycle, g * halfCycle + T.green], yellow: [g * halfCycle + T.green, g * halfCycle + T.green + T.yellow], walkGreen: [g * halfCycle, g * halfCycle + walkEnd - T.walkBlink], walkBlink: [g * halfCycle + walkEnd - T.walkBlink, g * halfCycle + walkEnd] })),
        approaches: mine.map(q => ({ from: [r2(q.dir[0]), r2(q.dir[1])], group: q.group, pole: [r2(q.x), r2(q.z)], road: (() => { const near = nearestRoad(segPts, n.x + q.dir[0] * 8, n.z + q.dir[1] * 8); return near.index != null ? roadId.get(near.index) : null; })() })),
        crosswalks: [], src: preset.props?.signalTiming ? 'user' : 'rule' };
      // a crossing here turns green with the cars that run alongside it (the approach most nearly parallel to the way people walk across)
      for (const x of crosswalks) { const mx = (x.a[0] + x.b[0]) / 2, mz = (x.a[1] + x.b[1]) / 2; if (Math.hypot(mx - n.x, mz - n.z) > (n.width || 8) / 2 + 9 || !mine.length) continue;
        const L = Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1]) || 1, w = [(x.b[0] - x.a[0]) / L, (x.b[1] - x.a[1]) / L], best = mine.reduce((p, q) => Math.abs(q.dir[0] * w[0] + q.dir[1] * w[1]) > Math.abs(p.dir[0] * w[0] + p.dir[1] * w[1]) ? q : p);
        x.signal = item.id; x.group = best.group; x.junction = item.junction; item.crosswalks.push({ crosswalk: x.id, group: best.group }); }
      // the junction is told its signal, and each way through it the group it runs in: that of the approach its lane comes in along
      if (j >= 0) { J[j].control = 'signal'; J[j].signal = item.id; J[j].stopRoads = []; for (const c of J[j].connections) { const lane = graph.lanes.find(l => l.id === c.from), a = lane.center.at(-2), b = lane.center.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, back = [(a[0] - b[0]) / L, (a[1] - b[1]) / L];
          const ap = mine.reduce((p, q) => q.dir[0] * back[0] + q.dir[1] * back[1] > p.dir[0] * back[0] + p.dir[1] * back[1] ? q : p, mine[0]); c.group = ap ? ap.group : 0; } }
      signals.push(item); }); }
  for (const x of crosswalks) if (!x.junction) { const j = junctions.find(q => Math.hypot(q.x - (x.a[0] + x.b[0]) / 2, q.z - (x.a[1] + x.b[1]) / 2) < 14); if (j) x.junction = j.id; }

  // --- Everything fixed that blocks the way ---
  const isRoad = c => c >= C.ALLEY && c <= C.ARTERIAL;
  const lanePts = graph.lanes.map(l => ({ points: l.center }));
  const solids = surface.solids.list().filter(s => s.type !== 'crossing_gate').map(s => { const id = s.id;   /* a crossing's gate arm moves: it is read from levelCrossings, not here */ const x = s.kind === 'circle' ? s.x : (s.ax + s.bx) / 2, z = s.kind === 'circle' ? s.z : (s.az + s.bz) / 2, ground = surface.heightAt(x, z), top = Number.isFinite(s.top) ? r2(s.top) : null;
    // (in the way of cars: it reaches into a lane, measured from the lane's centre line. A bridge's railing stands on the road's ground but beside the lanes.)
    const reach = s.kind === 'circle' ? s.r : s.r + Math.hypot(s.bx - s.ax, s.bz - s.az) / 2, lane = isRoad(surface.classAt(x, z)) ? nearestRoad(lanePts, x, z) : null;
    const base = { id, kind: s.kind, type: s.type || 'other', ...(s.intervention ? { intervention: s.intervention } : {}), layer: s.base != null && s.base - ground > 1.9 ? 1 : 0, bottom: s.base != null ? r2(s.base) : null, top, height: top != null ? r2(top - ground) : null, low: top != null && top - ground < 1.0, blocksWalk: !(top != null && top - ground < 0.25), blocksCars: Boolean(lane && lane.dist < graph.lanes[lane.index].width / 2 + Math.min(reach, 1.2) - 0.1 && !(s.base != null && s.base - ground > 4.5)) }   /* (what stands more than 4.5 m overhead — the railing of a deck — is over the cars, not in their way) */;
    return s.kind === 'circle' ? { ...base, x: r2(s.x), z: r2(s.z), r: r2(s.r) } : { ...base, ax: r2(s.ax), az: r2(s.az), bx: r2(s.bx), bz: r2(s.bz), r: r2(s.r) }; });
  const parkedCars = solids.filter(s => s.type === 'parked_car').map((s, i) => { const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, near = nearestRoad(segPts, (s.ax + s.bx) / 2, (s.az + s.bz) / 2);
    return { id: `PC${i}`, solid: s.id, x: r2((s.ax + s.bx) / 2), z: r2((s.az + s.bz) / 2), heading: [r2((s.bx - s.ax) / L), r2((s.bz - s.az) / L)], length: r2(L + 2 * s.r), width: r2(2 * s.r), road: near.index != null && near.dist < 12 ? roadId.get(near.index) : null, onCarriageway: s.blocksCars }; });

  // --- Level crossings, tracks and stations ---
  const levelCrossings = (parts.crossings || []).map((c, i) => { const road = nearestRoad(segPts, c.x, c.z), track = nearestRoad(trackPts, c.x, c.z);
    return { id: `C${i}`, x: r2(c.x), z: r2(c.z), road: road.index != null && road.dist < 12 ? roadId.get(road.index) : null, at: r2(road.at), track: track.index != null ? tracks[track.index].id : null, trackAt: r2(track.at),
      decks: c.decks.map(d => ({ ax: r2(d.ax), az: r2(d.az), bx: r2(d.bx), bz: r2(d.bz), half: r2(d.half), top: r2(d.top) })),
      // the rule the gates follow: they start to close when the front of a train is within `aheadMetres` of the crossing along the track, and open
      // when its tail is `behindMetres` past. `closures` are the resulting times over `horizon` seconds of the running timetable, from clock 0.
      closeRule: { aheadMetres: 95, behindMetres: 10 }, closures: c.closures || [], horizon: c.horizon || 0, src: 'rule' }; });
  // One station is one entry, however many tracks it has: the points given per track (each with its platform) are gathered where they lie within
  // 150 m of each other. Its ways in: the map's own entrance points where it has any; the gates that are drawn; and, on a side of the tracks that has
  // neither, the nearest public ground straight out from the middle of the station (src 'rule', drawn: false).
  const PUBLIC = [C.SIDEWALK, C.FOOTPATH, C.STEPS, C.PROMENADE, C.PLAZA, C.ALLEY, C.LANE, C.STREET, C.ARTERIAL];
  const osmAll = (scene.osm?.nodes || []).filter(q => Math.max(Math.abs(q.x), Math.abs(q.z)) <= half);
  const stations = []; for (const st of parts.stations || []) { const track = nearestRoad(trackPts, st[0], st[1]), pf = { track: track.index != null ? tracks[track.index].id : null, at: r2(track.at), x: r2(st[0]), z: r2(st[1]), heading: [r2(st[2]), r2(st[3])], side: st[4] > 0 ? 'left' : 'right' };
    let S = stations.find(q => Math.hypot(q.x - st[0], q.z - st[1]) < 150); if (!S) stations.push(S = { id: `ST${stations.length}`, name: null, x: 0, z: 0, heading: pf.heading, tracks: [], platforms: [], entrances: [], building: null, src: scene.center ? 'osm' : 'user' });
    S.platforms.push(pf); if (pf.track && !S.tracks.includes(pf.track)) S.tracks.push(pf.track); S.x = r2(S.platforms.reduce((a, q) => a + q.x, 0) / S.platforms.length); S.z = r2(S.platforms.reduce((a, q) => a + q.z, 0) / S.platforms.length); }
  for (const S of stations) { const named = osmAll.filter(q => q.kind === 'station' && q.name).sort((p, q) => Math.hypot(p.x - S.x, p.z - S.z) - Math.hypot(q.x - S.x, q.z - S.z))[0]; if (named && Math.hypot(named.x - S.x, named.z - S.z) < 250) { S.name = named.name; S.srcName = 'osm'; }
    S.track = S.tracks[0] ?? null; S.at = S.platforms[0]?.at ?? null;   /* (kept from the earlier form of this entry) */
    const [hx, hz] = S.heading, nx = -hz, nz = hx, sideOf = (x, z) => ((x - S.x) * nx + (z - S.z) * nz) >= 0 ? 1 : -1, add = (x, z, facing, src, extra) => S.entrances.push({ id: `${S.id}.E${S.entrances.length}`, x: r2(x), z: r2(z), facing: [r2(facing[0]), r2(facing[1])], width: 3, layer: 0, side: sideOf(x, z) > 0 ? 'a' : 'b', src, ...extra });
    for (const q of osmAll) if (q.kind === 'station_entrance' && Math.hypot(q.x - S.x, q.z - S.z) < 220) add(q.x, q.z, [nx * sideOf(q.x, q.z), nz * sideOf(q.x, q.z)], 'osm', { name: q.name || null, drawn: false });
    for (const g of parts.stationGates || []) if (Math.hypot(g[0] - S.x, g[1] - S.z) < 150) add(g[0], g[1], [g[2], g[3]], 'rule', { drawn: true });
    for (const sgn of [1, -1]) { if (S.entrances.some(e => sideOf(e.x, e.z) === sgn)) continue;
      let found = null; for (let d = 4; d < 90 && !found; d += 0.5) for (const off of [0, 6, -6, 12, -12, 20, -20]) { const x = S.x + nx * sgn * d + hx * off, z = S.z + nz * sgn * d + hz * off; if (Math.max(Math.abs(x), Math.abs(z)) > half - 1) continue;
          if (PUBLIC.includes(surface.classAt(x, z)) && !surface.deck.at(x, z) && !surface.solids.hit(x, z, surface.heightAt(x, z), 0.3)) { let beyond = true; for (let k = 1; k <= 3; k++) if (surface.classAt(x + nx * sgn * k, z + nz * sgn * k) === C.RAIL) beyond = false; if (beyond) { found = [x, z]; break; } } }
      if (found) add(found[0], found[1], [nx * sgn, nz * sgn], 'rule', { drawn: false }); }
    // the way through the station from one side of the tracks to the other, where it has a way in on both sides and the map draws no deck across:
    // one passage by rule, on layer 1. Where the town could build it (a station on the ground with three tracks or more: surface.js) it is in the
    // picture and among the decks, as wide as the station is big; only where it could not is this bare line given (drawn: false, inPlay: false).
    const A = S.entrances.filter(e => e.side === 'a'), B = S.entrances.filter(e => e.side === 'b');
    const built = footways.find(f => f.kind === 'concourse' && f.at && Math.hypot(f.at[0] - S.x, f.at[1] - S.z) < 150); if (built) { built.station = S.id; S.concourse = built.id; }   /* the passage that is in the picture (surface.js): a deck like any other, with its width, heights and ends */
    const over = footways.filter(f => f.overRail && f.inPlay && f.kind !== 'concourse' && f.center.some(c => Math.hypot(c[0] - S.x, c[1] - S.z) < 160)); if (over.length) S.crossings = over.map(f => f.id);   /* the map's own decks over the tracks at this station, built: they are the way across, and no bare line is added beside them */
    // Where a passage over the tracks is built, the gates of such a station face the passage: one way in is given on it, where it passes nearest the
    // middle of the station, on layer 1 and as wide as the passage (src 'rule'). The ways in on the ground stay as they are.
    { const P = built || over.filter(f => f.stationPassage)[0] || over.slice().sort((p, q) => q.width - p.width)[0]; if (P) { let best = null; for (let k = 1; k < P.center.length; k++) { const a = P.center[k - 1], b = P.center[k], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((S.x - a[0]) * dx + (S.z - a[1]) * dz) / l2)), x = a[0] + dx * t, z = a[1] + dz * t, d = Math.hypot(x - S.x, z - S.z); if (!best || d < best.d) best = { d, x, z, ux: dx / Math.sqrt(l2), uz: dz / Math.sqrt(l2) }; }
        S.passage = P.id; S.passageWidth = { value: P.width, rule: P.stationPassage || built ? '2 m + 1.5 m per track crossed, 5 to 12 m' : 'the width the map gives', src: P.stationPassage || built ? 'rule' : 'osm' };
        S.entrances.push({ id: `${S.id}.E${S.entrances.length}`, x: r2(best.x), z: r2(best.z), facing: [r2(best.ux), r2(best.uz)], width: P.width, layer: 1, side: 'passage', on: P.id, src: 'rule', drawn: true }); } }
    if (!built && !over.length && A.length && B.length) { let best = null; for (const p of A) for (const q of B) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (!best || d < best[0]) best = [d, p, q]; }
      const [, p, q] = best; footways.push({ id: `F${footways.length}`, kind: 'concourse', center: [[p.x, p.z], [q.x, q.z]], length: r2(best[0]), width: 4, bridge: true, layer: 1, ends: [{ x: p.x, z: p.z, layer: 0, entrance: p.id }, { x: q.x, z: q.z, layer: 0, entrance: q.id }], overRail: true, inPlay: false, drawn: false, station: S.id, src: { kind: 'rule' } }); } }

  // --- Buildings, their doors, places and open areas ---
  const entrances = [], byBuilding = new Map();
  for (const e of scene.simEntrances || []) { const list = byBuilding.get(e.building) || byBuilding.set(e.building, []).get(e.building); list.push(e); }
  // The point given for a door is the nearest free spot in front of it: straight out first, then a step to either side (a standing sign, a planter or
  // the back-door step may be right before the door; people walk round them). Only where nothing within 1.6 m is free is it marked not walkable.
  const freeAt = (x, z) => surface.classAt(x, z) !== C.BUILDING && surface.classAt(x, z) !== C.WATER && !surface.solids.hit(x, z, surface.heightAt(x, z), 0.25);
  const settle = e => { const [fx, fz] = e.facing, tx = -fz, tz = fx, x0 = e.x - fx * 0.8, z0 = e.z - fz * 0.8;
    for (const [out, side] of [[0.8, 0], [1.1, 0], [0.6, 0], [1.4, 0], [0.9, 0.5], [0.9, -0.5], [1.2, 0.8], [1.2, -0.8], [1.6, 0], [1.5, 1.1], [1.5, -1.1]]) { const x = x0 + fx * out + tx * side, z = z0 + fz * out + tz * side; if (freeAt(x, z)) return { x, z, ok: true }; }
    return { x: e.x, z: e.z, ok: false }; };
  const keys=buildingKeys(scene,frame),sites=siteByBuilding(surface);
  const buildings = scene.buildings.map((b, i) => { const ring = b.rings[0], mine = (byBuilding.get(i) || []).map((e0, k) => { const at = settle(e0), e = { ...e0, x: at.x, z: at.z }, id = `E${i}.${k}`, near = nearestRoad(segPts, e.x, e.z);
      entrances.push({ id, building: `B${i}`, x: r2(e.x), z: r2(e.z), layer: 0, facing: [r2(e.facing[0]), r2(e.facing[1])], main: e.main, width: e.width, road: near.index != null ? roadId.get(near.index) : null, walkable: at.ok, src: 'rule' }); return id; });
    const area = areaOf(ring);
    const site=sites.get(i),evidence=buildingEvidence(scene,b,site),kind=evidence.kind.value;
    return { id: `B${i}`, featureKey:keys[i].key, identity:keys[i].identity,
      sourceIds:{osm:keys[i].osm,plateau:keys[i].plateau},evidence, footprint: ring.map(P2), area: r2(area), height: b.height, floors: b.levels || Math.max(1, Math.round((b.height || 3) / 3)), kind, use: { ground: kind === 'shed' ? 'storage' : kind === 'tower' ? 'commercial' : ['shop', 'office', 'public', 'temple', 'shrine', 'warehouse'].includes(kind) ? kind : 'residential', upper: kind === 'shed' ? 'storage' : kind === 'tower' ? 'office' : kind === 'shop' || kind === 'townhouse' || kind === 'house' || kind === 'apartment' ? 'residential' : kind },
      pois: [], landmark: site?.id || b.landmark || null, entrances: mine, src: { height:evidence.height.source, floors:evidence.levels.source, kind:evidence.kind.source, use:'rule' } }; });
  const inRing = (ring, x, z) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside; } return inside; };
  const pois = (scene.pois || []).map((p, i) => { let b = scene.buildings.findIndex(q => inRing(q.rings[0], p.x, p.z));
    if (b < 0) { let bd = 25; scene.buildings.forEach((q, k) => { const c = q.rings[0].reduce((s, v) => [s[0] + v[0] / q.rings[0].length, s[1] + v[1] / q.rings[0].length], [0, 0]), d = Math.hypot(c[0] - p.x, c[1] - p.z); if (d < bd) { bd = d; b = k; } }); }
    if (b >= 0) buildings[b].pois.push(`P${i}`);
    return { id: `P${i}`, x: r2(p.x), z: r2(p.z), class: p.class, subclass: p.subclass || '', group: preset.poiGroups ? Object.keys(preset.poiGroups).find(g => preset.poiGroups[g].includes?.(p.class)) || null : null, building: b >= 0 ? `B${b}` : null, rank: p.rank ?? null, src: scene.center ? 'osm' : 'user' }; });
  // What a building is used for: the places the map puts inside it speak first (shops and places to eat → shop; offices and banks → office; a hotel →
  // lodging; a clinic, school, library, police → public); only where it has none does the rule for its kind stand. floorArea: m² by use, ground floor
  // and upper floors together — the figure a population is shared out from. A shed is storage: nobody lives there and nobody goes there.
  { const GROUP = { shop: 'shop', grocery: 'shop', clothing_store: 'shop', restaurant: 'shop', fast_food: 'shop', cafe: 'shop', bar: 'shop', beer: 'shop', pharmacy: 'shop', laundry: 'shop', bakery: 'shop', alcohol_shop: 'shop', art_gallery: 'shop', cinema: 'shop',
      office: 'office', bank: 'office', post: 'office', lodging: 'lodging', hospital: 'public', doctors: 'public', dentist: 'public', library: 'public', police: 'public', college: 'public', school: 'public', town_hall: 'public', railway: 'station' };
    const poiById = Object.fromEntries(pois.map(p => [p.id, p]));
    for (const b of buildings) { const n = {}; for (const id of b.pois) { const g = GROUP[poiById[id].class]; if (g) n[g] = (n[g] || 0) + 1; }
      const order = Object.entries(n).sort((p, q) => q[1] - p[1]).map(q => q[0]), from = order.length ? 'osm' : 'rule';
      if (b.kind !== 'shed' && order.length) { b.use.ground = order.includes('station') ? 'station' : order[0]; const total = order.reduce((a, k) => a + n[k], 0);
        if (b.floors >= 3 && (total >= 3 || b.area > 500 || b.kind === 'tower' || b.kind === 'office')) b.use.upper = order.find(k => k === 'office' || k === 'lodging') || (total >= 4 ? 'shop' : b.kind === 'office' || b.kind === 'tower' ? 'office' : b.use.upper); }
      for (const S of stations) if (!S.building && b.area > 250 && (inRing(b.footprint, S.x, S.z) || (b.use.ground === 'station' && Math.hypot(b.footprint[0][0] - S.x, b.footprint[0][1] - S.z) < 120))) { S.building = b.id; b.station = S.id; if (b.use.ground === 'residential' || b.use.ground === 'commercial') b.use.ground = 'station'; }
      const fa = {}; fa[b.use.ground] = r2(b.area); if (b.floors > 1) fa[b.use.upper] = r2((fa[b.use.upper] || 0) + b.area * (b.floors - 1)); b.floorArea = fa; b.src.use = from; } }
  // (a station whose own building the map does not single out: the large building nearest the middle of the station, within 90 m, stands for it — src 'rule')
  for (const S of stations) if (!S.building) { let best = null, bd = 90; for (const b of buildings) { if (b.area < 1200) continue; const d = Math.min(...b.footprint.map(q => Math.hypot(q[0] - S.x, q[1] - S.z))); if (d < bd) { bd = d; best = b; } } if (best) { S.building = best.id; S.srcBuilding = 'rule'; best.station = S.id; } }
  // From each door to the first public ground (a pavement, a road, a path, a square): found by spreading out from the door over the ground a person can
  // cross — not through buildings, water, tracks, walls, hedges, fences or any other solid — so the way goes through the gap in a fence, not through
  // the fence. `access` is where that way first touches public ground, `accessPath` the way itself. walkable: such a way exists (within 45 m).
  { const n = surface.grid.n, cell = surface.cell, state = new Int8Array(n * n), cls = surface.grid.data, blockG = surface.block?.data;
    const free = i => { if (state[i]) return state[i] === 1; const c = cls[i], x = (i % n + 0.5) * cell - half, z = (Math.floor(i / n) + 0.5) * cell - half;
      const ok = c !== C.BUILDING && c !== C.WATER && c !== C.RAIL && !(blockG && blockG[i]) && !(surface.deck.data[i] && surface.decks[surface.deck.data[i] - 1]?.kind === 'platform') && !surface.solids.hit(x, z, surface.heightAt(x, z), 0.22); state[i] = ok ? 1 : 2; return ok; };
    const seen = new Int32Array(n * n).fill(-1); let stamp = 0; const prev = new Int32Array(n * n);
    for (const e of entrances) { stamp++; let c0 = Math.floor((e.x + half) / cell), r0 = Math.floor((e.z + half) / cell); const inside = (c, r) => c >= 1 && r >= 1 && c < n - 1 && r < n - 1;
      // (a door whose own cell is taken — the wall line itself, a step, a sign beside it — starts from the nearest free cell out in front, up to 3 m)
      if (inside(c0, r0) && !free(r0 * n + c0)) search: for (const out of [0.5, 1, 1.5, 2, 2.5, 3]) for (const side of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const c = Math.floor((e.x + e.facing[0] * out - e.facing[1] * side + half) / cell), r = Math.floor((e.z + e.facing[1] * out + e.facing[0] * side + half) / cell); if (inside(c, r) && free(r * n + c)) { c0 = c; r0 = r; break search; } }
      const start = r0 * n + c0, queue = [start]; let hit = -1;
      if (!inside(c0, r0) || !free(start)) { e.access = null; e.walkable = false; continue; }
      seen[start] = stamp; prev[start] = -1;
      for (let h = 0; h < queue.length && hit < 0 && queue.length < 26000; h++) { const i = queue[h], c = i % n, r = (i - c) / n; if (PUBLIC.includes(cls[i]) && (i === start || free(i))) { hit = i; break; }
        if (Math.abs(c - c0) > 90 || Math.abs(r - r0) > 90) continue;
        for (const j of [i - 1, i + 1, i - n, i + n]) { const cj = j % n, rj = (j - cj) / n; if (cj < 1 || rj < 1 || cj >= n - 1 || rj >= n - 1 || seen[j] === stamp) continue; seen[j] = stamp; if (!free(j) && !PUBLIC.includes(cls[j])) continue; if (!free(j)) continue; prev[j] = i; queue.push(j); } }
      if (hit < 0) { e.access = null; e.walkable = false; continue; }
      const path = []; for (let i = hit; i >= 0; i = prev[i]) path.push([r2((i % n + 0.5) * cell - half), r2((Math.floor(i / n) + 0.5) * cell - half)]); path.reverse();
      const thin = path.filter((q, k) => k === 0 || k === path.length - 1 || k % 4 === 0);
      e.access = { x: path.at(-1)[0], z: path.at(-1)[1], class: surfaceName(cls[hit]), distance: r2((path.length - 1) * cell) }; e.accessPath = thin; e.walkable = true; } }
  const areas = (scene.areas || []).map((a, i) => ({ id: `A${i}`, kind: a.kind, polygon: a.rings[0].map(P2), layer: 0, src: scene.center ? 'osm' : 'user' }));

  // --- The walkable surface (layer 0 only so far): one byte a cell for what the ground is, and the height of the ground on a coarser grid ---
  const n = surface.grid.n, classBytes = new Uint8Array(surface.grid.data), hn = Math.round(scene.size / surface.stepOfHeights) + 1, heights = new Float32Array(hn * hn);
  for (let r = 0; r < hn; r++) for (let c = 0; c < hn; c++) heights[r * hn + c] = surface.heightAt(c * surface.stepOfHeights - half, r * surface.stepOfHeights - half);
  // A station platform is its own class (8): it is not the town's ground, and is reached only through the station's ways in. Layer 1 is what can be
  // walked on above the ground: per cell 0, or the ground class of the bridge deck there (a footbridge, a road bridge); the passage through a
  // station that is added by rule is class 13 (promenade). Its heights are in `decks`, as lines with a height at each point.
  const PLATFORM = 8, upper = new Uint8Array(n * n), deckList = surface.decks || [], kindCode = { footpath: C.FOOTPATH, steps: C.STEPS, promenade: C.PROMENADE, alley: C.ALLEY, lane: C.LANE, street: C.STREET, arterial: C.ARTERIAL };
  for (let i = 0; i < n * n; i++) for (const id of [surface.deck.data[i], surface.deck2.data[i]]) { const d = id ? deckList[id - 1] : null; if (!d) continue; if (d.added && d.high == null) d.high = d.points.some(q => q[2] - surface.heightAt(q[0], q[1]) > 2.5);   /* a platform up on a viaduct and the stairs to it are on layer 1 */
    if (d.kind === 'platform') { if (d.high) upper[i] = PLATFORM; else classBytes[i] = PLATFORM; } else if (d.kind === 'station_stair') upper[i] = C.STEPS; else if (!d.added) upper[i] = kindCode[d.kind] || C.FOOTPATH; }
  const stroke = (pts, width, value, into) => { for (let k = 1; k < pts.length; k++) { const [ax, az] = pts[k - 1], [bx, bz] = pts[k], L = Math.hypot(bx - ax, bz - az) || 0.001, ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let d = 0; d <= L; d += surface.cell / 2) for (let o = -width / 2; o <= width / 2; o += surface.cell / 2) { const x = ax + ux * d - uz * o, z = az + uz * d + ux * o; if (Math.max(Math.abs(x), Math.abs(z)) < half) into[Math.floor((z + half) / surface.cell) * n + Math.floor((x + half) / surface.cell)] = value; } } };
  const upperPlanned = new Uint8Array(n * n);                            // decks the map draws that the town does not build yet, and the passage by rule: known, not walkable in play
  for (const f of footways) if (f.layer === 1 && !f.inPlay) stroke(f.center, f.width || 3, f.kind === 'concourse' ? C.PROMENADE : kindCode[f.kind] || C.FOOTPATH, upperPlanned);
  for (let i = 0; i < n * n; i++) if (!upper[i] && upperPlanned[i]) upper[i] = upperPlanned[i];
  const stationDecks = deckList.filter(d => d.added && (d.kind === 'station_stair' || (d.kind === 'platform' && d.points.some(q => q[2] - surface.heightAt(q[0], q[1]) > 2.5)))).map((d, i) => ({ id: `SD${i}`, kind: d.kind, width: r2(d.width), layer: 1, points: d.points.map(q => [r2(q[0]), r2(q[1]), r2(q[2])]), inPlay: true }));
  const decks = deckList.filter(d => !d.added).map((d, i) => ({ id: `DK${i}`, kind: d.kind, width: r2(d.width), layer: 1, over: d.deck ? 'land' : 'water', ...(d.deck ? { level: r2(d.level), joins: d.join } : {}), points: d.points.map(q => [r2(q[0]), r2(q[1]), r2(q[2])]), inPlay: true }));
  const builtDecks = deckList.filter(d => !d.added); for (const q of surface.deckPortals || []) { const d = decks[builtDecks.indexOf(surface.bridges[q.deck])]; if (d) (d.portals || (d.portals = [])).push({ x: r2(q.x), z: r2(q.z), y: r2(q.y), facing: [r2(q.facing[0]), r2(q.facing[1])] }); }   /* where a deck goes into a building: a way in at deck level */
  const gridFile = parts.gridFile || 'town.sim.grid.bin';
  const grid = new Uint8Array(classBytes.byteLength + heights.byteLength + upper.byteLength); grid.set(classBytes, 0); grid.set(new Uint8Array(heights.buffer), classBytes.byteLength); grid.set(upper, classBytes.byteLength + heights.byteLength);
  const surfaceOut = { cell: surface.cell, n, classes: { ...Object.fromEntries(Object.entries(C).map(([k, v]) => [v, k.toLowerCase()])), [PLATFORM]: 'platform' }, rowOrder: 'index = row × n + column; column runs west to east (x), row north to south (z); the first cell is the north-west corner',
    layers: [{ id: 0, name: 'ground', grid: { file: gridFile, offset: 0, type: 'uint8', n }, height: { file: gridFile, offset: classBytes.byteLength, type: 'float32', n: hn, step: surface.stepOfHeights } },
      { id: 1, name: 'decks', grid: { file: gridFile, offset: classBytes.byteLength + heights.byteLength, type: 'uint8', n }, height: 'see `decks` (built) and `footways` with layer 1 (their height is not decided yet where inPlay is false)' }] };
  // Can one walk from any part of the town to any other? Counted on the cells: ground that is not a building, a plot, a track, a platform or water,
  // joined 4 ways, with the cells of layer 1 laid over it as links. `parts` are the pieces of 100 m² and more; `islands` what is cut off from the largest.
  const overTrack = new Uint8Array(n * n); for (const c of parts.crossings || []) for (const d of c.decks) stroke([[d.ax, d.az], [d.bx, d.bz]], d.half * 2 + 1, 1, overTrack);   // a level crossing is a way across, though its cells are track
  let groundParts = null;
  const walk = (() => { const ok = new Uint8Array(n * n), no = [C.BUILDING, C.LOT, C.FARM, C.RAIL, C.WATER, PLATFORM];
    const count = withUpper => { for (let i = 0; i < n * n; i++) ok[i] = (!no.includes(classBytes[i]) || overTrack[i] || (withUpper && upper[i])) ? 1 : 0; const label = new Int32Array(n * n), sizes = [0], stack = [];
      for (let s0 = 0; s0 < n * n; s0++) { if (!ok[s0] || label[s0]) continue; const id = sizes.length; sizes.push(0); label[s0] = id; stack.push(s0);
        while (stack.length) { const i = stack.pop(), c = i % n; sizes[id]++; if (c > 0 && ok[i - 1] && !label[i - 1]) { label[i - 1] = id; stack.push(i - 1); } if (c < n - 1 && ok[i + 1] && !label[i + 1]) { label[i + 1] = id; stack.push(i + 1); } if (i >= n && ok[i - n] && !label[i - n]) { label[i - n] = id; stack.push(i - n); } if (i < n * n - n && ok[i + n] && !label[i + n]) { label[i + n] = id; stack.push(i + n); } } }
      return { label, sizes }; };
    const A = count(true), B = count(false); groundParts = { ground: B.label, all: A.label, main: A.sizes.map((v, id) => [v, id]).sort((p, q) => q[0] - p[0])[0]?.[1] || 0 };   /* ground that is walkable by itself, and belongs to the largest piece of the town once the decks join its parts */ const big = q => q.sizes.filter(v => v >= 400).length, order = A.sizes.map((v, id) => [v, id]).sort((p, q) => q[0] - p[0]), main = order[0]?.[1] || 0, total = A.sizes.reduce((a, v) => a + v, 0);
    const sum = new Map(); const byClass = {}; let cut = 0; for (let i = 0; i < n * n; i++) { const id = A.label[i]; if (!id) continue; const m = sum.get(id) || sum.set(id, [0, 0]).get(id); m[0] += i % n; m[1] += Math.floor(i / n); if (id !== main) { cut++; const k = surfaceName(classBytes[i]); byClass[k] = (byClass[k] || 0) + 1; } }
    const centre = id => { const m = sum.get(id), v = A.sizes[id]; return [r2((m[0] / v + 0.5) * surface.cell - half), r2((m[1] / v + 0.5) * surface.cell - half)]; };
    return { rule: 'walkable: every ground class but building, lot, farm, rail, platform and water; plus level crossings and the cells of layer 1', components: big(A), componentsWithoutLayer1: big(B), cells: total, largestShare: total ? r2(A.sizes[main] / total) : 0,
      parts: order.filter(q => q[0] >= 400).slice(0, 8).map(([v, id]) => ({ cells: v, centre: centre(id) })), islands: { cells: cut, byClass, largest: order.filter(q => q[1] !== main && q[0] >= 40).slice(0, 8).map(([v, id]) => ({ cells: v, centre: centre(id) })) },
      linksNotInPlay: footways.filter(f => f.layer === 1 && !f.inPlay).map(f => f.id) }; })();
  // Where does a way down to the ground come out? `on`: 'town' (ground one can walk on that is joined to the rest of the town), 'tracks' (a track
  // lies within 8 m on two opposite sides: the strip between the tracks of a station), 'platform', 'building' (it runs into a building: see the
  // deck's portals), another class of ground, or 'island' (walkable ground cut off from the town). `open` is true only for 'town': a footbridge
  // inside a station that comes down between the tracks, or a gate by the track, is not a way for people walking in the town.
  // Said of the layer-0 ends of every deck and of every way in to a station on the ground; a deck whose ends on the ground all come down between
  // tracks or on platforms is marked access: 'station' (the bridge between the platforms).
  { const cellOf = (x, z) => { const c = Math.floor((x + half) / surface.cell), r = Math.floor((z + half) / surface.cell); return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c; };
    const hemmed = (x, z) => { for (let k = 0; k < 4; k++) { const ux = Math.cos(k * Math.PI / 4), uz = Math.sin(k * Math.PI / 4); let p = false, q = false; for (let d = 0.5; d <= 8; d += 0.5) { if (surface.railAt(x + ux * d, z + uz * d)) p = true; if (surface.railAt(x - ux * d, z - uz * d)) q = true; } if (p && q) return true; } return false; };
    const landing = (x, z) => { if (hemmed(x, z)) return 'tracks'; let first = null; for (let ring = 0; ring <= 3; ring++) for (let dr = -ring; dr <= ring; dr++) for (let dc = -ring; dc <= ring; dc++) { if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue; const i = cellOf(x + dc * surface.cell, z + dr * surface.cell); if (i < 0) continue;
        if (groundParts.ground[i] && groundParts.all[i] === groundParts.main) return 'town'; if (!ring) first = groundParts.ground[i] ? 'island' : classBytes[i] === PLATFORM ? 'platform' : surfaceName(classBytes[i]); } return first || 'outside'; };
    for (const f of footways) { if (!f.ends) continue; for (const e of f.ends) if (e.layer === 0) { e.on = landing(e.x, e.z); e.open = e.on === 'town'; }
      const down = f.ends.filter(e => e.layer === 0); if (down.length && down.every(e => e.on === 'platform' || e.on === 'tracks')) f.access = 'station'; }
    for (const S of stations) for (const e of S.entrances) if (e.layer === 0) { e.on = landing(e.x, e.z); e.open = e.on === 'town'; }
    walk.endsNotOpen = footways.flatMap(f => (f.ends || []).filter(e => e.layer === 0 && !e.open).map(e => ({ footway: f.id, on: e.on }))); walk.stationEntrancesNotOpen = stations.flatMap(S => S.entrances.filter(e => e.layer === 0 && !e.open).map(e => ({ id: e.id, on: e.on }))); }
  // (T4) no lane runs on over a pedestrian crossing before it stops: its stop line is at least as far from the junction as the crossing is
  const stopPastCrossing = []; for (const l of graph.lanes) { if (!l.stopLine) continue; const j = junctions.find(q => q.id === l.to), end = l.center.at(-1), dStop = Math.hypot(end[0] - j.x, end[1] - j.z);
    for (const x of crosswalks) { if (x.junction !== j.id || x.road !== l.road) continue; const dX = Math.hypot((x.a[0] + x.b[0]) / 2 - j.x, (x.a[1] + x.b[1]) / 2 - j.z); if (dStop >= dX + 1) continue;
      // On a short piece of road the lane runs on to within the crossing. Cars stop before it all the same: the stop line is set back along the lane to
      // a metre and a half short of the crossing (stopLine.at is then less than the lane's length). Only a lane too short for that is reported.
      let acc = l.length, done = false; for (let k = l.center.length - 1; k > 0 && !done; k--) { const p = l.center[k], q = l.center[k - 1], seg = Math.hypot(p[0] - q[0], p[1] - q[1]) || 0.001; for (let t = 0; t <= 1; t += 0.05) { const px = p[0] + (q[0] - p[0]) * t, pz = p[1] + (q[1] - p[1]) * t; if (Math.hypot(px - j.x, pz - j.z) >= dX + 1.5) { const nx = (p[1] - q[1]) / seg, nz = -(p[0] - q[0]) / seg, hw = l.width / 2; l.stopLine = { at: r2(acc - seg * t), a: [r2(px + nx * hw), r2(pz + nz * hw)], b: [r2(px - nx * hw), r2(pz - nz * hw)], setBack: true }; done = true; break; } } acc -= seg; }
      if (!done) stopPastCrossing.push(l.id); } }
  // --- Points from OpenStreetMap itself, where it was asked (bus stops, station entrances, lifts; and its signals, crossings and stop signs, given
  // as they are on the map so that they can be compared with the ones this town was built with) ---
  const osmNodes = (scene.osm?.nodes || []).filter(q => Math.max(Math.abs(q.x), Math.abs(q.z)) <= half);
  // (where OpenStreetMap was not asked or did not answer, the bus stops the map tiles carry as places stand in: no names, the same source underneath)
  const busFrom = osmNodes.some(q => q.kind === 'bus_stop') ? osmNodes.filter(q => q.kind === 'bus_stop') : (scene.pois || []).filter(q => q.class === 'bus').map(q => ({ x: q.x, z: q.z, name: null, tiles: true }));
  const busStops = busFrom.map((q, i) => { const near = nearestRoad(segPts, q.x, q.z); return { id: `BS${i}`, x: r2(q.x), z: r2(q.z), name: q.name ?? null, road: near.index != null && near.dist < 15 ? roadId.get(near.index) : null, at: r2(near.at), src: 'osm', ...(q.tiles ? { from: 'map tiles' } : {}) }; });
  const mapPoints = osmNodes.filter(q => q.kind !== 'bus_stop').map(q => ({ kind: q.kind, x: q.x, z: q.z, name: q.name, signals: q.signals, src: 'osm' }));
  // --- Changes made from outside (world.interventions): closed roads are marked on the road and its lanes; the full list is written out, and the same
  // list given to world.interventions.apply() on the same town gives the same state again ---
  const closed = parts.closedRoads || new Map();
  for (const r of graph.roads) { const c = closed.get(r.id); r.closed = c ? (c.for === 'all' ? 'all' : 'cars') : false; }
  for (const l of graph.lanes) l.closed = closed.has(l.road);
  // --- For other kinds of simulation (rain and flooding, sunlight, wind). What each kind of ground does with water and light is filled in from
  // typical textbook figures for that kind of ground (src 'rule': not measured here); drains, the kerb and the trees are the ones that were drawn. ---
  const GROUND = { lot: [0.5, 0.03, 0.25], grass: [0.2, 0.035, 0.23], wood: [0.15, 0.1, 0.15], sand: [0.15, 0.025, 0.35], plaza: [0.85, 0.015, 0.3], cemetery: [0.5, 0.03, 0.25], play: [0.35, 0.025, 0.3], farm: [0.2, 0.04, 0.2],
    rail: [0.3, 0.035, 0.2], footpath: [0.75, 0.016, 0.25], steps: [0.9, 0.02, 0.3], sidewalk: [0.85, 0.015, 0.28], promenade: [0.8, 0.016, 0.28], alley: [0.85, 0.016, 0.15], lane: [0.9, 0.016, 0.12], street: [0.9, 0.016, 0.12], arterial: [0.9, 0.016, 0.1], water: [1, 0.03, 0.07], building: [0.9, 0.012, 0.25] };
  const physics = { ground: Object.fromEntries(Object.entries(C).map(([k, v]) => { const g = GROUND[k.toLowerCase()] || [0.5, 0.03, 0.2]; return [v, { name: k.toLowerCase(), runoff: g[0], manning: g[1], albedo: g[2], sealed: g[0] >= 0.75 }]; })),
    groundNote: 'runoff: share of rain that runs off (rational method); manning: roughness n for surface flow; albedo: share of sunlight reflected. Typical figures by kind of ground, not measured in this town.',
    kerb: { height: 0.14, note: 'the height grid is one smooth surface: the pavement stands this much above the carriageway beside it, and that step is not in the grid', src: 'rule' },
    drains: (surface.drains || []).map((d, i) => ({ id: `D${i}`, x: r2(d[0]), z: r2(d[1]), y: r2(surface.heightAt(d[0], d[1])), src: 'rule' })),
    trees: (surface.treeList || []).map((t, i) => ({ id: `TR${i}`, x: r2(t.x), z: r2(t.z), y: r2(surface.heightAt(t.x, t.z)), height: r2(t.height), crown: r2(t.crown), kind: t.kind, solid: t.solid, removed: Boolean(surface.solids.byId(t.solid)?.off),
      ...(t.survey?{src:t.survey.surveyType||'plateau',sourceId:t.survey.id,dataset:t.survey.source??null,
        species:t.survey.species??null,speciesCode:t.survey.code??null,trunkDiameter:t.survey.trunk??null,
        heightSource:t.survey.height?(t.survey.surveyType||'plateau'):'rule',crownSource:'rule',kindSource:'rule',
        ...(t.survey.crownSpread?{measuredCrownSpread:t.survey.crownSpread,measuredCrownSource:t.survey.crownSource||t.survey.surveyType,streetSourceId:t.survey.streetId||t.survey.id}:{})}:{src:'rule'}) })),
    conditions: parts.conditions || null, src: 'rule' };
  // (T10) no open edge on a deck: every cell on the rim of a deck, a footbridge, a platform up on a viaduct or the stairs to it that stands more than
  // 1.2 m above the ground has a railing or a wall beside it. An open edge is a place where a walker would step off into the air.
  const deckEdges = (() => { const D = surface.deck, D2 = surface.deck2, n = D.n, cell = surface.cell, open = []; let rim = 0; const any = (c, r) => D.data[r * n + c] || D2.data[r * n + c];
    for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) { if (!any(c, r)) continue; { const id = D.data[r * n + c] || D2.data[r * n + c]; if (surface.decks[id - 1]?.kind === 'terrace') continue; }   /* (riverside terraces are open to the bank by design) */
      const x = (c + 0.5) * cell - half, z = (r + 0.5) * cell - half, y = surface.groundAt(x, z, 1e4); if (surface.classAt(x, z) === C.BUILDING) continue;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (any(c + dc, r + dr) || surface.classAt(x + dc * cell, z + dr * cell) === C.BUILDING) continue; { const qx = x + dc * cell, qz = z + dr * cell, below = surface.groundAt(qx, qz, y); if (!(y - below > 1.2) || !surface.canWalk(qx, qz, below)) continue; } rim++;
        if (surface.canWalk(x, z, y) && !surface.solids.hit(x + dc * cell * 0.9, z + dr * cell * 0.9, y, 0.3) && !surface.solids.hit(x + dc * cell * 0.5, z + dr * cell * 0.5, y, 0.3) && open.length < 40) open.push([r2(x), r2(z), r2(y)]); } }
    return { rimCells: rim, open }; })();
  const lanesOnSolids = solids.filter(q => q.blocksCars).length, unreachable = unreachableLanes(graph);
  const roadWidthEvidence=validObservedRoadWidths(scene);
  const json = { meta, ...(roadWidthEvidence.length?{roadWidthEvidence}:{}), ...(scene.mappedTorii?.length?{ceremonialGates:scene.mappedTorii}:{}), surface: surfaceOut, decks: [...decks, ...stationDecks], roads: graph.roads, lanes: graph.lanes, footways, junctions, gates, signals, crosswalks, solids, parkedCars, levelCrossings, tracks, stations, busStops, mapPoints, buildings, entrances, pois, areas, physics, interventions: parts.interventions || [],
    checks: { stopLinesPastACrossing: [...new Set(stopPastCrossing)], lanesThatReachNoGate: unreachable, solidsOnCarriageway: lanesOnSolids, entrancesBlocked: entrances.filter(e => !e.walkable).map(e => e.id), buildingsWithAWayIn: r2(buildings.filter(b => b.entrances.some(id => entrances.find(e => e.id === id)?.walkable)).length / Math.max(1, buildings.filter(b => b.entrances.length).length)), walk, deckEdgesOpen: deckEdges.open, deckRimCells: deckEdges.rimCells,
      signalsOnMap: osmNodes.filter(q => q.kind === 'signal').length, signals: signals.length },
    notYet: ['a way in through the wall where a deck enters a building', 'lifts as links between layers', 'ground under an elevated track', 'parking', 'zones', 'train timetable input', 'soil and sewer capacity', 'roof shapes for wind'] };
  meta.fingerprint = hash(JSON.stringify(json)) + hash(String(grid.length) + Array.from(grid.subarray(0, 4096)).join(''));
  return { json, grid };
}
