// Only placement-time work. Keep surveyed neighbours; thin synthetic repeats
// at road splits, not entire districts. Counts describe the input, not reality.
export function streetEquipment(){
  const cells=new Map(), key=(i,j)=>i+','+j;
  const counts={mapped:{power:0,lamp:0,catenary:0,ropeway:0,signal:0,sign:0},
    placedFromMap:{power:0,lamp:0},inferred:{power:0,lamp:0},duplicates:{power:0,lamp:0}};
  function place(kind,x,z,mapped=false){
    const a=Math.floor(x/10), b=Math.floor(z/10);
    if(!mapped)for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
      for(const p of cells.get(key(i,j))||[]){
        const gap=p.kind!==kind?1.6:kind==='power'?10:6;
        if((p.x-x)**2+(p.z-z)**2<gap*gap){counts.duplicates[kind]++;return false;}
      }
    }
    const k=key(a,b);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push({kind,x,z});
    counts[mapped?'placedFromMap':'inferred'][kind]++;
    return true;
  }
  return {counts,place};
}
