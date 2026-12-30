// Inferred surface finish for unclassified land inside mapped amusement parks.
// The GIS classes and road widths remain those of the source map. The same
// masks keep blades and trunks off the pavers used by the renderer.
import { Grid, fillPolygon, strokeLine, walkPolyline, rng, distToPolyline } from './geo.js';
import { C } from './surface.js';

const paved=new Set(['paved','paving_stones','sett','concrete','concrete:plates','asphalt','cobblestone','bricks','tiles','wood']);
const loose=new Set(['unpaved','dirt','grass','fine_gravel','sand','gravel','compacted','ground','earth','mud','woodchips','rock']);
export function pathFinish(road,nearStation=false) {
  if (road.kind!=='footpath' && road.kind!=='promenade') return null;
  if (paved.has(road.surface)) return road.surface==='asphalt'?'asphalt':'paving';
  if (loose.has(road.surface)) return 'earth';
  return nearStation && road.pathClass==='footway' ? 'paving' : null;
}

export function parkGarden(scene,surface) {
  const parks=surface.parkContext?.rings;
  if(!parks?.length)return null;
  const size=scene.size,cell=Math.max(.4,size/1500);
  const scope=new Grid(size,cell),hard=new Grid(size,cell);
  for(const rings of parks)fillPolygon(scope,rings,1);
  const inside=(x,z)=>scope.inside(x,z) && scope.at(x,z)!==0;
  let area=0;
  for(const v of scope.data)area+=v;
  if(!area)return null;
  area*=cell*cell;
  const walks=[],beds=[],seats=[],pads=[];
  const nearTrack=(x,z,r)=>(scene.osm?.parkTracks||[]).some(t=>distToPolyline(x,z,t.points)<r);
  const random=rng(Math.round(size*17)+5731);
  for(const road of scene.roads){
    if(road.bridge || !['footpath','promenade'].includes(road.kind) || pathFinish(road)==='earth' ||
       (!road.surface && road.pathClass==='path'))continue;
    const width=Math.max(road.width+.85,road.kind==='promenade'?4.8:3.35);
    strokeLine(hard,road.points,width+.26,1);
    walks.push({points:road.points,width});
  }
  // These pads belong only to attractions that passed the footprint checks.
  for(const site of surface.ridePads||[]){
    const {x,z,radius:r}=site;
    if(!inside(x,z))continue;
    const radius=r+Math.min(4,1.5+r*.28);
    strokeLine(hard,[[x,z],[x+.01,z]],radius*2+.25,1);
    pads.push({x,z,r,radius});
  }
  const sealed=(x,z)=>inside(x,z) && !!hard.at(x,z);
  const clear=(x,z,r)=>{
    if(!inside(x,z) || hard.at(x,z) || surface.rideAt?.(x,z) || surface.hardAt?.(x,z) ||
      surface.wet.at(x,z) || surface.deck.at(x,z) || surface.underViaduct?.(x,z) ||
      surface.railAt(x,z) || surface.parkAt?.(x,z) || surface.approachAt?.(x,z) ||
      surface.solids.hit(x,z,null,r) || nearTrack(x,z,r+2))return false;
    return [[0,0],[r,0],[-r,0],[0,r],[0,-r]].every(([dx,dz])=>{
      const a=x+dx,b=z+dz;
      return inside(a,b) && !hard.at(a,b) && surface.classAt(a,b)===C.LOT &&
        Math.abs(surface.heightAt(a,b)-surface.heightAt(x,z))<.055+r*.09;
    });
  };
  const budget=Math.min(70,Math.ceil(area/1250));
  for(const {points,width} of walks){
    if(beds.length>=budget)break;
    for(const [x,z,dx,dz] of walkPolyline(points,13+5*random(),4+6*random())){
      if(beds.length>=budget)break;
      if(!inside(x,z))continue;
      const first=random()<.5?-1:1;
      for(const side of [first,-first]) {
        const nx=-dz*side,nz=dx*side, edge=width*.5;
        const u=x+nx*(edge+2.55),v=z+nz*(edge+2.55);
        if(!clear(u,v,1.36)||beds.some(b=>(b.x-u)**2+(b.z-v)**2<67))continue;
        const seed=random();
        beds.push({x:u,z:v,dx,dz,nx,nz,seed});
        if(seed<.42){
          const a=x+nx*(edge+1.35)+dx*3.55,b=z+nz*(edge+1.35)+dz*3.55;
          if(clear(a,b,1) && !seats.some(p=>(p.x-a)**2+(p.z-b)**2<17**2)){
            seats.push({x:a,z:b,dx,dz,rot:Math.atan2(-nx,-nz)});
            strokeLine(hard,[[a-dx*.91,b-dz*.91],[a+dx*.91,b+dz*.91]],2.94,1);
          }
        }
        break;
      }
    }
  }
  function paint(ctx,pattern,ground) {
    const turf=pattern(ctx,'grass',ground,4.2),stone=pattern(ctx,'paving','#b39f8c',1.62);
    const border=pattern(ctx,'paving','#87685b',1.06),trim='#d8c8aa',earth=pattern(ctx,'lot','#655842',2.35);
    // Clip to each mapped footprint. Islands and holes stay unmodified.
    for(const rings of parks){
      ctx.save();ctx.beginPath();
      for(const ring of rings){
        ring.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();
      }
      ctx.clip('evenodd');ctx.fillStyle=turf;ctx.fill('evenodd');
      ctx.setLineDash([]);ctx.lineJoin=ctx.lineCap='round';
      for(const [margin,style] of [[.35,'rgba(32,28,21,.25)'],[.18,trim],[0,border],[-.58,trim],[-.75,stone]]){
        ctx.strokeStyle=style;
        for(const {points,width} of walks){
          ctx.lineWidth=width+margin;ctx.beginPath();
          points.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke();
        }
      }
      for(const {x,z,radius} of pads){
        for(const [margin,style] of [[.14,trim],[0,border],[-.57,trim],[-.70,stone]]){
          ctx.beginPath();ctx.arc(x,z,radius+margin,0,2*Math.PI);
          ctx.fillStyle=style;ctx.fill();
        }
      }
      for(const {x,z,dx,dz} of seats){
        ctx.strokeStyle=stone;ctx.lineWidth=2.94;ctx.beginPath();
        ctx.moveTo(x-.91*dx,z-.91*dz);ctx.lineTo(x+.91*dx,z+.91*dz);ctx.stroke();
      }
      for(const {x,z,dx,dz,seed} of beds){
        ctx.fillStyle=earth;ctx.beginPath();
        ctx.ellipse(x,z,1.45+seed*.76,.85+seed*.31,Math.atan2(dz,dx),0,2*Math.PI);ctx.fill();
      }
      ctx.restore();
    }
  }
  function finish(ctx,roads,pattern) {
    const inset=pattern(ctx,'paving','#baa693',1.62);
    const list=roads.filter(q=>q.kind==='footpath' && !q.bridge && pathFinish(q)!=='earth' &&
      (q.surface||q.pathClass!=='path') && q.surface!=='asphalt');
    if(!list.length)return;
    for(const rings of parks){
      ctx.save();ctx.beginPath();
      for(const ring of rings){
        ring.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();
      }
      ctx.clip('evenodd');ctx.setLineDash([]);ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle=inset;
      for(const road of list){
        ctx.lineWidth=road.width+.06;ctx.beginPath();
        road.points.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke();
      }
      ctx.restore();
    }
  }
  return {area,inside,sealed,beds,seats,paint,finish};
}

export function plantPark(surface,spec,add){
  const garden=surface.parkGarden;
  if(!garden)return 0;
  let count=0;
  const species=['zelkova','ginkgo','broadleaf','maple','pine'].filter(k=>spec.species[k]);
  const random=rng(13419);
  function plant(name,x,z,scale,rad){
    if(!name || !garden.inside(x,z) || surface.classAt(x,z)!==C.LOT ||
       surface.rideAt?.(x,z) || surface.hardAt?.(x,z)||surface.deck.at(x,z)||surface.parkAt?.(x,z)||
       surface.solids.hit(x,z,null,rad) || surface.wet.at(x,z))return;
    if(add(name,x,z,scale,rad,random))count++;
  }
  for(const {x,z,dx,dz,nx,nz,seed} of garden.beds){
    if(seed>.12)plant(species[Math.floor(seed*species.length)],x,z,.68+.24*random(),.36);
    if(!spec.species.shrub)continue;
    for(const off of [-1.09,-.42,.44,1.14]){
      const d=.38+.32*random();
      plant('shrub',x+off*dx-d*nx,z+off*dz-d*nz,.48+.29*random(),.29);
    }
  }
  return count;
}
