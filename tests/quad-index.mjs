import assert from 'node:assert/strict';
import { indexCorners, packFaceVertices } from '../src/style/quad-index.js';
for(const mismatch of [-1,0,1,2]){
  const attrs=[new Float32Array([0,0,0,1,0,0,1,1,0,0,0,0,1,1,0,0,1,0]),new Int8Array(18),new Uint8Array(18)];
  if(mismatch>=0)attrs[mismatch][9]=1;
  const original=attrs.map(a=>a.slice());
  const {ids,count}=indexCorners(...attrs);
  assert.equal(count,mismatch<0?4:5);
  for(let a=0;a<3;a++)for(let i=0;i<18;i++)
    assert.equal(attrs[a][ids[Math.floor(i/3)]*3+i%3],original[a][i]);
}

// Adjacent corners may have the same position but disagree at a texture
// seam, hard edge or tint. Count after, not before, deduplication picks
// the WebGL index type. 0xffff is reserved for primitive restart.
function wall(quads, seam) {
  const p = new Float32Array(quads * 18);
  const n = new Float32Array(p.length);
  const uv = new Float32Array(quads * 12);
  const rgb = seam === 'noColor' ? null : new Float32Array(p.length);
  for (let i=0;i<quads;i++) {
    const z=i*2;
    p.set([0,0,z, 1,0,z, 1,1,z, 0,0,z, 1,1,z, 0,1,z],i*18);
    uv.set([0,0, 1,0, 1,1, 0,0, 1,1, 0,1],i*12);
    if (seam==='normal') n[i*18+9]=1;
    if (seam==='texture') uv[i*12+6]=.25;
    if (seam==='tint') rgb[i*18+9]=.8;
  }
  const packed=packFaceVertices(p,n,uv,rgb);
  assert(packed);
  const count=quads*(['texture','tint','normal'].includes(seam)?5:4);
  assert.equal(packed.pos.length,count*3);
  assert.equal(packed.index.length,quads*6);
  assert.equal(packed.index.at(-1),count-1);
  assert.equal(packed.index.constructor,count>65535?Uint32Array:Uint16Array);
  assert.equal(packed.unitUV,seam!=='texture');
  for (const [src,dst,k] of [[p,packed.pos,3],[n,packed.normal,3],[uv,packed.tex,2],[rgb,packed.color,3]]) {
    if (!src) {assert(!dst); continue;}
    const scale=dst instanceof Uint8Array?255:1;
    for (let i=0;i<src.length;i++) {
      const corner=packed.index[Math.floor(i/k)];
      assert.equal(dst[corner*k+i%k]/scale,src[i]);
    }
  }
}
wall(16383,'noColor');
wall(16384);
wall(13107,'tint');
wall(13108,'normal');
wall(18,'texture');
