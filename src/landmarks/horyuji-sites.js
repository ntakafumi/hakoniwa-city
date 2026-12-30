// Horyu-ji western precinct. The centres, bearings and roof envelopes
// below are derived from the saved local OpenStreetMap building polygons
// (OpenFreeMap/OpenMapTiles, ODbL); they are not surveyed column spans.
// Heights: AIJ 2001 annual conference abstract 21211, Table 1:
// https://uotushaji.co.jp/bunken/1.pdf#page=2 (最高高さ).
// Interior, finish and framing dimensions are illustrative estimates.
const heightSource='https://uotushaji.co.jp/bunken/1.pdf#page=2';
const common={matchPlan:true,pivot:'survey',usage:'temple',
  visualDetail:{material:'timber',separate:true}};
export const KONDO={...common,
  id:'horyuji-kondo',name:'法隆寺 金堂',names:['法隆寺 金堂','法隆寺金堂','Horyu-ji Kondo','Hōryū-ji Golden Hall'],
  lat:34.6142741731,lon:135.7344555783,facing:171.53,footprint:[23.35,20.44,3.2],
  kind:'horyuji-kondo',replace:{radius:7},height:16.07,bays:5,depthBays:4,quiet:18,
  view:[1.82,20,0,0],approachPath:5,forecourtSize:[20,11.8,20,'gravel'],sightline:[7,11,25],
  published:{height:heightSource},description:'https://kunishitei.bunka.go.jp/heritage/detail/102/2681'
};
export const CHUMON={...common,
  id:'horyuji-chumon',name:'法隆寺 中門',names:['法隆寺','法隆寺 中門','法隆寺中門','Horyu-ji','Horyuji','Hōryū-ji','Horyu-ji Middle Gate'],
  lat:34.6139643433,lon:135.7343190849,facing:171.67,footprint:[20.65,14.94,3.2],
  kind:'horyuji-chumon',replace:{radius:6},height:14.44,bays:4,depthBays:3,
  walkUnder:true,quiet:28,view:[0,25,0,0],approachPath:5.5,
  forecourtSize:[16,8.5,20,'gravel'],sightline:[7,7,32],
  published:{height:heightSource},description:'https://kunishitei.bunka.go.jp/heritage/detail/102/2682'
};
export const DAIKODO={...common,
  id:'horyuji-daikodo',name:'法隆寺 大講堂',names:['法隆寺 大講堂','法隆寺大講堂','Horyu-ji Daikodo','Hōryū-ji Great Lecture Hall'],
  lat:34.6147469176,lon:135.7341728697,facing:170.88,footprint:[40.32,23.35,4.2],
  kind:'horyuji-daikodo',replace:{radius:9},height:13.56,bays:9,quiet:27,
  view:[.4,26,0,7],approachPath:5,forecourtSize:[30,12,26,'gravel'],sightline:[7,11,36],
  published:{height:heightSource},description:'https://online.bunka.go.jp/heritages/detail/190523'
};
export const HORYUJI=[KONDO,CHUMON,DAIKODO];
