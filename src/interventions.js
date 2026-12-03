// Changes made to the town from outside: put a thing down, take a thing away, close a road, open or shut a gate.
// One call changes two things at once, and they never part: the picture (what is seen) and the state (what people, cars and any other
// simulation react to: the solids, the roads' `closed` mark, the list written into the export). A barrier is drawn where it blocks, and it
// blocks where it is drawn. The list of changes is plain data: list() gives it, apply(list) replays it on the same town, so two runs can
// start from the same town and differ by exactly one change.
import * as THREE from 'three';

const stripes = (a, b, n = 8) => { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, 128, 32);
  x.fillStyle = b; for (let k = -1; k < n + 1; k++) { x.beginPath(); const s = 128 / n; x.moveTo(k * s, 32); x.lineTo(k * s + s / 2, 32); x.lineTo(k * s + s / 2 + 16, 0); x.lineTo(k * s + 16, 0); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const panel = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#ecece6'; x.fillRect(0, 0, 64, 128);
  const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(0,0,0,0.16)'); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(0.88, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,255,255,0.35)'); x.fillStyle = g; x.fillRect(0, 0, 64, 128);
  x.fillStyle = 'rgba(120,110,95,0.10)'; for (let k = 0; k < 14; k++) x.fillRect((k * 37) % 60, 96 + (k * 13) % 30, 3, 2 + (k % 3));              // a little dirt along the foot
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const noEntry = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#c8261e'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  x.fillStyle = '#f6f6f2'; x.beginPath(); x.arc(64, 64, 45, 0, 7); x.fill(); x.strokeStyle = '#c8261e'; x.lineWidth = 15; x.beginPath(); x.moveTo(31, 31); x.lineTo(97, 97); x.stroke();   // closed to vehicles: the sign itself, no lettering
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function buildInterventions({ scene, surface, city, graph }) {
  const group = new THREE.Group(); group.name = 'Interventions';
  let M = null;
  const mats = () => M || (M = { stripe: new THREE.MeshStandardMaterial({ map: stripes('#f2c318', '#1c1c1c'), roughness: 0.75 }), steel: new THREE.MeshStandardMaterial({ color: '#8f9498', roughness: 0.5, metalness: 0.55 }),
    cone: new THREE.MeshStandardMaterial({ color: '#e8541a', roughness: 0.6 }), band: new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.4 }), rubber: new THREE.MeshStandardMaterial({ color: '#232323', roughness: 0.95 }),
    bar: new THREE.MeshStandardMaterial({ map: stripes('#f2c318', '#1c1c1c', 10), roughness: 0.6 }), panel: new THREE.MeshStandardMaterial({ map: panel(), roughness: 0.55, metalness: 0.15 }),
    concrete: new THREE.MeshStandardMaterial({ color: '#b3b0a7', roughness: 0.95 }), sign: new THREE.MeshStandardMaterial({ map: noEntry(), roughness: 0.5 }), dark: new THREE.MeshStandardMaterial({ color: '#4a4f54', roughness: 0.6, metalness: 0.4 }) });
  const G = {}; const geo = (k, make) => G[k] || (G[k] = make());
  const mesh = (parent, g, m, x, y, z, ry = 0, rx = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tube = (r, h, n = 8) => new THREE.CylinderGeometry(r, r, h, n);
  const H = (x, z) => surface.heightAt(x, z);
  const along = (a, b, step, each) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.001, n = Math.max(1, Math.round(L / step)), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, unit = L / n, yaw = Math.atan2(-dz, dx);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) * unit, x = a[0] + dx * t, z = a[1] + dz * t; each(x, H(x, z), z, yaw, unit, i, n, dx, dz); } return { L, dx, dz, yaw }; };

  // --- what each kind of thing looks like, and what it blocks ---
  const draw = {
    // A-frame barricades of the kind put across a road for works: two striped planks on steel legs, one unit every metre and a half
    barricade(g, s) { const m = mats(); along(s.a, s.b, 1.5, (x, y, z, yaw, unit) => { const u = new THREE.Group(); u.position.set(x, y, z); u.rotation.y = yaw; g.add(u); const w = Math.min(1.4, unit - 0.08);
        mesh(u, box(w, 0.13, 0.025), m.stripe, 0, 0.78, 0); mesh(u, box(w, 0.13, 0.025), m.stripe, 0, 0.5, 0);
        for (const e of [-1, 1]) for (const f of [-1, 1]) mesh(u, geo('leg', () => tube(0.017, 0.94)), m.steel, e * (w / 2 - 0.08), 0.45, f * 0.15, 0, f * 0.33, 0);
        for (const e of [-1, 1]) mesh(u, box(0.03, 0.02, 0.5), m.steel, e * (w / 2 - 0.08), 0.2, 0); });
      return [{ a: s.a, b: s.b, r: 0.22, height: 0.92 }]; },
    // traffic cones joined by striped bars
    cones(g, s) { const m = mats(); let prev = null; const { L } = along(s.a, s.b, 1.6, (x, y, z, yaw, unit, i, n, dx, dz) => { const u = new THREE.Group(); u.position.set(x, y, z); g.add(u);
        mesh(u, box(0.38, 0.03, 0.38), m.rubber, 0, 0.015, 0, yaw); mesh(u, geo('cone', () => new THREE.CylinderGeometry(0.035, 0.15, 0.68, 14)), m.cone, 0, 0.37, 0);
        mesh(u, geo('cband', () => new THREE.CylinderGeometry(0.073, 0.103, 0.14, 14)), m.band, 0, 0.47, 0); mesh(u, geo('cring', () => new THREE.TorusGeometry(0.05, 0.012, 6, 12)), m.cone, 0, 0.69, 0, 0, Math.PI / 2);
        if (prev) { const mx = (prev[0] + x) / 2, mz = (prev[2] + z) / 2, my = (prev[1] + y) / 2 + 0.7, len = Math.hypot(x - prev[0], z - prev[2]); const b = mesh(g, geo('cbar', () => tube(0.017, 1)), m.bar, mx, my, mz, yaw, 0, Math.PI / 2 + Math.atan2(y - prev[1], len)); b.scale.y = len; }
        prev = [x, y, z]; });
      return [{ a: s.a, b: s.b, r: 0.2, height: 0.72 }]; },
    // a white steel hoarding as stands round a building site: panels on a low kerb, posts behind, a cap rail
    fence(g, s) { const m = mats(), h = s.height || 2; along(s.a, s.b, 1.8, (x, y, z, yaw, unit) => { const u = new THREE.Group(); u.position.set(x, y, z); u.rotation.y = yaw; g.add(u);
        const rep = Math.max(1, Math.round(unit / 0.5)), pm = m['panel' + rep] || (m['panel' + rep] = (() => { const q = m.panel.clone(); q.map = m.panel.map.clone(); q.map.repeat.set(rep, 1); q.map.needsUpdate = true; return q; })()); mesh(u, box(unit, h - 0.1, 0.035), pm, 0, 0.1 + (h - 0.1) / 2, 0);
        mesh(u, box(unit, 0.1, 0.12), m.concrete, 0, 0.05, 0); mesh(u, box(unit, 0.04, 0.05), m.steel, 0, h + 0.01, 0);
        mesh(u, geo('fpost', () => tube(0.024, 1)), m.steel, unit / 2 - 0.03, h / 2, -0.05).scale.y = h; mesh(u, geo('fpost', () => tube(0.024, 1)), m.steel, 0, h * 0.5, -0.38, 0, -0.42, 0).scale.y = h * 0.78; });
      return [{ a: s.a, b: s.b, r: 0.08, height: h }]; },
    // a plain concrete wall (a flood barrier, a retaining wall, a blast wall)
    wall(g, s) { const m = mats(), h = s.height || 1.2, t = s.thickness || 0.25; along(s.a, s.b, 2, (x, y, z, yaw, unit) => { mesh(g, box(unit + 0.005, h + 0.3, t), m.concrete, x, y + h / 2 - 0.15, z, yaw); });
      return [{ a: s.a, b: s.b, r: t / 2, height: h }]; },
    // a post (a bollard)
    post(g, s) { const m = mats(), h = s.height || 0.9, r = s.r || 0.07, y = H(s.x, s.z); mesh(g, tube(r, h, 14), m.dark, s.x, y + h / 2, s.z); mesh(g, tube(r + 0.004, 0.08, 14), m.band, s.x, y + h - 0.16, s.z);
      return [{ a: [s.x, s.z], b: [s.x, s.z], r: r + 0.03, height: h }]; },
    // a gate that slides: shut it blocks, open it stands aside (set(id, { open }))
    gate(g, s) { const m = mats(), h = s.height || 1.6, L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1, dx = (s.b[0] - s.a[0]) / L, dz = (s.b[1] - s.a[1]) / L, yaw = Math.atan2(-dz, dx), y = Math.max(H(...s.a), H(...s.b));
      for (const p of [s.a, s.b]) mesh(g, box(0.16, h + 0.15, 0.16), m.dark, p[0], y + (h + 0.15) / 2, p[1], yaw);
      const leaf = new THREE.Group(); leaf.position.set((s.a[0] + s.b[0]) / 2, y, (s.a[1] + s.b[1]) / 2); leaf.rotation.y = yaw; g.add(leaf); const w = L - 0.2;
      for (const yy of [0.12, h]) mesh(leaf, box(w, 0.06, 0.05), m.dark, 0, yy, 0.1); for (let k = 0, n = Math.max(3, Math.round(w / 0.14)); k <= n; k++) mesh(leaf, geo('gbar', () => tube(0.012, 1, 6)), m.steel, -w / 2 + w * k / n, (h + 0.12) / 2, 0.1).scale.y = h - 0.12;
      for (const e of [-1, 1]) mesh(leaf, geo('gwheel', () => tube(0.05, 0.03, 12)), m.rubber, e * (w / 2 - 0.2), 0.05, 0.1, 0, Math.PI / 2);
      g.userData.leaf = leaf; g.userData.slide = [dx * (L - 0.1), dz * (L - 0.1)]; g.userData.home = leaf.position.clone();
      return [{ a: s.a, b: s.b, r: 0.1, height: h, leaf: true }, { a: s.a, b: s.a, r: 0.12, height: h }, { a: s.b, b: s.b, r: 0.12, height: h }]; },
    // the sign for a closed road, on its own stand
    sign(g, s) { const m = mats(), y = H(s.x, s.z), yaw = s.yaw || 0; mesh(g, tube(0.025, 1.5), m.steel, s.x, y + 0.75, s.z); mesh(g, box(0.5, 0.04, 0.5), m.rubber, s.x, y + 0.02, s.z, yaw);
      const d = mesh(g, geo('disc', () => new THREE.CylinderGeometry(0.3, 0.3, 0.02, 28)), [m.steel, m.sign, m.band], s.x, y + 1.35, s.z); d.rotation.set(0, yaw, 0); d.rotateX(Math.PI / 2);   /* the face looks along (sin yaw, cos yaw) */
      return [{ a: [s.x, s.z], b: [s.x, s.z], r: 0.1, height: 1.6 }]; },
  };
  const LINE = ['barricade', 'cones', 'fence', 'wall', 'gate'];

  // --- the record of changes ---
  const items = new Map(), listeners = []; let next = 0, version = 0, applying = false;
  /* an id given from outside (a replayed list) is kept, and the counter moves past it, so the same list on a freshly built town gives the same ids */
  const idFor = given => { if (typeof given === 'string' && given && !items.has(given)) { const m = /^U(\d+)$/.exec(given); if (m) next = Math.max(next, Number(m[1]) + 1); return given; } return `U${next++}`; };
  const changed = what => { version++; for (const f of listeners) { try { f(what, api); } catch (e) { console.warn(e); } } };
  const P = p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
  const fail = (reason, extra) => ({ ok: false, reason, ...extra });
  const inTown = p => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite) && Math.max(Math.abs(p[0]), Math.abs(p[1])) < scene.size / 2;

  const makeThing = spec => { const g = new THREE.Group(); g.name = `${spec.type} ${spec.id}`; const blocks = draw[spec.type](g, spec), prev = surface.solids.tag; surface.solids.as(`user_${spec.type}`);
    const solids = blocks.map(b => { const base = Math.max(H(...b.a), H(...b.b)), it = b.a[0] === b.b[0] && b.a[1] === b.b[1] ? surface.solids.circle(b.a[0], b.a[1], b.r, b.height, base) : surface.solids.segment(b.a[0], b.a[1], b.b[0], b.b[1], b.r, b.height, base); it.intervention = spec.id; it.leaf = Boolean(b.leaf); return it; });
    surface.solids.as(prev); group.add(g); return { g, solids }; };
  const dropThing = rec => { for (const s of rec.solids || []) s.off = s.gone = true; if (rec.g) { group.remove(rec.g); rec.g.traverse(o => { if (o.isMesh && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); }); } };
  const setOpen = (rec, open) => { rec.spec.open = Boolean(open); const g = rec.g, s = g.userData.slide; g.userData.leaf.position.set(g.userData.home.x + (open ? s[0] : 0), g.userData.home.y, g.userData.home.z + (open ? s[1] : 0)); for (const q of rec.solids) if (q.leaf) q.off = Boolean(open); };

  // (for taking a built-in thing away: the picture of trees, poles, lamps and the like is drawn as many copies of one shape; the copy standing where
  //  the solid is gets shrunk to nothing, and comes back on restore. Things drawn as part of one large mesh — walls, fences, guard rails — cannot be
  //  taken out of the picture this way: then only the state changes, and the answer says so with picture: 0.)
  let copies = null;
  const indexCopies = () => { copies = []; const m = new THREE.Matrix4(), v = new THREE.Vector3(); city.updateMatrixWorld(true);
    city.traverse(o => { if (!o.isInstancedMesh || o.parent === group) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); copies.push({ o, i, x: v.x, z: v.z }); } }); };
  const hideCopies = (x, z, reach) => { if (!copies) indexCopies(); const m = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0), hidden = [];
    for (const c of copies) { if (Math.hypot(c.x - x, c.z - z) > reach) continue; c.o.getMatrixAt(c.i, m); if (Math.abs(m.elements[0]) + Math.abs(m.elements[5]) + Math.abs(m.elements[10]) < 1e-9) continue; hidden.push({ o: c.o, i: c.i, m: m.clone() });
      zero.copyPosition(m); c.o.setMatrixAt(c.i, zero); c.o.instanceMatrix.needsUpdate = true; } return hidden; };

  const roadOf = road => { const g = graph(); if (typeof road === 'string') return g.roads.find(r => r.id === road) || null;
    if (road && Number.isFinite(road.x) && Number.isFinite(road.z)) { let best = null, bd = 30; for (const r of g.roads) for (let i = 1; i < r.center.length; i++) { const [ax, az] = r.center[i - 1], [bx, bz] = r.center[i], L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((road.x - ax) * (bx - ax) + (road.z - az) * (bz - az)) / L2)), d = Math.hypot(ax + (bx - ax) * t - road.x, az + (bz - az) * t - road.z); if (d < bd) { bd = d; best = r; } } return best; }
    return null; };
  const pointOn = (pts, d) => { let acc = 0; for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) || 0.001; if (acc + L >= d || i === pts.length - 1) { const t = Math.max(0, Math.min(1, (d - acc) / L)); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, (pts[i][0] - pts[i - 1][0]) / L, (pts[i][1] - pts[i - 1][1]) / L]; } acc += L; } return [...pts.at(-1), 1, 0]; };

  const api = {
    get version() { return version; },
    kinds: Object.keys(draw),
    // place({ type, a: [x, z], b: [x, z] }) for a run (barricade, cones, fence, wall, gate), place({ type, x, z }) for a single thing (post, sign).
    // Options: height, thickness (wall), r (post), open (gate), note. Returns { ok, id } — or { ok: false, reason } and nothing is changed.
    place(spec = {}) { const type = spec.type; if (!draw[type]) return fail('unknown type', { kinds: api.kinds });
      const line = LINE.includes(type), s = line ? { type, a: spec.a, b: spec.b } : { type, x: spec.x, z: spec.z };
      if (line ? !(inTown(s.a) && inTown(s.b)) : !inTown([s.x, s.z])) return fail('the position is missing or outside the town');
      if (line && Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < 0.3) return fail('the two ends are the same point');
      if (line) { s.a = P(s.a); s.b = P(s.b); } for (const k of ['height', 'thickness', 'r', 'yaw']) if (Number.isFinite(spec[k]) && spec[k] > 0 || (k === 'yaw' && Number.isFinite(spec[k]))) s[k] = spec[k]; if (spec.note) s.note = String(spec.note); if (spec.part) s.part = spec.part; for (const k of ['from', 'to']) if (Number.isFinite(spec[k])) s[k] = spec[k];   /* when a change starts and ends (seconds) is carried in the list for whoever runs the clock; here a change simply is or is not */
      s.id = idFor(spec.id); const made = makeThing(s), rec = { kind: 'place', spec: s, ...made }; items.set(s.id, rec); if (type === 'gate') setOpen(rec, Boolean(spec.open));
      if (!spec.part && !applying) changed({ did: 'place', id: s.id }); return { ok: true, id: s.id, solids: made.solids.map(q => q.id) }; },
    // set(id, { open }): a gate's state. Picture and solid change together.
    set(id, change = {}) { const rec = items.get(id); if (!rec) return fail('no such id'); if (rec.kind === 'place' && rec.spec.type === 'gate' && 'open' in change) { setOpen(rec, change.open); changed({ did: 'set', id }); return { ok: true, id, open: rec.spec.open }; } return fail('nothing here can be set that way'); },
    // closeRoad('R12' | { x, z }, { for: 'cars' | 'all', note }): the piece of road between two junctions is closed. Barricades and a sign stand at each
    // end, the piece and its lanes are marked closed in the export, and the barricades are solids. for: 'all' shuts the pavements as well.
    closeRoad(road, options = {}) { const r = roadOf(road); if (!r) return fail('no such road'); for (const q of items.values()) if (q.kind === 'closeRoad' && q.spec.road === r.id) return { ok: true, id: q.spec.id, already: true };
      const id = idFor(options.id), all = options.for === 'all', parts = [], part = () => `${id}.${parts.length}`, inset = e => Math.min(r.length * 0.3, (r.trim?.[e] || 0) + 2.5);
      for (const [e, d] of [[0, inset(0)], [1, r.length - inset(1)]]) { const [x, z, dx, dz] = pointOn(r.center, d), w = r.width / 2 - 0.15, sw = e ? r.sidewalkRight : r.sidewalkLeft, nx = dz, nz = -dx;
        parts.push(api.place({ type: 'barricade', a: [x - nx * w, z - nz * w], b: [x + nx * w, z + nz * w], part: id, id: part() }).id);
        parts.push(api.place({ type: 'sign', x: x + (e ? dx : -dx) * 0.7, z: z + (e ? dz : -dz) * 0.7, yaw: e ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz), part: id, id: part() }).id);
        if (all) for (const side of [-1, 1]) { const s0 = r.width / 2 + 0.15, s1 = r.width / 2 + Math.max(sw || 0, 1.2); parts.push(api.place({ type: 'cones', a: [x + nx * side * s0, z + nz * side * s0], b: [x + nx * side * s1, z + nz * side * s1], part: id, id: part() }).id); } }
      items.set(id, { kind: 'closeRoad', spec: { id, type: 'closeRoad', road: r.id, for: all ? 'all' : 'cars', ...(options.note ? { note: String(options.note) } : {}), ...(Number.isFinite(options.from) ? { from: options.from } : {}), ...(Number.isFinite(options.to) ? { to: options.to } : {}) }, parts }); if (!applying) changed({ did: 'closeRoad', id, road: r.id }); return { ok: true, id, road: r.id }; },
    openRoad(road) { const r = roadOf(road); for (const q of items.values()) if (q.kind === 'closeRoad' && q.spec.road === (r?.id ?? road)) return api.remove(q.spec.id); return fail('that road is not closed'); },
    // removeSolid(n): take away something the town was built with (n is its `id` in world.solids() and in the export). The state always changes;
    // the picture changes where the thing is drawn as a copy (trees, poles, lamps, bollards, bicycles…): `picture` says how many were hidden.
    removeSolid(n, options = {}) { const s = surface.solids.byId(n); if (!s || s.gone) return fail('no such solid'); if (s.intervention) return api.remove(s.intervention);
      for (const q of items.values()) if (q.kind === 'removeSolid' && q.spec.solid === n) return { ok: true, id: q.spec.id, already: true };
      const id = idFor(options.id), x = (s.ax + s.bx) / 2, z = (s.az + s.bz) / 2, point = s.ax === s.bx && s.az === s.bz, hidden = point ? hideCopies(x, z, Math.max(0.35, s.r + 0.2)) : [];
      s.off = true; items.set(id, { kind: 'removeSolid', spec: { id, type: 'removeSolid', solid: n, was: s.type, x: P([x, z])[0], z: P([x, z])[1] }, solid: s, hidden }); if (!applying) changed({ did: 'removeSolid', id }); return { ok: true, id, picture: hidden.length }; },
    // remove(id): undo one change (a placed thing goes, a closed road opens, a removed thing comes back)
    remove(id) { const rec = items.get(id); if (!rec) return fail('no such id');
      if (rec.kind === 'place') dropThing(rec); else if (rec.kind === 'closeRoad') { for (const p of rec.parts) { const q = items.get(p); if (q) { dropThing(q); items.delete(p); } } }
      else if (rec.kind === 'removeSolid') { rec.solid.off = false; for (const h of rec.hidden) { h.o.setMatrixAt(h.i, h.m); h.o.instanceMatrix.needsUpdate = true; } }
      items.delete(id); if (!applying) changed({ did: 'remove', id }); return { ok: true, id }; },
    clear() { applying = true; for (const id of [...items.keys()]) if (items.has(id) && !items.get(id).spec.part) api.remove(id); applying = false; changed({ did: 'clear' }); return { ok: true }; },
    // list(): the changes as plain data (what goes into the export, and what apply() takes). The parts of a road closure are not listed on their own.
    list() { return [...items.values()].filter(q => !q.spec.part).map(q => JSON.parse(JSON.stringify(q.spec))); },
    // apply(list): replay changes on this town. One that cannot be done is skipped and reported; the rest go on.
    apply(list = []) { const done = [], skipped = []; applying = true;
      for (const s of Array.isArray(list) ? list : []) { let r; try { r = s?.type === 'closeRoad' ? api.closeRoad(s.road, s) : s?.type === 'removeSolid' ? api.removeSolid(s.solid, s) : api.place(s || {}); } catch (e) { r = fail(String(e?.message || e)); }
        (r.ok ? done : skipped).push(r.ok ? r.id : { change: s, reason: r.reason }); }
      applying = false; if (done.length) changed({ did: 'apply', ids: done }); return { ok: skipped.length === 0, done, skipped }; },
    closedRoads() { const out = new Map(); for (const q of items.values()) if (q.kind === 'closeRoad') out.set(q.spec.road, q.spec); return out; },
    onChange(f) { listeners.push(f); return () => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); }; },
  };
  return { group, api };
}
