// A place of worship can cover an entire precinct. Only attributes of
// the matched building may override the general land-use classifier.
import {countryCode} from './local-details.js';
import {suggestZone} from './solar.js';

const churches=new Set(['cathedral','church','chapel','mosque','synagogue']);
const houses=new Set(['shrine','temple','pagoda']);
const civic=new Set(['museum','train_station','civic','public','transportation']);
const knownFaiths=new Set(['shinto','buddhist']);
const types=new Set(['temple','shrine','public']);
const related=/手水|水舎|授与所|社務所|寺務所|神輿庫|常香炉|茶屋|守衛|詰所|休憩所|宿坊|幼稚園|保育園|集会所|駐車|倉庫|納骨|資料館|宝物館|事務所|案内所|門$|塀$|便所|売店/;
export function hallTags(t) {
  if(!t?.building||t.building==='no'||t.shop||t.office||t.disused==='yes'||t.abandoned==='yes')return;
  const type=t.building,faith=t.religion,site=t.amenity;
  if(churches.has(type))return {kind:'public',basis:'other-place-of-worship'};
  if(type==='museum'||t.tourism==='museum'&&(civic.has(type)||type==='yes'))return {kind:'public',basis:'museum'};
  if(!houses.has(type)&&type!=='religious'&&type!=='yes')return;
  if(site&&site!=='place_of_worship')return;
  if(faith&&!knownFaiths.has(faith))return site==='place_of_worship'||houses.has(type)?
    {kind:'public',basis:'other-place-of-worship'}:undefined;
  const name=String(t['name:ja']||t.name||'').trim().slice(0,120);
  if(related.test(name))return;
  const form=type==='pagoda'?'pagoda':'hall';
  // Explicit religion outranks a loosely used building=shrine. A named
  // annexe with building=yes needs stronger evidence than proximity alone.
  if(type==='yes'&&site!=='place_of_worship'&&
    !(knownFaiths.has(faith)&&/(?:堂|本殿|拝殿|神社|大社|稲荷|大師|神宮|八幡宮|寺)$/.test(name)))return;
  if(knownFaiths.has(faith))return {kind:faith==='shinto'?'shrine':'temple',basis:'religion',faith,form};
  if(type==='shrine'&&/(?:堂|寺|観音)$/.test(name))return {kind:'temple',basis:'building-and-name',form};
  if(type==='temple'||type==='pagoda'||type==='shrine')return {kind:type==='shrine'?'shrine':'temple',basis:'building',form};
}
export function japaneseSite(raw) {
  const country=countryCode(raw.countryCode);
  return country?country==='jp':Array.isArray(raw.center)&&suggestZone(raw.center)==='Asia/Tokyo';
}
export function hallUse(data,domestic) {
  if(!data||!types.has(data.kind))return;
  if(data.kind==='public'||domestic)return data.kind;
  return 'public';
}

// A shrine or temple office is an administrative annex. The office tag
// by itself says nothing about the height, the faith or the roof form.
export function precinctOffice(t){
  if(!['office','yes','religious','civic','temple','shrine'].includes(t?.building)||
    t.shop||t.disused==='yes'||t.abandoned==='yes'||
    (t.office&&t.office!=='religion')||(t.amenity&&t.amenity!=='place_of_worship')||
    (t.religion&&!knownFaiths.has(t.religion)))return;
  const name=String(t['name:ja']||t.name||'').trim().slice(0,120);
  const named=/(?:社務所|寺務所)$/.test(name)||
    (t.office==='religion'&&/\b(?:shrine|temple)\s+office$/i.test(name));
  if(!named)return;
  return {basis:'office-name',...(knownFaiths.has(t.religion)?{faith:t.religion}:{})};
}
