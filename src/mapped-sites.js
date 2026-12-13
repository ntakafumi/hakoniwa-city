import {orientedBox,pointInPolygon,distToSegment} from './geo.js';
import {C} from './surface.js';

export function mapSites(scene,surface){
  const parking=[],bays=[],garages=new Set(),hedges=[],entries=new Map();
  const valid=(x,z)=>Math.max(Math.abs(x),Math.abs(z))<scene.size/2;
  for(const site of scene.osm?.sites||[]){
    const ring=site.points;
    if(!ring?.length)continue;
    if(site.kind==='hedge'){hedges.push(site);continue;}
    const {cx,cz,ux:dx,uz:dz,long,short}=orientedBox(ring);
    if(!(long>2&&short>2&&long<500&&short<350)||!valid(cx,cz))continue;
    const rings=[ring];
    if(site.kind==='garage'){
      for(const b of scene.buildings)if(!b.minHeight&&pointInPolygon(cx,cz,b.rings)&&
        b.rings[0].filter(([x,z])=>pointInPolygon(x,z,rings)||ring.some(([u,v])=>Math.hypot(u-x,v-z)<1.4)).length>=b.rings[0].length*.6)garages.add(b);
      continue;
    }
    if(site.kind!=='parking')continue;
    const contains=(x,z)=>Math.abs(x-cx)<=long&&Math.abs(z-cz)<=long&&pointInPolygon(x,z,rings);
    parking.push({rings,contains,cx,cz,long});
    // Test both axes. Slide entire rows to fit skewed boundaries rather
    // than staggering individual vehicles. Reserve a central driving aisle.
    let best=[];
    for(const [tx,tz,width,depth] of [[dx,dz,long,short],[-dz,dx,short,long]]){
      if(depth<5.8)continue;
      const n=Math.floor((width-.2)/2.5),two=depth>=16.5;
      const rows=[];
      for(const side of [1,-1]){
        const nx=-tz*side,nz=tx*side;
        let row=[];
        const maxInset=Math.min(9,two?(depth-16.5)/2:depth-5.8);
        for(let inset=0;inset<=maxInset;inset+=.75){
          const options=[];
          for(let i=0;i<n;i++){
            const u=(i+.5-n/2)*2.5,v=depth/2-5.85-inset;
            const x0=cx+u*tx+v*nx,z0=cz+u*tz+v*nz,h=surface.heightAt(x0,z0);
            if(![-1.24,0,1.24].every(a=>[.28,1.7,3.2,4.5,5.52].every(b=>{
              const x=x0+tx*a+nx*b,z=z0+tz*a+nz*b;
              return valid(x,z)&&contains(x,z)&&surface.classAt(x,z)===C.LOT&&
                !surface.deck.at(x,z)&&!surface.wet.at(x,z)&&!surface.railAt(x,z)&&Math.abs(surface.heightAt(x,z)-h)<.29;
            })))continue;
            options.push({mapped:true,cx:x0+nx*3,cz:z0+nz*3,dx:tx,dz:tz,nx,nz,x0,z0,along:2.5,deep:5.6});
          }
          if(options.length>row.length)row=options;
          if(row.length===n)break;
        }
        rows.push(row);
      }
      const layout=two?rows.flat():rows[0].length>=rows[1].length?rows[0]:rows[1];
      if(layout.length>best.length)best=layout;
    }
    bays.push(...best);
  }
  for(const p of scene.osm?.nodes||[]){
    if(!['entrance','station_entrance'].includes(p.kind)||!valid(p.x,p.z))continue;
    let best=1.45,target=null;
    for(const b of scene.buildings){
      if(b.minHeight>0||b.style?.hide)continue;
      const r=b.rings[0];
      for(let i=0;i<r.length;i++){
        const a=r[i],q=r[(i+1)%r.length],d=distToSegment(p.x,p.z,...a,...q);
        if(d<best){best=d;target=b;}
      }
    }
    if(target&&(!entries.has(target)||p.use==='main'))entries.set(target,p);
  }
  return {parking,bays,garages,hedges,entries,parkAt:(x,z)=>parking.some(q=>q.contains(x,z))};
}
