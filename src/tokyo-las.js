// Uncompressed LAS in JGD2011 Japan Plane Rectangular CS IX. Project the
// footprint, not millions of points. Easting, northing and elevation in metres.
import { pointInPolygon } from './geo.js';

export function tokyoXY(lat,lon) {
  const rad=Math.PI/180, a=6378137, f=1/298.257222101, e=f*(2-f), ep=e/(1-e);
  const M=p=>a*((1-e/4-3*e**2/64-5*e**3/256)*p
    -(3*e/8+3*e**2/32+45*e**3/1024)*Math.sin(2*p)
    +(15*e**2/256+45*e**3/1024)*Math.sin(4*p)-35*e**3/3072*Math.sin(6*p));
  const p=lat*rad, t=Math.tan(p)**2, c=ep*Math.cos(p)**2;
  const n=a/Math.sqrt(1-e*Math.sin(p)**2), u=(lon-139-50/60)*rad*Math.cos(p);
  return [.9999*n*(u+(1-t+c)*u**3/6+(5-18*t+t*t+72*c-58*ep)*u**5/120),
    .9999*(M(p)-M(36*rad)+n*Math.tan(p)*(u*u/2+(5-t+9*c+4*c*c)*u**4/24))];
}
export async function tokyoPoints(file,raw) {
  const [lat,lon]=raw.center;
  if(lat<35.5||lat>35.84||lon<139.54||lon>139.94||file.size<227) return;
  const header=new DataView(await file.slice(0,375).arrayBuffer());
  if(header.getUint32(0)!==0x4c415346) return;
  const offset=header.getUint32(96,true), format=header.getUint8(104), step=header.getUint16(105,true);
  const count=header.getUint32(107,true)||(header.byteLength>=375?Number(header.getBigUint64(247,true)):0);
  if(format>10||step<20||offset<227||offset+step*count>file.size||count>25000000) return;
  const [sx,sy,sz,ox,oy,oz]=[131,139,147,155,163,171].map(i=>header.getFloat64(i,true));
  const cells=new Map(), key=(x,y)=>Math.floor(x/10)+','+Math.floor(y/10);
  const targets=raw.buildings.map((b,i)=>{
    const rings=b.rings.map(r=>r.map(([x,z])=>tokyoXY(lat-z/111132,lon+x/(111320*Math.cos(lat*Math.PI/180)))));
    const a=rings[0].map(p=>p[0]),d=rings[0].map(p=>p[1]);
    const item={rings,i,ground:[],roof:[]};
    if(b.minHeight>0||Math.max(...a)-Math.min(...a)>250||Math.max(...d)-Math.min(...d)>250)return item;
    for(let x=Math.floor((Math.min(...a)-4)/10);x<=Math.floor((Math.max(...a)+4)/10);x++)
      for(let y=Math.floor((Math.min(...d)-4)/10);y<=Math.floor((Math.max(...d)+4)/10);y++){
        const k=x+','+y;
        if(!cells.has(k)) cells.set(k,[]);
        cells.get(k).push(item);
      }
    return item;
  });
  for(let start=0;start<count;start+=80000){
    const view=new DataView(await file.slice(offset+start*step,offset+Math.min(count,start+80000)*step).arrayBuffer());
    for(let j=0;j<view.byteLength;j+=step){
      const x=ox+sx*view.getInt32(j,true),y=oy+sy*view.getInt32(j+4,true);
      const candidates=cells.get(key(x,y));
      if(!candidates) continue;
      const h=oz+sz*view.getInt32(j+8,true), cl=format<6?view.getUint8(j+15)&31:view.getUint8(j+16);
      for(const b of candidates){
        if(cl===2){ if(b.ground.length<1024)b.ground.push(h); }
        else if([0,1,6].includes(cl)&&b.roof.length<2048&&pointInPolygon(x,y,b.rings)) b.roof.push(h);
      }
    }
  }
  const quantile=(arr,q)=>arr.sort((a,b)=>a-b)[Math.floor(arr.length*q)];
  const rows=[];
  for(const b of targets) if(b.ground.length>=10&&b.roof.length>=32){
    const height=Math.round((quantile(b.roof,.8)-quantile(b.ground,.5))*10)/10;
    if(height>=2.5&&height<=350) rows.push({i:b.i,height});
  }
  if(rows.length) return {rows,credit:{text:'東京都デジタルツイン実現プロジェクト 区部点群データ（東京都）高さ推定 / adapted, CC BY 4.0',link:'https://www.geospatial.jp/ckan/dataset/tokyopc-23ku-2024'}};
}
