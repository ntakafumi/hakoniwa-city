import assert from 'node:assert/strict';
import {kerbBeds} from '../src/style/kerb-beds.js';
import {Batch} from '../src/mesh.js';
import {C} from '../src/surface.js';
import {entrance,entryDepth} from '../src/storefront.js';
for(const side of [-1,1]){
  const tree=Object.freeze({x:2.25,z:side*.36,height:11});
  const surface={treeList:[tree],heightAt:x=>x*.02,railAt:()=>false,
    deck:{at:()=>false},grid:{at:()=>C.SIDEWALK}};
  const batch=new Batch(),beds=kerbBeds(surface,batch);
  assert.deepEqual(beds.spans(0,0,1,0,2.5,side,2.2),[[0,1.51]]);
  const [[start,end]]=beds.spans(2.5,0,1,0,2.5,side,2.2);
  assert(Math.abs(start-.49)<1e-9&&end===2.5);
  assert.equal(beds.finish(),1);
  assert(batch.parts.has('c|#604932'));
  for(const part of batch.parts.values()){
    const xyz=part.pos.done();
    assert(xyz.every(Number.isFinite));
    for(let i=0;i<xyz.length;i+=3)assert(xyz[i+2]*side<1.101);
  }
  for(const [width,kind,deck] of [[1.4,C.SIDEWALK,false],[3,C.WATER,false],[3,C.SIDEWALK,true]]){
    const b=kerbBeds({...surface,grid:{at:()=>kind},deck:{at:()=>deck}},new Batch());
    b.spans(0,0,1,0,2.5,side,width);
    assert.equal(b.finish(),0);
  }
  const empty=new Batch();
  kerbBeds({...surface,zebraBands:[[0,0,2,0]]},empty).verge(0,0,1,0,side);
  assert.equal(empty.parts.size,0);
}
const e={open:{glazed:true,d:3,yo:2.7},len:6,nx:0,nz:1,dx:1,dz:0};
assert.equal(entryDepth(e,{face:'brush'},12,3),0);
const d=entryDepth(e,{},12,3);
const pieces=[];
entrance(e,0,d,(x,z,y)=>[x,y,z],(...a)=>pieces.push(a),{quad(){}},{prism(){}},false);
assert(pieces.some(([,x,z,y,w,h])=>z>0&&h>.9&&Math.abs(x-3)-w>.85));
assert(pieces.every(([,x,z,y,w,h])=>z<0||y+h<.18||y-h>2||Math.abs(x-3)-w>.85));
console.log('Two kerb directions, cut continuity, slope, narrow/paved/deck exclusion and shop opening OK');

import * as T from 'three';
import {stockItem} from '../src/style/shelf-stock.js';
import {panePasses} from '../src/style/pane-passes.js';
for(const type of [0,2,5,6,8,18])for(let i=0;i<30;i++){
  const limits=[];
  stockItem((k,x,z,y,w,h,d)=>limits.push([x-w,x+w,y-h,y+h,z-d,z+d]),
    (k,x,z,y,t,r,n,r2=r)=>{const w=Math.max(r,r2);limits.push([x-w,x+w,y,t,z-w,z+w]);},
    type,'c|#998866',0,0,0,.072,.125,.12,i);
  assert(limits.length>=2);
  assert(Math.abs(Math.min(...limits.map(a=>a[2])))<1e-8);
  for(const [l,r,b,t,near,far] of limits)
    assert(l>=-.0721&&r<=.0721&&b>=-1e-8&&t<=.2501&&near>=-.123&&far<=.123);
}
const original=new T.MeshStandardMaterial({transparent:true,side:T.DoubleSide,name:'Window glass'});
const sheet={meshes:[new T.Mesh(new T.PlaneGeometry(),original),new T.Mesh(new T.PlaneGeometry(),original)]};
const passes=panePasses(T),first=sheet.meshes[0],groups=first.geometry.groups;
passes.begin(sheet);
const pair=first.material;
assert.deepEqual(pair.map(m=>m.side),[T.BackSide,T.FrontSide]);
assert.equal(sheet.meshes[1].material,pair);
assert.equal(first.geometry.groups.length,2);
passes.end();
assert.equal(first.geometry.groups,groups);
assert.equal(first.material,original);
original.opacity=.51;original.needsUpdate=true;
passes.begin(sheet);assert.equal(first.material,pair);assert.equal(pair[1].opacity,.51);passes.end();
let disposed=0;pair.forEach(m=>m.addEventListener('dispose',()=>disposed++));
original.dispose();assert.equal(disposed,2);
console.log('Shelf support, shared pane materials, restoration and disposal OK');
