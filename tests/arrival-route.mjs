import assert from 'node:assert/strict';
import {arrivalHeading} from '../src/arrival.js';
import {C} from '../src/surface.js';
const choose=(kind,railAt)=>arrivalHeading({
  classAt:(x,z)=>Math.abs(z)<1?kind:C.STREET,
  railAt,heightAt:()=>0,canWalk:()=>true
},{x:0,y:0,z:0},'free',[],()=>8);
for(const k of [C.PLAZA,C.FOOTPATH,C.SIDEWALK,C.PROMENADE]){
  assert.ok(Math.abs(Math.cos(choose(k)))<.01);
  assert.ok(Math.sin(choose(k,x=>x< -2))<-.99);
}
assert.equal(choose(C.STREET),0);
