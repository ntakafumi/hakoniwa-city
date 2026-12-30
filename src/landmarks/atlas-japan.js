import {taito} from './precinct-sites.js';
// Named anchors are in WGS84 (latitude, longitude), facing clockwise from
// true north. footprint = long side, short side and centre tolerance (m).
// The OSM way is a record of the alignment check, not a universal lookup key.
// Only values listed in published are from dimensional documentation.
const station='https://www.kanazawa-kankoukyoukai.or.jp/article/detail_307.html';
const brick='https://akarenga-exhibitionguide.pref.hokkaido.lg.jp/gallery/2f/gallery03/01/';
const science='https://www.city.nagoya.jp/kankou/kankouinfo/1013766/1013767/1013790/1013806.html';
export const PLACES_JP=[
  {id:'nagoya-planetarium',name:'名古屋市科学館 プラネタリウム',kind:'planetarium',
    lat:35.165111,lon:136.900137,names:['名古屋市科学館','Nagoya City Science Museum'],view:[-2,-86,0,-10],
    footprint:[38.3,38,4],facing:175.35,replace:{radius:7},
    walkUnder:true,quiet:70,sightline:[7,-28,94],forecourtSize:[16,-15,51],
    height:50.2,clearance:11,diameter:39.2,visualDetail:{material:'panel'},
    published:{diameter:science,clearance:science},
    description:'https://www.ncsm.city.nagoya.jp/about/detail/facilities.html',
    parts:[{lat:35.165086,lon:136.899793,footprint:[117.8,38.7,6],planAngle:175.1,way:52510647,clearSpan:35},
           {lat:35.164786,lon:136.899754,footprint:[54.9,26.5,4],planAngle:175.4,way:233065186},
           {lat:35.164827,lon:136.900377,footprint:[27.4,26.5,4],way:233065184}]},
  {id:'sapporo-akarenga',name:'北海道庁旧本庁舎',kind:'red-brick-office',lat:43.063941,lon:141.347981,way:36331476,
    names:['北海道庁旧本庁舎','赤れんが庁舎','Former Hokkaido Government Office'],view:[-2,80,0,15],
    footprint:[56.8,37.8,5],facing:79.3,datum:14,replace:{radius:13},quiet:73,
    height:33,forecourtSize:[19,17,31],sightline:[9,18,126],visualDetail:{material:'stone'},
    published:{height:brick}},
  {id:'mojiko',name:'門司港駅',kind:'harbour-terminal',lat:33.945147,lon:130.961498,
    names:['門司港駅','門司港','Mojikō Station','Mojiko Station'],view:[-2.75,51,-2.75,16],
    footprint:[65.1,38.8,5],facing:38.2,datum:14,replace:{radius:10},quiet:75,
    height:18.23,frontWall:14.25,forecourtSize:[57,10,52],sightline:[19,14,62],visualDetail:{material:'stone'},
    description:'https://www.jrkyushu.co.jp/company/mojiko_sta/ekiannai/01gaikan.html'},
  {id:'ueno-honkan',name:'東京国立博物館 本館',kind:'museum-honkan',lat:35.718837,lon:139.776444,
    names:['東京国立博物館','東京国立博物館 本館','Tokyo National Museum'],view:[-15.05,103,-16.02,59.73],approachPath:32,
    footprint:[115.3,96.7,7],facing:210.2,datum:39,replace:{radius:16},quiet:97,
    // The maximum LOD2 span and two local roof estimates have different
    // reference levels. Never promote a profile value to measuredHeight.
    survey:{...taito('53394662','984b34d2-1a73-43f4-8bdf-a05120fff432',29.7,30.66),
      profile:{dataset:'東京都区部点群 / Tokyo wards 2024',reference:'https://www.geospatial.jp/ckan/dataset/tokyopc-23ku-2024',
        base:17.04,units:'m',datum:'front-court',crs:'EPSG:6677',ridge:29.4,portico:12.0}},
    height:30.66,frontWall:42.48,forecourtSize:[76,31,59],sightline:[23,32,130],visualDetail:{material:'stone',separate:true},
    description:'https://www.tnm.jp/modules/r_free_page/index.php?id=115'},
  // The pivot is the centre of the lantern in PLATEAU LOD2, not the
  // bounding-box centre. The 24.4 m attribute is distinct from its tip.
  {id:'ueno-hyokeikan',name:'東京国立博物館 表慶館',kind:'museum-hyokeikan',lat:35.718592,lon:139.775247,
    names:['表慶館','東京国立博物館 表慶館','東京国立博物館表慶館','Hyokeikan','Hyōkeikan'],view:[.12,38.44,0,11.65],approachPath:16.34,
    footprint:[81,38.6,9],pivot:'survey',facing:120.6,datum:15,replace:{radius:15},quiet:48,
    survey:taito('53394662','e6bd4673-d246-499a-aeed-141248016837',24.4,30.27),
    height:30.27,frontWall:8.04,forecourtSize:[13.3,7.96,21.6],sightline:[5.78,9.41,48],visualDetail:{material:'stone',separate:true},
    description:'https://www.tnm.jp/modules/r_free_page/index.php?id=2067&lang=ja'},
  {id:'izumo-kagura',name:'出雲大社 神楽殿',kind:'kagura-hall',lat:35.401507,lon:132.684426,way:412920137,
    names:['出雲大社 神楽殿','出雲大社神楽殿','Izumo Taisha Kaguraden'],view:[0,63,0,22],
    footprint:[72.4,34.1,5],facing:183.3,planAngle:93.3,datum:22,replace:{radius:14},quiet:77,
    height:19.4,rope:13,frontWall:22.45,forecourtSize:[35,20,66,'gravel'],sightline:[12,20,67],visualDetail:{material:'timber'},
    published:{rope:'https://izumooyashiro.or.jp/kaguraden'}},
  {id:'kanazawa-tsuzumi',name:'金沢駅 鼓門',kind:'drum-gate',lat:36.577796,lon:136.649106,
    names:['金沢駅','金沢駅 鼓門','鼓門','Kanazawa Station'],view:[-1.8,28,0,0],
    footprint:[22.8,10,3.5],way:834269373,walkUnder:true,replace:{radius:7},quiet:60,
    facing:121.2,height:13.7,sightline:[10,-13,44],visualDetail:{material:'timber'},
    published:{height:'https://www.kanazawa-kankoukyoukai.or.jp/spot/detail_10050.html'}},
  {id:'kanazawa-dome',name:'金沢駅 もてなしドーム',kind:'canopy-shell',lat:36.577975,lon:136.648746,
    footprint:[84.7,65.9,6],way:104629019,walkUnder:true,replace:{radius:17},quiet:81,
    height:29.5,curvature:90,facing:122,visualDetail:{material:'steel'},
    published:{height:station,curvature:station},
    shelters:[
      {id:'east-terminal',lat:36.578221,lon:136.649293,footprint:[106.7,78.7,6],way:221325095,walkUnder:true,height:5.4},
      {id:'south-terminal',lat:36.57757,lon:136.648556,footprint:[72,64.4,6],way:221325077,walkUnder:true,height:4.75},
      {id:'south-walk',lat:36.577495,lon:136.649116,footprint:[46.4,38.9,5],way:221325079,walkUnder:true,height:4.75}]}
].map(site=>({...site,matchPlan:true}));
