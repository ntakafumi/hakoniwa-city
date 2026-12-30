import { orientedBox, pointInPolygon, distToPolyline } from './geo.js';
import { C, isRoad } from './surface.js';

const sizeOf={carousel:6,swing_carousel:6,drop_tower:3.2,pirate_ship:7,ferris_wheel:7.5};
export function rideSite(r,scene,surface) {
  if(!r || !Object.hasOwn(sizeOf,r.kind) || ![r.x,r.z].every(Number.isFinite))return null;
  const {x,z,kind}=r;
  const measured=Number.isFinite(r.depth)&&r.depth>=4 && r.depth<=80;
  let radius=measured && kind!=='ferris_wheel'?Math.min(13,r.depth*.46):sizeOf[kind];
  const heightKnown=Number.isFinite(r.height)&&r.height>=3&&r.height<=200;
  const wheel=kind==='ferris_wheel';
  const fall=kind==='drop_tower';
  const h=heightKnown?r.height:wheel?Math.max(22,Math.min(92,(r.width||39)*1.1)):fall?34:
    kind==='pirate_ship'?radius*1.38:radius*1.08;
  if(wheel)radius=Math.min(13,h*.148);
  const span=wheel?h*.46:radius;
  if(Math.max(Math.abs(x),Math.abs(z))+span>scene.size*.5-.2 || h<radius*.55)return null;
  if((scene.osm?.parkTracks||[]).some(t=>t.points?.length>=2 && distToPolyline(x,z,t.points)<radius+1.25))return null;
  // A roofed carousel can be mapped as an ordinary building in vector tiles.
  // Use its original pad and collision only for a matching measured footprint.
  // Never replace a neighbouring building just because the points are close.
  let shell=null;
  if((!wheel || r.width>10) && surface.classAt(x,z)===C.BUILDING) {
    if(!wheel && (!measured || !['carousel','swing_carousel'].includes(kind)))return null;
    const matches=(scene.buildings||[]).filter(b=>pointInPolygon(x,z,b.rings));
    if(matches.length!==1)return null;
    const b=matches[0],box=orientedBox(b.rings[0]);
    if(b.style?.hide || b.style?.sign || b.shopName || b.heightSource==='plateau' || b.roofPlanes?.length ||
       Math.hypot(box.cx-x,box.cz-z)>1.5 || Math.abs(box.short-r.depth)>Math.max(1.25,r.depth*.16) ||
       Math.abs(box.long-r.width)>Math.max(1.25,r.width*.16) || (b.known && b.height>h*1.6))return null;
    shell=b;
    if(!wheel){
      // A tile may simplify a circular roof to an irregular polygon. Keep
      // the round platform inside its smallest measured radius.
      const rim=b.rings[0];
      radius=Math.min(radius,box.short*.46,distToPolyline(x,z,[...rim,rim[0]])*.965);
      if(radius<2.15)return null;
    }
  }
  const heading=Number.isFinite(r.ux)&&Number.isFinite(r.uz)?Math.atan2(-r.uz,r.ux):0;
  const cos=Math.cos(heading),sin=Math.sin(heading);
  let y=-Infinity,low=Infinity;
  // Check actual support points, including steep ground and pedestrian paths.
  function usable(dx,dz) {
    const a=x+dx*cos+dz*sin, b=z-dx*sin+dz*cos;
    const k=surface.classAt(a,b);
    if(k===C.WATER || k===C.RAIL || isRoad(k) || k===C.CEMETERY || k===C.FARM ||
       (k===C.BUILDING && !(shell && (pointInPolygon(a,b,shell.rings) || distToPolyline(a,b,shell.rings[0])<.55))) ||
       surface.deck.at(a,b)||surface.railAt(a,b)||surface.parkAt?.(a,b)||
       surface.underViaduct?.(a,b)||surface.solids?.hit(a,b,null,.24))return false;
    const elevation=surface.heightAt(a,b);
    if(!Number.isFinite(elevation))return false;
    y=Math.max(y,elevation);low=Math.min(low,elevation);return true;
  }
  if(wheel){
    // Its midpoint can contain the ticket office. Only the feet touch the ground.
    for(const i of [-1,1])for(const j of [-1,1]){
      const dx=radius*i*.88,dz=radius*j*.48;
      for(const off of [-.55,0,.55])if(!usable(dx+off,dz)||!usable(dx,dz+off))return null;
    }
  }else{
    for(let j=-Math.ceil(radius);j<=Math.ceil(radius);j++)for(let i=-Math.ceil(radius);i<=Math.ceil(radius);i++){
      if(i*i+j*j<=radius*radius && !usable(i,j))return null;
    }
    for(let i=0;i<40;i++){
      const a=i*Math.PI/20;
      if(!usable(radius*Math.cos(a),radius*Math.sin(a)))return null;
    }
  }
  if(y-low>(wheel?2.2:kind==='pirate_ship'?1.8:1.15))return null;
  return {kind,x,z,y,radius,h,low,shell,heading,heightKnown};
}
