// Batch stores quads as ABC ACD. Only reuse vertices with exactly the
// same packed attributes, keeping hard edges and colour changes intact.
export function indexCorners(position,normal,color,finish=null){
  const count=position.length/3;
  const ids=count>65535?new Uint32Array(count):new Uint16Array(count);
  let n=0;
  function equal(a,b){
    if(finish && finish[a/3]!==finish[b/3])return false;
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
    if(finish)finish[n]=finish[i];
    if(n!==i)for(let k=0;k<3;k++){
      position[n*3+k]=position[src+k];
      normal[n*3+k]=normal[src+k];
      color[n*3+k]=color[src+k];
    }
    n++;
  }
  return {ids:count>65535 && n<=65535 ? new Uint16Array(ids) : ids,count:n};
}

// Only static Batch faces with the listed attributes go through this path.
// The two triangles may split across cells. Never assume the next triangle
// belongs to the same quad or weld across a hard normal, UV seam or tint.
export function packFaceVertices(p, n, uv, rgb) {
  const size = p.length / 3;
  if (!Number.isInteger(size) || size < 3 || n.length !== p.length ||
      uv.length !== size * 2 || (rgb && rgb.length !== p.length)) return null;
  const lookup = size > 65535 ? new Uint32Array(size) : new Uint16Array(size);
  let count = 0, unitUV = true;
  for (let i=0, a=0, u=0; i<size; i++, a+=3, u+=2) {
    if (unitUV && ((uv[u] !== 0 && uv[u] !== 1) || (uv[u+1] !== 0 && uv[u+1] !== 1))) unitUV = false;
    if (i>=3 && i%3!==2) {
      const prev = i - (i%3===0 ? 3 : 2), b = prev*3, v = prev*2;
      if (p[a]===p[b] && p[a+1]===p[b+1] && p[a+2]===p[b+2] &&
          uv[u]===uv[v] && uv[u+1]===uv[v+1] &&
          n[a]===n[b] && n[a+1]===n[b+1] && n[a+2]===n[b+2] &&
          (!rgb || (rgb[a]===rgb[b] && rgb[a+1]===rgb[b+1] && rgb[a+2]===rgb[b+2]))) {
        lookup[i] = lookup[prev];
        continue;
      }
    }
    lookup[i] = count++;
  }
  const stride = rgb ? 44 : 32;
  const cost = count*(stride - (unitUV ? 6 : 0)) + size*(count>65535 ? 4 : 2);
  if (cost >= .95 * size*stride) return null;
  const index = size>65535 && count<=65535 ? new Uint16Array(lookup) : lookup;
  const pos = new Float32Array(count*3), normal = new Float32Array(count*3);
  const color = rgb && new Float32Array(count*3);
  const tex = unitUV ? new Uint8Array(count*2) : new Float32Array(count*2);
  const scale = unitUV ? 255 : 1;
  for (let i=0, dst=0; i<size; i++) {
    if (lookup[i] !== dst) continue;
    const a=i*3, b=dst*3;
    for (let k=0; k<3; k++) {
      pos[b+k]=p[a+k]; normal[b+k]=n[a+k];
      if (rgb) color[b+k]=rgb[a+k];
    }
    tex[dst*2]=scale*uv[i*2]; tex[dst*2+1]=scale*uv[i*2+1];
    dst++;
  }
  return {pos, normal, color, tex, unitUV, index};
}
