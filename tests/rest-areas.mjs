import assert from 'node:assert/strict';
import {restAreas} from '../src/station-square.js';
import {C} from '../src/surface.js';
const path={kind:'footpath',width:2,points:[[-55,0],[55,0]]};
const surface={heightAt:()=>0,classAt:(x,z)=>Math.abs(z)<1?C.FOOTPATH:C.LOT,
  wet:{at:()=>false},deck:{at:()=>false},railAt:()=>false,solids:{hit:()=>false}};
function generate(change={},road=path,density=1,finish='paving'){
  return restAreas({size:150},{...surface,...change},new Map([[road,finish]]),()=>density);
}
const a=generate();
assert(a.length>1);assert.deepEqual(generate(),a);
for(const p of a){
  assert(Math.abs(p.z)>4);
  for(const q of a)if(p!==q)assert(Math.hypot(q.x-p.x,q.z-p.z)>=13);
}
assert.equal(generate({},path,.2).length,0);
assert.equal(generate({},path,1,'earth').length,0);
assert(generate({classAt:()=>C.PLAZA},path,.2).length);
for(const k of [C.GRASS,C.WOOD,C.CEMETERY,C.WATER,C.PLAY,C.ARTERIAL,C.RAIL,C.BUILDING]){
  assert.equal(generate({classAt:(x,z)=>Math.abs(z)<1?C.FOOTPATH:k}).length,0);
}
for(const k of ['bridge','layer','tunnel'])assert.equal(generate({},{...path,[k]:true}).length,0);
for(const k of ['railAt','parkAt','underViaduct','landmarkWalk','cycleAt','rideAt','approachAt'])assert.equal(generate({[k]:()=>true}).length,0);
for(const k of ['deck','wet'])assert.equal(generate({[k]:{at:()=>true}}).length,0);
assert.equal(generate({heightAt:(x,z)=>z}).length,0);
assert.equal(generate({solids:{hit:()=>true}}).length,0);
console.log('rest areas OK');
