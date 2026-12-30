import assert from 'node:assert/strict';
import { bankCover,addBankPlants } from '../src/banks.js';
import { C } from '../src/surface.js';
import { normaliseCenter } from '../src/coordinates.js';
assert.deepEqual(normaliseCenter({center:{lat:33,lng:132}}).center,[33,132]);
function plants(slope){
 const scene={size:120};
 const surface={grid:{at:(x,z)=>Math.abs(x)<5?C.LANE:C.LOT},hardAt:(x,z)=>z>30,
  railAt:(x,z)=>z< -45,deck:{at:(x,z)=>x< -50},heightAt:x=>slope*x,originalAt:x=>slope*x};
 surface.bank=bankCover(scene,surface);
 const result=[];
 const spec={mix:{lot:['pine']},species:{shrub:{}},density:{lot:.02}};
 const count=addBankPlants(scene,surface,spec,(key,x,z,s)=>{
   assert(Math.abs(x)>6 && z<=29 && z>=-44 && x>=-49);
   result.push([key,x,z,s]);return true;
 });
 assert.equal(result.length,count);
 return result;
}
assert.equal(plants(0).length,0);
assert.equal(plants(2).length,0);
assert(plants(.29).length>35);
assert.deepEqual(plants(.31),plants(.31));
console.log('Bank cover, streets, railways, decks, hardscape and repeatability passed');
