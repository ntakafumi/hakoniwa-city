import {hallTags,precinctOffice} from './precinct-use.js';
import {envelope} from './style/street-finish.js';
// Tile features have no stable building ID. Match only isolated, similar footprints.
import { centroid, polygonArea, distToPolyline } from './geo.js';

const kinds = new Map(Object.entries({
  house:'house', detached:'house', semidetached_house:'house', terrace:'townhouse',
  apartments:'apartment', dormitory:'apartment', retail:'shop', supermarket:'shop',
  office:'office', industrial:'warehouse', warehouse:'warehouse', shed:'shed',
  school:'public', university:'public', civic:'public', hospital:'public'
}));
const roofs = new Map([['flat','flat'],['gabled','gable'],['hipped','hip']]);
const colours = new Map(Object.entries({
  white:'#eeeeea', black:'#27282a', grey:'#919191', gray:'#919191', beige:'#d6cbb7',
  blue:'#42618b', green:'#436951', brown:'#795039', red:'#a04436', yellow:'#e0bd67',
  cream:'#efe4c7', silver:'#b3b6b7', orange:'#c67b44', pink:'#dfb7b1'
}));
function colour(text) {
  const value=String(text).trim().toLowerCase();
  return /^#[a-f0-9]{6}$/.test(value) ? value : colours.get(value);
}
export function readBuilding(e,X,Z) {
  const t=e.tags, ring=e.geometry;
  if(!t?.building || !ring || ring.length<4 || ring.some(p=>!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon))) return;
  if(ring[0].lat!==ring.at(-1).lat || ring[0].lon!==ring.at(-1).lon) return;
  const record={...envelope(t),id:e.id,ring:ring.map(p=>[X(p.lon),Z(p.lat)])};
  const height=String(t.height).trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*m?$/i);
  if(height && +height[1]>=2.2 && +height[1]<=1000) record.height=+height[1];
  const levels=Number(t['building:levels']);
  if(Number.isInteger(levels)&&levels>0&&levels<=200) record.levels=levels;
  if(t.building==='roof') record.roofOnly=true;
  if(kinds.has(t.building)) record.kind=kinds.get(t.building);
  const use=hallTags(t),annex=precinctOffice(t);
  if(annex)record.precinctOffice=annex;
  else if(use)record.hallUse=use;
  const style={};
  for(const [key,value] of [['roofShape',roofs.get(t['roof:shape'])],['wall',colour(t['building:colour'])],['roof',colour(t['roof:colour'])]])
    if(value) style[key]=value;
  if(Object.keys(style).length) record.style=style;
  if(record.roofOnly||record.builtYear||record.fabric||record.height||record.levels||record.kind||record.precinctOffice||record.hallUse||record.style) return record;
}

export function matchBuildings(tiles,records) {
  const found=new Map();
  if(!records?.length) return found;
  const index=new Map(), claimed=new Set();
  for(const data of records) {
    const [x,z]=centroid(data.ring), area=polygonArea([data.ring]);
    if(!(area>2)) continue;
    const key=Math.floor(x/8)+','+Math.floor(z/8);
    if(!index.has(key)) index.set(key,[]);
    index.get(key).push({x,z,area,data});
  }
  const near=(a,b)=>a.every(([x,z])=>distToPolyline(x,z,b)<=1.6);
  for(const tile of tiles) {
    if(tile.minHeight>0 || tile.rings.length!==1) continue;
    const ring=tile.rings[0], [x,z]=centroid(ring), area=polygonArea(tile.rings);
    const candidates=[];
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      const key=(Math.floor(x/8)+i)+','+(Math.floor(z/8)+j);
      for(const r of index.get(key)||[]) {
        if(Math.hypot(x-r.x,z-r.z)>1.5 || Math.abs(area-r.area)>.18*r.area) continue;
        if(near(ring,r.data.ring) && near(r.data.ring,[...ring,ring[0]])) candidates.push(r.data);
      }
    }
    if(candidates.length!==1) continue;
    const record=candidates[0];
    if(claimed.has(record)) { found.delete(record); continue; }
    claimed.add(record);
    found.set(record,tile);
  }
  return new Map([...found].map(([record,tile])=>[tile,record]));
}
