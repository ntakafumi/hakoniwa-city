import assert from 'node:assert/strict';
import {solarPosition} from '../src/solar.js';
import {moonPosition} from '../src/moon.js';
import {lightingAt} from '../src/atmosphere.js';
import {readFileSync} from 'node:fs';
const mood=JSON.parse(readFileSync(new URL('../presets/japan-city.json',import.meta.url))).mood;
// Independent reference vectors from Astronomy Engine 2.1.19, Equator (of date,
// aberration), Horizon (no refraction), Illumination. Observer at sea level.
// Latitude, longitude, UTC date and hour, azimuth, altitude, geocentric phase.
const samples=
[[[35.68,139.77],"2026-01-18",6,227.58622,9.76734,0.00445],[[35.68,139.77],"2026-03-26",6,86.97432,46.87145,0.55179],[[35.68,139.77],"2026-06-25",6,114.97635,-0.6292,0.80762],[[35.68,139.77],"2026-10-15",6,180.86259,26.091,0.19911],[[-33.87,151.2],"2026-01-18",6,259.9985,33.11682,0.00445],[[-33.87,151.2],"2026-03-26",6,35.28499,18.08435,0.55179],[[-33.87,151.2],"2026-06-25",6,93.11823,32.07773,0.80762],[[-33.87,151.2],"2026-10-15",6,298.13298,77.42304,0.19911],[[69.65,18.96],"2026-01-18",6,119.74721,-17.28585,0.00445],[[69.65,18.96],"2026-03-26",6,8.79053,6.27471,0.55179],[[69.65,18.96],"2026-06-25",6,341.18472,-40.05687,0.80762],[[69.65,18.96],"2026-10-15",6,71.63372,-36.58057,0.19911],[[27.71,85.324],"2026-01-18",6,178.92212,36.04736,0.00445],[[27.71,85.324],"2026-03-26",6,59.64577,0.49811,0.55179],[[27.71,85.324],"2026-06-25",6,92.02768,-43.67606,0.80762],[[27.71,85.324],"2026-10-15",6,132.4144,13.74722,0.19911],[[0,-78.5],"2026-01-18",6,151.16438,-61.01844,0.00445],[[0,-78.5],"2026-03-26",6,297.35605,-3.08232,0.55179],[[0,-78.5],"2026-06-25",6,248.56853,20.5551,0.80762],[[0,-78.5],"2026-10-15",6,229.5103,-45.48071,0.19911],[[40.7,-73.98],"2026-01-18",6,53.23548,-67.9766,0.00445],[[40.7,-73.98],"2026-03-26",6,295.34115,11.67236,0.55179],[[40.7,-73.98],"2026-06-25",6,243.21905,-0.77963,0.80762],[[40.7,-73.98],"2026-10-15",6,285.88516,-60.37441,0.19911]];
const rad=Math.PI/180;
for(const [center,date,h,az,alt,phase] of samples) {
  const sun=solarPosition(center,date,h,0),q=moonPosition(center,sun);
  assert(Math.abs(Math.hypot(...q.direction)-1)<1e-8);
  assert(q.radius>.004 && q.radius<.0052);
  const ref=[Math.cos(rad*alt)*Math.sin(rad*az),Math.sin(rad*alt),-Math.cos(rad*alt)*Math.cos(rad*az)];
  const angle=Math.acos(Math.min(1,ref.reduce((s,v,k)=>s+v*q.direction[k],0)))/rad;
  assert(angle<.09);assert(Math.abs(phase-q.fraction)<.015);
}
assert.equal(moonPosition(null,{}),null);
assert.equal(moonPosition([4,5],{utc:'?'}),null);
const winter={center:[35.68,139.77],date:'2026-12-21',offsetMinutes:540};
assert.equal(lightingAt(12,mood,winter).phase,'day');
const polar={center:[69.65,18.96],date:'2026-12-21',offsetMinutes:60};
assert.equal(lightingAt(12,mood,polar).sunIntensity,0);
assert(lightingAt(0,mood,{...polar,date:'2026-06-21',offsetMinutes:120}).sunIntensity>0);
for (let i=0;i<1440;i+=10) {
  const t=lightingAt(i/60,mood,winter);
  assert(Number.isFinite(t.ambientIntensity) && Number.isFinite(t.sunIntensity));
  assert(t.sunIntensity>=0 && t.moon.fraction>=0 && t.moon.fraction<=1);
}
console.log('Moon direction, angular size and phase; winter noon and polar lighting passed');
