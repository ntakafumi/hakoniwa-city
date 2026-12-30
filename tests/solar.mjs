import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { solarPosition, sunForHour, suggestZone, offsetAt, localDateTime, seasonForDate } from '../src/solar.js';
import { applyConditions, lightingAt } from '../src/atmosphere.js';
import { buildSkyShow } from '../src/life.js';
import { Vector3 } from 'three';

// Independent geometric centre, sea level, no refraction. Astronomy Engine 2.1.19:
// Horizon(date, observer, eq.ra, eq.dec) using Equator(Body.Sun,date,observer,true,true).
const reference = [
  [[35.6812,139.7671],"2026-06-21",8,540,40.72316,88.3986],
  [[35.6812,139.7671],"2026-06-21",12,540,77.19315,198.22718],
  [[35.6812,139.7671],"2026-06-21",16,540,33.7018,276.29534],
  [[35.6812,139.7671],"2026-12-21",8,540,11.46948,130.18954],
  [[35.6812,139.7671],"2026-12-21",12,540,30.66896,185.65206],
  [[35.6812,139.7671],"2026-12-21",16,540,4.56945,236.72678],
  [[-33.8688,151.2093],"2026-06-21",8,600,9.6851,53.09172],
  [[-33.8688,151.2093],"2026-06-21",12,600,32.68663,359.15164],
  [[-33.8688,151.2093],"2026-06-21",16,600,8.64467,305.91753],
  [[-33.8688,151.2093],"2026-12-21",8,660,26.19406,101.74631],
  [[-33.8688,151.2093],"2026-12-21",12,660,74.40391,51.4646],
  [[-33.8688,151.2093],"2026-12-21",16,660,48.05741,271.73589],
  [[69.6492,18.9553],"2026-06-21",8,120,28.30853,98.81011],
  [[69.6492,18.9553],"2026-06-21",12,120,43.28133,165.45495],
  [[69.6492,18.9553],"2026-06-21",16,120,35.75613,237.85957],
  [[69.6492,18.9553],"2026-12-21",8,60,-11.09161,129.56989],
  [[69.6492,18.9553],"2026-12-21",12,60,-3.14366,184.08319],
  [[69.6492,18.9553],"2026-12-21",16,60,-13.60409,238.37209],
  [[27.7172,85.324],"2026-06-21",8,345,35.05041,79.61534],
  [[27.7172,85.324],"2026-06-21",12,345,85.54669,163.62871],
  [[27.7172,85.324],"2026-06-21",16,345,37.43436,279.4184],
  [[27.7172,85.324],"2026-12-21",8,345,12.49032,125.20936],
  [[27.7172,85.324],"2026-12-21",12,345,38.84318,179.51413],
  [[27.7172,85.324],"2026-12-21",16,345,13.08422,234.30955],
];
const tokyo=[35.6812,139.7671], sydney=[-33.8688,151.2093];
const summer='2026-06-21',winter='2026-12-21';
const base=JSON.parse(readFileSync(new URL('../presets/japan-city.json',import.meta.url)));
let maxAz=0,maxAlt=0;
for (const [center,date,hour,offset,a,b] of reference) {
  const settings={center,date,zone:suggestZone(center)};
  const sun=sunForHour(settings,hour);
  assert.equal(sun.offsetMinutes,offset);
  const alt=Math.abs(sun.altitude-a), az=Math.abs(((sun.azimuth-b+540)%360)-180);
  maxAlt=Math.max(alt,maxAlt);maxAz=Math.max(az,maxAz);
  assert(alt<.05 && az<.08);
  assert(Math.abs(Math.hypot(...sun.direction)-1)<1e-10);
  const look=applyConditions(base,{time:hour,solar:settings});
  assert.deepEqual(look.mood.sunDirection,sun.direction);
  const t=lightingAt(hour,base.mood,settings);
  assert.equal(t.sunIntensity,look.mood.sunIntensity);
  assert.equal(t.sunIntensity>0,a>0);
  const [east,up,south]=sun.direction;
  if (a>1) {
    // Shadow offset in local east/south coordinates for a 1 m vertical pole.
    const x=-east/up,z=-south/up;
    assert(Math.abs(Math.hypot(x,z)-1/Math.tan(a*Math.PI/180))<.06);
    assert(Math.abs((Math.atan2(x,-z)*180/Math.PI-b+720)%360-180)<.08);
  }
}
assert(solarPosition(tokyo,summer,12,540).direction[2]>0);
assert(solarPosition(sydney,summer,12,600).direction[2]<0);
assert.equal(phase(tokyo,winter,18,540),'night');
assert.notEqual(phase(tokyo,summer,18,540),'night');
function phase(center,date,time,offsetMinutes) {
  return applyConditions(base,{solar:{center,date,offsetMinutes},time}).conditions.time;
}
assert.equal(seasonForDate(sydney,summer),'winter');
assert.equal(seasonForDate(tokyo,summer),'summer');
assert.equal(seasonForDate(sydney,winter),'summer');
assert.equal(seasonForDate(tokyo,winter),'winter');
assert.equal(offsetAt('2026-03-08',2.5,'America/New_York'),null);
assert.equal(offsetAt('2026-11-01',1.5,'America/New_York'),-240);
assert.equal(offsetAt('2026-03-08',3.5,'America/New_York'),-240);
assert.equal(offsetAt(winter,12,'not/a/zone'),null);
assert.equal(localDateTime(Date.parse('2026-12-20T15:05Z'),'Asia/Tokyo').date,winter);
assert.equal(solarPosition(tokyo,summer,24,540).utc,'2026-06-21T15:00:00.000Z');
for(const center of [tokyo,[43.05,141.35],[26.21,127.68],[34.4,132.4],[35.625,139.518]])assert.equal(suggestZone(center),'Asia/Tokyo');
for (const solar of [null,{}, {center:null,date:summer,offsetMinutes:540},
 {center:tokyo,date:'2026-02-29',offsetMinutes:540},{center:tokyo,date:summer,offsetMinutes:900},
 {center:tokyo,date:summer,zone:'invalid'}]) {
  assert.equal(sunForHour(solar,12),null);
  assert.deepEqual(applyConditions(base,{time:12,solar}),applyConditions(base,{time:12}));
}
console.log('Solar positions:',reference.length,'max altitude/azimuth error (degrees)',maxAlt,maxAz);
// The search country takes precedence over a neighbouring time zone.
for (const [coords,code,zone] of [
  [[18.94,72.835],'in','Asia/Kolkata'],[[39.909,116.4],'cn','Asia/Shanghai'],
  [[21.03,105.852],'VN','Asia/Ho_Chi_Minh'],[[-33.92,18.42],'ZA','Africa/Johannesburg'],
  [[69.65,18.96],'NO','Europe/Oslo'],[[45.44,12.33],'it','Europe/Rome']]){
  assert.equal(suggestZone(coords,code),zone);
  assert.equal(suggestZone(coords),zone);
}
assert.equal(suggestZone([27.48,85.1],'IN'),'Asia/Kolkata');
assert.equal(suggestZone([27.48,85.1],'np'),'Asia/Kathmandu');
assert.equal(suggestZone([27.48,85.1],{}),'Asia/Kathmandu');
assert.equal(offsetAt(summer,12,suggestZone([18.94,72.835])),330);
function seasonProgress(center,date) {
  return applyConditions(base,{solar:{center,date,zone:suggestZone(center)},season:'autumn',seasonAuto:true,time:12}).conditions.foliage;
}
assert(seasonProgress(tokyo,'2026-09-16')<.15);
assert(seasonProgress(tokyo,'2026-11-20')>.8);
assert(seasonProgress(sydney,'2026-03-16')<.15);
assert(seasonProgress(sydney,'2026-05-20')>.8);

// In winter Tokyo, a low afternoon sun is not yet a sunset. Preserve its
// geometric position, but fade in the decorative horizon colour near sunset.
const winterTokyo={center:tokyo, date:'2026-12-25',offsetMinutes:540};
const afternoon=applyConditions(base,{time:15,season:'winter',solar:winterTokyo});
assert.equal(afternoon.conditions.time,'day');
assert.deepEqual(afternoon.mood.sunDirection,solarPosition(tokyo,winterTokyo.date,15,540).direction);
assert.equal(afternoon.mood.cloudColor,'#ffffff');
const bandStrength=look=>buildSkyShow(look,new Vector3(...look.mood.sunDirection))?.children?.find(o=>o.material?.uniforms?.uStrength)?.material.uniforms.uStrength.value??0;
assert.equal(bandStrength(afternoon),0);
const nearSunset=applyConditions(base,{time:16,season:'winter',solar:winterTokyo});
assert.equal(nearSunset.conditions.time,'evening');
assert(bandStrength(nearSunset)>.5);
assert.equal(phase(tokyo,'2026-12-25',18,540),'night');
