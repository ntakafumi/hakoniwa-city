import assert from 'node:assert/strict';
import {mapSites} from '../src/mapped-sites.js';
import {C} from '../src/surface.js';
import {parseOsmTags} from '../src/fetch.js';

const points=[[0,0],[25,0],[25,18],[0,18],[0,0]];
const surface={heightAt:()=>0,classAt:()=>C.LOT,deck:{at:()=>0},wet:{at:()=>false},railAt:()=>false};
const scene={size:120,buildings:[]};
assert.equal(mapSites(scene,surface).bays.length,0);
scene.osm={sites:[{kind:'parking',points}]};
const lot=mapSites(scene,surface);
assert.equal(lot.bays.length,18);
assert(lot.bays.every(b=>lot.parkAt(b.cx,b.cz)&&Math.abs(b.cz-9)>5));
for(const patch of [{wet:{at:()=>true}},{heightAt:(x,z)=>x+z},{railAt:()=>true},{classAt:()=>C.BUILDING}])
  assert.equal(mapSites(scene,{...surface,...patch}).bays.length,0);
const block={rings:[points.slice(0,-1)]};
scene.buildings=[block];
const main={kind:'entrance',use:'main',x:10,z:-.6};
scene.osm={sites:[{kind:'garage',points}],nodes:[main,{...main,use:'service',x:4}]};
const garage=mapSites(scene,surface);
assert(garage.garages.has(block));
assert.equal(garage.entries.get(block),main);
assert.equal(garage.parking.length,0);
const geometry=points.map(([x,z])=>({lat:35+z/110000,lon:139+x/90000}));
const way=(tags,g=geometry)=>({type:'way',tags:{amenity:'parking',...tags},geometry:g});
const data=parseOsmTags({elements:[way({}),way({parking:'multi-storey'}),way({covered:'yes'}),
  way({parking:'underground'}),way({},geometry.slice(1)),way({barrier:'hedge'},geometry.slice(1))]},35,139);
assert.deepEqual(data.sites.map(t=>t.kind),['parking','garage','hedge']);
console.log('Mapped sites passed');
