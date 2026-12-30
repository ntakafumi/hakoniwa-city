// Player-only extension. The simulation grid and exports retain their exact extent.
// Height comes from the same triangles as the visible apron, including its diagonals.
export function edgeWalk(core,edge,pos,indices,wet,period,items){
  if(!edge?.roads.length)return null;
  const h=core.half,limit=h+125,cell=v=>Math.floor(v/32),id=(i,j)=>i*65536+j;
  const extent=(x,z)=>Math.max(Math.abs(x),Math.abs(z));
  const bins=new Map(),active=new Map();
  function insert(kind,value,x0,z0,x1,z1){
    for(let i=cell(Math.max(-limit,x0));i<=cell(Math.min(limit,x1));i++)
      for(let j=cell(Math.max(-limit,z0));j<=cell(Math.min(limit,z1));j++){
        const key=id(i,j);
        if(!bins.has(key))bins.set(key,{roads:[],walls:[],faces:[]});
        bins.get(key)[kind].push(value);
      }
  }
  for(const [width,line] of edge.roads){
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i],dx=u-x,dz=v-z,r=width/2-.35;
      if(r<=0||(!dx&&!dz)||Math.max(extent(u,v),extent(x,z))<h-1)continue;
      insert('roads',{x,z,dx,dz,r2:r*r,len:dx*dx+dz*dz},Math.min(x,u)-r,Math.min(z,v)-r,Math.max(x,u)+r,Math.max(z,v)+r);
    }
  }
  if(!bins.size)return null;
  for(const it of items){
    if(it.used||extent(it.x,it.z)>limit+100)continue;
    const r=(it.w+it.dp)/2+1;
    insert('walls',it,it.x-r,it.z-r,it.x+r,it.z+r);
  }
  for(let k=0;k<indices.length;k+=3){
    const a=indices[k],b=indices[k+1],c=indices[k+2];
    // Ring spacing varies with the available DEM. Stop at the first
    // complete ring beyond the actual extension instead of counting rings.
    if(a>=period&&extent(pos[a*3],pos[a*3+2])>=limit+1)break;
    if(wet(a)||wet(b)||wet(c))continue;
    const x=pos[a*3],z=pos[a*3+2],y=pos[a*3+1];
    const u=pos[b*3],v=pos[b*3+2],p=pos[c*3],q=pos[c*3+2];
    const det=(u-x)*(q-z)-(p-x)*(v-z);
    if(!det)continue;
    insert('faces',{x,z,y,ax:(q-z)/det,az:(x-p)/det,bx:(z-v)/det,bz:(u-x)/det,
      dy:pos[b*3+1]-y,ey:pos[c*3+1]-y},Math.min(x,u,p),Math.min(z,v,q),Math.max(x,u,p),Math.max(z,v,q));
  }
  let prev=null;
  function prepare(point){
    if(!point)return;
    const {x,z}=point;
    if(extent(x,z)<h-32){if(prev!==null){active.clear();surface.activeCells=0;prev=null;}return;}
    const i=cell(x),j=cell(z),key=id(i,j);
    if(key===prev)return;
    prev=key;
    const keep=new Set();
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      const k=id(a,b),bin=bins.get(k);
      if(!bin?.faces.length)continue;
      keep.add(k);
      if(active.has(k))continue;
      const walls=bin.walls.map(it=>{
        const angle=it.rot??(it.turn?Math.PI/2:0);
        return {x:it.x,z:it.z,c:Math.cos(angle),s:Math.sin(angle),w:it.w/2,d:it.dp/2};
      });
      active.set(k,{...bin,walls});
    }
    for(const k of active.keys())if(!keep.has(k))active.delete(k);
    surface.activeCells=active.size;
  }
  const lookup=(x,z)=>active.get(id(cell(x),cell(z)));
  function floor(x,z){
    const bin=lookup(x,z);
    if(bin)for(const t of bin.faces){
      const dx=x-t.x,dz=z-t.z,a=dx*t.ax+dz*t.az,b=dx*t.bx+dz*t.bz;
      if(a>=-1e-6&&b>=-1e-6&&a+b<=1.000001)return t.y+a*t.dy+b*t.ey;
    }
    return NaN;
  }
  function blocked(bin,x,z,pad){
    for(const w of bin.walls){
      const a=x-w.x,b=z-w.z;
      if(Math.abs(a*w.c-b*w.s)<w.w+pad&&Math.abs(a*w.s+b*w.c)<w.d+pad)return true;
    }
    return false;
  }
  function canWalk(x,z,y,policy){
    const m=extent(x,z);
    if(m<=h-.6)return core.canWalk(x,z,y,policy);
    const bin=lookup(x,z);
    if(!bin||m>limit-.6||!edge.covers(x,z)||blocked(bin,x,z,.35))return false;
    if(m<h){
      const k=(h-.61)/m;
      if(!core.canWalk(x*k,z*k,y,policy)||core.wet.at(x,z)||core.classAt(x,z)===30)return false;
    }else if(!Number.isFinite(floor(x,z)))return false;
    if(core.solids.hit(x,z,y))return false;
    for(const l of bin.roads){
      const a=x-l.x,b=z-l.z,f=Math.max(0,Math.min(1,(a*l.dx+b*l.dz)/l.len));
      if((a-f*l.dx)**2+(b-f*l.dz)**2<=l.r2)return true;
    }
    return false;
  }
  const heightAt=(x,z)=>{
    if(extent(x,z)>=h){const v=floor(x,z);if(Number.isFinite(v))return v;}
    return core.heightAt(x,z);
  };
  // A getter closing over the grid can retain a previous town through
  // shared object descriptors. Update the count only when the grid changes.
  const surface={...core,half:limit,prepare,canWalk,heightAt,
    groundAt:(x,z,y)=>extent(x,z)<h?core.groundAt(x,z,y):heightAt(x,z),
    classAt(x,z){
      if(extent(x,z)<h)return core.classAt(x,z);
      const bin=lookup(x,z);
      return bin&&blocked(bin,x,z,0)?30:16;
    },
    deck:{at:(x,z)=>extent(x,z)<h&&core.deck.at(x,z)},
    wet:{at:(x,z)=>extent(x,z)<h&&core.wet.at(x,z)},
    roomy:(x,z,policy)=>extent(x,z)>=h-1||core.roomy(x,z,policy),
    activeCells:0
  };
  return surface;
}
