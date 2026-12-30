import assert from 'node:assert/strict';
import {parkContext} from '../src/park-context.js';
import {parkGarden,plantPark,pathFinish} from '../src/park-garden.js';
import {buildSurface,C} from '../src/surface.js';
import {buildScene} from '../src/spec.js';
import {readFileSync} from 'node:fs';

const preset=JSON.parse(readFileSync('presets/japan-city.json'));
const rect=(x,z,d)=>[[x-d,z-d],[x+d,z-d],[x+d,z+d],[x-d,z+d],[x-d,z-d]];
const raw={size:160,center:[35,139],roads:[
  {class:'path',subclass:'footway',points:[[-70,0],[70,0]],surface:'paved'},
  {class:'path',subclass:'footway',points:[[-70,17],[70,17]],surface:'unpaved'},
  {class:'path',subclass:'footway',points:[[-70,32],[70,32]]}],
  buildings:[],pois:[],water:[],waterways:[],areas:[{class:'theme_park',rings:[rect(0,0,55),rect(20,0,6)]}]};
const scene=buildScene(raw,preset);

const surface=buildSurface(scene,preset);
assert.equal(pathFinish(scene.roads[0]),'paving');
assert.equal(pathFinish(scene.roads[1],true),'earth');
assert.equal(pathFinish(scene.roads[2],true),'paving');
assert.equal(pathFinish(scene.roads[2]),null);
assert.equal(pathFinish({kind:'steps',surface:'paved'}),null);
assert.equal(parkGarden(scene,surface),null);
const base=surface.grid.data.slice();
surface.parkContext=parkContext(scene.osm,scene.parkPolygons);
surface.ridePads=[{x:0,z:-25,radius:4}];
const g=surface.parkGarden=parkGarden(scene,surface);
assert(g.sealed(4,-25));
assert(!g.sealed(0,17));
assert(g.sealed(0,0)&&g.sealed(0,32));
assert(!g.sealed(20,0)&&!g.inside(20,0));
assert(!g.sealed(64,0));
assert(g.beds.length>1);
surface.hardAt=g.sealed;
const count=plantPark(surface,preset.trees,(kind,x,z)=>{
  assert(!g.sealed(x,z) && g.inside(x,z));
  assert.equal(surface.classAt(x,z),C.LOT);
  return true;
});
assert(count>0);
assert.deepEqual(surface.grid.data,base);
console.log('Park surface materials, paths, islands and fixtures passed');
