// Civil time is explicit. Nothing here reads the host's timezone.
// USNO, Computing Approximate Solar Coordinates and Computing Altitude and Azimuth:
// https://aa.usno.navy.mil/faq/sun_approx and https://aa.usno.navy.mil/faq/alt_az
import { localFrame } from './coordinates.js';
import { ZONE_CENTRES } from './zones.js';

const rad = Math.PI / 180;
const turn = a => ((a % 360) + 360) % 360;
const DAY = 86400000;
function wallTime(date, hour) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      date < '1800-01-01' || date > '2199-12-31' || !Number.isFinite(hour) || hour < 0 || hour > 24) return NaN;
  const start = Date.parse(date+'T00:00:00Z');
  if (!Number.isFinite(start) || new Date(start).toISOString().slice(0,10) !== date) return NaN;
  return start + Math.round(hour * 3600000);
}

// A suggestion only. All coordinates still work with a manually supplied UTC offset.
// A nearby IANA city may be on the wrong side of a time zone boundary.
const regionalHints = [
  // Approximate reference cities for long island chains with a single IANA point.
  ...[[43.06,141.35],[45.41,141.68],[43.33,145.58],[41.77,140.73],[38.27,140.88],[36.56,136.66],
      [34.7,135.5],[34.4,132.46],[33.59,130.4],[32.75,129.87],[31.6,130.56],[28.38,129.5],
      [26.21,127.68],[24.34,124.16],[24.47,122.99],[27.09,142.19]].map(([a,b])=>[a,b,'Asia/Tokyo']),
  [35.1,129.03,'Asia/Seoul'],[33.5,126.53,'Asia/Seoul'],[25.04,121.56,'Asia/Taipei'],
  // Additional large cities away from the zone.tab representative city.
  // These anchors also help old map files which omit the search country.
  [19.08,72.88,'Asia/Kolkata'],[28.61,77.21,'Asia/Kolkata'],[12.97,77.59,'Asia/Kolkata'],
  [13.08,80.27,'Asia/Kolkata'],[23.03,72.58,'Asia/Kolkata'],[17.38,78.49,'Asia/Kolkata'],
  [39.91,116.4,'Asia/Shanghai'],[45.8,126.53,'Asia/Shanghai'],[30.67,104.06,'Asia/Shanghai'],
  [21.03,105.85,'Asia/Ho_Chi_Minh'],[-33.92,18.42,'Africa/Johannesburg'],
  [69.65,18.96,'Europe/Oslo'],[45.46,9.19,'Europe/Rome'],[45.44,12.33,'Europe/Rome'],
  [-31.95,115.86,'Australia/Perth'],[37.77,-122.42,'America/Los_Angeles'],
  [47.61,-122.33,'America/Los_Angeles'],[25.76,-80.19,'America/New_York'],
  [-23.55,-46.63,'America/Sao_Paulo'],[-22.91,-43.17,'America/Sao_Paulo'],
];
const zonesByCountry=new Map();
const candidates=[...ZONE_CENTRES,...regionalHints];
for(const centre of ZONE_CENTRES){
  const code=centre[3];
  if(!zonesByCountry.has(code))zonesByCountry.set(code,[]);
  zonesByCountry.get(code).push(centre);
}
for(const hint of regionalHints){
  const ref=ZONE_CENTRES.find(q=>q[2]===hint[2]);
  if(ref)zonesByCountry.get(ref[3]).push(hint);
}

export function suggestZone(center,country) {
  const p=localFrame(center);
  if (!p) return null;
  const local=typeof country==='string'?zonesByCountry.get(country.toUpperCase()):null;
  let best=null, limit=local?Infinity:Math.sin(1200/(2*6371))**2;
  for (const [lat,lon,zone] of local||candidates) {
    const d=Math.sin((lat-p.lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(p.lat*rad)*Math.sin((lon-p.lon)*rad/2)**2;
    if (d<limit) { limit=d; best=zone; }
  }
  return best;
}

let lastZone, formatter;
function zoneOffset(instant, zone) {
  if (!Number.isFinite(instant) || typeof zone!=='string' || !zone) return null;
  try {
    if (zone!==lastZone) {
      formatter = new Intl.DateTimeFormat('en-GB', {timeZone:zone, year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
      lastZone=zone;
    }
    const f={};
    for (const {type,value} of formatter.formatToParts(instant)) f[type]=+value;
    const v=Date.UTC(f.year,f.month-1,f.day,f.hour%24,f.minute)/60000-Math.floor(instant/60000);
    return validOffset(v)?v:null;
  } catch { return null; }
}
const validOffset = v => Number.isInteger(v) && v >= -720 && v <= 840;
export function localDateTime(instant, zone, fixedMinutes) {
  const ms = instant instanceof Date ? instant.getTime() : instant;
  if (!Number.isFinite(ms) || Math.abs(ms)>8.63e15) return null;
  const offset = fixedMinutes == null ? zoneOffset(ms,zone) : fixedMinutes;
  if (!validOffset(offset)) return null;
  const local = new Date(ms+offset*60000);
  return {date:local.toISOString().slice(0,10),hour:local.getUTCHours()+local.getUTCMinutes()/60,offsetMinutes:offset};
}

// Test both sides of a DST change. A skipped wall-clock time has no solution.
// Repeated hours use the earlier instant, unless a numeric offset was supplied.
export function offsetAt(date,hour,zone) {
  const wall=wallTime(date,hour);
  if (!Number.isFinite(wall)) return null;
  const candidates=new Set([zoneOffset(wall-DAY,zone),zoneOffset(wall+DAY,zone)]);
  let result=null;
  for (const offset of candidates) {
    if (offset!=null && zoneOffset(wall-offset*60000,zone)===offset && (result==null || offset>result)) result=offset;
  }
  return result;
}

// Geometric solar centre, no atmospheric refraction, horizon obstructions or parallax.
// azimuth is clockwise from true north. Scene coordinates are east, up, south.
export function solarPosition(center, date, hour, offsetMinutes) {
  const frame=localFrame(center), wall=wallTime(date,hour);
  if (!frame || !Number.isFinite(wall) || !validOffset(offsetMinutes)) return null;
  const utc=wall-offsetMinutes*60000, days=utc/DAY-10957.5;
  const g=turn(357.529+0.98560028*days)*rad, q=turn(280.459+0.98564736*days);
  const lambda=(q+1.915*Math.sin(g)+.020*Math.sin(2*g))*rad, eps=(23.439-.00000036*days)*rad;
  const ra=Math.atan2(Math.cos(eps)*Math.sin(lambda),Math.cos(lambda))/rad;
  const decl=Math.asin(Math.sin(eps)*Math.sin(lambda));
  const hourAngle=turn(15*(hour-offsetMinutes/60)+frame.lon+q-ra)-180;
  const phi=frame.lat*rad,H=hourAngle*rad;
  const east=-Math.cos(decl)*Math.sin(H);
  const north=Math.cos(phi)*Math.sin(decl)-Math.sin(phi)*Math.cos(decl)*Math.cos(H);
  const up=Math.sin(phi)*Math.sin(decl)+Math.cos(phi)*Math.cos(decl)*Math.cos(H);
  const altitude=Math.atan2(up,Math.hypot(east,north))/rad;
  return {date,hour,offsetMinutes,utc:new Date(utc).toISOString(),altitude,azimuth:turn(Math.atan2(east,north)/rad),
    hourAngle,direction:[east,up,-north],aboveHorizon:up>0};
}

export function sunForHour(settings,hour) {
  if (!settings) return null;
  const {center,date,zone,offsetMinutes}=settings;
  const offset=offsetMinutes ?? offsetAt(date,hour,zone);
  return solarPosition(center,date,hour,offset);
}

export function seasonForDate(center,date) {
  const p=localFrame(center);
  if (!p || !Number.isFinite(wallTime(date,0))) return 'spring';
  // Preserve foliage in the tropics. Snow is controlled separately by weather.
  if (Math.abs(p.lat)<23.44) return 'summer';
  const month=(Number(date.slice(5,7))+(p.lat<0?6:0))%12;
  return ['winter','spring','summer','autumn'][Math.floor(month/3)];
}

// Use altitude rather than civil time to read the original colour palette.
// The solar direction itself never comes from this curve.
export function lightHour(sun,rising=sun.hourAngle<0) {
  const keys=[[-6,4.5,19.8],[0,5.5,18.9],[6,7.5,17.9],[12,9.5,15.5],[18,10.5,14.5],[90,12,12]];
  const k=rising?1:2;
  for(let i=1;i<keys.length;i++){
    const a=keys[i-1],b=keys[i];
    if (sun.altitude<=b[0]) return a[k]+(b[k]-a[k])*Math.max(0,(sun.altitude-a[0])/(b[0]-a[0]));
  }
  return 12;
}
