import assert from 'node:assert/strict';
import {parseOsmTags} from '../src/fetch.js';
import {parkContext,parkFootprints} from '../src/park-context.js';
import {C} from '../src/surface.js';
import {rideSite} from '../src/ride-site.js';
import {parkRides} from '../src/park-rides.js';
const node=(attraction,id,tags={})=>({id,type:'node',lat:35,lon:139,tags:{attraction,...tags}});
const geometry=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,y])=>({lat:35+y*.00006,lon:139+x*.00006}));
const outline={type:'way',id:11,tags:{attraction:'carousel'},geometry};
const osm=parseOsmTags({elements:[node('drop_tower',1,{height:'43 m'}),node('ferris_wheel',2,{location:'underground'}),
 node('roller_coaster',3),node('swing_carousel',4,{indoor:'yes'}),node('dark_ride',5),node('carousel',9),outline,{...outline,geometry:[null,null,null,null]},
 node('pirate_ship',12,{disused:'yes'})]},35,139);
assert.equal(osm.rides.length,2);
assert.equal(osm.rides[0].id,11);assert.equal(osm.rides[1].height,43);
const rings=[[[-10,-10],[10,-10],[10,10],[-10,10]]];
const district=parkFootprints({areas:[{class:'theme_park',rings},{class:'park',rings}]});
assert.equal(district.length,1);
assert(parkContext(null,district).contains(0,0));
assert(parkContext(null,[],[{class:'train_station',x:0,z:0}]).nearStation(30,0));
const stage=(type=C.LOT)=>{
  const circles=[];
  return {classAt:()=>type,heightAt:()=>2.4,deck:{at:()=>false},railAt:()=>false,
    solids:{hit(){return false;},as(){return {circle(...q){circles.push(q);}};}},circles};
};
const scene={size:360,osm:{rides:['carousel','drop_tower','ferris_wheel','swing_carousel','pirate_ship'].map((kind,index)=>({kind,id:120+index,source:'node',x:index*56-109,z:2,...(index===2?{height:55}:{})}))}};
const ground=stage(),rides=parkRides(scene,ground,true);
assert.equal(rides.report.length,5);
assert.equal(rides.report[2].heightSource,'osm');
assert.equal(rides.report[0].heightSource,'estimated');
assert.equal(ground.circles.length,8);
assert.equal(ground.rideAt(-109,2),true);assert(!ground.rideAt(0,80));
const seats=rides.group.getObjectByName('Wheel cabins');
const before=seats.instanceMatrix.array.slice();
rides.update(.5);assert.notDeepEqual(seats.instanceMatrix.array,before);
for(let i=0;i<seats.count;i++)assert.equal(seats.instanceMatrix.array[i*16+5],1);
rides.clock(0);assert.deepEqual(seats.instanceMatrix.array,before);
rides.group.traverse(o=>{
 if(o.isMesh) assert(o.geometry.attributes.position.array.every(Number.isFinite));
});
for(const type of [C.BUILDING,C.STREET,C.FOOTPATH,C.WATER,C.RAIL]){
  assert.equal(rideSite(scene.osm.rides[0],scene,stage(type)),null);
}
const roof={rings,known:false},building=stage(C.BUILDING);
const matched={kind:'carousel',id:44,x:0,z:0,width:20,depth:20};
assert.equal(rideSite(matched,{size:100,buildings:[roof]},building).shell,roof);
assert.equal(rideSite({...matched,width:60},{size:100,buildings:[roof]},building),null);
assert.equal(rideSite({...matched,x:Infinity},scene,ground),null);
assert.deepEqual(parkRides({},ground).report,[]);
console.log('Mapped attractions, exclusions, collision, animation and roof matching passed');
