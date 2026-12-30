import assert from 'node:assert/strict';
import { fillCanopy } from '../src/canopy.js';
import { C } from '../src/surface.js';
const spec = { density: {wood:.022, grass:.007}, mix: {wood:['pine'],grass:['maple']} };
function probe(kind, slope, size=120) {
  const result=[];
  const surface={grid:{at:(x,z)=>Math.abs(x)<3 ? C.FOOTPATH : kind},
    deck:{at:(x,z)=>z>45},hardAt:(x,z)=>z< -45,railAt:x=>x>46,heightAt:x=>x*slope};
  const count=fillCanopy({size,trees:[[24,24]]},surface,spec,(species,x,z,s)=>{
    assert.ok(Math.abs(x)>4.7 && Math.abs(z)<=45 && x<=46);
    result.push([species,x,z,s]);
    return true;
  });
  assert.equal(count,result.length);
  return result;
}
assert.equal(probe(C.GRASS,0).length,0);
assert.equal(probe(C.PLAZA,.8).length,0);
assert.ok(probe(C.GRASS,.45).length>10);
assert.ok(probe(C.WOOD,0).length>100);
assert.deepEqual(probe(C.WOOD,.1),probe(C.WOOD,.1));
assert.ok(probe(C.WOOD,0,900).length<=1250);
console.log('Canopy slope, exclusion, budget and repeatability passed');
