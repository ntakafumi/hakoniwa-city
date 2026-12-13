import assert from 'node:assert/strict';
import {stationSquare,waitingRoofs,clearWalks} from '../src/station-square.js';
import {C} from '../src/surface.js';
import {elevation,elevationType} from '../src/facade-detail.js';

const route={points:[[-30,0],[30,0]],kind:'alley',width:5,busOnly:true,busDirection:1};
const foot={points:[[-28,14],[26,14]],kind:'footpath',width:2};
const scene={size:118,roads:[route,foot]};
const bays=[{x:-21,z:4},{x:0,z:-4},{x:21,z:4}];
const no=()=>false;
const s={transit:{bays},railAt:no,deck:{at:no},wet:{at:no},solids:{hit:no},
  heightAt:()=>0,classAt:(x,z)=>Math.abs(z)<2.5?C.ALLEY:Math.abs(z-14)<1?C.FOOTPATH:C.PLAZA};
const plan=stationSquare(scene,s);
assert(plan.beds.length>0&&plan.buses.length===1&&plan.walks.length===1);
assert(plan.maintained(0,0)&&!plan.maintained(50,50));
assert.deepEqual(plan.beds,stationSquare(scene,s).beds);
assert(plan.beds.every(b=>Math.abs(b.z)>4&&Math.abs(b.z-14)>4.2));
assert.equal(stationSquare(scene,{}).buses.length,0);
for(const mod of [{busOnly:false},{busDirection:0},{bridge:true},{width:3}]){
  assert.equal(stationSquare({...scene,roads:[{...route,...mod}]},s).buses.length,0);
}
for(const mod of [{railAt:()=>true},{solids:{hit:()=>true}},{heightAt:x=>x*.5},{deck:{at:()=>true}},{wet:{at:()=>true}},{classAt:()=>C.BUILDING}]){
  const q=stationSquare(scene,{...s,...mod});
  assert.equal(q.beds.length+q.buses.length,0);
}
const stop={x:0,z:5,kerb:{dx:1,dz:0,side:1}};
assert.equal(waitingRoofs([stop,{...stop,x:.4}],scene,s).length,1);
assert.equal(waitingRoofs([{...stop,uncovered:true}],scene,s).length,0);
assert.equal(waitingRoofs([stop],scene,{...s,classAt:()=>C.FOOTPATH}).length,0);
assert.equal(elevationType({seed:99},'house','',4),null);
assert.equal(elevationType({seed:28},'office','mirror',4),null);
assert.equal(elevationType({seed:44,minHeight:3},'shop','',5),null);
const wall={mode:'full',a:[0,0],len:22,dx:1,dz:0,nx:0,nz:1};
for(const type of ['loggia','aluminium','pier','cornice','ribbon']){
  const pieces=[],b={box:(...args)=>pieces.push(args)};
  assert(elevation(b,wall,type,328,6,4,4,17,'#bbbbbb','#111111',true));
  assert(pieces.length<90);
  for(const [,x,y,z,,,w,h,d] of pieces){
    assert(x-w>=-.01&&x+w<=wall.len+.01&&y-h>=4&&y+h<17.01&&z+d<.55);
  }
  assert(!elevation(b,{...wall,mode:'blank'},type,328,6,4,4,17,'#bbbbbb','#111111',true));
}
clearWalks(plan,{...s,canWalk:(x,z)=>Math.abs(x)>1});
assert(plan.ready&&plan.walks.length===2);
assert(plan.walks.every(p=>p.x>1||p.x+p.length< -1));
console.log('Station squares, pedestrian clearance, bus placement and elevation bounds passed');
