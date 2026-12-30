import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Batch,FineBatch} from '../src/mesh.js';
import { marketTray as make, addProduce } from '../src/market-tray.js';
let count=0;
for(let j=0;j<36;j++){
 const a=j*Math.PI/18,dx=Math.cos(a),dz=Math.sin(a), e={dx,dz,nx:dz,nz:-dx},c=[1,0,2];
 const f=new FineBatch(new Batch()),items=[],group=new THREE.Group();
 const put=(key,q,y,w,h,d)=>f.box(key,q[0],y,q[2],dx,dz,w,h,d,{bottom:true});
 make(items,f,put,c,e,3,'c|#c8372b',j%3);
 addProduce(f,items,group);
 assert.equal(items.length,12);assert.equal(group.children.length,1)
 const mesh=group.children[0],m=new THREE.Matrix4(),p=new THREE.Vector3();
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,m);let bottom=Infinity;
  const pos=mesh.geometry.attributes.position;
  for(let k=0;k<pos.count;k++){
   p.fromBufferAttribute(pos,k).applyMatrix4(m);
   const x=p.x-1,z=p.z-2;
   assert(Math.abs(x*dx+z*dz)<.30 && Math.abs(x*dz-z*dx)<.22);
   bottom=Math.min(bottom,p.y);
  }
  assert(Math.abs(bottom-3.46)<1e-5);count++;
 }
}
console.log(count,'fruit contacts and rim clearances passed on the instanced mesh');
