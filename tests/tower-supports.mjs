import assert from 'node:assert/strict';
import {mappedSupports} from '../src/landmark-builders.js';
const seed={x:0,z:0,o:{ux:1,uz:0}};
const info=[];
for(const x of [-41,41])for(const z of [-41,41]){
  info.push({x,z,i:info.length,o:{short:7,long:7},b:{height:7}});
  info.push({x:x*.8,z:z*.8,i:info.length,o:{short:.45,long:30},b:{height:40,rings:[[[x,z],[x*.6,z*.6],[x*.6+.5,z*.6]]]}});
}
info.push({...info[1],i:8,o:{short:12,long:30}});
const match=taken=>mappedSupports(info,seed,52,new Set(taken));
assert.deepEqual(match().feet.map(q=>q.i),[0,4,6,2]);
assert.deepEqual(match().strips.map(q=>q.i),[1,5,7,3]);
assert.equal(match([0]),null);
assert.equal(match([3]),null);
console.log('Tower supports passed');
