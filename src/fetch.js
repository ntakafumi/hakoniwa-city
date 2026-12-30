import { countryCode } from './local-details.js';
import { readRide, distinctRides } from './park-context.js';
import { eastScale, NORTH_METRES_PER_DEGREE } from './coordinates.js';
import {fringeCollector} from './style/fringe.js';
import { shopName } from './shop-signs.js';
import { readBuilding } from './mapped-buildings.js';
// Fetches the map and elevations and packs them as "raw data".
// Map: OpenFreeMap (vector tiles in the OpenMapTiles schema)   Elevation: GSI Japan / Open-Meteo
// Shapes are only cut out here; no decisions about the look are made (those are in spec.js).
import {reliefSurvey} from './terrain-profile.js';
import { decodeTile, gunzipIfNeeded } from './mvt.js';
import { clipPolygonRect, clipLineRect, mergePieces, polygonArea, ringArea, round2 } from './geo.js';
import { t, getLanguage } from './i18n.js';

const TILEJSON = 'https://tiles.openfreemap.org/planet';
const LAYERS = ['building', 'transportation', 'water', 'waterway', 'landuse', 'landcover', 'park', 'poi'];
export const OSM_CREDIT = { text: 'OpenFreeMap © OpenMapTiles · © OpenStreetMap contributors', link: 'https://www.openstreetmap.org/copyright' };

export async function geocode(query) {
  const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q: query, format: 'jsonv2', addressdetails: '1', limit: '5', 'accept-language': getLanguage() === 'ja' ? 'ja,en' : 'en,ja' });
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const list = await response.json();
  if (!Array.isArray(list)) throw new Error('Invalid search response');
  return list.filter(item => item?.display_name && item.lat != null && item.lon != null && Math.abs(Number(item.lat)) <= 90 && Math.abs(Number(item.lon)) <= 180).map(item => ({ name: item.display_name, lat: Number(item.lat), lon: Number(item.lon),
    ...(countryCode(item.address?.country_code) ? {countryCode:countryCode(item.address.country_code)} : {}) }));
}

const roundRing = ring => ring.map(([x, z]) => [round2(x), round2(z)]);

export async function fetchMap(lat, lon, size, { log = () => {} } = {}) {
  if (!(lat > -85 && lat < 85 && lon >= -180 && lon <= 180)) throw new Error(t('fetch.badLatLon'));
  if (!(size >= 100 && size <= 1000)) throw new Error(t('fetch.badSize'));
  const meta = await (await fetch(TILEJSON,{signal:AbortSignal.timeout(10000)})).json();
  const zoom = Math.min(meta.maxzoom ?? 14, 14), count = 2 ** zoom, template = meta.tiles[0];
  const cx = (lon + 180) / 360 * count;
  const cy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * count;
  const tileM = 40075016.686 * Math.cos(lat * Math.PI / 180) / count;
  const half = size / 2, margin = half / tileM;
  const raw = { buildings: [], roads: [], rails: [], water: [], waterways: [], areas: [], pois: [], trees: [] };
  // TileJSON schema version is not necessarily the date of the map.
  // Retain the tile-set identifier but never keep URL parameters or tokens.
  const revision=String(template).match(/\/planet\/([\d_-]+)\//)?.[1]||null;
  raw.mapInfo={provider:'OpenFreeMap',schema:'OpenMapTiles',revision,zoom,
    fetched:new Date().toISOString(),schemaVersion:meta.version==null?null:String(meta.version)};
  const fringe=fringeCollector(half,520,12500);
  const buildingPieces = new Map();
  let anonymous = 0;

  for (let tx = Math.floor(cx - margin); tx <= Math.floor(cx + margin); tx++) {
    for (let ty = Math.floor(cy - margin); ty <= Math.floor(cy + margin); ty++) {
      if (ty < 0 || ty >= count) continue;
      const url = template.replace('{z}', zoom).replace('{x}', ((tx % count) + count) % count).replace('{y}', ty);
      log(t('fetch.tile', { z: zoom, x: tx, y: ty }));
      let layers;
      try {
        const response = await fetch(url,{signal:AbortSignal.timeout(10000)});
        if (response.status === 404) continue;
      if (!response.ok) throw new Error(t('fetch.tileError', { status: response.status }));
        layers = decodeTile(await gunzipIfNeeded(new Uint8Array(await response.arrayBuffer())), LAYERS);
      } catch { continue; }
      // the part this tile is responsible for (its overlap with the area)
      const x0 = Math.max(-half, (tx - cx) * tileM), x1 = Math.min(half, (tx + 1 - cx) * tileM);
      const z0 = Math.max(-half, (ty - cy) * tileM), z1 = Math.min(half, (ty + 1 - cy) * tileM);
      if (x0 >= x1 || z0 >= z1) continue;
      const outside=layers.building?fringe.tile((tx-cx)*tileM,(ty-cy)*tileM,tileM):null;
      for (const [name, layer] of Object.entries(layers)) {
        const local = ([u, v]) => [(tx + u / layer.extent - cx) * tileM, (ty + v / layer.extent - cy) * tileM];
        for (const feature of layer.features) {
          const p = feature.props, cls = p.class || '';
          if (feature.type === 1) {
            if (name !== 'poi') continue;
            for (const point of feature.geom) {
              const [x, z] = local(point);
              if (x >= x0 && x < x1 && z >= z0 && z < z1) raw.pois.push({ x: round2(x), z: round2(z), class: cls, subclass: p.subclass || '', name: shopName(p['name:ja'] || p.name), rank: p.rank ?? 99 });
            }
          } else if (feature.type === 2) {
            for (const line of feature.geom){
              const pointsRaw=line.map(local);
              if(outside&&name==='transportation'&&!['rail','transit'].includes(cls)&&!p.brunnel&&Number(p.layer||0)===0&&p.access!=='private'&&p.access!=='no'){
                const x=(tx-cx)*tileM,z=(ty-cy)*tileM,r=fringe.extent;
                for(const part of clipLineRect(pointsRaw,Math.max(-r,x),Math.max(-r,z),Math.min(r,x+tileM),Math.min(r,z+tileM)))
                  fringe.road(roundRing(part),cls);
              }
              for (const part of clipLineRect(pointsRaw, x0, z0, x1, z1)) {
              const points = roundRing(part);
              if (name === 'waterway') raw.waterways.push({ points, class: cls, brunnel: p.brunnel || '' });
              else if (name === 'transportation') {
                const item = { points, class: cls,
                  ...(Number(p.width)>=1.6 && Number(p.width)<=40?{width:Number(p.width)}:{}),
                  ...(Number.isInteger(Number(p.lanes)) && Number(p.lanes)>0 && Number(p.lanes)<=10?{lanes:Number(p.lanes)}:{}),
                  subclass: p.subclass || '', brunnel: p.brunnel || '', layer: p.layer || 0, oneway: p.oneway || 0, service: p.service || '', surface: p.surface || '',
                  ...(p.location?{location:p.location}:{}), ...(p.tunnel!=null?{tunnel:p.tunnel}:{}), ...(p.covered!=null?{covered:p.covered}:{}) };
                (['rail', 'transit'].includes(cls) ? raw.rails : raw.roads).push(item);
              }
              }
            }
          } else if (feature.type === 3) {
            for (const polygon of feature.geom) {
              const rings=polygon.map(ring=>ring.map(local));
              if(outside&&['landcover','landuse','water','park'].includes(name)&&p.brunnel!=='tunnel')
                fringe.land((tx-cx)*tileM,(ty-cy)*tileM,tileM,rings,name,cls);
              const clipped = clipPolygonRect(rings, x0, z0, x1, z1);
              if(!clipped&&outside&&name==='building'&&!p.hide_3d&&!p.render_min_height)
                outside(rings,p.render_height);
              if (!clipped) continue;
              if (name === 'building') {
                if (p.hide_3d) continue;
                // Buildings in a tile are grouped by height and have no ID of their own.
                // Only the fragments that touch a tile border are collected, to be joined to the neighbouring tile's fragments later.
                const inner = v => Math.abs(Math.abs(v) - half) > 1e-6;
                const onSeam = clipped[0].some(([x, z]) => (inner(x) && (Math.abs(x - x0) < 1e-6 || Math.abs(x - x1) < 1e-6)) || (inner(z) && (Math.abs(z - z0) < 1e-6 || Math.abs(z - z1) < 1e-6)));
                const key = onSeam ? 'seam' + p.render_height + '/' + (p.render_min_height || 0) : 'solo' + anonymous++;
                const entry = buildingPieces.get(key) || buildingPieces.set(key, { pieces: [], height: p.render_height, minHeight: p.render_min_height || 0 }).get(key);
                entry.pieces.push(clipped);
              } else if (name === 'water') raw.water.push({ rings: clipped.map(roundRing), class: cls, brunnel: p.brunnel || '' });
              else if (name === 'transportation') {
                if (cls === 'path' || cls === 'pier') raw.areas.push({ rings: clipped.map(roundRing), class: cls === 'pier' ? 'pier' : 'plaza', layer: 'transportation' });
              } else raw.areas.push({ rings: clipped.map(roundRing), class: cls, subclass: p.subclass || '', layer: name });
            }
          }
        }
      }
    }
  }
  for (const { pieces, height, minHeight } of buildingPieces.values()) {
    for (const rings of mergePieces(pieces)) {
      if (polygonArea(rings) < 2) continue;
      const fixed = rings.map((ring, i) => { const r = roundRing(ring); if ((ringArea(r) > 0) !== (i === 0)) r.reverse(); return r; });
      // OpenMapTiles puts 5 m on buildings of unknown height. That value is treated as "unknown".
      const known = typeof height === 'number' && height > 0 && height <= 600 && height !== 5;
      raw.buildings.push({ rings: fixed, height: known ? height : null, minHeight, ...(known?{heightSource:'tile'}:{}) });
    }
  }
  const edge=fringe.finish();
  if(edge)raw.fringe=edge;
  return raw;
}

// --- Elevation -------------------------------------------------------------------
const GSI_LAYERS = [['dem5a', 15, 'DEM5A'], ['dem5b', 15, 'DEM5B'], ['dem5c', 15, 'DEM5C'], ['dem', 14, 'DEM10B']];
const demCache = new Map();
function demTile(layer, zoom, x, y) {
  const key = `${layer}/${zoom}/${x}/${y}`;
  if (!demCache.has(key)) demCache.set(key, fetch(`https://cyberjapandata.gsi.go.jp/xyz/${key}.txt`, { signal: AbortSignal.timeout(6000) }).then(async response => {
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return (await response.text()).split('\n').map(row => row.split(',').map(v => (v === 'e' || v === '' ? NaN : Number(v))));
  }).catch(error => { demCache.delete(key); throw error; }));
  return demCache.get(key);
}
async function gsiHeight(lat, lon) {
  for (const [layer, zoom, source] of GSI_LAYERS) {
    const span = 256 * 2 ** zoom;
    const x = Math.floor((lon + 180) / 360 * span);
    const y = Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * span);
    const tile = await demTile(layer, zoom, x >> 8, y >> 8);
    const height = tile?.[y & 255]?.[x & 255];
    if (Number.isFinite(height)) return [height, source];
  }
  return [NaN, ''];
}
function gridCoordinates(lat, lon, size, count) {
  const out = [];
  for (let row = 0; row < count; row++) for (let col = 0; col < count; col++) {
    const x = (col / (count - 1) - 0.5) * size, z = (row / (count - 1) - 0.5) * size;
    out.push([lat - z / NORTH_METRES_PER_DEGREE, lon + x / (eastScale(lat))]);
  }
  return out;
}
export function makeTerrain(count, values, source, link) {
  const min = Math.min(...values), max = Math.max(...values);
  return { count, heights: values.map(v => Math.round((v - min) * 100) / 100), minElevation: min, maxElevation: max, source, link };
}
export async function fetchTerrain(lat, lon, size, { allowGlobal = false, log = () => {} } = {}) {
  if (lat >= 20 && lat <= 46 && lon >= 122 && lon <= 154) {
    try {
      log(t('fetch.gsi'));
      const count = Math.min(201, Math.ceil(size / 5) + 1), values = [], sources = new Set();
      for (const [a, b] of gridCoordinates(lat, lon, size, count)) {
        const [height, source] = await gsiHeight(a, b);
        values.push(height); if (source) sources.add(source);
      }
      // fill gaps (water and so on) from nearby values
      let missing = values.filter(v => !Number.isFinite(v)).length;
      // A town on the coast: the tiles have no heights over open sea, and where the sea took up much of the square the whole terrain was given up
      // (a harbour town came out flat, with no elevation credit). Where the land that was measured lies low, the gaps are sea: level 0.
      if (missing >= values.length * 0.4 && missing < values.length) { const land = values.filter(Number.isFinite), lowest = Math.min(...land);
        if (lowest < 8) { for (let i = 0; i < values.length; i++) if (!Number.isFinite(values[i])) values[i] = Math.min(0, lowest); missing = 0; } }
      if (missing < values.length * 0.4) {
        for (let pass = 0; pass < count && values.some(v => !Number.isFinite(v)); pass++) {
          const copy = values.slice();
          for (let i = 0; i < values.length; i++) if (!Number.isFinite(copy[i])) {
            const near = [i - 1, i + 1, i - count, i + count].filter(j => j >= 0 && j < values.length && Number.isFinite(copy[j]));
            if (near.length) values[i] = Math.min(...near.map(j => copy[j]));
          }
        }
        if (values.every(Number.isFinite)) return makeTerrain(count, values, `GSI Japan elevation tiles (${[...sources].sort().join(', ')}), processed / 国土地理院 標高タイルを加工`, 'https://maps.gsi.go.jp/development/ichiran.html');
      }
      log(t('fetch.gsiMissing'));
    } catch (error) { log(t('fetch.gsiError', { message: error.message })); }
  }
  if (allowGlobal) {
    try {
      log(t('fetch.global'));
      const count = Math.max(3, Math.min(10, Math.ceil(size / 90) + 1)), coords = gridCoordinates(lat, lon, size, count);
      const query = new URLSearchParams({ latitude: coords.map(c => c[0].toFixed(6)).join(','), longitude: coords.map(c => c[1].toFixed(6)).join(',') });
      const data = await (await fetch('https://api.open-meteo.com/v1/elevation?' + query, { signal: AbortSignal.timeout(6000) })).json();
      if (Array.isArray(data.elevation) && data.elevation.length === count * count && data.elevation.every(Number.isFinite)) return makeTerrain(count, data.elevation, 'Open-Meteo / Copernicus DEM GLO-90', 'https://open-meteo.com/en/docs/elevation-api');
    } catch (error) { log(t('fetch.globalError', { message: error.message })); }
  }
  return null;
}

// Three DEM scales supply nearby ground and the far ridges. Preserve the
// 180-direction tan array so older maps and third-party viewers still work.
async function demPng(zoom, x, y) {
  const key = `dem_png/${zoom}/${x}/${y}`;
  if (!demCache.has(key)) demCache.set(key, (async () => {
    const response = await fetch(`https://cyberjapandata.gsi.go.jp/xyz/${key}.png`, { signal: AbortSignal.timeout(5000) });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const bitmap = await createImageBitmap(await response.blob()), c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
    const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(bitmap, 0, 0); bitmap.close?.();
    const px = ctx.getImageData(0, 0, 256, 256).data, out = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) { const v = px[i * 4] * 65536 + px[i * 4 + 1] * 256 + px[i * 4 + 2]; out[i] = v === 8388608 || px[i * 4 + 3] === 0 ? NaN : (v < 8388608 ? v : v - 16777216) * 0.01; }   // (no data is unknown)
    return out;
  })().catch(() => { demCache.delete(key); return null; }));
  const current=demCache.get(key);
  if(demCache.size>64){
    for(const k of demCache.keys())if(k.startsWith('dem_png/')&&k!==key){demCache.delete(k);break;}
  }
  return current;
}
export async function fetchHorizon(lat, lon, baseHeight = 0, { log } = {}) {
  if (typeof createImageBitmap === 'undefined' || lat < 20 || lat > 46 || lon < 122 || lon > 154) return null;
  const survey=reliefSurvey(lat,lon),until=Date.now()+4800;
  for(let i=0;i<survey.order.length;i++){
    const tile=survey.order[i],left=until-Date.now();
    if(left<60)break;
    let timer;
    const request=demPng(tile.z,tile.x,tile.y);
    const value=await Promise.race([request,new Promise(resolve=>{timer=setTimeout(resolve,left);})]);
    clearTimeout(timer);
    if(value===undefined)break;
    survey.add(tile,value);
    if(i+1<survey.order.length&&Date.now()+320<until)await new Promise(resolve=>setTimeout(resolve,320));
  }
  const h=survey.result(baseHeight);
  if(h)log?.('skyline: '+Math.round(Math.atan(Math.max(...h.tan))*180/Math.PI*10)/10+'° at its highest');
  return h;
}

// Fetches all the raw data for a given place.
// What the vector tiles leave out, asked of OpenStreetMap itself (the Overpass API), once per place and kept in the saved file: for each road
// its lanes, speed limit, direction, sidewalks and name; and the points that matter to traffic and to people on foot (signals, crossings, stop
// signs, bus stops, station entrances, lifts). Coordinates are the town's own (x east, z south, metres from the middle).
// If the server refuses, is busy or cannot be reached, the town is built all the same and the rules fill the gaps: this never stops anything.
export const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
export function parseOsmTags(data, lat, lon) {
  const kx = eastScale(lat), X = lo => Math.round((lo - lon) * kx * 100) / 100, Z = la => Math.round((lat - la) * NORTH_METRES_PER_DEGREE * 100) / 100, num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const torii=[], tidalPaths=[], seenGates=new Set();
  const equipment=[], rides=[], parkAreas=[], parkTracks=[], sites=[], ways = [], nodes = [], towers = [], powerLines = [], businesses = [], buildingDetails = [];   // towers: what the map marks as a tower, a mast, a chimney or a pylon; powerLines: the lines the pylons carry
  for (const e of data.elements || []) { const t = e.tags || {};
    if(e.type==='node' && Number.isFinite(e.lat) && Number.isFinite(e.lon)){
      const record=kind=>equipment.push({id:e.id,kind,x:X(e.lon),z:Z(e.lat),layer:num(t.layer)||0});
      if(t.power==='pole')record('power');
      if(t.highway==='street_lamp')record('lamp');
      if(t.railway==='catenary_mast'||t.power==='catenary_mast')record('catenary');
      if(t.aerialway==='pylon')record('ropeway');
      if(t.highway==='traffic_signals')record('signal');
      if(t.traffic_sign||t.highway==='stop'||t.highway==='give_way')record('sign');
    }
    if(e.type==='way' && t.tidal==='yes' && ['path','footway','pedestrian','steps'].includes(t.highway) &&
       (!t.bridge||t.bridge==='no') && !t.tunnel && !(Number(t.layer)>0) && Number.isSafeInteger(e.id) &&
       e.geometry?.length>=2 && e.geometry.length<1500 && e.geometry.every(p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon))){
      tidalPaths.push({id:e.id,points:e.geometry.map(p=>[X(p.lon),Z(p.lat)])});
    }
    if(e.type==='way' && t.man_made==='ceremonial_gate' && t.ceremonial_gate==='torii' &&
       e.geometry?.length>=2 && !seenGates.has(e.id) && Number.isSafeInteger(e.id) &&
       e.geometry.every(p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon))) {
      // The crossing node in the middle belongs to the path, not a third pier.
      const a=e.geometry[0],b=e.geometry[e.geometry.length-1];
      const endpoints=[[X(a.lon),Z(a.lat)],[X(b.lon),Z(b.lat)]];
      const span=Math.hypot(endpoints[0][0]-endpoints[1][0],endpoints[0][1]-endpoints[1][1]);
      if(span>=1.45&&span<=38){
        const h=/^\d+(\.\d+)?\s*m?$/i.test(String(t.height||'').trim())?num(t.height):null;
        torii.push({id:e.id,endpoints,...(h>=2.1&&h<=40?{height:h}:{}),
          ...(/^(vermilion|red)$/i.test(String(t.colour||''))?{colour:t.colour.toLowerCase()}:{}),
          ...(/^(stone|granite|wood|concrete|steel|bronze)$/.test(t.material)?{material:t.material}:{})});
        seenGates.add(e.id);
      }
    }
    if(t.attraction){
      const ride=readRide(e,X,Z);
      if(ride)rides.push(ride);
    }
    if (e.type==='way' && e.geometry?.length>=2 &&
        (t.tourism==='theme_park' || t.leisure==='water_park' || t.roller_coaster==='track') &&
        e.geometry.every(q=>Number.isFinite(q?.lat)&&Number.isFinite(q?.lon))) {
      const points=e.geometry.map(q=>[X(q.lon),Z(q.lat)]);
      if (t.roller_coaster==='track') {
        if ((!t.tunnel || t.tunnel==='no') && t.location!=='underground' && !(Number(t.layer)<0))
          parkTracks.push({id:e.id,points,layer:num(t.layer)||0});
      } else if(points.length>=4 && points[0][0]===points.at(-1)[0] && points[0][1]===points.at(-1)[1])
        parkAreas.push({id:e.id,points});
    }
    if(e.type==='way'&&e.geometry?.length>=2&&(t.barrier==='hedge'||t.amenity==='parking')&&
      !Number(t.layer||0)&&(!t.level||t.level==='0')&&t.location!=='underground'&&t.tunnel!=='yes'){
      const points=e.geometry.filter(q=>Number.isFinite(q?.lon)&&Number.isFinite(q?.lat)).map(q=>[X(q.lon),Z(q.lat)]);
      const kind=t.barrier==='hedge'?'hedge':t.parking==='multi-storey'?'garage':
        (!t.parking||t.parking==='surface')&&!t.building&&t.covered!=='yes'?'parking':null;
      if(kind&&points.length===e.geometry.length&&(kind==='hedge'||(points.length>3&&
        points[0][0]===points.at(-1)[0]&&points[0][1]===points.at(-1)[1])))
        sites.push({id:e.id,kind,points,height:num(t.height)});
    }
    if(e.type==='node'&&t.entrance&&t.entrance!=='no'&&e.lat!=null&&!t.railway&&(!t.level||t.level==='0'))
      nodes.push({id:e.id,kind:'entrance',use:t.entrance,x:X(e.lon),z:Z(e.lat)});
    const detail = readBuilding(e,X,Z);
    if (detail) buildingDetails.push(detail);
    const pt = e.center || e;
    const trade = t.shop || t.amenity || t.office;
    if (trade && pt.lat != null && pt.lon != null && (t.level == null || String(t.level).split(';').includes('0'))) {
      businesses.push({ x:X(pt.lon), z:Z(pt.lat), class:trade, subclass:(t.cuisine || '').split(';')[0],
        source:'osm', ground:t.level != null, name:shopName(t['name:ja'] || t.name), osmId:e.type+'/'+e.id });
    }
    if (t.man_made && /^(tower|mast|communications_tower|chimney)$/.test(t.man_made)) { const g = e.type === 'node' ? [e] : e.geometry || []; if (g.length && g[0].lat != null) { const lo = g.reduce((a, q) => a + q.lon, 0) / g.length, la = g.reduce((a, q) => a + q.lat, 0) / g.length;
        towers.push({ id: e.id, kind: t.man_made === 'chimney' ? 'chimney' : t.man_made === 'mast' ? 'mast' : 'tower', use: t['tower:type'] || null, x: X(lo), z: Z(la), height: num(t.height), name: t.name || null }); } }
    else if (e.type === 'node' && t.power === 'tower' && e.lat != null) towers.push({ id: e.id, kind: 'pylon', x: X(e.lon), z: Z(e.lat), height: num(t.height) });
    else if (e.type === 'way' && t.power === 'line' && e.geometry?.length >= 2) powerLines.push({ id: e.id, points: e.geometry.map(g => [X(g.lon), Z(g.lat)]), voltage: num(t.voltage), cables: num(t.cables) });
    else if (e.type === 'way' && t.highway && e.geometry?.length >= 2) { const speed = t.maxspeed ? (/mph/.test(t.maxspeed) ? num(t.maxspeed) * 1.609 : num(t.maxspeed)) : null;
      ways.push({ id: e.id, points: e.geometry.map(g => [X(g.lon), Z(g.lat)]), highway: t.highway,
        ...(/^\d+(?:\.\d+)?\s*m?$/i.test(String(t.width).trim())&&num(t.width)>=1.6&&num(t.width)<=40?{width:num(t.width)}:{}),
        ...(t.footway==='crossing'||t.path==='crossing'?{crosswalk:
          t.tunnel==='yes'||['no','unmarked'].includes(t.crossing)||t['crossing:markings']==='no'?'skip':'marked'}:{}),
        ...((t.highway==='busway'||(['no','private'].includes(t.access||t.vehicle||t.motor_vehicle)&&
          (t.bus==='yes'||t.bus==='designated'||t.psv==='yes'||t.psv==='designated')))?{busOnly:true}:{}), name: t.name || null, lanes: num(t.lanes), lanesForward: num(t['lanes:forward']), lanesBackward: num(t['lanes:backward']), maxspeed: speed,
        oneway: t.oneway === 'yes' || t.oneway === '1' ? 1 : t.oneway === '-1' ? -1 : t.junction === 'roundabout' ? 1 : 0, sidewalk: t.sidewalk || null, turnLanes: t['turn:lanes'] || null, layer: num(t.layer) || 0, bridge: Boolean(t.bridge && t.bridge !== 'no'), steps: t.highway === 'steps' }); }
    else if (e.type === 'node' && e.lat != null) { const kind = t.highway === 'traffic_signals' ? 'signal' : t.highway === 'crossing' ? 'crossing' : t.highway === 'stop' ? 'stop' : t.amenity==='bus_station'?'bus_station':t.highway === 'bus_stop'||(t.public_transport==='platform'&&t.bus==='yes') ? 'bus_stop' : t.highway === 'elevator' ? 'elevator' : t.railway === 'subway_entrance' || t.railway === 'train_station_entrance' ? 'station_entrance' : t.railway === 'station' ? 'station' : t.amenity === 'parking_entrance' ? 'parking_entrance' : null;
      if (kind) nodes.push({ id: e.id, kind, x: X(e.lon), z: Z(e.lat), name: t.name || null,
        ...(kind==='bus_stop'&&/^[A-Za-z0-9-]{1,5}$/.test(t.local_ref||'')?{platform:t.local_ref}:{}),
        ...(kind==='crossing'&&(['no','unmarked'].includes(t.crossing)||t['crossing:markings']==='no')?{unmarked:true}:{}),
        ...(kind==='bus_stop'&&t.shelter?{shelter:t.shelter==='yes'}:{}), signals: kind === 'crossing' ? t.crossing === 'traffic_signals' || t['crossing:signals'] === 'yes' : undefined }); } }
  return { ...(equipment.length?{equipment}:{}), ways, nodes, towers, powerLines, businesses, buildingDetails, sites, ...(tidalPaths.length?{tidalPaths}:{}), ...(torii.length?{torii}:{}), parkAreas, parkTracks, rides:distinctRides(rides) };
}
export async function fetchOsmTags(lat, lon, size, { log = () => {}, servers = OVERPASS, limit = 90000 } = {}) {
  const half = size / 2 + 20, dLat = half / NORTH_METRES_PER_DEGREE, dLon = half / (eastScale(lat)), box = `${(lat - dLat).toFixed(6)},${(lon - dLon).toFixed(6)},${(lat + dLat).toFixed(6)},${(lon + dLon).toFixed(6)}`;
  const query = `[out:json][timeout:60];(way["highway"]["tidal"="yes"](${box});way["man_made"="ceremonial_gate"]["ceremonial_gate"="torii"](${box});way["tourism"="theme_park"](${box});way["leisure"="water_park"](${box});way["roller_coaster"="track"](${box});node["attraction"](${box});way["attraction"](${box});way["highway"](${box});way["amenity"="parking"](${box});way["barrier"="hedge"](${box});node["entrance"](${box});node["power"~"^(pole|catenary_mast)$"](${box});node["railway"="catenary_mast"](${box});node["aerialway"="pylon"](${box});node["traffic_sign"](${box});node["highway"~"^(traffic_signals|crossing|stop|bus_stop|elevator|street_lamp|give_way)$"](${box});node["railway"~"^(subway_entrance|train_station_entrance|station)$"](${box});node["amenity"="bus_station"](${box});node["public_transport"="platform"]["bus"="yes"](${box});node["amenity"="parking_entrance"](${box});node["man_made"~"^(tower|mast|communications_tower|chimney)$"](${box});way["man_made"~"^(tower|mast|communications_tower|chimney)$"](${box});node["power"="tower"](${box});way["power"="line"](${box}););out geom;(node["shop"](${box});way["shop"](${box});node["amenity"~"^(cafe|bar|restaurant|fast_food|pub|pharmacy|clinic|dentist|bank|post_office)$"](${box});way["amenity"~"^(cafe|bar|restaurant|fast_food|pub|pharmacy|clinic|dentist|bank|post_office)$"](${box});node["office"="estate_agent"](${box});way["office"="estate_agent"](${box}););out body center;way["building"]["building"!="no"](${box});out geom;`;
  // The limit of 90 s is on the server, not on this page. While a town is being built the page does nothing else for a minute or two, and a timer
  // that came due meanwhile would fire before the answer that was already waiting is handed over, and throw that answer away (this is how a 500 m
  // town, which is built at once, lost its attributes while a 1 km town kept them). So when the time is up the answer gets a few seconds more of
  // a free page before the request is given up.
  for (const server of servers) { let timer = 0, last = 0; try { log('fetch.osmTags'); const control = new AbortController(); timer = setTimeout(() => { last = setTimeout(() => control.abort(), 5000); }, limit);
      const response = await fetch(server, { method: 'POST', body: 'data=' + encodeURIComponent(query), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: control.signal }); clearTimeout(timer); clearTimeout(last);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (!Array.isArray(data.elements) || data.remark) throw new Error(data.remark || 'Invalid map response');
      return { ...parseOsmTags(data, lat, lon), source: 'OpenStreetMap (Overpass API)', licence: 'ODbL', fetched: new Date().toISOString().slice(0, 10) };
    } catch (error) { clearTimeout(timer); clearTimeout(last); console.warn('[hakoniwa] OpenStreetMap attributes not available from ' + server + ': ' + error.message); } }
  log('fetch.osmTagsMissing'); return null;
}

export async function fetchRaw({ lat, lon, size = 500, name = '', allowGlobal = false, log = () => {} }) {
  const asked = fetchOsmTags(lat, lon, size, { log }).catch(() => null);   // asked at once, alongside the map tiles and the elevation, so that it adds no waiting of its own
  const raw = await fetchMap(lat, lon, size, { log });
  const optional = async (work,ms) => {
    let timer;
    try { return await Promise.race([work.catch(()=>null),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),ms);})]); }
    finally { clearTimeout(timer); }
  };
  if(!raw.buildings.length && !raw.roads.length && !raw.water.length && !raw.areas.length && !raw.rails.length && !raw.waterways.length)
    return null;
  const terrain = await optional(fetchTerrain(lat, lon, size, { allowGlobal, log }),6500);
  const credits = [OSM_CREDIT];
  if (terrain) credits.push({ text: terrain.source, link: terrain.link });
  let horizon = null;
  try { const hs = terrain?.heights; horizon = await optional(fetchHorizon(lat, lon, (terrain?.minElevation || 0) + (hs?.length ? hs.reduce((p, q) => p + q, 0) / hs.length : 0), { log }),5500);   /* seen from the town's own height above the sea: `heights` count from the lowest point */ } catch { horizon = null; }   // (the skyline is an extra: the town is built without it)
  if (horizon && !credits.some(c => /GSI|国土地理院/.test(c.text))) credits.push({ text: horizon.source, link: horizon.link });
  // The answer about lanes and speed limits can take most of a minute (43 s for Hachioji when it was tried), so the town is not kept waiting for
  // it: whatever has come by now is used, and the rest is added to the same object when it arrives (`osmReady` resolves then).
  let osm = await Promise.race([asked, new Promise(r => setTimeout(() => r(undefined), 1500))]);
  const result = { format: 'hakoniwa-raw-v1', name: name || `${lat.toFixed(5)}, ${lon.toFixed(5)}`, center: [lat, lon], size, credits, ...raw, terrain, ...(horizon ? { horizon } : {}), ...(osm ? { osm } : {}) };
  Object.defineProperty(result, 'osmReady', { enumerable: false, value: osm !== undefined ? Promise.resolve(osm) : asked.then(late => { if (late) result.osm = late; return late; }) });
  return result;
}

// The OSM map API stores way geometry as references to nodes. Also accept
// Overpass JSON with inline geometry. Do not fabricate missing segments.
export function localBuildingDetails(data,lat,lon) {
  const nodes=new Map(data.elements.filter(e=>e.type==='node').map(e=>[e.id,e]));
  const elements=[];
  for (const e of data.elements) {
    if(e.type!=='way'||!e.tags?.building||e.tags.building==='no') continue;
    const geometry=e.geometry || e.nodes?.map(id=>nodes.get(id));
    if(geometry?.length && geometry.every(Boolean)) elements.push({...e,geometry});
  }
  return parseOsmTags({elements},lat,lon).buildingDetails;
}
