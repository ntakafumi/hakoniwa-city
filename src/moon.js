// Approximate topocentric direction of the Moon. Low-precision orbital elements
// and leading lunar perturbations from P. Schlyter, sections 4, 7, 8 and 10.
// https://stjarnhimlen.se/comp/ppcomp.html
// The UTC instant comes from the same civil-time conversion as the Sun.
import { localFrame } from './coordinates.js';

const rad=Math.PI/180;
const {sin,cos,atan2,asin,hypot}=Math;
export function moonPosition(center,sun) {
  const at=localFrame(center), utc=Date.parse(sun?.utc);
  if(!at || !Number.isFinite(utc) || !Array.isArray(sun?.direction) ||
     sun.direction.length!==3 || !sun.direction.every(Number.isFinite))return null;
  const day=utc/86400000-10956; // 1999 Dec 31 00:00 UTC
  const node=(125.1228-.0529538083*day)*rad, incl=5.1454*rad;
  const peri=(318.0634+.1643573223*day)*rad;
  const M=((115.3654+13.0649929509*day)%360)*rad,e=.0549;
  const S=(356.047+.9856002585*day)*rad;
  const F=M+peri,D=F+node-S-(282.9404+4.70935e-5*day)*rad;
  let E=M;
  for(let i=0;i<4;i++)E-=(E-e*sin(E)-M)/(1-e*cos(E));
  const a=cos(E)-e,b=Math.sqrt(1-e*e)*sin(E),u=atan2(b,a)+peri;
  const lng=node+atan2(sin(u)*cos(incl),cos(u))+rad*(
    -1.274*sin(M-2*D)+.658*sin(2*D)-.186*sin(S)-.059*sin(2*M-2*D)
    -.057*sin(M-2*D+S)+.053*sin(M+2*D)+.046*sin(2*D-S)+.041*sin(M-S)
    -.035*sin(D)-.031*sin(M+S)-.015*sin(2*F-2*D)+.011*sin(M-4*D));
  const lat=asin(sin(u)*sin(incl))+rad*(-.173*sin(F-2*D)-.055*sin(M-F-2*D)
    -.046*sin(M+F-2*D)+.033*sin(F+2*D)+.017*sin(2*M+F));
  const dist=60.2666*hypot(a,b)-.58*cos(M-2*D)-.46*cos(2*D);
  const tilt=(23.4393-3.563e-7*day)*rad;
  const x=cos(lat)*cos(lng),y=cos(lat)*sin(lng)*cos(tilt)-sin(lat)*sin(tilt);
  const z=cos(lat)*sin(lng)*sin(tilt)+sin(lat)*cos(tilt);
  const sidereal=(280.46061837+360.98564736629*(day-1.5)+at.lon)*rad;
  const phi=at.lat*rad;
  const transit=x*cos(sidereal)+y*sin(sidereal);
  const east=(y*cos(sidereal)-x*sin(sidereal))*dist;
  const north=(z*cos(phi)-transit*sin(phi))*dist;
  // Subtract the observer in local coordinates (spherical Earth, sea level).
  const up=(z*sin(phi)+transit*cos(phi))*dist-1;
  const range=hypot(east,up,north),direction=[east/range,up/range,-north/range];
  const phaseCos=direction.reduce((s,c,i)=>s+c*sun.direction[i],0);
  return {direction,altitude:asin(up/range)/rad,azimuth:(atan2(east,north)/rad+360)%360,
    fraction:Math.max(0,Math.min(1,(1-phaseCos)/2)),radius:asin(.2725/range)};
}
