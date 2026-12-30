import assert from 'node:assert/strict';
import * as THREE from 'three';
import {waterView,waterSample} from '../src/style/water-view.js';
const camera=new THREE.PerspectiveCamera(60,16/9,.1,200);
camera.position.set(0,3,0);
const look=(x,z)=>{camera.lookAt(x,0,z);camera.updateMatrixWorld();};
const distance=waterView([0,0,-5,1,0,-5,1,0,-7,0,0,120,1,0,120,0,0,122]);
look(0,-20);assert(distance(camera)<6);
look(0,100);assert(distance(camera)>100 && distance(camera)<130);
look(60,0);assert.equal(distance(camera),Infinity);
look(-60,0);assert.equal(distance(camera),Infinity);
look(0,-20);assert(Number.isFinite(waterView([-70,0,-20,-60,0,-20,5,0,-20])(camera)));
console.log('Water sheet visibility passed');

// A cropped mirror must sample exactly the same screen coordinates. Emulate
// projection into both viewports, including asymmetric and portrait views.
const bank=[-1.5,0,-18,3,0,-18,2.3,0,-23, -1.5,0,-18,-1.5,0,-23,2.3,0,-23];
const pool=waterView(bank);
const bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
let cropped=0;
for (const [width,height] of [[640,360],[321,607],[533,379]]){
  for(const x of [0,3,8,-12]){
    const eye=new THREE.PerspectiveCamera(55,width/height,.2,400),view=eye.clone();
    eye.position.set(x,2.4,4);eye.lookAt(0,1,-20);eye.updateMatrixWorld();
    view.position.set(x,-2.4,4);view.lookAt(0,-1,-20);view.updateMatrixWorld();
    const target={width,height,viewport:new THREE.Vector4(0,0,width,height)};
    const uv=bias.clone().multiply(view.projectionMatrix).multiply(view.matrixWorldInverse);
    assert(Number.isFinite(pool(eye)));
    if(!pool.fit(view,uv,target))continue;
    cropped++;
    const vp=target.viewport;
    assert(vp.x>=0&&vp.y>=0&&vp.z>0&&vp.w>0&&vp.x+vp.z<=width&&vp.y+vp.w<=height);
    for(let i=0;i<bank.length;i+=3){
      const v=new THREE.Vector3().fromArray(bank,i);
      const source=v.clone().applyMatrix4(uv),screen=v.project(view);
      assert(Math.abs(vp.x+vp.z*(screen.x+1)/2-source.x*width)<1e-7);
      assert(Math.abs(vp.y+vp.w*(screen.y+1)/2-source.y*height)<1e-7);
      const u=source.x*width,t=source.y*height;
      assert(u>=vp.x+.035*width&&u<=vp.x+vp.z-.035*width);
      assert(t>=vp.y+.035*height&&t<=vp.y+vp.w-.035*height);
    }
  }
}
assert.equal(cropped,12);
const target={viewport:new THREE.Vector4(0,0,640,360),width:640,height:360};
const prior=camera.projectionMatrix.clone();
look(0,20);assert.equal(pool(camera),Infinity);
assert.equal(pool.fit(camera,bias,target),false);
look(0,-20);pool(camera);
const throughEye=new THREE.Matrix4().set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,-1);
assert.equal(pool.fit(camera,throughEye,target),false);
assert(camera.projectionMatrix.equals(prior));
console.log('Cropped reflections preserve texel positions and full-frame fallback');

// Reflections expire after one use. Never keep a stale texture across a
// change of water, camera, mode, target, frame cadence or plane.
const shot=waterSample(),frame={},eye=camera.clone();
const reuse=(t,d=5,court=true,id=frame,level=0,w=640,h=360)=>shot(id,t,eye,level,w,h,d,court);
assert(!reuse(0));
eye.position.z+=.15;
assert(reuse(33));assert(!reuse(50));assert(!reuse(100));
assert(!reuse(117,3));assert(!reuse(134));assert(reuse(151));
assert(!reuse(168,5,false));assert(!reuse(185,5,false));
assert(!reuse(202,60,false));assert(reuse(252,60,false));
assert(!reuse(269));assert(!reuse(286,Infinity));assert(!reuse(303));
assert(!reuse(320,5,true,null));assert(!reuse(337));
eye.position.y+=.02;assert(!reuse(354));
eye.rotateY(.02);assert(!reuse(371));
eye.fov+=.1;assert(!reuse(388));
eye.position.x+=.20;assert(!reuse(405));
assert(!reuse(422,5,true,frame,.6));assert(!reuse(439,5,true,frame,.6,320));
assert(!reuse(456,5,true,frame,.6,320,216));
assert(!reuse(473,5,true,{},.6,320,216));
console.log('Water cache invalidation and near-pool parallax passed');
