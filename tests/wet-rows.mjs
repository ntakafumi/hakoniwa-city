import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {wetRows} from '../src/style/wet-rows.js';
const cam=new PerspectiveCamera(),p=new Vector3();
let checked=0,cropped=0;
for(const h of [2,97,270,541,1080])for(const tilt of [-1,-.2,0,.25,.5,1])for(const roll of [-.32,0,.27])for(const fov of [35,60,90]){
  cam.fov=fov;cam.aspect=16/9;cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[8]=.05;cam.projectionMatrix.elements[9]=-.08;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.rotation.set(tilt,.63,Math.PI+roll,'YXZ');
  cam.position.set(10,-2.5,6);cam.updateMatrixWorld();
  const n=wetRows(cam,0,h);
  assert(n>0&&n<=h);
  if(n<h)cropped++;
  assert.equal(wetRows(cam,-1.2,h),h);
  for(let x=-1;x<=1;x+=.125)for(let j=0;j<=h;j+=2){
    p.set(x,2*j/h-1,.5).unproject(cam);
    if(p.y<cam.position.y)continue;
    assert(n>=Math.min(h,j+.16056*h+1));
    checked++;
  }
}
assert(cropped>0&&checked>100000);
console.log({checked,cropped});

import * as T from 'three';
import {Batch,FineBatch} from '../src/mesh.js';
import {wallVisibility} from '../src/style/wall-visibility.js';
const batch=new FineBatch(new Batch());
for(let i=0;i<256;i++)batch.box('c|#ebcdea',i<128?1:42,1,2,1,0,.06,.1,.06);
const [mesh]=batch.meshes(),city=new T.Group();
city.add(mesh);
const guard=wallVisibility(city,T);
const view=new PerspectiveCamera(40,1,.1,100);
view.position.set(1,1,6);view.lookAt(1,1,2);view.updateMatrixWorld();
const floor=new T.Plane(new Vector3(0,1,0),0);
for(const clip of [floor,null]){
  guard.hide(view,clip);
  assert.equal(mesh.visible,true);
  assert.equal(mesh.count,128);
  guard.restore();
  assert.equal(mesh.count,256);
}
mesh.instanceMatrix.needsUpdate=true;
guard.hide(view,floor);
assert.equal(mesh.count,256);
guard.restore();
console.log('Shared bounds, clip, restoration and edited matrix fallback passed');
