import assert from 'node:assert/strict';
import { C } from '../src/surface.js';
import { lotBlobs, lotWeedField } from '../src/lot.js';
import { lotVegetation } from '../src/style/lot-vegetation.js';

// Check the spatial lookup at cell boundaries, negative positions and the
// margins just outside each patch against the original full-circle scan.
for(const [x0,z0,span] of [[0,0,52],[-72.5,19.25,31],[-11.3,-22.5,16]]){
  const urban=(x,z)=>Math.abs(Math.sin(x+z));
  const blobs=lotBlobs(x0-19,z0-19,span+38,urban).filter(b=>!b.gravel);
  const lookup=lotWeedField(x0,z0,span,urban);
  for(let j=-3;j<=span+3;j++)for(let i=-3;i<=span+3;i++){
    const x=x0+i,z=z0+j;
    let bare=0,weed=0;
    for(const b of blobs){
      const radius=b.r*(.5+.5*b.squash),d=Math.hypot(x-b.x,z-b.z)/radius;
      if(d>=1)continue;
      const amount=(d<.6?1:(1-d)/.4)*b.alpha;
      if(b.soil)bare=Math.max(bare,amount);
      else weed=Math.max(weed,amount);
    }
    assert.equal(lookup(x,z),Math.max(0,weed-bare*1.6));
  }
}

// Each slot in a moving window can be used by different world coordinates.
// The input is fixed land use. Distance and painted weeds must stay live.
let queries=0;
const surface={
  hardAt(x){queries++;return x===10},
  underViaduct:x=>x===20,
  classAt:(x,z)=>x===42.4?C.BUILDING:x===53?C.STREET:C.LOT,
  heightAt:(x,z)=>x>=70 && x<80 ? .33*x : 0,
  bank:{cover:(x,z)=>x===64 ? .74 : 0}
};
const lot=lotVegetation(surface,new Set(['30,0']),1,8,(x,z,d)=>x===40&&d===.3);
const sample=(i,d=1,w=0)=>{
  const v=lot(i,0,i,0,d,()=>w);
  return v?{...v}:v;
};
assert.equal(sample(10),null);
assert.equal(sample(10-18*18).chance,.006);
assert.equal(sample(10),null);
assert.equal(sample(20).chance,0);
assert.equal(sample(30).chance,.85);
assert.equal(sample(40).fringe,.62);
assert.equal(sample(40,7).chance,0);
assert.equal(sample(50,3,.8).chance,.012);
assert.equal(sample(64).weedy,.74);
assert.equal(sample(75).weedy,.9);
const before=queries;
assert.equal(sample(-128,5,.33).weedy,.33);
assert.equal(sample(-128,5,.76).weedy,.76);
assert.equal(queries,before+1);
console.log('Greens, banks, footholds, verges, bare lots and moving window passed');
