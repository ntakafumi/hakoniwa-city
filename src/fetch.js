// Fetches the map and elevations and packs them as "raw data".
// Map: OpenFreeMap (vector tiles in the OpenMapTiles schema)   Elevation: GSI Japan / Open-Meteo
// Shapes are only cut out here; no decisions about the look are made (those are in spec.js).
import { decodeTile, gunzipIfNeeded } from './mvt.js';
import { clipPolygonRect, clipLineRect, mergePieces, polygonArea, ringArea, round2 } from './geo.js';
import { t, getLanguage } from './i18n.js';

const TILEJSON = 'https://tiles.openfreemap.org/planet';
const LAYERS = ['building', 'transportation', 'water', 'waterway', 'landuse', 'landcover', 'park', 'poi'];
export const OSM_CREDIT = { text: 'OpenFreeMap © OpenMapTiles · © OpenStreetMap contributors', link: 'https://www.openstreetmap.org/copyright' };

export async function geocode(query) {
  const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q: query, format: 'jsonv2', limit: '5', 'accept-language': getLanguage() === 'ja' ? 'ja,en' : 'en,ja' });
  const list = await (await fetch(url)).json();
  return list.map(item => ({ name: item.display_name, lat: Number(item.lat), lon: Number(item.lon) }));
}

const roundRing = ring => ring.map(([x, z]) => [round2(x), round2(z)]);

export async function fetchMap(lat, lon, size, { log = () => {} } = {}) {
  if (!(lat > -85 && lat < 85 && lon >= -180 && lon <= 180)) throw new Error(t('fetch.badLatLon'));
  if (!(size >= 100 && size <= 1000)) throw new Error(t('fetch.badSize'));
  const meta = await (await fetch(TILEJSON)).json();
  const zoom = Math.min(meta.maxzoom ?? 14, 14), count = 2 ** zoom, template = meta.tiles[0];
  const cx = (lon + 180) / 360 * count;
  const cy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * count;
  const tileM = 40075016.686 * Math.cos(lat * Math.PI / 180) / count;
  const half = size / 2, margin = half / tileM;
  const raw = { buildings: [], roads: [], rails: [], water: [], waterways: [], areas: [], pois: [], trees: [] };
  const buildingPieces = new Map();
  let anonymous = 0;

  for (let tx = Math.floor(cx - margin); tx <= Math.floor(cx + margin); tx++) {
    for (let ty = Math.floor(cy - margin); ty <= Math.floor(cy + margin); ty++) {
      if (ty < 0 || ty >= count) continue;
      const url = template.replace('{z}', zoom).replace('{x}', ((tx % count) + count) % count).replace('{y}', ty);
      log(t('fetch.tile', { z: zoom, x: tx, y: ty }));
      const response = await fetch(url);
      if (response.status === 404) continue;
      if (!response.ok) throw new Error(t('fetch.tileError', { status: response.status }));
      const layers = decodeTile(await gunzipIfNeeded(new Uint8Array(await response.arrayBuffer())), LAYERS);
      // the part this tile is responsible for (its overlap with the area)
      const x0 = Math.max(-half, (tx - cx) * tileM), x1 = Math.min(half, (tx + 1 - cx) * tileM);
      const z0 = Math.max(-half, (ty - cy) * tileM), z1 = Math.min(half, (ty + 1 - cy) * tileM);
      if (x0 >= x1 || z0 >= z1) continue;
      for (const [name, layer] of Object.entries(layers)) {
        const local = ([u, v]) => [(tx + u / layer.extent - cx) * tileM, (ty + v / layer.extent - cy) * tileM];
        for (const feature of layer.features) {
          const p = feature.props, cls = p.class || '';
          if (feature.type === 1) {
            if (name !== 'poi') continue;
            for (const point of feature.geom) {
              const [x, z] = local(point);
              if (x >= x0 && x < x1 && z >= z0 && z < z1) raw.pois.push({ x: round2(x), z: round2(z), class: cls, subclass: p.subclass || '', rank: p.rank ?? 99 });
            }
          } else if (feature.type === 2) {
            for (const line of feature.geom) for (const part of clipLineRect(line.map(local), x0, z0, x1, z1)) {
              const points = roundRing(part);
              if (name === 'waterway') raw.waterways.push({ points, class: cls, brunnel: p.brunnel || '' });
              else if (name === 'transportation') {
                const item = { points, class: cls, subclass: p.subclass || '', brunnel: p.brunnel || '', layer: p.layer || 0, oneway: p.oneway || 0, service: p.service || '', surface: p.surface || '' };
                (['rail', 'transit'].includes(cls) ? raw.rails : raw.roads).push(item);
              }
            }
          } else if (feature.type === 3) {
            for (const polygon of feature.geom) {
              const clipped = clipPolygonRect(polygon.map(ring => ring.map(local)), x0, z0, x1, z1);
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
      raw.buildings.push({ rings: fixed, height: known ? height : null, minHeight });
    }
  }
  return raw;
}

// --- Elevation -------------------------------------------------------------------
const GSI_LAYERS = [['dem5a', 15, 'DEM5A'], ['dem5b', 15, 'DEM5B'], ['dem5c', 15, 'DEM5C'], ['dem', 14, 'DEM10B']];
const demCache = new Map();
function demTile(layer, zoom, x, y) {
  const key = `${layer}/${zoom}/${x}/${y}`;
  if (!demCache.has(key)) demCache.set(key, fetch(`https://cyberjapandata.gsi.go.jp/xyz/${key}.txt`).then(async response => {
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return (await response.text()).split('\n').map(row => row.split(',').map(v => (v === 'e' || v === '' ? NaN : Number(v))));
  }));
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
    out.push([lat - z / 111132, lon + x / (111320 * Math.cos(lat * Math.PI / 180))]);
  }
  return out;
}
export function makeTerrain(count, values, source, link) {
  const min = Math.min(...values), max = Math.max(...values);
  return { count, heights: values.map(v => Math.round((v - min) * 100) / 100), minElevation: min, maxElevation: max, source, link };
}
export async function fetchTerrain(lat, lon, size, { allowGlobal = true, log = () => {} } = {}) {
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
      const data = await (await fetch('https://api.open-meteo.com/v1/elevation?' + query)).json();
      if (data.elevation?.length === count * count) return makeTerrain(count, data.elevation, 'Open-Meteo / Copernicus DEM GLO-90', 'https://open-meteo.com/en/docs/elevation-api');
    } catch (error) { log(t('fetch.globalError', { message: error.message })); }
  }
  return null;
}

// The skyline of the land around the town: how high the mountains stand above the horizon in each direction, read from the Geospatial Information
// Authority of Japan's elevation tiles at a coarse zoom (nine tiles, about 180 km across). It is stored as the tangent of the angle of elevation
// every 2 degrees, clockwise from north, so that the town can show the real mountains round it and not invented ones. Japan only; null elsewhere
// or where the page cannot decode pictures (the tiles are PNG).
const HORIZON_ZOOM = 9;
async function demPng(zoom, x, y) {
  const key = `dem_png/${zoom}/${x}/${y}`;
  if (!demCache.has(key)) demCache.set(key, (async () => {
    const response = await fetch(`https://cyberjapandata.gsi.go.jp/xyz/${key}.png`);
    if (!response.ok) return null;
    const bitmap = await createImageBitmap(await response.blob()), c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
    const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(bitmap, 0, 0);
    const px = ctx.getImageData(0, 0, 256, 256).data, out = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) { const v = px[i * 4] * 65536 + px[i * 4 + 1] * 256 + px[i * 4 + 2]; out[i] = v === 8388608 || px[i * 4 + 3] === 0 ? 0 : (v < 8388608 ? v : v - 16777216) * 0.01; }   // (no data is sea: level 0)
    return out;
  })().catch(() => null));
  return demCache.get(key);
}
export async function fetchHorizon(lat, lon, baseHeight = 0, { log } = {}) {
  if (typeof createImageBitmap === 'undefined' || lat < 20 || lat > 46 || lon < 122 || lon > 154) return null;
  const span = 256 * 2 ** HORIZON_ZOOM, toX = lo => (lo + 180) / 360 * span, toY = la => (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * span;
  const cx = toX(lon), cy = toY(lat), tx = Math.floor(cx / 256), ty = Math.floor(cy / 256), tiles = new Map();
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { tiles.set(`${tx + i},${ty + j}`, await demPng(HORIZON_ZOOM, tx + i, ty + j)); await new Promise(r => setTimeout(r, 350)); }
  if (![...tiles.values()].some(Boolean)) return null;
  const metres = 40075016.7 * Math.cos(lat * Math.PI / 180) / span;                       // metres to a pixel
  const at = (x, y) => { const t = tiles.get(`${Math.floor(x / 256)},${Math.floor(y / 256)}`); return t ? t[(Math.floor(y) & 255) * 256 + (Math.floor(x) & 255)] : null; };
  const tan = [];
  for (let a = 0; a < 360; a += 2) { const sx = Math.sin(a * Math.PI / 180), sy = -Math.cos(a * Math.PI / 180); let best = 0;
    for (let d = 1500; d < 90000; d += Math.max(120, d * 0.012)) { const h = at(cx + sx * d / metres, cy + sy * d / metres); if (h == null) break;
      const t = (h - baseHeight - d * d / (2 * 6371000 * 1.17)) / d; if (t > best) best = t; }                                               // (the earth curves away, and the air bends the view a little back)
    tan.push(Math.round(best * 10000) / 10000); }
  log?.('skyline: ' + Math.round(Math.atan(Math.max(...tan)) * 180 / Math.PI * 10) / 10 + '° at its highest');
  return { step: 2, tan, source: 'GSI Japan elevation tiles (DEM), processed / 国土地理院 標高タイルを加工', link: 'https://maps.gsi.go.jp/development/ichiran.html' };
}

// Fetches all the raw data for a given place.
// What the vector tiles leave out, asked of OpenStreetMap itself (the Overpass API), once per place and kept in the saved file: for each road
// its lanes, speed limit, direction, sidewalks and name; and the points that matter to traffic and to people on foot (signals, crossings, stop
// signs, bus stops, station entrances, lifts). Coordinates are the town's own (x east, z south, metres from the middle).
// If the server refuses, is busy or cannot be reached, the town is built all the same and the rules fill the gaps: this never stops anything.
export const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
export function parseOsmTags(data, lat, lon) {
  const kx = 111320 * Math.cos(lat * Math.PI / 180), X = lo => Math.round((lo - lon) * kx * 100) / 100, Z = la => Math.round((lat - la) * 111132 * 100) / 100, num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const ways = [], nodes = [];
  for (const e of data.elements || []) { const t = e.tags || {};
    if (e.type === 'way' && t.highway && e.geometry?.length >= 2) { const speed = t.maxspeed ? (/mph/.test(t.maxspeed) ? num(t.maxspeed) * 1.609 : num(t.maxspeed)) : null;
      ways.push({ id: e.id, points: e.geometry.map(g => [X(g.lon), Z(g.lat)]), highway: t.highway, name: t.name || null, lanes: num(t.lanes), lanesForward: num(t['lanes:forward']), lanesBackward: num(t['lanes:backward']), maxspeed: speed,
        oneway: t.oneway === 'yes' || t.oneway === '1' ? 1 : t.oneway === '-1' ? -1 : t.junction === 'roundabout' ? 1 : 0, sidewalk: t.sidewalk || null, turnLanes: t['turn:lanes'] || null, layer: num(t.layer) || 0, bridge: Boolean(t.bridge && t.bridge !== 'no'), steps: t.highway === 'steps' }); }
    else if (e.type === 'node' && e.lat != null) { const kind = t.highway === 'traffic_signals' ? 'signal' : t.highway === 'crossing' ? 'crossing' : t.highway === 'stop' ? 'stop' : t.highway === 'bus_stop' ? 'bus_stop' : t.highway === 'elevator' ? 'elevator' : t.railway === 'subway_entrance' || t.railway === 'train_station_entrance' ? 'station_entrance' : t.railway === 'station' ? 'station' : t.amenity === 'parking_entrance' ? 'parking_entrance' : null;
      if (kind) nodes.push({ id: e.id, kind, x: X(e.lon), z: Z(e.lat), name: t.name || null, signals: kind === 'crossing' ? t.crossing === 'traffic_signals' || t['crossing:signals'] === 'yes' : undefined }); } }
  return { ways, nodes };
}
export async function fetchOsmTags(lat, lon, size, { log = () => {}, servers = OVERPASS } = {}) {
  const half = size / 2 + 20, dLat = half / 111132, dLon = half / (111320 * Math.cos(lat * Math.PI / 180)), box = `${(lat - dLat).toFixed(6)},${(lon - dLon).toFixed(6)},${(lat + dLat).toFixed(6)},${(lon + dLon).toFixed(6)}`;
  const query = `[out:json][timeout:60];(way["highway"](${box});node["highway"~"^(traffic_signals|crossing|stop|bus_stop|elevator)$"](${box});node["railway"~"^(subway_entrance|train_station_entrance|station)$"](${box});node["amenity"="parking_entrance"](${box}););out tags geom;`;
  for (const server of servers) { try { log('fetch.osmTags'); const control = new AbortController(), timer = setTimeout(() => control.abort(), 90000);
      const response = await fetch(server, { method: 'POST', body: 'data=' + encodeURIComponent(query), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: control.signal }); clearTimeout(timer);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return { ...parseOsmTags(await response.json(), lat, lon), source: 'OpenStreetMap (Overpass API)', licence: 'ODbL', fetched: new Date().toISOString().slice(0, 10) };
    } catch (error) { console.warn('[hakoniwa] OpenStreetMap attributes not available from ' + server + ': ' + error.message); } }
  log('fetch.osmTagsMissing'); return null;
}

export async function fetchRaw({ lat, lon, size = 500, name = '', allowGlobal = true, log }) {
  const asked = fetchOsmTags(lat, lon, size, { log }).catch(() => null);   // asked at once, alongside the map tiles and the elevation, so that it adds no waiting of its own
  const raw = await fetchMap(lat, lon, size, { log });
  const terrain = await fetchTerrain(lat, lon, size, { allowGlobal, log });
  const credits = [OSM_CREDIT];
  if (terrain) credits.push({ text: terrain.source, link: terrain.link });
  let horizon = null;
  try { const hs = terrain?.heights; horizon = await fetchHorizon(lat, lon, (terrain?.minElevation || 0) + (hs?.length ? hs.reduce((p, q) => p + q, 0) / hs.length : 0), { log });   /* seen from the town's own height above the sea: `heights` count from the lowest point */ } catch { horizon = null; }   // (the skyline is an extra: the town is built without it)
  if (horizon && !credits.some(c => /GSI|国土地理院/.test(c.text))) credits.push({ text: horizon.source, link: horizon.link });
  // The answer about lanes and speed limits can take most of a minute (43 s for Hachioji when it was tried), so the town is not kept waiting for
  // it: whatever has come by now is used, and the rest is added to the same object when it arrives (`osmReady` resolves then).
  let osm = await Promise.race([asked, new Promise(r => setTimeout(() => r(undefined), 1500))]);
  const result = { format: 'hakoniwa-raw-v1', name: name || `${lat.toFixed(5)}, ${lon.toFixed(5)}`, center: [lat, lon], size, credits, ...raw, terrain, ...(horizon ? { horizon } : {}), ...(osm ? { osm } : {}) };
  Object.defineProperty(result, 'osmReady', { enumerable: false, value: osm !== undefined ? Promise.resolve(osm) : asked.then(late => { if (late) result.osm = late; return late; }) });
  return result;
}
