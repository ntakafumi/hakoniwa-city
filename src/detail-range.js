// Static draw batches only. A viewer inside a 6 m disk cannot cross any
// range circle more than 6 m away from its centre (triangle inequality).
export function detailRange(batches) {
  const ranges = new Float64Array(3*batches.length);
  const edge = new Uint32Array(batches.length);
  for(let i=0;i<batches.length;i++){
    const c=batches[i].userData.cull;
    ranges[3*i]=c.x; ranges[3*i+1]=c.z; ranges[3*i+2]=c.range;
  }
  let ax=NaN, az=NaN, reach=NaN, count=0;
  return function update(at,scale) {
    if(!at)return;
    const {x,z}=at, u=x-ax, v=z-az;
    if(scale===reach && u*u+v*v<=36){
      for(let k=0;k<count;k++){
        const i=edge[k], j=i*3, dx=ranges[j]-x, dz=ranges[j+1]-z, r=ranges[j+2]*scale;
        batches[i].visible=dx*dx+dz*dz<r*r;
      }
      return;
    }
    ax=x; az=z; reach=scale; count=0;
    for(let i=0,j=0;i<batches.length;i++,j+=3){
      const dx=ranges[j]-x, dz=ranges[j+1]-z, r=Math.abs(ranges[j+2]*scale);
      const d=dx*dx+dz*dz, outer=r+6.001, inner=r-6.001;
      batches[i].visible=d<r*r;
      if(d<=outer*outer && (inner<=0 || d>=inner*inner))edge[count++]=i;
    }
  };
}
