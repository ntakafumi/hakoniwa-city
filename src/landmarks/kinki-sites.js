import {INARI_WALKS} from './inari-walks.js';
// Plan and height evidence have distinct datums. Kyoto's LOD1 buildings
// describe the envelope, not a measurement of individual roof surfaces.
export const kyotoSurvey=(mesh,id,measuredHeight)=>({
  city:'26100',year:2025,mesh,id:'bldg_'+id,measuredHeight,
  reference:'https://api.plateauview.mlit.go.jp/datacatalog/citygml/m:'+mesh
});

const butai={id:'kiyomizu-stage',way:340294693,lat:34.994666,lon:135.7850365,footprint:[16.2,10.37,3.65],planAngle:171,walkUnder:true};
const westWing={id:'kiyomizu-west',way:102164617,lat:34.9947815,lon:135.7846096,footprint:[17.79,5.92,3.1],planAngle:176.7,walkUnder:true};
const todoroki={id:'kiyomizu-todoroki',way:102164595,lat:34.9947734,lon:135.7844599,footprint:[10.33,8.86,2.75],planAngle:264.6,walkUnder:true,pave:true};
const hondo='https://www.kiyomizudera.or.jp/read/清水寺の舞台裏';
export const KIYOMIZU={
  id:'kiyomizu-hondo',name:'清水寺 本堂',names:['清水寺','清水の舞台','清水寺 本堂','Kiyomizudera','Kiyomizu-dera'],
  kind:'cliff-hall',lat:34.9948482,lon:135.7850005,way:102164590,facing:171,
  matchPlan:true,pivot:'survey',footprint:[43.75,37.6,5.65],replace:{radius:16},quiet:49,
  width:36,depth:30,height:18,bays:9,depthBays:7,usage:'temple',
  stage:{reach:10.56,width:18,area:190,posts:18,referenceDrop:13},
  published:{width:hondo,depth:hondo,height:hondo,stage:hondo},
  survey:kyotoSurvey('52353692','560650b3-54f0-407f-b1f7-1d9589dcddb2',22.1),
  description:'https://kunishitei.bunka.go.jp/heritage/detail/102/1729',
  // A separately mapped stage should not become a second building. Do
  // not take the whole roof, or a neighbouring shrine, by search radius.
  walkUnder:true,pave:false,parts:[butai],shelters:[butai,westWing,todoroki],visualDetail:{material:'timber',separate:true},
  // Leave the full follow-camera setback between the avatar and handrail.
  entryDeck:'butai',view:[.06,18.32,0,10.7],approachPath:6,
  sightline:[10.2,11,32]
};

export const SENBON={
  id:'fushimi-inari-senbon-torii',name:'伏見稲荷大社 千本鳥居',
  names:['千本鳥居','伏見稲荷大社 千本鳥居','Senbon Torii'],
  lat:34.9667464,lon:135.775082,kind:'torii-path',guides:INARI_WALKS,
  replace:{radius:0},radius:48,spacing:.756,height:2.922,
  usage:'shrine',visualDetail:{material:'timber',separate:true}
};

const record=n=>'https://kunishitei.bunka.go.jp/heritage/detail/102/0000'+n;
const inari={matchPlan:true,pivot:'survey',usage:'shrine',visualDetail:{material:'timber',separate:true}};
export const ROMON={...inari,
  id:'fushimi-inari-romon',name:'伏見稲荷大社 楼門',kind:'shrine-tower-gate',
  names:['伏見稲荷大社','伏見稲荷','伏見稲荷大社 楼門','Fushimi Inari Shrine','Fushimi Inari Taisha','Fushimi Inari Taisha Shrine'],
  lat:34.9671318,lon:135.7726518,way:105449733,facing:266.53,
  footprint:[29.79,11.26,3.04],replace:{radius:9},walkUnder:true,
  survey:kyotoSurvey('52353661','70a2c83b-e0ad-4027-8422-72520fc2620a',13.8),
  height:13.8,bays:3,wings:5,description:record(4717),gallery:record(4718),
  quiet:37,view:[.12,21,0,1],sightline:[5.8,-8.37,31],forecourtSize:[14,4,21.5],approachPath:5.2
};
export const GEHAIDEN={...inari,
  id:'fushimi-inari-gehaiden',name:'伏見稲荷大社 外拝殿',kind:'shrine-offering-stage',
  names:['伏見稲荷大社 外拝殿','Fushimi Inari Gehaiden'],
  lat:34.9671447,lon:135.7728631,way:105449674,facing:266.73,
  footprint:[17.16,12.77,3.08],replace:{radius:7},height:9.8,bays:5,depthBays:3,
  survey:kyotoSurvey('52353661','a42ada8b-afff-438c-ab50-b0d6bc9d047a',9.8),
  description:record(4716),frontWall:4.18,quiet:29,view:[-5.05,12,0,4.22],forecourtSize:[17.33,4.15,13.6],sightline:[9,4.56,13.9]
};
// One CityGML envelope covers both structures. Do not report its joint
// height as a separate measurement of either hall.
export const INNER={...inari,
  id:'fushimi-inari-naihaiden',name:'伏見稲荷大社 内拝殿',kind:'shrine-worship-hall',
  names:['伏見稲荷大社 内拝殿','Fushimi Inari Naihaiden'],
  lat:34.9671613,lon:135.7731951,way:105449716,facing:267.4,
  footprint:[21.95,15.93,3.1],replace:{radius:9},height:9.1,bays:5,frontWall:4.61,
  quiet:37,sightline:[6.4,5,20.1],forecourtSize:[19.77,4.54,18.2],
  view:[-2.96,11.43,0,4.22],approachPath:4.16
};
export const REAR={...inari,
  id:'fushimi-inari-honden',name:'伏見稲荷大社 本殿',kind:'shrine-worship-hall',sanctuary:true,
  lat:34.967173,lon:135.7733547,way:899425893,facing:266.63,
  footprint:[16.67,13.24,3.12],replace:{radius:6},height:9.1,bays:5,description:record(4715)
};

// Roof 105449723 has no confirmed function in the source. Model the
// shelter without asserting the presence of a basin or an occupied shop.
export const INARI_SHELTER={...inari,
  id:'fushimi-inari-shelter',name:'伏見稲荷大社 楼門前の覆屋',kind:'precinct-shelter',
  lat:34.9672194,lon:135.7725088,way:105449723,facing:266.42,
  footprint:[8.24,6.35,2.81],replace:{radius:4},height:4.5,walkUnder:true,
  survey:kyotoSurvey('52353661','b75b5723-c2bf-46c0-bde8-94133478a46d',4.5)
};

// Site outlines, alignment and guide points © OpenStreetMap contributors,
// ODbL 1.0. https://www.openstreetmap.org/copyright
// The hall's published dimensions refer to the structure, not the bounding
// box of its projecting eaves. Only the former are published measurements.
const nara={matchPlan:true,pivot:'survey',usage:'temple',visualDetail:{material:'timber',separate:true}};
const daibutsu='https://www.todaiji.or.jp/information/daibutsuden/';
const cultural=n=>'https://online.bunka.go.jp/heritages/detail/'+n;
export const DAIBUTSUDEN={...nara,
  id:'todaiji-daibutsuden',name:'東大寺 大仏殿',kind:'great-buddha-hall',
  names:['東大寺','東大寺 大仏殿','東大寺金堂','大仏殿','Tōdai-ji','Todai-ji','Todaiji','Great Buddha Hall'],
  lat:34.6889931,lon:135.8398732,way:43558119,facing:179.61,
  width:57.012,depth:50.48,height:48.742,bays:7,coreBays:5,description:'https://kunishitei.bunka.go.jp/heritage/detail/102/2438',figure:{height:14.98,dais:3.05},
  published:{width:daibutsu,depth:daibutsu,height:daibutsu},
  footprint:[74.15,65.8,5],replace:{radius:16},quiet:65,frontWall:25.24,
  view:[3.1,87,0,28],approachPath:6,sightline:[30.8,25,119],forecourtSize:[9.2,25,118]
};
// The lantern is a freestanding artwork, not a building. Gate activation
// on the presence of the matching hall and a dry, unobstructed plaza.
export const OCTAGON={
  id:'todaiji-lantern',name:'東大寺 金銅八角燈籠',kind:'octagonal-lantern',usage:'temple',visualDetail:{material:'steel',separate:true},
  lat:34.6884857,lon:135.8398606,way:351817929,facing:180,replace:{radius:0},
  height:4.621,published:{height:cultural(189016)},owner:DAIBUTSUDEN.id,
  names:['東大寺 八角灯篭','八角灯籠','金銅八角燈籠','Octagonal lantern'],
  view:[.34,8.65,0,2.19],approachPath:2.4
};
export const CHUMON={...nara,
  id:'todaiji-chumon',name:'東大寺 中門',kind:'five-bay-gate',names:['東大寺 中門','Todaiji Chumon','Tōdai-ji Middle Gate'],
  lat:34.6878705,lon:135.8398615,way:354981884,facing:180,
  footprint:[31.92,16.69,3],replace:{radius:8},height:17.43,bays:5,passes:3,
  walkUnder:true,quiet:32,sightline:[8.04,-12,26],forecourtSize:[18,-15,23],
  view:[.12,26,.06,0],approachPath:5.8,description:cultural(146138)
};
export const CHOZUYA={...nara,
  id:'todaiji-chozuya',name:'東大寺 手水舎',kind:'precinct-shelter',
  lat:34.6884653,lon:135.8400252,way:342911924,facing:90,basin:true,
  footprint:[8.83,6.87,3],replace:{radius:4},height:4.64,walkUnder:true
};

// Six separately mapped outlines. Keep each independently selectable in a
// small map. Coordinates of the corner and the two ends are local metres.
// One longitudinal and one transverse part on each side of the courtyard.
function cloister(id,name,lat,lon,way,w,d,elbow,across,along,bays){
  const [x,z]=elbow,ns=Math.abs(along)>Math.abs(across);
  return {...nara,id:'todaiji-'+id,name:'東大寺 '+name,kind:'temple-cloister',
    lat,lon,way,footprint:[w,d,3.1],facing:180,planAngle:ns?90:0,
    replace:{radius:4},height:6.72,walkUnder:true,elbow,across,along,bays,
    outlineChecks:[[x+across*.68,z,true],[x,z+along*.46,true],[x+across*.74,z+along*.68,false]],
    ...(across>0?{description:cultural(195100)}:{})};
}
const galleries=[
  cloister('west-north','西廻廊 北側',34.6884982,135.8392305,591639944,76.11,44.19,[-16.69,-32.91],38.79,70.96,[8,17]),
  cloister('east-north','東廻廊 北側',34.6885064,135.8404975,591639942,75.12,40.26,[14.97,-32.16],-35.1,69.72,[8,17]),
  cloister('west-south','西廻廊 南側',34.687926,135.8393401,43558120,63.83,24.56,[-26.51,7.12],58.43,-19.4,[12,4]),
  cloister('east-south','東廻廊 南側',34.687926,135.8403773,354981885,62.55,24.64,[26.02,6.92],-57.2,-19.4,[12,4])
];
const raku={...nara,kind:'cloister-gate',replace:{radius:5},height:9.08,walkUnder:true};
export const NARA=[DAIBUTSUDEN,OCTAGON,CHUMON,CHOZUYA,...galleries,
  {...raku,id:'todaiji-west-gate',name:'東大寺 西楽門',lat:34.6880967,lon:135.83905,way:591639945,
    footprint:[13.25,10.8,2.4],facing:270},
  {...raku,id:'todaiji-east-gate',name:'東大寺 東楽門',lat:34.6881035,lon:135.8406613,way:591639943,
    footprint:[14.73,10.31,2.4],facing:90}];
// The OSM office outline covers two LOD1 envelopes. Keep both source
// heights. The maximum is a rendering choice for the compound, never a
// measurement of one office, and the pitched roofs are illustrative.
export const JISHU_OFFICE={
  id:'jishu-shrine-office',name:'地主神社 社務所',kind:'precinct-office',usage:'office',
  lat:34.9952498,lon:135.785166,way:102164635,facing:259.354,matchPlan:true,pivot:'survey',
  footprint:[20.19,12.2,2.35],outlineChecks:[[-2,5,true],[2,-5,true],[4,6,false]],
  replace:{radius:3.6},height:5.2,visualDetail:{material:'timber',separate:true},
  surveys:[kyotoSurvey('52353692','218c5723-d875-462f-b2b5-128526fc7597',5.2),
    kyotoSurvey('52353692','be60cc10-6af9-404f-8066-cdfbd4686a18',3.9)]
};
export const KINKI=[KIYOMIZU,JISHU_OFFICE,ROMON,GEHAIDEN,INNER,REAR,SENBON,INARI_SHELTER,...NARA];
