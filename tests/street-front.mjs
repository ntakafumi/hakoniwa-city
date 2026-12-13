import assert from 'node:assert/strict';
import {C} from '../src/surface.js';
import {facesStreet,serviceTrim} from '../src/street-front.js';
const e={a:[0,0],dx:1,dz:0,nx:0,nz:1,len:18};
const front=classAt=>facesStreet(e,{half:100,classAt});
assert(front((x,z)=>z<2?C.SIDEWALK:z<5?C.LANE:C.BUILDING));
assert(!front((x,z)=>z<2?C.BUILDING:C.LANE));
assert(!front((x,z)=>z<3?C.WATER:C.STREET));
assert(!front((x,z)=>x>12?C.STREET:C.LOT));
assert(!facesStreet(e,{half:1,classAt:()=>C.LOT}));
for(const width of [1.7,2.6,3.1,4.6])for(const side of [-1,1]){
  const parts=[];
  serviceTrim(e,{box:(...args)=>parts.push(args)},0,4,width*.1875,2.15,width,123,side);
  assert(parts.length>8);
  for(const [,x,y,z,,,w,h,d] of parts){
    assert(Math.abs(x-4)+w<width/2);
    assert(y-h>=0&&z-d>=-1e-6);
    if(y-h<1.98)assert(z+d<=.33);
    if(y>1.3&&y<1.5)assert((x-4)*side<0);
  }
}
console.log('Road exposure, blocked facades and door clearance passed');
