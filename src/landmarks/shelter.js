import * as THREE from 'three';
import {pointInPolygon,walkPolyline} from '../geo.js';
import {C} from '../surface.js';

// Follow the actual perimeter, including the holes of a looped bus shelter.
// Supports belong at edges, not on carriageways or in the middle of paths.
export function drawShelter(q,record,batch,surface) {
  const rings=q.b.rings.map(r=>r.map(([x,z])=>new THREE.Vector2(x,z)));
  const faces=THREE.ShapeUtils.triangulateShape(rings[0],rings.slice(1));
  const pts=rings.flat();
  const h=surface.heightAt;
  const Y=pts.map(a=>h(a.x,a.y)).sort((a,b)=>a-b);
  const y=Y[Math.floor(Y.length*.5)]+Math.max(2.6,record.height);
  const at=(a,t)=>[a.x,y+t,a.y];
  const uv=a=>[a.x*.46,a.y*.46];
  const top='r|metal|#798389', underside='c|#cac7ba', trim='c|#515e67', rim='c|#ced2cf';
  for(const [i,j,k] of faces){
    const a=pts[i],b=pts[j],c=pts[k];
    batch.tri(top,at(a,0),at(c,0),at(b,0),uv(a),uv(c),uv(b));
    batch.tri(underside,at(a,-.3),at(b,-.3),at(c,-.3));
  }
  const posts=[];
  for(const ring of rings){
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      for(const [key,lo,hi] of [[trim,-.36,-.26],[rim,-.26,.06],[trim,.06,.11]])
        batch.quad(key,at(a,lo),at(b,lo),at(b,hi),at(a,hi));
    }
    const path=[...ring,ring[0]].map(p=>[p.x,p.y]);
    for(const [x,z,dx,dz] of walkPolyline(path,6.6,.9)){
      for(const side of [-1,1]){
        const a=x-dz*side*.54,b=z+dx*side*.54;
        if(!pointInPolygon(a,b,q.b.rings))continue;
        const cls=surface.classAt(a,b);
        if(![C.LOT,C.PLAZA,C.SIDEWALK,C.GRASS].includes(cls)||
           surface.deck.at(a,b)||surface.railAt(a,b)||
           surface.solids.hit(a,b,null,.45)||posts.some(([px,pz])=>(px-a)**2+(pz-b)**2<8))break;
        const base=h(a,b),high=y-.26;
        if(high-base<1.8)break;
        batch.prism(trim,a,base-.15,high,b,.112,8);
        batch.prism(rim,a,base-.12,base+.38,b,.18,8);
        batch.box(underside,a,y-.41,b,dx,dz,.17,.12,.58);
        surface.solids.as('post').circle(a,b,.18,high-base,base);
        posts.push([a,b]);
        break;
      }
    }
  }
}
