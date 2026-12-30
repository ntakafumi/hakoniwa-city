// Saved OpenStreetMap polygons provide the centres, axes and roof envelopes
// (OpenFreeMap/OpenMapTiles, ODbL). Keep the measured-looking envelope
// separate from published building dimensions and approximate heights.
const temple='https://www.kiyomizudera.or.jp/map.php';
const base={matchPlan:true,pivot:'survey',usage:'temple',
  visualDetail:{material:'timber',separate:true}};
export const NIOMON={...base,
  id:'kiyomizu-niomon',name:'清水寺 仁王門',kind:'kiyomizu-niomon',way:102164608,
  names:['清水寺 仁王門','清水寺仁王門','Kiyomizu-dera Nio-mon','Kiyomizu-dera Niomon'],
  lat:34.9954284706,lon:135.7833391943,facing:294.9827,footprint:[16.3,11.83,2.8],
  replace:{radius:6},width:10,depth:5,height:14,bays:3,passes:1,walkUnder:true,pave:false,
  quiet:14,view:[0,24,0,1.2],approachPath:4,sightline:[8.2,-6,17],
  // The OSM footway through the gate is clipped by ordinary building
  // processing. Restore only its narrow marked corridor, not the whole
  // roof rectangle or the surrounding grade.
  forecourtSize:[2.2,-6,6],
  published:{width:temple,depth:temple,height:temple},
  description:'https://kunishitei.bunka.go.jp/bsys/maindetails/102/1730'
};
export const SANJUNOTO={...base,
  id:'kiyomizu-sanjunoto',name:'清水寺 三重塔',kind:'kiyomizu-sanjunoto',way:102164638,
  names:['清水寺 三重塔','清水寺三重塔','Kiyomizu-dera Three-storied Pagoda'],
  lat:34.9950630943,lon:135.7838380227,facing:289.7873,footprint:[13,13,2.45],
  replace:{radius:4.5},height:30,storeys:3,bays:3,quiet:11,
  view:[10,-4,3,0],published:{height:temple},
  description:'https://kunishitei.bunka.go.jp/heritage/detail/102/1734'
};
export const KIYOMIZU_FRONT=[NIOMON,SANJUNOTO];
