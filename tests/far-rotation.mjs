import assert from 'node:assert/strict';
import * as T from 'three';
import {treeDistance} from '../src/tree-distance.js';
import {instanced} from '../src/mesh.js';
import {staticVisibility} from '../src/style/shadow-volume.js';
function simulate(factory){
 const root=new T.Group(),tree=factory(),geom=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();
 for(let i=0;i<128;i++){
  const a=i*Math.PI/64;
  const items=[{x:138+115*Math.cos(a),z:138+115*Math.sin(a),y:i%9,scale:6,color:new T.Color(i/128,.7,.1)}];
  tree.add(items,[[instanced(geom,mat,items,'tree'),geom]]);
 }
 tree.prepare(root);const batch=root.children[0];let calls=0;
 tree.update({x:138,y:0,z:138});
 const fn=batch.computeBoundingSphere;
 batch.computeBoundingSphere=function(){calls++;return fn.call(this)};
 const cam=new T.PerspectiveCamera(56,16/9,.1,600);cam.position.set(138,2,138);
 const saved=[];
 for(let i=0;i<72;i++){
  cam.rotation.y=i*Math.PI/36;tree.select(cam);batch.onBeforeRender(null,root,cam);
  saved.push([batch.count,batch.instanceMatrix.array.slice(),batch.instanceColor.array.slice()]);
  batch.onAfterRender();assert.equal(batch.count,128);
 }
 const rotations=calls;
 for(const x of [20,256]){
  tree.update({x,y:0,z:138});
  for(let k=0;k<batch.count;k++){
   const m=new T.Matrix4();batch.getMatrixAt(k,m);
   assert(batch.boundingSphere.containsPoint(new T.Vector3().setFromMatrixPosition(m)));
  }
 }
 assert(calls>=rotations+2);
 return {saved,rotations};
}
const b=simulate(treeDistance);
assert.equal(b.rotations,0);
console.log("Reordered tree bounds unchanged");
const city=new T.Group(),env=new T.Group(),cam=new T.PerspectiveCamera(50,16/9,.1,1700);
const g=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();
for(let i=0;i<72;i++){
 const t=i*Math.PI/36;
 const o=instanced(g,mat,[{x:550*Math.cos(t),z:550*Math.sin(t),y:4,sx:65,sy:8,sz:25}],'block');
 o.districtBlock=o.staticBlock=true;o.castShadow=false;env.add(o)
}
const guard=staticVisibility(city,T,env),hidden=[];
let pruned=0;
for(let i=0;i<120;i++){
 cam.rotation.y=i*Math.PI/60;cam.updateMatrixWorld();
 const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 guard.hide(f,null,null,false,hidden);
 for(const m of hidden){assert(!f.intersectsBox(m.boundingBox));m.visible=true;pruned++;}
 hidden.length=0;guard.restore();
}
assert(pruned>0);console.log({pruned})
