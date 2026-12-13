import assert from 'node:assert/strict';
import { indexCorners } from '../src/style/quad-index.js';
for(const mismatch of [-1,0,1,2]){
  const attrs=[new Float32Array([0,0,0,1,0,0,1,1,0,0,0,0,1,1,0,0,1,0]),new Int8Array(18),new Uint8Array(18)];
  if(mismatch>=0)attrs[mismatch][9]=1;
  const original=attrs.map(a=>a.slice());
  const {ids,count}=indexCorners(...attrs);
  assert.equal(count,mismatch<0?4:5);
  for(let a=0;a<3;a++)for(let i=0;i<18;i++)
    assert.equal(attrs[a][ids[Math.floor(i/3)]*3+i%3],original[a][i]);
}
