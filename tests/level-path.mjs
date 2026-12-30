import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildSurface} from '../src/surface.js';
import {buildScene} from '../src/spec.js';
const preset=JSON.parse(readFileSync('presets/japan-city.json'));
const raw={size:140,center:[35,139],roads:[],rails:[],buildings:[],pois:[],water:[],waterways:[],areas:[]};
const s=buildSurface(buildScene(raw,preset),preset);
for(const h of [4,8,12,16])s.addPlatform([[-14,0,h],[0,0,h],[14,0,h]],4);
s.addPlatform([[1,0,20],[9,0,20]],5);
for(const h of [0,4,8,12,16]){
 for(let i=-100;i<=100;i++){
   assert.equal(s.groundAt(i/10,0,h),h);
 }
}
assert.equal(s.groundAt(0,0,null),16);
assert.equal(s.groundAt(5,0,null),20);
console.log('Four stacked paths and clipped terminal landing passed');
