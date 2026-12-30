// Run offline: node examples/spatial-study.mjs [town.scene.json] > example.study.json
// With no argument, use the bundled fictional town. No browser or network.
import {readFileSync} from 'node:fs';
import {buildScene,SCENE_FORMAT} from '../src/spec.js';
import {createStudy} from '../src/study.js';
import {localFrame} from '../src/coordinates.js';
import {registerLandmarks} from '../src/landmarks.js';
import {JAPAN} from '../src/landmarks/japan.js';
registerLandmarks(JAPAN);

const json=file=>JSON.parse(readFileSync(file,'utf8'));
const scene=process.argv[2]?json(process.argv[2]):buildScene(
  json(new URL('./demo-town/raw.json',import.meta.url)),
  json(new URL('../presets/japan-city.json',import.meta.url)));
if(scene.format!==SCENE_FORMAT)throw new Error('Open a Scene JSON, not a raw map or a study.');
const session=createStudy({scene}),frame=localFrame(scene.center);
const radiusA=40,radiusB=80,at=[0,0];
const row=hit=>{
  const {key,center}=hit.feature;
  // Keys in the first column are text, including for spreadsheet import.
  return ['"'+key.replaceAll('"','""')+'"',center[0],center[1],hit.distance.toFixed(2),'m'].join(',');
};
for(const radius of [radiusA,radiusB]){
  const {hits,total}=session.search({at,layer:'building',radius});
  const parameters={metric:'outline-distance',at,radius,total,method:'point-to-polygon-v1',includeEstimated:true};
  if(!hits.length)continue;
  const csv=['id,x,z,value,unit',...hits.map(row)].join('\n');
  session.add(csv,{name:'Buildings within '+radius+' m',source:'example-computation',format:'csv',crs:'city',enabled:radius===radiusB,parameters});
}
// Draw two reference rings only when the town has a geographic origin.
if(frame){
  const features=[radiusA,radiusB].map(radius=>{
    const coordinates=Array.from({length:73},(_,i)=>{
      const a=(i%72)*Math.PI/36;
      return frame.toLatLon(radius*Math.cos(a),radius*Math.sin(a)).reverse();
    });
    return {type:'Feature',properties:{label:radius+' m',unit:'m',value:radius},geometry:{type:'LineString',coordinates}};
  });
  session.add(JSON.stringify({type:'FeatureCollection',features}),{name:'Reference circles',source:'example-computation'});
}
const query={at,radius:radiusB,layer:'building'};
const first=session.search(query).hits[0];
if(first)session.select(first.feature.key);
const record=session.save({hour:12,enabled:false,season:'auto',weather:'clear',preset:scene.preset,...scene.lighting},{query});
process.stdout.write(JSON.stringify(record)+'\n');
