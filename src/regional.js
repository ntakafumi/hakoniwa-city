import {treeRecords,checkedTrees,speciesArchive} from './city-trees.js';
import {matchStreetTrees} from './street-tree-evidence.js';
// Optional data is always indexed against the unmodified map. Never use a
// coordinate from a previous town or let a missing layer invalidate the map.
import { centroid, pointInPolygon, polygonArea } from './geo.js';
import { matchBuildings } from './mapped-buildings.js';

const cc='https://creativecommons.org/licenses/by/4.0/';
const metres=lat=>111320*Math.cos(lat*Math.PI/180);
export function inRegion(center) {
  return !!center && center[0]>=20 && center[0]<=46 && center[1]>=122 && center[1]<=154;
}
export function meshCode(lat,lon) {
  const a=Math.floor(lat*120),b=Math.floor((lon-100)*80);
  return [Math.floor(a/80),Math.floor(b/80),Math.floor(a/10)%8,Math.floor(b/10)%8,a%10,b%10].join('');
}
// Enumerate intersected Japanese 1 km meshes, centre first. Use integer
// row/column indices across the 2nd-mesh carry (e.g. 09 -> 10).
export function cityMeshes(raw) {
  const [lat,lon]=raw.center, dy=raw.size/222264, dx=raw.size/(2*metres(lat));
  const ids=new Set([meshCode(lat,lon)]);
  for(let a=Math.floor((lat-dy)*120);a<=Math.floor((lat+dy)*120);a++)
    for(let b=Math.floor((lon-dx)*80);b<=Math.floor((lon+dx)*80);b++)
      ids.add(meshCode((a+.5)/120,(b+.5)/80));
  return [...ids];
}

// Elevations are local to the ridge. Only use complete exterior surfaces.
// Keep stepped, sloping and flat components; never bridge a courtyard hole.
function roofPlanes(xml,raw,footprint,height) {
  const [lat,lon]=raw.center,k=metres(lat), faces=[];
  let hi=-Infinity,lo=Infinity,area=0;
  for(const surface of xml.matchAll(/<bldg:RoofSurface\b[^>]*>([\s\S]*?)<\/bldg:RoofSurface>/g)){
    if(surface[1].includes('<gml:interior'))return;
    for(const m of surface[1].matchAll(/<gml:posList[^>]*>([^<]+)</g)){
      const a=m[1].trim().split(/\s+/).map(Number);
      if(a.length<12||a.length>1536||a.length%3||!a.every(Number.isFinite)||faces.length>=256) return;
      const face=[];
      for(let i=0;i<a.length-3;i+=3){
        const x=(a[i+1]-lon)*k, z=(lat-a[i])*111132, h=a[i+2];
        if(Math.max(Math.abs(x),Math.abs(z))>raw.size/2+4)return;
        lo=Math.min(lo,h);hi=Math.max(hi,h);
        face.push([Math.round(x*100)/100,h,Math.round(z*100)/100]);
      }
      area+=polygonArea([face.map(([x,,z])=>[x,z])]);
      faces.push(face);
    }
  }
  const ratio=area/polygonArea([footprint]);
  if(!faces.length||ratio<.87||ratio>1.18||hi-lo>height*.55||height-(hi-lo)<2.3)return;
  for(const face of faces) for(const p of face)p[1]=Math.round((p[1]-hi)*100)/100;
  return faces;
}
export function cityRecords(xml,raw) {
  const [lat,lon]=raw.center, k=metres(lat), result=[];
  for(const match of xml.matchAll(/<bldg:Building\s[^>]*gml:id="([^"]+)"[^>]*>([\s\S]*?)<\/bldg:Building>/g)){
    const [,id,s]=match;
    const geom=s.match(/<bldg:lod0(?:FootPrint|RoofEdge)\b[^>]*>([\s\S]*?)<\/bldg:lod0/);
    const list=geom?.[1].match(/<gml:posList[^>]*>([^<]+)</)?.[1];
    if(!list || list.length>30000) continue;
    const a=list.trim().split(/\s+/).map(Number);
    if(a.length<12 || a.length%3 || !a.every(Number.isFinite)) continue;
    const ring=[];
    for(let i=0;i<a.length;i+=3) ring.push([Math.round((a[i+1]-lon)*k*100)/100,Math.round((lat-a[i])*11113200)/100]);
    if(ring.some(([x,z])=>Math.max(Math.abs(x),Math.abs(z))>raw.size/2+2) || polygonArea([ring])<4) continue;
    const height=Number(s.match(/<bldg:measuredHeight[^>]*>([\d.]+)</)?.[1]);
    const levels=Number(s.match(/<bldg:storeysAboveGround[^>]*>(\d+)</)?.[1]);
    if(height>=2.2 && height<=650) result.push({ring,id,height,roofPlanes:roofPlanes(s,raw,ring,height),...(levels>0 && levels<160 && height>=levels*1.9?{levels}:{})});
  }
  return result;
}
// Adjacent wards sometimes ship identical CityGML objects. Coalesce
// genuine duplicates, but leave conflicting outlines as competing candidates.
export function matchCity(raw,records) {
  const unique=new Map();
  for(const r of records) unique.set(JSON.stringify([r.id,r.ring,r.height]),r);
  const candidates=[...unique.values()];
  const matches=matchBuildings(raw.buildings,candidates);
  const occupied=new Set(matches.values());
  const index=new Map(), bids=new Map();
  const key=(x,z)=>Math.floor(x/12)+','+Math.floor(z/12);
  for(const r of candidates) {
    const [x,z]=centroid(r.ring),k=key(x,z);
    if(!index.has(k)) index.set(k,[]);
    index.get(k).push({x,z,r,area:polygonArea([r.ring])});
  }
  // For simplified map outlines compare sampled areas in both directions.
  // Only a unique, reciprocal match can contribute dimensions.
  for(const b of raw.buildings){
    if(matches.has(b)||b.minHeight>0||!b.rings?.length)continue;
    // Courtyard holes are not necessarily encoded in LOD0 roof edges.
    // Compare just the exteriors, keep the holes in both render and collision
    // data, and never overlay a solid LOD2 roof on an open courtyard.
    const outside=[b.rings[0]],holes=b.rings.length>1;
    const [x,z]=centroid(b.rings[0]),area=polygonArea(outside),scores=[];
    if(area<15) continue;
    for(const dx of [-12,0,12])for(const dz of [-12,0,12]){
      for(const item of index.get(key(x+dx,z+dz))||[]){
        const distance=Math.hypot(x-item.x,z-item.z);
        const limit=area>900?Math.min(6,.11*Math.sqrt(area)):Math.min(3,.21*Math.sqrt(area));
        if(distance>limit||Math.abs(area-item.area)>.37*Math.min(area,item.area))continue;
        const r=item.r,points=b.rings[0].concat(r.ring);
        const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
        const minX=Math.min(...xs),minZ=Math.min(...zs),stepX=(Math.max(...xs)-minX)/24,stepZ=(Math.max(...zs)-minZ)/24;
        let both=0,any=0;
        for(let i=0;i<24;i++)for(let j=0;j<24;j++){
          const u=minX+(i+.5)*stepX,v=minZ+(j+.5)*stepZ;
          const left=pointInPolygon(u,v,outside),right=pointInPolygon(u,v,[r.ring]);
          if(left||right)any++;
          if(left&&right)both++;
        }
        if(any>=80 && both/any>=.48)scores.push({r,ratio:both/any,strict:holes||distance>3});
      }
    }
    if(scores.length!==1||occupied.has(scores[0].r))continue;
    const {r,ratio,strict}=scores[0];
    if(bids.has(r))bids.set(r,null);
    else bids.set(r,{b,ratio,strict});
  }
  for(const [r,bid] of bids)if(bid&&bid.ratio>=(bid.strict?.82:.69)){
    matches.set(bid.b,{...r,roofPlanes:!bid.strict&&bid.ratio>=.84?r.roofPlanes:undefined,overlap:Math.round(bid.ratio*100)/100});
  }
  return raw.buildings.flatMap((b,i)=>{
    const r=matches.get(b);
    return r ? [{i,id:r.id,height:r.height,levels:r.levels,...(r.roofPlanes?{planes:r.roofPlanes,outline:r.ring}:{}),source:r.source,overlap:r.overlap}] : [];
  });
}
async function checked(url,signal) {
  const r=await fetch(url,{signal,credentials:'omit'});
  if(!r.ok) throw new Error(String(r.status));
  return r;
}
async function cityLayer(raw,signal) {
  const codes=cityMeshes(raw);
  // Centre first, then the tiles covering the most local building centres.
  // A sliver on a ward boundary must not displace a whole neighbourhood.
  const density=new Map(codes.map(k=>[k,0])),[lat,lon]=raw.center;
  for(const b of raw.buildings){
    const [x,z]=centroid(b.rings[0]);
    const k=meshCode(lat-z/111132,lon+x/metres(lat));
    if(density.has(k))density.set(k,density.get(k)+1);
  }
  const primary=codes[0];
  codes.sort((a,b)=>a===b?0:a===primary?-1:b===primary?1:density.get(b)-density.get(a));
  const result=await (await checked('https://api.plateauview.mlit.go.jp/datacatalog/citygml/m:'+codes.join(','),signal)).json();
  const files=[];
  for(const c of result.cities||[]){
    const dictionary=c.metadataZipUrls?.find(u=>/^https:\/\/assets\.cms\.plateau\.reearth\.io\/assets\/[\w./-]+_codelists\.zip$/.test(u));
    for(const layer of ['bldg','veg'])for(const f of c.files?.[layer]||[]){
      if(!codes.includes(String(f.code))||!Number.isSafeInteger(f.fileSize)||f.fileSize<1||
        f.fileSize>(layer==='bldg'?CITY_FILE_BYTES:30000000)||
        !/^https:\/\/assets\.cms\.plateau\.reearth\.io\/assets\/[\w./-]+\.gml$/.test(f.url))continue;
      files.push({...f,layer,dictionary,name:c.cityName,year:c.year,ward:c.cityCode||c.cityName});
    }
  }
  const records=[],trees=[],sources=[],seen=new Set(),dictionaries=new Map();
  let budget=360000000,plantBudget=42000000;
  files.sort((a,b)=>codes.indexOf(String(a.code))-codes.indexOf(String(b.code))||
    (a.layer===b.layer?0:a.layer==='bldg'?-1:1)||b.year-a.year||b.features-a.features);
  for(const f of files){
    if(signal.aborted)break;
    const planting=f.layer==='veg',key=f.ward+'/'+f.code+'/'+f.layer;
    if(seen.has(key)||seen.has(f.url)||f.fileSize>budget||(planting&&f.fileSize>plantBudget))continue;
    budget-=f.fileSize;
    if(planting)plantBudget-=f.fileSize;
    try{
      const part=await cityFile(f,raw,signal);
      if(!part?.length)continue;
      seen.add(key);seen.add(f.url);
      const source=f.name+' '+f.year+' '+f.code+(planting?' veg':'');
      sources.push({source,url:f.url});
      if(!planting){
        for(const r of part)records.push({...r,source});
        continue;
      }
      // A failed dictionary request must not discard valid positions.
      if(f.dictionary&&!dictionaries.has(f.dictionary)&&budget>=2000000&&plantBudget>=2000000&&part.some(p=>p.code)){
        budget-=2000000;plantBudget-=2000000;
        dictionaries.set(f.dictionary,new Map());
        try{
          const dict=await fetchSpecies(f.dictionary,signal);
          if(dict?.size){
            dictionaries.set(f.dictionary,dict);
            sources.push({source:f.name+' '+f.year+' codelists',url:f.dictionary});
          }
        }catch{ /* keep codes as codes */ }
      }
      const dict=dictionaries.get(f.dictionary);
      for(const r of part){
        const name=r.code&&dict?.get(r.code);
        trees.push({...r,...(name?{species:name}:{}),source});
      }
    }catch{ /* keep the neighbouring files */ }
  }
  const rows=matchCity(raw,records),vegetation=checkedTrees(trees,raw.size);
  const labels=[...new Set(sources.map(s=>s.source.replace(/ veg$/,'')).filter(q=>!q.endsWith(' codelists')))];
  if(rows.length||vegetation.length)return {rows,...(vegetation.length?{vegetation}:{}),sources,fetched:new Date().toISOString(),
    credit:{text:'PLATEAU '+labels.join(', ')+(vegetation.length?' / 植生を含む':'')+' (加工 / adapted, CC BY 4.0)',link:'https://docs.plateauview.mlit.go.jp/datasets/citygml/'}};
}
async function fetchSpecies(url,signal){
  const response=await checked(url,signal);
  const reader=response.body.getReader(),limit=2000000,out=new Uint8Array(limit);
  let offset=0;
  try{
    while(!signal.aborted){
      const {done,value}=await reader.read();
      if(done)return speciesArchive(out.subarray(0,offset));
      if(offset+value.byteLength>limit)break;
      out.set(value,offset);offset+=value.byteLength;
    }
    await reader.cancel();
  }finally{reader.releaseLock();}
}
// The catalogue sizes and download budget are in bytes, not UTF-16 code
// units. A dense 1 km tile may exceed 120 MB. Keep at most one unfinished
// building. Discard enormous records and appearance tables before decoding
// any coordinate arrays. The 360 MB total opt-in transfer cap is unchanged.
const CITY_FILE_BYTES=180000000;
const MAX_OBJECT_CHARS=9*1024*1024;
export async function readCityStream(body,raw,signal,maxBytes=CITY_FILE_BYTES,layer='bldg') {
  const reader=body.getReader(),decoder=new TextDecoder(),rows=[];
  const planting=layer==='veg',parse=planting?treeRecords:cityRecords;
  const tag=planting?'veg:SolitaryVegetationObject':'bldg:Building';
  const open='<'+tag,close='</'+tag+'>';
  let pending='',length=0,done=false,search=0,inside=false;
  let turn=performance.now();
  function ingest(chunk){
    pending+=chunk;
    while(true){
      if(!inside){
        const start=pending.indexOf(open,search);
        if(start<0){
          pending=pending.slice(1-open.length);search=0;return;
        }
        if(start+open.length===pending.length){
          pending=pending.slice(start);search=0;return;
        }
        if(!/\s/.test(pending[start+open.length])){search=start+open.length;continue;}
        pending=pending.slice(start);inside=true;search=open.length;
      }
      const end=pending.indexOf(close,search);
      if(end<0){
        if(pending.length>MAX_OBJECT_CHARS){
          inside=false;pending=pending.slice(1-open.length);search=0;return;
        }
        search=Math.max(open.length,pending.length-close.length+1);
        return;
      }
      const next=end+close.length;
      // A missing end tag should not hide a subsequent, valid feature.
      const valid=pending.lastIndexOf(open,end);
      const start=valid>0&&/\s/.test(pending[valid+open.length])?valid:0;
      if(next-start<=MAX_OBJECT_CHARS){
        for(const record of parse(pending.slice(start,next),raw))rows.push(record);
      }
      pending=pending.slice(next);inside=false;search=0;
    }
  }
  try{
    while(!done){
      if(signal?.aborted)return;
      const r=await reader.read();done=r.done;
      if(done){ingest(decoder.decode());break;}
      length+=r.value.byteLength;
      if(length>maxBytes)return;
      for(let i=0;i<r.value.length;i+=65536){
        if(signal?.aborted)return;
        ingest(decoder.decode(r.value.subarray(i,i+65536),{stream:true}));
        // Cached fetches can resolve many reads in a single task. Leave
        // time for input and progress UI even on a very fast connection.
        if(performance.now()-turn>=13){
          await new Promise(resolve=>setTimeout(resolve,0));turn=performance.now();
        }
      }
    }
    if(!signal?.aborted)return rows;
  }finally{
    if(!done)try{await reader.cancel();}catch{}
    reader.releaseLock();
  }
}
async function cityFile(f,raw,signal) {
  const response=await checked(f.url,signal);
  return readCityStream(response.body,raw,signal,Math.min(CITY_FILE_BYTES,f.fileSize),f.layer);
}

// One robust colour estimate per roof. No photos are stored in the scene.
export function roofSamples(raw,sample) {
  const rows=[];
  raw.buildings.forEach((b,i)=>{
    const [x,z]=centroid(b.rings[0]), pixels=[];
    for(let j=-3;j<=3;j++) for(let k=-3;k<=3;k++){
      const u=x+j*.85,v=z+k*.85;
      if(!pointInPolygon(u,v,b.rings)) continue;
      const p=sample(u,v);
      if(!p||p[3]<230||p[1]>Math.max(p[0],p[2])*1.19||Math.max(...p.slice(0,3))<38) continue;
      pixels.push(p);
    }
    if(pixels.length<12) return;
    const roof='#'+[0,1,2].map(c=>pixels.map(p=>p[c]).sort((a,b)=>a-b)[pixels.length>>1].toString(16).padStart(2,'0')).join('');
    rows.push({i,roof});
  });
  return rows;
}
// Roadside ground candidates only. A neutral surface with some local
// contrast can support a bay. Coloured grass and strong shadow cannot.
export function groundHints(size,sample){
  const paved=[],green=[];
  for(let x=-size/2+2;x<size/2;x+=4)for(let z=-size/2+2;z<size/2;z+=4){
    let count=0,neutral=0,plants=0,lo=255,hi=0;
    for(const dx of [-1.4,-.5,.5,1.4])for(const dz of [-1.4,-.5,.5,1.4]){
      const p=sample(x+dx,z+dz);
      if(!p||p[3]<230)continue;
      const [r,g,b]=p,l=(r+g+b)/3;
      if(g>45&&g>r*1.08&&g>b*1.13)plants++;
      if(l>53&&l<186&&Math.max(r,g,b)-Math.min(r,g,b)<19)neutral++;
      lo=Math.min(lo,l);hi=Math.max(hi,l);count++;
    }
    if(count<14)continue;
    const id=Math.floor((x+size/2)/4)+Math.ceil(size/4)*Math.floor((z+size/2)/4);
    if(plants>=7)green.push(id);
    else if(neutral>=12&&hi-lo>22&&hi-lo<156)paved.push(id);
  }
  return {paved,green};
}
async function orthoLayer(raw,signal) {
  const [lat,lon]=raw.center, zoom=raw.size>600?16:17, n=2**zoom;
  const x=(lon+180)*n/360, y=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*n/2;
  const scale=n/(360*metres(lat)), d=raw.size*scale/2;
  const tiles=new Map(), queue=[];
  for(let a=Math.floor(x-d);a<=Math.floor(x+d);a++) for(let b=Math.floor(y-d);b<=Math.floor(y+d);b++) queue.push([a,b]);
  async function worker(){
    while(queue.length&&!signal.aborted) {
      const [a,b]=queue.shift();
      try {
        const res=await checked('https://tile.plateauview.mlit.go.jp/tiles/plateau-ortho-2023/'+zoom+'/'+a+'/'+b+'.png',signal);
        const img=await createImageBitmap(await res.blob());
        const canvas=document.createElement('canvas'); canvas.width=canvas.height=256;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(img,0,0,256,256);img.close();
        tiles.set(a+','+b,ctx.getImageData(0,0,256,256).data);
      } catch { /* holes do not invalidate other tiles */ }
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  const sample=(u,v)=>{
    const px=Math.floor((x+u*scale)*256), py=Math.floor((y+v*scale)*256);
    const pos=((py%256)*256+px%256)*4;
    return tiles.get((px>>8)+','+(py>>8))?.subarray(pos,pos+4);
  };
  const rows=roofSamples(raw,sample);
  const vegetation=[];
  for(let u=-raw.size/2+4;u<raw.size/2-3;u+=6) for(let v=-raw.size/2+4;v<raw.size/2-3;v+=6){
    let green=0;
    for(const du of [-1.5,0,1.5]) for(const dv of [-1.5,0,1.5]){
      const p=sample(u+du,v+dv);
      if(p && p[3]>230 && p[1]>40 && p[1]>1.12*p[0] && p[1]>1.18*p[2]) green++;
    }
    if(green>=7) vegetation.push([u,v]);
  }
  if(rows.length||vegetation.length) return {rows,vegetation,fetched:new Date().toISOString(),hints:groundHints(raw.size,sample),credit:{text:'PLATEAU-Ortho 2023 / 国土地理院 (屋根色と植生を推定 / adapted, CC BY 4.0)',link:'https://docs.plateauview.mlit.go.jp/datasets/ortho/'}};
}
export async function regionalData(raw,options,loaders={plateau:cityLayer,aerial:orthoLayer}) {
  if(!inRegion(raw.center)||!Array.isArray(raw.buildings))return {};
  const result={};
  await Promise.all(Object.entries(loaders).map(async ([key,load])=>{
    if(!options[key]) return;
    const control=new AbortController();
    const timer=setTimeout(()=>control.abort(),key==='aerial'?18000:95000);
    try {
      const layer=await load(raw,control.signal);
      if(layer?.rows?.length || layer?.vegetation?.length) result[key]=layer;
    } catch { /* unavailable, blocked or malformed */ }
    finally { clearTimeout(timer); }
  }));
  return result;
}
export function prepareRegion(raw,options) {
  const layers=raw.regional;
  const restricted=/open[- ]meteo/i;
  const skip=options.commercial && restricted.test([raw.terrain?.source,raw.terrain?.link].join(' '));
  const result={...raw,buildings:raw.buildings.slice(),terrain:skip?null:raw.terrain,
    dataSources:{},
    credits:(raw.credits||[]).filter(c=>!skip||!restricted.test(c.text))};
  let count=0;
  for(const key of ['plateau','points','aerial']){
    const layer=layers?.[key];
    if(!options[key]||!Array.isArray(layer?.rows)||!layer.credit?.text||!inRegion(raw.center)) continue;
    let used=0;
    for(const row of layer.rows) {
      const b=result.buildings[row?.i];
      if(!b||!Number.isInteger(row.i)) continue;
      if(key==='aerial'){
        if(!/^#[0-9a-f]{6}$/i.test(row.roof)) continue;
        result.buildings[row.i]={...b,roofSample:row.roof};
      } else {
        if((b.heightSource && b.heightSource!=='tile')||!Number.isFinite(row.height)||row.height<2.2||row.height>650) continue;
        const levels=Number.isInteger(row.levels)&&row.levels>0&&row.levels<160?row.levels:undefined;
        result.buildings[row.i]={...b,height:row.height,heightSource:key,cityLevels:levels,cityId:key==='plateau'?row.id:undefined,
          evidence:{dataset:row.source??null,overlap:row.overlap??null,points:row.samples??null},cityRoof:validatedRoof(row,b,raw.size)};
      }
      used++;
    }
    if(key==='plateau'&&Array.isArray(layer.vegetation)){
      result.plateauTrees=checkedTrees(layer.vegetation,raw.size);
      used+=result.plateauTrees.length;
    }
    if(key==='aerial' && Array.isArray(layer.vegetation)){
      result.aerialTrees=layer.vegetation.filter(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<raw.size/2)).slice(0,5000);
      used+=result.aerialTrees.length;
    }
    if(key==='aerial' && Array.isArray(layer.hints?.paved) && Array.isArray(layer.hints.green)){
      // Neutral pixels are a weak surface clue, especially in winter.
      // A mapped tree wins over an apparent patch of grey in its cell.
      const stride=Math.ceil(raw.size/4),total=stride*stride;
      const ids=list=>new Set(list.slice(0,total).filter(q=>Number.isInteger(q)&&q>=0&&q<total));
      const paved=ids(layer.hints.paved),green=ids(layer.hints.green);
      for(const id of green)paved.delete(id);
      const protect=(x,z)=>paved.delete(Math.floor((x+raw.size/2)/4)+stride*Math.floor((z+raw.size/2)/4));
      for(const p of result.plateauTrees||[])protect(p.x,p.z);
      for(const p of raw.trees||[])if(Array.isArray(p))protect(...p);
      result.groundHints={paved:[...paved],green:[...green]};
      used+=paved.size+green.size;
    }
    if(used){
      result.credits.push(layer.credit);count++;
      (result.dataSources||={})[key]={credit:layer.credit,sources:layer.sources||[],fetched:layer.fetched??null,imported:layer.imported??null};
    }
  }
  // Unlike live regional requests, this optional inventory is an offline
  // clipped layer and must match its original map centre and dimensions.
  const street=layers?.streetTrees;
  if(options.streetTrees!==false&&street?.credit?.text&&Array.isArray(street.center)&&
    street.center.length===2&&street.center.every((v,i)=>Number.isFinite(v)&&Math.abs(v-raw.center[i])<1e-7)&&street.size===raw.size){
    const evidence=matchStreetTrees(result.plateauTrees||[],street.vegetation,raw.size);
    if(evidence.stats.records){
      result.plateauTrees=evidence.plateau;
      result.streetTreeRoots=evidence.additions;
      result.streetTreeEvidence=evidence.stats;
      result.credits.push(street.credit);count++;
      result.dataSources.streetTrees={credit:street.credit,sources:street.sources||[],fetched:street.fetched??null,imported:street.imported??null};
    }
  }
  if(count) result.credits.push({text:'CC BY 4.0',link:cc});
  return result;
}


// Bound imported JSON before allocating any draw buffers.
function validatedRoof(row,b,size){
  if(!Array.isArray(row.planes)||!row.planes.length||row.planes.length>256||b.rings.length!==1) return;
  if(!Array.isArray(row.outline)||row.outline.length<4||row.outline.length>1024) return;
  const [cx,cz]=centroid(b.rings[0]);
  const limit=Math.max(...b.rings[0].map(([x,z])=>Math.hypot(x-cx,z-cz)))+3;
  const valid=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x-cx,z-cz)<limit&&Math.max(Math.abs(x),Math.abs(z))<size/2+4;
  if(!row.outline.every(p=>Array.isArray(p)&&valid(p[0],p[1])))return;
  if(!row.planes.every(f=>Array.isArray(f)&&f.length>=3&&f.length<=512&&f.every(p=>Array.isArray(p)&&valid(p[0],p[2])&&Number.isFinite(p[1])&&p[1]<=0&&row.height+p[1]>=2.2)))return;
  return {planes:row.planes,outline:row.outline};
}
