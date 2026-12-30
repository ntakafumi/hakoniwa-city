// A tree in a PLATEAU vegetation file is a single point (LOD0).
// The vertices of its optional 3D crown are NOT additional trees.
// A species code is meaningful only against the producing city's dictionary.
const pointTag=/<(?:uro:lod0Geometry|veg:lod0Geometry)\b[^>]*>([\s\S]*?)<\/(?:uro:lod0Geometry|veg:lod0Geometry)>/;
const validName=/^[\p{L}\p{M}\p{N}ー・ 　()（）.-]{1,64}$/u;
const validKey=/^[\w.:-]{1,96}$/;
const centimetres=n=>Math.round(n*100)/100;
const decoder=new TextDecoder();
export function readSpecies(xml) {
  const dict=new Map();
  if(typeof xml!=='string'||xml.length>512000)return dict;
  for(const m of xml.matchAll(/<gml:Definition\b[^>]*>([\s\S]*?)<\/gml:Definition>/g)){
    const label=m[1].match(/<gml:description>([^<]+)</)?.[1]?.trim();
    const key=m[1].match(/<gml:name>([^<]+)</)?.[1]?.trim();
    if(key&&label&&validKey.test(key)&&validName.test(label))dict.set(key,label);
  }
  return dict;
}
export async function speciesArchive(bytes) {
  // Only inspect the one species dictionary. Do not extract files to disk.
  if(!bytes?.byteLength||bytes.byteLength>2000000)return new Map();
  const {unzipSync}=await import('three/addons/libs/fflate.module.js');
  let taken=false;
  const entries=unzipSync(bytes,{filter:f=>{
    if(taken||!/(^|\/)SolitaryVegetationObject_species\.xml$/.test(f.name)||
      f.originalSize>512000||f.originalSize<1)return false;
    taken=true;return true;
  }});
  const entry=Object.values(entries)[0];
  return entry?readSpecies(decoder.decode(entry)):new Map();
}
export function treeForm(name) {
  // Visual proxies, never a replacement for the recorded taxon in an export.
  if(!name)return 'broadleaf';
  if(/イチョウ|銀杏/.test(name))return 'ginkgo';
  if(/ケヤキ|欅/.test(name))return 'zelkova';
  if(/サクラ|ザクラ|ソメイヨシノ|桜/.test(name))return 'sakura';
  if(/マツ$|マツ[（(]|松$/.test(name))return 'pine';
  if(/ヤナギ|柳/.test(name))return 'willow';
  if(/カエデ|モミジ$|楓/.test(name))return 'maple';
  if(/ヒノキ|スギ|メタセコイア|モミ$|サワラ|杉/.test(name))return 'conifer';
  if(/クスノキ|スダジイ|マテバシイ|シラカシ|樟/.test(name))return 'camphor';
  return 'broadleaf';
}
function metric(xml,key,limit) {
  const m=xml.match(new RegExp('<veg:'+key+'\\b([^>]*)>([^<]{1,22})<'));
  if(!m)return;
  const unit=m[1].match(/\buom="([^"]+)"/)?.[1];
  const scale=unit==='m'?1:unit==='cm'?.01:unit==='mm'?.001:0;
  const n=Number(m[2])*scale;
  if(n>0&&n<=limit)return Math.round(1000*n)/1000;
}
export function treeRecords(xml,raw) {
  const [lat,lon]=raw.center,k=111320*Math.cos(lat*Math.PI/180),rows=[];
  for(const m of xml.matchAll(/<veg:SolitaryVegetationObject\s[^>]*gml:id="([^"]+)"[^>]*>([\s\S]*?)<\/veg:SolitaryVegetationObject>/g)){
    const [,id,body]=m;
    const point=body.match(pointTag)?.[1]?.match(/<gml:pos\b[^>]*>([^<]{1,120})</)?.[1];
    if(!point||!validKey.test(id))continue;
    const a=point.trim().split(/\s+/).map(Number);
    if(a.length<2||a.length>3||!a.every(Number.isFinite))continue;
    const x=centimetres((a[1]-lon)*k),z=centimetres((lat-a[0])*111132);
    if(Math.max(Math.abs(x),Math.abs(z))>=raw.size/2-1)continue;
    const row={id,x,z};
    const name=body.match(/<veg:species\b([^>]*)>([^<]+)</);
    const code=name?.[2].trim();
    if(code&&validKey.test(code)&&/SolitaryVegetationObject_species\.xml/.test(name[1]))row.code=code;
    else if(code&&!name[1].includes('codeSpace')&&validName.test(code)&&!validKey.test(code))row.species=code;
    const height=metric(body,'height',85),trunk=metric(body,'trunkDiameter',3.2);
    if(height>=1)row.height=height;
    if(trunk>=.018)row.trunk=trunk;
    rows.push(row);
  }
  return rows;
}
// Bound imports and coalesce repeated survey points in neighbouring files.
// Retain the original ID, code and source even when a proxy crown is used.
export function checkedTrees(points,size) {
  const seen=new Set(),positions=new Set(),rows=[];
  if(!Array.isArray(points))return rows;
  for(const p of points.slice(0,16000)){
    if(!p||typeof p.id!=='string'||!validKey.test(p.id)||seen.has(p.id)||
      !Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.max(Math.abs(p.x),Math.abs(p.z))>=size/2-1)continue;
    const x=centimetres(p.x),z=centimetres(p.z),key=Math.round(x*4)+'/'+Math.round(z*4);
    if(positions.has(key))continue;
    positions.add(key);seen.add(p.id);
    const row={id:p.id,x,z};
    if(typeof p.code==='string'&&validKey.test(p.code))row.code=p.code;
    if(typeof p.species==='string'&&validName.test(p.species))row.species=p.species;
    if(Number.isFinite(p.height)&&p.height>=1&&p.height<=85)row.height=p.height;
    if(Number.isFinite(p.trunk)&&p.trunk>=.018&&p.trunk<=3.2)row.trunk=p.trunk;
    if(typeof p.source==='string'&&p.source.length<=128)row.source=p.source;
    if(Number.isFinite(p.crownSpread)&&p.crownSpread>=.4&&p.crownSpread<=35)row.crownSpread=p.crownSpread;
    if(p.crownSource==='tokyo-road-tree')row.crownSource=p.crownSource;
    if(p.surveyType==='tokyo-road-tree')row.surveyType=p.surveyType;
    if(typeof p.streetId==='string'&&validKey.test(p.streetId))row.streetId=p.streetId;
    rows.push(row);
    if(rows.length>=6000)break;
  }
  return rows;
}
