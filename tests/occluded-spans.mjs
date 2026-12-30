import assert from 'node:assert/strict';
import * as T from 'three';
import {wallVisibility} from '../src/style/wall-visibility.js';

const cam=new T.PerspectiveCamera(68,1,.1,80);
cam.position.set(0,2,0);cam.updateMatrixWorld();
const ground=new T.Plane(new T.Vector3(0,1,0),0);
const city=new T.Group();city.name='Buildings';
function mesh(data,name,material){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(data,3));
  const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
  m.name=name;m.material.name=material;m.castShadow=true;city.add(m);return m;
}
const wall=mesh([-2,.2,-5,2,.2,-5,2,4,-5,-2,.2,-5,2,4,-5,-2,4,-5],'front','f|test');
const data=[];
for(const x of [0,5,6,0])for(let i=0;i<128;i++)data.push(x,1,-11,x+.25,1,-11,x,2,-11);
const shell=mesh(data,'c|colours','plain');
city.updateMatrixWorld();
const v=wallVisibility(city,T);
function test(clip,expected){
  v.hide(cam,clip);
  assert(shell.visible);
  assert.deepEqual(shell.geometry.drawRange,expected?{start:384,count:768}:{start:0,count:Infinity});
  v.restore();
  assert.deepEqual(shell.geometry.drawRange,{start:0,count:Infinity});
  assert(shell.visible&&wall.visible);
}
test(null,false); // active shadow caster
test(ground,true);
shell.castShadow=false;test(null,true);shell.castShadow=true;
test(new T.Plane(new T.Vector3(0,0,-1),-7),false);
for(const [name,value] of Object.entries({transparent:true,wireframe:true,depthWrite:false,alphaTest:.3,side:T.FrontSide})){
  const old=wall.material[name];wall.material[name]=value;test(ground,false);wall.material[name]=old;
}
wall.position.x=1;city.updateMatrixWorld();test(ground,false);
wall.position.x=0;city.updateMatrixWorld();
wall.geometry.setDrawRange(0,3);test(ground,false);
wall.geometry.setDrawRange(0,Infinity);test(ground,true);
wall.geometry.attributes.position.needsUpdate=true;test(ground,false);
console.log('Wall spans: solid shell, active shadow, clipped, alpha, moved and stale walls passed');
const second=new T.PerspectiveCamera();
const scene=new T.Scene();
wall.geometry.attributes.position.needsUpdate=true;
const other=mesh([-2,.2,-5,2,.2,-5,2,4,-5,-2,.2,-5,2,4,-5,-2,4,-5],'other','f|wall');
const block=mesh(data,'c|colours','static');
city.updateMatrixWorld();
const check=wallVisibility(city,T),rg=block.geometry.drawRange;
check.hide(cam);
assert.equal(rg.count,Infinity);
block.onBeforeRender(null,scene,second);assert.equal(rg.count,Infinity);
block.onBeforeRender(null,scene,cam);assert.equal(rg.count,768);
block.onAfterRender();assert.equal(rg.count,Infinity);check.restore();
block.onBeforeRender(null,scene,cam);assert.equal(rg.count,Infinity);
console.log('Active shadow range remains full until primary draw and restores immediately');
