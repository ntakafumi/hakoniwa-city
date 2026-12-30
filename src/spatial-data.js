// Local data only. Never interpret user labels as markup, URLs or formulas.
// GeoJSON is RFC 7946 [longitude,latitude]. A projected CSV must identify
// both its CRS and its axes. The two are deliberately not interchangeable.
import {transformPair,clockSeconds,AXES} from './geo-reference.js';
import {clipLineRect,clipPolygonRect,ringArea} from './geo.js';

export const STUDY_FORMAT='hakoniwa-study-v1';
const MAX_CHARS=5*1024*1024, MAX_ITEMS=12000, MAX_VERTICES=80000;
function invalid(msg,line){
  const error=new RangeError(line==null?msg:msg+' ('+line+')');
  error.reason=msg;error.row=line;throw error;
}
const clean=(s,n=180)=>String(s??'').trim().slice(0,n);
const missing=v=>v==null||typeof v==='string'&&!v.trim();
function number(v){
  if(typeof v==='number')return Number.isFinite(v)?v:null;
  if(typeof v!=='string'||!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim()))return null;
  return Number.isFinite(Number(v))?Number(v):null;
}

export function parseRows(text){
  const rows=[];
  if(typeof text!=='string'||text.length>MAX_CHARS)invalid('size');
  text=text.replace(/^\uFEFF/,'');
  let row=[],buf='',quoted=false,stop=false;
  for(let i=0;i<=text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==null)invalid('quotes',rows.length+1);
      if(c==='"'){
        if(text[i+1]==='"'){buf+='"';i++;}else{quoted=false;stop=true;}
      }else buf+=c;
    }else if(c==null||c===','||c==='\n'||c==='\r'){
      row.push(buf.trim());stop=false;buf='';
      if(row.length>100)invalid('columns',rows.length+1);
      if(c!==','){
        if(c==='\r'&&text[i+1]==='\n')i++;
        if(row.some(v=>v.length))rows.push(row);
        row=[];
        if(rows.length>MAX_ITEMS+1)invalid('size');
      }
    }else if(c==='"'&&!buf&&!stop)quoted=true;
    else if(stop&&!/\s/.test(c)||c==='"')invalid('quotes',rows.length+1);
    else buf+=c;
  }
  return rows;
}

function csvFeatures(text,requested) {
  const [header,...rows]=parseRows(text);
  if(!header || !rows.length)invalid('empty');
  const names=header.map(v=>v.toLowerCase());
  if(new Set(names).size!==names.length||names.includes(''))invalid('columns',1);
  const has=(a,b)=>names.includes(a)&&names.includes(b);
  let columns,crs=requested;
  if(!crs || crs==='auto'){
    if(has('lat','lon')||has('latitude','longitude'))crs='EPSG:4326';
    else if(has('x','z'))crs='city';
    else invalid('crs',1);
  }
  if(crs==='EPSG:4326'||crs==='OGC:CRS84'){
    const pair=has('lat','lon')?['lat','lon']:['latitude','longitude'];
    columns=crs==='EPSG:4326'?pair:pair.reverse();
  }else if(crs==='city'||crs==='twin')columns=['x','z'];
  else if(crs==='EPSG:6677')columns=['northing','easting'];
  else if(crs==='EPSG:3857')columns=['easting','northing'];
  else invalid('crs',1);
  if(!has(...columns))invalid('columns',1);
  const features=rows.map((row,i)=>{
    if(row.length!==names.length)invalid('columns',i+2);
    const properties=Object.fromEntries(names.map((name,k)=>[name,row[k]]));
    const coordinates=columns.map(k=>number(properties[k]));
    if(!coordinates.every(Number.isFinite))invalid('coordinates',i+2);
    return {type:'Feature',geometry:{type:'Point',coordinates},properties};
  });
  return {features,crs};
}

function flattenGeometry(g,i){
  if(!g || !Array.isArray(g.coordinates))invalid('geometry',i);
  const type=g.type;
  if(['Point','LineString','Polygon'].includes(type))return [g];
  if(['MultiPoint','MultiLineString','MultiPolygon'].includes(type)&&g.coordinates.length)
    return g.coordinates.map(coordinates=>({type:type.slice(5),coordinates}));
  invalid('geometry',i);
}
const closed=pts=>pts.length>=4&&pts[0][0]===pts.at(-1)[0]&&pts[0][1]===pts.at(-1)[1];
const stamp=p=>p.time??p.t;
function timeOf(p,i) {
  const v=stamp(p);
  if(missing(v))return null;
  const t=clockSeconds(number(v)??v);
  if(t===null)invalid('time',i);
  return t;
}

// Only data that intersects the loaded town is drawn. Clipping happens
// before tessellation so distant records never allocate GPU geometry.
export function readSpatialLayer(scene,data,{name='layer',crs='auto',format='auto',source='external'}={}){
  if(typeof data!=='string'||data.length>MAX_CHARS)invalid('size');
  if(!['auto','geojson','csv'].includes(format))invalid('format');
  const csv=format==='csv'||(format==='auto'&&!/^\s*[\[{]/.test(data));
  let features;
  if(csv)({features,crs}=csvFeatures(data,crs));
  else {
    let doc;
    try{doc=JSON.parse(data.replace(/^\uFEFF/,''));}catch{invalid('json');}
    if(!doc||doc.crs!=null||!['auto','OGC:CRS84'].includes(crs))invalid('crs');
    crs='OGC:CRS84';
    features=doc.type==='FeatureCollection'?doc.features:doc.type==='Feature'?[doc]:null;
  }
  if(!Array.isArray(features)||!features.length)invalid('empty');
  if(features.length>MAX_ITEMS)invalid('size');
  if(!scene.center&&crs!=='city')invalid('origin');
  const half=scene.size/2,box=[-half,-half,half,half],items=[],times=new Set();
  let outside=0,clipped=0,withoutValue=0,vertices=0;
  features.forEach((feature,index)=>{
    const i=index+(csv?2:1),props=feature?.properties||{};
    if(feature?.type!=='Feature'||feature.crs!=null||feature.geometry?.crs!=null)invalid('geometry',i);
    const time=timeOf(props,i);
    const value=missing(props.value)?null:number(props.value);
    if(!missing(props.value)&&value==null)invalid('value',i);
    const id=clean(feature.id??props.id??i),label=clean(props.label??props.name??id);
    const atStart=items.length;
    let edge=false;
    const project=point=>{
      if(++vertices>MAX_VERTICES)invalid('size');
      if(!Array.isArray(point)||point.length<2||point.length>3||!point.every(Number.isFinite))invalid('coordinates',i);
      const q=transformPair(point,crs,'city',scene.center);
      if(!q||Math.max(...q.map(Math.abs))>1e8)invalid('coordinates',i);
      if(q.some(v=>Math.abs(v)>half))edge=true;
      return q;
    };
    const path=points=>{
      if(!Array.isArray(points)||points.length<2)invalid('geometry',i);
      return points.map(project);
    };
    const add=(type,coordinates)=>{
      if(items.length>=MAX_ITEMS)invalid('size');
      items.push({id,label,time,value,unit:clean(props.unit,32),source:clean(props.source||source),geometry:{type,coordinates}});
    };
    for(const {type,coordinates} of flattenGeometry(feature.geometry,i)){
      if(type==='Point'){
        const point=project(coordinates);
        if(point.every(v=>Math.abs(v)<=half))add(type,point);
      }else if(type==='LineString'){
        for(const line of clipLineRect(path(coordinates),...box))add(type,line);
      }else{
        if(!Array.isArray(coordinates)||!coordinates.length)invalid('geometry',i);
        const rings=coordinates.map(path);
        if(rings.some(r=>r.length>8192||!closed(r)||Math.abs(ringArea(r))<1e-7))invalid('ring',i);
        const cut=clipPolygonRect(rings.map(r=>r.slice(0,-1)),...box);
        if(cut)add(type,cut);
      }
    }
    if(time!=null)times.add(time);
    if(items.length===atStart)outside++;
    else {
      if(edge)clipped++;
      if(value==null)withoutValue++;
    }
  });
  const frames=[...times].sort((a,b)=>a-b);
  return {name:clean(name),source:clean(source),crs,axes:AXES[crs],frames,items,format:csv?'csv':'geojson',
    counts:{rows:features.length,outside,clipped,withoutValue},vertices};
}

// A sample is valid from its timestamp until the next frame in its layer.
// Static geometry remains visible. No interpolation or midnight wrap.
export function layerAt(layer,seconds){
  if(clockSeconds(seconds)==null || typeof seconds!=='number')invalid('time');
  let active=null;
  for(const t of layer.frames){if(t>seconds)break;active=t;}
  return {active,items:layer.items.filter(p=>p.time==null||p.time===active)};
}

