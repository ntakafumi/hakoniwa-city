import assert from 'node:assert/strict';
import {Grid} from '../src/geo.js';
import {C} from '../src/surface.js';
import {planApproaches,dressApproaches} from '../src/approach.js';

function plot(type='house'){
  const grid=new Grid(40,.25),b={kind:type};
  const scene={buildings:[b],size:40};
  const surface={half:20,grid,wet:new Grid(40,.25),deck:new Grid(40,.25),
    heightAt:()=>0,railAt:()=>false,classAt:(x,z)=>grid.at(x,z),solids:{hit:()=>false,
      as(){return this},circle(){}}};
  const front={x:0,z:0,nx:0,nz:1,dx:1,dz:0,len:10};
  const lot={front,index:0,entry:[1,.22],kind:type,seed:3};
  const plan=()=>planApproaches(scene,surface,[lot]).get(b);
  return {scene,surface,grid,b,lot,plan};
}
{
  const {grid,lot,surface,plan}=plot('apartment');
  lot.use='shop';
  for(let i=0;i<grid.data.length;i++){
    const [x,z]=grid.center(i);
    if(z>=3)grid.data[i]=C.STREET;
    if(x>3&&z>1)grid.data[i]=C.BUILDING;
  }
  const a=plan();
  assert.equal(a.type,'shop');
  assert.equal(a.x,1);
  assert.equal(a.depth,2.75);
  assert(surface.approachAt(1,2));
  assert(!surface.approachAt(1,3));
  assert(!surface.approachAt(3.6,2));
  assert(!surface.approachAt(1,-.1));
}
for(const block of [
  ({scene})=>scene.groundHints={green:[55]},
  ({surface})=>surface.wet.data.fill(1),
  ({surface})=>surface.deck.data.fill(1),
  ({surface})=>surface.railAt=()=>true,
  ({surface})=>surface.forecourtAt=()=>true,
  ({surface})=>surface.parkAt=()=>true,
  ({surface})=>surface.heightAt=(x,z)=>z*2,
  ({surface,b})=>surface.courtBuildings=new Map([[b,true]]),
  ({b})=>b.minHeight=1,
  ({b})=>b.style={hide:true},
  ({lot})=>lot.front=null
]){
  const p=plot();block(p);assert.equal(p.plan(),undefined);
}
for(const kind of ['house','apartment']){
  const {scene,surface,lot,plan}=plot(kind);
  const a=plan();
  assert.equal(a.type,kind);
  const dress=blocked=>dressApproaches(scene,surface,[lot],{box(){}},()=>blocked,()=>false,()=>true);
  assert.deepEqual(dress(true),{parcels:0,lockers:0});
  dress(false);
  assert(Math.abs(a.prop.u)-a.prop.r>a.walk/2);
}
{
  const {lot,plan,surface}=plot();
  lot.front={x:0,z:0,nx:.8,nz:.6,dx:.6,dz:-.8,len:7};
  lot.entry=[.6,-.8];
  const a=plan();
  assert(surface.approachAt(a.x+.8,a.z+.6));
  assert(!surface.approachAt(a.x-.8,a.z-.6));
}
console.log('Approach layouts, obstructions and clear doorway checks passed');
