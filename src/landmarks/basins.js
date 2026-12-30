import {localFrame} from '../coordinates.js';
import {orientedBox,distToPolyline,pointInPolygon} from '../geo.js';

// Only accent an existing mapped outline. Fountain timing, height, number
// of jets and pool-wall details are artistic estimates, not observations.
const pools=[
  ['ueno-fountain',35.716893,139.775059,58.1,22.6,6.1],
  ['honkan-pool',35.71817,139.77596,41,18,0],
  ['kanazawa-clock',36.577615,136.649507,13,5,.64]
];
export function formalPools(scene){
  const frame=localFrame(scene.center),out=new Map();
  if(!frame)return out;
  for(const [id,lat,lon,l,w,jet] of pools){
    const [x,z]=frame.toLocal(lat,lon);
    if(Math.max(Math.abs(x),Math.abs(z))>scene.size/2-4)continue;
    for(const body of scene.water){
      if(body.kind!=='pond'||body.rings.length!==1||!pointInPolygon(x,z,body.rings))continue;
      const o=orientedBox(body.rings[0]);
      if(Math.hypot(o.cx-x,o.cz-z)>3.4||Math.abs(o.long-l)>l*.12||Math.abs(o.short-w)>w*.19)continue;
      out.set(body,{id,...o,jet});
      break;
    }
  }
  return out;
}

// The view is relative to the mapped pool. Keep the real search origin in
// the scene, and leave a coordinate or an address alone.
export function fountainApproaches(surface){
  for(const p of surface.formalPools?.values()||[]){
    if(p.id!=='ueno-fountain'||!Number.isFinite(p.level))continue;
    (surface.landmarkSites||=[]).push({
      id:p.id,name:'上野恩賜公園 大噴水',names:['上野恩賜公園','上野公園','上野恩賜公園 大噴水','Ueno Park','Ueno Onshi Park'],
      x:p.cx,z:p.cz,height:p.jet,facing:180,view:[-22,40,0,0],buildingIndices:[]
    });
  }
}

// Use the median local grade of the pool rim. A swimming pool or a
// ceremonial basin should not be a stream carved into the hillside.
export function levelBasins(pieces,{orig,heights,wetV,waterLevel,n,step,half}){
  for(const [w,p] of pieces){
    const ring=w.rings[0],perimeter=[...ring,ring[0]],grade=[],cells=[];
    const a=p.long*.6+8;
    const index=x=>Math.max(0,Math.min(n-1,Math.round((x+half)/step)));
    const imin=index(p.cx-a),imax=index(p.cx+a),jmin=index(p.cz-a),jmax=index(p.cz+a);
    for(let j=jmin;j<=jmax;j++)for(let i=imin;i<=imax;i++){
      const x=i*step-half,z=j*step-half,d=distToPolyline(x,z,perimeter);
      const wet=pointInPolygon(x,z,w.rings);
      if(!wet&&d>6.6)continue;
      const k=j*n+i;
      if(!wet&&d<4.4)grade.push(orig[k]);
      cells.push([k,d,wet]);
    }
    if(!grade.length)continue;
    grade.sort((a,b)=>a-b);
    const top=grade[grade.length>>1];
    if(grade[Math.floor(grade.length*.9)]-grade[Math.floor(grade.length*.1)]>3)continue;
    p.level=top-.138;
    for(const [k,d,wet] of cells){
      if(wetV[k]&&(wet||d<step*1.42))waterLevel[k]=p.level;
      if(wet){heights[k]=top-.34;continue;}
      if(wetV[k]&&d>step*1.43)continue;
      const t=Math.max(0,Math.min(1,(d-1.3)/5.3));
      heights[k]=top+(orig[k]-top)*(t*t*(3-2*t))-.245*Math.max(0,1-d/(step*.94));
    }
  }
}
