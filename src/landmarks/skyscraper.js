import {entryPaving} from './entry-paving.js';
import { frontage, stationFront } from './station-front.js';
// kind 'skyscraper': a named tower, built on the outline the map draws for it and to the height the map (or the entry) gives, with the same walls as
// the town's other towers (the same pictures of windows, rooms that light up at night, the same weathering), so that it sits among them — and with
// the shape that makes it that tower and no other: how it narrows or steps as it rises, how it ends at the top.
//
//   height    metres (default: the map's)                 wall, finish   wall colour, and 'glass' | 'mirror' | 'bands' | 'fins' | 'stone' | 'granite'
//   floor     storey height (4.2)                          bay           width of a bay of windows (3.2)
//   profile   [[fraction of the height, scale of the outline], ...]: 1 = the map's outline; two entries at one height make a setback
//   slice     { toward: [east, north], drop }: the top is cut on a slope, `drop` metres lower on that side
//   bands     [fractions]: floors of louvres (plant rooms) that show as dark bands
//   ribs      true: a pale rib up every corner of the outline
//   profile entries may carry a third number: degrees by which the outline is turned from that height up (a top set diagonally on its shaft)
//   piers     true | n: a pier of pale stone standing out of the wall every n bays, with a ledge at the head of each stretch (relief, and shadow)
//   join      { toward: [east, north], top, width }: a block joining this tower to its twin, up to `top` of the height
//   pick      'nearest': take the map's building nearest the place given, not the tallest        podium   metres: the other outlines there are built that high
//   crown     'helipad' | 'plant' | 'none'                 masts   number of masts on the roof (with their height: mast)
import * as THREE from 'three';
import { registerBuilder, placeOf } from '../landmarks.js';
import { drum } from '../landmark-builders.js';

const C = hex => 'c|' + hex;
const mix = (hex, t) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - Math.abs(t)) + (t > 0 ? 255 : 0) * Math.abs(t)))).toString(16).padStart(2, '0')).join('');

registerBuilder('skyscraper', (m, tools) => {
  const { batch, surface, site, replace } = tools, at = placeOf(tools.scene, m.lat, m.lon);
  // which of the map's buildings is the tower: the tallest one near the place given, or (pick: 'nearest') the one nearest it, when the map draws
  // a taller outline close by that is not the tower (a whole block drawn at the tower's height)
  if (m.frontage && !site.near.length) return false;
  const q = m.pick === 'nearest' && at && site.near.length ? site.near.reduce((a, b) => (Math.hypot(b.x - at[0], b.z - at[1]) < Math.hypot(a.x - at[0], a.z - at[1]) ? b : a)) : site.anchor; if (!q) throw new Error('no tower in the map here');
  const edges=m.frontage && frontage(q,m.frontage,tools.scene.size/2);
  if (m.frontage && !edges.length) return false;
  replace(q);
  // the other outlines there are the low buildings round its foot: built to `podium` metres, in the tower's glass
  if (m.podium) for (const o of site.near) { if (o === q) continue; replace(o); let r = o.b.rings[0].slice(); if (r.length > 3 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.01) r.pop(); if (r.length < 3) continue;
    const g = Math.min(...r.map(([x, z]) => surface.heightAt(x, z))), top = g + m.podium, k = `f|tower|${m.wall || '#93a2ad'}|upper|glass`;
    for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.3) continue; batch.quad(k, [a[0], top, a[1]], [b[0], top, b[1]], [b[0], g, b[1]], [a[0], g, a[1]], [0, 0, Math.max(1, Math.round(len / 3.2)), Math.max(1, Math.round(m.podium / 4.2))]); batch.box(C('#8a9094'), (a[0] + b[0]) / 2, top + 0.3, (a[1] + b[1]) / 2, (b[0] - a[0]) / len, (b[1] - a[1]) / len, len / 2, 0.35, 0.2); surface.solids.segment(a[0], a[1], b[0], b[1], 0.4, m.podium); }
    for (const [i, j, k2] of THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(p[0], p[1])), [])) batch.tri(C('#7f8689'), [r[i][0], top, r[i][1]], [r[j][0], top, r[j][1]], [r[k2][0], top, r[k2][1]]); }
  // A stepped tower may be mapped as several concentric extrusions.
  // Keep its widest footprint for the profile and the tallest part for H.
  const tiers = m.profile && !m.podium && !m.shift && !m.pick ? site.near.filter(o =>
    o !== q && Math.hypot(o.x-q.x,o.z-q.z)<1.5 && !o.b.minHeight &&
    o.b.height > q.b.height*.6 && o.b.height < q.b.height &&
    o.o.short >= q.o.short && o.o.long <= q.o.long*1.5) : [];
  const base = tiers.reduce((a,b)=>a.o.short>b.o.short?a:b,q);
  tiers.forEach(replace);
  let ring = base.b.rings[0].slice(); if (ring.length > 3 && Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) < 0.01) ring.pop();
  const cx = q.x + (m.shift?.[0] || 0), cz = q.z - (m.shift?.[1] || 0), y0 = Math.min(...ring.map(([x, z]) => surface.heightAt(x, z))), H = m.height || q.b.height, R = Math.max(...ring.map(([x, z]) => Math.hypot(x - q.x, z - q.z)));
  const wall = m.wall || '#93a2ad', finish = m.finish || 'glass', floor = m.floor || 4.2, bay = m.bay || 3.2, key = part => finish === 'mirror' && part === 'upper' ? `mg|${wall}` : `f|tower|${wall}|${part}|${finish === 'mirror' ? 'glass' : finish}`, trim = C(mix(wall, -0.35)), pale = C(mix(wall, 0.45));
  const profile = m.profile || [[0, 1], [1, 1]], sd = m.slice ? (() => { const [e, n] = m.slice.toward, l = Math.hypot(e, n) || 1; return [e / l, -n / l]; })() : null;
  // a corner of the outline at a fraction f of the height and scale s; the sliced top lowers the corners on one side
  const corner = (i, f, s, rot = 0) => { const [x, z] = ring[i], c = Math.cos(rot * Math.PI / 180), sn = Math.sin(rot * Math.PI / 180), ox = (x - q.x) * s, oz = (z - q.z) * s, px = cx + ox * c - oz * sn, pz = cz + ox * sn + oz * c; let y = y0 + H * f;
    if (sd && f > 0.999) y -= m.slice.drop * Math.max(0, Math.min(1, (((px - cx) * sd[0] + (pz - cz) * sd[1]) / (R * s) + 1) / 2)); return [px, y, pz]; };
  const n = ring.length;
  const fin = C(m.finColour || mix(wall, 0.3));
  for (let k = 0; k + 1 < profile.length; k++) { const [f0, s0, r0 = 0] = profile[k], [f1, s1, r1 = 0] = profile[k + 1];
    if (f1 - f0 < 1e-6) { const mid0 = [cx, y0 + H * f0, cz]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; batch.tri('r|flat|#7d8388', mid0, corner(j, f0, s0, r0), corner(i, f0, s0, r0)); batch.tri('r|flat|#7d8388', mid0, corner(i, f0, s0, r0), corner(j, f0, s0, r0));               // a setback: the ledge, and a parapet round it
        const a = corner(i, f0, s0, r0), b = corner(j, f0, s0, r0), len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; batch.box(trim, (a[0] + b[0]) / 2, a[1] + 0.55, (a[2] + b[2]) / 2, (b[0] - a[0]) / len, (b[2] - a[2]) / len, len / 2, 0.55, 0.15); }
      continue; }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, A0 = corner(i, f0, s0, r0), B0 = corner(j, f0, s0, r0), A1 = corner(i, f1, s1, r0), B1 = corner(j, f1, s1, r0), len = Math.hypot(B0[0] - A0[0], B0[2] - A0[2]); if (len < 0.3) continue;
      const nb = Math.max(1, Math.round(len / bay)), lobby = k === 0 ? Math.min(7, H * (f1 - f0) * 0.5) : 0, t = lobby / (H * (f1 - f0)), lerp = (P, Q) => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t, P[2] + (Q[2] - P[2]) * t];
      const Am = lobby ? lerp(A0, A1) : A0, Bm = lobby ? lerp(B0, B1) : B0, nf = Math.max(1, Math.round(((A1[1] + B1[1]) / 2 - Am[1]) / floor)), hi = 0.9 + 0.08 * f1, lo = 0.9 + 0.08 * f0 - 0.06;
      if (lobby) batch.quad(key('ground'), Am, Bm, B0, A0, [0, 0, Math.max(1, Math.round(len / (bay * 2))), 1], [0.9, 0.9, 0.78, 0.78]);                                                      // the tall lobby floor
      batch.quad(key('upper'), A1, B1, Bm, Am, [0, 0, nb, nf], [hi, hi, lo, lo]);
      if(tools.detailed && lobby>2.5 && len>3){
        const dx=(B0[0]-A0[0])/len,dz=(B0[2]-A0[2])/len;
        const sign=(-dz*(A0[0]-cx)+dx*(A0[2]-cz))>0?1:-1;
        const nx=-dz*sign,nz=dx*sign;
        for(let j=1;j<nb;j++){
          const t=j/nb;
          batch.box(trim,A0[0]+dx*len*t+nx*.052,A0[1]+lobby/2,A0[2]+dz*len*t+nz*.052,dx,dz,.04,lobby/2,.065);
        }
        batch.box(trim,(A0[0]+B0[0])/2+nx*.065,A0[1]+lobby*.68,(A0[2]+B0[2])/2+nz*.065,dx,dz,len/2,.052,.08);
      }
      // relief: a pier standing out of the wall between the bays, from the lobby to the top of this stretch, and a ledge at its head
      if (m.piers) { const dx = (B0[0] - A0[0]) / len, dz = (B0[2] - A0[2]) / len, ox = (A0[0] + B0[0]) / 2 - cx, oz = (A0[2] + B0[2]) / 2 - cz, sg = (-dz * ox + dx * oz) > 0 ? 1 : -1, nx = -dz * sg, nz = dx * sg, every = m.piers === true ? 2 : m.piers;
        for (let b = 0; b <= nb; b += every) { const t2 = b / nb, bx = Am[0] + (Bm[0] - Am[0]) * t2, bz = Am[2] + (Bm[2] - Am[2]) * t2, tx = A1[0] + (B1[0] - A1[0]) * t2, tz = A1[2] + (B1[2] - A1[2]) * t2, yb = Am[1], yt = Math.min(A1[1], B1[1]);
          batch.box(fin, (bx + tx) / 2 + nx * 0.18, (yb + yt) / 2, (bz + tz) / 2 + nz * 0.18, dx, dz, 0.28, (yt - yb) / 2, 0.2); }
        batch.box(fin, (A1[0] + B1[0]) / 2 + nx * 0.22, Math.min(A1[1], B1[1]) - 0.35, (A1[2] + B1[2]) / 2 + nz * 0.22, dx, dz, len / 2 + 0.2, 0.35, 0.26); } }
  }
  // the block that joins this tower to its twin (both rise out of one slab): from this tower's middle towards [east, north], up to a fraction of the height
  if (m.join) { const [je, jn] = m.join.toward, L = Math.hypot(je, jn), dx = je / L, dz = -jn / L, w = (m.join.width || base.o.short * 0.82) / 2, top2 = H * (m.join.top ?? 0.62), P = (a, v, h) => [cx + dx * a - dz * v, y0 + h, cz + dz * a + dx * v];
    for (const sg of [-1, 1]) { const A = P(0, sg * w, 0), B = P(L, sg * w, 0), A1 = P(0, sg * w, top2), B1 = P(L, sg * w, top2), nb = Math.max(1, Math.round(L / bay)), nf = Math.max(1, Math.round((top2 - 7) / floor)), lo = t => [t[0], y0 + 7, t[2]];
      batch.quad(key('ground'), sg > 0 ? lo(B) : lo(A), sg > 0 ? lo(A) : lo(B), sg > 0 ? A : B, sg > 0 ? B : A, [0, 0, Math.max(1, Math.round(L / (bay * 2))), 1], [0.9, 0.9, 0.78, 0.78]);
      batch.quad(key('upper'), sg > 0 ? B1 : A1, sg > 0 ? A1 : B1, sg > 0 ? lo(A) : lo(B), sg > 0 ? lo(B) : lo(A), [0, 0, nb, nf], [0.95, 0.95, 0.86, 0.86]);
      if (m.piers) for (let b = 0; b <= nb; b += 2) batch.box(fin, ...P(L * b / nb, sg * (w + 0.18), (top2 + 7) / 2), dx, dz, 0.28, (top2 - 7) / 2, 0.2); }
    batch.quad('r|flat|#7d8388', P(0, -w, top2), P(L, -w, top2), P(L, w, top2), P(0, w, top2)); batch.quad('r|flat|#7d8388', P(L, -w, top2), P(0, -w, top2), P(0, w, top2), P(L, w, top2));
    surface.solids.segment(...P(0, 0, 0).filter((_, i) => i !== 1), ...P(L, 0, 0).filter((_, i) => i !== 1), w); }
  // dark bands of louvres where the plant floors are
  const scaleAt = f => { for (let k = 0; k + 1 < profile.length; k++) { const [f0, s0] = profile[k], [f1, s1] = profile[k + 1]; if (f >= f0 && f <= f1 && f1 > f0) return s0 + (s1 - s0) * (f - f0) / (f1 - f0); } return profile.at(-1)[1]; };
  for (const f of m.bands || []) { const s = scaleAt(f) * 1.004, f2 = f + floor * 1.2 / H; for (let i = 0; i < n; i++) { const j = (i + 1) % n, len = Math.hypot(ring[j][0] - ring[i][0], ring[j][1] - ring[i][1]) * s;
      batch.quad(`f|tower|${mix(wall, -0.45)}|blank|${finish}`, corner(i, f2, s), corner(j, f2, s), corner(j, f, s), corner(i, f, s), [0, 0, Math.max(1, Math.round(len / bay)), 1], [0.7, 0.7, 0.62, 0.62]); } }
  // a pale rib up each corner
  if (m.ribs) for (let k = 0; k + 1 < profile.length; k++) { const [f0, s0] = profile[k], [f1, s1] = profile[k + 1]; if (f1 - f0 < 1e-6) continue;
    for (let i = 0; i < n; i += Math.max(1, Math.round(n / (m.ribs === true ? n : m.ribs)))) { const a = corner(i, f0, s0 * 1.006, profile[k][2] || 0), b = corner(i, f1, s1 * 1.006, profile[k][2] || 0), w = 0.55, dx = a[0] - cx, dz = a[2] - cz, l = Math.hypot(dx, dz) || 1, tx = -dz / l * w, tz = dx / l * w;
      batch.quad(pale, [b[0] - tx, b[1], b[2] - tz], [b[0] + tx, b[1], b[2] + tz], [a[0] + tx, a[1], a[2] + tz], [a[0] - tx, a[1], a[2] - tz]); } }
  if (edges) {
    stationFront(batch,edges,y0,H,m.frontage);
    if(tools.detailed)for(const edge of edges)entryPaving(surface,edge,4.2);
  }
  // the roof, its parapet, and what stands on it
  const sT = profile.at(-1)[1], top = ring.map((_, i) => corner(i, 1, sT, profile.at(-2)[2] || 0)), cy = top.reduce((t, p) => t + p[1], 0) / n, mid = [cx, cy, cz];
  for (let i = 0; i < n; i++) { const a = top[i], b = top[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; batch.tri('r|flat|#7d8388', mid, a, b); batch.tri('r|flat|#7d8388', mid, b, a);
    const up = p => [p[0], p[1] + 1.4, p[2]]; batch.quad(trim, up(a), up(b), b, a); batch.quad(trim, up(b), up(a), a, b); }
  const Rt = R * sT, topY = Math.min(...top.map(p => p[1]));
  if ((m.crown || 'plant') === 'helipad') { drum(batch, C('#666d72'), cx, cz, topY, topY + 3.2, Rt * 0.42, Rt * 0.42, 28); drum(batch, C('#2f6b4f'), cx, cz, topY + 3.2, topY + 3.3, Rt * 0.4, Rt * 0.4, 28); drum(batch, C('#e9e6dc'), cx, cz, topY + 3.3, topY + 3.34, Rt * 0.3, Rt * 0.3, 28); drum(batch, C('#2f6b4f'), cx, cz, topY + 3.34, topY + 3.38, Rt * 0.27, Rt * 0.27, 28);
    batch.box(C('#e9e6dc'), cx - Rt * 0.07, topY + 3.42, cz, 1, 0, Rt * 0.015, 0.02, Rt * 0.11); batch.box(C('#e9e6dc'), cx + Rt * 0.07, topY + 3.42, cz, 1, 0, Rt * 0.015, 0.02, Rt * 0.11); batch.box(C('#e9e6dc'), cx, topY + 3.42, cz, 1, 0, Rt * 0.07, 0.02, Rt * 0.015); }
  else if ((m.crown || 'plant') === 'plant' && !sd) { batch.box(`f|tower|${mix(wall, -0.3)}|blank|${finish}`, cx, topY + 2.6, cz, q.o.ux, q.o.uz, Rt * 0.42, 2.6, Rt * 0.3); batch.box(C('#8a9094'), cx + q.o.ux * Rt * 0.1, topY + 5.9, cz + q.o.uz * Rt * 0.1, q.o.ux, q.o.uz, Rt * 0.2, 0.7, Rt * 0.16); }
  for (let k = 0; k < (m.masts || 0); k++) { const t = k / Math.max(1, m.masts) * Math.PI * 2, mx = cx + Math.cos(t) * Rt * (m.masts > 1 ? 0.25 : 0), mz = cz + Math.sin(t) * Rt * (m.masts > 1 ? 0.25 : 0), mh = m.mast || 24;
    drum(batch, C('#c9ccce'), mx, mz, topY, topY + mh * 0.6, 0.5, 0.32, 8); drum(batch, C('#d8463a'), mx, mz, topY + mh * 0.6, topY + mh * 0.8, 0.32, 0.22, 8); drum(batch, C('#e9e9e6'), mx, mz, topY + mh * 0.8, topY + mh, 0.22, 0.08, 8); }
  for (let i = 0; i < n; i += Math.max(1, Math.round(n / 4))) batch.box(C('#e23a2e'), top[i][0], top[i][1] + 1.65, top[i][2], 1, 0, 0.22, 0.22, 0.22);                                           // aircraft warning lights
});
