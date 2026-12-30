import * as T from 'three';
import assert from 'node:assert/strict';
import {wallVisibility} from '../src/style/wall-visibility.js';
for(const indexed of [true,false]){
 const g=new T.BufferGeometry(),city=new T.Group(),cam=new T.PerspectiveCamera(50,1,.1,50);
 const p=[];
 for(const x of [-100,-50,0,60,120])for(let i=0;i<128;i++)p.push(x,1,-8,x+.4,1,-8,x,2,-8);
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 if(indexed)g.setIndex(Array.from({length:p.length/3},(_,i)=>i));
 const m=new T.Mesh(g,new T.MeshBasicMaterial());m.name='c|colours';m.castShadow=true;
 city.name='Buildings';city.add(m);city.updateMatrixWorld();cam.updateMatrixWorld();
 const guard=wallVisibility(city,T),clip=new T.Plane(new T.Vector3(0,1,0),0);
 guard.hide(cam,clip);assert(m.visible);assert.deepEqual(g.drawRange,{start:768,count:384});
 guard.restore();assert.deepEqual(g.drawRange,{start:0,count:Infinity});
 guard.hide(cam);assert(m.castShadow&&m.visible);assert.equal(g.drawRange.count,Infinity);guard.restore();
 g.setDrawRange(3,9);guard.hide(cam,clip);guard.restore();assert.deepEqual(g.drawRange,{start:3,count:9});
 g.setDrawRange(0,Infinity);g.attributes.position.needsUpdate=true;guard.hide(cam,clip);
 assert.equal(g.drawRange.count,Infinity);guard.restore();
}
console.log('Reflection ranges, index, shadow, external ranges, invalidation passed');
