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
