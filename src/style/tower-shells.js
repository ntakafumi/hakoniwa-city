// Clipped map outlines sometimes describe the same high-rise twice. Keep
// both records for spatial queries. Only omit a redundant visual shell.
function coincident(a,b){
  if(a.length!==b.length)return false;
  const n=a.length;
  for(let j=0;j<n;j++){
    for(const step of [1,-1]){
      let i=0;
      for(;i<n;i++){
        const [x,z]=a[i], [u,v]=b[(j+i*step+n)%n];
        if(Math.hypot(x-u,z-v)>.04)break;
      }
      if(i===n)return true;
    }
  }
  return false;
}

export function redundantTowers(info,excluded){
  const hidden=new Set(),frontages=new Map(),buckets=new Map();
  const candidates=info.filter(({b,i})=>b.kind==='tower' && b.height>=45 &&
    b.known && !b.minHeight && !b.style && !b.fabric && !b.roofPlanes &&
    !b.name && !b.plateau && b.rings.length===1 &&
    !excluded(i,b)).sort((a,b)=>b.b.height-a.b.height);
  for(const {b,i} of candidates){
    const ring=b.rings[0];
    if(ring.length<3 || ring.length>96)continue;
    let x=Infinity,z=Infinity;
    for(const [u,v] of ring){x=Math.min(x,u);z=Math.min(z,v);}
    x=Math.floor(x);z=Math.floor(z);
    for(let u=x-1;u<=x+1 && !hidden.has(i);u++)for(let v=z-1;v<=z+1;v++){
      const match=buckets.get(u+','+v)?.find(({b:q})=>q.height<=b.height*1.1 &&
          coincident(ring,q.rings[0]));
      if(match){
        if(b.trade && !match.b.trade && !frontages.has(match.i))frontages.set(match.i,b);
        // Keep distinct businesses on separate records for now.
        else if(b.trade && b.trade!==(frontages.get(match.i)||match.b).trade)continue;
        hidden.add(i);break;
      }
    }
    if(!hidden.has(i)){
      const key=x+','+z;
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push({b,i});
    }
  }
  return {hidden,frontages};
}
