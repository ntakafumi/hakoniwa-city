import assert from 'node:assert/strict';
import { frameBudgetStep as next, frameSize } from '../src/style/frame-budget.js';
let step = 0;
for (let i=0;i<20;i++) step = next(step, 59, false);
assert.equal(step, 0);
step = next(step, 28, false);
assert.equal(step, 0);
step = next(step, 22, false);
assert.equal(step, .5);
for(const fps of [60,25,22,18,5]) assert.equal(next(step,fps,false),.5);
for(const fps of [60,25,22,18,5]) assert.equal(next(0,fps,true),0);
console.log('Automatic budget preserves vegetation/detail, reflections and finish; manual light mode remains opt-in');

// A resize announcement or a quality change must not touch a presented
// buffer. Apply only the last requested size once, before the next render.
let w=640,h=360,ratio=1,scale=1,reads=0,rebuilds=0,updates=0;
const writes=[];
const view={get clientWidth(){reads++;return w},get clientHeight(){reads++;return h}};
const renderer={
  getPixelRatio:()=>ratio,
  setPixelRatio(v){ratio=v;writes.push(['ratio',v]);},
  setSize(x,y,style){writes.push(['size',x,y,style]);}
};
const camera={aspect:1,updateProjectionMatrix(){updates++}};
const sizing=frameSize(view,renderer,camera,{resize(){rebuilds++}},()=>scale);
sizing.apply();
assert.deepEqual(writes,[['size',640,360,false]]);
assert.equal(camera.aspect,640/360);
for (let i=0;i<60;i++) sizing.apply();
assert.equal(reads,2,'no layout reads in normal frames');
sizing.request();sizing.apply();
assert.equal(writes.length,1,'the initial observer notification must not clear the frame');
w=390;h=812;sizing.request();
w=320;h=568;sizing.request();
assert.equal(writes.length,1);
sizing.apply();
assert.deepEqual(writes[1],['size',320,568,false]);
assert.equal(camera.aspect,320/568);
w=h=0;sizing.request();sizing.apply();
assert.equal(writes.length,2,'retain the last picture while hidden');
w=320;h=568;scale=2;sizing.request();
assert.equal(ratio,1);
sizing.apply();
assert.deepEqual(writes[2],['ratio',2]);
assert.equal(rebuilds,3);assert.equal(updates,2);
scale=1;sizing.request();scale=2;sizing.request();sizing.apply();
assert.equal(writes.length,3,'cancelled changes cannot clear a frame');
w=812;h=390;scale=1;sizing.request();sizing.apply();
assert.deepEqual(writes.slice(3),[['ratio',1],['size',812,390,false]]);
assert.equal(camera.aspect,812/390);assert.equal(rebuilds,4);
console.log('Frame-boundary viewport changes passed');
