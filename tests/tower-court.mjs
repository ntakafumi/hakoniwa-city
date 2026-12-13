import assert from 'node:assert/strict';
import {Grid} from '../src/geo.js';
import {C} from '../src/surface.js';
import {findCourts,layCourts} from '../src/tower-court.js';

const m={kind:'lattice-tower',fromMap:true,lat:35,lon:139,forecourt:{hall:'Hall'}};
const info=[];
const add=(x,z,w,h,height,square=false)=>{
  const ring=[[x-w/2,z-h/2],[x+w/2,z-h/2],[x+w/2,z+h/2],[x-w/2,z+h/2]];
  info.push({x,z,i:info.length,square,o:{short:Math.min(w,h),long:Math.max(w,h),ux:1,uz:0},b:{height,rings:[ring]}});
};
for(const [w,h] of [[52,53],[42,63],[30,74],[20,88],[11,100]])add(0,0,w,w,h,true);
add(1,1,70,50,20);
for(const x of [-41,41])for(const z of [-41,41]){
  add(x,z,7,7,7,true);
  add(x,Math.sign(z)*29,.45,26,40);
}
const scene={size:160,center:[35,139],groundHints:{green:[20+40*27]}};
const plan=findCourts(scene,info,[m]);
assert.equal(plan.courts.length,1);
assert.equal(plan.buildings.get(info[5].b).hall,'Hall');
assert(!plan.overhead.has(info[5].b));
assert(!plan.overhead.has(info[6].b));
assert.equal(findCourts(scene,info,[{...m,forecourt:false}]).courts.length,0);
assert.equal(findCourts(scene,info.slice(0,-1),[m]).courts.length,0);
assert.equal(findCourts(scene,info.filter((_,i)=>i!==5),[m]).courts.length,0);
assert.equal(findCourts({...scene,center:[51,-1]},info,[m]).courts.length,0);
const grid=new Grid(160,.5);
const terrain={n:81,step:2,heights:new Float32Array(81*81)};
const surface={grid,terrain,half:80,wet:{at:x=>x>28},deck:{at:x=>x<-28},railAt:(_,z)=>z<-33};
for(const [i,v] of [C.BUILDING,C.FOOTPATH,C.GRASS,C.STREET].entries())grid.data[grid.index(i,3)]=v;
const before=grid.data.slice();
terrain.heights[40*81+40]=2;
layCourts(scene,surface,plan);
for(const [i,v] of before.entries())if(v!==C.LOT)assert.equal(grid.data[i],v);
assert.equal(grid.at(0,0),C.PLAZA);
assert(terrain.heights[40*81+40]<.5);
for(const [x,z] of [[1,29],[29,0],[-29,0],[0,-35],[54,0]])assert.equal(grid.at(x,z),C.LOT);
console.log('Tower court, exclusion mask and terrain passed');
