// Plane geometry and raster helpers. Coordinates are metres from the centre of the area (x: east, z: south).
// Depends on neither the DOM nor three.js, so it runs in Node and in the browser.

export const round2 = v => Math.round(v * 100) / 100;

export function ringArea(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  return sum / 2;
}
export const polygonArea = rings => Math.abs(ringArea(rings[0])) - rings.slice(1).reduce((s, r) => s + Math.abs(ringArea(r)), 0);

export function centroid(ring) {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    a += cross; cx += (ring[j][0] + ring[i][0]) * cross; cz += (ring[j][1] + ring[i][1]) * cross;
  }
  if (Math.abs(a) < 1e-9) return [ring[0][0], ring[0][1]];
  return [cx / (3 * a), cz / (3 * a)];
}

export function pointInRing(x, z, ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit;
  }
  return hit;
}
export const pointInPolygon = (x, z, rings) => pointInRing(x, z, rings[0]) && !rings.slice(1).some(r => pointInRing(x, z, r));

export function distToSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}
export function distToPolyline(x, z, points) {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) best = Math.min(best, distToSegment(x, z, points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]));
  return best;
}
export function polylineLength(points) {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return sum;
}
// Walks a polyline in steps and returns [x, z, heading x, heading z, distance].
export function walkPolyline(points, step, start = 0) {
  const out = [];
  let travelled = 0, next = start;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const len = Math.hypot(bx - ax, bz - az);
    if (!len) continue;
    while (next <= travelled + len) {
      const t = (next - travelled) / len;
      out.push([ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / len, (bz - az) / len, next]);
      next += step;
    }
    travelled += len;
  }
  return out;
}

// --- Clipping ---------------------------------------------------------------

export function clipRingRect(ring, x0, z0, x1, z1) {
  const edges = [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]];
  let out = ring;
  for (const [axis, limit, sign] of edges) {
    const input = out; out = [];
    if (!input.length) break;
    let prev = input.at(-1), pIn = (prev[axis] - limit) * sign >= 0;
    for (const cur of input) {
      const cIn = (cur[axis] - limit) * sign >= 0;
      if (cIn !== pIn) {
        const t = (limit - prev[axis]) / (cur[axis] - prev[axis]);
        const point = [prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])];
        point[axis] = limit;
        out.push(point);
      }
      if (cIn) out.push(cur);
      prev = cur; pIn = cIn;
    }
  }
  return out;
}
export function clipPolygonRect(rings, x0, z0, x1, z1) {
  const outer = clipRingRect(rings[0], x0, z0, x1, z1);
  if (outer.length < 3 || Math.abs(ringArea(outer)) < 1e-6) return null;
  const holes = rings.slice(1).map(r => clipRingRect(r, x0, z0, x1, z1)).filter(r => r.length >= 3 && Math.abs(ringArea(r)) > 1e-6);
  return [outer, ...holes];
}
export function clipLineRect(points, x0, z0, x1, z1) {
  const lines = [];
  let current = null;
  for (let i = 1; i < points.length; i++) {
    let [ax, az] = points[i - 1], [bx, bz] = points[i];
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dz = bz - az;
    let visible = true;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) {
      if (p === 0) { if (q < 0) { visible = false; break; } }
      else {
        const r = q / p;
        if (p < 0) { if (r > t1) { visible = false; break; } if (r > t0) t0 = r; }
        else { if (r < t0) { visible = false; break; } if (r < t1) t1 = r; }
      }
    }
    if (!visible) { current = null; continue; }
    const a = [ax + t0 * dx, az + t0 * dz], b = [ax + t1 * dx, az + t1 * dz];
    if (current && t0 === 0) current.push(b);
    else { current = [a, b]; lines.push(current); }
    if (t1 < 1) current = null;
  }
  return lines.filter(l => polylineLength(l) > 0.05);
}

// Douglas–Peucker
export function simplify(points, tolerance) {
  if (points.length <= 2) return points;
  const keep = new Uint8Array(points.length); keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let worst = 0, index = -1;
    for (let i = a + 1; i < b; i++) {
      const d = distToSegment(points[i][0], points[i][1], points[a][0], points[a][1], points[b][0], points[b][1]);
      if (d > worst) { worst = d; index = i; }
    }
    if (worst > tolerance) { keep[index] = 1; stack.push([a, index], [index, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

// --- Joining polygons split at tile borders ------------------------------------------
// One building is cut into two pieces by neighbouring tiles. Cancelling the shared axis-aligned edges makes it whole again.
export function mergePieces(pieces) {
  if (pieces.length < 2) return pieces;
  const key = p => p[0] + ',' + p[1];
  const edges = [];
  for (const rings of pieces) rings.forEach((ring, index) => {
    let r = ring.map(([x, z]) => [round2(x), round2(z)]);
    r = r.filter((p, i) => key(p) !== key(r[(i + 1) % r.length]));
    if (r.length < 3) return;
    if ((ringArea(r) > 0) !== (index === 0)) r.reverse();           // make outer rings positive and holes negative
    for (let i = 0; i < r.length; i++) edges.push([r[i], r[(i + 1) % r.length]]);
  });
  // split axis-aligned edges at other vertices that lie on the same line
  const onLine = { 0: new Map(), 1: new Map() };
  for (const [a, b] of edges) for (const axis of [0, 1]) if (a[axis] === b[axis]) {
    const list = onLine[axis].get(a[axis]) || onLine[axis].set(a[axis], []).get(a[axis]);
    list.push(a[1 - axis], b[1 - axis]);
  }
  const split = [];
  for (const [a, b] of edges) {
    const axis = a[0] === b[0] ? 0 : a[1] === b[1] ? 1 : -1;
    if (axis < 0) { split.push([a, b]); continue; }
    const other = 1 - axis, lo = Math.min(a[other], b[other]), hi = Math.max(a[other], b[other]);
    const cuts = [...new Set(onLine[axis].get(a[axis]).filter(v => v > lo && v < hi))].sort((p, q) => p - q);
    if (a[other] > b[other]) cuts.reverse();
    let prev = a;
    for (const v of cuts) { const point = axis === 0 ? [a[0], v] : [v, a[1]]; split.push([prev, point]); prev = point; }
    split.push([prev, b]);
  }
  const count = new Map();
  for (const [a, b] of split) { const k = key(a) + '>' + key(b); count.set(k, (count.get(k) || 0) + 1); }
  const outgoing = new Map();
  for (const [a, b] of split) {
    const forward = key(a) + '>' + key(b), back = key(b) + '>' + key(a);
    if (count.get(back) > 0 && count.get(forward) > 0) { count.set(back, count.get(back) - 1); count.set(forward, count.get(forward) - 1); continue; }
    if (!count.get(forward)) continue;
    count.set(forward, count.get(forward) - 1);
    (outgoing.get(key(a)) || outgoing.set(key(a), []).get(key(a))).push(b);
  }
  const rings = [];
  for (const [startKey, list] of outgoing) while (list.length) {
    const ring = [];
    let k = startKey, guard = 0;
    while (outgoing.get(k)?.length && guard++ < 100000) {
      const next = outgoing.get(k).pop();
      ring.push(next); k = key(next);
      if (k === startKey) break;
    }
    if (ring.length >= 3 && k === startKey) rings.push(ring);
  }
  const outers = rings.filter(r => ringArea(r) > 0).map(r => [r]);
  for (const hole of rings.filter(r => ringArea(r) < 0)) {
    const owner = outers.find(p => pointInRing(hole[0][0], hole[0][1], p[0]));
    if (owner) owner.push(hole);
  }
  return outers.length ? outers : pieces;
}

// --- Oriented bounding rectangle ---------------------------------------------------
function convexHull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), q) <= 0) lower.pop(); lower.push(q); }
  for (const q of p.reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
// Returns { cx, cz, ux, uz, long, short }; (ux,uz) is the unit vector along the long side
export function orientedBox(ring) {
  const hull = convexHull(ring);
  let best = null;
  for (let i = 0; i < hull.length; i++) {
    const [ax, az] = hull[i], [bx, bz] = hull[(i + 1) % hull.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const [x, z] of hull) {
      const u = x * ux + z * uz, v = -x * uz + z * ux;
      minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (!best || area < best.area) best = { area, ux, uz, minU, maxU, minV, maxV };
  }
  if (!best) return { cx: ring[0][0], cz: ring[0][1], ux: 1, uz: 0, long: 0, short: 0, area: 0 };
  const { ux, uz, minU, maxU, minV, maxV } = best;
  const u = (minU + maxU) / 2, v = (minV + maxV) / 2;
  const box = { cx: u * ux - v * uz, cz: u * uz + v * ux, area: best.area };
  if (maxU - minU >= maxV - minV) return { ...box, ux, uz, long: maxU - minU, short: maxV - minV };
  return { ...box, ux: -uz, uz: ux, long: maxV - minV, short: maxU - minU };
}

// --- Random numbers -------------------------------------------------------------------
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash2(x, z) {
  let h = Math.imul(Math.round(x * 10) | 0, 374761393) ^ Math.imul(Math.round(z * 10) | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

// --- Raster -----------------------------------------------------------------
// A square grid: cells of cell metres, each holding a value from 0 to 255.
export class Grid {
  constructor(size, cell, Type = Uint8Array) {
    this.size = size; this.cell = cell; this.half = size / 2;
    this.n = Math.ceil(size / cell);
    this.data = new Type(this.n * this.n);
  }
  col(x) { return Math.max(0, Math.min(this.n - 1, Math.floor((x + this.half) / this.cell))); }
  index(x, z) { return this.col(z) * this.n + this.col(x); }
  at(x, z) { return this.data[this.index(x, z)]; }
  inside(x, z) { return Math.abs(x) < this.half && Math.abs(z) < this.half; }
  center(i) { return [(i % this.n + 0.5) * this.cell - this.half, (Math.floor(i / this.n) + 0.5) * this.cell - this.half]; }
}

// Fills a polygon (even-odd rule; holes are the second ring onward). Only cells where test(current value) is true are overwritten.
export function fillPolygon(grid, rings, value, test) {
  const { n, cell, half, data } = grid;
  let minZ = Infinity, maxZ = -Infinity;
  for (const [, z] of rings[0]) { minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  const r0 = Math.max(0, Math.floor((minZ + half) / cell)), r1 = Math.min(n - 1, Math.floor((maxZ + half) / cell));
  const xs = [];
  for (let row = r0; row <= r1; row++) {
    const z = (row + 0.5) * cell - half;
    xs.length = 0;
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[j];
      if ((az > z) !== (bz > z)) xs.push(ax + (z - az) * (bx - ax) / (bz - az));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] + half) / cell - 0.5)), c1 = Math.min(n - 1, Math.floor((xs[k + 1] + half) / cell - 0.5));
      for (let c = c0; c <= c1; c++) { const i = row * n + c; if (!test || test(data[i])) data[i] = value; }
    }
  }
}

// Fills a polyline with width.
export function strokeLine(grid, points, width, value, test, write) {
  const { n, cell, half, data } = grid, radius = width / 2;
  for (let s = 1; s < points.length; s++) {
    const [ax, az] = points[s - 1], [bx, bz] = points[s];
    const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - radius + half) / cell)), c1 = Math.min(n - 1, Math.floor((Math.max(ax, bx) + radius + half) / cell));
    const r0 = Math.max(0, Math.floor((Math.min(az, bz) - radius + half) / cell)), r1 = Math.min(n - 1, Math.floor((Math.max(az, bz) + radius + half) / cell));
    for (let row = r0; row <= r1; row++) for (let c = c0; c <= c1; c++) {
      const i = row * n + c;
      if (test && !test(data[i])) continue;
      if (distToSegment((c + 0.5) * cell - half, (row + 0.5) * cell - half, ax, az, bx, bz) <= radius) {
        if (write) write(i, value);
        else data[i] = value;
      }
    }
  }
}

// Distance (metres, approximate) to the nearest cell where inside(value) is true. 0 inside.
export function distanceField(grid, inside) {
  const { n, cell, data } = grid, d = new Float32Array(n * n), far = 1e9, diag = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = inside(data[i]) ? 0 : far;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c; let v = d[i];
    if (c > 0) v = Math.min(v, d[i - 1] + 1);
    if (r > 0) { v = Math.min(v, d[i - n] + 1); if (c > 0) v = Math.min(v, d[i - n - 1] + diag); if (c < n - 1) v = Math.min(v, d[i - n + 1] + diag); }
    d[i] = v;
  }
  for (let r = n - 1; r >= 0; r--) for (let c = n - 1; c >= 0; c--) {
    const i = r * n + c; let v = d[i];
    if (c < n - 1) v = Math.min(v, d[i + 1] + 1);
    if (r < n - 1) { v = Math.min(v, d[i + n] + 1); if (c < n - 1) v = Math.min(v, d[i + n + 1] + diag); if (c > 0) v = Math.min(v, d[i + n - 1] + diag); }
    d[i] = v;
  }
  for (let i = 0; i < d.length; i++) d[i] *= cell;
  return d;
}
