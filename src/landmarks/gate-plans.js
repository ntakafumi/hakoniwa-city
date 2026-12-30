// Two endpoints fix the axis and span, not the column centres. Reject bad
// coordinates, duplicate ways, hidden/clipped gates and ambiguous crossings.
export function gatePlans(scene){
  const gates=[],seen=new Set(),half=scene.size/2;
  const records=scene.osm?.torii;
  if(!Array.isArray(records))return gates;
  for(const item of records){
    if(!Number.isSafeInteger(item?.id)||seen.has(item.id)||!Array.isArray(item.endpoints)||item.endpoints.length!==2||
      !item.endpoints.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<half-.2)))continue;
    const [[a,b],[c,d]]=item.endpoints,x=(a+c)*.5,z=(b+d)*.5,w=Math.hypot(c-a,d-b);
    if(w<1.45||w>38||gates.some(g=>Math.hypot(g.x-x,g.z-z)<.24))continue;
    const h=item.height,recorded=Number.isFinite(h)&&h>=2.1&&h<=40;
    const tagged=['stone','granite','wood','concrete','steel','bronze'].includes(item.material);
    const material=tagged?item.material:item.id===1131143799?'stone':'lacquer';
    const height=recorded?h:Math.min(26,Math.max(2.78,.789*w+.92));
    gates.push({x,z,span:w,height,material,way:item.id,facing:180+Math.atan2(d-b,c-a)*180/Math.PI,
      ...(['vermilion','red'].includes(item.colour)?{colour:item.colour}:{}),
      source:'osm',heightSource:recorded?'osm':'estimated',materialSource:tagged?'osm':'estimated'});
    seen.add(item.id);
  }
  return gates;
}
