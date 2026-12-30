import {siteMatch,offshoreParts} from './landmarks/site.js';
import { localFrame } from './coordinates.js';
// Landmarks: symbols everybody knows, built by hand where the general rules would get them wrong.
//
// Drawn from the map alone, Tokyo Tower was a stepped office block and stopped at 150 m; a castle keep is a box. A landmark that people know cannot
// be left like that. But the town is still made from the map: a landmark only replaces the few map buildings that are the landmark itself.
//
// The design has two layers, so that more can be added later without touching the core (other parts of Japan, other countries):
//
//   1. KINDS (builders). A kind knows how to draw one sort of thing from a handful of numbers: 'lattice-tower', 'round-tower', 'candle-tower' ...
//      A builder is a function (landmark, context) => void. New kinds are added with registerBuilder(kind, fn).
//   2. LANDMARKS (data). One entry per landmark: where it is, which kind it is, and its numbers. Entries are plain data (they can be kept as JSON),
//      so most new landmarks need no code at all: the Eiffel Tower is a 'lattice-tower' with other numbers. Packs are added with registerLandmarks(list).
//
// A pack is therefore a list of entries, plus (only when it brings a new sort of thing) a builder or two. The pack for Japan is src/landmarks/japan.js.
// A page can add its own before building a town:  hakoniwa.landmarks.registerLandmarks([...]),  hakoniwa.landmarks.registerBuilder('my-kind', fn).
//
// Rules a landmark keeps:
//   - It is placed by the map: at the map building it replaces (the nearest one to its latitude and longitude), facing as that building faces.
//   - Its numbers are common knowledge about it (overall height, the heights of its decks or storeys), never guesses about the town around it.
//   - If its place is not in the town, or its builder fails, nothing happens and the map is drawn as usual. A landmark can never break a town.

const BUILDERS = new Map(), LANDMARKS = [];
export function registerBuilder(kind, build) { BUILDERS.set(kind, build); }
export function registerLandmarks(list) { for (const m of list) { const at = LANDMARKS.findIndex(q => q.id === m.id); if (at >= 0) LANDMARKS[at] = m; else LANDMARKS.push(m); } }
export function listLandmarks() { return LANDMARKS.slice(); }

// Where a latitude and longitude fall in a scene (east is +x, north is −z; the same sums as fetch.js).
export function placeOf(scene, lat, lon) {
  return localFrame(scene.center)?.toLocal(lat, lon) ?? null;
}

// A landmark may claim a bridge the map draws (`bridges: [{ lat, lon, style, ... }]` in its entry): the ordinary deck and railings are then left
// off, and the landmark's builder makes the bridge. Called before the ordinary bridges are built.
export function claimBridges(scene, surface) {
  for (const m of LANDMARKS) for (const spec of m.bridges || []) { const at = placeOf(scene, spec.lat, spec.lon); if (!at) continue;
    let best = null; for (const b of surface.bridges) { const p = b.points[Math.floor(b.points.length / 2)], d = Math.hypot(p[0] - at[0], p[1] - at[1]); if (d < (spec.reach ?? 45) && (!best || d < best.d)) best = { b, d }; }
    if (best && !best.b.landmark) best.b.landmark = { ...spec, id: m.id }; }
}

// Builds every registered landmark that stands in this scene. `tools` is what buildings.js lends: { scene, surface, batch, info } where info[i] describes
// map building i ({ i, b, x, z, o, n }). Returns the set of map buildings the landmarks replaced (buildings.js then leaves those out).
export function buildLandmarks(tools) {
  const { scene, info } = tools, replaced = new Set(), half = scene.size / 2, built = [];
  for (const m of LANDMARKS) {
    const build = BUILDERS.get(m.kind), at = placeOf(scene, m.lat, m.lon);
    if (!build || !at || Math.abs(at[0]) > half - 10 || Math.abs(at[1]) > half - 10) continue;
    const offshore=m.overSea&&offshoreParts(scene,info,m);
    if(m.overSea&&!offshore)continue;
    const reach = m.replace?.radius ?? 30, near = info.filter(q => !replaced.has(q.i) && Math.hypot(q.x - at[0], q.z - at[1]) < reach);
    // The landmark stands where the map has it: on the tallest of the map buildings at its place (their shapes also give the way it faces).
    const found=siteMatch(scene,info,m);
    if(m.matchPlan===true && (!found||replaced.has(found.anchor.i)||found.parts.some(q=>replaced.has(q.i))))continue;
    const anchor = found ? found.anchor : near.slice().sort((p, q) => (q.b.height || 0) - (p.b.height || 0))[0];
    const site = { x: anchor ? anchor.x : at[0], z: anchor ? anchor.z : at[1], ux: anchor ? anchor.o.ux : 1, uz: anchor ? anchor.o.uz : 0, near, anchor };
    if(m.overSea){
      // The surveyed gate lies in the water. Do not snap it to a nearby
      // building or consume a waterfront shop when the coast is clipped.
      [site.x,site.z]=at;
      site.near=offshore.filter(q=>!replaced.has(q.i));
    }
    if(found){
      [site.x,site.z]=found.origin;
      site.parts=found.parts;
      site.near=[found.anchor,...found.parts];
    }
    const mine = new Set();
    try { tools.surface?.solids?.as?.('wall'); const result=build(m, { ...tools, ...tools.finishFor?.(m), site, taken: replaced, replace: q => mine.add(q.i) });
      if(result===false)continue;   /* taken: the map buildings other landmarks already stand on */ for (const i of mine) replaced.add(i); built.push(m.id);
      if(tools.surface)(tools.surface.landmarkSites||=[]).push({x:site.x,z:site.z,height:m.height||25,
        id:m.id, name:m.name, ...(Number.isFinite(site.datum)?{datum:site.datum}:{}), ...(m.survey?{survey:m.survey}:{}), ...(m.surveys?{surveys:m.surveys}:{}), ...(m.usage?{usage:m.usage}:{}), ...(m.marine?{marine:true}:{}), ...(m.entryDeck?{entryDeck:m.entryDeck}:{}), dimensions:m.published||null, modelHeight:m.marine?null:m.height??null, buildingIndices:[...mine], ...(site.rows?{rows:site.rows}:{}),...(site.entry||(found&&m.view?{view:m.view,facing:m.facing,names:m.names,...(m.approachPath?{approachPath:m.approachPath}:{})}:{})),
        landmark:true,radius:Math.max(5,Math.min(22,reach*.75))});
    }
    catch (error) { console.warn(`landmark ${m.id} was left to the map:`, error); }        // (what it had drawn so far stays; the map buildings stay too)
  }
  scene.landmarksBuilt = built;
  // Export the association as plain data so an external experiment can
  // inspect the same features without instantiating a renderer.
  if(tools.surface?.landmarkSites?.length){
    scene.modelRecords=tools.surface.landmarkSites.map(s=>({
      id:s.id,name:s.name,dimensions:s.dimensions,modelHeight:s.modelHeight,buildingIndices:s.buildingIndices,
      ...(s.rows?{rows:s.rows}:{}), ...(s.survey?{survey:s.survey}:{}), ...(s.surveys?{surveys:s.surveys}:{}), ...(s.usage?{usage:s.usage}:{})
    }));
    // Hand-modelled landmarks can use a surveyed roof even if the optional
    // network layer is disabled. Carry the credit into photos and GLBs too.
    const wards=new Set(scene.modelRecords.flatMap(m=>[m.survey?.city,...(m.surveys||[]).map(q=>q.city)]));
    if(wards.has('13106')||wards.has('26100')){
      const credits=scene.credits=[...(scene.credits||[])];
      const link='https://www.mlit.go.jp/plateau/';
      const licence='https://creativecommons.org/licenses/by/4.0/';
      for(const [code,name] of [['13106','台東区'],['26100','京都市']]){
        if(wards.has(code)&&!credits.some(c=>c.text?.includes('PLATEAU')&&c.text.includes(name)&&c.text.includes('2025')))
          credits.push({text:'PLATEAU '+name+' 2025 (建物を加工 / adapted)',link});
      }
      if(scene.modelRecords.some(m=>m.survey?.profile?.datum==='front-court')&&!credits.some(c=>c.link?.endsWith('/tokyopc-23ku-2024'))){
        credits.push({text:'東京都デジタルツイン実現プロジェクト 区部点群データ（東京都）屋根の断面を推定 / adapted',
          link:'https://www.geospatial.jp/ckan/dataset/tokyopc-23ku-2024'});
      }
      if(!credits.some(c=>c.link===licence))credits.push({text:'CC BY 4.0',link:licence});
    }
  }else delete scene.modelRecords;
  return replaced;
}
