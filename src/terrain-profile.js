// GSI XYZ DEM tiles at three scales. Store data in metres and angles in
// the saved map, independent of Three. Null means unknown, including
// water in tiles that do not report bathymetry.
const roundHill=t=>Math.round(t*10000)/10000;
const RAD=Math.PI/180;
function tilePlane(lat,lon,z) {
  const span=256*2**z,tiles=new Map();
  const cx=(lon+180)/360*span,cy=(1-Math.asinh(Math.tan(lat*RAD))/Math.PI)*.5*span;
  const metre=40075016.7*Math.cos(lat*RAD)/span;
  const tx=Math.floor(cx/256),ty=Math.floor(cy/256);
  const pixel=(x,y)=>tiles.get(Math.floor(x/256)*65536+Math.floor(y/256))?.[(y&255)*256+(x&255)];
  // Values refer to pixel centres. Do not fill an unknown coast with
  // zero or interpolate from a single pixel across a data gap.
  function read(x,y){
    x=cx+x/metre-.5; y=cy+y/metre-.5;
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const p=pixel(i,j),q=pixel(i+1,j),r=pixel(i,j+1),s=pixel(i+1,j+1);
    if(Number.isFinite(p+q+r+s))return (p+(q-p)*a)*(1-b)+(r+(s-r)*a)*b;
    const h=pixel(Math.round(x),Math.round(y));
    return Number.isFinite(h)?h:null;
  }
  const coordinates=bound=>{
    const out=[],range=bound?(bound/metre+1):0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const x=i+tx,y=j+ty;
      const d=Math.hypot(Math.max(0,Math.abs((x+.5)*256-cx)-128),Math.max(0,Math.abs((y+.5)*256-cy)-128));
      if(!bound||d<=1.415*range&&x*256<=cx+range&&(x+1)*256>=cx-range&&y*256<=cy+range&&(y+1)*256>=cy-range)
        out.push({z,x,y,d:d*metre});
    }
    return out.sort((a,b)=>a.d-b.d);
  };
  return {coordinates,read,add:(x,y,q)=>tiles.set(x*65536+y,q),tiles};
}

// A 3.07 km square sampled at a 24 m interval. The inner square is
// never used to replace the finer walking surface or its physics.
export function reliefSurvey(lat,lon) {
  const fine=tilePlane(lat,lon,13),middle=tilePlane(lat,lon,12),broad=tilePlane(lat,lon,9);
  const count=129,cell=24,reach=cell*(count-1)*.5;
  const fineTiles=fine.coordinates(reach),farTiles=broad.coordinates(0);
  // The two scales nearest the town are most useful if a request times out.
  const mediumTiles=middle.coordinates(3530);
  const order=[farTiles[0],...fineTiles,...mediumTiles,...farTiles.slice(1)].slice(0,13);
  function add({x,y,z},data){
    if(data?.length===65536)(z===13?fine:z===12?middle:broad).add(x,y,data);
  }
  function result(baseHeight){
    if(!Number.isFinite(baseHeight)||(!fine.tiles.size&&!middle.tiles.size&&!broad.tiles.size))return null;
    const heights=[];let known=0;
    if(fine.tiles.size)for(let j=0;j<count;j++)for(let i=0;i<count;i++){
      const h=fine.read(cell*i-reach,cell*j-reach);
      heights.push(h===null?null:Math.round(h*10)/10);
      if(h!==null)known++;
    }
    // Keep occluding ridges at distinct distances. A peak 2 km away
    // hides part of the next ridge rather than blending into its colour.
    const bands=[[],[],[]],tan=[];
    let measured=0;
    if(broad.tiles.size||middle.tiles.size)for(let i=0;i<360;i++){
      const a=i*RAD,sx=Math.sin(a),sz=-Math.cos(a),best=[0,0,0];
      for(let d=1280;d<90000;d+=d<3880?33:Math.max(115,d*.018)){
        const h=(d<3880?middle.read(d*sx,d*sz):null)??broad.read(d*sx,d*sz);
        if(h===null)continue;
        measured++;
        const j=d<3880?0:d<14000?1:2;
        best[j]=Math.max(best[j],(h-baseHeight-d*d/(2*6371000*1.17))/d);
      }
      for(let j=0;j<3;j++)bands[j].push(roundHill(best[j]));
      if(i%2===0)tan.push(roundHill(Math.max(...best)));
    }
    const valid=known>=count*2;
    if(!valid&&!measured)return null;
    if(!tan.length)tan.push(...Array(180).fill(0));
    return {step:2,tan,base:Math.round(baseHeight*10)/10,
      ...(measured?{bands}:{}),
      ...(valid?{relief:{count,cell,heights,zoom:13,known}}:{}),
      source:'GSI Japan elevation tiles (DEM), processed / 国土地理院 標高タイルを加工',
      link:'https://maps.gsi.go.jp/development/ichiran.html'};
  }
  return {order,add,result};
}

// Reject malformed saved maps and unknown raster versions. This sampler
// returns heights relative to the same datum as the playable square.
export function terrainBeyond(scene) {
  const p=scene.horizon?.relief,min=scene.terrain?.minElevation;
  if(!p||p.zoom!==13||p.count!==129||p.cell!==24||p.heights?.length!==p.count*p.count||
     !Number.isFinite(min)||!/GSI Japan|国土地理院/.test(scene.terrain.source||''))return null;
  const n=p.count,h=p.heights,mid=(n-1)/2;
  if(!Array.isArray(h)||h.some(v=>v!==null&&(!Number.isFinite(v)||v>4000||v< -100)))return null;
  return (x,z)=>{
    const u=x/p.cell+mid,v=z/p.cell+mid,i=Math.floor(u),j=Math.floor(v);
    if(i<0||j<0||i>=n-1||j>=n-1)return null;
    const k=j*n+i,p0=h[k],p1=h[k+1],p2=h[k+n],p3=h[k+n+1],a=u-i,b=v-j;
    if(p0==null||p1==null||p2==null||p3==null){
      const q=h[Math.round(v)*n+Math.round(u)];
      return q==null?null:q-min;
    }
    return (p0+(p1-p0)*a)*(1-b)+(p2+(p3-p2)*a)*b-min;
  };
}
