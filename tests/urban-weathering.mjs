import assert from 'node:assert/strict';
import * as T from 'three';
import {C} from '../src/surface.js';
import {splashHeight} from '../src/style/weathering.js';
import {staticVisibility} from '../src/style/shadow-volume.js';
const edge={a:[-2,2],b:[2,2],nx:0,nz:1};
const wall=Object.freeze({fabric:'brick',builtYear:1975,seed:314});
const stain=(b=wall,ground=C.LOT,covered=false)=>splashHeight(b,{
  classAt(x,z){assert.equal(x,0);assert(Math.abs(z-2.72)<1e-8);return ground},
  underViaduct:()=>covered
},edge);
assert(stain()>stain({...wall,builtYear:2018}));
assert(stain()>stain(wall,C.SIDEWALK));
assert(stain()>stain(wall,C.LOT,true));
assert(stain()>stain({...wall,fabric:'glass'}));
// Compare against Three's actual positive-vertex test for each camera.
const group=new T.Group();group.name='Buildings';
const m=new T.MeshBasicMaterial();
for(let x=-30;x<=30;x+=5)for(let z=-30;z<=30;z+=5){
 const mesh=new T.Mesh(new T.BoxGeometry(3,5,4).translate(x,2,z),m);
 mesh.castShadow=true;group.add(mesh);
}
const v=staticVisibility(group,T),camera=new T.PerspectiveCamera(58,16/9,.1,60);
const boxes=group.children.map(o=>o.geometry.boundingBox.clone().expandByScalar(.24));
for(let i=0;i<100;i++){
 camera.position.set(Math.sin(i)*15,1+i%14,Math.cos(i)*34);
 camera.lookAt(0,0,0);camera.updateMatrixWorld();
 const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 const hidden=[];v.hide(f,null,null,false,hidden);
 group.children.forEach((o,j)=>assert.equal(o.visible,f.intersectsBox(boxes[j])));
 for(const o of hidden)o.visible=true;
 v.restore();
}
console.log('Exposure, shelter, age, facade material and 16,900 frustum decisions OK');
