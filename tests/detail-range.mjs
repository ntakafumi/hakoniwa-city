import assert from 'node:assert/strict';
import {detailRange} from '../src/detail-range.js';
let s=31;
const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
const batches=Array.from({length:3000},()=>({userData:{cull:{x:rand()*800-400,z:rand()*800-400,range:rand()*400}}}));
for(const range of [0,1,6,10,100])batches.push({userData:{cull:{x:0,z:0,range}}});
const update=detailRange(batches);
function check(x,z,scale){
 update({x,z},scale);
 for(const b of batches){
   const c=b.userData.cull,dx=c.x-x,dz=c.z-z,r=c.range*scale;
   assert.equal(b.visible,dx*dx+dz*dz<r*r);
 }
}
for(const x of [0,1,6,6.00001,10,100,99.99999999,100.00000001,0])check(x,0,1);
for(let i=0;i<1800;i++){
 const x=i<900?i*.075:rand()*900-450;
 check(x,Math.sin(i/120)*44, i%117<86?1:.6);
}
console.log('Range culling matched full scan for',batches.length*1809,'checks');
