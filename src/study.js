import {spatialReference} from './geo-reference.js';
import {readSpatialLayer,layerAt,STUDY_FORMAT} from './spatial-data.js';
import {createSpatialIndex} from './spatial-index.js';

// Data, never executable plug-ins. Analysis stays local, has no effect on
// collisions or inference, and is built only if a researcher opens it.
const MAX_TOTAL=8*1024*1024;
const MAX_LAYERS=12;
const field=(s,length)=>typeof s==='string'?s.trim().slice(0,length):'';
function fail(reason){
  const e=new RangeError(reason);e.reason=reason;throw e;
}
function parameters(v){
  if(!v)return {};
  const text=JSON.stringify(v);
  if(!text||text.length>16384)fail('parameters');
  const o=JSON.parse(text);
  if(!o||typeof o!=='object'||Array.isArray(o))fail('parameters');
  return o;
}
const origin=scene=>JSON.stringify([scene.size,spatialReference(scene).origin]);
function importSet(scene,entries){
  if(!Array.isArray(entries)||entries.length>MAX_LAYERS)fail('size');
  let bytes=0,vertices=0,count=0;
  return entries.map((entry,i)=>{
    if(typeof entry?.data!=='string'||(bytes+=entry.data.length)>MAX_TOTAL)fail('size');
    const name=field(entry.name,128)||'L'+(i+1);
    const layer=readSpatialLayer(scene,entry.data,{name,source:entry.source,format:entry.format,crs:entry.crs});
    vertices+=layer.vertices;count+=layer.items.length;
    if(vertices>120000||count>17000)fail('size');
    return {...layer,enabled:entry.enabled!==false,parameters:parameters(entry.parameters),data:entry.data};
  });
}
const fileEntry=l=>({name:l.name,crs:l.crs,format:l.format,source:l.source,parameters:l.parameters,enabled:l.enabled,data:l.data});
function validateConditions(input) {
  if(!input||typeof input!=='object'||!Number.isFinite(input.hour)||input.hour<0||input.hour>24)fail('time');
  const {date,hour,enabled,weather,season,offsetMinutes}=input;
  if(date && (!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00Z'))||
    new Date(date+'T00:00Z').toISOString().slice(0,10)!==date))fail('time');
  if(offsetMinutes!=null&&(!Number.isInteger(offsetMinutes)||offsetMinutes< -720||offsetMinutes>840))fail('time');
  return {date:date||null,hour,enabled:enabled===true,weather:field(weather,48),season:field(season,48),offsetMinutes:offsetMinutes??null,
    zone:field(input.zone,80),preset:field(input.preset,64)};
}

export function createStudy(firstWorld){
  let world=firstWorld,index=null,selected=null,layers=[];
  const ensure=()=>{if(!world)fail('empty');return index||=createSpatialIndex(world);};
  const get=()=>selected==null?null:ensure().get(selected);
  const setWorld=(next,keep=false)=>{
    if(!keep||!world||!next||origin(world.scene)!==origin(next.scene)){
      selected=null;layers=[];
    }
    const before=selected&&get();
    world=next;index=null;
    if(before){
      const after=get();
      if(!after||after.kind!==before.kind||JSON.stringify(after.geometry)!==JSON.stringify(before.geometry))selected=null;
    }
  };
  const select=key=>{
    if(key!=null&&!ensure().get(key))fail('selection');
    selected=key;
    return get();
  };
  const api={
    setWorld,select,
    get selection(){return get();},
    get index(){return ensure();},
    get layers(){return layers.slice();},
    get reference(){return spatialReference(world.scene);},
    search:options=>ensure().search(options),
    add(data,options={}){
      const next=importSet(world.scene,[...layers.map(fileEntry),{...options,data}]);
      layers=next;
      return layers.at(-1);
    },
    toggle(i,on){
      if(!Number.isInteger(i)||!layers[i])fail('selection');
      layers[i].enabled=Boolean(on);
    },
    remove(i){
      if(!Number.isInteger(i)||!layers[i])fail('selection');
      layers.splice(i,1);
    },
    at(seconds){return layers.map(layer=>layer.enabled?layerAt(layer,seconds):null);},
    clear(){layers=[];selected=null;index=null;},
    save(conditions,options={}){
      const scene=world.scene;
      return {format:STUDY_FORMAT,reference:api.reference,size:scene.size,revision:ensure().revision(),
        mapInfo:scene.mapInfo||null,credits:scene.credits||[],created:new Date().toISOString(),
        conditions:validateConditions(conditions),selected,query:parameters(options.query),
        layers:layers.map(fileEntry)};
    },
    // Validate every layer, the street data and the selected feature before
    // replacing anything. A mismatched town never receives another town's IDs.
    restore(input){
      if(input?.format!==STUDY_FORMAT)fail('format');
      if(input.size!==world.scene.size||input.reference?.crs!=='city'||
        JSON.stringify(input.reference?.origin)!==JSON.stringify(api.reference.origin)||
        input.revision!==ensure().revision())fail('revision');
      if(input.selected!=null&&!ensure().get(input.selected))fail('selection');
      const next=importSet(world.scene,input.layers),conditions=validateConditions(input.conditions),query=parameters(input.query);
      selected=input.selected??null;layers=next;
      return {conditions,query};
    }
  };
  return api;
}

// Illustrative external result, generated from local coordinates. No visitor
// observations or claims about the safety or accessibility of a real street.
export function exampleLayer(scene,x,z){
  const limit=scene.size/2-18;
  const cx=Math.max(-limit,Math.min(limit,x)),cz=Math.max(-limit,Math.min(limit,z));
  const values=['id,x,z,time,value,unit,label'];
  for(const [time,scale] of [['00:00',1],['12:00',3],['18:00',2]]){
    for(const [id,u,v,q] of [['A',-7,-5,2],['B',0,-9,4],['C',7,-5,1]]){
      values.push([id,(cx+u).toFixed(2),(cz+v).toFixed(2),time,scale*q,'count',id].join(','));
    }
  }
  return values.join('\n');
}
