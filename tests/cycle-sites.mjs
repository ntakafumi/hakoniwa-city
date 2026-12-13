import assert from 'node:assert/strict';
import {cycleSites} from '../src/cycle-sites.js';
import {C} from '../src/surface.js';

const point={x:0,z:0,class:'bicycle_parking'};
const scene={pois:[point]};
const surface={classAt:()=>C.LOT,heightAt:()=>2,wet:{at:()=>false}};
const free=()=>true;
const rows=cycleSites(scene,surface,free);
assert.deepEqual(rows,cycleSites(scene,surface,free));
assert.equal(rows[0].slots.length,7);
assert.ok(rows[0].slots.every(s=>s.y===2));
assert.equal(cycleSites({},surface,free).length,0);
for(const cls of [C.SIDEWALK,C.BUILDING,C.WATER,C.STREET]){
  assert.equal(cycleSites(scene,{...surface,classAt:()=>cls},free).length,0);
}
assert.equal(cycleSites(scene,surface,free,[[0,0]]).length,0);
assert.equal(cycleSites(scene,surface,(x,z)=>Math.hypot(x,z)<1.5).length,0);
assert.equal(cycleSites(scene,{...surface,heightAt:(x,z)=>x+z},free).length,0);
assert.equal(cycleSites(scene,{...surface,wet:{at:()=>true}},free).length,0);
const rental={...point,class:'bicycle_rental'};
assert.equal(cycleSites({pois:[rental,point]},surface,free)[0].slots.length,5);
const pair=cycleSites({pois:[point,{...rental,x:4,z:-2.5}]},surface,free);
assert.equal(pair.length,2);
for(const t of pair[1].slots)for(const b of pair[0].slots){
  for(const d of [-1,0,1]){
    const x=t.x+d*Math.sin(t.rot),z=t.z+d*Math.cos(t.rot);
    assert.ok(Math.abs(x-b.x)>.39||z>b.z+1||z<b.z-2.45);
  }
}
console.log('Cycle site placement passed');
