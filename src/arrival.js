// A first view is evaluated at spawn only. No camera guidance is applied
// afterwards, so the user can still freely turn, zoom and look up.
import { C, isRoad } from './surface.js';
export function arrivalHeading(surface,player,policy,features,clearRun) {
  const {x,z,y}=player;
  const wants=[];
  for(const a of features||[]){
    if(!Number.isFinite(a.x)||!Number.isFinite(a.z))continue;
    const u=a.x-x,v=a.z-z,d=Math.hypot(u,v);
    if(d<5||d>170)continue;
    const target=surface.heightAt(a.x,a.z)+Math.min(28,Math.max(3,(a.height||10)*.58));
    const foot=Math.max(2.6,Math.min(a.radius||3,d*.75));
    let visible=true;
    for(let t=1;t<d-foot;t+=1.5){
      const px=x+u*t/d,pz=z+v*t/d,h=surface.heightAt(px,pz);
      const obstacle=h+(surface.classAt(px,pz)===C.BUILDING?7:0);
      if(obstacle>y+1.35+(target-y-1.35)*t/d){visible=false;break;}
    }
    if(visible)wants.push({dx:u/d,dz:v/d,power:(a.landmark?18:13)*Math.min(1,80/d)});
  }
  let best=0,merit=-Infinity;
  // Prefer an uninterrupted pedestrian approach on the first few steps.
  const pedestrian=k=>k===C.PLAZA||k===C.SIDEWALK||k===C.FOOTPATH||k===C.PROMENADE;
  const startOnPath=pedestrian(surface.classAt(x,z));
  const street=k=>k===C.PLAZA || isRoad(k);
  for(let k=0;k<36;k++){
    const a=k*Math.PI/18,dx=Math.sin(a),dz=Math.cos(a);
    const behind=Math.min(7,clearRun(x,z,dx,dz,8));
    // Avoid putting the lens inside a trunk, lamp, pillar or ride.
    let blocked=0, edge=0;
    for(let j=.8;j<=behind;j+=.48){
      const px=x+j*dx,pz=z+j*dz;
      // Check the shoulder of the camera ray too. A centre ray alone
      // misses facade trim and railings along a narrow pavement.
      if(!edge && (surface.classAt(px+.78*dz,pz-.78*dx)===C.BUILDING ||
                   surface.classAt(px-.78*dz,pz+.78*dx)===C.BUILDING))edge=1;
      if(surface.solids?.hit(px,pz,y+1.43+j*.13,.32) || surface.heightAt(px,pz)>y+1.2+j*.13){
        blocked=1;break;
      }
    }
    let run=0,paths=0,approach=0,continuous=startOnPath;
    for(let d=.55;d<=25;d+=.55){
      const px=x-d*dx,pz=z-d*dz;
      if(!surface.canWalk(px,pz,null,policy))break;
      run=d;
      const kind=surface.classAt(px,pz);
      if(street(kind))paths+=.55;
      if(continuous && d<=7.2){
        continuous=pedestrian(kind)&&!surface.railAt?.(px,pz);
        if(continuous)approach=d;
      }
    }
    const target=wants.reduce((m,w)=>Math.max(m,w.power*Math.max(0,(-dx*w.dx-dz*w.dz-.71)/.29)),0);
    const score=behind*1.46+Math.min(run,8)*1.2+run*.17+paths*.24+approach*1.65+
      target*(run<4?.2:1)-14*blocked-7*edge-(behind<3.7?11:0);
    if(score>merit){best=a;merit=score;}
  }
  return best;
}

// Extra viewpoints belong to the same site. They are options for the
// player only, not extra buildings or observations in the spatial index.
export function walkingEntrances(surface){
  const list=[],ids=new Set();
  for(const site of surface?.landmarkSites||[])if(site.view){
    list.push(site);
    ids.add(site.id);
  }
  for(const site of surface?.viewpoints||[])if(site.view&&site.id&&!ids.has(site.id)&&ids.has(site.owner)&&
    (!site.target||surface.landmarkSites.some(q=>q.id===site.target))){
    ids.add(site.id);
    list.push(site);
  }
  return list;
}

// A named search may open on a mapped plaza. A latitude/longitude or
// unrelated address still uses the ordinary spawn near the requested point.
const normalise = s=>String(s||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
export function namedDestination(name,sites) {
  const label=normalise(String(name||'').split(/[,、，]/)[0]);
  if(!label)return null;
  const matches=(sites||[]).filter(site=>Array.isArray(site.names)&&site.names.some(n=>normalise(n)===label));
  return matches.length===1?matches[0]:null;
}

// Test the feet, the first few strides, the camera and the line of sight.
// A rail, real tree, fountain or changed land use can invalidate the view.
// In that case stay at the ordinary position. Never modify the map to fit.
export function approachPoint(surface,policy,site) {
  if(!site?.view||!Number.isFinite(site.facing)||!Array.isArray(site.view) ||
    site.view.length!==4 || !site.view.every(Number.isFinite))return null;
  const a=site.facing*Math.PI/180,c=-Math.cos(a),s=Math.sin(a);
  const xy=(u,v)=>[site.x+c*u+s*v,site.z-s*u+c*v];
  const [u,v,tu,tv]=site.view,[tx,tz]=xy(tu,tv);
  const {half}=surface;
  const entryDeck=site.marine?'gallery':site.entryDeck;
  const onBoard=(x,z)=>entryDeck&&surface.decks?.[surface.deck?.at(x,z)-1]?.kind===entryDeck;
  const floor=(x,z)=>onBoard(x,z)?surface.groundAt(x,z,null):surface.heightAt(x,z);
  const safe=(x,z)=>{
    if(Math.max(Math.abs(x),Math.abs(z))>half-2||surface.railAt?.(x,z))return false;
    // A support under a raised floor is solid at ground level only.
    if(entryDeck)return onBoard(x,z)&&surface.canWalk(x,z,floor(x,z),policy);
    if(surface.deck?.at(x,z)||surface.wet?.at(x,z))return false;
    const k=surface.classAt(x,z);
    return (k===C.PLAZA||k===C.FOOTPATH||k===C.PROMENADE||k===C.SIDEWALK||k===C.GRASS)
      &&surface.canWalk(x,z,null,policy);
  };
  const test=(x,z)=>{
    if(!safe(x,z)||!surface.roomy(x,z,policy))return null;
    const y=floor(x,z),d=Math.hypot(tx-x,tz-z);
    if(d<6)return null;
    const dx=(x-tx)/d,dz=(z-tz)/d;
    // A long, narrow garden walk can turn out to face a pool or a flower
    // bed if the lens aims for the centre of the building. Keep the first
    // straight stretch on the mapped path when a site supplies its length.
    const path=Number.isFinite(site.approachPath)?Math.min(55,d,site.approachPath):0;
    for(let i=0;i<Math.max(4,path);i+=.3){
      const px=x-dx*i,pz=z-dz*i;
      if(!safe(px,pz))return null;
      if(i<path && (surface.classAt(px,pz)===C.GRASS ||
         surface.solids?.hit(px,pz,floor(px,pz)+.65,.35) ||
         surface.gardenCourt?.beds?.some(b=>Math.hypot(b.x-px,b.z-pz)<b.r+.35)))return null;
    }
    const rise=Math.min(18,Math.max(4,site.height*.52))+floor(tx,tz)-y;
    for(let i=-6.4;i<d-2;i+=.43){
      const px=x-i*dx,pz=z-i*dz;
      // On an overlook, a clear view at eye level can still put a
      // balustrade between the camera and the character's legs.
      if(i<0&&site.entryDeck&&surface.solids?.hit(px,pz,y+.38,.22))return null;
      const sight=y+1.93+(i>0?i*(rise-1.93)/d:0);
      if(Math.max(Math.abs(px),Math.abs(pz))>=half-.5 || floor(px,pz)>sight-.42 ||
          (surface.classAt(px,pz)===C.BUILDING && floor(px,pz)+5>sight) ||
          (i<12 && surface.solids?.hit(px,pz,sight,.43)))return null;
    }
    // When the roof would be cropped at the default field of view,
    // compose the first shot slightly upwards. Preserve the full character.
    const top=Math.atan2(site.height+floor(tx,tz)-y-1.5,d+6);
    const lift=Math.min(.135,Math.max(0,top-.377));
    return {x,z,yaw:Math.atan2(dx,dz),lift};
  };
  for(const dv of [0,-3,3,-6,6,-10,10]){
    for(const du of [0,-1.5,1.5,-3,3,-5,5,-7,7,-10,10]){
      const where=test(...xy(u+du,v+dv));
      if(where)return where;
    }
  }
  return null;
}
