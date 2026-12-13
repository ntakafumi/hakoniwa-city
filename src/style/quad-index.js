// Batch stores quads as ABC ACD. Only reuse vertices with exactly the
// same packed attributes, keeping hard edges and colour changes intact.
export function indexCorners(position,normal,color){
  const count=position.length/3;
  const ids=count>65535?new Uint32Array(count):new Uint16Array(count);
  let n=0;
  function equal(a,b){
    for(let k=0;k<3;k++)if(position[a+k]!==position[b+k] ||
      normal[a+k]!==normal[b+k] || color[a+k]!==color[b+k])return false;
    return true;
  }
  for(let i=0;i<count;i++){
    const src=i*3;
    // Refer to the already compacted preceding triangle.
    if(i>=3 && i%3!==2){
      const prior=ids[i-(i%3===0?3:2)];
      if(equal(src,prior*3)){ids[i]=prior;continue;}
    }
    ids[i]=n;
    if(n!==i)for(let k=0;k<3;k++){
      position[n*3+k]=position[src+k];
      normal[n*3+k]=normal[src+k];
      color[n*3+k]=color[src+k];
    }
    n++;
  }
  return {ids,count:n};
}
