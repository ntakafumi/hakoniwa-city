import assert from 'node:assert/strict';
import { covered } from '../src/style/wall-visibility.js';
const wall={x:-5,z:5,u:1,v:0,width:10,bottom:0,top:5};
const eye={x:0,y:2,z:0};
const box={min:{x:-1,y:0,z:9},max:{x:1,y:6,z:11}};
assert(covered(box,eye,wall,-5));
for(const change of [{x:9},{y:8},{x:12}]){
  assert(!covered({...box,max:{...box.max,...change}},eye,wall,-5));
}
for(const change of [{z:4},{z:0},{y:-2},{x:-12}]){
  assert(!covered({...box,min:{...box.min,...change}},eye,wall,-5));
}
assert(!covered(box,{...eye,x:11},wall,-5));
assert(!covered(box,{...eye,z:6},wall,1));

import {wallIndex} from '../src/style/wall-visibility.js';
const find=wallIndex([wall]);
assert(find(eye).includes(wall));
assert(!find({x:200,z:-200}).includes(wall));
for(let i=0;i<16;i++){
  const u=Math.cos(i*Math.PI/8),v=Math.sin(i*Math.PI/8);
  const edge={x:-33,z:31,u,v,width:116};
  const near=wallIndex([edge]);
  for(const t of [-32,0,116,148])for(const d of [-32,32]){
    assert(near({x:edge.x+t*u-d*v,z:edge.z+t*v+d*u}).includes(edge));
  }
}

// The shadow of an off-screen tree still reaches into the street. A
// light on the other side of the street cannot put its shadow there.
import {canShade} from '../src/style/shadow-volume.js';
const volume=[
  {normal:{x:1,y:0,z:0},constant:1},{normal:{x:-1,y:0,z:0},constant:1},
  {normal:{x:0,y:1,z:0},constant:.5},{normal:{x:0,y:-1,z:0},constant:2},
  {normal:{x:0,y:0,z:1},constant:0},{normal:{x:0,y:0,z:-1},constant:9},
];
const casting={min:{x:3,y:1,z:1},max:{x:4,y:4,z:2}};
assert(canShade(casting,volume,{x:1,y:1,z:0},0));
assert(!canShade(casting,volume,{x:-1,y:1,z:0},0));
assert(!canShade(casting,volume,{x:0,y:1,z:0},0));
assert(!canShade(casting,volume,{x:.1,y:1,z:0},0));
assert(canShade(casting,volume,{x:0,y:1,z:0},2.01));
// All 4096 sampled rays from the sky through visible points must survive,
// even with arbitrarily oblique planes.
for(let i=0;i<4096;i++){
  const p={x:Math.cos(7*i),y:(i%21)*.1,z:(i%91)*.1};
  const n={x:Math.cos(i*.04),y:.0001+(i%13)/13,z:Math.sin(i*.04)};
  const extra={normal:n,constant:.01-n.x*p.x-n.y*p.y-n.z*p.z};
  const L={x:Math.cos(i),y:Math.max(.0001,(i%23)/23),z:Math.sin(i)};
  const sample={min:{},max:{}};
  for(const k of ['x','y','z']){
    const v=p[k]+i*.067*L[k];
    sample.min[k]=v-.17;sample.max[k]=v+1.74;
  }
  assert(canShade(sample,[...volume,extra],L,0));
}
console.log('Off-screen shadow casters and grazing sunlight passed');

await import('./shop-ranges.mjs');

await import('./mirror-ends.mjs');
await import('./occluded-spans.mjs');
await import('./wet-rows.mjs');
