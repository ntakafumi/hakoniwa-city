// Visual continuity for old saves and incomplete map tiles. Only land-use
// samples are blended. No synthetic object enters the playable surface.
import {C} from '../surface.js';

export function perimeterCover(scene,surface) {
  const half=scene.size/2,inside=v=>Math.max(1-half,Math.min(half-1,v));
  const ocean=scene.water?.some(w=>w.kind==='ocean');
  const area=scene.size*scene.size;
  const city=Math.min(1,scene.buildings.length/(area*.00072));
  const cells=new Map();
  // Sample a neighbourhood rather than projecting every path or moat from
  // the centre into an ever-widening, perfectly straight gap in the skyline.
  function survey(x,z) {
    const key=(Math.round(x/14)+128)*256+Math.round(z/14);
    if(cells.has(key))return cells.get(key);
    const ex=Math.abs(x)>Math.abs(z),step=ex?Math.sign(x):Math.sign(z);
    let wood=0,park=0,field=0,street=0,wet=0,beach=0,roof=0,count=0;
    for(const offset of [-54,-32,-16,0,16,32,54])for(const depth of [2,12,29,53,79]){
      const k=surface.classAt(inside(x+(ex?-step*depth:offset)),inside(z+(ex?offset:-step*depth)));
      if(k===C.WOOD)wood++;
      if(k===C.PLAY||k===C.GRASS||k===C.CEMETERY)park++;
      if(k===C.FARM)field++;
      if(k===C.WATER)wet++;
      if(k===C.SAND)beach++;
      if(k===C.BUILDING)roof++;
      if(k>=C.SIDEWALK&&k<=C.ARTERIAL)street++;
      count++;
    }
    const q={trees:wood/count,garden:park/count,crop:field/count,lake:wet/count,beach:beach/count,
      housing:Math.min(1,(roof*1.65+street*.9)/count)};
    cells.set(key,q);return q;
  }
  function choose(x,z,d,block,draw) {
    const k=half/Math.max(Math.abs(x),Math.abs(z));
    const u=inside(x*k),v=inside(z*k),soil=surface.classAt(u,v);
    if(ocean&&surface.wet.at(u,v))return 'open';
    const q=survey(u,v);
    if(q.lake>.66 || (q.beach>.29 && d<115))return 'open';
    // An inland moat or stream ends in a short riparian margin. For
    // distant neighbourhoods let wider context outweigh the nearest cell.
    const depth=20+135*q.trees+80*q.garden+46*block;
    const green=q.trees+.55*q.garden;
    if(d<depth && (green>.17 || soil===C.WOOD || soil===C.GRASS || soil===C.PLAY ||
                   soil===C.WATER || soil===C.CEMETERY)){
      if(soil===C.WATER && d<24)return 'open';
      return draw<.22+green*.78 || q.trees>.35?'grove':'open';
    }
    if(q.crop>.30 || (soil===C.FARM && d<115))return draw<.055?'grove':'open';
    const developed=Math.min(1,city*.69+.95*q.housing)*(1-q.crop*.7);
    if(city<.19 && q.housing<.1){
      if(q.trees>.2 || green>.37)return draw<.31+green*.59?'grove':'open';
      return draw<.048?'grove':'open';
    }
    if(q.trees>.6 && developed<.48)return draw<.91?'grove':'open';
    const chance=Math.min(.98,developed*.97+.51*(block-.32));
    if(draw<chance)return 'building';
    return (q.crop<.2 && draw<chance+.13+.33*green+.11*block)?'grove':'open';
  }
  return choose;
}
