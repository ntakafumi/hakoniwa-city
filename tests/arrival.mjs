import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {arrivalHeading} from '../src/arrival.js';
import {buildSurface,C} from '../src/surface.js';
import {buildScene} from '../src/spec.js';

const preset=JSON.parse(readFileSync('presets/japan-city.json'));
const raw={size:200,center:[35,139],roads:[
  {class:'path',subclass:'footway',points:[[-90,0],[90,0]]},
  {class:'minor',points:[[-90,70],[90,70]]}],
  buildings:[],pois:[],water:[],waterways:[],areas:[]};
const scene=buildScene(raw,preset),s=buildSurface(scene,preset);
for(const policy of ['free','open','roads']){
  const p=s.spawn(policy);
  assert.deepEqual(p,[0,0]);
  assert.equal(s.classAt(...p),C.FOOTPATH);
  assert(s.canWalk(...p,null,policy));
}
const heading=arrivalHeading(s,{x:0,z:0,y:0},'roads',[{x:24,z:0,height:7}],()=>10);
assert(Math.sin(heading)<-.9);
s.solids.as('ride').circle(0,0,4,6);
assert(s.spawn('roads').some(v=>Math.abs(v)>4));
const blocked=new Uint8Array(s.grid.data);
s.grid.data.fill(C.WATER);assert.notEqual(s.classAt(0,0),C.FOOTPATH);
s.grid.data.set(blocked);
console.log('Nearby footpath, collision and arrival orientation passed');

// Regression: a failed near-path search must not spawn on railway in free/open.
const emptyRaw={size:140,center:[35,139],roads:[],rails:[],buildings:[],pois:[],water:[],waterways:[],areas:[]};
const make=raw=>buildSurface(buildScene(raw,preset),preset);
const rail=make({...emptyRaw,rails:[{class:'rail',points:[[-60,0],[60,0]]}]});
const safe=rail.spawn('free');
assert(safe && !rail.railAt(...safe) && rail.classAt(...safe)!==C.RAIL);
for(const policy of ['roads','open']){
  const q=rail.spawn(policy);
  if(q)assert(!rail.railAt(...q)&&rail.classAt(...q)!==C.RAIL);
}
const pathOnly={...emptyRaw,roads:[{class:'path',subclass:'footway',points:[[-60,0],[60,0]]}]};
const plaza=make({...pathOnly,areas:[{class:'plaza',rings:[[[10,8],[40,8],[40,30],[10,30],[10,8]]]}]});
const distant=make({...pathOnly,areas:[{class:'plaza',rings:[[[30,30],[55,30],[55,55],[30,55],[30,30]]]}]});
for(const policy of ['free','roads','open']){
  assert.equal(plaza.classAt(...plaza.spawn(policy)),C.PLAZA);
  assert.deepEqual(distant.spawn(policy),[0,0]);
}
console.log('Rail-free fallback, nearby plaza and distant plaza regression passed');

import {parseOsmTags} from '../src/fetch.js';
import {streetEquipment} from '../src/street-equipment.js';
const car=make(emptyRaw);
car.grid.data.fill(C.STREET);
for(const policy of ['free','open','roads'])assert.equal(car.spawn(policy),null);
const deck=make(emptyRaw);
deck.addPlatform([[-12,0,4],[12,0,4]],4);
deck.addPlatform([[0,-12,8],[0,12,8]],4);
for(const y of [0,4,8])assert.equal(deck.groundAt(0,0,y),y);
const start=deck.spawn();
assert(start&&!deck.deck.at(...start)&&!deck.deck2.at(...start));
const tags=[{power:'pole'},{highway:'street_lamp'},{railway:'catenary_mast'},{aerialway:'pylon'},{highway:'traffic_signals'},{traffic_sign:'stop'}];
const info=parseOsmTags({elements:tags.map((tags,id)=>({type:'node',id,tags,lat:35,lon:139}))},35,139);
assert.deepEqual(info.equipment.map(p=>p.kind),['power','lamp','catenary','ropeway','signal','sign']);
const eq=streetEquipment();
assert(eq.place('power',-1,0,true)&&eq.place('power',1,0,true));
assert(!eq.place('power',3,0)&&!eq.place('lamp',2,0));
assert(eq.place('lamp',6,0)&&!eq.place('lamp',11,0));
assert(eq.place('power',20,0));
console.log('Arrival, stacked decks and equipment provenance passed');

// A narrow frontage clips the origin on an otherwise valid footway.
// Prefer room for shoulders, but keep the alley if it is the only path.
const lane=buildSurface(buildScene({...raw,buildings:[
 {rings:[[[-9,.82],[9,.82],[9,12],[-9,12]]],height:9}
]},preset),preset);
const [sx,sz]=lane.spawn('roads');
assert(lane.canWalk(sx,sz,null,'roads'));
assert.equal(lane.classAt(sx,sz),C.FOOTPATH);
assert.notEqual(lane.classAt(sx,sz+1.32),C.BUILDING);
console.log('Shoulder clearance at a mapped frontage passed');
