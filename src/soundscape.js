import {environmentBuffer,effectBuffer} from './sound-palette.js';
import {gaitTracker,footing,acousticField} from './sound-field.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const channels=['ambience','effects','music'];
const volumes={ambience:.57,effects:.54,music:.22};
const contextFactory=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)({latencyHint:'interactive'});
function ramp(param,value,now,seconds){
  param.cancelScheduledValues(now);
  param.setTargetAtTime(value,now,seconds);
}
const fileSlot=name=>{
  const stem=name.split(/[\\/]/).at(-1).replace(/\.(wav|mp3|ogg|m4a|aac)$/i,'').toLowerCase();
  if(stem==='title'||stem==='title02')return 'title';
  if(stem==='opening')return 'opening';
  if(stem==='walk'||stem==='bgm')return 'walk';
  if(/^(jump_[1-4]|land_(hard|soft)|step_(grass|forest|wet|snow|stone|pavement|sand|gravel)_(walk|run)_[1-4])$/.test(stem))return stem;
  return null;
};

export function createTownSound({factory=contextFactory,report=()=>{}}={}){
  let ctx=null,output=null,buses={},wanted=false,sleeping=false,dead=false,pending=0,failCount=0;
  let current=null,town=false,changed=true,field=null,nextField=0,bellAt=0,seq=0,load=0,track=null,introEnd=0;
  const defaults=new Map(),media=new Map(),loops=new Map(),playing=new Set(),gait=gaitTracker();
  const settings=Object.fromEntries(channels.map(k=>[k,{volume:volumes[k],muted:false}]));
  const counts={jump:0,step:0,land:0,bell:0};
  const active=()=>Boolean(wanted&&!sleeping&&!dead&&ctx?.state==='running');
  const level=k=>settings[k].muted?0:settings[k].volume;
  function ensure(){
    if(dead)throw new Error('Sound disposed');
    if(ctx&&ctx.state!=='closed')return;
    ctx=factory();
    output=ctx.createGain();output.gain.value=0;output.connect(ctx.destination);
    buses={};
    for(const k of channels){
      const node=ctx.createGain();node.gain.value=level(k);node.connect(output);buses[k]=node;
    }
  }
  function buffer(id,build){
    if(!defaults.has(id))defaults.set(id,build());
    return defaults.get(id);
  }
  function voice(data,bus,gain,loop=false,rate=1,pan=false,fade=.009){
    const node=ctx.createBufferSource(),g=ctx.createGain(),now=ctx.currentTime;
    node.buffer=data;node.loop=loop;node.playbackRate.value=rate;
    const stereo=pan&&ctx.createStereoPanner?ctx.createStereoPanner():null;
    if(stereo){node.connect(stereo);stereo.connect(g);}else node.connect(g);
    g.connect(buses[bus]);g.gain.value=fade>0?0:gain;
    if(fade>0)g.gain.setTargetAtTime(gain,now,fade);
    const sound={node,g,stereo,bus,stopping:false,last:gain};
    const detach=()=>{
      node.disconnect();g.disconnect();stereo?.disconnect();playing.delete(sound);
      node.onended=null;
    };
    node.onended=detach;sound.detach=detach;playing.add(sound);
    try{node.start(now);}catch(e){detach();throw e;}
    return sound;
  }
  function stop(sound,fast=false){
    if(!sound)return;
    if(!fast&&sound.stopping)return;
    sound.stopping=true;
    if(!fast)ramp(sound.g.gain,0,ctx.currentTime,.017);
    try{sound.node.stop(ctx.currentTime+(fast?0:.094));}catch{}
    if(fast)sound.detach();
  }
  function clear(bus=null,fast=false){
    for(const s of [...playing])if(!bus||s.bus===bus)stop(s,fast);
    if(!bus||bus==='ambience'){loops.clear();bellAt=0;field=null;nextField=0;}
    if(!bus||bus==='music'){track=null;introEnd=0;}
    if(!bus||bus==='effects')gait.reset();
  }
  function failure(){
    failCount++;wanted=false;clear(null,true);
    if(output)output.gain.value=0;
    try{ctx?.suspend?.()?.catch(()=>{});}catch{}
    report('unavailable');
  }
  function music(){
    if(!active()||!level('music'))return;
    const id=town?'walk':'title';
    if(track===id||track==='opening'&&town&&ctx.currentTime<introEnd)return;
    const intro=track==='title'&&town&&media.get('opening');
    if(track==='opening'&&town){track=null;introEnd=0;}
    else if(track)clear('music');
    if(intro){
      track='opening';
      introEnd=ctx.currentTime+Math.max(.2,intro.duration-.3);
      voice(intro,'music',.43,false,1,false,.13);return;
    }
    const data=media.get(id);
    if(!data)return;
    track=id;
    voice(data,'music',.48,true,1,false,.45);
  }
  async function sync(){
    const token=++pending;
    if(!wanted||sleeping||dead){
      if(!ctx)return false;
      clear(null,true);output.gain.value=0;
      try{await ctx.suspend();}catch{}
      return false;
    }
    try{
      ensure();
      if(ctx.state!=='running')await ctx.resume();
      if(token!==pending||!active())return false;
      ramp(output.gain,.82,ctx.currentTime,.035);changed=true;gait.reset();
      music();report('ready');return true;
    }catch{if(token===pending)failure();return false;}
  }
  function setChannel(k,{volume,muted}){
    if(!channels.includes(k))throw new Error('Unknown audio channel');
    if(Number.isFinite(volume))settings[k].volume=clamp(volume);
    if(typeof muted==='boolean')settings[k].muted=muted;
    if(!ctx)return;
    try{
      ramp(buses[k].gain,level(k),ctx.currentTime,.026);
      if(!level(k))clear(k);
      else if(k==='music')music();
      else if(k==='ambience')nextField=0;
    }catch{failure();}
  }
  function effect(type,p,run){
    const kind=(current.walkSurface||current.surface).classAt(p.x,p.z);
    const ground=footing(kind,current.preset.conditions?.weather);
    const variant=(seq++)%4;
    const local=type==='step'?'step_'+ground+'_'+(run?'run':'walk')+'_':
      type==='jump'?'jump_':'land_';
    const suffix=type==='land'?(run?'hard':'soft'):1+variant;
    const fallback=type==='land'?'soft':'1';
    const clip=media.get(local+suffix)||media.get(local+fallback)||
      (type==='step'&&media.get('step_stone_'+(run?'run':'walk')+'_'+suffix));
    const id=type+'-'+ground+'-'+variant;
    const data=clip||buffer(id,()=>effectBuffer(ctx,type,ground,variant));
    voice(data,'effects',(clip?.68:1)*(run?1:.86),false,1+(variant-1.5)*.012,false,0);
    counts[type]++;
  }
  function environment(p,camera){
    const now=ctx.currentTime;
    const m=camera?.matrixWorld?.elements;
    field=acousticField(current,p,m?.[0]??1,m?.[2]??0);
    nextField=now+(field.train||field.bell?.12:.27);
    for(const k of ['sea','rain','wind','jets','train']){
      const gain=field[k];
      let source=loops.get(k);
      if(gain<.002){
        if(source){stop(source);loops.delete(k);}
        continue;
      }
      if(!source){
        const data=buffer(k,()=>environmentBuffer(ctx,k));
        source=voice(data,'ambience',gain,true,1,k==='train',.3);
        loops.set(k,source);
      }
      if(Math.abs(source.last-gain)>.002){
        ramp(source.g.gain,gain,now,.12);source.last=gain;
      }
      if(source.stereo)ramp(source.stereo.pan,field.pan*.85,now,.12);
    }
  }
  function reset(next){
    const same=current===next;
    if(!same){
      clear('ambience');clear('effects');
      current=next;town=!!next;changed=true;
    }
    gait.reset();nextField=0;
  }
  function tick(dt,pos,grounded,running,clip,camera){
    if(!active())return;
    try{
      if(changed||introEnd){music();changed=false;}
      if(!current||!pos)return;
      if(level('effects')){
        const event=gait.move(pos,grounded,running,dt,clip);
        if(event)effect(event,pos,running);
      }
      if(level('ambience')){
        const now=ctx.currentTime;
        if(now>=nextField)environment(pos,camera);
        if(field?.bell>.012&&now>=bellAt){
          voice(buffer('bell',()=>environmentBuffer(ctx,'bell')),'ambience',field.bell,false,1,false,0);
          bellAt=now+.62;counts.bell++;
        }
      }
    }catch{failure();}
  }
  async function localFiles(files){
    const token=++load;
    if(!files.length||files.length>80||files.some(f=>f.size>40*1024*1024)||
      files.reduce((n,f)=>n+f.size,0)>64*1024*1024)throw new Error('Audio files too large');
    if(!active())throw new Error('Enable audio first');
    // Auditioning a new loop should preserve the current footstep and intro samples.
    const onlyLoop=files.length===1&&(fileSlot(files[0].name)||'walk')==='walk';
    const next=onlyLoop?new Map(media):new Map();
    if(onlyLoop)next.delete('walk');
    let bytes=0;
    for(const clip of next.values())bytes+=clip.numberOfChannels*clip.length*4;
    for(const f of files){
      const key=fileSlot(f.name)||(files.length===1?'walk':null);
      if(!key||next.has(key))throw new Error('Select one BGM or a named set of sounds');
      const raw=await f.arrayBuffer();
      if(dead||token!==load)return false;
      const result=await ctx.decodeAudioData(raw);
      if(dead||token!==load)return false;
      bytes+=result.numberOfChannels*result.length*4;
      if(bytes>144*1024*1024||result.duration>300||result.duration<.018||
        (key.startsWith('step_')||key.startsWith('jump_')||key.startsWith('land_'))&&result.duration>3)throw new Error('Unsupported clip');
      next.set(key,result);
    }
    if(dead||token!==load)return false;
    if(!onlyLoop)clear('effects');
    if(!onlyLoop||track==='walk')clear('music');
    media.clear();
    for(const [key,data] of next)media.set(key,data);
    changed=true;music();
    return true;
  }
  function resetMedia(){
    load++;clear('music');clear('effects');media.clear();changed=true;
    try{music();}catch{failure();}
  }
  function snapshot(){
    return {active:active(),enabled:wanted,state:ctx?.state||'off',failCount,voices:playing.size,track,
      channels:Object.fromEntries(channels.map(k=>[k,{...settings[k]}])),
      samples:media.size,defaults:defaults.size,counts:{...counts},field:field&&{...field},
      pcmBytes:[...defaults.values(),...media.values()].reduce((s,b)=>s+b.numberOfChannels*b.length*4,0)};
  }
  return {
    enable(on){if(dead)return Promise.resolve(false);wanted=!!on;return sync();},
    pause(on){if(sleeping===!!on)return Promise.resolve(active());sleeping=!!on;return sync();},
    get enabled(){return active();},
    setChannel,reset,tick,localFiles,resetMedia,snapshot,
    async dispose(){
      dead=true;wanted=false;pending++;load++;clear(null,true);
      media.clear();defaults.clear();current=null;town=false;
      try{await ctx?.close();}catch{}
    }
  };
}
