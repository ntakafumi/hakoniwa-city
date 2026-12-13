import assert from 'node:assert/strict';
import {shadowIndices} from '../src/style/avatar-depth.js';
const p=new Float32Array([0,0,0, 1,0,0, 0,1,0, .001,.002,0, .002,.003,0]);
const w=new Float32Array(20), j=new Uint16Array(20);
for(let i=1;i<20;i+=4)w[i]=1;
j[17]=1;
for(const A of [Uint16Array,Uint32Array]){
  const i=new A([0,1,2, 0,3,2, 3,0,2, 0,4,1]);
  assert.deepEqual(shadowIndices(p,i,j,w),new A([0,1,2,0,4,1]));
  assert.deepEqual(shadowIndices(p,i,j,w),new A([0,1,2,0,4,1]));
  assert.equal(i.length,12);
  assert.equal(shadowIndices(p,i.slice(0,3),j,w),null);
  assert.equal(shadowIndices(p,new A([0,1,7]),j,w),null);
  assert.equal(shadowIndices(p,new A([0,0,0]),j,w),null);
}
console.log('Avatar depth indices passed');
