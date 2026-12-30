// The terrain, legacy Twin layers and the LAS loader use different axis
// conventions. Preserve saved x,z exactly. Do not silently reinterpret a pair.
import {localFrame,NORTH_METRES_PER_DEGREE} from './coordinates.js';

export const AXES = Object.freeze({
  'city': 'x east, z south (m)',
  'twin': 'Twin x east, z south (m)',
  'OGC:CRS84': 'longitude, latitude (°)',
  'EPSG:4326': 'latitude, longitude (°)',
  'EPSG:3857': 'easting, northing (m)',
  'EPSG:6677': 'northing, easting (m)'
});
const DEG=Math.PI/180, R=6378137, MAX_WEB=R*Math.PI;
const EARTH_NORTH_TWIN=111320;
const numericPair=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const validLL=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<90&&Math.abs(lon)<=180;

// Keep the LAS order (east,north) here. EPSG:6677 is (north,east).
// The local transverse Mercator expansion is for zone IX. It is not a
// datum or epoch transformation. No vertical coordinates are converted.
export function zoneIXEastNorth(lat,lon) {
  const rad=Math.PI/180, a=6378137, f=1/298.257222101, e=f*(2-f), ep=e/(1-e);
  const M=p=>a*((1-e/4-3*e**2/64-5*e**3/256)*p
    -(3*e/8+3*e**2/32+45*e**3/1024)*Math.sin(2*p)
    +(15*e**2/256+45*e**3/1024)*Math.sin(4*p)-35*e**3/3072*Math.sin(6*p));
  const p=lat*rad, t=Math.tan(p)**2, c=ep*Math.cos(p)**2;
  const n=a/Math.sqrt(1-e*Math.sin(p)**2), u=(lon-139-50/60)*rad*Math.cos(p);
  return [.9999*n*(u+(1-t+c)*u**3/6+(5-18*t+t*t+72*c-58*ep)*u**5/120),
    .9999*(M(p)-M(36*rad)+n*Math.tan(p)*(u*u/2+(5-t+9*c+4*c*c)*u**4/24))];
}

function inverseIX(north,east){
  if(Math.abs(north)>500000||Math.abs(east)>350000)return null;
  let lat=36+north/111000,lon=139+50/60+east/90000;
  for(let i=0;i<9;i++){
    const [x,y]=zoneIXEastNorth(lat,lon);
    if(Math.hypot(x-east,y-north)<1e-6)return [lat,lon];
    lon+=(east-x)/(111320*Math.cos(lat*DEG));
    lat+=(north-y)/111000;
  }
  return null;
}

function toDegrees(a,b,crs,frame) {
  if(crs==='OGC:CRS84')return [b,a];
  if(crs==='EPSG:4326')return [a,b];
  if(crs==='EPSG:3857'){
    if(Math.max(Math.abs(a),Math.abs(b))>MAX_WEB+1e-6)return null;
    return [Math.atan(Math.sinh(b/R))/DEG,Math.max(-180,Math.min(180,a/R/DEG))];
  }
  if(crs==='EPSG:6677')return inverseIX(a,b);
  if(!frame)return null;
  return frame.toLatLon(a,crs==='twin'?b*NORTH_METRES_PER_DEGREE/EARTH_NORTH_TWIN:b);
}

// Coordinates outside the supported domain are missing, not (0,0).
// An unknown CRS is an input error even when both labels are identical.
export function transformPair(pair,from,to,center=null){
  for(const crs of [from,to])if(!Object.hasOwn(AXES,crs))throw new RangeError('Unsupported CRS: '+crs);
  if(!numericPair(pair))return null;
  if(from===to && (from==='city'||from==='twin'))return pair.slice(0,2);
  const frame=localFrame(center);
  const ll=toDegrees(pair[0],pair[1],from,frame);
  if(!ll||!validLL(...ll))return null;
  const [lat,lon]=ll;
  if(to==='OGC:CRS84')return [lon,lat];
  if(to==='EPSG:4326')return ll;
  if(to==='EPSG:3857'){
    const y=R*Math.asinh(Math.tan(lat*DEG));
    return Math.abs(y)<=MAX_WEB+1e-6?[R*lon*DEG,y]:null;
  }
  if(to==='EPSG:6677'){
    if(Math.abs(lat-36)>5||Math.abs(lon-(139+50/60))>5)return null;
    const [e,n]=zoneIXEastNorth(lat,lon);
    return Math.abs(n)<=500000&&Math.abs(e)<=350000?[n,e]:null;
  }
  const xz=frame?.toLocal(lat,lon);
  if(!xz)return null;
  return to==='city'?xz:[xz[0],xz[1]*EARTH_NORTH_TWIN/NORTH_METRES_PER_DEGREE];
}

export function spatialReference(scene){
  const frame=localFrame(scene.center);
  return {crs:'city',axes:AXES.city,origin:frame?[frame.lat,frame.lon]:null,originCRS:frame?'EPSG:4326':null,
    eastMetresPerDegree:frame?.east??null,northMetresPerDegree:frame?NORTH_METRES_PER_DEGREE:null,
    vertical:'local y up (m), relative to town terrain',terrainSource:scene.terrain?.source??null,
    terrainMinimum:Number.isFinite(scene.terrain?.minElevation)?scene.terrain.minElevation:null,
    approximation:'local tangent scale, no datum, epoch or vertical transformation'};
}

export function clockSeconds(value) {
  if(Number.isFinite(value))return value>=0&&value<86400?value:null;
  if(typeof value!=='string')return null;
  const m=value.trim().match(/^(\d{1,2}):(\d\d)(?::(\d\d(?:\.\d+)?))?$/);
  if(!m||+m[1]>23||+m[2]>59||+(m[3]||0)>=60)return null;
  return +m[1]*3600 + +m[2]*60 + +(m[3]||0);
}
