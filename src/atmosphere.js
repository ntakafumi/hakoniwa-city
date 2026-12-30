import { moonPosition } from './moon.js';
import { sunForHour, lightHour } from './solar.js';
// Time of day, weather and season. This only makes a derived preset with some values rewritten,
// so the rules of the look (how buildings and roads are made) are untouched. Rain and snow particles are made here too.
import * as THREE from 'three';

export const TIMES = { morning: 'Morning', day: 'Day', evening: 'Evening', night: 'Night' };
export const WEATHERS = { clear: 'Clear', after: 'After rain', cloudy: 'Cloudy', rain: 'Rain', snow: 'Snow' };
export const SEASONS = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };

const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const mixAll = (list, b, t) => list.map(c => mix(c, b, t));

const TIME_RULES = {
  morning: { sunDirection: [0.78, 0.34, 0.22], sunColor: '#ffdcb0', sun: 0.8, ambient: 0.85, skyTop: '#7fb2e4', skyHorizon: '#ffe4c4', fog: '#f1e3d3' },
  day: {},
  evening: { sunDirection: [-0.82, 0.24, 0.2], sunColor: '#ff9d58', sun: 0.8, ambient: 0.68, skyTop: '#465a98', skyHorizon: '#ffb47c', fog: '#e9b79a' },
  night: { sunDirection: [0.35, 0.72, -0.42], sunColor: '#9fb6ff', sunIntensity: 1.0, ambientIntensity: 1.7, ambientSky: '#8296cc', ambientGround: '#3a4462', skyTop: '#070b1c', skyHorizon: '#1b2646', fog: '#141b30', night: true, clouds: 3, exposure: 1.3 },
};
const WEATHER_RULES = {
  clear: {},
  after: { sun: 0.95, ambient: 1.0, fogScale: 1.25, wet: true, groundDark: 0.12, rainbow: true },      // after rain
  cloudy: { sun: 0.42, ambient: 1.12, fogScale: 1.6, gray: 0.6, clouds: 26 },
  rain: { sun: 0.22, ambient: 0.92, fogScale: 2.6, gray: 0.82, clouds: 30, wet: true, precipitation: 'rain', groundDark: 0.24 },
  snow: { sun: 0.45, ambient: 1.08, fogScale: 2.4, gray: 0.7, clouds: 30, precipitation: 'snow', cover: 0.78 },
};
// leaf colours (deciduous trees) and grass colour per season
const SEASON_RULES = {
  spring: {},
  summer: { sakura: ['#4f9247', '#5fa052', '#458640'], leafShift: ['#2f7a3a', 0.25], grass: ['#5f9a48', 0.3] },
  autumn: { ginkgo: ['#e8c532', '#f0d24a', '#dcb62a'], maple: ['#c53a2a', '#d9512c', '#b3301f'], willow: ['#b9b04a', '#c9bd58'], sakura: ['#b5532f', '#c96a35', '#a2472b'], broadleaf: ['#d98a2b', '#c9562a', '#e0b23a'], zelkova: ['#c7702c', '#dba13a'], grass: ['#b3a35a', 0.45] },
  winter: { ginkgo: ['#8f8271', '#9a8d7c'], maple: ['#8a7b6c', '#96877a'], willow: ['#9a927a', '#a59c84'], sakura: ['#8a7b6c', '#96877a'], broadleaf: ['#8f8271', '#9a8d7c', '#857866'], zelkova: ['#8f8271', '#9c8f7e'], grass: ['#a79f77', 0.55], bare: 0.72 },
};

// Sun direction and sky colours from the hour (0 to 24). The sun rises in the east (+x), crosses the southern sky and sets in the west (-x). At night the moon crosses the same way.
const HOURS = { morning: 7.5, day: 12, evening: 17.6, night: 21 };
const DAY_KEYS = [
  [0, 'night'], [4.5, 'night'],
  [5.5, { sunColor: '#ff9a6a', sun: 0.3, ambient: 0.55, ambientSky: '#8d93c2', ambientGround: '#5a4a52', skyTop: '#33457c', skyHorizon: '#ff9f7a', fog: '#b9909a', exposure: 1.12, clouds: 10 }],
  [7.5, 'morning'], [10.5, 'day'], [14.5, 'day'],
  [16.6, { sunColor: '#ffc98a', sun: 0.92, ambient: 0.82, skyTop: '#5f86c8', skyHorizon: '#ffd9a8', fog: '#efd2b4' }],
  [17.9, 'evening'],
  [18.9, { sunColor: '#ff7e52', sun: 0.28, ambient: 0.5, ambientSky: '#7f86bb', ambientGround: '#4a3f52', skyTop: '#1f2856', skyHorizon: '#d06a55', fog: '#6b566e', exposure: 1.15, clouds: 8 }],
  [19.8, 'night'], [24, 'night'],
];
export const phaseOf = hour => (hour < 5 || hour >= 19.3 ? 'night' : hour < 10 ? 'morning' : hour < 16 ? 'day' : 'evening');
export const hourOf = time => (typeof time === 'number' ? time : HOURS[time] ?? 12);
export function timeAt(hour, mood) {
  const full = rule => { const r = typeof rule === 'string' ? TIME_RULES[rule] : rule; return {
    sunColor: r.sunColor ?? mood.sunColor, sunIntensity: r.sunIntensity ?? mood.sunIntensity * (r.sun ?? 1), ambientIntensity: r.ambientIntensity ?? mood.ambientIntensity * (r.ambient ?? 1),
    ambientSky: r.ambientSky ?? mood.ambientSky, ambientGround: r.ambientGround ?? mood.ambientGround, skyTop: r.skyTop ?? mood.skyTop, skyHorizon: r.skyHorizon ?? mood.skyHorizon, fog: r.fog ?? mood.fog,
    exposure: r.exposure ?? mood.exposure ?? 1, clouds: r.clouds ?? mood.clouds }; };
  hour = ((hour % 24) + 24) % 24;
  let i = 1; while (i < DAY_KEYS.length - 1 && DAY_KEYS[i][0] < hour) i++;
  const [h0, r0] = DAY_KEYS[i - 1], [h1, r1] = DAY_KEYS[i], a = full(r0), b = full(r1), t = h1 > h0 ? Math.min(1, Math.max(0, (hour - h0) / (h1 - h0))) : 0, out = {};
  for (const key of Object.keys(a)) out[key] = typeof a[key] === 'number' ? a[key] + (b[key] - a[key]) * t : mix(a[key], b[key], t);
  out.clouds = Math.round(out.clouds);
  out.night = phaseOf(hour) === 'night';
  if (!out.night) { const s = Math.min(1, Math.max(0, (hour - 5.3) / 13.6)), up = Math.sin(Math.PI * s); out.sunDirection = [Math.cos(Math.PI * s), Math.max(0.1, up * 0.95), 0.12 + 0.5 * up]; }
  else { const s = (((hour - 19.3) % 24) + 24) % 24 / 9.7, up = Math.sin(Math.PI * Math.min(1, s)); out.sunDirection = [Math.cos(Math.PI * Math.min(1, s)) * 0.55, 0.5 + 0.3 * up, -0.4]; }   // moon
  return out;
}

// Map the ephemeris to sky colours, keeping civil time for trains and people.
// The original artistic clock remains available for samples and old API clients.
export function lightingAt(hour, mood, solar) {
  const sun=sunForHour(solar,hour);
  if (!sun) return timeAt(hour,mood);
  const paletteHour=lightHour(sun);
  const T=timeAt(paletteHour,mood);
  // Blend both sides of the palette around local solar noon and midnight.
  // A winter sun low in the sky is not evidence of evening rush hour.
  const noon=Math.abs(sun.hourAngle);
  const pair=.5*(1-THREE.MathUtils.smoothstep(Math.min(noon,180-noon),0,28));
  if(pair>0) {
    const other=timeAt(lightHour(sun,sun.hourAngle>=0),mood);
    for(const key of ['sunColor','skyTop','skyHorizon','ambientSky','ambientGround','fog'])
      T[key]=mix(T[key],other[key],pair);
    for(const key of ['sunIntensity','ambientIntensity','exposure'])
      T[key]+=pair*(other[key]-T[key]);
  }
  T.solar=sun;
  T.moon=moonPosition(solar.center,sun);
  T.paletteHour=paletteHour;
  T.sunDirection=sun.direction;
  T.night=sun.altitude<=-6;
  T.phase=T.night?'night':(sun.altitude>=12 || (sun.altitude>0 && noon<=27))?'day':sun.hourAngle<0?'morning':'evening';
  const altitude=Math.max(0,sun.altitude);
  // Longer optical paths attenuate low sunlight. Never light the scene from below.
  T.sunIntensity*=1-Math.exp(-altitude/6);
  if (sun.altitude<0 && !T.night) {
    const dusk=THREE.MathUtils.smoothstep(-sun.altitude,0,6);
    T.ambientSky=mix(T.ambientSky,'#8296cc',dusk);
    T.ambientGround=mix(T.ambientGround,'#3a4462',dusk);
  }
  return T;
}

// Returns a rewritten preset from conditions = { time, weather, season } (the original preset is not changed).
export function applyConditions(preset, { time = 'day', weather = 'clear', season = 'spring', seasonAuto=false, solar = null } = {}) {
  const p = structuredClone(preset), mood = p.mood, hour = hourOf(time), T = lightingAt(hour,mood,solar), phase=T.phase || phaseOf(hour), W = WEATHER_RULES[weather] || {}, S = SEASON_RULES[season] || {};
  p.baseMood = structuredClone(mood);                                       // used when only the time is moved (while the slider is dragged)
  const paletteHour=T.paletteHour ?? hour;
  p.conditions = { time: phase, hour, weather, season, sunFactor: W.sun ?? 1, ambientFactor: W.ambient ?? 1 };
  if (T.solar) {
    p.solarSettings=structuredClone(solar);
    p.conditions.solar=T.solar;
    p.conditions.moon=T.moon;
    p.conditions.zone=solar.zone || null;
    p.conditions.paletteHour=paletteHour;
  }
  time = phase;
  // Transition through autumn across latitude bands. This is an appearance
  // estimate, not an observation of a particular species, park or climate.
  let foliage=1;
  if (T.solar && seasonAuto && season==='autumn') {
    const lat=solar.center[0] ?? solar.center.lat;
    const d=new Date(solar.date.slice(0,4)+'-01-01T00:00:00Z');
    const localDay=(Date.parse(solar.date)-d.getTime())/86400000;
    const a=(localDay+(lat<0?183:0)+365)%365;
    const mid=THREE.MathUtils.clamp(313-(Math.abs(lat)-35)*2.25,253,330);
    foliage=THREE.MathUtils.smoothstep(a,mid-36,mid+19);
    p.conditions.foliage=foliage;
  }
  // season
  for (const [name, spec] of Object.entries(p.trees.species)) {
    if (S[name]) {
      const green=SEASON_RULES.summer[name]||spec.leaves;
      spec.leaves = foliage===1 ? S[name] : S[name].map((color,i)=>
        mix(green[i%green.length],color,THREE.MathUtils.clamp(foliage*(.78+.14*(i%3)),0,1)));
    }
    else if (S.leafShift && spec.shape !== 'cone' && spec.shape !== 'pads') spec.leaves = mixAll(spec.leaves, ...S.leafShift);
    if (S.bare && S[name]) spec.bare = S.bare;                                 // deciduous trees in winter keep only their branches
  }
  if (S.grass) for (const key of ['grass', 'wood', 'farm']) p.ground[key] = mix(p.ground[key], S.grass[0], S.grass[1]*foliage);
  // time of day
  for (const key of ['sunDirection', 'sunColor', 'skyTop', 'skyHorizon', 'fog', 'ambientSky', 'ambientGround', 'night', 'exposure']) if (T[key] != null) mood[key] = T[key];
  if (T.sunIntensity != null) mood.sunIntensity = T.sunIntensity; else mood.sunIntensity *= T.sun ?? 1;
  if (T.ambientIntensity != null) mood.ambientIntensity = T.ambientIntensity; else mood.ambientIntensity *= T.ambient ?? 1;
  if (T.clouds != null) mood.clouds = T.clouds;
  if (paletteHour > 4.8 && paletteHour < 8.6) mood.fogDensity *= 1 + 1.6 * Math.min(1, (8.6 - paletteHour) / 1.5);          // morning mist
  // weather
  mood.sunIntensity *= W.sun ?? 1; mood.ambientIntensity *= W.ambient ?? 1; mood.fogDensity *= W.fogScale ?? 1;
  if (W.gray) {
    const gray = mood.night ? '#1d2233' : time === 'evening' ? '#9a8f95' : '#b9c0c6';
    mood.skyTop = mix(mood.skyTop, gray, W.gray); mood.skyHorizon = mix(mood.skyHorizon, mood.night ? '#262c40' : '#d5d9dc', W.gray); mood.fog = mix(mood.fog, mood.night ? '#1d2233' : '#cfd4d8', W.gray);
    mood.sunColor = mix(mood.sunColor, '#dfe4ea', W.gray * 0.7);
  }
  if (W.clouds && !mood.night) mood.clouds = W.clouds;
  mood.cloudColor = W.gray ? (mood.night ? '#3a4158' : '#e6e8ea') : mood.night ? '#3a4466' : T.solar ? mix('#ffffff','#ffd9c0',1-THREE.MathUtils.smoothstep(T.solar.altitude,3,12)) : time === 'evening' ? '#ffd9c0' : '#ffffff';
  mood.wet = Boolean(W.wet); mood.precipitation = W.precipitation || ''; mood.rainbow = Boolean(W.rainbow) && !mood.night && (!T.solar || T.solar.aboveHorizon);
  if (W.groundDark) for (const key of Object.keys(p.ground)) p.ground[key] = mix(p.ground[key], '#20262b', W.groundDark);
  if (W.cover) {                                                               // snow cover
    const white = '#f3f6f8';
    for (const key of Object.keys(p.ground)) p.ground[key] = mix(p.ground[key], white, ['asphalt', 'line', 'lineYellow'].includes(key) ? W.cover * 0.5 : key === 'base' ? 0 : W.cover);
    for (const kind of Object.values(p.kinds)) kind.roofs = mixAll(kind.roofs, white, 0.82);
    for (const spec of Object.values(p.trees.species)) spec.leaves = mixAll(spec.leaves, white, spec.bare ? 0.75 : 0.5);
    p.water.color = mix(p.water.color, '#7d98a6', 0.4);
  }
  return p;
}

function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d'), g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Light spilling from shopfronts (night and dusk): a soft-edged bright band on the ground in front of each shop.
export function buildSpills(lots, surface, strength = 1) {
  const fronts = lots.filter(l => l.front && (l.kind === 'shop' || l.kind === 'office' || l.kind === 'townhouse' || l.kind === 'public'));
  if (!fronts.length) return null;
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ map: softDot(), color: '#ffd9a0', transparent: true, opacity: 0.55 * strength, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), fronts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  fronts.forEach((lot, i) => {
    const f = lot.front, reach = lot.kind === 'townhouse' ? 2.4 : 4.2, x = f.x + f.nx * reach * 0.42, z = f.z + f.nz * reach * 0.42;
    q.setFromAxisAngle(up, Math.atan2(f.dx, f.dz) + Math.PI / 2);
    mesh.setMatrixAt(i, m.compose(p.set(x, surface.heightAt(x, z) + 0.1, z), q, s.set(f.len * 1.25, 1, reach * 1.5)));
  });
  mesh.name = 'Shop light'; mesh.frustumCulled = false;
  return mesh;
}

// Rain and snow particles. They fall only in a box around the camera; one that leaves the box comes back in on the other side.
export function buildPrecipitation(kind) {
  if (!kind) return null;
  const rain = kind === 'rain', count = rain ? 2200 : 3200, box = rain ? [70, 34, 70] : [80, 30, 80], speed = rain ? 24 : 1.5;
  const base = new Float32Array(count * 3), phase = new Float32Array(count);
  for (let i = 0; i < count; i++) { base[i * 3] = Math.random() * box[0]; base[i * 3 + 1] = Math.random() * box[1]; base[i * 3 + 2] = Math.random() * box[2]; phase[i] = Math.random() * 6.28; }
  const geometry = new THREE.BufferGeometry(), positions = new Float32Array(count * (rain ? 6 : 3));
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const object = rain
    ? new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#c9d6e2', transparent: true, opacity: 0.42, depthWrite:false, fog: false }))
    : new THREE.Points(geometry, new THREE.PointsMaterial({ map: softDot(), color: '#ffffff', size: 0.22, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  object.name = rain ? 'Rain' : 'Snow'; object.frustumCulled = false;
  let time = 0;
  const wrap = (v, size) => ((v % size) + size) % size;
  object.userData.update = (dt, center) => {
    time += dt;
    const natural=object.userData.natural;
    object.material.opacity=rain?(natural?.205:.42):(natural?.77:.9);
    if(!rain)object.material.size=natural?.153:.22;
    for (let i = 0; i < count; i++) {
      const drift = rain ? time * 2.5 : Math.sin(time * 0.7 + phase[i]) * 1.6 + time * 0.5;
      const x = center.x - box[0] / 2 + wrap(base[i * 3] + drift - center.x, box[0]);
      const y = center.y - 6 + wrap(base[i * 3 + 1] - time * speed * (rain ? 1 : 0.7 + (phase[i] % 1) * 0.6) - center.y, box[1]);
      const z = center.z - box[2] / 2 + wrap(base[i * 3 + 2] + (rain ? 0 : Math.cos(time * 0.5 + phase[i]) * 1.2) - center.z, box[2]);
      const j=i*(rain?6:3);
      positions[j]=x;positions[j+1]=y;positions[j+2]=z;
      if(rain){
        const distance=Math.hypot(x-center.x,y-center.y,z-center.z);
        const streak=natural ? (.16+.37*(phase[i]%1))*Math.min(1,distance*.29) : .85;
        positions[j+3]=x-streak*.105;positions[j+4]=y+streak;positions[j+5]=z;
      }
    }
    geometry.attributes.position.needsUpdate = true;
  };
  return object;
}

// glow of street lamps at night
export function buildGlows(points, physical=false) {
  if (!points.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(p => p.slice(0, 3)), 3));   // (a point may carry a fourth number: how far below it the ground lies; 0 = no pool of light under it)
  const glow = new THREE.Points(geometry, new THREE.PointsMaterial({ map: softDot(), color: '#ffe2a6', size: 3.0, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.name = 'Lamp glows'; glow.frustumCulled = false;
  if(physical){
    // Luminous diffusers at the position and size of the installed fixtures.
    glow.material.size=2.7;
    glow.material.opacity=.27;
    const group=new THREE.Group();group.name='Lamp light';group.add(glow);
    const m=new THREE.Matrix4();
    for(const round of [false,true]){
      const lights=points.filter(p=>(p[3]!=null && p[5]!=='lane' && p[5]!=='shelter')===round);
      if(!lights.length)continue;
      const shape=round?new THREE.SphereGeometry(1,14,10):new THREE.BoxGeometry(.245,.024,.56);
      const mat=new THREE.MeshBasicMaterial({color:round?'#ffda92':'#ffd894'});
      mat.color.multiplyScalar(round?4.25:5.7);
      const bulbs=new THREE.InstancedMesh(shape,mat,lights.length);
      lights.forEach(([x,y,z,h,rot,kind],i)=>{
        if(round){
          const r=h===0 ? .164 : .174;
          m.makeScale(r,h===0 ? .172 : r,r);
        }else {m.makeRotationY(rot||0); if(kind==='shelter')m.scale(new THREE.Vector3(5,.92,.204)); else if(kind==='lane')m.scale(new THREE.Vector3(.85,1,.74));}
        bulbs.setMatrixAt(i,m.setPosition(x,round||kind==='lane'||kind==='shelter'?y:y+.055,z));
      });
      group.add(bulbs);
    }
    return group;
  }
  // pool of light under a street lamp (a soft-edged disc on the ground)
  const disc = new THREE.CircleGeometry(8, 20).rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ map: softDot(), color: '#ffc98a', transparent: true, opacity: 0.36, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), points.length);
  const m = new THREE.Matrix4();
  points.forEach((p, i) => pools.setMatrixAt(i, p[3] === 0 ? m.makeScale(0, 0, 0) : m.makeTranslation(p[0], p[1] - (p[3] ?? 5.8) + 0.12, p[2])));
  pools.name = 'Lamp pools'; pools.frustumCulled = false;
  const group = new THREE.Group(); group.name = 'Lamp light'; group.add(glow, pools);
  return group;
}

// Lighting can be repainted in place while the same surfaces, vegetation
// and window/traffic regime are in use. Otherwise repopulate the world.
export function sameLightingScene(a,b) {
  if(!a?.conditions || !b?.conditions)return false;
  const x=a.conditions,y=b.conditions;
  return a.architecturalDetail===b.architecturalDetail && a.showShopNames===b.showShopNames &&
    !!a.mood.night===!!b.mood.night && x.time===y.time && x.weather===y.weather &&
    x.season===y.season && (x.foliage??1)===(y.foliage??1);
}
