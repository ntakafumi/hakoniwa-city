// Local reference frame at the Bugaku stage, taken from the map. Plans
// in metres include the eaves. The numbers are not a building survey.
// Derived from OpenStreetMap (ODbL). See docs/HERITAGE.ja.md.
const islands='https://www.miyajima.or.jp/sightseeing/ss_itsukushima.html';
const main='https://online.bunka.go.jp/heritages/detail/148361';
const purification='https://kunishitei.bunka.go.jp/heritage/detail/102/3165';
const unit=(id,way,lat,lon,w,d,angle=313.1,t=3)=>({
  id:'itsukushima-'+id,way,lat,lon,footprint:[w,d,t],planAngle:angle,walkUnder:true
});
const shrineParts=[
  unit('haraiden',1306171245,34.2960839,132.3196900,18.44,16.4,42.8),
  unit('haiden',142668949,34.2959785,132.3198496,35.93,20.24,135,4.2),
  unit('honden',1306168431,34.2958477,132.3200081,32.1,18.85,133.8,4.2)
];
const annexes=[
  unit('heiden',1306168430,34.2959074,132.3199274,11.2,1.75),
  unit('east',142668851,34.2961738,132.3200588,45.69,33.49,135,4.2),
  unit('west',142668855,34.2955686,132.3193824,106.58,35.72,133.08,5.6),
  unit('left',157345375,34.2961349,132.3193627,11.06,5.86),
  unit('right',142668863,34.2963635,132.3196230,11.78,5.3),
  unit('left-gate',142668871,34.2962116,132.3193911,5.45,5.2),
  unit('right-gate',142668898,34.2963236,132.3195211,5.53,4.9),
  unit('guest',419842998,34.2964664,132.3200393,27.62,24.38,48.37),
  unit('guest-nave',1306168433,34.2965910,132.3202200,19.96,15.73,49.08),
  unit('guest-link',1306168432,34.2965433,132.3201433,12.44,2.09,49.93),
  unit('guest-front',421832238,34.2965849,132.3198931,10.16,8.4,49.83),
  unit('guest-side',142668921,34.2966832,132.3198563,7.6,5.58,47.76),
  unit('noh',1306168436,34.2957140,132.3193737,22.29,14.39,13.64,4.2),
  unit('noh-room',142668935,34.2956806,132.3191556,17.49,13.97,132.13),
  unit('asazaya',142668880,34.2961850,132.3204075,23.02,12.9,135),
  unit('asazaya-link',1344889864,34.2960806,132.3204022,5.24,3.49),
  unit('daikoku',142668932,34.2956569,132.3198391,12.94,11.88,41.62),
  unit('tenjin',142668928,34.2954869,132.3197491,10.14,9.43,133),
  unit('tenjin-link',837473356,34.2955570,132.3198067,8.72,4.88)
];
export const SEA_SHRINE={
  ...unit('shrine',1306171249,34.2961800,132.3195794,5.3,5.9,313.1,2),
  name:'厳島神社 海上の社殿と平舞台',kind:'island-sanctuary',usage:'shrine',facing:313.1,
  names:['厳島神社','嚴島神社','宮島','Itsukushima Shrine','Miyajima','Itsukushima Jinja'],
  matchPlan:true,pivot:'survey',marine:true,parts:shrineParts,shelters:[...shrineParts,...annexes],
  replace:{radius:18},height:13.65,view:[-5.68,8.81,-4.91,-20],approachPath:6.25,quiet:45,
  published:{corridor:islands,plan:main,purification},description:islands,
  visualDetail:{material:'timber',separate:true}
};
