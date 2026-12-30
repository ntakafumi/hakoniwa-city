import {orientedBox,polygonArea,Grid,fillPolygon,clipPolygonRect,strokeLine} from '../geo.js';

// Only reuse coverage from tiles already downloaded for the playable square.
// A partial failure must never clear the skyline on an unobserved edge.
export function fringeCollector(half,reach=125,limit=1800){
  const extent=half+reach, tiles=[],blocks=[],roads=[];
  // A separate, visual-only land-cover raster. Store runs instead of
  // retaining full uncut polygons from adjacent districts.
  const n=Math.ceil(extent*2/5), field=reach>125?new Grid(extent*2,extent*2/n):null;
  const codes={wood:2,forest:2,grass:1,grassland:1,meadow:1,park:1,garden:1,
    recreation_ground:1,orchard:7,farmland:7,farm:7,sand:3,beach:3,scrub:1};
  function land(x,z,size,rings,layer,cls) {
    if(!field || !rings?.[0]?.length)return;
    const code=layer==='water'?20:layer==='park'?1:codes[cls];
    if(!Number.isInteger(code))return;
    const subset=clipPolygonRect(rings,Math.max(-extent,x),Math.max(-extent,z),
      Math.min(extent,x+size),Math.min(extent,z+size));
    if(!subset||subset[0].every(([u,v])=>Math.max(Math.abs(u),Math.abs(v))<half))return;
    fillPolygon(field,subset,code,v=>v<code);
  }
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
    if(roads.length>=4200||points.length<2||points.length>300)return;
    if(points.every(([x,z])=>Math.max(Math.abs(x),Math.abs(z))<=half))return;
    const width=({motorway:12,trunk:10,primary:9,secondary:8,tertiary:6,minor:4.8,service:3.1,path:1.7})[kind];
    if(Number.isFinite(width))roads.push([width,points]);
  }
  function finish(){
    if(!blocks.length)return null;
    const out={tiles,blocks,roads};
    if(field){
      const runs=[];
      for(let row=0;row<n;row++){
        for(let col=0;col<n;){
          const start=col,c=field.data[row*field.n+col++];
          while(col<n&&field.data[row*field.n+col]===c)col++;
          if(c)runs.push(row,start,col,c);
        }
      }
      out.reach=reach;
      if(runs.length<=120000)out.land={n,runs};
    }
    return out;
  }
  return {tile,road,land,extent,finish};
}

export function fringePlan(data,half){
  if(!Array.isArray(data?.blocks)||!Array.isArray(data.tiles)||!data.blocks.length||
    data.blocks.length>12500||data.tiles.length>36)return null;
  const sample=(q,n)=>Array.isArray(q)&&q.length===n&&q.every(Number.isFinite);
  if(!data.tiles.every(q=>sample(q,4))||!data.blocks.every(q=>sample(q,6)))return null;
  const covers=(x,z)=>data.tiles.some(([a,b,c,d])=>x>=a&&x<c&&z>=b&&z<d);
  const blocks=data.blocks.filter(([x,z,w,d,r,h])=>covers(x,z)&&Math.max(Math.abs(x),Math.abs(z))>=half&&
    w>0&&w<=155&&d>0&&d<=155&&h>=0&&h<=600);
  const roads=Array.isArray(data.roads)?data.roads.slice(0,4200).filter(r=>
    Array.isArray(r)&&r[0]>0&&r[0]<=20&&Number.isFinite(r[0])&&Array.isArray(r[1])&&
    r[1].length<=300&&r[1].every(p=>sample(p,2))):[];
  if(!blocks.length)return null;
  const reach=Number.isFinite(data.reach)?Math.min(520,Math.max(125,data.reach)):125;
  const extent=half+reach, result={covers,blocks,roads,tiles:data.tiles,reach};
  const {n,runs}=data.land||{};
  if(Number.isInteger(n)&&n>0&&n<=420&&Array.isArray(runs)&&runs.length%4===0&&runs.length<=120000){
    const grid=new Grid(extent*2,extent*2/n);
    let end=0;
    for(let i=0;i<runs.length;i+=4){
      const row=runs[i],x=runs[i+1],stop=runs[i+2],k=runs[i+3];
      if(![row,x,stop].every(Number.isInteger)||row<0||row>=n||x<0||stop<=x||stop>n||
         ![1,2,3,7,20].includes(k)||row*n+x<end)return result;
      grid.data.fill(k,row*grid.n+x,row*grid.n+stop);
      end=row*n+stop;
    }
    const mask=new Grid(grid.size,grid.cell);
    for(const [width,line] of roads)strokeLine(mask,line,width+7,1);
    // Only consulted in the apron, never applied to the simulation grid.
    result.landAt=(x,z)=>grid.inside(x,z)&&covers(x,z)?grid.at(x,z):0;
    result.plantAt=(x,z)=>!mask.at(x,z)&&result.landAt(x,z);
    result.cover=grid;
  }
  return result;
}
