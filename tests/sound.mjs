import assert from 'node:assert/strict';
import {C} from '../src/surface.js';
import {acousticField,passingRail,footing,gaitTracker} from '../src/sound-field.js';
import {environmentBuffer,effectBuffer} from '../src/sound-palette.js';
import {createTownSound} from '../src/soundscape.js';

const car={visible:true,position:{x:4,y:3,z:4}};
const train={cars:[car],moving:true};
const gate={x:0,z:3,down:1};
const pass=()=>passingRail([train],[gate],0,1,0);
assert(pass().train>0&&pass().bell>0);
train.moving=false;assert.equal(pass().train,0);
train.moving=true;car.visible=false;assert.equal(pass().train,0);
car.visible=true;train.out=true;assert.equal(pass().train,0);
train.out=false;gate.down=0;assert.equal(pass().bell,0);
const sea={kind:'ocean',rings:[[[-10,10],[10,10],[10,20],[-10,20]]]};
const world={preset:{conditions:{weather:'rain'}},scene:{water:[sea]},
  railSoundAt:pass,surface:{classAt:()=>C.STREET,formalPools:new Map()}};
const p={x:0,y:1,z:0};
const here=acousticField(world,p);
assert(here.rain===1&&here.sea>.8&&here.train>.9&&here.pan>0);
assert.equal(acousticField(world,{...p,x:250}).sea,0);
sea.kind='pond';assert.equal(acousticField(world,p).sea,0);sea.kind='ocean';
world.surface.formalPools.set(sea,{level:0,jet:4,cx:0,cz:10,short:10});
assert(acousticField(world,p).jets>.5);
assert.equal(footing(C.WOOD,'snow'),'snow');
assert.equal(footing(C.FOOTPATH,'after'),'wet');
assert.equal(footing(C.STEPS,'clear'),'stone');
assert.equal(footing(C.SAND,'clear'),'sand');
assert.equal(footing(C.WOOD,'clear'),'forest');
const gait=gaitTracker();
assert.equal(gait.move(p,true,false,.016),null);
assert.equal(gait.move(p,false,false,.016),'jump');
assert.equal(gait.move(p,false,false,.016),null);
assert.equal(gait.move(p,true,false,.016),'land');
assert.equal(gait.move({...p,x:89},true,true,.04),null);
assert.equal(gait.move(p,true,true,.04),null);
function walk(speed,fps,run,useClip){
  gait.reset();let count=0;
  const action={time:0,getClip:()=>({duration:.8})};
  for(let i=0;i<4*fps;i++){
    action.time=i/fps%.8;
    if(gait.move({...p,x:i*speed/fps},true,run,1/fps,useClip?action:null)==='step')count++;
  }
  return count;
}
for(const fps of [20,30,60,120]){
  assert.equal(walk(0,fps,true,true),0);
  assert.equal(walk(0,fps,true,false),0);
  assert.equal(walk(4.6,fps,false,true),10);
  assert(Math.abs(walk(4.6,fps,false,false)-11.5)<1);
  assert(Math.abs(walk(10,fps,true,false)-18)<1);
}

const node=()=>{
  const param=()=>({value:1,setTargetAtTime(v){assert(Number.isFinite(v));this.value=v;},cancelScheduledValues(){}});
  return {gain:param(),pan:param(),playbackRate:param(),connect(){},start(){},disconnect(){},stop(){this.onended?.();}};
};
const mock={
  state:'running',currentTime:0,createGain:node,createStereoPanner:node,createBufferSource:node,
  createBuffer(n,length,hz){const channels=Array.from({length:n},()=>new Float32Array(length));
    return {length,numberOfChannels:n,sampleRate:hz,getChannelData:i=>channels[i],duration:length/hz};
  },
  async suspend(){this.state='suspended';},async resume(){this.state='running';},async close(){this.state='closed';},
  async decodeAudioData(b){if(!b.byteLength)throw new Error('bad file');return this.createBuffer(1,22050,22050);}
};
function measure(b){
  let sum=0,max=0,edge=0;
  for(let i=0;i<b.numberOfChannels;i++){
    const a=b.getChannelData(i);
    for(const v of a){sum+=v*v;max=Math.max(max,Math.abs(v));}
    edge=Math.max(edge,Math.abs(a[0]-a.at(-1)));
  }
  const rms=Math.sqrt(sum/(b.length*b.numberOfChannels));
  assert(Number.isFinite(rms)&&rms>.003&&rms<.31&&max<.99,'rms '+rms+' max '+max);
  return {max,rms,edge};
}
for(const k of ['bell','sea','rain','wind','train','jets'])measure(environmentBuffer(mock,k));
for(const k of ['sand','stone','forest','grass','gravel','pavement','wet','snow']){
  for(const e of ['land','step','jump'])for(let i=0;i<4;i++)measure(effectBuffer(mock,e,k,i));
}
let created=0;
const s=createTownSound({factory:()=>{created++;return mock;}});
s.tick(.05,p,true,false);
assert.equal(created,0);
await s.enable(true);
assert.equal(s.snapshot().track,null);
assert.equal(s.snapshot().voices,0);
s.reset(world);
s.tick(.04,p,true,false);s.tick(.04,p,false,false);s.tick(.04,p,true,false);
assert.equal(s.snapshot().track,null);
assert.equal(s.snapshot().counts.jump,1);
assert.equal(s.snapshot().counts.land,1);
assert.equal(created,1);
s.setChannel('ambience',{muted:true});s.setChannel('music',{volume:0});
s.setChannel('effects',{muted:true});
s.tick(.04,p,false,false);
assert.equal(s.snapshot().counts.jump,1);
assert.equal(s.snapshot().voices,0);
s.setChannel('music',{volume:.23});
const file=(name,bytes=120)=>({name,size:bytes,arrayBuffer:async()=>new ArrayBuffer(bytes)});
await s.localFiles([file('my song.wav')]);
assert.equal(s.snapshot().track,'walk');
assert.equal(s.snapshot().voices,1);
s.reset({...world});s.tick(.05,p,true,false);
assert.equal(s.snapshot().voices,1);
s.setChannel('music',{muted:true});
assert.equal(s.snapshot().track,null);
s.setChannel('music',{muted:false});
assert.equal(s.snapshot().track,'walk');
assert.equal(s.snapshot().samples,1);
await assert.rejects(s.localFiles([file('x.wav',0)]));
await assert.rejects(s.localFiles([file('x.wav',44*1024*1024)]));
assert.equal(s.snapshot().samples,1);
let complete;
const pending=s.localFiles([{name:'old.wav',size:100,arrayBuffer:()=>new Promise(resolve=>{complete=resolve;})}]);
s.resetMedia();complete(new ArrayBuffer(16));assert.equal(await pending,false);
assert.equal(s.snapshot().samples,0);
await s.pause(true);assert(!s.enabled);assert.equal(s.snapshot().voices,0);
await s.pause(false);assert(s.enabled);assert.equal(s.snapshot().track,null);
s.reset(null);
await s.localFiles(['Title02.wav','Opening.mp3','Walk.wav','jump_1.wav'].map(name=>file(name)));
assert.equal(s.snapshot().track,'title');
s.reset(world);s.tick(.04,p,true,false);
assert.equal(s.snapshot().track,'opening');
mock.currentTime+=1.2;
s.tick(.04,p,true,false);
assert.equal(s.snapshot().track,'walk');
await s.localFiles([file('BGM.mp3')]);
assert.equal(s.snapshot().samples,4);
assert.equal(s.snapshot().track,'walk');
await assert.rejects(s.localFiles([file('walk.wav'),file('bgm.wav')]));
assert.equal(s.snapshot().samples,4);
s.reset(null);
await s.localFiles([file('Title.wav'),file('Opening.wav')]);
s.reset(world);s.tick(.04,p,true,false);
assert.equal(s.snapshot().track,'opening');
mock.currentTime+=1.2;
s.tick(.04,p,true,false);
assert.equal(s.snapshot().track,null);
s.resetMedia();
await s.enable(false);assert(!s.enabled);assert.equal(s.snapshot().voices,0);
await s.dispose();assert(!s.enabled);assert.equal(s.snapshot().pcmBytes,0);
const bad=createTownSound({factory:()=>{throw new Error('offline');}});
assert.equal(await bad.enable(true),false);
bad.tick(.04,p,true,true);
assert.equal(bad.snapshot().failCount,1);
console.log('Town audio, surface response, silent failure, movement, reload, muting and RMS checks passed');
