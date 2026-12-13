import {orientedBox,polygonArea} from '../geo.js';

// Only reuse coverage from tiles already downloaded for the playable square.
// A partial failure must never clear the skyline on an unobserved edge.
export function fringeCollector(half,reach=125,limit=1800){
  const extent=half+reach, tiles=[],blocks=[],roads=[];
  function tile(x,z,size){
    const a=Math.max(-extent,x), b=Math.max(-extent,z), c=Math.min(extent,x+size), d=Math.min(extent,z+size);
    if(a>=c||b>=d || (a>=-half&&b>=-half&&c<=half&&d<=half))return;
    const start=blocks.length;
    let full=false;
    tiles.push([a,b,c,d]);
    return (rings,height)=>{
      if(full||!rings?.[0]?.length)return;
      const ring=rings[0];
      // Exclude tile buffer duplicates and footprints crossing the play boundary.
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
      for(const [u,v] of ring){
        x0=Math.min(x0,u);x1=Math.max(x1,u);z0=Math.min(z0,v);z1=Math.max(z1,v);
      }
      const cx=(x0+x1)/2,cz=(z0+z1)/2;
      if(cx<a||cx>=c||cz<b||cz>=d||!(x0>=half||x1<=-half||z0>=half||z1<=-half))return;
      if(ring.length>256||x1-x0<2||z1-z0<2)return;
      const box=orientedBox(ring),area=polygonArea(rings);
      if(!(area>=14&&box.short>=2&&box.long<=155))return;
      const k=Math.sqrt(Math.max(.25,Math.min(1,area/box.area)));
      const w=box.long*k,depth=box.short*k;
      const hx=(Math.abs(box.ux)*w+Math.abs(box.uz)*depth)/2;
      const hz=(Math.abs(box.uz)*w+Math.abs(box.ux)*depth)/2;
      if(Math.abs(box.cx)-hx<half && Math.abs(box.cz)-hz<half)return;
      if(blocks.length>=limit){
        full=true;blocks.length=start;tiles.pop();return;
      }
      blocks.push([box.cx,box.cz,w,depth,-Math.atan2(box.uz,box.ux),
        height>0&&height<=600&&height!==5?height:0].map(v=>Math.round(v*1000)/1000));
    };
  }
  function road(points,kind){
    if(roads.length>=1600||points.length<2||points.length>300)return;
    if(points.every(([x,z])=>Math.max(Math.abs(x),Math.abs(z))<=half))return;
    const width=({motorway:12,trunk:10,primary:9,secondary:8,tertiary:6,minor:4.8,service:3.1,path:1.7})[kind];
    if(Number.isFinite(width))roads.push([width,points]);
  }
  return {tile,road,extent,finish:()=>blocks.length?{tiles,blocks,roads}:null};
}

export function fringePlan(data,half){
  if(!Array.isArray(data?.blocks)||!Array.isArray(data.tiles)||!data.blocks.length||
    data.blocks.length>1800||data.tiles.length>36)return null;
  const sample=(q,n)=>Array.isArray(q)&&q.length===n&&q.every(Number.isFinite);
  if(!data.tiles.every(q=>sample(q,4))||!data.blocks.every(q=>sample(q,6)))return null;
  const covers=(x,z)=>data.tiles.some(([a,b,c,d])=>x>=a&&x<c&&z>=b&&z<d);
  const blocks=data.blocks.filter(([x,z,w,d,r,h])=>covers(x,z)&&Math.max(Math.abs(x),Math.abs(z))>=half&&
    w>0&&w<=155&&d>0&&d<=155&&h>=0&&h<=600);
  const roads=Array.isArray(data.roads)?data.roads.slice(0,1600).filter(r=>
    Array.isArray(r)&&r[0]>0&&r[0]<=20&&Number.isFinite(r[0])&&Array.isArray(r[1])&&
    r[1].length<=300&&r[1].every(p=>sample(p,2))):[];
  return blocks.length?{covers,blocks,roads,tiles:data.tiles}:null;
}
