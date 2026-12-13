import assert from 'node:assert/strict';
import {mappedCrossings} from '../src/mapped-crossings.js';
import {parseOsmTags} from '../src/fetch.js';
import {C} from '../src/surface.js';
import {facadeFrame} from '../src/facade-detail.js';
const scene={size:120,osm:parseOsmTags({elements:[
  {type:'node',id:1,lon:0,lat:0,tags:{highway:'bus_stop',local_ref:'11'}},
  {type:'way',id:2,tags:{highway:'footway',footway:'crossing'},geometry:[{lon:0,lat:-.00009},{lon:0,lat:.00009}]}
]},0,0)};
const clear={at:()=>0},surface={wet:clear,deck:clear,grid:{at:(x,z)=>Math.abs(z)<4?C.STREET:C.SIDEWALK}};
assert.equal(scene.osm.nodes[0].platform,'11');
const {bands}=mappedCrossings(scene,surface);
assert.equal(bands.length,1);
assert(Math.abs(bands[0][1])<=4&&Math.abs(bands[0][3])<=4);
assert.deepEqual(mappedCrossings({size:120},surface).bands,[]);
assert.equal(mappedCrossings(scene,{...surface,wet:{at:()=>1}}).bands.length,0);
scene.osm.nodes.push({kind:'crossing',unmarked:true,x:0,z:0});
assert.equal(mappedCrossings(scene,surface).bands.length,0);
const pieces=[];
const edge={len:12,dx:1,dz:0,nx:0,nz:1,a:[0,0]};
const frame=()=>facadeFrame({box:(...args)=>pieces.push(args)},edge,'office','piers',1,4,6,4,19,'#fff','#333',true);
assert.equal(frame(),1);
assert(pieces.length>0&&pieces.every(p=>p[2]-p[7]>5));
edge.mode='blank';
assert.equal(frame(),0);
console.log('Crossing alignment, platform IDs, blank walls and sign clearance passed');
