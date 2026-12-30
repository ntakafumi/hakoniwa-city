import {validObservedRoadWidths} from './road-width-evidence.js';
// Local metres. Distances are to the actual point, centreline or footprint,
// not to the centroid. Bounds include their edges and respect courtyards.
import { pointInPolygon, distToSegment } from './geo.js';
import {localFrame} from './coordinates.js';
import {compactKey,buildingKeys,buildingEvidence,siteByBuilding} from './feature-evidence.js';

const pair=p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite);
const EPS=1e-7;
const inside=([x,z],[l,a,r,b])=>x>=l-EPS&&x<=r+EPS&&z>=a-EPS&&z<=b+EPS;
const overlaps=([l,a,r,b],[x,y,u,v])=>l<=u+EPS&&r>=x-EPS&&a<=v+EPS&&b>=y-EPS;
const paths=g=>g.type==='Point'?[[g.coordinates]]:g.type==='LineString'?[g.coordinates]:g.coordinates;

export function extentOf(g){
  let l=Infinity,a=Infinity,r=-Infinity,b=-Infinity;
  for(const path of paths(g))for(const [x,z] of path){
    l=Math.min(l,x);a=Math.min(a,z);r=Math.max(r,x);b=Math.max(b,z);
  }
  return [l,a,r,b];
}

function cuts([x,z],[u,v],box){
  let from=0,to=1;
  for(const [p,d,lo,hi] of [[x,u-x,box[0],box[2]],[z,v-z,box[1],box[3]]]){
    if(!d){if(p<lo-EPS || p>hi+EPS)return false;continue;}
    const a=(lo-p)/d,b=(hi-p)/d;
    from=Math.max(from,Math.min(a,b));to=Math.min(to,Math.max(a,b));
    if(from>to+EPS)return false;
  }
  return true;
}

export function intersects(g,box){
  if(g.type==='Point')return inside(g.coordinates,box);
  const polygon=g.type==='Polygon';
  if(polygon&&pointInPolygon(box[0],box[1],g.coordinates))return true;
  for(const path of paths(g)){
    if(inside(path[0],box))return true;
    for(let j=polygon?0:1;j<path.length;j++)if(cuts(path[j?j-1:path.length-1],path[j],box))return true;
  }
  return false;
}

export function distanceTo(g,[x,z]){
  if(g.type==='Point')return Math.hypot(g.coordinates[0]-x,g.coordinates[1]-z);
  const polygon=g.type==='Polygon';
  if(polygon&&pointInPolygon(x,z,g.coordinates))return 0;
  let d=Infinity;
  for(const path of paths(g))for(let j=polygon?0:1;j<path.length;j++){
    const [ax,az]=path[j?j-1:path.length-1], [bx,bz]=path[j];
    d=Math.min(d,distToSegment(x,z,ax,az,bx,bz));
  }
  return d;
}

// Lazily constructed; normal walking does not allocate or update the index.
export function createSpatialIndex(world) {
  const {scene,surface}=world, frame=localFrame(scene.center);
  const keys=buildingKeys(scene,frame),sites=siteByBuilding(surface||{landmarkSites:scene.modelRecords});
  const table=new Map(), buckets=new Map(),wide=[],layers=new Map();
  const cell=32,floor=x=>Math.floor(x/cell);
  const visit=(box,fn)=>{
    const [l,t,r,b]=box.map(floor);
    if(![l,t,r,b].every(Number.isSafeInteger)||(r-l+1)*(b-t+1)>256)return false;
    for(let i=l;i<=r;i++)for(let j=t;j<=b;j++)fn(i+','+j);
    return true;
  };
  function add(layer,index,kind,geometry,fields,identity){
    const box=extentOf(geometry);
    if(!box.every(Number.isFinite))return;
    const key=identity?.key||layer+':'+index;
    if(table.has(key))throw new Error('Duplicate feature key: '+key);
    const center=[(box[0]+box[2])*.5,(box[1]+box[3])*.5];
    const feature={key,layer,index,kind:kind||'unknown',geometry,box,center,
      latLon:frame?.toLatLon(...center)??null,identity:identity?.identity||'scene',
      osm:identity?.osm??null,plateau:identity?.plateau??null,fields};
    table.set(key,feature);
    layers.set(layer,(layers.get(layer)||0)+1);
    if(!visit(box,cell=>{
      if(!buckets.has(cell))buckets.set(cell,[]);
      buckets.get(cell).push(feature);
    }))wide.push(feature);
  }
  const field=(value,unit,source,method,status)=>({value,unit,source,method,status,accuracy:null,
    fetched:source==='tile'?scene.mapInfo?.fetched??null:source==='osm'?scene.osm?.fetched??null:null});
  const source=scene.mapInfo?.schema==='OpenMapTiles'?'tile':'input';
  const polygon=rings=>({type:'Polygon',coordinates:rings});
  const line=points=>({type:'LineString',coordinates:points});
  scene.buildings.forEach((b,i)=>{
    const fields=buildingEvidence(scene,b,sites.get(i));
    add('building',i,fields.kind.value,polygon(b.rings),fields,keys[i]);
  });
  for(const layer of ['area','water']){
    (layer==='water'?scene.water:scene.areas)?.forEach((a,i)=>{
      if(!a.rings?.length)return;
      add(layer,i,a.kind,polygon(a.rings),{kind:field(a.kind,null,'rule','classification','derived')});
    });
  }
  const widthEvidence=new Map(validObservedRoadWidths(scene).map(e=>[e.roadIndex,e]));
  scene.roads?.forEach((r,i)=>{
    const exact=r.widthSource==='map';
    const fields={kind:field(r.kind,null,'rule','classification','derived'),
      width:field(r.width,'m',exact?source:'rule',r.widthSource||'preset',exact?'provided':'estimated')};
    const observed=widthEvidence.get(i);
    if(observed && observed.source==='osm' && observed.renderedWidth===r.width)
      fields.observedWidth={...field(observed.observedWidth,'m','osm',observed.method,'recorded'),
        ...observed,value:observed.observedWidth,status:'recorded'};
    if(r.laneCount)fields.lanes=field(r.laneCount,'lane',source,'lanes','provided');
    if(r.bridge)fields.bridge=field(true,null,source,'bridge','provided');
    add('road',i,r.kind,line(r.points),fields);
  });
  scene.transport?.forEach((r,i)=>{
    if(r.points?.length<2)return;
    const fields={};
    for(const k of ['class','subclass','layer','brunnel','oneway','lanes','width','surface']){
      if(r[k]!=null && r[k]!=='')fields[k]=field(r[k],k==='width'?'m':null,source,'source-network','provided');
    }
    if(r.tidal===true&&Number.isSafeInteger(r.tidalWay)){
      fields.tidal={...field(true,null,'osm','tidal=yes','provided'),id:r.tidalWay,
        reference:'https://www.openstreetmap.org/way/'+r.tidalWay};
    }
    if(r.oceanFord===true)fields.oceanFord=field(true,null,'geometry','submerged-ford','derived');
    add('transport',i,r.class,line(r.points),fields);
  });
  scene.pois?.forEach((p,i)=>{
    const src=p.osmId?'osm':source;
    const fields={kind:field(p.class,null,src,'class','provided')};
    if(p.name)fields.name=field(p.name,null,src,'name','provided');
    add('poi',i,p.class,{type:'Point',coordinates:[p.x,p.z]},fields);
  });

  function search(options={}){
    const {at=[0,0],radius=null,bounds=null,layer=null,kind=null,attribute='height',
      source=null,status=null,min=null,max=null,where={},includeEstimated=true,limit=Infinity}=options;
    if(!pair(at) || (radius!==null&&(!Number.isFinite(radius)||radius<0)) ||
      (bounds!==null&&(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||bounds[2]<bounds[0]||bounds[3]<bounds[1])) ||
      (min!==null&&!Number.isFinite(min))||(max!==null&&!Number.isFinite(max))||
      (min!=null&&max!=null&&min>max)||!(limit===Infinity||Number.isSafeInteger(limit)&&limit>=0))
      throw new RangeError('Invalid query bounds');
    const box=radius==null?bounds:[at[0]-radius-EPS,at[1]-radius-EPS,at[0]+radius+EPS,at[1]+radius+EPS];
    const nearby=new Set(wide);
    const subset=box && visit(box,c=>{for(const f of buckets.get(c)||[])nearby.add(f)});
    const hits=[];
    let excluded=0;
    const pairs=Object.entries(where);
    for(const f of subset?nearby:table.values()){
      if(layer&&f.layer!==layer || kind&&f.kind!==kind || box&&!overlaps(f.box,box))continue;
      if(bounds&&(!overlaps(f.box,bounds)||!intersects(f.geometry,bounds)))continue;
      const v=f.fields[attribute];
      if((source&&v?.source!==source)||(status&&v?.status!==status))continue;
      if((min!==null||max!==null)&&(!Number.isFinite(v?.value)||(min!=null&&v.value<min)||(max!=null&&v.value>max)))continue;
      if(pairs.some(([k,x])=>(k==='kind'?f.kind:f.fields[k]?.value)!==x))continue;
      const distance=distanceTo(f.geometry,at);
      if(radius!=null && distance>radius+EPS)continue;
      if(!includeEstimated && v?.status==='estimated'){excluded++;continue;}
      hits.push({feature:f,distance});
    }
    hits.sort((a,b)=>a.distance-b.distance||(a.feature.key<b.feature.key?-1:a.feature.key>b.feature.key?1:0));
    return {hits:hits.slice(0,limit),total:hits.length,excluded};
  }
  // Guard saved selections against a reused source ID or changed geometry.
  // This content label is for reproducibility, not for file authentication.
  let label;
  function revision(){
    if(!label)label=compactKey(JSON.stringify([scene.center,scene.size,scene.mapInfo?.revision??null,
      scene.terrain?.heights||null,scene.terrain?.minElevation??null,
      [...table.values()].map(f=>[f.key,f.kind,f.geometry.coordinates,...Object.entries(f.fields).map(
        ([name,v])=>[name,v.value,v.source,v.method])])]));
    return label;
  }
  return {search,revision,layers:Object.fromEntries(layers),get:key=>table.get(key)||null,
    size:table.size,reference:frame};
}
