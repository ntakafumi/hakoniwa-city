// The road network as a graph for traffic: roads cut where they meet, a junction at every meeting, lanes with their centre lines and stop lines,
// and at each junction which lane leads into which. Geometry only (no three.js, no DOM), so it also runs without a browser.
// Left-hand traffic: seen along the way one drives, the lanes of that direction lie on the left of the road's centre line, lane 0 at the kerb.
const r2 = v => Math.round(v * 100) / 100;
export const ROAD_RULES = {
  arterial: { lanes: 2, laneWidth: 3.25, speed: 50 },          // each way
  street: { lanes: 1, laneWidth: 3.25, speed: 40 },
  lane: { lanes: 1, laneWidth: null, speed: 30, shared: true },   // no centre line: both directions use the middle and give way
  alley: { lanes: 1, laneWidth: null, speed: 20, shared: true },
};
export const DRIVE = Object.keys(ROAD_RULES);
const RANK = { arterial: 3, street: 2, lane: 1, alley: 0 };

// What OpenStreetMap says about the piece of road whose middle is at (x, z) and which runs along (dx, dz): the nearest way that runs the same
// line within 7 m. `along` is 1 when the way is drawn the way the piece runs, −1 when the other way round (forward and backward lanes then swap).
function osmFor(osm, x, z, dx, dz) { let best = null, bd = 7, along = 1; for (const w of osm?.ways || []) { if (w.steps || /^(footway|path|pedestrian|cycleway|steps|platform|corridor)$/.test(w.highway)) continue;
    for (let i = 1; i < w.points.length; i++) { const [ax, az] = w.points[i - 1], [bx, bz] = w.points[i], L = Math.hypot(bx - ax, bz - az) || 1, ex = (bx - ax) / L, ez = (bz - az) / L, dot = ex * dx + ez * dz; if (Math.abs(dot) < 0.8) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L)), d = Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z); if (d < bd) { bd = d; best = w; along = dot > 0 ? 1 : -1; } } }
  return best ? { w: best, along } : null; }

export function buildRoadGraph(roads, size, { rules = ROAD_RULES, overrides = {}, osm = null } = {}) {
  const half = size / 2, src = roads.map((r, index) => ({ r, index })).filter(({ r }) => DRIVE.includes(r.kind) && r.points.length >= 2);
  // 1. where each road is cut: its ends, where another road's end touches it, and where two roads cross (a bridge only meets a bridge)
  const cuts = src.map(({ r }) => { let run = 0; const s = [0]; for (let i = 1; i < r.points.length; i++) { run += Math.hypot(r.points[i][0] - r.points[i - 1][0], r.points[i][1] - r.points[i - 1][1]); s.push(run); } return { s, at: new Set([0, run]), length: run }; });
  const pointAt = (k, d) => { const { r } = src[k], s = cuts[k].s; let i = 1; while (i < s.length - 1 && s[i] < d) i++; const t = (d - s[i - 1]) / ((s[i] - s[i - 1]) || 1), a = r.points[i - 1], b = r.points[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const addCut = (k, d) => { const c = cuts[k]; if (d < 2 || d > c.length - 2) return; for (const e of c.at) if (Math.abs(e - d) < 3) return; c.at.add(d); };
  for (let a = 0; a < src.length; a++) for (let b = a + 1; b < src.length; b++) { const A = src[a].r, B = src[b].r; if (Boolean(A.bridge) !== Boolean(B.bridge)) continue;
    for (let i = 1; i < A.points.length; i++) for (let j = 1; j < B.points.length; j++) { const [x1, z1] = A.points[i - 1], [x2, z2] = A.points[i], [x3, z3] = B.points[j - 1], [x4, z4] = B.points[j], den = (x2 - x1) * (z4 - z3) - (z2 - z1) * (x4 - x3);
      if (Math.abs(den) > 1e-9) { const t = ((x3 - x1) * (z4 - z3) - (z3 - z1) * (x4 - x3)) / den, u = ((x3 - x1) * (z2 - z1) - (z3 - z1) * (x2 - x1)) / den;
        if (t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) { addCut(a, cuts[a].s[i - 1] + t * (cuts[a].s[i] - cuts[a].s[i - 1])); addCut(b, cuts[b].s[j - 1] + u * (cuts[b].s[j] - cuts[b].s[j - 1])); } } }
    for (const [k, o, R, O] of [[a, b, A, B], [b, a, B, A]]) for (const end of [O.points[0], O.points.at(-1)]) for (let i = 1; i < R.points.length; i++) { const [ax, az] = R.points[i - 1], [bx, bz] = R.points[i], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.max(0, Math.min(1, ((end[0] - ax) * (bx - ax) + (end[1] - az) * (bz - az)) / (L * L)));
        if (Math.hypot(ax + (bx - ax) * t - end[0], az + (bz - az) * t - end[1]) < 1.5) addCut(k, cuts[k].s[i - 1] + t * L); } }
  // 2. nodes (points within 3 m are one junction), in a fixed order: north to south, then west to east
  const nodes = []; const nodeAt = p => { let n = nodes.find(q => Math.hypot(q.x - p[0], q.z - p[1]) < 3); if (!n) nodes.push(n = { x: p[0], z: p[1], arms: [] }); return n; };
  const pieces = []; src.forEach(({ r, index }, k) => { const at = [...cuts[k].at].sort((p, q) => p - q), s = cuts[k].s;
    for (let c = 1; c < at.length; c++) { const d0 = at[c - 1], d1 = at[c], pts = [pointAt(k, d0), ...r.points.filter((_, i) => s[i] > d0 + 0.05 && s[i] < d1 - 0.05), pointAt(k, d1)]; pieces.push({ r, source: index, pts, length: d1 - d0 }); } });
  pieces.sort((p, q) => p.pts[0][1] - q.pts[0][1] || p.pts[0][0] - q.pts[0][0] || p.pts.at(-1)[1] - q.pts.at(-1)[1] || p.pts.at(-1)[0] - q.pts.at(-1)[0]);
  for (const p of pieces) { p.a = nodeAt(p.pts[0]); p.b = nodeAt(p.pts.at(-1)); }
  nodes.sort((p, q) => p.z - q.z || p.x - q.x); nodes.forEach((n, i) => { n.id = `J${i}`; });
  // 3. segments and lanes
  const offsetLine = (pts, off) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; return [p[0] + dz * off, p[1] - dx * off]; });   // off > 0: to the left of the way the line runs
  const cutLine = (pts, d0, d1) => { const out = []; let run = 0; const at = d => { let acc = 0; for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + L >= d || i === pts.length - 1) { const t = Math.max(0, Math.min(1, (d - acc) / (L || 1))); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; } acc += L; } return pts.at(-1); };
    out.push(at(d0)); for (let i = 1; i < pts.length - 1; i++) { run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (run > d0 + 0.05 && run < d1 - 0.05) out.push(pts[i]); } out.push(at(d1)); return out; };
  const lenOf = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
  const segs = [], lanes = [];
  pieces.forEach((p, i) => { const id = `R${i}`, rule = rules[p.r.kind], ov = overrides[id] || {};
    // the map's own word first (lanes, speed limit, direction, name), then the rule for this kind of road; a user's override beats both
    const mid = p.pts[Math.floor(p.pts.length / 2)], pa = p.pts[Math.max(0, Math.floor(p.pts.length / 2) - 1)], pb = p.pts[Math.min(p.pts.length - 1, Math.floor(p.pts.length / 2) + (p.pts.length === 2 ? 0 : 1))], pl = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) || 1;
    const hit = osm ? osmFor(osm, p.pts.length === 2 ? (pa[0] + pb[0]) / 2 : mid[0], p.pts.length === 2 ? (pa[1] + pb[1]) / 2 : mid[1], (pb[0] - pa[0]) / pl, (pb[1] - pa[1]) / pl) : null, W = hit?.w, m = {};
    if (W) { const one = W.oneway * hit.along; if (W.oneway) m.oneway = one;                                   // 1: one way along the piece; −1: one way against it
      let f = hit.along > 0 ? W.lanesForward : W.lanesBackward, b = hit.along > 0 ? W.lanesBackward : W.lanesForward;
      if (W.lanes != null && f == null && b == null) { if (W.oneway) { f = one > 0 ? W.lanes : 0; b = one > 0 ? 0 : W.lanes; } else { f = Math.ceil(W.lanes / 2); b = Math.floor(W.lanes / 2); if (W.lanes === 1) { f = 1; b = 1; m.shared = true; } } }
      if (f != null || b != null) { m.f = f ?? (W.oneway && one < 0 ? 0 : 1); m.b = b ?? (W.oneway && one > 0 ? 0 : 1); }
      if (W.maxspeed) m.speed = W.maxspeed; m.name = W.name; m.way = W.id; m.turnLanes = W.turnLanes; m.sidewalk = W.sidewalk; }
    const against = m.oneway === -1, oneway = m.oneway ? true : Boolean(p.r.oneway);
    const typical = p.r.widthSource && p.r.width<10.8 && p.r.kind==='arterial'
      ? Math.min(rule.lanes,Math.max(1,Math.floor((p.r.laneCount??2)/2))) : rule.lanes;
    let nF = ov.lanesForward ?? m.f ?? (oneway && !rule.shared ? Math.max(1, Math.round(p.r.width / 3.25)) : typical), nB = ov.lanesBackward ?? m.b ?? (oneway ? 0 : typical);
    if (oneway && m.f == null && ov.lanesForward == null) { if (against) { nB = nF; nF = 0; } else nB = 0; }
    const shared = m.f != null ? Boolean(m.shared) : Boolean(rule.shared);
    const w = shared ? null : Math.min(rule.laneWidth || 3.25, p.r.width / Math.max(1, nF + nB)), speed = (ov.speed ?? m.speed ?? rule.speed) / 3.6;
    const seg = { id, kind: p.r.kind, source: p.source, from: p.a.id, to: p.b.id, center: p.pts, length: p.length, width: p.r.width, oneway, name: m.name ?? null, osmWay: m.way ?? null, turnLanes: m.turnLanes ?? null, lanesForward: nF, lanesBackward: nB, laneWidth: w, shared, speed, sidewalkLeft: p.r.sidewalk || 0, sidewalkRight: p.r.sidewalk || 0, bridge: Boolean(p.r.bridge), tram: Boolean(p.r.tram),
      src: { lanes: ov.lanesForward != null ? 'user' : m.f != null ? 'osm' : 'rule', speed: ov.speed != null ? 'user' : m.speed != null ? 'osm' : 'rule', oneway: 'osm', sidewalk: 'rule', width: p.r.widthSource==='map'?'map':'rule', name: m.name ? 'osm' : null } };
    segs.push(seg); p.seg = seg; p.a.arms.push({ seg, end: 'from' }); p.b.arms.push({ seg, end: 'to' }); });
  for (const n of nodes) { { const widest = Math.max(...n.arms.map(a => a.seg.width)); n.reach = widest / 2 + (n.arms.length >= 3 && widest >= 4.5 ? 4.8 : 1.5); }   /* 4.8 m: where the picture has a pedestrian crossing and paints the stop line behind it; ground.js uses the same figure */ n.edge = Math.max(Math.abs(n.x), Math.abs(n.z)) > half - 3; }
  const nodeById = Object.fromEntries(nodes.map(n => [n.id, n]));
  for (const seg of segs) { const A = nodeById[seg.from], B = nodeById[seg.to], ta = A.arms.length > 1 ? Math.min(A.reach, seg.length * 0.4) : 0, tb = B.arms.length > 1 ? Math.min(B.reach, seg.length * 0.4) : 0; seg.trim = [ta, tb];
    const make = (dir, index, off) => { let line = cutLine(offsetLine(seg.center, off), ta, seg.length - tb); if (dir < 0) line = line.slice().reverse(); const L = lenOf(line), endNode = dir > 0 ? B : A, lane = { id: `L${seg.id.slice(1)}.${lanes.filter(q => q.road === seg.id).length}`, road: seg.id, dir, index, center: line, width: seg.laneWidth ?? Math.min(seg.width, 3), length: L, shared: seg.shared, from: dir > 0 ? seg.from : seg.to, to: endNode.id, stopLine: null };
      if (endNode.arms.length > 1) { const a = line.at(-2), b = line.at(-1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, hw = lane.width / 2; lane.stopLine = { at: L, a: [b[0] + nx * hw, b[1] + nz * hw], b: [b[0] - nx * hw, b[1] - nz * hw] }; }
      lanes.push(lane); };
    if (seg.shared && !seg.oneway) { make(1, 0, 0); make(-1, 0, 0); }
    else if (seg.oneway && seg.lanesBackward && !seg.lanesForward) for (let i = 0; i < seg.lanesBackward; i++) make(-1, i, seg.shared ? 0 : -((seg.lanesBackward - 1) / 2 - i) * seg.laneWidth);
    else if (seg.oneway) for (let i = 0; i < seg.lanesForward; i++) make(1, i, seg.shared ? 0 : ((seg.lanesForward - 1) / 2 - i) * seg.laneWidth);
    else { for (let i = 0; i < seg.lanesForward; i++) make(1, i, (seg.lanesForward - 0.5 - i) * seg.laneWidth); for (let i = 0; i < seg.lanesBackward; i++) make(-1, i, -(seg.lanesBackward - 0.5 - i) * seg.laneWidth); } }
  // 4. junctions: how each is controlled, and which lane leads into which
  const junctions = nodes.map(n => { const ids = n.arms.map(a => a.seg.id), ranks = n.arms.map(a => RANK[a.seg.kind]), top = Math.max(...ranks), minor = n.arms.filter(a => RANK[a.seg.kind] < top);
    const control = n.edge && n.arms.length === 1 ? 'gate' : n.arms.length === 1 ? 'deadEnd' : n.arms.length === 2 ? 'none' : minor.length && minor.length < n.arms.length ? 'stop' : 'none';
    const incoming = lanes.filter(l => l.to === n.id), outgoing = lanes.filter(l => l.from === n.id), connections = [];
    for (const li of incoming) { const a = li.center.at(-2), b = li.center.at(-1), hin = Math.atan2(b[1] - a[1], b[0] - a[0]), countIn = incoming.filter(q => q.road === li.road).length, held = []; let made = 0;
      for (const road of [...new Set(outgoing.map(q => q.road))]) { if (road === li.road) continue; const outs = outgoing.filter(q => q.road === road), o0 = outs[0], hout = Math.atan2(o0.center[1][1] - o0.center[0][1], o0.center[1][0] - o0.center[0][0]);
        let d = hout - hin; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;                    // z runs south, so a positive turn of the heading is to the right
        let turn = Math.abs(d) < 0.6 ? 'straight' : Math.abs(d) > 2.7 ? 'uturn' : d > 0 ? 'right' : 'left'; if (turn === 'uturn') { if (n.arms.length !== 2) continue; turn = d > 0 ? 'right' : 'left'; }   /* (where a road simply carries on round a hairpin — two arms — that is the way on, not a U-turn) */
        if (countIn > 1 && ((turn === 'left' && li.index !== 0) || (turn === 'right' && li.index !== countIn - 1))) { held.push([road, outs, turn]); continue; }   // turn left from the kerb lane, right from the lane by the centre
        made++;
        const lo = outs[Math.min(turn === 'right' ? outs.length - 1 : turn === 'left' ? 0 : li.index, outs.length - 1)], p0 = b, p2 = lo.center[0], c = turn === 'straight' ? [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2] : [n.x, n.z], path = [];
        for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; path.push([r2(u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0]), r2(u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1])]); }
        connections.push({ from: li.id, to: lo.id, turn, path, group: null }); }
      // a lane that would lead nowhere by the rule above (the centre lane where the only way on is a left turn) takes the turn there is: it has to go somewhere
      if (!made) for (const [, outs, turn] of held) { const lo = outs[turn === 'right' ? outs.length - 1 : 0], p0 = b, p2 = lo.center[0], path = []; for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; path.push([r2(u * u * p0[0] + 2 * u * t * n.x + t * t * p2[0]), r2(u * u * p0[1] + 2 * u * t * n.z + t * t * p2[1])]); } connections.push({ from: li.id, to: lo.id, turn, path, group: null, merge: true }); made++; }
      // at the end of a road that goes no further, a two-way road is left the way it was entered: round and back
      /* (the same where every other road at the junction is one-way towards it: there is no way on but back) */
      if (!made && !n.edge) { const back = outgoing.find(q => q.road === li.road); if (back) { const p0 = b, p2 = back.center[0], hx = Math.cos(hin), hz = Math.sin(hin), c = [(p0[0] + p2[0]) / 2 + hx * 4, (p0[1] + p2[1]) / 2 + hz * 4], path = []; for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; path.push([r2(u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0]), r2(u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1])]); } connections.push({ from: li.id, to: back.id, turn: 'uturn', path, group: null }); } } }
    return { id: n.id, x: r2(n.x), z: r2(n.z), radius: r2(n.reach), roads: ids, control, stopRoads: control === 'stop' ? minor.map(a => a.seg.id) : [], priority: control === 'stop' ? n.arms.filter(a => RANK[a.seg.kind] === top).map(a => a.seg.id) : [], signal: null, connections, src: { control: 'rule' } }; });
  const gates = junctions.filter(j => j.control === 'gate').map((j, i) => { const n = nodeById[j.id], seg = n.arms[0].seg, a = n.arms[0].end === 'from' ? seg.center[0] : seg.center.at(-1), b = n.arms[0].end === 'from' ? seg.center[1] : seg.center.at(-2), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { id: `G${i}`, junction: j.id, road: seg.id, kind: seg.kind, x: j.x, z: j.z, heading: [r2((b[0] - a[0]) / L), r2((b[1] - a[1]) / L)], walk: true, drive: true }; });
  for (const s of segs) { s.center = s.center.map(p => [r2(p[0]), r2(p[1])]); s.length = r2(s.length); s.speed = r2(s.speed); delete s.trim; }
  for (const l of lanes) { l.center = l.center.map(p => [r2(p[0]), r2(p[1])]); l.length = r2(l.length); if (l.stopLine) l.stopLine = { at: l.length, a: l.stopLine.a.map(r2), b: l.stopLine.b.map(r2) }; }
  return { roads: segs, lanes, junctions, gates };
}

// T3: every lane leads, through the junctions, to a place where a road leaves the town (lanes that end in a dead end aside).
export function unreachableLanes(graph) { const next = new Map(); for (const j of graph.junctions) for (const c of j.connections) (next.get(c.from) || next.set(c.from, []).get(c.from)).push(c.to);
  const gateJ = new Set(graph.junctions.filter(j => j.control === 'gate' || j.control === 'deadEnd').map(j => j.id)), good = new Set(graph.lanes.filter(l => gateJ.has(l.to)).map(l => l.id)); let grew = true;
  while (grew) { grew = false; for (const l of graph.lanes) if (!good.has(l.id) && (next.get(l.id) || []).some(t => good.has(t))) { good.add(l.id); grew = true; } }
  return graph.lanes.filter(l => !good.has(l.id)).map(l => l.id); }
