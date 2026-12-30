import {stepLength} from './style/avatar-motion.js';
import {C} from './surface.js';
import {distToSegment,distToPolyline,pointInPolygon} from './geo.js';

const fade=(d,reach)=>Math.min(1,Math.max(0,1-d/reach))**2;
const mutedRail=Object.freeze({train:0,bell:0,dx:0,dz:0});

// Listen only to visible, moving carriages, including elevated tracks.
// A station POI or a buried railway by itself should never sound like a train.
export function passingRail(trains,crossings,x,y,z){
  let q=84**2,dx=0,dz=0,gate=48;
  for(const t of trains){
    if(t.out||!t.moving)continue;
    for(const car of t.cars){
      if(!car.visible)continue;
      const p=car.position,u=p.x-x,v=p.z-z,d=u*u+v*v+(p.y-y)**2;
      if(d<q){q=d;dx=u;dz=v;}
    }
  }
  for(const cr of crossings)if(cr.down>.025)gate=Math.min(gate,Math.hypot(cr.x-x,cr.z-z));
  if(!dx&&!dz&&q===84**2&&gate===48)return mutedRail;
  return {train:fade(Math.max(0,Math.sqrt(q)-6),78),bell:fade(Math.max(0,gate-4),44),dx,dz};
}

export function footing(kind,weather){
  if(weather==='snow')return 'snow';
  if(kind===C.SAND)return 'sand';
  if(kind===C.WOOD)return 'forest';
  if(kind===C.GRASS||kind===C.FARM)return 'grass';
  if(weather==='rain'||weather==='after')return 'wet';
  if(kind===C.LOT||kind===C.RAIL)return 'gravel';
  if(kind===C.STEPS||kind===C.PLAZA)return 'stone';
  return 'pavement';
}

function oceanDistance(bodies,x,z){
  let distance=120;
  for(const w of bodies||[]){
    if(w.kind!=='ocean')continue;
    if(pointInPolygon(x,z,w.rings))return 0;
    for(const r of w.rings){
      if(r.length<2)continue;
      distance=Math.min(distance,distToPolyline(x,z,r),distToSegment(x,z,...r[0],...r.at(-1)));
    }
  }
  return distance;
}

export function acousticField(world,p,rightX=1,rightZ=0){
  const {scene,surface,preset}=world,{x,y,z}=p;
  const weather=preset.conditions?.weather;
  const ocean=fade(oceanDistance(scene.water,x,z),120);
  let jets=0;
  for(const basin of surface.formalPools?.values()||[]){
    if(!basin.jet||!Number.isFinite(basin.level))continue;
    jets=Math.max(jets,fade(Math.max(0,Math.hypot(basin.cx-x,basin.cz-z)-basin.short*.45),56));
  }
  const {train,bell,dx,dz}=world.railSoundAt?.(x,y,z)||mutedRail;
  const pan=(dx*rightX+dz*rightZ)/Math.max(12,Math.hypot(dx,dz));
  const kind=surface.classAt(x,z),leafy=kind===C.WOOD||kind===C.GRASS;
  return {
    rain:weather==='rain'?1:0,sea:ocean,train,bell,jets,pan,
    wind:(leafy?.67:.3)*(weather==='snow'?.39:1)*(1-.65*ocean)
  };
}

// The visual gait and the sound share the animation period when the GLB
// supplies a single-stride clip. Motion through the town is still required.
// Distance checks suppress sound at walls, after teleports and while airborne.
export function gaitTracker(){
  let x,z,down=true,distance=0,previous=null,walking=false;
  function reset(){x=z=undefined;down=true;distance=0;previous=null;walking=false;}
  function move(p,grounded,run,dt,clip=null){
    const first=x==null,d=first?0:Math.hypot(x-p.x,z-p.z),was=down;
    x=p.x;z=p.z;down=grounded;
    if(first||d>Math.max(.86,dt*12)){
      distance=0;previous=null;walking=false;return null;
    }
    if(!grounded||!was){
      distance=0;previous=null;walking=false;
      return grounded?'land':was?'jump':null;
    }
    if(d<.001){distance=0;previous=null;walking=false;return null;}
    const duration=clip?.getClip?.()?.duration;
    if(duration>=.43&&duration<=1.6&&Number.isFinite(clip.time)){
      const phase=Math.floor((clip.time/duration+.13)*2)%2;
      const hit=walking&&previous!=null&&phase!==previous;
      previous=phase;walking=true;
      return hit?'step':null;
    }
    previous=null;
    // Match the period of the built-in figure at its two travelling speeds.
    if(!walking){walking=true;distance=run?.66:.49;}
    const stride=stepLength(run);
    distance+=d;
    if(distance>=stride){distance%=stride;return 'step';}
    return null;
  }
  return {move,reset};
}
