import {windowLayers} from './window-layers.js';
import { indexCorners, packFaceVertices } from './style/quad-index.js';
// Helpers for building meshes grouped by material.
// One Mesh per building would be slow to draw, so faces that share a material are collected into one geometry.
import * as THREE from 'three';

// A typed array that grows as it is written to (see ColourBatch below for why)
class Grow { constructor(Type, n = 4096) { this.a = new Type(n); this.n = 0; }
  room(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(Math.max(this.a.length * 2, this.n + k)); b.set(this.a.subarray(0, this.n)); this.a = b; } }
  done() { return this.a.slice(0, this.n); } }

export class Batch {
  constructor() { this.parts = new Map(); }
  part(key) {
    let p = this.parts.get(key);
    if (!p) this.parts.set(key, p = { pos: new Grow(Float32Array, 1024), uv: new Grow(Float32Array, 1024) });
    return p;
  }
  // tint: optional brightness per corner (1 = unchanged). Used to paint light and shade onto walls: darker near the ground, under the eaves and in corners.
  tri(key, a, b, c, ua = [0, 0], ub = [1, 0], uc = [0, 1], tint = null) {
    // Keep the little variations from the aerial survey without allocating
    // one canvas, normal map, draw call and shader binding per roof colour.
    if(key.startsWith('sampleRoof|')){
      const [,finish,colour]=key.split('|');
      const shared='r|'+finish+'|#f8f8f8';
      this.tri(shared,a,b,c,ua,ub,uc,tint||[1,1,1]);
      const data=this.part(shared).col;
      const rgb=new THREE.Color(colour);
      for(let i=data.n-9;i<data.n;i+=3){
        data.a[i]*=rgb.r;data.a[i+1]*=rgb.g;data.a[i+2]*=rgb.b;
      }
      return;
    }
    const p = this.part(key);
    if (tint && !p.col) { p.col = new Grow(Float32Array, Math.max(1024, p.pos.n + 9)); p.col.a.fill(1, 0, p.pos.n); p.col.n = p.pos.n; }
    const P = p.pos, U = p.uv; P.room(9); U.room(6); let n = P.n, m = U.n; const pa = P.a, ua2 = U.a;
    pa[n++] = a[0]; pa[n++] = a[1]; pa[n++] = a[2]; pa[n++] = b[0]; pa[n++] = b[1]; pa[n++] = b[2]; pa[n++] = c[0]; pa[n++] = c[1]; pa[n++] = c[2]; P.n = n;
    ua2[m++] = ua[0]; ua2[m++] = ua[1]; ua2[m++] = ub[0]; ua2[m++] = ub[1]; ua2[m++] = uc[0]; ua2[m++] = uc[1]; U.n = m;
    if (p.col) { const t = tint || [1, 1, 1], C = p.col; C.room(9); const ca = C.a; let k = C.n; ca[k++] = t[0]; ca[k++] = t[0]; ca[k++] = t[0]; ca[k++] = t[1]; ca[k++] = t[1]; ca[k++] = t[1]; ca[k++] = t[2]; ca[k++] = t[2]; ca[k++] = t[2]; C.n = k; }
  }
  // a→b→c→d goes once round. uv is [u0, v0, u1, v1] (a is (u0,v0), c is (u1,v1))
  quad(key, a, b, c, d, uv = [0, 0, 1, 1], tint = null) {
    const [u0, v0, u1, v1] = uv;
    this.tri(key, a, b, c, [u0, v0], [u1, v0], [u1, v1], tint && [tint[0], tint[1], tint[2]]);
    this.tri(key, a, c, d, [u0, v0], [u1, v1], [u0, v1], tint && [tint[0], tint[2], tint[3]]);
  }
  // Oriented box. Centre (x,y,z), half-length hx along (dx,dz), half-height hy, half-depth hz
  box(key, x, y, z, dx, dz, hx, hy, hz, { bottom = false, top = true, uvScale = null } = {}) {
    const px = -dz, pz = dx;
    const corner = (sx, sy, sz) => [x + dx * hx * sx + px * hz * sz, y + hy * sy, z + dz * hx * sx + pz * hz * sz];
    const face = (a, b, c, d, w, h) => this.quad(key, a, b, c, d, uvScale ? [0, 0, w / uvScale, h / uvScale] : [0, 1, 1, 0]);
    face(corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1), hx * 2, hy * 2);
    face(corner(1, -1, -1), corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1), hx * 2, hy * 2);
    face(corner(1, -1, 1), corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), hz * 2, hy * 2);
    face(corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1), hz * 2, hy * 2);
    if (top) face(corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1), hx * 2, hz * 2);
    if (bottom) face(corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1), hx * 2, hz * 2);
  }
  // prism (stands in for a cylinder)
  prism(key, x, y0, y1, z, radius, sides = 8, topRadius = radius) {
    for (let i = 0; i < sides; i++) {
      const a0 = i / sides * Math.PI * 2, a1 = (i + 1) / sides * Math.PI * 2;
      const b0 = [x + Math.cos(a0) * radius, y0, z + Math.sin(a0) * radius], b1 = [x + Math.cos(a1) * radius, y0, z + Math.sin(a1) * radius];
      const t0 = [x + Math.cos(a0) * topRadius, y1, z + Math.sin(a0) * topRadius], t1 = [x + Math.cos(a1) * topRadius, y1, z + Math.sin(a1) * topRadius];
      this.quad(key, b1, b0, t0, t1);
      this.tri(key, [x, y1, z], t1, t0);
    }
  }
  // Makes one Mesh per material key. material(key) returns a THREE.Material.
  meshes(material, { castShadow = true, receiveShadow = true } = {}) {
    const out = [];
    // Every plain-colour part ('c|#hex') goes into one mesh, with the colour kept per vertex. They used to be one mesh per colour: a dense town had over
    // eight hundred of them among its buildings alone, each a separate order to the graphics card every frame (and again for the shadows).
    const plain = [...this.parts].filter(([key, p]) => key.startsWith('c|') && p.pos.n);
    if (plain.length > 1) {
      let n = 0; for (const [, p] of plain) n += p.pos.n;
      const pos = new Float32Array(n), uv = new Float32Array(n / 3 * 2), col = new Float32Array(n), c = new THREE.Color(); let at = 0;
      for (const [key, p] of plain) {
        pos.set(p.pos.a.subarray(0, p.pos.n), at); uv.set(p.uv.a.subarray(0, p.uv.n), at / 3 * 2); c.set(key.slice(2));
        for (let i = 0; i < p.pos.n; i += 3) { const t = p.col ? p.col.a[i] : 1; col[at + i] = c.r * t; col[at + i + 1] = c.g * t; col[at + i + 2] = c.b * t; }
        at += p.pos.n;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.computeVertexNormals();
      const mat = material('c|#ffffff').clone(); mat.color.set('#ffffff'); mat.vertexColors = true;
      const m = new THREE.Mesh(g, mat); m.name = 'c|colours'; m.castShadow = castShadow; m.receiveShadow = receiveShadow; out.push(m);
    }
    const merged = plain.length > 1 ? new Set(plain.map(([key]) => key)) : null;
    for (const [key, p] of this.parts) {
      if (!p.pos.n || merged?.has(key)) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p.pos.done(), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(p.uv.done(), 2));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, material(key));
      if (p.col) { g.setAttribute('color', new THREE.BufferAttribute(p.col.done(), 3)); m.material.vertexColors = true; m.material.needsUpdate = true; }
      m.name = key; m.castShadow = castShadow && !key.startsWith('cg|'); m.receiveShadow = receiveShadow;
      out.push(m);
    }
    return out;
  }
}

// --- Small details that are only drawn when you are near them ---------------------------------------------
// Window surrounds, sills, door furniture, fence uprights and the like add up to hundreds of thousands of triangles, yet from 100 m they are
// smaller than a pixel. FineBatch takes the same box() and prism() calls as Batch. Anything small goes into a per-area mesh (one material,
// colour kept per vertex) that the world hides when the viewer is far away; anything large is passed on to the ordinary batch and is always drawn.
// Its vertices are written straight into compact typed arrays (three floats for the place, three bytes for the colour, no texture coordinates).
// Kept as ordinary arrays of numbers, the millions of small parts of a town took several hundred megabytes while it was being built — enough to
// stop a browser tab when a town was rebuilt.
class ColourBatch extends Batch {
  constructor() { super(); this.pos = new Grow(Float32Array); this.col = new Grow(Uint8Array); }
  tri(key, a, b, c) {
    const P = this.pos, C = this.col; P.room(9); C.room(9); const pa = P.a, ca = C.a; let n = P.n, m = C.n;
    pa[n++] = a[0]; pa[n++] = a[1]; pa[n++] = a[2]; pa[n++] = b[0]; pa[n++] = b[1]; pa[n++] = b[2]; pa[n++] = c[0]; pa[n++] = c[1]; pa[n++] = c[2]; P.n = n;
    const r = this.rgb8[0], g = this.rgb8[1], bl = this.rgb8[2]; ca[m++] = r; ca[m++] = g; ca[m++] = bl; ca[m++] = r; ca[m++] = g; ca[m++] = bl; ca[m++] = r; ca[m++] = g; ca[m++] = bl; C.n = m;
  }
  meshes(material, { castShadow = true, receiveShadow = true } = {}) {
    if (!this.pos.n) return [];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.done(), 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col.done(), 3, true));
    g.computeVertexNormals();
    { const nf = g.getAttribute('normal').array, n8 = new Int8Array(nf.length); for (let i = 0; i < nf.length; i++) n8[i] = Math.round(nf[i] * 127); g.setAttribute('normal', new THREE.BufferAttribute(n8, 3, true)); }   // normals as bytes
    const attrs=g.attributes;
    // Keep finish boundaries intact when two furniture parts share a corner.
    let finish=null;
    if(this.shopStarts){
      finish=new Uint8Array(attrs.position.count);
      for(const [start,end,kind] of this.finishRuns||[])finish.fill(kind,start,end);
    }
    const {ids,count}=indexCorners(attrs.position.array,attrs.normal.array,attrs.color.array,finish);
    if(finish)g.setAttribute('shopFinish',new THREE.BufferAttribute(finish.slice(0,count),1));
    g.setIndex(new THREE.BufferAttribute(ids,1));
    for(const name of ['position','normal','color']){
      const attr=attrs[name];
      g.setAttribute(name,new THREE.BufferAttribute(attr.array.slice(0,count*3),3,attr.normalized));
    }
    this.pos = this.col = null;
    const m = new THREE.Mesh(g, material('fine')); m.name = 'fine';
    if(this.shopStarts?.length>1 && this.shopStarts[0]===0){
      // indexCorners preserves the original corner order. Derive the exact
      // bounds from the final indexed mesh, including tilted shelf edges.
      const position=g.attributes.position, index=g.index;
      const point=new THREE.Vector3(), runs=[];
      for(let i=0;i<this.shopStarts.length;i++){
        const start=this.shopStarts[i], end=this.shopStarts[i+1]??index.count;
        if(end<=start)continue;
        const box=new THREE.Box3();
        for(let j=start;j<end;j++)box.expandByPoint(point.fromBufferAttribute(position,index.array[j]));
        runs.push({start,end,box:box.expandByScalar(.03)});
      }
      m.shopRanges={runs,position,index,pv:position.version,iv:index.version};
    }
    m.castShadow = castShadow; m.receiveShadow = receiveShadow; return [m];
  }
}
// A sill and its neighbours can share a single unit box. Four top/bottom
// combinations are possible. Keep rare shapes in the ordinary colour batch,
// so an occasional odd cap doesn't create another draw in every block.
function unitDetailBox(mask) {
  const batch = new Batch();
  batch.box('detail', 0, 0, 0, 1, 0, 1, 1, 1, { top: mask & 1, bottom: mask & 2 });
  const p = batch.part('detail').pos.done(), xyz = [], faces = [];
  for (let i = 0; i < p.length; i += 18) {
    const k = xyz.length / 3;
    xyz.push(...p.subarray(i, i + 9), ...p.subarray(i + 15, i + 18));
    faces.push(k, k+1, k+2, k, k+2, k+3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

function detailBoxes(b, out, shapes, material) {
  if (!b.boxes) return;
  for (let mask = 0; mask < b.boxes.length; mask++) {
    const records = b.boxes[mask];
    if (!records) continue;
    const data = records.a, count = records.n / 9;
    if (count < 32) {
      const opt = { top: mask & 1, bottom: mask & 2 };
      for (let j = 0; j < records.n; j += 9) {
        const rgb = data[j+8];
        b.rgb8 = [rgb >>> 16, (rgb >>> 8) & 255, rgb & 255];
        b.box('fine', data[j], data[j+1], data[j+2], data[j+3], data[j+4],
          data[j+5], data[j+6], data[j+7], opt);
      }
      continue;
    }
    const g = shapes[mask] ??= unitDetailBox(mask);
    const mesh = new THREE.InstancedMesh(g, material, count);
    const matrices = mesh.instanceMatrix.array, colors = new Float32Array(count * 3);
    const runs=count>=128?[]:null;let part;
    // Compute the same bounds used for frustum and wall tests in one pass.
    const bounds = new THREE.Box3(), lo = bounds.min, hi = bounds.max;
    for (let j = 0, k = 0, c = 0; j < records.n; j += 9, k += 16, c += 3) {
      const dx = data[j+3], dz = data[j+4], hx = data[j+5], hz = data[j+7];
      matrices[k] = dx * hx; matrices[k+2] = dz * hx;
      matrices[k+5] = data[j+6];
      matrices[k+8] = -dz * hz; matrices[k+10] = dx * hz;
      matrices[k+12] = data[j]; matrices[k+13] = data[j+1]; matrices[k+14] = data[j+2];
      const rgb = data[j+8];
      colors[c] = (rgb >>> 16) / 255;
      colors[c+1] = ((rgb >>> 8) & 255) / 255;
      colors[c+2] = (rgb & 255) / 255;
      const x = matrices[k+12], y = matrices[k+13], z = matrices[k+14];
      const rx = Math.abs(matrices[k]) + Math.abs(matrices[k+8]), ry = matrices[k+5];
      const rz = Math.abs(matrices[k+2]) + Math.abs(matrices[k+10]);
      if(runs){
        if(!part || j/9-part.start>=64 || (j/9-part.start>=12 &&
           (x<part.min.x-4||x>part.max.x+4||z<part.min.z-4||z>part.max.z+4))){
          part=new THREE.Box3();part.start=j/9;runs.push(part);
        }
        const a=part.min,b=part.max;
        a.x=Math.min(a.x,x-rx);a.y=Math.min(a.y,y-ry);a.z=Math.min(a.z,z-rz);
        b.x=Math.max(b.x,x+rx);b.y=Math.max(b.y,y+ry);b.z=Math.max(b.z,z+rz);
      }
      lo.x = Math.min(lo.x, x-rx); lo.y = Math.min(lo.y, y-ry); lo.z = Math.min(lo.z, z-rz);
      hi.x = Math.max(hi.x, x+rx); hi.y = Math.max(hi.y, y+ry); hi.z = Math.max(hi.z, z+rz);
    }
    mesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
    if(runs){
      for(const box of runs)box.expandByScalar(.01);
      mesh.detailRuns={runs,count,attr:mesh.instanceMatrix,geometry:g};
    }
    mesh.boundingBox = bounds.expandByScalar(.001);
    mesh.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    mesh.receiveShadow = true;
    out.push(mesh);
  }
  b.boxes = null;
}

export class FineBatch {
  constructor(main, { cell = 48, range = 95 } = {}) { this.main = main; this.cell = cell; this.range = range; this.cells = new Map(); this.colours = new Map(); }
  target(key, x, z) {
    const i = Math.floor(x / this.cell), j = Math.floor(z / this.cell), id = i + ',' + j;
    let b = this.cells.get(id);
    if (!b) { b = new ColourBatch(); b.centre = [(i + 0.5) * this.cell, (j + 0.5) * this.cell]; this.cells.set(id, b); }
    let rgb = this.colours.get(key);
    if (!rgb) { const c = new THREE.Color(key.slice(2)); this.colours.set(key, rgb = [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)]); }   // (stored as the linear value in a byte, read back as 0–1)
    b.rgb8 = rgb;
    return b;
  }
  box(key, x, y, z, dx, dz, hx, hy, hz, options) {
    const [s0, s1] = [hx, hy, hz].sort((p, q) => q - p);
    if (!key.startsWith('c|') || !((s1 <= 0.125 && s0 <= 1.5) || s0 <= 0.25)) return this.main.box(key, x, y, z, dx, dz, hx, hy, hz, options);
    const b = this.target(key, x, z);
    if (!(hx > 0 && hy > 0 && hz > 0 && dx*dx+dz*dz > 1e-8))
      return b.box('fine', x, y, z, dx, dz, hx, hy, hz, options);
    const mask = (options?.top === false ? 0 : 1) | (options?.bottom ? 2 : 0);
    const a = (b.boxes ??= [])[mask] ??= new Grow(Float64Array, 288);
    a.room(9);
    const v = a.a, i = a.n, rgb = b.rgb8;
    v[i]=x; v[i+1]=y; v[i+2]=z; v[i+3]=dx; v[i+4]=dz;
    v[i+5]=hx; v[i+6]=hy; v[i+7]=hz;
    v[i+8]=(rgb[0]<<16) | (rgb[1]<<8) | rgb[2];
    a.n += 9;
  }
  prism(key, x, y0, y1, z, radius, sides, topRadius) {
    if (!key.startsWith('c|') || radius > 0.3 || y1 - y0 > 1.4) return this.main.prism(key, x, y0, y1, z, radius, sides, topRadius);
    this.target(key, x, z).prism('fine', x, y0, y1, z, radius, sides, topRadius);
  }
  meshes() {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide, vertexColors: true }), out = [];
    const solid = material.clone(), shapes = [];
    solid.vertexColors = false;
    for (const b of this.cells.values()) {
      const start = out.length;
      detailBoxes(b, out, shapes, solid);
      out.push(...b.meshes(() => material));
      for (let i = start; i < out.length; i++) {
        const m = out[i];
        m.name = 'Fine detail'; m.castShadow = false;
        m.userData.cull = { x: b.centre[0], z: b.centre[1], range: this.range + this.cell * .71 };
      }
    }
    return out;
  }
}
// Flat pictures set on walls (the room seen through a window, the pane of glass in front of it), gathered by 48 m area so that each area can be
// hidden when it is far away. uv is [u0, v0, u1, v1] into the picture; normal is the way the wall faces.
export class CellQuads {
  constructor({ cell = 48, range = 120 } = {}) { this.cell = cell; this.range = range; this.cells = new Map(); }
  quad(a, b, c, d, uv, normal) {                       // a,b = bottom left, bottom right; c,d = top right, top left
    const i = Math.floor(a[0] / this.cell), j = Math.floor(a[2] / this.cell), id = i + ',' + j;
    let t = this.cells.get(id); if (!t) this.cells.set(id, t = { pos: [], nor: [], uv: [], rect: [], tan: [], size: [], centre: [(i + 0.5) * this.cell, (j + 0.5) * this.cell] });
    const [u0, v0, u1, v1] = uv, w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) || 1;   // for the depth of the room behind (see addRoomDepth)
    for (let k = 0; k < 6; k++) { t.rect.push(u0, v0, u1, v1); t.tan.push((b[0] - a[0]) / w, (b[1] - a[1]) / w, (b[2] - a[2]) / w); t.size.push(w, h); }
    for (const [p, u, v] of [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]]) { t.pos.push(p[0], p[1], p[2]); t.nor.push(normal[0], normal[1], normal[2]); t.uv.push(u, v); }
  }
  meshes(material, name) {
    const out = [];
    for (const t of this.cells.values()) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t.uv, 2));
      g.setAttribute('roomRect', new THREE.Float32BufferAttribute(t.rect, 4)); g.setAttribute('roomTan', new THREE.Float32BufferAttribute(t.tan, 3)); g.setAttribute('roomSize', new THREE.Float32BufferAttribute(t.size, 2));
      const m = new THREE.Mesh(g, material); m.name = name; m.castShadow = false; m.receiveShadow = true; m.userData.cull = { x: t.centre[0], z: t.centre[1], range: this.range + this.cell * 0.71 }; out.push(m);
    }
    return out;
  }
}

// Splits instanced things into areas, so that each area can be hidden when it is far away (items: [{ x, z, ... }])
export function instancedByArea(geometry, material, items, name, range, cell = 48) {
  const cells = new Map();
  for (const item of items) { const id = Math.floor(item.x / cell) + ',' + Math.floor(item.z / cell); (cells.get(id) || cells.set(id, []).get(id)).push(item); }
  return [...cells.entries()].map(([id, list]) => { const [i, j] = id.split(',').map(Number), mesh = instanced(geometry, material, list, name);
    // Each group has its own sphere. Three tests it separately for the
    // main camera, the sun and mirrors; allow for wind-driven foliage.
    mesh.staticBlock=true;
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=1.2;
    mesh.frustumCulled=true;
    if(range!=null) mesh.userData.cull = { x: (i + 0.5) * cell, z: (j + 0.5) * cell, range: range + cell * 0.71 }; return mesh; });
}

// Merges coloured parts into one geometry (for instanced things such as trees and cars).
//  color: a single colour  /  gradient: [bottom colour, top colour] (blends smoothly up the part)
//  smooth: true keeps the original smooth normals; false uses per-face normals (a faceted look).
export function mergeColored(parts) {
  const pos = [], normal = [], color = [], uv = [];
  for (const { geometry, color: hex, gradient, matrix, smooth = false } of parts) {
    let g = geometry;
    if (smooth) { if (matrix) g = g.clone().applyMatrix4(matrix); g = g.index ? g.toNonIndexed() : g; }
    else { g = g.index ? g.toNonIndexed() : g.clone(); if (matrix) g.applyMatrix4(matrix); g.computeVertexNormals(); }
    const p = g.getAttribute('position'), nrm = g.getAttribute('normal'), t = g.getAttribute('uv');
    const c0 = new THREE.Color(gradient ? gradient[0] : hex), c1 = new THREE.Color(gradient ? gradient[1] : hex), c = new THREE.Color();
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
    for (let i = 0; i < p.count; i++) {
      c.copy(c0).lerp(c1, y1 > y0 ? (p.getY(i) - y0) / (y1 - y0) : 0);
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i)); color.push(c.r, c.g, c.b);
      uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

// Makes an instanced mesh from a list of positions, headings and sizes.
export function instanced(geometry, material, items, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const tiltQ = new THREE.Quaternion(), tiltV = new THREE.Vector3();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  items.forEach((item, i) => {
    q.setFromAxisAngle(up, item.rot || 0);
    if (item.up) q.premultiply(tiltQ.setFromUnitVectors(up, tiltV.set(item.up[0], item.up[1], item.up[2])));   // lean with the ground (cars on a slope)
    const scale = item.scale ?? 1;
    s.set(item.sx ?? scale, item.sy ?? scale, item.sz ?? scale); p.set(item.x, item.y, item.z);
    mesh.setMatrixAt(i, m.compose(p, q, s));
    if (item.color) mesh.setColorAt(i, c.set(item.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

// Soft dark patches on the ground under things (a tree trunk, a pole, a car, a vending machine). Without them objects look placed on top of the picture
// of the ground rather than standing on it. items: [{ x, y, z, rx, rz (half sizes in metres), rot, up, strength }]
let contactMap = null, rootMap = null;
// The directional shadow already includes the crown. Only the trunk and
// low foliage occlude the sky near the roots. Keep the strong core narrow.
function rootContactMap(){
  if(rootMap)return rootMap;
  // Contact concentrates between the buttress roots. Feather the outer
  // penumbra, so this map works on pavement as well as bare ground.
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),im=ctx.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const u=(x-63.5)/64,v=(y-63.5)/64,r=Math.hypot(u,v),t=Math.atan2(v,u);
    const lobe=.5+.5*Math.cos(5*t+.65*Math.sin(3*t)+2*r);
    const d=r/(.91+.23*lobe+.05*Math.sin(9*t));
    const core=.66*Math.exp(-14*d*d), soft=.38*Math.exp(-3.7*r*r);
    const fade=Math.min(1,Math.max(0,(1-r)*4));
    im.data[(y*128+x)*4+3]=255*Math.min(.98,core+soft)*fade*fade*(3-2*fade);
  }
  ctx.putImageData(im,0,0);
  return rootMap=new THREE.CanvasTexture(c);
}
export function contactShadows(items, name = 'Contact shadows', planting = false) {
  if (!contactMap) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,0.9)'); g.addColorStop(0.75, 'rgba(0,0,0,0.5)'); g.addColorStop(0.92, 'rgba(0,0,0,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); contactMap = new THREE.CanvasTexture(c); }
  const geometry = new THREE.PlaneGeometry(2, 2); geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ map: planting ? rootContactMap() : contactMap, color: '#16130f', transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
  const mesh = instanced(geometry, material, items.map(q => ({ x: q.x, y: q.y + 0.035, z: q.z, rot: q.rot || 0, up: q.up, sx: q.rx, sy: 1, sz: q.rz ?? q.rx })), name);
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.renderOrder = 2;
  return mesh;
}

// Depth behind a window. The room is one flat picture, but it is drawn as the far wall of a box some metres deep behind the glass: looking in at
// an angle, the far wall slides sideways as it would in a real room, and the side walls, floor and ceiling come into view. No extra geometry: the
// fragment shader follows the line of sight into the box. (Needs the roomRect / roomTan / roomSize attributes that CellQuads lays down.)
export function addRoomDepth(material, { depth = 2.6, shop = false, reveals = false } = {}) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uRoomDepth = { value: depth }; shader.uniforms.uShop = { value: shop ? 1 : 0 };
    shader.vertexShader = 'attribute vec4 roomRect;\nattribute vec3 roomTan;\nattribute vec2 roomSize;\nvarying vec4 vRoomRect;\nvarying vec3 vRoomTan;\nvarying vec2 vRoomSize;\nvarying vec3 vRoomW;\nvarying vec3 vRoomN;\n'
      + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vRoomRect = roomRect; vRoomTan = roomTan; vRoomSize = roomSize; vRoomW = (modelMatrix * vec4(transformed, 1.0)).xyz; vRoomN = normal;');
    shader.fragmentShader = 'uniform float uRoomDepth;\nuniform float uShop;\nvec3 roomCol; float roomProc;\nfloat rh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nvarying vec4 vRoomRect;\nvarying vec3 vRoomTan;\nvarying vec2 vRoomSize;\nvarying vec3 vRoomW;\nvarying vec3 vRoomN;\nvec2 roomUv; float roomShade;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      roomUv = vMapUv; roomShade = 1.0; roomProc = 0.0; roomCol = vec3(1.0);
      float roomPixel=length(fwidth(vRoomW)); float roomFar = smoothstep(0.05, 0.13, roomPixel);   // metres of wall to a pixel: from far off a room is a few pixels, and its depth only shimmers there, so the window goes back to its flat picture
      #ifdef USE_MAP
      { vec3 rd = normalize(vRoomW - cameraPosition); float dz = -dot(rd, normalize(vRoomN));
        if (dz > 0.03 && roomFar < 0.999) { float dx = dot(rd, normalize(vRoomTan)), dy = rd.y; vec2 span = vRoomRect.zw - vRoomRect.xy, wh = max(vRoomSize, vec2(0.05)); vec2 p = clamp((vMapUv - vRoomRect.xy) / span, 0.0, 1.0) * wh;
          float D = min(uRoomDepth, max(1.0, wh.x * 0.9)), tb = D / dz, tx = dx > 0.0001 ? (wh.x - p.x) / dx : (dx < -0.0001 ? -p.x / dx : 1e9), ty = dy > 0.0001 ? (wh.y - p.y) / dy : (dy < -0.0001 ? -p.y / dy : 1e9), t = min(tb, min(tx, ty));
          vec3 hit = vec3(p, 0.0) + vec3(dx, dy, dz) * t; roomUv = vRoomRect.xy + clamp(hit.xy / wh, 0.0, 1.0) * span;
          if (t < tb - 0.0005) { roomProc = 1.0; float far = 0.78 + 0.22 * (1.0 - hit.z / D);
            // What the sides of the room are made of. A shop: a tiled floor, a white ceiling with strips of light, and shelves of goods down both
            // walls. A room in a house or an office: floorboards or carpet, a pale ceiling, plain papered walls with a skirting board.
            if (ty < tx && dy < 0.0) { roomShade = 0.62 * far;                                                                    // floor
              if (uShop > 0.5) { vec2 g = floor(hit.xz / 0.45); roomCol = mix(vec3(0.52, 0.50, 0.46), vec3(0.40, 0.39, 0.37), mod(g.x + g.y, 2.0)); vec2 f = fract(hit.xz / 0.45); if (f.x < 0.03 || f.y < 0.03) roomCol *= 0.7; }
              else { float b = floor(hit.x / 0.11); roomCol = vec3(0.36, 0.24, 0.14) * (0.82 + 0.3 * rh(vec2(b, floor(hit.z / 0.9 + rh(vec2(b, 1.0)))))); if (fract(hit.x / 0.11) < 0.06) roomCol *= 0.72; } }
            else if (ty < tx) { roomShade = 0.9 * far; roomCol = vec3(0.74, 0.73, 0.70);                                           // ceiling
              if (uShop > 0.5 && abs(fract(hit.z / 1.3) - 0.5) < 0.07 && fract(hit.x / 1.5) > 0.12) { roomCol = vec3(1.0, 0.98, 0.92); roomShade = 1.35; } }
            else { roomShade = 0.74 * far;                                                                                         // a side wall
              // (a shop's side walls carry on that shop's own back wall: its shelves, goods and colours, seen at a slant. They used to be the same
              // shelves of pastel boxes in every shop, and along a shopping street, where one mostly sees side walls, all the shops looked alike.)
              if (uShop > 0.5) { vec2 sideUv = vRoomRect.xy + vec2(dx > 0.0 ? 1.0 - clamp(hit.z / D, 0.0, 1.0) * 0.5 : clamp(hit.z / D, 0.0, 1.0) * 0.5, clamp(hit.y / wh.y, 0.0, 1.0)) * span; roomCol = texture2D(map, sideUv).rgb * 0.92; }
              else { roomCol = texture2D(map, roomUv).rgb * 0.9 + 0.05; if (hit.y < 0.09) roomCol = vec3(0.30, 0.22, 0.15); } } }
          ${reveals && !shop ? windowLayers : ''}
        }
        ${reveals ? `
        // Occlusion close to the jamb, head and sill, measured in metres.
        vec2 sizeM=max(vRoomSize,vec2(.05));
        vec2 local=clamp((vMapUv-vRoomRect.xy)/(vRoomRect.zw-vRoomRect.xy),0.,1.);
        vec2 edgeM=min(local,1.-local)*sizeM;
        float jamb=1.-smoothstep(.0,.095,edgeM.x);
        float head=1.-smoothstep(.0,.19,(1.-local.y)*sizeM.y);
        float sill=1.-smoothstep(.0,.058,local.y*sizeM.y);
        roomShade*=(1.-.27*jamb)*(1.-.41*head)*(1.-.16*sill);
        ` : ''}
        vec4 roomTexel = texture2D(map, roomUv); if (roomProc > 0.5) roomTexel.rgb = roomCol; roomTexel.rgb *= roomShade; vec4 roomFlat = texture2D(map, vMapUv); roomFlat.rgb *= 0.85; diffuseColor *= mix(roomTexel, roomFlat, roomFar); }
      #endif`).replace('#include <emissivemap_fragment>', '#ifdef USE_EMISSIVEMAP\n  totalEmissiveRadiance *= mix((roomProc > 0.5 ? roomCol : texture2D(emissiveMap, roomUv).rgb) * roomShade, texture2D(emissiveMap, vMapUv).rgb * 0.85, roomFar);\n#endif');
    if(reveals){
      // Derive one stable seed per opening from the lower left of its
      // actual quad, not from the repeated atlas index. The interior,
      // glass border and sash keep independent responses.
      shader.vertexShader='varying vec2 unitLight;\n'+shader.vertexShader.replace(
        '#include <project_vertex>', `
          vec2 aperture=(uv-roomRect.xy)/(roomRect.zw-roomRect.xy);
          vec3 anchor=position-roomTan*aperture.x*roomSize.x-vec3(0.,aperture.y*roomSize.y,0.);
          vec3 stable=floor(anchor*4.+.5);
          unitLight=fract(vec2(dot(stable,vec3(.127,.343,.271)),dot(stable,vec3(.307,.073,.431))));
          #include <project_vertex>`);
      shader.fragmentShader='varying vec2 unitLight;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>', `
          float variation=mix(.61,1.,unitLight.x);
          vec3 temperature=mix(vec3(1.12,.84,.57),vec3(.85,.972,1.12),unitLight.y);
          float heightM=clamp((vMapUv.y-vRoomRect.y)/(vRoomRect.w-vRoomRect.y),0.,1.);
          float ceiling=.74+.26*smoothstep(.04,.73,heightM);
          float limit=mix(.14,.63,uShop);
          outgoingLight*=mix(temperature*variation*ceiling,vec3(1.),limit);
          #include <opaque_fragment>`);
    }
  };
  material.customProgramCacheKey = () => 'room-depth-6' + (shop ? '-shop' : '') + (reveals ? '-reveal' : '');
  return material;
}

// Run after the partition. Facade visibility still reads the original
// six vertices of a wall opening, so it has a separate geometry path.
function indexBuildingFaces(g) {
  const {position, normal, uv, color} = g.attributes;
  if (!normal || !uv || position.count < 1024 ||
      Object.keys(g.attributes).length !== (color ? 4 : 3)) return;
  const data = packFaceVertices(position.array, normal.array, uv.array, color?.array);
  if (!data) return;
  g.setIndex(new THREE.BufferAttribute(data.index,1));
  g.setAttribute('position',new THREE.BufferAttribute(data.pos,3));
  g.setAttribute('normal',new THREE.BufferAttribute(data.normal,3));
  g.setAttribute('uv',new THREE.BufferAttribute(data.tex,2,data.unitUV));
  if (data.color) g.setAttribute('color',new THREE.BufferAttribute(data.color,3));
}

// Partition only the large, static, non-indexed meshes produced by Batch.
// Triangle centres choose a bin, but bounds use all actual vertices, so even
// long beams crossing a bin boundary cannot disappear at a frustum edge.
export function cityBlocks(mesh) {
  const g=mesh.geometry, p=g.attributes.position;
  if(g.index || g.groups.length || mesh.material.transparent ||
     !(mesh.name==='c|colours'||mesh.name.startsWith('w|')))return [mesh];
  if(p.count<(mesh.name.startsWith('w|')?54000:150000)){
    indexBuildingFaces(g);
    return [mesh];
  }
  const cell=p.count>900000?46:106;
  const bins=new Map(), counts=[], ids=new Uint32Array(p.count/3);
  for(let i=0,j=0;i<p.count;i+=3,j++){
    const x=Math.floor((p.getX(i)+p.getX(i+1)+p.getX(i+2))/(3*cell));
    const z=Math.floor((p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/(3*cell));
    const key=x*65536+z;
    let id=bins.get(key);
    if(id===undefined){id=counts.length;bins.set(key,id);counts.push(0);}
    ids[j]=id;
    counts[id]++;
  }
  if(counts.length<2){indexBuildingFaces(g);return [mesh];}
  const blocks=counts.map(()=>new THREE.BufferGeometry());
  // Copy one attribute at a time to limit peak allocation in large cities.
  for(const name of Object.keys(g.attributes)){
    const a=g.attributes[name], stride=a.itemSize*3, offsets=new Uint32Array(counts.length);
    const buffers=counts.map(n=>new a.array.constructor(n*stride));
    for(let i=0,src=0;i<ids.length;i++){
      const id=ids[i],dest=buffers[id];
      let pos=offsets[id];
      for(let k=0;k<stride;k++)dest[pos++]=a.array[src++];
      offsets[id]=pos;
    }
    blocks.forEach((b,i)=>b.setAttribute(name,new THREE.BufferAttribute(buffers[i],a.itemSize,a.normalized)));
    g.deleteAttribute(name);
  }
  g.dispose();
  return blocks.map(block=>{
    indexBuildingFaces(block);
    const m=new THREE.Mesh(block,mesh.material);
    m.name=mesh.name;m.castShadow=mesh.castShadow;m.receiveShadow=mesh.receiveShadow;
    return m;
  });
}
