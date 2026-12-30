import assert from 'node:assert/strict';
import {shorePainter} from '../src/style/shore-paint.js';
import {groundFocus,groundUpdates} from '../src/ground-update.js';
let clones=0,t=0;
function canvas(){
  const ctx={resetTransform(){},clearRect(){this.complete=false}};
  return {width:2048,height:2048,getContext:()=>ctx,cloneNode(){clones++;return canvas()}};
}
const levels=[36,130].map(span=>{
  const image=canvas();
  return {span,canvas:image,texture:{image},at:null,rect:{set(...v){this.v=v}}};
});
function* paint(ctx,x,z,span,pixels){
  assert.equal(pixels,2048);
  ctx.v=[x,z,span,1];
  yield;
  yield;
  ctx.complete=true;
}
const step=groundUpdates(levels,paint,()=>t+=2);
const move=(x,z=0)=>{
  step({x,z});
  for(const l of levels)if(l.at){
    assert(l.ctx.complete);
    assert.deepEqual(l.rect.v,l.ctx.v);
    assert.equal(l.texture.image,l.canvas);
    assert.equal(l.ctx,l.canvas.getContext());
  }
  assert.notEqual(levels[0].canvas,levels[1].canvas);
};
move(0);move(0);
const [near,mid]=levels,old=near.canvas;
move(8);move(8);
assert.equal(near.canvas,old);
move(8);
assert.notEqual(near.canvas,old);
assert.deepEqual(near.at,[8,0]);
move(16);move(-55,64);move(-55,64);
assert.deepEqual(near.at,[-55,64]);
assert.deepEqual(mid.at,[-55,64]);
for(let i=0;i<300;i++)move(-55+i*.31,64);
for(let i=0;i<6;i++)move(38,64);
for(const l of levels)assert(Math.abs(l.at[0]-38)<l.span*.2);
assert.equal(clones,1);
console.log('Ground staging, cancellation, teleport and canvas reuse passed');
{
  const surface={half:250,heightAt:()=>23},focus={x:110,y:30,z:0},tmp={};
  assert.equal(groundFocus(surface,{x:107,y:25,z:1},focus,tmp),focus);
  assert.equal(groundFocus(surface,{x:0,y:82,z:0},focus,tmp),focus);
  assert.equal(groundFocus(surface,{x:289,y:26,z:0},focus,tmp),focus);
  assert.equal(groundFocus(surface,{x:0,y:25,z:0},focus,tmp),tmp);
  assert(Math.abs(tmp.x-11)<1e-6&&tmp.z===0);
  const mid=groundFocus(surface,{x:0,y:58,z:0},focus,tmp);
  assert(mid.x>11&&mid.x<110);
}

// Moving just past the deadline must not throw away a valid half-finished
// 2048px tile. An urgent close-up and a staged mid-range tile may coexist.
{
  const make=(span,x)=>{
    const c=canvas();
    return {span,canvas:c,texture:{image:c},at:[x,0],rect:{set(...v){this.v=v}}};
  };
  const n=make(36,0),m=make(130,0);
  const launched=[];
  let ticks=0;
  const walk=groundUpdates([n,m],function*(...args){
    launched.push([args[3],args[1]+args[3]/2]);
    yield* paint(...args);
  },()=>ticks+=3);
  const go=x=>walk({x,z:0});
  const before=n.canvas;
  go(8);go(9);
  assert.equal(n.canvas,before);
  go(11.5);
  assert.deepEqual(launched,[[36,8]]);
  assert.deepEqual(n.at,[8,0]);
  assert(n.ctx.complete&&n.canvas!==before);
  go(23);                // instant move to a new near centre
  go(27);go(28);         // stage the mid tile in the previous near canvas
  go(35);                // near exceeds its margin while mid is unfinished
  assert.equal(n.at[0],35);
  assert.equal(m.at[0],0);
  go(36);
  assert.equal(m.at[0],27);
  assert(m.ctx.complete&&n.ctx.complete&&m.canvas===before);
  assert.equal(launched.filter(([span])=>span===130).length,1);
  assert.notEqual(n.texture.image,m.texture.image);
  go(43);go(35);         // turning back should keep the existing image
  assert.equal(n.at[0],35);
  go(44);go(-100);go(-100);
  assert.equal(n.at[0],-100);
  assert.equal(m.at[0],-100);
  assert.notEqual(n.texture.image,m.texture.image);
}
console.log('Ground updates retain work through a sprint and switch levels safely');

// Rendering a smaller patch must select the same marks, in the same order,
// on the boundary, inside a multipolygon and after the last clip was dropped.
{
  const box=(x,z,w)=>[[x,z],[x+w,z],[x+w,z+w],[x,z+w]];
  const beach={kind:'sand',rings:[box(-45,-45,90),box(-2,-2,4)]};
  const far={kind:'sand',rings:[box(60,60,18)]};
  const ocean={kind:'ocean',rings:[box(-25,-25,32),box(61,61,11)]};
  const scene={size:170,water:[ocean],areas:[beach,far]};
  const noop=()=>{};
  assert.equal(shorePainter({...scene,water:[]},noop),null);
  assert.equal(shorePainter({...scene,areas:[{kind:'grass'}]},noop),null);
  const shore=shorePainter(scene,(ctx,points,w)=>ctx.bands.push([points.length,w]));
  const draw=(x,z,span)=>{
    let depth=0;
    const ctx={bands:[],points:[],clips:[],beginPath(){this.rings=0},moveTo(){this.rings++},lineTo:noop,closePath:noop,
      save(){depth++},restore(){depth--},clip(rule){assert.equal(rule,'evenodd');this.clips.push(this.rings)},
      ellipse(...p){this.points.push([...p,this.fillStyle,this.globalAlpha])},fill:noop};
    for(const step of shore(ctx,ocean,x,z,span,2048/span))assert.equal(depth,0);
    assert.equal(depth,0);
    return ctx;
  };
  const all=draw(-85,-85,170),crop=draw(-7,-7,17);
  assert.deepEqual(all.clips,[2,1]);
  assert.deepEqual(crop.clips,[2]);
  assert.equal(crop.bands.length,4);
  assert.equal(draw(48,48,5).clips.length,0);
  const inside=([x,z])=>x>=-7&&x<=10&&z>=-7&&z<=10;
  assert(crop.points.filter(inside).length>10);
  assert(crop.points.length<all.points.length);
  assert.deepEqual(crop.points.filter(inside),all.points.filter(inside));
  assert.deepEqual(crop.points,draw(-7,-7,17).points);
}
console.log('Shore paint: bounds, holes, repeatability and overlap passed');
