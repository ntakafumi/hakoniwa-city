import {taitoCanopy} from './taito-canopy.js';
import {localFrame} from './coordinates.js';

export const taitoSource='PLATEAU UC25-16-01';
export function taitoTrees(scene){
  const frame=localFrame(scene.center),half=scene.size/2-3;
  if(!frame||!(half>0)||half>5000)return [];
  const [cx,cz]=frame.toLocal(35.714,139.786);
  if(Math.abs(cx)>half+1800||Math.abs(cz)>half+1300)return [];
  const roots=[];
  for(const [a,b,h] of taitoCanopy){
    const [x,z]=frame.toLocal(35.7+a/1e6,139.7+b/1e6);
    if(Math.abs(x)<half&&Math.abs(z)<half)roots.push({x,z,height:h/10,id:`uc25-16-01-${a}-${b}`,source:"13106-2025",surveyType:taitoSource,estimated:true});
  }
  return roots;
}
