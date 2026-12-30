import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const text=readFileSync('play/three/build/three.module.js','utf8');
const start=text.indexOf('function setValueM4Array(');
const end=text.indexOf('\n}',start);
assert.ok(start>0 && end>start);
const setter=Function('flatten','copyArray',text.slice(start,end+2)+';return setValueM4Array;')(
  v=>v,(a,b)=>{for(let i=0;i<b.length;i++)a[i]=b[i]});
const a={cache:[],size:1},b={cache:[],size:1},v=new Float32Array(16);
let calls=0;
const send=(u,x,n)=>{setter.call(u,{uniformMatrix4fv:()=>calls++},x);assert.equal(calls,n)};
send(a,v,1);send(a,v,1);send(b,v,2);
v[0]=-0;send(a,v,3);v[1]=9;send(a,v,4);send(a,v.slice(),4);
send(a,new Float32Array(32),5);send(a,v,6);send(a,v,6);
const wide={cache:[],size:5};
send(wide,new Float32Array(80),7);send(wide,new Float32Array(80),8);
console.log('Uniform location, shared scratch, signed zero, size and invalidation passed');
