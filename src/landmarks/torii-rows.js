// A named row belongs to a particular walkway. The source axes identify
// eligible places but the posts follow the actual loaded path. Neither the
// neighbourhood radius nor a missing tile can create a substitute walkway.
import {localFrame} from '../coordinates.js';
import {pointInPolygon} from '../geo.js';
import {frame} from './construction.js';
import {gatePlans} from './gate-plans.js';

function segments(line){
  const out=[];
  let along=0;
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],dx=line[i][0]-x,dz=line[i][1]-z,d=Math.hypot(dx,dz);
    if(d<.01)continue;
    out.push({x,z,dx:dx/d,dz:dz/d,d,along});
    along+=d;
  }
  return out;
}
function closest(segs,x,z){
  let best=Infinity,match=null;
  for(const s of segs){
    const a=x-s.x,b=z-s.z,t=Math.max(0,Math.min(s.d,a*s.dx+b*s.dz));
    const d=(a-t*s.dx)**2+(b-t*s.dz)**2;
    if(d<best){best=d;match={...s,dist:Math.sqrt(d),at:s.along+t};}
  }
  return match;
}

export function rowStations(m,{scene,info}){
  const frame=localFrame(scene.center);
  if(!frame||!Array.isArray(m.guides))return [];
  const guides=[];
  for(const g of m.guides){
    if(!Array.isArray(g.line)||!g.line.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))continue;
    const local=g.line.map(p=>frame.toLocal(...p));
    if(!local.every(Boolean))continue;
    const parts=segments(local);
    if(parts.length)guides.push({way:g.way,parts,length:parts.at(-1).along+parts.at(-1).d});
  }
  if(!guides.length)return [];
  const gap=Math.max(.58,m.spacing||.82),out=[],mapped=gatePlans(scene),lim=scene.size*.5-2;
  // Project by chainage. This makes spacing invariant to splitting a road
  // at a tile boundary and to reversing or repeating it.
  for(const g of guides){
    const eligible=[];
    for(const road of scene.roads){
      if(road.bridge||road.tunnel||!['footpath','steps'].includes(road.kind))continue;
      const parts=segments(road.points);
      if(!parts.length)continue;
      for(const s of parts){
        if(!g.parts.some(t=>Math.abs(t.dx*s.dx+t.dz*s.dz)>.898&&
          Math.hypot(t.x-s.x,t.z-s.z)<s.d+t.d+2))continue;
        eligible.push({...s,half:Math.min(1.18,Math.max(.995,(road.width||2)/2+.056))});
      }
    }
    const stations=[];
    for(let at=2.2;at<g.length-2.02;at+=gap){
      const s=g.parts.find(p=>p.along+p.d>=at);
      const u=s.x+s.dx*(at-s.along),v=s.z+s.dz*(at-s.along);
      if(Math.max(Math.abs(u),Math.abs(v))>lim)continue;
      const t=closest(eligible,u,v);
      if(!t||t.dist>1.12)continue;
      const dot=t.dx*s.dx+t.dz*s.dz;
      if(Math.abs(dot)<.898)continue;
      const x=t.x+t.dx*(t.at-t.along),z=t.z+t.dz*(t.at-t.along);
      const dx=t.dx*Math.sign(dot),dz=t.dz*Math.sign(dot),half=t.half;
      if(Math.max(Math.abs(x),Math.abs(z))>lim)continue;
      if(guides.some(q=>q!==g&&closest(q.parts,x,z).dist<2*half+.69))continue;
      if(mapped.some(q=>Math.hypot(q.x-x,q.z-z)<Math.max(.79,.15*q.span)))continue;
      if(stations.some(q=>Math.hypot(q.x-x,q.z-z)<gap*.81))continue;
      if(info.some(q=>{
        if(Math.hypot(q.o.cx-x,q.o.cz-z)>q.o.long+half+2)return false;
        for(let i=-8;i<=8;i++){
          const b=(half+.447)*i/8;
          if(pointInPolygon(x-dz*b,z+dx*b,q.b.rings))return true;
        }
        return false;
      }))continue;
      stations.push({way:g.way,x,z,dx,dz,at,half});
    }
    // Isolated coincident samples are not a matching route.
    for(let i=0,j;i<stations.length;i=j){
      j=i+1;
      while(j<stations.length&&stations[j].at-stations[j-1].at<gap*1.55)j++;
      if(j-i>=6)out.push(...stations.slice(i,j));
    }
  }
  return out;
}

export function lineWalks(m,tools){
  const {surface,site,scene,detailed}=tools;
  const stations=rowStations(m,tools),swept=scene.swept||=new Set(),localCells=new Set(),placed=[];
  const paints=['port|vermilion','v|#b34725','v|#c04a28','v|#ac3d23','port|vermilion'];
  const dark='c|#28231e',iron='u|#353435',tag=surface.solids.tag;
  for(const q of stations){
    const {x,z,dx,dz,half:w}=q;
    const y=surface.heightAt(x,z);
    const test=s=>[x-s*dz*w,z+s*dx*w];
    if([-1,1].some(s=>{
      const p=test(s);
      return surface.railAt(...p)||surface.wet.at(...p)||Math.abs(surface.heightAt(...p)-y)>.73||
        !!surface.solids.hit(...p,y+.35,.151);
    }))continue;
    const f=frame({facing:Math.atan2(-dx,dz)*180/Math.PI},{...tools,site:{x,z}},y);
    const seed=Math.round(q.at*83)+q.way,top=m.height+.048*Math.sin(seed*.39);
    const k=paints[seed%paints.length],r=.126+.009*Math.cos(seed*1.843);
    for(const sign of [-1,1]){
      const u=sign*w,lo=f.grade(u,0)-f.base;
      f.pole('g|#837d70',u,0,lo-.145,lo+.097,r*1.41,r*1.39,8,0,false);
      f.pole(dark,u,0,lo+.087,lo+.481,r*1.148,r*1.061,detailed?10:8,0,false,!detailed);
      f.pole(k,u,0,lo+.438,top-.057,r*1.032,r*.914,detailed?11:8,0,false);
      if(detailed){
        f.pole(iron,u,0,lo+.469,lo+.5,r*1.071,r*1.07,10);
        f.block(k,u,0,top-.449,.321,.157,.052);
        f.block(dark,sign*(w+.166),0,top-.418,.026,.134,.159);
      }
      surface.solids.as('post').circle(...test(sign),r*1.08,top-lo+.19,y+lo);
      const a=sign*(w-.31),b=sign*(w+.45);
      f.rod(k,[a,0,top-.016],[b,0,top+.1],.151);
      f.rod(dark,[a,0,top+.092],[b,0,top+.208],.09);
    }
    f.block(k,0,0,top-.455,w*2+.326,.112,.15);
    f.block(k,0,0,top-.097,2*w-.578,.161,.158);
    f.block(dark,0,0,top+.058,2*w-.575,.197,.079);
    f.block(k,0,0,top-.32,.139,.12,.262);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      const id=(Math.round(x/2)+a)+','+(Math.round(z/2)+b);
      swept.add(id);
      localCells.add(id);
    }
    placed.push(q);
  }
  surface.solids.as(tag);
  if(!placed.length)return false;
  // Only the way is mapped. Spacing, individual locations and heights
  // are inferred and must not masquerade as OSM point observations.
  site.rows={method:'inferred-along-way',ways:[...new Set(placed.map(p=>p.way))],count:placed.length};
  (scene.quiet||=[]).push({x:site.x,z:site.z,r:m.radius+3});
  const was=surface.landmarkWalk;
  surface.landmarkWalk=(x,z)=>localCells.has(Math.round(x/2)+','+Math.round(z/2))||!!was?.(x,z);
  for(const q of placed){
    const goal=placed.find(p=>p.way===q.way&&p.at>q.at+10.6&&p.at<q.at+12.6);
    if(!goal||Math.abs((goal.x-q.x)*q.dz-(goal.z-q.z)*q.dx)>.26)continue;
    if(q.at<12)continue;
    site.entry={facing:180,names:m.names,approachPath:6,view:[q.x-site.x,q.z-site.z,goal.x-site.x,goal.z-site.z]};
    break;
  }
  return true;
}
