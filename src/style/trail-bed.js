import {Grid,strokeLine} from '../geo.js';

// Shared by the detail shader and the near geometry. Keep the render-only
// classification separate from the map and the pedestrian policy.
export function trailBed(scene,preset,materials){
  const loose=[],hard=[];
  for(const r of scene.roads){
    if(r.kind!=='footpath'&&r.kind!=='promenade')continue;
    if(r.bridge||r.tram||r.points.length<2)continue;
    const finish=materials.get(r)||preset.roads[r.kind]?.surface;
    if(finish==='earth'||finish==='footpath')loose.push(r);
    else if(finish==='paving'||finish==='asphalt')hard.push(r);
  }
  if(!loose.length&&!hard.length)return null;
  const g=new Grid(scene.size,Math.max(scene.size/1600,.26));
  for(const r of loose)strokeLine(g,r.points,r.width+.18,1);
  for(const r of loose)strokeLine(g,r.points,r.width*.61,2);
  for(const r of hard)strokeLine(g,r.points,r.width+.18,3);
  // The green channel represents wheel tracks only on red (asphalt).
  // On a footpath it can carry the worn centre with no new sampler.
  function paint(band){
    for(const r of loose)band(r.points,r.width+.12,'#007300');
    for(const r of loose)band(r.points,r.width*.57,'#00f600');
    for(const r of hard)band(r.points,r.width,r.surface==='asphalt'?'#f00':'#00f');
  }
  return {at:(x,z)=>g.at(x,z),paint};
}

export const trailShader=`
  float pathMask=roadData.g*(1.-smoothstep(.04,.55,max(road,sidewalk)));
  float pathStrength=smoothstep(.08,.35,pathMask)*weight*
    (1.-smoothstep(.57,.85,diffuseColor.g))*(1.-smoothstep(20.,75.,length(vViewPosition)));
  if(pathStrength>.002){
    // Different scales for the compacted centre and leafy shoulders.
    float edgeSoil=1.-smoothstep(.42,.91,pathMask);
    float shade=texture2D(uDetail,vGroundXZ*.017).g-.5;
    float grit=texture2D(uDetail,vGroundXZ*.39).r-.5;
    float crumble=texture2D(scanColor,vGroundXZ*.51).r-.5;
    float groundK=.91+.31*shade+.87*grit+.62*crumble;
    float drain=clamp(.55+2.*shade+.61*crumble,0.,1.);
    vec3 soil=mix(vec3(1.09,1.02,.948),vec3(.69,.614,.49),edgeSoil*drain);
    soil*=clamp(groundK,.39,1.38);
    diffuseColor.rgb*=mix(vec3(1.),soil,pathStrength);
    roughnessFactor=mix(roughnessFactor,.86+.09*edgeSoil,pathStrength);
  }
`;
