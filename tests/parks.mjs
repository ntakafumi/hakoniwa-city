import assert from 'node:assert/strict';
import {parseOsmTags} from '../src/fetch.js';
import {parkContext} from '../src/park-context.js';
import {parkTracks} from '../src/park-tracks.js';
const geometry=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,y])=>({lat:35+y*.0001,lon:139+x*.0001}));
const way=(tags,id)=>({type:'way',id,tags,geometry});
const track={roller_coaster:'track'};
const osm=parseOsmTags({elements:[way({tourism:'theme_park'},1),way(track,2),
 way({...track,tunnel:'yes'},3),way({...track,layer:'-1'},4),{...way(track,5),geometry:[null,null]}]},35,139);
assert.deepEqual(osm.parkTracks.map(t=>t.id),[2]);
assert(parkContext(osm).exclude(0,0));
assert(!parkContext(osm).exclude(80,0));
assert(parkContext({nodes:[{x:0,z:0,kind:'station'}]}).exclude(40,0));
assert(!parkContext(null).exclude(0,0));
assert.equal(parkTracks({},{}),null);
const mesh=parkTracks({osm,size:100},{classAt:()=>0,heightAt:()=>0,deck:{at:()=>false},railAt:()=>false});
assert(mesh.count>0 && mesh.instanceMatrix.array.every(Number.isFinite));
mesh.dispose();mesh.material.dispose();mesh.geometry.dispose();
console.log('parks ok');
