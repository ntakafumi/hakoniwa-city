// Optional surveyed street trees. Source records are clipped to the same map
// during offline import; a zero-count tile is not evidence of a treeless street.
import {checkedTrees} from './city-trees.js';

export const TOKYO_TREES='tokyo-road-tree';
const close=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const speciesCompatible=(a,b)=>!a||!b||a===b||a.endsWith(b)||b.endsWith(a);
export function matchStreetTrees(plateau,inventory,size) {
  const existing=checkedTrees(plateau||[],size), rows=checkedTrees(inventory,size);
  const stats={records:rows.length,matched:0,ambiguous:0,additions:0}, matched=new Map(), additions=[];
  if(!rows.length)return {plateau:existing,additions,stats};
  // Match only a mutually nearest pair, with a margin to the runner-up.
  // Do not move PLATEAU roots or replace their existing height/species.
  const nearest=(p,points)=>points.map(q=>({q,d:close(p,q)})).filter(r=>r.d<5).sort((a,b)=>a.d-b.d);
  const pToStreet=new Map(existing.map(p=>[p.id,nearest(p,rows)]));
  for(const p of rows){
    const nearestPlateau=nearest(p,existing);
    if(!nearestPlateau.length){additions.push({...p,surveyType:TOKYO_TREES});stats.additions++;continue;}
    const n=nearestPlateau[0],reverse=pToStreet.get(n.q.id);
    if(n.d<=2&&(!nearestPlateau[1]||nearestPlateau[1].d-n.d>=.75)&&reverse[0]?.q.id===p.id&&
       (!reverse[1]||reverse[1].d-reverse[0].d>=.75)&&speciesCompatible(p.species,n.q.species)&&p.crownSpread){
      matched.set(n.q.id,{...n.q,crownSpread:p.crownSpread,crownSource:TOKYO_TREES,streetId:p.id});
      stats.matched++;
    }else stats.ambiguous++;
  }
  return {plateau:existing.map(p=>matched.get(p.id)||p),additions,stats};
}
