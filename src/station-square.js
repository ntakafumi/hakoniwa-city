// Street furniture follows the edges of an actual group of boarding points.
// The only inferred items on the carriageway are stationary buses on mapped
// bus-only lanes. Nothing here changes a road, the transport graph or a stop.
import { C } from './surface.js';
import { distToPolyline, hash2 } from './geo.js';

export function stationSquare(scene, surface) {
  const bays=surface.transit?.bays||[], beds=[], buses=[], walks=[];
  const result={beds,buses,walks};
  if(bays.length<3)return result;
  const near=(x,z,p,r)=>Math.hypot(x-p.x,z-p.z)<r;
  const entrances=(scene.osm?.nodes||[]).filter(p=>p.kind==='station_entrance'||p.kind==='entrance');
  const roads=scene.roads.filter(r=>!r.bridge && r.kind!=='rail');
  const paths=roads.filter(r=>['footpath','steps','promenade'].includes(r.kind));
  const safe=(x,z)=>Math.max(Math.abs(x),Math.abs(z))<scene.size/2-2 &&
    !surface.railAt(x,z)&&!surface.deck.at(x,z)&&!surface.wet.at(x,z)&&
    !surface.approachAt?.(x,z)&&!surface.parkAt?.(x,z)&&!surface.cycleAt?.(x,z)&&!surface.solids.hit(x,z,null,.45)&&
    !scene.clear?.some(p=>near(x,z,p,p.r+1));
  // Constant-time lookups when the near-grass buffer is replanted.
  const stride=Math.ceil(scene.size/2)+24,buffer=new Set();
  for(const p of bays){
    for(let j=-11;j<=11;j++)for(let i=-11;i<=11;i++)if(i*i+j*j<=121){
      buffer.add(Math.floor((p.x+scene.size/2)/2)+i+(Math.floor((p.z+scene.size/2)/2)+j)*stride);
    }
  }
  result.maintained=(x,z)=>buffer.has(Math.floor((x+scene.size/2)/2)+Math.floor((z+scene.size/2)/2)*stride);
  const centres=[];
  for(const r of roads){
    const pts=r.points;
    for(let i=1;i<pts.length;i++){
      const [a,b]=pts[i-1],[c,d]=pts[i],L=Math.hypot(c-a,d-b);
      if(L<4)continue;
      const dx=(c-a)/L,dz=(d-b)/L,rot=Math.atan2(-dz,dx);
      const local=bays.filter(p=>near(a+dx*L/2,b+dz*L/2,p,L/2+32));
      if(local.length<2)continue;
      if(paths.includes(r)){
        if(r.kind!=='steps' && L>6 && r.width>=1.2 && L<90 &&
           local.some(p=>distToPolyline(p.x,p.z,[pts[i-1],pts[i]])<16)){
          // Keep tactile paving on the mapped pedestrian route. Split at
          // every crossing, including where a sidewalk overlaps a footway.
          let start=null;
          for(let u=.25;u<=L+.5;u+=.5){
            const cls=surface.classAt(a+dx*u,b+dz*u);
            if(u<L-.25 && (cls===C.FOOTPATH||cls===C.PROMENADE)){
              start??=u;
            }else if(start!=null){
              if(u-start>3)walks.push({x:a+dx*start,z:b+dz*start,rot,length:u-start-.45});
              start=null;
            }
          }
        }
        continue;
      }
      if(r.busOnly&&r.busDirection&&L>24&&r.width>=4.5&&buses.length<5){
        for(const t of [.69,.31,.5]){
          const x=a+dx*L*t,z=b+dz*L*t,y=surface.heightAt(x,z);
          if(buses.some(q=>near(x,z,q,32))||!local.some(p=>near(x,z,p,27)))continue;
          if(roads.some(o=>o!==r && distToPolyline(x,z,o.points)<6.4+o.width/2))continue;
          let clear=true;
          for(let j=-5;j<=5;j++)for(const k of [-1.18,0,1.18]){
            const X=x+j*dx-k*dz,Z=z+j*dz+k*dx,kind=surface.classAt(X,Z);
            if(kind<C.ALLEY||kind>C.ARTERIAL||!safe(X,Z)||Math.abs(surface.heightAt(X,Z)-y)>.12)clear=false;
          }
          if(!clear)continue;
          buses.push({x,y,z,rot:rot+(r.busDirection<0?Math.PI:0)});
          break;
        }
      }
      if(L<7||r.width>11)continue;
      for(const side of [1,-1])for(let l=4;l<=L-3;l+=9){
        for(const gap of [4.2,7.8,11.6]){
          const x=a+l*dx-dz*side*(r.width/2+gap),z=b+l*dz+dx*side*(r.width/2+gap);
          if(!local.some(p=>near(x,z,p,21))||local.some(p=>near(x,z,p,5.9)))continue;
          if(entrances.some(p=>near(x,z,p,7)))continue;
          centres.push({x,z,dx,dz,rot,rank:hash2(Math.round(x*5),Math.round(z*5))>>>0});
        }
      }
    }
  }
  // Leave a walking strip all around, and keep mapped paths and sight lines
  // leading out of station entrances free even across broad paved plazas.
  for(const p of centres.sort((a,b)=>a.rank-b.rank)){
    if(beds.length>=Math.min(28,Math.ceil(bays.length*1.45)))break;
    const {x,z,dx,dz}=p,y=surface.heightAt(x,z);
    if(beds.some(q=>near(x,z,q,12.5))||paths.some(r=>distToPolyline(x,z,r.points)<3.25+r.width/2))continue;
    let open=true;
    outer:for(let u=-2.8;u<3;u+=.7)for(let v=-1.75;v<1.8;v+=.7){
      const X=x+u*dx-v*dz,Z=z+u*dz+v*dx,cls=surface.classAt(X,Z);
      if(!(cls===C.PLAZA||cls===C.LOT&&surface.forecourtAt?.(X,Z))||
        !safe(X,Z)||Math.abs(surface.heightAt(X,Z)-y)>.15){open=false;break outer}
    }
    if(open)beds.push({...p,y,low:p.rank%5===2});
  }
  return result;
}

export function paintStation(ctx,plan,x0,z0,span){
  if(!plan)return;
  for(const p of plan.walks){
    if(p.x+p.length<x0 || p.x-p.length>x0+span || p.z+p.length<z0 || p.z-p.length>z0+span)continue;
    ctx.save();ctx.translate(p.x,p.z);ctx.rotate(-p.rot);
    ctx.fillStyle='rgba(85,73,52,.4)';ctx.fillRect(-.07,-.225,p.length+.14,.45);
    ctx.fillStyle='#d6af51';ctx.fillRect(0,-.174,p.length,.348);
    ctx.fillStyle='rgba(93,66,31,.49)';
    for(let x=.33;x<p.length;x+=.33)ctx.fillRect(x,-.174,.016,.348);
    for(let k=-1;k<=1;k++)ctx.fillRect(.32,k*.092-.008,p.length-.64,.017);
    ctx.fillStyle='#f4d276';
    for(const end of [0,p.length-.31])for(let i=0;i<4;i++)for(let j=0;j<4;j++)
      ctx.fillRect(end+.025+i*.073,-.134+j*.079,.037,.037);
    ctx.restore();
  }
  for(const p of plan.beds){
    if(p.x<x0-4||p.x>x0+span+4||p.z<z0-4||p.z>z0+span+4)continue;
    ctx.save();ctx.translate(p.x,p.z);ctx.rotate(-p.rot);
    for(const d of [.56,.3,.17,.07]){
      ctx.fillStyle='rgba(48,42,32,.145)';
      ctx.fillRect(-2.25-d,-.85-d,4.5+2*d,1.7+2*d);
    }
    ctx.restore();
  }
}

// Cantilevered waiting roofs can span pedestrian paths. Only the supports
// occupy space on the ground, so check each one against the walking grid.
export function waitingRoofs(stops,scene,surface){
  const out=[];
  const onPaving=(x,z)=>surface.forecourtAt?.(x,z)||[C.SIDEWALK,C.PLAZA,C.PROMENADE].includes(surface.classAt(x,z));
  for(const s of stops){
    if(!s.kerb||s.shelter||s.uncovered)continue;
    const {dx,dz,side}=s.kerb,rot=Math.atan2(-dz,dx)+(side<0?Math.PI:0);
    const u=Math.cos(rot),v=-Math.sin(rot);
    find:for(const gap of [1.65,2.25,1.12])for(const offset of [0,-1.4,1.4]){
      const x=s.x+u*offset-v*gap,z=s.z+v*offset+u*gap,y=surface.heightAt(x,z);
      if(out.some(q=>Math.hypot(q.x-x,q.z-z)<7.3)||stops.some(q=>q.shelter&&Math.hypot(q.x-x,q.z-z)<6))continue;
      const posts=[-2.02,2.02].map(t=>[x+u*t,z+v*t]);
      const clear=(x,z)=>Math.max(Math.abs(x),Math.abs(z))<scene.size/2-.6&&
        !surface.railAt(x,z)&&!surface.deck.at(x,z)&&!surface.wet.at(x,z)&&
        !surface.parkAt?.(x,z)&&!surface.approachAt?.(x,z)&&!surface.cycleAt?.(x,z)&&
        !surface.solids.hit(x,z,null,.4)&&!scene.clear?.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+1)&&
        Math.abs(surface.heightAt(x,z)-y)<.115;
      if(!posts.every(([a,b])=>onPaving(a,b)&&clear(a,b)))continue;
      let ok=true;
      for(const a of [-3,-2,-1,0,1,2,3])for(const b of [-1.87,-.93,.35]){
        const X=x+u*a-v*b,Z=z+v*a+u*b;
        if(!clear(X,Z)||surface.classAt(X,Z)===C.BUILDING||surface.classAt(X,Z)>=C.ALLEY)ok=false;
      }
      if(!ok)continue;
      out.push({x,y,z,rot,posts});break find;
    }
  }
  return out;
}

// Run after buildings, shelter posts, trees and bridges have registered
// their solids. The map's centreline alone isn't proof of clearance.
export function clearWalks(plan,surface){
  const clear=[];
  for(const p of plan.walks){
    const dx=Math.cos(p.rot),dz=-Math.sin(p.rot);
    let start=null;
    const count=Math.ceil(p.length/.14);
    for(let i=0;i<=count+1;i++){
      const u=i*p.length/count,x=p.x+dx*u,z=p.z+dz*u;
      const usable=i<=count&&[-.23,0,.23].every(d=>{
        const a=x-d*dz,b=z+d*dx;
        return !surface.deck.at(a,b)&&!surface.wet.at(a,b)&&!surface.railAt(a,b)&&
          surface.canWalk(a,b,surface.heightAt(a,b));
      });
      if(usable)start??=u;
      else if(start!==null){
        const length=(i-1)*p.length/count-start-.5;
        if(length>=3)clear.push({x:p.x+dx*(start+.25),z:p.z+dz*(start+.25),rot:p.rot,length});
        start=null;
      }
    }
  }
  plan.walks=clear;
  plan.ready=true;
}
