// A mapped tree root is stronger evidence than a generic corner heuristic,
// but it still must not obstruct an actual junction, crosswalk or entrance.
// Work on nearby rendered grade-level road segments; split tile fragments and
// ordinary bends are not junctions unless three distinct legs really meet.
import {distToSegment,distToPolyline} from './geo.js';
const drive=new Set(['arterial','street','lane','alley']);
const nodeMargin={crossing:3.0,signal:3.2,stop:2.7,bus_stop:2.3,entrance:2.3,station_entrance:3,parking_entrance:2.3,elevator:2.3};
const angleLimit=Math.cos(22*Math.PI/180);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const segmentDistance=(p,s)=>distToSegment(p[0],p[1],s.a[0],s.a[1],s.b[0],s.b[1]);
const difference=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
export function surveyedTreeJunctionGuard(scene) {
  const mapped=(scene.osm?.nodes||[]).filter(q=>nodeMargin[q.kind]&&Number.isFinite(q.x)&&Number.isFinite(q.z));
  const entrances=(scene.pois||[]).filter(q=>(q.class==='entrance'||/entrance/.test(q.subclass||''))&&Number.isFinite(q.x)&&Number.isFinite(q.z));
  const walkways=(scene.osm?.ways||[]).filter(q=>q.crosswalk&&q.crosswalk!=='no'&&!q.bridge&&!(q.layer<0)&&q.points?.length>1);
  const segments=[];
  for(const r of scene.roads||[]){
    if(!drive.has(r.kind)||r.bridge||r.layer>0||r.layer<0)continue;
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],v=difference(b,a),length=dist(a,b);
      if(length>.2)segments.push({a,b,v,length,half:(r.width||4)/2});
    }
  }
  return (x,z)=>{
    const p=[x,z];
    if(mapped.some(q=>Math.hypot(x-q.x,z-q.z)<nodeMargin[q.kind]))return 'mapped-node';
    if(entrances.some(q=>Math.hypot(x-q.x,z-q.z)<2.3))return 'mapped-entrance';
    if(walkways.some(q=>distToPolyline(x,z,q.points)<1.6))return 'mapped-crosswalk';
    const nearby=segments.filter(q=>segmentDistance(p,q)<q.half+7);
    const candidates=[];
    const push=(q)=>{if(!candidates.some(v=>dist(v,q)<.75))candidates.push(q);};
    for(let i=0;i<nearby.length;i++)for(let j=i+1;j<nearby.length;j++){
      const a=nearby[i],b=nearby[j],den=cross(a.v,b.v);
      // Test actual finite segment intersection, allowing the small
      // coordinate gaps caused by independently clipped map tiles.
      if(Math.abs(den)>.1*a.length*b.length){
        const v=difference(b.a,a.a),t=cross(v,b.v)/den,u=cross(v,a.v)/den;
        if(t>=-.8/a.length&&t<=1+.8/a.length&&u>=-.8/b.length&&u<=1+.8/b.length)
          push([a.a[0]+t*a.v[0],a.a[1]+t*a.v[1]]);
      }
      // T-junction vertices may land a few decimetres off the through road.
      for(const q of [a.a,a.b])if(segmentDistance(q,b)<.8)push(q);
      for(const q of [b.a,b.b])if(segmentDistance(q,a)<.8)push(q);
    }
    for(const q of candidates){
      const arms=[];let half=0;
      for(const s of nearby){
        if(segmentDistance(q,s)>.9)continue;
        half=Math.max(half,s.half);
        for(const end of [s.a,s.b]){
          const v=difference(end,q),len=dist(end,q);
          if(len<1.35)continue;
          const unit=v.map(d=>d/len);
          if(!arms.some(a=>dot(a,unit)>angleLimit))arms.push(unit);
        }
      }
      if(arms.length>=3&&dist(q,p)<Math.max(3.8,half+2.1))return 'junction';
    }
    return null;
  };
}
