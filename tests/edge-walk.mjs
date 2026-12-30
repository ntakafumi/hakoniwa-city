import assert from 'node:assert/strict';
import {edgeWalk} from '../src/edge-walk.js';
const core={half:100,canWalk:(x,z)=>z<=99.4,wet:{at:()=>false},classAt:()=>16,
  solids:{hit:()=>false},heightAt:()=>1,groundAt:()=>1,roomy:()=>true};
const edge={roads:[[6,[[0,90],[0,225]]]],covers:(x,z)=>z<220};
const vertices=[-10,1,100,10,1,100,-10,7,220,10,7,220];
const build=(wet=()=>false)=>edgeWalk(core,edge,vertices,[0,1,2,1,3,2],wet,2,
  [{x:0,z:143,w:2,dp:6,rot:Math.PI/2}]);
const s=build();
assert.equal(s.activeCells,0);
assert(!s.canWalk(0,101));
s.prepare({x:0,z:86});
assert(s.canWalk(0,99.8));
assert(s.canWalk(0,101));
assert(!s.canWalk(3,101));
assert.equal(s.groundAt(0,120),2);
s.prepare({x:0,z:141});
assert(!s.canWalk(2,143));
assert(s.canWalk(0,145));
s.prepare({x:0,z:208});
assert(s.activeCells<=9);
assert(!s.canWalk(0,220));
assert(!s.canWalk(0,101));
s.prepare({x:0,z:0});
assert.equal(s.activeCells,0);
const water=build(()=>true);
water.prepare({x:0,z:99});
assert(!water.canWalk(0,101));
assert.equal(edgeWalk(core,null),null);
console.log('Edge road, height, rotated walls, cell eviction and missing terrain passed');

// The real apron has more than three narrow bands before the 125 m limit.
// A road 80 m beyond the map should still follow its rendered triangles.
const slab=[],faces=[];
for(const d of [0,9,22,41,65,94,128,163]){
  const i=slab.length/3;
  slab.push(-10,1+d*.04,100+d,10,1+d*.04,100+d);
  if(i)faces.push(i-2,i-1,i,i-1,i+1,i);
}
const bands=edgeWalk(core,edge,slab,faces,()=>false,2,[]);
bands.prepare({x:0,z:180});
assert(bands.canWalk(0,180)&&!bands.canWalk(0,227));
assert(Math.abs(bands.heightAt(0,180)-4.2)<1e-6);
