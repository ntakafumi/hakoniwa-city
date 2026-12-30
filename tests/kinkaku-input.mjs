import {existsSync,readFileSync} from 'node:fs';
// Run the full local regression whenever the private map is present.
// A clean checkout exercises the same assertions with invented geometry.
export function kinkakuInput(){
  const path='examples-local/kinkakuji/raw.json';
  if(existsSync(path))return JSON.parse(readFileSync(path));
  if(process.env.HAKONIWA_REQUIRE_LOCAL==='1')throw Error('Missing '+path);
  console.log('Kinkaku: synthetic water, five islands and hall footprint');
  const box=(x,z,r)=>[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]];
  const rim=[[-68,15],[-25,15],[-25,-14],[26,-14],[26,15],[45,15],[45,46],[26,46],[26,82],[-25,82],[-25,46],[-68,46]];
  const islands=[[-32,26],[-17,46],[4,34],[10,61],[-8,15]].map(([x,z])=>box(x,z,3).reverse());
  return {name:'Synthetic garden',size:300,center:[35.0395179,135.7284537],
    credits:[],roads:[],areas:[],waterways:[],streams:[],rails:[],bridges:[],pois:[],trees:[],
    water:[{class:'pond',rings:[rim,...islands]},{class:'pond',rings:[box(100,90,10)]}],
    buildings:[{kind:'temple',height:12.5,levels:3,rings:[box(0,0,6)]}]};
}
