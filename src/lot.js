// Unmarked land: where weeds drift and where the ground is bare, and how built-up a place is. Shared by the ground painter (ground.js) and the
// grass that grows near the player (life.js). It stands in a module of its own because those two already depend on each other one way:
// when life.js imported this from ground.js, the two modules waited on each other and the one-file build stopped at "Loading".
// The drifts of weeds and the bare patches on unmarked land: the same for the painter and for the grass that grows near the player.
export const lotRnd = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
export const mixHex = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), m = sh => Math.round(((p >> sh) & 255) * (1 - t) + ((q >> sh) & 255) * t); return '#' + ((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1); };
// How built-up the land is around a point (0 = open country, 1 = houses all round), from the map's buildings. In a town spare ground is gravel and
// trodden earth with weeds at the edges; in the country it is green.
export function urbanField(scene) {
  if (scene._urban) return scene._urban;
  const cell = 36, half = scene.size / 2, n = Math.ceil(scene.size / cell) + 2, count = new Float32Array(n * n);
  const add = (x, z, w) => { const c = Math.floor((x + half) / cell) + 1, r = Math.floor((z + half) / cell) + 1; if (c >= 0 && c < n && r >= 0 && r < n) count[r * n + c] += w; };
  // A building counts by its size as well as by being there: a station building or a department store is as much "town" as a row of houses, and the
  // square in front of it is paved ground, not a meadow (the forecourt of Hachioji station was painted with drifts of green). Streets count a little too.
  for (const b of scene.buildings) { const ring = b.rings?.[0]; if (!ring?.[0]) continue; let area = 0, cx = 0, cz = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { area += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]); cx += ring[i][0]; cz += ring[i][1]; x0 = Math.min(x0, ring[i][0]); x1 = Math.max(x1, ring[i][0]); z0 = Math.min(z0, ring[i][1]); z1 = Math.max(z1, ring[i][1]); }
    const w = Math.max(1, Math.min(10, Math.abs(area / 2) / 120)); add(cx / ring.length, cz / ring.length, w); if (w > 2) for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) add(x, z, w / 2); }
  for (const r of scene.roads || []) { if (r.kind !== 'street' && r.kind !== 'arterial') continue; for (let k = 1; k < r.points.length; k++) { const [ax, az] = r.points[k - 1], [bx, bz] = r.points[k], L = Math.hypot(bx - ax, bz - az); for (let d = 0; d < L; d += 12) add(ax + (bx - ax) * d / (L || 1), az + (bz - az) * d / (L || 1), r.kind === 'arterial' ? 0.6 : 0.3); } }
  const at = (c, r) => (c >= 0 && c < n && r >= 0 && r < n ? count[r * n + c] : 0);
  // One padded row on every side includes the nonzero support of
  // the 3x3 filter. Keep the original summation order and precision.
  const pitch=n+2, smooth=new Float64Array(pitch*pitch);
  for(let r=-1;r<=n;r++)for(let c=-1;c<=n;c++){
    let sum=0;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)sum+=at(c+i,r+j);
    smooth[(r+1)*pitch+c+1]=Math.min(1,sum/14);
  }
  const k=(c,r)=>c>=-1 && c<=n && r>=-1 && r<=n ? smooth[(r+1)*pitch+c+1] : 0;
  return (scene._urban = (x, z) => { const u = (x + half) / cell + 0.5, v = (z + half) / cell + 0.5, c = Math.floor(u), r = Math.floor(v), a = u - c, b = v - r;
    return (k(c, r) * (1 - a) + k(c + 1, r) * a) * (1 - b) + (k(c, r + 1) * (1 - a) + k(c + 1, r + 1) * a) * b; });
}
export function lotBlobs(x0, z0, span, urban) {
  const out = [];
  for (const [cell, count, rMin, rMax, aMin, aMax, salt] of [[26, 3, 9, 20, 0.45, 0.75, 0], [8, 3, 1.8, 6, 0.4, 0.8, 20]])
    for (let j = Math.floor(z0 / cell); j <= Math.floor((z0 + span) / cell); j++) for (let i = Math.floor(x0 / cell); i <= Math.floor((x0 + span) / cell); i++) for (let k = 0; k < count; k++) {
      const soil = salt && k === 2; if (lotRnd(i, j, salt + k) > (soil ? 0.4 : salt ? 0.7 : 0.9)) continue;
      const b = { x: (i + lotRnd(i, j, salt + k + 5)) * cell, z: (j + lotRnd(i, j, salt + k + 9)) * cell, r: rMin + lotRnd(i, j, salt + k + 13) * (rMax - rMin), squash: 0.55 + lotRnd(i, j, salt + k + 21) * 0.45, turn: lotRnd(i, j, salt + k + 25) * 3.14, alpha: soil ? 0.5 : aMin + lotRnd(i, j, salt + k + 17) * (aMax - aMin), soil };
      if (urban && !soil) { const u = urban(b.x, b.z); if (lotRnd(i, j, salt + k + 31) < u * 1.15) { if (salt) continue; b.gravel = true; b.alpha *= 0.9; } else b.alpha *= 1 - u * 0.6; }   /* (in the thick of a town — u near 1 — none of the drifts is green) */   // in town most drifts are gravel or simply not there
      out.push(b);
    }
  return out;
}
// How weedy unmarked ground is at a point: 0 = bare, 1 = thick. (Roughly: the blots are taken as round.)
export function lotWeedField(x0, z0, span, urban) {                      // prepared once for a patch of ground, then asked point by point
  const blobs = lotBlobs(x0 - 19, z0 - 19, span + 38, urban).filter(b => !b.gravel).map(b => ({ x: b.x, z: b.z, r: b.r * (0.5 + b.squash * 0.5), alpha: b.alpha, soil: b.soil }));
  // Keep exact coverage and falloff, but query only the circles whose
  // bounds touch this cell. Queries beyond the patch retain the old semantics.
  const cell=8,n=Math.max(1,Math.ceil(span/cell)),cells=Array.from({length:n*n},()=>[]);
  for(const b of blobs){
    const i0=Math.max(0,Math.floor((b.x-b.r-x0)/cell)),i1=Math.min(n-1,Math.floor((b.x+b.r-x0)/cell));
    const j0=Math.max(0,Math.floor((b.z-b.r-z0)/cell)),j1=Math.min(n-1,Math.floor((b.z+b.r-z0)/cell));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)cells[j*n+i].push(b);
  }
  return (x, z) => {
    const i=Math.floor((x-x0)/cell),j=Math.floor((z-z0)/cell);
    const nearby=i>=0&&j>=0&&i<n&&j<n?cells[j*n+i]:blobs;
    let green = 0, bare = 0;
    for (const b of nearby) { const dx = x - b.x, dz = z - b.z; if (dx > b.r || dx < -b.r || dz > b.r || dz < -b.r) continue; const d = Math.hypot(dx, dz) / b.r; if (d >= 1) continue; const w = (d < 0.6 ? 1 : (1 - d) / 0.4) * b.alpha; if (b.soil) bare = Math.max(bare, w); else green = Math.max(green, w); }
    return Math.max(0, green - bare * 1.6); };
}

