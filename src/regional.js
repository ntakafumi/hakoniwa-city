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
    if(matches.has(b)||b.minHeight>0||b.rings.length!==1)continue;
    const [x,z]=centroid(b.rings[0]),area=polygonArea(b.rings),scores=[];
    if(area<15) continue;
    for(const dx of [-12,0,12])for(const dz of [-12,0,12]){
      for(const item of index.get(key(x+dx,z+dz))||[]){
        if(Math.hypot(x-item.x,z-item.z)>Math.min(3,.21*Math.sqrt(area))||Math.abs(area-item.area)>.37*Math.min(area,item.area))continue;
        const r=item.r,points=b.rings[0].concat(r.ring);
        const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
        const minX=Math.min(...xs),minZ=Math.min(...zs),stepX=(Math.max(...xs)-minX)/24,stepZ=(Math.max(...zs)-minZ)/24;
        let both=0,any=0;
        for(let i=0;i<24;i++)for(let j=0;j<24;j++){
          const u=minX+(i+.5)*stepX,v=minZ+(j+.5)*stepZ;
          const left=pointInPolygon(u,v,b.rings),right=pointInPolygon(u,v,[r.ring]);
          if(left||right)any++;
          if(left&&right)both++;
        }
        if(any>=80 && both/any>=.48)scores.push({r,ratio:both/any});
      }
    }
    if(scores.length!==1||occupied.has(scores[0].r))continue;
    const {r,ratio}=scores[0];
    if(bids.has(r))bids.set(r,null);
    else bids.set(r,{b,ratio});
  }
  for(const [r,bid] of bids)if(bid&&bid.ratio>=.69){
    matches.set(bid.b,{...r,roofPlanes:bid.ratio>=.84?r.roofPlanes:undefined,overlap:Math.round(bid.ratio*100)/100});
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
  const result=await (await checked('https://api.plateauview.mlit.go.jp/datacatalog/citygml/m:'+codes.join(','),signal)).json();
  const files=result.cities.flatMap(c=>(c.files?.bldg||[]).map(f=>({...f,name:c.cityName,year:c.year})))
    .filter(f=>codes.includes(String(f.code)) && f.fileSize<=120000000 && /^https:\/\/assets\.cms\.plateau\.reearth\.io\/assets\/.*\.gml$/.test(f.url));
  const records=[],sources=[],seen=new Set();
  let budget=360000000;
  files.sort((a,b)=>codes.indexOf(String(a.code))-codes.indexOf(String(b.code))||b.year-a.year||b.features-a.features);
  for(const f of files){
    if(signal.aborted) break;
    const key=f.name+'/'+f.code;
    if(seen.has(key)||f.fileSize>budget)continue;
    budget-=f.fileSize;
    try{
      const part=await cityFile(f,raw,signal);
      if(!part?.length)continue;
      seen.add(key);
      const source=f.name+' '+f.year+' '+f.code;
      sources.push({source,url:f.url});
      for(const r of part) records.push({...r,source});
    }catch{ /* keep the neighbouring files */ }
  }
  const rows=matchCity(raw,records);
  if(rows.length) return {rows,sources,credit:{text:'PLATEAU '+sources.map(s=>s.source).join(', ')+' (加工 / adapted, CC BY 4.0)',link:'https://docs.plateauview.mlit.go.jp/datasets/citygml/'}};
}
async function cityFile(f,raw,signal) {
  const response=await checked(f.url,signal);
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
  let tail='',length=0;
  const records=[];
  while(true) {
    const {value,done}=await reader.read();
    if(done) break;
    length+=value.length;
    if(length>125000000){await reader.cancel();return;}
    tail+=value;
    const end=tail.lastIndexOf('</bldg:Building>');
    if(end<0) continue;
    const split=end+'</bldg:Building>'.length;
    for(const record of cityRecords(tail.slice(0,split),raw)) records.push(record);
    tail=tail.slice(split);
  }
  return records;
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
  if(rows.length||vegetation.length) return {rows,vegetation,hints:groundHints(raw.size,sample),credit:{text:'PLATEAU-Ortho 2023 / 国土地理院 (屋根色と植生を推定 / adapted, CC BY 4.0)',link:'https://docs.plateauview.mlit.go.jp/datasets/ortho/'}};
}
export async function regionalData(raw,options,loaders={plateau:cityLayer,aerial:orthoLayer}) {
  if(!inRegion(raw.center)||!raw.buildings?.length) return {};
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
        if(b.heightSource||!Number.isFinite(row.height)||row.height<2.2||row.height>650) continue;
        const levels=Number.isInteger(row.levels)&&row.levels>0&&row.levels<160?row.levels:undefined;
        result.buildings[row.i]={...b,height:row.height,heightSource:key,cityLevels:levels,cityId:row.id,cityRoof:validatedRoof(row,b,raw.size)};
      }
      used++;
    }
    if(key==='aerial' && Array.isArray(layer.vegetation)){
      result.aerialTrees=layer.vegetation.filter(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<raw.size/2)).slice(0,5000);
      used+=result.aerialTrees.length;
    }
    if(key==='aerial' && Array.isArray(layer.hints?.paved) && Array.isArray(layer.hints.green)){
      result.groundHints=layer.hints;
    }
    if(used){result.credits.push(layer.credit);count++;}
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
