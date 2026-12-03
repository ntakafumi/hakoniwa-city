// Finds junctions. Map roads are not always cut at a junction (another road may end partway along a through road),
// so both "road end points" and "other roads passing through that point" are counted.
import { distToPolyline } from './geo.js';

const DRIVABLE = ['arterial', 'street', 'lane', 'alley'];

export function findJunctions(scene) {
  const roads = scene.roads.map((r, index) => ({ r, index })).filter(({ r }) => DRIVABLE.includes(r.kind) && r.points.length >= 2);
  const key = p => Math.round(p[0] / 2) + ',' + Math.round(p[1] / 2), nodes = new Map();
  for (const { r, index } of roads) {
    for (const atStart of [true, false]) {
      const pts = atStart ? r.points : [...r.points].reverse(), end = pts[0];
      let inner = pts[1];
      for (const p of pts) { inner = p; if (Math.hypot(p[0] - end[0], p[1] - end[1]) > 3) break; }
      const len = Math.hypot(inner[0] - end[0], inner[1] - end[1]) || 1;
      const node = nodes.get(key(end)) || nodes.set(key(end), { x: end[0], z: end[1], arms: 0, width: 0, carriage: 0, kinds: new Set(), ends: [], through: new Set() }).get(key(end));
      node.arms++; node.kinds.add(r.kind); node.width = Math.max(node.width, r.width + r.sidewalk * 2); node.carriage = Math.max(node.carriage, r.width);
      node.ends.push({ road: index, kind: r.kind, width: r.width, sidewalk: r.sidewalk, dir: [(inner[0] - end[0]) / len, (inner[1] - end[1]) / len], atStart });
    }
  }
  for (const node of nodes.values()) {
    const own = new Set(node.ends.map(e => e.road));
    for (const { r, index } of roads) {
      if (own.has(index) || node.through.has(index)) continue;
      const a = r.points[0], b = r.points.at(-1);
      if (Math.hypot(a[0] - node.x, a[1] - node.z) < 2.5 || Math.hypot(b[0] - node.x, b[1] - node.z) < 2.5) continue;   // two ends meeting count as separate nodes
      if (distToPolyline(node.x, node.z, r.points) < 1.5) { node.through.add(index); node.arms += 2; node.kinds.add(r.kind); node.width = Math.max(node.width, r.width + r.sidewalk * 2); node.carriage = Math.max(node.carriage, r.width); }
    }
  }
  const list = [...nodes.values()].filter(n => n.arms >= 3);
  const near = (x, z, radius) => list.some(n => Math.hypot(n.x - x, n.z - z) < radius + n.width / 2);
  return { list, near, at: p => { const n = nodes.get(key(p)); return n && n.arms >= 3 ? n : null; } };
}
