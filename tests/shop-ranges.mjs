import './market-tray.mjs';
import * as T from 'three';
import assert from 'node:assert/strict';
import {Batch,FineBatch} from '../src/mesh.js';
import {litFurnishings,retailLight} from '../src/storefront.js';
import {wallVisibility} from '../src/style/wall-visibility.js';
const b=new FineBatch(new Batch(),{cell:32,range:100});
for(const x of [2,15,28]){
 const shop=retailLight(b,(t,d,h)=>[x+t,h,10+d],{dx:1,dz:0,nx:0,nz:1},-2,2,4,0,3);
 shop.box('c|#a25932',0,.5,1,.5,.04,.3,true);
 shop.prism('c|#bbcc99',.3,.5,1.04,1.44,.1,6,.08);
}
const [m]=litFurnishings(b),g=m.geometry;
const city=new T.Group();city.add(m);city.updateMatrixWorld();
const vis=wallVisibility(city,T),cam=new T.OrthographicCamera(-1,1,3,-3,.1,50);
const view=(x,plane=null)=>{cam.position.set(x,1,25);cam.updateMatrixWorld();vis.hide(cam,plane)};
const {runs}=m.shopRanges;assert.equal(runs.length,3);
const idx=g.index.array.slice(),ver=g.index.version;
for(let i=0;i<3;i++){
 view([2,15,28][i]);
 assert(m.visible);
 assert.deepEqual(g.drawRange,{start:runs[i].start,count:runs[i].end-runs[i].start});
 vis.restore();assert.deepEqual(g.drawRange,{start:0,count:Infinity});
}
view(9);assert(!m.visible);vis.restore();assert(m.visible);
view(15,new T.Plane(new T.Vector3(1,0,0),-20));assert(!m.visible);vis.restore();
g.setDrawRange(0,3);view(15);vis.restore();assert.equal(g.drawRange.count,3);
g.setDrawRange(0,Infinity);
g.attributes.position.needsUpdate=true;view(15);assert.equal(g.drawRange.count,Infinity);vis.restore();
assert.deepEqual(g.index.array,idx);assert.equal(g.index.version,ver);
console.log('Three shops: both ends, clip, gap, restore, external range and changed positions passed');
// Verify every visible stock box survives asymmetric camera/clip positions.
const pool=new FineBatch(null,{cell:32,range:100});
for(let i=0;i<32;i++){
 const x=1+(i*7%30),z=1+(i*17%30);
 const shop=retailLight(pool,(t,d,y)=>[x+t,y,z+d],{dx:1,dz:0,nx:0,nz:1},-1,1,2,0,3);
 shop.box('c|#564338',0,.2,1,.41,.7,.15,true);
}
const group=new T.Group();group.add(...litFurnishings(pool));group.updateMatrixWorld();
const guard=wallVisibility(group,T),eye=new T.PerspectiveCamera(55,16/9,.1,65);
let kept=0,skipped=0;
for(let i=0;i<360;i++){
 const a=i*Math.PI/180;
 eye.position.set(16+20*Math.cos(a),i%2?-1:2,16+20*Math.sin(a));
 eye.lookAt(16+13*Math.cos(a*4),1,16+15*Math.sin(a*3));eye.updateMatrixWorld();
 const clip=i%2?new T.Plane(new T.Vector3(0,1,0),-.1):null;
 const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
 guard.hide(eye,clip);
 for(const mesh of group.children){
  const {start,count}=mesh.geometry.drawRange;
  for(const {box,start:first,end} of mesh.shopRanges.runs){
   if(!mesh.visible||first<start||end>start+count){skipped++;assert(!frustum.intersectsBox(box));}
   else kept++;
  }
 }
 guard.restore();
}
assert(skipped>0&&kept>0);console.log({kept,skipped});
// A single long wall of stock can fill a whole cell. Clipping the ends
// must not split a box or re-upload its geometry when the camera moves.
{
  const batch=new FineBatch(null,{cell:32,range:100});
  const shop=retailLight(batch,(x,z,y)=>[x,y,z],{dx:1,dz:0,nx:0,nz:1},0,30,4,0,3);
  for(let i=0;i<120;i++)shop.box('c|#3d4541',1+i*.23,1,1,.09,.25,.08,true);
  const [shelf]=litFurnishings(batch),geo=shelf.geometry;
  const root=new T.Group();root.add(shelf);root.updateMatrixWorld();
  const check=wallVisibility(root,T),runs=shelf.shopRanges.runs;
  assert(runs.length>2);
  assert.equal(runs[0].start,0);assert.equal(runs.at(-1).end,geo.index.count);
  for(let j=1;j<runs.length;j++)assert.equal(runs[j-1].end,runs[j].start);
  for(const x of [2,12,26]){
    cam.position.set(x,1,25);cam.updateMatrixWorld();check.hide(cam);
    assert(shelf.visible&&geo.drawRange.count<geo.index.count);
    for(let i=0;i<geo.index.count;i++){
      if(Math.abs(geo.attributes.position.getX(geo.index.array[i])-x)<=1)
        assert(i>=geo.drawRange.start && i<geo.drawRange.start+geo.drawRange.count);
    }
    check.restore();assert.equal(geo.drawRange.count,Infinity);
  }
}
// Material boundaries must survive vertex packing even for identical RGB.
{
  const items=new FineBatch(null,{cell:32,range:100});
  const shop=retailLight(items,(x,z,y)=>[x,y,z],{dx:1,dz:0,nx:0,nz:1},0,6,4,0,3);
  for(const k of [1,2,0])shop.box('c|#a46939',1,1,1,.04,.2,.04,true,k);
  shop.bottle(2,1,1,.24,.03,'c|#445632','c|#ba9443','c|#f7eecc');
  const [obj]=litFurnishings(items),geo=obj.geometry,finish=geo.attributes.shopFinish;
  assert.equal(finish.count,geo.attributes.position.count);
  assert(finish.array instanceof Uint8Array);
  const values=Array.from(geo.index.array,i=>finish.getX(i));
  for(const [j,k] of [1,2,0].entries())assert(values.slice(j*36,j*36+36).every(v=>v===k));
  assert(values.slice(108,108+84).every(v=>v===3));
  for(let j=0;j<values.length;j+=3)assert(values[j]===values[j+1]&&values[j]===values[j+2]);
  console.log('Furniture material IDs and bottle profile survived packing');
}
